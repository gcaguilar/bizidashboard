import { serverHandlers } from '@tests/helpers/route-handlers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildFallbackOgCard } from '@/lib/og-cards';

const { resolveGrowthOgSvgMock, recordedOptions } = vi.hoisted(() => ({
  resolveGrowthOgSvgMock: vi.fn(),
  recordedOptions: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/lib/security/public-api-route', () => ({
  withPublicApiRoute: (
    options: Record<string, unknown>,
    handler: (args: { request: Request }) => Promise<Response>,
  ) => {
    recordedOptions.push(options);
    return handler;
  },
}));

vi.mock('@/lib/growth-og.server', () => ({
  resolveGrowthOgSvg: resolveGrowthOgSvgMock,
  buildGrowthFallbackOgCard: vi.fn(() => buildFallbackOgCard()),
}));

function buildRequest(url: string) {
  return { request: new Request(url) };
}

describe('GET /api/og/growth', () => {
  beforeEach(() => {
    resolveGrowthOgSvgMock.mockReset();
    resolveGrowthOgSvgMock.mockResolvedValue(buildFallbackOgCard());
  });

  it('expone GET con límites, caché corta y sin clave de API', async () => {
    const { Route } = await import('@/app/api/og/growth');
    expect(serverHandlers(Route).GET).toBeTypeOf('function');
    expect(recordedOptions[0]).toMatchObject({
      route: '/api/og/growth',
      routeGroup: 'api.og',
      namespace: 'public-og',
      limit: 60,
      windowMs: 60_000,
      requireApiKey: false,
      cacheControl: 'public, max-age=120, stale-while-revalidate=300',
    });
  });

  it('rechaza peticiones mal formadas sin reflejar el texto recibido', async () => {
    const { Route } = await import('@/app/api/og/growth');
    const handler = serverHandlers(Route).GET!;

    const missing = await handler(buildRequest('http://localhost/api/og/growth'));
    expect(missing.status).toBe(400);
    expect(missing.headers.get('cache-control')).toBe('no-store');

    const invalid = await handler(
      buildRequest(
        'http://localhost/api/og/growth?kind=destination&key=%3Cscript%3Ealert(1)%3C/script%3E',
      ),
    );
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get('cache-control')).toBe('no-store');
    const body = await invalid.text();
    expect(body).toBe('Invalid growth OG request');
    expect(body).not.toContain('script');
    expect(resolveGrowthOgSvgMock).not.toHaveBeenCalled();
  });

  it('pasa el objetivo parseado al resolvedor y sirve un PNG 1200x630', async () => {
    const { Route } = await import('@/app/api/og/growth');
    const handler = serverHandlers(Route).GET!;

    const response = await handler(
      buildRequest(
        'http://localhost/api/og/growth?kind=insight&key=2026%2F03%2Fweekend-pattern-2026-03',
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(resolveGrowthOgSvgMock).toHaveBeenCalledWith({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });

    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(Array.from(bytes.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    expect(view.getUint32(16)).toBe(1200);
    expect(view.getUint32(20)).toBe(630);
  });

  it('sirve la tarjeta genérica si el resolvedor falla', async () => {
    resolveGrowthOgSvgMock.mockRejectedValue(new Error('datos no disponibles'));
    const { Route } = await import('@/app/api/og/growth');
    const handler = serverHandlers(Route).GET!;

    const response = await handler(
      buildRequest('http://localhost/api/og/growth?kind=district&key=universidad'),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
  });

  it('accepts locale=en and passes it to the resolver (PNG 200)', async () => {
    const { Route } = await import('@/app/api/og/growth');
    const handler = serverHandlers(Route).GET!;

    const response = await handler(
      buildRequest(
        'http://localhost/api/og/growth?kind=destination&key=plaza-del-pilar&locale=en',
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(resolveGrowthOgSvgMock).toHaveBeenCalledWith(
      { kind: 'destination', slug: 'plaza-del-pilar' },
      undefined,
      'en',
    );
  });

  it('keeps the legacy Spanish resolver call without locale and with locale=es', async () => {
    const { Route } = await import('@/app/api/og/growth');
    const handler = serverHandlers(Route).GET!;
    resolveGrowthOgSvgMock.mockClear();

    await handler(
      buildRequest('http://localhost/api/og/growth?kind=district&key=universidad'),
    );
    expect(resolveGrowthOgSvgMock).toHaveBeenLastCalledWith({
      kind: 'district',
      slug: 'universidad',
    });

    await handler(
      buildRequest(
        'http://localhost/api/og/growth?kind=district&key=universidad&locale=es',
      ),
    );
    expect(resolveGrowthOgSvgMock).toHaveBeenLastCalledWith({
      kind: 'district',
      slug: 'universidad',
    });
  });

  it('rejects an unknown locale with 400 and no-store without calling the resolver', async () => {
    resolveGrowthOgSvgMock.mockReset();
    const { Route } = await import('@/app/api/og/growth');
    const handler = serverHandlers(Route).GET!;

    const response = await handler(
      buildRequest('http://localhost/api/og/growth?kind=district&key=universidad&locale=fr'),
    );

    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toBe('Invalid growth OG request');
    expect(resolveGrowthOgSvgMock).not.toHaveBeenCalled();
  });
});
