# Phase 4C — final player card refinements

25 November 2026 · Local owner review · Baseline: `929ab44`

The three requested refinements are complete:

- Removed the additional fact component for every player. Correct/incorrect answer confirmation, verified career statistics and expandable source references remain.
- Replaced the custom LW monogram with the supplied official `public/images/favicon.png`. Its bytes match the owner's specified asset exactly. It displays at 28 × 28px, in its original colours and square proportions, vertically centred beside the existing typography on all three treatments. No alternative logo or image transformation was created.
- The challenge heading now displays dates such as **25 November 2026**. The original ISO date is retained in the semantic `time` element; database dates, scheduling and London midnight rollover are unchanged. Formatting uses an explicit locale and UTC to avoid device-timezone date shifts.

The approved card shape, finishes, portrait, layout and animations remain. All 104 player records, game logic, automation, security, dependencies and configuration are unchanged.

## Updated screenshots

[Open the 21-image gallery](phase-4c-evidence/index.html). It includes unanswered, correct and incorrect states for every treatment on desktop and mobile.

| Treatment | Card | Desktop correct | Desktop incorrect | Mobile correct | Mobile incorrect |
| --- | --- | --- | --- | --- | --- |
| Gold | [View](phase-4c-evidence/card-desktop-1440-easy.png) | [View](phase-4c-evidence/desktop-1440-easy-correct.png) | [View](phase-4c-evidence/desktop-1440-easy-incorrect.png) | [View](phase-4c-evidence/mobile-easy-correct.png) | [View](phase-4c-evidence/mobile-easy-incorrect.png) |
| Silver | [View](phase-4c-evidence/card-desktop-1440-medium.png) | [View](phase-4c-evidence/desktop-1440-medium-correct.png) | [View](phase-4c-evidence/desktop-1440-medium-incorrect.png) | [View](phase-4c-evidence/mobile-medium-correct.png) | [View](phase-4c-evidence/mobile-medium-incorrect.png) |
| Electric blue | [View](phase-4c-evidence/card-desktop-1440-hard.png) | [View](phase-4c-evidence/desktop-1440-hard-correct.png) | [View](phase-4c-evidence/desktop-1440-hard-incorrect.png) | [View](phase-4c-evidence/mobile-hard-correct.png) | [View](phase-4c-evidence/mobile-hard-incorrect.png) |

Visual fixtures use real scheduled player records and simulated outcomes/time. They do not alter production or the player dataset.

## Verification

- Production build, TypeScript and lint: **PASS**.
- Game browser regression: **27 passed**, including actual local scoring, locked attempts, reload, sharing, administration and midnight rollover.
- Visual matrix: **45 combinations passed** — three treatments × three states × five screen sizes (1440 × 900, 1920 × 1080, 834 × 1194, 390 × 844 and 320 × 568).
- Official image loaded at its original 1200 × 1200 resolution, displayed at 28 × 28px; readable dates, absence of additional fact text, source controls, reduced motion and mobile fit: **PASS**.
- Existing unit regressions, 51 security checks, 335 database security/recovery checks and 16 production smoke checks: **PASS**, using isolated fixtures.

[Verification evidence](phase-4c-evidence/verification.json). Application code matches the successful build and final browser test copy. Browser coverage uses Chromium emulation; physical-device testing was not performed in this phase.

## Owner acceptance

**http://localhost:3302/play/guess-the-player**

The isolated local preview is running with real game facts, local storage and fixture services. If stopped, run from `leedswire-phase4c`:

```sh
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3302
```

**A$0 additional expenditure. No production changes, merge, push or deployment. Stop for owner approval.**
