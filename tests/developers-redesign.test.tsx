// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  useLocationMock,
  trackEventMock,
  fetchAvailableDataMonthsMock,
  fetchSharedDatasetSnapshotMock,
  fetchStatusMock,
} = vi.hoisted(() => ({
  useLocationMock: vi.fn(() => ({ pathname: '/developers', publicHref: '/developers' })),
  trackEventMock: vi.fn(),
  fetchAvailableDataMonthsMock: vi.fn(),
  fetchSharedDatasetSnapshotMock: vi.fn(),
  fetchStatusMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return { ...actual, useLocation: useLocationMock };
});

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    handler: (fn: () => unknown) => fn,
  }),
}));

vi.mock('@/lib/analytics', async () => {
  const actual = await vi.importActual<typeof import('@/lib/analytics')>('@/lib/analytics');
  return { ...actual, trackEvent: trackEventMock };
});

vi.mock('@/lib/api', () => ({
  fetchAvailableDataMonths: fetchAvailableDataMonthsMock,
  fetchSharedDatasetSnapshot: fetchSharedDatasetSnapshotMock,
  fetchStatus: fetchStatusMock,
}));

import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEVELOPER_ANCHORS,
  DEVELOPER_ENDPOINTS,
  DEVELOPER_ENDPOINT_GROUPS,
  getDeveloperAcademicUses,
  getDeveloperAccessPaths,
  getDeveloperAccessPolicies,
  getDeveloperChangelog,
  getDeveloperCitation,
  getDeveloperCodeExamples,
  getDeveloperCsvDownloads,
  getDeveloperEndpointAnchorId,
  getDeveloperMethodologyLinks,
  getDeveloperRelatedLinks,
  getDeveloperResourceLinks,
  getDeveloperUseCases,
} from '@/app/developers/_components/developers-content';
import { DeveloperCodeExamples } from '@/app/developers/_components/DeveloperCodeExamples';
import { DeveloperCopyButton } from '@/app/developers/_components/DeveloperCopyButton';

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

const EXAMPLE_SITE = 'https://datosbizi.example';
const examples = getDeveloperCodeExamples(EXAMPLE_SITE);

beforeEach(() => {
  vi.clearAllMocks();
  useLocationMock.mockReturnValue({ pathname: '/developers', publicHref: '/developers' });
  fetchSharedDatasetSnapshotMock.mockResolvedValue({
    source: {
      provider: 'Bici pública Zaragoza GBFS',
      gbfsDiscoveryUrl: 'https://gbfs.example/discovery.json',
    },
    coverage: {
      firstRecordedAt: '2026-01-01T00:00:00.000Z',
      lastRecordedAt: '2026-03-31T10:00:00.000Z',
      totalSamples: 1200,
      totalStations: 120,
      totalDays: 90,
      generatedAt: '2026-03-31T10:05:00.000Z',
    },
    lastUpdated: {
      lastSampleAt: '2026-03-31T10:00:00.000Z',
      generatedAt: '2026-03-31T10:05:00.000Z',
    },
    stats: {
      totalSamples: 1200,
      totalStations: 120,
      totalDays: 90,
      generatedAt: '2026-03-31T10:05:00.000Z',
    },
    pipeline: {
      pipeline: {
        lastSuccessfulPoll: '2026-03-31T10:00:00.000Z',
        totalRowsCollected: 1200,
        pollsLast24Hours: 4,
        validationErrors: 0,
        consecutiveFailures: 0,
        lastDataFreshness: true,
        lastStationCount: 120,
        averageStationsPerPoll: 120,
        healthStatus: 'healthy',
        healthReason: null,
      },
      quality: {
        freshness: {
          isFresh: true,
          lastUpdated: '2026-03-31T10:00:00.000Z',
          maxAgeSeconds: 3600,
        },
        volume: {
          recentStationCount: 120,
          averageStationsPerPoll: 120,
          expectedRange: { min: 100, max: 140 },
        },
        lastCheck: null,
      },
      system: {
        uptime: '2026-03-01T00:00:00.000Z',
        version: '1.0.0',
        environment: 'test',
      },
      operations: {
        cache: { configured: true, available: true, backend: 'redis' },
        recentCollections: [],
        security: {
          failedAuthLast24Hours: 0,
          rateLimitedLast24Hours: 0,
          refreshTokenReuseLast24Hours: 0,
        },
      },
      timestamp: '2026-03-31T10:05:00.000Z',
    },
    dataState: 'ok',
  });
  fetchStatusMock.mockResolvedValue({
    pipeline: { healthStatus: 'healthy' },
    dataState: 'ok',
  });
  fetchAvailableDataMonthsMock.mockResolvedValue({
    months: ['2026-03'],
    generatedAt: '2026-03-31T10:05:00.000Z',
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('developers API catalog audit', () => {
  it('documents real public, auth, mobile and ops endpoints including predictions', () => {
    const paths = DEVELOPER_ENDPOINTS.map((endpoint) => endpoint.path);
    for (const path of [
      '/api/status',
      '/api/stations',
      '/api/rankings',
      '/api/alerts',
      '/api/alerts/history',
      '/api/patterns',
      '/api/heatmap',
      '/api/mobility',
      '/api/history',
      '/api/predictions',
      '/api/reports',
      '/api/rebalancing-report',
      '/api/openapi.json',
      '/api/app-versions',
      '/api/version',
      '/api/health/live',
      '/api/health/ready',
      '/api/auth/session',
      '/api/developer/keys',
      '/api/developer/register',
      '/api/developer/revoke',
      '/api/install/register',
      '/api/token/refresh',
      '/api/geo/search',
      '/api/geo/reverse',
      '/api/collect',
      '/api/relay',
    ]) {
      expect(paths, path).toContain(path);
    }
    expect(DEVELOPER_ENDPOINT_GROUPS.map((group) => group.id)).toEqual([
      'public-data',
      'public-meta',
      'developer',
      'mobile',
      'ops',
    ]);
    expect(DEVELOPER_ENDPOINTS.length).toBeGreaterThan(DEVELOPER_ENDPOINT_GROUPS.length);
    expect(getDeveloperEndpointAnchorId('/api/predictions', 'GET')).toBe(
      'endpoint-get-api-predictions',
    );
  });

  it('matches the real gating rules and does not repeat stale claims', () => {
    const historyRoute = readSource('src/app/api/history/index.ts');
    const mobilityRoute = readSource('src/app/api/mobility/index.ts');
    const alertsHistoryRoute = readSource('src/app/api/alerts/history/route.ts');
    const rebalancingRoute = readSource('src/app/api/rebalancing-report/index.ts');

    expect(historyRoute).toContain('requireApiKey: false');
    expect(mobilityRoute).toContain('requireApiKey: false');
    expect(alertsHistoryRoute).toContain('limit > 500');
    expect(rebalancingRoute).toContain("format === 'csv'");
    expect(rebalancingRoute).toContain('days > 30');

    const alertsHistory = DEVELOPER_ENDPOINTS.find((endpoint) => endpoint.path === '/api/alerts/history')!;
    expect(alertsHistory.notes).toMatch(/limit > 500/);
    expect(alertsHistory.notes).toMatch(/limit.*2000/i);

    const rebalancing = DEVELOPER_ENDPOINTS.find(
      (endpoint) => endpoint.path === '/api/rebalancing-report',
    )!;
    expect(rebalancing.notes).toMatch(/csv/i);
    expect(rebalancing.notes).toMatch(/60\/90/);

    const history = DEVELOPER_ENDPOINTS.find((endpoint) => endpoint.path === '/api/history')!;
    expect(history.notes).toContain('público');
    expect(history.notes).toContain('no requiere clave');

    const mobility = DEVELOPER_ENDPOINTS.find((endpoint) => endpoint.path === '/api/mobility')!;
    expect(mobility.notes).toContain('sin clave');

    const policyText = [
      ...getDeveloperAccessPolicies().flatMap((policy) => [policy.label, policy.title, policy.detail]),
      ...DEVELOPER_ENDPOINTS.flatMap((endpoint) => [endpoint.auth, endpoint.notes ?? '']),
      ...getDeveloperChangelog({
        apiVersion: '0.5.0',
        datasetVersion: 'cov-test',
        totalDays: 10,
        totalSamples: 100,
      }),
    ].join('\n');

    expect(policyText).not.toMatch(/X-Request-Id/i);
    expect(policyText).not.toMatch(/HMAC/i);
    expect(policyText).not.toMatch(/movilidad extendida[^.]*requiere/i);
    expect(policyText).toMatch(/Ed25519/);
    expect(policyText).toMatch(/15 a 60/);
    expect(policyText).toMatch(/limit > 500/);
    expect(policyText).toMatch(/60\/90/);
    expect(policyText).not.toMatch(/BiziDashboard/);
    expect(policyText).not.toMatch(/API publica|documentacion|historico agregado|Version API|Limites y politicas|Licencia del codigo/);
  });

  it('offers runnable code examples for cURL, Python and JavaScript without false auth', () => {
    expect(examples.curl).toContain(`curl`);
    expect(examples.curl).toContain(`${EXAMPLE_SITE}/api/status`);
    expect(examples.curl).not.toContain('x-api-key');
    expect(examples.curl).not.toContain('X-Request-Id');
    expect(examples.curl).not.toContain('/api/history');
    expect(examples.python).toContain('import requests');
    expect(examples.python).toContain(`${EXAMPLE_SITE}/api/status`);
    expect(examples.javascript).toContain('await fetch(');
    expect(examples.javascript).toContain(`${EXAMPLE_SITE}/api/status`);
    expect(examples.javascript).toContain('response.ok');
  });

  it('exposes research, development and visualization access paths and resources', () => {
    const accessPaths = getDeveloperAccessPaths();
    expect(accessPaths.map((access) => access.title)).toEqual([
      'Investigar',
      'Desarrollar',
      'Visualizar',
    ]);
    for (const access of accessPaths) {
      expect(access.links.length, access.id).toBeGreaterThan(0);
    }

    const downloads = getDeveloperCsvDownloads();
    expect(downloads.map((item) => item.href)).toEqual(
      expect.arrayContaining([
        '/api/stations?format=csv',
        '/api/rankings?type=availability&limit=200&format=csv',
        '/api/status?format=csv',
        '/api/history?format=csv',
        '/api/alerts/history?format=csv&state=all&limit=500',
      ]),
    );
    expect(downloads.some((item) => item.label === 'Histórico diario')).toBe(true);
    expect(downloads.some((item) => item.label === 'Historial de alertas')).toBe(true);

    const resources = getDeveloperResourceLinks();
    expect(resources.map((item) => item.href)).toEqual(
      expect.arrayContaining([
        '/api/openapi.json',
        '/metodologia#registro-metricas',
        '/api/app-versions',
        '/api/version',
      ]),
    );

    const methodology = getDeveloperMethodologyLinks();
    expect(methodology.map((item) => item.href)).toEqual(
      expect.arrayContaining([
        '/metodologia#registro-metricas',
        '/metodologia#estados-cobertura',
        '/metodologia#vocabulario',
      ]),
    );
    expect(methodology.some((item) => item.href === `#${DEVELOPER_ANCHORS.versions}`)).toBe(true);

    expect(getDeveloperUseCases()).toHaveLength(4);
    expect(getDeveloperAcademicUses().length).toBeGreaterThanOrEqual(3);
    expect(getDeveloperRelatedLinks()).toHaveLength(4);
    expect(getDeveloperRelatedLinks().map((link) => link.href)).toEqual([
      '/metodologia',
      '/estado',
      '/informes',
      '/mcp',
    ]);
  });

  it('builds the citation with dynamic instance and dataset data', () => {
    const citation = getDeveloperCitation({
      brandName: 'DatosBizi',
      cityName: 'Zaragoza',
      datasetVersion: 'cov-20260331-1200',
      consultedAtLabel: '31/03/2026',
      sourceUrl: 'https://gbfs.example/discovery.json',
    });
    expect(citation).toBe(
      'DatosBizi Zaragoza, datos históricos agregados (versión cov-20260331-1200), consultado el 31/03/2026. Fuente primaria: https://gbfs.example/discovery.json',
    );
  });
});

describe('developers server payload', () => {
  it('returns the audited catalog, examples, downloads, versions and related links', async () => {
    vi.stubEnv('APP_URL', EXAMPLE_SITE);
    vi.stubEnv('BRAND_NAME', 'DatosBizi');
    vi.stubEnv('CITY_NAME', 'Zaragoza');
    const { getDevelopersPageData } = await import('@/server-functions/developers');
    const data = (await getDevelopersPageData()) as {
      siteUrl: string;
      cityName: string;
      systemName: string;
      breadcrumbs: Array<{ label: string; href: string | null }>;
      endpointDocs: typeof DEVELOPER_ENDPOINTS;
      endpointGroups: typeof DEVELOPER_ENDPOINT_GROUPS;
      codeExamples: { curl: string; python: string; javascript: string };
      curlExamples: string[];
      pythonExample: string;
      jsExample: string;
      csvDownloads: Array<{ label: string; href: string; detail: string }>;
      accessPaths: Array<{ title: string }>;
      accessPolicies: Array<{ label: string; title: string; detail: string }>;
      academicUses: string[];
      relatedLinks: Array<{ href: string }>;
      citationText: string;
      changelog: string[];
      datasetVersion: string;
      apiVersion: string;
      latestMonth: string | null;
    };

    expect(data.siteUrl).toBe(EXAMPLE_SITE);
    expect(data.cityName).toBe('Zaragoza');
    expect(data.systemName).toBeTruthy();
    expect(data.breadcrumbs.map((item) => item.label)).toEqual(['Inicio', 'API y datos abiertos']);
    expect(data.endpointDocs).toEqual(DEVELOPER_ENDPOINTS);
    expect(data.endpointDocs.some((endpoint) => endpoint.path === '/api/predictions')).toBe(true);
    expect(data.endpointGroups).toEqual(DEVELOPER_ENDPOINT_GROUPS);
    expect(data.codeExamples).toEqual(getDeveloperCodeExamples(EXAMPLE_SITE));
    expect(data.curlExamples).toEqual([data.codeExamples.curl]);
    expect(data.pythonExample).toBe(data.codeExamples.python);
    expect(data.jsExample).toBe(data.codeExamples.javascript);
    expect(data.csvDownloads.some((item) => item.href === '/api/history?format=csv')).toBe(true);
    expect(data.csvDownloads.some((item) => item.href.includes('/api/alerts/history'))).toBe(true);
    expect(data.accessPaths.map((item) => item.title)).toEqual([
      'Investigar',
      'Desarrollar',
      'Visualizar',
    ]);
    expect(data.accessPolicies.length).toBe(6);
    expect(data.academicUses.length).toBeGreaterThanOrEqual(3);
    expect(data.relatedLinks).toHaveLength(4);
    expect(data.citationText).toContain('DatosBizi Zaragoza');
    expect(data.citationText).toContain(data.datasetVersion);
    expect(data.changelog.join('\n')).not.toContain('X-Request-Id');
    expect(data.latestMonth).toBe('2026-03');
    expect(data.apiVersion).toBe('0.5.0');
  });
});

describe('developers code examples interaction', () => {
  function mockClipboard(writeText: ReturnType<typeof vi.fn>) {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  }

  it('switches between cURL, Python and JavaScript tabs with copy buttons', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    const { container } = render(<DeveloperCodeExamples examples={examples} />);

    expect(screen.getByRole('tab', { name: 'cURL' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Python' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'JavaScript' })).toBeTruthy();
    expect(container.textContent).toContain(examples.curl);

    fireEvent.click(screen.getByRole('tab', { name: 'Python' }));
    expect(container.textContent).toContain(examples.python);

    fireEvent.click(screen.getByRole('tab', { name: 'JavaScript' }));
    expect(container.textContent).toContain(examples.javascript);

    fireEvent.click(screen.getByRole('button', { name: 'Copiar ejemplo en JavaScript' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(examples.javascript));
    expect(await screen.findByText('Ejemplo copiado al portapapeles.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copiar ejemplo en JavaScript' }).textContent).toBe(
      'Copiado',
    );
    expect(trackEventMock).toHaveBeenCalled();
  });

  it('shows a visible fallback when clipboard copying fails', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    render(<DeveloperCodeExamples examples={examples} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copiar ejemplo en cURL' }));
    expect(
      await screen.findByText('No se pudo copiar. Selecciona el texto y cópialo manualmente.'),
    ).toBeTruthy();
  });

  it('copies the academic citation from its own control', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    const citation = 'Cita de prueba con versión y fecha';
    render(
      <DeveloperCopyButton
        value={citation}
        label="Copiar cita"
        copiedLabel="Cita copiada"
        ctaId="copy_citation"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Copiar cita' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(citation));
    expect(await screen.findByText('Copiado al portapapeles.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copiar cita' }).textContent).toBe('Cita copiada');
  });

  it('keeps the page on InteriorHeader and RelatedContent with design tokens', () => {
    const source = readSource('src/app/developers.tsx');
    expect(source).toContain('InteriorHeader');
    expect(source).toContain('RelatedContent');
    expect(source).toContain('DeveloperCodeExamples');
    expect(source).toContain('DeveloperCopyButton');
    expect(source).toContain('API pública');
    expect(source).toContain('Histórico, CSV y versiones de datos');
    expect(source).toContain('Para qué sirve esta API hoy');
    expect(source).toContain('getBrandName()');
    expect(source).toContain('buildSeoHead');
    expect(source).toContain('buildBreadcrumbStructuredData(breadcrumbs)');
    expect(source).not.toMatch(/API publica|La documentacion|historico agregado|BiziDashboard|Version API|Ultima generacion|Limites y politicas|Licencia del codigo/);
    expect(source).not.toMatch(/bg-black|text-red-|#[0-9a-fA-F]{6}/);
  });

  it('renders static markup for the access anchors and methodological sections', () => {
    const html = renderToStaticMarkup(<DeveloperCodeExamples examples={examples} />);
    expect(html).toContain('id="primeros-pasos"');
    expect(html).toContain('cURL');
    expect(html).toContain('Python');
    expect(html).toContain('JavaScript');
    expect(html).toContain('Copiar');
  });
});
