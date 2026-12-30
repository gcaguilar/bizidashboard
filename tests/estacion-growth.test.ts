import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/server-functions/seo-details', () => ({
  getPublicStationPageData: vi.fn(),
}));

import { Route as StationRoute, resolveStationNearbyDestinations } from '@/app/estadisticas/estaciones/$stationId';
import { Route as LegacyBarrioRoute } from '@/app/barrios/$districtSlug';
import { DESTINATIONS, formatDestinationDistance } from '@/lib/destinations';
import { translate } from '@/lib/i18n/messages';
import { getSiteUrl } from '@/lib/site';

type Head = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};

function stationHead(locale: 'es' | 'en', loaderData: unknown = { summary: { station: { name: 'Plaza España' } } }): Head {
  const head = (StationRoute.options as unknown as { head: (ctx: unknown) => Head }).head;
  return head({
    params: { stationId: '101' },
    loaderData,
    match: { context: { locale } },
  });
}

describe('station growth fixes', () => {
  it('localizes nearby destinations and distances on the English station sheet', () => {
    const delicias = DESTINATIONS.find((destination) => destination.slug === 'estacion-delicias')!;
    const spanish = resolveStationNearbyDestinations({ lat: delicias.lat, lon: delicias.lon }, 'es');
    const english = resolveStationNearbyDestinations({ lat: delicias.lat, lon: delicias.lon }, 'en');

    expect(spanish[0]?.destination.name).toBe('Estación Zaragoza-Delicias');
    expect(english[0]?.destination.name).toBe('Zaragoza-Delicias Station');
    expect(formatDestinationDistance(1234, 'es')).toBe('1234 m');
    expect(formatDestinationDistance(1234, 'en')).toBe('1,234 m');

    const source = readFileSync(
      path.join(process.cwd(), 'src/app/estadisticas/estaciones/$stationId.tsx'),
      'utf8',
    );
    expect(source).toContain('listLocalizedDestinations');
    expect(source).toContain('formatDestinationDistance(distanceMeters, locale)');
    expect(source).not.toContain('destination: summary.districtSlug');
    expect(source).toContain("destination: 'district_detail'");
  });

  it('keeps the station canonical, hreflang, dynamic OG image and og:type', () => {
    const siteUrl = getSiteUrl();
    const es = stationHead('es');
    const en = stationHead('en');

    expect(es.links[0]).toEqual({
      rel: 'canonical',
      href: `${siteUrl}/estadisticas/estaciones/101`,
    });
    expect(en.links[0]).toEqual({
      rel: 'canonical',
      href: `${siteUrl}/en/estadisticas/estaciones/101`,
    });
    expect(es.meta).toContainEqual({ property: 'og:type', content: 'website' });
    expect(es.meta).toContainEqual({
      property: 'og:image',
      content: `${siteUrl}/api/og/station?stationId=101`,
    });
    expect(stationHead('es', null).meta).toContainEqual({
      name: 'robots',
      content: 'noindex, follow',
    });
  });

  it('separates the station not-found copy from missing-data copy', () => {
    for (const locale of ['es', 'en'] as const) {
      const title = translate(locale, 'station.notFound.title', { id: '999' });
      const body = translate(locale, 'station.notFound.body');

      expect(title).toContain('999');
      expect(body).not.toMatch(/datos suficientes|enough data/i);
      expect(body).toMatch(/no existe|no public sheet|not.*find/i);
    }
  });

  it('sends legacy /barrios/:slug aliases to their normalized canonical target with 308', () => {
    const loader = LegacyBarrioRoute.options.loader as unknown as (ctx: {
      params: { districtSlug: string };
      location?: { searchStr?: string; hash?: string };
    }) => unknown;

    const run = (districtSlug: string, location?: { searchStr?: string; hash?: string }) => {
      try {
        loader({ params: { districtSlug }, location });
        return null;
      } catch (error) {
        return (error as { options?: { href?: string; statusCode?: number; replace?: boolean } }).options ?? null;
      }
    };

    expect(run('actur-arrabal')).toMatchObject({
      href: '/estadisticas/barrios/actur-rey-fernando',
      statusCode: 308,
      replace: true,
    });
    expect(run('centro', { searchStr: '?ref=legacy', hash: 'resumen' })).toMatchObject({
      href: '/estadisticas/barrios/centro?ref=legacy#resumen',
      statusCode: 308,
      replace: true,
    });
  });
});
