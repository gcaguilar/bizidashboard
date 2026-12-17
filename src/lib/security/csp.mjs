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
    return DEFAULT_POSTHOG_ASSET_ORIGIN;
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
  const feedbackFrameOrigin = resolveFeedbackFrameOrigin(env);

  return {
    posthogKey,
    posthogHost,
    posthogAssetOrigin,
    sentryDsn,
    feedbackUrl,
    feedbackFrameOrigin,
  };
}

export function buildContentSecurityPolicy(env = process.env) {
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
  frameOrigins.push(config.feedbackFrameOrigin);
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
    "frame-ancestors 'none'",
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
