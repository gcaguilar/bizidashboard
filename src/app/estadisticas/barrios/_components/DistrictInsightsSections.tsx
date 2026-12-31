import { formatDecimal, formatInteger } from '@/lib/format';
import { formatMonthLabel } from '@/lib/months';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createDistrictTranslator, formatDistrictDateLabel, formatDistrictDateTimeLabel } from '@/lib/i18n/districts';
import { getActivityIndexUnits } from '@/lib/product-copy';
import {
  formatDistrictCoveragePercent,
  formatDistrictReliabilityScore,
  type DistrictMonthlyEvolutionModel,
  type DistrictProfileModel,
  type DistrictReliabilityModel,
} from '@/lib/district-reliability';

function formatRatioPercent(value: number | null, locale: Locale): string {
  if (value === null) {
    return createDistrictTranslator(locale)('district.format.noData');
  }
  return createDistrictTranslator(locale)('district.format.percent', {
    value: formatDecimal(value * 100, locale),
  });
}

export function DistrictIndicatorsSection({
  model,
  locale = DEFAULT_LOCALE,
}: {
  model: DistrictProfileModel;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  const ranking = model.periods.ranking;
  const rankingLabel =
    ranking?.start && ranking?.end
      ? `${formatDistrictDateLabel(ranking.start, locale)} – ${formatDistrictDateLabel(ranking.end, locale)}`
      : t('district.insights.period.undated');
  const isStale = model.dataState === 'stale';
  const isCurrent = model.dataState === 'ok' || model.dataState === 'partial';
  const snapshotLabel = model.recordedAt
    ? formatDistrictDateTimeLabel(model.recordedAt, locale)
    : t('district.format.noDate');
  const peakHours = t('district.compare.peakHoursLabel');

  return (
    <section className="ui-section-card" aria-labelledby="district-indicators-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="district-indicators-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('district.insights.indicators.heading')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('district.insights.indicators.intro')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
          <span className="ui-chip">
            {t('district.insights.snapshot', {
              date: snapshotLabel,
              stale: isStale ? t('district.insights.snapshot.staleSuffix') : '',
            })}
          </span>
          <span className="ui-chip">
            {t('district.insights.ranking', { period: rankingLabel })}
          </span>
          <span className="ui-chip">
            {t('district.insights.hourlyChip', { days: model.periods.hourlyDays })}
          </span>
          <span className="ui-chip">
            {t('district.insights.dailyChip', { days: model.periods.dailyDays })}
          </span>
        </div>
      </div>

      {!isCurrent ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-xs leading-5 text-[var(--foreground)]"
        >
          <p className="font-semibold">
            {isStale
              ? t('district.insights.stale.title')
              : t('district.insights.unavailable.title')}
          </p>
          <p className="mt-1 text-[var(--muted)]">
            {isStale
              ? t('district.insights.stale.body')
              : t('district.insights.unavailable.body')}
          </p>
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
              <th className="py-2 pr-3">{t('district.insights.table.indicator')}</th>
              <th className="py-2 pr-3">{t('district.insights.table.district')}</th>
              <th className="py-2 pr-3">{t('district.insights.table.cityMedian')}</th>
              <th className="py-2 pr-3">{t('district.insights.table.difference')}</th>
              <th className="py-2">{t('district.insights.table.sample')}</th>
            </tr>
          </thead>
          <tbody>
            {model.indicatorRows.map((row) => (
              <tr key={row.key} className="border-b border-[var(--border)]/60 align-top">
                <td className="py-3 pr-3">
                  <p className="font-semibold text-[var(--foreground)]">{row.label}</p>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{row.hint}</p>
                </td>
                <td className="py-3 pr-3 font-semibold text-[var(--foreground)]">{row.valueDisplay}</td>
                <td className="py-3 pr-3 text-[var(--foreground)]">{row.cityMedianDisplay}</td>
                <td className="py-3 pr-3 text-[var(--foreground)]">{row.differenceDisplay}</td>
                <td className="py-3 text-xs text-[var(--muted)]">
                  {row.sampleCount > 0
                    ? t(
                        row.sampleCount === 1
                          ? 'district.insights.sample.district.one'
                          : 'district.insights.sample.district.other',
                        { count: formatInteger(row.sampleCount, locale) },
                      )
                    : t('district.format.noData')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
        {t('district.insights.note', { peakHours })}
      </p>
    </section>
  );
}

function monthlyStatusLabel(
  status: DistrictMonthlyEvolutionModel['status'],
  t: ReturnType<typeof createDistrictTranslator>,
): string {
  switch (status) {
    case 'ok':
      return t('district.insights.monthly.status.ok');
    case 'partial':
      return t('district.insights.monthly.status.partial');
    case 'insufficient':
      return t('district.insights.monthly.status.insufficient');
    default:
      return t('district.insights.monthly.status.unavailable');
  }
}

export function DistrictMonthlyEvolutionSection({
  monthly,
  districtName,
  locale = DEFAULT_LOCALE,
  selectedMonth = null,
}: {
  monthly: DistrictMonthlyEvolutionModel;
  districtName: string;
  locale?: Locale;
  selectedMonth?: string | null;
}) {
  const t = createDistrictTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const maxActivity = Math.max(
    0,
    ...monthly.points.flatMap((point) => [
      point.target?.activityPerStationDay ?? 0,
      point.cityMedian.activityPerStationDay ?? 0,
    ]),
  );
  const hasMonthlyWindow = monthly.windowMonths !== null;
  const blockingReasons = monthly.hasSufficientEvidence ? [] : monthly.reasons;
  const warningReasons = monthly.hasSufficientEvidence ? monthly.reasons : [];
  const selectedPoint = selectedMonth
    ? monthly.points.find((point) => point.monthKey === selectedMonth) ?? null
    : null;

  return (
    <section className="ui-section-card" aria-labelledby="district-monthly-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="district-monthly-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('district.insights.monthly.heading')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {hasMonthlyWindow
              ? t('district.insights.monthly.introMonths', {
                  months: monthly.windowMonths ?? monthly.periodDays,
                })
              : t('district.insights.monthly.intro', { days: monthly.periodDays })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
          <span className="ui-chip">
            {hasMonthlyWindow
              ? t('district.insights.monthly.windowMonths', {
                  months: monthly.windowMonths ?? monthly.periodDays,
                })
              : t('district.insights.monthly.window', { days: monthly.periodDays })}
          </span>
          <span className="ui-chip">{monthlyStatusLabel(monthly.status, t)}</span>
          <span className="ui-chip">
            {monthly.source === 'monthly-station-stats'
              ? t('district.insights.monthly.source.monthly')
              : t('district.insights.monthly.source.daily')}
          </span>
        </div>
      </div>

      {monthly.points.length > 0 ? (
        <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
          {t('district.insights.monthly.coverageSummary', {
            percent: formatDistrictCoveragePercent(monthly.coverage.coverageRatio, locale),
            observed: formatInteger(monthly.coverage.observedStations, locale),
            total: formatInteger(monthly.coverage.totalStations, locale),
            months: formatInteger(monthly.availableMonths, locale),
          })}
        </p>
      ) : null}

      {warningReasons.length > 0 ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-xs leading-5 text-[var(--foreground)]"
        >
          <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
            {warningReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {selectedPoint ? (
        <div className="ui-surface-block mt-4" data-selected-month={selectedPoint.monthKey}>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
            {t('district.detail.monthSelector.selected', {
              month: formatMonthLabel(selectedPoint.monthKey, locale),
            })}
          </p>
          <p className="mt-2 text-sm text-[var(--foreground)]">
            {selectedPoint.target
              ? t('district.insights.monthly.coverageItem', {
                  month: formatMonthLabel(selectedPoint.monthKey, locale),
                  percent: formatDistrictCoveragePercent(
                    selectedPoint.targetCoverage.coverageRatio,
                    locale,
                  ),
                  observed: formatInteger(selectedPoint.targetCoverage.observedStations, locale),
                  total: formatInteger(selectedPoint.targetCoverage.totalStations, locale),
                })
              : t('district.insights.monthly.noData')}
          </p>
        </div>
      ) : null}

      {!monthly.hasSufficientEvidence ? (
        <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 px-4 py-3 text-sm text-[var(--muted)]">
          <p className="font-semibold text-[var(--foreground)]">
            {t('district.insights.monthly.empty.title', { name: districtName })}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5">
            {blockingReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {monthly.points.length > 0 ? (
            <p className="mt-2 text-xs">
              {t('district.insights.monthly.coverage', {
                coverage: monthly.points
                  .map((point) =>
                    t('district.insights.monthly.coverageItem', {
                      month: formatMonthLabel(point.monthKey, locale),
                      percent: formatDistrictCoveragePercent(
                        point.targetCoverage.coverageRatio,
                        locale,
                      ),
                      observed: formatInteger(point.targetCoverage.observedStations, locale),
                      total: formatInteger(point.targetCoverage.totalStations, locale),
                    }),
                  )
                  .join(' · '),
              })}
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
                  <th className="py-2 pr-3">{t('district.insights.monthly.table.month')}</th>
                  <th className="py-2 pr-3">{t('district.insights.monthly.table.activity')}</th>
                  <th className="py-2 pr-3">{t('district.insights.monthly.table.median')}</th>
                  <th className="py-2 pr-3">{t('district.insights.monthly.table.occupancy')}</th>
                  <th className="py-2">{t('district.insights.monthly.table.coverage')}</th>
                </tr>
              </thead>
              <tbody>
                {monthly.points.map((point) => (
                  <tr
                    key={point.monthKey}
                    data-selected-month={selectedMonth === point.monthKey ? 'true' : undefined}
                    aria-current={selectedMonth === point.monthKey ? 'true' : undefined}
                    className={`border-b border-[var(--border)]/60 ${
                      selectedMonth === point.monthKey ? 'bg-[var(--secondary)]/70' : ''
                    }`}
                  >
                    <td className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                      {formatMonthLabel(point.monthKey, locale)}
                      {point.isProvisional
                        ? ` · ${t('district.insights.monthly.provisional')}`
                        : ''}
                    </td>
                    <td className="py-2 pr-3 text-[var(--foreground)]">
                      {point.target
                        ? `${formatDecimal(point.target.activityPerStationDay, locale)} ${units.perDay}`
                        : t('district.format.noData')}
                    </td>
                    <td className="py-2 pr-3 text-[var(--foreground)]">
                      {point.cityMedian.activityPerStationDay === null
                        ? t('district.format.noData')
                        : `${formatDecimal(point.cityMedian.activityPerStationDay, locale)} ${units.perDay}`}
                    </td>
                    <td className="py-2 pr-3 text-[var(--foreground)]">
                      {formatRatioPercent(point.target?.occupancy ?? null, locale)}
                    </td>
                    <td className="py-2 text-[var(--muted)]">
                      {formatDistrictCoveragePercent(point.targetCoverage.coverageRatio, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid gap-3">
            {monthly.points.map((point) => {
              const targetActivity = point.target?.activityPerStationDay ?? null;
              const medianActivity = point.cityMedian.activityPerStationDay;
              const targetWidth =
                targetActivity !== null && maxActivity > 0
                  ? Math.max(2, (targetActivity / maxActivity) * 100)
                  : 0;
              const medianWidth =
                medianActivity !== null && maxActivity > 0
                  ? Math.max(2, (medianActivity / maxActivity) * 100)
                  : 0;

              return (
                <article key={point.monthKey} className="ui-surface-block">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[var(--foreground)]">
                      {formatMonthLabel(point.monthKey, locale)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                      {point.isProvisional ? (
                        <span className="ui-chip">
                          {t('district.insights.monthly.provisional')}
                        </span>
                      ) : null}
                      {point.target ? (
                        <span>
                          {t('district.insights.monthly.coverageInline', {
                            percent: formatDistrictCoveragePercent(
                              point.targetCoverage.coverageRatio,
                              locale,
                            ),
                            observed: formatInteger(point.targetCoverage.observedStations, locale),
                            total: formatInteger(point.targetCoverage.totalStations, locale),
                          })}
                        </span>
                      ) : (
                        <span>{t('district.insights.monthly.insufficientCoverage')}</span>
                      )}
                    </div>
                  </div>

                  {point.target ? (
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <div>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="text-[var(--muted)]">{districtName}</span>
                          <strong className="text-[var(--foreground)]">
                            {formatDecimal(point.target.activityPerStationDay, locale)} {units.perDay}
                          </strong>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--secondary)]">
                          <div
                            className="h-full rounded-full bg-[var(--primary)]"
                            style={{ width: `${targetWidth}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {t('district.insights.monthly.occupancy', {
                            value: formatRatioPercent(point.target.occupancy, locale),
                          })}
                        </p>
                      </div>
                      <div>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="text-[var(--muted)]">
                            {t('district.insights.monthly.cityMedian', {
                              count: formatInteger(point.cityMedian.districtsCount, locale),
                            })}
                          </span>
                          <strong className="text-[var(--foreground)]">
                            {medianActivity === null
                              ? t('district.format.noData')
                              : `${formatDecimal(medianActivity, locale)} ${units.perDay}`}
                          </strong>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--secondary)]">
                          <div
                            className="h-full rounded-full bg-[var(--foreground)]/45"
                            style={{ width: `${medianWidth}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {t('district.insights.monthly.medianOccupancy', {
                            value: formatRatioPercent(point.cityMedian.occupancy, locale),
                          })}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-[var(--muted)]">
                      {t('district.insights.monthly.noData')}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

export function DistrictReliabilitySection({
  reliability,
  locale = DEFAULT_LOCALE,
}: {
  reliability: DistrictReliabilityModel;
  locale?: Locale;
}) {
  const t = createDistrictTranslator(locale);
  const coverage = reliability.coverage;
  const isStale = reliability.dataState === 'stale';
  const isCurrent = reliability.dataState === 'ok' || reliability.dataState === 'partial';
  const snapshotLabel = reliability.recordedAt
    ? formatDistrictDateTimeLabel(reliability.recordedAt, locale)
    : t('district.format.noDate');

  return (
    <section className="ui-section-card" aria-labelledby="district-reliability-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="district-reliability-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('district.insights.reliability.heading')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('district.insights.reliability.intro')}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
            {reliability.hasSufficientEvidence
              ? t('district.insights.reliability.scoreLabel')
              : t('district.insights.reliability.insufficientLabel')}
          </p>
          <p className="text-3xl font-black text-[var(--foreground)]">
            {reliability.hasSufficientEvidence
              ? formatDistrictReliabilityScore(reliability.score, locale)
              : t('district.format.noScore')}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
        <span className="ui-chip">
          {t('district.insights.reliability.profiles', {
            covered: formatInteger(coverage.hourlyStationCount, locale),
            total: formatInteger(coverage.stationCount, locale),
          })}
        </span>
        <span className="ui-chip">
          {t('district.insights.reliability.hourlySamples', {
            count: formatInteger(coverage.hourlySampleCount, locale),
          })}
        </span>
        <span className="ui-chip">
          {t('district.insights.reliability.peakSamples', {
            count: formatInteger(coverage.peakHourSampleCount, locale),
          })}
        </span>
        <span className="ui-chip">
          {t('district.insights.reliability.episodes', {
            count: formatInteger(coverage.episodeCount, locale),
            stations: formatInteger(coverage.episodeStationCount, locale),
          })}
        </span>
        {coverage.episodeAverageEmptyMinutes !== null &&
        coverage.episodeMaxEmptyMinutes !== null ? (
          <span className="ui-chip">
            {t('district.insights.reliability.episodeEmpty', {
              average: formatDecimal(coverage.episodeAverageEmptyMinutes, locale),
              maximum: formatDecimal(coverage.episodeMaxEmptyMinutes, locale),
              count: formatInteger(coverage.emptyEpisodeCount, locale),
            })}
          </span>
        ) : null}
        {coverage.episodeAverageFullMinutes !== null &&
        coverage.episodeMaxFullMinutes !== null ? (
          <span className="ui-chip">
            {t('district.insights.reliability.episodeFull', {
              average: formatDecimal(coverage.episodeAverageFullMinutes, locale),
              maximum: formatDecimal(coverage.episodeMaxFullMinutes, locale),
              count: formatInteger(coverage.fullEpisodeCount, locale),
            })}
          </span>
        ) : null}
        <span className="ui-chip">
          {t('district.insights.reliability.period', {
            days: reliability.periods.hourlyDays,
          })}
        </span>
        <span className="ui-chip">
          {t('district.insights.snapshot', {
            date: snapshotLabel,
            stale: isStale ? t('district.insights.snapshot.staleSuffix') : '',
          })}
        </span>
      </div>

      {!isCurrent ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-xs leading-5 text-[var(--foreground)]"
        >
          <p className="font-semibold">
            {isStale
              ? t('district.insights.reliability.stale.title')
              : t('district.insights.reliability.freshness.title')}
          </p>
          <p className="mt-1 text-[var(--muted)]">
            {isStale
              ? t('district.insights.reliability.stale.body')
              : t('district.insights.reliability.freshness.body')}
          </p>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {reliability.components.map((component) => (
          <article key={component.key} className="ui-metric-card">
            <div className="flex items-baseline justify-between gap-2">
              <p className="stat-label">{component.label}</p>
              <span className="text-xs font-semibold text-[var(--muted)]">
                {formatDecimal(component.weight * 100, locale)}%
              </span>
            </div>
            <p className="mt-1 text-lg font-black text-[var(--foreground)]">
              {component.value === null
                ? t('district.format.noData')
                : formatRatioPercent(component.value, locale)}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{component.hint}</p>
            {component.weightedPoints !== null ? (
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t('district.insights.reliability.contribution', {
                  points: formatDecimal(component.weightedPoints, locale),
                })}
              </p>
            ) : null}
          </article>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/50 px-4 py-3 text-xs leading-5 text-[var(--muted)]">
        <p>
          <strong className="text-[var(--foreground)]">
            {t('district.insights.reliability.formula')}
          </strong>{' '}
          {reliability.formulaLabel}. {reliability.episodeFormulaLabel}.
        </p>
        <p className="mt-1">
          {t('district.insights.reliability.periodAndCoverage', {
            period: reliability.periods.label,
          })}
        </p>
      </div>

      {!reliability.hasSufficientEvidence ? (
        <div className="mt-3 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-xs leading-5 text-[var(--foreground)]">
          <p className="font-semibold">
            {t('district.insights.reliability.insufficient.title')}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--muted)]">
            {reliability.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
