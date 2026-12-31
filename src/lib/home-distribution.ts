import type { StationSnapshot } from '@/lib/api-types';
import { getCitizenStatus } from '@/lib/map-colors';

export const HOME_DISTRIBUTION_CATEGORIES = [
  'balanced',
  'low',
  'empty',
  'full',
  'invalid',
] as const;

export type HomeDistributionCategory = (typeof HOME_DISTRIBUTION_CATEGORIES)[number];

/**
 * Recuento excluyente de estaciones para la distribución de la portada.
 * `total` es la suma de las cinco categorías.
 */
export type HomeDistribution = Record<HomeDistributionCategory, number> & {
  total: number;
};

function hasValidSnapshot(station: StationSnapshot): boolean {
  return (
    Number.isFinite(station.capacity) &&
    station.capacity > 0 &&
    Number.isFinite(station.bikesAvailable) &&
    station.bikesAvailable >= 0 &&
    Number.isFinite(station.anchorsFree) &&
    station.anchorsFree >= 0
  );
}

/**
 * Clasifica la red actual en categorías excluyentes usando los umbrales
 * ciudadanos existentes: una estación sin capacidad declarada es inválida; sin
 * bicis es vacía; sin huecos es llena; con menos de 3 bicis o 3 huecos es de
 * baja disponibilidad; el resto está equilibrada. Vacía tiene prioridad sobre
 * llena cuando faltan ambas cosas.
 */
export function buildHomeDistribution(stations: readonly StationSnapshot[]): HomeDistribution {
  const distribution: HomeDistribution = {
    balanced: 0,
    low: 0,
    empty: 0,
    full: 0,
    invalid: 0,
    total: stations.length,
  };

  for (const station of stations) {
    if (!hasValidSnapshot(station)) {
      distribution.invalid += 1;
      continue;
    }

    if (station.bikesAvailable <= 0) {
      distribution.empty += 1;
      continue;
    }

    if (station.anchorsFree <= 0) {
      distribution.full += 1;
      continue;
    }

    if (getCitizenStatus(station).level === 'low') {
      distribution.low += 1;
      continue;
    }

    distribution.balanced += 1;
  }

  return distribution;
}
