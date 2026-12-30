import { globalAccountRepository } from '@/lib/accounts/global-account-repository';
import { getCity } from '@/lib/db';
import {
  resolveBearerDeveloperPrincipal,
  resolveSessionDeveloperPrincipal,
  type DeveloperPrincipal,
} from '@/lib/auth/developer-principal';
import { recordSecurityEvent } from '@/lib/security/audit';
import { readApiKey } from '@/lib/security/http';
import * as rateLimit from '@/lib/security/rate-limit';
import type { RateLimitDecision } from '@/lib/security/rate-limit';
import {
  validateApiKey,
  getApiKeyRateLimits,
  API_KEY_HEADER,
  DEFAULT_RATE_LIMIT,
  DEFAULT_RATE_WINDOW_MS,
  type ApiKeyInfo,
} from '@/lib/security/api-keys';

type PublicApiAccessOptions = {
  route: string;
  request: Request;
  requestId: string;
  clientIp: string;
  userAgent: string | null;
  namespace: string;
  limit: number;
  windowMs: number;
  requireApiKey: boolean;
};

export type PublicApiAccessResult =
  | {
      ok: true;
      headers: Record<string, string>;
      providedKey: string | null;
      apiKeyInfo: ApiKeyInfo | null;
      /** Authenticated dashboard session or OAuth bearer principal, if used. */
      principal: DeveloperPrincipal | null;
      /** Set when access was granted by a logged-in browser session. */
      sessionEmail: string | null;
    }
  | {
      ok: false;
      response: Response;
    };

/**
 * Auth0's stable subject, rather than the OAuth client (`azp`), defines a
 * person's public-API quota. This keeps a user's limit continuous when the
 * MCP exchanges their token on their behalf.
 */
export function getPrincipalRateLimitKey(principal: DeveloperPrincipal): string {
  return `auth0-sub:${principal.account.auth0Subject}`;
}

/**
 * Reads the developer login cookie, if the portal is configured. Used as a
 * fallback credential so the dashboard's own UI can reach elevated routes:
 * a browser can't hold an API key (we only store its hash, and `<a download>`
 * navigations can't send headers), but it does carry this HttpOnly session.
 */
const CITY_ACCESS_CACHE_TTL_MS = 30_000;
const CITY_ACCESS_CACHE_MAX_ENTRIES = 1_000;
const cityAccessCache = new Map<string, { allowed: boolean; expiresAt: number }>();

/** Solo para tests. */
export function resetCityAccessCache(): void {
  cityAccessCache.clear();
}

async function isAccountKeyAllowedForCurrentCity(apiKeyInfo: ApiKeyInfo): Promise<boolean> {
  const city = getCity();
  const now = Date.now();

  // Legacy keys have no accountId. Fail closed unless their verified owner
  // email still resolves to an active account with current-city access.
  if (!apiKeyInfo.accountId) {
    const email = apiKeyInfo.ownerEmail?.trim();
    if (!email) return false;

    const cacheKey = `legacy-email:${email.toLowerCase()}:${city}`;
    const cached = cityAccessCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.allowed;
    }

    try {
      const account = await globalAccountRepository.resolveActiveAccountByEmail(email);
      const allowed = account
        ? await globalAccountRepository.hasCityAccess(account.id, city)
        : false;
      if (cityAccessCache.size >= CITY_ACCESS_CACHE_MAX_ENTRIES) {
        cityAccessCache.clear();
      }
      cityAccessCache.set(cacheKey, { allowed, expiresAt: now + CITY_ACCESS_CACHE_TTL_MS });
      return allowed;
    } catch {
      return false;
    }
  }

  // Mismo TTL que la cache de claves: una peticion con API key ya no consulta
  // la base para validar la clave ni el acceso a la ciudad.
  const cacheKey = `${apiKeyInfo.accountId}:${city}`;
  const cached = cityAccessCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.allowed;
  }

  try {
    const allowed = await globalAccountRepository.hasCityAccess(apiKeyInfo.accountId, city);
    if (cityAccessCache.size >= CITY_ACCESS_CACHE_MAX_ENTRIES) {
      cityAccessCache.clear();
    }
    cityAccessCache.set(cacheKey, { allowed, expiresAt: now + CITY_ACCESS_CACHE_TTL_MS });
    return allowed;
  } catch {
    return false;
  }
}

async function rejectRateLimited(
  options: PublicApiAccessOptions,
  decision: RateLimitDecision,
): Promise<PublicApiAccessResult> {
  const headers = rateLimit.getRateLimitHeaders(decision);
  await recordSecurityEvent({
    eventType: 'rate_limit_exceeded',
    route: options.route,
    requestId: options.requestId,
    ip: options.clientIp,
    userAgent: options.userAgent,
    outcome: 'denied',
    reasonCode: 'rate_limit',
  });

  return {
    ok: false,
    response: Response.json(
      { error: 'Too many requests for this route.' },
      {
        status: 429,
        headers: {
          ...headers,
          'Retry-After': String(decision.retryAfterSeconds),
        },
      }
    ),
  };
}

export async function enforcePublicApiAccess(
  options: PublicApiAccessOptions
): Promise<PublicApiAccessResult> {
  const providedKey = readApiKey(options.request.headers);

  // En rutas donde la clave es opcional, el limite anonimo por IP se aplica
  // ANTES de validar credenciales: asi una clave inventada no fuerza consultas
  // de validacion una vez agotado el cupo de la IP.
  const anonymousRateOptions = {
    namespace: `${options.namespace}:key`,
    identifierParts: [options.clientIp],
    limit: options.limit,
    windowMs: options.windowMs,
  };
  let preAuthDecision: RateLimitDecision | null = null;
  if (!options.requireApiKey) {
    preAuthDecision = await rateLimit.consumeRateLimit(anonymousRateOptions);
    if (!preAuthDecision.allowed && preAuthDecision.backend !== 'unavailable') {
      return rejectRateLimited(options, preAuthDecision);
    }
  }

  const candidateApiKey = providedKey ? await validateApiKey(providedKey) : null;
  const apiKeyInfo = candidateApiKey && await isAccountKeyAllowedForCurrentCity(candidateApiKey)
    ? candidateApiKey
    : null;
  const bearerPrincipal = apiKeyInfo ? null : await resolveBearerDeveloperPrincipal(options.request.headers);
  const sessionPrincipal = apiKeyInfo || bearerPrincipal ? null : await resolveSessionDeveloperPrincipal();
  const principal = bearerPrincipal ?? sessionPrincipal;
  const sessionEmail = principal?.authentication === 'session' ? principal.account.email : null;

  if (
    principal?.authentication === 'bearer' &&
    !principal.scopes.includes('read:dashboard')
  ) {
    return {
      ok: false,
      response: Response.json(
        { error: 'This route requires the read:dashboard scope.', authRequired: true, requiredScope: 'read:dashboard' },
        { status: 403 }
      ),
    };
  }

  if (
    options.requireApiKey &&
    principal?.authentication === 'bearer' &&
    !principal.scopes.includes('read:exports')
  ) {
    return {
      ok: false,
      response: Response.json(
        { error: 'This route requires the read:exports scope.', authRequired: true, requiredScope: 'read:exports' },
        { status: 403 }
      ),
    };
  }

  if (options.requireApiKey && !apiKeyInfo && !principal) {
    await recordSecurityEvent({
      eventType: 'auth_failed',
      route: options.route,
      requestId: options.requestId,
      ip: options.clientIp,
      userAgent: options.userAgent,
      outcome: 'denied',
      reasonCode: 'api_key_invalid',
    });

    return {
      ok: false,
      response: Response.json(
        {
          error: `This route needs credentials: send a valid ${API_KEY_HEADER}, log in at /developers, or send an Auth0 bearer token.`,
          authRequired: true,
        },
        { status: 401 }
      ),
    };
  }

  // Each identified caller gets its own bucket: a key uses whatever limit it
  // was granted, an authenticated Auth0 user is keyed by their stable `sub`,
  // and anonymous callers share the route's per-IP allowance.
  let decision: RateLimitDecision;
  if (apiKeyInfo) {
    const rateLimits = getApiKeyRateLimits(apiKeyInfo);
    decision = await rateLimit.consumeRateLimit({
      namespace: `${options.namespace}:key`,
      identifierParts: [apiKeyInfo.id],
      limit: rateLimits.limit,
      windowMs: rateLimits.windowMs,
    });
  } else if (principal) {
    decision = await rateLimit.consumeRateLimit({
      namespace: `${options.namespace}:key`,
      identifierParts: [getPrincipalRateLimitKey(principal)],
      limit: DEFAULT_RATE_LIMIT,
      windowMs: DEFAULT_RATE_WINDOW_MS,
    });
  } else if (preAuthDecision) {
    decision = preAuthDecision;
  } else {
    decision = await rateLimit.consumeRateLimit(anonymousRateOptions);
  }

  if (preAuthDecision && (apiKeyInfo || principal)) {
    if (typeof rateLimit.releaseRateLimit === 'function') {
      try {
        await rateLimit.releaseRateLimit(anonymousRateOptions);
      } catch {
        // Devolver el cupo anonimo provisional es best-effort.
      }
    }
  }

  if (!decision.allowed && decision.backend !== 'unavailable') {
    return rejectRateLimited(options, decision);
  }

  return {
    ok: true,
    headers: rateLimit.getRateLimitHeaders(decision),
    providedKey,
    apiKeyInfo,
    principal,
    sessionEmail,
  };
}
