import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const { getExploreLoaderDataMock } = vi.hoisted(() => ({
  getExploreLoaderDataMock: vi.fn(),
}));

vi.mock('@/server-functions/explorar', () => ({
  getExploreLoaderData: getExploreLoaderDataMock,
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => ({ pathname: '/explorar' }),
  };
});

vi.mock('@/components/layout/page-shell', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-page-shell': 'true' }, children),
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/app/_components/SiteBreadcrumbs', () => ({
  SiteBreadcrumbs: ({ items }: { items: Array<{ label: string; href?: string | null }> }) =>
    React.createElement(
      'nav',
      { 'data-breadcrumbs': 'true' },
      items.map((item) => React.createElement('span', { key: item.label }, item.label)),
    ),
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href?: string }) =>
    React.createElement('a', { href }, children),
}));

vi.mock('@/lib/route-error-reporting', () => ({
  RouteErrorReporter: () => null,
}));

import { Route as ExploreRoute, ExplorePageContent } from '@/app/explorar';
import { exploreMessages, translateExplore } from '@/lib/i18n/explore';
import { EXPLORE_TRANSLATED_ROUTE_PATTERNS } from '@/lib/i18n/explore-routes';
import { localizeGrowthPublicPath } from '@/lib/i18n/compare-routes';
import {
  isTranslatedPath,
  localizePathname,
  type Locale,
} from '@/lib/i18n/locales';
import { getSiteUrl } from '@/lib/site';

type Head = {
  title: string;
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};
type HeadFn = (context: unknown) => Head;
const headOf = (route: unknown): HeadFn =>
  (route as { options: { head: HeadFn } }).options.head;
const loaderOf = (route: unknown) =>
  (route as { options: { loader: (ctx: unknown) => Promise<unknown> } }).options.loader;

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

describe('explore dictionary', () => {
  it('keeps English keys and placeholders aligned with Spanish', () => {
    const es = exploreMessages.es as Record<string, string>;
    const en = exploreMessages.en as Record<string, string>;
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('falls back to Spanish and interpolates params', () => {
    const en = exploreMessages.en as Record<string, string>;
    const original = en['explore.seo.title'];
    delete en['explore.seo.title'];
    try {
      expect(translateExplore('en', 'explore.seo.title')).toBe(
        translateExplore('es', 'explore.seo.title'),
      );
    } finally {
      en['explore.seo.title'] = original;
    }
    expect(translateExplore('en', 'explore.hero.latestMonth', { month: 'November 2026' })).toBe(
      ' Latest monthly report available: November 2026.',
    );
  });
});

describe('explore English route patterns and metadata', () => {
  it('exposes the /explorar pattern and localizes only that path until activation', () => {
    expect(EXPLORE_TRANSLATED_ROUTE_PATTERNS.some((pattern) => pattern.test('/explorar'))).toBe(true);
    expect(EXPLORE_TRANSLATED_ROUTE_PATTERNS.some((pattern) => pattern.test('/explorar/extra'))).toBe(false);
    expect(localizeGrowthPublicPath('/explorar?q=plaza', 'en')).toBe('/en/explorar?q=plaza');
    expect(localizeGrowthPublicPath('/en/explorar?q=plaza', 'en')).toBe('/en/explorar?q=plaza');
    expect(localizeGrowthPublicPath('/dashboard', 'en')).toBe('/dashboard');
    expect(localizeGrowthPublicPath('/explorar', 'es')).toBe('/explorar');
    if (!isTranslatedPath('/explorar')) {
      expect(localizePathname('/explorar', 'en')).toBe('/explorar');
    }
  });

  it('builds English head metadata with canonical and hreflang for /explorar', () => {
    const head = headOf(ExploreRoute)({ match: { context: { locale: 'en' } } });
    expect(head.title).toContain('Explore');
    expect(head.title).toContain('data');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(head.meta).toContainEqual({ property: 'og:locale:alternate', content: 'es_ES' });
    expect(head.meta).toContainEqual({
      property: 'og:url',
      content: `${getSiteUrl()}/en/explorar`,
    });
    expect(head.links.find((link) => link.rel === 'canonical')).toEqual({
      rel: 'canonical',
      href: `${getSiteUrl()}/en/explorar`,
    });
    expect(head.links.some((link) => link.hreflang === 'en' && link.href.endsWith('/en/explorar'))).toBe(
      true,
    );
    expect(head.links.some((link) => link.hreflang === 'es' && link.href.endsWith('/explorar'))).toBe(
      true,
    );
  });

  it('keeps the Spanish head canonical and noindex', () => {
    const head = headOf(ExploreRoute)({ match: { context: { locale: 'es' } } });
    expect(head.title).toContain('Explorar datos de');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'es_ES' });
    expect(head.links.find((link) => link.rel === 'canonical')?.href).toBe(
      `${getSiteUrl()}/explorar`,
    );
  });

  it('forwards the route locale to the server loader and defaults to Spanish', async () => {
    getExploreLoaderDataMock.mockResolvedValue({});
    await loaderOf(ExploreRoute)({
      deps: { q: 'plaza' },
      context: { locale: 'en' as Locale },
    });
    expect(getExploreLoaderDataMock).toHaveBeenLastCalledWith({
      data: { q: 'plaza', locale: 'en' },
    });
    await loaderOf(ExploreRoute)({ deps: {} });
    expect(getExploreLoaderDataMock).toHaveBeenLastCalledWith({
      data: { q: undefined, locale: 'es' },
    });
  });
});

describe('explore page SSR in English', () => {
  it('renders English copy, localized links and search results', () => {
    const markup = renderToStaticMarkup(
      React.createElement(ExplorePageContent, {
        locale: 'en',
        breadcrumbs: [
          { label: 'Home', href: '/' },
          { label: 'Explore', href: '/en/explorar' },
        ],
        latestMonth: '2026-11',
        searchQuery: 'plaza',
        sections: [
          {
            id: 'analysis',
            title: 'Analysis and discovery',
            description: 'Blocks to read time patterns.',
            items: [
              {
                id: 'compare',
                title: 'Comparator',
                eyebrow: 'Benchmarking',
                description: 'Compare stations and contexts.',
                href: '/en/comparar',
                destinationLabel: 'Public page',
              },
            ],
          },
        ],
        searchResults: {
          query: 'plaza',
          normalizedQuery: 'plaza',
          totalMatches: 1,
          groups: [
            {
              id: 'destinations',
              title: 'Destinations',
              emptyLabel: 'No destinations match this search.',
              results: [
                {
                  id: 'destination:plaza-del-pilar',
                  group: 'destinations',
                  title: 'Plaza del Pilar',
                  description: 'Central square',
                  href: '/en/destinos/plaza-del-pilar',
                  badge: 'Destination',
                  keywords: [],
                  score: 10,
                },
              ],
            },
          ],
        },
      }),
    );

    expect(markup).toContain('Tools hub');
    expect(markup).toContain('Explore bici pública Zaragoza data');
    expect(markup).toContain('Latest monthly report available: November 2026.');
    expect(markup).toContain('Results for “plaza”');
    expect(markup).toContain('Analysis and discovery');
    expect(markup).toContain('href="/en/comparar"');
    expect(markup).toContain('href="/en/destinos/plaza-del-pilar"');
    expect(markup).not.toContain('Hub de herramientas');
    expect(markup).not.toContain('Explorar datos de');
    expect(markup).not.toContain('Último informe mensual');
  });

  it('renders the no-results message in English', () => {
    const markup = renderToStaticMarkup(
      React.createElement(ExplorePageContent, {
        locale: 'en',
        breadcrumbs: [
          { label: 'Home', href: '/' },
          { label: 'Explore', href: '/en/explorar' },
        ],
        latestMonth: null,
        searchQuery: 'zzz',
        sections: [],
        searchResults: {
          query: 'zzz',
          normalizedQuery: 'zzz',
          totalMatches: 0,
          groups: [],
        },
      }),
    );
    expect(markup).toContain('No results for this search.');
    expect(markup).not.toContain('No hay resultados para esta búsqueda');
  });
});
