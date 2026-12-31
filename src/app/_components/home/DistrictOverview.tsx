'use client';

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { Button } from '@/components/ui/button';
import {
  buildEntitySelectEvent,
  buildFilterChangeEvent,
  buildQualityEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';
import { formatDecimal } from '@/lib/format';
import {
  buildDistrictOverviewRanking,
  DISTRICT_OVERVIEW_METRICS,
  type DistrictOverviewData,
  type DistrictOverviewMetric,
  type DistrictOverviewRankingEntry,
} from '@/lib/home-district-overview';
import { formatDistrictDateLabel } from '@/lib/i18n/districts';
import {
  createHomeDistrictOverviewTranslator,
  type HomeDistrictOverviewMessageKey,
} from '@/lib/i18n/home-district-overview';
import { useT } from '@/lib/i18n/use-locale';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import { getDistrictOverviewData } from '@/server-functions/district-overview';

type LoadStatus = 'idle' | 'success' | 'error';

const EMPTY_DISTRICTS: DistrictOverviewData['districts'] = [];

const METRIC_TITLE_KEYS: Record<DistrictOverviewMetric, HomeDistrictOverviewMessageKey> = {
  availability: 'home.districts.metric.availability.title',
  activity: 'home.districts.metric.activity.title',
  problems: 'home.districts.metric.problems.title',
};

const METRIC_LABEL_KEYS: Record<DistrictOverviewMetric, HomeDistrictOverviewMessageKey> = {
  availability: 'home.districts.metric.availability',
  activity: 'home.districts.metric.activity',
  problems: 'home.districts.metric.problems',
};

const METRIC_DEFINITION_KEYS: Record<DistrictOverviewMetric, HomeDistrictOverviewMessageKey> = {
  availability: 'home.districts.metric.availability.definition',
  activity: 'home.districts.metric.activity.definition',
  problems: 'home.districts.metric.problems.definition',
};

function formatShareNumber(share: number | null, locale: 'es' | 'en'): string {
  if (share === null || !Number.isFinite(share)) return '—';
  return formatDecimal(share * 100, locale);
}

function getBarWidthPercent(
  entry: DistrictOverviewRankingEntry,
  metric: DistrictOverviewMetric,
  maxValue: number,
): number {
  if (metric === 'activity') {
    if (maxValue <= 0) return 6;
    return Math.max(6, Math.min(100, Math.round((entry.value / maxValue) * 100)));
  }
  return Math.max(6, Math.min(100, Math.round(entry.value * 100)));
}

function formatRankingValue(
  entry: DistrictOverviewRankingEntry,
  metric: DistrictOverviewMetric,
  locale: 'es' | 'en',
  t: ReturnType<typeof createHomeDistrictOverviewTranslator>,
): string {
  if (metric === 'activity') {
    return t('home.districts.bar.value.activity', {
      value: formatDecimal(entry.value, locale),
      unit: getActivityIndexUnits(locale).total,
    });
  }

  const percent = formatShareNumber(entry.value, locale);
  return metric === 'availability'
    ? t('home.districts.bar.value.availability', { percent })
    : t('home.districts.bar.value.problems', { percent });
}

function formatRankingDetail(
  entry: DistrictOverviewRankingEntry,
  metric: DistrictOverviewMetric,
  locale: 'es' | 'en',
  t: ReturnType<typeof createHomeDistrictOverviewTranslator>,
): string {
  if (metric === 'activity') {
    return t('home.districts.bar.detail.activity', {
      count: entry.coverage.observedStations,
    });
  }

  if (metric === 'availability') {
    return t('home.districts.bar.detail.availability', {
      covered: entry.coverage.observedStations,
      total: entry.coverage.totalStations,
    });
  }

  const { problem } = entry.district;
  const detail = t('home.districts.bar.detail.problems', {
    empty: formatShareNumber(problem.emptyShare, locale),
    full: formatShareNumber(problem.fullShare, locale),
  });

  if (problem.kind === 'empty') {
    return `${detail} · ${t('home.districts.problem.empty', {
      percent: formatShareNumber(problem.share, locale),
    })}`;
  }
  if (problem.kind === 'full') {
    return `${detail} · ${t('home.districts.problem.full', {
      percent: formatShareNumber(problem.share, locale),
    })}`;
  }
  return detail;
}

function getMetricPeriodLabel(
  data: DistrictOverviewData,
  metric: DistrictOverviewMetric,
  locale: 'es' | 'en',
  t: ReturnType<typeof createHomeDistrictOverviewTranslator>,
): string {
  if (metric === 'activity') {
    const { rankingStart, rankingEnd } = data.periods;
    const period =
      rankingStart && rankingEnd
        ? `${formatDistrictDateLabel(rankingStart, locale)} – ${formatDistrictDateLabel(
            rankingEnd,
            locale,
          )}`
        : t('home.districts.metric.activity.periodUndated');
    return t('home.districts.metric.activity.period', { period });
  }

  return t(
    metric === 'availability'
      ? 'home.districts.metric.availability.period'
      : 'home.districts.metric.problems.period',
    { days: data.periods.hourlyDays },
  );
}

/**
 * Independent, lazy-loaded home block for the districts ranking. It has no
 * props and owns its own server function, cache, copy and analytics events.
 * The district selector navigates to the real public district profile.
 */
export function DistrictOverview() {
  const { locale } = useT();
  const t = createHomeDistrictOverviewTranslator(locale);
  const navigate = useNavigate();
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const sectionRef = useRef<HTMLElement | null>(null);
  const metricSelectId = useId();
  const districtSelectId = useId();
  const [isVisible, setIsVisible] = useState(false);
  const [status, setStatus] = useState<LoadStatus>('idle');
  const [data, setData] = useState<DistrictOverviewData | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [metric, setMetric] = useState<DistrictOverviewMetric>('availability');

  useEffect(() => {
    if (isVisible) return;
    const node = sectionRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      const timer = setTimeout(() => setIsVisible(true), 0);
      return () => clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible || data !== null) return;
    let cancelled = false;

    getDistrictOverviewData()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setStatus('success');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('error');
        trackEvent(
          buildQualityEvent('data_load_error', {
            surface: 'public',
            routeKey,
            source: 'home_district_overview',
            module: 'home_districts',
            feature: 'district_overview',
            operation: 'load',
            errorCategory: 'network',
            result: 'error',
          }),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [data, isVisible, retryKey, routeKey]);

  const districts = data?.districts ?? EMPTY_DISTRICTS;
  const sortedDistricts = useMemo(
    () => [...districts].sort((left, right) => left.name.localeCompare(right.name, locale)),
    [districts, locale],
  );
  const ranking = useMemo(
    () => (data ? buildDistrictOverviewRanking(data, metric) : []),
    [data, metric],
  );
  const maxRankingValue = Math.max(0, ...ranking.map((entry) => entry.value));

  useEffect(() => {
    if (status !== 'success' || districts.length > 0) return;
    trackEvent(
      buildQualityEvent('empty_state_view', {
        surface: 'public',
        routeKey,
        source: 'home_district_overview',
        module: 'home_districts',
        feature: 'district_overview',
        section: 'overview',
      }),
    );
  }, [districts.length, routeKey, status]);

  const handleMetricChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextMetric = event.target.value as DistrictOverviewMetric;
    if (!DISTRICT_OVERVIEW_METRICS.includes(nextMetric)) return;
    setMetric(nextMetric);
    trackEvent(
      buildFilterChangeEvent({
        surface: 'public',
        routeKey,
        module: 'home_districts',
        source: 'home_district_metric',
        destination: nextMetric,
        timeWindow: nextMetric === 'activity' ? 'ranking_window' : '30d',
        filterCategory: 'district_ranking_metric',
        filterAction: 'select',
      }),
    );
  };

  const handleDistrictNavigate = (event: ChangeEvent<HTMLSelectElement>) => {
    const slug = event.target.value;
    if (!slug) return;
    trackEvent(
      buildEntitySelectEvent({
        surface: 'public',
        routeKey,
        entityType: 'district',
        source: 'home_district_selector',
        module: 'home_districts',
      }),
    );
    void navigate({ to: appRoutes.districtDetail(slug) });
  };

  const metricLabel = t(METRIC_LABEL_KEYS[metric]);
  const metricTitle = t(METRIC_TITLE_KEYS[metric]);
  const definition = t(METRIC_DEFINITION_KEYS[metric]);
  const period = data ? getMetricPeriodLabel(data, metric, locale, t) : '';

  return (
    <section
      ref={sectionRef}
      className="ui-section-card h-full min-w-0"
      aria-labelledby="home-districts-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            {t('home.districts.kicker')}
          </p>
          <h2
            id="home-districts-title"
            className="mt-1 text-xl font-black leading-tight text-[var(--foreground)]"
          >
            {t('home.districts.title')}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{t('home.districts.subtitle')}</p>
        </div>
        <TrackedLink
          href={appRoutes.statsBarrios()}
          ctaEvent={{
            source: 'home_district_overview',
            ctaId: 'open_all_districts',
            destination: 'stats_barrios',
            module: 'home_districts',
            sourceRole: 'home',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          className="ui-inline-action shrink-0 text-xs"
        >
          {t('home.districts.link.all')}
        </TrackedLink>
      </div>

      {status === 'idle' ? (
        <div
          role="status"
          aria-busy="true"
          className="flex min-h-[180px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 text-center text-sm text-[var(--muted)]"
        >
          {t('home.districts.loading')}
        </div>
      ) : status === 'error' ? (
        <div
          role="alert"
          className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-5 text-center"
        >
          <p className="text-sm font-semibold text-[var(--foreground)]">
            {t('home.districts.error.title')}
          </p>
          <p className="text-xs text-[var(--muted)]">{t('home.districts.error.body')}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setStatus('idle');
              setRetryKey((value) => value + 1);
            }}
          >
            {t('home.districts.error.retry')}
          </Button>
        </div>
      ) : districts.length === 0 || data === null ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-6 text-center text-sm text-[var(--muted)]">
          {t('home.districts.empty')}
        </div>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor={metricSelectId} className="stat-label block">
                {t('home.districts.metric.label')}
              </label>
              <select
                id={metricSelectId}
                value={metric}
                onChange={handleMetricChange}
                className="mt-1 min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-sm font-semibold text-[var(--foreground)]"
              >
                {DISTRICT_OVERVIEW_METRICS.map((option) => (
                  <option key={option} value={option}>
                    {t(METRIC_LABEL_KEYS[option])}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor={districtSelectId} className="stat-label block">
                {t('home.districts.selector.label')}
              </label>
              <select
                id={districtSelectId}
                aria-label={t('home.districts.selector.aria')}
                value=""
                onChange={handleDistrictNavigate}
                className="mt-1 min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-sm font-semibold text-[var(--foreground)]"
              >
                <option value="">{t('home.districts.selector.placeholder')}</option>
                {sortedDistricts.map((district) => (
                  <option key={district.slug} value={district.slug}>
                    {district.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {data.dataState === 'stale' || data.dataState === 'partial' ? (
            <p className="text-xs font-semibold text-[var(--warning)]">
              {data.dataState === 'stale'
                ? t('home.districts.stale')
                : t('home.districts.partial')}
            </p>
          ) : null}

          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--foreground)]">{metricTitle}</h3>
            {ranking.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--muted)]">{t('home.districts.empty')}</p>
            ) : (
              <ol
                aria-label={t('home.districts.ranking.aria', {
                  title: metricTitle,
                  count: ranking.length,
                  metric: metricLabel,
                })}
                className="mt-2 space-y-2.5"
              >
                {ranking.map((entry, index) => {
                  const district = entry.district;
                  const valueLabel = formatRankingValue(entry, metric, locale, t);
                  const detailLabel = formatRankingDetail(entry, metric, locale, t);
                  const width = getBarWidthPercent(entry, metric, maxRankingValue);

                  return (
                    <li key={district.slug} data-slug={district.slug} className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                        <span className="min-w-0 truncate font-semibold text-[var(--foreground)]">
                          <span className="mr-1 text-[var(--muted)]">{index + 1}.</span>
                          <TrackedLink
                            href={appRoutes.districtDetail(district.slug)}
                            entitySelectEvent={{
                              source: 'home_district_ranking',
                              entityType: 'district',
                              module: 'home_districts',
                            }}
                            className="hover:text-[var(--primary)]"
                          >
                            {district.name}
                          </TrackedLink>
                        </span>
                        <span className="font-bold text-[var(--foreground)]">{valueLabel}</span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
                        <div
                          data-testid="district-overview-bar"
                          className={`h-full rounded-full ${
                            metric === 'problems'
                              ? 'bg-[var(--warning)]'
                              : 'bg-[var(--primary)]'
                          }`}
                          style={{ width: `${width}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">
                        {detailLabel}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)]/60 p-3">
            <p className="text-xs font-bold text-[var(--foreground)]">
              {t('home.districts.metric.label')}: {metricLabel}
            </p>
            <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{definition}</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-[var(--muted)]">
              <span className="ui-chip">{period}</span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
