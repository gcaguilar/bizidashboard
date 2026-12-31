'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import type { StationSnapshot } from '@/lib/api-types';
import type { Coordinates } from '@/lib/geo';
import type { DashboardMapViewState } from '@/lib/map-view-state';
import { useT } from '@/lib/i18n/use-locale';
import { getDashboardCopy } from './dashboard-copy';
import { DashboardStationCard } from './DashboardStationCard';
import { DashboardStationResultsList } from './DashboardStationResultsList';
import { MapPanel } from './MapPanel';
import { rankDashboardStations } from './dashboard-workspace-model';

type StationTrend = 'up' | 'down' | 'flat';

export type DashboardMapWorkspaceProps = {
  stations: StationSnapshot[];
  totalStations: number;
  selectedStation: StationSnapshot | null;
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  favoriteStationIds: string[];
  onToggleFavorite: (stationId: string) => void;
  trendByStationId: Record<string, StationTrend>;
  nearestStationId: string | null;
  nearestDistanceMeters: number | null;
  userLocation: Coordinates | null;
  mapViewState: DashboardMapViewState;
  onViewStateCommit: (state: DashboardMapViewState) => void;
  frictionByStationId: Record<string, number>;
  viewMode?: 'overview' | 'operations';
  searchQuery: string;
  districtByStationId?: Record<string, string>;
};

export function DashboardMapWorkspace({
  stations,
  totalStations,
  selectedStation,
  selectedStationId,
  onSelectStation,
  favoriteStationIds,
  onToggleFavorite,
  trendByStationId,
  nearestStationId,
  nearestDistanceMeters,
  userLocation,
  mapViewState,
  onViewStateCommit,
  frictionByStationId,
  viewMode = 'overview',
  searchQuery,
  districtByStationId = {},
}: DashboardMapWorkspaceProps) {
  const { locale } = useT();
  const copy = getDashboardCopy(locale).workspace;
  const mobilePanelId = useId();
  const [manualMobileOpen, setManualMobileOpen] = useState(false);
  const [collapsedForQuery, setCollapsedForQuery] = useState<string | null>(null);
  const trimmedQuery = searchQuery.trim();
  const mobileOpen = trimmedQuery
    ? collapsedForQuery !== trimmedQuery
    : manualMobileOpen;
  const selectedDistrict = selectedStation
    ? districtByStationId[selectedStation.id] ?? null
    : null;

  const results = useMemo(
    () =>
      rankDashboardStations(
        stations,
        searchQuery,
        favoriteStationIds,
        districtByStationId,
        50
      ),
    [districtByStationId, favoriteStationIds, searchQuery, stations]
  );

  const collapseMobileSheet = () => {
    if (trimmedQuery) {
      setCollapsedForQuery(trimmedQuery);
    } else {
      setManualMobileOpen(false);
    }
  };

  const toggleMobileSheet = () => {
    if (trimmedQuery) {
      setCollapsedForQuery((current) =>
        current === trimmedQuery ? null : trimmedQuery
      );
    } else {
      setManualMobileOpen((open) => !open);
    }
  };

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (trimmedQuery) {
          setCollapsedForQuery(trimmedQuery);
        } else {
          setManualMobileOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, trimmedQuery]);

  const handleSelect = (stationId: string) => {
    onSelectStation(stationId);
    collapseMobileSheet();
  };

  const resultsTitle = trimmedQuery
    ? copy.resultsTitleQuery(trimmedQuery)
    : copy.resultsTitle;
  const resultsCount = copy.resultsCount(String(results.length));

  return (
    <section data-dashboard-workspace="true" className="pb-20 lg:pb-0">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-4">
          <MapPanel
            stations={stations}
            totalStations={totalStations}
            viewMode={viewMode}
            initialViewState={mapViewState}
            frictionByStationId={frictionByStationId}
            selectedStationId={selectedStationId}
            onSelectStation={handleSelect}
            favoriteStationIds={favoriteStationIds}
            onToggleFavorite={onToggleFavorite}
            trendByStationId={trendByStationId}
            nearestStationId={nearestStationId}
            nearestDistanceMeters={nearestDistanceMeters}
            userLocation={userLocation}
            onViewStateCommit={onViewStateCommit}
            heightClassName="h-[340px] sm:h-[420px] lg:h-[500px] xl:h-[560px]"
            showStationList={false}
          />

          <DashboardStationCard
            station={selectedStation}
            favoriteStationIds={favoriteStationIds}
            onToggleFavorite={onToggleFavorite}
            districtName={selectedDistrict}
            nearestStationId={nearestStationId}
            nearestDistanceMeters={nearestDistanceMeters}
          />
        </div>

        <aside
          data-dashboard-results-panel="true"
          role="region"
          aria-label={copy.resultsPanelLabel}
          className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[640px] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:inset-auto lg:z-auto lg:sticky lg:top-4 lg:mx-0 lg:w-auto lg:max-w-none lg:px-0 lg:pb-0"
        >
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-lg)] lg:flex lg:max-h-[560px] lg:flex-col lg:rounded-xl lg:shadow-[var(--shadow-soft)]">
            <button
              type="button"
              data-dashboard-results-toggle="true"
              aria-expanded={mobileOpen}
              aria-controls={mobilePanelId}
              aria-label={mobileOpen ? copy.mobileCollapse : copy.mobileExpand}
              onClick={toggleMobileSheet}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm font-bold text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] lg:hidden"
            >
              <span className="min-w-0 truncate">
                {trimmedQuery
                  ? copy.mobileToggleQuery(trimmedQuery, String(results.length))
                  : copy.mobileToggle(String(results.length))}
              </span>
              <span aria-hidden="true" className="text-[var(--primary)]">
                {mobileOpen ? '▾' : '▸'}
              </span>
            </button>

            <div
              id={mobilePanelId}
              className={`${mobileOpen ? 'block' : 'hidden'} min-h-0 border-t border-[var(--border)] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:border-t-0`}
            >
              <header className="hidden items-start justify-between gap-2 border-b border-[var(--border)] bg-[var(--primary)]/8 px-3 py-3 lg:flex">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-black text-[var(--foreground)]">
                    {resultsTitle}
                  </h2>
                  <p className="text-[11px] text-[var(--muted)]" aria-live="polite">
                    {resultsCount}
                  </p>
                </div>
              </header>
              <div className="max-h-[55vh] overflow-y-auto p-2 lg:min-h-0 lg:max-h-none lg:flex-1">
                <DashboardStationResultsList
                  stations={stations}
                  query={searchQuery}
                  selectedStationId={selectedStationId}
                  favoriteStationIds={favoriteStationIds}
                  districtByStationId={districtByStationId}
                  trendByStationId={trendByStationId}
                  onSelectStation={handleSelect}
                  onToggleFavorite={onToggleFavorite}
                />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
