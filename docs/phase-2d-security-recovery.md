# LeedsWire 2.0 — Phase 2D completion report

25 November 2026, Australia/Brisbane. Dedicated local branch: `phase-2d/essential-security-recovery` in `leedswire-phase2d`.

## 1. Executive summary

**PASS — essential local implementation and recovery work completed for owner review. No Phase 2D deployment or production migration has been performed.** Production remains the Phase 2C dependency-patched release, commit `6819282`, deployment `dpl_Md2SCN5SnbMZPaBaBqvHphy4d9jF`, Ready. Both Vercel inspection and remote `main` were checked read-only.

The implementation uses existing Next.js/Vercel and Supabase infrastructure. It adds administrator identity/MFA support, revocable eight-hour sessions, database-backed request limits, tighter database permissions, push destination/key protection, ZIP extraction bounds and a confirmed hydration fix. Existing branding, assets, advertising placements, feeds, audio and scheduled notification configuration were preserved. No supporter feature, database backfill, video generator or redesign was introduced.

Complete Phase 1, 2A, 2B and 2C reports and the rollback procedure were reviewed. The previously missing Phase 1 report was recovered from the saved session and retained as historical evidence. Its pricing/proposed subscriptions are not current approvals; the owner's later A$0 restriction and manual Higgsfield workflow take precedence.

**Production security: NOT VERIFIED for the new controls because they are intentionally not deployed.** Production permission findings and backup availability were verified read-only. Local restoration of actual application data and objects succeeded. A hosted Supabase physical restore, live Auth/TOTP cutover and off-device configuration recovery remain unverified.

## 2. Security improvements implemented locally

- Supabase password authentication verifies identity with Auth `/user`; a private UUID allowlist determines administrator access. User-editable metadata cannot grant access. Verified TOTP factors are challenged and checked; MFA-required users must reach `aal2`.
- Random 256-bit session cookies replace the reusable password-derived cookie. Only token hashes are stored. Eight-hour expiry, revocation, enabled user/allowlist, upstream Auth session and MFA requirements are checked server-side on every protected request. Cookies remain HttpOnly, SameSite=Lax and Secure in production. Logout revokes the stored session before reporting success.
- Temporary legacy mode preserves the existing owner password while adding the same session/throttling controls. Supabase mode has no automatic password-only fallback. Mode changes invalidate the other mode's sessions. The owner is not forced into an unprovisioned identity account.
- Database-backed atomic rate limits work across application instances. Request identities are HMAC hashes, not raw IP addresses. Only Vercel's overwritten forwarding header is trusted; an untrusted local host shares a conservative bucket. Security storage failure denies protected operations.
- API authentication, same-origin write checks, bounded request bodies and generic production errors; audit writes identify the administrator UUID after cutover. Provider diagnostics now require authentication in development as well as production.
- Push endpoints must match recognised HTTPS browser push providers. Stored subscriptions are rechecked before outbound delivery; the transport does not follow redirects. Subscription keys are format/length validated. A subscription's secret proves ownership for preference reads/removal; atomic upsert cannot replace another browser's keys.
- Ratings access is mediated by the server. A signed, server-issued visitor cookie replaces caller-selected visitor IDs. Existing votes are retained; there is no insecure automatic claim of old anonymous identities. The ratings UI remains dormant. This discourages impersonation, not determined multi-cookie voting.
- ZIP input is limited before extraction and each output allocation: 10 MiB compressed, 200 entries, 10 MiB per entry, 25 MiB aggregate declared expansion. Duplicate entry names, unsafe paths and inconsistent stored-file sizes are rejected; existing HTML5 asset/extension/sandbox rules remain.
- Hydration mismatch was reproduced on `/` and `/media` with a UTC server and Brisbane browser. Client-rendered video timestamps used browser-local dates/current time. A small server wrapper now serialises the display labels once; no suppressed warnings or styling changes.

## 3. Files and migrations changed

The exact candidate paths are listed in `phase-2d-evidence/changed-files.txt`.

| Area | Main files |
|---|---|
| Authentication | `src/lib/admin/{auth,request,supabaseIdentity}.ts`, `src/app/admin/login/actions.ts`, `src/app/admin/login/page.tsx`, `src/app/admin/ads/page.tsx` |
| Request/visitor protections | `src/lib/security.ts`, `src/lib/ratingVisitor.ts`, article-ratings route |
| Administrative APIs | Three advertising mutation routes; provider and push diagnostic routes |
| Push | `src/lib/{pushValidation,pushOwnership,pushStore,pushService,pushClient}.ts`, subscription/status/removal routes, two existing push UI components |
| Advertising/hydration | `src/lib/adCreatives.ts`, `VideoModal.tsx`, new `VideoChannelRows.tsx`, home/media imports |
| Validation/recovery | Isolated runner, offline fixtures, security/SQL/browser tests, local restore and read-only object backup scripts, package scripts, test config, ignored private exports |
| Documentation | This report, release/recovery runbook, licensing/privacy plan and sanitised evidence |

Prepared and tested **locally only**:

1. `010_restrict_application_permissions.sql`: enable RLS on existing application tables, remove anon/authenticated/PUBLIC table privileges, restrict five ratings views and aggregate/trigger functions, protect the ads storage bucket through a restrictive objects policy. Preserve service-role application access and public ad downloads.
2. `011_admin_sessions_and_request_limits.sql`: private admin allowlist/session/rate tables and service-only atomic rate/session RPCs.
3. `012_bind_push_subscription_keys.sql`: service-only atomic subscription upsert with existing-key ownership binding.

Existing migrations `001`–`009` and production rows are unchanged. All three candidates apply to an isolated restore of the actual production application snapshot. The sole added package is pinned **development-only** `@electric-sql/pglite@0.4.6`, used for PostgreSQL 17.5 execution/restore tests because no local PostgreSQL/Docker runtime was available. No runtime dependency was added or upgraded; Next 16.4.5/React 19.2.4 remain. The final npm audit reports zero known advisories, including development packages.

## 4. Authentication migration procedure

Follow [the staged release and recovery runbook](phase-2d-release-and-recovery.md). Required order: approve → fresh recovery snapshot → apply 010–012 → verify service access → protected preview → hardened legacy handover → provision owner Auth identity/TOTP → prove owner login and recovery → explicit Supabase-mode cutover.

New configuration: `LEEDSWIRE_ADMIN_AUTH_MODE=legacy|supabase`; omitted means the temporary legacy handover. Existing `SUPABASE_URL` and server-only `SUPABASE_SERVICE_ROLE_KEY` are reused. No new signing secret, paid identity provider or public registration flow is needed. Keep the existing password for the approved migration fallback; do not rotate/delete it in this phase.

**PASS (local):** identity allowlist, verified identity claims, wrong/missing MFA rejection, authenticated dashboard access without a legacy password, session expiry/revocation, login throttling and logout replay rejection. **NOT VERIFIED (hosted):** production Auth settings, an actual enrolled owner factor and completed cutover. There were zero production Auth users at inspection. TOTP enrolment is an owner-controlled cutover step using the supported Supabase Auth workflow; no production user/factor was created here. [TOTP is available through existing Supabase Auth](https://supabase.com/docs/guides/auth/auth-mfa/totp).

## 5. Database permissions and verification

Evidence: `phase-2d-evidence/production-security-inventory.json`, queried through an explicit read-only transaction.

| Area | Verified production state | Local result |
|---|---|---|
| Four advertising tables | RLS disabled. Anonymous/authenticated SELECT/INSERT/UPDATE/DELETE already revoked; unnecessary TRUNCATE/REFERENCES/TRIGGER grants remain. | **PASS:** RLS enabled and all these public-role privileges revoked. Existing service CRUD/audits preserved. |
| Ratings articles/votes/aggregates | RLS enabled but broad anon/authenticated read/write policies/grants; five views use default definer semantics; aggregate/trigger functions have public execution. | **PASS:** service-only tables/views/functions, invoker views, server-issued visitor identity. |
| Four push tables and dispatch RPCs | RLS enabled; anon/authenticated table access already revoked; operational RPCs restricted to service role. | **PASS:** restrictions retained; notification uniqueness, polling claim and failure accounting continue to work. |
| Ads storage | Public bucket; objects RLS enabled, broad table grants but no permissive object policies found. Public asset reads are intentional. | **PASS (SQL):** restrictive ads policy blocks public-role metadata/write access even if a broad policy is later added. Public bucket flag retained. Hosted byte delivery after migration is a release check. |
| New admin/rate tables | Do not exist in production. | **PASS:** no anon/authenticated access; private RPCs; expiry/revocation/MFA/ban/upstream-session tests pass. |

These distinguish actual permissions from assumed exploitation. Broad ratings access is a verified permission exposure. Disabled advertising RLS is a defence gap, **not proof of anonymous advertising CRUD**, which was already revoked. TRUNCATE/trigger grants are unnecessary privileges; no public HTTP exploit or compromise was demonstrated. The Phase 1 finding of a predictable local legacy password remains **FAIL** for long-term credential quality; production reuse is **NOT VERIFIED** and no credential was rotated. There is no evidence here of stolen production credentials or malicious activity. No destructive test was made against production.

Local SQL runs PostgreSQL **17.5** (embedded), matching production's **17** major version; production reports **17.6.1.127**. Managed Auth/storage boundaries are represented by minimal local schemas. This proves application SQL behaviour, not complete equivalence to the managed platform, concurrent load performance or a hosted service integration test.

## 6. Endpoint protections and limits

| Boundary | Implemented limit/check |
|---|---|
| Administrator login | 10 attempts/address/15 minutes; 20/account/15 minutes; generic failure; server expiry/revocation |
| Administrative mutations, including push diagnostics | Valid session, same-origin check, 60 writes/admin/minute |
| JSON input | 8 KiB streamed bound, content type and JSON validation; malformed creative IDs rejected |
| Creative upload | 12 MiB multipart body bound plus existing 10 MiB file limit and new expanded ZIP limits |
| Subscribe/unsubscribe | 20/address/15 minutes, destination/key validation and ownership proof |
| Subscription preference status | 120/address/minute when endpoint-specific; valid ownership proof required to disclose preference state |
| Article rating read/write | 120 reads/address/minute; 30 writes/address/minute; signed visitor identity and bounded input |
| Cron endpoints | Existing bearer-secret protection preserved; no real cron invocation or notification send |

Rate limiting is ordinary abuse protection, not a distributed-DDoS guarantee. It adds small database work per protected request and can temporarily throttle shared networks. Upstream platform protections remain unchanged. Public content/static reads and existing click tracking were not globally rate-limited; click-count inflation and broader edge controls remain future improvements. Provider allowlists may need a small reviewed update if browser push vendors change endpoints. Both existing production subscriptions pass the new endpoint/key-format validation without revealing their values.

## 7. Backup and recovery status

| Recovery layer | Status and evidence |
|---|---|
| Deployed application code | **PASS:** complete 6819282 Git bundle/archive, restored clone and `git fsck`; original Phase 2A baseline preserved. |
| Supabase backup catalogue | **PASS:** seven completed daily physical backups; latest 25 November 04:00:46 AEST. PITR disabled. Retention entitlement/billing not inferred from catalogue alone. |
| Actual application data | **PASS:** all 11 tables restored locally and compared by complete canonical JSON contents (367 rows), then 010–012 applied. |
| Storage and advertising assets | **PASS:** all 41 objects, 12,147,454 bytes, downloaded read-only and copied to an isolated restore directory; SHA-256/byte-size checks match. |
| Hosted physical database/storage restore | **NOT VERIFIED:** deliberately not performed; no production overwrite or additional hosted project. |
| Configuration | **PASS:** tracked configuration preserved, production deployment unchanged. **NOT VERIFIED:** complete independent encrypted backup of current production secrets/account recovery. |
| Deployment rollback | **PASS:** current dependency-patched deployment retained and Ready; owner previously confirmed Instant Rollback. No rollback triggered. |
| Off-device recovery | **NOT VERIFIED:** private local files exist; owner must place encrypted copies in an existing approved independent location. |

Private exports are outside Git under `../phase2d-backups/production-6819282/`; sanitised manifests/results are in the evidence folder. They must not be uploaded to a public repository. This is a practical application recovery drill, not a claim that a whole managed Supabase project has been rebuilt. Supabase DB backups exclude object bytes; the separate object export closes that local recovery gap. [Supabase backup documentation](https://supabase.com/docs/guides/platform/backups)

## 8. Regression and security tests

Final results and source fingerprints are in `phase-2d-evidence/validation-results.json`.

- **PASS:** clean lockfile install on Node.js 24, TypeScript, ESLint, configured advertising asset validation and production build.
- **PASS:** existing unit/service suites, including mocked notifications, duplicate/race suppression, pagination, failure handling and cron authorization.
- **PASS:** 51 focused security checks and 335 PostgreSQL permission/session/restore checks. Covers SSRF destinations, unsafe stored subscriptions before transport, key ownership, malformed/oversized/cross-site requests, signed-cookie tampering, ZIP expansion bounds, Auth verification/MFA/allowlist rejection, database permissions, expired/revoked/disabled/banned/upstream-deleted sessions and atomic limits.
- **PASS:** main desktop/tablet/mobile browser suite: 81 passed, six expected viewport exclusions. Public pages, advertising layout/settings, audio, video, fixtures, navigation, admin APIs, logout replay, subscription ownership and HTTP throttling covered. Three separate public ad-preview checks cover the remaining existing public page (90 total browser passes including the identity run).
- **PASS:** six separate offline identity/MFA/login-throttling browser checks across the same viewports; hosted Auth is simulated.
- **PASS:** 16 production-build smoke checks: six main pages at desktop/mobile sizes, analytics script/event integration (intercepted), image optimiser/Sharp and local service-worker activation.
- **PASS:** hydration reproducer failed before the label fix on home/media and passes after it across all three viewports. Production's pre-existing warning remains until an approved release.
- **PASS:** actual data/object recovery and current stored-push compatibility; zero known npm advisories.
- **NOT VERIFIED:** real supporter deliveries, provider quota/coverage, live analytics receipt, real hosted Auth/TOTP and hosted restore. Tests cannot transmit real notifications; all application external calls are simulated or blocked.

The three intentionally viewport-specific animation tests are desktop slide direction, mobile slide direction and desktop reduced motion. Each runs on its intended viewport; across three projects they produce six exclusions. They are not disabled failing security tests. Earlier validation caught a stale tablet fixed-height assertion; the existing CSS uses proportional scaling, so only the assertion was corrected. The repeated mobile login stress test dismisses the existing PWA install prompt in its test setup; application prompt behaviour was not changed. The existing ad-preview page also emits development-only image aspect-ratio warnings; its assets/layout were not redesigned. Known development-only Vercel analytics CSP noise remains documented; the production integration smoke check passes. A deliberately missing ad fixture tests fallback behaviour, and the existing disabled official-club HTML ingestion message is expected.

## 9. Licensing and privacy requirements

See [the practical licensing/privacy plan](phase-2d-licensing-privacy.md). Rights for publisher text/images, BBC commercial feeds, football-data commercial use and historical retention remain **NOT VERIFIED**. The current Footballdata.io terms distinguish plan rights and possible permission for long-term storage; current account entitlement must be confirmed before real Phase 3 backfill. [Footballdata.io terms](https://footballdata.io/terms)

Minimum next actions: a source/asset rights register; current football API allowance/licence evidence; factual privacy notice; browser/processor inventory and an appropriate consent/objection implementation; retention/deletion and account recovery rules before supporter accounts. Existing uses also warrant owner review. No unresolved licence question blocks unrelated offline development, but it does block unauthorised publication, monetisation or bulk ingestion. No new paid licence is assumed or purchased.

## 10. Production release recommendation and rollback

**GO for owner review of the local candidate; NO-GO for unattended production deployment.** Phase 2D deliberately requires migrations and a staged authentication transition. The existing 6819282 dependency patch remains a valid independent production release and should not be undone.

The [release/recovery runbook](phase-2d-release-and-recovery.md) specifies migration order, owner setup, configuration, preview, release checks and rollback. Preserve the existing password during transition, prove owner access before switching modes, and do not restore broad database permissions during a code rollback. Use Vercel Instant Rollback to **6819282**, retain additive tables and tightened RLS, then repair/re-release. Code rollback temporarily loses the new application controls but does not revert to vulnerable dependency versions. Database disaster recovery is a separate owner-led procedure; reconcile already-delivered notifications before enabling dispatch after any historical restore.

## 11. Remaining genuine blockers

| Gate | What remains |
|---|---|
| Release this candidate | Owner approval of exact commit/migrations; verify schema drift and apply 010–012 before application release; owner-controlled hosted compatibility checks and rollback access. |
| Complete administrator identity cutover | Create verified owner Auth account with an owner-chosen strong password, allowlist UUID, enrol/prove TOTP and recovery, then explicit mode switch. A predictable local legacy password is not a completed identity solution. No account/factor was provisioned in this local phase. |
| Reliable off-device disaster recovery | Owner confirms encrypted independent data/object/configuration copy, retention, restore access and acceptable recovery time/loss. Hosted restore remains unproven, not a reason to undo the dependency patch. |
| Real football historical ingestion/commercial expansion | Confirm provider quota, commercial and historical-storage rights, source coverage and provenance; publish appropriate privacy/consent controls for new collection. |
| Supporter accounts | Per-user policies, lifecycle/deletion/recovery and privacy requirements tested before launch; not required for synthetic Phase 3 schema work. |

Future improvements, not Phase 2D release blockers: globally distributed abuse controls, automated off-device backup scheduling if feasible within existing allowance, longer/PITR retention only if justified and explicitly funded, tighter CSP with compatibility testing, click-count deduplication, and broader product refinements. No unrelated issue should hold the dependency patch hostage.

## 12. Expenditure

**PASS — A$0 purchases, subscriptions, plan upgrades or API-credit purchases authorised or made.** All implementation and restoration tests are local; no hosted preview/new service was provisioned. Read-only inspection/downloads use existing infrastructure. Vercel Pro is owner-confirmed; monthly charges, Supabase plan/billing, current football-data plan and domain renewal charges remain **NOT VERIFIED** where account billing is unavailable. Routine usage is not a verified billing statement. No HeyGen, ElevenLabs or new AI subscription was activated.

## 13. Phase 3 readiness

**GO for local Football Data and Historical Database design using synthetic or explicitly permitted data.** Keep Next.js/Vercel/Supabase, define minimal match/team/player/source identifiers and idempotent ingestion with provenance and corrections. Verify existing provider coverage and rights before real backfill or publication. Do not buy a richer API automatically.

Before new production features, complete the approved Phase 2D release/identity handover and the rights/privacy gates relevant to those features. Preserve the future LeedsWire Review workflow: automate verified facts, original script drafting/fact-checking, presenter/performance instructions and captions; the owner manually creates Higgsfield videos, uploads them and approves distribution. No video-review feature was implemented here.

**Stopped for owner review. No push, production deployment, production application-data migration, credential rotation or supporter notification was performed.**
