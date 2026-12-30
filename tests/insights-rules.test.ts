import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetInstanceConfig } from '@/lib/instance-config';
import { withInsightsConfig } from '@/lib/insights/config';
import { monthDayCount } from '@/lib/months';
import type {
  InsightCandidate,
  InsightDailyRow,
  InsightEpisodeSummary,
  InsightHourlyRow,
  InsightHourlySignalRow,
  InsightMonthlyRow,
  InsightStation,
  InsightStationMetric,
} from '@/lib/insights/types';
import type { InsightsDataset } from '@/lib/insights/types';
import { createRuleContext, getMonthPeriod } from '@/lib/insights/rules/context';
import { INSIGHT_RULES, runInsightRule } from '@/lib/insights/rules/index';
import { stationDeclineRule, stationImprovementRule } from '@/lib/insights/rules/station-movement';
import { districtImprovementRule } from '@/lib/insights/rules/district-improvement';
import { activityRecordRule, availabilityRecordRule } from '@/lib/insights/rules/records';
import { longestEmptyRule, longestFullRule } from '@/lib/insights/rules/episodes';
import { peakHourChangeRule } from '@/lib/insights/rules/peak-hour-change';
import { unusualDayRule } from '@/lib/insights/rules/unusual-day';
import { weekendPatternRule } from '@/lib/insights/rules/weekend-pattern';
import { nightActivityRule } from '@/lib/insights/rules/night-activity';
import { seasonalChangeRule } from '@/lib/insights/rules/seasonal-change';
import { yearComparisonRule } from '@/lib/insights/rules/year-comparison';
import { eventImpactRule } from '@/lib/insights/rules/event-impact';
import { buildEquivalentMonthComparison } from '@/lib/insights/rules/shared';
import type { InsightType } from '@/lib/insights/types';

afterEach(() => {
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

const NOW = '2026-04-05T12:00:00.000Z';
const TARGET = '2026-03';
const REFERENCE = '2026-02';

function daysOfMonth(monthKey: string): string[] {
  const count = monthDayCount(monthKey);
  return Array.from(
    { length: count },
    (_, index) => `${monthKey}-${String(index + 1).padStart(2, '0')}`
  );
}

function dailyMonth(
  monthKey: string,
  demand: number | ((day: string, index: number) => number),
  options: {
    sampleCount?: number;
    balance?: (day: string, index: number) => number | undefined;
  } = {}
): InsightDailyRow[] {
  const sampleCount = options.sampleCount ?? 200;
  return daysOfMonth(monthKey).map((day, index) => {
    const balanceIndex = options.balance?.(day, index);
    return {
      day,
      demandScore: typeof demand === 'function' ? demand(day, index) : demand,
      avgOccupancy: 0.5,
      ...(balanceIndex === undefined ? {} : { balanceIndex }),
      sampleCount,
    };
  });
}

function metric(
  stationId: string,
  demandScore: number,
  activeDays: number,
  extra: Partial<InsightStationMetric> = {}
): InsightStationMetric {
  return {
    stationId,
    demandScore,
    avgOccupancy: 0.5,
    emptyHours: 0,
    fullHours: 0,
    totalHours: activeDays * 24,
    activeDays,
    ...extra,
  };
}

function makeDataset(overrides: Partial<InsightsDataset> = {}): InsightsDataset {
  const targetMonthKey = overrides.targetMonthKey ?? TARGET;
  return {
    cityId: 'zaragoza',
    nowIso: NOW,
    targetMonthKey,
    stations: [{ id: 's1', name: 'Estación Uno', isActive: true }],
    dailySystem: [
      ...dailyMonth(REFERENCE, 1000),
      ...dailyMonth(targetMonthKey, 1200),
    ],
    stationMetricsCurrent: [],
    ...overrides,
  };
}

function run(
  rule: (context: ReturnType<typeof createRuleContext>) => InsightCandidate[],
  dataset: InsightsDataset,
  config = withInsightsConfig()
): InsightCandidate[] {
  return rule(createRuleContext(dataset, config, dataset.nowIso ?? NOW));
}

function assertFiniteCandidate(candidate: InsightCandidate): void {
  expect(Number.isFinite(candidate.value)).toBe(true);
  if (candidate.baselineValue !== null) {
    expect(Number.isFinite(candidate.baselineValue)).toBe(true);
  }
  if (candidate.variation !== null) {
    expect(Number.isFinite(candidate.variation)).toBe(true);
  }
  expect(candidate.title.length).toBeGreaterThan(0);
  expect(candidate.summary.length).toBeGreaterThan(0);
  expect(candidate.methodology.length).toBeGreaterThan(0);
}

describe('insight periods and equivalence', () => {
  it('returns empty periods without data and never turns missing days into zeros', () => {
    const emptyPeriod = getMonthPeriod(
      makeDataset({ dailySystem: [] }),
      TARGET,
      NOW
    );
    expect(emptyPeriod.coveredDays).toBe(0);
    expect(emptyPeriod.sampleCount).toBe(0);
    expect(emptyPeriod.rows).toEqual([]);
    expect(emptyPeriod.expectedDays).toBe(31);
    expect(emptyPeriod.isComplete).toBe(false);
  });

  it('uses elapsed days for the current month and ignores future days', () => {
    const dataset = makeDataset({
      dailySystem: dailyMonth(TARGET, 1000),
      nowIso: '2026-03-15T10:00:00.000Z',
      stations: [],
    });
    const period = getMonthPeriod(dataset, TARGET, '2026-03-15T10:00:00.000Z');
    expect(period.expectedDays).toBe(15);
    expect(period.coveredDays).toBe(15);
    expect(period.rows.every((row) => row.day <= '2026-03-15')).toBe(true);
    expect(period.isClosed).toBe(false);
    expect(period.isComplete).toBe(false);
  });

  it('uses the instance local day across DST changes and month boundaries', () => {
    vi.stubEnv('TIMEZONE', 'Europe/Madrid');
    resetInstanceConfig();
    const dataset = makeDataset({
      dailySystem: dailyMonth(TARGET, 1000),
      stations: [],
    });
    // 29/03/2026 22:30 UTC ya es 30/03/2026 00:30 CEST (tras el salto de hora).
    const spring = getMonthPeriod(dataset, TARGET, '2026-03-29T22:30:00.000Z');
    expect(spring.expectedDays).toBe(30);
    expect(spring.coveredDays).toBe(30);
    expect(spring.rows.at(-1)?.day).toBe('2026-03-30');
    expect(spring.isClosed).toBe(false);

    const october = makeDataset({
      targetMonthKey: '2026-10',
      nowIso: '2026-10-25T23:30:00.000Z',
      dailySystem: dailyMonth('2026-10', 1000),
      stations: [],
    });
    // 25/10/2026 23:30 UTC ya es 26/10/2026 00:30 CET (tras repetir la hora).
    const autumn = getMonthPeriod(october, '2026-10', '2026-10-25T23:30:00.000Z');
    expect(autumn.expectedDays).toBe(26);
    expect(autumn.coveredDays).toBe(26);
    expect(autumn.rows.at(-1)?.day).toBe('2026-10-26');

    // 31/03/2026 22:30 UTC ya pertenece a abril en Madrid: marzo está cerrado.
    const marchClosed = getMonthPeriod(
      makeDataset({ dailySystem: dailyMonth(TARGET, 1000), stations: [] }),
      TARGET,
      '2026-03-31T22:30:00.000Z'
    );
    expect(marchClosed.isClosed).toBe(true);
    expect(marchClosed.isComplete).toBe(true);
    expect(marchClosed.expectedDays).toBe(31);
  });

  it('matches same calendar days for partial months and normalizes full months', () => {
    const target = getMonthPeriod(
      makeDataset({
        dailySystem: [
          ...dailyMonth('2026-02', 1000),
          ...dailyMonth('2026-03', (_day, index) => (index < 15 ? 1500 : 1000)),
        ],
      }),
      TARGET,
      '2026-03-15T10:00:00.000Z'
    );
    const reference = getMonthPeriod(
      makeDataset({ dailySystem: dailyMonth('2026-02', 1000) }),
      REFERENCE,
      '2026-03-15T10:00:00.000Z'
    );
    const compared = buildEquivalentMonthComparison(target, reference, {
      minCoveredDays: 7,
      minCoverageRatio: 0.7,
    });
    expect(compared.comparable).toBe(true);
    expect(compared.mode).toBe('same-calendar-days');
    expect(compared.matchedDays).toBe(15);
    expect(compared.targetPerDay).toBe(1500);
    expect(compared.referencePerDay).toBe(1000);

    const fullTarget = getMonthPeriod(
      makeDataset({ dailySystem: dailyMonth(TARGET, 1200) }),
      TARGET,
      NOW
    );
    const fullReference = getMonthPeriod(
      makeDataset({ dailySystem: dailyMonth(REFERENCE, 1000) }),
      REFERENCE,
      NOW
    );
    const fullCompared = buildEquivalentMonthComparison(fullTarget, fullReference, {
      minCoveredDays: 7,
      minCoverageRatio: 0.7,
    });
    expect(fullCompared.mode).toBe('full-months');
    expect(fullCompared.targetPerDay).toBe(1200);
    expect(fullCompared.referencePerDay).toBe(1000);
  });
});

describe('station_improvement and station_decline', () => {
  it('excludes new, removed, inactive and zero-baseline stations', () => {
    const stations: InsightStation[] = [
      { id: 'up', name: 'Sube', isActive: true },
      { id: 'down', name: 'Baja', isActive: true },
      { id: 'new', name: 'Nueva', isActive: true },
      { id: 'old', name: 'Retirada', isActive: true },
      { id: 'inactive', name: 'Inactiva', isActive: false },
      { id: 'zero', name: 'Cero', isActive: true },
      { id: 'flat', name: 'Plana', isActive: true },
    ];
    const dataset = makeDataset({
      stations,
      stationMetricsCurrent: [
        metric('up', 4000, 31),
        metric('down', 2000, 31),
        metric('new', 5000, 31),
        metric('inactive', 9000, 31),
        metric('zero', 5000, 31),
        metric('flat', 3000, 31),
      ],
      stationMetricsReference: [
        metric('up', 3000, 28),
        metric('down', 3000, 28),
        metric('old', 3000, 28),
        metric('inactive', 1000, 28),
        metric('zero', 0, 28),
        metric('flat', 2800 * 1.0714285714, 28),
      ],
    });
    const improvement = run(stationImprovementRule, dataset);
    const decline = run(stationDeclineRule, dataset);
    expect(improvement.map((item) => item.entityId)).toEqual(['up']);
    expect(decline.map((item) => item.entityId)).toEqual(['down']);
    improvement.forEach(assertFiniteCandidate);
    decline.forEach(assertFiniteCandidate);
    expect(improvement[0]?.title).toContain('Sube');
    expect(decline[0]?.variationKind).toBe('ratio');
    expect(decline[0]?.quality.activeDays).toBe(31);
  });

  it('returns no station insights when there is no reference month or no coverage', () => {
    const dataset = makeDataset({
      nowIso: '2026-03-10T10:00:00.000Z',
      stationMetricsCurrent: [metric('s1', 5000, 31)],
      stationMetricsReference: null,
    });
    expect(run(stationImprovementRule, dataset)).toEqual([]);
    const noCoverage = makeDataset({
      dailySystem: [],
      stations: [{ id: 's1', name: 'Estación Uno', isActive: true }],
      stationMetricsCurrent: [metric('s1', 5000, 2)],
      stationMetricsReference: [metric('s1', 1000, 2)],
    });
    expect(run(stationImprovementRule, noCoverage)).toEqual([]);
  });
});

describe('district_improvement', () => {
  it('requires enough comparable active stations in the district', () => {
    const stations: InsightStation[] = [
      { id: 'a', name: 'A', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
      { id: 'b', name: 'B', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
      { id: 'c', name: 'C', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
      { id: 'd', name: 'D', isActive: true, districtName: 'Norte', districtSlug: 'norte' },
      { id: 'e', name: 'E', isActive: true, districtName: 'Norte', districtSlug: 'norte' },
    ];
    const dataset = makeDataset({
      stations,
      stationMetricsCurrent: [
        metric('a', 4000, 31),
        metric('b', 4000, 31),
        metric('c', 4000, 31),
        metric('d', 5000, 31),
        metric('e', 5000, 31),
      ],
      stationMetricsReference: [
        metric('a', 3000, 28),
        metric('b', 3000, 28),
        metric('c', 3000, 28),
        metric('d', 3000, 28),
        metric('e', 3000, 28),
      ],
    });
    const candidates = run(districtImprovementRule, dataset);
    expect(candidates.map((item) => item.entityId)).toEqual(['centro']);
    expect(candidates[0]?.entityType).toBe('district');
    expect(candidates[0]?.quality.activeStations).toBe(3);
    assertFiniteCandidate(candidates[0]!);
  });
});

describe('records', () => {
  it('detects an activity record inside the historical window', () => {
    const prior = dailyMonth('2026-02', 1000);
    const target = dailyMonth(TARGET, (day) =>
      day === '2026-03-15' ? 5000 : 1100
    );
    const dataset = makeDataset({
      dailySystem: [...prior, ...target],
      stations: [],
    });
    const candidates = run(activityRecordRule, dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.entityType).toBe('network');
    expect(candidates[0]?.value).toBe(5000);
    expect(candidates[0]?.baselineValue).toBe(1000);
    expect(candidates[0]?.windowLabel).toContain('Ventana de 365 días');
    expect(candidates[0]?.windowLabel).toContain('59 días con datos');
    assertFiniteCandidate(candidates[0]!);
  });

  it('does not claim a record without enough prior history or when tied', () => {
    const targetOnly = dailyMonth(TARGET, 5000);
    expect(
      run(activityRecordRule, makeDataset({ dailySystem: targetOnly, stations: [] }))
    ).toEqual([]);

    const tied = makeDataset({
      dailySystem: [...dailyMonth('2026-02', 5000), ...dailyMonth(TARGET, 5000)],
      stations: [],
    });
    expect(run(activityRecordRule, tied)).toEqual([]);
  });

  it('detects an availability record using the balance index and excludes missing values', () => {
    const prior = dailyMonth('2026-02', 1000, {
      balance: (_, index) => (index === 9 ? 0.7 : 0.55),
    });
    const target = dailyMonth(TARGET, 1000, {
      balance: (day, index) =>
        day === '2026-03-20' ? 0.9 : index > 2 ? 0.6 : undefined,
    });
    const dataset = makeDataset({ dailySystem: [...prior, ...target], stations: [] });
    const candidates = run(availabilityRecordRule, dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.value).toBe(90);
    expect(candidates[0]?.baselineValue).toBe(70);
    expect(candidates[0]?.variation).toBe(20);
    expect(candidates[0]?.variationKind).toBe('absolute');
    assertFiniteCandidate(candidates[0]!);

    const withoutBalance = makeDataset({
      dailySystem: [...dailyMonth('2026-02', 1000), ...dailyMonth(TARGET, 1000)],
      stations: [],
    });
    expect(run(availabilityRecordRule, withoutBalance)).toEqual([]);
  });

  it('falls back to dailySystem when monthDaily is empty and keeps balanceIndex when merging', () => {
    const prior = dailyMonth('2026-02', 1000, {
      balance: (_, index) => (index === 9 ? 0.7 : 0.55),
    });
    const target = dailyMonth(TARGET, 1000, {
      balance: (day) => (day === '2026-03-20' ? 0.9 : 0.6),
    });
    const emptyMonthly = makeDataset({
      dailySystem: [...prior, ...target],
      monthDaily: { [TARGET]: [], [REFERENCE]: [] },
      stations: [],
    });
    expect(getMonthPeriod(emptyMonthly, TARGET, NOW).coveredDays).toBe(31);
    expect(run(availabilityRecordRule, emptyMonthly)).toHaveLength(1);

    // monthDaily trae la actividad reciente sin balanceIndex; el histórico
    // diario aporta el balance y no debe perderse al fusionar el mismo día.
    const hourlyWithoutBalance = target.map((row) => ({
      day: row.day,
      demandScore: row.demandScore,
      avgOccupancy: row.avgOccupancy,
      sampleCount: row.sampleCount,
    }));
    const merged = makeDataset({
      dailySystem: [...prior, ...target],
      monthDaily: { [TARGET]: hourlyWithoutBalance },
      stations: [],
    });
    const candidates = run(availabilityRecordRule, merged);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.value).toBe(90);
    expect(candidates[0]?.baselineValue).toBe(70);
  });
});

describe('longest_empty and longest_full', () => {
  it('finds the longest episodes of active stations and filters short or inactive ones', () => {
    const stations: InsightStation[] = [
      { id: 'a', name: 'Activa A', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
      { id: 'b', name: 'Activa B', isActive: true },
      { id: 'c', name: 'Inactiva', isActive: false },
    ];
    const episodes: InsightEpisodeSummary[] = [
      {
        stationId: 'a',
        avgEmptyEpisodeMinutes: 60,
        avgFullEpisodeMinutes: 30,
        maxEmptyEpisodeMinutes: 180,
        maxFullEpisodeMinutes: 30,
        episodeCount: 3,
      },
      {
        stationId: 'b',
        avgEmptyEpisodeMinutes: 20,
        avgFullEpisodeMinutes: 40,
        maxEmptyEpisodeMinutes: 30,
        maxFullEpisodeMinutes: 240,
        episodeCount: 2,
      },
      {
        stationId: 'c',
        avgEmptyEpisodeMinutes: 400,
        avgFullEpisodeMinutes: 400,
        maxEmptyEpisodeMinutes: 500,
        maxFullEpisodeMinutes: 500,
        episodeCount: 5,
      },
    ];
    const dataset = makeDataset({
      stations,
      episodesCurrent: episodes,
      stationMetricsCurrent: [
        metric('a', 3000, 31),
        metric('b', 3000, 31),
        metric('c', 3000, 31),
      ],
    });
    const empty = run(longestEmptyRule, dataset);
    const full = run(longestFullRule, dataset);
    expect(empty.map((item) => item.entityId)).toEqual(['a']);
    expect(empty[0]?.value).toBe(180);
    expect(empty[0]?.unit).toBe('minutes');
    expect(full.map((item) => item.entityId)).toEqual(['b']);
    expect(full[0]?.value).toBe(240);
    assertFiniteCandidate(empty[0]!);
    assertFiniteCandidate(full[0]!);
  });
});

describe('peak_hour_change', () => {
  function profile(peakHour: number, occupancy = 0.5): InsightHourlyRow[] {
    return Array.from({ length: 24 }, (_, hour) => ({
      hour,
      avgOccupancy: hour === peakHour ? 0.9 : occupancy,
      avgBikesAvailable: 5,
      sampleCount: 100,
    }));
  }

  it('reports a shift of the peak occupancy hour with both profiles', () => {
    const dataset = makeDataset({
      hourlyProfileCurrent: profile(19),
      hourlyProfileReference: profile(17),
      stations: [],
    });
    const candidates = run(peakHourChangeRule, dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.value).toBe(19);
    expect(candidates[0]?.baselineValue).toBe(17);
    expect(candidates[0]?.variation).toBe(2);
    expect(candidates[0]?.variationKind).toBe('absolute');
    expect(candidates[0]?.unit).toBe('hour');
    expect(candidates[0]?.chart?.points).toHaveLength(24);
    assertFiniteCandidate(candidates[0]!);
  });

  it('returns nothing when the peak does not change or profiles are insufficient', () => {
    expect(
      run(
        peakHourChangeRule,
        makeDataset({
          hourlyProfileCurrent: profile(18),
          hourlyProfileReference: profile(18),
          stations: [],
        })
      )
    ).toEqual([]);
    expect(
      run(
        peakHourChangeRule,
        makeDataset({
          hourlyProfileCurrent: profile(18).slice(0, 4),
          hourlyProfileReference: profile(17),
          stations: [],
        })
      )
    ).toEqual([]);
  });

  it('uses circular hour differences across midnight', () => {
    const later = run(
      peakHourChangeRule,
      makeDataset({
        hourlyProfileCurrent: profile(1),
        hourlyProfileReference: profile(23),
        stations: [],
      })
    )[0]!;
    expect(later.variation).toBe(2);
    expect(later.title).toContain('se retrasa 2 horas');
    expect(later.summary).toContain('01:00');

    const earlier = run(
      peakHourChangeRule,
      makeDataset({
        hourlyProfileCurrent: profile(23),
        hourlyProfileReference: profile(1),
        stations: [],
      })
    )[0]!;
    expect(earlier.variation).toBe(-2);
    expect(earlier.title).toContain('se adelanta 2 horas');
  });

  it('requires a real occupancy peak and a meaningful swap, not rounding noise', () => {
    const flat = (peakHour: number, peak: number) =>
      Array.from({ length: 24 }, (_, hour) => ({
        hour,
        avgOccupancy: hour === peakHour ? peak : 0.5,
        avgBikesAvailable: 5,
        sampleCount: 100,
      }));
    expect(
      run(
        peakHourChangeRule,
        makeDataset({
          hourlyProfileCurrent: flat(19, 0.501),
          hourlyProfileReference: flat(17, 0.501),
          stations: [],
        })
      )
    ).toEqual([]);

    // Aunque hay picos claros, el mes actual también es más alto en la hora
    // antigua: no es un desplazamiento real del pico.
    const currentHigh = flat(19, 0.7).map((row) =>
      row.hour === 17 ? { ...row, avgOccupancy: 0.6 } : row
    );
    const reference = flat(17, 0.5).map((row) =>
      row.hour === 19 ? { ...row, avgOccupancy: 0.4 } : row
    );
    expect(
      run(
        peakHourChangeRule,
        makeDataset({
          hourlyProfileCurrent: currentHigh,
          hourlyProfileReference: reference,
          stations: [],
        })
      )
    ).toEqual([]);
  });
});

describe('unusual_day, event_impact and weekend_pattern', () => {
  it('flags a day against its same-weekday median and does not flag normal months', () => {
    const rows = dailyMonth(TARGET, (day) =>
      day === '2026-03-15' ? 2200 : 1000
    );
    const dataset = makeDataset({ dailySystem: rows, stations: [] });
    const candidates = run(unusualDayRule, dataset);
    expect(candidates.some((item) => item.slugBase === 'unusual-day-2026-03-15')).toBe(
      true
    );
    const flagged = candidates.find((item) => item.slugBase === 'unusual-day-2026-03-15')!;
    expect(flagged.value).toBe(2200);
    expect(flagged.baselineValue).toBe(1000);
    expect(flagged.variationKind).toBe('ratio');
    assertFiniteCandidate(flagged);

    const normal = run(
      unusualDayRule,
      makeDataset({ dailySystem: dailyMonth(TARGET, 1000), stations: [] })
    );
    expect(normal).toEqual([]);
  });

  it('matches unusual days with curated calendar events without claiming causality', () => {
    const rows = dailyMonth(TARGET, (day) =>
      day === '2026-03-15' ? 2200 : 1000
    );
    const dataset = makeDataset({
      dailySystem: rows,
      stations: [],
      serviceCalendar: {
        holidays: [],
        events: [
          {
            from: '2026-03-15',
            to: '2026-03-15',
            kind: 'event',
            label: 'Maratón de prueba',
          },
        ],
      },
    });
    const candidates = run(eventImpactRule, dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.type).toBe('event_impact');
    expect(candidates[0]?.title).toContain('Maratón de prueba');
    expect(candidates[0]?.interpretation).toContain('no demuestra');
    assertFiniteCandidate(candidates[0]!);

    expect(
      run(
        eventImpactRule,
        makeDataset({ dailySystem: rows, stations: [], serviceCalendar: { holidays: [], events: [] } })
      )
    ).toEqual([]);
  });

  it('compares weekday and weekend medians excluding configured holidays and DST days', () => {
    const rows = dailyMonth(TARGET, (day) => {
      const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();
      return weekday === 0 || weekday === 6 ? 500 : 1000;
    });
    // 2026-03-16 cae en lunes y es festivo: su valor extremo no debe alterar
    // la mediana de laborables. 2026-03-29 es el cambio de hora (domingo).
    const withHoliday = rows.map((row) =>
      row.day === '2026-03-16' ? { ...row, demandScore: 9999 } : row
    );
    const dataset = makeDataset({
      dailySystem: withHoliday,
      stations: [],
      serviceCalendar: {
        holidays: [{ month: 3, day: 16, label: 'Festivo de prueba' }],
        events: [],
      },
    });
    const candidates = run(weekendPatternRule, dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.value).toBe(500);
    expect(candidates[0]?.baselineValue).toBe(1000);
    expect(candidates[0]?.variation).toBe(-0.5);
    expect(candidates[0]?.summary).toContain('festivo');
    expect(candidates[0]?.summary).toContain('01/03/2026–31/03/2026');
    expect(candidates[0]?.methodology).toContain(
      '21 días laborables y 9 días de fin de semana'
    );
    assertFiniteCandidate(candidates[0]!);

    const flat = run(
      weekendPatternRule,
      makeDataset({ dailySystem: dailyMonth(TARGET, 1000), stations: [] })
    );
    expect(flat).toEqual([]);
  });
});

describe('night_activity', () => {
  function signalRows(
    nightMovement: number,
    dayMovement: number
  ): InsightHourlySignalRow[] {
    return Array.from({ length: 24 }, (_, hour) => {
      const night = hour >= 22 || hour < 6;
      const movement = night ? nightMovement : dayMovement;
      return {
        hour,
        departures: movement / 2,
        arrivals: movement / 2,
        sampleCount: 100,
      };
    });
  }

  it('computes night share and reports change in percentage points', () => {
    const dataset = makeDataset({
      stations: [],
      hourlySignalsCurrent: signalRows(50, 100),
      hourlySignalsReference: signalRows(20, 100),
    });
    const candidates = run(nightActivityRule, dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]?.value).toBeCloseTo(400 / 2000, 4);
    expect(candidates[0]?.baselineValue).toBeCloseTo(160 / 1760, 4);
    expect(candidates[0]?.variationKind).toBe('percentage_points');
    expect(candidates[0]?.variation).toBeCloseTo(0.2 - 160 / 1760, 4);
    expect(candidates[0]?.interpretation).toContain('no representa viajes');
    assertFiniteCandidate(candidates[0]!);
  });

  it('returns nothing for zero activity or too few hours', () => {
    expect(
      run(
        nightActivityRule,
        makeDataset({
          stations: [],
          hourlySignalsCurrent: signalRows(0, 0),
        })
      )
    ).toEqual([]);
    expect(
      run(
        nightActivityRule,
        makeDataset({
          stations: [],
          hourlySignalsCurrent: signalRows(50, 100).slice(0, 4),
        })
      )
    ).toEqual([]);
    const daytimeOnly = signalRows(50, 100).filter(
      (row) => row.hour >= 6 && row.hour < 22
    );
    expect(
      run(
        nightActivityRule,
        makeDataset({
          stations: [],
          hourlySignalsCurrent: daytimeOnly,
        })
      )
    ).toEqual([]);
    expect(
      run(
        nightActivityRule,
        makeDataset({
          stations: [],
          hourlySignalsCurrent: signalRows(50, 100).filter((row) => row.hour !== 23),
        })
      )
    ).toEqual([]);
  });
});

describe('seasonal_change and year_comparison', () => {
  it('compares against the same month of previous years using daily averages', () => {
    const monthlySeries: InsightMonthlyRow[] = [
      { monthKey: '2024-03', demandScore: 3100, avgOccupancy: 0.5, sampleCount: 1000 },
      { monthKey: '2025-03', demandScore: 3100, avgOccupancy: 0.5, sampleCount: 1000 },
    ];
    const dataset = makeDataset({
      dailySystem: dailyMonth(TARGET, 120),
      monthlySeries,
      stations: [],
    });
    const seasonal = run(seasonalChangeRule, dataset);
    const yearly = run(yearComparisonRule, dataset);
    expect(seasonal).toHaveLength(1);
    expect(seasonal[0]?.baselineValue).toBeCloseTo(100, 4);
    expect(seasonal[0]?.variation).toBeCloseTo(0.2, 4);
    expect(seasonal[0]?.windowLabel).toContain('2024, 2025');
    expect(yearly).toHaveLength(1);
    expect(yearly[0]?.baselineValue).toBeCloseTo(3100 / 31, 4);
    expect(yearly[0]?.variation).toBeCloseTo((120 - 3100 / 31) / (3100 / 31), 4);
    assertFiniteCandidate(seasonal[0]!);
    assertFiniteCandidate(yearly[0]!);
  });

  it('normalizes leap and non-leap February so equal daily activity is not a change', () => {
    const dataset = makeDataset({
      targetMonthKey: '2024-02',
      nowIso: '2024-03-05T12:00:00.000Z',
      dailySystem: dailyMonth('2024-02', 100),
      monthlySeries: [
        { monthKey: '2023-02', demandScore: 2800, avgOccupancy: 0.5, sampleCount: 1000 },
      ],
      stations: [],
    });
    expect(run(yearComparisonRule, dataset)).toEqual([]);
    expect(run(seasonalChangeRule, dataset)).toEqual([]);
  });

  it('does not invent seasonal references when there are no previous years', () => {
    const dataset = makeDataset({
      dailySystem: dailyMonth(TARGET, 120),
      monthlySeries: [],
      stations: [],
    });
    expect(run(seasonalChangeRule, dataset)).toEqual([]);
    expect(run(yearComparisonRule, dataset)).toEqual([]);
  });
});

describe('all rules and edge cases', () => {
  it('returns [] for every rule on an empty dataset without throwing', () => {
    const empty = makeDataset({
      stations: [],
      dailySystem: [],
      monthDaily: {},
      stationMetricsCurrent: [],
      stationMetricsReference: null,
      episodesCurrent: [],
      hourlyProfileCurrent: [],
      hourlyProfileReference: null,
      hourlySignalsCurrent: [],
      hourlySignalsReference: null,
      monthlySeries: [],
    });
    for (const [type, rule] of Object.entries(INSIGHT_RULES)) {
      const result = run(rule, empty);
      expect(result, type).toEqual([]);
    }
  });

  it('keeps values finite with extreme numbers and avoids division by zero', () => {
    const stations: InsightStation[] = [
      { id: 'big', name: 'Extremo', isActive: true },
      { id: 'zero', name: 'Cero', isActive: true },
    ];
    const dataset = makeDataset({
      stations,
      stationMetricsCurrent: [
        metric('big', 1_000_000_000_000, 31),
        metric('zero', 9000, 31),
      ],
      stationMetricsReference: [
        metric('big', 1000, 28),
        metric('zero', 0, 28),
      ],
    });
    const improvement = run(stationImprovementRule, dataset);
    expect(improvement.map((item) => item.entityId)).toEqual(['big']);
    assertFiniteCandidate(improvement[0]!);
    expect(Number.isFinite(improvement[0]?.variation ?? 0)).toBe(true);

    const zeroNetwork = makeDataset({
      stations: [],
      dailySystem: dailyMonth(TARGET, 0),
      stationMetricsCurrent: [],
    });
    for (const rule of [
      activityRecordRule,
      unusualDayRule,
      weekendPatternRule,
      nightActivityRule,
    ]) {
      expect(run(rule, zeroNetwork)).toEqual([]);
    }
  });

  it('keeps rule runs deterministic and independent per type', () => {
    const dataset = makeDataset({
      stations: [{ id: 's1', name: 'Estación Uno', isActive: true }],
      stationMetricsCurrent: [metric('s1', 4000, 31)],
      stationMetricsReference: [metric('s1', 3000, 28)],
    });
    const first = runInsightRule('station_improvement', createRuleContext(dataset, withInsightsConfig(), NOW));
    const second = runInsightRule('station_improvement', createRuleContext(dataset, withInsightsConfig(), NOW));
    expect(first).toEqual(second);
    for (const type of Object.keys(INSIGHT_RULES) as InsightType[]) {
      expect(Array.isArray(runInsightRule(type, createRuleContext(dataset, withInsightsConfig(), NOW)))).toBe(true);
    }
  });
});
