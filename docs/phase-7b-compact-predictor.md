# Phase 7B — Compact Score Predictor

26 November 2026 · Local owner acceptance · Branch `phase-7b/compact-predictor`

This refinement builds on `3828f2a`, which already contains the technically approved Phase 7 implementation at `bf45c7a` and the completed Match stats refinement. **No production changes, merge, push, deployment, subscriptions or additional expenditure.**

## 1. Compact presentation

- The full-page sidebar layout is replaced by a narrow widget with a maximum width of 740px, down from 1180px. Teams, existing crest fallbacks and score selectors sit together around a small **V**. Score adjustment buttons retain 44 × 44px targets.
- The existing server-selected next eligible fixture remains the default. **Change fixture** expands the secondary selector. Explicit fixture links continue to open their requested match, and the embedded Matchday component retains its supplied fixture.
- The yellow submit/update button remains prominent. Submission/amendment confirmation and the saved score now share one status message; reloads retain the saved score. Locked and settled states retain the existing disabled controls, final result and awarded points.
- Personal season statistics use a compact seven-cell grid, reflowing to two rows in narrow containers. Definitions are available through **About these stats**. No statistic or calculation was removed.
- **Scoring rules** and **Guest progress** are keyboard-accessible native disclosures. The browser-specific persistence and lack of cross-device recovery are still explained in full.
- Recent predictions use a compact disclosure with the same eight latest records, scores, status and copy controls. Community comparison bars, genuine aggregate percentages, participation counts, copy sharing, native sharing and selectable-text fallback remain.
- Manrope, platinum backgrounds, white rounded cards, deep Leeds blue, the official LeedsWire icon and yellow accents are retained. Existing neutral club initials remain because no additional crest permissions have been verified.

The shared component continues to work in the Matchday next-fixture panel and upcoming match detail. Its controls adapt to the component's available width, so the compact variant can be reused in a future homepage slot without a new predictor implementation. No homepage feature was added in this phase.

## 2. Measured reduction

Measured with fresh guest views of the existing synthetic next-fixture example; page header excluded. Raw measurements are in [footprint.json](phase-7b-evidence/footprint.json).

| View | Phase 7 | Phase 7B | Reduction |
| --- | ---: | ---: | ---: |
| Prediction card, desktop 1440px | 752px high | 395px high | 47% |
| Prediction card, mobile 390px | 792px high | 429px high | 46% |
| Complete widget, desktop 1440px | 1122px high | 767px high | 32% |
| Complete widget, mobile 390px | 1821px high | 841px high | 54% |

These are unsubmitted states with disclosures closed. Saved results, genuine community data and expanded information naturally use more space. Existing site-wide navigation and header dimensions were not changed.

## 3. Screenshots

[Open the complete screenshot gallery](phase-7b-evidence/index.html).

| State | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Unsubmitted | [1440px](phase-7b-evidence/unsubmitted-1440.png) | [834px](phase-7b-evidence/unsubmitted-834.png) | [390px](phase-7b-evidence/unsubmitted-390.png) · [320px](phase-7b-evidence/unsubmitted-320.png) |
| Submitted | [Desktop](phase-7b-evidence/state-submitted-desktop.png) | [Tablet](phase-7b-evidence/state-submitted-tablet.png) | [Mobile](phase-7b-evidence/state-submitted-mobile.png) |
| Locked | [Desktop](phase-7b-evidence/locked-desktop.png) | [Tablet](phase-7b-evidence/locked-tablet.png) | [Mobile](phase-7b-evidence/locked-mobile.png) |
| Scored and personal totals | [Desktop](phase-7b-evidence/scored-desktop.png) | [Tablet](phase-7b-evidence/scored-tablet.png) | [Mobile](phase-7b-evidence/scored-mobile.png) |
| Community comparison | [Desktop](phase-7b-evidence/community-desktop.png) | [Tablet](phase-7b-evidence/community-tablet.png) | [Mobile](phase-7b-evidence/community-mobile.png) |
| Expanded recent history | [Desktop](phase-7b-evidence/history-desktop.png) | [Tablet](phase-7b-evidence/history-tablet.png) | [Mobile](phase-7b-evidence/history-mobile.png) |
| Matchday embedding | [Desktop](phase-7b-evidence/embedded-desktop.png) | [Tablet](phase-7b-evidence/embedded-tablet.png) | [Mobile](phase-7b-evidence/embedded-mobile.png) |

All match examples are clearly labelled synthetic. Submitted/community states use actual isolated server records. The locked screenshot uses a browser-only response based on an actual synthetic submission; no database or system clock is changed. Scored screenshots use the retained output of Phase 7's executed 38-match simulation, including its corrected result and 51-point season total. No real supporter counts or match statistics are invented.

## 4. Match stats confirmation

**INCORPORATED.** This branch includes the complete `3828f2a` refinement. “Match figures” is absent from the active Matchday/Review interface. **Match stats** uses the shared side-by-side home/away comparison, centred labels, visible values and horizontal blue/yellow bars in Matchday, private summaries and Review. Missing values remain unavailable, and existing sourcing is unchanged.

The Match stats component and its callers are unchanged from that commit. Its desktop/tablet/mobile regression cases are included in this phase's full suite. Fresh desktop/mobile Matchday and Review captures are also included in this phase’s gallery. The previous [Match stats report](match-stats-refinement.md) and [screenshot gallery](match-stats-evidence/index.html) are retained.

## 5. Validation

**PASS.** The complete isolated regression run finished with **210 browser tests passed, zero failed and six existing viewport-specific skips**. The skipped fixture-popup animation cases run only in their applicable viewport projects; no new skips were introduced.

- Node.js 24 production build and TypeScript checks: PASS.
- Existing unit/service regressions and advertising asset validation: PASS.
- Security boundaries: 51 checks passed.
- Database permissions and isolated snapshot recovery: 335 checks passed.
- Production-mode smoke checks: 17 passed, with external services intercepted.
- Football, game, Matchday, Review and Predictor domain/database tests: 94 passed.
- Targeted predictor browser run: 24 passed, covering the four states, secondary controls, keyboard access, 320px layout, 44px score-control targets, submission/amendment persistence, sharing, rate limits, cookie security, kickoff locking, time zones and administration.
- Lint: zero errors; one unchanged unused `hash` warning in `tests/matchday/matchday.test.mjs`.

The final source/test files match the isolated tested copy by SHA-256. [Full regression log](phase-7b-evidence/full-regression.log) · [Domain log](phase-7b-evidence/domain-tests.log) · [Targeted browser log](phase-7b-evidence/predictor-browser.log).

No scoring, scheduling, source adapters, API routes, private database functions, guest identity, security or administrator implementation was modified. Public widget CSS overrides are scoped so the existing administrator and Play promotion retain their designs. The only existing browser assertion adjustment opens the now-discreet fixture selector before choosing another match.

Evidence is recorded in [verification.json](phase-7b-evidence/verification.json).

## 6. Local owner acceptance

- [Score Predictor](http://localhost:3310/play/score-predictor)
- [Matchday Centre](http://localhost:3310/matchday) — expand Score Predictor under Next fixture
- [Upcoming synthetic match](http://localhost:3310/matchday/900004)
- [Match stats example](http://localhost:3310/matchday/900001)
- [LeedsWire Review](http://localhost:3310/review) — expand Match stats
- [Predictor administration](http://localhost:3310/admin/predictor), via [local login](http://localhost:3310/admin/login), test password `e2e-admin`

The preview uses isolated fake credentials, synthetic matches and blocked external services. Restart with Node.js 24 and `npm run dev:game -- 3310 --matchday` from this worktree if necessary.

The ordinary preview starts with fresh guest progress. Test submitting and amending a score, reloading, changing fixtures, opening the information/history disclosures and accessing the same saved prediction through Matchday. Locked/scored examples are available in the screenshot gallery; their deterministic security and scoring tests remain in the suite.

Live activation still requires the previously documented data-permission, hosted migration/recovery and Matchday scheduling approvals. This UI refinement does not change those requirements or authorize activation. **Stop for owner acceptance.**
