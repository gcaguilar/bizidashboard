'use client';

import { useMemo, useState } from 'react';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { TrackedAnchor } from '@/app/_components/TrackedAnchor';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationStatusBadge } from '@/components/ui/station-status';
import {
  classifyDestinationRisk,
  destinationPlannerPath,
  formatDestinationDistance,
  getDestinationStationMapUrl,
  hasStationAvailabilityData,
  rankDestinationStationsForMode,
  type Destination,
  type DestinationBestTimes,
  type DestinationStationRisk,
  type DestinationTravelMode,
  type NearbyStation,
} from '@/lib/destinations';
import { formatDecimal, formatHourRange, formatInteger, formatPercent } from '@/lib/format';
import { createDestinationTranslator } from '@/lib/i18n/destinations';
import type { Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import {
  resolveDestinationBestTimesDataState,
} from '@/app/destinos/_components/destination-data-state';
import { DestinationLocalMap } from '@/app/destinos/_components/destination-local-map';

type DestinationModeExperienceProps = {
  destination: Destination;
  nearbyStations: NearbyStation[];
  stationRisks: DestinationStationRisk[];
  riskHour: number;
  bestTimes: DestinationBestTimes;
  locale: Locale;
};

function modeButtonClass(active: boolean): string {
  return [
    'min-h-11 w-full rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40',
    active
      ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--foreground)]'
      : 'border-[var(--border)] bg-[var(--background)] text-[var(--muted)] hover:border-[var(--primary)]/50 hover:text-[var(--foreground)]',
  ].join(' ');
}

function formatStationValue(value: number | null | undefined, locale: Locale): string {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? formatInteger(value, locale)
    : '—';
}

function DestinationRiskLine({
  risk,
  mode,
  locale,
}: {
  risk: DestinationStationRisk | undefined;
  mode: DestinationTravelMode;
  locale: Locale;
}) {
  const t = createDestinationTranslator(locale);
  const share = risk
    ? mode === 'arrive'
      ? risk.fullShare
      : risk.emptyShare
    : null;
  const level = classifyDestinationRisk(share);
  if (share === null || level === null) {
    return (
      <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
        {t('destination.detail.plan.risk.noData')}
      </p>
    );
  }
  const levelKey =
    level === 'high'
      ? 'destination.detail.plan.risk.level.high'
      : level === 'medium'
        ? 'destination.detail.plan.risk.level.medium'
        : 'destination.detail.plan.risk.level.low';
  return (
    <p
      className="mt-2 text-xs leading-5 text-[var(--muted)]"
      data-risk-level={level}
    >
      {t(
        mode === 'arrive'
          ? 'destination.detail.plan.risk.arrive'
          : 'destination.detail.plan.risk.depart',
        {
          level: t(levelKey),
          percent: formatPercent(share),
        },
      )}
    </p>
  );
}

function StationOptionLinks({
  station,
  locale,
  source,
}: {
  station: NearbyStation;
  locale: Locale;
  source: string;
}) {
  const t = createDestinationTranslator(locale);
  return (
    <div className="mt-3 flex flex-wrap gap-3">
      <TrackedLink
        className="ui-inline-action"
        href={appRoutes.stationDetail(station.id)}
        entitySelectEvent={{
          source,
          entityType: 'station',
          module: source,
        }}
      >
        {t('destination.detail.plan.stationLink', { name: station.name })}
      </TrackedLink>
      <TrackedAnchor
        className="ui-inline-action"
        href={getDestinationStationMapUrl(station)}
        target="_blank"
        rel="noopener noreferrer"
        ctaEvent={{
          source,
          ctaId: 'open_osm_station',
          destination: 'openstreetmap',
          isExternal: true,
          sourceRole: 'detail',
          destinationRole: 'utility',
          transitionKind: 'external',
        }}
      >
        {t('destination.detail.plan.stationMap', { name: station.name })}
      </TrackedAnchor>
    </div>
  );
}

function StationOptionSummary({
  station,
  locale,
}: {
  station: NearbyStation;
  locale: Locale;
}) {
  const t = createDestinationTranslator(locale);
  return (
    <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
      {t('destination.detail.alternatives.item', {
        distance: formatDestinationDistance(station.distanceMeters, locale),
        bikes: formatStationValue(station.bikesAvailable, locale),
        anchors: formatStationValue(station.anchorsFree, locale),
      })}
    </p>
  );
}

export function DestinationModeExperience({
  destination,
  nearbyStations,
  stationRisks,
  riskHour,
  bestTimes,
  locale,
}: DestinationModeExperienceProps) {
  const t = createDestinationTranslator(locale);
  const [mode, setMode] = useState<DestinationTravelMode>('arrive');

  const ranking = useMemo(
    () =>
      rankDestinationStationsForMode(nearbyStations, mode, {
        alternativesLimit: 3,
      }),
    [nearbyStations, mode],
  );
  const riskByStation = useMemo(
    () => new Map(stationRisks.map((risk) => [risk.stationId, risk])),
    [stationRisks],
  );
  const bestTimesDataState = resolveDestinationBestTimesDataState(
    bestTimes,
    nearbyStations.length,
  );
  const hourLabel = formatHourRange(riskHour);

  const bikesBlock = (
    <div key="bikes" data-slot="bikes" className="ui-surface-block">
      <p className="text-sm font-semibold text-[var(--foreground)]">
        {t('destination.detail.bestTimes.bikesTitle')}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
        {bestTimes.bestForBikes.map((slot) => (
          <li key={`bikes-${slot.hour}`}>
            {t('destination.detail.bestTimes.bikesItem', {
              hours: formatHourRange(slot.hour),
              avg: formatDecimal(slot.avgBikes, locale),
            })}
          </li>
        ))}
      </ul>
    </div>
  );
  const anchorsBlock = (
    <div key="anchors" data-slot="anchors" className="ui-surface-block">
      <p className="text-sm font-semibold text-[var(--foreground)]">
        {t('destination.detail.bestTimes.anchorsTitle')}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
        {bestTimes.bestForAnchors.map((slot) => (
          <li key={`anchors-${slot.hour}`}>
            {t('destination.detail.bestTimes.anchorsItem', {
              hours: formatHourRange(slot.hour),
              avg: formatDecimal(slot.avgAnchors, locale),
            })}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <section className="ui-section-card" aria-labelledby="destination-plan-heading">
        <h3
          id="destination-plan-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('destination.detail.plan.title')}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {t(
            mode === 'arrive'
              ? 'destination.detail.plan.intro.arrive'
              : 'destination.detail.plan.intro.depart',
          )}
        </p>

        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
          <p className="text-sm font-semibold text-[var(--foreground)]">
            {t('destination.detail.mode.label')}
          </p>
          <div
            role="group"
            aria-label={t('destination.detail.mode.label')}
            className="mt-3 grid gap-2 sm:grid-cols-2"
          >
            <button
              type="button"
              aria-pressed={mode === 'arrive'}
              className={modeButtonClass(mode === 'arrive')}
              onClick={() => setMode('arrive')}
            >
              <span className="block text-sm font-black">
                {t('destination.detail.mode.arrive')}
              </span>
              <span className="mt-1 block text-xs leading-5 opacity-80">
                {t('destination.detail.mode.arriveHint')}
              </span>
            </button>
            <button
              type="button"
              aria-pressed={mode === 'depart'}
              className={modeButtonClass(mode === 'depart')}
              onClick={() => setMode('depart')}
            >
              <span className="block text-sm font-black">
                {t('destination.detail.mode.depart')}
              </span>
              <span className="mt-1 block text-xs leading-5 opacity-80">
                {t('destination.detail.mode.departHint')}
              </span>
            </button>
          </div>
          <p className="mt-2 text-xs font-semibold text-[var(--muted)]">
            {t(
              mode === 'arrive'
                ? 'destination.detail.mode.priority.arrive'
                : 'destination.detail.mode.priority.depart',
            )}
          </p>
        </div>

        <p className="mt-3 text-xs font-semibold text-[var(--muted)]">
          {t('destination.detail.plan.risk.title', { hours: hourLabel })}
        </p>

        {ranking.best ? (
          <article className="ui-metric-card mt-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="stat-label">{t('destination.detail.plan.bestLabel')}</p>
                <h4 className="mt-1 text-xl font-black leading-tight text-[var(--foreground)]">
                  {ranking.best.name}
                </h4>
                <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                  {t(
                    ranking.hasBestWithAvailability
                      ? mode === 'arrive'
                        ? 'destination.detail.plan.bestReason.arrive'
                        : 'destination.detail.plan.bestReason.depart'
                      : mode === 'arrive'
                        ? 'destination.detail.plan.bestUnavailable.arrive'
                        : 'destination.detail.plan.bestUnavailable.depart',
                  )}
                </p>
              </div>
              {hasStationAvailabilityData(ranking.best) ? (
                <StationStatusBadge station={ranking.best} locale={locale} />
              ) : null}
            </div>
            <StationOptionSummary station={ranking.best} locale={locale} />
            <DestinationRiskLine
              risk={riskByStation.get(ranking.best.id)}
              mode={mode}
              locale={locale}
            />
            <StationOptionLinks
              station={ranking.best}
              locale={locale}
              source="destination_plan_best"
            />
          </article>
        ) : null}

        <div className="mt-4">
          <h4 className="text-lg font-black text-[var(--foreground)]">
            {t('destination.detail.plan.alternativesTitle')}
          </h4>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            {t('destination.detail.plan.alternativesNote', {
              radius: destination.searchRadius,
            })}
          </p>
          {ranking.alternatives.length > 0 ? (
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {ranking.alternatives.map((station) => (
                <article key={station.id} className="ui-surface-block">
                  <p className="font-semibold text-[var(--foreground)]">
                    {station.name}
                  </p>
                  <StationOptionSummary station={station} locale={locale} />
                  {hasStationAvailabilityData(station) ? (
                    <div className="mt-2">
                      <StationStatusBadge station={station} locale={locale} />
                    </div>
                  ) : null}
                  <DestinationRiskLine
                    risk={riskByStation.get(station.id)}
                    mode={mode}
                    locale={locale}
                  />
                  <StationOptionLinks
                    station={station}
                    locale={locale}
                    source="destination_plan_alternative"
                  />
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.plan.alternativesNone')}
            </p>
          )}
        </div>

        <DestinationLocalMap
          destination={destination}
          selectedStation={ranking.best}
          alternatives={ranking.alternatives}
          mode={mode}
          locale={locale}
        />

        <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
          {t('destination.detail.plan.risk.disclaimer')}
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-inline-action"
            href={destinationPlannerPath(destination.slug)}
            ctaEvent={{
              source: 'destination_plan',
              ctaId: 'plan_destination',
              destination: 'planner',
              sourceRole: 'detail',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('destination.detail.plan.planLink', { name: destination.name })}
          </TrackedLink>
        </div>
      </section>

      <section
        className="ui-section-card"
        aria-labelledby="destination-best-times-heading"
      >
        <h2
          id="destination-best-times-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('destination.detail.bestTimes.title')}
        </h2>
        {bestTimesDataState === 'ok' ||
        bestTimesDataState === 'partial' ||
        bestTimesDataState === 'provisional' ? (
          <>
            {bestTimesDataState !== 'ok' ? (
              <DataStateNotice
                className="mb-3"
                compact
                locale={locale}
                state={bestTimesDataState}
                subject={t('destination.detail.bestTimes.title')}
              />
            ) : null}
            <p className="text-sm leading-6 text-[var(--muted)]">
              {t('destination.detail.bestTimes.intro')}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
              {t(
                mode === 'arrive'
                  ? 'destination.detail.bestTimes.priority.arrive'
                  : 'destination.detail.bestTimes.priority.depart',
              )}
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {mode === 'depart' ? [bikesBlock, anchorsBlock] : [anchorsBlock, bikesBlock]}
            </div>
          </>
        ) : bestTimesDataState === 'insufficient' ? (
          <DataStateNotice
            className="mt-4"
            compact
            locale={locale}
            state="insufficient"
            subject={t('destination.detail.bestTimes.title')}
          />
        ) : (
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('destination.detail.bestTimes.empty', { name: destination.name })}
          </p>
        )}
      </section>
    </>
  );
}
