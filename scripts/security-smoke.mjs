const args = process.argv.slice(2);
const baseUrlIndex = args.indexOf('--base-url');
const baseUrl = (
  baseUrlIndex >= 0 ? args[baseUrlIndex + 1] : process.env.PLAYWRIGHT_BASE_URL
)?.replace(/\/$/, '');
const mobileOrigin = process.env.SMOKE_MOBILE_ORIGIN?.trim();
const posthogKey = process.env.POSTHOG_KEY?.trim() || '';

function readFirst(...names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function toOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

const posthogHost = readFirst('POSTHOG_HOST') || 'https://eu.i.posthog.com';
const expectedPosthogOrigin = posthogKey ? toOrigin(posthogHost) : null;
const explicitAssetOrigin = readFirst('POSTHOG_ASSET_ORIGIN');
const expectedAssetOrigin = posthogKey
  ? explicitAssetOrigin
    ? toOrigin(explicitAssetOrigin)
    : expectedPosthogOrigin === 'https://eu.i.posthog.com'
      ? 'https://eu-assets.i.posthog.com'
      : null
  : null;

const configuredMapOrigins = [
  ...readFirst('MAP_TILE_URLS_LIGHT', 'VITE_MAP_TILE_URLS_LIGHT')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  ...readFirst('MAP_TILE_URLS_DARK', 'VITE_MAP_TILE_URLS_DARK')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  readFirst('MAP_STYLE_URL_DARK', 'VITE_MAP_STYLE_URL_DARK'),
  readFirst('MAP_GLYPHS_URL', 'VITE_MAP_GLYPHS_URL'),
]
  .map(toOrigin)
  .filter(Boolean);

const feedbackUrl = readFirst('FEEDBACK_URL', 'VITE_FEEDBACK_URL', 'NEXT_PUBLIC_FEEDBACK_URL');
const expectedFeedbackOrigin = feedbackUrl ? toOrigin(feedbackUrl) : null;

if (!baseUrl) {
  throw new Error('Provide --base-url or PLAYWRIGHT_BASE_URL.');
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const homeResponse = await fetch(`${baseUrl}/`);
const html = await homeResponse.text();
const csp =
  homeResponse.headers.get('content-security-policy') ??
  homeResponse.headers.get('content-security-policy-report-only');

assert(homeResponse.ok, `Home returned ${homeResponse.status}.`);
assert(csp, 'Home response is missing CSP.');
assert(!html.includes('cloud.umami.is'), 'Legacy Umami script is still present.');

if (posthogKey) {
  assert(html.includes('Tu privacidad importa'), 'Analytics consent banner is missing from HTML.');
  assert(expectedPosthogOrigin, 'POSTHOG_HOST must be a valid URL.');
  assert(
    csp.includes(expectedPosthogOrigin),
    'CSP is missing the PostHog ingestion origin.'
  );
  if (expectedAssetOrigin) {
    assert(
      csp.includes(expectedAssetOrigin),
      'CSP is missing the PostHog assets origin.'
    );
  }
} else {
  assert(
    !html.includes('Tu privacidad importa'),
    'Analytics consent banner should not render when analytics is disabled.'
  );
  assert(
    !csp.includes('posthog.com'),
    'CSP should not allow PostHog origins when analytics is disabled.'
  );
}

for (const origin of configuredMapOrigins) {
  assert(csp.includes(origin), `CSP is missing configured map origin ${origin}.`);
}

if (expectedFeedbackOrigin) {
  assert(csp.includes(expectedFeedbackOrigin), 'CSP is missing the configured feedback origin.');
} else {
  assert(!csp.includes('https://tally.so'), 'CSP should not allow Tally when feedback is not configured.');
}

if (mobileOrigin) {
  const preflightResponse = await fetch(`${baseUrl}/api/token/refresh`, {
    method: 'OPTIONS',
    headers: {
      Origin: mobileOrigin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type,x-installation-id,x-request-id',
    },
  });

  assert(preflightResponse.status === 204, `Preflight returned ${preflightResponse.status}.`);
  assert(
    preflightResponse.headers.get('access-control-allow-origin') === mobileOrigin,
    'Preflight did not return the configured mobile origin.'
  );
}

const statusResponse = await fetch(`${baseUrl}/api/status`, {
  headers: mobileOrigin ? { Origin: mobileOrigin } : undefined,
});
assert(
  !statusResponse.headers.has('access-control-allow-origin'),
  '/api/status unexpectedly enables external CORS.'
);

console.log(
  JSON.stringify(
    {
      ok: true,
      baseUrl,
      mobileOrigin: mobileOrigin ?? null,
      posthogHost,
      expectedAssetOrigin,
      mapOrigins: configuredMapOrigins,
      feedbackOrigin: expectedFeedbackOrigin,
    },
    null,
    2
  )
);
