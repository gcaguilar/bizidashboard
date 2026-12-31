/**
 * Sentry client-side initialization.
 *
 * Imported as the first import of `src/client.tsx` so the SDK initializes
 * before hydration and captures early errors.
 *
 * @see https://docs.sentry.io/platforms/javascript/guides/tanstackstart-react/manual-setup/
 */
import * as Sentry from '@sentry/tanstackstart-react'
import { isClientError } from '@/lib/http-error'
import {
  parseSentrySampleRate,
  SENTRY_DATA_COLLECTION,
  SENTRY_TUNNEL_PATH,
  shouldEnableSentryClient,
} from '@/lib/sentry-config'

// Inlined at build time by Vite. `vite.config.ts` aliases `SENTRY_DSN` into this
// value when `VITE_SENTRY_DSN` is not set, so a single `SENTRY_DSN` configures
// both the browser and the server. (A DSN is a public value.)
const dsn = import.meta.env.VITE_SENTRY_DSN
const enabled = shouldEnableSentryClient({
  dsn,
  isDev: import.meta.env.DEV,
  hostname: typeof window !== 'undefined' ? window.location.hostname : undefined,
  appEnv: import.meta.env.VITE_APP_ENV,
  enabledFlag: import.meta.env.VITE_SENTRY_ENABLED,
})

Sentry.init({
  dsn,
  enabled,
  tunnel: SENTRY_TUNNEL_PATH,
  // `release` is injected at build time by the Sentry Vite plugin
  // (`__SENTRY_RELEASE__`), so we intentionally don't override it here.
  environment: import.meta.env.VITE_APP_ENV ?? import.meta.env.MODE,

  tracesSampleRate: parseSentrySampleRate(import.meta.env.VITE_SENTRY_TRACE_SAMPLE_RATE, 0.2),
  debug: false,

  // Never send raw PII. Sentry v11 removed `sendDefaultPii` and made
  // `dataCollection` collect much more by default, so we restore the
  // restrictive v10 defaults explicitly. The app already sends hashed request
  // context (see `src/lib/request-context.ts`).
  dataCollection: SENTRY_DATA_COLLECTION,

  // Client disconnects mid-stream and browser extensions are expected noise.
  ignoreErrors: [
    'AbortError',
    'The connection was closed',
    'ResizeObserver loop completed with undelivered notifications',
  ],
  denyUrls: [/^chrome:\/\//i, /^moz-extension:\/\//i, /^safari-extension:\/\//i, /extensions\//i],

  beforeSend(event, hint) {
    // 4xx responses are client errors, not actionable application failures.
    if (isClientError(hint?.originalException)) {
      return null
    }
    return event
  },

  replaysOnErrorSampleRate: parseSentrySampleRate(
    import.meta.env.VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE,
    1.0
  ),
  replaysSessionSampleRate: parseSentrySampleRate(
    import.meta.env.VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE,
    0.05
  ),

})

// Replay (rrweb) pesa decenas de KB y no hace falta para hidratar: se carga en
// diferido cuando el navegador queda libre. Los sample rates de arriba se leen
// del cliente al registrar la integracion, asi que se respetan igual.
function loadReplay() {
  void import('@sentry/replay')
    .then(({ replayIntegration }) => {
      Sentry.addIntegration(
        replayIntegration({
          maskAllText: true,
          blockAllMedia: true,
        })
      )
    })
    .catch(() => {
      // Sin replay la app sigue funcionando; el error ya se ve en red.
    })
}

if (enabled && typeof window !== 'undefined') {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(loadReplay, { timeout: 5_000 })
  } else {
    setTimeout(loadReplay, 2_000)
  }
}
