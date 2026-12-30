import { describe, expect, it } from 'vitest';
import { withInsightsConfig } from '@/lib/insights/config';
import { createRuleContext } from '@/lib/insights/rules/context';
import { eventImpactRule } from '@/lib/insights/rules/event-impact';
import {
  buildEventImpactWindowLabel,
  collectEventImpactCalendar,
  matchPublicCityEventForWindowLabel,
  resolveInsightEventLink,
} from '@/lib/insights/event-links';
import type { InsightsDataset, InsightDailyRow } from '@/lib/insights/types';
import { CITY_EVENT_CALENDAR, type CityEventDefinition } from '@/lib/city-events';
import { monthDayCount } from '@/lib/months';

const NOW_AFTER_MARCH = '2026-04-05T12:00:00.000Z';
const NOW_AFTER_PILAR = '2026-12-30T12:00:00.000Z';
const TARGET_MARCH = '2026-03';

function daysOfMonth(monthKey: string): string[] {
  return Array.from(
    { length: monthDayCount(monthKey) },
    (_, index) => `${monthKey}-${String(index + 1).padStart(2, '0')}`
  );
}

function dailyMonth(
  monthKey: string,
  demand: number | ((day: string, index: number) => number)
): InsightDailyRow[] {
  return daysOfMonth(monthKey).map((day, index) => ({
    day,
    demandScore: typeof demand === 'function' ? demand(day, index) : demand,
    avgOccupancy: 0.5,
    sampleCount: 200,
  }));
}

function makeDataset(overrides: Partial<InsightsDataset> = {}): InsightsDataset {
  const targetMonthKey = overrides.targetMonthKey ?? TARGET_MARCH;
  return {
    cityId: 'zaragoza',
    nowIso: NOW_AFTER_MARCH,
    targetMonthKey,
    stations: [],
    dailySystem: dailyMonth(targetMonthKey, 1000),
    stationMetricsCurrent: [],
    ...overrides,
  };
}

function runEventImpact(dataset: InsightsDataset) {
  return eventImpactRule(
    createRuleContext(dataset, withInsightsConfig(), dataset.nowIso ?? NOW_AFTER_MARCH)
  );
}

function marchWithAnomaly(day: string): InsightDailyRow[] {
  return dailyMonth(TARGET_MARCH, (candidate) => (candidate === day ? 2200 : 1000));
}

describe('event_impact with public Zaragoza calendar', () => {
  it('matches a verified completed public event without claiming causality', () => {
    const candidates = runEventImpact(
      makeDataset({
        dailySystem: marchWithAnomaly('2026-03-05'),
        serviceCalendar: { holidays: [], events: [] },
      })
    );

    expect(candidates).toHaveLength(1);
    const candidate = candidates[0]!;
    expect(candidate.type).toBe('event_impact');
    expect(candidate.entityId).toBe('zaragoza');
    expect(candidate.title).toContain('Cincomarzada');
    expect(candidate.summary).toContain('Cincomarzada');
    expect(candidate.summary).toContain('calendario público verificado de Zaragoza');
    expect(candidate.windowLabel).toBe('Cincomarzada (05/03/2026)');
    expect(candidate.interpretation).toContain('no demuestra');
    expect(candidate.methodology).toContain('Calendario público de Zaragoza');
    expect(candidate.methodology).toContain('verificado y finalizado');
    expect(candidate.dedupeKey).toBe('event_impact:2026-03-05');
    expect(candidate.title.toLowerCase()).not.toContain('causó');
  });

  it('does not invent matches for future public events', () => {
    const future = runEventImpact(
      makeDataset({
        targetMonthKey: '2026-10',
        nowIso: NOW_AFTER_MARCH,
        dailySystem: dailyMonth('2026-10', (day) =>
          day === '2026-10-12' ? 2200 : 1000
        ),
        serviceCalendar: { holidays: [], events: [] },
      })
    );
    expect(future).toEqual([]);

    const withoutEvent = runEventImpact(
      makeDataset({
        dailySystem: marchWithAnomaly('2026-03-10'),
        serviceCalendar: { holidays: [], events: [] },
      })
    );
    expect(withoutEvent).toEqual([]);
  });

  it('matches the newly verified 2026 events once they are completed', () => {
    const schoolStart = runEventImpact(
      makeDataset({
        targetMonthKey: '2026-09',
        nowIso: NOW_AFTER_PILAR,
        dailySystem: dailyMonth('2026-09', (day) =>
          day === '2026-09-08' ? 2200 : 1000
        ),
        serviceCalendar: { holidays: [], events: [] },
      })
    )[0]!;
    expect(schoolStart.title).toContain('Inicio del curso escolar');
    expect(schoolStart.windowLabel).toBe('Inicio del curso escolar (08/09/2026)');
    expect(
      resolveInsightEventLink({
        type: schoolStart.type,
        cityId: 'zaragoza',
        windowLabel: schoolStart.windowLabel ?? null,
        generatedAt: NOW_AFTER_PILAR,
      })?.href
    ).toBe('/eventos/2026/inicio-curso-escolar');

    const finalSix = runEventImpact(
      makeDataset({
        targetMonthKey: '2026-04',
        nowIso: NOW_AFTER_PILAR,
        dailySystem: dailyMonth('2026-04', (day) =>
          day === '2026-04-16' ? 2200 : 1000
        ),
        serviceCalendar: { holidays: [], events: [] },
      })
    )[0]!;
    expect(finalSix.title).toContain('Final Six de la Euroliga Femenina');
    expect(
      resolveInsightEventLink({
        type: finalSix.type,
        cityId: 'zaragoza',
        windowLabel: finalSix.windowLabel ?? null,
        generatedAt: NOW_AFTER_PILAR,
      })?.href
    ).toBe('/eventos/2026/final-four-baloncesto');
  });

  it('respects the instance calendar and does not duplicate the same event', () => {
    const dataset = makeDataset({
      dailySystem: marchWithAnomaly('2026-03-05'),
      serviceCalendar: {
        holidays: [],
        events: [
          {
            from: '2026-03-05',
            to: '2026-03-05',
            kind: 'event',
            label: 'Evento local de la instancia',
          },
        ],
      },
    });

    const candidates = runEventImpact(dataset);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]!.title).toContain('Evento local de la instancia');
    expect(candidates[0]!.summary).not.toContain('Cincomarzada');
    expect(candidates[0]!.summary).toContain('calendario configurado');

    const entries = collectEventImpactCalendar({
      cityId: 'zaragoza',
      serviceCalendar: dataset.serviceCalendar,
      nowIso: NOW_AFTER_MARCH,
    });
    const marchFifth = entries.filter((entry) => entry.from === '2026-03-05');
    expect(marchFifth.find((entry) => entry.source === 'instance')?.label).toBe(
      'Evento local de la instancia'
    );

    const duplicatedCalendar = {
      holidays: [],
      events: [
        {
          from: '2026-03-05',
          to: '2026-03-05',
          kind: 'event' as const,
          label: 'Cincomarzada',
        },
      ],
    };
    const deduped = collectEventImpactCalendar({
      cityId: 'zaragoza',
      serviceCalendar: duplicatedCalendar,
      nowIso: NOW_AFTER_MARCH,
    });
    expect(deduped.filter((entry) => entry.from === '2026-03-05')).toHaveLength(1);
    expect(deduped.find((entry) => entry.from === '2026-03-05')?.source).toBe(
      'instance'
    );
  });

  it('isolates the Zaragoza public calendar from other cities', () => {
    const otherCity = runEventImpact(
      makeDataset({
        cityId: 'valencia',
        dailySystem: marchWithAnomaly('2026-03-05'),
        serviceCalendar: { holidays: [], events: [] },
      })
    );
    expect(otherCity).toEqual([]);

    const collected = collectEventImpactCalendar({
      cityId: 'valencia',
      serviceCalendar: { holidays: [], events: [] },
      nowIso: NOW_AFTER_MARCH,
    });
    expect(collected).toEqual([]);

    const withInstanceEvent = runEventImpact(
      makeDataset({
        cityId: 'valencia',
        dailySystem: marchWithAnomaly('2026-03-05'),
        serviceCalendar: {
          holidays: [],
          events: [
            {
              from: '2026-03-05',
              to: '2026-03-05',
              kind: 'event',
              label: 'Falla de la instancia',
            },
          ],
        },
      })
    );
    expect(withInstanceEvent).toHaveLength(1);
    expect(withInstanceEvent[0]!.title).toContain('Falla de la instancia');
  });

  it('links to the event page only when identity and dates match unambiguously', () => {
    const candidate = runEventImpact(
      makeDataset({
        dailySystem: marchWithAnomaly('2026-03-05'),
        serviceCalendar: { holidays: [], events: [] },
      })
    )[0]!;

    const link = resolveInsightEventLink({
      type: candidate.type,
      cityId: 'zaragoza',
      windowLabel: candidate.windowLabel ?? null,
      generatedAt: NOW_AFTER_MARCH,
    });
    expect(link).toMatchObject({
      eventId: '2026-cincomarzada',
      title: 'Cincomarzada',
      year: 2026,
      slug: 'cincomarzada',
      href: '/eventos/2026/cincomarzada',
    });

    expect(
      resolveInsightEventLink({
        type: 'event_impact',
        cityId: 'valencia',
        windowLabel: candidate.windowLabel ?? null,
        generatedAt: NOW_AFTER_MARCH,
      })
    ).toBeNull();

    expect(
      resolveInsightEventLink({
        type: 'unusual_day',
        cityId: 'zaragoza',
        windowLabel: candidate.windowLabel ?? null,
        generatedAt: NOW_AFTER_MARCH,
      })
    ).toBeNull();

    expect(
      resolveInsightEventLink({
        type: 'event_impact',
        cityId: 'zaragoza',
        windowLabel: 'Cincomarzada (06/03/2026)',
        generatedAt: NOW_AFTER_MARCH,
      })
    ).toBeNull();

    expect(
      resolveInsightEventLink({
        type: 'event_impact',
        cityId: 'zaragoza',
        windowLabel: 'Otro acontecimiento (05/03/2026)',
        generatedAt: NOW_AFTER_MARCH,
      })
    ).toBeNull();

    expect(
      resolveInsightEventLink({
        type: 'event_impact',
        cityId: 'zaragoza',
        windowLabel: 'Vacaciones escolares de Semana Santa (30/03/2026–06/04/2026)',
        generatedAt: '2026-04-07T12:00:00.000Z',
      })?.href
    ).toBe('/eventos/2026/vacaciones-escolares-semana-santa');

    expect(
      resolveInsightEventLink({
        type: 'event_impact',
        cityId: 'zaragoza',
        windowLabel: 'Fiestas del Pilar (10/10/2026–18/10/2026)',
        generatedAt: NOW_AFTER_MARCH,
      })
    ).toBeNull();
  });

  it('resolves instance events to the public page when label and dates coincide', () => {
    const dataset = makeDataset({
      targetMonthKey: '2026-10',
      nowIso: NOW_AFTER_PILAR,
      dailySystem: dailyMonth('2026-10', (day) =>
        day === '2026-10-12' ? 2200 : 1000
      ),
      serviceCalendar: {
        holidays: [],
        events: [
          {
            from: '2026-10-10',
            to: '2026-10-18',
            kind: 'event',
            label: 'Fiestas del Pilar',
          },
        ],
      },
    });
    const candidate = runEventImpact(dataset)[0]!;
    expect(candidate.windowLabel).toBe('Fiestas del Pilar (10/10/2026–18/10/2026)');
    expect(
      resolveInsightEventLink({
        type: candidate.type,
        cityId: 'zaragoza',
        windowLabel: candidate.windowLabel ?? null,
        generatedAt: NOW_AFTER_PILAR,
      })?.href
    ).toBe('/eventos/2026/fiestas-del-pilar');
  });

  it('rejects ambiguous public matches and labels with parentheses', () => {
    const cincomarzada = CITY_EVENT_CALENDAR.find(
      (event) => event.id === '2026-cincomarzada'
    )!;
    const duplicate: CityEventDefinition = {
      ...cincomarzada,
      id: '2026-cincomarzada-copia',
      slug: 'cincomarzada-copia',
    };
    expect(
      matchPublicCityEventForWindowLabel('Cincomarzada (05/03/2026)', {
        events: [cincomarzada, duplicate],
        now: NOW_AFTER_MARCH,
      })
    ).toBeNull();

    const sanJorge = matchPublicCityEventForWindowLabel(
      'San Jorge (Día de Aragón) (23/04/2026)',
      { now: NOW_AFTER_PILAR }
    );
    expect(sanJorge?.href).toBe('/eventos/2026/san-jorge');
  });

  it('formats single-day and multi-day window labels consistently', () => {
    expect(
      buildEventImpactWindowLabel({
        label: 'A',
        from: '2026-03-05',
        to: '2026-03-05',
      })
    ).toBe('A (05/03/2026)');
    expect(
      buildEventImpactWindowLabel({
        label: 'B',
        from: '2026-03-05',
        to: '2026-03-07',
      })
    ).toBe('B (05/03/2026–07/03/2026)');
  });
});
