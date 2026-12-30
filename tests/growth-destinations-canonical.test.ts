import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@tanstack/react-router';
import { findDestinationBySlug, destinationPath, destinationsPath } from '@/lib/destinations';
import { growthOgPath } from '@/lib/growth-og';
import { buildLocaleAlternates, localizedUrl } from '@/lib/i18n/seo';
import { getDefaultSocialImagePath, getSiteUrl } from '@/lib/site';

const getDestinationsIndexDataMock = vi.hoisted(() => vi.fn());
const getDestinationDetailDataMock = vi.hoisted(() => vi.fn());

vi.mock('@/server-functions/destinations', () => ({
  getDestinationsIndexData: getDestinationsIndexDataMock,
  getDestinationDetailData: getDestinationDetailDataMock,
}));

import { Route as DestinationsIndexRoute } from '@/app/destinos/index';
import { Route as DestinationDetailRoute } from '@/app/destinos/$slug';

type Head = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};

const loaderOf = (route: unknown) =>
  (route as { options: { loader: (context: unknown) => Promise<unknown> } }).options.loader;
const headOf = (route: unknown) =>
  (route as { options: { head: (context: unknown) => Head } }).options.head;

async function thrownBy(task: Promise<unknown>): Promise<unknown> {
  return task.then(
    () => null,
    (error: unknown) => error,
  );
}

beforeEach(() => {
  getDestinationsIndexDataMock.mockReset();
  getDestinationDetailDataMock.mockReset();
});

describe('destinations loaders: locale, canonical redirects and strict 404', () => {
  it('reads the locale from the route context for the index and detail loaders', async () => {
    getDestinationsIndexDataMock.mockResolvedValue({ items: [] });
    const pilar = findDestinationBySlug('plaza-del-pilar')!;
    getDestinationDetailDataMock.mockResolvedValue({
      destination: pilar,
      dataState: 'ok',
    });

    await loaderOf(DestinationsIndexRoute)({ context: { locale: 'en' } });
    expect(getDestinationsIndexDataMock).toHaveBeenLastCalledWith({
      data: { locale: 'en' },
    });

    await loaderOf(DestinationsIndexRoute)({});
    expect(getDestinationsIndexDataMock).toHaveBeenLastCalledWith({
      data: { locale: 'es' },
    });

    await loaderOf(DestinationDetailRoute)({
      params: { slug: 'plaza-del-pilar' },
      context: { locale: 'en' },
    });
    expect(getDestinationDetailDataMock).toHaveBeenLastCalledWith({
      data: { slug: 'plaza-del-pilar', locale: 'en' },
    });

    await loaderOf(DestinationDetailRoute)({
      params: { slug: 'plaza-del-pilar' },
    });
    expect(getDestinationDetailDataMock).toHaveBeenLastCalledWith({
      data: { slug: 'plaza-del-pilar', locale: 'es' },
    });
  });

  it('redirects non-canonical but resolvable slugs with 308 to the normalized encoded path', async () => {
    for (const [input, canonical] of [
      ['Plaza del Pilar', 'plaza-del-pilar'],
      ['PLAZA-DEL-PILAR', 'plaza-del-pilar'],
      ['plaza--del--pilar', 'plaza-del-pilar'],
      ['estación-delicias', 'estacion-delicias'],
    ] as const) {
      const thrown = await thrownBy(
        loaderOf(DestinationDetailRoute)({
          params: { slug: input },
          context: { locale: 'es' },
        }),
      );
      expect(isRedirect(thrown), input).toBe(true);
      expect((thrown as { options: { href: string; statusCode: number } }).options).toMatchObject({
        href: destinationPath(canonical),
        statusCode: 308,
      });
      expect(getDestinationDetailDataMock, input).not.toHaveBeenCalled();
    }

    const englishRedirect = await thrownBy(
      loaderOf(DestinationDetailRoute)({
        params: { slug: 'Plaza del Pilar' },
        context: { locale: 'en' },
      }),
    );
    expect(
      (englishRedirect as { options: { href: string; statusCode: number } }).options,
    ).toMatchObject({
      href: '/en/destinos/plaza-del-pilar',
      statusCode: 308,
    });
  });

  it('returns a real notFound for malformed, unsafe or unknown slugs without calling the loader', async () => {
    for (const slug of [
      'no-existe',
      '../plaza-del-pilar',
      'plaza-del-pilar/extra',
      'plaza-del-pilar%2Fextra',
      ' <script> ',
      '',
    ]) {
      const thrown = await thrownBy(
        loaderOf(DestinationDetailRoute)({
          params: { slug },
          context: { locale: 'es' },
        }),
      );
      expect(thrown, slug).toMatchObject({ isNotFound: true });
      expect(getDestinationDetailDataMock, slug).not.toHaveBeenCalled();
    }
  });
});

describe('destinations head: canonical, hreflang and OG', () => {
  const pilar = findDestinationBySlug('plaza-del-pilar')!;

  it('uses the normalized canonical URL and dynamic destination OG image on detail pages', () => {
    for (const locale of ['es', 'en'] as const) {
      const path = destinationPath(pilar.slug);
      const head = headOf(DestinationDetailRoute)({
        params: { slug: 'Plaza del Pilar' },
        loaderData: { destination: pilar, dataState: 'ok' },
        match: { context: { locale } },
      });

      expect(head.links).toEqual([
        { rel: 'canonical', href: localizedUrl(path, locale) },
        ...buildLocaleAlternates(path),
      ]);

      const ogImage = `${getSiteUrl()}${growthOgPath('destination', pilar.slug, locale)}`;
      expect(head.meta).toContainEqual({ property: 'og:image', content: ogImage });
      expect(head.meta).toContainEqual({ name: 'twitter:image', content: ogImage });
      expect(head.meta).toContainEqual({
        property: 'og:url',
        content: localizedUrl(path, locale),
      });
    }
  });

  it('uses the default social image on the destinations index instead of a dynamic card', () => {
    const head = headOf(DestinationsIndexRoute)({
      loaderData: { items: [{ destination: pilar }] },
      match: { context: { locale: 'es' } },
    });

    const defaultImage = `${getSiteUrl()}${getDefaultSocialImagePath()}`;
    expect(head.meta).toContainEqual({ property: 'og:image', content: defaultImage });
    expect(head.meta).toContainEqual({ name: 'twitter:image', content: defaultImage });
    expect(head.links).toEqual([
      { rel: 'canonical', href: localizedUrl(destinationsPath(), 'es') },
      ...buildLocaleAlternates(destinationsPath()),
    ]);
  });

  it('falls back to the default image when the detail destination does not exist', () => {
    const head = headOf(DestinationDetailRoute)({
      params: { slug: 'no existe' },
      match: { context: { locale: 'en' } },
    });

    const defaultImage = `${getSiteUrl()}${getDefaultSocialImagePath()}`;
    expect(head.meta).toContainEqual({ property: 'og:image', content: defaultImage });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.links).toEqual([]);
  });
});
