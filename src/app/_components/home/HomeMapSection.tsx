'use client';

import { useInstanceConfig } from '@/lib/instance-context';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import type { StationSnapshot } from '@/lib/api-types';
import { getCitizenMapLegend } from '@/lib/map-colors';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';
import { buildObservatoryEvent } from '@/lib/analytics';

// El motor del mapa (MapLibre) solo se descarga cuando la sección entra en el
// viewport; el `lazy` no ejecuta el import hasta renderizar el componente.
const MapEngineLazy = lazy(() =>
  import('@/app/dashboard/_components/MapEngine').then((m) => ({ default: m.MapEngine })),
);

export type HomeMapSectionProps = {
  stations: StationSnapshot[];
  /** La red aún se está pidiendo: muestra el esqueleto en vez del estado vacío. */
  isLoading?: boolean;
  selectedStationId?: string | null;
  onSelectStation?: (id: string) => void;
  favoriteStationIds?: string[];
  onToggleFavorite?: (id: string) => void;
  className?: string;
};

// Altura única del mapa y de todos sus placeholders: evita saltos de layout.
const HOME_MAP_HEIGHT_CLASS = 'h-[420px]';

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
  selectedStationId,
  onSelectStation,
  favoriteStationIds,
  onToggleFavorite,
  className,
}: HomeMapSectionProps) {
  const instance = useInstanceConfig();
  const { locale, t } = useT();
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

      <div ref={mapContainerRef} className="relative mt-3">
        {isLoading ? (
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
