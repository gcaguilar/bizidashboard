'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { Button } from '@/components/ui/button';
import type { AlertsResponse, StationSnapshot } from '@/lib/api-types';
import type { Coordinates } from '@/lib/geo';
import type { DashboardMapViewState } from '@/lib/map-view-state';
import { appRoutes } from '@/lib/routes';
import { AlertsTopList, QuickViewErrorBoundary } from './AlertsTopList';
import { BalanceIndexCard } from './BalanceIndexCard';
import { DailyInsightsCard } from './DailyInsightsCard';
import { DashboardMapWorkspace } from './DashboardMapWorkspace';
import { SystemHealthCard } from './SystemHealthCard';

type StationTrend = 'up' | 'down' | 'flat';

type QuickOverviewViewProps = {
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
  systemMetrics: {
    totalStations: number;
    bikesAvailable: number;
    anchorsFree: number;
    avgOccupancy: number;
    balanceIndex: number;
    criticalStations: StationSnapshot[];
    activeAlerts: AlertsResponse['alerts'];
    dailyInsight: string;
  };
  updatedText: string;
  topFrictionStationName: string | null;
  alerts: AlertsResponse;
  searchQuery?: string;
  districtByStationId?: Record<string, string>;
};

export function QuickOverviewView({
  filteredStations,
  totalStations,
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
  systemMetrics,
  updatedText,
  topFrictionStationName,
  alerts,
  searchQuery = '',
  districtByStationId = {},
}: QuickOverviewViewProps) {
  const selectedStation =
    filteredStations.find((station) => station.id === selectedStationId) ??
    filteredStations[0] ??
    null;

  return (
    <>
      <QuickViewErrorBoundary
        fallback={
          <div className="flex h-[360px] items-center justify-center rounded-xl bg-[var(--secondary)] text-sm text-[var(--muted)]">
            No se pudo cargar el mapa rápido.
          </div>
        }
      >
        <DashboardMapWorkspace
          stations={filteredStations}
          totalStations={totalStations}
          selectedStation={selectedStation}
          selectedStationId={selectedStationId}
          onSelectStation={onSelectStation}
          favoriteStationIds={favoriteStationIds}
          onToggleFavorite={onToggleFavorite}
          trendByStationId={trendByStationId}
          nearestStationId={nearestStationId}
          nearestDistanceMeters={nearestDistanceMeters}
          userLocation={userLocation}
          mapViewState={mapViewState}
          onViewStateCommit={onViewStateCommit}
          frictionByStationId={frictionByStationId}
          viewMode="overview"
          searchQuery={searchQuery}
          districtByStationId={districtByStationId}
        />
      </QuickViewErrorBoundary>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <SystemHealthCard
          totalStations={systemMetrics.totalStations}
          bikesAvailable={systemMetrics.bikesAvailable}
          anchorsFree={systemMetrics.anchorsFree}
          avgOccupancy={systemMetrics.avgOccupancy}
          updatedText={updatedText}
        />
        <BalanceIndexCard
          balanceIndex={systemMetrics.balanceIndex}
          criticalStationsCount={systemMetrics.criticalStations.length}
        />
        <DailyInsightsCard
          insight={systemMetrics.dailyInsight}
          topFrictionStationName={topFrictionStationName}
          activeAlertsCount={systemMetrics.activeAlerts.length}
        />
      </div>

      <div className="mt-6 min-w-0">
        <AlertsTopList alerts={alerts} limit={5} />
      </div>

      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <article className="ui-section-card">
          <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--foreground)]">Operaciones</h3>
          <p className="text-sm text-[var(--muted)]">
            Revisa alertas activas y señales persistentes de déficit o saturación antes de intervenir.
          </p>
          <Button asChild variant="cta" size="sm" className="mt-auto">
            <TrackedLink href={appRoutes.dashboardAlerts()}>Ver alertas y señales</TrackedLink>
          </Button>
        </article>

        <article className="ui-section-card">
          <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--foreground)]">Análisis</h3>
          <p className="text-sm text-[var(--muted)]">
            Corredores populares, matriz O-D y rutas con mayor volumen entre barrios.
          </p>
          <Button asChild variant="cta" size="sm" className="mt-auto">
            <TrackedLink href={appRoutes.dashboardFlow()}>Ver análisis de flujos</TrackedLink>
          </Button>
        </article>
      </section>
    </>
  );
}
