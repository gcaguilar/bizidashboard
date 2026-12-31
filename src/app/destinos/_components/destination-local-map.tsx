'use client';

import { lazy, Suspense, useId } from 'react';
import {
  haversineDistanceMeters,
  type Destination,
  type DestinationTravelMode,
  type NearbyStation,
} from '@/lib/destinations';
import { createDestinationTranslator } from '@/lib/i18n/destinations';
import type { Locale } from '@/lib/i18n/locales';
import type { NearbyStationSummary } from '@/lib/seo-stations';

const StationLocalMapLazy = lazy(() =>
  import('@/app/estadisticas/estaciones/_components/StationLocalMap').then(
    (module) => ({ default: module.StationLocalMap }),
  ),
);

type MapStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export type DestinationMapModel = {
  station: MapStation;
  alternatives: NearbyStationSummary[];
  selectedStationId: string | null;
};

type DestinationMapModelInput = {
  destination: Destination;
  selectedStation: NearbyStation | null;
  alternatives: NearbyStation[];
  destinationLabel: string;
};

/**
 * Adapta el destino y la selección actual (mejor opción llegar/salir) al
 * modelo del mapa local reutilizado de estaciones. La estrella del mapa es la
 * mejor opción seleccionada; el destino y las alternativas reales se dibujan
 * como puntos numerados con sus coordenadas reales y distancia a la selección.
 */
export function buildDestinationMapModel({
  destination,
  selectedStation,
  alternatives,
  destinationLabel,
}: DestinationMapModelInput): DestinationMapModel {
  const selected = selectedStation;
  const station: MapStation = selected
    ? {
        id: selected.id,
        name: selected.name,
        lat: selected.lat,
        lon: selected.lon,
      }
    : {
        id: destination.slug,
        name: destination.name,
        lat: destination.lat,
        lon: destination.lon,
      };

  const entries: NearbyStationSummary[] = [];
  if (selected) {
    entries.push({
      station: {
        id: destination.slug,
        name: destinationLabel,
        lat: destination.lat,
        lon: destination.lon,
        capacity: 0,
        bikesAvailable: 0,
        anchorsFree: 0,
      },
      distanceMeters: haversineDistanceMeters(selected, destination),
    });
  }

  for (const candidate of alternatives) {
    if (selected && candidate.id === selected.id) {
      continue;
    }
    if (!Number.isFinite(candidate.lat) || !Number.isFinite(candidate.lon)) {
      continue;
    }
    entries.push({
      station: {
        id: candidate.id,
        name: candidate.name,
        lat: candidate.lat,
        lon: candidate.lon,
        capacity: candidate.capacity,
        bikesAvailable: candidate.bikesAvailable,
        anchorsFree: candidate.anchorsFree,
      },
      distanceMeters: selected
        ? haversineDistanceMeters(selected, candidate)
        : candidate.distanceMeters,
    });
  }

  return {
    station,
    alternatives: entries,
    selectedStationId: selected?.id ?? null,
  };
}

type DestinationLocalMapProps = {
  destination: Destination;
  selectedStation: NearbyStation | null;
  alternatives: NearbyStation[];
  mode: DestinationTravelMode;
  locale: Locale;
};

/**
 * Mapa embebido de la ficha de destino. Carga bajo demanda el mapa SVG local
 * ya existente en el proyecto (sin MapLibre ni dependencias nuevas), reserva
 * altura para evitar saltos y mantiene una descripción accesible con la lista
 * de puntos que acompaña a la selección llegar/salir.
 */
export function DestinationLocalMap({
  destination,
  selectedStation,
  alternatives,
  mode,
  locale,
}: DestinationLocalMapProps) {
  const t = createDestinationTranslator(locale);
  const headingId = `destination-local-map-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const model = buildDestinationMapModel({
    destination,
    selectedStation,
    alternatives,
    destinationLabel: t('destination.detail.plan.map.destinationPoint', {
      name: destination.name,
    }),
  });
  const selectedName = selectedStation?.name ?? destination.name;

  return (
    <section
      className="mt-4"
      aria-labelledby={headingId}
      data-map-slot="destination-local-map"
    >
      <h5 id={headingId} className="text-base font-black text-[var(--foreground)]">
        {t('destination.detail.plan.map.title')}
      </h5>
      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
        {t('destination.detail.plan.map.intro')}
      </p>
      <p
        className="mt-2 text-xs font-semibold text-[var(--foreground)]"
        aria-live="polite"
      >
        {t(
          mode === 'arrive'
            ? 'destination.detail.plan.map.selected.arrive'
            : 'destination.detail.plan.map.selected.depart',
          { name: selectedName },
        )}
      </p>
      <div
        className="relative mt-3 min-h-[380px] sm:min-h-[500px]"
        data-reserved-map-height="true"
      >
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              className="flex h-[380px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-sm text-[var(--muted)] sm:h-[500px]"
            >
              {t('destination.detail.plan.map.loading')}
            </div>
          }
        >
          <div className="mx-auto max-w-[560px]">
            <StationLocalMapLazy
              station={model.station}
              alternatives={model.alternatives}
            />
          </div>
        </Suspense>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-[var(--muted)]">
        {t('destination.detail.plan.map.legend')}
      </p>
    </section>
  );
}
