# Phase 9C — Hosted release preparation

26 November 2026 · Australia/Brisbane · Approved starting point: **a139bed**.

**Preparation complete. NO-GO for deployment today; GO for owner review of the staged release procedure.** Required production writes were deliberately not performed. The remaining work is the controlled migration/authentication/release window, not another design or feature phase. Expanded football permissions need not block the staged website/security release.

## 1. Hosted verification

- **PASS, owner verified today:** production is **6819282**, Ready / Latest / Current Production, branch `main`, `www.leedswire.com`. Retained reference: `dpl_Md2SCN5SnbMZPaBaBqvHphy4d9jF`; owner matched its dashboard prefix. Previous deployments remain retained. This active release is the intended rollback target; its Instant Rollback eligibility must be checked once superseded.
- **PASS, owner verified today:** Vercel Pro, Next.js, Node 24.x, root `./`, no build/install/development/output overrides; Elastic build, next allocation 4 vCPU / 8 GB; rolling releases disabled, production prioritisation enabled. Fluid Compute, iad1, Standard protection and 12-hour skew protection were verified **25 November**, not re-inspected today; owner reports no settings changes. Saved Vercel API access still returns 403. No bypass was attempted.
- **PASS, direct read-only checks:** PostgreSQL 17.6, Singapore region; existing public `ads` bucket and 41 objects. Fresh permissions exactly match Phase 2D’s inventory. Four ad tables still lack RLS but anonymous/authenticated CRUD is already revoked. Ratings retain broad public-role permissions; migration 010 is required. Push tables retain RLS/restricted access. Service role bypasses RLS; anon/authenticated do not. No explicit API-schema override was found on the authenticator role; the full exposed-schema dashboard configuration is **NOT VERIFIED**.
- **PASS:** production homepage, news, transfers, media and audio return 200; unauthenticated advertising administration redirects to login. No production sign-in, ad mutation, notification send or cron trigger was performed.

Evidence: [hosted database summary](phase-9c-evidence/hosted-verification.json), [owner Vercel verification](phase-9c-evidence/vercel-owner-verification.json), [public availability](phase-9c-evidence/production-http.json).

## 2. Migration readiness

**PASS locally; 010–018 remain outstanding in production.** There is no `supabase_migrations.schema_migrations` history table. Existing application columns, defaults, nullability, constraints and indexes match the 001–009 local base exactly. New admin tables/push ownership function and `football`/`games` schemas are absent. Use structural verification and individual reviewed files, not a blind `db push` or re-execution of 001–009.

| Order | Migration | Existing-platform impact |
|---|---|---|
| 010 | Restrict application permissions | Enables ads RLS; removes broad ratings grants/policies; preserves service CRUD and public asset downloads. |
| 011 | Admin sessions/request limits | Adds private allowlist, revocable sessions and limits; needed before candidate admin/API use. |
| 012 | Push subscription key binding | Preserves existing subscriptions; prevents ownership replacement. |
| 013 | Football foundation | Adds private provenance/entities; no real/synthetic provider data or licence granted. |
| 014 | Football ingestion | Adds disabled jobs/budgets; no quota activation. |
| 015 | Daily player game | Retains parked game storage and automation, without public navigation. |
| 016 | Matchday Centre | Adds private match/cache/summary storage and service RPC. |
| 017 | Match reviews | Adds review storage/publication; no demo review seeded. |
| 018 | Score Predictor | Adds private guest predictions and automatic reconciliation trigger. |

A fresh **368-row / 11-table** production snapshot restored locally; all 010–018 applied and every original row remained identical. Foreign keys were revalidated. Service-role reads still work; anonymous/authenticated reads are denied. A deliberately failed 010 transaction rolled back to its original RLS state. A second local database archive restored correctly. The same rehearsal passed using files reopened from the encrypted backup. This is PostgreSQL 17 application compatibility, **not a full managed Supabase restore**; Auth/Storage service boundaries use local stubs.

Evidence and exact migration hashes: [migration rehearsal](phase-9c-evidence/migration-rehearsal.json), [encrypted-source rehearsal](phase-9c-evidence/encrypted-migration-rehearsal.json).

## 3. Administrator cutover

**Hosted prerequisites verified:** zero application Auth users, zero Auth sessions, zero verified TOTP factors. TOTP enrollment and verification are enabled; email confirmations are enabled. Auth site URL is currently **`http://localhost:3000`**. No custom SMTP is recorded in the pulled configuration; delivery/recovery has not been demonstrated. Application MFA is separate from dashboard MFA.

After explicit write approval: apply 011; retain existing password and working infrastructure access; correct Auth’s site/approved redirect URLs; privately provision the named owner; allowlist only the verified UUID with `require_mfa=true`; enroll and verify TOTP in an owner-controlled session. Then prove login/rejection/logout/revocation and recovery using a protected preview before changing production auth mode. **Never switch to Supabase mode while the owner/factor is unprovisioned.** See the [exact release and cutover sequence](phase-9c-release-runbook.md).

A temporary hardened legacy handover remains possible only by explicit owner choice. It must be labelled temporary; there is no automatic legacy fallback in Supabase mode. No password, key, user or factor was changed during Phase 9C.

## 4. Recovery status

- **PASS:** seven completed daily physical backups; latest **26 November 2026, 04:00:44 AEST**. PITR disabled. This establishes availability, not a completed physical restore. [Supabase confirms database backups exclude Storage object bytes](https://supabase.com/docs/guides/platform/backups).
- **PASS:** all **41 objects / 12,147,454 bytes** downloaded read-only and restored with matching hashes.
- **PASS:** AES-256 encrypted macOS recovery image created, reopened read-only, and all **95 captured files** matched. The Git bundle restored and passed `git fsck --full`; both **6819282** and **a139bed** are present. Image is now unmounted.
- **PARTIAL:** archive includes the fresh application snapshot, storage bytes/catalogue, Supabase config snapshot and existing local environment reference. The local environment file is **not a verified complete production Vercel secret export**. Current configuration/account-recovery access must be confirmed before cutover.
- **OUTSTANDING, owner decision:** keep the encrypted image on this Mac; no off-device copy was made. Its password is in a separate permission-restricted local file, never in Git/chat/logs. Both remain on the same device. Managed backups and retained deployments remain available; independent recovery can be improved later without buying a service.

Private locations and recovery commands are in the runbook. [Encryption/recovery evidence](phase-9c-evidence/encrypted-recovery.json). Earlier recovery bundles/checkpoints were preserved.

## 5. Feature configuration and validation

The staged profile sets **Matchday mode `disabled` and Predictor `false`**. Original navy homepage, news/transfers, ads, club fixture tile, media and audio remain; the new Matchday/Review routes use their existing unavailable/empty states. The integrated predictor remains implemented but unavailable until activated. Commercial/retention permission and quota-reset uncertainty therefore gate expanded football features, not unrelated improvements.

Phase 9B’s adapter, cache, attribution and conflict suppression are unchanged. No additional football API calls were made. Its forecast remains **1,275 requests/month**; reset date and manual budget-reset ownership must be confirmed before activation. An expired shared budget can block full-time notification lookups in provider mode, so do not enable that mode early. Preserve existing notification cron definitions/flags; no real notifications were tested.

Guess the Player stays absent from homepage, navigation and sitemap. Its retained local store now also rejects `VERCEL_ENV=production`, even if isolation flags are accidentally copied. This two-line security guard is the only application behaviour change in Phase 9C; the game’s normal local/hosted operation is retained.

**PASS:** Node 24 production build/TypeScript, targeted lint, 12 game regressions and eight built-production isolation checks. The Review visibly displays its empty state with no iframe; demo football/predictions and the parked local game store are rejected in production. No demo review is seeded by migration 017. Test environment files, mock network hooks and test credentials must still be excluded from actual Vercel configuration.

Evidence: [build](phase-9c-evidence/build.log), [game regressions](phase-9c-evidence/game-tests.log), [production isolation](phase-9c-evidence/production-isolation.json). Reused recent Phase 9B/2D evidence for unchanged functionality rather than repeating the comprehensive audit.

## 6. Genuine remaining release blockers / owner actions

1. Approve the staged release profile, exact final commit and migration window. Review deployed environment **names and intended modes privately**, verify real configuration/recovery access and protected preview availability. Vercel API access remains unavailable to the agent; owner operation is required unless normal login is restored.
2. Execute the approved outstanding migrations and hosted service/asset compatibility checks. None has been applied here.
3. Provision and verify owner Auth/TOTP and recovery before cutover, including correcting the localhost Auth URL. Alternatively, explicitly approve a short hardened legacy handover; do not mistake it for completed MFA.
4. Keep expanded football commercial/retention permission, quota boundary and guest-prediction privacy as **feature activation gates**. Existing publisher/asset/analytics rights and privacy records remain owner-managed outstanding requirements from Phase 2D; they were not re-audited and are not newly asserted technical blockers for the unchanged content/security patch.
5. Complete protected-preview owner acceptance and confirm the retained baseline/rollback access during the release window. Current deployed secret values, real Auth recovery, physical restore and post-release monitoring cannot be claimed as verified by local tests.

Off-device backup, paid PITR, supporter accounts, additional providers and other enhancements are **not new requirements for this preparation phase**. No purchase is proposed.

## 7. Deployment and rollback sequence

Use the [nine-step runbook](phase-9c-release-runbook.md): read-only hosted preflight → refreshed encrypted recovery checkpoint → individually approved migrations → preview-first owner authentication cutover → protected preview → owner acceptance → separately approved production release → monitoring → rollback on critical regression. No merge, push, migration, Auth enrollment or deployment is authorised by this report itself.

## 8. Recommendation

**GO for owner acceptance of Phase 9C preparation. NO-GO for production deployment until the above operational gates are completed and the owner authorises the release.** A staged release avoids waiting on expanded football rights; it does not bypass essential database, administrator or recovery checks. **A$0 additional expenditure; no subscriptions or production changes.**
