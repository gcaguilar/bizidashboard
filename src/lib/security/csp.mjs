// PostHog Cloud EU serves SDK assets from a dedicated CDN host. Allow both the
// configured ingestion host and its asset host only when a key is configured.
const DEFAULT_POSTHOG_HOST = 'https://eu.i.posthog.com';
const DEFAULT_POSTHOG_ASSET_ORIGIN = 'https://eu-assets.i.posthog.com';

const DEFAULT_CONNECT_URLS = [
  'https://tile.openstreetmap.org',
  // Estilo vectorial oscuro (style.json, teselas y glifos) sin clave ni
  // registro. Ver `src/lib/map-style.ts`.
  'https://tiles.openfreemap.org',
];

function readFirst(env, names) {
  for (const name of names) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function parseHttpUrl(value, name) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL.`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${name} must use http or https.`);
  }

  return parsed;
}

function parseOriginList(value, name) {
  if (!value?.trim()) return [];

  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => parseHttpUrl(entry, name).origin);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function resolveFeedbackUrl(env) {
  return readFirst(env, ['FEEDBACK_URL', 'VITE_FEEDBACK_URL', 'NEXT_PUBLIC_FEEDBACK_URL']);
}

/**
 * Devuelve el origin del formulario de feedback configurado, o cadena vacía si
 * no esta definido o no es una URL http(s) valida. Un valor invalido nunca debe
 * impedir el arranque del servidor: el fallback externo sigue disponible.
 */
function resolveFeedbackFrameOrigin(env) {
  const feedbackUrl = resolveFeedbackUrl(env);

  if (!feedbackUrl) {
    return '';
  }

  try {
    return parseHttpUrl(feedbackUrl, 'FEEDBACK_URL').origin;
  } catch {
    return '';
  }
}

function resolvePostHogAssetOrigin(env, posthogHost) {
  const explicitAssetOrigin = readFirst(env, ['POSTHOG_ASSET_ORIGIN']);
  if (explicitAssetOrigin) {
    try {
      return parseHttpUrl(explicitAssetOrigin, 'POSTHOG_ASSET_ORIGIN').origin;
    } catch {
      return '';
    }
  }

  try {
    return new URL(posthogHost).origin === new URL(DEFAULT_POSTHOG_HOST).origin
      ? DEFAULT_POSTHOG_ASSET_ORIGIN
      : '';
  } catch {
    return '';
  }
}

function resolveMapOrigins(env) {
  const origins = DEFAULT_CONNECT_URLS.map((value) => new URL(value).origin);
  const urlLists = [
    ['MAP_TILE_URLS_LIGHT', 'VITE_MAP_TILE_URLS_LIGHT'],
    ['MAP_TILE_URLS_DARK', 'VITE_MAP_TILE_URLS_DARK'],
  ];
  const singleUrls = [
    ['MAP_STYLE_URL_DARK', 'VITE_MAP_STYLE_URL_DARK'],
    ['MAP_GLYPHS_URL', 'VITE_MAP_GLYPHS_URL'],
  ];

  for (const names of urlLists) {
    const raw = readFirst(env, names);
    if (!raw) continue;
    for (const entry of raw.split(',').map((value) => value.trim()).filter(Boolean)) {
      try {
        origins.push(new URL(entry).origin);
      } catch {
        // Invalid map URLs are ignored here; startup validation reports them.
      }
    }
  }

  for (const names of singleUrls) {
    const raw = readFirst(env, names);
    if (!raw) continue;
    try {
      origins.push(new URL(raw).origin);
    } catch {
      // Ignore invalid URLs here; startup validation reports them.
    }
  }

  return unique(origins);
}

export function resolveExternalServiceConfig(env = process.env) {
  const posthogKey = readFirst(env, ['POSTHOG_KEY']);
  const posthogHost = readFirst(env, ['POSTHOG_HOST']) || DEFAULT_POSTHOG_HOST;
  const posthogAssetOrigin = posthogKey
    ? resolvePostHogAssetOrigin(env, posthogHost)
    : '';
  const sentryDsn = readFirst(env, [
    'SENTRY_DSN',
    'VITE_SENTRY_DSN',
    'NEXT_PUBLIC_SENTRY_DSN',
  ]);
  const feedbackUrl = resolveFeedbackUrl(env);
  const feedbackOrigin = resolveFeedbackFrameOrigin(env);

  return {
    posthogKey,
    posthogHost,
    posthogAssetOrigin,
    sentryDsn,
    feedbackUrl,
    feedbackOrigin,
    mapOrigins: resolveMapOrigins(env),
  };
}

function resolveFrameAncestors(options) {
  const values = Array.isArray(options?.frameAncestors) ? options.frameAncestors : [];
  const origins = unique(
    values
      .map((entry) => {
        if (typeof entry !== 'string' || entry.includes('*')) return '';
        try {
          const parsed = new URL(entry);
          if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
          return parsed.origin;
        } catch {
          return '';
        }
      })
      .filter(Boolean)
  );
  return origins.length > 0 ? origins.join(' ') : "'none'";
}

const EMBED_FRAME_ANCESTOR_ENV_NAMES = [
  'EMBED_FRAME_ANCESTORS',
  'CSP_EMBED_FRAME_ANCESTORS',
  'CSP_FRAME_ANCESTORS_ORIGINS',
  'CSP_FRAME_ANCESTORS',
  'EMBED_ALLOWED_ORIGINS',
  'EMBED_ORIGINS',
];

const EMBED_SECTIONS = new Set(['estacion', 'barrio', 'informe', 'descubrimiento']);

function normalizeHttpsOrigin(entry) {
  const candidate = String(entry ?? '').trim();
  if (!candidate || candidate.includes('*')) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password || !parsed.hostname) return '';
    if (parsed.origin === 'null') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

/**
 * Lista explicita de origenes HTTPS autorizados a incrustar widgets `/embed/*`.
 * Cerrada por defecto: ausente, HTTP, comodines, credenciales o invalidos se
 * ignoran y nunca relajan la politica global.
 */
export function resolveEmbedFrameAncestors(env = process.env) {
  const raw = readFirst(env, EMBED_FRAME_ANCESTOR_ENV_NAMES);
  if (!raw) return [];
  const origins = [];
  for (const entry of raw.split(',')) {
    const origin = normalizeHttpsOrigin(entry);
    if (origin && !origins.includes(origin)) origins.push(origin);
  }
  return origins;
}

function isValidEmbedSegment(value, maxLength) {
  if (!value || value.length > maxLength) return false;
  if (value === '.' || value === '..') return false;
  if (value.includes('/') || value.includes('\\')) return false;
  if (/%2f|%5c/i.test(value)) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/u.test(value)) return false;
  return true;
}

/** Solo las cuatro familias de widget publicadas son rutas embed validas. */
export function isValidEmbedPath(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return false;
  if (pathname.includes('?') || pathname.includes('#')) return false;
  const parts = pathname.split('/');
  if (parts.length !== 4) return false;
  if (parts[0] !== '' || parts[1] !== 'embed') return false;
  const section = parts[2] ?? '';
  const segment = parts[3] ?? '';
  if (!EMBED_SECTIONS.has(section)) return false;
  if (!isValidEmbedSegment(segment, 160)) return false;
  if (section === 'estacion') return /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(segment);
  if (section === 'barrio') return /^[a-z0-9][a-z0-9-]{0,95}$/u.test(segment);
  if (section === 'informe') return /^\d{4}-(0[1-9]|1[0-2])$/u.test(segment);
  return /^[a-z0-9][a-z0-9-]{0,159}$/u.test(segment);
}

export function buildEmbedContentSecurityPolicy(env = process.env) {
  const frameAncestors = resolveFrameAncestors({
    frameAncestors: resolveEmbedFrameAncestors(env),
  });
  return [
    "default-src 'none'",
    "script-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    `frame-ancestors ${frameAncestors}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "manifest-src 'none'",
  ].join('; ');
}

export function resolveEmbedFrameHeaders(pathname, env = process.env) {
  const isEmbedPath = isValidEmbedPath(pathname);
  const frameAncestors = isEmbedPath ? resolveEmbedFrameAncestors(env) : [];
  const allowEmbedding = isEmbedPath && frameAncestors.length > 0;
  return {
    isEmbedPath,
    allowEmbedding,
    frameAncestors,
    xFrameOptions: allowEmbedding ? null : 'DENY',
    contentSecurityPolicy: isEmbedPath ? buildEmbedContentSecurityPolicy(env) : null,
  };
}

export function buildContentSecurityPolicy(env = process.env, options = {}) {
  const config = resolveExternalServiceConfig(env);
  const scriptOrigins = [];
  const connectOrigins = resolveMapOrigins(env);
  const frameOrigins = [];

  if (config.posthogKey) {
    const posthogOrigin = parseHttpUrl(config.posthogHost, 'POSTHOG_HOST').origin;
    scriptOrigins.push(posthogOrigin);
    connectOrigins.push(posthogOrigin);
    if (config.posthogAssetOrigin) {
      const assetOrigin = parseHttpUrl(config.posthogAssetOrigin, 'POSTHOG_ASSET_ORIGIN').origin;
      scriptOrigins.push(assetOrigin);
      connectOrigins.push(assetOrigin);
    }
  }
  if (config.sentryDsn) {
    connectOrigins.push(parseHttpUrl(config.sentryDsn, 'SENTRY_DSN').origin);
  }

  const nominatimBaseUrl =
    env.NOMINATIM_BASE_URL?.trim() || 'https://nominatim.openstreetmap.org';
  connectOrigins.push(parseHttpUrl(nominatimBaseUrl, 'NOMINATIM_BASE_URL').origin);

  scriptOrigins.push(...parseOriginList(env.CSP_SCRIPT_SRC_ORIGINS, 'CSP_SCRIPT_SRC_ORIGINS'));
  connectOrigins.push(...parseOriginList(env.CSP_CONNECT_SRC_ORIGINS, 'CSP_CONNECT_SRC_ORIGINS'));
  frameOrigins.push(config.feedbackOrigin);
  frameOrigins.push(...parseOriginList(env.CSP_FRAME_SRC_ORIGINS, 'CSP_FRAME_SRC_ORIGINS'));

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${unique(scriptOrigins).join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${unique(connectOrigins).join(' ')}`,
    `frame-src 'self' ${unique(frameOrigins).join(' ')}`,
    "worker-src 'self' blob:",
    `frame-ancestors ${resolveFrameAncestors(options)}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "manifest-src 'self'",
  ].join('; ');
}

export function getContentSecurityPolicyHeader(env = process.env) {
  return env.CSP_REPORT_ONLY?.trim().toLowerCase() === 'true'
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';
}
