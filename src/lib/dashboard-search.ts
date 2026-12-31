import { z } from 'zod';
import { DASHBOARD_VIEW_MODES, type DashboardViewMode } from '@/lib/dashboard-modes';
import { PERIODS } from '@/app/dashboard/_components/mobility-insights-model';
import { getDefaultDashboardMapView, roundDashboardMapViewState, type DashboardMapViewState } from '@/lib/map-view-state';
import { normalizeStationIdValue } from '@/lib/dashboard-url-state';
import {
  normalizeRouterScalar,
  routerBooleanFlagSchema,
  routerPresenceFlagSchema,
  routerStringSchema,
} from '@/lib/router-search-values';

export const DASHBOARD_TIME_WINDOWS = ['24h', '7d', '30d', '365d'] as const;
export const DASHBOARD_RANKING_TABS = ['turnover', 'availability'] as const;
export const DASHBOARD_BOOLEAN_FILTER_VALUES = ['1', 'true'] as const;
export const DASHBOARD_DENSITIES = ['quick', 'full'] as const;

export type DashboardTimeWindow = (typeof DASHBOARD_TIME_WINDOWS)[number];
export type DashboardRankingTab = (typeof DASHBOARD_RANKING_TABS)[number];

export const dashboardSearchSchema = z.object({
  mode: z.enum(DASHBOARD_VIEW_MODES).optional(),
  stationId: z.preprocess(normalizeRouterScalar, z.string().trim().min(1)).optional(),
  q: routerStringSchema(120).optional(),
  timeWindow: z.enum(DASHBOARD_TIME_WINDOWS).optional(),
  onlyWithBikes: routerBooleanFlagSchema(),
  onlyWithAnchors: routerBooleanFlagSchema(),
  onlyFavorites: routerBooleanFlagSchema(),
  mapLat: z.coerce.number().min(-90).max(90).optional(),
  mapLng: z.coerce.number().min(-180).max(180).optional(),
  mapZoom: z.coerce.number().min(3).max(19).optional(),
  month: routerStringSchema(7, /^\d{4}-\d{2}$/).optional(),
  period: z.enum(PERIODS.map((period => period.key)) as [string, ...string[]]).optional(),
  rankingTab: z.enum(DASHBOARD_RANKING_TABS).optional(),
  rankingSearch: routerStringSchema(120).optional(),
  rankingShowAll: routerPresenceFlagSchema(),
  density: z.enum(DASHBOARD_DENSITIES).optional(),
});

export type DashboardSearch = z.infer<typeof dashboardSearchSchema>;

export type DashboardClientUrlState = {
  activeWindowId: DashboardTimeWindow;
  viewMode: DashboardViewMode;
  selectedStationId: string;
  searchQuery: string;
  onlyWithBikes: boolean;
  onlyWithAnchors: boolean;
  onlyFavorites?: boolean;
  mapViewState: DashboardMapViewState;
};

export function resolveDashboardMapViewFromSearch(search: DashboardSearch): DashboardMapViewState {
  return {
    latitude: search.mapLat ?? getDefaultDashboardMapView().latitude,
    longitude: search.mapLng ?? getDefaultDashboardMapView().longitude,
    zoom: search.mapZoom ?? getDefaultDashboardMapView().zoom,
  };
}

export function buildDashboardClientSearch(
  prev: DashboardSearch,
  state: DashboardClientUrlState
): DashboardSearch {
  const mapView = roundDashboardMapViewState(state.mapViewState);
  const stationId = normalizeStationIdValue(state.selectedStationId);
  const query = state.searchQuery.trim();

  return {
    ...prev,
    timeWindow: state.activeWindowId,
    mode: state.viewMode,
    stationId: stationId ?? undefined,
    q: query || undefined,
    onlyWithBikes: state.onlyWithBikes ? '1' : undefined,
    onlyWithAnchors: state.onlyWithAnchors ? '1' : undefined,
    onlyFavorites: state.onlyFavorites ? '1' : undefined,
    mapLat: mapView.latitude,
    mapLng: mapView.longitude,
    mapZoom: mapView.zoom,
  };
}
