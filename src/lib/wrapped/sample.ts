import { getWrappedYear } from '@/lib/site';
import { buildWrappedPayload } from './build';
import type { WrappedPayload, WrappedSource } from './types';

/**
 * Fixture SOLO para desarrollo. Se activa con WRAPPED_SAMPLE_DATA=true y la
 * experiencia muestra una marca visible "DATOS DE EJEMPLO". Nunca se sirve
 * como datos reales: el loader exige la variable explícitamente.
 */
export function buildSampleWrappedSource(): WrappedSource {
  const year = getWrappedYear();
  const daily: WrappedSource['daily'] = [];
  const start = Date.UTC(year, 2, 3);
  const dayMs = 86_400_000;

  for (let index = 0; index < 270; index += 1) {
    const date = new Date(start + index * dayMs);
    const iso = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    const month = date.getUTCMonth();
    const weekendDip = weekday === 0 ? 0.78 : weekday === 6 ? 0.86 : 1;
    const seasonal = 1 + 0.09 * Math.sin(((month - 2) / 12) * Math.PI * 2);
    const wave = 1 + 0.05 * Math.sin(index / 7);
    // Un pico artificial y redondo para comprobar la pantalla del día récord.
    const spike = iso === `${year}-06-15` ? 1.45 : 1;
    const demand = Math.round((8200 * weekendDip * seasonal * wave * spike) / 100) * 100;
    daily.push({
      date: iso,
      demand,
      avgOccupancy: 0.3,
      balanceIndex: 0.6,
      sampleCount: 198720,
    });
  }

  const hourlyShape = [
    0.35, 0.28, 0.24, 0.22, 0.24, 0.32, 0.52, 0.78, 0.92, 0.86, 0.84, 0.95, 1.28,
    1.02, 0.9, 0.94, 1.08, 1.18, 1.22, 1.05, 0.82, 0.66, 0.54, 0.44,
  ];
  const hourly = hourlyShape.map((shape, hour) => ({
    hour,
    demandPerDay: Math.round(shape * 700),
    activeDays: 270,
  }));

  const stations = [
    'Ejemplo: Plaza del Pilar',
    'Ejemplo: Estación Central',
    'Ejemplo: Delicias',
    'Ejemplo: Universidad',
    'Ejemplo: Parque Grande',
    'Ejemplo: Actur',
    'Ejemplo: La Almozara',
    'Ejemplo: Casablanca',
  ].map((name, index) => ({
    id: `sample-${index + 1}`,
    name,
    demand: (8 - index) * 100_000,
    activeDays: 270,
  }));

  return {
    year,
    coverage: {
      firstDate: daily[0]?.date ?? null,
      lastDate: daily.at(-1)?.date ?? null,
      daysWithData: daily.length,
      activeStations: 276,
      generatedAt: new Date().toISOString(),
    },
    daily,
    hourly,
    stations,
  };
}

export function buildSampleWrappedPayload(): WrappedPayload {
  return buildWrappedPayload(buildSampleWrappedSource(), {
    status: 'sample',
    isSample: true,
  });
}
