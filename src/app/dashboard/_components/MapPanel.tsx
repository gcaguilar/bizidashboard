'use client';

import { lazy, Suspense } from 'react';
import { Card } from '@/components/ui/card';
import { useT } from '@/lib/i18n/use-locale';
import { getDashboardCopy } from './dashboard-copy';
import type { DashboardViewMode } from '@/lib/dashboard-modes';
import type { StationSnapshot } from '@/lib/api-types';
import type { Coordinates } from '@/lib/geo';
import { hasNoAvailability } from '@/lib/network-health';
import { ANALYTICAL_MAP_LEGEND } from '@/lib/map-colors';
import type { DashboardMapViewState } from '@/lib/map-view-state';

// maplibre-gl y react-map-gl son la mayor parte del peso del dashboard; se cargan
// en un chunk aparte para no bloquear el resto de la vista inicial.
const MapEngine = lazy(() => import('./MapEngine').then((m) => ({ default: m.MapEngine })));

type StationTrend = 'up' | 'down' | 'flat';

type MapPanelProps = {
  stations: StationSnapshot[];
  totalStations: number;
  viewMode?: DashboardViewMode;
  initialViewState?: DashboardMapViewState;
  frictionByStationId?: Record<string, number>;
  selectedStationId?: string;
  onSelectStation?: (stationId: string) => void;
  favoriteStationIds?: string[];
  onToggleFavorite?: (stationId: string) => void;
  trendByStationId?: Record<string, StationTrend>;
  nearestStationId?: string | null;
  nearestDistanceMeters?: number | null;
  userLocation?: Coordinates | null;
  onViewStateCommit?: (state: DashboardMapViewState) => void;
  heightClassName?: string;
  showStationList?: boolean;
};

export function MapPanel({
  stations,
  totalStations,
  viewMode = 'overview',
  initialViewState,
  frictionByStationId,
  selectedStationId,
  onSelectStation,
  favoriteStationIds,
  onToggleFavorite,
  trendByStationId,
  nearestStationId,
  nearestDistanceMeters,
  userLocation,
  onViewStateCommit,
  heightClassName = 'h-[380px] sm:h-[440px] lg:h-[500px]',
  showStationList = true,
}: MapPanelProps) {
  const { locale } = useT();
  const copy = getDashboardCopy(locale).workspace;
  const isFilteredView = stations.length !== totalStations;
  const criticalCount = stations.filter(hasNoAvailability).length;
  const headerTitle =
    viewMode === 'operations' ? copy.mapTitleOperations : copy.mapTitleOverview;
  const headerHint =
    viewMode === 'operations'
      ? copy.mapHintOperations(String(criticalCount))
      : copy.mapHintOverview;

  return (
    <Card
      variant="panel"
      className={`relative w-full ${heightClassName}`}
    >
      <div className="absolute left-4 top-4 z-20 max-w-[min(75%,22rem)] rounded-lg border border-[var(--border)] bg-[var(--card)]/90 px-3 py-2 backdrop-blur">
        <p className="text-xs font-semibold text-[var(--foreground)]">
          {headerTitle} · {copy.mapStationsCount(String(stations.length), String(totalStations))}
          {isFilteredView ? copy.mapFilteredSuffix : ''}
        </p>
        <p className="mt-1 text-[11px] text-[var(--muted)]">{headerHint}</p>
      </div>

      <div className="absolute bottom-4 left-4 z-20 flex max-w-[90%] flex-wrap gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)]/95 px-3 py-2 text-[11px] backdrop-blur">
        {ANALYTICAL_MAP_LEGEND.map((item) => (
          <span key={item.label} className="ui-legend-item" title={item.description}>
            <span
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[11px] font-black leading-none text-white"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            {item.label}
          </span>
        ))}
        <span className="ui-legend-item" aria-hidden="true">★</span>
        <span className="ui-legend-item">{copy.mapLegendFavorite}</span>
        <span className="ui-legend-item">{copy.mapLegendCluster}</span>
      </div>

      <div className="h-full w-full">
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              className="flex h-full items-center justify-center text-sm text-[var(--muted)]"
            >
              {copy.mapLoading}
            </div>
          }
        >
          <MapEngine
            stations={stations}
            viewMode={viewMode}
            initialViewState={initialViewState}
            frictionByStationId={frictionByStationId}
            selectedStationId={selectedStationId}
            onSelectStation={onSelectStation}
            favoriteStationIds={favoriteStationIds}
            onToggleFavorite={onToggleFavorite}
            trendByStationId={trendByStationId}
            nearestStationId={nearestStationId}
            nearestDistanceMeters={nearestDistanceMeters}
            userLocation={userLocation}
            onViewStateCommit={onViewStateCommit}
            showStationList={showStationList}
          />
        </Suspense>
      </div>
    </Card>
  );
}
