# BiziDashboard

**BiziDashboard** is a multi-city analytics platform designed for real-time monitoring and historical data ingestion of shared bicycle systems using the **GBFS (General Bikeshare Feed Specification)** standard. 

Originally built for Zaragoza, it is now a generic, multi-tenant engine capable of supporting any city globally (Zaragoza, Madrid, Barcelona, NYC, Chicago, etc.) through independent PostgreSQL schemas.

---

## Project Architecture

The system is built on four core pillars:

1. **Ingestion Engine**: Light, standalone cron tasks (via Bun or Alpine/curl) that trigger periodic GBFS snapshots via the protected `GET/POST /api/collect` endpoint.
2. **Storage Layer**: PostgreSQL with **Multi-Tenant by Schema** capability. Isolation is handled at the database level: each city has its own schema and tables.
3. **Analytics Core**: Specialized SQL aggregations (Rankings, Trends, Alerts, Heatmaps, Mobility Signals) optimized for time-series bike availability data.
4. **Visual Dashboard**: A TanStack Start interface with real-time station statuses, historical graphs, and mobility reports.

The frontend/server app runs on **TanStack Start + Vite + React 19**. Production uses **Bun 1.4.x (latest stable)**. Dockerfiles pin `oven/bun:1.4` / `oven/bun:1.4-slim` by digest for reproducible builds, while CI floats on the latest `1.4.x`.

---

## Bizi Wrapped 2026 (`/wrapped`)

Experiencia narrativa fullscreen (mobile-first) que resume el año 2026 de Bizi
Zaragoza. Vive en `src/app/wrapped.tsx`, con la lógica pura en `src/lib/wrapped/`
y la interfaz en `src/app/_components/wrapped/`. No añade dependencias.

- **Datos:** agregaciones ya existentes (`DailyStationStat`, `HourlyStationStat`,
  `DailySystemStat`) leídas en `src/lib/wrapped/source.server.ts`, cacheadas una
  hora en Redis. No hay migraciones ni escrituras nuevas.
- **Honestidad:** el sistema no registra viajes. Todas las cifras son *movimientos
  estimados* a partir de la variación de bicis y anclajes; la interfaz lo explica
  en lenguaje llano, en pantalla y en la imagen compartible. La pantalla de
  "impacto" se sustituye por una comparativa mensual y una nota metodológica, sin
  atribuir coches evitados ni CO₂.
- **Degradación:** si la fuente falla, se muestra una pantalla honesta sin
  cifras. `WRAPPED_SAMPLE_DATA=true` sirve un fixture **marcado como datos de
  ejemplo** solo para desarrollo.
- **Compartir:** tarjeta 1080×1350 generada en canvas, Web Share API con imagen
  cuando está disponible, descarga PNG, copia de enlace y WhatsApp.

---

## Mobile App Integration

This project exposes specialized analytical APIs that power the **[BiziMobile](https://github.com/gcaguilar/bizimobile)** application. When a station is empty, the mobile app uses our predictions and mobility signals to help users find the nearest available bike with high confidence using historical occupancy patterns.

Mobile clients must send `Authorization: Bearer <accessToken>` together with `X-Installation-Id` on authenticated endpoints. Installation registration requires an Ed25519 proof of possession: sign `platform + "\\n" + appVersion + "\\n" + osVersion + "\\n" + publicKey + "\\n" + challenge` with the private key matching the base64-encoded SPKI `publicKey`. Geo requests (`POST /api/geo/search` and `POST /api/geo/reverse`) always require an Ed25519 signature over `timestamp + "." + JSON.stringify(bodyWithoutSignature)` using that registered public key; legacy RSA signature headers are not used.

Refresh tokens are no longer stored in plaintext in the database. The backend persists only `refreshTokenHash`, rotates refresh tokens on every successful refresh, and returns the same encrypted rotation result for legitimate concurrent retries during a short grace window. Reuse outside that window revokes the installation.

---

## Operational Security & API Access

- Every API response includes `X-Request-Id`. Clients may send their own `X-Request-Id` to correlate calls, logs, Sentry traces, and persisted security events.
- `GET /api/collect` and `POST /api/collect` require `X-Ops-Api-Key`.
- Low-cost read endpoints remain anonymous: `GET /api/status`, `GET /api/stations`, `GET /api/rankings`, `GET /api/alerts`, `GET /api/patterns`, `GET /api/heatmap`, `GET /api/openapi.json`, `GET /api/docs`, and `GET /api/app-versions`.
- Elevated public access requires a personal `x-api-key` on:
  - `GET /api/stations?format=csv`
  - `GET /api/rankings?format=csv`
  - `GET /api/rankings` when `limit > 100`
  - `GET /api/alerts` when `limit > 100`
  - `GET /api/history?format=csv`
  - `GET /api/rebalancing-report?format=csv`
  - `GET /api/rebalancing-report` when `days > 30`
  - `GET /api/alerts/history` when `format=csv` or `limit > 500`
  - `GET /api/mobility` when `mobilityDays > 30` or `demandDays > 60`
- `/api/mobility` day windows snap down to the nearest preset (1, 7, 14, 30, 90, 180, 365) so cache cardinality stays bounded; the payload always reports the window actually applied.
- `GET /api/health/live` and `GET /api/health/ready` stay unauthenticated for orchestration probes, but only expose probe-safe payloads. Use `GET /api/status` for richer operational visibility.
- Sensitive routes (`/api/install/register`, `/api/token/refresh`, `/api/geo/*`, `/api/collect`, and elevated public routes) use shared Redis-backed rate limiting, structured audit events, and explicit CORS allowlists for mobile/auth surfaces.
- Set `MOBILE_API_ENABLED=true` when mobile clients are deployed and list every browser origin in `MOBILE_API_ALLOWED_ORIGINS` (comma-separated). Production startup fails if mobile access is enabled without explicit origins. `APP_URL` is also accepted for same-origin calls.
- Mobile CORS applies only to `/api/install/register`, `/api/token/refresh`, and `/api/geo/*`; public read APIs remain same-origin and never emit wildcard CORS.
- Third-party API consumers get their key from the `/developers` page: they log in via Auth0 Universal Login (Authorization Code flow, `/api/auth/login` → `/api/auth/callback`), then `POST /api/developer/register` (session-gated, rate-limited per IP) mints an API key for their stable Auth0 `sub`. The response includes the full key (`biz_live_…`, shown once) and its rate limit; it is sent as `x-api-key: <key>` on elevated public routes. There is no token exchange step and no OAuth client to configure — one header is the whole contract.
- Elevated routes accept a second credential: the developer login session cookie. The dashboard's own UI (alert CSV export, rebalancing CSV export, the 60-day rebalancing window) needs those routes but runs in a visitor's browser, which cannot hold a key — we store only the hash, and `<a download>` navigations cannot send headers. So those features prompt the visitor to log in, and the request then authenticates with the `SameSite=Lax` HttpOnly session cookie instead. Session and bearer callers are rate-limited per stable Auth0 subject (`sub`), separately from any key they own.
- Keys are stored only as a SHA-256 hash (`ApiKey.keyHash`); the plaintext exists solely in the creation response. Rate limiting is applied per key id, using the per-key override (`ApiKey.customRateLimit`/`customRateWindow`) when set, otherwise the default in `src/lib/security/api-keys.ts`. Anonymous callers on non-elevated routes fall back to a per-IP bucket. Each developer may hold up to `MAX_KEYS_PER_OWNER` (5) live keys.
- Developers list their own live keys at `GET /api/developer/keys` (prefix and usage metadata only, never the secret) and revoke one at `POST /api/developer/revoke` (`{ keyId }`, session-gated, ownership-checked against the local account) — both drive the `/developers` page UI. Legacy email-owned keys are safely claimed by that account after the owner logs in with the verified email.
- The developer login uses an Auth0 application of type "Regular Web Application" (`AUTH0_LOGIN_CLIENT_ID`/`AUTH0_LOGIN_CLIENT_SECRET` — confidential client, code exchange happens server-side in `/api/auth/callback`). The logged-in session is a TanStack Start sealed cookie (`SESSION_SECRET`, min 32 chars, `SameSite=Lax`/`Secure`) and resolves to the same global account as an Auth0 bearer token from the public MCP. `AUTH0_ACCESS_TOKEN_ALLOWED_CLIENT_IDS` restricts direct OAuth clients; set `MCP_AUTH0_OBO_CLIENT_ID` to the separate Auth0 Custom API Client used by the MCP's On-Behalf-Of exchange. The API continues to accept only its exact `AUTH0_AUDIENCE`, never the MCP resource audience.
- `POST /api/developer/register`, `POST /api/developer/revoke` and `GET /api/developer/keys` are session-gated through the shared `requireDeveloperSession()` guard. The two mutating routes also reject cross-origin requests as CSRF protection: if the request carries an `Origin` header, it must match the request's own `Host` (`rejectCrossOriginRequest()` in `src/lib/security/http.ts`) or the request is rejected with 403.

---

## Traceability & Observability

- `Install` now stores `refreshTokenHash`, `refreshTokenIssuedAt`, `lastSeenAt`, `lastAuthAt`, `revokedAt`, and `publicKeyFingerprint`.
- `CollectionRun` persists each ingestion lifecycle with `collectionId`, trigger (`cron` or `manual`), `requestId`, snapshot metadata, counters, warnings, errors, and timestamps.
- `SecurityEvent` stores operational audit events such as auth failures, token reuse, invalid signatures, rate-limit denials, and manual collection triggers. IP and user-agent are stored as hashes, not plaintext.
- Server logs are emitted as structured JSON to stdout and Sentry sampling is configurable per runtime through env vars instead of fixed `1.0` sampling.
- Production startup validates critical runtime configuration, including `JWT_SECRET`, `SIGNATURE_SECRET`, `OPS_API_KEY`/`COLLECT_API_KEY`, `REDIS_URL`, and a valid `APP_URL`; when developer login is configured (`AUTH0_LOGIN_CLIENT_ID` set) it also requires `AUTH0_DOMAIN`, `AUTH0_LOGIN_CLIENT_SECRET` and `SESSION_SECRET` — see `src/lib/security/config.ts`. Outside production, the same secrets are checked against known dev-default/placeholder values and logged as a warning rather than failing startup.
- If Redis is unavailable, rate limiting fails open (the request is allowed) rather than blocking traffic; this is reported once per process as a Sentry warning in addition to the structured log, so the degradation isn't silent.

### Web analytics

- Public web analytics uses PostHog Cloud EU with a privacy-minimal event contract: no free-text queries, no raw route params, no station or district IDs in custom dashboard events, no person profiles, and no session replay/heatmaps/autocapture.
- Analytics is off until the visitor explicitly consents; the choice is persisted, revocable from the footer, and blocks the SDK entirely when denied. IP discard is a project-level setting in PostHog (EU projects default to discarding IP): verify it before production. See [`docs/POSTHOG.md`](docs/POSTHOG.md).

---

## Supported Cities

The project natively supports multiple cities out of the box. To switch cities, configure these environment variables:

| City | `CITY` Key | `GBFS_DISCOVERY_URL` |
| :--- | :--- | :--- |
| **Zaragoza** | `zaragoza` | `https://zaragoza.publicbikesystem.net/customer/gbfs/v2/gbfs.json` |
| **Madrid** | `madrid` | `https://madrid.publicbikesystem.net/customer/gbfs/v2/gbfs.json` |
| **Barcelona** | `barcelona` | `https://barcelona-sp.publicbikesystem.net/customer/gbfs/v2/gbfs.json` |

---

## Nominatim Geocoding

The public `nominatim.openstreetmap.org` service has a strict usage policy. In practice, to avoid `403` responses you should configure the app with a real application identity and stay below **1 request per second** across the whole deployment.

- Set `APP_URL` to the public origin of the app so outgoing requests include a valid `Referer`.
- Set `NOMINATIM_CONTACT_EMAIL` in production so the requests are contactable.
- Avoid client-side autocomplete patterns against the public API. Repeated per-keystroke searches can get blocked.
- If you expect higher volume, point `NOMINATIM_BASE_URL` to your own Nominatim instance or another provider.

---

## Deployment (Docker Compose)

The architecture supports multiple isolated city deployments in a single `docker-compose.yml`:

### Isolated Services
Each city runs its own container, allowing independent scaling and city-specific SEO:

```yaml
services:
  zaragoza-app:
    environment:
      - CITY=zaragoza
      - DATABASE_URL=postgresql://user:pass@postgres:5432/bizidashboard
      - Port: 3000
  
  madrid-app:
    environment:
      - CITY=madrid
      - DATABASE_URL=postgresql://user:pass@postgres:5432/bizidashboard
      - Port: 3001
```

### Automatic Schema Isolation
When a city container starts, it automatically executes `SET search_path TO "city-name"`, ensuring isolation within a shared database instance.

---

## Agente social diario (Instagram)

`social-zaragoza` is an optional service built from its own `social.Dockerfile`,
which runs a single command (`bun scripts/start-social.mjs`). It publishes
deterministic Spanish content through Buffer with no LLM and no approval step:
three stories per day (08:30, 13:00 and 18:30 Europe/Madrid), a weekly
variety story on Wednesdays (09:00), a district carousel on Mondays (09:00) and
the monthly report carousel on day 1 (10:00). The weekly carousel adds a
rotating "Barrio del día" slide: a deterministic editorial focus that avoids the
districts featured in the previous six weeks, so territorial content is not
always the same top ranking. The Wednesday story rotates one of five themes per
ISO week (station of the day, how the activity index works, monthly record,
myth vs data, network figures) and is skipped when its theme lacks data.

- **Enable**: production must set `SOCIAL_ENABLED=1`. The compose default is
  `${SOCIAL_ENABLED:-false}`, so a plain `docker compose up` does not start the
  agent without Buffer credentials. `SOCIAL_DRY_RUN=1` builds the post and
  records it as `skipped` (`dry_run`) without uploading or publishing. The image
  has no entrypoint selector: a container built from `social.Dockerfile` can
  only run the social process, and it never runs migrations (that is the
  web/jobs containers' job).
- **Environment**: `SOCIAL_ENABLED`, `SOCIAL_CITY`, `SOCIAL_TIMEZONE`,
  `SOCIAL_STATE_DB`, `SOCIAL_DRY_RUN`, `SOCIAL_CATCHUP_MINUTES`,
  `SOCIAL_CATCHUP_SWEEP_MINUTES`,
  `BUFFER_API_KEY`, `BUFFER_CHANNEL_ID`, `TMPFILES_EXPIRE_SECONDS` (see
  `.env.example`). `SOCIAL_CITY` must match `CITY` and `SOCIAL_TIMEZONE` must be
  `Europe/Madrid`; the service refuses to start otherwise, because the Prisma
  schema and the analytics windows depend on them.
- **Channel discovery**: `bun run social:discover` prints the Buffer
  organizations and channels without publishing.
- **Attribution**: feed CTAs append
  `utm_source=instagram&utm_medium=social&utm_campaign=<slot>` (plus
  `utm_content=<theme>` when the piece has one), so web analytics can separate
  Instagram traffic from direct visits.
- **Status and audit**: `bun run social:status [--days 30] [--limit 200]
  [--total-stations 276]` reads the local SQLite and prints sent/skipped/error
  counts, repeated stations, daily station coverage and the districts shown. It
  never calls Buffer or Instagram.
- **Preview**: `bun run social:preview --slot morning|midday|afternoon|feature|weekly|monthly
  [--date YYYY-MM-DD] [--out DIR]`, or `bun run social:preview --day YYYY-MM-DD
  [--out DIR]` to render morning, midday and afternoon in order with shared
  same-day station rotation. Images default to `.tmp/social`; the command reads
  analytics but never uploads, writes state or publishes.
- **State**: SQLite in the `social-state` volume
  (`/app/data/social.sqlite`), single replica only. Analytics comes from
  Postgres read-only; the agent never writes to Postgres.
- **Scheduling and catch-up**: all six cron jobs use `runOnInit: false`; on
  startup and every `SOCIAL_CATCHUP_SWEEP_MINUTES` (15 by default) the agent
  recovers missed slots only within `SOCIAL_CATCHUP_MINUTES` (120 by default)
  after their time. Sweeps never overlap; terminal `error` records and stale
  `publishing` records are never retried automatically (the latter require
  manual review).
- **Monitors**: `social-morning`, `social-midday`, `social-afternoon`,
  `social-feature`, `social-weekly` and `social-monthly` in Sentry. The alert
  rules are an operational step, not created by code.
- **Failure policy**: stale data, an unready monthly report, a failed
  upload/preflight or a Buffer error skip or error the slot and report to
  Sentry. Nothing stale or fallback is published.
- **tmpfiles caveat**: images are public tmpfiles.org URLs with a 2-hour
  lifetime (`expire=7200`). The upload API returns the file page, not the JPEG;
  the adapter downloads that page and extracts the real tokenized
  `/dl/{token}/{id}/{name}` link before preflighting it. Availability and terms
  are third-party dependencies; if the page has no direct link or the URL does
  not return JPEG bytes, the slot is skipped.
- **Before enabling**: run the manual contract test (one story and one weekly
  carousel) against the real channel.

---

## Adding New Lyft/GBFS Systems

Adding a new compatible city is easy:

1. Update `CITIES` and `CITY_CONFIGS` in `src/lib/constants.ts`.
2. Find the system's `gbfs.json` URL.
3. Deploy a new Docker service instance with the corresponding `CITY`, `GBFS_DISCOVERY_URL`, `REDIS_URL`, `APP_URL`, and operational secrets.
4. Run migrations for the new schema:
   ```bash
   DATABASE_URL="postgresql://user:pass@host:5432/db?schema=newcity" npx prisma migrate deploy
   ```

---

## Tech Stack

- **Framework**: TanStack Start + TanStack Router + React 19
- **Build Tool**: Vite 8 with TanStack Start/Router plugins
- **Runtime**: Bun `1.4.x` (latest stable) in local tooling, CI, and Docker
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis
- **Testing**: Vitest and Playwright
- **Observability**: Sentry for TanStack Start

Core commands:

```bash
bun install --frozen-lockfile
bun run dev
bun run lint
bun run test
bun run build
```

---

## Observability (Sentry)

Sentry monitors errors and performance across both the browser and the server using the
official TanStack Start integration (`@sentry/tanstackstart-react`).

### Wiring

- **Vite plugin**: `sentryTanstackStart` (kept **last** in `vite.config.ts`) injects the
  tunnel route, instruments middlewares, and uploads source maps at build time.
- **Client**: `src/client.tsx` imports `src/instrument.client.ts` (SDK init) before
  hydration; `src/router.tsx` adds `tanstackRouterBrowserTracingIntegration` so
  navigations become transactions.
- **Server**: `src/server.ts` imports `src/instrument.server.ts` (SDK init) and wraps the
  TanStack Start handler with `wrapFetchWithSentry`.
- **Global middlewares**: `src/start.ts` registers `sentryGlobalRequestMiddleware` and
  `sentryGlobalFunctionMiddleware`, so every request and server function is traced and
  captured.
- **Jobs**: `src/jobs/standalone.ts` imports `src/instrument.server.ts`, so the cron
  collection/aggregation runs report errors, emit cron monitors (`Sentry.withMonitor`)
  and custom spans.
- **Error boundaries**: route `errorComponent`s and the dashboard class boundaries report
  through `src/lib/route-error-reporting.tsx`.
- **Logs**: `src/lib/logger.ts` forwards warn/error lines to Sentry Logs when enabled.

### Configuration

Runtime (server + jobs):

- `SENTRY_DSN` for server/jobs events (falls back to `VITE_SENTRY_DSN`).
- `SENTRY_TRACE_SAMPLE_RATE` (falls back to `VITE_SENTRY_TRACE_SAMPLE_RATE`).
- `APP_ENV` to override the reported environment (defaults to `NODE_ENV`).
- `SENTRY_DYNACONF_RELEASE` as the release fallback (`GIT_SHA` wins in CI/Docker).
- `SENTRY_LOGS_ENABLED=true` to forward server warn/error logs to Sentry Logs.

Build-time (inlined into the browser bundle by Vite):

- `VITE_SENTRY_DSN`, or `SENTRY_DSN` as a fallback (a single DSN configures both sides).
- `VITE_SENTRY_TRACE_SAMPLE_RATE`.
- `VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE` (default `0.05`) and
  `VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE` (default `1.0`).
- `VITE_SENTRY_LOGS_ENABLED=true` to forward browser warn/error logs.

### Privacy

`sendDefaultPii` is disabled everywhere, the browser sets `dataCollection.userInfo = false`,
Session Replay masks all text and blocks media, and the server strips request cookies in
`beforeSend`. Client-disconnect `AbortError`s are filtered on both sides.

### Source maps

During production builds, if a `SENTRY_AUTH_TOKEN` (plus `SENTRY_ORG`/`SENTRY_PROJECT`) is
present, the build uploads source maps and deletes the `.map` files from `dist/`.

### Docker note

`VITE_*` variables are compiled at build-time. When building Docker images, pass them
through `build.args` (not only runtime env). The Dockerfile also forwards
`SENTRY_AUTH_TOKEN`/`SENTRY_ORG`/`SENTRY_PROJECT` to the builder stage for source maps.

### CSP compatibility

The browser SDK delivers through an opaque, same-origin tunnel path (`/monitoring`), so
`connect-src 'self'` is enough. Sentry delivery origins are still allowlisted (derived from
`SENTRY_DSN`/`VITE_SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN`) for direct delivery.

## Analytics (PostHog Cloud EU)

PostHog is resolved by the server at runtime only in production and only when `POSTHOG_KEY` is set:

- `POSTHOG_KEY` — public project token; leave empty to disable analytics entirely
- `POSTHOG_HOST` — ingestion host, defaults to `https://eu.i.posthog.com`
- `POSTHOG_UI_HOST` — app host, defaults to `https://eu.posthog.com`

See [`docs/POSTHOG.md`](docs/POSTHOG.md) for the consent flow, event catalogue, privacy controls and Coolify setup. The CSP derives `script-src` and `connect-src` from the configured host when a key exists; no PostHog origin is allowed otherwise. These values are runtime environment variables, not Docker build arguments.

## CSP rollout strategy

To avoid telemetry regressions while tightening CSP:

- Keep Sentry and PostHog domains explicitly allowlisted.
- Use `CSP_REPORT_ONLY=true` first to emit `Content-Security-Policy-Report-Only`.
- Add exceptional script, connection, or frame origins only through `CSP_SCRIPT_SRC_ORIGINS`, `CSP_CONNECT_SRC_ORIGINS`, or `CSP_FRAME_SRC_ORIGINS`; invalid URLs stop server startup. The feedback form iframe origin (Tally by default) is allowlisted automatically in `frame-src`.
- Review violations in staging, then enable strict enforcement in production.

After deployment, run the production security smoke test with the same expected analytics values:

```bash
SMOKE_MOBILE_ORIGIN=capacitor://app.example \
POSTHOG_KEY=your-project-token \
bun run qa:security:smoke -- --base-url https://datosbizi.com
```

---

## CI Quality Gates

Main CI currently runs:

- dependency install with Bun `1.4.x` (latest stable)
- Prisma client generation and migrations
- QA database seed
- lint
- unit tests
- production build

Dependabot is configured for the current stack and groups npm updates by TanStack, Prisma, Vite/Vitest, React, Sentry, and test/lint tooling. Docker and GitHub Actions updates are tracked separately.

Additional QA gates are available as scripts (`qa:validate:site-env`, `qa:audit`, `qa:audit:check`, `security:audit`) and can be executed locally or in dedicated workflows.

For production vitals checks, `qa:vitals:prod` captures FCP/LCP/CLS plus INP and TTFB, and `qa:vitals:check` enforces thresholds.

---

## License

Licensed under the **GNU General Public License v3.0 (GPLv3)**.
