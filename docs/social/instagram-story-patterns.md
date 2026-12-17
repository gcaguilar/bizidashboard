# Instagram story patterns and social pipeline diagnosis

Phase 1 analysis for the plan
`2026_12_17-improve_social_story_coverage_and_recovery`. This document records
what the published stories look like, a measurable coverage baseline, the gaps
found in the creation and recovery code, and the acceptance criteria for Phases
2 through 5. It is a research artifact only: no runtime behavior is changed here.

## Method and sample window

- **Source**: `https://www.instagram.com/archive/stories/`, viewed while logged
  in through the connected browser. Only archive and viewer controls were used;
  no publish or delete controls were touched.
- **Capture date**: 2026-12-17 (Europe/Madrid), during the midday/afternoon
  window.
- **Archive inventory observed**: 27 archived stories dated 2026-12-09 through
  2026-12-17:
  - 2026-12-17: 2 stories at capture time (morning and midday; the afternoon
    slot at 18:30 had not happened yet).
  - 2026-12-10 to 2026-12-16: 3 stories each day.
  - 2026-12-09 (Wednesday): 4 stories (the 3 daily stories plus the Wednesday
    feature story).
  - This matches the code schedule in `src/lib/social/data.ts`
    (`SOCIAL_SLOT_SCHEDULE`): morning 08:30, midday 13:00, afternoon 18:30,
    Wednesday feature 09:00, Monday weekly 09:00, and monthly day 1 at 10:00.
- **Detailed sample**: 9 captured stories from the archive viewer, one per
  calendar day from 2026-12-09 to 2026-12-17:
  - 8 daily stories (7 midday/afternoon/weekend-morning captures plus one
    weekday-afternoon alert story) and 1 Wednesday feature story.
  - Screenshots were read with OCR (`tesseract -l spa`) and visually checked.
  - The 2026-12-17 midday story was also captured as a clean full-resolution
    1080x1920 image; its complete facts and footer are available without
    clipping.
- **Limitations**:
  - Instagram's archive grid/API became intermittently empty after repeated
    viewer navigation and returned error `1357004`; the archive was not
    exhaustively re-crawled. The 9 viewer stories are therefore a sample, not a
    full census of all 27 archived stories.
  - The clean full-size image exists only for 2026-12-17 midday. Other captured
    screenshots are clipped on the right edge of the viewer and their OCR is
    partial, so station lists and alternatives are reliable whenever the left
    column shows them, but some full-side facts and alternatives cannot be read.
  - Because only one story per day was captured in the viewer, same-day
    repetition across the three daily slots cannot be measured directly from
    the sample. The code audit below establishes that structural gap and
    defines how Phase 3 will measure it going forward.
  - No local `SOCIAL_STATE_DB` was available in this environment
    (`/app/data/social.sqlite` is absent), so `bun run social:status` could not
    be run against production/local history. Recovery findings come from the
    code and configuration, not from observed skip/error rows.
  - District mapping uses `public/data/distritos-zaragoza.geojson` and the local
    `data/dev.db` station snapshot (275 stations, dated March 2026). The
    December archive shows 276 stations, and station `20- Camón Aznar: C.
    Augusto` is not present in the local snapshot, so its district is unknown in
    the tables below.

## Sample inventory

Dates are inferred from the viewer relative-age labels (`3 h`, `21 h`, `2 días`,
…, `1 sem`) and the archive ordering, cross-checked against the slot schedule
and weekday/weekend framing.

| # | Viewer age | Date (Europe/Madrid) | Slot / kicker | Headline / visible message | Highlighted stations | Districts |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `3 h` | 2026-12-17 (Thu) | Midday · `BIZI A MEDIODÍA · 12:57` | `3 estaciones habituales sin bicis y 1 con pocos huecos` | 202, 231, 204 | Miralbueno, Sur, Oliver-Valdefierro |
| 2 | `21 h` | 2026-12-16 (Wed) | Afternoon · `BIZI ESTA TARDE · 17:00…` | `199- Argualas: Sabocos: pocas bicis` (alert-style, single station) | 199 | Casablanca |
| 3 | `2 días` | 2026-12-15 (Tue) | Midday · `BIZI A MEDIODÍA · 12:57` | `3 estaciones habituales … 2 con pocos…` (OCR clipped) | 263, 256, 230 | Santa Isabel, Oliver-Valdefierro, Sur |
| 4 | `3 días` | 2026-12-14 (Mon) | Midday · `BIZI A MEDIODÍA · 12:57` | `3 estaciones habituales … bicis y 1 s…` (OCR clipped) | 258, 232, 226 | Oliver-Valdefierro, Sur, Sur |
| 5 | `4 días` | 2026-12-13 (Sun) | Weekend morning · `BIZI ESTE FIN DE SEMAN…` | `3 estaciones que suelen vaciarse, sin bicis` | 272, 211, 163 | Sur, Sur, San José |
| 6 | `5 días` | 2026-12-12 (Sat) | Weekend morning · `BIZI ESTE FIN DE SEMAN…` | `3 estaciones … bicis y 1 s…` (OCR clipped) | 205, 232, 185 | Miralbueno, Sur, Torrero |
| 7 | `6 días` | 2026-12-11 (Fri) | Midday · `BIZI A MEDIODÍA · 12:57` | `3 estaciones que suelen vaciarse, sin bicis` | 204, 232, 226 | Oliver-Valdefierro, Sur, Sur |
| 8 | `1 sem` | 2026-12-10 (Thu) | Midday · `BIZI A MEDIODÍA · 12:57` | `3 estaciones habituales … 3 con pocos…` (OCR clipped) | 232, 204, 22 | Sur, Oliver-Valdefierro, Delicias |
| 9 | `1 sem` | 2026-12-09 (Wed) | Feature · `LA RED EN CIFRAS · ÚLT…` | `La red de esta semana` | none | none |

Full readable detail from capture #1 (2026-12-17 midday):

- Kicker: `BIZI A MEDIODÍA · 12:57`; headline: `3 estaciones habituales sin
  bicis y 1 con pocos huecos`.
- `ESTACIONES QUE SUELEN VACIARSE`: `202- Lagos Coronas: Camisera (sin bicis)`,
  `231- Heroínas Sitios: Gómara (sin bicis)`, `204- Leyva: S. Alberto Magno
  (sin bicis)`.
- `DÓNDE COGER BICI CERCA`: `Desde 204- Leyva: S. Alberto Magno: 258- Parg.
  Maska: Rallo Lahoz, a unos 540 m (5 bicis)`.
- `ESTACIONES QUE SUELEN LLENARSE`: `20- Camón Aznar: C. Augusto (2 huecos)`.
- `DÓNDE DEJAR LA BICI CERCA`: `Desde 20- Camón Aznar: C. Augusto:
  32-Hospital Provincial, a unos 120 m (23 huecos)`.
- Footer: `datosbizi.com · datos abiertos de Bizi Zaragoza` and
  `datosbizi.com`.

Capture #2 (2026-12-16 afternoon alert-style story):

- Kicker: `BIZI ESTA TARDE · 17:00…`; headline identifies a single station,
  `199- Argualas: Sabocos: pocas bicis`.
- Facts visible: `MEDIA DE LAS ÚLTIMAS 3 H` → `0,0 bicis`; `EN TODA LA RED` →
  `51 de 276 estaciones`.
- No district name is rendered in the headline or facts.

Capture #9 (2026-12-09 Wednesday feature):

- Kicker: `LA RED EN CIFRAS · ÚLT…`; headline `La red de esta semana`.
- Facts visible: `ESTACIONES EN LA RED` → `276`; `PUNTOS DE ACTIVIDAD` →
  `55.100 en la semana`; `HORAS SIN BICIS O SIN HUECO` →
  `17.833 de 46.368 h · 3…` (clipped percentage).

## Pattern catalog

### Global visual and editorial patterns

- **Format**: vertical 1080x1920 story on a dark navy background, with a thin
  top accent bar, uppercase muted kicker including the actual data time, a very
  large bold white headline (up to 3 lines), a short accent divider, and white
  fact blocks with uppercase muted labels.
- **Fact budget**: at most 4 facts are rendered (`STORY_SPEC.maxFacts = 4` in
  `src/lib/social/render.ts`), even when builders produce more candidates.
- **Footer / attribution**: every story ends with `datosbizi.com · datos
  abiertos de Bizi Zaragoza` and the brand `datosbizi.com`. No hashtags, CTA
  block, or link sticker appear on the image; the story caption is not visible
  in the archive viewer. `buildStoryText` (`src/lib/social/copy.ts`) includes
  only `datosbizi.com`, without a tracking URL, while feed CTA helpers
  (`buildSocialTrackingUrl` / `buildSocialCta`) already support UTM attribution.
- **Editorial voice**: plain Spanish, no dashboard jargon. Recurring phrases:
  `estaciones habituales`, `suelen vaciarse`, `suelen llenarse`, `sin bicis`,
  `con pocas bicis`, `sin huecos`, `con pocos huecos`, `Estaciones que suelen
  vaciarse/llenarse`, `Dónde coger/dejar la bici cerca`, `a unos N m`,
  `Media de las últimas 3 h`, `En toda la red`.
- **Recurring headline shapes**:
  1. Count + habitual cohort + current availability: `3 estaciones habituales
     sin bicis y 1 con pocos huecos`; `3 estaciones que suelen vaciarse, sin
     bicis`; weekend framing changes the kicker to `Bizi este fin de semana`.
  2. Single-station alert in the afternoon: `<station>: pocas bicis` / `sin
     bicis`, with 3-hour average and network context facts.
  3. Network-level weekly feature: `La red de esta semana`, with network totals.
- **Recurring station and street labels**: station number is always preserved
  (`204- Leyva: S. Alberto Magno`), availability is appended in parentheses when
  relevant (`sin bicis`, `N bicis`, `N huecos`), and nearby alternatives include
  distance in metres and available bikes/anchors.

### Slot-level patterns

- **Midday (observed most often)**: combines both sides in one image:
  stations that usually empty, a nearby bike alternative, stations that usually
  fill, and a nearby anchor alternative. Headline counts empty/full problems
  together.
- **Morning / weekend morning**: focuses on stations that usually empty, their
  nearby alternative, and (per code) the opposite `usualFullFact`. Weekend
  kicker is `Bizi este fin de semana`; weekday kicker is `Bizi esta mañana`.
  None of the captured weekend morning stories shows district labels.
- **Afternoon**: branches by priority. The captured sample is an alert branch
  with one station and network context; the code also supports critical streak,
  `donde dejar la bici`, caused activity peak, and district return-pulse
  branches (`buildAfternoonStory` in `src/lib/social/story.ts`). In the sample,
  the alert story carries no district name.
- **Wednesday feature**: network figures rather than station list; no station
  IDs in the captured story. The code rotates five themes by ISO week, including
  `network`, `station`, `record`, `myth`, and `explainer`.

### Pattern catalog by district

Districts are assigned by mapping the pre-Dec-2026 local station snapshot to
`public/data/distritos-zaragoza.geojson` via `buildStationDistrictMap`
(`src/lib/districts.ts`). Counts below use the highlighted stations of the 8
captured daily stories only (22 station appearances). Alternatives, opposite
side stations, and thumbnails are excluded from this baseline to keep it
comparable across captures.

| District | Highlighted appearances | Share | Stations seen |
| --- | ---: | ---: | --- |
| Sur | 10 | 45.5% | 231, 230, 232 (×4), 226 (×2), 272, 211 |
| Oliver-Valdefierro | 5 | 22.7% | 204 (×3), 256, 258 |
| Miralbueno | 2 | 9.1% | 202, 205 |
| Casablanca | 1 | 4.5% | 199 |
| Santa Isabel | 1 | 4.5% | 263 |
| San José | 1 | 4.5% | 163 |
| Torrero | 1 | 4.5% | 185 |
| Delicias | 1 | 4.5% | 22 |

Observations:

- Two districts (`Sur` + `Oliver-Valdefierro`) account for **68.2%** of
  highlighted appearances; the top three (adding `Miralbueno`) account for
  **77.3%**.
- Only **8 of 15** districts appear among highlighted stations in the sample.
  Not observed as highlighted: `Actur-Rey Fernando`, `Casco Histórico`,
  `Centro`, `El Rabal`, `La Almozara`, `Las Fuentes`, `Universidad`.
  `Casco Histórico` appears only as a nearby alternative in capture #1
  (`32-Hospital Provincial`), showing that alternatives can reach districts the
  highlighted list does not.
- `Sur` is over-represented even though the selection code has no explicit
  district weighting; it follows from the top-40 historical cohort and severity
  ordering in `src/lib/social/data.ts`.
- Background archive thumbnails visible behind the viewer show the same
  templates in additional districts/stations (for example a `46-Goya. Gracián`
  feature story and cards mentioning 212, 221, 167, 171, 234, 253, 105, 218),
  which supports that the templates are stable but was not used for the
  quantitative baseline because the cards were small and partially clipped.

## Coverage baseline

Measured baseline from the 8 sampled daily stories (one captured story per day;
station appearances counted per story):

- **Station appearances**: 22 total, from 16 distinct station numbers.
- **Distinct / appearances ratio**: 16 / 22 = **72.7%**; duplicate appearance
  share = 6 / 22 = **27.3%**.
- **Top repeated stations**: `232- Cañones Zaragoza: Tella` (4 appearances),
  `204- Leyva: S. Alberto Magno` (3), `226- Camping Rosales` (2). These three
  account for 9 of 22 appearances (**40.9%**).
- **Per captured story**: mean **2.75** highlighted stations and **2.0** distinct
  highlighted stations (3 stations on 7 of 8 daily captures; 1 on the afternoon
  alert capture). Because the sample captures only one story per day, this is a
  per-story baseline, not a full-day three-slot count.
- **District concentration**: 8 of 15 districts; top district `Sur` = 45.5%;
  top two districts = 68.2%.
- **Slot cadence**: 3 daily stories expected per full day (morning, midday,
  afternoon) plus optional Wednesday feature; archive observed 27 stories over
  9 days including the partial current day, consistent with 3 daily stories and
  one Wednesday feature, with no visible missing day in the archive grid.

Structural baseline from the code (why the observed repetition is expected):

- Each daily selector receives `cohortSize: 40` in `src/jobs/social/morning.ts`,
  `midday.ts`, and `afternoon.ts`. `buildCohort` in `src/lib/social/data.ts`
  slices the top 40 stations by historical share before any severity or
  recency ordering, so stations outside that cohort cannot be selected even
  when there is no current problem.
- Recency is only a tie-breaker after current severity/availability. In
  `selectMorningStations` the sort is `bikesAvailable`, then `recentPenalty`,
  then `emptyShare`, then id; in `selectEveningStations` it is
  `anchorsFree`, then `recentPenalty`, then `fullShare`, then id. A critical
  station can therefore repeat while it remains critical, and a small
  difference in current availability can outweigh recency.
- `SOCIAL_RECENT_CONTENT_LIMIT = 42` (`src/jobs/social/shared.ts`) means the
  rotation signal covers roughly the last 7 days at 6 pieces/day, but it is
  queried only as a global recent list. There is no same-day station query and
  no selector option for same-day stations.
- Story metadata over-reports rendered stations:
  `buildMorningStory` and `buildMiddayStory` put all selected stations (plus
  `fullStations` and `dropping` in the morning) into
  `metadata.stationIds`, while `renderSocialContent` only draws the first 4
  facts (`maxFacts: 4`). A station in a truncated fact still enters the
  rotation history and the audit duplicate count even though it was never
  visible. This inflates apparent coverage and distorts the next day's recency
  signal.
- District metadata is incomplete: morning and midday builders do not set
  `metadata.districtNames`; the afternoon builder records district names only in
  the district return-pulse/peak branches. The observed stories themselves do
  not render district labels for highlighted stations.

## Creation and recovery gaps

| Area | Observed pattern / evidence | Current code behavior | Impact |
| --- | --- | --- | --- |
| Same-day station rotation | 16 distinct stations in 22 appearances; 232 and 204 repeat across days; subset of captures show station lists dominated by the same cohort. | Selectors accept only global `recentStationIds` (`getRecentStationIds`); no `sameDayStationIds`; `StateStore` has `getRecentContent(limit, family)` but no `getSentContentForDate` (`src/lib/social/state.ts`). | A station selected at 08:30 remains eligible at 13:00 and 18:30; same-day repetition is structurally possible, especially when severity/availability coincide. |
| Cohort width | Only 8 of 15 districts highlighted; 68.2% in two districts; stations outside top cohort absent. | `cohortSize: 40` hard-coded in the three daily adapters; `buildCohort` truncates profiles to top N by share; `none` mode still rotates only inside the 40-station cohort. | Healthy days cannot surface the long tail of habitual stations; coverage plateaus and district concentration persists. |
| Metadata accuracy | Observed story shows 4 rendered facts; code can build more facts than render. | `buildMorningStory`/`buildMiddayStory` add all selected stations to metadata before `render.ts` slices facts to `maxFacts: 4`. Afternoon metadata already computes shown IDs separately. | Audit and rotation treat invisible stations as shown; Phase 3 coverage metrics would be wrong if not fixed first. |
| Coverage audit | Archive shows repeated stations and district concentration; existing status output only shows total duplicate share and districts from metadata. | `SocialAuditReport` in `src/lib/social/audit.ts` has `duplicateStationShare`, `repeatedStations`, `districtsShown`, and slot counts, but no daily distinct-station coverage, average per day, per-day breakdown, or coverage share against total stations. | Cannot tell whether selection changes improve daily coverage over time; district signal is sparse because daily builders do not record districts. |
| Slot recovery | Archive sample has no visible gap in 9-17 Dec, but recovery only happens at startup today; local state DB unavailable. | `runCatchUp` in `src/jobs/social-standalone.ts` runs once after `startSocialJobs()`; no interval. `shouldRunCatchup` returns true for absent or non-terminal records within `catchupMinutes` (120 default), but `runSocialSlot` marks errors terminal and stale `publishing` requires manual review (`claimSlot` returns `stale_publishing`). `stopSocialJobs` only stops cron jobs. | If a slot fails or is missed while the process stays alive, it is never retried until a restart; if the restart happens after the 120-minute window, it is lost. Stale publishing must stay manual-review to avoid duplicate posts. |
| Publication context / copy | Story facts name station number/street but not district; story image has only `datosbizi.com` footer and no attributed URL; feature/alert branches have minimal context. | `SocialStationCandidate` has no `district`; morning/midday adapters do not enrich candidates with `loadStationDistrictMap`; `buildStoryText` has no `path`/`theme` and appends bare `datosbizi.com`; alt text has no district context. | Readers cannot place a station in its district from the story alone; Instagram traffic cannot be attributed from story text; preview cannot review a full day with shared same-day rotation. |
| Preview workflow | Daily stories are only reviewed one slot at a time; sample shows one capture per day hides cross-slot repetition. | `scripts/social-preview.ts` accepts `--slot` plus `--date`; each invocation creates fresh deps with no shared same-day history. | Review cannot reproduce a full day's station dedup/coverage before deploying. |

## Prioritized proposals and acceptance criteria

The proposals below map directly to the approved plan phases. They are ordered
by dependency: accurate metadata and selection first, then audit visibility,
then recovery, then copy/context/preview.

### Phase 2 — Daily station coverage in selection and creation (priority: high)

Proposal:

- Add `sameDayStationIds` to `selectMorningStations` and
  `selectEveningStations`; same-day stations lose tie-breaks after severity and
  availability and before seven-day recency. In `none` mode prioritize
  not-same-day, then not-recent, then historical share, then station id.
- Add `getSentContentForDate(dateKey)` to both state stores and
  `sameDayContent`/`getSameDayStationIds` to `SocialSlotDataDeps`, wired from
  `social-standalone.ts` and the three daily adapters.
- Widen the selection pool beyond the 40-station historical cohort to the full
  profiled set when there is no severity problem; keep critical stations visible
  even if already shown earlier the same day.
- Fix story metadata so `metadata.stationIds` contains only stations actually
  rendered in facts (accounting for `maxFacts: 4`).

Measurable acceptance criteria:

- A simulated three-slot day with no critical alerts has **zero** station
  repeats across morning/midday/afternoon (`sameDayStationIds` excludes
  previous slots) and selects at least **8 distinct stations** across the day
  (current sampled per-story baseline is 2.0 distinct stations; three slots
  with 3 visible stations each gives a 9-station target, with opportunity for
  rotation outside the top 40).
- A station that is critical (`bikesAvailable <= 0` or `anchorsFree <= 0`) is
  still selected even when it appeared in an earlier same-day slot.
- For all story builders, every id in `metadata.stationIds` corresponds to a
  station present in the rendered facts (or to a fact that survives the render
  limit in tests); deterministic ordering tests pass for all modes.
- Memory and SQLite state tests return only valid sent records for the
  requested date; invalid dates return no records; metadata normalization
  matches `getRecentContent`.

### Phase 3 — Daily coverage metrics in the social audit (priority: high)

Proposal:

- Extend `SocialAuditReport` with `distinctStationsShown`,
  `averageStationsPerDay`, `dailyCoverage`, and `coverageShare`, and
  `SocialAuditOptions` with optional `totalStations`.
- Add `--total-stations <n>` to `scripts/social-status.ts` with positive
  integer validation and Spanish output lines.
- Keep the audit offline/read-only and ignore skipped/error/active records for
  coverage counts.

Measurable acceptance criteria:

- Fixture with repeated stations in one sent post counts each station once per
  post; per-day aggregation sorts most recent day first; skipped/error records
  contribute 0; repeated stations across two slots on the same day count once
  for that day's `distinctStations`.
- `coverageShare = distinctStationsShown / totalStations` when a positive total
  is passed (for example `--total-stations 276`), and `null` when omitted or
  non-positive; formatted empty report contains no `NaN`.
- Operational baseline: after Phase 2, a 30-day audit should show
  `averageStationsPerDay >= 8` on days with all three daily sent posts, and
  district coverage should not stay concentrated in fewer than half of the 15
  districts (initial sample: 8/15, top district 45.5%).

### Phase 4 — Periodic slot recovery (priority: medium-high)

Proposal:

- Add `catchupSweepMinutes` parsed from `SOCIAL_CATCHUP_SWEEP_MINUTES`
  (default 15, range 1-1440).
- Add `runDueCatchupSlots` that uses `shouldRunCatchup`, isolates per-slot
  failures, returns deterministic `ran`/`skipped`/`failed` statuses, and never
  retries terminal records (`sent`, `skipped`, `error`) or stale `publishing`
  records that require manual review.
- Run the sweep at startup and on an interval in `social-standalone.ts`,
  guarding against overlapping sweeps and clearing the interval in
  `stopSocialJobs`.
- Document `SOCIAL_CATCHUP_SWEEP_MINUTES` in `.env.example` and README.

Measurable acceptance criteria:

- With a missing record and `now` inside the catch-up window, the sweep invokes
  `execute` once for the due slot; outside the window it does not invoke it;
  terminal records and stale `publishing` records are never executed.
- A failure in one slot does not prevent later slots in the same sweep from
  running; overlapping sweeps cannot start concurrently; shutdown clears the
  timer.
- Config tests reject non-integer/out-of-range values and default to 15;
  schedule tests cover interval behavior with fake timers. Operational target:
  a slot missed while the process is alive is recovered within one sweep
  interval (≤15 minutes) while inside the 120-minute catch-up window, without
  duplicate posts.

### Phase 5 — Publication context, copy, attribution, and full-day preview (priority: medium)

Proposal:

- Add `district?: string | null` to `SocialStationCandidate`; enrich candidates
  in morning/midday/afternoon adapters with the existing district map, without
  breaking callers that omit it.
- Render district labels for highlighted stations when available and include
  the districts in `metadata.districtNames` for every daily branch.
- Add optional `path` and `theme` to `StoryTextInput`, use
  `buildSocialTrackingUrl` in `buildStoryText`, and update Spanish copy/alt
  text for district context and attribution.
- Add `--day YYYY-MM-DD` to `scripts/social-preview.ts` to render morning,
  midday, and afternoon sequentially with shared in-memory same-day coverage
  history, preserving `--slot`, no-upload, and no-write guarantees.

Measurable acceptance criteria:

- For stories with known districts, each highlighted station fact displays its
  district; `metadata.districtNames` equals the districts actually rendered
  (no invented districts), and missing district data falls back cleanly without
  changing existing copy.
- Story text includes an attributed URL with
  `utm_source=instagram&utm_medium=social&utm_campaign=<slot>` (plus
  `utm_content=<theme>` when a theme exists) within the 280-character cap; alt
  text mentions district context when present.
- `bun run social:preview --day 2026-12-17` writes three preview images in
  order and the three previews share same-day station history (no non-critical
  station repeated across the three slots), while creating no state/upload
  side effects. Existing `--slot` and `--date` behavior remains covered.

## Review checklist for the next phases

- [ ] Phase 2 changes selection inputs/state and verifies day coverage in tests.
- [ ] Phase 3 exposes per-day coverage and coverage share in `social:status`.
- [ ] Phase 4 runs catch-up periodically without retrying terminal/stale rows.
- [ ] Phase 5 renders district context and attributed story text and previews a
      full day with shared same-day state.
