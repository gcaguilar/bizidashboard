import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetInstanceConfig } from '@/lib/instance-config';

const state = vi.hoisted(() => ({
  location: { pathname: '/estadisticas/redistribucion', publicHref: '/estadisticas/redistribucion' },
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
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

import { RedistributionPage } from '@/app/estadisticas/redistribucion/_components/RedistributionPage';
import {
  getRedistributionCopy,
  getRedistributionRelatedLinks,
} from '@/app/estadisticas/redistribucion/_components/redistribution-copy';

const config = {
  title: 'Redistribución de bicis de bici pública Zaragoza',
  heroKicker: 'Equilibrio de la red',
  cadenceLabel: 'Actualización diaria',
};

const content = {
  generatedAt: '2026-04-01T10:00:00.000Z',
  summary: 'Resumen heredado',
  stats: [
    { label: 'Estaciones monitorizadas', value: '130', detail: 'detalle heredado' },
    { label: '% de tiempo vacías', value: '12%', detail: 'detalle heredado' },
    { label: '% de tiempo llenas', value: '8%', detail: 'detalle heredado' },
  ],
  sectionTitle: 'Cómo agrupamos las estaciones',
  sectionItems: [],
};

const breadcrumbs = [
  { label: 'Inicio', href: '/' },
  { label: 'Estadísticas', href: '/estadisticas' },
  { label: 'Redistribución', href: '/estadisticas/redistribucion' },
];

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

beforeEach(() => {
  state.location = { pathname: '/estadisticas/redistribucion', publicHref: '/estadisticas/redistribucion' };
  state.trackedLinks = [];
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe('redistribucion public page', () => {
  it('explains balance, recurring shortages, periods, data limits and estimates', () => {
    const html = renderToStaticMarkup(
      <RedistributionPage
        config={config}
        content={content}
        locale="es"
        breadcrumbs={breadcrumbs}
      />,
    );

    expect(html).toContain('Redistribución de bicis de bici pública Zaragoza');
    expect(html).toContain('Última observación:');
    expect(html).toContain('Ventana móvil de 15 días');
    expect(html).toContain('Equilibrio, faltas y acumulaciones recurrentes');
    expect(html).toContain('Faltas recurrentes');
    expect(html).toContain('Acumulaciones recurrentes');
    expect(html).toContain('No es un mes natural');
    expect(html).toContain('Sin viajes individuales ni movimientos de operarios');
    expect(html).toContain('Recomendaciones y transferencias: estimaciones, no órdenes');
    expect(html).toContain('Diagnóstico operativo avanzado');
    expect(html).toContain('Sobrestock');
    expect(html).toContain('Revisar dato');
    expect(html).toContain('130');
    expect(html).toContain('12%');
    expect(html).toContain('8%');
    expect(html).toContain('aria-current="page"');
  });

  it('links clearly to the advanced operational diagnosis and related pages', () => {
    const html = renderToStaticMarkup(
      <RedistributionPage
        config={config}
        content={content}
        locale="es"
        breadcrumbs={breadcrumbs}
      />,
    );

    expect(html).toContain('href="/dashboard/redistribucion"');
    expect(html).toContain('Abrir diagnóstico operativo avanzado');
    expect(html).toContain('href="/estadisticas/estaciones"');
    expect(html).toContain('href="/metodologia"');
    expect(html).toContain('href="/estado"');
    expect(html).toContain('Más contexto y datos');
    expect(html).toContain('aria-labelledby="related-content-');

    const advancedCta = state.trackedLinks.find(
      (link) => link.href === '/dashboard/redistribucion' && link.ctaEvent,
    );
    expect(advancedCta?.ctaEvent).toMatchObject({
      source: 'redistribucion_page',
      ctaId: 'view_full_analysis',
      destination: 'dashboard_redistribucion',
      sourceRole: 'hub',
      destinationRole: 'dashboard',
      transitionKind: 'to_dashboard',
    });
    expect(
      state.trackedLinks.some(
        (link) =>
          link.href === '/dashboard/redistribucion' &&
          link.navigationEvent?.source === 'related_content',
      ),
    ).toBe(true);
  });

  it('shows partial and empty states without turning missing metrics into zero', () => {
    const partialHtml = renderToStaticMarkup(
      <RedistributionPage
        config={config}
        content={{
          ...content,
          emptyReason: 'Todavía no hay suficientes datos para mostrar esta página con confianza.',
          stats: content.stats.map((stat) => ({ ...stat, value: 'Sin datos' })),
        }}
        locale="es"
        breadcrumbs={breadcrumbs}
      />,
    );

    expect(partialHtml).toContain('data-state="partial"');
    expect(partialHtml).toContain('Datos parciales');
    expect(partialHtml).toContain(
      'Todavía no hay suficientes datos para mostrar esta página con confianza.',
    );
    expect(partialHtml).toContain('Sin datos');
    expect(partialHtml).not.toContain('>0%<');

    const emptyHtml = renderToStaticMarkup(
      <RedistributionPage
        config={config}
        content={{
          ...content,
          stats: content.stats.map((stat) => ({ ...stat, value: 'Sin datos' })),
        }}
        locale="es"
        breadcrumbs={breadcrumbs}
      />,
    );

    expect(emptyHtml).toContain('data-state="empty"');
    expect(emptyHtml).toContain('Sin datos suficientes');
  });

  it('provides English copy when the locale is English', () => {
    const html = renderToStaticMarkup(
      <RedistributionPage
        config={config}
        content={content}
        locale="en"
        breadcrumbs={breadcrumbs}
      />,
    );

    expect(html).toContain('Network balance');
    expect(html).toContain('Recurring shortages');
    expect(html).toContain('Recurring pile-ups');
    expect(html).toContain('15-day moving window');
    expect(html).toContain('Recommendations and transfers: estimates, not orders');
    expect(html).toContain('More context and data');
    expect(html).not.toContain('Faltas recurrentes');

    const copy = getRedistributionCopy('en');
    expect(copy.metrics).toHaveLength(3);
    expect(copy.groups).toHaveLength(6);
    expect(getRedistributionRelatedLinks('en')).toHaveLength(4);
  });

  it('uses configured city and system names without hardcoding a city', () => {
    vi.stubEnv('CITY', 'valencia');
    vi.stubEnv('CITY_NAME', 'Valencia');
    vi.stubEnv('SYSTEM_NAME', 'Valenbisi');
    vi.stubEnv('BRAND_NAME', 'Observatorio Valencia');
    resetInstanceConfig();

    const html = renderToStaticMarkup(
      <RedistributionPage
        config={{
          ...config,
          title: 'Redistribución de bicis de Valenbisi Valencia',
        }}
        content={content}
        locale="es"
        breadcrumbs={breadcrumbs}
      />,
    );

    expect(html).toContain('Valenbisi');
    expect(html).toContain('Valencia');
    expect(html).not.toContain('Zaragoza');

    const copySource = readSource(
      'src/app/estadisticas/redistribucion/_components/redistribution-copy.ts',
    );
    expect(copySource).not.toMatch(/Zaragoza|DatosBizi/);
    expect(getRedistributionCopy('es').description).toContain('{system}');
    expect(getRedistributionCopy('es').description).toContain('{city}');
  });

  it('keeps the route on the cheap cached source and reuses the interior primitives', () => {
    const routeSource = readSource('src/app/estadisticas/redistribucion.tsx');
    const pageSource = readSource(
      'src/app/estadisticas/redistribucion/_components/RedistributionPage.tsx',
    );
    const guideSource = readSource(
      'src/app/estadisticas/redistribucion/_components/RedistributionGuide.tsx',
    );
    const metricsSource = readSource(
      'src/app/estadisticas/redistribucion/_components/RedistributionMetrics.tsx',
    );

    expect(routeSource).toContain('fetchSeoLandingData');
    expect(routeSource).toContain('REDISTRIBUCION_CACHE_CONTROL');
    expect(routeSource).toContain('noindex, follow');
    expect(routeSource).toContain("'@type': 'CollectionPage'");
    expect(routeSource).toContain('buildBreadcrumbStructuredData');
    expect(routeSource).toContain('getSystemName');
    expect(routeSource).toContain('getCityName');
    expect(routeSource).toContain('getBrandName');
    expect(pageSource).toContain('<InteriorHeader');
    expect(pageSource).toContain('<RelatedContent');
    expect(pageSource).toContain('DataStateNotice');
    expect(guideSource).toContain('<TrackedLink');
    expect(guideSource).not.toMatch(/dashboard\/redistribucion\/_components/);
    expect(metricsSource).toContain('var(--');

    const exclusiveSources = [
      routeSource,
      pageSource,
      guideSource,
      metricsSource,
      readSource('src/app/estadisticas/redistribucion/_components/redistribution-copy.ts'),
    ].join('\n');

    expect(exclusiveSources).not.toMatch(
      /dashboard\/redistribucion\/_components|RebalancingTable|RedistribucionClient|loadRebalancingReport|rebalancing-report/,
    );
    expect(exclusiveSources).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
