import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => ({ pathname: '/', publicHref: '/' }),
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) =>
    React.createElement('a', { href, className }, children),
}));

vi.mock('@/app/_components/ShareButton', () => ({
  ShareButton: ({ url, title, text }: { url: string; title: string; text: string }) =>
    React.createElement('button', { 'data-share-url': url, 'data-share-title': title }, text),
}));

import { DashboardStationCard } from '@/app/dashboard/_components/DashboardStationCard';
import {
  getDashboardCopy,
  type DashboardCopy,
} from '@/app/dashboard/_components/dashboard-copy';
import {
  buildSafeStationShareUrl,
  rankDashboardStations,
} from '@/app/dashboard/_components/dashboard-workspace-model';
import {
  getDashboardRedistributionCopy,
  type DashboardRedistributionCopy,
} from '@/app/dashboard/redistribucion/_components/dashboard-redistribution-copy';
import { RedistributionEstimatesNotice } from '@/app/dashboard/redistribucion/_components/RedistributionEstimatesNotice';
import { redistribucionSearchSchema } from '@/app/dashboard/redistribucion/redistribucion-search';

function collectKeys(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) {
    return [`${prefix}[]`];
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) =>
      collectKeys(entry, prefix ? `${prefix}.${key}` : key)
    );
  }
  return [prefix];
}

const STATIONS = [
  {
    id: '101',
    name: 'Plaza de Espana',
    lat: 41.6488,
    lon: -0.8891,
    capacity: 24,
    bikesAvailable: 14,
    anchorsFree: 10,
    recordedAt: '2026-12-31T10:00:00.000Z',
  },
  {
    id: '102',
    name: 'Paraninfo',
    lat: 41.6464,
    lon: -0.8872,
    capacity: 20,
    bikesAvailable: 12,
    anchorsFree: 8,
    recordedAt: '2026-12-31T10:00:00.000Z',
  },
  {
    id: '103',
    name: 'Plaza San Francisco',
    lat: 41.6394,
    lon: -0.9003,
    capacity: 18,
    bikesAvailable: 9,
    anchorsFree: 9,
    recordedAt: '2026-12-31T10:00:00.000Z',
  },
];

describe('dashboard copy and workspace model', () => {
  it('keeps Spanish and English dashboard copy structurally aligned', () => {
    const es: DashboardCopy = getDashboardCopy('es');
    const en: DashboardCopy = getDashboardCopy('en');

    expect(collectKeys(en).sort()).toEqual(collectKeys(es).sort());
    expect(JSON.stringify(es)).not.toMatch(/Zaragoza|BiciDashboard|Bizi/);
    expect(en.workspace.resultsTitleQuery('plaza')).toContain('plaza');
    expect(en.workspace.shareText('Centro', 'Valenbisi', 'Valencia')).toContain('Valenbisi');
  });

  it('ranks stations by name, ID, district and favorites without accents', () => {
    const byDistrict = rankDashboardStations(STATIONS, 'centro', [], { 101: 'Centro', 102: 'Universidad' });
    expect(byDistrict[0]?.station.id).toBe('101');

    const byId = rankDashboardStations(STATIONS, '102', []);
    expect(byId[0]?.station.id).toBe('102');

    const byAccentless = rankDashboardStations(STATIONS, 'espana', []);
    expect(byAccentless[0]?.station.id).toBe('101');

    const favorites = rankDashboardStations(STATIONS, '', ['103']);
    expect(favorites[0]?.station.id).toBe('103');

    expect(rankDashboardStations(STATIONS, 'zzzz', [])).toEqual([]);
  });

  it('builds a safe absolute station URL and rejects unsafe inputs', () => {
    const url = buildSafeStationShareUrl('101', 'es', 'https://datos.example');
    expect(url).toBe('https://datos.example/estadisticas/estaciones/101');

    const english = buildSafeStationShareUrl('101', 'en', 'https://datos.example');
    expect(english).toBe('https://datos.example/en/estadisticas/estaciones/101');

    const traversal = buildSafeStationShareUrl('../evil', 'es', 'https://datos.example');
    expect(traversal).toBe('https://datos.example/estadisticas/estaciones/..%2Fevil');

    expect(buildSafeStationShareUrl('', 'es', 'https://datos.example')).toBeNull();
    expect(buildSafeStationShareUrl('101\n', 'es', 'https://datos.example')).toBeNull();
    expect(buildSafeStationShareUrl('101', 'es', 'javascript:alert(1)')).toBeNull();
    expect(buildSafeStationShareUrl('101', 'es', 'not a url')).toBeNull();
    expect(buildSafeStationShareUrl('1'.repeat(121), 'es', 'https://datos.example')).toBeNull();
  });

  it('renders the selected station card with favorites, detail links and safe share URL', () => {
    const html = renderToStaticMarkup(
      <DashboardStationCard
        station={STATIONS[0]}
        favoriteStationIds={['101']}
        onToggleFavorite={() => {}}
        districtName="Centro"
        nearestStationId="102"
        nearestDistanceMeters={120}
      />
    );

    expect(html).toContain('data-dashboard-station-card="selected"');
    expect(html).toContain('Plaza de Espana');
    expect(html).toContain('href="/dashboard/estaciones/101"');
    expect(html).toContain('href="/estadisticas/estaciones/101"');
    expect(html).toContain('data-share-url=');
    expect(html).toContain('/estadisticas/estaciones/101');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('role="progressbar"');
  });
});

describe('dashboard redistribution diagnosis', () => {
  it('keeps Spanish and English redistribution copy aligned and explains estimates', () => {
    const es: DashboardRedistributionCopy = getDashboardRedistributionCopy('es');
    const en: DashboardRedistributionCopy = getDashboardRedistributionCopy('en');

    expect(collectKeys(en).sort()).toEqual(collectKeys(es).sort());
    expect(es.estimates.body).toMatch(/estimaciones/i);
    expect(es.estimates.body).toMatch(/no son [oó]rdenes|no sustituyen/i);
    expect(en.estimates.body).toMatch(/estimates/i);
    expect(es.methodology.permissions.join(' ')).toMatch(/requiere|sesión/i);
    expect(es.risk.riskEmpty3h).toMatch(/3h/);
    expect(JSON.stringify(es)).not.toMatch(/Zaragoza|BiciDashboard|Bizi/);
  });

  it('renders the estimates notice as a visible review caveat', () => {
    const html = renderToStaticMarkup(<RedistributionEstimatesNotice />);
    expect(html).toContain('data-redistribution-estimates="full"');
    expect(html).toContain('Estimaciones');
    expect(html).toContain('no sustituyen una decisión operativa');

    const compact = renderToStaticMarkup(<RedistributionEstimatesNotice variant="compact" />);
    expect(compact).toContain('data-redistribution-estimates="compact"');
  });

  it('parses router-serialized numbers and preserves table, district and window params', () => {
    const parsed = redistribucionSearchSchema.parse({
      search: 101,
      district: 'Centro',
      days: 30,
      sort: 'priorityScore:desc',
      filter: 'classification:deficit',
      page: 2,
      pageSize: 50,
    });

    expect(parsed.search).toBe('101');
    expect(parsed.district).toBe('Centro');
    expect(parsed.days).toBe(30);
    expect(parsed.sort).toBe('priorityScore:desc');
    expect(parsed.filter).toBe('classification:deficit');
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(50);
    expect(redistribucionSearchSchema.safeParse({ days: 45 }).success).toBe(false);
    expect(redistribucionSearchSchema.safeParse({ district: ['Centro'] }).success).toBe(false);
  });
});
