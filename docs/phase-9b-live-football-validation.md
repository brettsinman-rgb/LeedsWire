# Phase 9B — Live football data validation

26 November 2026, Australia/Brisbane. **Local validation complete; proceed to hosted security/recovery preparation after owner review. Production activation remains gated.** No design changes beyond requested provider attribution. No hosted writes, sends, subscriptions, merge, push or deployment. A$0 spent.

This closes the native-mapping and standings uncertainties in [Phase 9](phase-9-launch-readiness.md); it does not repeat or replace the security/recovery assessment. The frozen Phase 9 commits, recovery refs and bundles remain intact.

## Verified results

| Check | Result |
|---|---|
| Account / request cap | **PASS:** Free, 2,000 monthly. **19 additional requests of 30**, all HTTP 200, counted before sending; no retries. Final metadata: 132 used / 1,868 remaining; usage body: 133 / 1,867. Use the conservative **133 used / 1,867 remaining**. Reset timestamp absent. |
| Leeds / season identity | **PASS:** team 193, Premier League 15, 2026/27 season 103535. Current season selected by year; multiple seasons carry `is_current`, so that flag is insufficient. |
| Fixtures / results | **PASS within returned coverage:** 30 records, 11 completed and 19 scheduled. All 11 results reconcile with Leeds’ table totals. This is **not a full 38-match schedule**; coverage ends 20 March 2027. |
| Goalscorers / lineups / stats | **PASS for three sampled completed matches:** goals reconcile to scores, 11 unique starters per side, 10 actual substitutions per match, nine usable statistical pairs. Repeated detail responses more than five minutes later were unchanged. Events were fetched once; their independent second observation is not claimed. |
| Standings | **PASS:** coherent 20-team table; ranks/identities, W/D/L, points, total goals and wins/losses reconcile. Leeds: 7th, P11 W4 D5 L2, GF14 GA9, 17 points. This is a provider snapshot, not independent certification. No source-update timestamp is supplied. |
| Next fixture / Predictor | **PASS:** Leeds–Coventry, 28 November 15:00 UTC, uniquely matches the existing club feed. Local real-fixture submission/amendment and simulated kickoff-boundary rejection pass. Three real results automatically reach the SQL `scored` state after stable confirmation; their 3/1/0 calculations pass. Existing correction/idempotence tests pass. |
| Notifications | **PASS locally:** existing full-time matching, adapters, duplicate protection and delivery regressions pass with mocked sends. Fixture hashes, notification transport, polling window and existing cron definitions are preserved. **Live delivery NOT VERIFIED**; none was triggered. |

Sample results returned by the existing account: Chelsea 1–4 Leeds (21 November), Leeds 1–0 Tottenham (7 November), Leeds 0–0 Crystal Palace (20 September). Chelsea scorers reconcile to Emegha 25′, Okafor 28′/58′, Calvert-Lewin penalty 53′ and Aaronson 90+1′; Tottenham’s match has Okafor 79′. Sample statistics include possession, shots, shots on target, corners, xG, fouls, offsides and yellow/red cards. Chelsea–Leeds has possession 57–43, shots 14–21 and xG 1.41–2.23.

## Mapping and fixture disagreements

The new adapter translates native responses into the existing strict contract. Epoch seconds establish UTC; naive date strings must agree. It handles metadata pagination, canonical player IDs, nested statistics/XIs, stoppage time, penalty-marker duplication and outgoing/incoming substitutions. Unused bench entries with `-1` are discarded. Scheduled 0–0 placeholders and negative/missing statistics never become published facts. Unknown own-goal attribution is withheld. No artificial finish/update times, table movement, form or tactical claims are inferred.

The shared club-name matcher supports verified display variants, including Coventry/Coventry City **only for provider team 209**, AFC Bournemouth and Brighton’s ampersand. It retains unique team/competition/exact-kickoff matching; no fuzzy match or timing tolerance was added.

Five future kickoff disagreements are verified against the **existing** [Leeds club fixture feed](https://www.leedsunited.com/en/matches/mens/fixtures). The Man City discrepancy persisted on a separate detail request. These records retain their identities but have unknown kickoff precision and **cannot accept predictions**. All five rejection checks pass; 14 other upcoming fixtures agree exactly.

| Fixture | Provider UTC | Club feed UTC |
|---|---|---|
| Manchester City–Leeds | 2 Dec 2026, 20:00 | 2 Dec, 19:30 |
| Aston Villa–Leeds | 26 Dec 2026, 15:00 | 26 Dec, 12:30 |
| Tottenham–Leeds | 16 Jan 2027, 15:00 | 17 Jan, 16:30 |
| Leeds–Chelsea | 23 Jan 2027, 15:00 | 25 Jan, 20:00 |
| Coventry–Leeds | 30 Jan 2027, 15:00 | 31 Jan, 14:00 |

These are **fixture-specific technical blockers**, not a reason to stop unrelated launch preparation. No date is guessed or silently overwritten. Disputed fixtures recheck daily and can become eligible when the feeds agree. The existing full-time monitor already requires matching times and may withhold a notification if its inputs still disagree at match time; this validation has not created or concealed that limitation.

## Caching, scheduling and request forecast

Prepared locally: `/api/cron/matchday` every five minutes in `vercel.json`. **Not deployed or active.** Internal leases/due times mean approximately 8,640 scheduler invocations per 30 days are not 8,640 provider requests. Public refreshes read stored data. Existing canonical-path cache lasts 120 seconds; concurrent claims deduplicate requests. Failures/retries consume quota. The existing club feed remains cached for six hours.

Daily discovery uses three calls: seasons, scoped matches, standings. Far-future details check weekly, then daily within seven days and six-hourly within 48 hours; within six hours/live, every 15 minutes. Stable final results require a later confirmation; corrections taper to hourly, 12-hourly, then monthly. Detailed responses already contain all nine sampled statistics: the adapter reuses them, saving one call per detail/event bundle. The unnecessary daily fallback re-fetch of old results was removed. A worker handles at most two detail bundles and ten logical requests; the existing transport permits at most one retry per request.

Conservative 30-day planning model (not a guaranteed ceiling):

| Requests | Five matches, as currently scheduled in next 30 days | Busy eight-match scenario |
|---|---:|---:|
| Daily discovery | 90 | 90 |
| Weekly checks: all 19 future fixtures × five | 95 | 95 |
| Five disputed fixtures checked daily (deliberately overlaps above) | 150 | 150 |
| Pre-match/live/confirmation/correction allowance: 75 per match | 375 | 600 |
| Monthly archive checks: 11 completed × two | 22 | 22 |
| Existing notification monitor: up to 66 per match | 330 | 528 |
| Subtotal | 1,062 | 1,485 |
| With 20% retry/variation headroom, rounded up | **1,275** | **1,782** |

The 75-call allowance includes five daily + eight six-hourly + 24 quarter-hourly pre-match checks, ten two-call live bundles, two two-call final confirmations and fourteen correction calls. Extra 70-call initial hydration allowance and this phase’s 19 calls bring illustrative first-month totals to **1,364 / 1,871**. This assumes the current 30-match scope and embedded statistics; growing history, missing embedded stats, postponements, repeated errors or other account consumers require recalculation. No upgrade is indicated by this model.

Before activation, reconcile the real account window and all consumers. Set a verified budget with a notification reserve sized to remaining fixtures (planning basis: 66 calls per remaining match plus 100 contingency). The reserve reduces the **shared** threshold at which background requests stop; it is not an extra allocation. Busy/error-heavy months may pause optional updates earlier. The existing budget expires and **does not auto-renew**; expiry also blocks shared notification calls. Assign the owner a reset/reconciliation before each confirmed boundary. The API reports “monthly” but no reset date, so do not invent one. Vercel/Supabase invocation headroom still needs hosted confirmation before activation; no additional spending is authorised.

## Evidence and release requirements

- **PASS:** 42 Matchday/Predictor tests, including eight new native-field cases; compiled full-time and adapter regressions; Node 24 isolated production build/TypeScript. **18 browser cases passed** across desktop/tablet/mobile, including provider attribution and Up Next flows. Targeted lint passes with no warnings. [Check index](phase-9b-evidence/checks.json), [build log](phase-9b-evidence/build.log), [domain log](phase-9b-evidence/domain-tests.log), [browser log](phase-9b-evidence/browser-tests.log), [request ledger](phase-9b-evidence/request-ledger.json).
- [Offline real-capture validation](phase-9b-evidence/local-validation.json) uses migrations 001–018 in a disposable local database. Its test-only model of granted permission is **not licence evidence**, cannot alter hosted records and is not a production seed. Private raw captures/credentials remain outside Git; repeatable contract fixtures are explicitly fictional.
- Linked **Footballdata.io** attribution now appears on provider-mode Matchday overview/details, Review, homepage Review and Predictor. Existing synthetic previews retain their labels. Endpoint reference: [provider documentation](https://footballdata.io/documentation/). Attribution does not establish commercial rights.

Outstanding release requirements: account-specific commercial display/derived-review/predictor permissions and long-term retention; exact allowance boundary and reset ownership; hosted Auth/MFA/recovery, migration rehearsal and existing privacy/content requirements from Phase 9. None blocked this local validation. Unsupported or absent optional stats may remain absent. Correct the five disputed kickoffs before enabling predictions for those matches; do not treat partial schedule coverage as a full-season guarantee.

**Next:** owner review, then hosted security/recovery preparation under separate authorisation. No new feature or provider is needed. Retain Phase 9’s migration order and rollback baseline; this phase adds no migration. No production changes have been made.
