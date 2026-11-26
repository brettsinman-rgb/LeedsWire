# Phase 9D — Production migration completion

26 November 2026 · Australia/Brisbane · Supabase project `khpbulawzqhhnwvrsegs`.

**All nine approved migrations committed successfully, individually and in order.** Production remains on the owner-verified **6819282** baseline. No website deployment, administrator cutover, credential rotation, provider activation or additional expenditure occurred.

## Migration results

| Migration | Result | Verification |
|---|---|---|
| 010 — application permissions | PASS | Existing tables protected by RLS; public grants removed; service CRUD and public ad downloads preserved. |
| 011 — admin sessions and request limits | PASS | Private tables and service RPCs present; no administrator or session provisioned. |
| 012 — push ownership binding | PASS | Service-only ownership RPC installed; subscriptions unchanged. |
| 013 — football foundation | PASS | Private foundation installed; only four position reference labels seeded. |
| 014 — ingestion structures | PASS | Private job/budget structures installed; no jobs, quota or provider activation. |
| 015 — retained player game | PASS | Private game storage/RPC installed; no challenges, attempts or public navigation changes. |
| 016 — Matchday Centre | PASS | Private match/cache structures and service RPC installed; no match data inserted. |
| 017 — Review | PASS | Private review structures/RPC installed; no reviews, presenters or demonstration content inserted. |
| 018 — Score Predictor | PASS | Private predictor structures/RPC and reconciliation trigger installed; no guest/prediction records inserted. |

Each exact approved SHA-256 was checked before execution. Each file's own `BEGIN`/`COMMIT` transaction ran separately through the existing authenticated Supabase CLI. After each file, read-only checks confirmed expected tables/functions, restricted public access, preserved original records and storage catalogue, and unchanged Auth user/session counts. No migration was retried, skipped, rewritten or rolled back. No migration-history table was created; the recorded file hashes and observed schema establish execution state.

## Compatibility and security

- **PASS:** all 368 pre-existing rows across 11 application tables preserved, except the existing full-time monitor's routine `evaluation.evaluatedAt` timestamp. No content, subscription, audit or delivery record changed during the checks.
- **PASS:** all 41 storage objects/bucket metadata preserved; all 41 publicly downloaded asset bytes match the refreshed backup SHA-256 checksums, both after 010 and after 018.
- **PASS:** service-role REST reads return 200 for all 11 original tables. Their SELECT/INSERT/UPDATE/DELETE grants remain available. Existing notification RPC execution remains service-only. The 6819282 source uses this service role for ads, ratings and notifications.
- **PASS:** homepage, news, transfers, media and audio return 200; unauthenticated `/admin/ads` redirects to the existing login. These are availability/access checks, not a new browser-design acceptance test.
- **PASS:** all 53 application tables have RLS and deny anonymous/authenticated table privileges. All 34 application functions checked deny anonymous/authenticated execution. Public service RPC grants are preserved; private helper/table restrictions follow their approved migrations. The five ratings views retain service reads and use invoker security.
- **PASS:** `football` and `games` deny public-role schema usage; all constraints are validated and indexes valid. All newly created tables are empty except `football.positions` (four reference labels). No real/synthetic football data, reviews, players or predictions were inserted.
- **PASS:** zero Auth users, sessions and verified TOTP factors remain. No hosted Auth URLs, passwords, factors or production application configuration were changed.
- **NOT VERIFIED:** the final additional comparison of pre-existing columns, constraints and indexes could not run: Supabase CLI temporary-role connection authentication failed (`SQLSTATE 28P01`). The earlier preflight schema comparison and every migration's individual object/permission/data checks passed. This does not establish a migration failure, but the final detailed schema comparison remains incomplete. Database activity stopped immediately; no retry, password change or further migration was attempted.

Notification schedules were not changed and no cron or supporter-send endpoint was manually triggered. The normal monitor continued updating its evaluation timestamp. Actual future delivery, a new administrator sign-in and Vercel error metrics were not exercised/verified in this migration-only task. The current production commit is based on the retained owner dashboard confirmation; no new independent Vercel API confirmation is claimed.

Migration 018's reconciliation trigger is installed and enabled, even while the Predictor UI is disabled. There are no match documents or active ingestion jobs to trigger scoring. Preserve staged feature-disable settings until separately approved activation.

## Error and stop condition

The final additional schema query failed while connecting as the CLI temporary login role, after all nine transactional migrations and their individual read-only checks had succeeded. No SQL from that final query executed. Its failure cause has not been independently established; no production application credential failure is inferred. The separate final application/asset, feature-content, constraint and permission checks passed. The owner should review these results before authorising further work; a subsequent read-only schema comparison through restored normal CLI access or the dashboard remains outstanding.

## Recovery and next boundary

Before execution, the live schema/security matched the rehearsed baseline. The refreshed AES-256 checkpoint's checksum matched its verified, reopened/restored image:

`/Users/brettinman/Desktop/LeedsWire Backups/LeedsWire-Pre-Migration-65058bb-2026-11-26.dmg`

SHA-256: `ce2479537195d21839edb6aa55ab64fa34df96e5f09ecba7a278fc52f234009e`.

The checkpoint and original/additional encrypted copies remain preserved. Off-device recovery remains outstanding; the owner accepts local-only risk and has removed it as a mandatory blocker. Multiple copies on this Mac are **not independent disaster recovery**.

Keep these additive schemas and security improvements in any ordinary application rollback to retained **6819282**, subject to deployment availability. Do not reverse RLS, restore broad public permissions or delete existing records. Actual database recovery requires a separate approved recovery action; reconcile notification delivery history before resuming sends. The pre-migration 11-table export does not cover new schemas or future Auth/security state: expand future recovery checkpoints before those records are populated.

**Stop for owner review.** Hosted Auth URL correction, owner provisioning/MFA/recovery, authentication cutover and protected-preview/website deployment remain separate approval steps. Expanded football commercial/retention permissions and quota-reset confirmation remain activation gates. **A$0 additional expenditure.**

Evidence: [approval manifest](phase-9d-evidence/migration-approval-manifest.json), [preflight](phase-9d-evidence/execution/preflight.json), individual `010-status.json`–`018-status.json` in [execution evidence](phase-9d-evidence/execution), [final HTTP/asset checks](phase-9d-evidence/execution/final-http.json), [final permissions](phase-9d-evidence/execution/final-permissions.json), [final data/constraint checks](phase-9d-evidence/execution/final-content.json). Raw rows, credentials and private command logs remain outside Git.

## Phase 9E follow-up

The owner accepted these results and authorised completion of the outstanding read-only check. On 26 November 2026 the normal connection succeeded; the original schema comparison and full approved application-schema comparison passed. No migration was rerun. See [Phase 9E verification](phase-9e-evidence/schema-verification.json). The earlier stop/error evidence above remains historical.
