# Phase 4B — Guess the Player design refinement

25 November 2026 · Local owner review · Approved technical baseline: `8ab3752`

## 1. Design improvements

The game is now a compact card-and-answer panel. The oversized hero, introductory paragraphs, numbered instructions and sponsorship placeholders have been removed. The challenge number, date, countdown, personal statistics, source attribution and sharing remain.

The original **LeedsWire Archive** card uses chamfered corners, stepped sides and an asymmetric lower bevel. A reusable, shaded head-and-shoulders SVG replaces the shirt/question-mark illustration. Fine diagonal texture, a metallic rim and condensed system typography provide the collectible identity. EASY is metallic gold, MEDIUM metallic silver, and HARD electric blue. No proprietary gaming artwork, photographs, downloaded fonts, image services or per-challenge artwork are involved.

Desktop answers sit beside the card. Mobile answers stack below it. The main panel responds to its container width, including a tested 360px slot on a desktop viewport, so a future homepage integration can reuse it. The Play directory is now a compact, reusable grid containing only Guess the Player. Missing XI, Daily Quiz, Score Predictor and Fan Ratings have not been implemented or advertised as available. Homepage embedding remains a future task.

A short card tilt/foil sweep accompanies the reveal. Correct answers add six small, fading flecks. The revealed name is prominent; text and check/cross markers distinguish correct and incorrect selections. New animations and hover movement are disabled for reduced-motion users. Copy/share controls remain compact, with accessible 44px targets.

The only shared-header adjustment reduces navigation type below 375px to prevent clipping on 320px screens. Branding, links and behaviour are preserved.

## 2. Desktop and mobile screenshots

[Open the screenshot gallery](phase-4b-evidence/index.html).

| Screen | Unanswered game |
| --- | --- |
| Desktop 1440 × 900 | [View](phase-4b-evidence/desktop-1440-easy-unanswered.png) |
| Desktop 1920 × 1080 | [View](phase-4b-evidence/desktop-1920-easy-unanswered.png) |
| Tablet 834 × 1194 | [View](phase-4b-evidence/tablet-easy-unanswered.png) |
| Mobile 390 × 844 | [View](phase-4b-evidence/mobile-easy-unanswered.png) |
| Small mobile 320 × 568 | [View](phase-4b-evidence/small-mobile-easy-unanswered.png) |

At 1440 × 900, the measured unanswered panel decreased from approximately **1104 × 990px** to **840 × 620px**: 37% less height and about 52% less rectangular area. The complete unanswered panel fits on both tested desktop screens. At 390 × 844 the card and all three answers fit, including the existing mobile install button; statistics and footer require a short scroll. Smaller phones and revealed results require scrolling.

These are full-page captures, at CSS pixel scale. Tablet/mobile use Chromium device emulation. The visual matrix uses real scheduled player records with controlled result/time responses; it is separate from actual daily attempts and does not alter the player dataset. Existing interaction tests separately submit genuine answers to the isolated local game database.

## 3. Three card treatments

| EASY — gold | MEDIUM — silver | HARD — electric blue |
| --- | --- | --- |
| ![Gold card](phase-4b-evidence/card-desktop-1440-easy.png) | ![Silver card](phase-4b-evidence/card-desktop-1440-medium.png) | ![Electric blue card](phase-4b-evidence/card-desktop-1440-hard.png) |

Flags are decorative alongside the written nationality. England and Scotland use basic SVG crosses drawn in this source; other supported flags use the device's Unicode emoji. No third-party flag artwork is downloaded or redistributed. Northern Ireland remains text-only. Typography and emoji can vary by operating system.

## 4. Result states

| State | Desktop | Mobile |
| --- | --- | --- |
| Unanswered | [View](phase-4b-evidence/desktop-1440-easy-unanswered.png) | [View](phase-4b-evidence/mobile-easy-unanswered.png) |
| Correct | [View](phase-4b-evidence/desktop-1440-easy-correct.png) | [View](phase-4b-evidence/mobile-easy-correct.png) |
| Incorrect | [View](phase-4b-evidence/desktop-1440-easy-incorrect.png) | [View](phase-4b-evidence/mobile-easy-incorrect.png) |

All three difficulties were checked in all three states at all five screen sizes: **45 combinations**. The gallery includes representative screenshots from every screen size and state, plus individual card crops; the layout JSON files record the full matrix. Screenshots show the settled state; the local game demonstrates the reveal animation.

## 5. Regression and preservation

Final results are recorded in [test-summary.txt](phase-4b-evidence/test-summary.txt) and [validation.json](phase-4b-evidence/validation.json).

- Production build and lint on Node.js 24: PASS.
- Existing site/browser regression plus visual matrix: 111 passed; six existing viewport-specific skips.
- Security boundary checks: 51 passed.
- Database security and isolated snapshot restoration: 335 passed.
- Production site smoke: 16 checks passed.
- Administrator identity/MFA and login throttling: six passed.
- Game tests: 12 passed, including rotation/scheduling and database scenarios.
- Football data tests: 35 passed.
- Keyboard answer selection, result focus, repeat lockout, reload, wrong answers, withdrawn games, copy/native-share hooks and midnight rollover: PASS.
- All new card animations disabled under reduced motion, answer targets at least 44px high, no horizontal game overflow, correct/incorrect feedback expressed in text: PASS.

The six skips belong to the existing fixture-popup animation suite, whose desktop and mobile cases intentionally exclude the other device categories. No game test is skipped.

All 104 verified records, the private game engine, API routes, scoring, scheduling, repeat prevention, streak calculation, database migrations, authentication and dependency lockfile remain unchanged from `8ab3752`. Local browser tests cover the administration controls and endpoint protections. No production database, settings, notifications or external services were used.

## 6. Remaining limitations and costs

- Owner visual acceptance is pending. This is not a deployment approval.
- Physical iOS/Android devices, Safari rendering and actual OS share-sheet delivery have not been verified. Share hooks and fallback behaviour are covered locally; this is not a formal accessibility certification.
- The existing mobile masthead/install button still occupies screen space. Small screens and expanded source/share details scroll normally.
- Device fonts/emoji may differ; nationality text remains readable without a flag glyph.
- Existing anonymous-play limitations remain: progress is browser-local and changing browsers can bypass guest-only attempt identity.
- Additional expenditure: **A$0**. No subscriptions, dependencies, paid assets or hosting changes were introduced.

## 7. Local acceptance

Open **http://localhost:3301/play/guess-the-player**. The compact directory is at **http://localhost:3301/play**.

This is the isolated Phase 4B worktree, with real player facts and a local game database. Other services are fixtures and outbound application requests are intercepted. The Phase 4 baseline remains separately preserved at port 3300/worktree `leedswire-phase4`.

If the Phase 4B server is stopped, run from `leedswire-phase4b`:

```sh
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3301
```

Select one answer, inspect the reveal, try copying/sharing, then reload to confirm the same locked result. Private browsing provides a separate local guest for checking the other outcome. The gallery shows every difficulty without changing the schedule.

**Stop for owner review. No merge, push or deployment.**
