'use client';

import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { EmptyStateCard } from '@/components/ui/empty-state-card';
import { formatInteger, formatPercent, formatRatioDelta, formatDateTimeLabel } from '@/lib/format';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import {
  buildPressCitation,
  type PressClosedReportState,
  type PressClosedReportSummary,
} from '@/lib/press-briefing';
import { PressCopyButton } from './PressCopyButton';

type PressClosedReportSectionProps = {
  report: PressClosedReportSummary | null;
  state: PressClosedReportState;
  siteUrl: string;
  brandName: string;
  systemName: string;
  cityName: string;
  accessedLabel: string;
};

export function PressClosedReportSection({
  report,
  state,
  siteUrl,
  brandName,
  systemName,
  cityName,
  accessedLabel,
}: PressClosedReportSectionProps) {
  return (
    <section
      id="informe"
      className="ui-section-card space-y-4"
      aria-labelledby="press-report-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="press-report-title" className="text-xl font-black text-[var(--foreground)]">
            {report ? `Informe cerrado · ${report.monthLabel}` : 'Informe mensual cerrado'}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Último mes cerrado y sellado con datos suficientes para citar cifras de red, ocupación
            y actividad estimada.
          </p>
        </div>
        <TrackedLink
          href={appRoutes.reports()}
          className="ui-inline-action"
          ctaEvent={{
            source: 'press_report',
            ctaId: 'reports_archive',
            destination: 'report_archive',
            sourceRole: 'hub',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
        >
          Ver archivo de informes
        </TrackedLink>
      </div>

      {!report ? (
        state === 'loading' ? (
          <p role="status" aria-busy="true" className="text-sm text-[var(--muted)]">
            Consultando informe cerrado…
          </p>
        ) : state === 'error' ? (
          <DataStateNotice
            compact
            state="error"
            subject="el informe mensual cerrado"
            title="No se pudo consultar el archivo de informes"
            description="El resto de cifras de la sala de prensa sigue disponible. Puedes reintentar desde el archivo de informes."
            href={appRoutes.reports()}
            actionLabel="Abrir informes"
          />
        ) : (
          <EmptyStateCard
            title="Aún no hay un informe cerrado disponible"
            description="El informe mensual se publica cuando el mes está cerrado y sellado. Mientras tanto puedes usar el archivo de disponibilidad y los descubrimientos publicados."
            actionSlot={
              <TrackedLink
                href={appRoutes.reports()}
                ctaEvent={{
                  source: 'press_report',
                  ctaId: 'reports_archive_empty',
                  destination: 'report_archive',
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                Abrir archivo de informes
              </TrackedLink>
            }
          />
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="ui-chip">
              {report.coverage.coveredDays} de {report.coverage.expectedDays} días con datos
            </span>
            <span className="ui-chip">Generado {formatDateTimeLabel(report.generatedAt)}</span>
          </div>

          {report.dataState !== 'ok' ? (
            <DataStateNotice
              compact
              state={report.dataState}
              subject="el informe mensual cerrado"
              description={report.coverageState?.description}
            />
          ) : null}

          <p className="text-sm leading-6 text-[var(--muted)]">{report.summary}</p>
          <div className="ui-surface-block">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              {report.balance.headline}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{report.balance.detail}</p>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="ui-metric-card">
              <dt className="stat-label">Índice de actividad</dt>
              <dd className="stat-value">
                {formatInteger(Math.round(report.headline.demandScore))}{' '}
                {getActivityIndexUnits('es').total}
              </dd>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Estimado; no equivale a viajes oficiales.
              </p>
            </div>
            <div className="ui-metric-card">
              <dt className="stat-label">Ocupación media</dt>
              <dd className="stat-value">{formatPercent(report.headline.avgOccupancy)}</dd>
              <p className="mt-1 text-xs text-[var(--muted)]">Ocupación agregada del mes.</p>
            </div>
            <div className="ui-metric-card">
              <dt className="stat-label">Estaciones activas</dt>
              <dd className="stat-value">{formatInteger(report.headline.activeStations)}</dd>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {formatInteger(report.headline.sampleCount)} muestras agregadas.
              </p>
            </div>
            <div className="ui-metric-card">
              <dt className="stat-label">Días analizados</dt>
              <dd className="stat-value">
                {report.coverage.coveredDays} / {report.coverage.expectedDays}
              </dd>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {report.coverage.isComplete ? 'Mes completo.' : report.coverage.label}
              </p>
            </div>
            <div className="ui-metric-card">
              <dt className="stat-label">Variación de actividad</dt>
              <dd className="stat-value">
                {formatRatioDelta(report.headline.demandDeltaRatio, 'Sin comparación')}
              </dd>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {report.comparison.isComparable
                  ? report.comparison.periodLabel
                  : report.comparison.reason}
              </p>
            </div>
            <div className="ui-metric-card">
              <dt className="stat-label">Hora punta</dt>
              <dd className="stat-value">
                {report.headline.peakHour === null
                  ? 'Sin datos'
                  : `${String(report.headline.peakHour).padStart(2, '0')}:00`}
              </dd>
              <p className="mt-1 text-xs text-[var(--muted)]">Media histórica del mes.</p>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3">
            <TrackedLink
              href={report.href}
              className="ui-primary-button"
              ctaEvent={{
                source: 'press_report',
                ctaId: 'open_closed_report',
                destination: 'monthly_report',
                sourceRole: 'hub',
                destinationRole: 'detail',
                transitionKind: 'within_public',
              }}
            >
              Abrir informe completo
            </TrackedLink>
            <PressCopyButton
              text={buildPressCitation({
                brandName,
                systemName,
                cityName,
                year: report.month.slice(0, 4),
                accessedDateLabel: accessedLabel,
                url: `${siteUrl}${report.href}`,
                subject: `Informe mensual de ${report.monthLabel}`,
              })}
              label="Copiar cita"
              ariaLabel={`Copiar cita del informe de ${report.monthLabel}`}
              source="press_report"
              ctaId="copy_report_citation"
              module="press_report"
            />
            <PressCopyButton
              text={`${siteUrl}${report.href}`}
              label="Copiar enlace"
              ariaLabel={`Copiar enlace permanente del informe de ${report.monthLabel}`}
              source="press_report"
              ctaId="copy_report_link"
              module="press_report"
            />
          </div>
        </>
      )}
    </section>
  );
}
