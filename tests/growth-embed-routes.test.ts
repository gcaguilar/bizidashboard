import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverHandlers } from '@tests/helpers/route-handlers';

const mocks = vi.hoisted(() => ({
  loadEmbedStation: vi.fn(),
  loadEmbedDistrict: vi.fn(),
  loadEmbedReport: vi.fn(),
  loadEmbedInsight: vi.fn(),
  consumeRateLimit: vi.fn(),
  getRateLimitHeaders: vi.fn(),
}));

vi.mock('@/lib/embed-data', () => ({
  loadEmbedStation: mocks.loadEmbedStation,
  loadEmbedDistrict: mocks.loadEmbedDistrict,
  loadEmbedReport: mocks.loadEmbedReport,
  loadEmbedInsight: mocks.loadEmbedInsight,
}));

vi.mock('@/lib/security/rate-limit', () => ({
  consumeRateLimit: mocks.consumeRateLimit,
  getRateLimitHeaders: mocks.getRateLimitHeaders,
}));

vi.mock('@/lib/security/http', () => ({
  getClientIp: () => '203.0.113.10',
}));

import { Route as StationRoute } from '@/app/embed/estacion/$id';
import { Route as DistrictRoute } from '@/app/embed/barrio/$slug';
import { Route as ReportRoute } from '@/app/embed/informe/$mes';
import { Route as InsightRoute } from '@/app/embed/descubrimiento/$slug';

function embedModel(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'station',
    eyebrow: 'Estación',
    title: 'Plaza <España>',
    subtitle: 'Centro',
    badge: 'Disponible',
    stats: [{ label: 'Bicis', value: '8' }],
    summary: 'Resumen público',
    canonicalPath: '/estadisticas/estaciones/101',
    updatedAt: '2026-12-30T10:15:00.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('APP_URL', 'https://datosbizi.com');
  vi.stubEnv('EMBED_FRAME_ANCESTORS', 'https://partner.example.com');
  mocks.consumeRateLimit.mockResolvedValue({
    allowed: true,
    limit: 60,
    remaining: 59,
    resetAt: Date.now() + 60_000,
    retryAfterSeconds: 0,
    backend: 'bypass',
  });
  mocks.getRateLimitHeaders.mockReturnValue({
    'X-RateLimit-Limit': '60',
    'X-RateLimit-Remaining': '59',
  });
  mocks.loadEmbedStation.mockResolvedValue(embedModel());
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('embed route handlers', () => {
  it('serves an escaped noindex station widget with embed CSP and short cache', async () => {
    const handler = serverHandlers(StationRoute).GET;
    const response = await handler({
      request: new Request('https://datosbizi.com/embed/estacion/101?tema=oscuro'),
      params: { id: '101' },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toContain('public');
    const csp = response.headers.get('content-security-policy');
    expect(csp).toContain('frame-ancestors https://partner.example.com');
    expect(csp).toContain("script-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(response.headers.get('x-frame-options')).toBeNull();
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('x-ratelimit-limit')).toBeNull();
    expect(response.headers.get('x-ratelimit-remaining')).toBeNull();
    expect(mocks.loadEmbedStation).toHaveBeenCalledWith('101');

    const html = await response.text();
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('Plaza &lt;España&gt;');
    expect(html).not.toContain('Plaza <España>');
    expect(html).toContain('href="https://datosbizi.com/estadisticas/estaciones/101"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('returns a safe noindex 404 for unknown or malformed content', async () => {
    mocks.loadEmbedStation.mockResolvedValue(null);
    const handler = serverHandlers(StationRoute).GET;
    const response = await handler({
      request: new Request('https://datosbizi.com/embed/estacion/missing'),
      params: { id: 'missing' },
    });

    expect(response.status).toBe(404);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toContain('public');
    expect(response.headers.get('x-ratelimit-limit')).toBeNull();
    expect(response.headers.get('x-frame-options')).toBeNull();
    const html = await response.text();
    expect(html).toContain('No hemos encontrado este contenido público');
    expect(html).not.toContain('<script');
  });

  it('serves district, report and insight widgets with route-specific cache and params', async () => {
    mocks.loadEmbedDistrict.mockResolvedValue(
      embedModel({ kind: 'district', canonicalPath: '/estadisticas/barrios/centro' }),
    );
    const districtResponse = await serverHandlers(DistrictRoute).GET({
      request: new Request('https://datosbizi.com/embed/barrio/centro?theme=light'),
      params: { slug: 'centro' },
    });
    expect(districtResponse.status).toBe(200);
    expect(mocks.loadEmbedDistrict).toHaveBeenCalledWith('centro');
    expect(await districtResponse.text()).toContain('data-theme="light"');

    mocks.loadEmbedReport.mockResolvedValue(
      embedModel({ kind: 'report', canonicalPath: '/informes/2020-01' }),
    );
    const closedReport = await serverHandlers(ReportRoute).GET({
      request: new Request('https://datosbizi.com/embed/informe/2020-01'),
      params: { mes: '2020-01' },
    });
    expect(closedReport.status).toBe(200);
    expect(closedReport.headers.get('cache-control')).toContain('s-maxage=3600');
    expect(mocks.loadEmbedReport).toHaveBeenCalledWith('2020-01');

    const currentMonth = new Date().toISOString().slice(0, 7);
    mocks.loadEmbedReport.mockResolvedValue(
      embedModel({ kind: 'report', canonicalPath: `/informes/${currentMonth}` }),
    );
    const liveReport = await serverHandlers(ReportRoute).GET({
      request: new Request(`https://datosbizi.com/embed/informe/${currentMonth}`),
      params: { mes: currentMonth },
    });
    expect(liveReport.headers.get('cache-control')).toContain('s-maxage=120');

    mocks.loadEmbedInsight.mockResolvedValue(
      embedModel({ kind: 'insight', canonicalPath: '/descubre/2026/03/weekend-pattern-2026-03' }),
    );
    const insightResponse = await serverHandlers(InsightRoute).GET({
      request: new Request(
        'https://datosbizi.com/embed/descubrimiento/weekend-pattern-2026-03?mes=2026-03',
      ),
      params: { slug: 'weekend-pattern-2026-03' },
    });
    expect(insightResponse.status).toBe(200);
    expect(insightResponse.headers.get('cache-control')).toContain('s-maxage=600');
    expect(mocks.loadEmbedInsight).toHaveBeenCalledWith('weekend-pattern-2026-03', {
      monthKey: '2026-03',
    });
  });

  it('returns a non-indexable 429 when the consumption limit is exhausted', async () => {
    mocks.consumeRateLimit.mockResolvedValue({
      allowed: false,
      limit: 60,
      remaining: 0,
      resetAt: Date.now() + 30_000,
      retryAfterSeconds: 30,
      backend: 'redis',
    });
    mocks.getRateLimitHeaders.mockReturnValue({
      'X-RateLimit-Limit': '60',
      'X-RateLimit-Remaining': '0',
    });

    const response = await serverHandlers(StationRoute).GET({
      request: new Request('https://datosbizi.com/embed/estacion/101'),
      params: { id: '101' },
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('x-ratelimit-limit')).toBe('60');
    expect(mocks.loadEmbedStation).not.toHaveBeenCalled();
    expect(await response.text()).toContain('Demasiadas solicitudes');
  });

  it('fails closed when the rate limiter throws', async () => {
    mocks.consumeRateLimit.mockRejectedValueOnce(new Error('redis timeout'));
    const response = await serverHandlers(StationRoute).GET({
      request: new Request('https://datosbizi.com/embed/estacion/101'),
      params: { id: '101' },
    });

    expect(response.status).toBe(429);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('retry-after')).toBe('60');
    expect(mocks.loadEmbedStation).not.toHaveBeenCalled();
    expect(await response.text()).toContain('Demasiadas solicitudes');
  });

  it('keeps X-Frame-Options when CSP is report-only and uses a strict report-only policy', async () => {
    vi.stubEnv('CSP_REPORT_ONLY', 'true');
    const response = await serverHandlers(StationRoute).GET({
      request: new Request('https://datosbizi.com/embed/estacion/101'),
      params: { id: '101' },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-security-policy')).toBeNull();
    const reportOnly = response.headers.get('content-security-policy-report-only');
    expect(reportOnly).toContain("script-src 'none'");
    expect(reportOnly).toContain('frame-ancestors https://partner.example.com');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });

  it('keeps X-Frame-Options closed when no embed ancestors are configured', async () => {
    vi.stubEnv('EMBED_FRAME_ANCESTORS', '');
    const response = await serverHandlers(StationRoute).GET({
      request: new Request('https://datosbizi.com/embed/estacion/101'),
      params: { id: '101' },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('content-security-policy')).toContain(
      "frame-ancestors 'none'",
    );
  });

  it('does not let query-string variants escape the same IP rate-limit bucket', async () => {
    const handler = serverHandlers(StationRoute).GET;
    await handler({
      request: new Request('https://datosbizi.com/embed/estacion/101?tema=dark&v=1'),
      params: { id: '101' },
    });
    await handler({
      request: new Request('https://datosbizi.com/embed/estacion/101?tema=light&v=2'),
      params: { id: '101' },
    });

    expect(mocks.consumeRateLimit).toHaveBeenCalledTimes(2);
    for (const [options] of mocks.consumeRateLimit.mock.calls) {
      expect(options).toMatchObject({
        namespace: 'public-embed',
        identifierParts: ['203.0.113.10'],
      });
    }
  });

  it('degrades loader failures to a safe 404 without leaking errors', async () => {
    mocks.loadEmbedStation.mockRejectedValue(new Error('DATABASE_URL=postgres://secret'));
    const response = await serverHandlers(StationRoute).GET({
      request: new Request('https://datosbizi.com/embed/estacion/101'),
      params: { id: '101' },
    });
    expect(response.status).toBe(404);
    const html = await response.text();
    expect(html).not.toContain('DATABASE_URL');
    expect(html).not.toContain('postgres://');
  });
});
