import { describe, expect, it } from 'vitest';
import { buildWrappedPayload, buildWrappedStats } from '@/lib/wrapped/build';
import { formatHourLabel, formatNumber } from '@/lib/wrapped/format';
import { isWrappedPath } from '@/lib/wrapped/path';
import { buildSampleWrappedSource } from '@/lib/wrapped/sample';
import { getWrappedYear } from '@/lib/site';
import type { WrappedSource } from '@/lib/wrapped/types';

function sourceWith(overrides: Partial<WrappedSource> = {}): WrappedSource {
  const base = buildSampleWrappedSource();
  return { ...base, ...overrides };
}

describe('Bizi Wrapped — cálculo de métricas', () => {
  it('suma la actividad diaria sin inventar viajes', () => {
    const stats = buildWrappedStats(
      sourceWith({
        daily: [
          { date: '2026-04-01', demand: 100, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 },
          { date: '2026-04-02', demand: 300, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 },
        ],
      })
    );
    expect(stats.totalDemand).toBe(400);
    expect(stats.daysWithData).toBe(2);
    expect(stats.averageDailyDemand).toBe(200);
  });

  it('detecta el día y la hora punta con normalización por día con muestra', () => {
    const stats = buildWrappedStats(
      sourceWith({
        daily: [
          { date: '2026-05-01', demand: 100, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 },
          { date: '2026-05-02', demand: 500, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 },
        ],
        hourly: [
          { hour: 8, demandPerDay: 10, activeDays: 10 },
          { hour: 12, demandPerDay: 80, activeDays: 10 },
          { hour: 19, demandPerDay: 5, activeDays: 1 },
        ],
      })
    );
    expect(stats.peakDay?.date).toBe('2026-05-02');
    expect(stats.peakDay?.ratio).toBeCloseTo(500 / 300);
    expect(stats.peakHour?.hour).toBe(12);
    expect(stats.peakHour?.label).toBe(formatHourLabel(12));
  });

  it('ordena estaciones y calcula su ratio sobre la media', () => {
    const stats = buildWrappedStats(
      sourceWith({
        stations: [
          { id: 'b', name: 'B', demand: 100, activeDays: 10 },
          { id: 'a', name: 'A', demand: 300, activeDays: 10 },
          { id: 'c', name: 'C', demand: 200, activeDays: 10 },
        ],
      })
    );
    expect(stats.topStation?.id).toBe('a');
    expect(stats.stationsRanking.map((station) => station.id)).toEqual(['a', 'c', 'b']);
    expect(stats.topStation?.ratio).toBeCloseTo(1.5);
  });

  it('normaliza la comparación laborable / fin de semana', () => {
    const stats = buildWrappedStats(
      sourceWith({
        daily: [
          { date: '2026-06-01', demand: 100, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 }, // lunes
          { date: '2026-06-02', demand: 100, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 }, // martes
          { date: '2026-06-06', demand: 50, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 }, // sábado
          { date: '2026-06-07', demand: 50, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 }, // domingo
        ],
      })
    );
    expect(stats.weekdayPerDay).toBe(100);
    expect(stats.weekendPerDay).toBe(50);
    expect(stats.weekdayRatio).toBe(2);
    expect(stats.weekdays.find((row) => row.isoDay === 1)?.demandPerDay).toBe(100);
  });

  it('marca meses parciales y solo compara meses con cobertura suficiente', () => {
    const stats = buildWrappedStats(
      sourceWith({
        daily: [
          ...Array.from({ length: 20 }, (_, index) => ({
            date: `2026-04-${String(index + 1).padStart(2, '0')}`,
            demand: 100,
            avgOccupancy: 0.3,
            balanceIndex: 0.6,
            sampleCount: 10,
          })),
          ...Array.from({ length: 20 }, (_, index) => ({
            date: `2026-05-${String(index + 1).padStart(2, '0')}`,
            demand: 150,
            avgOccupancy: 0.3,
            balanceIndex: 0.6,
            sampleCount: 10,
          })),
          { date: '2026-06-01', demand: 999, avgOccupancy: 0.3, balanceIndex: 0.6, sampleCount: 10 },
        ],
      })
    );
    expect(stats.months.find((month) => month.key === '2026-06')?.isPartial).toBe(true);
    expect(stats.peakMonth?.key).toBe('2026-05');
    expect(stats.surprise?.kind).toBe('growth');
    expect(stats.surprise?.valueLabel).toBe('+50 %');
  });

  it('el payload mantiene el estado de procedencia y las series para los gráficos', () => {
    const payload = buildWrappedPayload(sourceWith(), { status: 'sample', isSample: true });
    expect(payload.year).toBe(getWrappedYear());
    expect(payload.status).toBe('sample');
    expect(payload.isSample).toBe(true);
    expect(payload.chartData.daily.length).toBe(payload.stats.daysWithData);
    expect(payload.chartData.hourly).toHaveLength(24);
  });

  it('no calcula métricas cuando no hay datos', () => {
    const stats = buildWrappedStats(
      sourceWith({ daily: [], hourly: [], stations: [] })
    );
    expect(stats.totalDemand).toBe(0);
    expect(stats.peakDay).toBeNull();
    expect(stats.peakHour).toBeNull();
    expect(stats.topStation).toBeNull();
    expect(stats.surprise).toBeNull();
  });
});

describe('Bizi Wrapped — formato y ruta', () => {
  it('formatea números en español', () => {
    expect(formatNumber(1234567)).toBe('1.234.567');
  });

  it('solo trata /wrapped como experiencia fullscreen', () => {
    expect(isWrappedPath('/wrapped')).toBe(true);
    expect(isWrappedPath('/wrapped/')).toBe(true);
    expect(isWrappedPath('/estado')).toBe(false);
    expect(isWrappedPath('/wrapped-2026')).toBe(false);
  });
});
