---
name: "2026_12_17-improve_social_story_coverage_and_recovery"
description: "Analyze published Instagram stories with opencodebrowser and improve the social agent's daily station coverage, recovery, audit, and publication copy."
created_at: "2026-12-17T15:00:28Z"

created_by:
  tool: "OpenCode"
  model:
    name: "DeepSeek V4.1 Flash"
    version: "1214"
    reasoning_effort: "high"

implemented_by:
  tool: "OpenCode"
  model:
    name: "DeepSeek V4.1 Flash"
    version: "1214"
    reasoning_effort: "high"

last_implementation_at: "2026-12-17T16:02:12Z"
has_completed_all_phases: "true"
---

# Improve social story coverage, recovery, and publication patterns

## Goal

Analyze the published Instagram stories to discover recurring patterns by district, cross-check them with the social agent code, and implement measurable improvements in daily station coverage, slot recovery, audit visibility, and publication copy.

## Context

- Documentation and conventions:
  - [`CONTEXT.md`](../../../CONTEXT.md): project vocabulary and the social daily agent module description.
  - [`README.md`](../../../README.md): social agent operations, scheduling, state, catch-up, and preview commands.
  - [`docs/product/datosbizi-observatorio.md`](../../../docs/product/datosbizi-observatorio.md): product vocabulary and fixed public routes.
  - There is no `AGENTS.md` in this repository. Verification comes from [`package.json`](../../../package.json) and [`scripts/run-local-ci.sh`](../../../scripts/run-local-ci.sh): `bun run lint`, `bun run test`, and `bunx tsc --noEmit`.
- Browser research input:
  - `https://www.instagram.com/archive/stories/` (use the `browse` skill and hand login to the user when Instagram requires it).
- Social creation and selection code:
  - [`src/lib/social/data.ts`](../../../src/lib/social/data.ts): station selection, cohort building, rotation, alternatives, and daily helpers.
  - [`src/lib/social/story.ts`](../../../src/lib/social/story.ts): pure story and carousel builders.
  - [`src/lib/social/copy.ts`](../../../src/lib/social/copy.ts): Spanish copy, tracking URLs, captions, and alt text.
  - [`src/lib/social/types.ts`](../../../src/lib/social/types.ts): shared social contracts and content metadata.
  - [`src/jobs/social/morning.ts`](../../../src/jobs/social/morning.ts), [`src/jobs/social/midday.ts`](../../../src/jobs/social/midday.ts), [`src/jobs/social/afternoon.ts`](../../../src/jobs/social/afternoon.ts): daily slot data adapters.
  - [`src/jobs/social/districts.ts`](../../../src/jobs/social/districts.ts) and [`src/jobs/social/mappers.ts`](../../../src/jobs/social/mappers.ts): district mapping and station mapping.
- Social recovery, state, and audit code:
  - [`src/lib/social/state.ts`](../../../src/lib/social/state.ts): `StateStore`, SQLite and in-memory implementations.
  - [`src/jobs/social/shared.ts`](../../../src/jobs/social/shared.ts): slot lifecycle, recent content helpers, and catch-up eligibility.
  - [`src/jobs/social-standalone.ts`](../../../src/jobs/social-standalone.ts): cron registration, startup catch-up, and shutdown.
  - [`src/lib/social/config.ts`](../../../src/lib/social/config.ts): environment configuration.
  - [`src/lib/social/audit.ts`](../../../src/lib/social/audit.ts) and [`scripts/social-status.ts`](../../../scripts/social-status.ts): local status audit.
  - [`scripts/social-preview.ts`](../../../scripts/social-preview.ts): local preview command.
- Tests:
  - [`tests/social-data.test.ts`](../../../tests/social-data.test.ts), [`tests/social-story.test.ts`](../../../tests/social-story.test.ts), [`tests/social-copy.test.ts`](../../../tests/social-copy.test.ts), [`tests/social-audit.test.ts`](../../../tests/social-audit.test.ts), [`tests/social-run.test.ts`](../../../tests/social-run.test.ts), [`tests/social-state.test.ts`](../../../tests/social-state.test.ts), [`tests/social-state-sqlite.test.ts`](../../../tests/social-state-sqlite.test.ts), [`tests/social-config.test.ts`](../../../tests/social-config.test.ts), [`tests/social-schedule.test.ts`](../../../tests/social-schedule.test.ts), [`tests/social-render.test.ts`](../../../tests/social-render.test.ts), [`tests/social-mappers.test.ts`](../../../tests/social-mappers.test.ts).

## Phases

### Phase 1: Browser analysis of published Instagram stories and pipeline diagnosis

**Description**

Review published stories from different districts using opencodebrowser, extract recurring patterns, correlate them with the current creation and recovery code, and deliver a written report with a measurable baseline and prioritized proposals for the rest of the plan. This phase produces a reviewable document without modifying runtime behavior.

**Public contracts**

- New documentation artifact: `docs/social/instagram-story-patterns.md`.

**To-do actions**

- [x] Open `https://www.instagram.com/archive/stories/` with the browser tools, hand login to the user if needed, and capture a representative sample of published stories with date, time, slot, district or neighborhood, stations mentioned, headline and fact structure, CTA or hashtags, and visual style. Do not interact with publish or delete controls.
- [x] Tabulate recurring patterns per district and globally: repeated districts, repeated stations, recurring headline and fact shapes, frequent phrases, CTA or link presence, and publication cadence.
- [x] Establish a baseline for daily station coverage: how many distinct stations appear per day, how often stations repeat across the three daily slots, and how districts are distributed.
- [x] Inspect the creation and recovery code in `src/lib/social/*`, `src/jobs/social/*`, and `src/jobs/social-standalone.ts` and, when a local state database is available, run `bun run social:status` read-only to correlate observed patterns with skipped slots, errors, repetitions, and catch-up behavior.
- [x] Write `docs/social/instagram-story-patterns.md` with method and sample window, pattern catalog by district, coverage baseline, creation and recovery gaps, and prioritized proposals mapped to Phases 2 through 5 with measurable acceptance criteria.
- [x] Verify the changes in terms of typechecking, linting and tests using the project's verification command (`bun run lint && bun run test && bunx tsc --noEmit`). Fix issues if any.
- [x] STOP. Present the changes to the user for review and suggest commit messages. Do NOT proceed to the next phase until the user explicitly asks.

### Phase 2: Daily station coverage in selection and creation

**Description**

Increase the number of distinct stations featured across the morning, midday, and afternoon stories while preserving severity priority, determinism, and the existing editorial promise of habitual stations. Stations already shown earlier the same day stop being preferred by selectors, and the coverage pool widens when there is no current availability problem.

**Public contracts**

- `selectMorningStations` and `selectEveningStations` in `src/lib/social/data.ts` accept `sameDayStationIds?: readonly string[]` as an input option. Same-day stations lose tie-breaks after severity and availability and before the seven-day recency signal; in `none` mode the priority is not same-day, then not recent, then historical share, then station id.
- `StateStore` in `src/lib/social/state.ts` adds `getSentContentForDate(dateKey: string): Promise<SocialContentMetadata[]>`, implemented by `MemoryStateStore` and `SqliteStateStore`.
- `SocialSlotDataDeps` in `src/jobs/social/shared.ts` adds `sameDayContent?: (dateKey: string) => Promise<readonly SocialContentMetadata[]>`, and `getSameDayStationIds(deps, dateKey): Promise<string[]>` is exported from the same module.
- `src/jobs/social-standalone.ts` wires `sameDayContent` to the state store; `src/jobs/social/morning.ts`, `midday.ts`, and `afternoon.ts` pass the same-day station ids and widen the selection pool to the full profiled station set when no severity problem exists.
- Story builders in `src/lib/social/story.ts` keep `metadata.stationIds` aligned with the stations actually shown in the rendered facts.
- Tests in `tests/social-data.test.ts`, `tests/social-state.test.ts`, `tests/social-state-sqlite.test.ts`, `tests/social-run.test.ts`, and `tests/social-story.test.ts`.

**To-do actions**

- [x] Extend `selectMorningStations` and `selectEveningStations` with `sameDayStationIds`, update ranking in every mode, and keep critical stations visible even when they appeared earlier the same day.
- [x] Add `getSentContentForDate` to the `StateStore` interface, the SQLite store, and the memory store, including valid-date handling and metadata normalization.
- [x] Add `sameDayContent` to `SocialSlotDataDeps` and implement `getSameDayStationIds`; wire it in `social-standalone.ts` and in the morning, midday, and afternoon adapters.
- [x] Widen the job selection cohort or pool so stations outside the top historical cohort can rotate when there is no availability problem, without changing severity behavior.
- [x] Ensure the story metadata lists only the station ids actually rendered in facts, and update the copy or metadata tests that depend on station selection.
- [x] Add tests for same-day de-duplication, critical-station precedence, deterministic ordering, same-day state queries in memory and SQLite, and day coverage across consecutive slots.
- [x] Verify the changes in terms of typechecking, linting and tests using the project's verification command (`bun run lint && bun run test && bunx tsc --noEmit`). Fix issues if any.
- [x] STOP. Present the changes to the user for review and suggest commit messages. Do NOT proceed to the next phase until the user explicitly asks.

### Phase 3: Daily coverage metrics in the social audit

**Description**

Expose daily station coverage in the local social audit and status command so the improvement from Phase 2 can be observed and reviewed over time. Keep the audit offline and read-only.

**Public contracts**

- `SocialAuditOptions` in `src/lib/social/audit.ts` adds `totalStations?: number`.
- `SocialAuditReport` in `src/lib/social/audit.ts` adds `distinctStationsShown: number`, `averageStationsPerDay: number`, `dailyCoverage: Array<{ dateKey: string; sentPosts: number; distinctStations: number }>`, and `coverageShare: number | null`.
- `formatSocialAudit` adds Spanish lines for distinct stations, average stations per day, daily breakdown, and coverage share when `totalStations` is provided.
- `scripts/social-status.ts` accepts `--total-stations <n>` and passes it to `buildSocialAudit`.
- Tests in `tests/social-audit.test.ts`.

**To-do actions**

- [x] Compute distinct stations per sent daily post, aggregate per `dateKey`, and calculate average distinct stations per day across days with sent posts.
- [x] Compute `coverageShare` as distinct stations divided by `totalStations` when a positive total is provided, and return `null` otherwise.
- [x] Sort `dailyCoverage` deterministically with the most recent day first and ignore non-sent records for coverage counts.
- [x] Format the new audit lines in Spanish with existing formatting helpers and no `NaN` values for empty input.
- [x] Add the `--total-stations` flag to `scripts/social-status.ts`, validate positive integers, update the usage text, and wire the option through.
- [x] Add tests for daily aggregation, repeated stations within one post, skipped and error records, optional total stations, and formatted empty reports.
- [x] Verify the changes in terms of typechecking, linting and tests using the project's verification command (`bun run lint && bun run test && bunx tsc --noEmit`). Fix issues if any.
- [x] STOP. Present the changes to the user for review and suggest commit messages. Do NOT proceed to the next phase until the user explicitly asks.

### Phase 4: Periodic slot recovery

**Description**

Recover missed slots while the social process stays alive, not only at startup. A periodic sweep checks slots that are still inside the catch-up window and whose record is absent or non-terminal, while preserving the policy that stale `publishing` records require manual review and terminal `error` records are not retried automatically.

**Public contracts**

- `SocialConfig` in `src/lib/social/config.ts` adds `catchupSweepMinutes: number`, parsed from `SOCIAL_CATCHUP_SWEEP_MINUTES` with default `15` and valid range `1` to `1440`.
- New module `src/jobs/social/catchup.ts` exports `runDueCatchupSlots(input: { now: Date; config: Pick<SocialConfig, 'timezone' | 'catchupMinutes'>; state: Pick<StateStore, 'getBySlot'>; execute: (slot: SocialSlot, dateKey: string) => Promise<void>; slots?: readonly SocialSlot[] }): Promise<Array<{ slot: SocialSlot; dateKey: string; status: 'ran' | 'skipped' | 'failed' }>>`.
- `src/jobs/social-standalone.ts` runs the sweep at startup and on the configured interval, prevents overlapping sweeps, and clears the interval on shutdown.
- Environment and operations docs: `.env.example` and `README.md` document `SOCIAL_CATCHUP_SWEEP_MINUTES`.
- Tests in `tests/social-config.test.ts`, `tests/social-catchup.test.ts`, and `tests/social-schedule.test.ts`.

**To-do actions**

- [x] Add `catchupSweepMinutes` to `SocialConfig`, parse it from `SOCIAL_CATCHUP_SWEEP_MINUTES`, validate the integer range, and expose it in the config tests.
- [x] Implement `runDueCatchupSlots` using `shouldRunCatchup` and `getSlotDateKey`, returning deterministic results per slot, isolating execution failures, and never retrying terminal records.
- [x] Replace the one-shot startup sweep in `social-standalone.ts` with `runDueCatchupSlots` plus a periodic interval guarded against overlap and stopped cleanly in `stopSocialJobs`.
- [x] Document the new environment variable in `.env.example` and the social agent section of `README.md`.
- [x] Add tests for due, not-yet-due, terminal skipped or sent, absent record, active record, stale publishing, execution failure isolation, and sweep interval behavior.
- [x] Verify the changes in terms of typechecking, linting and tests using the project's verification command (`bun run lint && bun run test && bunx tsc --noEmit`). Fix issues if any.
- [x] STOP. Present the changes to the user for review and suggest commit messages. Do NOT proceed to the next phase until the user explicitly asks.

### Phase 5: Publication context, copy, attribution, and full-day preview

**Description**

Apply the publication improvements identified in Phase 1 to the daily stories: carry district context from stations into story facts and metadata, expose attributed tracking URLs in story text, update Spanish copy and alt text accordingly, and allow previewing all three daily slots with shared same-day coverage.

**Public contracts**

- `SocialStationCandidate` in `src/lib/social/types.ts` adds `district?: string | null`.
- `StoryTextInput` in `src/lib/social/copy.ts` adds optional `path?: string` and `theme?: string`, and `buildStoryText` includes the attributed URL built with `buildSocialTrackingUrl`. User-facing Spanish strings in `copy.ts` and `story.ts` are updated to include district context when available.
- `buildMorningStory`, `buildMiddayStory`, and `buildAfternoonStory` in `src/lib/social/story.ts` render the district label for highlighted stations when present and include those districts in `metadata.districtNames`.
- `src/jobs/social/morning.ts`, `midday.ts`, and `afternoon.ts` enrich station candidates with their district using `loadStationDistrictMap`; `src/jobs/social/mappers.ts` exposes any mapping helper needed without changing existing behavior when districts are unavailable.
- `scripts/social-preview.ts` adds `--day YYYY-MM-DD` to render morning, midday, and afternoon previews sequentially while sharing an in-memory same-day coverage history.
- Tests in `tests/social-story.test.ts`, `tests/social-copy.test.ts`, `tests/social-render.test.ts`, and `tests/social-mappers.test.ts`.

**To-do actions**

- [x] Add `district` to `SocialStationCandidate` and populate it in the daily adapters without breaking callers that do not provide districts.
- [x] Update station facts and metadata in daily story builders to show district context when present and to record `districtNames` for all revealed districts.
- [x] Update `buildStoryText` to accept optional `path` and `theme` and append the attributed URL; update alt text and Spanish copy for district context and attribution.
- [x] Extend `scripts/social-preview.ts` with `--day YYYY-MM-DD` to preview the three daily slots with shared in-memory same-day state, preserving existing `--slot` behavior and the no-upload, no-write guarantees.
- [x] Add tests for district rendering and metadata, story text attribution, alt text, render output with extra context, and mapper enrichment fallback.
- [x] Verify the changes in terms of typechecking, linting and tests using the project's verification command (`bun run lint && bun run test && bunx tsc --noEmit`). Fix issues if any.
- [x] STOP. Present the changes to the user for review and suggest commit messages. Do NOT proceed to the next phase until the user explicitly asks.

## Next step

All phases completed: review the changes, run the verification command if needed, and commit the work as agreed with the user.

Plan shaped to grow daily coverage by 🐢 💨, guided by the archive patterns 🔎 and a wider station map 🗺️, now measured in every audit 📊, recovered on schedule ⏰, and pinned to each district 📍 (Turbotuga™, [Codely](https://codely.com)'s mascot).
