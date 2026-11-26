# Phase 9E — Administrator and protected-preview preparation

26 November 2026 · Application code unchanged from approved **65058bb**; production baseline/rollback target **6819282**.

## Outstanding schema verification — PASS

The normal authorised Supabase CLI connection succeeded. No production migration was rerun. All original columns, constraints and indexes remain intact. An isolated local database built from the unchanged approved SQL matched the hosted application schema exactly: **480 columns, 259 constraints, 94 indexes, 34 function definitions/signatures/security settings, six views, 59 relations (53 tables plus six views), and the restrictive ads policy**. Current grants/RLS match the successful 018 checks. No schema drift was found.

Read-only service-role calls to the Review `public` and `admin` operations both succeeded and returned zero records. Zero Auth users/sessions/verified TOTP factors were present at preflight. [Verification evidence](phase-9e-evidence/schema-verification.json) and [exact read-only schema SQL](phase-9e-evidence/read-only-schema-verification.sql). The prior Phase 9D CLI connection error is resolved; its original error record is preserved.

## Auth configuration and approval boundary

Read-only configuration pull found Site URL `http://localhost:3000`, no extra redirect URLs, email confirmation enabled, and TOTP enrollment/verification already enabled. No custom SMTP configuration was recorded by the pull. The owner explicitly approved **only** changing Site URL to `https://www.leedswire.com`; [execution and read-back verification passed](phase-9e-evidence/site-url-change.json). Every other captured hosted property remained identical. No other Auth setting or identity change is included in that approval. After the change, the homepage, admin redirect and original password-only production login form passed fresh public HTTP checks; no authenticated sign-in was performed.

The approved login makes server-side email/password and TOTP requests and uses a host-only application cookie. It does not depend on a Supabase browser redirect for ordinary sign-in, and has **no enrollment, invitation completion or password-reset callback screen**. Do not invent an `/auth/callback` or `/admin/reset-password` route, or send a recovery link to `/admin/login` and claim a complete recovery flow. Supabase's [reset workflow requires a password-update step after the redirect](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail).

For production, retain the approved Site URL. For preview password/TOTP sign-in, no additional redirect is currently necessary. If an owner-operated enrollment/recovery client requires a redirect, approve its exact implemented URL after choosing that client; allow only that URL. The protected preview URL is not yet assigned. Do not whitelist all `vercel.app` sites or reuse a historical deployment as the new preview. This follows [Supabase's redirect configuration guidance](https://supabase.com/docs/guides/auth/redirect-urls).

## Owner account, MFA and recovery — prepared, not provisioned

Work through these actions individually, with explicit approval for each hosted change:

1. Privately create the owner Auth account in the existing project's Authentication → Users screen using the owner's confirmed email and an owner-chosen unique password. Prefer the existing organisation-member email if testing default Auth email delivery. Do not share the password, a recovery link or session token through chat. The new account alone does not grant LeedsWire administrator access.
2. Enroll and verify TOTP in an owner-controlled client using the supported [enroll → challenge → verify process](https://supabase.com/docs/guides/auth/auth-mfa/totp). The existing login only verifies an already-enrolled factor; a one-time local operator/client step is required for enrollment. Never record its QR seed, codes or session tokens in chat, screenshots, logs or Git. Confirm `aal2` and a verified TOTP factor before allowing administrator access.
3. Privately verify the new user's UUID and confirmed email. After separate allowlist approval, insert only that UUID into `public.leedswire_admins` with `enabled=true, require_mfa=true`. Reject an unconfirmed, anonymous or unexpected account. Do not use editable user metadata as authorization. No allowlist row has been inserted by this preparation.
4. Demonstrate account recovery before cutover: owner access to the Supabase organisation/dashboard and mailbox; private authenticator recovery arrangements; and a controlled password/factor recovery method with a successful fresh TOTP login afterward. Recovery must revoke old application/upstream sessions, verify the owner's identity, and re-enroll a factor before access is restored. Never permanently disable MFA to resolve lockout. Do not rotate the existing production administrator password.

Default Supabase email is restricted to organisation-team addresses, currently limited to two messages/hour and best-effort. It is not a reliable production recovery guarantee. Test delivery only after approval; do not create an SMTP subscription. Use an existing authorised mail arrangement or an explicitly demonstrated owner-operated recovery procedure. [Official SMTP limitations](https://supabase.com/docs/guides/auth/auth-smtp). No account email was sent in this preparation.

## Session security

The approved code stores only a SHA-256 hash of a random 256-bit application session token; its cookie is HttpOnly, Secure on deployed builds, SameSite=Lax and host-only. Absolute expiry is eight hours. Each protected request checks the server session, allowlist, confirmed user, ban state, upstream session and MFA assurance. Logout revokes the application session; its cookie cannot be replayed. Application logout does not claim to globally sign out every Supabase session. Login throttling and same-origin mutation checks remain in place.

Fresh isolated validation: TypeScript compilation; **51 security checks**, **335 database/session/restore checks**, **13 Review tests**, all passed. These verify failure handling, expiry/revocation and MFA logic locally. Actual hosted password/TOTP sign-in, logout and recovery remain **NOT VERIFIED** until the owner setup and preview tests are authorised and completed.

## Protected preview profile — prepared only

[Exact profile](phase-9e-evidence/preview-profile.json): existing Vercel project, Preview scope, Node 24.x; administrator mode `supabase` after owner setup; Matchday `disabled`; Predictor `false`; all three push flags `false`. Preserve actual private Supabase/service, media, provider and advertising configuration. No test credentials, demo/local-store flags or test network preload may be uploaded. Keep Vercel's own environment identity intact.

No app/source/configuration changes were needed. Reuse the approved 65058bb Node 24 production build and production-isolation evidence because the candidate code is identical. Those checks reject production demo data/local game stores and show the Review empty state with no video. The migrated database contains no football dataset, demo reviews or game challenges. Guess the Player remains absent from homepage/navigation/sitemap; its underlying route/storage remain retained.

Keep the approved navy design, news/transfers, advertising, media/audio and fixture tile. Preserve production push flags and cron schedules; disable sends only in Preview. No cron endpoint or real supporter notification is a test. Current production public routes, ads and service-role reads passed the immediately preceding Phase 9D verification; no application deployment/settings changed since that check.

**Staged Review limitation:** with Matchday disabled, the public Review page is empty and Review administration correctly reports unavailable. The underlying hosted read RPCs work and are empty; the Review studio's authorized save/publish behavior passed isolated tests. A live hosted video cannot be published through this match-based workflow until real eligible match data and the relevant activation permissions exist. Do not enable ingestion just to demonstrate editing, seed demo content or claim hosted publishing was tested.

## Preview acceptance sequence and remaining gates

1. Finish approved owner setup, TOTP and recovery verification; keep the existing production login untouched.
2. Obtain explicit approval for the exact preview branch push/deployment and preview Auth/app-session/rate-limit writes. The saved Vercel API login previously returned 403; use normal restored access or the owner's dashboard, with no protection bypass. Do not push/merge `main`.
3. Privately confirm the proposed variables are Preview-scoped, existing Standard protection is active, and deployed source matches the approved candidate. Record the resulting URL and deployment reference. Production remains **6819282**.
4. Owner tests correct password/TOTP, missing/wrong code rejection, access to advertising controls, logout and replay denial. Check the Review studio's staged unavailable state, protected admin endpoints, and the public empty state. Keep controls read-only; no uploads, ad changes, review publication or notifications.
5. Verify approved homepage/no Daily Challenge or Play link, news/transfers, advertising/assets, fixture tile, disabled Predictor/Matchday states, media/audio and responsive layouts. Inspect preview error logs. Complete controlled hosted expiry/revocation/recovery tests without changing production login mode.
6. Record owner acceptance of the exact preview. Production cutover/deployment remain separate approvals. Preserve retained **6819282** and the encrypted recovery checkpoints. Ordinary rollback keeps migrated schemas and tightened RLS.

Expanded football licensing/retention permission and quota-reset confirmation remain feature activation gates. The effective Data API exposed-schema dashboard setting remains unverified; do not add `football` or `games`. Privilege checks already deny public access to both schemas. Off-device backup remains outstanding under the owner's accepted local-only risk; it is not reinstated as a mandatory blocker.

**A$0 additional expenditure. No repeat production migrations, new features, redesign, production login cutover or deployment.**

## Current owner action

Site URL correction is complete and verified. Explicit approval for creating one owner Auth account has been requested and is pending. No account, factor or allowlist row has been created; preview deployment is not yet authorised.
