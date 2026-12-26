import { describe, expect, it, vi } from 'vitest';
import type { StationSnapshot } from '@/lib/api';

vi.mock('@/lib/instance-config', () => ({ getInstanceTimezone: () => 'Europe/Madrid' }));

vi.mock('@/lib/predictions', () => ({
  estimateStationPredictions: vi.fn(() => ({
    predictions: [{ horizonMinutes: 60, predictedBikesAvailable: 15, confidence: 0.8 }],
  })),
}));

import { assessStationRisk } from '@/lib/rebalancing-prediction';

describe('rebalancing-prediction', () => {
  it('uses the local day category regardless of row order', () => {
    const station = { id: '1', name: 'S', bikesAvailable: 10, anchorsFree: 10,
      capacity: 20, lat: 0, lon: 0, recordedAt: new Date().toISOString() };
    const bands = [
      { timeBand: 'night', dayCategory: 'weekday', rotation: 20, rotationPerHour: 2 },
      { timeBand: 'night', dayCategory: 'weekend', rotation: 35, rotationPerHour: 7 },
      { timeBand: 'morning_peak', dayCategory: 'weekday', rotation: 33, rotationPerHour: 11 },
    ] as Parameters<typeof assessStationRisk>[2];
    for (const rows of [bands, [...bands].reverse()]) {
      const predict = (date: string) => assessStationRisk(station, [], rows,
        { min: 0.3, max: 0.6 }, new Date(date));
      expect(predict('2026-03-06T23:30:00Z')).toMatchObject({ demandNextHour: 7, demandNext3Hours: 21 });
      expect(predict('2026-03-08T23:30:00Z').demandNextHour).toBe(2);
      expect(predict('2026-03-09T06:30:00Z').demandNextHour).toBe(11);
      expect(predict('2026-03-09T05:00:00Z').demandNext3Hours).toBe(24);
      expect(predict('2026-03-06T22:00:00Z').demandNext3Hours).toBe(16);
      expect(predict('2026-03-29T06:30:00Z').demandNextHour).toBe(0);
    }
  });

  it('uses the weekend recovery pattern when crossing midnight on Friday', () => {
    const now = new Date('2026-03-06T22:00:00Z');
    const risk = assessStationRisk({
      id: '1', name: 'S', bikesAvailable: 0, anchorsFree: 20, capacity: 20,
      lat: 0, lon: 0, recordedAt: now.toISOString(),
    }, [
      { dayType: 'WEEKDAY', hour: 0, occupancyAvg: 0.5, sampleCount: 6 },
      { dayType: 'WEEKEND', hour: 0, occupancyAvg: 0, sampleCount: 6 },
      { dayType: 'WEEKEND', hour: 1, occupancyAvg: 0.5, sampleCount: 6 },
    ], [], { min: 0.3, max: 0.6 }, now);
    expect(risk.estimatedRecoveryMinutes).toBe(120);
  });

  it('assesses risk properly based on predictions', () => {
    const station = {
      id: '1',
      name: 'S1',
      bikesAvailable: 10,
      anchorsFree: 10,
      capacity: 20,
      lat: 0,
      lon: 0,
      recordedAt: new Date().toISOString(),
    } satisfies StationSnapshot;

    const risk = assessStationRisk(
      station,
      [],
      [],
      { min: 0.3, max: 0.6 },
      new Date()
    );

    expect(risk.riskFullAt1h).toBe(0.3);
    expect(risk.riskEmptyAt1h).toBe(0);
  });

  it('returns zero risk if capacity is zero', () => {
    const station = {
      id: '1',
      name: 'S1',
      bikesAvailable: 0,
      anchorsFree: 0,
      capacity: 0,
      lat: 0,
      lon: 0,
      recordedAt: new Date().toISOString(),
    } satisfies StationSnapshot;

    const risk = assessStationRisk(
      station,
      [],
      [],
      { min: 0.3, max: 0.6 },
      new Date()
    );

    expect(risk.riskEmptyAt1h).toBe(0);
    expect(risk.riskFullAt1h).toBe(0);
  });
});
