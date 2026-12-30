import { describe, expect, it, vi } from 'vitest';
import { getCityEventBySlug, type CityEvent } from '@/lib/city-events';
import { findDestinationBySlug } from '@/lib/destinations';
import { DEFAULT_ROBOTS } from '@/lib/seo-head';

vi.mock('@/server-functions/destinations', () => ({
  getDestinationsIndexData: vi.fn(),
  getDestinationDetailData: vi.fn(),
}));

vi.mock('@/server-functions/events', () => ({
  getCityEventsIndexData: vi.fn(),
  getCityEventYearData: vi.fn(),
  getCityEventDetailData: vi.fn(),
}));

import { Route as DestinationsIndexRoute } from '@/app/destinos/index';
import { Route as DestinationDetailRoute } from '@/app/destinos/$slug';
import { Route as EventsIndexRoute } from '@/app/eventos/index';
import { Route as EventYearRoute } from '@/app/eventos.$year';
import { Route as EventDetailRoute } from '@/app/eventos.$year.$slug';

const NOW = '2026-12-30T12:00:00.000Z';

type SeoHead = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};
type HeadFn = (context: unknown) => SeoHead | Promise<SeoHead>;

const headOf = (route: unknown): HeadFn => (route as { options: { head: HeadFn } }).options.head;

function robotsOf(head: SeoHead): string | undefined {
  return head.meta.find((entry) => entry.name === 'robots')?.content;
}

function eventBySlug(year: number, slug: string): CityEvent {
  const event = getCityEventBySlug(year, slug, NOW);
  if (!event) throw new Error(`missing event ${year}/${slug}`);
  return event;
}

describe('destinations robots coherence', () => {
  const destination = findDestinationBySlug('plaza-del-pilar')!;

  it('indexes the hub and detail from editorial content even without live station data', async () => {
    const indexHead = await headOf(DestinationsIndexRoute)({
      loaderData: { items: [{ destination }] },
    });
    expect(robotsOf(indexHead)).toBe(DEFAULT_ROBOTS);

    const detailHead = await headOf(DestinationDetailRoute)({
      params: { slug: destination.slug },
      loaderData: { destination, dataState: 'error' },
    });
    expect(robotsOf(detailHead)).toBe(DEFAULT_ROBOTS);
  });

  it('noindexes the hub when it has loaderData but no indexable destination', async () => {
    const emptyHubHead = await headOf(DestinationsIndexRoute)({
      loaderData: { items: [] },
    });
    expect(robotsOf(emptyHubHead)).toBe('noindex, follow');

    const malformed = { ...destination, description: '' };
    const malformedDetailHead = await headOf(DestinationDetailRoute)({
      params: { slug: destination.slug },
      loaderData: { destination: malformed, dataState: 'ok' },
    });
    expect(robotsOf(malformedDetailHead)).toBe('noindex, follow');
  });
});

describe('events robots coherence', () => {
  const completed = eventBySlug(2026, 'cincomarzada');
  const pendingCompleted: CityEvent = {
    ...completed,
    id: '2026-synthetic-pending',
    slug: 'synthetic-pending',
    verification: 'pending',
    source: { ...completed.source, verification: 'pending' },
  };
  const future = eventBySlug(2027, 'ano-nuevo');

  it('indexes completed verified events and their year/hub', async () => {
    const hubHead = await headOf(EventsIndexRoute)({
      loaderData: {
        hasCalendar: true,
        years: [{ events: [completed, future] }],
      },
    });
    expect(robotsOf(hubHead)).toBe(DEFAULT_ROBOTS);

    const yearHead = await headOf(EventYearRoute)({
      params: { year: '2026' },
      matches: [],
      loaderData: { hasCalendar: true, year: 2026, events: [completed, pendingCompleted] },
    });
    expect(robotsOf(yearHead)).toBe(DEFAULT_ROBOTS);

    const detailHead = await headOf(EventDetailRoute)({
      params: { year: String(completed.year), slug: completed.slug },
      loaderData: { event: completed },
    });
    expect(robotsOf(detailHead)).toBe(DEFAULT_ROBOTS);
  });

  it('keeps future, pending, cancelled and incomplete events noindexed', async () => {
    const futureDetailHead = await headOf(EventDetailRoute)({
      params: { year: String(future.year), slug: future.slug },
      loaderData: { event: future },
    });
    expect(robotsOf(futureDetailHead)).toBe('noindex, follow');

    const pendingDetailHead = await headOf(EventDetailRoute)({
      params: { year: String(pendingCompleted.year), slug: pendingCompleted.slug },
      loaderData: { event: pendingCompleted },
    });
    expect(robotsOf(pendingDetailHead)).toBe('noindex, follow');

    const cancelled = { ...completed, status: 'cancelled' as const };
    const cancelledHead = await headOf(EventDetailRoute)({
      params: { year: String(completed.year), slug: completed.slug },
      loaderData: { event: cancelled },
    });
    expect(robotsOf(cancelledHead)).toBe('noindex, follow');

    const incomplete = { ...completed, description: '' };
    const incompleteHead = await headOf(EventDetailRoute)({
      params: { year: String(completed.year), slug: completed.slug },
      loaderData: { event: incomplete },
    });
    expect(robotsOf(incompleteHead)).toBe('noindex, follow');
  });

  it('noindexes year and hub pages without any indexable event', async () => {
    const futureYearHead = await headOf(EventYearRoute)({
      params: { year: '2027' },
      matches: [],
      loaderData: { hasCalendar: true, year: 2027, events: [future] },
    });
    expect(robotsOf(futureYearHead)).toBe('noindex, follow');

    const emptyYearHead = await headOf(EventYearRoute)({
      params: { year: '2027' },
      matches: [],
      loaderData: { hasCalendar: false, year: null, events: [] },
    });
    expect(robotsOf(emptyYearHead)).toBe('noindex, follow');

    const futureOnlyHubHead = await headOf(EventsIndexRoute)({
      loaderData: {
        hasCalendar: true,
        years: [{ events: [future] }],
      },
    });
    expect(robotsOf(futureOnlyHubHead)).toBe('noindex, follow');

    const emptyHubHead = await headOf(EventsIndexRoute)({
      loaderData: { hasCalendar: false, years: [] },
    });
    expect(robotsOf(emptyHubHead)).toBe('noindex, follow');
    expect(robotsOf(await headOf(EventsIndexRoute)({ loaderData: undefined }))).toBe(
      'noindex, follow',
    );
  });
});
