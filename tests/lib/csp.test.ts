import { describe, expect, it } from 'vitest';
import {
  buildContentSecurityPolicy,
  getContentSecurityPolicyHeader,
  resolveExternalServiceConfig,
} from '@/lib/security/csp.mjs';

describe('content security policy', () => {
  it('allows PostHog EU ingestion and asset origins only when a key is configured', () => {
    const withoutKey = buildContentSecurityPolicy({});
    expect(withoutKey).not.toContain('posthog.com');

    const policy = buildContentSecurityPolicy({
      POSTHOG_KEY: 'ph_project_token',
      POSTHOG_HOST: 'https://eu.i.posthog.com',
      SENTRY_DSN: 'https://public-key@errors.example.org/123',
    });

    expect(policy).toContain('https://eu.i.posthog.com');
    expect(policy).toContain('https://eu-assets.i.posthog.com');
    expect(policy).toContain('https://errors.example.org');
    expect(policy).not.toContain('cloud.umami.is');
    expect(policy).not.toContain('api-gateway.umami.dev');
    expect(policy).not.toContain('*.ingest.sentry.io');
  });

  it('derives the configured PostHog host origin and removes duplicates', () => {
    const policy = buildContentSecurityPolicy({
      POSTHOG_KEY: 'ph_project_token',
      POSTHOG_HOST: 'https://ingest.example.net/custom/path',
      CSP_CONNECT_SRC_ORIGINS: 'https://ingest.example.net',
    });

    expect(policy.match(/https:\/\/ingest\.example\.net/g)).toHaveLength(2);
  });

  it('supports controlled additional origins and removes duplicates', () => {
    const policy = buildContentSecurityPolicy({
      CSP_SCRIPT_SRC_ORIGINS: 'https://cdn.example.com, https://cdn.example.com/path',
      CSP_CONNECT_SRC_ORIGINS: 'https://api.example.com',
    });

    expect(policy.match(/https:\/\/cdn\.example\.com/g)).toHaveLength(1);
    expect(policy).toContain('https://api.example.com');
  });

  it('does not allow a feedback iframe until one is configured', () => {
    const policy = buildContentSecurityPolicy({});

    expect(policy).not.toContain('https://tally.so');
    expect(policy).toContain("frame-src 'self'");
  });

  it('frames the configured feedback origin and controlled extra origins without duplicates', () => {
    const policy = buildContentSecurityPolicy({
      NEXT_PUBLIC_FEEDBACK_URL: 'https://forms.example.com/embed/abc',
      CSP_FRAME_SRC_ORIGINS: 'https://frames.example.net, https://forms.example.com/otra',
    });

    expect(policy).toContain('https://forms.example.com');
    expect(policy).toContain('https://frames.example.net');
    expect(policy.match(/https:\/\/forms\.example\.com/g)).toHaveLength(1);
  });

  it('ignores an invalid feedback url instead of failing startup', () => {
    const policy = buildContentSecurityPolicy({
      NEXT_PUBLIC_FEEDBACK_URL: 'not-a-url',
    });

    expect(policy).toContain("frame-src 'self'");
    expect(policy).not.toContain('not-a-url');
  });

  it('uses a custom PostHog asset origin without adding the EU asset host', () => {
    const policy = buildContentSecurityPolicy({
      POSTHOG_KEY: 'ph_project_token',
      POSTHOG_HOST: 'https://ingest.example.net',
      POSTHOG_ASSET_ORIGIN: 'https://assets.example.net',
    });

    expect(policy).toContain('https://ingest.example.net');
    expect(policy).toContain('https://assets.example.net');
    expect(policy).not.toContain('https://eu-assets.i.posthog.com');
  });

  it('allows configured runtime map origins', () => {
    const policy = buildContentSecurityPolicy({
      MAP_TILE_URLS_LIGHT: 'https://tiles.example.com/{z}/{x}/{y}.png',
      MAP_STYLE_URL_DARK: 'https://styles.example.com/dark',
    });

    expect(policy).toContain('https://tiles.example.com');
    expect(policy).toContain('https://styles.example.com');
  });

  it('rejects invalid configured URLs', () => {
    expect(() =>
      buildContentSecurityPolicy({
        POSTHOG_KEY: 'ph_project_token',
        POSTHOG_HOST: 'javascript:alert(1)',
      })
    ).toThrow(/http or https/);
    expect(() =>
      buildContentSecurityPolicy({ CSP_CONNECT_SRC_ORIGINS: 'not-a-url' })
    ).toThrow(/valid absolute URL/);
  });

  it('uses report-only only when explicitly enabled', () => {
    expect(getContentSecurityPolicyHeader({ CSP_REPORT_ONLY: 'true' })).toBe(
      'Content-Security-Policy-Report-Only'
    );
    expect(getContentSecurityPolicyHeader({ CSP_REPORT_ONLY: 'false' })).toBe(
      'Content-Security-Policy'
    );
  });

  it('does not allowlist the EU asset CDN when the PostHog host is invalid', () => {
    const config = resolveExternalServiceConfig({
      POSTHOG_KEY: 'ph_project_token',
      POSTHOG_HOST: 'not-a-url',
    });

    expect(config.posthogAssetOrigin).toBe('');
    expect(config.posthogHost).toBe('not-a-url');
  });

  it('exposes configured map and feedback origins in the external services config', () => {
    const config = resolveExternalServiceConfig({
      MAP_TILE_URLS_LIGHT: 'https://tiles.example.com/{z}/{x}/{y}.png',
      MAP_STYLE_URL_DARK: 'https://styles.example.com/dark',
      MAP_GLYPHS_URL: 'https://glyphs.example.com/{fontstack}/{range}.pbf',
      FEEDBACK_URL: 'https://forms.example.com/embed/abc',
    });

    expect(config.mapOrigins).toEqual(
      expect.arrayContaining([
        'https://tile.openstreetmap.org',
        'https://tiles.openfreemap.org',
        'https://tiles.example.com',
        'https://styles.example.com',
        'https://glyphs.example.com',
      ])
    );
    expect(config.feedbackOrigin).toBe('https://forms.example.com');
  });
});
