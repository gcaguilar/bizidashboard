'use client';

import { useInstanceConfig } from '@/lib/instance-context';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from '@tanstack/react-router';
import { PublicSearchForm, type StationSuggestion } from '@/app/_components/PublicSearchForm';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { pruneStoredFavorites, useFavoriteStations } from '@/lib/use-favorite-stations';
import { HomeDiagnosis, type HomeDiagnosisFilter } from '@/app/_components/home/HomeDiagnosis';
import { HomeFavoriteStations } from '@/app/_components/home/HomeFavoriteStations';
import { HomeMapSection } from '@/app/_components/home/HomeMapSection';
import { getHomeLiveCopy } from '@/app/_components/home/home-live-copy';
import {
  HOME_FILTER_EVENT,
  HomeLiveProvider,
  isHomeLiveFilter,
  type HomeLiveContextValue,
  type HomeLiveFilter,
} from '@/app/_components/home/home-live-context';
import { resolveRealSampleAt } from '@/app/_components/home/home-live-summary';
import type { HomeDiagnosisSummary } from '@/lib/home-diagnosis';
import { Button } from '@/components/ui/button';
import type { StationSnapshot } from '@/lib/api-types';
import { formatInteger } from '@/lib/format';
import { fetchStationsSnapshot } from '@/lib/fetch-stations';
import type { MessageKey } from '@/lib/i18n/messages';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';
import type { DistrictOption } from '@/server-functions/home';
import {
  buildFilterChangeEvent,
  buildFilterClearEvent,
  buildObservatoryEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';

export { HOME_FILTER_EVENT, isHomeLiveFilter };
export type { HomeLiveFilter };

const QUICK_FILTERS: { key: HomeDiagnosisFilter; labelKey: MessageKey }[] = [
  { key: 'all', labelKey: 'home.live.filter.all' },
  { key: 'bikes', labelKey: 'home.live.filter.bikes' },
  { key: 'anchors', labelKey: 'home.live.filter.anchors' },
];

export type HomeLiveSectionProps = {
  /** Red completa ya resuelta. Si falta, se pide a /api/stations tras hidratar. */
  stations?: StationSnapshot[];
  /** Total de estaciones del loader: pinta el contador antes de que llegue la red. */
  stationsTotal?: number;
  districts: DistrictOption[];
  problemStations: HomeDiagnosisSummary[];
  mostUsedStations: HomeDiagnosisSummary[];
  /** Cabecera propia (H1 y descripción) para la columna izquierda del hero. */
  intro?: ReactNode;
  /** CTA de proximidad que la portada coloca tras las acciones de filtro. */
  nearby?: ReactNode;
  /** Bloques que se colocan tras el hero y antes del diagnóstico. */
  children?: ReactNode;
  /** Panel de barrios que comparte fila con el diagnóstico en escritorio. */
  districtOverview?: ReactNode;
  className?: string;
};

function applyFilter(station: StationSnapshot, filter: HomeLiveFilter): boolean {
  if (filter === 'bikes') {
    return station.bikesAvailable > 0;
  }

  if (filter === 'anchors') {
    return station.anchorsFree > 0;
  }

  if (filter === 'critical') {
    return station.bikesAvailable === 0 || station.anchorsFree === 0;
  }

  return true;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

const NO_STATIONS: StationSnapshot[] = [];

/** ~2 min: dentro del límite de 40 req/min de /api/stations incluso con varias pestañas. */
const HOME_STATIONS_REFRESH_MS = 120_000;

const ACTIVE_CHIP_CLASS =
  'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm hover:border-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)]';

function actionButtonClass(isActive: boolean): string {
  return isActive
    ? 'flex w-full items-start gap-3 rounded-xl border border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_12%,var(--card))] px-3 py-2.5 text-left shadow-sm transition'
    : 'flex w-full items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2.5 text-left transition hover:border-[var(--primary)]/40 hover:bg-[var(--card)]';
}

export function HomeLiveSection({
  stations: stationsProp,
  stationsTotal,
  districts,
  problemStations,
  mostUsedStations,
  intro,
  nearby,
  children,
  districtOverview,
  className,
}: HomeLiveSectionProps) {
  const instance = useInstanceConfig();
  const { locale, t } = useT();
  const copy = getHomeLiveCopy(locale);
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const [filter, setFilter] = useState<HomeLiveFilter>('all');
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const { favoriteStationIds, toggleFavoriteStation } = useFavoriteStations();
  const [fetchedStations, setFetchedStations] = useState<StationSnapshot[] | null>(null);
  const [isLoadingStations, setIsLoadingStations] = useState(stationsProp == null);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const hasStationsRef = useRef(stationsProp != null);

  const stations = stationsProp ?? fetchedStations ?? NO_STATIONS;
  const sampleAt = useMemo(() => resolveRealSampleAt(stations), [stations]);

  const districtNamesByStationId = useMemo(() => {
    const names = new Map<string, string>();
    for (const summary of [...problemStations, ...mostUsedStations]) {
      if (summary.districtName) {
        names.set(summary.station.id, summary.districtName);
      }
    }
    return names;
  }, [problemStations, mostUsedStations]);

  const revealMap = useCallback(() => {
    const node = mapSectionRef.current;
    if (!node) {
      return;
    }

    if (typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const selectFilter = useCallback(
    (nextFilter: HomeLiveFilter, options?: { revealMap?: boolean }) => {
      setFilter(nextFilter);
      if (options?.revealMap !== false) {
        revealMap();
      }
    },
    [revealMap],
  );

  const retryStations = useCallback(() => {
    setLoadError(false);
    setIsLoadingStations(true);
    setReloadKey((key) => key + 1);
  }, []);

  // Las métricas del hero de estado pueden actuar como filtros de la red viva.
  useEffect(() => {
    const handleHomeFilter = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (isHomeLiveFilter(detail)) {
        selectFilter(detail);
      }
    };

    window.addEventListener(HOME_FILTER_EVENT, handleHomeFilter);
    return () => window.removeEventListener(HOME_FILTER_EVENT, handleHomeFilter);
  }, [selectFilter]);

  // El HTML inicial solo lleva el resumen y los top 5; el mapa y el buscador
  // reciben la red completa de /api/stations una vez hidratada la página.
  useEffect(() => {
    if (stationsProp) {
      return;
    }

    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const load = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      fetchStationsSnapshot({ signal: current.signal })
        .then(({ stations: fetched }) => {
          if (current.signal.aborted) {
            return;
          }
          hasStationsRef.current = true;
          setFetchedStations(fetched);
          setIsLoadingStations(false);
          setLoadError(false);
          // Una red vacía o un fallo no deben borrar los favoritos guardados.
          if (fetched.length > 0) {
            pruneStoredFavorites(fetched.map((station) => station.id));
          }
        })
        .catch((error: unknown) => {
          if (current.signal.aborted || isAbortError(error)) {
            return;
          }
          if (!hasStationsRef.current) {
            setIsLoadingStations(false);
            setLoadError(true);
          }
        });
    };

    // Al volver a la pestaña se refresca de inmediato si pasó el intervalo.
    let lastLoadAt = Date.now();
    const loadTracked = () => {
      lastLoadAt = Date.now();
      load();
    };
    const onVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastLoadAt >= HOME_STATIONS_REFRESH_MS
      ) {
        loadTracked();
      }
    };

    loadTracked();
    timer = setTimeout(function tick() {
      if (stopped) return;
      if (document.visibilityState === 'visible') loadTracked();
      timer = setTimeout(tick, HOME_STATIONS_REFRESH_MS);
    }, HOME_STATIONS_REFRESH_MS);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [stationsProp, reloadKey]);

  const filteredStations = useMemo(
    () => stations.filter((station) => applyFilter(station, filter)),
    [stations, filter],
  );

  const searchStations: StationSuggestion[] = useMemo(
    () =>
      stations.map((station) => ({
        id: station.id,
        name: station.name,
        bikesAvailable: station.bikesAvailable,
      })),
    [stations],
  );

  const handleQuickFilter = (nextFilter: HomeLiveFilter, source = 'home_quick_filter') => {
    if (nextFilter === 'all' && filter !== 'all') {
      trackEvent(buildFilterClearEvent({
        surface: 'public',
        routeKey,
        source,
        module: 'home_live',
        filterCategory: 'station_availability',
      }));
      setFilter(nextFilter);
      return;
    }

    setFilter(nextFilter);
    trackEvent(
      buildFilterChangeEvent({
        surface: 'public',
        routeKey,
        module: 'home_live',
        source,
        destination: nextFilter,
        resultCount: stations.filter((station) => applyFilter(station, nextFilter)).length,
      }),
    );
  };

  const diagnosisFilter: HomeDiagnosisFilter = filter === 'critical' ? 'all' : filter;

  const contextValue = useMemo<HomeLiveContextValue>(
    () => ({
      stations,
      filteredStations,
      filter,
      selectFilter,
      isLoading: isLoadingStations,
      error: loadError,
      retry: retryStations,
      sampleAt,
      districtNamesByStationId,
    }),
    [
      stations,
      filteredStations,
      filter,
      selectFilter,
      isLoadingStations,
      loadError,
      retryStations,
      sampleAt,
      districtNamesByStationId,
    ],
  );

  return (
    <HomeLiveProvider value={contextValue}>
      <div className={`flex flex-col gap-4 ${className ?? ''}`.trim()}>
        <section className="ui-page-hero" aria-label={copy.heroLabel}>
          <div className="grid gap-5 lg:grid-cols-[45fr_55fr] lg:items-start">
            <div className="flex min-w-0 flex-col gap-4">
              {intro ? (
                <div className="min-w-0 [&_.ui-page-hero]:border-0 [&_.ui-page-hero]:bg-none [&_.ui-page-hero]:bg-transparent [&_.ui-page-hero]:p-0 [&_.ui-page-hero]:shadow-none [&_.ui-page-hero]:backdrop-blur-none">
                  {intro}
                </div>
              ) : (
                <div>
                  <p className="stat-label">{t('home.live.kicker')}</p>
                  <h2 className="mt-1 text-xl font-black text-[var(--foreground)]">
                    {t('home.live.title')}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {t('home.live.subtitle')}
                  </p>
                </div>
              )}

              <PublicSearchForm
                stations={searchStations}
                districts={districts}
                globalSuggestions
                placeholder={t('home.live.search.placeholder')}
                label={t('home.live.search.label')}
                eventSource="home_search"
              />

              <div
                className="grid gap-2 sm:grid-cols-2"
                role="group"
                aria-label={copy.actionsLabel}
              >
                <button
                  type="button"
                  aria-pressed={filter === 'bikes'}
                  onClick={() => handleQuickFilter('bikes', 'home_find_bike')}
                  className={actionButtonClass(filter === 'bikes')}
                >
                  <span aria-hidden="true" className="text-lg leading-none">🚲</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-[var(--foreground)]">
                      {copy.findBike}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                      {copy.findBikeHint}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={filter === 'anchors'}
                  onClick={() => handleQuickFilter('anchors', 'home_return_bike')}
                  className={actionButtonClass(filter === 'anchors')}
                >
                  <span aria-hidden="true" className="text-lg leading-none">🅿️</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-[var(--foreground)]">
                      {copy.returnBike}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                      {copy.returnBikeHint}
                    </span>
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:max-lg:min-h-[96px] [&_button]:min-h-11">
                {QUICK_FILTERS.map((quickFilter) => (
                  <Button
                    key={quickFilter.key}
                    type="button"
                    variant="chip"
                    size="sm"
                    aria-pressed={filter === quickFilter.key}
                    style={filter === quickFilter.key ? { background: 'var(--primary)', color: 'var(--primary-foreground)' } : undefined}
                    onClick={() => handleQuickFilter(quickFilter.key)}
                    className={filter === quickFilter.key ? ACTIVE_CHIP_CLASS : ''}
                  >
                    {t(quickFilter.labelKey)}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="chip"
                  size="sm"
                  aria-pressed={filter === 'critical'}
                  style={filter === 'critical' ? { background: 'var(--primary)', color: 'var(--primary-foreground)' } : undefined}
                  onClick={() => handleQuickFilter('critical')}
                  className={filter === 'critical' ? ACTIVE_CHIP_CLASS : ''}
                >
                  {copy.criticalFilter}
                </Button>
                <span className="ui-chip sm:max-lg:min-w-[9.5rem]">
                  {stations.length === 0 && stationsTotal != null
                    ? t('home.live.count.total', { total: formatInteger(stationsTotal, locale) })
                    : t('home.live.count.filtered', {
                        shown: formatInteger(filteredStations.length, locale),
                        total: formatInteger(stations.length, locale),
                      })}
                </span>
                {instance.features.biciradarPromo ? (
                  <TrackedLink
                    href={appRoutes.biciradar()}
                    trackingEvent={buildObservatoryEvent('biciradar_handoff_clicked', {
                      surface: 'public',
                      routeKey: 'home',
                      source: 'home_nearby_chip',
                    })}
                    className="ui-chip"
                  >
                    {t('home.live.nearby')}
                  </TrackedLink>
                ) : null}
              </div>

              {nearby ? <div className="min-w-0">{nearby}</div> : null}

              <HomeFavoriteStations
                stations={stations}
                isLoading={isLoadingStations}
                refreshedAt={sampleAt}
                compact
                className="ui-section-card"
              />
            </div>

            <div
              ref={mapSectionRef}
              id="home-live-map"
              data-home-map
              className="min-w-0"
            >
              <HomeMapSection
                stations={filteredStations}
                isLoading={isLoadingStations}
                error={loadError}
                onRetry={retryStations}
                selectedStationId={selectedStationId}
                onSelectStation={setSelectedStationId}
                favoriteStationIds={favoriteStationIds}
                onToggleFavorite={toggleFavoriteStation}
              />
            </div>
          </div>
        </section>

        {children}

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          {districtOverview ? <div className="min-w-0">{districtOverview}</div> : null}
          <HomeDiagnosis
            problemStations={problemStations}
            mostUsedStations={mostUsedStations}
            filter={diagnosisFilter}
            className={`ui-section-card min-w-0${districtOverview ? '' : ' lg:col-span-2'}`}
          />
        </div>
      </div>
    </HomeLiveProvider>
  );
}
