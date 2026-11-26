# Phase 9E — Initial-release authentication and protected preview

26 November 2026 · Application code unchanged from approved **65058bb** · Production/rollback baseline **6819282**.

**GO for protected-preview preparation using the existing password login. No application code change, permission relaxation or credential rotation is required.** The owner explicitly accepts retaining password-only administration for the initial release and has deferred the new Supabase owner account and TOTP enrollment. This decision supersedes earlier owner-account setup instructions and preview prerequisites.

Actual hosted preview login and owner acceptance remain outstanding. This is not production deployment approval or a claim of MFA protection.

## Completed schema verification — PASS

The normal authorised Supabase CLI connection succeeded. No production migration was rerun. All original columns, constraints and indexes remain intact. An isolated local database built from the unchanged approved SQL matched the hosted application schema exactly: **480 columns, 259 constraints, 94 indexes, 34 function definitions/signatures/security settings, six views, 59 relations (53 tables plus six views), and the restrictive ads policy**. Current grants/RLS match the successful 018 checks. No schema drift was found.

Read-only service-role calls to the Review `public` and `admin` operations both succeeded and returned zero records. Zero Auth users/sessions/verified TOTP factors were present at preflight. [Verification evidence](phase-9e-evidence/schema-verification.json) and [exact read-only schema SQL](phase-9e-evidence/read-only-schema-verification.sql). The prior Phase 9D CLI connection error is resolved; its original error record is preserved.


## Compatibility with the existing password — PASS

The approved application already supports explicit `LEEDSWIRE_ADMIN_AUTH_MODE=legacy`. Preserve the existing `LEEDSWIRE_ADMIN_PASSWORD` value and real server-only Supabase URL/service key. Legacy mode validates that password and uses the migrated session/rate-limit RPCs; it does not require an Auth user, an administrator allowlist row or an MFA factor. Disabling public Supabase sign-ups does not prevent this password login.

Fresh read-only checks confirm the four session/rate-limit functions match the approved definitions, service execution/CRUD remains granted, both private tables have RLS, and public roles lack access. A service-role call rejects an invalid legacy session. Current counts: zero Auth users, verified TOTP factors, enabled allowlist identities and application sessions. No account, factor, session or privilege row was created during this assessment.

The new application retains the hardened controls already approved:

- Random 256-bit session tokens, with only SHA-256 hashes stored server-side.
- Eight-hour absolute session expiry, revocation on logout, and rejection of copied logged-out cookies.
- HttpOnly, Secure on deployed builds, SameSite=Lax, host-only cookies.
- Login limits of 10 attempts/IP and 20 attempts for the shared owner identity per 15 minutes; authenticated-write limits remain active.
- Same-origin mutation checks, private RPC permissions and RLS.
- Fail-closed behavior if the database/security service is unavailable; no fallback to the old cookie validator or a Supabase-authentication bypass.

The existing password is retained, **not the old session format**. A cookie from the older production application will be rejected by the hardened application, requiring a fresh sign-in with the same password. This is expected and preserves session security.

Fresh targeted browser validation: **12 tests passed across desktop, tablet and mobile** for incorrect/correct password handling, admin controls, unauthenticated/forged access rejection, cross-site mutation rejection and logout replay rejection. All browser operations used an isolated local copy, synthetic credentials and mocked services. Existing unchanged evidence remains applicable: 51 security checks, 335 database/session checks, 13 Review tests and the approved Node 24 production build. No real notifications or advertising mutations were tested in production.

Evidence: [hosted compatibility](phase-9e-evidence/legacy-preview/compatibility.json), [browser results](phase-9e-evidence/legacy-preview/browser-tests.log).

## Outstanding authentication risks — explicitly deferred

| Risk | Present protection / remaining limitation |
|---|---|
| No MFA | A stolen, phished or reused administrator password can grant full administrator access. Throttling does not protect against a known valid password. Owner retains this risk for the initial release. |
| Shared identity | Actions are attributed to `legacy-owner`, not an independently verified person. Keep the password owner-only; this is unsuitable for multiple named administrators. |
| Password quality and custody | Actual strength, uniqueness and password-manager recovery were not inspected. Preserve the existing value; no rotation has been authorised. |
| Recovery | No self-service email recovery or TOTP recovery has been verified. Infrastructure/project access is needed for operator recovery; logout/database revocation can invalidate sessions without a password rotation. The backup's correspondence to current deployed secrets remains unverified. |
| Availability | Supabase/security-service failure intentionally blocks login/admin access. The shared owner rate-limit bucket can also temporarily block legitimate attempts. Do not disable these protections to regain access. |
| Hosted acceptance | The real password, Preview environment values, deployed cookie behavior and Vercel protection still need owner testing on the actual protected preview. Local tests do not replace that check. |

Named Supabase identity, TOTP and demonstrated identity recovery remain follow-up security priorities after the initial release, and before giving administrative access to additional people. No completion date was invented. The owner may resume them later; they are no longer a mandatory prerequisite for this owner-approved initial legacy release.

## Preserved hosted configuration

- Auth Site URL remains `https://www.leedswire.com`, as separately approved and read-back verified.
- Public Auth sign-ups remain **disabled**, as approved. Do not re-enable registration to use legacy mode.
- Existing TOTP availability, email confirmation and all other captured settings remain unchanged.
- No Supabase owner account, allowlist permission or MFA factor was created. The private local enrollment tool remains parked and was never started against hosted Auth. The previous request to create an account is withdrawn under the owner's deferral.
- No production login mode, secret, Vercel environment, database schema or notification schedule was changed by this compatibility assessment.

## Protected preview — configuration prepared

[Exact proposed profile](phase-9e-evidence/preview-profile.json):

| Preview setting | Value |
|---|---|
| `LEEDSWIRE_ADMIN_AUTH_MODE` | `legacy` explicitly |
| `LEEDSWIRE_ADMIN_PASSWORD` | Existing real owner password, unchanged and kept private |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Existing real backend; server-only values |
| `LEEDSWIRE_MATCHDAY_MODE` | `disabled` |
| `LEEDSWIRE_PREDICTOR_ENABLED` | `false` |
| `LEEDSWIRE_PUSH_ENABLED` | `false` |
| `LEEDSWIRE_FULLTIME_PUSH_ENABLED` | `false` |
| `LEEDSWIRE_DAILY_BRIEF_PUSH_ENABLED` | `false` |
| Runtime | Node 24.x; Vercel-managed `VERCEL_ENV=preview` |

Preserve existing media/provider/advertising configuration and `CRON_SECRET` privately. Do not include test credentials, `LEEDSWIRE_ISOLATED_TEST`, local game/Matchday store flags, or test network preloads. Make changes only in the proposed **Preview** environment scope. Production settings remain untouched.

No application/source changes are required. Preserve the approved navy homepage, news/transfers, ads, fixture tile, media and audio. Guess the Player remains parked with no homepage/navigation/sitemap link. The migrated database has no demonstration records; approved production-isolation checks reject demo/local stores. Review keeps its public empty state. With expanded football disabled, Review editing correctly reports unavailable; its underlying read RPCs work and return empty results. Do not enable ingestion or insert synthetic content to demonstrate publishing.

## Controlled preview sequence

1. Preserve the current local checkpoint and encrypted backups. No migration rerun is needed. Existing 6819282 remains production and the intended application rollback target; retain the additive schemas/RLS on an ordinary code rollback.
2. Before a separately approved preview push/deployment, privately apply/confirm the profile above in the existing project's Preview scope. Confirm Standard protection remains active and access is limited to the owner. The saved Vercel API previously returned 403; use normal restored access or owner dashboard operation, never a protection bypass.
3. Use a dedicated non-production branch, proposed `preview/phase9e-legacy`, pointing to the accepted local checkpoint. Do not merge/push `main`. Review any branch/environment overrides before triggering a build. No preview was pushed or deployed during this preparation; no new preview URL exists yet.
4. Owner opens the protected preview in a fresh browser, enters the existing password privately, verifies advertising controls, logs out, then confirms the controls require login again. Verify cookie attributes and no errors. Normal login writes only rate-limit/session records. Avoid repeated hosted failure attempts: preview and future production can share the owner throttle bucket. Thorough brute-force/replay/expiry tests already ran locally.
5. Check homepage/no Daily Challenge or Play link, news/transfers, advertising/assets, fixture tile, disabled Predictor/Matchday, Review empty/unavailable states, media/audio and desktop/mobile layout. Keep live controls read-only: no ad uploads/changes, review publication, cron triggering or supporter notification sends. Confirm browser/server logs contain no secrets.
6. Record acceptance of the exact preview commit and configuration. Production release remains separately approved. If login fails, stop promotion, inspect private configuration and session RPC availability, and fix the precise issue; never weaken RLS, skip throttling or restore the old cookie scheme.

Expanded football licensing/retention and quota-reset requirements remain activation gates. Off-device recovery remains outstanding under the owner's accepted local-only risk, not a reinstated blocker. **A$0 additional expenditure. No new features, redesign, production deployment or credential rotation.**
