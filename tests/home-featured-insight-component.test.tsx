import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import type { Insight } from '@/lib/insights/types';

const { state, trackedLinks } = vi.hoisted(() => ({
  state: { path: '/' },
  trackedLinks: [] as Array<{ href?: string; ctaEvent?: Record<string, unknown> }>,
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router'
  );
  return {
    ...actual,
    useLocation: () => ({ pathname: state.path, publicHref: state.path }),
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    ctaEvent,
  }: {
    children: ReactNode;
    href: string;
    ctaEvent?: Record<string, unknown>;
  }) => {
    trackedLinks.push({ href, ctaEvent });
    return <a href={href}>{children}</a>;
  },
}));

import { FeaturedInsight } from '@/app/_components/home/FeaturedInsight';

const baseInsight: Insight = {
  id: 'zaragoza:2026-03:weekend-pattern-2026-03',
  cityId: 'zaragoza',
  slug: 'weekend-pattern-2026-03',
  type: 'weekend_pattern',
  title: 'Patrón de prueba',
  summary: 'Resumen de prueba',
  interpretation: 'Interpretación',
  methodology: 'Metodología',
  entityType: 'network',
  entityId: 'zaragoza',
  entityName: 'zaragoza',
  districtSlug: null,
  metric: 'weekend_weekday_activity_gap',
  value: 100,
  baselineValue: 200,
  variation: -0.5,
  variationKind: 'ratio',
  unit: 'index',
  periodStart: '2026-03-01T00:00:00.000Z',
  periodEnd: '2026-03-31T23:59:59.999Z',
  comparisonStart: null,
  comparisonEnd: null,
  coverage: {
    coveredDays: 31,
    expectedDays: 31,
    sampleCount: 6200,
    isComplete: true,
    label: 'periodo completo',
    labelEn: 'full period',
  },
  copyEn: {
    title: 'Weekend test pattern',
    summary: 'Test summary',
    interpretation: 'Interpretation',
    methodology: 'Methodology',
  },
  relevanceScore: 70,
  noveltyScore: 60,
  magnitudeScore: 42,
  methodologyVersion: 'insights-v1',
  dataVersion: 'abc',
  status: 'published',
  generatedAt: '2026-04-05T12:00:00.000Z',
  publishedAt: '2026-04-05T12:00:00.000Z',
  updatedAt: '2026-04-05T12:00:00.000Z',
  indexable: true,
  chart: null,
  related: [],
  windowLabel: null,
};

function renderFeatured(
  insight: Insight = baseInsight,
  monthKey = '2026-03'
): string {
  return renderToStaticMarkup(<FeaturedInsight insight={insight} monthKey={monthKey} />);
}

beforeEach(() => {
  state.path = '/';
  trackedLinks.length = 0;
});

describe('FeaturedInsight', () => {
  it('renders the Spanish section with figure, period, coverage and tracked links', () => {
    const html = renderFeatured();

    expect(html).toContain('¿Sabías que…?');
    expect(html).toContain('Patrón de prueba');
    expect(html).toContain('Resumen de prueba');
    expect(html).toContain('Periodo analizado: 2026-03-01 → 2026-03-31');
    expect(html).toContain('Cobertura: periodo completo');
    expect(html).toContain('Dato destacado');
    expect(html).toContain('>100<');
    expect(html).toContain('Variación');
    expect(html).toContain('-50%');
    expect(html).toContain('href="/descubre/2026/03/weekend-pattern-2026-03"');
    expect(html).toContain('href="/descubre"');
    expect(html).toContain('Descubrir más');
    expect(html).not.toContain('<svg');

    expect(trackedLinks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          href: '/descubre/2026/03/weekend-pattern-2026-03',
          ctaEvent: expect.objectContaining({
            source: 'home_featured_insight',
            ctaId: 'open_insight',
            destination: 'insight_detail',
            sourceRole: 'home',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }),
        }),
        expect.objectContaining({
          href: '/descubre',
          ctaEvent: expect.objectContaining({
            source: 'home_featured_insight',
            ctaId: 'open_insights_index',
            destination: 'insights_index',
          }),
        }),
      ])
    );
  });

  it('renders the English section with localized copy and coverage', () => {
    state.path = '/en';
    const html = renderFeatured();

    expect(html).toContain('Did you know…?');
    expect(html).toContain('Weekend test pattern');
    expect(html).toContain('Test summary');
    expect(html).toContain('Analysed period: 2026-03-01 → 2026-03-31');
    expect(html).toContain('Coverage: full period');
    expect(html).toContain('Key figure');
    expect(html).toContain('Discover more');
    expect(html).toContain('31 of 31 days with data');
    expect(html).toContain('href="/descubre/2026/03/weekend-pattern-2026-03"');
    expect(html).not.toContain('Patrón de prueba');
    expect(html).not.toContain('Resumen de prueba');
    expect(html).not.toContain('Cobertura:');
  });

  it('reconstructs English copy from structured fields when copyEn is missing', () => {
    state.path = '/en';
    const html = renderFeatured({
      ...baseInsight,
      copyEn: undefined,
      coverage: {
        ...baseInsight.coverage,
        labelEn: undefined,
      },
    });

    expect(html).toContain('Weekends have 50% less daily activity than weekdays');
    expect(html).toContain('The median daily activity at weekends is 100');
    expect(html).toContain('Coverage: complete period');
    expect(html).not.toContain('Patrón de prueba');
  });

  it('renders a mini chart only when real chart points are available', () => {
    const withChart = renderFeatured({
      ...baseInsight,
      chart: {
        kind: 'line',
        title: 'Actividad media diaria',
        points: [
          { label: 'Laborables', value: 120 },
          { label: 'Fin de semana', value: 80, baseline: 100 },
        ],
      },
    });
    expect(withChart).toContain('<svg');
    expect(withChart).toContain('role="img"');
    expect(withChart).toContain('Actividad media diaria: gráfico de 2 puntos');
    expect(withChart).toContain('Actividad media diaria');
    expect(withChart).toContain('<polyline');

    const tooFewPoints = renderFeatured({
      ...baseInsight,
      chart: {
        kind: 'bar',
        title: 'Actividad media diaria',
        points: [{ label: 'Laborables', value: 120 }],
      },
    });
    expect(tooFewPoints).not.toContain('<svg');

    const invalidPoint = renderFeatured({
      ...baseInsight,
      chart: {
        kind: 'bar',
        title: 'Actividad media diaria',
        points: [
          { label: 'Laborables', value: Number.NaN },
          { label: 'Fin de semana', value: 80 },
        ],
      },
    });
    expect(invalidPoint).not.toContain('<svg');
  });

  it('does not show fabricated figures when the value or variation is not finite', () => {
    const html = renderFeatured({
      ...baseInsight,
      value: Number.NaN,
      variation: null,
    });

    expect(html).not.toContain('Dato destacado');
    expect(html).not.toContain('Variación');
    expect(html).not.toContain('NaN');
  });

  it('works for another city without hardcoding Zaragoza', () => {
    const html = renderFeatured({
      ...baseInsight,
      id: 'madrid:2026-03:station-1',
      cityId: 'madrid',
      slug: 'station-1',
      title: 'Mejora en Madrid',
      copyEn: undefined,
    });

    expect(html).toContain('Mejora en Madrid');
    expect(html).toContain('href="/descubre/2026/03/station-1"');
    expect(html).not.toContain('Zaragoza');
  });
});
