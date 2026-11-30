import { describe, expect, it } from 'vitest';
import {
  buildEvolutionSeries,
  bucketKeyForDay,
  formatFrameLabel,
  getEvolutionAvailabilityColor,
  getEvolutionActivityColor,
  getEvolutionMarkerRadius,
  type EvolutionDailyRow,
  type EvolutionStationMeta,
} from '@/lib/evolution-model';

const stations: EvolutionStationMeta[] = [
  { id: '1', name: 'Uno', lat: 41.65, lon: -0.88, capacity: 20, isActive: true },
  { id: '2', name: 'Dos', lat: 41.66, lon: -0.89, capacity: 10, isActive: true },
  { id: '3', name: 'Sin coordenadas', lat: 0, lon: 0, capacity: 10, isActive: false },
];

function row(day: string, stationId: string, values: Partial<EvolutionDailyRow> = {}): EvolutionDailyRow {
  return {
    stationId,
    day,
    bikesAvg: 10,
    anchorsAvg: 10,
    bikesMin: 8,
    bikesMax: 12,
    anchorsMin: 8,
    anchorsMax: 12,
    occupancyAvg: 0.5,
    sampleCount: 10,
    ...values,
  };
}

function series(rows: EvolutionDailyRow[], granularity: 'day' | 'week' | 'month' = 'day') {
  return buildEvolutionSeries({
    stations,
    rows,
    granularity,
    month: null,
    generatedAt: '2026-11-30T00:00:00.000Z',
  });
}

describe('bucket keys', () => {
  it('uses UTC Mondays for weeks and the first of the month for months', () => {
    // 2026-11-03 es martes.
    expect(bucketKeyForDay('2026-11-03', 'week')).toBe('2026-11-02');
    expect(bucketKeyForDay('2026-11-03', 'month')).toBe('2026-11-01');
    expect(bucketKeyForDay('2026-11-03', 'day')).toBe('2026-11-03');
  });

  it('formats labels per granularity', () => {
    expect(formatFrameLabel('2026-11-02', 'week')).toMatch(/^Semana del/);
    expect(formatFrameLabel('2026-11-01', 'month')).toBe('Noviembre de 2026');
  });
});

describe('buildEvolutionSeries', () => {
  it('aggregates by samples and carries a missing day only once', () => {
    const result = series([
      row('2026-11-01', '1', { sampleCount: 3, bikesAvg: 3, anchorsAvg: 17, occupancyAvg: 0.15 }),
      row('2026-11-01', '1', { day: '2026-11-01', sampleCount: 1, bikesAvg: 11, anchorsAvg: 9, occupancyAvg: 0.55 }),
      row('2026-11-01', '2'),
      row('2026-11-03', '2'),
    ]);

    expect(result.hasData).toBe(true);
    expect(result.frames).toHaveLength(3);
    expect(result.frames[0].values['1']?.bikes).toBe(5);
    expect(result.frames[0].values['1']?.occupancy).toBeCloseTo(0.25, 2);
    expect(result.frames[1].values['1']).toMatchObject({ stale: true, bikes: 5, demand: 0 });
    expect(result.frames[2].values['1']).toBeUndefined();
    expect(result.frames[2].values['2']?.stale).toBe(false);
  });

  it('groups rows inside the same ISO week', () => {
    const result = series(
      [
        row('2026-11-02', '1', { bikesAvg: 8, sampleCount: 4 }),
        row('2026-11-03', '1', { bikesAvg: 12, sampleCount: 6 }),
      ],
      'week'
    );

    expect(result.frames).toHaveLength(1);
    expect(result.frames[0].key).toBe('2026-11-02');
    expect(result.frames[0].values['1']?.bikes).toBeCloseTo(10.4, 2);
    // La rotación es media diaria, no suma de la semana.
    expect(result.frames[0].values['1']?.demand).toBe(8);
  });

  it('marks frames with missing stations as partial', () => {
    const result = series(
      [
        row('2026-11-01', '1'),
        row('2026-11-01', '2'),
        row('2026-11-02', '1'),
      ],
      'day'
    );

    expect(result.frames[0].isPartial).toBe(false);
    expect(result.frames[1].isPartial).toBe(true);
    expect(result.frames[1].observedCount).toBe(1);
  });

  it('records first and last observation per station', () => {
    const result = series([
      row('2026-11-01', '1'),
      row('2026-11-03', '1'),
      row('2026-11-03', '2'),
    ]);

    expect(result.stations.find((station) => station.id === '1')).toMatchObject({
      firstDay: '2026-11-01',
      lastDay: '2026-11-03',
    });
    expect(result.stations.find((station) => station.id === '2')).toMatchObject({
      firstDay: '2026-11-03',
      lastDay: '2026-11-03',
    });
    expect(result.stations.find((station) => station.id === '3')?.firstDay).toBeNull();
  });

  it('returns an empty, well-formed series when there are no rows', () => {
    const result = series([]);
    expect(result.hasData).toBe(false);
    expect(result.frames).toEqual([]);
    expect(result.findings).toEqual([]);
    expect(result.stations).toHaveLength(3);
  });

  it('builds findings comparing complete frames', () => {
    const rows = [
      row('2026-11-01', '1'),
      row('2026-11-01', '2'),
      row('2026-11-02', '1', { bikesAvg: 18, occupancyAvg: 0.9 }),
      row('2026-11-02', '2', { bikesAvg: 9, occupancyAvg: 0.9 }),
    ];
    const result = series(rows);
    expect(result.findings.some((finding) => finding.id === 'occupancy')).toBe(true);
  });
});

describe('evolution color scales', () => {
  it('uses the analytical palette plus blue for a full station', () => {
    expect(getEvolutionAvailabilityColor({ bikes: 0, anchors: 10 }, 20)).toBe('#7c2d12');
    expect(getEvolutionAvailabilityColor({ bikes: 10, anchors: 0 }, 20)).toBe('#1d4ed8');
    expect(getEvolutionAvailabilityColor({ bikes: 14, anchors: 6 }, 20)).toBe('#0f766e');
    expect(getEvolutionAvailabilityColor({ bikes: 7, anchors: 13 }, 20)).toBe('#b45309');
    expect(getEvolutionAvailabilityColor({ bikes: 3, anchors: 17 }, 20)).toBe('#b91c1c');
    expect(getEvolutionAvailabilityColor({ bikes: 3, anchors: 17 }, 0)).toBe('#64748b');
  });

  it('scales activity and marker radius', () => {
    expect(getEvolutionActivityColor(0)).toBe('#334155');
    expect(getEvolutionActivityColor(2)).toBe('#0f766e');
    expect(getEvolutionActivityColor(5)).toBe('#14b8a6');
    expect(getEvolutionActivityColor(12)).toBe('#f59e0b');
    expect(getEvolutionMarkerRadius(0)).toBe(6);
    expect(getEvolutionMarkerRadius(100)).toBeGreaterThan(getEvolutionMarkerRadius(20));
  });
});
