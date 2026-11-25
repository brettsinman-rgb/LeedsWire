# Phase 2D release, authentication migration and recovery

Prepared 25 November 2026 (Australia/Brisbane). **Future procedure only: production migration/deployment needs separate owner approval.** No step below was executed against production during Phase 2D except explicitly read-only inspection/export.

## Baseline and release sequence

Current approved production baseline: `68192825f19d704ed274af8cac4a017a27ff8b66`, Vercel `dpl_Md2SCN5SnbMZPaBaBqvHphy4d9jF`, `https://leedswire-10n62hcji-bretts-projects-5b5f009b.vercel.app`. Use this dependency-patched deployment for rollback. Preserve the older `ddf1691` recovery archive as historical evidence only.

1. Owner approves the reviewed Phase 2D commit, migrations and staged identity cutover. Confirm normal Vercel and Supabase dashboard access, including rollback and SQL editor access, before changing anything.
2. Record current aliases, production commit, environment **names**, cron schedules and the latest completed database backup. Repeat the private application/object exports if data has changed. Keep existing credentials in the owner's approved secret store; never put them in Git, chat, screenshots or test logs.
3. Validate with Node 24: `npm run test:stabilisation`, then `node scripts/run-isolated-regression.mjs --identity`. Both commands make fresh isolated copies with synthetic credentials and blocked external application requests. The identity run uses a simulated Auth service; it does not verify the hosted Auth configuration.
4. Inspect `supabase/operations/security-inventory.sql` against production in a read-only transaction. Compare schema/columns to the captured evidence. Confirm the existing service-role key and API reachability without printing the key. Abort on incompatible drift.
5. After explicit migration approval, apply **only** migrations `010`, `011`, `012`, in that order, using the authenticated Supabase SQL editor (each is transactional). Do not blindly run `supabase db push`: the existing migration-history bookkeeping has not been verified. Do not recreate migrations `001`–`009`. These changes retain existing rows, assets and notification deduplication records.
6. Confirm all application tables are RLS-enabled, anon/authenticated grants revoked, the five ratings views use invoker security, and the new RPCs are service-role-only. Test service-role reads and the new rate/session RPCs using a designated owner-controlled test session. No real supporter notification is a release test. Check the existing 6819282 public site still renders before advancing.
7. Deploy a protected preview using the existing workflow and included allowance, with both notification schedules/sends disabled in the preview environment. Keep the production environment and production cron settings unchanged. Use synthetic credentials for broad regression tests. Any preview using the production database for owner-only login verification must be separately approved; it writes authentication sessions, so it is not a read-only preview.
8. Prefer completing identity provisioning and verification below before the first production release. If the owner explicitly chooses a temporary handover release, release with `LEEDSWIRE_ADMIN_AUTH_MODE=legacy` (also the default), keeping the existing `LEEDSWIRE_ADMIN_PASSWORD`. This is a short handover stage: login uses the same password but issues random, eight-hour, database-revocable cookies. Old `v1` cookies are rejected; the owner signs in again. Confirm the advertising dashboard loads and logout revokes a copied session. The known predictable local legacy password makes this unsuitable as a long-term identity solution; production password reuse is unverified. Complete the identity cutover promptly and do not label the handover stage fully secured.
9. Complete the identity/MFA handover below and explicitly switch `LEEDSWIRE_ADMIN_AUTH_MODE=supabase` only after both a successful owner sign-in and a tested recovery path. Publish through the existing Git/Vercel workflow only after approval; no automatic push/merge is part of this document.
10. Observe normal production requests and scheduled cron execution for at least 15 minutes. Record errors and baseline comparisons. Retain the previous deployment and recovery files throughout the observation period.

### Post-release checks

- Homepage, news, transfers, media, Premier League news, audio and the existing ad-preview page: successful render and links. Verify advertiser destinations separately; this phase does not add missing pages.
- Desktop, tablet and mobile: existing branding, proportional ads, side skins, sponsor backgrounds, popups, fixture information, audio playback, video modal; no hydration errors or horizontal overflow.
- Image optimizer/crest, manifest, worker, robots, sitemap, canonical/OG metadata, GA/Vercel analytics integrations. Do not interpret a script request as proof of analytics account receipt.
- Owner sign-in, read advertising controls, logout; unauthenticated admin/API rejection. Exercise ad writes only if the owner separately approves a reversible test with recorded original values.
- Normal push subscription management with an owner-controlled device only if approved. Never send test messages to real supporters. Existing cron schedules, flags and deduplication records must remain intact; observe natural runs.
- Hosted Auth/TOTP, server-side session expiry and revocation, and actual production rate limits remain release-verification items. Do not run attack simulations against production.

## Identity and MFA handover without owner lockout

The application uses existing Supabase Auth password/TOTP APIs. No new identity service or SDK is required. Supabase's application users are separate from Supabase dashboard accounts; dashboard MFA does not enrol an application user.

1. Keep a working legacy owner session and authenticated Supabase/Vercel dashboard access. Confirm the owner can recover both infrastructure accounts. Do not remove or rotate the legacy password during this handover.
2. In Supabase Auth, privately create the owner's named user with an owner-chosen strong password and verified email. Production currently has **zero** Auth users; account creation was not performed here. Do not open public signup or add supporter accounts as part of this work.
3. Record the user's UUID privately. Using the privileged SQL editor, authorise only that UUID:

   ```sql
   insert into public.leedswire_admins (user_id, enabled, require_mfa)
   values ('OWNER_AUTH_USER_UUID', true, true);
   ```

   Replace the placeholder only after verifying the user. User-editable profile metadata never grants administrator access.
4. Enrol and verify a TOTP factor through the official Supabase Auth enrol → challenge → verify workflow in an owner-controlled local session. This requires a small enrolment client/operator step during the approved cutover; the advertising site intentionally has no new self-service registration or MFA setup feature. Use the documented [Supabase TOTP workflow](https://supabase.com/docs/guides/auth/auth-mfa/totp). Keep the seed/QR and any returned tokens private; never paste them into this conversation. Store the authenticator's recovery material securely using existing facilities. TOTP is included; do not enable paid phone MFA.
5. With the new mode in the approved preview or controlled local integration check, verify email + password + valid code opens advertising controls, wrong/missing code fails, an unlisted user fails, logout revokes the application cookie, and disabling the allowlist row denies an existing session. Do not change advertising settings or trigger notifications during this check.
6. Set the production mode to `supabase` only after these checks pass. There is **no automatic legacy fallback** on Auth errors, missing users or bad codes. An existing verified factor requires MFA even if an operator temporarily changes `require_mfa`.
7. Verify from a fresh browser while dashboard recovery access remains open. Record completion. Later retirement of the legacy secret requires its own owner-authorised credential/configuration change; it is not part of Phase 2D.

The application retains only a hash of the random cookie token, user/session UUIDs, assurance level and timestamps. Supabase access and refresh tokens are not persisted or given to the browser. Expiry is absolute eight hours, not sliding. Every administrative request checks the database, enabled allowlist, confirmed/unbanned user, upstream Auth session and MFA requirement. Removing the Auth session, disabling the allowlist entry or revoking the app session takes effect on subsequent requests. In-flight requests can finish.

### Emergency access and revocation

Use the authenticated infrastructure account, not an undocumented web backdoor. These are future privileged operations, not Phase 2D executions:

```sql
-- Immediately deny this administrator on subsequent requests.
update public.leedswire_admins set enabled=false where user_id='OWNER_AUTH_USER_UUID';
update public.admin_sessions set revoked_at=now() where user_id='OWNER_AUTH_USER_UUID' and revoked_at is null;
-- Revoke every application administrator session if required.
-- update public.admin_sessions set revoked_at=now() where revoked_at is null;
```

For lost TOTP, first verify the owner's identity through their existing protected infrastructure account. Revoke sessions, repair/re-enrol the factor through supported Auth administration, then re-enable the allowlist. Do not lower MFA permanently or put a reset endpoint on the public site. If cutover fails, explicitly return the auth mode to `legacy` with the retained password and redeploy the reviewed hardened code, or use the baseline deployment rollback below. Record this as temporary degraded authentication. A backend outage fails closed; restoring legacy mode still requires the session database in the hardened application.

## Code rollback

For a critical regression, stop promotion and use Vercel **Instant Rollback** to `dpl_Md2SCN5SnbMZPaBaBqvHphy4d9jF` / commit `6819282`. Verify aliases actually resolve to that deployment, then check public pages, advertising, admin login and natural cron runs. This retains the dependency security patch but temporarily loses Phase 2D application protections. Repair and re-release promptly; do not describe that state as fully secured.

**Do not reverse the database migrations as part of an ordinary code rollback.** They preserve the existing service-role CRUD paths used by 6819282; the new tables/RPCs can remain. Keep tightened ratings permissions, RLS and storage policies. An actual migration incompatibility requires inspecting the failed transaction and the exact permissions involved. Do not restore broad anonymous access, drop tables or restore an old database just to undo application code.

## Verified recovery files and repeatable drill

Private local directory, outside Git: `../phase2d-backups/production-6819282/` (directory mode 0700; private exports mode 0600). Contains:

- Complete Git bundle and tracked-source/assets archive for 6819282; restored clone passes `git fsck --full`.
- `application-data.private.json`: read-only logical snapshot of the 11 application tables and storage object/bucket catalogue. Contains push endpoints/keys and operational data; do not publish it.
- `objects/`: all 41 storage objects, 12,147,454 bytes; `restored-objects/` is a second local copy verified against SHA-256 hashes.
- Private object manifest and `checksums.json`; keep these with the export. The original Phase 2A recovery directory remains intact.

Repeat code restoration into a **new** destination:

```sh
git bundle verify ../phase2d-backups/production-6819282/repository-recovery.bundle
git clone --branch release/phase2c-dependency-security ../phase2d-backups/production-6819282/repository-recovery.bundle ../leedswire-recovery-new
git -C ../leedswire-recovery-new fsck --full
```

For a new data export, use the existing authenticated CLI and a private output directory:

```sh
umask 077
supabase db query --linked --project-ref khpbulawzqhhnwvrsegs --file supabase/operations/recovery-export.sql --output json > PRIVATE_NEW_DIRECTORY/application-data.private.json
node scripts/backup-storage-readonly.mjs PRIVATE_NEW_DIRECTORY/application-data.private.json PATH_TO_EXISTING_ENV_FILE PRIVATE_NEW_DIRECTORY
node scripts/restore-application-snapshot.mjs PRIVATE_NEW_DIRECTORY/application-data.private.json
```

The first two commands only read production. The third uses embedded PostgreSQL locally, compares all table contents, then applies candidate migrations locally. It cannot connect to production. The export is a transaction-consistent database snapshot; object bytes are fetched afterwards. Avoid concurrent asset changes during a future drill, and investigate size/hash differences. Application checks do not replace a full managed database backup: Auth, managed roles/extensions, storage service behaviour and account configuration are separate boundaries.

### Hosted database/object disaster recovery (not exercised)

Seven completed physical daily backups were verified in Supabase, latest `2026-11-24T18:00:46.518Z` (25 November 04:00:46 AEST). PITR is disabled. The catalogue demonstrates availability, not a successful managed restore or a guaranteed recovery time. [Database backups do not include object bytes](https://supabase.com/docs/guides/platform/backups).

Owner actions: confirm account entitlement/retention and restore access; agree an acceptable recovery point (daily backups can lose approximately one day's DB changes) and recovery time; store encrypted off-device copies of the application export, object archive and configuration using an existing approved location. FileVault/off-device encryption and independent configuration recovery were **NOT VERIFIED**. No paid backup feature was enabled.

In a real incident, prefer an isolated target only if available within existing allowance and separately authorised. Restore the managed database using the supported Supabase process; restore object bytes through the Storage API with their original paths and content types, not by blindly inserting storage metadata rows. Verify rows, policies, functions, file checksums and ad references. Before enabling any scheduler, reconcile restored notification events against actual deliveries so an older snapshot cannot cause duplicate supporter messages. Production recovery, spending or changes to delivery settings require owner involvement. Never run the live site against a recovery copy with push enabled during the drill.

Configuration: Git preserves `vercel.json`, source configuration, cron definitions and branding; Vercel retains deployed configuration and previous deployments. The existing local `.env.local` was neither moved nor modified. Its correspondence to every production secret is not proven. The owner must maintain an independent encrypted configuration record and account recovery access; do not fetch secrets merely to populate this report.
