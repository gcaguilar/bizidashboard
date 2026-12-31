import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Insight } from '@/lib/insights/types';
import { selectDailyInsight } from '@/lib/insights/home-daily';
import { resetInstanceConfig } from '@/lib/instance-config';

function makeInsight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'zaragoza:2026-03:weekend-pattern-2026-03',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-03',
    type: 'weekend_pattern',
    title: 'Patrón de prueba',
    summary: 'Resumen de prueba',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    entityType: 'network',
    entityId: 'zaragoza',
    entityName: 'zaragoza',
    districtSlug: null,
    metric: 'weekend_weekday_activity_gap',
    value: 100,
    baselineValue: 200,
    variation: -0.5,
    variationKind: 'ratio',
    unit: 'index',
    periodStart: '2026-03-01T00:00:00.000Z',
    periodEnd: '2026-03-31T23:59:59.999Z',
    comparisonStart: null,
    comparisonEnd: null,
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 6200,
      isComplete: true,
      label: 'periodo completo',
    },
    relevanceScore: 70,
    noveltyScore: 60,
    magnitudeScore: 42,
    methodologyVersion: 'insights-v1',
    dataVersion: 'abc',
    status: 'published',
    generatedAt: '2026-04-05T12:00:00.000Z',
    publishedAt: '2026-04-05T12:00:00.000Z',
    updatedAt: '2026-04-05T12:00:00.000Z',
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

function insightWith(id: string, overrides: Partial<Insight> = {}): Insight {
  return makeInsight({
    id: `zaragoza:2026-03:${id}`,
    slug: id,
    title: `Insight ${id}`,
    ...overrides,
  });
}

describe('selectDailyInsight', () => {
  beforeEach(() => {
    vi.stubEnv('TIMEZONE', 'Europe/Madrid');
    resetInstanceConfig();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('returns null when there are no valid published insights', () => {
    expect(selectDailyInsight([], new Date('2026-04-15T10:00:00.000Z'))).toBeNull();
    expect(
      selectDailyInsight(
        [
          insightWith('draft', { status: 'draft' }),
          insightWith('archived', { status: 'archived' }),
        ],
        new Date('2026-04-15T10:00:00.000Z')
      )
    ).toBeNull();
  });

  it('is stable during the same local day and independent of input order', () => {
    const insights = [insightWith('a'), insightWith('b'), insightWith('c')];
    const morning = selectDailyInsight(insights, new Date('2026-04-15T08:00:00.000Z'));
    const evening = selectDailyInsight(insights, new Date('2026-04-15T18:30:00.000Z'));
    const reversed = selectDailyInsight([...insights].reverse(), new Date('2026-04-15T18:30:00.000Z'));

    expect(morning).not.toBeNull();
    expect(evening).toEqual(morning);
    expect(reversed).toEqual(morning);
  });

  it('uses the local calendar day across the UTC boundary', () => {
    const insights = [insightWith('a'), insightWith('b')];
    // 23:59 and 00:00 in Europe/Madrid (CEST, UTC+2).
    const beforeMidnight = selectDailyInsight(insights, new Date('2026-04-15T21:59:00.000Z'));
    const afterMidnight = selectDailyInsight(insights, new Date('2026-04-15T22:01:00.000Z'));

    expect(beforeMidnight).not.toBeNull();
    expect(afterMidnight).not.toBeNull();
    expect(afterMidnight?.id).not.toBe(beforeMidnight?.id);
  });

  it('rotates without repeating on consecutive days and covers every candidate', () => {
    const insights = [insightWith('a'), insightWith('b'), insightWith('c')];
    const selected = Array.from({ length: 3 }, (_, day) =>
      selectDailyInsight(insights, new Date(Date.UTC(2026, 3, 15 + day, 12)))
    );

    expect(selected.every((item) => item !== null)).toBe(true);
    expect(new Set(selected.map((item) => item?.id)).size).toBe(3);
    expect(selected[0]?.id).not.toBe(selected[1]?.id);
    expect(selected[1]?.id).not.toBe(selected[2]?.id);
    expect(
      selectDailyInsight(insights, new Date(Date.UTC(2026, 3, 18, 12)))?.id
    ).toBe(selected[0]?.id);
  });

  it('prefers published indexable insights with good coverage', () => {
    const weak = insightWith('weak', {
      coverage: {
        coveredDays: 8,
        expectedDays: 31,
        sampleCount: 80,
        isComplete: false,
        label: 'periodo parcial',
      },
      relevanceScore: 99,
    });
    const good = insightWith('good', { relevanceScore: 40 });
    const draft = insightWith('draft', { status: 'draft' });

    expect(selectDailyInsight([weak, draft, good], new Date('2026-04-15T10:00:00.000Z'))?.id)
      .toBe(good.id);
  });

  it('falls back to a valid published insight when no ideal candidate exists', () => {
    const partial = insightWith('partial', {
      indexable: false,
      coverage: {
        coveredDays: 4,
        expectedDays: 31,
        sampleCount: 12,
        isComplete: false,
        label: 'periodo parcial',
      },
    });
    const selected = selectDailyInsight([partial], new Date('2026-04-15T10:00:00.000Z'));

    expect(selected).toEqual(partial);
  });

  it('returns a valid fallback for an invalid date and does not mutate the input', () => {
    const insights = [insightWith('a'), insightWith('b')];
    const before = insights.map((insight) => insight.id);
    const selected = selectDailyInsight(insights, new Date('not-a-date'));

    expect(selected).not.toBeNull();
    expect(selected?.status).toBe('published');
    expect(insights.map((insight) => insight.id)).toEqual(before);
  });

  it('is city-agnostic', () => {
    const madrid = insightWith('madrid', {
      cityId: 'madrid',
      entityId: 'madrid',
      entityName: 'Madrid',
    });
    expect(selectDailyInsight([madrid], new Date('2026-04-15T10:00:00.000Z'))).toEqual(madrid);
  });
});
