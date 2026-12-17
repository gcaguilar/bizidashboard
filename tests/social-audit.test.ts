import { describe, expect, it } from 'vitest';

import { buildSocialAudit, formatSocialAudit } from '@/lib/social/audit';
import type {
  SocialContentMetadata,
  SocialPostRecord,
  SocialSlot,
  SocialStatus,
} from '@/lib/social/types';

const NOW = new Date('2026-10-29T12:00:00.000Z');

function post(
  id: number,
  slot: SocialSlot,
  status: SocialStatus,
  createdAt: string,
  metadata?: SocialContentMetadata
): SocialPostRecord {
  return {
    id,
    dateKey: createdAt.slice(0, 10),
    slot,
    family:
      slot === 'weekly'
        ? 'weekly-carousel'
        : slot === 'monthly'
          ? 'monthly-carousel'
          : slot === 'feature'
            ? 'feature-story'
            : 'daily-story',
    status,
    caption: null,
    altText: null,
    assetUrls: [],
    bufferPostId: status === 'sent' ? `buffer-${id}` : null,
    error: status === 'error' ? 'boom' : null,
    metadata,
    createdAt,
    updatedAt: createdAt,
    publishedAt: status === 'sent' ? createdAt : null,
  };
}

function dailyCoverageFixture(): SocialPostRecord[] {
  return [
    post(1, 'morning', 'sent', '2026-10-28T07:30:00.000Z', {
      stationIds: ['s1', 's2', 's1', ' s2 '],
    }),
    post(2, 'midday', 'sent', '2026-10-28T12:00:00.000Z', {
      stationIds: ['s2', 's3'],
    }),
    post(3, 'afternoon', 'sent', '2026-10-27T17:30:00.000Z', {
      stationIds: ['s1', 's4'],
    }),
    post(4, 'midday', 'skipped', '2026-10-26T12:00:00.000Z', {
      stationIds: ['s9'],
    }),
    post(5, 'afternoon', 'error', '2026-10-26T17:30:00.000Z', {
      stationIds: ['s7'],
    }),
    post(6, 'feature', 'sent', '2026-10-26T08:00:00.000Z', {
      stationIds: ['s6'],
    }),
    post(7, 'weekly', 'sent', '2026-10-26T08:00:00.000Z', {
      stationIds: ['s8'],
    }),
  ];
}

describe('social audit', () => {
  it('counts statuses and ignores records outside the window', () => {
    const report = buildSocialAudit(
      [
        post(1, 'morning', 'sent', '2026-10-28T07:30:00.000Z'),
        post(2, 'midday', 'skipped', '2026-10-27T12:00:00.000Z'),
        post(3, 'afternoon', 'error', '2026-10-26T17:30:00.000Z'),
        post(4, 'feature', 'sent', '2026-10-23T08:00:00.000Z'),
        post(5, 'weekly', 'sent', '2026-08-01T08:00:00.000Z'),
      ],
      { now: NOW, windowDays: 30 }
    );

    expect(report.total).toBe(4);
    expect(report.sent).toBe(2);
    expect(report.skipped).toBe(1);
    expect(report.errors).toBe(1);
    expect(report.skipRate).toBeCloseTo(0.25);
    expect(report.errorRate).toBeCloseTo(0.25);
    expect(report.bySlot.morning).toEqual({
      total: 1,
      sent: 1,
      skipped: 0,
      errors: 0,
      active: 0,
    });
    expect(report.bySlot.monthly.total).toBe(0);
  });

  it('measures repeated stations only across sent posts', () => {
    const report = buildSocialAudit(
      [
        post(1, 'morning', 'sent', '2026-10-28T07:30:00.000Z', {
          stationIds: ['s1', 's2'],
        }),
        post(2, 'afternoon', 'sent', '2026-10-27T17:30:00.000Z', {
          stationIds: ['s1'],
        }),
        post(3, 'midday', 'skipped', '2026-10-26T12:00:00.000Z', {
          stationIds: ['s1'],
        }),
      ],
      { now: NOW, windowDays: 30 }
    );

    expect(report.repeatedStations).toEqual([{ stationId: 's1', posts: 2 }]);
    expect(report.duplicateStationShare).toBeCloseTo(1 / 3);
  });

  it('lists the districts shown without duplicates', () => {
    const report = buildSocialAudit(
      [
        post(1, 'weekly', 'sent', '2026-10-26T08:00:00.000Z', {
          districtNames: ['Delicias', 'Centro'],
        }),
        post(2, 'weekly', 'sent', '2026-10-19T08:00:00.000Z', {
          districtNames: ['Centro', 'Universidad'],
        }),
      ],
      { now: NOW, windowDays: 30 }
    );

    expect(report.districtsShown).toEqual(['Centro', 'Delicias', 'Universidad']);
  });

  it('aggregates distinct daily stations per date and ignores non-sent or non-daily records', () => {
    const report = buildSocialAudit(dailyCoverageFixture(), {
      now: NOW,
      windowDays: 30,
    });

    expect(report.dailyCoverage).toEqual([
      { dateKey: '2026-10-28', sentPosts: 2, distinctStations: 3 },
      { dateKey: '2026-10-27', sentPosts: 1, distinctStations: 2 },
    ]);
    expect(report.distinctStationsShown).toBe(4);
    expect(report.averageStationsPerDay).toBe(2.5);
    expect(report.coverageShare).toBeNull();
  });

  it('computes the coverage share only for a positive total stations', () => {
    const withTotal = buildSocialAudit(dailyCoverageFixture(), {
      now: NOW,
      windowDays: 30,
      totalStations: 10,
    });
    expect(withTotal.coverageShare).toBeCloseTo(0.4);

    expect(
      buildSocialAudit([], { now: NOW, totalStations: 10 }).coverageShare
    ).toBe(0);
    expect(
      buildSocialAudit([], { now: NOW, totalStations: 0 }).coverageShare
    ).toBeNull();
    expect(
      buildSocialAudit([], { now: NOW, totalStations: -5 }).coverageShare
    ).toBeNull();
    expect(
      buildSocialAudit([], { now: NOW, totalStations: Number.NaN }).coverageShare
    ).toBeNull();
  });

  it('formats a readable status without NaN values', () => {
    const text = formatSocialAudit(
      buildSocialAudit([], { now: NOW, windowDays: 30 })
    );

    expect(text).toContain('últimos 30 días');
    expect(text).toContain('Publicaciones: 0');
    expect(text).toContain('Estaciones distintas mostradas: 0');
    expect(text).toContain('Media de estaciones distintas por día: 0');
    expect(text).toContain('Cobertura diaria:');
    expect(text).toContain('Sin publicaciones diarias enviadas en la ventana');
    expect(text).not.toContain('Cobertura de estaciones:');
    expect(text).not.toContain('NaN');
    expect(text).toContain('feature');
  });

  it('formats daily coverage and the optional coverage share in most-recent-first order', () => {
    const text = formatSocialAudit(
      buildSocialAudit(dailyCoverageFixture(), {
        now: NOW,
        windowDays: 30,
        totalStations: 10,
      })
    );

    expect(text).toContain('Estaciones distintas mostradas: 4');
    expect(text).toContain('Media de estaciones distintas por día: 2,5');
    expect(text).toContain('Cobertura de estaciones: 40%');
    expect(text).toContain('2026-10-28: 3 estaciones distintas · 2 publicaciones enviadas');
    expect(text).toContain('2026-10-27: 2 estaciones distintas · 1 publicación enviada');
    expect(text.indexOf('2026-10-28')).toBeLessThan(text.indexOf('2026-10-27'));
  });
});
