import { describe, expect, it } from 'vitest';
import {
  DISTRICT_MONTHLY_EVOLUTION_MONTHS,
  DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES,
  DISTRICT_RELIABILITY_EPISODE_DURATION_WEIGHTS,
  DISTRICT_RELIABILITY_WEIGHTS,
  buildDistrictMonthlyEvolution,
  buildDistrictProfile,
  buildDistrictReliability,
  formatDistrictReliabilityScore,
  type DistrictCriticalEpisodeInput,
  type DistrictMonthlyDemandInput,
} from '@/lib/district-reliability';
import {
  buildDistrictComparison,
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
    topStations: [],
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
    topStations: [],
  },
  {
    slug: 'aljaferia',
    name: 'Aljafería',
    stationCount: 1,
    bikesAvailable: 4,
    anchorsFree: 6,
    capacity: 10,
    avgTurnover: 30,
    avgAvailabilityRisk: 2,
    topStations: [],
  },
];

const assignments: DistrictStationAssignment[] = [
  { stationId: 's1', districtSlug: 'centro' },
  { stationId: 's2', districtSlug: 'centro' },
  { stationId: 's3', districtSlug: 'delicias' },
  { stationId: 's4', districtSlug: 'aljaferia' },
  { stationId: 'otro', districtSlug: 'no-existe' },
];

const hourlyProfiles: DistrictHourlyProfileInput[] = [
  { stationId: 's1', hour: 8, sampleCount: 10, emptyShare: 0.2, fullShare: 0 },
  { stationId: 's2', hour: 12, sampleCount: 50, emptyShare: 0, fullShare: 0.5 },
  { stationId: 's3', hour: 18, sampleCount: 20, emptyShare: 0, fullShare: 0.25 },
  { stationId: 's4', hour: 12, sampleCount: 10, emptyShare: 0, fullShare: 0 },
  { stationId: 'otro', hour: 8, sampleCount: 100, emptyShare: 1, fullShare: 0 },
];

const dailyDemand: DistrictDailyDemandInput[] = [
  { stationId: 's1', day: '2026-12-01', demandScore: 10, sampleCount: 1, avgOccupancy: 0.2 },
  { stationId: 's1', day: '2026-12-02', demandScore: 30, sampleCount: 1, avgOccupancy: 0.4 },
  { stationId: 's2', day: '2026-12-01', demandScore: 20, sampleCount: 1, avgOccupancy: 0.3 },
  { stationId: 's3', day: '2026-12-01', demandScore: 12, sampleCount: 1, avgOccupancy: 0.25 },
  { stationId: 's4', day: '2026-12-01', demandScore: 5, sampleCount: 1, avgOccupancy: 0.5 },
  { stationId: 'otro', day: '2026-12-01', demandScore: 999, sampleCount: 1, avgOccupancy: 0.5 },
];

const criticalEpisodes: Record<string, DistrictCriticalEpisodeInput> = {
  s1: {
    stationId: 's1',
    avgEmptyEpisodeMinutes: 30,
    avgFullEpisodeMinutes: 10,
    episodeCount: 2,
  },
  s2: {
    stationId: 's2',
    avgEmptyEpisodeMinutes: 0,
    avgFullEpisodeMinutes: 60,
    episodeCount: 1,
  },
  s3: {
    stationId: 's3',
    avgEmptyEpisodeMinutes: 0,
    avgFullEpisodeMinutes: 20,
    episodeCount: 1,
  },
};

function buildProfile(overrides: Partial<Parameters<typeof buildDistrictProfile>[0]> = {}) {
  return buildDistrictProfile({
    districtSlug: 'centro',
    rows,
    stationDistricts: assignments,
    hourlyProfiles,
    dailyDemand,
    criticalEpisodes,
    criticalEpisodesAvailable: true,
    rankingPeriod: {
      start: '2026-12-01T00:00:00.000Z',
      end: '2026-12-15T00:00:00.000Z',
    },
    rankingDataAvailable: true,
    generatedAt: '2026-12-30T10:00:00.000Z',
    nowIso: '2026-12-30T10:00:00.000Z',
    hourlyDays: 30,
    dailyDays: 90,
    ...overrides,
  });
}

describe('buildDistrictProfile indicators and city median', () => {
  it('computes normalized indicators and compares them to the city median without leaking stations', () => {
    const profile = buildProfile();
    expect(profile).not.toBeNull();
    if (!profile) return;

    expect(profile.slug).toBe('centro');
    expect(profile.indicators.occupancy).toBeCloseTo(0.25);
    expect(profile.indicators.activityPerStation).toBe(100);
    expect(profile.indicators.activityPer100Anchors).toBeCloseTo(500);
    expect(profile.indicators.availabilityRiskHoursPerStation).toBe(4);
    expect(profile.indicators.problemShare).toBeCloseTo(0.45);
    expect(profile.indicators.bikeServiceShare).toBeCloseTo(58 / 60);
    expect(profile.indicators.anchorServiceShare).toBeCloseTo(35 / 60);
    expect(profile.indicators.peakHourServiceShare).toBeCloseTo(0.8);
    expect(profile.indicators.hourlyStationCount).toBe(2);
    expect(profile.indicators.hourlySampleCount).toBe(60);
    expect(profile.indicators.peakHourSampleCount).toBe(10);
    expect(profile.indicators.dailyActivityPerStation).toBeCloseTo(20);
    expect(profile.indicators.dailyStationDays).toBe(3);

    const byKey = Object.fromEntries(profile.indicatorRows.map((row) => [row.key, row]));
    expect(byKey.occupancy?.cityMedian).toBeCloseTo(0.25);
    expect(byKey.occupancy?.sampleCount).toBe(3);
    expect(byKey.activityPerStation?.cityMedian).toBe(60);
    expect(byKey.activityPer100Anchors?.cityMedian).toBeCloseTo(300);
    expect(byKey.availabilityRiskHoursPerStation?.cityMedian).toBe(4);
    expect(byKey.problemShare?.cityMedian).toBeCloseTo(0.25);
    expect(byKey.peakHourServiceShare?.cityMedian).toBeCloseTo(0.775);
    // Solo dos barrios tienen muestras en hora punta; el que no tiene queda fuera de la mediana.
    expect(byKey.peakHourServiceShare?.sampleCount).toBe(2);
    expect(byKey.peakHourServiceShare?.differenceDisplay).toBe('+2,5 pp');
    expect(byKey.dailyActivityPerStation?.cityMedian).toBeCloseTo(12);
  });

  it('matches district-comparison for the same district and period', () => {
    const profile = buildProfile();
    const comparison = buildDistrictComparison({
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
    });
    expect(profile).not.toBeNull();
    expect(comparison).not.toBeNull();
    if (!profile || !comparison) return;

    for (const key of [
      'occupancy',
      'activityPerStation',
      'activityPer100Anchors',
      'availabilityRiskHoursPerStation',
      'problemShare',
      'peakHourServiceShare',
      'dailyActivityPerStation',
      'hourlyStationCount',
      'hourlySampleCount',
      'dailyStationCount',
      'dailyDays',
      'dailyStationDays',
    ] as const) {
      expect(profile.indicators[key], key).toBe(comparison.left.indicators[key]);
    }
  });

  it('does not turn incomplete rankings or missing series into zero', () => {
    const profile = buildProfile({
      rows: rows.map((row) => ({
        ...row,
        incompleteTurnover: true,
        incompleteAvailability: true,
      })),
      hourlyProfiles: [],
      dailyDemand: [],
      rankingDataAvailable: false,
    });
    expect(profile).not.toBeNull();
    if (!profile) return;

    const byKey = Object.fromEntries(profile.indicatorRows.map((row) => [row.key, row]));
    expect(profile.indicators.activityPerStation).toBeNull();
    expect(profile.indicators.activityPer100Anchors).toBeNull();
    expect(profile.indicators.availabilityRiskHoursPerStation).toBeNull();
    expect(profile.indicators.problemShare).toBeNull();
    expect(profile.indicators.peakHourServiceShare).toBeNull();
    expect(profile.indicators.dailyActivityPerStation).toBeNull();
    expect(byKey.activityPerStation?.valueDisplay).toBe('Sin datos');
    expect(byKey.activityPerStation?.cityMedianDisplay).toBe('Sin datos');
    expect(byKey.peakHourServiceShare?.valueDisplay).toBe('Sin datos');
  });

  it('returns null for an unknown district', () => {
    expect(buildProfile({ districtSlug: 'no-existe' })).toBeNull();
  });
});

function buildMonthlyDemandRows(): DistrictDailyDemandInput[] {
  const result: DistrictDailyDemandInput[] = [];
  const months = [
    { key: '2026-10', days: 31 },
    { key: '2026-11', days: 30 },
    { key: '2026-12', days: 29 },
  ];
  const stationBase: Record<string, Record<string, number>> = {
    '2026-10': { s1: 10, s2: 10, s3: 5, s4: 2 },
    '2026-11': { s1: 20, s2: 20, s3: 10, s4: 4 },
    '2026-12': { s1: 30, s2: 30, s3: 15, s4: 6 },
  };

  for (const month of months) {
    for (let day = 1; day <= month.days; day += 1) {
      const dayKey = `${month.key}-${String(day).padStart(2, '0')}`;
      for (const stationId of ['s1', 's2', 's3', 's4']) {
        result.push({
          stationId,
          day: dayKey,
          demandScore: stationBase[month.key]![stationId]!,
          sampleCount: 2,
          avgOccupancy: 0.4,
        });
      }
    }
  }
  return result;
}

describe('buildDistrictMonthlyEvolution', () => {
  it('aggregates monthly activity and occupancy with the city median across eligible districts', () => {
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      dailyDemand: buildMonthlyDemandRows(),
      nowIso: '2026-12-30T10:00:00.000Z',
      periodDays: 90,
    });

    expect(monthly.hasSufficientEvidence).toBe(true);
    expect(monthly.periodDays).toBe(90);
    expect(monthly.points.map((point) => point.monthKey)).toEqual([
      '2026-10',
      '2026-11',
      '2026-12',
    ]);

    const october = monthly.points[0]!;
    expect(october.isProvisional).toBe(false);
    expect(october.target?.activityPerStationDay).toBeCloseTo(10);
    expect(october.target?.occupancy).toBeCloseTo(0.4);
    expect(october.targetCoverage.observedStations).toBe(2);
    expect(october.targetCoverage.totalStations).toBe(2);
    expect(october.targetCoverage.coverageRatio).toBeCloseTo(1);
    expect(october.cityMedian.activityPerStationDay).toBeCloseTo(5);
    expect(october.cityMedian.occupancy).toBeCloseTo(0.4);
    expect(october.cityMedian.districtsCount).toBe(3);

    const november = monthly.points[1]!;
    expect(november.target?.activityPerStationDay).toBeCloseTo(20);
    expect(november.cityMedian.activityPerStationDay).toBeCloseTo(10);

    const december = monthly.points[2]!;
    expect(december.isProvisional).toBe(true);
    expect(december.target?.activityPerStationDay).toBeCloseTo(30);
    expect(december.cityMedian.activityPerStationDay).toBeCloseTo(15);
  });

  it('hides the monthly evolution when there are not enough months with evidence', () => {
    const oneMonth = buildMonthlyDemandRows().filter((row) => row.day.startsWith('2026-12-'));
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      dailyDemand: oneMonth,
      nowIso: '2026-12-30T10:00:00.000Z',
      periodDays: 90,
    });

    expect(monthly.points).toHaveLength(1);
    expect(monthly.hasSufficientEvidence).toBe(false);
    expect(monthly.reasons.join(' ')).toContain('se necesitan al menos 2');
  });

  it('marks low-coverage months as insufficient and leaves target values null', () => {
    const sparse = buildMonthlyDemandRows().filter(
      (row) => !row.day.startsWith('2026-12-') || row.day === '2026-12-01',
    );
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      dailyDemand: sparse,
      nowIso: '2026-12-30T10:00:00.000Z',
      periodDays: 90,
    });

    const december = monthly.points.find((point) => point.monthKey === '2026-12');
    expect(december?.target).toBeNull();
    expect(december?.targetCoverage.sufficient).toBe(false);
    expect(december?.targetCoverage.coverageRatio).toBeCloseTo(2 / 60);
  });
});

function buildMonthlyRows(monthCount: number): DistrictMonthlyDemandInput[] {
  const result: DistrictMonthlyDemandInput[] = [];
  const stations = ['s1', 's2', 's3', 's4'];
  for (let index = 0; index < monthCount; index += 1) {
    const date = new Date(Date.UTC(2026, 0 + index, 1));
    const monthKey = date.toISOString().slice(0, 7);
    const daysInMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    for (const stationId of stations) {
      result.push({
        stationId,
        monthKey,
        demandScore: (stationId === 's1' || stationId === 's2' ? 20 : 10) * (index + 1),
        avgOccupancy: 0.4,
        sampleCount: daysInMonth * 2,
        observedDays: daysInMonth,
      });
    }
  }
  return result;
}

describe('buildDistrictMonthlyEvolution extended history', () => {
  it('uses a twelve-month monthly history beyond the 90-day daily window with coverage and status', () => {
    const monthlyRows = buildMonthlyRows(12);
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      monthlyDemand: monthlyRows,
      monthlyAvailable: true,
      nowIso: '2026-12-30T10:00:00.000Z',
    });

    expect(DISTRICT_MONTHLY_EVOLUTION_MONTHS).toBe(12);
    expect(monthly.points).toHaveLength(12);
    expect(monthly.points[0]?.monthKey).toBe('2026-01');
    expect(monthly.points[11]?.monthKey).toBe('2026-12');
    expect(monthly.status).toBe('ok');
    expect(monthly.source).toBe('monthly-station-stats');
    expect(monthly.fallbackUsed).toBe(false);
    expect(monthly.windowMonths).toBe(12);
    expect(monthly.availableMonths).toBe(12);
    expect(monthly.periodDays).toBeGreaterThan(90);
    expect(monthly.reasons).toEqual([]);
    expect(monthly.coverage.observedStations).toBe(2);
    expect(monthly.coverage.totalStations).toBe(2);
    expect(monthly.coverage.observedMonths).toBe(12);
    expect(monthly.coverage.sufficientMonths).toBe(12);
    expect(monthly.coverage.coverageRatio).toBeCloseTo(1);
    const last = monthly.points[11]!;
    expect(last.isProvisional).toBe(true);
    expect(last.target?.activityPerStationDay).toBeCloseTo(8);
    expect(last.targetCoverage.coverageRatio).toBeCloseTo(1);
  });

  it('caps the window to the last twelve months when more history is supplied', () => {
    const monthlyRows = buildMonthlyRows(14);
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      monthlyDemand: monthlyRows,
      monthlyAvailable: true,
      nowIso: '2027-02-20T10:00:00.000Z',
    });
    expect(monthly.points).toHaveLength(12);
    expect(monthly.points[0]?.monthKey).toBe('2026-03');
    expect(monthly.points[11]?.monthKey).toBe('2027-02');
  });

  it('marks partial coverage honestly when monthly rows cover only some stations or days', () => {
    const monthlyRows = buildMonthlyRows(12).filter(
      (row) => !row.monthKey.endsWith('-12') || row.stationId === 's1',
    );
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      monthlyDemand: monthlyRows,
      monthlyAvailable: true,
      nowIso: '2026-12-30T10:00:00.000Z',
    });
    const december = monthly.points.find((point) => point.monthKey === '2026-12');
    expect(december?.targetCoverage.observedStations).toBe(1);
    expect(december?.targetCoverage.coverageRatio).toBeCloseTo(0.5);
    expect(december?.target).not.toBeNull();
    expect(monthly.coverage.observedStations).toBe(2);
    expect(monthly.coverage.observedMonths).toBe(12);
  });

  it('falls back to the daily 90-day series with partial status when monthly history is unavailable', () => {
    const monthly = buildDistrictMonthlyEvolution({
      targetSlug: 'centro',
      rows,
      stationDistricts: assignments,
      dailyDemand: buildMonthlyDemandRows(),
      monthlyDemand: [],
      monthlyAvailable: false,
      nowIso: '2026-12-30T10:00:00.000Z',
      periodDays: 90,
    });
    expect(monthly.fallbackUsed).toBe(true);
    expect(monthly.source).toBe('daily-demand');
    expect(monthly.status).toBe('partial');
    expect(monthly.windowMonths).toBeNull();
    expect(monthly.periodDays).toBe(90);
    expect(monthly.hasSufficientEvidence).toBe(true);
    expect(monthly.reasons.join(' ')).toContain('histórico mensual');
  });
});

describe('buildDistrictReliability', () => {
  it('applies the published weights and episode cap only when coverage is sufficient', () => {
    const profile = buildProfile();
    expect(profile).not.toBeNull();
    if (!profile) return;
    const reliability = profile.reliability;

    expect(DISTRICT_RELIABILITY_WEIGHTS).toEqual({
      bikes: 0.35,
      anchors: 0.25,
      peakHour: 0.25,
      episodesEmpty: 0.075,
      episodesFull: 0.075,
    });
    expect(DISTRICT_RELIABILITY_EPISODE_DURATION_WEIGHTS).toEqual({
      average: 0.7,
      maximum: 0.3,
    });
    expect(
      Object.values(DISTRICT_RELIABILITY_WEIGHTS).reduce((sum, weight) => sum + weight, 0),
    ).toBeCloseTo(1);
    expect(reliability.hasSufficientEvidence).toBe(true);
    expect(reliability.reasons).toEqual([]);
    expect(reliability.components.map((component) => component.key)).toEqual([
      'bikes',
      'anchors',
      'peakHour',
      'episodesEmpty',
      'episodesFull',
    ]);
    expect(reliability.components[0]?.value).toBeCloseTo(58 / 60);
    expect(reliability.components[1]?.value).toBeCloseTo(35 / 60);
    expect(reliability.components[2]?.value).toBeCloseTo(0.8);
    expect(reliability.coverage.episodeAverageEmptyMinutes).toBeCloseTo(30);
    expect(reliability.coverage.episodeMaxEmptyMinutes).toBeCloseTo(30);
    expect(reliability.coverage.episodeAverageFullMinutes).toBeCloseTo(80 / 3);
    expect(reliability.coverage.episodeMaxFullMinutes).toBeCloseTo(60);
    expect(reliability.coverage.episodeAverageMinutes).toBeCloseTo(28);
    const expectedEmptyScore =
      1 - 30 / DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES;
    const expectedFullScore =
      1 -
      ((80 / 3) * 0.7 + 60 * 0.3) / DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES;
    expect(reliability.components[3]?.value).toBeCloseTo(expectedEmptyScore);
    expect(reliability.components[4]?.value).toBeCloseTo(expectedFullScore);
    const expectedScore =
      (0.35 * (58 / 60) +
        0.25 * (35 / 60) +
        0.25 * 0.8 +
        0.075 * expectedEmptyScore +
        0.075 * expectedFullScore) *
      100;
    expect(reliability.score).toBeCloseTo(expectedScore, 1);
    expect(reliability.score).toBeCloseTo(79.2);
    expect(reliability.coverage.hourlyStationCount).toBe(2);
    expect(reliability.coverage.stationCount).toBe(2);
    expect(reliability.formulaLabel).toContain('0,35');
    expect(reliability.formulaLabel).toContain('0,075');
    expect(formatDistrictReliabilityScore(reliability.score)).toBe('79,2 / 100');
  });

  it('keeps empty and full episode averages and maxima separate by district, weighting each kind explicitly', () => {
    const reliability = buildDistrictReliability({
      indicators: buildProfile()!.indicators,
      stationIds: new Set(['s1', 's2']),
      criticalEpisodes: {
        s1: {
          stationId: 's1',
          avgEmptyEpisodeMinutes: 10,
          maxEmptyEpisodeMinutes: 50,
          avgFullEpisodeMinutes: 100,
          maxFullEpisodeMinutes: 240,
          episodeCount: 5,
          emptyEpisodeCount: 3,
          fullEpisodeCount: 2,
        },
        s2: {
          stationId: 's2',
          avgEmptyEpisodeMinutes: 30,
          maxEmptyEpisodeMinutes: 40,
          avgFullEpisodeMinutes: 60,
          maxFullEpisodeMinutes: 80,
          episodeCount: 2,
          emptyEpisodeCount: 1,
          fullEpisodeCount: 1,
        },
        otro: {
          stationId: 'otro',
          avgEmptyEpisodeMinutes: 999,
          maxEmptyEpisodeMinutes: 999,
          avgFullEpisodeMinutes: 999,
          maxFullEpisodeMinutes: 999,
          episodeCount: 99,
          emptyEpisodeCount: 99,
          fullEpisodeCount: 99,
        },
      },
      criticalEpisodesAvailable: true,
    });

    expect(reliability.coverage.episodeStationCount).toBe(2);
    expect(reliability.coverage.episodeCount).toBe(7);
    expect(reliability.coverage.emptyEpisodeCount).toBe(4);
    expect(reliability.coverage.fullEpisodeCount).toBe(3);
    expect(reliability.coverage.episodeAverageEmptyMinutes).toBeCloseTo((10 * 3 + 30) / 4);
    expect(reliability.coverage.episodeMaxEmptyMinutes).toBe(50);
    expect(reliability.coverage.episodeAverageFullMinutes).toBeCloseTo((100 * 2 + 60) / 3);
    expect(reliability.coverage.episodeMaxFullMinutes).toBe(240);
    const emptyScore =
      1 - ((10 * 3 + 30) / 4 * 0.7 + 50 * 0.3) / DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES;
    const fullScore = Math.max(
      0,
      1 - (((100 * 2 + 60) / 3) * 0.7 + 240 * 0.3) / DISTRICT_RELIABILITY_EPISODE_CAP_MINUTES,
    );
    expect(reliability.components.find((piece) => piece.key === 'episodesEmpty')?.value).toBeCloseTo(emptyScore);
    expect(reliability.components.find((piece) => piece.key === 'episodesFull')?.value).toBeCloseTo(fullScore);
    expect(reliability.components.find((piece) => piece.key === 'episodesFull')?.value).toBeLessThan(
      reliability.components.find((piece) => piece.key === 'episodesEmpty')!.value!,
    );
  });

  it('refuses to publish a score when hourly coverage is below the threshold', () => {
    const profile = buildProfile({
      hourlyProfiles: hourlyProfiles.filter((row) => row.stationId === 's1'),
    });
    expect(profile).not.toBeNull();
    if (!profile) return;
    expect(profile.reliability.hasSufficientEvidence).toBe(false);
    expect(profile.reliability.score).toBeNull();
    expect(profile.reliability.reasons.join(' ')).toContain('1 de 2 estaciones');
    expect(profile.reliability.reasons.join(' ')).toContain('se exige al menos 60%');
  });

  it('requires the critical episodes source before scoring', () => {
    const profile = buildProfile({
      criticalEpisodes: {},
      criticalEpisodesAvailable: false,
    });
    expect(profile).not.toBeNull();
    if (!profile) return;
    expect(profile.reliability.components.find((piece) => piece.key === 'episodesEmpty')?.value).toBeNull();
    expect(profile.reliability.components.find((piece) => piece.key === 'episodesFull')?.value).toBeNull();
    expect(profile.reliability.score).toBeNull();
    expect(profile.reliability.reasons.join(' ')).toContain('episodios críticos');
  });

  it('treats a district without recorded episodes as episode component 1 when the source is available', () => {
    const reliability = buildDistrictReliability({
      indicators: {
        ...buildProfile()!.indicators,
      },
      stationIds: new Set(['s1', 's2']),
      criticalEpisodes: {},
      criticalEpisodesAvailable: true,
    });
    expect(reliability.coverage.episodeCount).toBe(0);
    expect(reliability.coverage.episodeAverageMinutes).toBe(0);
    expect(reliability.coverage.episodeAverageEmptyMinutes).toBe(0);
    expect(reliability.coverage.episodeAverageFullMinutes).toBe(0);
    expect(reliability.components.find((piece) => piece.key === 'episodesEmpty')?.value).toBe(1);
    expect(reliability.components.find((piece) => piece.key === 'episodesFull')?.value).toBe(1);
    expect(reliability.score).not.toBeNull();
  });

  it('does not score a district with no hourly samples and no stations', () => {
    const profile = buildProfile({ hourlyProfiles: [], stationDistricts: [] });
    expect(profile).not.toBeNull();
    if (!profile) return;
    expect(profile.reliability.score).toBeNull();
    expect(profile.reliability.hasSufficientEvidence).toBe(false);
    expect(profile.reliability.reasons.join(' ')).toContain('No hay perfiles horarios');
  });
});
