import { createServerFn } from '@tanstack/react-start';
import type { StationDirectoryEntry } from './stations-directory-model';

type StationWithOptionalAddress = {
  address?: unknown;
  street?: unknown;
};

function readOptionalText(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

/**
 * Carga exclusiva del directorio: añade barrio y calle (si existe en la
 * fuente) a la fila pública sin modificar el contrato compartido de
 * `server-functions/estaciones.ts` ni `lib/seo-stations.ts`.
 */
export const getStationsDirectoryEntries = createServerFn({ method: 'GET' }).handler(
  async (): Promise<StationDirectoryEntry[]> => {
    const { getStationSeoRows } = await import('@/lib/seo-stations');
    const rows = await getStationSeoRows();

    return rows.map((row) => {
      const station = row.station as typeof row.station & StationWithOptionalAddress;
      return {
        station: {
          id: station.id,
          name: station.name,
          bikesAvailable: station.bikesAvailable,
          anchorsFree: station.anchorsFree,
          capacity: station.capacity,
          lat: station.lat,
          lon: station.lon,
        },
        currentOccupancy: row.currentOccupancy,
        turnover: row.turnover
          ? {
              turnoverScore: row.turnover.turnoverScore,
              emptyHours: row.turnover.emptyHours,
              fullHours: row.turnover.fullHours,
            }
          : null,
        districtName: row.districtName,
        districtSlug: row.districtSlug,
        street: readOptionalText(station.street, station.address),
      };
    });
  },
);
