---
name: "make_instance_portable_and_multisource"
description: "Make BiziDashboard a portable self-hosted instance configurable for any GBFS source supported by BiciRadar"
created_at: "2026-12-17T16:41:34Z"

created_by:
  tool: "OpenCode"
  model:
    name: "DeepSeek V4.1 Flash"
    version: "1214"
    reasoning_effort: "high"
---

# Goal

Make BiziDashboard a portable, self-hostable instance that can ingest any public GBFS source in BiciRadar's city catalog or an arbitrary configured GBFS feed. The instance must expose runtime-configurable city identity, brand, maps, districts, timezone, analytics, social publishing and optional integrations with a neutral brand by default, while preserving the existing public route and `/api/*` contracts.

# Context

The current deployment is hardcoded around Zaragoza and DatosBizi, even though the storage layer already isolates each city in its own PostgreSQL schema.

- Architecture vocabulary and module boundaries: [CONTEXT.md](../../../CONTEXT.md).
- Public route and API contracts that must not break: [docs/product/datosbizi-observatorio.md](../../../docs/product/datosbizi-observatorio.md).
- Internationalization and dictionary conventions: [docs/i18n/english-version.md](../../../docs/i18n/english-version.md).
- Analytics architecture and privacy rules: [docs/POSTHOG.md](../../../docs/POSTHOG.md).
- Social publisher architecture and copy conventions: [docs/social/instagram-story-patterns.md](../../../docs/social/instagram-story-patterns.md) and [src/lib/social/copy.ts](../../../src/lib/social/copy.ts).
- Current deployment, build and verification commands: [README.md](../../../README.md), [package.json](../../../package.json), [Dockerfile](../../../Dockerfile), [jobs.Dockerfile](../../../jobs.Dockerfile), [social.Dockerfile](../../../social.Dockerfile), [docker-compose.yml](../../../docker-compose.yml), [.env.example](../../../.env.example), [.github/workflows/docker-image.yml](../../../.github/workflows/docker-image.yml).
- BiciRadar source catalog and feed normalization reference: [City.kt](https://github.com/gcaguilar/biciradar/blob/main/shared/core/src/commonMain/kotlin/com/gcaguilar/biciradar/core/City.kt) and [BiziApi.kt](https://github.com/gcaguilar/biciradar/blob/main/shared/core/src/commonMain/kotlin/com/gcaguilar/biciradar/core/BiziApi.kt).
- There is no `AGENTS.md` in this repository. Use `CONTEXT.md`, the docs above, and the project scripts `bun run lint`, `bun run test` and `bun run build` as verification references.
- No Prisma schema or migration changes are needed: `CITY` already selects the PostgreSQL schema in [ops/create-schema.ts](../../../ops/create-schema.ts), [src/lib/prisma-client.ts](../../../src/lib/prisma-client.ts) and [src/lib/db.ts](../../../src/lib/db.ts). The `identity` schema already lives outside each city schema.

Relevant implementation areas found during the deep search:

- Fixed city list and defaults: [src/lib/constants.ts](../../../src/lib/constants.ts), [src/lib/site.ts](../../../src/lib/site.ts), [src/services/gbfs-client.ts](../../../src/services/gbfs-client.ts), [src/jobs/bizi-collection.ts](../../../src/jobs/bizi-collection.ts), [src/services/shared-data/coverage-service.ts](../../../src/services/shared-data/coverage-service.ts).
- GBFS v2-only parsing and validation: [src/schemas/gbfs.ts](../../../src/schemas/gbfs.ts), [src/lib/collection-pipeline.ts](../../../src/lib/collection-pipeline.ts), [src/services/data-validator.ts](../../../src/services/data-validator.ts), [src/services/data-storage.ts](../../../src/services/data-storage.ts). Real BiciRadar feeds include GBFS 3.0 `data.feeds`, ISO `last_updated`/`last_reported`, `num_vehicles_available`, localized names and optional `num_docks_available`/`capacity`.
- Timezone and calendar assumptions: [src/lib/timezone.ts](../../../src/lib/timezone.ts), [src/lib/dst.ts](../../../src/lib/dst.ts), [src/analytics/queries/local-time-sql.ts](../../../src/analytics/queries/local-time-sql.ts), [src/lib/format.ts](../../../src/lib/format.ts), [src/lib/service-calendar.ts](../../../src/lib/service-calendar.ts).
- Map center and build-time styles: [src/lib/map-view-state.ts](../../../src/lib/map-view-state.ts), [src/lib/map-style.ts](../../../src/lib/map-style.ts), [src/app/dashboard/_components/MapEngine.tsx](../../../src/app/dashboard/_components/MapEngine.tsx), [src/app/estadisticas/evolucion/_components/EvolutionMap.tsx](../../../src/app/estadisticas/evolucion/_components/EvolutionMap.tsx), [src/lib/security/csp.mjs](../../../src/lib/security/csp.mjs).
- Zaragoza district dependency: [public/data/distritos-zaragoza.geojson](../../../public/data/distritos-zaragoza.geojson), [src/lib/districts.ts](../../../src/lib/districts.ts), [src/lib/districts.server.ts](../../../src/lib/districts.server.ts), [src/lib/seo-districts.ts](../../../src/lib/seo-districts.ts), [src/jobs/social/districts.ts](../../../src/jobs/social/districts.ts), [scripts/test-district-assignment.ts](../../../scripts/test-district-assignment.ts), [scripts/compare-geojson.ts](../../../scripts/compare-geojson.ts).
- Branding, copy and SEO: [src/lib/site.ts](../../../src/lib/site.ts), [src/lib/seo-pages.ts](../../../src/lib/seo-pages.ts), [src/lib/seo-landing.server.tsx](../../../src/lib/seo-landing.server.tsx), [src/lib/seo-head.ts](../../../src/lib/seo-head.ts), [src/lib/faq-content.ts](../../../src/lib/faq-content.ts), [src/lib/og-cards.ts](../../../src/lib/og-cards.ts), [src/lib/i18n/messages](../../../src/lib/i18n/messages), [src/lib/wrapped](../../../src/lib/wrapped), [src/app/__root.tsx](../../../src/app/__root.tsx), [src/components/Footer.tsx](../../../src/components/Footer.tsx), [src/app/llms[.]txt.ts](../../../src/app/llms[.]txt.ts), [src/app/llms-full[.]txt.ts](../../../src/app/llms-full[.]txt.ts), [src/app/feed[.]xml.ts](../../../src/app/feed[.]xml.ts), [src/app/sitemap[.]xml.ts](../../../src/app/sitemap[.]xml.ts), [public/manifest.json](../../../public/manifest.json).
- Static city-suffixed SEO routes: [src/app/barrios-bizi-zaragoza.tsx](../../../src/app/barrios-bizi-zaragoza.tsx), [src/app/como-funciona-bizi-zaragoza.tsx](../../../src/app/como-funciona-bizi-zaragoza.tsx), [src/app/cuantas-estaciones-tiene-bizi-zaragoza.tsx](../../../src/app/cuantas-estaciones-tiene-bizi-zaragoza.tsx), [src/app/donde-hay-bici-zaragoza.tsx](../../../src/app/donde-hay-bici-zaragoza.tsx), [src/app/estaciones-mas-usadas-zaragoza.tsx](../../../src/app/estaciones-mas-usadas-zaragoza.tsx), [src/app/estadisticas-bizi-zaragoza.tsx](../../../src/app/estadisticas-bizi-zaragoza.tsx), [src/app/informes-mensuales-bizi-zaragoza.tsx](../../../src/app/informes-mensuales-bizi-zaragoza.tsx), [src/app/mapa-estaciones-bizi-zaragoza.tsx](../../../src/app/mapa-estaciones-bizi-zaragoza.tsx), [src/app/ranking-estaciones-bizi.tsx](../../../src/app/ranking-estaciones-bizi.tsx), [src/app/uso-bizi-por-estacion.tsx](../../../src/app/uso-bizi-por-estacion.tsx), [src/app/uso-bizi-por-hora.tsx](../../../src/app/uso-bizi-por-hora.tsx), [src/app/viajes-por-dia-zaragoza.tsx](../../../src/app/viajes-por-dia-zaragoza.tsx), [src/app/viajes-por-mes-zaragoza.tsx](../../../src/app/viajes-por-mes-zaragoza.tsx).
- Analytics, privacy and external services: [src/lib/analytics/config.ts](../../../src/lib/analytics/config.ts), [src/lib/analytics/client.ts](../../../src/lib/analytics/client.ts), [src/lib/analytics/events.ts](../../../src/lib/analytics/events.ts), [src/lib/feedback.ts](../../../src/lib/feedback.ts), [src/lib/social-profiles.ts](../../../src/lib/social-profiles.ts), [src/app/aviso-legal.tsx](../../../src/app/aviso-legal.tsx), [src/app/privacidad.tsx](../../../src/app/privacidad.tsx), [src/app/contacto.tsx](../../../src/app/contacto.tsx), [src/app/_components/McpInstallGuide.tsx](../../../src/app/_components/McpInstallGuide.tsx), [scripts/security-smoke.mjs](../../../scripts/security-smoke.mjs), [scripts/site-audit.ts](../../../scripts/site-audit.ts), [scripts/validate-site-env.mjs](../../../scripts/validate-site-env.mjs).
- Social publisher: [src/lib/social/config.ts](../../../src/lib/social/config.ts), [src/lib/social/copy.ts](../../../src/lib/social/copy.ts), [src/lib/social/story.ts](../../../src/lib/social/story.ts), [src/lib/social/render.ts](../../../src/lib/social/render.ts), [src/lib/social/media.ts](../../../src/lib/social/media.ts), [src/lib/social/data.ts](../../../src/lib/social/data.ts), [src/jobs/social](../../../src/jobs/social), [scripts/social-preview.ts](../../../scripts/social-preview.ts), [scripts/social-status.ts](../../../scripts/social-status.ts), [scripts/social-discover.ts](../../../scripts/social-discover.ts).
- Deployment and QA scripts: [docker-compose.yml](../../../docker-compose.yml), [ops/docker-entrypoint.sh](../../../ops/docker-entrypoint.sh), [ops/validate-env.mjs](../../../ops/validate-env.mjs), [ops/collect-zaragoza.cron](../../../ops/collect-zaragoza.cron), [ops/collect-madrid.cron](../../../ops/collect-madrid.cron), [ops/collect-barcelona.cron](../../../ops/collect-barcelona.cron), [scripts/site-audit.ts](../../../scripts/site-audit.ts), [scripts/check-site-audit.ts](../../../scripts/check-site-audit.ts), [src/lib/site-audit-report.ts](../../../src/lib/site-audit-report.ts).

# Phases

## Phase 1: Portable self-hosted instance compatible with BiciRadar GBFS sources

### Description

Deliver the complete portability slice end to end: instance configuration and city catalog, normalized GBFS 2.x/3.0 ingestion, configurable timezone and service calendar, configurable maps and optional districts, configurable branding/copy/SEO/legal assets, parameterizable PostHog and external services with optional feature flags, a portable social publisher, and generic self-hosting packaging and documentation. The default brand becomes neutral rather than DatosBizi, while the documented public routes and `/api/*` contracts remain functional.

### Public contracts

#### Instance configuration and city catalog

Created `src/lib/instance-config.ts`:

- Types:
  - `InstanceConfig`: `id`, `cityName`, `systemName`, `brandName`, `siteUrl`, `timezone`, `gbfsDiscoveryUrl`, `map`, `districts`, `serviceCalendar`, `features`, `links`, `ogImagePath`.
  - `PublicInstanceConfig`: client-safe subset containing city/brand/system identity, site URL, map runtime configuration, district config, feature flags, configured public links and `ogImagePath`; it never contains secrets, Buffer credentials, database URLs or server-only integrations.
  - `MapConfig`: `{ center: { latitude: number; longitude: number }; zoom: number; style: MapStyleEnv }`.
  - `DistrictsConfig`: `{ geojsonUrl: string; nameProperty: string } | null`.
  - `ServiceCalendarConfig`: `{ holidays: ReadonlyArray<{ month: number; day: number; label: string }>; events: ReadonlyArray<{ from: string; to?: string; kind: 'event' | 'strike' | 'works' | 'weather'; label: string }> }`.
  - `InstanceFeatureFlags`: `biciradarPromo`, `wrapped`, `mcp`, `feedback`, `social`.
  - `InstanceLinks`: `ownerName`, `ownerUrl`, `contactUrl`, `repositoryUrl`, `instagramUrl`, `feedbackUrl`, `mcpServerUrl`; all nullable and hidden when absent.
- Functions:
  - `parseInstanceConfig(env: Readonly<Record<string, string | undefined>>): InstanceConfig` (pure, validates and returns config).
  - `getInstanceConfig(): InstanceConfig` (memoized runtime config).
  - `resetInstanceConfig(): void` (tests and controlled reloads).
  - `getPublicInstanceConfig(): PublicInstanceConfig`.
  - `getInstanceTimezone(): string`.
  - `getGbfsDiscoveryUrl(): string`.

Created `src/lib/city-catalog.ts`:

- `CITY_CATALOG: readonly CityCatalogEntry[]` with the 51 cities from BiciRadar `City.kt`.
- `CityCatalogEntry`: `{ id: string; displayName: string; gbfsDiscoveryUrl: string; defaultLatitude: number; defaultLongitude: number; timezone: string; supportsEbikes: boolean; country: 'ES' }`.
- `getCityCatalogEntry(id: string): CityCatalogEntry | null`.
- Catalog timezone defaults to `Europe/Madrid` for peninsular and Balearic cities and `Atlantic/Canary` for the Canary Islands entries.

Deleted/replaced fixed city model:

- Remove `CITIES`, `CITY_CONFIGS`, `DEFAULT_CITY`, `isValidCity` and the fixed three-city default as the active source of truth in `src/lib/constants.ts`.
- `CITY` remains the PostgreSQL schema identifier and instance id. It must match `^[a-z][a-z0-9_]{0,62}$`. Unknown ids are allowed only when `GBFS_URL` or `GBFS_DISCOVERY_URL` is configured.
- Legacy city path redirects (`/zaragoza/...`, `/madrid/...`, `/barcelona/...`) remain as compatibility aliases in `src/lib/routes.ts`; they do not define available instances.

Environment override contract:

- `CITY`: instance/schema id, default `zaragoza` for development and compatibility.
- `CITY_NAME`: display name override; default from catalog or a readable title derived from `CITY`.
- `SYSTEM_NAME`: public bike system name; default `bici pública`.
- `BRAND_NAME`: site brand; default `BiciDashboard` (neutral, not DatosBizi).
- `APP_URL` / `VITE_APP_URL`: existing public origin, required in production.
- `TIMEZONE`: IANA timezone override; default from catalog, fallback `Europe/Madrid`.
- `GBFS_URL` or `GBFS_DISCOVERY_URL`: source override; default from catalog when `CITY` is known.
- `MAP_CENTER_LAT`, `MAP_CENTER_LNG`, `MAP_ZOOM`: map default view; defaults from catalog coordinates and zoom `12`.
- `MAP_STYLE_URL_DARK`, `MAP_TILE_URLS_LIGHT`, `MAP_TILE_URLS_DARK`, `MAP_TILE_ATTRIBUTION_LIGHT`, `MAP_TILE_ATTRIBUTION_DARK`, `MAP_GLYPHS_URL`: runtime map configuration. Existing `VITE_MAP_*` names remain as build-time fallbacks for compatibility.
- `DISTRICTS_GEOJSON_URL`: public static path for the district GeoJSON; default `/data/distritos-zaragoza.geojson` only when `CITY === 'zaragoza'`, otherwise no districts unless explicitly configured.
- `DISTRICTS_NAME_PROPERTY`: GeoJSON property containing the district name; default `distrito`.
- `SERVICE_CALENDAR_JSON`: optional JSON string matching `ServiceCalendarConfig`; defaults to Spanish national fixed holidays when catalog `country` is `ES`, with no city-specific events (Pilar is no longer hardcoded).
- `FEATURE_BICIRADAR_PROMO`: boolean, default `false`.
- `FEATURE_WRAPPED`: boolean, default `false`.
- `FEATURE_MCP`: boolean, default `false`; requires `MCP_SERVER_URL` to be useful.
- `FEATURE_FEEDBACK`: boolean, default `true` only when `FEEDBACK_URL` is set; otherwise `false`.
- `FEATURE_SOCIAL`: boolean, default `false`; `SOCIAL_ENABLED` remains accepted as a compatibility alias.
- `INSTANCE_OWNER_NAME`, `INSTANCE_OWNER_URL`, `CONTACT_URL`, `REPOSITORY_URL`, `INSTAGRAM_URL`, `FEEDBACK_URL`, `MCP_SERVER_URL`: optional public links/identity. Missing values hide the corresponding UI links/sections instead of falling back to DatosBizi or personal profiles.
- `FEEDBACK_URL` keeps compatibility aliases `VITE_FEEDBACK_URL` and `NEXT_PUBLIC_FEEDBACK_URL`; remove the hardcoded Tally fallback.
- `OG_IMAGE_PATH`: optional static social image path; default uses the neutral generated/bundled social card.

Modified site and client configuration contract:

- `src/lib/site.ts`: `SITE_NAME`, `SITE_TITLE`, `SEO_SITE_NAME`, `SEO_SITE_TITLE`, `SEO_SITE_DESCRIPTION`, `SEO_HOME_TITLE`, `SEO_HOME_DESCRIPTION` stop being hardcoded DatosBizi constants and become getters/functions driven by `InstanceConfig`: `getBrandName()`, `getSiteName()`, `getSiteTitle()`, `getSeoTitle()`, `getSeoDescription()`, `getSeoHomeTitle()`, `getSeoHomeDescription()`.
- `getCityName()` remains exported and returns the configured city name. `getSiteUrl()` remains exported and uses `APP_URL`/`VITE_APP_URL`/request origin; the `https://datosbizi.com` fallback is removed.
- New server function `getPublicInstanceConfig()` and client hook/provider `useInstanceConfig()` expose `PublicInstanceConfig` through the root/footer loader path.

#### GBFS ingestion

Modified `src/schemas/gbfs.ts`, `src/services/gbfs-client.ts`, `src/services/data-validator.ts`, `src/services/data-storage.ts`, `src/lib/collection-pipeline.ts`, `src/jobs/bizi-collection.ts`, `src/services/shared-data/coverage-service.ts`:

- `GBFSDiscoverySchema` accepts both GBFS 3.0 `data.feeds` and GBFS 2.x `data.<locale>.feeds`; `extractFeedUrl` supports both layouts and tries configured/default locales plus the first available feed list.
- `StationStatusSchema` and normalized status types accept:
  - `num_bikes_available` or GBFS 3.0 `num_vehicles_available`.
  - `num_docks_available` optional (normalized to `0` with a collection warning when absent).
  - `is_installed`, `is_renting`, `is_returning` optional booleans with safe defaults.
  - `last_reported` optional numeric epoch seconds or ISO date string.
  - Root `last_updated` numeric epoch seconds or ISO date string, normalized to a UTC Date/epoch before duplicate checks and storage.
- `StationInformationSchema` accepts `name` and `address` as plain string, localized language list `[{ text, language }]`, or localized object; selects `es`, then `en`, then the first entry. `capacity` remains optional.
- `fetchDiscovery()`, `fetchStationStatus(discovery?)`, `fetchStationInformation(discovery?)` keep their names but return normalized payloads; source URL is resolved with `getGbfsDiscoveryUrl()`, never a hardcoded Zaragoza URL.
- `CollectionPipeline` and `CollectionRun` store the configured `sourceUrl`; station snapshot storage uses normalized `recordedAt` and normalized `bikesAvailable`/`anchorsFree`.
- SSRF protections, redirect validation, retry behavior and response error reporting remain unchanged.
- `coverage-service.ts` reports the configured `gbfsDiscoveryUrl` instead of a Zaragoza constant.
- No Prisma model, migration or `/api/*` response shape changes.

#### Timezone and service calendar

Modified `src/lib/timezone.ts`, `src/lib/dst.ts`, `src/analytics/queries/local-time-sql.ts`, `src/lib/format.ts`, `src/lib/months.ts`, `src/lib/mobility-conclusions.ts`, `src/lib/network-briefing-baseline.ts`, `src/lib/predictions.ts`, `src/lib/station-prediction-view.ts`, `src/lib/system-status.ts`, `src/lib/wrapped/source.server.ts`, `src/jobs/social/*`:

- Remove hardcoded `TIMEZONE = 'Europe/Madrid'` as the only timezone.
- `TIMEZONE` exports become getters/functions based on `getInstanceTimezone()`; SQL local-time fragments and date formatters accept an optional timezone and default to `getInstanceTimezone()`.
- DST helpers use the configured timezone instead of fixed CET/CEST offsets.
- `src/lib/service-calendar.ts`: `getServiceCause(dateKey, calendar = getInstanceConfig().serviceCalendar)` uses configured holidays/events. Remove the hardcoded Fiestas del Pilar branch. Keep Easter calculation for configured holiday calendars.

#### Maps and districts

Modified `src/lib/map-style.ts`:

- `buildMapStyle(theme, env?)` continues to support defaults, but runtime `MAP_*` values from `PublicInstanceConfig` take priority over build-time `VITE_MAP_*` fallbacks.
- Default light/dark styles remain key-free OSM/OpenFreeMap when no custom map is configured, so existing look is preserved for configured instances.
- `resolveMapStyle(theme, config?)` supports passing runtime config.

Modified `src/lib/map-view-state.ts`, `MapEngine.tsx`, `EvolutionMap.tsx`, `dashboard-search.ts`:

- Replace `DEFAULT_DASHBOARD_MAP_VIEW` and local Zaragoza view constants with values from `getPublicInstanceConfig().map.center`/`zoom` or explicit props.
- `EvolutionMap` reads the configured district GeoJSON URL instead of `/data/distritos-zaragoza.geojson`.

Modified `src/lib/districts.ts`, `src/lib/districts.server.ts`, `src/lib/seo-districts.ts`, `src/jobs/social/districts.ts`, `scripts/test-district-assignment.ts`, `scripts/compare-geojson.ts`, `scripts/convert-districts-geojson.ts`:

- `DistrictFeature.properties` is open-ended; `findDistrictName`, `buildStationDistrictMap`, `seo-districts`, ranking enrichment, reports, redistribution, social district mapping and UI use `getInstanceConfig().districts.nameProperty` instead of hardcoded `distrito`.
- `fetchDistrictCollection` returns `null` cleanly when `districts` is `null`; no fetch is attempted.
- All consumers degrade without throwing when districts are absent: hide/empty district cards and links, omit district sections from reports/sitemap/social, and keep station, dashboard, reports and API features functional.
- `getDistrictSlugsFromGeoJson` reads the configured public GeoJSON path server-side; scripts accept the configured path/property or explicit CLI/env overrides instead of only Zaragoza.

#### Branding, copy, SEO, generated assets and legal pages

Modified text and metadata contract:

- All user-facing copy uses configured `brandName`, `cityName` and `systemName` placeholders instead of hardcoded `DatosBizi`, `Bizi`, `Bizi Zaragoza`, `Zaragoza` or `datosbizi.com`.
- Update `src/lib/site.ts`, `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/app/__root.tsx`, `src/lib/seo-head.ts`, `src/lib/public-navigation.ts`, `src/lib/global-search.ts`, `src/lib/faq-content.ts`, `src/app/about.tsx`, `src/app/prensa.tsx`, `src/app/contacto.tsx`, `src/app/aviso-legal.tsx`, `src/app/privacidad.tsx`, `src/app/preguntas-frecuentes.tsx`, `src/app/metodologia.tsx`, `src/app/estado.tsx`, `src/app/developers.tsx`, `src/app/mcp.tsx`, `src/app/biciradar.tsx`, `src/app/wrapped.tsx`, dashboards, reports, comparison, stats pages, wrapped screens/share, monthly report PDF, social images and global metadata.
- `src/lib/i18n/messages/*` replace hardcoded `Bizi Zaragoza`, `DatosBizi` and `Zaragoza` with `{brand}`, `{city}`, `{system}` interpolation; Spanish and English dictionaries stay type-checked.
- Legal/privacy/press/contact/FAQ copy uses configured owner/contact/repository/social/provider values. Missing owner/links render neutral generic wording; no DatosBizi, Guillermo Castella, LinkedIn, Instagram, GitHub or Tally references remain unless explicitly configured.
- Privacy copy dynamically mentions only configured providers/data flows: PostHog only when configured, Sentry only when configured, Tally feedback only when configured, Auth0/developer portal only when configured, Resend only when configured; map/geocoding providers described by configured map/Nominatim settings.

SEO routes contract:

- Preserve all documented public route contracts in `docs/product/datosbizi-observatorio.md`: `/`, `/dashboard`, `/comparar`, `/informes`, `/informes/:month`, `/estado`, `/metodologia`, `/developers`, `/biciradar`, `/estadisticas/estaciones`, `/estadisticas/estaciones/:stationId`, `/estaciones/:stationId`, `/estadisticas/barrios`, `/estadisticas/barrios/:districtSlug`.
- Replace static city-suffixed SEO landing configs in `src/lib/seo-pages.ts` with config-driven `getSeoPageConfig(slug)` / `buildSeoPageConfigs(config)` and generic canonical pages/copy.
- Add generic canonical landings where only city-suffixed routes exist now: `/cuantas-estaciones-tiene`, `/donde-hay-bici`, `/como-funciona`, `/que-app-usar-bici-publica`.
- Keep all old city-suffixed URLs as single-hop 308 redirects to the appropriate generic canonical route (`/barrios-bizi-zaragoza` -> `/estadisticas/barrios`, `/estadisticas-bizi-zaragoza` -> `/estadisticas`, `/mapa-estaciones-bizi-zaragoza` -> `/estadisticas/mapa`, `/viajes-por-dia-zaragoza` -> `/estadisticas/viajes`, `/viajes-por-mes-zaragoza` -> `/estadisticas/viajes`, `/estaciones-mas-usadas-zaragoza` -> `/estadisticas/estaciones`, `/ranking-estaciones-bizi` -> `/estadisticas/estaciones`, `/uso-bizi-por-estacion` -> `/estadisticas/estaciones`, `/uso-bizi-por-hora` -> `/estadisticas/horarios`, `/estaciones-con-mas-bicis` -> `/estadisticas/estaciones`, `/informes-mensuales-bizi-zaragoza` -> `/informes`, plus existing legacy redirects in `routes.ts`). Remove the static city-suffixed route components and replace them with shared generic landing components or redirect handlers.
- `seo-page-contract`, sitemap and llms/feed outputs include only canonical current-instance routes and configured feature routes; disabled features such as wrapped are not indexed or linked.
- `public/manifest.json` becomes a generated route at `/manifest.json` using configured brand/city/system names and colors; remove hardcoded DatosBizi text from the static file.
- `og-cards.ts`, social image defaults, wrapped share canvas, monthly report PDF and `agent-markdown.ts` use configured brand/city/system/site host; neutral fallback assets do not contain DatosBizi or Zaragoza.

Feature flags and author-specific surfaces:

- `/biciradar` remains a valid public route (route contract), but promotional banner/modal/home handoff CTAs and app-store promotion are hidden unless `FEATURE_BICIRADAR_PROMO=true`; page copy is configurable and neutral by default.
- `FEATURE_WRAPPED=false` by default: hide footer/nav/sitemap entries and make `/wrapped` redirect to `/` when disabled; when enabled, wrapped copy uses configured brand/city/system and configurable year instead of hardcoded 2026/Zaragoza.
- `FEATURE_MCP` and `MCP_SERVER_URL`: hide nav/footer links and show unavailable/neutral state for `/mcp` unless enabled and configured.
- `FEATURE_FEEDBACK`: show feedback entrypoints only when `FEEDBACK_URL` is configured; no default Tally URL.
- Footer GitHub, issue, Instagram and author links appear only when configured in `InstanceLinks`; keep public route links intact when hidden.

#### Analytics, privacy and external services

Modified `src/lib/analytics/config.ts`:

- `PostHogRuntimeConfig` adds `assetOrigin: string | null`.
- `resolvePostHogRuntimeConfig(env)`:
  - remains disabled outside production and when `POSTHOG_KEY` is absent;
  - keeps `POSTHOG_HOST` and `POSTHOG_UI_HOST` https validation;
  - resolves `POSTHOG_ASSET_ORIGIN` when explicitly configured;
  - defaults `assetOrigin` to `https://eu-assets.i.posthog.com` only when `POSTHOG_HOST` is the default EU Cloud host; custom hosts get `null` unless `POSTHOG_ASSET_ORIGIN` is set.

Modified `src/lib/security/csp.mjs` and `scripts/security-smoke.mjs`:

- `resolveExternalServiceConfig` returns PostHog asset origin plus configured map tile/style/glyph origins and feedback origin.
- CSP allows map origins from configured runtime/build-time map settings or defaults; PostHog asset origin rules follow `assetOrigin`; Sentry, Nominatim and feedback origins derive from env; no hardcoded Tally frame by default when feedback is disabled.
- `security-smoke.mjs` reads expected PostHog host/asset origin and map/feedback settings from env instead of hardcoding `eu-assets.i.posthog.com` or requiring Tally.

Modified `src/lib/monthly-report-page-pdf.ts`, `src/lib/feedback.ts`, `src/lib/social-profiles.ts`, `src/app/_components/McpInstallGuide.tsx`, `src/app/dashboard/_components/BetaBanner.tsx`:

- PDF renderer blocks PostHog hosts derived from resolved runtime config instead of hardcoded EU hosts.
- `getFeedbackUrl()` returns `null` unless configured; `DEFAULT_FEEDBACK_URL` constant is removed.
- `INSTAGRAM_URL` hardcoded constant is replaced by optional configured URL helper; footer/JSON-LD omit it when absent.
- `MCP_SERVER_URL` hardcoded constant is replaced by configured value; install guide renders only when enabled/configured.
- BiciRadar promo banner and links respect `FEATURE_BICIRADAR_PROMO`; no external app promotion by default.

Modified scripts/config validation:

- `scripts/validate-site-env.mjs`, `scripts/site-audit.ts`, `scripts/check-site-audit.ts`, `scripts/check-dashboard-vitals.mjs`, `scripts/collect-dashboard-vitals.mjs`, `scripts/security-smoke.mjs`, `ops/validate-env.mjs`, `src/lib/security/config.ts`:
  - validate configured city, timezone, map coordinates/zoom, districts path/property, feature flags, social timezone and external URL formats;
  - use `getSiteUrl()`/`APP_URL` instead of `datosbizi.com`;
  - remove hardcoded city labels and the three-city regex for Zaragoza/Madrid/Barcelona from site audit logic; derive expected city label/slug from config;
  - production validation rejects invalid configuration instead of silently falling back to Zaragoza or DatosBizi.

#### Social publisher

Modified `src/lib/social/config.ts`:

- `SocialConfig` fields become: `enabled`, `city`, `cityName`, `systemName`, `brandName`, `siteUrl`, `timezone`, `stateDbPath`, `dryRun`, `imageHost`, `bufferApiKey`, `bufferChannelId`, `tmpfilesExpireSeconds`, `catchupMinutes`, `catchupSweepMinutes`, `hashtags`.
- `city` defaults to `CITY`; `cityName`, `systemName`, `brandName`, `siteUrl` derive from `InstanceConfig`; `timezone` defaults to `getInstanceTimezone()`.
- `validateSocialRuntimeConfig` only rejects a mismatch between configured social city/timezone and deployment city/timezone; it accepts any valid IANA timezone supported by `InstanceConfig` (including `Atlantic/Canary`).
- `SOCIAL_HASHTAGS` optional comma-separated override; default generic hashtags derived from configured city/system instead of `#BiziZaragoza`/`#Zaragoza`.
- `SOCIAL_ENABLED` remains supported; `FEATURE_SOCIAL` is the canonical feature flag and defaults to false unless explicitly enabled.

Modified `src/lib/social/copy.ts`, `story.ts`, `render.ts`, `media.ts`, `data.ts`, `src/jobs/social/*`, `scripts/social-*.ts`:

- Introduce a copy/brand context (brand name, system name, city name, site host/URL, hashtags, footer, disclaimer, CTA) derived from `InstanceConfig` and passed into social builders.
- Remove hardcoded `datosbizi.com`, `Bizi Zaragoza`, `Bizi`, `Zaragoza`, hashtags, footer, CTA, report links and `DatosBiziSocial` user-agent.
- Social tracking URLs use the configured site origin/host; captions/footers/headlines/disclaimers and rendered images use configured brand/system/city; district labels and data continue to use configured GeoJSON/property and degrade when districts are absent.
- Media upload user-agent uses configured brand + site URL; `TMPFILES_*` and Buffer config remain environment-driven. Unconfigured social remains disabled and never publishes.
- `social:preview`, `social:status`, `social:discover` read the same config; preview renders neutral/configured copy without requiring Zaragoza.

#### Deployment, scripts and documentation

Modified deployment:

- `docker-compose.yml` replaces hardcoded `bizi-zaragoza`, `bizi-madrid`, `bizi-barcelona`, `jobs-*`, `collect-*`, `social-zaragoza` with generic single-instance services: `web`, `jobs`, `collect` and `social` (optional profile), plus `postgres` and `redis`. All new instance/brand/map/district/timezone/feature/social/analytics env vars are passed through with documented defaults.
- Replace `ops/collect-zaragoza.cron`, `ops/collect-madrid.cron`, `ops/collect-barcelona.cron` with one `ops/collect.cron` targeting the generic `web` service and configured `COLLECT_API_KEY`/`OPS_API_KEY`.
- `Dockerfile`: ensure map/feedback/map style configuration is runtime-driven; keep build args only for existing build-time Sentry/release values and any retained legacy VITE fallbacks. No rebuild is required to change city, brand, source, map provider, districts, timezone or features.
- `.env.example`: document the full contract with examples for catalog cities (`CITY=valencia`, `CITY=las_palmas`), custom source (`CITY=mycity` + `GBFS_URL` + `CITY_NAME` + `TIMEZONE`), districts file mounting, feature flags, neutral defaults, PostHog/Sentry/Nominatim/Tally/Resend/Auth0/mobile and social configuration.
- `README.md`: rewrite "Supported Cities" and "Adding New Lyft/GBFS Systems" into a self-hosting guide: choose a BiciRadar catalog city or custom GBFS source, configure neutral brand/links, optional districts GeoJSON, optional social/analytics, single-instance Docker Compose, migrations/schema behavior and preserving route contracts. Update analytics/social/deployment sections to match the new env vars.
- Update docs references in `docs/POSTHOG.md`, `docs/social/instagram-story-patterns.md` if present and relevant, and `docs/i18n/english-version.md` only for changed behavior. Do not alter documented public route/API contracts in `docs/product/datosbizi-observatorio.md`.

#### Text copies shown to end users

- Brand/system/city: neutral defaults `BiciDashboard` / `bici pública` / catalog city name, overridable by `BRAND_NAME`, `SYSTEM_NAME`, `CITY_NAME`.
- Metadata/title/description, JSON-LD organization/website/dataset, OG/Twitter alt text, manifest and PDF/social asset footers use configured values.
- Legal/privacy/contact/press/FAQ/help/methodology/status/API/MCP/BiciRadar/Wrapped copy uses configured identity and only mentions configured providers/services.
- Feedback/contact options render only configured links; no default personal author, Tally, GitHub, Instagram or LinkedIn links.
- Social captions, alt text, rendered text, hashtags, CTA, footer, disclaimer, tracking URL and user-agent use configured identity and site URL.

#### Test suites and test cases

New suites:

- `tests/lib/instance-config.test.ts`:
  - resolves catalog defaults for known cities including `valencia`, `murcia`, `bilbao`, `las_palmas` and `vitoria_gasteiz`;
  - applies env overrides for brand, system, city name, timezone, source URL, map center/zoom/style, districts URL/property, calendar JSON, feature flags and optional links;
  - enforces neutral defaults when brand/links/features are unset (`BiciDashboard`, `bici pública`, no Tally, no personal links, wrapped/BiciRadar promo/MCP/social disabled);
  - rejects invalid timezone, invalid map coordinates/zoom, invalid feature booleans, invalid calendar JSON and invalid districts URL/property;
  - allows an unknown `CITY` only with a valid `GBFS_URL` or `GBFS_DISCOVERY_URL` and required city name/timezone as applicable;
  - verifies `resetInstanceConfig()` and memoization behavior for tests and controlled reloads;
  - verifies `getPublicInstanceConfig()` excludes secrets and server-only fields.
- `tests/lib/city-catalog.test.ts`:
  - contains all 51 BiciRadar cities with unique ids matching `City.kt`;
  - every entry has a valid https GBFS URL, finite latitude/longitude, valid IANA timezone and `supportsEbikes`;
  - Canary Islands entries use `Atlantic/Canary`;
  - `getCityCatalogEntry` returns matching entry or null for unknown ids.
- `tests/lib/gbfs-normalization.test.ts`:
  - parses GBFS 3.0 discovery `data.feeds` and GBFS 2.x `data.es/en/eu.feeds`;
  - extracts `station_status`/`station_information` URLs and reports available feed names when missing;
  - normalizes GBFS 3.0 status with `num_vehicles_available`, ISO `last_updated`/`last_reported`, optional booleans and `num_docks_available`;
  - normalizes citybik.es-style status without `num_docks_available` and emits a warning/default;
  - normalizes localized `station_information.name`/`address` strings, arrays and objects, selecting `es`, then `en`, then first entry;
  - rejects malformed discovery/status/information payloads with descriptive errors.

Modified suites:

- `tests/schemas/gbfs.test.ts`: cover the same v2/v3 normalized shapes and invalid payload rejections through schema validators.
- `tests/bizi-collection.test.ts`: uses configured source URL from env/catalog, stores normalized v2/v3 snapshots, keeps duplicate-snapshot behavior, surfaces partial dock/missing metadata warnings, and no longer defaults to Zaragoza when a city/source is configured.
- `tests/districts.test.ts`: loads configured GeoJSON path/property, uses custom `nameProperty`, returns null when districts are disabled, keeps station-district assignment working for configured collection.
- `tests/map-style.test.ts` and `tests/map-view-state.test.ts`: runtime `MAP_*` overrides, legacy `VITE_MAP_*` compatibility fallback, config-derived light/dark styles/glyphs, config center/zoom and coordinate rounding.
- `tests/lib/csp.test.ts`: PostHog asset origin default only for EU host, explicit custom asset origin, no EU asset origin for custom PostHog host, runtime map tile/style/glyph origins, feedback origin only when configured, invalid URL rejection and report-only behavior.
- `tests/lib/analytics-config.test.ts` and `tests/lib/analytics-client.test.ts`: `assetOrigin` resolution, custom host behavior, disabled outside production/no key, SDK init config still carries api/ui hosts and privacy options unchanged.
- `tests/feedback.test.ts` and feedback entrypoint tests: no default Tally URL, explicit `FEEDBACK_URL` and compat aliases, `null` when disabled, Tally embed only for configured Tally URL.
- `tests/service-calendar.test.ts` and `tests/timezone.test.ts`: configured holidays/events, no hardcoded Pilar, default ES national holidays, configured timezone formatting/DST/predictions/SQL fragments for `Europe/Madrid`, `Atlantic/Canary` and a non-ES timezone.
- `tests/social-config.test.ts`: city/timezone derived from instance config, mismatch rejection, Canary timezone accepted, `SOCIAL_HASHTAGS` parsing, feature/boolean validation, disabled default.
- `tests/social-copy.test.ts`, `tests/social-story.test.ts`, `tests/social-render.test.ts`, `tests/social-media.test.ts`, `tests/social-run.test.ts`: configured brand/system/city/domain/CTA/footer/hashtags in captions and rendered SVG/JPEG; no `Bizi Zaragoza` or `datosbizi.com` leakage; configured user-agent; districts absent degradation; disabled social skips publication; preview works for a non-Zaragoza city.
- `tests/og-cards.test.ts`: neutral/custom brand/city/system/site host in OG cards; no hardcoded Zaragoza or datosbizi.com.
- `tests/seo-page-contract.test.ts`, `tests/seo-landing-assembly.test.ts`, `tests/routes-registry.test.ts`, `tests/no-hardcoded-routes.test.ts`: generated SEO configs from instance config; documented contract routes remain; legacy city-suffixed routes redirect single-hop to canonical generic routes; disabled features excluded from indexable registry; no active hardcoded city slug source.
- `tests/sitemap-contract.test.ts`, `tests/llms-routes.test.ts`, `tests/feed-route.test.ts`, `tests/i18n-seo-contract.test.ts`, `tests/i18n-methodology.test.ts`: configured site URL/brand/city/system, no districts mode, no disabled feature URLs in sitemap/llms/feed, English alternates preserved, methodology source URL uses configured feed.
- `tests/monthly-report-pdf.test.ts` and `tests/monthly-report-assembly.test.ts`: PDF/report titles/footers use configured brand/system/city; district sections omit cleanly without districts.
- `tests/wrapped.test.ts`, `tests/wrapped-render.test.tsx`, `tests/wrapped-navigation.test.tsx`: wrapped disabled by default and route redirects when disabled; enabled wrapped uses configured year/brand/city/system and no hardcoded DatosBizi/Zaragoza.
- `tests/mcp-seo.test.ts`, `tests/feedback-entrypoints.test.tsx`, `tests/dashboard/beta-banner.test.ts`, `tests/dashboard/beta-banner-client.test.tsx`: MCP/feedback/BiciRadar promo surfaces hidden when disabled/unconfigured and shown when configured.
- `tests/site-audit-gate.test.ts`: audit/QA scripts accept configured city label/slug/site URL and no longer hardcode the three-city list or PostHog EI asset assumption.
- `tests/lib/prisma-client-config.test.ts`: keeps schema validation coverage and verifies catalog ids remain valid PostgreSQL schema names.

### To-do actions

- [ ] Create `src/lib/city-catalog.ts` with all 51 BiciRadar city entries (ids, names, GBFS discovery URLs, default coordinates, timezone including `Atlantic/Canary` for Canaries, `supportsEbikes`, country) and `getCityCatalogEntry(id)` plus parity tests.
- [ ] Create `src/lib/instance-config.ts` with `InstanceConfig`, `PublicInstanceConfig`, map/district/calendar/feature/link types, `parseInstanceConfig(env)`, `getInstanceConfig()`, `resetInstanceConfig()`, `getPublicInstanceConfig()`, `getInstanceTimezone()` and `getGbfsDiscoveryUrl()`, with neutral defaults and fail-fast validation.
- [ ] Remove the fixed three-city model from `src/lib/constants.ts` and migrate runtime server/client consumers to the instance config and city catalog; expose public instance config through the root/footer loader path and a client hook/provider.
- [ ] Refactor `src/lib/site.ts` metadata, descriptions and URL fallbacks to aggregate-aware getters using `InstanceConfig`; remove `https://datosbizi.com` fallback from production metadata paths.
- [ ] Normalize GBFS 2.x/3.0 discovery, station information and station status in `src/schemas/gbfs.ts` and `src/services/gbfs-client.ts`, including localized text, `num_vehicles_available`, ISO dates, optional docks/capacity/booleans and v3/v2 discovery shapes.
- [ ] Update `src/lib/collection-pipeline.ts`, `src/services/data-validator.ts`, `src/services/data-storage.ts`, `src/jobs/bizi-collection.ts`, `src/services/shared-data/coverage-service.ts` and job lock/source handling to use configured GBFS URL and normalized snapshot values; keep existing `/api/*` contracts and SSRF/retry behavior.
- [ ] Remove hardcoded `Europe/Madrid`/CET/CEST assumptions from `src/lib/timezone.ts`, `src/lib/dst.ts`, SQL local-time helpers, formatters, predictions, reports, wrapped and social scheduling; use `getInstanceTimezone()` with optional explicit timezone parameters.
- [ ] Make `src/lib/service-calendar.ts` calendar-driven via `SERVICE_CALENDAR_JSON`/catalog defaults; remove hardcoded Fiestas del Pilar and keep maintainable holiday/event configuration.
- [ ] Implement runtime map style/config resolution in `src/lib/map-style.ts` (`MAP_*` overrides over `VITE_MAP_*` fallback) and configurable default map center/zoom across `map-view-state.ts`, `MapEngine.tsx`, `EvolutionMap.tsx`, `dashboard-search.ts` and `getPublicInstanceConfig`.
- [ ] Add CSP support for configured map/style/tile/glyph origins and remove fixed origin assumptions where custom runtime map providers are configured, while retaining safe defaults.
- [ ] Make district GeoJSON URL and name property configurable in `src/lib/districts.ts`, `districts.server.ts`, `seo-districts.ts`, `EvolutionMap.tsx`, ranking/report/redistribution/social/UI consumers and scripts; implement clean null/no-districts behavior everywhere and remove hardcoded `/data/distritos-zaragoza.geojson` and `distrito` usages.
- [ ] Add server/client helpers for configured district labels/data availability so district navigation, cards, reports, sitemap, SEO and social skip or show neutral empty states when districts are disabled.
- [ ] Replace hardcoded brand/system/city/site URL/author legal copy across `src/lib/site.ts`, `src/components/Header.tsx`, `src/components/Footer.tsx`, `src/app/__root.tsx`, `src/lib/seo-head.ts`, navigation/search, FAQ, legal/privacy/contact/press/about/methodology/status/developers/MCP/BiciRadar/Wrapped pages and `src/lib/i18n/messages/*` with configured placeholders.
- [ ] Replace static city-suffixed SEO pages/configs with config-driven canonical landing pages and single-hop legacy redirects; add generic canonical routes for `cuantas-estaciones`, `donde-hay-bici`, `como-funciona` and `que-app-usar-bici-publica`; preserve documented route contract and update route registry/sitemap/llms/feed/analytics route keys.
- [ ] Make `/manifest.json` generated from instance config and parameterize OG cards, default social/OG assets, wrapped share canvas, monthly report PDF, JSON-LD, `llms.txt`, `llms-full.txt` and `feed.xml` brand/city/system/site host; replace bundled DatosBizi-branded assets or provide neutral defaults.
- [ ] Implement feature flags and optional links for BiciRadar promo, Wrapped, MCP, feedback, social, owner/contact/repository/Instagram/Tally/MCP; keep `/biciradar` route valid, hide disabled surfaces from navigation/sitemap/UI, remove default Tally and personal DatosBizi links.
- [ ] Extend PostHog runtime config with `assetOrigin` and `POSTHOG_ASSET_ORIGIN`; update CSP, PDF host blocking, `security-smoke.mjs` and privacy copy to derive PostHog/Sentry/Nominatim/map/feedback providers from configured env.
- [ ] Remove hardcoded default Tally URL and `INSTAGRAM_URL`/`MCP_SERVER_URL`/GitHub/personal author links; implement optional config helpers and update JSON-LD/footer/contact/feedback/MCP components.
- [ ] Parameterize `src/lib/social/config.ts`, `copy.ts`, `story.ts`, `render.ts`, `media.ts`, `data.ts`, `src/jobs/social/*` and social scripts with configured brand/system/city/site/timezone/hashtags/footer/CTA/disclaimer/tracking URL/user-agent; remove `SOCIAL_CITY=zaragoza`/`Europe/Madrid` restrictions, derive defaults from instance config and keep disabled behavior safe.
- [ ] Update instance validation in `src/lib/security/config.ts`, `ops/validate-env.mjs`, `scripts/validate-site-env.mjs` and runtime startup config for city/catalog/source/timezone/map/districts/calendar/feature/social/external URLs; fail fast on invalid production config.
- [ ] Update QA/audit scripts (`site-audit.ts`, `check-site-audit.ts`, `security-smoke.mjs`, `site-audit-report.ts`, dashboard vitals scripts) to use configured identity/site URL/city labels/PostHog hosts instead of hardcoded DatosBizi/Zaragoza/Madrid/Barcelona/EU asset assumptions.
- [ ] Replace fixed multi-city `docker-compose.yml` services/crons with generic single-instance `web`, `jobs`, `collect` and optional `social` services; add generic `ops/collect.cron`; update `Dockerfile`/jobs/social images so instance settings are runtime-configurable and legacy fallback build args remain safe.
- [ ] Rewrite `.env.example` and `README.md` self-hosting/city/social/analytics/deployment sections for catalog cities, custom GBFS source, neutral brand defaults, districts GeoJSON mounting, feature flags and preserved public route/API contracts; update related docs references.
- [ ] Add `tests/lib/instance-config.test.ts`, `tests/lib/city-catalog.test.ts`, `tests/lib/gbfs-normalization.test.ts` and update the existing test suites listed in the public contracts section so all listed cases pass for v2/v3 providers, neutral defaults, timezone/map/district/feature variations, analytics/social parameterization and route/sitemap/llms/PDF/OG changes.
- [ ] Verify the changes in terms of typechecking, linting and tests using the project's verification command (look it up in the AGENTS.md file or the project configuration). Fix issues if any.
- [ ] STOP. Present the changes to the user for review and suggest commit messages (or pull request titles, when the phases are implemented through pull requests). Do NOT proceed to the next phase until the user explicitly asks.

# Next step

Start Phase 1 by implementing the portable instance configuration, BiciRadar city catalog and GBFS 2.x/3.0 normalization, then complete the remaining portability tasks in this plan.

Plan to make every city ride by the same rules, powered by 🐢 💨 (Turbotuga™, [Codely](https://codely.com)'s mascot)
