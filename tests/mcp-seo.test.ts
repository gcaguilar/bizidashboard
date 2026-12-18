import { describe, expect, it } from 'vitest';
import { DEFAULT_ROBOTS } from '@/lib/seo-head';
import { appRoutes, getIndexablePublicRouteRegistry } from '@/lib/routes';
import { Route } from '@/app/mcp';
import { resetInstanceConfig } from '@/lib/instance-config';

describe('/mcp SEO', () => {
  it('is indexable, canonical and included in the public sitemap registry', async () => {
    process.env.FEATURE_MCP = 'true';
    process.env.MCP_SERVER_URL = 'https://mcp.example.com/mcp';
    resetInstanceConfig();
    const head = await Route.options.head?.({} as never);

    expect(getIndexablePublicRouteRegistry()).toContainEqual(expect.objectContaining({
      id: 'mcp',
      href: appRoutes.mcp(),
    }));
    expect(head?.links).toContainEqual(expect.objectContaining({ rel: 'canonical' }));
    expect(head?.meta).toContainEqual(expect.objectContaining({ name: 'robots', content: DEFAULT_ROBOTS }));
    expect(head?.meta).toContainEqual(expect.objectContaining({ name: 'description', content: expect.stringContaining('asistente compatible') }));
    delete process.env.FEATURE_MCP;
    delete process.env.MCP_SERVER_URL;
    resetInstanceConfig();
  });
});
