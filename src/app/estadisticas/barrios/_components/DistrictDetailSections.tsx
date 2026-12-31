'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatDecimal, formatHourRange, formatInteger } from '@/lib/format';
import { formatMonthLabel } from '@/lib/months';
import { DEFAULT_LOCALE, localizePathname, type Locale } from '@/lib/i18n/locales';
import { createDistrictTranslator } from '@/lib/i18n/districts';
import { buildDistrictDifficultyStations } from '@/lib/district-directory';
import type { DistrictHourlyProfileModel } from '@/lib/district-reliability';
import { appRoutes } from '@/lib/routes';
import type { DistrictSeoRow } from '@/lib/seo-districts';

function formatPercentValue(value: number | null, locale: Locale, t: ReturnType<typeof createDistrictTranslator>): string {
  if (value === null) return t('district.format.noData');
  return t('district.format.percent', {
    value: formatDecimal(value * 100, locale),
  });
}

export function DistrictHoursSection({
  model,
  districtName,
  locale = DEFAULT_LOCALE,
}: {
  model: DistrictHourlyProfileModel;
  districtName: string;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  const { points, coverage } = model;
  return (
    <section className="ui-section-card" aria-labelledby="district-hours-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h2 id="district-hours-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('district.detail.hours.heading')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('district.detail.hours.intro', { days: coverage.periodDays })}
          </p>
        </div>
        <span className="ui-chip">
          {t('district.insights.hourlyChip', { days: coverage.periodDays })}
        </span>
      </div>

      {points.length > 0 ? (
        <>
          <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
            {t('district.detail.hours.coverage', {
              covered: formatInteger(coverage.stationCount, locale),
              total: formatInteger(coverage.totalStations, locale),
              samples: formatInteger(coverage.sampleCount, locale),
              hours: formatInteger(coverage.hoursWithData, locale),
            })}
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <caption className="sr-only">
                {t('district.detail.hours.heading')} · {districtName}
              </caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.hour')}</th>
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.samples')}</th>
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.empty')}</th>
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.full')}</th>
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.problems')}</th>
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.bikes')}</th>
                  <th scope="col" className="py-2 pr-3">{t('district.detail.hours.table.anchors')}</th>
                  <th scope="col" className="py-2">{t('district.detail.hours.table.occupancy')}</th>
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.hour} className="border-b border-[var(--border)]/60">
                    <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                      {formatHourRange(point.hour)}
                      {point.isPeak ? (
                        <span className="ui-chip ml-2 px-1.5 py-0.5 text-[10px]">
                          {t('district.detail.hours.peak')}
                        </span>
                      ) : null}
                    </th>
                    <td className="py-2 pr-3 tabular-nums text-[var(--foreground)]">
                      {formatInteger(point.sampleCount, locale)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-[var(--foreground)]">
                      {formatPercentValue(point.emptyShare, locale, t)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-[var(--foreground)]">
                      {formatPercentValue(point.fullShare, locale, t)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-[var(--foreground)]">
                      {formatPercentValue(point.problemShare, locale, t)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-[var(--foreground)]">
                      {point.avgBikes === null ? t('district.format.noData') : formatDecimal(point.avgBikes, locale)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-[var(--foreground)]">
                      {point.avgAnchors === null ? t('district.format.noData') : formatDecimal(point.avgAnchors, locale)}
                    </td>
                    <td className="py-2 tabular-nums text-[var(--foreground)]">
                      {formatPercentValue(point.avgOccupancy, locale, t)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
            {t('district.detail.hours.note')}
          </p>
        </>
      ) : (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 px-4 py-3 text-sm text-[var(--muted)]"
        >
          <p className="font-semibold text-[var(--foreground)]">
            {t('district.detail.hours.empty.title', { name: districtName })}
          </p>
          <p className="mt-1 text-xs leading-5">{t('district.detail.hours.empty.body')}</p>
        </div>
      )}
    </section>
  );
}

export function DistrictMonthSelector({
  months,
  selectedMonth,
  basePath,
  locale = DEFAULT_LOCALE,
}: {
  months: readonly { monthKey: string }[];
  selectedMonth: string | null;
  basePath: string;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  if (months.length === 0) return null;
  const localizedBasePath = localizePathname(basePath, locale);
  return (
    <nav
      aria-label={t('district.detail.monthSelector.navLabel')}
      className="ui-surface-block mt-4"
    >
      <form method="get" action={localizedBasePath} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[180px] flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          {t('district.detail.monthSelector.label')}
          <select
            name="month"
            defaultValue={selectedMonth ?? ''}
            className="min-h-11 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <option value="">{t('district.detail.monthSelector.all')}</option>
            {months.map((month) => (
              <option key={month.monthKey} value={month.monthKey}>
                {formatMonthLabel(month.monthKey, locale)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="ui-primary-button min-h-11">
          {t('district.detail.monthSelector.submit')}
        </button>
        {selectedMonth ? (
          <TrackedLink
            href={localizedBasePath}
            className="ui-inline-action min-h-11"
            navigationEvent={{
              source: 'district_month_selector',
              destination: 'district_detail',
              sourceRole: 'detail',
              destinationRole: 'detail',
              transitionKind: 'within_public',
            }}
          >
            {t('district.detail.monthSelector.all')}
          </TrackedLink>
        ) : null}
      </form>
      <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
        {selectedMonth
          ? t('district.detail.monthSelector.selected', {
              month: formatMonthLabel(selectedMonth, locale),
            })
          : t('district.detail.monthSelector.note')}
      </p>
    </nav>
  );
}

export function DistrictDifficultiesSection({
  row,
  locale = DEFAULT_LOCALE,
}: {
  row: Pick<DistrictSeoRow, 'stations' | 'topStations'>;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  const stations = row.stations ?? row.topStations;
  const difficulties = buildDistrictDifficultyStations(row);
  return (
    <section className="ui-section-card" aria-labelledby="district-difficulties-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h2 id="district-difficulties-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('district.detail.difficulties.title')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('district.detail.difficulties.intro')}
          </p>
        </div>
        <span className="ui-chip">
          {formatInteger(stations.length, locale)}
        </span>
      </div>

      {difficulties.length > 0 ? (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {difficulties.map(({ station, risk, reasons }) => (
            <li key={station.stationId} className="ui-metric-card">
              <TrackedLink
                href={appRoutes.stationDetail(station.stationId)}
                className="font-semibold text-[var(--foreground)] hover:text-[var(--primary)]"
                entitySelectEvent={{
                  source: 'district_difficulties',
                  entityType: 'station',
                  module: 'district_difficulties',
                }}
              >
                {station.stationName}
              </TrackedLink>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t('district.detail.stations.item', {
                  bikes: formatInteger(station.bikesAvailable, locale),
                  anchors: formatInteger(station.anchorsFree, locale),
                })}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {risk !== null && risk > 0 ? (
                  <span className="ui-chip">
                    {t('district.detail.difficulties.reason.risk', {
                      hours: formatDecimal(risk, locale),
                    })}
                  </span>
                ) : null}
                {reasons.includes('lowBikes') ? (
                  <span className="ui-chip">
                    {t('district.detail.difficulties.reason.lowBikes', {
                      count: formatInteger(station.bikesAvailable, locale),
                    })}
                  </span>
                ) : null}
                {reasons.includes('lowAnchors') ? (
                  <span className="ui-chip">
                    {t('district.detail.difficulties.reason.lowAnchors', {
                      count: formatInteger(station.anchorsFree, locale),
                    })}
                  </span>
                ) : null}
                {risk === null ? (
                  <span className="ui-chip">
                    {t('district.detail.difficulties.noRisk')}
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 px-4 py-3 text-sm text-[var(--muted)]"
        >
          <p className="font-semibold text-[var(--foreground)]">
            {t(
              stations.length === 0
                ? 'district.detail.difficulties.empty.noData'
                : 'district.detail.difficulties.empty.title',
            )}
          </p>
          {stations.length > 0 ? (
            <p className="mt-1 text-xs leading-5">{t('district.detail.difficulties.empty.body')}</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
