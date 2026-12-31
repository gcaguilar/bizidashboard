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

## Self-hosting any BiciRadar city

BiziDashboard is a portable single-instance analytics site. The instance is configured at runtime with environment variables and the built-in catalog in `src/lib/city-catalog.ts` contains the 51 cities supported by BiciRadar (`src/lib/city-catalog.ts` is sourced from gcaguilar/biciradar's `City.kt`).

### Minimum configuration

1. Copy `.env.example` to `.env` and set the operational secrets required by production (`JWT_SECRET`, `SIGNATURE_SECRET`, `OPS_API_KEY` or `COLLECT_API_KEY`, `REDIS_URL`, `APP_URL`).
2. Choose a city from the catalog (`CITY=valencia`, `CITY=bilbao`, `CITY=las_palmas`, ...). The GBFS discovery URL, default map coordinates and timezone are derived from the catalog.
3. To use an arbitrary public GBFS source, set `CITY=my_city`, `GBFS_URL=https://.../gbfs.json`, `CITY_NAME=My City` and `TIMEZONE=...`.
4. Review the neutral branding defaults (`BRAND_NAME=BiciDashboard`, `SYSTEM_NAME=bici pública`, `CITY_NAME` from the catalog) and override them as needed.
5. Start the generic stack with `docker compose up -d --build`. The optional social publisher runs with `docker compose --profile social up -d`.
6. To publish districts, copy a GeoJSON FeatureCollection into `public/data/` and set `DISTRICTS_GEOJSON_URL=/data/your-file.geojson` and `DISTRICTS_NAME_PROPERTY=distrito` (or your property name). Set `DISTRICTS_GEOJSON_URL` to an empty value to disable districts.

### Runtime configuration reference

- Instance: `CITY`, `CITY_NAME`, `SYSTEM_NAME`, `BRAND_NAME`, `APP_URL`, `TIMEZONE`, `GBFS_URL`/`GBFS_DISCOVERY_URL`, `SERVICE_CALENDAR_JSON`.
- Maps: `MAP_CENTER_LAT`, `MAP_CENTER_LNG`, `MAP_ZOOM`, `MAP_STYLE_URL_DARK`, `MAP_TILE_URLS_LIGHT`, `MAP_TILE_URLS_DARK`, `MAP_TILE_ATTRIBUTION_LIGHT`, `MAP_TILE_ATTRIBUTION_DARK`, `MAP_GLYPHS_URL`. Legacy `VITE_MAP_*` values remain build-time fallbacks.
- Districts: `DISTRICTS_GEOJSON_URL`, `DISTRICTS_NAME_PROPERTY`.
- Optional surfaces: `FEATURE_BICIRADAR_PROMO`, `FEATURE_WRAPPED`, `FEATURE_MCP`, `FEATURE_FEEDBACK`, `FEATURE_SOCIAL`/`SOCIAL_ENABLED`.
- Links/legal: `INSTANCE_OWNER_NAME`, `INSTANCE_OWNER_URL`, `CONTACT_URL`, `REPOSITORY_URL`, `INSTAGRAM_URL`, `FEEDBACK_URL`, `MCP_SERVER_URL`, `OG_IMAGE_PATH`.
- Analytics: `POSTHOG_KEY`, `POSTHOG_HOST`, `POSTHOG_UI_HOST`, `POSTHOG_ASSET_ORIGIN` (optional; EU asset host is used only with the default EU host). See `docs/POSTHOG.md`.
- Social: `SOCIAL_ENABLED`, `SOCIAL_CITY` (optional, defaults to `CITY`), `SOCIAL_TIMEZONE` (optional, defaults to `TIMEZONE`), `SOCIAL_HASHTAGS`, `SOCIAL_STATE_DB`, `SOCIAL_DRY_RUN`, `SOCIAL_CATCHUP_MINUTES`, `SOCIAL_CATCHUP_SWEEP_MINUTES`, `BUFFER_API_KEY`, `BUFFER_CHANNEL_ID`, `TMPFILES_EXPIRE_SECONDS`.
  `BUFFER_TIMEOUT_MS` defaults to 60000 (range 1000–600000). If a publish
  result is uncertain, the slot stays in `publishing`. Check Buffer's queue
  and published posts before manually retrying a `stale_publishing` slot.
- External services already configured by environment: Sentry (`SENTRY_*`/`VITE_SENTRY_*`), Nominatim (`NOMINATIM_*`), Auth0 developer login, mobile API and Resend email.

The ingestion client supports GBFS 2.x and 3.0 feeds (including `data.feeds`, localized station names, ISO timestamps, `num_vehicles_available` and optional dock counts). No schema migrations are needed beyond the existing per-city Prisma migration flow: the Docker entrypoint creates the `CITY` schema and runs `prisma migrate deploy`.

Public route and `/api/*` contracts are preserved. Existing city-suffixed legacy URLs redirect to their canonical pages.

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
- Server and jobs report by default only with `NODE_ENV=production`. Set
  `APP_ENV=local` when running a production build locally. `SENTRY_ENABLED=true`
  or `false` overrides these defaults; a DSN is still required.
- `SENTRY_TRACE_SAMPLE_RATE` (falls back to `VITE_SENTRY_TRACE_SAMPLE_RATE`).
- `APP_ENV` to override the reported environment (defaults to `NODE_ENV`).
- `SENTRY_DYNACONF_RELEASE` as the release fallback (`GIT_SHA` wins in CI/Docker).
- `SENTRY_LOGS_ENABLED=true` to forward server warn/error logs to Sentry Logs.

Build-time (inlined into the browser bundle by Vite):

- `VITE_SENTRY_DSN`, or `SENTRY_DSN` as a fallback (a single DSN configures both sides).
- Development, loopback hosts and `VITE_APP_ENV=local` disable browser reporting
  by default. `VITE_SENTRY_ENABLED=true` or `false` overrides these checks.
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

Para probar localmente con el último snapshot real de estaciones, sin usar red en CI:

```bash
# Descarga https://datosbizi.com/api/stations?format=csv y restaura la BD de QA
bun run qa:seed:live
# URL configurable para apuntar a otra instancia o a un CSV local servido por HTTP
QA_STATIONS_CSV_URL=http://127.0.0.1:3000/api/stations?format=csv bun run qa:seed:live
```

`bun run qa:seed` sigue siendo la semilla sintética y determinista que usan CI y `qa:ci:local`; no hace peticiones de red. `qa:seed:live` restaura las estaciones y el último snapshot del CSV real y deriva el histórico de QA a partir de ellas.

For production vitals checks, `qa:vitals:prod` captures FCP/LCP/CLS plus INP and TTFB, and `qa:vitals:check` enforces thresholds.

---

## License

Licensed under the **GNU General Public License v3.0 (GPLv3)**.
