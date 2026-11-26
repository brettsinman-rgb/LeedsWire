# Phase 9D — Migration approval checkpoint

26 November 2026 · Australia/Brisbane · Approved application candidate: **65058bb**. The Phase 9C report and release runbook have been read; Stage A preparation is approved. The owner subsequently approved production migrations 010–018 only. See the [migration execution report](phase-9d-migration-completion.md) for current results. Hosted Auth cutover and deployment remain unauthorised.

## Owner-approved recovery decision

The owner explicitly approved local-only backup storage, accepted the associated risk, and removed off-device recovery as a mandatory release blocker on 26 November 2026. This supersedes the earlier Phase 9D requirement to stop migrations solely for lack of an independent copy.

**Off-device recovery remains outstanding. Two copies on this Mac are not independent disaster recovery.** Device loss, theft, hardware failure or compromise may affect both the encrypted images and the separate local password file. No independent recovery is claimed. This accepted risk is not a mandatory release blocker and will not be raised as a new approval condition.

The original verified image remains untouched. The clearly named folder **`/Users/brettinman/Desktop/LeedsWire Backups`**, outside the development repositories, contains:

- `LeedsWire-Recovery-2026-11-26.dmg`: an additional encrypted copy of the original Phase 9C recovery image. SHA-256 matches the original; read-only reopening, all 41 object checksums and application/migration restoration pass.
- `LeedsWire-Pre-Migration-65058bb-2026-11-26.dmg`: refreshed AES-256 pre-migration checkpoint, including current production application data, storage bytes/catalogue, fresh Supabase configuration, an existing local environment reference, and complete Git history containing **65058bb** and production **6819282**.

The existing recovery password stays in its separate private file outside the backup folder; it was never displayed, committed or copied into either image. The local environment reference is not a verified complete Vercel production-secret export. These are application recovery archives, not claims of a full managed Supabase physical restore.

## Current preflight and rehearsal

- Production application schema, columns/defaults, constraints, indexes and feature-object absence still match Phase 9C. The preceding Phase 9D permission inventory also matched Phase 9C exactly. There is no migration-history table; 010–018 remain outstanding.
- Fresh transaction-consistent snapshot: **26 November 2026, 14:59:12 AEST**, **368 rows across 11 application tables** and **41 storage objects**. Object bytes were downloaded read-only and checksum-verified. Normal production operation continues; no ad or notification records were edited.
- All nine migration files retain their rehearsed SHA-256 hashes. Rehearsal verifies original row contents, foreign keys, service access, public-role denials, a failed migration transaction rollback and a second local restore. Managed Auth/Storage boundaries remain local stubs; hosted post-migration compatibility checks are still required.
- The approved Node 24 build and production-isolation evidence from 65058bb remain applicable: no application code/design changes in Phase 9D. The fresh checkpoint includes this approved candidate, closing the older archive's a139bed-only candidate limitation.

Evidence: [preflight](phase-9d-evidence/preflight.json), [additional encrypted copy](phase-9d-evidence/additional-local-copy.json), [restoration from that copy](phase-9d-evidence/additional-copy-rehearsal.json), [refreshed storage](phase-9d-evidence/refreshed-storage.json), [refreshed encrypted checkpoint](phase-9d-evidence/refreshed-encrypted-recovery.json), [refreshed-checkpoint rehearsal](phase-9d-evidence/refreshed-checkpoint-rehearsal.json).

## Exact production migration sequence — owner approved 26 November 2026

Target: existing Supabase project **`khpbulawzqhhnwvrsegs`**. Use the authenticated SQL interface to execute each complete transactional file individually, in this exact order. Verify file hashes against the attached rehearsal evidence before execution.

| Order | File | Intended effect |
|---|---|---|
| 1 | `010_restrict_application_permissions.sql` | Enable ads RLS and tighten public-role permissions; preserve service CRUD and public ad downloads. |
| 2 | `011_admin_sessions_and_request_limits.sql` | Add private administrator/session/rate-limit storage and RPCs; do not provision an owner or switch login mode. |
| 3 | `012_bind_push_subscription_keys.sql` | Add ownership-bound subscription RPC; preserve existing subscriptions. |
| 4 | `013_football_foundation.sql` | Add private football entities/provenance; no provider permission or real/synthetic seed. |
| 5 | `014_football_ingestion.sql` | Add jobs/budget structures; no scheduled provider activation. |
| 6 | `015_daily_player_game.sql` | Retain parked game storage and automation; no navigation/homepage promotion. |
| 7 | `016_matchday_centre.sql` | Add private match/cache/summary storage and service RPC. |
| 8 | `017_match_reviews.sql` | Add review publication storage; no demonstration review seeded. |
| 9 | `018_score_predictor.sql` | Add predictions/reconciliation trigger; no predictions, ingestion or guest access enabled. |

Approval scope: **apply these nine migrations only**, one at a time, stop immediately on failure/unexpected drift, record each outcome, and run read-only post-migration compatibility checks. Reconfirm schema/backup freshness before execution; a changed schema requires review rather than blindly applying files.

After the security migrations and at completion, verify service-role access, public-role denials, row/storage preservation, public ad delivery and the functioning production website. Normal production cron activity can update notification records during the window; distinguish those updates from migration effects. No real supporter notification will be triggered as a test.

Do not use blind `db push`, rerun 001–009, reverse security improvements, drop schemas, delete data or restore broad anonymous access. A failed file rolls back its own transaction; earlier successful migrations remain. Migration 018 installs an active scoring trigger even with the Predictor UI disabled. No provider licence or quota is seeded; Stage A leaves expanded features disabled.

**This request does not authorise:** Auth settings/user/factor changes, administrator allowlist provisioning or login cutover, credential rotation, merge/push, protected-preview deployment, production deployment, new providers/subscriptions or spending. Those steps retain their own approval boundaries.

## After migration approval and verification

**Superseded authentication prerequisite:** the owner subsequently deferred new Auth/MFA setup and approved temporary hardened legacy mode for initial release. Use the [current Phase 9E preview plan](phase-9e-administrator-preview-preparation.md). The original Supabase-mode steps below are retained for when identity setup resumes.

Continue one owner action at a time: approve exact hosted Auth URL changes; privately provision the named owner and TOTP; verify recovery; approve preview-only configuration/workflow and necessary session writes; prove owner access and staged public flows through the protected preview. The current production administrator login remains unchanged until replacement access is verified and cutover is separately approved.

Preview profile remains `LEEDSWIRE_MATCHDAY_MODE=disabled`, `LEEDSWIRE_PREDICTOR_ENABLED=false`, all preview push-send flags false, no isolation/demo flags or test credentials, and Supabase administrator mode only after verified enrollment. Production notification flags/schedules remain unchanged. Review displays its existing empty state; Guess the Player stays off the homepage/navigation/sitemap. No redesign or feature addition is proposed.

Production **6819282** remains the intended application rollback target, subject to availability and compatibility. Use the [approved rollback procedure](phase-9c-release-runbook.md); do not undo tightened database permissions in an ordinary application rollback.

**A$0 additional expenditure. Explicit owner approval received for these nine production migrations only; see the execution report for results.**
