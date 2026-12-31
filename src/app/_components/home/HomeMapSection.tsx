'use client';

import { useInstanceConfig } from '@/lib/instance-context';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { getHomeLiveCopy } from '@/app/_components/home/home-live-copy';
import type { StationSnapshot } from '@/lib/api-types';
import { getCitizenMapLegend } from '@/lib/map-colors';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';
import { buildObservatoryEvent } from '@/lib/analytics';
import { Button } from '@/components/ui/button';

// El motor del mapa (MapLibre) solo se descarga cuando la sección entra en el
// viewport; el `lazy` no ejecuta el import hasta renderizar el componente.
const MapEngineLazy = lazy(() =>
  import('@/app/dashboard/_components/MapEngine').then((m) => ({ default: m.MapEngine })),
);

export type HomeMapSectionProps = {
  stations: StationSnapshot[];
  /** La red aún se está pidiendo: muestra el esqueleto en vez del estado vacío. */
  isLoading?: boolean;
  /** Fallo inicial de la petición de estaciones. */
  error?: boolean;
  onRetry?: () => void;
  selectedStationId?: string | null;
  onSelectStation?: (id: string) => void;
  favoriteStationIds?: string[];
  onToggleFavorite?: (id: string) => void;
  className?: string;
};

// Altura única del mapa y de todos sus placeholders: responsive y sin saltos.
const HOME_MAP_HEIGHT_CLASS = 'h-[260px] sm:h-[340px] lg:h-[420px]';

function MapLoadingSkeleton() {
  const { t } = useT();

  return (
    <div
      role="status"
      aria-busy="true"
      className={`flex ${HOME_MAP_HEIGHT_CLASS} items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-6 text-center text-sm text-[var(--muted)]`}
    >
      {t('home.map.loading')}
    </div>
  );
}

export function HomeMapSection({
  stations,
  isLoading = false,
  error = false,
  onRetry,
  selectedStationId,
  onSelectStation,
  favoriteStationIds,
  onToggleFavorite,
  className,
}: HomeMapSectionProps) {
  const instance = useInstanceConfig();
  const { locale, t } = useT();
  const copy = getHomeLiveCopy(locale);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [isMapVisible, setIsMapVisible] = useState(false);

  useEffect(() => {
    if (isMapVisible || stations.length === 0) {
      return;
    }

    const node = mapContainerRef.current;

    if (!node) {
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      // Entornos sin IntersectionObserver (tests o navegadores antiguos): carga
      // el mapa sin esperar al scroll, pero fuera del render del efecto para no
      // provocar renders en cascada.
      const timer = setTimeout(() => setIsMapVisible(true), 0);
      return () => clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsMapVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [isMapVisible, stations.length]);

  return (
    <div className={className}>
      {/* En táctil, el gesto vertical hace scroll de la página en vez de quedarse en el mapa. */}
      <style>{`
        .home-live-map .maplibregl-canvas-container,
        .home-live-map .maplibregl-canvas {
          touch-action: pan-y !important;
        }
      `}</style>

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {getCitizenMapLegend(locale).map((item) => (
            <span key={item.color} className="ui-legend-item">
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[11px] font-black leading-none text-white"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span className="text-xs font-semibold text-[var(--foreground)]">{item.label}</span>
              <span className="text-[11px] text-[var(--muted)]">{item.description}</span>
            </span>
          ))}
        </div>

        <TrackedLink
          href={appRoutes.advancedMap()}
          ctaEvent={{
            source: 'home_map',
            ctaId: 'open_advanced_map',
            destination: 'stats_map',
            sourceRole: 'home',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          className="ui-inline-action min-h-0 px-3 py-2 text-xs"
        >
          {copy.advancedMap}
        </TrackedLink>
      </div>

      <div ref={mapContainerRef} className="home-live-map relative mt-3 min-w-0 touch-pan-y">
        {error ? (
          <div
            role="alert"
            className={`flex ${HOME_MAP_HEIGHT_CLASS} flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-6 text-center text-sm text-[var(--foreground)]`}
          >
            <p>{copy.loadError}</p>
            {onRetry ? (
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                {copy.retry}
              </Button>
            ) : null}
          </div>
        ) : isLoading ? (
          <MapLoadingSkeleton />
        ) : stations.length === 0 ? (
          <div className={`flex ${HOME_MAP_HEIGHT_CLASS} items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-6 text-center text-sm text-[var(--muted)]`}>
            {t('home.map.empty')}
          </div>
        ) : isMapVisible ? (
          <div className={`relative ${HOME_MAP_HEIGHT_CLASS} overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]`}>
            <Suspense fallback={<MapLoadingSkeleton />}>
              <MapEngineLazy
                stations={stations}
                colorScale="citizen"
                selectedStationId={selectedStationId ?? undefined}
                onSelectStation={onSelectStation}
                favoriteStationIds={favoriteStationIds}
                onToggleFavorite={onToggleFavorite}
              />
            </Suspense>
          </div>
        ) : (
          <MapLoadingSkeleton />
        )}

        {instance.features.biciradarPromo ? (
          <TrackedLink
            href={appRoutes.biciradar()}
            trackingEvent={buildObservatoryEvent('biciradar_handoff_clicked', {
              surface: 'public',
              routeKey: 'home',
              source: 'home_map_floating_cta',
            })}
            className="ui-primary-button shadow-lg absolute bottom-4 right-4 z-20"
          >
            {t('home.map.cta')}
          </TrackedLink>
        ) : null}
      </div>
    </div>
  );
}
