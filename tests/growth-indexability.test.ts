import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCityEventBySlug,
  getCityEvents,
  isCityEventIndexable,
  type CityEvent,
} from '@/lib/city-events';
import { DESTINATIONS, type Destination } from '@/lib/destinations';
import {
  GROWTH_INDEXABILITY_CRITERIA,
  getIndexableCityEventYears,
  getIndexableCityEvents,
  getIndexableDestinations,
  hasSufficientCityEventEditorialContent,
  hasSufficientDestinationEditorialContent,
  isCityEventPubliclyIndexable,
  isCityEventYearIndexable,
  isCityEventsHubIndexable,
  isDestinationIndexable,
  isDestinationsHubIndexable,
} from '@/lib/growth-indexability';

const NOW = '2026-12-30T12:00:00.000Z';

function completedVerifiedEvent(): CityEvent {
  const event = getCityEventBySlug('2026', 'cincomarzada', NOW);
  if (!event) throw new Error('missing cincomarzada fixture');
  return event;
}

function pendingCompletedEvent(): CityEvent {
  const base = completedVerifiedEvent();
  return {
    ...base,
    id: '2026-synthetic-pending',
    slug: 'synthetic-pending',
    verification: 'pending',
    source: { ...base.source, verification: 'pending' },
  };
}

function futureVerifiedEvent(): CityEvent {
  const event = getCityEventBySlug('2027', 'ano-nuevo', NOW);
  if (!event) throw new Error('missing future event fixture');
  return event;
}

async function importAsCity<T>(city: string, loader: () => Promise<T>): Promise<T> {
  vi.stubEnv('CITY', city);
  vi.resetModules();
  return loader();
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('CITY', 'zaragoza');
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('destination editorial indexability', () => {
  it('accepts the published pilot catalog without depending on live station data', () => {
    expect(GROWTH_INDEXABILITY_CRITERIA.destination.minDescriptionLength).toBeGreaterThan(0);
    expect(getIndexableDestinations()).toHaveLength(5);
    expect(getIndexableDestinations().map((destination) => destination.slug)).toEqual(
      DESTINATIONS.map((destination) => destination.slug),
    );
    expect(DESTINATIONS.every((destination) => hasSufficientDestinationEditorialContent(destination))).toBe(
      true,
    );
    expect(DESTINATIONS.every((destination) => isDestinationIndexable(destination))).toBe(true);
    expect(isDestinationsHubIndexable()).toBe(true);
  });

  it('rejects destinations with missing editorial content, invalid location or unpublished state', () => {
    const base = DESTINATIONS[0]!;
    const unpublished: Destination = { ...base, published: false };
    expect(hasSufficientDestinationEditorialContent(unpublished)).toBe(true);
    expect(isDestinationIndexable(unpublished)).toBe(false);

    const cases: Array<[string, Destination | null]> = [
      ['null', null],
      ['empty name', { ...base, name: '   ' }],
      ['short description', { ...base, description: 'Cerca de la estación.' }],
      ['missing source note', { ...base, sourceNote: '' }],
      ['missing category label', { ...base, categoryLabel: '' }],
      ['nan latitude', { ...base, lat: Number.NaN }],
      ['out of range longitude', { ...base, lon: 181 }],
      ['non-positive radius', { ...base, searchRadius: 0 }],
    ];

    for (const [label, destination] of cases) {
      expect(hasSufficientDestinationEditorialContent(destination), label).toBe(false);
      expect(isDestinationIndexable(destination), label).toBe(false);
    }

    expect(isDestinationsHubIndexable([{ ...base, description: '' }])).toBe(false);
    expect(isDestinationsHubIndexable([unpublished])).toBe(false);
    expect(isDestinationsHubIndexable([])).toBe(false);
  });
});

describe('city event editorial indexability', () => {
  it('reuses date/verification rules and accepts completed verified events with editorial source', () => {
    expect(GROWTH_INDEXABILITY_CRITERIA.cityEvent.minDescriptionLength).toBeGreaterThan(0);
    const event = completedVerifiedEvent();
    expect(isCityEventIndexable(event)).toBe(true);
    expect(hasSufficientCityEventEditorialContent(event)).toBe(true);
    expect(isCityEventPubliclyIndexable(event)).toBe(true);
  });

  it('keeps future, pending and cancelled events out even with complete editorial copy', () => {
    const future = futureVerifiedEvent();
    expect(isCityEventIndexable(future)).toBe(false);
    expect(hasSufficientCityEventEditorialContent(future)).toBe(true);
    expect(isCityEventPubliclyIndexable(future)).toBe(false);

    const pending = pendingCompletedEvent();
    expect(pending.status).toBe('completed');
    expect(pending.verification).toBe('pending');
    expect(isCityEventIndexable(pending)).toBe(false);
    expect(isCityEventPubliclyIndexable(pending)).toBe(false);

    const cancelled: CityEvent = { ...completedVerifiedEvent(), status: 'cancelled' };
    expect(isCityEventPubliclyIndexable(cancelled)).toBe(false);
  });

  it('rejects events with incomplete editorial fields or invalid source/dates', () => {
    const base = completedVerifiedEvent();
    const cases: Array<[string, CityEvent]> = [
      ['missing title', { ...base, title: '  ' }],
      ['short summary', { ...base, summary: 'Festivo.' }],
      ['short description', { ...base, description: 'Festivo local.' }],
      ['invalid category', { ...base, category: 'otra' as CityEvent['category'] }],
      ['invalid date', { ...base, from: '2026-02-31' }],
      ['reversed range', { ...base, from: '2026-03-10', to: '2026-03-05' }],
      ['empty source label', { ...base, source: { ...base.source, label: '' } }],
      [
        'unsafe source url',
        { ...base, source: { ...base.source, url: 'javascript:alert(1)' } },
      ],
      ['missing source verification date', { ...base, sourceVerifiedAt: null }],
    ];

    for (const [label, event] of cases) {
      expect(hasSufficientCityEventEditorialContent(event), label).toBe(false);
      expect(isCityEventPubliclyIndexable(event), label).toBe(false);
    }
  });

  it('derives indexable events, years and hubs from the same editorial criteria', () => {
    const allEvents = getCityEvents({ now: NOW });
    const indexable = getIndexableCityEvents(allEvents);

    expect(indexable.map((event) => event.slug)).toContain('cincomarzada');
    expect(indexable.map((event) => event.slug)).toContain('fiestas-del-pilar');
    expect(indexable.every((event) => event.status === 'completed')).toBe(true);
    expect(indexable.every((event) => event.verification === 'verified')).toBe(true);
    expect(indexable.some((event) => event.year === 2027)).toBe(false);
    expect(indexable.map((event) => event.slug)).toContain('inicio-curso-escolar');
    expect(indexable.map((event) => event.slug)).toContain('final-four-baloncesto');

    expect(getIndexableCityEventYears(allEvents)).toEqual([2026]);
    expect(isCityEventYearIndexable(2026, allEvents)).toBe(true);
    expect(isCityEventYearIndexable('2027', allEvents)).toBe(false);
    expect(isCityEventYearIndexable('no-es-un-ano', allEvents)).toBe(false);
    expect(isCityEventsHubIndexable(allEvents)).toBe(true);
    expect(isCityEventsHubIndexable(allEvents, { hasCalendar: false })).toBe(false);
    expect(isCityEventsHubIndexable([futureVerifiedEvent()])).toBe(false);
    expect(isCityEventsHubIndexable([])).toBe(false);
  });
});

describe('growth indexability city isolation', () => {
  it('never indexes growth destinations or events outside Zaragoza', async () => {
    const madrid = await importAsCity('madrid', async () => {
      const indexability = await import('@/lib/growth-indexability');
      const destinations = await import('@/lib/destinations');
      const cityEvents = await import('@/lib/city-events');
      return { indexability, destinations, cityEvents };
    });

    const destination = madrid.destinations.DESTINATIONS[0]!;
    expect(madrid.indexability.isDestinationIndexable(destination)).toBe(false);
    expect(madrid.indexability.getIndexableDestinations(madrid.destinations.DESTINATIONS)).toEqual(
      [],
    );
    expect(madrid.indexability.isDestinationsHubIndexable(madrid.destinations.DESTINATIONS)).toBe(
      false,
    );

    const events = madrid.cityEvents.getCityEvents({ now: NOW });
    expect(madrid.indexability.getIndexableCityEvents(events)).toEqual([]);
    expect(madrid.indexability.getIndexableCityEventYears(events)).toEqual([]);
    expect(madrid.indexability.isCityEventYearIndexable(2026, events)).toBe(false);
    expect(madrid.indexability.isCityEventsHubIndexable(events)).toBe(false);
  });
});
