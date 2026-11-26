# Phase 9 — Launch readiness

26 November 2026 · Australia/Brisbane · Release code candidate **`acb3c2c`** · **NO-GO for the complete LeedsWire 2.0 production launch yet.** The design is frozen. Remaining work concerns live-data permission/mapping and operational release gates, not more features or redesign. Existing production can continue while these are resolved.

## 1. Completed requirements

- Approved homepage removal committed as **`eac33a2`**; preserved by `recovery/phase9-approved-homepage` and a verified, complete `../phase9-approved-eac33a2.bundle`. All 16 preceding approved checkpoints are ancestors: consolidation requires no merge. Original `013e0f1`, Phase 8 exploration `d5b10a0`, earlier worktrees and recovery refs remain intact.
- Guess the Player remains absent from the homepage/main navigation. Removed the remaining public Score Predictor → “More games” discovery link and Play/game sitemap entries. Dedicated routes, database, verified player catalogue and automation remain. Direct URLs still work; this is not access control.
- Added an explicit `VERCEL_ENV=production` veto to Matchday demo mode and its local seeder, protecting Review/Predictor through their shared mode boundary. Provider output remains source/permission-filtered. No design, dependency, migration or cron changes were made.
- **PASS:** final Node 24.22.3 production build/TypeScript; targeted lint; five built-application production-isolation checks, including deliberately copied demo flags; fresh local migrations 001–018, 39 football/game tables with RLS, and no anon/authenticated/PUBLIC grants on the four feature RPCs. **PASS: 15 focused browser cases across desktop/tablet/mobile**, including Up Next submission/amendment/locking and navigation.
- Reused recent evidence rather than repeating the audit: Phase 8B had 237 browser passes, six intentional viewport exclusions, 94 domain tests, 51 security checks, 335 database/recovery checks and 17 production smoke checks. Homepage removal subsequently passed 42 focused browser cases. These are dated local results, not claims of hosted verification.
- Advertising/assets, news aggregation, media/audio and notification implementation remain unchanged by this phase. Their existing isolated regressions remain relevant; real deliveries, current production errors and hosted integrations were not re-tested. No supporter notification was sent.

Evidence: [local assessment](phase-9-evidence/local-assessment.json), [preservation/migration hashes](phase-9-evidence/preservation-and-migrations.json), [build](phase-9-evidence/final-build.log), [production isolation](phase-9-evidence/production-demo-isolation-results.json), [browser run](phase-9-evidence/browser.log). The assessment records the **pre-fix** demo configuration risk; the production-isolation results verify its closure.

## 2. Genuine blockers and remaining security requirements

| Gate | Verified position / smallest remaining work |
|---|---|
| Provider permission | New ad-supported Matchday, retained results/statistics, prediction scoring and derived Review use have **no verified account-specific permission**. Obtain evidence covering those uses and retention; a working key does not establish rights. No paid upgrade is assumed. |
| Real-data adapter | The worker still consumes a strict mapped contract; native scorer/event/stat/standings mapping is **not release-verified**. Validate a bounded permitted sample and implement only missing field translation. Standings availability is unverified. Unknown optional stats can remain absent; reliable identity, kickoff, status and regulation-time results are necessary for the predictor. |
| Automation and existing notifications | `/api/cron/matchday` exists but is **not scheduled**. Provider mode also redirects existing full-time-monitor API requests through the new licence/quota cache. Prove notification access/reserved allowance, retry behaviour, reset handling and cost headroom before enabling it. The budget stops at expiry; it does not renew itself. |
| Hosted security/recovery | Production schema drift, missing migrations, real owner Auth/TOTP, session revocation and independent recovery access remain **NOT VERIFIED**. Local protection is implemented; hosted cutover is not. Fresh backups must cover new schemas and storage bytes. These are release prerequisites, not evidence of a compromise. |
| Privacy and content | New guest prediction records need approved privacy/retention/deletion arrangements. Existing publisher text/images, BBC feeds, logos/audio and tracking/consent permissions still lack a complete owner rights/processor record. Resolve applicable publication conditions before launch; attribution/access alone is insufficient. |

The earlier inspection found broad ratings permissions; migration 010 addresses that verified exposure. Advertising RLS was disabled but public CRUD had already been revoked: no anonymous advertising exploit was demonstrated. Long-term admin identity/MFA should be completed; a hardened legacy-password handover is only an explicit, temporary owner decision with a recovery plan. Do not delay this launch for future supporter accounts, payments, leaderboards, paid PITR or a new provider.

**Football facts:** existing fixtures/results/full-time notifications work through the existing integrations. Phase 3B account probes on 25 November reported Free / 2,000 requests monthly, with 1,886 remaining then—not a current quota reading. Scorers/times, XIs, substitutions and possession/shots/on-target/corners/xG were accessible in two sampled matches. They exposed duplicate penalty markers, unused substitutes and missing normalized minutes. Correct mapping must preserve NULLs and reconcile goals. Standings were not probed. Up Next matching already requires unique agreement on home/away names, competition and exact kickoff; validate it against both real feeds, including any naming differences, before claiming live availability.

**Prediction scoring:** existing tests prove 3/1/0 scoring, deadline locks, amendments, corrections and duplicate protection. The 38-match/190-prediction simulation rejected all 38 kickoff amendments and made 76 duplicate checks without extra awards. Hosted end-to-end scoring remains blocked by ingestion/scheduling, not a missing points engine. No separate scoring cron is needed.

The provider’s current public terms make commercial/retention rights conditional and restrict raw redistribution; they do not establish this account’s entitlement. [Footballdata.io terms](https://footballdata.io/terms).

## 3. Specific owner actions

1. Obtain provider confirmation for ad-supported display, historical retention, predictor use and derived videos; confirm quota window/reset and remaining allowance. Do not send credentials. No provider was contacted in this phase.
2. Confirm dashboard access to Supabase/Vercel, actual live commit and retained rollback deployment. Approve a bounded native-data verification and the eventual migration/release window separately.
3. Provision/verify a named Supabase Auth administrator, private UUID allowlist and TOTP; prove login, logout/revocation, expiry and lost-factor recovery through protected infrastructure access. Dashboard MFA and application MFA are different. The existing [handover runbook](phase-2d-release-and-recovery.md) remains applicable; use the supported [Supabase TOTP flow](https://supabase.com/docs/guides/auth/auth-mfa/totp).
4. Confirm backup retention/access and acceptable recovery point/time; place encrypted code/data/object/configuration copies in an existing independent location. Expand exports to include `football`, `games`, admin/security tables and Auth recovery, rather than relying on the old 11-table export. A hosted destructive restore is **not** required during this assessment; a restore rehearsal should use an existing safe target if available without cost.
5. Approve the operator/contact, guest retention/deletion and actual analytics/ad/embed privacy treatment; record existing content rights. Supply owner-approved real Review videos/assets when available. An honest empty Review archive is acceptable until then; demo reviews are never a substitute. No new paid consent or video service is prescribed.

## 4. Proposed migration and deployment sequence — not executed

1. Close the permission/native-mapping gates locally; validate final changes against permitted samples and affected regressions. Confirm Node 24 and current hosting/database allowance. Recheck current production, permissions and migration history read-only, then take fresh private recovery exports. Do not infer live schema from filenames.
2. Rehearse the exact missing migration sequence against an isolated copy of the current schema/data. Local empty-database execution is already proven; managed Auth/Storage compatibility still needs a controlled target check.

| Order after existing 001–009 | Purpose / dependency |
|---|---|
| 010 `restrict_application_permissions` | Existing application/RLS/storage restrictions; retain public ad downloads and service access. |
| 011 `admin_sessions_and_request_limits` | Private allowlist, revocable sessions and rate-limit RPCs; managed Auth compatibility. |
| 012 `bind_push_subscription_keys` | Preserve subscription ownership and existing push records. |
| 013 `football_foundation` | Private football entities, licences and provenance. |
| 014 `football_ingestion` | Jobs, leases and request budgets; depends on 013. |
| 015 `daily_player_game` | Retained game storage/RPC; required by retained game routes/cron, not a homepage relaunch. |
| 016 `matchday_centre` | Match documents/cache/RPC; depends on 013–014. |
| 017 `match_reviews` | Private drafts/publication/RPC; depends on 016. |
| 018 `score_predictor` | Guest predictions/scoring/RPC and Matchday trigger; depends on 016. |

3. After explicit production approval, apply **only missing, reviewed files**, individually in that order. Each is transactional; do not blindly rerun 001–009 or use `supabase db push` with unverified history. Check service access, RLS/RPC grants and existing production ads/notifications after security migrations. Keep the private schemas unexposed. Migration 018 creates an active scoring trigger even while the application flag is off; apply it before controlled ingestion and retain rollback instructions below.
4. Configure the real provider licence evidence and current budget/reserve; validate Leeds/PL/season IDs. Never import demo seeders, local stores or sample Review publications. Complete owner Auth/recovery checks before selecting `LEEDSWIRE_ADMIN_AUTH_MODE=supabase`; retain the existing secret during the controlled handover.
5. Use a protected preview within existing allowance; disable notification sends and preview schedules. A preview using hosted data can write sessions/predictions and needs explicit approval. Verify `VERCEL_ENV=production` for the final target and exclude `LEEDSWIRE_ISOLATED_TEST`, demo mode, local-store paths and test `NODE_OPTIONS` hooks from production. Confirm [Vercel system-variable access](https://vercel.com/docs/environment-variables/system-environment-variables). Use provider mode only after its gates pass and enable `LEEDSWIRE_PREDICTOR_ENABLED=true` only after private records/privacy are ready.
6. Add the existing Matchday cron to the release configuration only after budget approval: proposed `*/5 * * * *` UTC, with internal due gates limiting provider requests. Preserve daily-brief `30 10`/`30 11`, full-time `*/3`, and retained game `15 3` schedules. Establish an owner reconciliation/reset check before every allowance boundary. Never assume browser refresh performs ingestion.
7. Owner approves exact release commit/settings/migrations, then uses the existing Git/Vercel workflow. **No merge, push or deployment is authorised by this report.** Post-release: verify homepage/no challenge, Up Next submission/amendment/locking, Matchday real identities/results/missing-data handling/table, Review, news/media/audio, ads/links, admin login/logout, SEO/analytics, desktop/mobile and error rates. Observe at least 15 minutes plus the next natural scheduled runs; do not trigger real supporter notifications. Validate scoring with authorised isolated fixtures, then observe a real confirmed result naturally.

## 5. Rollback

Preferred last-verified dependency-patched baseline: **`6819282`**, deployment **`dpl_Md2SCN5SnbMZPaBaBqvHphy4d9jF`**. Owner must reconfirm retention/current baseline before release. Keep `ddf1691` as historical recovery only; it predates the dependency security patch.

For a critical regression, halt promotion and use owner-operated Vercel Instant Rollback. Confirm aliases, deployed environment, restored cron definitions, public pages, ads and admin access. Vercel restores the target deployment’s cron definitions and does not refresh its environment from later project settings; verify rather than assume. [Vercel rollback procedure](https://vercel.com/docs/instant-rollback).

Keep additive tables, predictions, audit history and tightened RLS. Do not undo migrations or restore broad anonymous permissions. If ingestion/scoring is faulty, stop new Matchday jobs; disabling the predictor flag alone does **not** stop `predictor_match_changes`. An authorised database operator may disable that trigger temporarily, then reconcile before re-enabling. Ordinary code rollback needs no database restore. The baseline temporarily loses newer application security controls, so repair/re-release promptly.

For actual data loss, use owner-led database **and object** recovery; preserve original storage paths/content types and validate checksums. Database backups exclude object bytes. Reconcile notification delivery records before restarting schedules after a historical restore to prevent duplicate messages. [Supabase backups](https://supabase.com/docs/guides/platform/backups).

## 6. Costs and next step

**A$0 spent; no new subscription demonstrated as necessary.** Existing Vercel Pro is owner-confirmed; invoice amounts, Supabase/domain charges and present usage headroom remain NOT VERIFIED. Free provider access was previously observed, but does not prove commercial entitlement or current remaining quota. If permission or capacity needs payment, stop and return the exact proposal to the owner; do not upgrade.

Next: close these release gates only. No new feature/design phase. **Stop for owner approval before hosted writes, migration, merge, push or deployment.** Local preview remains http://localhost:3312/ with explicitly synthetic local feeds.
