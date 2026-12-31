import { TrackedLink } from '@/app/_components/TrackedLink';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { resolveDataState } from '@/lib/data-state';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import { appRoutes } from '@/lib/routes';
import { WidgetEmptyState } from '@/app/dashboard/_components/WidgetEmptyState';

type DailyDemandRow = {
  day: string;
  demandScore: number;
  avgOccupancy: number;
  sampleCount: number;
};

type ReportDemandFlowProps = {
  dailyDemand: DailyDemandRow[];
  windowLabel: string;
  requestedDays: number;
  locale?: Locale;
  id?: string;
};

const MAX_VISIBLE_BARS = 12;

function formatDayLabel(day: string, locale: Locale): string {
  if (typeof day !== 'string' || day.length < 10) {
    return day;
  }

  const dayPart = day.slice(8, 10);
  const monthPart = day.slice(5, 7);
  return locale === 'en' ? `${monthPart}/${dayPart}` : `${dayPart}/${monthPart}`;
}

function formatDemandTick(value: number): string {
  if (!Number.isFinite(value)) {
    return '0';
  }

  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }

  if (value >= 100) {
    return String(Math.round(value));
  }

  return value.toFixed(1);
}

/**
 * Localised daily demand flow card for monthly reports. Mirrors the shared
 * dashboard widget while keeping the report self-contained in English.
 */
export function ReportDemandFlow({
  dailyDemand,
  windowLabel,
  requestedDays,
  locale = DEFAULT_LOCALE,
  id = 'flujo-diario',
}: ReportDemandFlowProps) {
  const t = createReportTranslator(locale);
  const rows = (() => {
    if (dailyDemand.length <= MAX_VISIBLE_BARS) {
      return dailyDemand;
    }

    const sampledRows: DailyDemandRow[] = [];
    let previousIndex = -1;

    for (let i = 0; i < MAX_VISIBLE_BARS; i += 1) {
      const index = Math.round((i * (dailyDemand.length - 1)) / (MAX_VISIBLE_BARS - 1));

      if (index === previousIndex) {
        continue;
      }

      sampledRows.push(dailyDemand[index]);
      previousIndex = index;
    }

    return sampledRows;
  })();

  const maxDemand = Math.max(1, ...rows.map((row) => Number(row.demandScore) || 0));
  const daysWithSamples = dailyDemand.filter((row) => Number(row.sampleCount) > 0).length;
  const demandDataState = resolveDataState({
    hasCoverage: dailyDemand.length > 0,
    hasData: rows.length > 0,
    isPartial: daysWithSamples > 0 && daysWithSamples < requestedDays,
  });
  const canRenderChart =
    demandDataState === 'ok' || demandDataState === 'partial';
  const yAxisTicks = [
    { value: maxDemand, color: 'var(--primary)' },
    { value: maxDemand / 2, color: 'var(--primary-soft)' },
    { value: 0, color: 'var(--muted)' },
  ];

  return (
    <section id={id} className="ui-section-card h-full scroll-mt-24">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[var(--foreground)]">
            {t('report.demandFlow.title')}
          </h3>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {t('report.demandFlow.intro')}
          </p>
        </div>
        <div className="text-right text-xs text-[var(--muted)]">
          <span>
            {t('report.demandFlow.window', {
              window: windowLabel,
              covered: dailyDemand.length,
              requested: requestedDays,
            })}
          </span>
          <div>
            <TrackedLink href={appRoutes.dashboardHelp('demanda-no-viajes-reales')}
              className="font-semibold text-[var(--primary)] underline-offset-2 hover:underline"
            >
              {t('report.demandFlow.understand')}
            </TrackedLink>
          </div>
        </div>
      </div>

      {demandDataState === 'partial' ? (
        <DataStateNotice
          state={demandDataState}
          locale={locale}
          subject={t('report.demandFlow.partialSubject')}
          description={t('report.demandFlow.partialDescription', {
            covered: daysWithSamples,
            requested: requestedDays,
          })}
          href={appRoutes.status()}
          actionLabel={t('report.demandFlow.stateAction')}
          className="mt-4"
          compact
        />
      ) : null}

      {!canRenderChart ? (
        <WidgetEmptyState
          title={
            demandDataState === 'no_coverage'
              ? t('report.demandFlow.noCoverageTitle')
              : t('report.demandFlow.noDataTitle')
          }
          description={
            demandDataState === 'no_coverage'
              ? t('report.demandFlow.noCoverageDescription')
              : t('report.demandFlow.noDataDescription')
          }
          helpHref={appRoutes.dashboardHelp('demanda-no-viajes-reales')}
          helpLabel={t('report.demandFlow.widgetHelp')}
        />
      ) : (
        <>
          <div className="flex h-48 gap-2">
            <div className="flex w-10 shrink-0 flex-col justify-between py-1 text-right text-[10px] font-bold">
              {yAxisTicks.map((tick, index) => (
                <span key={`${tick.value}-${index}`} style={{ color: tick.color }}>
                  {formatDemandTick(tick.value)}
                </span>
              ))}
            </div>

            <div className="relative flex flex-1 items-end gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between px-3 py-3">
                {yAxisTicks.map((_, index) => (
                  <span
                    key={`grid-${index}`}
                    className={index === 0 ? 'block h-px' : 'block h-px border-t'}
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: index === 0 ? 'var(--border)' : 'transparent',
                    }}
                  />
                ))}
              </div>

              {rows.map((row, index) => {
                const score = Number(row.demandScore) || 0;
                const height = Math.max(12, Math.round((score / maxDemand) * 100));
                const alpha = 0.2 + ((index + 1) / rows.length) * 0.8;

                return (
                  <div key={`${row.day}-${index}`} className="group relative z-10 flex h-full w-full items-end">
                    <div
                      className="w-full rounded-t"
                      style={{
                        height: `${height}%`,
                        backgroundColor: `rgba(234, 6, 21, ${alpha.toFixed(2)})`,
                      }}
                      title={`${formatDayLabel(row.day, locale)} · ${score.toFixed(1)}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-2 flex justify-between text-[10px] font-bold uppercase text-[var(--muted)]">
            <span>{formatDayLabel(rows[0]?.day ?? '', locale)}</span>
            <span>{formatDayLabel(rows[Math.floor(rows.length / 2)]?.day ?? '', locale)}</span>
            <span>{formatDayLabel(rows[rows.length - 1]?.day ?? '', locale)}</span>
          </div>
        </>
      )}
    </section>
  );
}
