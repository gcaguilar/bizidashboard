'use client';

import { useId, useMemo, useState } from 'react';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MetricCard, MetricGrid } from '@/components/ui/metric-card';
import { formatDecimal, formatInteger, formatPercent } from '@/lib/format';
import type { Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import {
  buildHourlyQuestions,
  formatHourlyCoverageDate,
  type HourlyCopy,
} from './hourly-copy';
import {
  formatHourLabel,
  formatWeekdayLabel,
  getDayTypePoints,
  HOURLY_PERIODS,
  type HourlyDayType,
  type HourlyPatternsModel,
  type HourlyPoint,
  type HourlyPeriodDays,
} from './hourly-model';

type HourlyPatternsViewProps = {
  model: HourlyPatternsModel;
  copy: HourlyCopy;
  locale: Locale;
  selectedPeriod: HourlyPeriodDays;
  onSelectPeriod: (period: HourlyPeriodDays) => void;
};

type DayTypeFilter = 'all' | HourlyDayType;
type MetricFilter = 'availability' | 'activity';

const CHART_WIDTH = 720;
const CHART_HEIGHT = 220;
const PAD_LEFT = 42;
const PAD_RIGHT = 14;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

function linePath(
  points: HourlyPoint[],
  valueOf: (point: HourlyPoint) => number | null,
  maxValue: number,
): string {
  let path = '';
  let drawing = false;
  for (const point of points) {
    const value = valueOf(point);
    if (value === null) {
      drawing = false;
      continue;
    }
    const x = PAD_LEFT + (point.hour / 23) * PLOT_WIDTH;
    const y = PAD_TOP + PLOT_HEIGHT - (Math.max(0, Math.min(maxValue, value)) / Math.max(0.0001, maxValue)) * PLOT_HEIGHT;
    path += `${drawing ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `;
    drawing = true;
  }
  return path.trim();
}

function HourlyChart({
  points,
  copy,
  ariaLabel,
  metric,
  locale,
}: {
  points: HourlyPoint[];
  copy: HourlyCopy;
  ariaLabel: string;
  metric: MetricFilter;
  locale: Locale;
}) {
  const reliable = points.filter((point) => point.reliable);
  const maxAvailability = Math.max(
    1,
    ...reliable.flatMap((point) => [point.bikesAvg ?? 0, point.anchorsAvg ?? 0]),
  );
  const maxActivity = Math.max(1, ...reliable.map((point) => point.demandAvg ?? 0));
  const maxValue = metric === 'availability' ? maxAvailability : maxActivity;
  const titleId = useId();
  const descId = useId();

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const hasPoints = reliable.length > 0;

  if (!hasPoints) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border)] px-3 py-6 text-center text-sm text-[var(--muted)]">
        {copy.hourlyEmpty}
      </p>
    );
  }

  const activityPath = metric === 'activity' ? linePath(points, (p) => p.demandAvg, maxValue) : '';
  const bikesPath =
    metric === 'availability' ? linePath(points, (p) => p.bikesAvg, maxValue) : '';
  const anchorsPath =
    metric === 'availability' ? linePath(points, (p) => p.anchorsAvg, maxValue) : '';

  return (
    <svg
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      role="img"
      aria-labelledby={`${titleId} ${descId}`}
      className="h-auto w-full overflow-visible"
    >
      <title id={titleId}>{ariaLabel}</title>
      <desc id={descId}>
        {metric === 'availability'
          ? `${copy.hourlyLegend.bikes} / ${copy.hourlyLegend.anchors}`
          : copy.hourlyLegend.activity}
      </desc>

      {yTicks.map((tick) => {
        const y = PAD_TOP + PLOT_HEIGHT - tick * PLOT_HEIGHT;
        const label =
          metric === 'availability'
            ? formatDecimal(tick * maxValue, locale)
            : formatDecimal(tick * maxValue, locale);
        return (
          <g key={tick}>
            <line
              x1={PAD_LEFT}
              x2={CHART_WIDTH - PAD_RIGHT}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeWidth={1}
              strokeDasharray={tick === 0 ? undefined : '3 4'}
            />
            <text
              x={PAD_LEFT - 6}
              y={y + 3}
              textAnchor="end"
              fontSize={9}
              fill="var(--muted-foreground)"
            >
              {label}
            </text>
          </g>
        );
      })}

      {Array.from({ length: 8 }, (_, index) => index * 3).map((hour) => {
        const x = PAD_LEFT + (hour / 23) * PLOT_WIDTH;
        return (
          <text
            key={hour}
            x={x}
            y={CHART_HEIGHT - 8}
            textAnchor="middle"
            fontSize={9}
            fill="var(--muted-foreground)"
          >
            {String(hour).padStart(2, '0')}
          </text>
        );
      })}

      {metric === 'availability' ? (
        <>
          <path
            d={bikesPath}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={anchorsPath}
            fill="none"
            stroke="var(--success)"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <path
          d={activityPath}
          fill="none"
          stroke="var(--warning)"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {reliable.map((point) => {
        const x = PAD_LEFT + (point.hour / 23) * PLOT_WIDTH;
        if (metric === 'availability') {
          const bikeY =
            PAD_TOP + PLOT_HEIGHT - ((point.bikesAvg ?? 0) / maxValue) * PLOT_HEIGHT;
          const anchorY =
            PAD_TOP + PLOT_HEIGHT - ((point.anchorsAvg ?? 0) / maxValue) * PLOT_HEIGHT;
          return (
            <g key={point.hour}>
              <circle cx={x} cy={bikeY} r={2.4} fill="var(--primary)" />
              <circle cx={x} cy={anchorY} r={2.4} fill="var(--success)" />
            </g>
          );
        }
        const y = PAD_TOP + PLOT_HEIGHT - ((point.demandAvg ?? 0) / maxValue) * PLOT_HEIGHT;
        return <circle key={point.hour} cx={x} cy={y} r={2.4} fill="var(--warning)" />;
      })}
    </svg>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
      <span
        aria-hidden="true"
        className="inline-block h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

function HourlyTable({
  points,
  copy,
  locale,
}: {
  points: HourlyPoint[];
  copy: HourlyCopy;
  locale: Locale;
}) {
  return (
    <details className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/40 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-[var(--foreground)]">
        {copy.tableTitle}
      </summary>
      <div className="mt-3 max-h-72 overflow-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-xs">
          <caption className="sr-only">{copy.tableCaption}</caption>
          <thead>
            <tr className="border-b border-[var(--border)] text-[var(--muted)]">
              <th scope="col" className="px-2 py-1.5 font-semibold">{copy.tableHeaders.hour}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{copy.tableHeaders.occupancy}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{copy.tableHeaders.bikes}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{copy.tableHeaders.anchors}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{copy.tableHeaders.activity}</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">{copy.tableHeaders.samples}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.hour} className="border-b border-[var(--border)]/60">
                <th scope="row" className="px-2 py-1.5 font-semibold text-[var(--foreground)]">
                  {formatHourLabel(point.hour)}
                </th>
                <td className="px-2 py-1.5 text-[var(--foreground)]">
                  {point.occupancyAvg === null ? '—' : formatPercent(point.occupancyAvg)}
                </td>
                <td className="px-2 py-1.5 text-[var(--foreground)]">
                  {point.bikesAvg === null ? '—' : formatDecimal(point.bikesAvg, locale)}
                </td>
                <td className="px-2 py-1.5 text-[var(--foreground)]">
                  {point.anchorsAvg === null ? '—' : formatDecimal(point.anchorsAvg, locale)}
                </td>
                <td className="px-2 py-1.5 text-[var(--foreground)]">
                  {point.demandAvg === null ? '—' : formatDecimal(point.demandAvg, locale)}
                </td>
                <td className="px-2 py-1.5 text-[var(--muted)]">
                  {formatInteger(point.sampleCount, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function WeeklyHeatmap({
  model,
  copy,
  metric,
  locale,
}: {
  model: HourlyPatternsModel;
  copy: HourlyCopy;
  metric: MetricFilter;
  locale: Locale;
}) {
  const cellMap = useMemo(() => {
    const map = new Map<string, (typeof model.heatmap)[number]>();
    for (const cell of model.heatmap) {
      map.set(`${cell.dayOfWeek}-${cell.hour}`, cell);
    }
    return map;
  }, [model.heatmap]);

  const reliableValues = model.heatmap
    .filter((cell) => cell.reliable)
    .map((cell) => (metric === 'availability' ? cell.occupancyAvg : cell.demandAvg))
    .filter((value): value is number => value !== null && Number.isFinite(value));
  const maxValue =
    metric === 'availability'
      ? 1
      : Math.max(1, ...reliableValues);
  const minValue = 0;
  const colorToken = metric === 'availability' ? 'var(--primary)' : 'var(--warning)';

  const intensityFor = (cell: (typeof model.heatmap)[number]): number | null => {
    if (!cell.reliable) return null;
    const value = metric === 'availability' ? cell.occupancyAvg : cell.demandAvg;
    if (value === null) return null;
    const ratio = (value - minValue) / Math.max(0.0001, maxValue - minValue);
    return Math.min(1, Math.max(0, ratio));
  };

  const days = [1, 2, 3, 4, 5, 6, 0];
  const scaleLow =
    metric === 'availability'
      ? copy.scaleAvailability('0%')
      : copy.scaleActivity(formatDecimal(0, locale));
  const scaleHigh =
    metric === 'availability'
      ? copy.scaleAvailability('100%')
      : copy.scaleActivity(formatDecimal(maxValue, locale));

  return (
    <div className="mt-3">
      <div className="overflow-x-auto pb-1">
        <table className="w-full min-w-[720px] border-separate border-spacing-[2px] text-xs">
          <caption className="sr-only">{copy.heatmapCaption(copy.metrics[metric])}</caption>
          <thead>
            <tr>
              <th scope="col" className="w-12 px-1 pb-1 text-left font-semibold text-[var(--muted)]">
                {copy.heatmapDayHeader}
              </th>
              {Array.from({ length: 24 }, (_, hour) => (
                <th
                  key={hour}
                  scope="col"
                  className="px-0.5 pb-1 text-center font-semibold text-[var(--muted)]"
                >
                  {hour % 2 === 0 ? String(hour).padStart(2, '0') : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((dayOfWeek) => {
              const dayLabel = formatWeekdayLabel(dayOfWeek, locale);
              return (
                <tr key={dayOfWeek}>
                  <th scope="row" className="pr-2 text-left font-semibold text-[var(--foreground)]">
                    {dayLabel}
                  </th>
                  {Array.from({ length: 24 }, (_, hour) => {
                    const cell = cellMap.get(`${dayOfWeek}-${hour}`);
                    const intensity = cell ? intensityFor(cell) : null;
                    const metricValue =
                      cell && intensity !== null
                        ? metric === 'availability'
                          ? formatPercent(cell.occupancyAvg ?? 0)
                          : formatDecimal(cell.demandAvg, locale)
                        : null;
                    const ariaLabel =
                      metricValue === null
                        ? copy.heatmapCellNoDataAria(dayLabel, formatHourLabel(hour))
                        : copy.heatmapCellAria(
                            dayLabel,
                            formatHourLabel(hour),
                            copy.metrics[metric],
                            metricValue,
                          );
                    const backgroundColor =
                      intensity === null
                        ? undefined
                        : `color-mix(in srgb, ${colorToken} ${Math.round(14 + intensity * 78)}%, var(--secondary))`;
                    return (
                      <td key={hour} className="p-0">
                        <span
                          className={`block h-5 w-full rounded-[3px] border ${
                            intensity === null
                              ? 'border-dashed border-[var(--border)] bg-transparent'
                              : 'border-transparent'
                          }`}
                          style={backgroundColor ? { backgroundColor } : undefined}
                          title={ariaLabel}
                        >
                          <span className="sr-only">{ariaLabel}</span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
        <span className="inline-flex items-center gap-2">
          <span>{scaleLow}</span>
          <span
            aria-hidden="true"
            className="inline-block h-2 w-24 rounded-full"
            style={{
              background: `linear-gradient(90deg, color-mix(in srgb, ${colorToken} 14%, var(--secondary)), ${colorToken})`,
            }}
          />
          <span>{scaleHigh}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 rounded-[3px] border border-dashed border-[var(--border)]"
          />
          {copy.heatmapNoData}
        </span>
      </div>
    </div>
  );
}

function StationList({
  title,
  stations,
  detail,
  copy,
}: {
  title: string;
  stations: HourlyPatternsModel['stationsByActivity'];
  detail: (station: HourlyPatternsModel['stationsByActivity'][number]) => string;
  copy: HourlyCopy;
}) {
  return (
    <div className="ui-surface-block">
      <h3 className="text-sm font-black text-[var(--foreground)]">{title}</h3>
      {stations.length === 0 ? (
        <p className="mt-2 text-xs text-[var(--muted)]">{copy.stationEmpty}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {stations.slice(0, 5).map((station) => (
            <li key={station.id}>
              <TrackedLink
                href={appRoutes.stationDetail(station.id)}
                navigationEvent={{
                  source: 'horarios_stations',
                  destination: 'station_detail',
                  module: 'hourly_patterns',
                  transitionKind: 'within_public',
                }}
                className="block rounded-lg px-2 py-1.5 transition hover:bg-[var(--secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
              >
                <span className="block text-sm font-semibold text-[var(--foreground)]">
                  {station.name}
                </span>
                <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                  {detail(station)}
                </span>
              </TrackedLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HourlyPatternsView({
  model,
  copy,
  locale,
  selectedPeriod,
  onSelectPeriod,
}: HourlyPatternsViewProps) {
  const [dayType, setDayType] = useState<DayTypeFilter>('all');
  const [metric, setMetric] = useState<MetricFilter>('availability');
  const points = useMemo(() => getDayTypePoints(model, dayType), [model, dayType]);
  const questions = useMemo(() => buildHourlyQuestions(model, copy, locale), [model, copy, locale]);
  const coverage = model.coverage;

  const dayTypeLabel =
    dayType === 'all' ? copy.dayTypes.all : dayType === 'weekday' ? copy.dayTypes.weekday : copy.dayTypes.weekend;

  return (
    <div className="space-y-4">
      <section className="ui-section-card" aria-labelledby="hourly-periods-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="hourly-periods-heading" className="text-lg font-black text-[var(--foreground)]">
              {copy.coverageTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{copy.periodNote}</p>
          </div>
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={copy.periodLabel}
          >
            {HOURLY_PERIODS.map((period) => (
              <Button
                key={period}
                variant={selectedPeriod === period ? 'default' : 'chip'}
                size="sm"
                className="min-h-11 sm:min-h-9"
                aria-pressed={selectedPeriod === period}
                onClick={() => onSelectPeriod(period)}
              >
                {copy.periodOptions[period]}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
          <span className="ui-chip">
            {copy.coverageObserved(
              formatInteger(coverage.observedDays, locale),
              formatInteger(coverage.periodDays, locale),
            )}
          </span>
          <span className="ui-chip">
            {copy.coverageHeatmap(
              formatInteger(coverage.heatmapCellsReliable, locale),
              formatInteger(coverage.totalHeatmapCells, locale),
            )}
          </span>
          <span className="ui-chip">
            {copy.coverageStations(formatInteger(coverage.observedStations, locale))}
          </span>
          <span className="ui-chip">
            {copy.coverageSamples(formatInteger(coverage.sampleCount, locale))}
          </span>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          {coverage.firstAt && coverage.lastAt
            ? copy.coverageWindow(
                formatHourlyCoverageDate(coverage.firstAt, locale),
                formatHourlyCoverageDate(coverage.lastAt, locale),
              )
            : copy.coverageMissingWindow}
        </p>
      </section>

      {!model.hasData ? (
        <DataStateNotice
          state="empty"
          locale={locale}
          title={copy.emptyTitle}
          description={copy.emptyBody}
          href={appRoutes.statsEstaciones()}
          actionLabel={copy.ctaStations}
        />
      ) : (
        <>
          {coverage.isPartial ? (
            <DataStateNotice
              state="partial"
              compact
              locale={locale}
              title={copy.partialTitle}
              description={copy.partialBody(
                formatInteger(coverage.observedDays, locale),
                formatInteger(coverage.periodDays, locale),
              )}
            />
          ) : null}

          <MetricGrid columns={4} className="mt-0">
            <MetricCard
              label={copy.metricPeakActivity}
              value={
                model.summary.peakActivityHour === null
                  ? copy.noData
                  : formatHourLabel(model.summary.peakActivityHour)
              }
              detail={
                model.summary.peakActivityValue === null
                  ? copy.noData
                  : `${formatDecimal(model.summary.peakActivityValue, locale)} ${copy.activityUnit}`
              }
            />
            <MetricCard
              label={copy.metricPeakBikes}
              value={
                model.summary.peakBikesHour === null
                  ? copy.noData
                  : formatHourLabel(model.summary.peakBikesHour)
              }
              detail={
                model.summary.peakBikesValue === null
                  ? copy.noData
                  : formatDecimal(model.summary.peakBikesValue, locale)
              }
            />
            <MetricCard
              label={copy.hourlyLegend.occupancy}
              value={
                model.summary.avgOccupancy === null
                  ? copy.noData
                  : formatPercent(model.summary.avgOccupancy)
              }
              detail={copy.metrics.availability}
            />
            <MetricCard
              label={copy.metricCoverage}
              value={formatPercent(coverage.ratio)}
              detail={copy.coverageObserved(
                formatInteger(coverage.observedDays, locale),
                formatInteger(coverage.periodDays, locale),
              )}
            />
          </MetricGrid>

          <Card variant="section">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                  {copy.eyebrow}
                </p>
                <h2 className="mt-1 text-xl font-black text-[var(--foreground)]">
                  {copy.hourlyTitle}
                </h2>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--muted)]">
                  {copy.hourlyDescription}
                </p>
              </div>
              <div className="space-y-2">
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="group"
                  aria-label={copy.dayTypeLabel}
                >
                  {(['all', 'weekday', 'weekend'] as const).map((option) => (
                    <Button
                      key={option}
                      variant={dayType === option ? 'default' : 'chip'}
                      size="sm"
                      className="min-h-11 sm:min-h-9"
                      aria-pressed={dayType === option}
                      onClick={() => setDayType(option)}
                    >
                      {option === 'all'
                        ? copy.dayTypes.all
                        : option === 'weekday'
                          ? copy.dayTypes.weekday
                          : copy.dayTypes.weekend}
                    </Button>
                  ))}
                </div>
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="group"
                  aria-label={copy.metricLabel}
                >
                  {(['availability', 'activity'] as const).map((option) => (
                    <Button
                      key={option}
                      variant={metric === option ? 'default' : 'chip'}
                      size="sm"
                      className="min-h-11 sm:min-h-9"
                      aria-pressed={metric === option}
                      onClick={() => setMetric(option)}
                    >
                      {copy.metrics[option]}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-[var(--muted)]">
              {copy.metricDescriptions[metric]}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-4">
              {metric === 'availability' ? (
                <>
                  <LegendSwatch color="var(--primary)" label={copy.hourlyLegend.bikes} />
                  <LegendSwatch color="var(--success)" label={copy.hourlyLegend.anchors} />
                </>
              ) : (
                <LegendSwatch color="var(--warning)" label={copy.hourlyLegend.activity} />
              )}
            </div>

            <div className="mt-3">
              <HourlyChart
                points={points}
                copy={copy}
                metric={metric}
                locale={locale}
                ariaLabel={copy.hourlyAria(dayTypeLabel, copy.metrics[metric])}
              />
            </div>
            <HourlyTable points={points} copy={copy} locale={locale} />
          </Card>

          <Card variant="section">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-[var(--foreground)]">
                  {copy.heatmapTitle}
                </h2>
                <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--muted)]">
                  {copy.heatmapDescription}
                </p>
              </div>
              <span className="ui-chip">{copy.metrics[metric]}</span>
            </div>
            <WeeklyHeatmap model={model} copy={copy} metric={metric} locale={locale} />
          </Card>

          <section className="ui-section-card" aria-labelledby="hourly-questions-heading">
            <h2 id="hourly-questions-heading" className="text-xl font-black text-[var(--foreground)]">
              {copy.questionsTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{copy.questionsIntro}</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {questions.map((item) => (
                <article key={item.id} className="ui-surface-block">
                  <h3 className="text-sm font-black text-[var(--foreground)]">{item.question}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{item.answer}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="ui-section-card" aria-labelledby="hourly-stations-heading">
            <h2 id="hourly-stations-heading" className="text-xl font-black text-[var(--foreground)]">
              {copy.stationsTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{copy.stationsIntro}</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <StationList
                title={copy.activityStationsTitle}
                stations={model.stationsByActivity}
                detail={(station) =>
                  copy.stationActivityDetail(
                    formatDecimal(station.demandAvg, locale),
                    formatPercent(station.occupancyAvg),
                  )
                }
                copy={copy}
              />
              <StationList
                title={copy.riskStationsTitle}
                stations={model.stationsByRisk}
                detail={(station) =>
                  copy.stationRiskDetail(
                    formatPercent(station.emptyShare),
                    formatPercent(station.fullShare),
                  )
                }
                copy={copy}
              />
            </div>
          </section>
        </>
      )}

      <section className="ui-section-card" aria-labelledby="hourly-method-heading">
        <h2 id="hourly-method-heading" className="text-xl font-black text-[var(--foreground)]">
          {copy.methodologyTitle}
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[var(--muted)]">
          {copy.methodologyNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
