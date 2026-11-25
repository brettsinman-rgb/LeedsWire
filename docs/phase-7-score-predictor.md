# Phase 7 — LeedsWire Score Predictor

26 November 2026 · Local owner acceptance · Baseline `68c8eae` · Branch `phase-7/score-predictor`

Score Predictor is implemented locally using the existing Matchday database, security helpers and refresh workflow. **A$0 additional expenditure. No production database changes, merge, push or deployment.** No dependency, provider, subscription, advertising asset or deployment schedule was changed.

## 1. Supporter experience

- A reusable Manrope component uses platinum backgrounds, white rounded panels, deep Leeds blue and LeedsWire yellow. It shows the fixture, local kickoff, live countdown, prominent score numerals and accessible plus/minus controls. Scores can also be entered directly, from 0 to 20.
- Submission and amendments are saved on the server. Reloading or moving between Play and Matchday retains the same browser's prediction. The database enforces kickoff, fixture status, score bounds, version and schedule checks; disabling JavaScript cannot extend the deadline.
- The full game is at `/play/score-predictor`. Play links to it. The next-fixture panel and upcoming individual Matchday pages contain an expandable **Score Predictor / Make your call** control using the same component. It makes no prediction requests until expanded, preserving the compact approved Matchday layout.
- Personal season statistics and the eight most recent predictions show points, exact scores, correct outcomes, accuracy and streaks. The database retains the full history; no public rankings, accounts, private leagues or payment flows are implemented.
- A server-issued, signed, HttpOnly guest cookie identifies private server records. Clearing cookies or changing browsers/devices loses access. The interface explains this before participation. A nullable account reference prepares future account linking without introducing account functionality.
- Copy and native sharing include the match, predicted score, earned points when settled and a LeedsWire link. They include no guest identifier. Synthetic shares are explicitly labelled. Unsupported sharing offers selectable text.
- A hidden sponsorship hook reserves a future location without visible placeholder advertising. Existing advertising remains unchanged.

Club crests use the approved Matchday neutral-initials fallback because no new crest permissions have been verified. The official LeedsWire icon is reused unchanged.

## 2. Scoring and automation

Only eligible Leeds United Premier League fixtures open. The existing canonical team/competition mapping is reused. A precise, recently checked kickoff and a valid source permission are required. No additional provider request is made by the predictor.

The points award is **3 exact / 1 correct outcome / 0 incorrect**, never additive within a match. For a synthetic Leeds 2–1 win, 2–1 earns 3, 3–0 earns 1 and 1–1 earns 0. Only confirmed regulation-time scores, including stoppage time, qualify. The score extraction helper supports explicit regulation-time scores within extra-time records, but **cup eligibility remains disabled**.

The additive migration attaches scoring to existing Matchday document updates. The existing authenticated Matchday cron also performs an idempotent reconciliation, and reads reconcile stale state before displaying it. The client refreshes every minute and when the tab becomes visible; its countdown locks locally at kickoff. The database samples its clock after waiting for scoring locks so a queued request cannot use a stale pre-kickoff timestamp.

| Situation | Automatic handling |
| --- | --- |
| Verified future kickoff | Open; amendments replace the existing record |
| Kickoff reached or play observed early | Lock; later kickoff changes cannot silently reopen |
| Postponed before kickoff | Pause; retain prediction; a verified reschedule can reopen |
| Rescheduled after an observed lock/start | Stay locked; no routine override |
| Cancelled, abandoned or awarded | Void; no points or accuracy denominator |
| Result incomplete, disputed or unconfirmed | Withhold points until safely confirmed |
| Corrected final result | Withhold while unconfirmed, then replace affected points and recalculate statistics |
| Earlier corrected kickoff | Exclude predictions last amended at/after the corrected deadline |
| Repeated ingestion/reconciliation | No duplicate awards or duplicate scoring runs for unchanged facts |
| Permission withdrawn/expired | Remove public access and withhold points |
| Scoring exception during ingestion | Preserve Matchday ingestion, record an error; public predictor reads fail closed |

Confirmation follows the existing Matchday rule of two consistent observations. This is provider consistency checking, not independent certification of a result. Missing event coverage alone does not prevent scoring a confirmed regulation-time result; conflicting reported goals do.

**Statistics definitions:** total predictions includes pending, void and excluded entries. Exact scores are also correct outcomes. Accuracy is rounded correct outcomes / settled predictions. Streaks count consecutive settled predictions in match order; missing submissions, pending, void and excluded matches do not break or extend them. Corrections recalculate totals and streaks rather than incrementing counters. The selected fixture determines the displayed season.

## 3. Community and administration

Community figures are withheld until the visitor submits and there are at least **five eligible guest records**. They show Leeds win/draw/opposition win counts as percentages, using largest-remainder rounding so displayed percentages total 100%. They never reveal another guest's score or identifier. Amending a prediction updates the aggregate rather than increasing participation. Postponed fixtures with no new kickoff retain consistent aggregate counts.

The authenticated `/admin/predictor` screen shows fixtures, open/paused/locked/settled states, participation, scored revisions, reconciliation counts, recent automation runs and errors. Exceptional recovery requires a reason and confirmation. It retries the same deterministic calculation from Matchday facts; it cannot award arbitrary points, edit official scores or reopen locked entries. Existing administrator session, revocation, CSRF and mutation rate limits are reused.

## 4. Evidence and screenshots

[Open the screenshot gallery](phase-7-evidence/index.html).

| View | Evidence |
| --- | --- |
| Desktop 1920 / 1440 | [1920](phase-7-evidence/predictor-1920.png) · [1440](phase-7-evidence/predictor-1440.png) |
| Tablet 834 | [Tablet](phase-7-evidence/predictor-834.png) |
| Mobile 390 / 320 | [390](phase-7-evidence/predictor-390.png) · [320](phase-7-evidence/predictor-320.png) |
| Saved and amended prediction | [Desktop](phase-7-evidence/submitted-desktop.png) · [Tablet](phase-7-evidence/submitted-tablet.png) · [Mobile](phase-7-evidence/submitted-mobile.png) |
| Submitted prediction and community comparison | [Desktop](phase-7-evidence/community-desktop.png) · [Tablet](phase-7-evidence/community-tablet.png) · [Mobile](phase-7-evidence/community-mobile.png) |
| Settled result, season statistics and history | [Desktop](phase-7-evidence/season-result-desktop.png) · [Tablet](phase-7-evidence/season-result-tablet.png) · [Mobile](phase-7-evidence/season-result-mobile.png) |
| Matchday integration | [Desktop](phase-7-evidence/matchday-embed-desktop.png) · [Mobile](phase-7-evidence/matchday-embed-mobile.png) |
| Administration | [Desktop](phase-7-evidence/admin-desktop.png) · [Tablet](phase-7-evidence/admin-tablet.png) · [Mobile](phase-7-evidence/admin-mobile.png) |

All match and participation evidence is **synthetic**. Community screenshots use actual submissions to the isolated local database, not invented display numbers. Season-result screenshots render the output of the executed season simulation through a browser-only response fixture; they are not real Leeds results and do not modify the owner preview database. The ordinary preview opens with empty guest progress so the owner can test genuine server persistence.

## 5. Full-season simulation

Run `npm run simulate:predictor`. The private SQL test clock is inaccessible to browser requests and service-role callers of private functions. No production clock, schedule or provider data is changed.

| Check | Result |
| --- | --- |
| League fixtures / synthetic guests | 38 / 5 |
| Stored server predictions | 190 |
| Amendments rejected exactly at kickoff | 38 |
| Duplicate scoring checks without point changes | 76 |
| Unconfirmed results scored | 0 |
| Sample guest before correction | 38 predictions, 13 exact, 26 correct outcomes, 52 points, 68% accuracy, current/best streak 2 |
| After corrected final fixture | 38 predictions, 13 exact, 25 correct outcomes, 51 points, 66% accuracy, current streak 0, best 2 |

The final synthetic result changes from home 2–1 to 0–1. The sample guest's 3–0 prediction changes from 1 point to 0. All affected entries are withheld during the unconfirmed correction and replaced after confirmation. Community data in the presentation is queried from the same stored synthetic submissions.

Evidence: [simulation results](phase-7-evidence/season-simulation.json), [browser presentation](phase-7-evidence/season-presentation.json).

## 6. Security and regression validation

**PASS — 198 unique browser cases across the full suite and final predictor rerun; six existing viewport skips.** The broad run passed 195 cases and found three instances of the same Play-link test selector error. The corrected final predictor run passed all 18 cases, superseding those failures. The final build and browser copies match every changed source/test/migration file byte for byte.

| Check | Result |
| --- | --- |
| Final production build / TypeScript, Node.js 24 | PASS |
| Predictor domain/database | 17 passed |
| Existing football/game/Matchday/Review domains | 77 passed |
| Security boundaries | 51 passed |
| Database security and isolated restore | 335 passed |
| Production-mode smoke | 17 passed |
| Full-season simulation | PASS |
| Final lint | 0 errors; 1 unchanged warning |

Final validation results and source manifest are recorded in [verification.json](phase-7-evidence/verification.json). Tests use fake service credentials, intercepted external requests and isolated databases. No real supporter notification or analytics event is sent.

- Predictor domain/database tests cover scoring, duplicate/stale amendments, deadline boundaries including delayed requests, early starts, postponement/rescheduling, voids, corrections, source permissions, community privacy, RLS/function grants, failure isolation and snapshot restoration.
- Browser tests cover submission/amendment/persistence, Matchday/Play integration, actual synthetic community aggregation, copy/native sharing, signed-cookie forgery, identity separation, CSRF, request bounds, rate limits, kickoff UI, Brisbane/London/New York times, result/statistics presentation and authenticated administrator recovery.
- Existing football database, Guess the Player, Matchday and Review domain suites are retained and rerun. The full isolated regression includes existing feeds, media/audio, ads, push/security boundaries, mobile layouts, game and Review workflows, lint, TypeScript, production build and production-mode smoke checks.
- Six existing viewport-specific popup-animation skips remain intentional. They are the non-applicable viewport variants of three cases, not untested predictor scenarios. The existing unused `hash` lint warning in `tests/matchday/matchday.test.mjs` is unrelated and unchanged.
- Production cookies are Secure, HttpOnly, SameSite=Lax and scoped to `/api/predictor`; authenticated state responses are private/no-store. Raw guest tokens are not stored in the database. Private tables have RLS and no direct browser-role grants; only the existing server service role can execute the public predictor RPC. Points and guest identity are never accepted from client JSON.

## 7. Remaining limitations

- Live provider commercial display, retention and derived game-use permissions remain **NOT VERIFIED** for this new use. Synthetic operation does not grant those rights. Existing working fixtures/results/notifications are preserved.
- Guests are browser identities, not verified people. Clearing cookies can create another identity and may influence community totals. The minimum threshold, request bounds, per-IP and per-guest limits are appropriate for this free local pilot; they do not establish one-person-one-entry. Authenticated accounts and stronger abuse controls are required before competitive public leaderboards.
- Cookie expiry is one year from issue. No cross-device recovery or account linking UI exists. Server records are retained; approve guest-data retention/deletion and privacy wording before live activation. The local snapshot test is not evidence of a hosted Supabase backup.
- Automatic scoring depends on reliable Matchday ingestion and confirmed scores. This phase does not improve provider coverage or replace its adapter. Ambiguous and stale facts pause availability rather than produce guessed points.
- The straightforward reconciliation scans eligible stored fixtures and serializes per-fixture updates. It is suitable for the bounded Leeds pilot tested here; production concurrency, database/function headroom and account usage still need measurement. No high-volume load guarantee is claimed.
- Browser verification uses Chromium desktop/tablet/mobile viewports, including 320px width. Physical iOS/Android native-share sheets, live provider operation and hosted cron execution are not verified by these local tests.
- Only recent history is presented; full history remains in private storage. No public season leaderboard, social API integration, extra-time scoring, betting or commercial reward system is included.

## 8. Production activation requirements — not performed

1. Owner accepts the local build. Obtain separate authorization for release; this phase must remain local.
2. Resolve the existing Phase 5 provider permission, native mapping and request-budget gates, including use of retained scores for this game. Verify Leeds/PL IDs, score periods, result corrections and fixture statuses against permitted real samples. Do not buy access automatically.
3. Check actual migration history and the approved Phase 2D/3/5 recovery baseline. Migration `018_score_predictor.sql` needs the Phase 3 foundation and Phase 5 Matchday tables/RPC. Review and apply only missing approved dependencies in an authorized isolated environment first. It does not alter existing player, Review, advertising or notification records.
4. Verify hosted backup/restore includes the private `football` schema and new guest/prediction tables. Complete retention/privacy decisions. Recheck service-role-only RPC access and administrator identity/revocation in the target environment.
5. Authorize the bounded activation on existing infrastructure: `LEEDSWIRE_MATCHDAY_MODE=provider`, permitted source licence, existing server credentials and **`LEEDSWIRE_PREDICTOR_ENABLED=true`**. Default predictor state is disabled. No new secret or rotation is required. The SQL trigger becomes active when migration 018 is applied, independently of the application flag; apply it only within the authorized activation window.
6. Activate and verify the existing authenticated `/api/cron/matchday` schedule under the agreed provider quota and existing Vercel/Supabase headroom. That Phase 5 route is **not currently scheduled in `vercel.json`**. The predictor is hooked into it; no second scheduler is introduced. Choose cadence from the existing budget, rather than treating the browser's one-minute refresh as a provider polling interval. Validate missed-run recovery and error visibility.
7. Run protected-preview acceptance with permitted data: predictions/amendments, deadline locks, confirmed-result grading, corrections, admin recovery and all existing site/notification checks. Do not manually trigger real notifications. Release only after explicit owner approval and verified rollback readiness.

Rollback preparation: disable the new public predictor flag and restore the prior application release if needed. Retain additive prediction records for recovery. Disabling the application flag alone does not disable the database trigger; if scoring itself must be stopped, an authorized database operator can disable only `predictor_match_changes` on `football.matchday_documents`, then diagnose and reconcile before re-enabling. Do not drop shared football tables or revert unrelated security work. No production rollback operation has been executed.

## 9. Local owner acceptance

- [Score Predictor](http://localhost:3308/play/score-predictor)
- [Play](http://localhost:3308/play)
- [Matchday Centre](http://localhost:3308/matchday) — expand Score Predictor beneath Next fixture
- [Upcoming synthetic match](http://localhost:3308/matchday/900004)
- [Administrator login](http://localhost:3308/admin/login), then [Score Predictor administration](http://localhost:3308/admin/predictor)

Local-only test password: `e2e-admin`. The launcher replaces credentials with isolated test values, disables push and intercepts external services. Run `npm run dev:game -- 3308 --matchday` with Node.js 24 from this worktree if the preview needs restarting. This does not start a production connection.

Suggested acceptance: submit 2–1, reload, amend to 3–1, open the same fixture through Matchday, copy/share the prediction, and inspect personal history. A new private browser context should start with no progress. Community numbers appear only after five separate test-browser identities have submitted. Review the simulation screenshots for settled points and a complete season. Administrator recovery should require a reason/confirmation and leave the same points unchanged.

**Stop for owner acceptance.** The next step is to review this local game and resolve the existing live-data activation gates; no new provider, subscription or unrelated infrastructure phase is required.
