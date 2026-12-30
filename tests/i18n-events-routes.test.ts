import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@tanstack/react-router';
import { getCityEventBySlug, getCityEventPath, getCityEventYearPath } from '@/lib/city-events';
import { localizePathname } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { growthOgPath } from '@/lib/growth-og';
import { DEFAULT_ROBOTS } from '@/lib/seo-head';
import { getSiteUrl } from '@/lib/site';

const getCityEventsIndexDataMock = vi.hoisted(() => vi.fn());
const getCityEventYearDataMock = vi.hoisted(() => vi.fn());
const getCityEventDetailDataMock = vi.hoisted(() => vi.fn());

vi.mock('@/server-functions/events', () => ({
  getCityEventsIndexData: getCityEventsIndexDataMock,
  getCityEventYearData: getCityEventYearDataMock,
  getCityEventDetailData: getCityEventDetailDataMock,
}));

import { Route as EventsIndexRoute } from '@/app/eventos/index';
import { Route as EventYearRoute } from '@/app/eventos.$year';
import { Route as EventDetailRoute } from '@/app/eventos.$year.$slug';

type Head = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};

const loaderOf = (route: unknown) =>
  (route as { options: { loader: (context: unknown) => Promise<unknown> } }).options.loader;
const headOf = (route: unknown) =>
  (route as { options: { head: (context: unknown) => Head } }).options.head;

const NOW = '2026-12-30T12:00:00.000Z';

function eventBySlug(year: number, slug: string) {
  const event = getCityEventBySlug(year, slug, NOW);
  if (!event) throw new Error(`missing event ${year}/${slug}`);
  return event;
}

async function thrownBy(task: Promise<unknown>): Promise<unknown> {
  return task.then(
    () => null,
    (error: unknown) => error,
  );
}

function robotsOf(head: Head): string | undefined {
  return head.meta.find((entry) => entry.name === 'robots')?.content;
}

function canonicalOf(head: Head): string | undefined {
  return head.links.find((link) => link.rel === 'canonical')?.href;
}

beforeEach(() => {
  getCityEventsIndexDataMock.mockReset();
  getCityEventYearDataMock.mockReset();
  getCityEventDetailDataMock.mockReset();
});

describe('events route loaders: locale, canonical redirects and 404', () => {
  it('passes the route locale to the index, year and detail server loaders', async () => {
    getCityEventsIndexDataMock.mockResolvedValue({ hasCalendar: true, years: [] });
    getCityEventYearDataMock.mockResolvedValue({ hasCalendar: true, year: 2026, events: [] });
    const event = eventBySlug(2026, 'cincomarzada');
    getCityEventDetailDataMock.mockResolvedValue({ event });

    await loaderOf(EventsIndexRoute)({ context: { locale: 'en' } });
    expect(getCityEventsIndexDataMock).toHaveBeenLastCalledWith({ data: { locale: 'en' } });
    await loaderOf(EventsIndexRoute)({});
    expect(getCityEventsIndexDataMock).toHaveBeenLastCalledWith({ data: { locale: 'es' } });

    await loaderOf(EventYearRoute)({ params: { year: '2026' }, context: { locale: 'en' } });
    expect(getCityEventYearDataMock).toHaveBeenLastCalledWith({
      data: { year: 2026, locale: 'en' },
    });
    await loaderOf(EventYearRoute)({ params: { year: '2026' } });
    expect(getCityEventYearDataMock).toHaveBeenLastCalledWith({
      data: { year: 2026, locale: 'es' },
    });

    await loaderOf(EventDetailRoute)({
      params: { year: '2026', slug: 'cincomarzada' },
      context: { locale: 'en' },
    });
    expect(getCityEventDetailDataMock).toHaveBeenLastCalledWith({
      data: { year: 2026, slug: 'cincomarzada', locale: 'en' },
    });
    await loaderOf(EventDetailRoute)({
      params: { year: '2026', slug: 'cincomarzada' },
    });
    expect(getCityEventDetailDataMock).toHaveBeenLastCalledWith({
      data: { year: 2026, slug: 'cincomarzada', locale: 'es' },
    });
  });

  it('redirects non-canonical years and slugs with 308 and localized paths', async () => {
    const yearRedirect = await thrownBy(
      loaderOf(EventYearRoute)({
        params: { year: '02026' },
        context: { locale: 'en' },
      }),
    );
    expect(isRedirect(yearRedirect)).toBe(true);
    expect((yearRedirect as { options: { href: string; statusCode: number } }).options).toMatchObject({
      href: localizePathname(getCityEventYearPath(2026), 'en'),
      statusCode: 308,
    });
    expect(getCityEventYearDataMock).not.toHaveBeenCalled();

    const event = eventBySlug(2026, 'cincomarzada');
    getCityEventDetailDataMock.mockResolvedValue({ event });
    const slugRedirect = await thrownBy(
      loaderOf(EventDetailRoute)({
        params: { year: '2026', slug: 'Cincomarzada' },
        context: { locale: 'en' },
      }),
    );
    expect(isRedirect(slugRedirect)).toBe(true);
    expect(
      (slugRedirect as { options: { href: string; statusCode: number } }).options,
    ).toMatchObject({
      href: localizePathname(getCityEventPath(2026, 'cincomarzada'), 'en'),
      statusCode: 308,
    });
  });

  it('rejects malformed event params with a real notFound before calling the loader', async () => {
    for (const params of [
      { year: 'abcd', slug: 'cincomarzada' },
      { year: '2026', slug: '../cincomarzada' },
      { year: '2026', slug: '' },
    ]) {
      const thrown = await thrownBy(
        loaderOf(EventDetailRoute)({ params, context: { locale: 'en' } }),
      );
      expect(thrown, JSON.stringify(params)).toMatchObject({ isNotFound: true });
    }
    expect(getCityEventDetailDataMock).not.toHaveBeenCalled();
  });
});

describe('events route head metadata in English', () => {
  const completed = eventBySlug(2026, 'cincomarzada');
  const future = eventBySlug(2027, 'ano-nuevo');

  it('localizes the index head, canonical, OG locale and robots', () => {
    const en = headOf(EventsIndexRoute)({
      loaderData: { hasCalendar: true, years: [{ year: 2026, events: [completed] }] },
      match: { context: { locale: 'en' } },
    });
    expect(en.meta).toContainEqual({
      title: 'Events and public holiday calendar in Zaragoza | BiciDashboard',
    });
    expect(en.meta).toContainEqual({
      name: 'description',
      content:
        'Public calendar of public holidays, festivals and events in Zaragoza with dates, sources and context to interpret the activity of bici pública.',
    });
    expect(en.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(en.meta).toContainEqual({ property: 'og:url', content: localizedUrl('/eventos', 'en') });
    expect(canonicalOf(en)).toBe(localizedUrl('/eventos', 'en'));
    expect(robotsOf(en)).toBe(DEFAULT_ROBOTS);

    const es = headOf(EventsIndexRoute)({
      loaderData: { hasCalendar: true, years: [{ year: 2026, events: [completed] }] },
    });
    expect(es.meta).toContainEqual({
      title: 'Calendario de eventos y festivos en Zaragoza | BiciDashboard',
    });
    expect(es.meta).toContainEqual({ property: 'og:locale', content: 'es_ES' });
  });

  it('localizes the year head for published and empty years and applies noindex', () => {
    const en = headOf(EventYearRoute)({
      params: { year: '2026' },
      matches: [],
      loaderData: { hasCalendar: true, year: 2026, events: [completed] },
      match: { context: { locale: 'en' } },
    });
    expect(en.meta).toContainEqual({
      title: 'Events and public holidays in Zaragoza in 2026 | BiciDashboard',
    });
    expect(en.meta).toContainEqual({
      name: 'description',
      content:
        'Calendar for 2026 in Zaragoza: public holidays, festivals, holidays and events with source and verification status to contextualise bici pública.',
    });
    expect(en.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(canonicalOf(en)).toBe(localizedUrl('/eventos/2026', 'en'));
    expect(robotsOf(en)).toBe(DEFAULT_ROBOTS);

    const empty = headOf(EventYearRoute)({
      params: { year: '2027' },
      matches: [],
      loaderData: { hasCalendar: true, year: 2027, events: [future] },
      match: { context: { locale: 'en' } },
    });
    expect(empty.meta).toContainEqual({
      title: 'Events and public holidays in Zaragoza in 2027 | BiciDashboard',
    });
    expect(robotsOf(empty)).toBe('noindex, follow');

    const missing = headOf(EventYearRoute)({
      params: { year: '1999' },
      matches: [],
      loaderData: { hasCalendar: false, year: null, events: [] },
      match: { context: { locale: 'en' } },
    });
    expect(missing.meta).toContainEqual({
      title: 'No calendar published for 1999 | BiciDashboard',
    });
    expect(missing.meta).toContainEqual({
      name: 'description',
      content:
        'There is no events calendar published for the year 1999 in Zaragoza. Check the available years or return to the events index.',
    });
    expect(robotsOf(missing)).toBe('noindex, follow');

    const es = headOf(EventYearRoute)({
      params: { year: '2026' },
      matches: [],
      loaderData: { hasCalendar: true, year: 2026, events: [completed] },
    });
    expect(es.meta).toContainEqual({
      title: 'Eventos y festivos en Zaragoza en 2026 | BiciDashboard',
    });
  });

  it('localizes the detail head, keeps verification/status noindex and uses the dynamic OG card', () => {
    const completedHead = headOf(EventDetailRoute)({
      params: { year: '2026', slug: 'cincomarzada' },
      loaderData: { event: completed },
      match: { context: { locale: 'en' } },
    });
    expect(completedHead.meta).toContainEqual({
      title: 'Cincomarzada in Zaragoza (5 March 2026) | BiciDashboard',
    });
    expect(completedHead.meta).toContainEqual({
      name: 'description',
      content:
        'Popular festival and local public holiday in Zaragoza. Context, source and descriptive comparison of the activity of bici pública in Zaragoza.',
    });
    expect(completedHead.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(completedHead.meta).toContainEqual({
      property: 'og:image',
      content: `${getSiteUrl()}${growthOgPath('event', '2026/cincomarzada', 'en')}`,
    });
    expect(canonicalOf(completedHead)).toBe(
      localizedUrl('/eventos/2026/cincomarzada', 'en'),
    );
    expect(robotsOf(completedHead)).toBe(DEFAULT_ROBOTS);

    const futureHead = headOf(EventDetailRoute)({
      params: { year: '2027', slug: 'ano-nuevo' },
      loaderData: { event: future },
      match: { context: { locale: 'en' } },
    });
    expect(futureHead.meta).toContainEqual({
      title: "New Year's Day in Zaragoza (1 January 2027) | BiciDashboard",
    });
    expect(futureHead.meta).toContainEqual({
      name: 'description',
      content:
        "National public holiday. Context, source and descriptive comparison of the activity of bici pública in Zaragoza.",
    });
    expect(robotsOf(futureHead)).toBe('noindex, follow');

    const pending = { ...completed, verification: 'pending' as const };
    const pendingHead = headOf(EventDetailRoute)({
      params: { year: '2026', slug: 'cincomarzada' },
      loaderData: { event: pending },
      match: { context: { locale: 'en' } },
    });
    expect(robotsOf(pendingHead)).toBe('noindex, follow');

    const cancelled = { ...completed, status: 'cancelled' as const };
    const cancelledHead = headOf(EventDetailRoute)({
      params: { year: '2026', slug: 'cincomarzada' },
      loaderData: { event: cancelled },
      match: { context: { locale: 'en' } },
    });
    expect(robotsOf(cancelledHead)).toBe('noindex, follow');
  });

  it('localizes the not-found detail head and keeps it noindex', () => {
    const head = headOf(EventDetailRoute)({
      params: { year: '2026', slug: 'no-existe' },
      match: { context: { locale: 'en' } },
    });
    expect(head.meta).toContainEqual({ title: 'Event not found | BiciDashboard' });
    expect(head.meta).toContainEqual({
      name: 'description',
      content:
        'We could not find this event in the Zaragoza calendar. Check the published events and their sources.',
    });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(robotsOf(head)).toBe('noindex, follow');
  });
});
