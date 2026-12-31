'use client';

import {
  formatDecimal,
  formatHourRange,
  formatRatioDelta,
} from '@/lib/format';
import type { Locale } from '@/lib/i18n/locales';
import type { EventTranslator } from '@/lib/i18n/events';
import type {
  CityEventAnalysis,
  CityEventHourlyAnalysis,
} from '@/lib/city-event-analysis';

function formatSignedDecimal(
  value: number | null | undefined,
  locale: Locale,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const magnitude = formatDecimal(Math.abs(value), locale);
  if (value > 0) return `+${magnitude}`;
  if (value < 0) return `-${magnitude}`;
  return magnitude;
}

export function EventComparisonBars({
  comparison,
  locale,
  t,
}: {
  comparison: NonNullable<CityEventAnalysis['comparison']>;
  locale: Locale;
  t: EventTranslator;
}) {
  const maxValue = Math.max(
    comparison.eventDailyAverage,
    comparison.baselineDailyAverage,
    1,
  );
  const eventWidth = Math.max(
    0,
    Math.min(100, (comparison.eventDailyAverage / maxValue) * 100),
  );
  const baselineWidth = Math.max(
    0,
    Math.min(100, (comparison.baselineDailyAverage / maxValue) * 100),
  );

  return (
    <div className="space-y-3">
      <div
        className="space-y-3"
        role="img"
        aria-label={t('event.detail.chart.aria', {
          event: formatDecimal(comparison.eventDailyAverage, locale),
          baseline: formatDecimal(comparison.baselineDailyAverage, locale),
        })}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--muted)]">
            <span>{t('event.detail.chart.eventAverage')}</span>
            <span>{formatDecimal(comparison.eventDailyAverage, locale)}</span>
          </div>
          <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
            <div
              className="h-full rounded-full bg-[var(--primary)]"
              style={{ width: `${eventWidth}%` }}
            />
          </div>
        </div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--muted)]">
            <span>{t('event.detail.chart.baselineAverage')}</span>
            <span>{formatDecimal(comparison.baselineDailyAverage, locale)}</span>
          </div>
          <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
            <div
              className="h-full rounded-full bg-[var(--muted)]"
              style={{ width: `${baselineWidth}%` }}
            />
          </div>
        </div>
      </div>
      <details className="text-xs text-[var(--muted)]">
        <summary className="cursor-pointer font-semibold text-[var(--foreground)]">
          {t('event.detail.chart.tableTitle')}
        </summary>
        <table className="mt-2 w-full border-collapse text-left">
          <caption className="sr-only">{t('event.detail.chart.tableCaption')}</caption>
          <thead>
            <tr>
              <th scope="col" className="border-b border-[var(--border)] py-1 pr-2">
                {t('event.detail.chart.period')}
              </th>
              <th scope="col" className="border-b border-[var(--border)] py-1">
                {t('event.detail.chart.value')}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="py-1 pr-2 font-semibold text-[var(--foreground)]">
                {t('event.detail.chart.eventAverage')}
              </th>
              <td className="py-1">{formatDecimal(comparison.eventDailyAverage, locale)}</td>
            </tr>
            <tr>
              <th scope="row" className="py-1 pr-2 font-semibold text-[var(--foreground)]">
                {t('event.detail.chart.baselineAverage')}
              </th>
              <td className="py-1">{formatDecimal(comparison.baselineDailyAverage, locale)}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function EventHourlyDistribution({
  hourly,
  locale,
  t,
}: {
  hourly: CityEventHourlyAnalysis;
  locale: Locale;
  t: EventTranslator;
}) {
  const maxValue = Math.max(
    0,
    ...hourly.points.flatMap((point) => [
      point.eventDemandAverage ?? 0,
      point.baselineDemandAverage ?? 0,
    ]),
  );
  const scaleMax = maxValue > 0 ? maxValue : 1;

  return (
    <section className="ui-section-card" aria-labelledby="event-hourly-heading">
      <h2 id="event-hourly-heading" className="text-xl font-black text-[var(--foreground)]">
        {t('event.detail.hourly.title')}
      </h2>
      <p className="text-sm leading-6 text-[var(--muted)]">
        {t('event.detail.hourly.body', { hours: hourly.hoursCompared })}
      </p>
      <div className="overflow-x-auto">
        <div
          className="flex min-w-[680px] items-end gap-1"
          role="img"
          aria-label={t('event.detail.hourly.aria', { hours: hourly.hoursCompared })}
        >
          {hourly.points.map((point) => {
            const eventHeight =
              point.eventDemandAverage === null
                ? 0
                : Math.max(2, (point.eventDemandAverage / scaleMax) * 100);
            const baselineHeight =
              point.baselineDemandAverage === null
                ? 0
                : Math.max(2, (point.baselineDemandAverage / scaleMax) * 100);
            return (
              <div key={point.hour} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-28 w-full items-end justify-center gap-0.5">
                  <div
                    className="w-1/2 max-w-[8px] rounded-t bg-[var(--primary)]"
                    style={{ height: `${eventHeight}%` }}
                    title={t('event.detail.chart.eventTooltip', {
                      hour: formatHourRange(point.hour),
                      value:
                        point.eventDemandAverage === null
                          ? t('event.detail.chart.noData')
                          : formatDecimal(point.eventDemandAverage, locale),
                    })}
                  />
                  <div
                    className="w-1/2 max-w-[8px] rounded-t bg-[var(--muted)]"
                    style={{ height: `${baselineHeight}%` }}
                    title={t('event.detail.chart.baselineTooltip', {
                      hour: formatHourRange(point.hour),
                      value:
                        point.baselineDemandAverage === null
                          ? t('event.detail.chart.noData')
                          : formatDecimal(point.baselineDemandAverage, locale),
                    })}
                  />
                </div>
                <span className="text-[10px] text-[var(--muted)]">
                  {point.hour % 3 === 0 ? String(point.hour).padStart(2, '0') : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
        <span className="ui-legend-item">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--primary)]" />
          {t('event.detail.hourly.legend.event')}
        </span>
        <span className="ui-legend-item">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--muted)]" />
          {t('event.detail.hourly.legend.baseline')}
        </span>
      </div>
      {hourly.missingHours.length > 0 ? (
        <p className="text-xs leading-5 text-[var(--muted)]">
          {t('event.detail.hourly.missing', {
            hours: hourly.missingHours
              .map((hour) => `${String(hour).padStart(2, '0')}:00`)
              .join(', '),
          })}
        </p>
      ) : null}
      <details className="text-xs text-[var(--muted)]">
        <summary className="cursor-pointer font-semibold text-[var(--foreground)]">
          {t('event.detail.hourly.tableTitle')}
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left">
            <caption className="sr-only">{t('event.detail.hourly.tableCaption')}</caption>
            <thead>
              <tr>
                <th scope="col" className="border-b border-[var(--border)] py-1 pr-2">
                  {t('event.detail.hourly.table.hour')}
                </th>
                <th scope="col" className="border-b border-[var(--border)] py-1 pr-2">
                  {t('event.detail.hourly.table.event')}
                </th>
                <th scope="col" className="border-b border-[var(--border)] py-1 pr-2">
                  {t('event.detail.hourly.table.baseline')}
                </th>
                <th scope="col" className="border-b border-[var(--border)] py-1">
                  {t('event.detail.hourly.table.delta')}
                </th>
              </tr>
            </thead>
            <tbody>
              {hourly.points.map((point) => (
                <tr key={point.hour}>
                  <th scope="row" className="py-1 pr-2 font-semibold text-[var(--foreground)]">
                    {formatHourRange(point.hour)}
                  </th>
                  <td className="py-1 pr-2">
                    {point.eventDemandAverage === null
                      ? t('event.detail.chart.noData')
                      : formatDecimal(point.eventDemandAverage, locale)}
                  </td>
                  <td className="py-1 pr-2">
                    {point.baselineDemandAverage === null
                      ? t('event.detail.chart.noData')
                      : formatDecimal(point.baselineDemandAverage, locale)}
                  </td>
                  <td className="py-1">
                    {point.absoluteDelta === null
                      ? t('event.detail.chart.noData')
                      : `${formatSignedDecimal(point.absoluteDelta, locale)}${
                          point.relativeDelta !== null
                            ? ` (${formatRatioDelta(point.relativeDelta)})`
                            : ''
                        }`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
