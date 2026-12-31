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
import type { MonthlyReport } from '@/lib/monthly-report-types';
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
  /** When present, downloads are only offered for sections with data. */
  report?: MonthlyReport | null;
  /** Explicit availability override (defaults to report.hasReport). */
  available?: boolean;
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

function sectionHasData(report: MonthlyReport, sectionId: string): boolean {
  switch (sectionId) {
    case 'resumen':
      return report.hasReport;
    case 'tendencias-mensuales':
      return report.trends.monthly.length > 0;
    case 'tendencias-diarias':
      return report.trends.daily.length > 0;
    case 'tendencias-horarias':
      return report.trends.hourly.length > 0;
    case 'barrios':
      return (
        report.districts.mostActive.length > 0 ||
        report.districts.leastActive.length > 0 ||
        report.districts.undersupplied.length > 0 ||
        report.districts.all.length > 0
      );
    case 'problemas-friccion':
      return report.problemSpots.worstFriction.length > 0;
    case 'problemas-manana':
      return report.problemSpots.worstMorning.length > 0;
    case 'problemas-episodios':
      return report.problemSpots.longestEpisodes.length > 0;
    case 'redistribucion':
      return (
        report.redistribution.ineffectiveStations.length > 0 ||
        report.redistribution.networkFrictionRate > 0 ||
        report.redistribution.emptyHours > 0 ||
        report.redistribution.fullHours > 0 ||
        report.redistribution.rotation > 0
      );
    case 'anomalias':
      return report.anomalies.length > 0;
    case 'estaciones-top':
      return report.topStations.length > 0;
    case 'estaciones-menos-usadas':
      return report.leastUsedStations.length > 0;
    case 'conclusiones':
      return report.monthlyConclusions.length > 0;
    case 'hallazgos':
      return report.highlights.length > 0;
    case 'recomendaciones':
      return report.recommendations.length > 0;
    default:
      return true;
  }
}

export function getAvailableReportExportSections(
  report: MonthlyReport | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
) {
  const sections = listReportExportSections(locale);
  if (!report) {
    return sections;
  }
  return sections.filter((section) => sectionHasData(report, section.id));
}

/**
 * Menu de descargas del informe: PDF del documento completo, CSV, JSON y
 * export por seccion. Solo ofrece acciones cuando hay datos publicados y
 * oculta las secciones vacias. Se oculta al imprimir.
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
  report,
  available,
}: ReportExportBarProps) {
  const t = createReportTranslator(locale);
  const sections = getAvailableReportExportSections(report, locale);
  const isAvailable =
    available ?? (report ? report.hasReport && report.coverage.coveredDays > 0 : true);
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
    if (!isAvailable) {
      return;
    }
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
        module: 'report_export_bar', entityType: 'report', exportFormat: 'pdf', errorCategory: 'network',
      }));
      window.print();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <section
      id="descargar"
      className="ui-section-card scroll-mt-24 ui-print-hide"
      aria-labelledby="report-export-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="report-export-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('report.export.title')}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {isAvailable ? t('report.export.description') : t('report.month.export.unavailable')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAvailable ? (
            <details className="relative">
              <summary
                className="ui-primary-button inline-flex cursor-pointer list-none items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
                aria-label={t('report.month.export.menuLabel')}
              >
                {t('report.month.export.menu')}
              </summary>
              <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-[var(--shadow-lg)]">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isGenerating}
                  aria-busy={isGenerating}
                  className="ui-surface-block ui-surface-block-interactive block w-full px-3 py-2 text-left text-sm font-semibold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-wait disabled:opacity-70"
                >
                  {isGenerating ? t('report.export.generating') : t('report.export.downloadPdf')}
                </button>
                <a
                  href={reportApiUrl(month, locale, { format: 'csv' })}
                  download
                  onClick={() => trackExportClick('report_csv', 'csv')}
                  className="ui-surface-block ui-surface-block-interactive mt-1 block px-3 py-2 text-sm font-semibold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  {t('report.export.downloadCsv')}
                </a>
                <a
                  href={reportApiUrl(month, locale)}
                  download
                  onClick={() => trackExportClick('report_json', 'json')}
                  className="ui-surface-block ui-surface-block-interactive mt-1 block px-3 py-2 text-sm font-semibold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  {t('report.export.downloadJson')}
                </a>

                <div className="mt-2 border-t border-[var(--border)] pt-2">
                  <p className="px-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
                    {t('report.export.bySection')}
                  </p>
                  {sections.length === 0 ? (
                    <p className="px-1 text-xs text-[var(--muted)]">
                      {t('report.month.export.sectionUnavailable')}
                    </p>
                  ) : (
                    <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                      {sections.map((section) => (
                        <a
                          key={section.id}
                          href={reportApiUrl(month, locale, { format: 'csv', section: section.id })}
                          download
                          onClick={() => trackExportClick('report_section_csv', 'csv')}
                          className="block rounded-md px-3 py-1.5 text-xs text-[var(--muted)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        >
                          {localizeReportExportSectionTitle(section.id, section.title, locale)}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </details>
          ) : null}

          {isAvailable && shareUrl ? (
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

      {isAvailable && report && !report.coverage.isClosed ? (
        <p role="status" className="mt-2 text-xs font-semibold text-[var(--warning)]">
          {t('report.month.export.provisionalNote')}
        </p>
      ) : null}
    </section>
  );
}
