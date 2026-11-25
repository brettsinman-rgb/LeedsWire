# LeedsWire 2.0 — Phase 3: football data and historical database

Assessment date: **25 November 2026, Australia/Brisbane**. Local branch: `phase-3/football-data-foundation`, based on the approved Phase 2D commit `e09453b714866437fe232c027f20be76e7e545eb`.

## 1. Executive summary

**PASS — local database foundation and isolated regression testing. NOT VERIFIED — sufficient licensed, verified data for a public game or automated match review.** The target of 100 fully verified game-ready players has **not** been achieved. No football statistics have been invented outside explicitly synthetic fixtures.

Two additive migrations introduce 28 private tables. The local demonstration loads 120 Wikidata person observations, of which 119 remain unverified Leeds membership candidates and one is disputed, plus 120 clearly synthetic players. Real observations cover historical eras, but are not approved game clues. A synthetic match exercises results, scorers, substitutions, cards, lineups, statistics and standings.

**PASS — scope and cost controls:** no merge, push, deployment, production database access, credential rotation, new subscription, paid API request, public route, website redesign or runtime dependency change. Additional expenditure: **A$0**. Production remains the owner-reported `6819282`; it was not redeployed or independently rechecked in Phase 3. Phase 2D remains on its approved branch and still needs its separate hosted release process. The existing recovery baseline was left untouched.

Recommendation: retain Footballdata.io, resolve its actual entitlement and retention rights before expanding ingestion, and use CC0 observations plus synthetic fixtures for local Phase 4 development. A new paid provider is not yet justified.

## 2. Existing football provider assessment

**PASS — code assessment.** `src/lib/footballDataIo.ts` uses authenticated REST requests, an eight-second timeout and usage metadata. Existing diagnostics resolve the Premier League, season and Leeds identity; the diagnostic season is fixed at 2026/27. The production full-time adapter uses Leeds ID 193 and league ID 15, then a positively matched fixture ID. The team-match list is bounded to 100 without a complete historical pagination loop. It does not currently import player careers, lineups or events. These existing behaviours were preserved. The separate fixture widget still uses the existing club-site parser/cache; Phase 3 adds no scraping.

The following are **documented capabilities, not verified Leeds account entitlements or completeness**:

| Requirement | Documented route/capability | Phase 3 finding |
|---|---|---|
| Current squad | `/teams/{id}/players`, season/league filters | NOT VERIFIED: actual current senior squad and omissions |
| Historical players | Player/team searches with season filters | NOT VERIFIED: earliest Leeds season and complete archive |
| Name, position, nationality | Player profile fields where available | NOT VERIFIED: full-name and sporting-nationality definitions |
| Leeds career years | Season-specific memberships can be inspected | NOT VERIFIED: complete spells, loans and youth separation |
| Appearances/goals | `/players/{id}/stats` with team/league/season context | NOT VERIFIED: league versus all-competition definitions |
| Upcoming fixtures/historical results | Team matches and match searches | Existing basic result adapter tested locally; archive extent NOT VERIFIED |
| Scorers/minutes/cards/incidents | `/matches/{id}/events` | NOT VERIFIED: event coverage and correction semantics |
| Starting lineups/bench/substitutions | Match details/events, where available | NOT VERIFIED: completeness; no separate lineup endpoint assumed |
| Match statistics | `/matches/{id}/stats` | NOT VERIFIED: Leeds entitlement and missing metrics |
| Standings | Standings endpoint | NOT VERIFIED: account access and historical snapshots |

Sources: [teams documentation](https://footballdata.io/documentation/teams/), [players documentation](https://footballdata.io/documentation/players/), [match documentation](https://footballdata.io/documentation/matches/), [endpoint catalogue](https://footballdata.io/documentation/endpoints/). No provider response was represented as independently verified football truth.

**NOT VERIFIED — account quota and coverage.** The [homepage](https://footballdata.io/) displays Free 2,000, Starter 100,000 and Pro 300,000 requests/month; its feature table also disagrees with the Free card on some historical/statistical access. The [provider FAQ](https://footballdata.io/help/what-plans-and-pricing-options-do-you-offer) instead states 1,000, 25,000 and 150,000. The owner's previously documented 2,000 allowance is retained as historical context, not current billing proof. Authenticated requests, including quota inspection, count against usage according to the [rate-limit documentation](https://footballdata.io/documentation/rate-limits/). Consequently no new authenticated request was made under the A$0 restriction.

**NOT VERIFIED — expanded commercial and retention permission.** Advertising-supported use is commercial under the [terms](https://footballdata.io/terms). Rights depend on the plan; raw feed/database redistribution requires written permission. Reasonable caching does not establish unrestricted historical warehousing rights. Request explicit permission for persistent player/match records, derived game clues and monetised review content, including retention after cancellation and future additional clubs/domains. This is a documented permission gap, not a finding that the existing site is proven to be infringing.

## 3. Alternative provider comparison

| Source | Accuracy, history and completeness | Automation and scaling | Commercial storage/publication position | Cost finding |
|---|---|---|---|---|
| API-Football | Modern fixture/event/lineup/player endpoints; per-season coverage varies. Complete Leeds all-time history and independent accuracy NOT VERIFIED. | REST; broad competitions; useful multi-club candidate. | Website/game applications contemplated; raw resale restricted. Retention after cancellation and competition-specific publication rights NOT VERIFIED; imagery has separate rights. | Free 100/day, limited seasons; direct Pro currently displays **$16/month**, 7,500/day, excluding VAT. Currency/checkout total NOT VERIFIED. |
| Sportmonks | Rich match/player endpoints; history beyond three seasons is an add-on. Exact Leeds oldest season and accuracy NOT VERIFIED. | REST; five-league Starter could cover the three requested competitions plus Championship/League One if entitled. Additional domains need agreement. | Material conflict between commercial-storage guidance and restrictive formal terms; written clarification required before import. | **€29/month** Starter; history **from €29 one-time**. Exact requested archive quote NOT VERIFIED. |
| Wikidata | 120 structured observations acquired; factual errors, incomplete career scope and ambiguous nationality demonstrated. Not a live match feed. | Free structured APIs/SPARQL; stable QIDs; reusable across clubs. | CC0 structured main-namespace data permits commercial reuse/retention. This does not license photos, logos or copied biographies. | A$0 acquisition in this phase. |
| OzWhite's Leeds United history | Extensive Leeds/Leeds City player, season and match references. Independent completeness/accuracy NOT VERIFIED. | Human research reference; no supported bulk API established; Leeds-specific. | Copyright notice requires permission for reproduction beyond applicable exceptions. Citation guidance is not a bulk commercial database licence. | Public reading free; licensing price NOT VERIFIED. No data imported. |
| Leeds-Fans/Jabba history | Historical archive identified through OzWhite's references. Current availability and completeness NOT VERIFIED. | No current supported ingestion interface established. | Commercial copying/retention permission NOT VERIFIED. | NOT VERIFIED; no import. |
| OpenFootball England | Repository offers basic historical results; player careers and reliable lineups are outside this assessment. Accuracy/complete Leeds coverage NOT VERIFIED. | Versioned text files; multiple competitions/clubs. | Repository declares public-domain data; upstream provenance and suitability still need checking before selecting a production dataset. | Public source A$0; no import in this phase. |

API-Football: [pricing](https://www.api-football.com/pricing), [terms](https://www.api-football.com/terms), [coverage](https://www.api-football.com/coverage). The direct dashboard and RapidAPI have different quota/overage arrangements; no account or plan was activated.

Sportmonks: [pricing](https://www.sportmonks.com/football-api/plans-pricing/), [free-plan coverage](https://www.sportmonks.com/football-api/free-plan/), [usage guidance](https://www.sportmonks.com/integrity-support/), [formal terms](https://www.sportmonks.com/terms-of-service/). Article 6 requires written consent for storage/distribution and restricts commercial use, while the guidance describes commercial products and storage as permitted. Article 5 also limits use to one domain. The free plan covers Danish/Scottish competitions, not Leeds. No trial was activated.

Open/historical sources: [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing), [OzWhite's copyright and provenance statement](https://www.ozwhitelufc.net.au/), [Leeds-Fans archive reference](http://www.leeds-fans.org.uk/leeds/history/index.html), [OpenFootball England repository/licence](https://github.com/openfootball/england). No restricted historical database was scraped or imported.

## 4. Recommended data sources and commercial permissions

**PASS — conservative source selection.** Keep the existing provider for its established function. Use Wikidata only as a licensed research starting point until each chosen clue has been checked. Keep synthetic fixtures for development. Do not switch providers simply to obtain a larger advertised quota.

**NOT VERIFIED — publication-ready archive.** The permission register separates retention, commercial display and raw redistribution, with evidence, scope, review date and optional expiry. An observation cannot be inserted under an unverified/restricted/expired retention licence. Synthetic evidence is tied to a test-only licence and cannot be promoted to verified evidence. The publication helper requires verified evidence and current commercial permission for every clue field, not only the player identity.

Before selecting paid data, obtain written confirmation of: Leeds competition/season coverage; squad versus youth/loan membership; appearances/goals definitions; event and lineup availability; caching and permanent retention; game clues and monetised website/video/social use; corrections; raw redistribution exclusions; and additional-domain terms. No provider was contacted on the owner's behalf.

## 5. Database architecture

**PASS — lean additive relational design.** All new objects are in the private `football` schema. There are no new public API functions, no changes to Supabase exposed-schema settings and no new browser access. Anonymous and authenticated roles have neither schema/table access nor function execution. RLS is enabled on every new table; the existing trusted service role can administer data. This is server-only infrastructure, not a multi-tenant system.

UUIDs identify internal entities; `(source, entity kind, external ID)` identifies provider records. Names/aliases are searchable but are never identity keys. Fixture identity is independent of kickoff time, so postponements and rescheduling do not create new matches. Separate provider IDs retain replays and different cup ties. Ambiguous cross-provider matches require editorial reconciliation.

Each football fact points to source evidence. Observation hashes/references/timestamps and update/delete audit records preserve correction history. Missing values remain NULL. Statistics carry explicit league/all-competition/competition/unknown scope and period. Citizenship is distinct from sporting nationality; unknown end dates are not treated as current membership. Club careers can contain separate spells and loans. Only the real Leeds record is marked supported; synthetic clubs are not supported clubs.

## 6. Structures and migrations created

| Migration | Structures | Status |
|---|---|---|
| `013_football_foundation.sql` | Sources, licences, observations; clubs, competitions, seasons; players, aliases, positions, nationality relations, careers, player statistics/facts; fixtures, results, events, lineups, match statistics/coverage; standings snapshots/rows; external IDs and correction history. **25 tables.** | PASS, isolated PostgreSQL |
| `014_football_ingestion.sql` | Ingestion jobs, runs and request budgets; atomic request reservation, job claim and fenced job completion. **3 tables.** | PASS, isolated PostgreSQL |

Both are local candidates, not applied to Supabase. They depend on the existing migrations through 012 and managed roles. They seed only a position vocabulary; no football dataset or job is activated by migration. `package.json` adds `test:football` and `demo:football`; the lockfile, dependencies, application files, public assets, existing migrations and Vercel configuration are unchanged.

Local import/demo code lives in `scripts/football/`; tests in `tests/football/`. The seeder accepts PGlite only and has no hosted connection option. [Local operations and later rollout gates](phase-3-operations.md) describe execution and recovery.

## 7. Historical player coverage and verified counts

**PASS — permitted observations and synthetic demonstration. FAIL — the aspirational 100 fully verified real players.** This is a data-readiness limitation, not a failed database test.

| Dataset result | Count/status |
|---|---|
| Public query candidates before sampling | 910 QIDs; not a verified player roster |
| Acquired CC0 person observations | 120; original source revisions, claim IDs and references retained |
| Normalised, unverified membership candidates | 119 |
| Disputed person observation | 1; career/statistic import quarantined |
| Unverified normalised Leeds career spells | 127; observed starts 1920–2026 |
| Real statistical observations | 117; **unknown scope, incomplete, not game eligible** |
| Fully verified game-ready real players | **0** |
| Clearly synthetic players | **120** |
| Synthetic career spells/statistical rows | 120 spells; 120 league + 120 all-competition rows |

The chronological sample covers every decade from the 1920s through the 2020s; it is not a comprehensive current squad or all-time roster. All sampled profiles have citizenship and position claims, but these do not prove sporting nationality, primary position, full legal name, senior-team membership or complete career statistics. Source labels remain unverified names. No full-career total was calculated from ambiguous qualifiers.

A concrete accuracy issue was found: Wikidata Q5549290 assigns Gerald Kirk a Leeds United membership beginning in 1906. The club dates its formation to 1919. That observation is marked disputed and its career/statistics are excluded; no replacement fact is invented. See [editorial review](../data/football/editorial-review.json) and the [club's formation account](https://www.leedsunited.com/en/news/17th-october-1919-the-fall-and-rise-of-football-in-leeds).

The retained CC0 snapshot is [wikidata-observations.json](../data/football/wikidata-observations.json). Synthetic values are deliberately fictional and cannot pass the verified-publication checks. Reproducible counts are in [dataset-counts.json](phase-3-evidence/dataset-counts.json).

## 8. Historical match and lineup coverage

**NOT VERIFIED — real historical match archive.** Zero real match, lineup, event or standing records were imported in Phase 3. Existing production caches were not reclassified as licensed historical data.

**PASS — local synthetic coverage:** one complete synthetic 2–1 match, 24 lineup rows (22 starters/two bench), five events (including own goal, substitution and card), two possession statistics and two standings rows. Separate tests exercise extra time, penalty shootouts, replays, postponements and corrected results.

| Competition | Footballdata.io | API-Football | Sportmonks |
|---|---|---|---|
| Premier League | Existing adapter uses league 15; expanded season/event/lineup coverage NOT VERIFIED | Listed in coverage; season/fixture detail NOT VERIFIED | Advertised PL support; requested history/detail NOT VERIFIED |
| FA Cup | Account coverage and IDs NOT VERIFIED | Listed; season/fixture detail NOT VERIFIED | [FA Cup support advertised](https://www.sportmonks.com/football-api/fa-cup-api/); exact historical coverage NOT VERIFIED |
| League Cup | Account coverage and IDs NOT VERIFIED | Listed; season/fixture detail NOT VERIFIED | Exact requested coverage NOT VERIFIED in this assessment |

The API-Football [coverage catalogue](https://www.api-football.com/coverage) warns that detail varies by season/fixture. A competition appearing in marketing does not prove full lineups/scorers for every Leeds match. Championship, League One, wartime competitions and European campaigns need explicit historical selection if all-competition careers are required.

## 9. Matchday and review-script data readiness

**PASS — local structures and validation foundation. NOT VERIFIED — real content readiness.** Fixtures support unknown/date-only/exact UTC kickoff, live scores, final results, postponement and suspension. Extra-time totals, regulation scores and shootout scores are separate. A generic provider final score is retained as `as_reported`; it cannot become a verified 90-minute claim automatically. Date-only fixtures must never display a fabricated local kickoff hour.

The future review gate checks verified final identity/result, explicit score scope, complete event/lineup/statistical coverage, 11 confirmed starters per side and scorer reconciliation. Own goals credit the benefiting club; shootout goals are excluded from match totals. Missing or disputed facts block the relevant summary. Standings implications require a verified, complete, official snapshot of the same season after the match and no later than the review time. Performance opinions must remain separate from measured statistics.

Guess the Player's local data helper requires field-level verification, explicit statistical scope, consistent career periods, three distinct names, one unique clue match and plausible same-position/era distractors. Difficulty narrows the distractor era. Repeated IDs are excluded. Daily persistence, original card design, answer endpoints, share results, streaks and leaderboards remain future work; see the operations document for the minimal snapshot/repeat policy. No proprietary card assets or player imagery were imported.

Future predictions can reference immutable fixture UUIDs; supporter ratings can reference fixture/player/lineup IDs. No voting, supporter-account, scoring or prediction feature was added. The fictional blonde Australian larrikin presenter, 45–60 second review and owner-operated Higgsfield production remain the agreed future creative workflow. No scriptwriter, AI call, video generator or publishing adapter was implemented. Official publishing APIs and owner approval will be separate later work.

## 10. Automation readiness

**PASS — tested primitives; NOT VERIFIED — hosted execution.** Jobs are disabled by default. Request budgets default to zero/unverified and have explicit billing windows; each attempt reserves quota atomically before sending. Two-minute leases prevent duplicate job claims, run-window keys prevent repeated runs, and stale completion tokens are rejected. There is no automatic quota reset, subscription upgrade or paid fallback.

The local worker supports bounded retries, eight-second request signals, Retry-After, immediate authentication failure stops, and quota suspension. Invalid/missing identities, contradictory revisions and finality reversals are quarantined through a rejected transaction. Older updates cannot overwrite newer data; repeated payloads do not duplicate fixtures. Failed ingestion leaves existing records available with their freshness metadata. Missing new kickoff/score values preserve the previous known values without asserting that they are fresh.

Existing Vercel cron plus Supabase can support the later engine without a new workflow subscription. Keep durable leases/run outcomes in Postgres because cron can overlap or be delivered more than once; verify account compute headroom before enabling. [Vercel cron guidance](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs). The private schema deliberately has no REST exposure; Phase 4 should add narrowly scoped service-only RPCs using the existing application's pattern, without exposing whole tables. [Supabase API security](https://supabase.com/docs/guides/api/securing-your-api).

The existing daily-brief and three-minute full-time-monitor schedules are unchanged. No cron invokes Phase 3 code. Pagination, licensed live samples, durable run orchestration, alerts, evidence-to-publication DTO assembly and hosted transaction wrappers remain Phase 4 work; the local reference worker is not presented as a deployed ingestion engine.

## 11. Test results

| Check | Result |
|---|---|
| Node.js 24.22.3, clean locked installation | PASS; matches the owner's Node.js 24 major version |
| Existing TypeScript/unit/service suites | PASS |
| Existing focused security checks | PASS — 51 |
| Existing SQL security/isolated recovery checks | PASS — 335 |
| New football tests | PASS — 27, no skips; SQL executes in PostgreSQL 17.5/PGlite 0.4.6 |
| ESLint and production build | PASS |
| Existing production smoke | PASS — 16; external calls intercepted |
| Existing desktop/tablet/mobile browser suite | PASS — 84; six expected viewport exclusions |
| Separate identity/MFA/throttling browser suite | PASS — 6; hosted Auth simulated |
| Existing runtime/public assets/lockfile/cron config unchanged | PASS |
| Hosted migration, real provider responses and production data accuracy | NOT VERIFIED; deliberately not exercised |

The six browser skips are two non-applicable viewport executions for each of three fixture/popup animation cases. Each case executes on its intended viewport; these are inherited exclusions, not new Phase 3 missing-feature tests. No real notifications or analytics were sent.

Logs contain expected negative-test warnings for a deliberately missing advertising asset and empty/mock fixture feeds, plus the clean build's missing-cache notice. They did not fail checks and are not observations of production errors. Log colour/progress formatting was removed for review; outcomes are unchanged.

New tests cover IDs/alias collisions, idempotent import, statistical NULL versus zero/scope, historical seasons, permissions on all 28 tables and all functions, licence expiry/test-only promotion, source errors, request budgets, leases, rescheduling, result corrections and rollback of invalid writes. Existing public object/grant fingerprints remain identical before and after migrations and ingestion. Local PostgreSQL cannot prove hosted Supabase permissions/configuration; hosted checks remain a release gate.

Evidence: [regression log](phase-3-evidence/regression.log), [football tests](phase-3-evidence/football-tests.log), [identity checks](phase-3-evidence/identity.log), [lint](phase-3-evidence/lint.log), [validation manifest](phase-3-evidence/validation-results.json).

## 12. Current and proposed operating costs

| Item | Current verified position | Phase 3 additional cost |
|---|---|---|
| Vercel | Existing Pro plan, owner-confirmed; actual monthly invoice NOT VERIFIED | A$0 |
| Supabase | Existing service; plan and monthly invoice NOT VERIFIED | A$0 |
| Footballdata.io | Existing integration; plan/actual charge/current allowance NOT VERIFIED | A$0; no authenticated research calls |
| Domain | Existing registration; renewal cost NOT VERIFIED | A$0 |
| AI/Higgsfield | No dedicated paid LeedsWire AI service confirmed; owner has existing Higgsfield access, charge NOT VERIFIED | A$0; no generation/API calls |
| Wikidata/local PostgreSQL | Public CC0 retrieval and existing local test tooling | A$0 |

Published options, **not purchase recommendations or approved expenditure**: Footballdata.io Starter **$19/month** and Pro **$49/month** ([pricing](https://footballdata.io/)); API-Football direct Pro **$16/month**, excluding VAT ([pricing](https://www.api-football.com/pricing)); Sportmonks Starter **€29/month**, history **from €29 one-time**, excluding applicable taxes ([pricing](https://www.sportmonks.com/football-api/plans-pricing/), [terms](https://www.sportmonks.com/terms-of-service/)). Dollar currency, payment-channel offers, actual archive entitlement, taxes, exchange rate and final AUD checkout totals are **NOT VERIFIED**. No annual commitment is proposed. A paid subscription alone does not resolve the permission gaps above.

Illustrative low-frequency budget, not an enabled schedule: 30 daily fixture requests + 180 live polls (six matches × 150 minutes ÷ five minutes) + 54 final checks (six × three checks × three endpoints) + 12 table checks + eight weekly squad pages = **284 requests/month**, before catalogues, historical pagination, retries and existing production usage. This would be five-minute freshness, not real-time coverage. Polling three endpoints each minute for those same matches would consume 2,700 requests before other work. Neither model is approved against the unknown current account allowance. Account-wide usage and Vercel/Supabase headroom must be reconciled before enabling any new workload.

## 13. Outstanding data limitations

- **FAIL against the real-player target:** zero fully verified clue sets. Historical qualifiers lack reliable scope; one demonstrably inconsistent club-era claim is quarantined. Current-squad completeness, sporting nationality and primary positions remain unverified.
- **NOT VERIFIED:** actual Footballdata.io quota, plan, persistent-storage rights, competition/season coverage and data quality. Provider marketing is not an account entitlement or licence.
- **NOT VERIFIED:** real match lineups, event completeness, stoppage/extra-time semantics, standings corrections and cross-provider reconciliation. Unknown statuses fail closed.
- **NOT VERIFIED:** hosted PostgreSQL/Supabase application of 013–014, future RPC/cron integration, shared quota accounting and production compute/storage headroom. No server endpoint or job is active.
- **NOT VERIFIED:** future social-platform permissions and the accuracy of generated scripts. No historical fact is verified by AI output.

These limitations do not require changing the working website or buying data during Phase 3.

## 14. Decisions requiring owner approval

1. Accept this local foundation and its explicit data-readiness limitations for the next phase.
2. Obtain the existing provider's dashboard entitlement and written commercial-retention clarification; no password/token should be shared in chat. Authorise a strictly bounded sample only after zero-cost capacity is established.
3. Choose whether to pursue permission from a Leeds historian for a carefully defined 100-player dataset. Confirm citation, commercial game/video use, ongoing correction and retention terms before import.
4. Approve any paid source separately only after an exact requested-coverage quote and written rights are available. Current approved additional expenditure remains A$0.
5. Approve Phase 2D hosted release independently, and later approve Phase 3 migrations/preview/production activation separately. Nothing in this report authorises either deployment.

No approval is needed to retain the completed local work. Stop here for owner review.

## 15. Readiness for Phase 4: Central Automation Engine

**PASS — ready for a local, disabled-by-default Phase 4 implementation using recorded CC0 observations and synthetic fixtures. NOT VERIFIED — ready for live production ingestion or automated public content.**

The next phase should connect the existing cron/auth pattern to the private job tables through narrowly scoped transactions, add bounded pagination and run reporting, enforce shared request allocation, and implement the factual-evidence gate before any content producer. Prove recovery, retries, stale-data behaviour and an immutable daily challenge snapshot in isolation. Keep provider activation and publishing disabled until source rights, costs, sample accuracy and hosted security are approved. No new workflow vendor or AI subscription is necessary for that local work.
