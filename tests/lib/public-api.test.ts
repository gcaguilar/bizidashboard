import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  resolveBearerDeveloperPrincipalMock,
  resolveSessionDeveloperPrincipalMock,
  validateApiKeyMock,
  getApiKeyRateLimitsMock,
  consumeRateLimitMock,
  releaseRateLimitMock,
  getRateLimitHeadersMock,
  recordSecurityEventMock,
  hasCityAccessMock,
} = vi.hoisted(() => ({
  resolveBearerDeveloperPrincipalMock: vi.fn(),
  resolveSessionDeveloperPrincipalMock: vi.fn(),
  validateApiKeyMock: vi.fn(),
  getApiKeyRateLimitsMock: vi.fn(),
  consumeRateLimitMock: vi.fn(),
  releaseRateLimitMock: vi.fn(),
  getRateLimitHeadersMock: vi.fn(),
  recordSecurityEventMock: vi.fn(),
  hasCityAccessMock: vi.fn(),
}));

vi.mock('@/lib/auth/developer-principal', () => ({
  resolveBearerDeveloperPrincipal: resolveBearerDeveloperPrincipalMock,
  resolveSessionDeveloperPrincipal: resolveSessionDeveloperPrincipalMock,
}));

vi.mock('@/lib/security/api-keys', () => ({
  validateApiKey: validateApiKeyMock,
  getApiKeyRateLimits: getApiKeyRateLimitsMock,
  API_KEY_HEADER: 'x-api-key',
  DEFAULT_RATE_LIMIT: 100,
  DEFAULT_RATE_WINDOW_MS: 60_000,
}));

vi.mock('@/lib/security/rate-limit', () => ({
  consumeRateLimit: consumeRateLimitMock,
  releaseRateLimit: releaseRateLimitMock,
  getRateLimitHeaders: getRateLimitHeadersMock,
}));

vi.mock('@/lib/security/audit', () => ({
  recordSecurityEvent: recordSecurityEventMock,
}));

vi.mock('@/lib/accounts/global-account-repository', () => ({
  globalAccountRepository: {
    hasCityAccess: hasCityAccessMock,
    resolveActiveAccountByEmail: vi.fn(),
  },
}));

import { getPrincipalRateLimitKey } from '@/lib/security/public-api';
import type { DeveloperPrincipal } from '@/lib/auth/developer-principal';
import type { ApiKeyInfo } from '@/lib/security/api-keys';

function principalFor(auth0Subject: string, clientId: string): DeveloperPrincipal {
  return {
    account: {
      id: `account-for-${auth0Subject}`,
      auth0Subject,
      email: null,
      status: 'active',
      createdAt: new Date(0),
      updatedAt: new Date(0),
      lastSeenAt: null,
      revokedAt: null,
    },
    authentication: 'bearer',
    clientId,
    scopes: ['read:dashboard'],
  };
}

beforeEach(() => {
  resolveBearerDeveloperPrincipalMock.mockReset();
  resolveSessionDeveloperPrincipalMock.mockReset();
  validateApiKeyMock.mockReset();
  getApiKeyRateLimitsMock.mockReset();
  consumeRateLimitMock.mockReset();
  releaseRateLimitMock.mockReset();
  getRateLimitHeadersMock.mockReset();
  recordSecurityEventMock.mockReset();
  hasCityAccessMock.mockReset();
  validateApiKeyMock.mockResolvedValue(null);
  resolveBearerDeveloperPrincipalMock.mockResolvedValue(null);
  resolveSessionDeveloperPrincipalMock.mockResolvedValue(null);
  hasCityAccessMock.mockResolvedValue(true);
  getApiKeyRateLimitsMock.mockReturnValue({ limit: 100, windowMs: 60_000 });
  consumeRateLimitMock.mockResolvedValue({
    allowed: true,
    limit: 30,
    remaining: 29,
    resetAt: Date.now() + 60_000,
    retryAfterSeconds: 0,
    backend: 'redis',
  });
  getRateLimitHeadersMock.mockImplementation((decision: { limit: number }) => ({
    'X-RateLimit-Limit': String(decision.limit),
  }));
});

function apiKeyInfo(): ApiKeyInfo {
  return {
    id: 'key-1',
    name: 'Test key',
    keyPrefix: 'biz_live_test',
    description: null,
    accountId: 'account-1',
    ownerEmail: null,
    isActive: true,
    lastUsedAt: null,
    requestCount: 0,
    createdAt: new Date(0),
    customRateLimit: null,
    customRateWindow: null,
  };
}

describe('public API authenticated rate limits', () => {
  it('groups browser and MCP OBO calls by the Auth0 subject, not their OAuth client', () => {
    const browser = principalFor('auth0|user-123', 'web-client');
    const mcpObo = principalFor('auth0|user-123', 'mcp-obo-client');
    const otherUser = principalFor('auth0|user-456', 'mcp-obo-client');

    expect(getPrincipalRateLimitKey(mcpObo)).toBe(getPrincipalRateLimitKey(browser));
    expect(getPrincipalRateLimitKey(otherUser)).not.toBe(getPrincipalRateLimitKey(mcpObo));
  });

  it('rejects an otherwise authenticated bearer without read:dashboard', async () => {
    resolveBearerDeveloperPrincipalMock.mockResolvedValue({
      ...principalFor('auth0|user-123', 'mcp-obo-client'),
      scopes: ['read:exports'],
    });

    const { enforcePublicApiAccess } = await import('@/lib/security/public-api');
    const access = await enforcePublicApiAccess({
      route: '/api/stations',
      request: new Request('https://datosbizi.com/api/stations', {
        headers: { authorization: 'Bearer OBO-token' },
      }),
      requestId: 'test-request',
      clientIp: '127.0.0.1',
      userAgent: null,
      namespace: 'api:stations',
      limit: 30,
      windowMs: 60_000,
      requireApiKey: false,
    });

    expect(access.ok).toBe(false);
    if (access.ok) throw new Error('Expected a rejected public API request.');
    expect(access.response.status).toBe(403);
    await expect(access.response.json()).resolves.toMatchObject({
      requiredScope: 'read:dashboard',
    });
  });
});

describe('public API anonymous rate limiting', () => {
  it('rate-limits anonymous callers before validating an optional API key', async () => {
    consumeRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      limit: 30,
      remaining: 0,
      resetAt: Date.now() + 60_000,
      retryAfterSeconds: 42,
      backend: 'redis',
    });
    validateApiKeyMock.mockResolvedValue(null);

    const { enforcePublicApiAccess } = await import('@/lib/security/public-api');
    const access = await enforcePublicApiAccess({
      route: '/api/og/growth',
      request: new Request('https://datosbizi.com/api/og/growth', {
        headers: { 'x-api-key': 'biz_live_invalid' },
      }),
      requestId: 'test-request',
      clientIp: '203.0.113.10',
      userAgent: null,
      namespace: 'public-og',
      limit: 30,
      windowMs: 60_000,
      requireApiKey: false,
    });

    expect(access.ok).toBe(false);
    if (access.ok) throw new Error('Expected a rate-limited response.');
    expect(access.response.status).toBe(429);
    expect(access.response.headers.get('retry-after')).toBe('42');
    expect(validateApiKeyMock).not.toHaveBeenCalled();
    expect(consumeRateLimitMock).toHaveBeenCalledWith({
      namespace: 'public-og:key',
      identifierParts: ['203.0.113.10'],
      limit: 30,
      windowMs: 60_000,
    });
  });

  it('does not call API key validation for anonymous requests without a key', async () => {
    const { enforcePublicApiAccess } = await import('@/lib/security/public-api');
    const access = await enforcePublicApiAccess({
      route: '/api/og/growth',
      request: new Request('https://datosbizi.com/api/og/growth'),
      requestId: 'test-request',
      clientIp: '203.0.113.10',
      userAgent: null,
      namespace: 'public-og',
      limit: 30,
      windowMs: 60_000,
      requireApiKey: false,
    });

    expect(access).toMatchObject({ ok: true, providedKey: null, apiKeyInfo: null, principal: null });
    expect(validateApiKeyMock).not.toHaveBeenCalled();
  });

  it('uses the key bucket and returns the provisional anonymous allowance for valid keys', async () => {
    validateApiKeyMock.mockResolvedValue(apiKeyInfo());
    consumeRateLimitMock
      .mockResolvedValueOnce({
        allowed: true,
        limit: 30,
        remaining: 29,
        resetAt: Date.now() + 60_000,
        retryAfterSeconds: 0,
        backend: 'redis',
      })
      .mockResolvedValueOnce({
        allowed: true,
        limit: 100,
        remaining: 99,
        resetAt: Date.now() + 60_000,
        retryAfterSeconds: 0,
        backend: 'redis',
      });

    const { enforcePublicApiAccess } = await import('@/lib/security/public-api');
    const access = await enforcePublicApiAccess({
      route: '/api/og/growth',
      request: new Request('https://datosbizi.com/api/og/growth', {
        headers: { 'x-api-key': 'biz_live_valid' },
      }),
      requestId: 'test-request',
      clientIp: '203.0.113.10',
      userAgent: null,
      namespace: 'public-og',
      limit: 30,
      windowMs: 60_000,
      requireApiKey: false,
    });

    expect(access.ok).toBe(true);
    if (!access.ok) throw new Error('Expected an allowed response.');
    expect(access.apiKeyInfo?.id).toBe('key-1');
    expect(access.headers['X-RateLimit-Limit']).toBe('100');
    expect(validateApiKeyMock).toHaveBeenCalledWith('biz_live_valid');
    expect(consumeRateLimitMock).toHaveBeenNthCalledWith(2, {
      namespace: 'public-og:key',
      identifierParts: ['key-1'],
      limit: 100,
      windowMs: 60_000,
    });
    expect(releaseRateLimitMock).toHaveBeenCalledWith({
      namespace: 'public-og:key',
      identifierParts: ['203.0.113.10'],
      limit: 30,
      windowMs: 60_000,
    });
  });
});
