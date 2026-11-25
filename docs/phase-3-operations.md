# Phase 3 — local operation and later release gates

This is an undeployed foundation. Read the [Phase 3 report](phase-3-football-data-report.md), [Phase 2D report](phase-2d-security-recovery.md) and [Phase 2D release/recovery procedure](phase-2d-release-and-recovery.md) before proposing hosted work. Phase 2D approval is not approval to deploy Phase 3.

## Reproduce locally

Use Node.js 24, the existing lockfile and the Phase 3 checkout. No `.env` file is required. Do not copy production environment files into a test checkout.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run test:football
npm run demo:football
npm run lint
npm run test:stabilisation
node scripts/run-isolated-regression.mjs --identity
```

Run the last two sequentially because they use the same local browser-test port. The existing isolated runner makes a temporary clean checkout, installs the lockfile, supplies fake credentials and intercepts external application traffic. The Phase 3 database/demo commands use in-memory PGlite and never load `.env` or connect to Supabase. Do not use `supabase db push` as a local test command.

## Data and transaction contract

- Resolve exact provider IDs through `external_ids`. A human must approve a new source mapping; name/kickoff similarity is only a reconciliation candidate, never authority to merge.
- Check licence state, scope, expiry and allowed retention before acquiring/importing data. Future public DTOs must join the **current** licence and observation verification for every fact; a past approval is not permanent permission.
- Preserve NULLs. `scope=unknown`, uncertain membership, citizenship, non-primary positions and source labels cannot become verified Guess the Player clues by inference.
- `normaliseMatch` supports a strict documented subset. Unknown status/identity/timezone and incomplete final scores are rejected. Real event/lineup adapters require licensed response samples; no field mapping has been guessed for them.
- `applyFixture` commits observation, fixture, external ID and result together. Identity conflicts, stale records, equal-revision conflicts and invalid scores cannot partially overwrite the last good result. A new observed time is not necessarily a provider revision: prefer its explicit update timestamp and reject losing that timestamp once established. A corrected final-to-nonfinal state requires editorial intervention.
- Fixture scores are match totals, with regulation and shootout fields separate. `as_reported` prevents inventing extra-time semantics. For own goals, event `club_id` is the beneficiary; `player_id` is the scorer. Substitution `player_id` is outgoing and `related_player_id` incoming. A complete event set must retain overturned events as such and reconcile only confirmed match goals.
- A date-only kickoff uses a storage date carrier with `kickoff_precision=date_only`; future clients display the date and “time TBC”, never timezone-convert that carrier into an asserted kickoff hour. Exact timestamps can use the viewer's IANA timezone.
- Record both completeness and freshness. Empty successful feeds do not prove that a squad/lineup has no members. Keep last good records on missing pages or provider errors; expose a stale/partial state in a later feature. Do not silently fill gaps with AI or scrape an archive.

The service role is trusted administration and can edit evidence; this foundation is not a defence against a compromised service credential. SQL grants/RLS protect browser roles. Update/delete history is append-only for the service role, but a database owner can administer it. Audit `actor` is the database session identity; richer job/reviewer attribution should be supplied by the later engine, not mistaken for a currently identified human reviewer.

## Minimal future engine integration

No scheduler, transport or RPC is enabled. The current worker is a local reference implementation with injected transport and quota reservation. Keep the new schema private; use the existing narrow service-only RPC pattern for future hosted writes, including a single transaction that checks the job lease and applies a bounded page. The JavaScript `applyFixture` transaction interface currently uses PGlite, not Supabase REST. Hosted RPC wrappers are not implemented in Phase 3.

Proposed flow for the next phase:

1. Verify source licence, account-wide free allocation and billing-window timestamps; include existing full-time-monitor usage before assigning new capacity. No inferred calendar reset and no blind retry of a monthly quota failure.
2. Create a disabled job and unique run-window key. Enable only after owner approval. Atomically claim a short lease, reserve one request before each call, apply per-minute spacing, and fetch a bounded page from a fixed provider origin with redirects rejected and a bounded response body.
3. Validate/normalise; reconcile IDs; apply a transaction guarded by the lease. Persist page cursor/run counts so pagination resumes safely. Current helpers do not yet implement this orchestration or body-size/origin validation; the injected hosted transport must do so before activation.
4. Persist success, counts and freshness, or a short sanitized error code. Use no provider body, token, URL query secret or personal supporter information in logs. Failed jobs retain last good data and schedule a later bounded retry. Repeated failure should suspend the job and surface it in an owner-readable report.
5. Recheck completed matches after roughly 15 minutes, 24 hours and seven days within the approved quota. Require reconciliation for changes in competition/teams or finality. Keep run metadata compact, retain licensed factual corrections, and establish bounded history retention before continuous operation.

A two-minute claim is appropriate only for a small batch. Finish before expiry; do not let a later worker's lease be cleared by an earlier token. Multi-page orchestration must use new bounded jobs/checkpoints or a separately reviewed lease extension. The schema's atomic reservation is safe between these workers; it does not automatically account for the unchanged production adapter. Hosted shared-usage reconciliation is a required activation gate.

Suggested freshness targets for validation, not active promises: fixture calendar daily (more often near matchday); squad weekly and after transfers; lineups near kickoff; live five-minute sampling only if acceptable to the product; final corrections on the schedule above. Infer nothing about missing historic years, war-time competitions or abandoned matches. Store a missing coverage status.

## Future game and review contracts

The game helper produces **private local candidate data**. Before a public game, persist one immutable daily snapshot with a unique `(game, club, local challenge date)` key, timezone `Europe/London` unless the owner chooses otherwise, the source fact revisions, statistical scope/as-of date, three shuffled option IDs and a private answer ID. Use a transaction/uniqueness constraint for day assignment. A 100-player verified pool could support a 90-day correct-answer exclusion window; if too few unambiguous candidates remain, stop rather than repeat silently. Keep the correct answer and supporting private metadata out of the pre-answer API response. Share messages should contain score/day, not unlicensed imagery; identities, streaks and leaderboards belong to a later authorised feature.

Daily snapshot/repeat-ledger tables and a public answer service are **not implemented**. The local helper tests deterministic candidates, difficulty, ambiguity and supplied repeat exclusions only. No real player currently meets its evidence requirements.

For the review, assemble verified atomic facts before any scriptwriter runs. Include exact source IDs, freshness, final-score scope, goals/minutes, confirmed lineups, substitutions, cards and measured performance statistics. Omit table-impact claims without a suitable complete same-season official snapshot; do not derive them from an incomplete table. Check shootout/winner wording separately. The owner remains the manual Higgsfield operator; any later post-upload website/social automation must use authorised official APIs and idempotent publication receipts. Nothing generates or publishes a video here.

## Later hosted migration and recovery — approval required

This is a proposed procedure only; no command below has been run against a hosted database.

1. Complete the separately approved Phase 2D release and hosted security/owner-login verification. Keep its recovery snapshot and known deployment reference.
2. Review the Phase 3 diff against `e09453b`, SQL grants, data rights and final test manifest. Take a fresh protected database backup including grants/functions and verify its restore in isolation. The older application-only backup scripts enumerate existing application tables and **do not yet export the new private football schema**; extend and test that coverage before hosted Phase 3 ingestion. Managed whole-database backup recovery is distinct from that application export.
3. Obtain explicit owner approval for migrations 013–014. Apply in order to a cost-neutral approved staging environment if available; do not create a paid preview database. Verify PostgreSQL compatibility, service access and anon/auth denial against the real managed role configuration. Migrations are transactional and do not modify existing public tables or expose the schema.
4. Keep jobs disabled, quotas zero and public features disconnected. Do not run the synthetic seeder on Supabase. The seeder intentionally accepts only local PGlite. Any future real import requires a separate reviewed path and licence check.
5. Verify homepage/news/transfers/media/audio, advertising/admin, fixtures, existing cron authentication and error rates using the Phase 2D runbook. No real notification triggers. Confirm no new anonymous data access and no unexplained provider calls or costs.

For a local demonstration, closing PGlite discards the isolated database. For a later hosted rollback, disable future football jobs first and revert only the future integration deployment. Existing application code does not depend on the new schema; leaving the additive schema private and inactive is safer than deleting evidence. Preserve a backup of the football schema before any approved removal. Do not drop schemas or revert Phase 2D security automatically. Failed migration transactions roll back their own statements; verify migration history before retrying.

Production `6819282` and the earlier recovery target `ddf1691` are unchanged by Phase 3. Selecting an old vulnerable deployment is not a Phase 3 data rollback strategy. Any future emergency rollback follows the then-approved security release runbook and owner assistance where access is required.
