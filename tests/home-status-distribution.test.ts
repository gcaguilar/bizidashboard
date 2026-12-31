import { describe, expect, it } from 'vitest';
import type { StationSnapshot } from '@/lib/api-types';
import {
  buildHomeDistribution,
  HOME_DISTRIBUTION_CATEGORIES,
} from '@/lib/home-distribution';

function station(overrides: Partial<StationSnapshot> = {}): StationSnapshot {
  return {
    id: 'station-1',
    name: 'Estación 1',
    lat: 41.65,
    lon: -0.88,
    capacity: 20,
    bikesAvailable: 10,
    anchorsFree: 10,
    recordedAt: '2026-04-01T11:59:00.000Z',
    ...overrides,
  };
}

describe('buildHomeDistribution', () => {
  it('classifies stations into exclusive categories with the citizen thresholds', () => {
    const stations = [
      station({ id: 'balanced-1', bikesAvailable: 10, anchorsFree: 10 }),
      station({ id: 'balanced-2', bikesAvailable: 3, anchorsFree: 3 }),
      station({ id: 'low-bikes', bikesAvailable: 2, anchorsFree: 10 }),
      station({ id: 'low-anchors', bikesAvailable: 10, anchorsFree: 2 }),
      station({ id: 'empty', bikesAvailable: 0, anchorsFree: 10 }),
      station({ id: 'full', bikesAvailable: 10, anchorsFree: 0 }),
      station({ id: 'invalid', capacity: 0, bikesAvailable: 0, anchorsFree: 0 }),
    ];

    expect(buildHomeDistribution(stations)).toEqual({
      balanced: 2,
      low: 2,
      empty: 1,
      full: 1,
      invalid: 1,
      total: 7,
    });
  });

  it('keeps every station in exactly one category when counting', () => {
    const stations = [
      station({ id: '1', capacity: 0 }),
      station({ id: '2', bikesAvailable: 0, anchorsFree: 0 }),
      station({ id: '3', bikesAvailable: 0, anchorsFree: 0 }),
      station({ id: '4', bikesAvailable: 2, anchorsFree: 2 }),
      station({ id: '5', bikesAvailable: 2, anchorsFree: 0 }),
      station({ id: '6', bikesAvailable: 3, anchorsFree: 3 }),
    ];

    const distribution = buildHomeDistribution(stations);
    const categoryTotal = HOME_DISTRIBUTION_CATEGORIES.reduce(
      (sum, category) => sum + distribution[category],
      0,
    );

    expect(categoryTotal).toBe(stations.length);
    expect(distribution.total).toBe(stations.length);
    expect(distribution).toMatchObject({ invalid: 1, empty: 2, full: 1, low: 1, balanced: 1 });
  });

  it('treats missing capacity, non-finite values and negative availability as invalid', () => {
    const distribution = buildHomeDistribution([
      station({ id: 'zero-capacity', capacity: 0 }),
      station({ id: 'negative-capacity', capacity: -1 }),
      station({ id: 'nan-capacity', capacity: Number.NaN }),
      station({ id: 'negative-bikes', bikesAvailable: -1 }),
      station({ id: 'negative-anchors', anchorsFree: -1 }),
    ]);

    expect(distribution).toEqual({
      balanced: 0,
      low: 0,
      empty: 0,
      full: 0,
      invalid: 5,
      total: 5,
    });
  });

  it('prioritizes invalid, then empty, then full before low and balanced', () => {
    expect(buildHomeDistribution([station({ capacity: 0, bikesAvailable: 0, anchorsFree: 0 })]).invalid).toBe(1);
    expect(buildHomeDistribution([station({ bikesAvailable: 0, anchorsFree: 0 })]).empty).toBe(1);
    expect(buildHomeDistribution([station({ bikesAvailable: 2, anchorsFree: 0 })]).full).toBe(1);
    expect(buildHomeDistribution([station({ bikesAvailable: 1, anchorsFree: 1 })]).low).toBe(1);
  });

  it('returns zeroes for an empty network and does not mutate the input', () => {
    expect(buildHomeDistribution([])).toEqual({
      balanced: 0,
      low: 0,
      empty: 0,
      full: 0,
      invalid: 0,
      total: 0,
    });

    const stations = [station()];
    const snapshot = [...stations];
    buildHomeDistribution(stations);
    expect(stations).toEqual(snapshot);
  });
});
