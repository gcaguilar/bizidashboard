import React, { type ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  location: { pathname: '/estadisticas', publicHref: '/estadisticas' } as {
    pathname: string;
    publicHref?: string;
  },
  trackedLinks: [] as Array<{
    href?: string;
    className?: string;
    ctaEvent?: Record<string, unknown>;
    navigationEvent?: Record<string, unknown>;
    trackingEvent?: Record<string, unknown>;
  }>,
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useLocation: () => state.location,
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
    ctaEvent,
    navigationEvent,
    trackingEvent,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
    ctaEvent?: Record<string, unknown>;
    navigationEvent?: Record<string, unknown>;
    trackingEvent?: Record<string, unknown>;
  }) => {
    state.trackedLinks.push({ href, className, ctaEvent, navigationEvent, trackingEvent });
    return React.createElement('a', { href, className }, children);
  },
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/server-functions/stats-hub', () => ({
  getStatsHubData: vi.fn(),
}));

import { Route, StatsHubContent } from '@/app/estadisticas/index';
import { MESSAGE_CATALOGS } from '@/lib/i18n/messages';
import { statsMessages } from '@/lib/i18n/stats';
import { formatInteger } from '@/lib/format';
import { appRoutes } from '@/lib/routes';
import { getBrandName, getCityName, getSiteUrl, getSystemName } from '@/lib/site';
import { buildStatsHubSnapshot, type StatsHubSnapshot } from '@/lib/stats-hub';
import { formatStatusDateTime } from '@/lib/system-status';

const observedAt = '2026-12-31T08:15:00.000Z';
const okSnapshot: StatsHubSnapshot = {
  observedAt,
  stationCount: 274,
  dataState: 'ok',
  isFresh: true,
};

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

beforeEach(() => {
  state.location = { pathname: '/estadisticas', publicHref: '/estadisticas' };
  state.trackedLinks = [];
});

describe('buildStatsHubSnapshot', () => {
  it('uses the latest valid observation and the latest station count', () => {
    const snapshot = buildStatsHubSnapshot({
      lastUpdated: { lastSampleAt: '2026-12-31T08:00:00.000Z' },
      coverage: { lastRecordedAt: '2026-12-31T08:05:00.000Z' },
      pipeline: {
        quality: {
          freshness: { isFresh: true, lastUpdated: '2026-12-31T08:10:00.000Z' },
          volume: { recentStationCount: 271 },
        },
      },
      stats: { totalStations: 300 },
      dataState: 'ok',
    });

    expect(snapshot).toEqual({
      observedAt: '2026-12-31T08:10:00.000Z',
      stationCount: 271,
      dataState: 'ok',
      isFresh: true,
    });
  });

  it('falls back to total stations but keeps absence as null instead of zero', () => {
    const fallbackCount = buildStatsHubSnapshot({
      coverage: { lastRecordedAt: '2026-12-31T08:05:00.000Z' },
      pipeline: { quality: { volume: { recentStationCount: 0 } } },
      stats: { totalStations: 280 },
      dataState: 'partial',
    });
    expect(fallbackCount.stationCount).toBe(280);
    expect(fallbackCount.dataState).toBe('partial');

    const empty = buildStatsHubSnapshot({
      coverage: { lastRecordedAt: null },
      lastUpdated: { lastSampleAt: 'not-a-date' },
      pipeline: { quality: { volume: { recentStationCount: 0 } } },
      stats: { totalStations: 0 },
      dataState: 'ok',
    });
    expect(empty).toEqual({
      observedAt: null,
      stationCount: null,
      dataState: 'empty',
      isFresh: null,
    });
  });
});

describe('stats hub dictionary', () => {
  it('keeps Spanish and English keys and placeholders in parity without touching the shared registry', () => {
    const esKeys = Object.keys(statsMessages.es).sort();
    const enKeys = Object.keys(statsMessages.en).sort();
    expect(enKeys).toEqual(esKeys);

    for (const key of esKeys) {
      const esValue = statsMessages.es[key as keyof typeof statsMessages.es];
      const enValue = statsMessages.en[key as keyof typeof statsMessages.en];
      expect(enValue, key).toBeTruthy();
      expect(placeholders(enValue ?? ''), key).toEqual(placeholders(esValue));
    }

    expect(Object.keys(MESSAGE_CATALOGS.es)).not.toContain('statsHub.hero.title');
    expect(Object.keys(MESSAGE_CATALOGS.en)).not.toContain('statsHub.hero.title');
  });
});

describe('StatsHubContent', () => {
  it('renders the interior header, quick answer with real observation, purpose sections and related links in Spanish', () => {
    const html = renderToStaticMarkup(
      <StatsHubContent snapshot={okSnapshot} locale="es" />,
    );
    const formattedDate = formatStatusDateTime(observedAt, 'es');

    expect(html).toContain('<header class="ui-page-hero">');
    expect(html).toMatch(/<h1 class="[^"]*text-\[var\(--foreground\)\][^"]*">/);
    expect(html).toContain(`¿Qué quieres saber de ${getSystemName()} ${getCityName()}?`);
    expect(html).toContain('Respuesta rápida');
    expect(html).toContain(
      `Según la última observación disponible (${formattedDate}), la red tenía ${formatInteger(274, 'es')} estaciones con datos.`,
    );
    expect(html).toContain(formattedDate);
    expect(html).not.toContain('20/10/2026');
    expect(html).not.toContain('276 estaciones');
    expect(html).not.toContain('1.154');
    expect(html).not.toContain('4.221');

    expect(html).toContain('Necesito una bici ahora');
    expect(html).toContain('Quiero analizar uso y problemas');
    expect(html).toContain('Quiero ver evolución');
    expect(html).toContain('Más datos y contexto');
    expect(html).toContain('<h2');
    expect(html).toContain('<h3');

    for (const route of [
      appRoutes.advancedMap(),
      appRoutes.statsEstaciones(),
      appRoutes.statsBarrios(),
      appRoutes.statsHorarios(),
      appRoutes.statsRedistribucion(),
      appRoutes.statsEvolucion(),
      appRoutes.statsViajes(),
      appRoutes.cuantasEstaciones(),
      appRoutes.status(),
      appRoutes.methodology(),
      appRoutes.faq(),
    ]) {
      expect(html, route).toContain(`href="${route}"`);
    }

    expect(html).toContain('CollectionPage');
    expect(html).toContain(`${getSiteUrl()}${appRoutes.statsHub()}`);
    expect(html).toContain('ui-page-hero');
    expect(html).toContain('ui-section-card');
    expect(html).toContain('ui-surface-block');

    const redistribution = state.trackedLinks.find(
      (link) => link.href === appRoutes.statsRedistribucion(),
    );
    expect(redistribution?.ctaEvent).toMatchObject({
      source: 'stats_hub_analyze',
      ctaId: 'redistribucion',
      destination: 'stats_redistribucion',
      sourceRole: 'hub',
      destinationRole: 'hub',
      transitionKind: 'within_public',
    });

    const mapCard = state.trackedLinks.find(
      (link) => link.href === appRoutes.advancedMap() && link.ctaEvent?.source === 'stats_hub_needs_bike',
    );
    expect(mapCard?.ctaEvent).toMatchObject({
      ctaId: 'open_map',
      destination: 'stats_map',
    });

    const countLink = state.trackedLinks.find(
      (link) => link.href === appRoutes.cuantasEstaciones() && link.navigationEvent,
    );
    expect(countLink?.navigationEvent).toMatchObject({
      source: 'stats_hub_quick_answer',
      destination: 'stats_count',
      transitionKind: 'within_public',
    });

    const relatedLinks = state.trackedLinks.filter(
      (link) => link.navigationEvent?.source === 'related_content',
    );
    expect(relatedLinks).toHaveLength(4);
    expect(html).toContain('Más datos y contexto');
    expect(html).toContain('aria-labelledby="related-content-');
  });

  it('renders English copy while keeping canonical Spanish routes', () => {
    const html = renderToStaticMarkup(
      <StatsHubContent snapshot={okSnapshot} locale="en" />,
    );

    expect(html).toContain(`What do you want to know about ${getSystemName()} ${getCityName()}?`);
    expect(html).toContain('Quick answer');
    expect(html).toContain('I need a bike now');
    expect(html).toContain('I want to analyse usage and problems');
    expect(html).toContain('I want to see trends');
    expect(html).toContain('More data and context');
    expect(html).toContain('Latest observation');
    expect(html).not.toContain('Respuesta rápida');
    expect(html).not.toContain('Quiero analizar uso y problemas');
    expect(html).toContain('href="/estadisticas/barrios"');
  });

  it('hides the districts journey when the instance has no districts capability', () => {
    const html = renderToStaticMarkup(
      <StatsHubContent snapshot={okSnapshot} locale="es" showDistricts={false} />,
    );

    expect(html).not.toContain(`href="${appRoutes.statsBarrios()}"`);
    expect(html).toContain(`href="${appRoutes.statsEstaciones()}"`);
    expect(html).toContain(`href="${appRoutes.statsHorarios()}"`);
    expect(html).toContain(`href="${appRoutes.statsRedistribucion()}"`);
  });

  it('shows an explicit no-observation state instead of a zero or stale figure', () => {
    const html = renderToStaticMarkup(
      <StatsHubContent
        snapshot={{ observedAt: null, stationCount: null, dataState: 'empty', isFresh: null }}
        locale="es"
      />,
    );

    expect(html).toContain('No hay una observación reciente disponible.');
    expect(html).toContain('Sin observación reciente');
    expect(html).not.toContain('0 estaciones');
    expect(html).not.toContain('20/10/2026');
    expect(html).toContain(`href="${appRoutes.cuantasEstaciones()}"`);
    expect(html).toContain(`href="${appRoutes.status()}"`);
  });

  it('surfaces stale or partial observations with DataStateNotice', () => {
    const html = renderToStaticMarkup(
      <StatsHubContent
        snapshot={{
          observedAt,
          stationCount: 274,
          dataState: 'stale',
          isFresh: false,
        }}
        locale="es"
      />,
    );

    expect(html).toContain('data-state="stale"');
    expect(html).toContain('Última observación parcial o desactualizada');
    expect(html).toContain('role="status"');
  });
});

describe('Estadisticas route SEO', () => {
  it('preserves the Spanish head, canonical and untranslated hreflang behavior', () => {
    const headFn = (Route.options as unknown as { head: () => { meta: Array<Record<string, string>>; links: Array<{ rel: string; href: string; hreflang?: string }>; title: string } }).head;
    const head = headFn();
    const siteUrl = getSiteUrl();

    expect(head.title).toBe(
      `Estadísticas ${getSystemName()} ${getCityName()} - ${getBrandName()}`,
    );
    expect(head.meta).toContainEqual({
      name: 'description',
      content: `Explora estadísticas de ${getSystemName()} ${getCityName()}: estaciones, barrios, horarios, viajes y más.`,
    });
    expect(head.links).toEqual([
      { rel: 'canonical', href: `${siteUrl}${appRoutes.statsHub()}` },
    ]);
    expect(head.links.some((link) => Boolean(link.hreflang))).toBe(false);
  });

  it('does not reintroduce the stale October reference in the hub files', () => {
    const files = [
      'src/app/estadisticas/index.tsx',
      'src/lib/i18n/stats.ts',
      'src/lib/stats-hub.ts',
      'src/server-functions/stats-hub.ts',
    ];
    for (const file of files) {
      const source = readSource(file);
      expect(source, file).not.toContain('20/10/2026');
      expect(source, file).not.toContain('276 estaciones');
      expect(source, file).not.toContain('1.154');
      expect(source, file).not.toContain('4.221');
    }
  });
});
