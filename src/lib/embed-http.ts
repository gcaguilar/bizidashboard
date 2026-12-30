import type { EmbedPageModel, EmbedTheme } from '@/lib/embed';
import {
  renderEmbedDocument,
  renderEmbedNotFoundDocument,
  renderEmbedRateLimitedDocument,
  resolveEmbedThemeFromSearch,
} from '@/lib/embed';
import {
  buildEmbedContentSecurityPolicy,
  getContentSecurityPolicyHeader,
  resolveEmbedFrameHeaders,
} from '@/lib/embed-policy';
import { getRateLimitHeaders, consumeRateLimit } from '@/lib/security/rate-limit';
import { getClientIp } from '@/lib/security/http';

export const EMBED_LIVE_CACHE_CONTROL =
  'public, max-age=60, s-maxage=120, stale-while-revalidate=300';
export const EMBED_INSIGHT_CACHE_CONTROL =
  'public, max-age=300, s-maxage=600, stale-while-revalidate=1800';
export const EMBED_REPORT_CLOSED_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
export const EMBED_REPORT_LIVE_CACHE_CONTROL =
  'public, max-age=60, s-maxage=120, stale-while-revalidate=300';
export const EMBED_NOT_FOUND_CACHE_CONTROL = 'public, max-age=60, s-maxage=60';

export const EMBED_RATE_LIMIT = {
  namespace: 'public-embed',
  limit: 60,
  windowMs: 60_000,
} as const;

type EmbedRateLimitResult = {
  allowed: boolean;
  headers: Record<string, string>;
  retryAfterSeconds: number;
};

async function checkEmbedRateLimit(request: Request): Promise<EmbedRateLimitResult> {
  try {
    const decision = await consumeRateLimit({
      namespace: EMBED_RATE_LIMIT.namespace,
      identifierParts: [getClientIp(request.headers)],
      limit: EMBED_RATE_LIMIT.limit,
      windowMs: EMBED_RATE_LIMIT.windowMs,
    });
    return {
      allowed: decision.allowed,
      headers: getRateLimitHeaders(decision),
      retryAfterSeconds: decision.retryAfterSeconds,
    };
  } catch {
    // Fail closed: si el limitador no responde no se sirve HTML ilimitado.
    return { allowed: false, headers: {}, retryAfterSeconds: 60 };
  }
}

function pathnameForRequest(request: Request): string {
  try {
    return new URL(request.url).pathname;
  } catch {
    return '';
  }
}

function baseHeaders(cacheControl: string, request: Request): Headers {
  const frameHeaders = resolveEmbedFrameHeaders(pathnameForRequest(request), process.env);
  const cspHeaderName = getContentSecurityPolicyHeader(process.env);
  const contentSecurityPolicy =
    frameHeaders.contentSecurityPolicy ?? buildEmbedContentSecurityPolicy(process.env);
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
  });
  headers.set(cspHeaderName, contentSecurityPolicy);
  if (
    !frameHeaders.allowEmbedding ||
    cspHeaderName === 'Content-Security-Policy-Report-Only'
  ) {
    headers.set('X-Frame-Options', 'DENY');
  }
  return headers;
}

export type EmbedHtmlHandlerOptions = {
  request: Request;
  load: () => Promise<EmbedPageModel | null>;
  cacheControl: string | ((model: EmbedPageModel) => string);
  theme?: EmbedTheme;
};

export async function createEmbedHtmlResponse(
  options: EmbedHtmlHandlerOptions,
): Promise<Response> {
  const theme =
    options.theme ?? resolveEmbedThemeFromSearch(new URL(options.request.url).search);
  const rateLimit = await checkEmbedRateLimit(options.request);

  if (!rateLimit.allowed) {
    const headers = baseHeaders('no-store', options.request);
    for (const [name, value] of Object.entries(rateLimit.headers)) {
      headers.set(name, value);
    }
    headers.set('Retry-After', String(rateLimit.retryAfterSeconds || 60));
    return new Response(renderEmbedRateLimitedDocument(theme), {
      status: 429,
      headers,
    });
  }

  let model: EmbedPageModel | null = null;
  try {
    model = await options.load();
  } catch {
    model = null;
  }

  if (!model) {
    // Respuesta cacheable: no se adjunta la cuota por IP (evita envenenar
    // cabeceras X-RateLimit-* en cachés compartidas).
    const headers = baseHeaders(EMBED_NOT_FOUND_CACHE_CONTROL, options.request);
    return new Response(renderEmbedNotFoundDocument(theme), {
      status: 404,
      headers,
    });
  }

  const cacheControl =
    typeof options.cacheControl === 'function'
      ? options.cacheControl(model)
      : options.cacheControl;
  const headers = baseHeaders(cacheControl, options.request);

  return new Response(renderEmbedDocument(model, { theme }), {
    status: 200,
    headers,
  });
}
