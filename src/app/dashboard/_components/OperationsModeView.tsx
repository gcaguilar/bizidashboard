import type { AlertsResponse, RankingsResponse, StationSnapshot } from '@/lib/api-types';
import type { DashboardMapViewState } from '@/lib/map-view-state';
import type { Coordinates } from '@/lib/geo';
import { AlertsPanel } from './AlertsPanel';
import { BalanceIndexCard } from './BalanceIndexCard';
import { CriticalStationsPanel } from './CriticalStationsPanel';
import { DailyInsightsCard } from './DailyInsightsCard';
import { DashboardMapWorkspace } from './DashboardMapWorkspace';
import { RankingsTable } from './RankingsTable';
import { StationPicker } from './StationPicker';

type StationTrend = 'up' | 'down' | 'flat';

type OperationsModeViewProps = {
  stations: StationSnapshot[];
  filteredStations: StationSnapshot[];
  totalStations: number;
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
  alerts: AlertsResponse;
  rankings: {
    turnover: RankingsResponse;
    availability: RankingsResponse;
  };
  balanceIndex: number;
  criticalStationsCount: number;
  dailyInsight: string;
  topFrictionStationName: string | null;
  activeAlertsCount: number;
  searchQuery?: string;
  districtByStationId?: Record<string, string>;
};

export function OperationsModeView(props: OperationsModeViewProps) {
  const selectedStation =
    props.filteredStations.find((station) => station.id === props.selectedStationId) ??
    props.filteredStations[0] ??
    null;

  return (
    <>
      <DashboardMapWorkspace
        stations={props.filteredStations}
        totalStations={props.totalStations}
        selectedStation={selectedStation}
        selectedStationId={props.selectedStationId}
        onSelectStation={props.onSelectStation}
        favoriteStationIds={props.favoriteStationIds}
        onToggleFavorite={props.onToggleFavorite}
        trendByStationId={props.trendByStationId}
        nearestStationId={props.nearestStationId}
        nearestDistanceMeters={props.nearestDistanceMeters}
        userLocation={props.userLocation}
        mapViewState={props.mapViewState}
        onViewStateCommit={props.onViewStateCommit}
        frictionByStationId={props.frictionByStationId}
        viewMode="operations"
        searchQuery={props.searchQuery ?? ''}
        districtByStationId={props.districtByStationId ?? {}}
      />

      <div className="mt-6 space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <BalanceIndexCard
          balanceIndex={props.balanceIndex}
          criticalStationsCount={props.criticalStationsCount}
          density="compact"
        />
        <DailyInsightsCard
          insight={props.dailyInsight}
          topFrictionStationName={props.topFrictionStationName}
          activeAlertsCount={props.activeAlertsCount}
        />
        <CriticalStationsPanel stations={props.stations} density="compact" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <AlertsPanel alerts={props.alerts} stations={props.stations} density="compact" />
        </div>
        <div className="min-w-0">
          <RankingsTable rankings={props.rankings} stations={props.stations} density="compact" />
        </div>
      </div>

      <StationPicker
        stations={props.filteredStations}
        selectedStationId={props.selectedStationId}
        onSelectStation={props.onSelectStation}
        favoriteStationIds={props.favoriteStationIds}
        trendByStationId={props.trendByStationId}
        nearestStationId={props.nearestStationId}
      />
      </div>
    </>
  );
}
