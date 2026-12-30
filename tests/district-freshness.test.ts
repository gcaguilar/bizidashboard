import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DistrictIndicatorsSection,
  DistrictReliabilitySection,
} from '@/app/estadisticas/barrios/_components/DistrictInsightsSections';
import { buildDistrictProfile } from '@/lib/district-reliability';
import {
  DISTRICT_DATA_STALE_AFTER_MS,
  getLatestDistrictRecordedAt,
  isDistrictDataStateCurrent,
  isDistrictRecordedAtFresh,
  resolveDistrictSnapshotDataState,
  type DistrictSeoRow,
} from '@/lib/seo-districts';
import { buildDistrictStructuredData } from '@/lib/seo-districts-structured-data';
import { resetInstanceConfig } from '@/lib/instance-config';

const NOW_MS = Date.parse('2026-12-30T12:00:00.000Z');
const FRESH = '2026-12-30T11:58:00.000Z';
const STALE = '2026-12-30T11:00:00.000Z';
const FUTURE = '2026-12-30T12:15:00.000Z';

const row: DistrictSeoRow = {
  slug: 'centro',
  name: 'Centro',
  stationCount: 1,
  bikesAvailable: 5,
  anchorsFree: 5,
  capacity: 20,
  avgTurnover: 80,
  avgAvailabilityRisk: 3,
  topStations: [
    {
      stationId: 's1',
      stationName: 'Plaza',
      bikesAvailable: 5,
      anchorsFree: 5,
      capacity: 20,
      turnoverScore: 80,
      availabilityRisk: 3,
    },
  ],
};

afterEach(() => {
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe('district snapshot freshness', () => {
  it('uses the same 10 minute threshold and rejects missing, invalid, old or future timestamps', () => {
    expect(DISTRICT_DATA_STALE_AFTER_MS).toBe(10 * 60_000);
    expect(isDistrictRecordedAtFresh(FRESH, NOW_MS)).toBe(true);
    expect(
      isDistrictRecordedAtFresh(
        new Date(NOW_MS - DISTRICT_DATA_STALE_AFTER_MS).toISOString(),
        NOW_MS,
      ),
    ).toBe(true);
    expect(
      isDistrictRecordedAtFresh(
        new Date(NOW_MS - DISTRICT_DATA_STALE_AFTER_MS - 1).toISOString(),
        NOW_MS,
      ),
    ).toBe(false);
    expect(isDistrictRecordedAtFresh(STALE, NOW_MS)).toBe(false);
    expect(isDistrictRecordedAtFresh(FUTURE, NOW_MS)).toBe(false);
    expect(isDistrictRecordedAtFresh(null, NOW_MS)).toBe(false);
    expect(isDistrictRecordedAtFresh('no-es-fecha', NOW_MS)).toBe(false);
  });

  it('does not let a fresh station mask a stale station in the district aggregate', () => {
    expect(
      resolveDistrictSnapshotDataState({
        responseState: 'ok',
        stations: [{ recordedAt: FRESH }, { recordedAt: STALE }],
        rankingStates: ['ok', 'ok'],
        nowMs: NOW_MS,
      }),
    ).toBe('stale');
    expect(
      resolveDistrictSnapshotDataState({
        responseState: 'ok',
        stations: [{ recordedAt: FRESH }, { recordedAt: FUTURE }],
        rankingStates: ['ok', 'ok'],
        nowMs: NOW_MS,
      }),
    ).toBe('stale');
  });

  it('propagates error, empty, partial and stale response states', () => {
    expect(
      resolveDistrictSnapshotDataState({ failed: true, nowMs: NOW_MS }),
    ).toBe('error');
    expect(
      resolveDistrictSnapshotDataState({
        responseState: 'error',
        stations: [{ recordedAt: FRESH }],
        nowMs: NOW_MS,
      }),
    ).toBe('error');
    expect(
      resolveDistrictSnapshotDataState({
        responseState: 'ok',
        stations: [],
        nowMs: NOW_MS,
      }),
    ).toBe('empty');
    expect(
      resolveDistrictSnapshotDataState({
        responseState: 'ok',
        stations: [{ recordedAt: FRESH }],
        rankingStates: ['ok', 'no_coverage'],
        nowMs: NOW_MS,
      }),
    ).toBe('partial');
    expect(
      resolveDistrictSnapshotDataState({
        responseState: 'stale',
        stations: [{ recordedAt: FRESH }],
        nowMs: NOW_MS,
      }),
    ).toBe('stale');
    expect(getLatestDistrictRecordedAt([{ recordedAt: STALE }, { recordedAt: FRESH }])).toBe(FRESH);
  });

  it('treats only ok and partial as current states', () => {
    expect(isDistrictDataStateCurrent('ok')).toBe(true);
    expect(isDistrictDataStateCurrent('partial')).toBe(true);
    expect(isDistrictDataStateCurrent('stale')).toBe(false);
    expect(isDistrictDataStateCurrent('error')).toBe(false);
    expect(isDistrictDataStateCurrent('empty')).toBe(false);
    expect(isDistrictDataStateCurrent(null)).toBe(false);
  });
});

function buildStaleProfile() {
  const profile = buildDistrictProfile({
    districtSlug: 'centro',
    rows: [row],
    stationDistricts: [{ stationId: 's1', districtSlug: 'centro' }],
    hourlyProfiles: [
      { stationId: 's1', hour: 8, sampleCount: 40, emptyShare: 0.1, fullShare: 0.1 },
    ],
    dailyDemand: [
      { stationId: 's1', day: '2026-12-01', demandScore: 10, sampleCount: 2, avgOccupancy: 0.4 },
    ],
    criticalEpisodes: {
      s1: {
        stationId: 's1',
        avgEmptyEpisodeMinutes: 20,
        avgFullEpisodeMinutes: 20,
        episodeCount: 2,
      },
    },
    criticalEpisodesAvailable: true,
    rankingPeriod: { start: '2026-12-01T00:00:00.000Z', end: '2026-12-15T00:00:00.000Z' },
    rankingDataAvailable: true,
    generatedAt: '2026-12-30T11:00:00.000Z',
    recordedAt: STALE,
    dataState: 'stale',
    nowIso: '2026-12-30T12:00:00.000Z',
  });
  if (!profile) throw new Error('Expected profile');
  return profile;
}

describe('district freshness propagation to ficha, indicators and reliability', () => {
  it('propagates dataState, recordedAt and generatedAt into the profile and reliability', () => {
    const profile = buildStaleProfile();
    expect(profile.dataState).toBe('stale');
    expect(profile.recordedAt).toBe(STALE);
    expect(profile.generatedAt).toBe('2026-12-30T11:00:00.000Z');
    expect(profile.reliability.dataState).toBe('stale');
    expect(profile.reliability.recordedAt).toBe(STALE);
    expect(profile.reliability.generatedAt).toBe('2026-12-30T11:00:00.000Z');
  });

  it('never labels a stale snapshot as current in indicators or reliability UI', () => {
    const profile = buildStaleProfile();
    const indicatorsMarkup = renderToStaticMarkup(
      React.createElement(DistrictIndicatorsSection, { model: profile }),
    );
    expect(indicatorsMarkup).toContain('Snapshot de disponibilidad caducado');
    expect(indicatorsMarkup).toContain('caducado');
    expect(indicatorsMarkup).not.toContain('Ocupación actual');

    const reliabilityMarkup = renderToStaticMarkup(
      React.createElement(DistrictReliabilitySection, { reliability: profile.reliability }),
    );
    expect(reliabilityMarkup).toContain('Snapshot de disponibilidad caducado');
    expect(reliabilityMarkup).toContain('caducado');
    expect(reliabilityMarkup).not.toContain('snapshot actual');
  });
});

describe('district structured data', () => {
  it('uses the configured city name instead of a fixed Zaragoza literal', () => {
    vi.stubEnv('CITY', 'madrid');
    vi.stubEnv('CITY_NAME', 'Madrid');
    resetInstanceConfig();

    const madridData = buildDistrictStructuredData({
      district: row,
      siteUrl: 'https://datosbizi.com',
    });
    const page = madridData['@graph'][0] as { name: string; description: string; url: string };
    expect(page.name).toContain('Madrid');
    expect(page.description).toContain('Madrid');
    expect(page.name).not.toContain('Zaragoza');
    expect(page.url).toBe('https://datosbizi.com/estadisticas/barrios/centro');

    vi.stubEnv('CITY', 'zaragoza');
    vi.stubEnv('CITY_NAME', 'Zaragoza');
    resetInstanceConfig();
    const zaragozaData = buildDistrictStructuredData({
      district: row,
      siteUrl: 'https://datosbizi.com',
    });
    const zaragozaPage = zaragozaData['@graph'][0] as { name: string };
    expect(zaragozaPage.name).toContain('Zaragoza');
  });
});
