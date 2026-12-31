'use client';

import { useMemo } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { useHomeLiveContext } from '@/app/_components/home/home-live-context';
import { buildHomeLiveSummary } from '@/app/_components/home/home-live-summary';
import { MetricCard, MetricGrid } from '@/components/ui/metric-card';
import { formatHourMinute, formatInteger, formatPercent } from '@/lib/format';
import type { HomeDistribution, HomeDistributionCategory } from '@/lib/home-distribution';
import type { NetworkBriefing as NetworkBriefingModel } from '@/lib/network-briefing';
import { NETWORK_HEALTH_THRESHOLDS, type NetworkHealth, type NetworkHealthLevel } from '@/lib/network-health';
import { useT } from '@/lib/i18n/use-locale';
import type { Translator } from '@/lib/i18n/messages';
import { appRoutes } from '@/lib/routes';
import { buildObservatoryEvent } from '@/lib/analytics';
import { getCityName } from '@/lib/site';
import type { CriticalDistrictCount } from '@/server-functions/home';

const HEALTH_LEVEL_COLORS: Record<NetworkHealthLevel, string> = {
  green: 'var(--success)',
  yellow: 'var(--warning)',
  red: 'var(--danger)',
  unknown: 'var(--muted)',
};

const DISTRIBUTION_COLORS: Record<HomeDistributionCategory, string> = {
  balanced: 'var(--success)',
  low: 'var(--warning)',
  empty: 'var(--danger)',
  full: 'var(--primary)',
  invalid: 'var(--muted)',
};

const DISTRIBUTION_CATEGORIES: readonly HomeDistributionCategory[] = [
  'balanced',
  'low',
  'empty',
  'full',
  'invalid',
];

export type HomeStatusFilter = 'bikes' | 'anchors' | 'all' | 'critical';

const OWN_COPY = {
  es: {
    sourceLive: 'En vivo',
    sourceInitial: 'Resumen inicial',
    sampleUnknown: 'Última muestra: sin datos',
    staleWarning:
      'Los datos pueden estar desactualizados: la última muestra tiene más de {minutes} minutos.',
    distributionTitle: 'Cómo se reparten las estaciones de {city}',
    distributionHint:
      'Cada estación cuenta una sola vez: equilibrada, baja disponibilidad, vacía, llena o inválida.',
    distributionEmpty: 'No hay estaciones para distribuir.',
    distributionAria: 'Distribución de estaciones de {city}: {summary}',
    categories: {
      balanced: 'Equilibradas',
      low: 'Baja disponibilidad',
      empty: 'Vacías',
      full: 'Llenas',
      invalid: 'Inválidas',
    },
  },
  en: {
    sourceLive: 'Live',
    sourceInitial: 'Initial summary',
    sampleUnknown: 'Last sample: no data',
    staleWarning:
      'Data may be out of date: the latest sample is more than {minutes} minutes old.',
    distributionTitle: 'How stations are distributed in {city}',
    distributionHint:
      'Each station is counted once: balanced, low availability, empty, full or invalid.',
    distributionEmpty: 'There are no stations to distribute.',
    distributionAria: 'Station distribution in {city}: {summary}',
    categories: {
      balanced: 'Balanced',
      low: 'Low availability',
      empty: 'Empty',
      full: 'Full',
      invalid: 'Invalid',
    },
  },
} as const;

type OwnCopy = (typeof OWN_COPY)[keyof typeof OWN_COPY];

function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function parseSampleDate(value: string): Date | null {
  if (!value.trim()) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isSampleStale(sampleDate: Date): boolean {
  const ageMinutes = (Date.now() - sampleDate.getTime()) / 60_000;
  return ageMinutes > NETWORK_HEALTH_THRESHOLDS.staleDataMinutes;
}

/** Une 2-3 nombres de barrio como lo haría una persona: "Centro, Delicias y Actur". */
function joinDistrictNames(names: string[], t: Translator): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }

  return `${names.slice(0, -1).join(', ')}${t('home.status.districts.and')}${names[names.length - 1]}`;
}

function buildCriticalStationsDetail(criticalStationsCount: number, t: Translator): string {
  return criticalStationsCount === 0 ? t('home.status.critical.none') : t('home.status.critical.some');
}

function buildDistrictSentence(topCriticalDistricts: CriticalDistrictCount[], t: Translator): string {
  const names = topCriticalDistricts.map((district) => district.name);
  if (names.length === 0) {
    return t('home.status.districts.none');
  }

  return t('home.status.districts.some', { names: joinDistrictNames(names, t) });
}

function dispatchHomeFilter(filter: HomeStatusFilter): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(new CustomEvent<HomeStatusFilter>('home-filter', { detail: filter }));
}

function DistributionBlock({
  distribution,
  locale,
  city,
  copy,
}: {
  distribution: HomeDistribution;
  locale: 'es' | 'en';
  city: string;
  copy: OwnCopy;
}) {
  const rows = DISTRIBUTION_CATEGORIES.map((key) => ({
    key,
    label: copy.categories[key],
    count: distribution[key],
    color: DISTRIBUTION_COLORS[key],
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const summary = rows
    .map((row) => `${row.label}: ${formatInteger(row.count, locale)}`)
    .join(' · ');

  return (
    <div aria-labelledby="home-status-distribution-title">
      <h2 id="home-status-distribution-title" className="stat-label">
        {interpolate(copy.distributionTitle, { city })}
      </h2>
      <p className="mt-1 text-xs text-[var(--muted)]">{copy.distributionHint}</p>
      {total === 0 ? (
        <p className="mt-2 text-sm text-[var(--muted)]">{copy.distributionEmpty}</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={interpolate(copy.distributionAria, { city, summary })}
            className="mt-2 flex h-3 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--secondary)]"
          >
            {rows
              .filter((row) => row.count > 0)
              .map((row) => (
                <span
                  key={row.key}
                  title={`${row.label}: ${formatInteger(row.count, locale)}`}
                  style={{
                    width: `${(row.count / total) * 100}%`,
                    backgroundColor: row.color,
                  }}
                />
              ))}
          </div>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {rows.map((row) => (
              <li
                key={row.key}
                className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-2.5 py-1.5"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-[var(--foreground)]">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="truncate">{row.label}</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-[var(--foreground)]">
                  {formatInteger(row.count, locale)}
                  <span className="ml-1 font-normal text-[var(--muted)]">
                    {formatPercent(row.count / total)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

type HomeStatusHeroProps = {
  briefing: NetworkBriefingModel;
  health: NetworkHealth;
  bikesAvailable: number;
  anchorsFreeTotal: number;
  activeStationsCount: number;
  criticalStationsCount: number;
  topCriticalDistricts: CriticalDistrictCount[];
  generatedAt: string;
  distribution?: HomeDistribution | null;
  className?: string;
};

export function HomeStatusHero({
  briefing,
  health,
  bikesAvailable,
  anchorsFreeTotal,
  activeStationsCount,
  criticalStationsCount,
  topCriticalDistricts,
  generatedAt,
  distribution,
  className = '',
}: HomeStatusHeroProps) {
  const { locale, t } = useT();
  const copy = OWN_COPY[locale];
  const live = useHomeLiveContext();
  const liveStations = live?.stations;
  const liveDistrictMap = live?.districtNamesByStationId;
  const liveSummary = useMemo(() => {
    if (!liveStations || liveStations.length === 0) {
      return null;
    }

    return buildHomeLiveSummary({
      stations: liveStations,
      locale,
      fallbackBriefing: briefing,
      districtNamesByStationId: liveDistrictMap,
      fallbackCriticalDistricts: topCriticalDistricts,
    });
  }, [liveStations, liveDistrictMap, locale, briefing, topCriticalDistricts]);

  const usingLive = liveSummary !== null;
  const activeBriefing = liveSummary?.briefing ?? briefing;
  const activeHealth = liveSummary?.health ?? health;
  const activeBikesAvailable = liveSummary?.bikesAvailable ?? bikesAvailable;
  const activeAnchorsFreeTotal = liveSummary?.anchorsFreeTotal ?? anchorsFreeTotal;
  const currentStationsCount = liveSummary?.activeStationsCount ?? activeStationsCount;
  const currentCriticalStationsCount =
    liveSummary?.criticalStationsCount ?? criticalStationsCount;
  const currentTopCriticalDistricts =
    liveSummary?.topCriticalDistricts ?? topCriticalDistricts;
  const currentDistribution = liveSummary?.distribution ?? distribution;
  const currentGeneratedAt = liveSummary?.sampleAt ?? generatedAt;

  const levelColor = HEALTH_LEVEL_COLORS[activeHealth.level];
  const city = getCityName();
  const sampleDate = parseSampleDate(currentGeneratedAt);
  const showStaleWarning = sampleDate !== null && isSampleStale(sampleDate);
  const source = usingLive ? 'live' : 'ssr';
  const metricCardClass = (filterKey: HomeStatusFilter) => {
    const active = live != null && live.filter === filterKey;
    return `cursor-pointer text-left transition hover:border-[var(--primary)]/40 hover:bg-[var(--card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]${
      active ? ' border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))]' : ''
    }`;
  };

  const applyMetricFilter = (nextFilter: HomeStatusFilter) => {
    if (live) {
      live.selectFilter(nextFilter);
      return;
    }

    dispatchHomeFilter(nextFilter);
  };

  const handleMetricKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    filter: HomeStatusFilter,
  ) => {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    event.preventDefault();
    applyMetricFilter(filter);
  };

  return (
    <section
      className={`ui-section-card ${className}`}
      aria-labelledby="home-status-reading-title"
      data-home-status-source={source}
      data-home-status-sample-at={currentGeneratedAt}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold"
          style={{
            color: levelColor,
            borderColor: `color-mix(in srgb, ${levelColor} 45%, var(--border))`,
            backgroundColor: `color-mix(in srgb, ${levelColor} 12%, transparent)`,
          }}
        >
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: levelColor }} />
          {activeHealth.label}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-chip" data-home-status-source={source}>
            {usingLive ? copy.sourceLive : copy.sourceInitial}
          </span>
          <span className="ui-chip" suppressHydrationWarning>
            {sampleDate
              ? t('home.status.updated', {
                  time: formatHourMinute(currentGeneratedAt, undefined, locale),
                })
              : copy.sampleUnknown}
          </span>
        </div>
      </div>

      {showStaleWarning ? (
        <p
          role="status"
          className="rounded-lg border px-3 py-2 text-xs font-semibold"
          style={{
            color: 'var(--warning)',
            borderColor: 'color-mix(in srgb, var(--warning) 45%, var(--border))',
            backgroundColor: 'color-mix(in srgb, var(--warning) 12%, transparent)',
          }}
        >
          {interpolate(copy.staleWarning, {
            minutes: NETWORK_HEALTH_THRESHOLDS.staleDataMinutes,
          })}
        </p>
      ) : null}

      <MetricGrid columns={4} className="grid-cols-2">
        <MetricCard
          role="button"
          tabIndex={0}
          data-home-filter="bikes"
          aria-pressed={live ? live.filter === 'bikes' : undefined}
          onClick={() => applyMetricFilter('bikes')}
          onKeyDown={(event) => handleMetricKeyDown(event, 'bikes')}
          className={metricCardClass('bikes')}
          label={t('home.status.bikes.label')}
          value={formatInteger(activeBikesAvailable, locale)}
          detail={t('home.status.bikes.detail')}
        />
        <MetricCard
          role="button"
          tabIndex={0}
          data-home-filter="anchors"
          aria-pressed={live ? live.filter === 'anchors' : undefined}
          onClick={() => applyMetricFilter('anchors')}
          onKeyDown={(event) => handleMetricKeyDown(event, 'anchors')}
          className={metricCardClass('anchors')}
          label={t('home.status.anchors.label')}
          value={formatInteger(activeAnchorsFreeTotal, locale)}
          detail={t('home.status.anchors.detail')}
        />
        <MetricCard
          role="button"
          tabIndex={0}
          data-home-filter="all"
          aria-pressed={live ? live.filter === 'all' : undefined}
          onClick={() => applyMetricFilter('all')}
          onKeyDown={(event) => handleMetricKeyDown(event, 'all')}
          className={metricCardClass('all')}
          label={t('home.status.stations.label')}
          value={formatInteger(currentStationsCount, locale)}
          detail={t('home.status.stations.detail')}
        />
        <MetricCard
          role="button"
          tabIndex={0}
          data-home-filter="critical"
          aria-pressed={live ? live.filter === 'critical' : undefined}
          onClick={() => applyMetricFilter('critical')}
          onKeyDown={(event) => handleMetricKeyDown(event, 'critical')}
          className={metricCardClass('critical')}
          label={t('home.status.critical.label')}
          value={formatInteger(currentCriticalStationsCount, locale)}
          detail={buildCriticalStationsDetail(currentCriticalStationsCount, t)}
        />
      </MetricGrid>

      {currentDistribution ? (
        <DistributionBlock
          distribution={currentDistribution}
          locale={locale}
          city={city}
          copy={copy}
        />
      ) : null}

      <div aria-live="polite">
        <h2 id="home-status-reading-title" className="stat-label">
          {t('home.status.reading')}
        </h2>
        <p className="mt-1 text-base font-semibold text-[var(--foreground)]">
          {activeBriefing.current}
        </p>
        {currentCriticalStationsCount > 0 ? (
          <p className="mt-1 text-sm text-[var(--muted)]">
            {buildDistrictSentence(currentTopCriticalDistricts, t)}
          </p>
        ) : null}
        <p className="mt-1 text-xs text-[var(--muted)]">{activeHealth.description}</p>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <TrackedLink href={appRoutes.dashboardAlerts()} className="text-sm text-[var(--muted)] underline underline-offset-2 hover:text-[var(--foreground)]">
          {t('home.status.link.alerts')}
        </TrackedLink>
        <TrackedLink href={appRoutes.compare()} className="text-sm text-[var(--muted)] underline underline-offset-2 hover:text-[var(--foreground)]">
          {t('home.status.link.compare')}
        </TrackedLink>
        <TrackedLink
          href={appRoutes.methodology()}
          trackingEvent={buildObservatoryEvent('observatory_evidence_opened', {
            surface: 'public',
            routeKey: 'home_briefing',
            source: 'home_status_hero',
          })}
          className="text-sm text-[var(--muted)] underline underline-offset-2 hover:text-[var(--foreground)]"
        >
          {t('home.status.link.methodology')}
        </TrackedLink>
      </div>
    </section>
  );
}
