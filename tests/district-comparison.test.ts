import { describe, expect, it } from 'vitest';
import {
  buildDistrictComparison,
  resolveDistrictComparisonPair,
  type BuildDistrictComparisonInput,
  type DistrictDailyDemandInput,
  type DistrictHourlyProfileInput,
  type DistrictStationAssignment,
} from '@/lib/district-comparison';
import type { DistrictSeoRow } from '@/lib/seo-districts';

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 2,
    bikesAvailable: 10,
    anchorsFree: 20,
    capacity: 40,
    avgTurnover: 100,
    avgAvailabilityRisk: 4,
    topStations: [
      {
        stationId: 's1',
        stationName: 'Plaza',
        bikesAvailable: 4,
        anchorsFree: 8,
        capacity: 16,
        turnoverScore: 120,
        availabilityRisk: 3,
      },
    ],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 6,
    topStations: [
      {
        stationId: 's3',
        stationName: 'Estación',
        bikesAvailable: 5,
        anchorsFree: 5,
        capacity: 20,
        turnoverScore: 60,
        availabilityRisk: 6,
      },
    ],
  },
];

const assignments: DistrictStationAssignment[] = [
  { stationId: 's1', districtSlug: 'centro' },
  { stationId: 's2', districtSlug: 'centro' },
  { stationId: 's3', districtSlug: 'delicias' },
  { stationId: 'otro', districtSlug: 'no-existe' },
];

const hourlyProfiles: DistrictHourlyProfileInput[] = [
  // Centro: 40 muestras, 17 con problema (2 en punta de 10) -> 42,5 % y 80 % servicio en punta.
  { stationId: 's1', hour: 8, sampleCount: 10, emptyShare: 0.2, fullShare: 0 },
  { stationId: 's2', hour: 12, sampleCount: 30, emptyShare: 0, fullShare: 0.5 },
  // Delicias: 20 muestras, 5 con problema en punta -> 25 % y 75 % servicio.
  { stationId: 's3', hour: 18, sampleCount: 20, emptyShare: 0, fullShare: 0.25 },
  // Otra estación no debe filtrarse al barrio.
  { stationId: 'otro', hour: 8, sampleCount: 100, emptyShare: 1, fullShare: 0 },
];

const dailyDemand: DistrictDailyDemandInput[] = [
  { stationId: 's1', day: '2026-12-01', demandScore: 10, sampleCount: 1 },
  { stationId: 's1', day: '2026-12-02', demandScore: 30, sampleCount: 1 },
  { stationId: 's2', day: '2026-12-01', demandScore: 20, sampleCount: 1 },
  { stationId: 's3', day: '2026-12-01', demandScore: 12, sampleCount: 1 },
  { stationId: 'otro', day: '2026-12-01', demandScore: 999, sampleCount: 1 },
];

function buildInput(overrides: Partial<BuildDistrictComparisonInput> = {}): BuildDistrictComparisonInput {
  return {
    leftSlug: 'centro',
    rightSlug: 'delicias',
    rows,
    stationDistricts: assignments,
    hourlyProfiles,
    dailyDemand,
    rankingPeriod: {
      start: '2026-12-01T00:00:00.000Z',
      end: '2026-12-15T00:00:00.000Z',
    },
    rankingDataAvailable: true,
    generatedAt: '2026-12-30T10:00:00.000Z',
    ...overrides,
  };
}

describe('resolveDistrictComparisonPair', () => {
  it('orders and normalizes the pair to a single canonical path', () => {
    expect(resolveDistrictComparisonPair('delicias', 'centro')).toEqual({
      left: 'centro',
      right: 'delicias',
      swapped: true,
    });
    expect(resolveDistrictComparisonPair('  Centro ', 'Delicias')).toEqual({
      left: 'centro',
      right: 'delicias',
      swapped: true,
    });
    expect(resolveDistrictComparisonPair('centro', 'delicias')).toEqual({
      left: 'centro',
      right: 'delicias',
      swapped: false,
    });
  });

  it('rejects missing or identical districts', () => {
    expect(resolveDistrictComparisonPair('centro', 'centro')).toBeNull();
    expect(resolveDistrictComparisonPair('', 'centro')).toBeNull();
    expect(resolveDistrictComparisonPair('centro', null)).toBeNull();
  });
});

describe('buildDistrictComparison', () => {
  it('does not present an incomplete district ranking as zero', () => {
    const model = buildDistrictComparison(buildInput({
      rows: rows.map(row => ({ ...row, incompleteTurnover: true, incompleteAvailability: true })),
    }));
    expect(model?.left.indicators.activityPerStation).toBeNull();
    expect(model?.right.indicators.activityPer100Anchors).toBeNull();
    expect(model?.left.indicators.availabilityRiskHoursPerStation).toBeNull();
  });
  it('builds normalized indicators with explicit periods and no data leakage between districts', () => {
    const model = buildDistrictComparison(buildInput());
    expect(model).not.toBeNull();
    if (!model) return;

    expect(model.left.slug).toBe('centro');
    expect(model.right.slug).toBe('delicias');
    expect(model.periods).toEqual({
      snapshotAt: '2026-12-30T10:00:00.000Z',
      ranking: {
        start: '2026-12-01T00:00:00.000Z',
        end: '2026-12-15T00:00:00.000Z',
      },
      hourly: { days: 30, label: 'últimos 30 días' },
      daily: { days: 90, label: 'últimos 90 días' },
    });

    const left = model.left.indicators;
    expect(left.occupancy).toBeCloseTo(0.25);
    expect(left.activityPerStation).toBe(100);
    expect(left.activityPer100Anchors).toBeCloseTo(500);
    expect(left.availabilityRiskHoursPerStation).toBe(4);
    expect(left.problemShare).toBeCloseTo(0.425);
    expect(left.peakHourServiceShare).toBeCloseTo(0.8);
    expect(left.hourlyStationCount).toBe(2);
    expect(left.hourlySampleCount).toBe(40);
    expect(left.dailyActivityPerStation).toBeCloseTo(20);
    expect(left.dailyDays).toBe(2);
    expect(left.dailyStationDays).toBe(3);
    expect(left.dailyStationCount).toBe(2);

    const right = model.right.indicators;
    expect(right.occupancy).toBeCloseTo(0.25);
    expect(right.activityPerStation).toBe(60);
    expect(right.activityPer100Anchors).toBeCloseTo(300);
    expect(right.problemShare).toBeCloseTo(0.25);
    expect(right.peakHourServiceShare).toBeCloseTo(0.75);
    expect(right.hourlyStationCount).toBe(1);
    expect(right.hourlySampleCount).toBe(20);
    expect(right.dailyActivityPerStation).toBeCloseTo(12);
    expect(right.dailyDays).toBe(1);
    expect(right.dailyStationDays).toBe(1);

    const metrics = Object.fromEntries(model.metrics.map((metric) => [metric.key, metric]));
    expect(metrics.occupancy?.leftDisplay).toBe('25%');
    expect(metrics.occupancy?.differenceDisplay).toBe('0 pp');
    expect(metrics.coverage?.leftDisplay).toBe('42,5%');
    expect(metrics.coverage?.rightDisplay).toBe('25%');
    expect(metrics.coverage?.differenceDisplay).toBe('+17,5 pp');
    expect(metrics.tension?.leftDisplay).toContain('500');
    expect(metrics.tension?.rightDisplay).toContain('300');
    expect(metrics.demand?.leftDisplay).toContain('20');
    expect(model.limitations.join(' ')).toContain('07:00–09:59 y 17:00–19:59');
    expect(model.limitations.join(' ')).toContain('no se sustituyen por cero');
    expect(model.left.option.href).toBe('/estadisticas/barrios/centro');
    expect(model.right.option.href).toBe('/estadisticas/barrios/delicias');
  });

  it('canonicalizes reversed inputs and rejects unknown or duplicate districts', () => {
    const reversed = buildDistrictComparison(
      buildInput({ leftSlug: 'delicias', rightSlug: 'centro' }),
    );
    expect(reversed?.left.slug).toBe('centro');
    expect(reversed?.right.slug).toBe('delicias');

    expect(buildDistrictComparison(buildInput({ leftSlug: 'centro', rightSlug: 'centro' }))).toBeNull();
    expect(buildDistrictComparison(buildInput({ rightSlug: 'inexistente' }))).toBeNull();
  });

  it('leaves missing series as null instead of inventing zero and explains the gap', () => {
    const model = buildDistrictComparison(
      buildInput({
        hourlyProfiles: [],
        dailyDemand: [],
        rankingDataAvailable: false,
        rankingPeriod: null,
      }),
    );
    expect(model).not.toBeNull();
    if (!model) return;

    expect(model.left.indicators.problemShare).toBeNull();
    expect(model.left.indicators.peakHourServiceShare).toBeNull();
    expect(model.left.indicators.dailyActivityPerStation).toBeNull();
    expect(model.left.indicators.activityPerStation).toBeNull();
    expect(model.left.indicators.activityPer100Anchors).toBeNull();
    expect(model.left.indicators.availabilityRiskHoursPerStation).toBeNull();

    const limitations = model.limitations.join(' ');
    expect(limitations).toContain('No hay un corte de ranking disponible');
    expect(limitations).toContain('No hay perfiles horarios con muestras para Centro');
    expect(limitations).toContain('No hay demanda diaria agregada para Centro');
    expect(limitations).toContain('No hay perfiles horarios con muestras para Delicias');
    expect(model.metrics.find((metric) => metric.key === 'coverage')?.leftDisplay).toBe('Sin datos');
  });

  it('notes partial station coverage when only some stations have profiles or demand', () => {
    const model = buildDistrictComparison(
      buildInput({
        hourlyProfiles: hourlyProfiles.filter((row) => row.stationId !== 's2'),
        dailyDemand: dailyDemand.filter((row) => row.stationId !== 's2'),
      }),
    );
    expect(model).not.toBeNull();
    if (!model) return;

    expect(model.left.indicators.hourlyStationCount).toBe(1);
    expect(model.left.indicators.dailyStationCount).toBe(1);
    const limitations = model.limitations.join(' ');
    expect(limitations).toContain('Los perfiles horarios de Centro cubren 1 de 2 estaciones');
    expect(limitations).toContain('La demanda diaria de Centro cubre 1 de 2 estaciones');
  });
});
