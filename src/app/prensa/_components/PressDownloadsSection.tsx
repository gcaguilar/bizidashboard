'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { appRoutes } from '@/lib/routes';
import type { PressClosedReportSummary } from '@/lib/press-briefing';

type PressDownloadsSectionProps = {
  report: PressClosedReportSummary | null;
  siteUrl: string;
  socialImagePath: string;
  loading?: boolean;
};

export function PressDownloadsSection({
  report,
  siteUrl,
  socialImagePath,
  loading = false,
}: PressDownloadsSectionProps) {
  return (
    <section
      id="descargas"
      className="ui-section-card space-y-4"
      aria-labelledby="press-downloads-title"
    >
      <div className="min-w-0">
        <h2 id="press-downloads-title" className="text-xl font-black text-[var(--foreground)]">
          Descargas
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Exporta las cifras con su fecha y método. Los gráficos SVG/CSV, el comparador y el
          calendario CSV tienen su propia descarga en las secciones anteriores.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {loading ? (
          <div className="ui-surface-block space-y-2">
            <p role="status" aria-busy="true" className="text-sm text-[var(--muted)]">
              Consultando exportaciones del informe…
            </p>
          </div>
        ) : report ? (
          <div className="ui-surface-block space-y-2">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              Informe cerrado · {report.monthLabel}
            </p>
            <p className="text-xs leading-5 text-[var(--muted)]">
              Exportaciones del mes sellado en PDF, CSV y JSON desde la API pública de informes.
            </p>
            <div className="flex flex-wrap gap-2">
              <a className="ui-inline-action" href={report.exports.pdf} download>
                Descargar PDF
              </a>
              <a className="ui-inline-action" href={report.exports.csv} download>
                Descargar CSV
              </a>
              <a className="ui-inline-action" href={report.exports.json} download>
                Descargar JSON
              </a>
            </div>
          </div>
        ) : (
          <div className="ui-surface-block space-y-2">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              Exportaciones de informes
            </p>
            <p className="text-xs leading-5 text-[var(--muted)]">
              Cuando haya un informe cerrado disponible, sus exportaciones PDF, CSV y JSON
              aparecerán aquí. También puedes consultar el archivo mensual.
            </p>
            <TrackedLink
              href={appRoutes.reports()}
              className="ui-inline-action"
              ctaEvent={{
                source: 'press_downloads',
                ctaId: 'reports_archive',
                destination: 'report_archive',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              Ir al archivo de informes
            </TrackedLink>
          </div>
        )}

        <div className="ui-surface-block space-y-2">
          <p className="text-sm font-semibold text-[var(--foreground)]">Recursos generales</p>
          <p className="text-xs leading-5 text-[var(--muted)]">
            Imagen social del proyecto y datos abiertos en CSV para tus propias visualizaciones.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              className="ui-inline-action"
              href={`${siteUrl}${socialImagePath}`}
              download
            >
              Descargar imagen social
            </a>
            <a
              className="ui-inline-action"
              href={appRoutes.api.stations({ format: 'csv' })}
              download
            >
              Estaciones CSV
            </a>
            <a
              className="ui-inline-action"
              href={appRoutes.api.history({ format: 'csv' })}
              download
            >
              Histórico CSV
            </a>
            <TrackedLink
              href={appRoutes.developers()}
              className="ui-inline-action"
              ctaEvent={{
                source: 'press_downloads',
                ctaId: 'developers',
                destination: 'developers',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              API y desarrolladores
            </TrackedLink>
          </div>
        </div>
      </div>
    </section>
  );
}
