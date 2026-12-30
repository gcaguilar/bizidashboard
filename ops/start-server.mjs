import { extname, join, normalize } from 'node:path';
import serverEntry from '../dist/server/server.js';
import {
  buildContentSecurityPolicy,
  getContentSecurityPolicyHeader,
  resolveEmbedFrameHeaders,
} from '../src/lib/security/csp.mjs';
import { validateProductionEnv } from './validate-env.mjs';

validateProductionEnv();

const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || '0.0.0.0';
const clientDir = join(process.cwd(), 'dist/client');

const CSP_HEADER = getContentSecurityPolicyHeader();
const CSP_VALUE = buildContentSecurityPolicy();

/**
 * Sella la IP TCP del peer en `x-server-peer-ip` (sobrescribe cualquier valor
 * que traiga el cliente). Es la unica atestacion fiable de quien conecta:
 * `src/lib/security/http.ts` solo confia en `cf-connecting-ip`/`x-forwarded-for`
 * cuando este peer pertenece a los rangos de Cloudflare.
 */
function stampPeerIp(request, server) {
  try {
    const peer = server?.requestIP?.(request);
    const address = typeof peer === 'string' ? peer : peer?.address;
    if (address) {
      const headers = new Headers(request.headers);
      headers.set('x-server-peer-ip', String(address));
      return new Request(request, { headers });
    }
  } catch {
    // Sin peer disponible: la app aplica el fallback de mejor esfuerzo.
  }

  // Never let a client keep a forged peer stamp when the server cannot
  // attest the connection. getClientIp will then use the direct peer or
  // 'unknown' instead of trusting a caller-supplied value.
  const headers = new Headers(request.headers);
  headers.delete('x-server-peer-ip');
  return new Request(request, { headers });
}

function addSecurityHeaders(response, pathname) {
  const headers = new Headers(response.headers);
  const reportOnly = CSP_HEADER === 'Content-Security-Policy-Report-Only';
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-XSS-Protection', '0');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (!headers.has('Referrer-Policy')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');

  const embedHeaders = resolveEmbedFrameHeaders(pathname, process.env);
  if (embedHeaders.isEmbedPath && embedHeaders.contentSecurityPolicy) {
    // En modo report-only la CSP no aplica frame-ancestors: X-Frame-Options
    // debe seguir cerrando el widget salvo que la CSP sea enforce.
    if (embedHeaders.allowEmbedding && !reportOnly) {
      headers.delete('X-Frame-Options');
    }
    headers.set(CSP_HEADER, embedHeaders.contentSecurityPolicy);
  } else if (!headers.has('Content-Security-Policy') && !headers.has('Content-Security-Policy-Report-Only')) {
    headers.set(CSP_HEADER, CSP_VALUE);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function requestPathname(request) {
  try {
    return new URL(request.url).pathname;
  } catch {
    return undefined;
  }
}

const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.wasm', 'application/wasm'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
]);

function resolveClientPath(pathname) {
  const decodedPath = decodeURIComponent(pathname);
  const relativePath = normalize(decodedPath.replace(/^\/+/, ''));

  if (relativePath.startsWith('..')) {
    return null;
  }

  return join(clientDir, relativePath);
}

function staticCacheControl(pathname) {
  if (pathname.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  // Datos estaticos sin hash (GeoJSON de barrios): cambian casi nunca, pero
  // varias vistas los piden en cada visita.
  if (pathname.startsWith('/data/')) {
    return 'public, max-age=86400, stale-while-revalidate=604800';
  }
  return 'public, max-age=300';
}

async function serveStaticAsset(request) {
  const url = new URL(request.url);

  if (!url.pathname.startsWith('/assets/') && !url.pathname.startsWith('/data/') && !url.pathname.includes('.')) {
    return null;
  }

  const filePath = resolveClientPath(url.pathname);
  if (!filePath) {
    return null;
  }

  const file = Bun.file(filePath);
  if (!(await file.exists())) {
    return null;
  }

  const headers = new Headers();
  const contentType = contentTypes.get(extname(filePath));
  if (contentType) {
    headers.set('content-type', contentType);
  }
  headers.set('cache-control', staticCacheControl(url.pathname));

  return new Response(file, { headers });
}

// Cuando el cliente corta la conexion, h3 propaga un AbortError envuelto en un
// HTTPError 500. Sin esto Bun lo vuelca entero como error no controlado y ese
// ruido tapa los fallos reales del servidor.
function isClientAbort(error, request) {
  if (request?.signal?.aborted) {
    return true;
  }

  let current = error;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const message = typeof current.message === 'string' ? current.message : '';
    if (current.name === 'AbortError' || message.includes('The connection was closed')) {
      return true;
    }
    current = current.cause;
  }

  return false;
}

Bun.serve({
  hostname,
  port,
  // Keep the global request body bounded. Individual JSON routes enforce a
  // smaller pre-parse Content-Length cap; the Sentry tunnel needs more room.
  maxRequestBodySize: 8 * 1024 * 1024,
  async fetch(request, server) {
    try {
      const stampedRequest = stampPeerIp(request, server);
      const pathname = new URL(stampedRequest.url).pathname;
      const staticResponse = await serveStaticAsset(stampedRequest);
      if (staticResponse) {
        return addSecurityHeaders(staticResponse, pathname);
      }

      return addSecurityHeaders(await serverEntry.fetch(stampedRequest), pathname);
    } catch (error) {
      const pathname = requestPathname(request);
      if (isClientAbort(error, request)) {
        // 499: el cliente cerro la conexion, no hay nadie leyendo la respuesta.
        return addSecurityHeaders(new Response(null, { status: 499 }), pathname);
      }

      console.error(`[Server] Unhandled error on ${request.method} ${request.url}:`, error);
      return addSecurityHeaders(new Response('Internal Server Error', { status: 500 }), pathname);
    }
  },
  error(error) {
    if (isClientAbort(error)) {
      return addSecurityHeaders(new Response(null, { status: 499 }));
    }

    console.error('[Server] Fatal error:', error);
    return addSecurityHeaders(new Response('Internal Server Error', { status: 500 }));
  },
});

console.log(`[Server] Listening on http://${hostname}:${port}`);
