# Phase 9C — Controlled release runbook

Prepared 26 November 2026. **Future execution requires owner approval.** Phase 9C itself made no production database/configuration changes, Auth enrollment, merge, push or deployment. Work from the approved Phase 9C commit; record its full hash before any release action.


> **Current owner decision — 26 November 2026:** Phase 9E permits the existing password for the initial release using the already-hardened `LEEDSWIRE_ADMIN_AUTH_MODE=legacy` implementation. Owner Auth provisioning/MFA is deferred and is not a gate for this temporary profile. Preserve the password, session security and disabled public sign-ups. Follow the [current compatibility/preview sequence](phase-9e-administrator-preview-preparation.md); production deployment still needs approval. Historical Supabase-mode steps below apply only when that work resumes.

## Release profiles

| Configuration | Stage A: website/security release | Later expanded football activation |
|---|---|---|
| `LEEDSWIRE_MATCHDAY_MODE` | `disabled` | `provider`, only after rights/quota approval |
| `LEEDSWIRE_PREDICTOR_ENABLED` | `false` | `true` after ingestion/guest-privacy gates |
| `LEEDSWIRE_ADMIN_AUTH_MODE` | `supabase` **after proven owner enrollment**; `legacy` only for an explicitly approved temporary handover | Keep proven identity mode |
| `LEEDSWIRE_GAME_STORE` | Unset; retained game uses hosted RPC | Same; no homepage/nav/game hub promotion |
| Isolation/demo flags and local store paths | Unset: `LEEDSWIRE_ISOLATED_TEST`, `LEEDSWIRE_GAME_LOCAL_DIR`, `LEEDSWIRE_MATCHDAY_LOCAL_DIR`. No test `NODE_OPTIONS` preload. | Same |
| Existing Supabase/provider/push/admin/analytics configuration | Preserve real values privately; no rotation or copying from a regression environment | Same |

Vercel must expose its genuine system environment (`VERCEL_ENV=production` on the production target); do not spoof it. Keep Node 24 and the verified framework/build settings. No `.env.local`, fake service key, test password or fixture-network hook may be uploaded. Check secret presence and intended modes privately without recording secret values.

Stage A keeps the original navy homepage, news/transfers, advertising, Up Next club fixture tile, media/audio, parked game functionality and the new feature routes. Matchday uses its existing unavailable state, Review its existing empty state, and Predictor remains unavailable. No new placeholder design or fake records are needed. The integrated predictor can be enabled later through the existing configuration once its gates pass.

Keep `vercel.json` notification schedules: daily brief `30 10 * * *` / `30 11 * * *`, full-time monitor `*/3 * * * *`; retained game schedule `15 3 * * *`; prepared Matchday schedule `*/5 * * * *` performs no ingestion in disabled mode. Existing notification flags stay unchanged in production. Preview sends must be disabled. No cron endpoint should be manually invoked to send a real notification.

## Exact release sequence

1. **Read-only hosted preflight.** Owner confirms dashboards/recovery access, current deployment **6819282**, candidate hash, retained baseline and production branch. Confirm deployed environment compatibility, actual API exposed schemas, Standard preview protection and service limits. Do not expose `football` or `games` through the Data API. Recheck schema signatures and absence/presence of migrations; production has no migration-history table, so do not infer state from CLI bookkeeping. Confirm source permissions/reset boundary only if choosing expanded activation; otherwise retain Stage A. Current saved Vercel API login returns 403: use normal login restoration or owner-operated dashboard, never a protection bypass.

2. **Recovery checkpoint.** Confirm a current completed physical database backup; freeze owner ad edits during the logical/object export to avoid inconsistent assets. Refresh the 11-table/object snapshot if data has changed; if feature schemas now exist, expand the logical export to include them, admin/security state, prediction/delivery history and relevant Auth recovery. The current exporter is explicitly a pre-migration 11-table exporter. Preserve deployed/candidate code, storage bytes/content types, current real configuration and protected account access. Encrypt and verify restoration. Owner currently chooses a local encrypted copy; record that device-loss limitation and agreed recovery point/time. Do not silently activate PITR, clone a paid project or purchase storage.

3. **Apply only approved missing migrations**, individually: `010_restrict_application_permissions.sql` → `011_admin_sessions_and_request_limits.sql` → `012_bind_push_subscription_keys.sql` → `013_football_foundation.sql` → `014_football_ingestion.sql` → `015_daily_player_game.sql` → `016_matchday_centre.sql` → `017_match_reviews.sql` → `018_score_predictor.sql`. Each file is transactional. Match hashes to the rehearsal evidence. Record each success privately. **Stop on the first error**; do not continue/retry blindly or rerun 001–009. Reinspect for partial prior work before retrying. Confirm service-role reads/required CRUD, public-role denials, existing ad byte delivery and public pages. Preserve all subscriptions/deduplication records. Migration 018 installs an active reconciliation trigger; the predictor UI flag does not disable that trigger. No provider licence, quota or synthetic seed should be inserted for Stage A.

4. **Prepare administrator cutover without lockout.** Keep the existing production site and password unchanged, with authenticated Supabase/Vercel dashboard sessions available. Correct Auth site URL to `https://www.leedswire.com` and narrowly allow only required owner recovery/preview redirect URLs; it currently points to localhost. Confirm an existing no-cost email recovery path before relying on it. Privately create/confirm the named owner Auth user, verify its UUID, then insert that UUID into `public.leedswire_admins` with `enabled=true, require_mfa=true`. These are future production writes, not Phase 9C actions. Enroll and verify TOTP using an owner-controlled session through the [official enroll → challenge → verify workflow](https://supabase.com/docs/guides/auth/auth-mfa/totp); never paste passwords, QR seeds, codes or tokens into chat. Dashboard MFA is separate. Keep authenticator recovery material privately using existing facilities. No phone MFA or new mail subscription is required by this plan. Leave production auth mode unchanged while testing.

5. **Protected preview.** Only after explicit approval to push the reviewed candidate branch, use the existing Git/Vercel workflow to build a protected preview. Do not merge/push `main`: the integration can deploy production automatically. Use Stage A with `LEEDSWIRE_ADMIN_AUTH_MODE=supabase` in preview, the existing approved hosted backend and all preview notification sends disabled. A preview login writes Auth/app sessions and rate-limit state; approval must cover that, even though ad controls are tested read-only. If a safe isolated hosted backend already exists within current allowance, it may be used with separate approval; none was created here. Never use a demo seed against production.

6. **Owner acceptance.** In a fresh/private browser: verify correct password + TOTP opens advertising controls; wrong/missing code and unlisted user fail; logout/replay fails; absolute expiry/revocation and recovery have an agreed controlled check. Confirm infrastructure access still works. If enrollment or recovery fails, keep production mode unchanged and repair the preview; do not remove the legacy secret. Check homepage/no Daily Challenge or Play link, news/transfers, ad placements/downloads/links, Up Next fixture and disabled predictor message, Matchday unavailable state, Review empty state with no demo/video, media/audio, mobile/tablet/desktop, SEO and analytics configuration. Expanded activation additionally needs real matching/locking/scoring checks. No real supporter notification is an acceptance test. Record owner acceptance of the exact commit/profile.

7. **Controlled production release.** Obtain final explicit approval for merge/push/deployment and the production authentication mode. Prefer proven Supabase/TOTP mode. A temporary hardened legacy mode needs explicit owner acceptance and a scheduled follow-up; preserve the existing password and eight-hour/revocable session protections. Deploy through the existing authorised workflow; no new project/plan. Confirm production resolves to the intended commit and real environment. Immediately verify the retained **6819282** deployment is still available as an Instant Rollback target; record its eligibility now that it has been superseded. If the baseline is unavailable, stop further activation and resolve recovery access.

8. **Post-release monitoring.** Check the public/owner flows above and production errors for at least 15 minutes plus subsequent normal scheduled runs. Observe existing notifications naturally; inspect status/deduplication and failures without sending a manual message. In Stage A, verify Matchday cron returns disabled and makes no provider calls, Predictor creates no guest records, and Review remains empty. For later activation, begin with a small monitored ingestion batch, check actual account usage before/after, preserve the notification reserve and verify prediction settlement on a naturally confirmed result. No separate scoring cron is required. Reconcile/reset the budget before the verified allowance boundary; it never renews itself.

9. **Rollback on critical regression.** Stop promotion/activation and use owner-operated Vercel Instant Rollback to **6819282 / `dpl_Md2SCN5SnbMZPaBaBqvHphy4d9jF`**. Verify aliases, retained environment, public pages, ads, owner access and cron definitions. [Vercel restores the target deployment’s environment and cron definitions](https://vercel.com/docs/instant-rollback); check any project-wide cron disabling separately. **Keep additive schemas, predictions/audit history and tighter RLS. Do not undo migrations or restore anonymous permissions.** The baseline retains dependency security fixes but temporarily loses newer application protections; repair and re-release promptly. `ddf1691` is historical recovery only, not the preferred target.

## Failed migration, Auth or data recovery

- A failed transactional migration rolls back its own changes; earlier successful files remain. Record the error privately, inspect current objects, verify the old site and service access, correct the precise incompatibility locally, rehearse and seek approval for the corrected file. Do not drop schemas or restore an old database merely to undo code. The local 010 failure rehearsal confirmed rollback of its RLS changes.
- If Auth cutover fails, use the existing protected infrastructure accounts. Keep/restore the reviewed hardened code’s explicit legacy mode only as an owner-authorised temporary fallback, or roll back the deployment. Backend failure still denies the hardened application: legacy mode is not a database-outage backdoor. For lost TOTP, revoke app/upstream sessions through privileged administration, repair/re-enroll the factor, and verify before re-enabling the allowlist. Do not weaken MFA permanently. Hosted recovery must be demonstrated before claiming cutover complete.
- If ingestion/scoring corrupts new data, stop Matchday jobs. An authorised database operator may temporarily disable `predictor_match_changes`; turning off only the Predictor UI does not stop reconciliation. Preserve observations/audit history and reconcile before re-enabling. Do not change the existing notification schedules as a side effect.
- For actual data loss, use the supported managed database recovery process with owner approval and downtime planning, then restore missing storage bytes via Storage API at original paths/content types. [Physical DB backups do not restore deleted object bytes](https://supabase.com/docs/guides/platform/backups). Reconcile already-delivered notifications against restored event records before resuming schedulers; an old snapshot must not resend supporter messages.

## Local encrypted checkpoint

Image: `/Users/brettinman/Desktop/Clubwire_Leeds/phase9c-recovery/LeedsWire-Recovery-2026-11-26.dmg`.

Password file: `/Users/brettinman/Desktop/Clubwire_Leeds/phase9c-recovery-key/LeedsWire-Recovery-2026-11-26.password.txt`. Keep private and separate from the image; never paste its contents into chat or commit either file. The owner chose to keep both on this Mac for now. This is not off-device disaster recovery.

Open the image in Finder and enter the password privately, or use `hdiutil attach -readonly -nobrowse` with the image path and its private password prompt. The volume contains:

- `repository-a139bed.bundle`: complete history with approved a139bed and deployed 6819282. Clone into a **new** isolated directory, verify `git fsck --full`, and select the needed commit. It predates the small Phase 9C guard change; refresh candidate code backup before releasing that change.
- `application-data.private.json`, `readiness.json`, storage object bytes/metadata and checksum manifest. `storage/restored-objects` was the verified second local copy, not a remote restore.
- Supabase configuration snapshot and `configuration/local-env-reference.private`; the latter is not a complete verified Vercel secret backup. No hosted Auth users existed at capture. Do not treat this as a complete physical managed-project restore.

The offline rehearsal can be repeated from the mounted volume:

```sh
node scripts/rehearse-release-recovery.mjs \
  /Volumes/LeedsWire-Recovery/application-data.private.json \
  /Volumes/LeedsWire-Recovery/readiness.json \
  /tmp/leedswire-private-rehearsal-report.json
```

This script has no network or hosted database connection. It imports into disposable PostgreSQL, compares live schema signatures, applies 010–018 locally, checks permissions and reopens a second local archive. Keep all recovered application environments offline with push disabled. Eject the image after use. Original Phase 2D/9 recovery checkpoints remain untouched.
