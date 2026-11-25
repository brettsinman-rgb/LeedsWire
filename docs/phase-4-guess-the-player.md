# LeedsWire 2.0 — Phase 4: Guess the Player

**25 November 2026 — Australia/Brisbane. Local owner review.**

## 1. Executive summary

**GO for local owner acceptance testing.** Guess the Player is implemented as a working daily game, with original cards, server-side scoring, personal progress, sharing, automatic scheduling and administration. The implementation starts from approved Phase 3B commit `1a02063` on the isolated `phase-4/guess-the-player` branch.

Open **[the local game](http://localhost:3300/play/guess-the-player)** or **[Play](http://localhost:3300/play)**. The review server uses the real approved player facts, a persistent local PostgreSQL/PGlite database, fake service credentials and intercepted external service traffic. Other site feeds and administrator authentication in this review environment use the existing test fixtures. Production is not connected.

**A$0 additional expenditure. No merge, push, deployment, production migration, paid service, new dependency or football-provider request.** Existing news, media, advertising, fixtures, notification code and Phase 2D protections are preserved. One future cron entry and one additive local migration are prepared, not activated in production.

## 2. Implemented functionality

- `/play` provides the new Play section, initially with this game only. Header navigation and a homepage promotion link to it. Existing navigation destinations and advertising placements remain.
- `/play/guess-the-player` uses an original blue/yellow card, an original SVG mystery shirt graphic, nationality, primary position, separate Leeds spells, league appearances/goals, difficulty and three names. No proprietary card art or player photography.
- One London calendar date maps to one active, immutable challenge revision worldwide. The first submitted choice is scored by PostgreSQL; the browser never decides whether it is correct.
- Correct/incorrect feedback, answer reveal, source links and commercial attribution follow submission. Additional facts use the recorded full name or multiple senior/loan spells when available; no biographical facts are invented.
- Personal played/correct totals, accuracy, current correct-answer streak and longest streak are kept in local storage. A wrong or missed day breaks a streak. A withdrawn challenge is neutral: it contributes neither a win nor a loss and does not interrupt adjacent correct days.
- A countdown uses the server clock and the next Europe/London midnight. An open page reloads the daily challenge at rollover or when returning to the tab.
- Native share and clipboard copy produce an original LeedsWire result with day/number, difficulty, outcome, streak and game link. No player identity or answer is included.
- A signed HttpOnly browser cookie identifies an anonymous participant. A database uniqueness constraint permits one accepted attempt per browser/day, including concurrent requests, reloads and replacements. Clearing only local storage does not unlock a second attempt.
- A reserved sponsorship area appears on desktop and mobile. There is no active game advertiser, sponsor promise or new advertising delivery.

The new game pages reuse the existing header, brand colours and Arial typography. Existing pages retain their own advertising, popups and layouts. The game has no live football API or AI dependency.

## 3. Desktop and mobile screenshots

Screenshots were captured from the working application in the final browser suite. Admin corrections exercised by earlier tests can mean screenshots from different projects show different reviewed revisions; normal supporters share the same active daily revision.

| View | Desktop | Mobile |
|---|---|---|
| Daily game | [Full page](phase-4-evidence/game-desktop.png) | [Full page](phase-4-evidence/game-mobile.png) |
| Answer and share result | [Result](phase-4-evidence/result-desktop.png) | [Result](phase-4-evidence/result-mobile.png) |
| Game management | [Admin](phase-4-evidence/admin-desktop.png) | [Admin](phase-4-evidence/admin-mobile.png) |

Tablet screenshots are also saved in `docs/phase-4-evidence/`. The mobile layout puts the card before the progress panel; controls remain reachable at 320px width. Browser tests cover keyboard submission, focus on the result, semantic labels, 44px answer targets, no horizontal overflow, and unavailable storage/data.

## 4. Easy, medium and hard cards

The same production component renders all three levels from real scheduled records. These images were captured using the private admin schedule as test input; no public future-challenge selector was added.

| Difficulty | Desktop card | Mobile card |
|---|---|---|
| Easy | [Easy](phase-4-evidence/card-easy-desktop.png) | [Easy](phase-4-evidence/card-easy-mobile.png) |
| Medium | [Medium](phase-4-evidence/card-medium-desktop.png) | [Medium](phase-4-evidence/card-medium-mobile.png) |
| Hard | [Hard](phase-4-evidence/card-hard-desktop.png) | [Hard](phase-4-evidence/card-hard-mobile.png) |

Difficulty rotates easy → medium → hard. Selection favours long-serving, post-1950 careers for easy; 80–250 league appearances for medium; and up to 140 for hard. These are preferences, allowing the full pool to rotate without premature repetition. Within a band, a secret-keyed daily ordering selects the player. Incorrect options must share the broad position; matching nationality, specific role and nearby Leeds starting year are preferred. Difficulty remains an initial heuristic to calibrate with supporter feedback.

## 5. Automated generation and administration

The approved 104-player database export remains unchanged. Its source snapshot checksum and field-level verification/licence checks run on the server before scheduling. Incomplete, disputed, synthetic or otherwise ineligible records cannot become answers. Corruption of the pinned release stops generation rather than silently rewriting football facts.

A small private `games` schema holds three tables: schedule state, immutable challenge revisions and anonymous attempts. Each snapshot includes the exact source record, licence conditions, clues, option order and private correct token. There is no new football schema expansion or duplicate editable player catalogue. The existing export is the scheduling catalogue; PostgreSQL is the authority for publication, history and scoring.

The prepared Vercel cron calls `/api/cron/games` once daily at **03:15 UTC**, maintaining seven days including today. Publication uses a generation compare-and-swap and one-active-revision-per-date uniqueness index. Partial runs retain completed days and retry the missing days. Duplicate runs do not duplicate publication. If a date is missing when someone visits, the server repairs the schedule automatically. A deliberately disabled day stays disabled.

The private `/admin/games` view uses the existing administrator session checks and includes today's/upcoming challenges, private answers, 104 eligible / 99 excluded records, generation time/status/errors, and anonymous participation totals for the last 30 days. An owner can disable or replace a current/upcoming challenge with a reason. Replacement inserts a new revision; previous attempts retain their original question, answer and outcome, are marked withdrawn for scoring, and cannot be replayed for an improved daily score. No history is overwritten. The audit retains the actor and correction reason.

Routine scheduling needs no owner content creation. Database outages or exhausted/invalid data fail closed and expose a retry/status message. No additional workflow service, supporter login or leaderboard is implemented. The participant-hash boundary can later derive identity from an authenticated user without trusting a client-provided score.

## 6. Simulation results

**PASS — 400 consecutive days generated.**

- First 100 challenges: **100 different correct players**.
- First 104 challenges: **all 104 players used once**.
- Shortest subsequent repeat gap: **91 days**, satisfying the previous-90-day exclusion rule.
- Difficulty counts: **134 easy, 133 medium, 133 hard**.
- Correct option positions: **138 first, 128 second, 134 third**.
- Every question had three distinct names, plausible position-based alternatives and one matching clue set. No generation failures.

[Full simulation evidence and first 100 results](phase-4-evidence/simulation.json).

A separate **100-day PostgreSQL simulation** published 100 active dates, retried all 100, produced zero duplicate publications and preserved every snapshot. It also retained an intentionally withdrawn revision and earlier attempts. An interrupted job was injected, recovered and checked for duplicates. Concurrent submissions and concurrent schedule runs were exercised. A local compressed database reload restored 101 challenge revisions and the original attempt records.

[Database simulation](phase-4-evidence/database-simulation.json) · [Recovery/storage evidence](phase-4-evidence/storage-estimate.json).

## 7. Security and validation results

| Check | Result |
|---|---|
| Initial API response is an explicit allowlist: clues, opaque identifiers and three choices | **PASS** — no answer marker, player ID, source record, source hash or future schedule |
| Browser bundles exclude the real catalogue | **PASS** — 20 browser JS chunks checked; no full player records or catalogue hash |
| Production server traces include required private source files | **PASS** — all four game service routes |
| Challenge IDs and option tokens | **PASS** — secret-keyed, not enumerable unkeyed hashes of public player identities |
| Authoritative score / duplicate submission | **PASS** — SQL validates the option and records the first choice atomically |
| Current day / stale revision | **PASS** — server London date and active revision decide acceptance; stale forms cannot create an attempt |
| Anonymous identity cookie | **PASS** — signed, HttpOnly, SameSite=Lax, Secure in production mode |
| Public endpoint protection | **PASS** — existing hashed rate-limit infrastructure, same-origin JSON submission, 1KB request limit, bounded RPC timeout |
| Admin and cron authorisation | **PASS** — existing session/MFA boundary and cron secret; no public management access |
| Database permissions | **PASS locally** — all three tables RLS-enabled; anon/authenticated denied schema/table access and RPC execution; service-only RPC |
| Existing security/recovery tests | **PASS** — 51 security checks, 335 database/recovery checks and separate six-test identity/MFA suite |
| Real facts and licensing | **PASS** — unchanged Phase 3B source data; attribution and CC BY-SA conditions preserved |

[Bundle boundary audit](phase-4-evidence/build-boundary.json) · [Production-mode scoring/cookie check](phase-4-evidence/production-game-smoke.json).

Limits are 120 game requests per IP/minute and 12 answer submissions per anonymous browser/minute. This is ordinary abuse protection, not protection against a distributed bot network. No raw IP address, name or email is stored in the game tables. Attempt hashes/rows are retained for 30 calendar days and pruned when the scheduler records status; challenge history remains. Local personal history is bounded to 5,000 receipts.

The server secret used for signing and scheduling is derived through HMAC from the existing service-role secret, with game-specific message prefixes. It is never given to the browser. Future rotation of that credential invalidates anonymous cookies and changes future selection order; already published snapshots remain immutable. A rotation handover should account for that reset.

## 8. Browser and regression results

- **Production build and TypeScript: PASS**, Node.js 24.22.3 / existing Next.js 16.4.5 lockfile.
- **Lint: PASS.**
- **Game logic/database suite: 12 passing tests**, including the 400-day rules simulation, 100-day persisted schedule/retries, DST, streaks, invalid facts, job failures, simultaneous submissions, withdrawal, permissions and archive recovery.
- **Existing football suite: 35 passing tests.**
- **Complete browser suite: 108 passed**, including 24 new game scenarios across desktop/tablet/mobile; six existing viewport-specific skips across the popup tests. No new skips.
- **Existing production smoke: 16 checks passed** for public pages, image optimisation, analytics creation/intercepted requests and PWA behaviour.
- **Additional built-game smoke: PASS** for real local SQL scoring, secure cookies, replay prevention, reload recovery and no initial answer disclosure.
- **Separate Phase 2D identity suite: 6 passed.**
- Desktop, tablet and mobile layouts, 320px reflow, correct/incorrect answers, keyboard result focus, sharing, unavailable storage/data, London rollover and safe admin replacement were exercised.

The first expanded regression run correctly hit the existing owner-account login limit because tests repeatedly signed in. Tests now reuse a normally authenticated session; application limits were not weakened. Earlier implementation issues found by tests were corrected before the final passes. No unresolved regression remains.

Native share/clipboard integration was tested with controlled browser API substitutes; actual messaging-app delivery and physical-device Safari were not verified. The checks are not a formal full WCAG certification or a production load test.

## 9. Known limitations

1. Guest participation is per browser. Clearing cookies, private browsing, another browser/device or forged local progress can circumvent personal-history continuity. Server validation prevents changing an existing browser/day attempt, but this is not a verified-person competition or fraud-resistant leaderboard. The UI explains the storage limits.
2. The 104 facts are **source-checked** under the approved Phase 3B standard, not independently audited from match sheets. Current squad records remain excluded. This phase performs no new research and does not resolve prior source conflicts.
3. Difficulty uses practical initial heuristics; supporter testing should refine the feel. Unseen-player priority and the repeat exclusion take precedence over appearance-band preferences.
4. Corrections can produce a new official revision for unplayed browsers. Earlier players retain their withdrawn result and cannot score again that day. Historical days cannot be edited through this first admin interface.
5. The signed cookie lasts up to one year; server attempts retain 30 days. Personal long-term totals remain local. There are no accounts, cross-device sync, global scores or browser-storage recovery service.
6. Hosted Supabase configuration, actual production cron execution, live MFA, production usage/capacity and physical-device native sharing require the later authorised release checks. No hosted endpoint or database was modified to perform this assessment.
7. The local owner-review server uses fixture services for the rest of the site and local administrator login. It must not be treated as proof of live provider/account connectivity.

## 10. Estimated ongoing operating costs

**New subscriptions/APIs/AI services: A$0. Additional expenditure during Phase 4: A$0.** The game makes zero football-provider requests and uses no AI at runtime.

The proposed deployment reuses existing Vercel Pro and Supabase. Vercel includes cron scheduling but charges its invocations under normal function usage; this implementation adds roughly 30 cron invocations/month. [Vercel cron usage/pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing). Supabase capacity and egress must be considered within the account's actual existing allowance. [Supabase usage guidance](https://supabase.com/docs/guides/platform/manage-your-usage).

Planning estimate, not a bill: a normal first visit plus one submission uses two game HTTP requests and approximately five small database RPCs, including rate limits; reloads/tab returns add reads. At 1,000 completed plays/day this is roughly 60,000 game HTTP requests and 150,000 RPCs/month, plus static assets, return visits and a small daily scheduling workload.

The local PostgreSQL sizing sample added approximately **336 bytes per attempt including indexes**. Thirty days at 1,000 plays/day is about **10 MB** of incremental attempt storage before operational headroom; allow roughly 10–20 MB for this estimate, plus a few MB/year of immutable challenge snapshots. Hosted PostgreSQL overhead may differ. [Sizing evidence](phase-4-evidence/storage-estimate.json).

**Estimated incremental cash cost: A$0 if existing included compute/storage/traffic headroom covers usage.** This is conditional, not a guarantee at unlimited traffic. Actual remaining plan allowances, Supabase plan/charges and any usage overage are **NOT VERIFIED**. No upgrade, subscription or spend setting was enabled. Confirm headroom before deployment; return to the owner before any expenditure.

## 11. Production deployment requirements — not performed

1. Obtain owner acceptance and separate explicit release approval. Retain the Phase 2D recovery baseline and approved source history. Do not merge, push or deploy as part of this phase.
2. Verify the actual hosted schema and Phase 2D security/MFA release status against its existing runbook. Do not assume locally approved migrations have been deployed. Preserve existing tables, ads, settings, fixture adapters and notification schedules.
3. Back up and verify recovery coverage for the private game schema before activation. The older application-only export does not automatically include new private `games` tables. Use an existing, approved backup route; no paid backup service is required by this implementation. Local archive recovery is tested, hosted recovery is not.
4. Review and apply only the necessary, approved migrations in order, including additive `015_daily_player_game.sql`. It creates three private tables and one service-only RPC and does not change existing application tables. No blind migration push or historical replay. The inherited local harness exercises 001–015; hosted prerequisites must be checked explicitly.
5. Keep the existing server-only Supabase URL/service-role and cron-secret configuration. **Never deploy `LEEDSWIRE_GAME_STORE=local`, `LEEDSWIRE_ISOLATED_TEST=1`, fixture credentials or the local review password.** Default hosted storage uses the existing Supabase RPC transport. No new secret or credential rotation is required.
6. Verify the server bundle includes the pinned `players.json` and `source-checks.json`; the build tracing check already passes locally. The existing PGlite package is used for local review/testing; hosted requests use Supabase. No dependency versions changed.
7. In an authorised cost-neutral preview, exercise hosted grants, rate limits, cookies, server scoring, owner administration and a first schedule generation. Use a designated test browser, never real supporter notifications. Establish the intended first official date before seeding production: the initial schedule sets the launch epoch to that London day and keeps it stable.
8. Review the single added `03:15 UTC` game cron alongside the unchanged notification crons. Prepopulate the seven-day window before promotion and confirm duplicate invocations are harmless. The scheduler is implemented and tested, but is not active on production now.
9. On authorised release, verify homepage promotion, navigation, news/media/audio, ads/admin, fixtures, SEO, analytics and natural notification infrastructure. Test the game at a London day boundary, check normal errors and monitor existing usage limits. Keep any test result separate from genuine supporter participation.

For rollback, stop the new game scheduler and return to the previously approved application release through the existing owner-controlled workflow. Preserve the private game tables and immutable results; do not drop evidence, reverse Phase 2D protections or restore an old database merely to remove the game UI. A single incorrect challenge can be disabled in administration without a deployment; a reviewed replacement preserves earlier attempts.

## 12. Owner acceptance testing

The local review server is available at **http://localhost:3300/play/guess-the-player**. To restart it from this checkout, use Node.js 24 and:

```sh
npm run dev:game
```

This command binds only to the local machine, supplies fixture credentials and blocks outbound service connections. It preserves its local game database under `/tmp/leedswire-game-review-*`. The game facts are real; the surrounding external service responses are test fixtures.

Suggested owner checks:

1. Open the homepage and Play link, then today's card on desktop and mobile. Assess the original design, readability and whether the clues/choices feel engaging.
2. Select a name. Check feedback, source links and the extra fact where present. Reload: the first answer must remain locked.
3. Copy/share the result. Confirm branding, date/difficulty and streak are included, with no player's name. Try a new private browser to evaluate an incorrect result independently.
4. Open `/admin/login` with the **local test password `e2e-admin`**, then follow Game management. This is a fixture password only; do not enter production credentials into the review environment.
5. Review the seven-day schedule, eligible/excluded records and generation status. Disable today's challenge with a reason, then replace it. An already-played browser should retain a withdrawn result; a new browser should receive the replacement. Recovering the schedule must not resurrect a deliberately disabled revision.
6. Review the screenshots, simulation and security evidence. No additional game, account system or commercial integration starts until separately authorised.

**Ready for owner review; production release remains unapproved and unperformed.**
