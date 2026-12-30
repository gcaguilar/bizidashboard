import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy } from '@/lib/security/csp.mjs';
import {
  buildEmbedContentSecurityPolicy,
  isValidEmbedPath,
  resolveEmbedFrameAncestors,
  resolveEmbedFrameHeaders,
} from '@/lib/embed-policy';

const buildCspWithOptions = buildContentSecurityPolicy as unknown as (
  env?: Record<string, string | undefined>,
  options?: { frameAncestors?: string[] },
) => string;

describe('embed frame ancestor policy', () => {
  it('is closed by default and supports explicit HTTPS origin aliases', () => {
    expect(resolveEmbedFrameAncestors({})).toEqual([]);
    expect(resolveEmbedFrameAncestors({ EMBED_FRAME_ANCESTORS: '' })).toEqual([]);

    expect(
      resolveEmbedFrameAncestors({
        EMBED_FRAME_ANCESTORS:
          ' https://news.example.com/path,https://news.example.com,https://partner.example.org:8443/embed ',
      }),
    ).toEqual(['https://news.example.com', 'https://partner.example.org:8443']);

    expect(
      resolveEmbedFrameAncestors({
        CSP_FRAME_ANCESTORS_ORIGINS: 'https://one.example.com,https://two.example.com',
      }),
    ).toEqual(['https://one.example.com', 'https://two.example.com']);
  });

  it('ignores wildcard, HTTP, credentialed and malformed origins', () => {
    expect(
      resolveEmbedFrameAncestors({
        EMBED_FRAME_ANCESTORS: [
          '*',
          'https://*.example.com',
          'http://insecure.example.com',
          'https://user:pass@example.com',
          'javascript:alert(1)',
          'not-a-url',
          'https://safe.example.com',
        ].join(','),
      }),
    ).toEqual(['https://safe.example.com']);
  });

  it('accepts only the four published widget path shapes', () => {
    expect(isValidEmbedPath('/embed/estacion/123')).toBe(true);
    expect(isValidEmbedPath('/embed/barrio/centro')).toBe(true);
    expect(isValidEmbedPath('/embed/informe/2026-12')).toBe(true);
    expect(isValidEmbedPath('/embed/descubrimiento/weekend-pattern-2026-12')).toBe(true);

    expect(isValidEmbedPath('/')).toBe(false);
    expect(isValidEmbedPath('/embed')).toBe(false);
    expect(isValidEmbedPath('/embed/estacion')).toBe(false);
    expect(isValidEmbedPath('/embed/estacion/123/')).toBe(false);
    expect(isValidEmbedPath('/embed/estacion/123/extra')).toBe(false);
    expect(isValidEmbedPath('/embed/otra/123')).toBe(false);
    expect(isValidEmbedPath('/embed/estacion/..%2Fadmin')).toBe(false);
    expect(isValidEmbedPath('/embed/informe/2026-13')).toBe(false);
    expect(isValidEmbedPath('/en/embed/estacion/123')).toBe(false);
    expect(isValidEmbedPath('/api/stations')).toBe(false);
  });

  it('keeps frame-ancestors none in the global CSP and only overrides it explicitly', () => {
    const globalCsp = buildContentSecurityPolicy({});
    expect(globalCsp).toContain("frame-ancestors 'none'");
    expect(globalCsp).not.toContain('frame-ancestors https://');

    const configured = buildCspWithOptions(
      {},
      { frameAncestors: ['https://allowed.example.com', 'https://second.example.com'] },
    );
    expect(configured).toContain(
      "frame-ancestors https://allowed.example.com https://second.example.com",
    );

    const sanitized = buildCspWithOptions(
      {},
      { frameAncestors: ['http://bad.example.com', '*', 'https://ok.example.com/path'] },
    );
    expect(sanitized).toContain("frame-ancestors https://ok.example.com");
    expect(sanitized).not.toContain('bad.example.com');
    expect(sanitized).not.toContain('*');
  });

  it('allows embedding only for valid embed paths with configured HTTPS origins', () => {
    const env = { EMBED_FRAME_ANCESTORS: 'https://partner.example.com' };

    const embed = resolveEmbedFrameHeaders('/embed/estacion/123', env);
    expect(embed).toMatchObject({
      isEmbedPath: true,
      allowEmbedding: true,
      frameAncestors: ['https://partner.example.com'],
      xFrameOptions: null,
    });
    expect(embed.contentSecurityPolicy).toContain(
      'frame-ancestors https://partner.example.com',
    );

    const closedPath = resolveEmbedFrameHeaders('/embed/estacion/123', {});
    expect(closedPath).toMatchObject({
      isEmbedPath: true,
      allowEmbedding: false,
      frameAncestors: [],
      xFrameOptions: 'DENY',
    });
    expect(closedPath.contentSecurityPolicy).toContain("frame-ancestors 'none'");

    const nonEmbed = resolveEmbedFrameHeaders('/estadisticas/estaciones/123', env);
    expect(nonEmbed).toMatchObject({
      isEmbedPath: false,
      allowEmbedding: false,
      frameAncestors: [],
      xFrameOptions: 'DENY',
      contentSecurityPolicy: null,
    });

    const invalidEmbed = resolveEmbedFrameHeaders('/embed/otra/123', env);
    expect(invalidEmbed).toMatchObject({
      isEmbedPath: false,
      allowEmbedding: false,
      frameAncestors: [],
      xFrameOptions: 'DENY',
      contentSecurityPolicy: null,
    });
  });

  it('builds a locked-down embed CSP without scripts and with configured ancestors', () => {
    const csp = buildEmbedContentSecurityPolicy({
      EMBED_FRAME_ANCESTORS: 'https://news.example.com',
    });
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(csp).toContain("style-src 'unsafe-inline'");
    expect(csp).toContain('frame-ancestors https://news.example.com');
    expect(csp).not.toContain('posthog');
    expect(buildEmbedContentSecurityPolicy({})).toContain("frame-ancestors 'none'");
  });

  it('wires the real server entrypoint to the policy without relaxing other paths', () => {
    const source = readFileSync('ops/start-server.mjs', 'utf8');
    expect(source).toContain("resolveEmbedFrameHeaders(pathname, process.env)");
    expect(source).toContain("headers.set('X-Frame-Options', 'DENY')");
    expect(source).toContain("headers.delete('X-Frame-Options')");
    expect(source).toContain('embedHeaders.isEmbedPath');
    expect(source).toContain("CSP_HEADER === 'Content-Security-Policy-Report-Only'");
    expect(source).toContain('embedHeaders.allowEmbedding && !reportOnly');
    expect(source).toContain("if (!headers.has('Referrer-Policy'))");
    expect(source).toMatch(
      /addSecurityHeaders\(\s*new Response\('Internal Server Error'/,
    );
  });
});
