import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_TREND_MAX_DAYS,
  buildActivityTrendPayload,
  buildActivityTrendView,
  createEmptyActivityTrendPayload,
  isActivityTrendPayload,
  shiftActivityTrendDay,
  type ActivityTrendInputRow,
} from '@/lib/activity-trend';
import {
  activityTrendMessages,
  formatActivityTrendDay,
  formatActivityTrendMessage,
} from '@/lib/activity-trend-copy';

const NOW = '2026-12-31T12:00:00.000Z';

function rows(overrides: ActivityTrendInputRow[] = []): ActivityTrendInputRow[] {
  return [
    { day: '2026-12-24', demandScore: 20, sampleCount: 100 },
    { day: '2026-12-25', demandScore: 99, sampleCount: 10 },
    { day: '2026-12-27', demandScore: 30, sampleCount: 100 },
    { day: '2026-12-28', demandScore: 40, sampleCount: 100 },
    { day: '2026-12-29', demandScore: 50, sampleCount: 100 },
    { day: '2026-12-30', demandScore: 60, sampleCount: 100 },
    { day: '2026-12-31', demandScore: 35, sampleCount: 60 },
    ...overrides,
  ];
}

describe('buildActivityTrendPayload', () => {
  it('normalizes rows, keeps observed zeroes and ignores absences or invalid days', () => {
    const payload = buildActivityTrendPayload(
      rows([
        { day: '2026-12-26', demandScore: 0, sampleCount: 0 },
        { day: '2026-12-22', demandScore: 0, sampleCount: 100 },
        { day: '2027-01-01', demandScore: 999, sampleCount: 100 },
        { day: '2026-02-30', demandScore: 12, sampleCount: 100 },
        { day: 'not-a-day', demandScore: 12, sampleCount: 100 },
        { day: '2026-12-31', demandScore: 999, sampleCount: 1 },
      ]),
      NOW,
    );

    expect(payload.status).toBe('ok');
    expect(payload.today).toBe('2026-12-31');
    expect(payload.firstDay).toBe('2026-12-22');
    expect(payload.lastDay).toBe('2026-12-31');
    expect(payload.days.some((day) => day.day === '2026-12-26')).toBe(false);
    expect(payload.days.some((day) => day.day === '2027-01-01')).toBe(false);
    expect(payload.days.find((day) => day.day === '2026-12-22')).toMatchObject({
      demandScore: 0,
      incomplete: false,
    });
    // Duplicate day keeps the row with more samples; today is always incomplete.
    expect(payload.days.find((day) => day.day === '2026-12-31')).toMatchObject({
      demandScore: 35,
      sampleCount: 60,
      incomplete: true,
    });
    expect(payload.medianSampleCount).toBe(100);
  });

  it('marks low-coverage completed days and the current day as incomplete', () => {
    const payload = buildActivityTrendPayload(rows(), NOW);

    expect(payload.days.find((day) => day.day === '2026-12-25')?.incomplete).toBe(true);
    expect(payload.days.find((day) => day.day === '2026-12-27')?.incomplete).toBe(false);
    expect(payload.days.find((day) => day.day === '2026-12-31')?.incomplete).toBe(true);
  });

  it('returns an empty payload when there are no usable samples', () => {
    const payload = buildActivityTrendPayload(
      [
        { day: '2026-12-31', demandScore: 0, sampleCount: 0 },
        { day: '2026-12-30', demandScore: 10, sampleCount: 0 },
      ],
      NOW,
    );

    expect(payload.status).toBe('empty');
    expect(payload.days).toEqual([]);
  });

  it('caps the stored series to the last year of observed days', () => {
    const manyRows = Array.from({ length: ACTIVITY_TREND_MAX_DAYS + 5 }, (_, index) => ({
      day: shiftActivityTrendDay('2025-01-01', index),
      demandScore: 10 + index,
      sampleCount: 100,
    }));

    const payload = buildActivityTrendPayload(manyRows, NOW);

    expect(payload.days).toHaveLength(ACTIVITY_TREND_MAX_DAYS);
    expect(payload.days[0]?.day).toBe(shiftActivityTrendDay('2025-01-01', 5));
  });
});

describe('buildActivityTrendView', () => {
  it('builds a calendar window with missing days as null instead of zero', () => {
    const payload = buildActivityTrendPayload(rows(), NOW);
    const view = buildActivityTrendView(payload, '7');

    expect(view.startDay).toBe('2026-12-25');
    expect(view.endDay).toBe('2026-12-31');
    expect(view.points).toHaveLength(7);
    expect(view.points.find((point) => point.day === '2026-12-26')).toMatchObject({
      status: 'missing',
      demandScore: null,
      sampleCount: 0,
    });
    expect(view.points.find((point) => point.day === '2026-12-25')).toMatchObject({
      status: 'incomplete',
      demandScore: 99,
    });
    expect(view.points.find((point) => point.day === '2026-12-31')).toMatchObject({
      status: 'incomplete',
      demandScore: 35,
    });
    expect(view.points.find((point) => point.day === '2026-12-27')).toMatchObject({
      status: 'complete',
      demandScore: 30,
    });
  });

  it('computes average, max, min and variation over complete days only', () => {
    const payload = buildActivityTrendPayload(rows(), NOW);
    const view = buildActivityTrendView(payload, '7');

    expect(view.stats.average).toBeCloseTo(45, 6);
    expect(view.stats.max).toBe(60);
    expect(view.stats.maxDay).toBe('2026-12-30');
    expect(view.stats.min).toBe(30);
    expect(view.stats.minDay).toBe('2026-12-27');
    expect(view.stats.completeDays).toBe(4);
    expect(view.stats.incompleteDays).toBe(2);
    expect(view.stats.missingDays).toBe(1);
    expect(view.stats.expectedDays).toBe(7);
    expect(view.stats.coveredDays).toBe(6);
    expect(view.stats.previousAverage).toBe(20);
    expect(view.stats.equivalentVariation).toBeCloseTo(1.25, 6);
  });

  it('uses the equivalent previous window for 30-day comparisons when data exists', () => {
    const payload = buildActivityTrendPayload(
      rows([
        { day: '2026-12-01', demandScore: 20, sampleCount: 100 },
        { day: '2026-12-02', demandScore: 20, sampleCount: 100 },
      ]),
      NOW,
    );
    const view = buildActivityTrendView(payload, '30');

    expect(view.points).toHaveLength(30);
    const expectedAverage = (20 + 20 + 30 + 40 + 50 + 60) / 6;
    expect(view.stats.average).toBeCloseTo(expectedAverage, 6);
    expect(view.stats.previousAverage).toBe(20);
    expect(view.stats.equivalentVariation).toBeCloseTo((expectedAverage - 20) / 20, 6);
  });

  it('does not compare all-history views without an equivalent prior period', () => {
    const payload = buildActivityTrendPayload(rows(), NOW);
    const view = buildActivityTrendView(payload, 'all');

    expect(view.startDay).toBe('2026-12-24');
    expect(view.points).toHaveLength(8);
    expect(view.stats.completeDays).toBe(5);
    expect(view.stats.average).toBeCloseTo(40, 6);
    expect(view.stats.equivalentVariation).toBeNull();
    expect(view.stats.previousAverage).toBeNull();
  });

  it('clips all-history views to a bounded calendar window', () => {
    const payload = {
      status: 'ok' as const,
      generatedAt: NOW,
      today: '2026-12-31',
      firstDay: '2024-01-01',
      lastDay: '2026-12-31',
      medianSampleCount: 100,
      days: [
        { day: '2024-01-01', demandScore: 10, sampleCount: 100, incomplete: false },
        { day: '2026-12-31', demandScore: 20, sampleCount: 100, incomplete: true },
      ],
    };

    const view = buildActivityTrendView(payload, 'all');

    expect(view.points).toHaveLength(ACTIVITY_TREND_MAX_DAYS);
    expect(view.startDay).toBe(shiftActivityTrendDay('2026-12-31', -(ACTIVITY_TREND_MAX_DAYS - 1)));
    expect(view.stats.missingDays).toBe(ACTIVITY_TREND_MAX_DAYS - 1);
    expect(view.stats.completeDays).toBe(0);
    expect(view.stats.average).toBeNull();
  });

  it('handles empty or error payloads without inventing points', () => {
    const empty = createEmptyActivityTrendPayload(NOW, 'error');
    const view = buildActivityTrendView(empty, '30');

    expect(view.hasData).toBe(false);
    expect(view.points).toEqual([]);
    expect(view.stats.average).toBeNull();
  });
});

describe('activity trend payload validation', () => {
  it('accepts serialized payloads and rejects malformed cache values', () => {
    const payload = buildActivityTrendPayload(rows(), NOW);

    expect(isActivityTrendPayload(payload)).toBe(true);
    expect(isActivityTrendPayload(null)).toBe(false);
    expect(isActivityTrendPayload({ ...payload, today: 'bad' })).toBe(false);
    expect(
      isActivityTrendPayload({
        ...payload,
        days: [{ day: '2026-12-31', demandScore: 10, sampleCount: 0, incomplete: false }],
      }),
    ).toBe(false);
  });
});

describe('activity trend own messages', () => {
  it('has aligned Spanish and English keys and placeholders', () => {
    const esKeys = Object.keys(activityTrendMessages.es).sort();
    const enKeys = Object.keys(activityTrendMessages.en).sort();
    expect(enKeys).toEqual(esKeys);

    const placeholders = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();
    for (const key of esKeys as Array<keyof typeof activityTrendMessages.es>) {
      expect(placeholders(activityTrendMessages.en[key])).toEqual(
        placeholders(activityTrendMessages.es[key]),
      );
    }
  });

  it('formats localized copy and dates', () => {
    expect(
      formatActivityTrendMessage('es', 'activityTrend.notice.incomplete', { count: 2 }),
    ).toContain('2');
    expect(formatActivityTrendMessage('en', 'activityTrend.title')).toBe(
      'Estimated daily activity',
    );
    expect(formatActivityTrendDay('2026-12-31', 'es', true)).toMatch(/2026/);
    expect(formatActivityTrendDay('2026-12-31', 'en', true)).toMatch(/2026/);
  });
});
