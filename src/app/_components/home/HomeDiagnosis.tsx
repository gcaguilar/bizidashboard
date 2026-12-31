'use client';

import { useState } from 'react';
import { ActivityIndexHint } from '@/app/_components/ActivityIndexHint';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationFavoriteButton } from '@/components/StationFavoriteButton';
import { formatInteger, formatPercent } from '@/lib/format';
import { buildStationCurrentLabel, type HomeDiagnosisSummary } from '@/lib/home-diagnosis';
import { useT } from '@/lib/i18n/use-locale';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import {
  HOME_DIAGNOSIS_TABS,
  buildStationPeriodMetricLabel,
  getHomeDiagnosisCopy,
  getHomeDiagnosisRankingWindowLabel,
  selectHomeDiagnosisStations,
  type HomeDiagnosisFilter,
  type HomeDiagnosisTab,
} from './home-diagnosis-stations';

export type { HomeDiagnosisFilter, HomeDiagnosisTab } from './home-diagnosis-stations';

export type HomeDiagnosisProps = {
  problemStations: HomeDiagnosisSummary[];
  mostUsedStations: HomeDiagnosisSummary[];
  filter: HomeDiagnosisFilter;
  className?: string;
};

function DiagnosisStationList({
  stations,
  tab,
}: {
  stations: HomeDiagnosisSummary[];
  tab: HomeDiagnosisTab;
}) {
  const { locale, t } = useT();
  const copy = getHomeDiagnosisCopy(locale);
  const activityIndexUnits = getActivityIndexUnits(locale);
  const rankingWindow = getHomeDiagnosisRankingWindowLabel(locale);

  if (stations.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[var(--muted)]">{t('home.diagnosis.empty')}</p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-2 @md:grid-cols-2">
      {stations.map((summary, index) => {
        const movementLabel =
          tab === 'activity' && index === 0 ? t('home.diagnosis.movementLabel') : null;
        const periodMetric =
          tab === 'activity'
            ? null
            : buildStationPeriodMetricLabel(tab, summary.availability, locale);

        return (
          <li key={summary.station.id} className="relative min-w-0">
            <TrackedLink
              href={appRoutes.stationDetail(summary.station.id)}
              entitySelectEvent={{
                source: tab === 'activity' ? 'home_most_used' : 'home_problem',
                entityType: 'station',
                module: 'home_diagnosis',
              }}
              className="block h-full rounded-lg border border-[var(--border)] px-3 py-2 pr-12 transition-colors hover:bg-[var(--secondary)]"
            >
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <p className="min-w-0 break-words text-sm font-semibold text-[var(--foreground)]">
                  {summary.station.name}
                </p>
                {summary.districtName ? (
                  <span className="text-xs text-[var(--muted)]">· {summary.districtName}</span>
                ) : null}
              </div>

              {movementLabel ? (
                <span className="mt-1 inline-block text-xs text-[var(--primary)]">
                  {movementLabel}
                </span>
              ) : null}

              {periodMetric ? (
                <span className="mt-1 inline-block rounded border px-1.5 text-xs text-[var(--warning)]">
                  {periodMetric}
                </span>
              ) : null}

              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                <span>{buildStationCurrentLabel(summary.station, locale)}</span>
                {tab === 'activity' ? (
                  <>
                    <span className="inline-flex items-center gap-1">
                      {formatInteger(Number(summary.turnover?.turnoverScore ?? 0), locale)}{' '}
                      {activityIndexUnits.total}
                      <ActivityIndexHint />
                    </span>
                    <span>{copy.period(rankingWindow)}</span>
                  </>
                ) : (
                  <span>
                    {t('home.diagnosis.occupancy', {
                      value: formatPercent(summary.currentOccupancy),
                    })}
                  </span>
                )}
              </div>
            </TrackedLink>
            <StationFavoriteButton
              stationId={summary.station.id}
              stationName={summary.station.name}
              variant="icon"
              source={tab === 'activity' ? 'home_most_used' : 'home_problem'}
              className="absolute right-2 top-2"
            />
          </li>
        );
      })}
    </ul>
  );
}

export function HomeDiagnosis({
  problemStations,
  mostUsedStations,
  filter,
  className,
}: HomeDiagnosisProps) {
  const { locale, t } = useT();
  const copy = getHomeDiagnosisCopy(locale);
  const [activeTab, setActiveTab] = useState<HomeDiagnosisTab>('activity');

  const stationsByTab: Record<HomeDiagnosisTab, HomeDiagnosisSummary[]> = {
    activity: selectHomeDiagnosisStations({
      tab: 'activity',
      problemStations,
      mostUsedStations,
      filter,
    }),
    empty: selectHomeDiagnosisStations({
      tab: 'empty',
      problemStations,
      mostUsedStations,
      filter,
    }),
    full: selectHomeDiagnosisStations({
      tab: 'full',
      problemStations,
      mostUsedStations,
      filter,
    }),
  };

  const handleTablistKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }

    event.preventDefault();
    setActiveTab((prev) => {
      const currentIndex = HOME_DIAGNOSIS_TABS.indexOf(prev);

      if (event.key === 'Home') {
        return HOME_DIAGNOSIS_TABS[0];
      }

      if (event.key === 'End') {
        return HOME_DIAGNOSIS_TABS[HOME_DIAGNOSIS_TABS.length - 1];
      }

      const offset = event.key === 'ArrowRight' ? 1 : -1;
      const nextIndex =
        (currentIndex + offset + HOME_DIAGNOSIS_TABS.length) % HOME_DIAGNOSIS_TABS.length;
      return HOME_DIAGNOSIS_TABS[nextIndex];
    });
  };

  return (
    <div className={className ? `@container ${className}` : '@container'}>
      <div
        role="tablist"
        aria-label={t('home.diagnosis.tablist')}
        onKeyDown={handleTablistKeyDown}
        className="flex flex-wrap gap-2"
      >
        {HOME_DIAGNOSIS_TABS.map((tab) => {
          const isActive = activeTab === tab;

          return (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`home-diagnosis-tab-${tab}`}
              aria-label={copy.tabs[tab]}
              aria-selected={isActive}
              aria-controls={`home-diagnosis-panel-${tab}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab)}
              className={
                isActive
                  ? 'border-b-2 border-[var(--foreground)] px-2 py-1.5 text-left text-xs font-semibold text-[var(--foreground)] transition'
                  : 'border-b-2 border-transparent px-2 py-1.5 text-left text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--foreground)]'
              }
            >
              <span className="block">{copy.tabs[tab]}</span>
              <span className="block text-[10px] font-normal opacity-75">{copy.hints[tab]}</span>
            </button>
          );
        })}
      </div>

      {HOME_DIAGNOSIS_TABS.map((tab) => (
        <div
          key={tab}
          role="tabpanel"
          id={`home-diagnosis-panel-${tab}`}
          aria-labelledby={`home-diagnosis-tab-${tab}`}
          hidden={activeTab !== tab}
          className="pt-3"
        >
          {tab === 'activity' ? (
            <p className="pb-2 text-xs text-[var(--muted)]">{t('home.diagnosis.disclaimer')}</p>
          ) : null}
          <DiagnosisStationList stations={stationsByTab[tab]} tab={tab} />
          <TrackedLink
            href={appRoutes.statsEstaciones()}
            ctaEvent={{
              source: 'home_diagnosis',
              ctaId: 'open_station_ranking',
              destination: 'stats_estaciones',
              module: 'home_diagnosis',
              sourceRole: 'home',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
            className="mt-3 inline-flex text-xs font-semibold text-[var(--primary)] hover:underline"
          >
            {copy.rankingLink}
          </TrackedLink>
        </div>
      ))}
    </div>
  );
}
