import { serverHandlers } from '@tests/helpers/route-handlers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SITE_URL = 'https://datosbizi.com';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('APP_URL', SITE_URL);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('llms discovery routes', () => {
  it('serves llms.txt with discovery pointers', async () => {
    const { Route } = await import('@/app/llms[.]txt');
    const handler = serverHandlers(Route).GET!;
    const response = await handler({ request: new Request('http://localhost/llms.txt') });
    const body = await response.text();

    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(body).toContain(`${SITE_URL}/sitemap.xml`);
    expect(body).toContain(`${SITE_URL}/llms-full.txt`);
    expect(body).toContain(`${SITE_URL}/api/openapi.json`);
  });

  it('serves llms-full.txt with seo pages and api surface', async () => {
    const { Route } = await import('@/app/llms-full[.]txt');
    const handler = serverHandlers(Route).GET!;
    const response = await handler({ request: new Request('http://localhost/llms-full.txt') });
    const body = await response.text();

    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(body).toContain(`${SITE_URL}/estadisticas/estaciones`);
    expect(body).toContain(`GET ${SITE_URL}/api/status`);
    expect(body).toContain('## Guidance for AI Assistants');
    expect(body).not.toContain(`${SITE_URL}/uso-bizi-por-estacion`);
    expect(body).not.toContain(`${SITE_URL}/comparar`);
  });

  it('omits disabled feature routes from llms discovery files', async () => {
    const { buildLlmsTxt } = await import('@/app/llms[.]txt');
    const llms = buildLlmsTxt();
    expect(llms).not.toContain(`${SITE_URL}/wrapped`);
    expect(llms).not.toContain(`${SITE_URL}/mcp`);
    expect(llms).not.toContain(`${SITE_URL}/biciradar`);

    const { Route } = await import('@/app/llms-full[.]txt');
    const handler = serverHandlers(Route).GET!;
    const response = await handler({ request: new Request('http://localhost/llms-full.txt') });
    const full = await response.text();
    expect(full).not.toContain(`${SITE_URL}/wrapped`);
    expect(full).not.toContain(`${SITE_URL}/mcp`);
    expect(full).not.toContain(`${SITE_URL}/biciradar`);
  });

  it('includes enabled feature routes in llms discovery files', async () => {
    vi.stubEnv('FEATURE_WRAPPED', 'true');
    vi.stubEnv('FEATURE_MCP', 'true');
    vi.stubEnv('FEATURE_BICIRADAR_PROMO', 'true');
    vi.resetModules();

    const { buildLlmsTxt } = await import('@/app/llms[.]txt');
    const llms = buildLlmsTxt();
    expect(llms).toContain(`${SITE_URL}/wrapped`);
    expect(llms).toContain(`${SITE_URL}/mcp`);
    expect(llms).toContain(`${SITE_URL}/biciradar`);
  });
});
