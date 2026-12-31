'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { TrackedLink } from '@/app/_components/TrackedLink';
import {
  ACTIVITY_TREND_RANGES,
  DEFAULT_ACTIVITY_TREND_RANGE,
  buildActivityTrendView,
  type ActivityTrendRange,
  type ActivityTrendView,
} from '@/lib/activity-trend';
import {
  formatActivityTrendDay,
  formatActivityTrendMessage,
  type ActivityTrendMessageKey,
} from '@/lib/activity-trend-copy';
import { buildFilterChangeEvent, buildQualityEvent, trackEvent } from '@/lib/analytics';
import { formatDecimal, formatInteger, formatRatioDelta } from '@/lib/format';
import { useT } from '@/lib/i18n/use-locale';
import { useInstanceConfig } from '@/lib/instance-context';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';
import { activityTrendQueryOptions } from '@/server-functions/activity-trend';

const RANGE_LABEL_KEYS: Record<ActivityTrendRange, ActivityTrendMessageKey> = {
  '7': 'activityTrend.range.7',
  '30': 'activityTrend.range.30',
  '90': 'activityTrend.range.90',
  all: 'activityTrend.range.all',
};

const RANGE_ANALYTICS_VALUES: Record<ActivityTrendRange, string> = {
  '7': 'last_7_days',
  '30': 'last_30_days',
  '90': 'last_90_days',
  all: 'all_history',
};

function EvolutionLink() {
  const { locale } = useT();

  return (
    <TrackedLink
      href={appRoutes.statsEvolucion()}
      ctaEvent={{
        source: 'home_activity_trend',
        ctaId: 'open_evolution',
        destination: 'stats_evolution',
        sourceRole: 'home',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      }}
      className="ui-inline-action"
    >
      {formatActivityTrendMessage(locale, 'activityTrend.link.evolution')}
    </TrackedLink>
  );
}

function ActivityTrendChart({
  view,
  locale,
  cityName,
}: {
  view: ActivityTrendView;
  locale: ReturnType<typeof useT>['locale'];
  cityName: string;
}) {
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const descId = `activity-trend-chart-desc-${baseId}`;
  const units = getActivityIndexUnits(locale);
  const msg = (key: ActivityTrendMessageKey, params?: Record<string, string | number>) =>
    formatActivityTrendMessage(locale, key, params);
  const rangeLabel = msg(RANGE_LABEL_KEYS[view.range]);
  const chartTitle = msg('activityTrend.chart.title', { range: rangeLabel });
  const chartDescription = msg('activityTrend.chart.desc');

  const formatAverage = (value: number | null) =>
    value === null ? '—' : `${formatDecimal(value, locale)} ${units.perDay}`;
  const formatValue = (value: number | null) =>
    value === null ? '—' : `${formatInteger(Math.round(value), locale)} ${units.perDay}`;

  const chartAriaLabel = msg('activityTrend.chart.aria', {
    city: cityName,
    range: rangeLabel,
    average: formatAverage(view.stats.average),
    max: formatValue(view.stats.max),
    min: formatValue(view.stats.min),
    incomplete: view.stats.incompleteDays,
    missing: view.stats.missingDays,
  });

  const width = 640;
  const height = 220;
  const left = 46;
  const right = 8;
  const top = 12;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const baseline = top + plotHeight;
  const maxValue = Math.max(
    1,
    ...view.points.map((point) => point.demandScore ?? 0),
  );
  const slot = view.points.length > 0 ? plotWidth / view.points.length : plotWidth;
  const barWidth = Math.max(1, Math.min(18, slot * 0.72));
  const ticks = [0, 0.5, 1];
  const maxTicks = view.points.length <= 7 ? view.points.length : 5;
  const tickIndexes = new Set<number>();
  for (let index = 0; index < maxTicks; index += 1) {
    if (view.points.length === 0) break;
    tickIndexes.add(
      maxTicks === 1
        ? 0
        : Math.round((index * (view.points.length - 1)) / (maxTicks - 1)),
    );
  }

  return (
    <figure className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={chartAriaLabel}
        aria-describedby={descId}
        className="h-56 w-full"
      >
        <title>{chartTitle}</title>
        <desc id={descId}>{chartDescription}</desc>

        {ticks.map((ratio) => {
          const y = baseline - ratio * plotHeight;
          const tickValue = Math.round(maxValue * ratio);
          return (
            <g key={ratio}>
              <line
                x1={left}
                y1={y}
                x2={width - right}
                y2={y}
                stroke="var(--border)"
                strokeWidth={1}
                strokeDasharray={ratio === 0 ? undefined : '3 3'}
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={left - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--muted)"
              >
                {formatInteger(tickValue, locale)}
              </text>
            </g>
          );
        })}

        {view.points.map((point, index) => {
          const centerX = left + index * slot + slot / 2;
          const dayLabel = formatActivityTrendDay(point.day, locale);

          if (point.status === 'missing' || point.demandScore === null) {
            const half = Math.max(1, barWidth / 2);
            return (
              <g key={point.day} data-day={point.day} data-status="missing">
                <line
                  x1={centerX - half}
                  x2={centerX + half}
                  y1={baseline}
                  y2={baseline}
                  stroke="var(--muted)"
                  strokeWidth={1.5}
                  strokeDasharray="2 2"
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{`${dayLabel} · ${msg('activityTrend.chart.legend.missing')}`}</title>
                </line>
              </g>
            );
          }

          const isIncomplete = point.status === 'incomplete';
          const barHeight = Math.max(2, (point.demandScore / maxValue) * plotHeight);
          const x = left + index * slot + (slot - barWidth) / 2;
          const y = baseline - barHeight;
          const statusLabel = msg(
            isIncomplete
              ? 'activityTrend.chart.legend.incomplete'
              : 'activityTrend.chart.legend.complete',
          );

          return (
            <g key={point.day} data-day={point.day} data-status={point.status}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={Math.min(2, barWidth / 2)}
                fill={
                  isIncomplete
                    ? 'color-mix(in srgb, var(--primary) 38%, transparent)'
                    : 'var(--primary)'
                }
                stroke={isIncomplete ? 'var(--warning)' : undefined}
                strokeWidth={isIncomplete ? 1 : undefined}
                strokeDasharray={isIncomplete ? '3 2' : undefined}
                vectorEffect="non-scaling-stroke"
              >
                <title>{`${formatActivityTrendDay(point.day, locale, true)} · ${formatInteger(
                  Math.round(point.demandScore),
                  locale,
                )} ${units.perDay} · ${statusLabel}`}</title>
              </rect>
            </g>
          );
        })}

        {[...tickIndexes].map((index) => {
          const point = view.points[index];
          if (!point) return null;
          return (
            <text
              key={`tick-${point.day}`}
              x={left + index * slot + slot / 2}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fill="var(--muted)"
            >
              {formatActivityTrendDay(point.day, locale)}
            </text>
          );
        })}
      </svg>

      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-3 rounded-sm bg-[var(--primary)]"
          />
          {msg('activityTrend.chart.legend.complete')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-3 rounded-sm border border-dashed border-[var(--warning)] bg-[var(--primary)]/35"
          />
          {msg('activityTrend.chart.legend.incomplete')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block w-3 border-t-2 border-dashed border-[var(--muted)]"
          />
          {msg('activityTrend.chart.legend.missing')}
        </span>
      </figcaption>

      <details className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs">
        <summary className="cursor-pointer font-semibold text-[var(--foreground)]">
          {msg('activityTrend.chart.table.summary')}
        </summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">
              {msg('activityTrend.chart.table.caption', { range: rangeLabel })}
            </caption>
            <thead>
              <tr className="text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
                <th scope="col" className="py-1 pr-2 font-semibold">
                  {msg('activityTrend.chart.table.day')}
                </th>
                <th scope="col" className="py-1 pr-2 font-semibold">
                  {msg('activityTrend.chart.table.activity')}
                </th>
                <th scope="col" className="py-1 font-semibold">
                  {msg('activityTrend.chart.table.status')}
                </th>
              </tr>
            </thead>
            <tbody>
              {view.points.map((point) => (
                <tr
                  key={point.day}
                  data-day={point.day}
                  data-status={point.status}
                  className="border-t border-[var(--border)] text-[var(--foreground)]"
                >
                  <td className="py-1 pr-2">{formatActivityTrendDay(point.day, locale, true)}</td>
                  <td className="py-1 pr-2">
                    {point.demandScore === null
                      ? '—'
                      : `${formatInteger(Math.round(point.demandScore), locale)} ${units.perDay}`}
                  </td>
                  <td className="py-1 text-[var(--muted)]">
                    {msg(
                      point.status === 'complete'
                        ? 'activityTrend.chart.table.complete'
                        : point.status === 'incomplete'
                          ? 'activityTrend.chart.table.incomplete'
                          : 'activityTrend.chart.table.missing',
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function ContentLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mt-4 flex h-56 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-6 text-center text-sm text-[var(--muted)]"
    >
      {label}
    </div>
  );
}

export function ActivityTrendContent() {
  const { locale } = useT();
  const instance = useInstanceConfig();
  const [range, setRange] = useState<ActivityTrendRange>(DEFAULT_ACTIVITY_TREND_RANGE);
  const reportedErrorRef = useRef(false);
  const reportedEmptyRef = useRef(false);
  const msg = (key: ActivityTrendMessageKey, params?: Record<string, string | number>) =>
    formatActivityTrendMessage(locale, key, params);

  const query = useQuery(activityTrendQueryOptions());
  const payload = query.data;
  const view = useMemo(
    () => (payload ? buildActivityTrendView(payload, range) : null),
    [payload, range],
  );
  const loadFailed = query.isError || payload?.status === 'error';

  useEffect(() => {
    if (!loadFailed || reportedErrorRef.current) {
      return;
    }

    reportedErrorRef.current = true;
    captureExceptionWithContext(
      query.error ?? new Error('Activity trend payload unavailable'),
      {
        area: 'home.activity_trend',
        operation: 'load',
        extra: { status: payload?.status ?? 'error' },
      },
    );
    trackEvent(
      buildQualityEvent('data_load_error', {
        surface: 'public',
        routeKey: 'home',
        source: 'home_activity_trend',
        module: 'home_activity_trend',
        feature: 'activity_trend',
        operation: 'load',
        errorCategory: 'network',
        result: 'error',
      }),
    );
  }, [loadFailed, payload?.status, query.error]);

  useEffect(() => {
    if (payload?.status !== 'empty' || reportedEmptyRef.current) {
      return;
    }

    reportedEmptyRef.current = true;
    trackEvent(
      buildQualityEvent('empty_state_view', {
        surface: 'public',
        routeKey: 'home',
        source: 'home_activity_trend',
        module: 'home_activity_trend',
        feature: 'activity_trend',
        section: 'home',
      }),
    );
  }, [payload?.status]);

  const handleRangeChange = (nextRange: ActivityTrendRange) => {
    if (nextRange === range) {
      return;
    }

    setRange(nextRange);
    trackEvent(
      buildFilterChangeEvent({
        surface: 'public',
        routeKey: 'home',
        module: 'home_activity_trend',
        source: 'home_activity_trend',
        destination: RANGE_ANALYTICS_VALUES[nextRange],
        filterCategory: 'time_window',
        filterAction: 'select',
      }),
    );
  };

  if (query.isPending && !payload) {
    return <ContentLoading label={msg('activityTrend.loading')} />;
  }

  if (loadFailed) {
    return (
      <div
        className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-4"
        role="alert"
      >
        <p className="text-sm font-semibold text-[var(--foreground)]">
          {msg('activityTrend.error.title')}
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {msg('activityTrend.error.description')}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            variant="chip"
            size="sm"
            onClick={() => {
              reportedErrorRef.current = false;
              void query.refetch();
            }}
          >
            {msg('activityTrend.error.retry')}
          </Button>
          <EvolutionLink />
        </div>
      </div>
    );
  }

  if (!payload || payload.status === 'empty') {
    return (
      <div
        className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-4"
        role="status"
      >
        <p className="text-sm font-semibold text-[var(--foreground)]">
          {msg('activityTrend.empty.title')}
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {msg('activityTrend.empty.description')}
        </p>
        <div className="mt-3">
          <EvolutionLink />
        </div>
      </div>
    );
  }

  const units = getActivityIndexUnits(locale);
  const stats = view?.stats;
  const notices: string[] = [];
  if (stats) {
    if (stats.incompleteDays > 0) {
      notices.push(msg('activityTrend.notice.incomplete', { count: stats.incompleteDays }));
    }
    if (stats.missingDays > 0) {
      notices.push(msg('activityTrend.notice.missing', { count: stats.missingDays }));
    }
    if (notices.length === 0) {
      notices.push(msg('activityTrend.notice.complete'));
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div
          role="group"
          aria-label={msg('activityTrend.range.label')}
          className="flex flex-wrap gap-2 [&_button]:min-h-11"
        >
          {ACTIVITY_TREND_RANGES.map((option) => {
            const isActive = option === range;
            return (
              <Button
                key={option}
                variant="chip"
                size="sm"
                aria-pressed={isActive}
                style={isActive ? { background: 'var(--primary)', color: 'var(--primary-foreground)' } : undefined}
                onClick={() => handleRangeChange(option)}
                className={
                  isActive
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm hover:border-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)]'
                    : ''
                }
              >
                {msg(RANGE_LABEL_KEYS[option])}
              </Button>
            );
          })}
        </div>
        <EvolutionLink />
      </div>

      {!view || !view.hasData || !stats ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-6 text-center text-sm text-[var(--muted)]"
        >
          {msg('activityTrend.windowEmpty')}
        </p>
      ) : (
        <div aria-live="polite">
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                {msg('activityTrend.stats.average')}
              </dt>
              <dd className="mt-1 text-lg font-black text-[var(--foreground)]">
                {stats.average === null ? '—' : formatDecimal(stats.average, locale)}
                {stats.average !== null ? (
                  <span className="ml-1 text-[11px] font-normal text-[var(--muted)]">
                    {units.perDay}
                  </span>
                ) : null}
              </dd>
              <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                {msg('activityTrend.stats.completeDays', { count: stats.completeDays })}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                {msg('activityTrend.stats.max')}
              </dt>
              <dd className="mt-1 text-lg font-black text-[var(--foreground)]">
                {stats.max === null ? '—' : formatInteger(Math.round(stats.max), locale)}
                {stats.max !== null ? (
                  <span className="ml-1 text-[11px] font-normal text-[var(--muted)]">
                    {units.perDay}
                  </span>
                ) : null}
              </dd>
              {stats.maxDay ? (
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                  {formatActivityTrendDay(stats.maxDay, locale, true)}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                {msg('activityTrend.stats.min')}
              </dt>
              <dd className="mt-1 text-lg font-black text-[var(--foreground)]">
                {stats.min === null ? '—' : formatInteger(Math.round(stats.min), locale)}
                {stats.min !== null ? (
                  <span className="ml-1 text-[11px] font-normal text-[var(--muted)]">
                    {units.perDay}
                  </span>
                ) : null}
              </dd>
              {stats.minDay ? (
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                  {formatActivityTrendDay(stats.minDay, locale, true)}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2">
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                {msg('activityTrend.stats.variation')}
              </dt>
              <dd className="mt-1 text-lg font-black text-[var(--foreground)]">
                {stats.equivalentVariation === null
                  ? '—'
                  : formatRatioDelta(stats.equivalentVariation)}
              </dd>
              <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                {stats.equivalentVariation === null
                  ? msg('activityTrend.stats.noEquivalent')
                  : msg('activityTrend.stats.variationVs')}
              </p>
            </div>
          </dl>

          <p className="mt-2 text-xs text-[var(--muted)]">
            {msg('activityTrend.stats.onlyComplete')}
          </p>

          <div className="mt-2 space-y-1 text-xs text-[var(--muted)]">
            {notices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
          </div>

          <ActivityTrendChart view={view} locale={locale} cityName={instance.cityName} />
        </div>
      )}
    </div>
  );
}
