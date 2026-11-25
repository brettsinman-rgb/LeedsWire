# Phase 5 — Matchday Centre

25 November 2026 · Local acceptance candidate · Branch `phase-5/matchday-centre` · Approved baseline `4da7cc5`

**Ready for local owner acceptance testing. Real-data production activation is not yet approved or verified.** The new Matchday Centre and structured-summary pipeline work with clearly labelled synthetic fixtures. No production deployment, database modification, merge, push, credential change, paid service or authenticated football-provider request occurred in this phase.

## 1. Implemented functionality

- `/matchday`: compact next-fixture and latest-result panels, opposition, competition, venue, Leeds home/away, device-local kickoff, countdown, upcoming fixtures, previous results and validated standings.
- `/matchday/[id]`: scores, scorers and stoppage time, substitutions, cards, confirmed starting XIs, possession, shots, shots on target, corners and supported additional statistics with comparison bars.
- Explicit treatment of missing fields, postponed/abandoned/suspended/cancelled matches, unconfirmed finals, delayed updates, corrections, extra time and separate penalty shootouts. Unsupported statistics remain absent rather than becoming zero. Partial starting XIs are withheld.
- The original LeedsWire icon is used without modification. A compact homepage link provides entry; existing branding, advertising, header and Guess the Player remain intact.
- Visible pages refresh stored information every 60 seconds, with a local one-second countdown. Page views do not call the provider. The public API uses a short cache.
- Deterministic structured summaries, private administrator monitoring and a protected cron handler. No scriptwriter, presenter assets, video generation, voting, predictor or sponsor features were added. A nullable video association reserves the future match-to-review link.

## 2. Screenshots

[Desktop/mobile/tablet gallery](phase-5-evidence/index.html).

| View | Desktop | Mobile |
| --- | --- | --- |
| Matchday Centre | [Screenshot](phase-5-evidence/matchday-desktop.png) | [Screenshot](phase-5-evidence/matchday-mobile.png) |
| Individual match | [Screenshot](phase-5-evidence/detail-desktop.png) | [Screenshot](phase-5-evidence/detail-mobile.png) |
| Extra time, penalties and unavailable data | [Screenshot](phase-5-evidence/edge-states-desktop.png) | [Screenshot](phase-5-evidence/edge-states-mobile.png) |

All screenshots carry the synthetic-data notice. They demonstrate interface behaviour, not current Leeds results. Browser coverage uses Chromium desktop and device emulation; physical-device and Safari testing have not been performed.

## 3. Local preview

**http://localhost:3303/matchday**

Example detail: **http://localhost:3303/matchday/900001**. The preserved game is at **http://localhost:3303/play/guess-the-player**.

Restart from `leedswire-phase5` if needed:

```sh
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3303 --matchday
```

This launcher uses explicit fake credentials, blocked outbound application requests and separate local PostgreSQL-compatible stores. Matchday test fixtures and real verified game records remain separate. The original Phase 4C worktree is preserved. The local demo is seeded once; it does not pretend to receive live results or continually advance its fixture dates.

## 4. Football data coverage and limitations

The existing integration is **Footballdata.io**, not football-data.org. [Phase 3B account evidence](phase-3b-evidence/provider-capabilities.json) established access to match details, starting XIs, events, substitutions, statistics, season squads and player-season statistics. That evidence also identified duplicate penalty markers, unused substitutes labelled as substitution events, missing normalized minutes and season rosters that do not establish current registration.

The existing notification integration and club-site fixture popup are preserved. The latter already uses cached official-club HTML; it has not been replaced with a new API feed.

| Information | Local implementation | Real-account status for this new pipeline |
| --- | --- | --- |
| Fixtures, scores, status, teams and season IDs | Existing Phase 3 normalization reused | Basic fields previously established |
| Goals/cards/substitutions | Confirmed actor, side and time required; penalties deduplicated; overturned/shootout events separated | Endpoint access previously verified; new detailed field mapping still requires authorized validation |
| Starting XIs | Eleven unique confirmed starters per side; shared identities rejected | Available in Phase 3B samples; production mapping pending |
| Possession, shots/on-target, corners, xG, fouls, offsides, cards | Numeric allowlist; coherence checks; missing values omitted | Availability varies by match; native response mapping pending |
| Venue, score period, completion time, competitive status | Explicit values only; unknowns remain unknown | Not established for every competition/status |
| Standings | Complete official snapshot, coherent records, fresh within 48 hours and explicit season required | Current-account table coverage and native fields NOT VERIFIED |
| Squads/player statistics | No additional ingestion or UI | Prior access confirmed; not required for this phase |

**Critical limitation:** the extended adapter consumes a strict, tested mapped contract. Public [API documentation](https://footballdata.io/documentation/) lists endpoints but does not establish every detailed payload field or completeness guarantee; the [official SDK](https://github.com/voroxi/footballdata-js) does not provide a complete typed match schema. This phase has not silently assumed that synthetic fixture fields match native API responses. Authorized sample validation and the smallest necessary native-field mapping are required before enabling provider mode. Unknown completeness, competitive status or score scope prevents a ready review summary.

Discovery supports up to three 100-row pages, at most 20 new fixtures per batch, and resumes partial discovery. Larger lists fail visibly rather than silently truncating. Existing detailed records are not overwritten by sparse fixture lists. The public response exposes the latest 100 stored fixtures; older records remain in the Phase 3 database. A historical browsing interface is outside this phase.

## 5. Automation and reliability

The local candidate migration `016_matchday_centre.sql` reuses Phase 3 clubs, competitions, seasons, players, fixtures, results, events, lineups, statistics, standings, provenance, corrections, leases and request budgets. It adds two supporting tables: the normalized display/summary document and a short-lived shared request cache. Existing fixture identities are reused. These additions are private, with RLS and a service-only RPC; no public database write access is added.

| Process | Implemented behaviour |
| --- | --- |
| Discovery | Daily schedule/table sweep; partial discovery resumes after five minutes |
| Distant fixtures | Weekly beyond seven days; daily beyond 48 hours; six-hourly nearer kickoff |
| Near kickoff / active match | Fifteen-minute target checks; this is not a real-time score service |
| Final confirmation | Separate identical observations at least five minutes apart; changed facts reset confirmation |
| Recent/archived corrections | Hourly in the first six hours, twelve-hourly through 48 hours, then approximately monthly |
| Missing/provider failure | Safe partial data, recorded errors, fifteen-minute job retry; no invented replacement facts |
| Work limits | Two detail bundles, ten logical calls maximum per batch; no new provider call after 85 seconds; bounded eight-second upstream timeouts |
| HTTP retries | At most two attempts for selected transient failures; no repeated 429 loop |
| Duplicates/concurrency | Database job leases, stable fixture IDs, content hashes, transactional replacement and summary hash checks |
| Shared requests | Canonical-path cache and concurrent-request claims, activated only with provider mode; retries reserve actual requests |
| Account protection | Verified window/allocation required; background calls cannot use the notification reserve; exhaustion/expiry stops requests |
| Monitoring | Last-success/error/run records and `/api/admin/matchday`; public freshness/under-review labels |
| Summary gate | Confirmed competitive final, reconciled complete goals, known score scope and no critical conflict; shootout outcome handled separately |

The cron route is implemented but **not added to the deployed schedule**. Proposed future schedule: `/api/cron/matchday` every five minutes, with the internal due gates above. Existing crons are unchanged. A five-minute cron does not mean five-minute upstream freshness: Matchday targets fifteen-minute checks during play, and public caching/polling can add roughly two minutes. Backlogs and failures can increase delay.

**Tests: 16 Matchday domain/database/worker tests PASS.** Coverage includes win/draw/loss, key substitutes, stoppage time, penalty duplicates, missing/conflicting data, partial XIs, postponement/abandonment, extra time/shootouts, stale tables, source withdrawal, SQL access restrictions, duplicate/correction history, final confirmation, leases, failures, pagination, elapsed batches, shared quota/cache reservations, existing-fixture reuse and low-frequency polling. Browser tests additionally exercise automatic refresh and HTTP failures. Provider retry logic has been reviewed; it has not been tested against the live service.

The existing Phase 3 quota window deliberately does not reset itself. Before unattended production operation across monthly boundaries, the owner must approve the documented reset boundary and a reliable reconciliation/reset process. Until then it fails closed at expiry. No new monthly allowance is fabricated.

## 6. Three structured post-match examples

**All three are invented test matches. None describes a real Leeds result or player performance.** Full JSON was generated through the same normalization, SQL persistence, separate confirmation and summary code used by the worker. Reproduce offline with `node scripts/matchday/demo.mjs`.

| Test outcome | Example | Evidence-supported content |
| --- | --- | --- |
| Win | [Leeds 2–1 Northbridge Athletic](phase-5-evidence/summary-win.json) | Riley Demo 1001, 23′; opponent penalty, 61′; Blake Example 1001, 90+2′. Blake entered at 68′, making this an evidenced key substitution. Possession 58–42%, shots 14–9, on target 6–3, corners 7–4, xG 1.84–0.95. |
| Draw | [Riverside Rovers 1–1 Leeds](phase-5-evidence/summary-draw.json) | Home goal 12′, Leeds equaliser 45+1′, opponent red card 79′. No unsupported claim that the dismissal changed the result. |
| Loss | [Leeds 0–2 Westhaven City](phase-5-evidence/summary-loss.json) | Opponent goals 34′ and 76′. Leeds possession 49%, six shots on target and xG 0.62 do not become invented tactical or player-quality conclusions. |

Each JSON contains opposition/competition, score scope, outcome, goals, significant incidents, substitutions, measurable scorer performances, available statistics, factual talking points and limitations. The synthetic table supplies a labelled third-place/20-point snapshot. It does **not** establish movement caused by any example match, promotion, relegation or qualification. Genuine league implications require relevant before/after evidence; no inference is made from an unrelated table.

## 7. Provider usage and operating cost

- **Additional expenditure in Phase 5: A$0.** No dependency, provider, subscription or paid AI service was added. No Vercel deployment or hosted ingestion was run.
- **Authenticated football API requests in Phase 5: 0.** Public documentation research does not use the account key.
- Last account evidence is Phase 3B: Free, 2,000 requests/month, 114 used and 1,886 remaining at that observation. Current remaining allowance and actual invoices are **NOT VERIFIED**, not assumed unchanged.
- Existing Vercel Pro is owner-confirmed. Current Vercel, Supabase, domain and other operating charges remain **NOT VERIFIED** where invoices are unavailable.

Illustrative steady-state planning, not a measured forecast: 60 daily schedule/table calls, about 172 weekly checks for 40 distant fixtures, approximately 30 nearer-fixture checks, and eight matches × roughly 80 pre-match/live/final checks gives about **900 additional monthly calls**, before historical refresh, bootstrap, extra pages and retries. An archive of 100 completed matches checked once monthly adds up to 300. Existing full-time notifications previously budgeted approximately 264–528 monthly calls for four to eight matches; diagnostics and other consumers also count. Cache reuse may reduce overlaps, but is not assumed in this estimate.

A 2,000-request allowance could accommodate a modest workload, but **headroom is not yet verified**. Allocation must include existing consumers and a notification reserve. If it does not fit, reduce optional refresh/backfill within the existing allowance; no upgrade is authorized. The five-minute cron would invoke about 8,640 times per 30-day month, mostly checking due work without a provider request. Vercel/Supabase usage headroom and database growth must be measured before activation; zero additional production charges cannot yet be guaranteed.

## 8. Regression results

| Check | Result |
| --- | --- |
| Final isolated production build / TypeScript | PASS, Node.js 24.22.3, existing dependency lockfile |
| ESLint and advertising asset validation | PASS |
| Existing unit and service regressions | PASS |
| Security boundaries | 51 checks PASS |
| Database security and snapshot recovery | 335 checks PASS |
| Production smoke, fake external services | 16 checks PASS |
| Existing website / Guess the Player browser cases | 111 PASS; six existing viewport-specific popup-animation skips |
| Matchday browser cases | 12 PASS across desktop, tablet and mobile in the final targeted run |
| Game engine / database tests | 12 PASS |
| Phase 3 football database / player-data tests | 35 PASS |
| Matchday domain / database / worker tests | 16 PASS |
| Local preview centre, detail, API and game | HTTP 200; six synthetic matches and six-team test table |
| Approved Phase 4C worktree | Clean at `4da7cc5` |

Combined browser coverage is **123 unique passing cases**, plus six intentional viewport skips. The full run recorded 120 passes and three Matchday locator failures; the corrected final Matchday run passed all 12, superseding those three failures. The final production build also includes the later low-frequency fixture cadence, explicit stoppage-time preservation and result-chronology validation; these have passing domain/database assertions. Changed source files match the final isolated build copy byte for byte. Supabase-identity browser cases are a separate opt-in suite and were not rerun in this phase; current suite coverage exercises the existing isolated legacy administrator flow.

Evidence: [verification manifest](phase-5-evidence/verification.json), [final lint](phase-5-evidence/lint.log), [full regression log](phase-5-evidence/regression.log), [final Matchday browser run](phase-5-evidence/matchday-browser.log), [final build](phase-5-evidence/build.log), [Matchday tests](phase-5-evidence/matchday-tests.log), [game tests](phase-5-evidence/game-tests.log), [football tests](phase-5-evidence/football-tests.log).

The tests use isolated fake services and local databases. No real supporter notification, analytics event or administrative production write was sent. Guess the Player's 104 verified records, card treatments, official icon, visible date format, answer states, scoring and automation are unchanged. Existing migrations, notification implementation, advertising assets and deployment schedules remain intact. The provider fetch wrapper's default behaviour is unchanged; shared caching is opt-in and must receive a separate activation check.

The initial checks found and resolved a boolean/null readiness issue, test alert selection, and a first-load freshness timestamp that briefly hid the seeded table. These are not known outstanding regressions.

## 9. Commercial data permissions

**NOT VERIFIED for new commercial Matchday display, permanent historical storage and derived review-video use.** Existing endpoint access is not a grant of these rights. The provider's [terms](https://footballdata.io/terms) make commercial use plan-dependent and distinguish caching from long-term storage and redistribution. The required permission scope must cover the intended ad-supported interface, retained results/events/statistics, and derived review content.

No approved provider licence is seeded by this migration. Provider mode requires an explicit non-expired permitted database licence with retention and commercial-display approval. New local evidence uses invented fixtures only; it is not a licensed export of provider match facts. Prior historical-player permissions are preserved separately.

## 10. Production requirements — not performed

1. Owner accepts the local interface and examples. Keep this branch local pending explicit release authorization.
2. Resolve commercial display, retention and derived-review permission in writing or other sufficient documented terms for the existing account. Record scope, evidence and expiry; do not upgrade automatically.
3. Authorize a small bounded set of read-only native samples. Validate/complete detailed event, XI, stat, pagination, competitive status, score-period and completion-time mappings; confirm standings availability. Missing fields must retain the current safe behaviour. Run contract tests with appropriately permitted redacted fixtures.
4. Reconcile the actual account window and usage with existing notifications. Approve allocation, reserve, reset handling and polling cadence. Validate existing Vercel/Supabase headroom at A$0 additional spend.
5. Review prerequisite local Phase 2D/3/4 migrations and recovery reports against the actual deployed schema. Apply only the approved missing migrations in a controlled release; `016` depends on the Phase 3 foundation/ingestion schema. This checkout's local test database applies through `016`; production migration history has not been changed or inferred.
6. Take and verify the existing recovery baseline. Test migrations/RLS, provider mapping, notification behaviour and shared-request accounting in an authorized isolated preview first. Keep the original working production deployment available.
7. Only after explicit authorization, configure `LEEDSWIRE_MATCHDAY_MODE=provider`, approved source licence and budget, and the existing authenticated cron workflow. Reuse server-side credentials; never expose them to the browser. No secret rotation is required by this code.
8. Verify centre/detail pages, actual data against the provider, mobile layouts, advertising, game, existing feeds/audio, scheduled notification health without manually broadcasting, stale/error monitoring and account use.

Rollback preparation: disable the newly approved Matchday cron and provider mode, then restore the pre-Phase-5 application release if necessary. The opt-in provider wrapper returns to its prior path when mode is disabled. Retain the additive football tables for investigation; do not drop shared Phase 3 data as an application rollback. Use the existing tested backup procedure if database recovery is genuinely required. None of these production steps has been executed.

## 11. Phase 6 readiness

**GO for owner acceptance and offline development of The LeedsWire Review against the versioned summary contract. NOT READY for unattended commercial publication using live provider facts.** The local win/draw/loss examples establish deterministic facts and measurable talking points; the next phase can consume these without per-match AI research.

After acceptance, the smallest next step is the review script layer with strict grounding in `readyForReview` summaries and the requested Australian presenter tone, retaining manual Higgsfield video production. Resolve the existing-data permission and native-mapping gates before enabling live use. No additional subscription, football provider or infrastructure project is recommended now.
