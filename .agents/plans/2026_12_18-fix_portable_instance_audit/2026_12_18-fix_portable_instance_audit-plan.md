---
name: "fix_portable_instance_audit"
description: "Fix the verified defects found in the two-axis audit of commit cd5659a3 (make instance portable and multi-source)"
created_at: "2026-12-18T10:20:00Z"
created_by:
  tool: "OpenCode"
  model:
    name: "Qwen4 Max"
    reasoning_effort: "high"
---

# Goal

Fix the defects detected in the audit of commit `cd5659a3e7f3c761e0e96a3cee89de3f8dff8b4c`
("feat: make instance portable and multi-source"), restoring full compliance with its
originating spec
(`.agents/plans/2026_12_17-make_instance_portable_and_multisource/2026_12_17-make_instance_portable_and_multisource-plan.md`)
and the repo standards (`CONTEXT.md`, `docs/product/datosbizi-observatorio.md`,
`docs/i18n/english-version.md`, `docs/POSTHOG.md`, `docs/social/instagram-story-patterns.md`).

# Audit context (how these findings were produced)

- Audit target: the single commit `cd5659a3` (177 files, +4406/−2661), reviewed in a clean
  worktree at `/home/guichu/.local/share/opencode/worktree/c331b2/audit-cd5659a3`
  (still available for reference; recreate with `git worktree add <dir> cd5659a3` if gone).
- Two parallel review axes: **Standards** (repo docs + Fowler smell baseline) and **Spec**
  (the plan shipped inside the commit). Findings below keep the axis separation.
- Central verification at the committed state: `bun run lint` ✅ clean;
  `bun run test` ✅ 233 files / 1389 tests passed, 5 skipped, 0 failures
  (needs `DATABASE_URL` set — any dummy postgres URL — for `prisma generate`).
  So every finding below is a gap the current suite does NOT catch.
- Findings marked **[runtime-confirmed]** were reproduced by executing code in the audit
  worktree; the rest are static-confirmations with exact file:line evidence (line numbers
  refer to the state at `cd5659a3`).

⚠️ **Uncommitted WIP in the main working tree** (env-migration work: `scripts/migrate-env.mjs`,
`tests/ops/migrate-env.test.ts`, plus modifications to `.env.example`, `README.md`,
`ops/validate-env.mjs`, `src/lib/security/config.ts`, `package.json`, `bun.lock`,
`tests/lib/security-config.test.ts`, `tests/ops/validate-env.test.ts`). Several fix tasks
touch the same files. Before starting: commit or stash that WIP, or coordinate with its
author; re-read those files at HEAD before editing.

# Findings

## Standards axis (13 findings, 4 major)

- **S1 · major · [runtime-confirmed]** `src/lib/instance-config.ts:314` — districts URL
  validation rejects `..` and `^[a-z]+://` but accepts protocol-relative URLs:
  `parseInstanceConfig({CITY:'zaragoza', DISTRICTS_GEOJSON_URL:'//evil.com/x.geojson'})`
  returns `{"geojsonUrl":"//evil.com/x.geojson"}`. Client `fetch` in `src/lib/districts.ts:160`
  would then hit an external origin (CSP connect-src only partially mitigates).
  Fix: reject values starting with `//` (and any non-`/`-relative shape).
- **S2 · major · [runtime-confirmed]** `src/lib/social/copy.ts:107-118` —
  `SOCIAL_HASHTAGS`, `SOCIAL_HASHTAGS_TEXT`, `SOCIAL_FEED_DISCLAIMER`, `SOCIAL_STORY_FOOTER`,
  `SOCIAL_FEED_FOOTER`, `SOCIAL_FEED_CTA` call `getSocialCopyContext()` at module import;
  `src/lib/social/data.ts:32` does the same with `SOCIAL_TIMEZONE = getInstanceTimezone()`.
  With `TIMEZONE='Invalid/Zone'`, importing `copy.ts` throws at module load — contradicting
  the lazy-validation design documented in `src/lib/social/config.ts:4-7` ("no se ejecuta al
  importar el modulo"). Also `getSocialCopyContext()` re-reads `process.env.SOCIAL_HASHTAGS`
  directly (`copy.ts:84-87`), bypassing `SocialConfig.hashtags`.
  Fix: convert these exports to lazy getters/functions; source hashtags from social config.
- **S3 · major** `docs/product/datosbizi-observatorio.md:45-47` — still promises "la ventana
  de Fiestas del Pilar", the editable `CURATED_SERVICE_EVENTS` list, and SQL conversion fixed
  to `Europe/Madrid`; the commit removed Pilar/curated events (defaults `events: []`) and made
  the timezone configurable, without updating the doc. Fix: update the behavior paragraphs
  (route/API contracts in that doc stay untouched).
- **S4 · major (judgement)** `src/lib/instance-config.ts:78,404` —
  `PublicInstanceConfig = InstanceConfig` and `getPublicInstanceConfig()` returns the whole
  config (incl. `gbfsDiscoveryUrl`, `serviceCalendar`) to every page via `src/app/__root.tsx:172`.
  The spec promised a "client-safe subset"; no secrets leak today, but there is no redaction
  barrier for future fields. Fix: explicit `Pick<>` subset + test asserting excluded fields.
- **S5 · minor** Duplicated Code — `TRUE_VALUES`/`FALSE_VALUES`/`readBoolean`/`assertTimezone`
  copied in `src/lib/instance-config.ts:83-152` and `src/lib/social/config.ts:39-101`;
  hashtag slug/parse duplicated in `social/config.ts:103-134` vs `social/copy.ts:31-77`.
  Fix: shared env-reader + hashtag helpers.
- **S6 · minor** Shotgun Surgery — `ops/validate-env.mjs:43-80` re-implements CITY/timezone/
  map/boolean checks (third copy) and misses the GBFS-required-for-unknown-city rule.
  Fix: delegate to `parseInstanceConfig` (keep production-only checks local).
- **S7 · minor** Mysterious Name / stale constants — `src/lib/timezone.ts:106,157`
  `getEuropeMadridOffset`/`toEuropeMadrid` now operate on any instance timezone;
  `src/lib/site.ts:52-59` keeps import-time `SITE_*` constants beside the new getters (stale
  after `resetInstanceConfig()`); `site.ts:60` comment "Keep production metadata valid" is
  false (`FALLBACK_SITE_URL='http://localhost:3000'`). Fix: rename/remove aliases and constants.
- **S8 · minor** Primitive Obsession — `src/schemas/gbfs.ts:216` injects sentinel
  `__missingDocks: true` into domain records, consumed at `src/lib/collection-pipeline.ts:229`.
  Fix: return missing-docks metadata out-of-band.
- **S9 · minor** Speculative Generality / Middle Man — `src/schemas/gbfs.ts:313`
  `extractStationStatusUrl` kept/re-exported (`gbfs-client.ts:404`) for tests only;
  `src/lib/social/config.ts:223` `export { getInstanceConfig }` passthrough. Fix: delete.
- **S10 · minor** Type drift — `src/lib/service-calendar.ts:16-21` redeclares
  `CuratedServiceEvent` with `kind` widened to include `'holiday'` (instance-config excludes it).
  Fix: import the shared type.
- **S11 · minor (judgement)** Repeated Switches — `src/lib/dst.ts:107` hardcodes
  `'Europe/Madrid'||'Europe/Berlin'||'Europe/Paris'` despite the generic scan.
  Fix: drop the special case or share one zone table.
- **S12 · minor (judgement, accepted)** `docker-compose.yml` web — compose-time
  `JWT_SECRET:?`/`SIGNATURE_SECRET:?` guards removed; enforcement moved to runtime
  (`src/lib/security/config.ts:97-106` still fails startup). Acceptable later fail-fast;
  `collect` keeps `COLLECT_API_KEY:-change-me`. No action required beyond noting the decision.
- **S13 · minor** `src/lib/security/csp.mjs:87-89` — `resolvePostHogAssetOrigin` catch returns
  `DEFAULT_POSTHOG_ASSET_ORIGIN` when the PostHog host is invalid, silently allowlisting the
  EU CDN. Fix: return `''` on invalid host. (Related: P12 below, analytics side.)

## Spec axis (12 findings, 1 critical, 5 major)

- **P1 · critical** Spec L180/L187: "disabled features such as wrapped are not indexed or
  linked". `INDEXABLE_PUBLIC_ROUTE_REGISTRY` (`src/lib/routes.ts:249`) unconditionally includes
  `/wrapped` (label hardcodes "Bizi Wrapped 2026", `routes.ts:419-423`) and `/mcp`
  (`routes.ts:368-369`); `src/app/sitemap[.]xml.ts:46` maps the registry with no feature
  filtering. Footer/route guards exist (`Footer.tsx:16,150`, `wrapped.tsx:27`) and `llms.txt`
  filters MCP, but the sitemap still indexes disabled features and redirecting URLs.
  Fix: filter registry/sitemap by `getInstanceConfig().features`; derive wrapped label from config.
- **P2 · major** Spec L178: generic canonical landings `/cuantas-estaciones-tiene`,
  `/donde-hay-bici`, `/como-funciona` do not exist (`/que-app-usar-bici-publica` DOES exist).
  Old city-suffixed routes became 308 stubs, yet `appRoutes.cuantasEstaciones()/dondeHayBici()/
  comoFuncionaBizi()` (`routes.ts:82-85`) and their registry/sitemap entries
  (`routes.ts:305-339`) still point at the redirecting legacy URLs.
  Fix: create the three generic landings (shared landing components), repoint helpers/registry.
- **P3 · major** Spec L179: "single-hop 308 redirects". `/mapa-estaciones-bizi-zaragoza` →
  `/estadisticas/mapa` (`routes.ts:576`) → `/dashboard` via loader redirect without 308
  (`src/app/estadisticas/mapa.tsx:18`): two hops. Fix: point the legacy redirect straight to
  `/dashboard` with 308 (keep `/estadisticas/mapa` behavior for direct hits).
- **P4 · major** Spec L187/L182: wrapped copy must use configured brand/city/system and
  configurable year. Hardcoded remain: `src/lib/wrapped/types.ts:10` (`WRAPPED_YEAR = 2026`),
  `types.ts:148` ("Bizi Zaragoza"), `src/app/_components/wrapped/screens.tsx:33,38,42,51,73,
  155,293,305,312,364,384,393` ("Bizi Zaragoza", "DatosBizi", "datosbizi.com", "Zaragoza",
  "2026" throughout). Fix: derive year/brand/city/system/site host from instance config.
- **P5 · major** Spec L168-169: user-facing copy leaks hardcoded brand:
  `src/app/dashboard/_components/BetaBanner.tsx:186` ("DatosBizi"),
  `src/lib/seo-landing.server.tsx:823` ("Bizi Zaragoza"),
  `src/app/dashboard/flujo/index.tsx:27` and `redistribucion/index.tsx:24` ("Bizi Zaragoza"),
  `src/app/_components/McpInstallGuide.tsx:322` ("DatosBizi").
  Fix: use brand/city getters or `{brand}`/`{city}` interpolation.
- **P6 · major** Spec L289-306 test cases absent: `tests/districts.test.ts` has no
  custom-`nameProperty`/null-districts case; `tests/timezone.test.ts` no `Atlantic/Canary`/
  non-ES case; sitemap/routes/llms suites never assert disabled-feature exclusion; most
  "Modified suites" listed in the spec are untouched by the commit. Fix: add the listed cases
  (they must fail before the corresponding fix and pass after).
- **P7 · minor** Spec L162: `scripts/test-district-assignment.ts:16`, `scripts/compare-geojson.ts:16`,
  `scripts/convert-districts-geojson.ts:8` still Zaragoza-hardcoded. Fix: accept configured
  path/property or CLI/env overrides.
- **P8 · minor** Spec L271: unknown `CITY` accepted with any non-empty `GBFS_URL`/
  `GBFS_DISCOVERY_URL` string (`src/lib/instance-config.ts:253-262`); no http(s) URL-format
  validation at parse time. Fix: validate URL format (keep SSRF checks in gbfs-client intact).
- **P9 · minor** Spec L140: `src/lib/timezone.ts:3` is still `export const TIMEZONE =
  getInstanceTimezone()` — import-time, stale after `resetInstanceConfig()`. Fix: getter
  (same root cause as S7; migrate consumers).
- **P10 · minor** Spec L250: `.env.example` lacks the promised examples (`CITY=valencia`,
  `CITY=las_palmas`, `CITY=mycity` + `GBFS_URL` + `CITY_NAME` + `TIMEZONE`); README has them.
  Fix: add commented examples. ⚠️ overlaps uncommitted WIP.
- **P11 · minor** Spec L205/L207: `resolveExternalServiceConfig` (`src/lib/security/csp.mjs:128-152`)
  does not return map tile/style/glyph origins (CSP itself covers them via `resolveMapOrigins`,
  so this is a contract-shape gap, not a CSP hole); `scripts/security-smoke.mjs:23-25` throws
  when `POSTHOG_KEY` is absent even with analytics disabled, and checks no map/feedback settings.
  Fix: expose origins in the config object; make smoke analytics-optional and env-driven.
- **P12 · minor** Spec L201: invalid explicit `POSTHOG_ASSET_ORIGIN` silently falls back to the
  EU default (`src/lib/analytics/config.ts:52-53`, `resolveHttpsOrigin(explicit, DEFAULT)`).
  Fix: return `null` (or fail validation) on invalid explicit value; pair with S13.

**Scope creep:** none functional found (the extra social-coverage plan doc documents prior work).

# Fix plan (for the fixing agent)

Work in the main repo at HEAD (`cd5659a3` or later). Resolve the WIP warning above first.
Order matters: P1 tasks change routes/config that later tasks build on. Add/extend tests with
each task; every new test must reproduce the defect before the fix where practical.

## Phase 1 — Critical & major functional defects

### To-do actions

- [ ] **T1 (P1)** Feature-filter the indexable route registry and sitemap: filter
      `INDEXABLE_PUBLIC_ROUTE_REGISTRY` consumers (sitemap, llms/feed, any nav builder) by
      `getInstanceConfig().features` (`wrapped`, `mcp`, `biciradarPromo` where applicable);
      replace the hardcoded "Bizi Wrapped 2026" label with config-derived brand/year.
      Acceptance: with default flags, `/wrapped` and `/mcp` absent from `sitemap.xml`,
      `llms.txt`, `feed.xml`; present when enabled. Add sitemap/llms disabled-feature tests (P6).
- [ ] **T2 (P2)** Create generic canonical landings `/cuantas-estaciones-tiene`,
      `/donde-hay-bici`, `/como-funciona` reusing the shared generic landing components/config
      (`getSeoPageConfig`); repoint `appRoutes.cuantasEstaciones()/dondeHayBici()/comoFuncionaBizi()`
      and registry entries to them; keep old city-suffixed URLs as single-hop 308 redirects to
      the NEW generic routes. Acceptance: sitemap lists only canonical URLs; route-registry and
      seo-page-contract tests updated and green.
- [ ] **T3 (P3)** Make `/mapa-estaciones-bizi-zaragoza` redirect straight to `/dashboard` with
      308 (single hop). Acceptance: redirect-chain test asserts one 308 hop.
- [ ] **T4 (S1)** Reject protocol-relative and non-root-relative `DISTRICTS_GEOJSON_URL`
      values in `parseInstanceConfig` (must start with a single `/`, no `//`, no `..`, no scheme).
      Acceptance: new instance-config test cases (`//evil.com/x.geojson`, `http://…`, `../x`)
      throw; zaragoza default still works.
- [ ] **T5 (S2)** Make social copy/data exports lazy: convert `SOCIAL_HASHTAGS`,
      `SOCIAL_HASHTAGS_TEXT`, `SOCIAL_FEED_DISCLAIMER`, `SOCIAL_STORY_FOOTER`,
      `SOCIAL_FEED_FOOTER`, `SOCIAL_FEED_CTA` (`social/copy.ts`) and `SOCIAL_TIMEZONE`
      (`social/data.ts`) to getters/functions evaluated on use; route hashtags through
      `SocialConfig.hashtags` instead of re-reading env. Migrate all consumers.
      Acceptance: importing `social/copy.ts` with invalid env does NOT throw; social job still
      fails fast with a clear message at startup; existing social suites green.
- [ ] **T6 (S4)** Define `PublicInstanceConfig` as an explicit client-safe `Pick<>` of
      `InstanceConfig` (identity, siteUrl, map, districts, features, links, ogImagePath —
      exclude `gbfsDiscoveryUrl`, `serviceCalendar` unless a consumer needs them; check
      consumers first). Acceptance: instance-config test asserts excluded fields absent from
      `getPublicInstanceConfig()`; app builds and pages render.

## Phase 2 — Branding/copy compliance

- [ ] **T7 (P4)** Parameterize wrapped: configurable year (replace `WRAPPED_YEAR = 2026`
      constant with config-derived value), brand/city/system/site host in
      `src/lib/wrapped/types.ts` and `src/app/_components/wrapped/screens.tsx` (all lines
      listed in P4), share text included. Acceptance: wrapped tests with a non-Zaragoza
      instance show no `DatosBizi`/`Bizi Zaragoza`/`datosbizi.com`/hardcoded year.
- [ ] **T8 (P5)** Replace the five hardcoded brand strings (BetaBanner, seo-landing.server,
      flujo, redistribucion, McpInstallGuide) with configured getters/interpolation.
      Acceptance: repo-wide grep for `DatosBizi|Bizi Zaragoza|datosbizi\.com` in `src/`
      returns only intentional, explicitly-configured surfaces (document any remainder).
- [ ] **T9 (S7/P9)** Remove import-time `TIMEZONE` constant (`timezone.ts:3`) in favor of a
      getter; rename `getEuropeMadridOffset`/`toEuropeMadrid` to honest names; remove or
      convert stale `SITE_*` import-time constants in `site.ts` and fix the false comment.
      Acceptance: `resetInstanceConfig()` + env change reflected everywhere; suites green.

## Phase 3 — Config/validation robustness

- [ ] **T10 (P12/S13)** Invalid explicit `POSTHOG_ASSET_ORIGIN` → `null` in
      `analytics/config.ts` (no silent EU fallback); `csp.mjs` `resolvePostHogAssetOrigin`
      catch → `''` instead of EU default. Acceptance: analytics-config + csp tests cover
      invalid explicit origin and invalid host.
- [ ] **T11 (P8)** Validate `GBFS_URL`/`GBFS_DISCOVERY_URL` as http(s) URLs in
      `parseInstanceConfig`. Acceptance: instance-config test rejects `not-a-url`.
- [ ] **T12 (S6)** `ops/validate-env.mjs`: delegate instance checks to `parseInstanceConfig`
      (single source of truth), keeping production-only checks (REDIS_URL, APP_URL https).
      ⚠️ overlaps WIP. Acceptance: validate-env tests cover unknown-city-without-GBFS rejection.
- [ ] **T13 (P11)** Return map origins from `resolveExternalServiceConfig`; make
      `security-smoke.mjs` pass with analytics disabled (no mandatory `POSTHOG_KEY`) and check
      configured map/feedback origins from env. Acceptance: smoke runs green with minimal env.
- [ ] **T14 (P10)** Add catalog/custom-source examples to `.env.example` (commented).
      ⚠️ overlaps WIP. Acceptance: examples match the implemented env contract.

## Phase 4 — Docs, tests and debt

- [ ] **T15 (S3)** Update `docs/product/datosbizi-observatorio.md` behavior paragraphs:
      configured service calendar (no hardcoded Pilar/`CURATED_SERVICE_EVENTS`), configured
      timezone in SQL local-time conversion. Do NOT touch the documented route/API contracts.
- [ ] **T16 (P6)** Add the spec's missing test cases not already covered by T1-T15:
      districts custom `nameProperty` + null-districts degradation; timezone `Atlantic/Canary`
      and a non-ES timezone (formatting/DST/SQL fragments); any remaining "Modified suites"
      gaps from spec L289-306 that are cheap to close.
- [ ] **T17 (S5/S8/S9/S10/S11/P7)** Debt sweep: shared env-reader/hashtag helpers; move
      `__missingDocks` sentinel out of domain records; delete test-only
      `extractStationStatusUrl` re-export and `social/config.ts` passthrough; import the
      shared `CuratedServiceEvent` type; drop the `dst.ts` Madrid/Berlin/Paris special case;
      parameterize the three district scripts.
- [ ] **T18** Verify: `bun run lint`, `bun run test`, `bun run build` (set a dummy
      `DATABASE_URL` for `prisma generate` if needed). Fix anything that fails.
- [ ] **T19** STOP. Present changes for user review with suggested commit messages
      (suggested split: `fix(seo): …` T1-T3, `fix(config): …` T4-T6/T10-T14,
      `fix(branding): …` T7-T9, `docs/tests/chore: …` T15-T17). Do not push without approval.

# Next step

Start Phase 1 (T1 is the critical one). Keep the axis labels (S*/P*) in commit/PR references
so each fix traces back to its audit finding.
