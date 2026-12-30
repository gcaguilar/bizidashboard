'use client';

import { useState } from 'react';
import {
  buildExportClickEvent,
  buildExportResultEvent,
  trackEvent,
  type AnalyticsSurface,
} from '@/lib/analytics';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createReportTranslator,
  localizeReportExportSectionTitle,
} from '@/lib/i18n/reports';
import { listReportExportSections } from '@/lib/monthly-report-export';
import { downloadReportPagePdf } from '@/lib/report-pdf-download';
import { appRoutes } from '@/lib/routes';
import { WhatsAppShareLink } from '@/app/_components/WhatsAppShareLink';
import { getCityName, getSystemName } from '@/lib/site';

type ReportExportBarProps = {
  month: string;
  shareUrl?: string;
  shareText?: string;
  locale?: Locale;
  /** Analytics context. Defaults to the public monthly report route. */
  surface?: AnalyticsSurface;
  routeKey?: string;
};

/** Cabecera que indica de donde salio el PDF servido por la API. */
const PDF_SOURCE_HEADER = 'X-Report-Pdf';

function reportApiUrl(
  month: string,
  locale: Locale,
  options: { format?: 'csv' | 'pdf' | null; section?: string | null } = {},
): string {
  const url = appRoutes.api.reports({ month, ...options });
  if (locale === DEFAULT_LOCALE) {
    return url;
  }
  return `${url}${url.includes('?') ? '&' : '?'}locale=${encodeURIComponent(locale)}`;
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Acciones de exportacion del informe: PDF del documento completo, descarga
 * CSV completa, JSON y export por seccion. Se oculta al imprimir.
 *
 * El PDF lo genera y guarda el servidor a partir de esta misma pagina. Si ese
 * render falla, la API devuelve el PDF de tablas y el navegador captura la
 * pagina con html2pdf.js, de modo que el lector sigue recibiendo el informe
 * con su diseno.
 */
export function ReportExportBar({
  month,
  shareUrl,
  shareText,
  locale = DEFAULT_LOCALE,
  surface = 'public',
  routeKey = 'monthly_report',
}: ReportExportBarProps) {
  const t = createReportTranslator(locale);
  const sections = listReportExportSections();
  const [isGenerating, setIsGenerating] = useState(false);
  const filename = t('report.export.pdfFilename', { month });

  function trackExportClick(ctaId: string, exportFormat: 'pdf' | 'csv' | 'json') {
    trackEvent(buildExportClickEvent({
      surface,
      routeKey,
      source: 'report_export',
      ctaId,
      module: 'report_export_bar',
      entityType: 'report',
      exportFormat,
    }));
  }

  const handleDownloadPdf = async () => {
    setIsGenerating(true);
    trackExportClick('report_pdf', 'pdf');

    try {
      // The English edition captures its own localised page; the API PDF also
      // accepts locale=en for its rendered/table fallback paths.
      if (locale !== DEFAULT_LOCALE) {
        const englishRoot = document.querySelector<HTMLElement>('[data-report-export-root]');

        if (englishRoot) {
          try {
            await downloadReportPagePdf({ root: englishRoot, filename });
            trackEvent(buildExportResultEvent('export_success', {
              surface, routeKey, source: 'report_export', ctaId: 'report_pdf',
              module: 'report_export_bar', entityType: 'report', exportFormat: 'pdf', result: 'fallback',
            }));
            return;
          } catch (error) {
            console.error('English report page capture failed; falling back to API PDF.', error);
          }
        }
      }

      const response = await fetch(reportApiUrl(month, locale, { format: 'pdf' }));

      if (!response.ok) {
        throw new Error(`PDF request failed with ${response.status}`);
      }

      const source = response.headers.get(PDF_SOURCE_HEADER);
      const blob = await response.blob();

      if (source !== 'table') {
        saveBlob(blob, filename);
        trackEvent(buildExportResultEvent('export_success', {
          surface, routeKey, source: 'report_export', ctaId: 'report_pdf',
          module: 'report_export_bar', entityType: 'report', exportFormat: 'pdf', result: 'success',
        }));
        return;
      }

      // El servidor no pudo renderizar la pagina: se captura en el cliente.
      const root = document.querySelector<HTMLElement>('[data-report-export-root]');

      if (root) {
        try {
          await downloadReportPagePdf({ root, filename });
          trackEvent(buildExportResultEvent('export_success', {
            surface, routeKey, source: 'report_export', ctaId: 'report_pdf',
            module: 'report_export_bar', entityType: 'report', exportFormat: 'pdf', result: 'fallback',
          }));
          return;
        } catch (error) {
          console.error('La captura del informe fallo; se descarga el PDF de tablas.', error);
        }
      }

      saveBlob(blob, filename);
      trackEvent(buildExportResultEvent('export_success', {
        surface, routeKey, source: 'report_export', ctaId: 'report_pdf',
        module: 'report_export_bar', entityType: 'report', exportFormat: 'pdf', result: 'fallback',
      }));
    } catch (error) {
      console.error('No se pudo obtener el PDF; se abre la impresion.', error);
      trackEvent(buildExportResultEvent('export_error', {
        surface, routeKey, source: 'report_export', ctaId: 'report_pdf',
        module: 'report_export_bar', exportFormat: 'pdf', errorCategory: 'network',
      }));
      window.print();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <section className="ui-section-card ui-print-hide">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.export.title')}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t('report.export.description')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isGenerating}
            aria-busy={isGenerating}
            className="ui-primary-button"
          >
            {isGenerating ? t('report.export.generating') : t('report.export.downloadPdf')}
          </button>
          <a
            href={reportApiUrl(month, locale, { format: 'csv' })}
            download
            onClick={() => trackExportClick('report_csv', 'csv')}
            className="ui-inline-action"
          >
            {t('report.export.downloadCsv')}
          </a>
          <a
            href={reportApiUrl(month, locale)}
            download
            onClick={() => trackExportClick('report_json', 'json')}
            className="ui-inline-action"
          >
            {t('report.export.downloadJson')}
          </a>
          {shareUrl ? (
            <WhatsAppShareLink
              url={shareUrl}
              text={
                shareText ??
                t('report.export.shareFallback', {
                  system: getSystemName(),
                  city: getCityName(),
                  month,
                })
              }
              source="report_export"
              entityType="report"
            />
          ) : null}
        </div>
      </div>

      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--foreground)]">
          {t('report.export.bySection')}
        </summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {sections.map((section) => (
            <a
              key={section.id}
              href={reportApiUrl(month, locale, { format: 'csv', section: section.id })}
              download
              onClick={() => trackExportClick('report_section_csv', 'csv')}
              className="ui-chip"
            >
              {localizeReportExportSectionTitle(section.id, section.title, locale)}
            </a>
          ))}
        </div>
      </details>
    </section>
  );
}
