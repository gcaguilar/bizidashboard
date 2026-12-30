import React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { InteractiveComparisonData } from '@/lib/comparison-hub';
import { translateDistrict } from '@/lib/i18n/districts';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => undefined,
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href }, children),
}));

const districtPanelData: InteractiveComparisonData = {
  defaultDimensionId: 'districts',
  dimensions: [
    {
      id: 'districts',
      label: 'Barrios',
      description: 'Compara dos barrios.',
      primary: true,
      defaultLeftId: 'centro',
      defaultRightId: 'delicias',
      options: [
        {
          id: 'city-average',
          kind: 'city-average',
          label: 'Media de la ciudad',
          href: '/estadisticas/barrios',
          primaryLabel: 'Giro medio',
          primaryValue: 70,
          primaryDisplay: '70 pts',
          secondaryLabel: 'Estaciones',
          secondaryDisplay: '10 estaciones',
        },
        {
          id: 'centro',
          kind: 'entity',
          label: 'Centro',
          href: '/estadisticas/barrios/centro',
          primaryLabel: 'Giro medio',
          primaryValue: 80,
          primaryDisplay: '80 pts',
          secondaryLabel: 'Estaciones',
          secondaryDisplay: '2 estaciones',
        },
        {
          id: 'delicias',
          kind: 'entity',
          label: 'Delicias',
          href: '/estadisticas/barrios/delicias',
          primaryLabel: 'Giro medio',
          primaryValue: 60,
          primaryDisplay: '60 pts',
          secondaryLabel: 'Estaciones',
          secondaryDisplay: '1 estación',
        },
      ],
    },
  ],
  presets: [],
};

describe('district ficha contracts', () => {
  const districtSheet = readFileSync(
    'src/app/estadisticas/barrios/$districtSlug.tsx',
    'utf8',
  );
  const districtIndex = readFileSync('src/app/estadisticas/barrios/index.tsx', 'utf8');

  it('connects dynamic district OG and configured city JSON-LD', () => {
    expect(districtSheet).toContain("growthOgPath('district', slug, locale)");
    expect(districtSheet).toContain('buildDistrictStructuredData');
    expect(districtSheet).not.toContain('Página de barrio de Zaragoza');
    expect(districtSheet).not.toContain('en Zaragoza');
  });

  it('uses a real not-found copy and separates it from the data error page', () => {
    expect(districtSheet).toContain('district.detail.notFound.title');
    expect(translateDistrict('es', 'district.detail.notFound.title', { name: 'Centro' })).toBe(
      'No encontramos el barrio «Centro»',
    );
    expect(districtSheet).not.toContain('Aún no hay datos suficientes para mostrar este barrio');
    expect(districtSheet).toContain('district.detail.error.title');
    expect(translateDistrict('es', 'district.detail.error.title')).toBe(
      'No se pudo cargar esta ficha de barrio',
    );
  });

  it('propagates freshness metadata into the sheet and notices', () => {
    expect(districtSheet).toContain('DataStateNotice');
    expect(districtSheet).toContain('recordedAt');
    expect(districtSheet).toContain('generatedAt');
    expect(districtSheet).toContain('dataState');
    expect(districtSheet).toContain('district.detail.snapshot.stale');
    expect(translateDistrict('es', 'district.detail.snapshot.stale')).toBe('Snapshot caducado');
  });

  it('never sends district slugs as analytics CTA destinations', () => {
    expect(districtSheet).not.toMatch(/destination:\s*[A-Za-z]+\.slug/);
    expect(districtSheet).toContain("destination: 'district_detail'");
    expect(districtSheet).toContain("destination: 'district_comparison'");
    expect(districtIndex).not.toContain('resolveRouteKeyFromPathname');
    expect(districtIndex).toContain('resolveDistrictHubDestinationToken');
    expect(districtIndex).toContain("'district_detail'");
  });
});

describe('interactive comparator permanent district link', () => {
  async function renderPanel(initialQuery: {
    dimensionId?: string;
    leftId?: string;
    rightId?: string;
  }) {
    const { InteractiveComparePanel } = await import(
      '@/app/comparar/_components/InteractiveComparePanel'
    );
    return renderToStaticMarkup(
      React.createElement(InteractiveComparePanel, {
        data: districtPanelData,
        initialQuery,
      }),
    );
  }

  it('links two real districts to the canonical permanent comparison without losing query state tokens', async () => {
    const markup = await renderPanel({
      dimensionId: 'districts',
      leftId: 'delicias',
      rightId: 'centro',
    });

    expect(markup).toContain('href="/comparar/barrios/centro/delicias"');
    expect(markup).toContain('Abrir comparativa permanente');
    expect(markup).toContain('left=delicias');
    expect(markup).toContain('right=centro');
    expect(markup).toContain('dimension=districts');
  });

  it('omits the permanent comparison link when either side is the city average', async () => {
    const markup = await renderPanel({
      dimensionId: 'districts',
      leftId: 'centro',
      rightId: 'city-average',
    });

    expect(markup).not.toContain('/comparar/barrios/');
    expect(markup).not.toContain('Abrir comparativa permanente');
  });

  it('omits the permanent comparison link when the same district is selected twice', async () => {
    const markup = await renderPanel({
      dimensionId: 'districts',
      leftId: 'centro',
      rightId: 'centro',
    });

    expect(markup).not.toContain('/comparar/barrios/');
  });
});
