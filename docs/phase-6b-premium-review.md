# Phase 6B — Premium LeedsWire Review refinement

26 November 2026 · Local owner acceptance · Baseline `b505170` · Branch `phase-6b/premium-review`

The public Review composition has been refined locally. The existing manual script, Higgsfield production, YouTube upload and owner-approved publishing workflow is preserved. **A$0 additional expenditure. No production changes, merge, push or deployment.**

## 1. Refined public page

The introduction now leads directly with **The LeedsWire Review.** and **90 minutes of football. 60 seconds of Aussie banter.** The repeated brand row, “After the final whistle” label and “Leeds through an Aussie lens” eyebrow have been removed from the public introduction. The existing global site header is unchanged.

Manrope, platinum backgrounds, white surfaces, deep Leeds blue and restrained yellow remain. The shorter masthead and refined underline bring the featured video higher on the page. The reference was the existing homepage [ArticleCard](../src/components/ArticleCard.tsx): regular cards use `1rem` corners and featured cards use `1.15rem`. Those proportions are reused in scoped Review styles, with subtle borders and shadows.

## 2. Featured review

- A rounded 9:16 video leads on the left, with the editorial headline, description and match panel on the right. Desktop video size remains **288 × 512px**; tablet uses a 248px-wide player and mobile a maximum 270px-wide player.
- The placeholder has original, code-rendered LeedsWire typography and the official existing icon. No image or character was generated. Approved thumbnails replace it; a configured presenter image can fill the space when no dedicated thumbnail is supplied.
- The compact scoreboard groups teams, score and scorers together. Date, competition, goal times, own goals, penalties, extra time, match figures and the full Matchday link remain available.
- A small textual **Win / Draw / Loss** badge uses the same Leeds team ID and score interpretation as Matchday. Shootouts determine the outcome separately from the displayed match score. Unresolved score scope and awarded matches do not receive a guessed result badge.
- The player still loads only after an explicit click, uses the existing privacy-enhanced YouTube URL and disables autoplay. Invalid/missing image responses return to the branded placeholder.

Club crests remain the existing Matchday **neutral-initials fallback**, clearly labelled as unavailable. No new club artwork or permission claim was introduced.

## 3. Previous reviews library

“From the touchline” is now **Previous reviews**. Each card has a rounded, clipped 16:9 thumbnail, subtle play control, headline, opposition, final score, match date and compact result badge. Card heights align across each desktop/tablet row.

The layout is three columns on desktop, two on tablet and one on mobile. The displayed feature is excluded from the archive. Choosing an older review moves it into the feature; **Back to latest** returns to the newest review in the selected season. Keyboard focus follows the displayed headline, with reduced-motion preferences respected. Season filtering, chronological ordering and the existing refresh interval are preserved.

There is no verified duration field in the approved Phase 6 data, so no duration badges are invented. Approved thumbnails and presenter imagery are used when configured; otherwise cards explicitly say **Demo thumbnail** or **Thumbnail pending**.

## 4. Presenter profile

The compact profile uses a circular portrait when supplied, the existing configurable name and introduction, and the mandatory AI-generated presenter disclosure. Until an owner-approved character image is available, the official LeedsWire icon occupies the circular placeholder. The existing default name and introduction are unchanged; no new permanent identity, portrait, voice or production service has been created.

## 5. Screenshots and previews

[Open the complete screenshot gallery](phase-6b-evidence/index.html).

| View | Evidence |
| --- | --- |
| Desktop, 1920 × 1080 | [Public Review](phase-6b-evidence/review-1920.png) |
| Desktop, 1440 × 900 | [Public Review](phase-6b-evidence/review-1440.png) |
| Tablet, 834 × 1194 | [Public Review](phase-6b-evidence/review-834.png) |
| Mobile, 390 × 844 | [Public Review](phase-6b-evidence/review-390.png) |
| Small mobile, 320 × 720 | [Public Review](phase-6b-evidence/review-320.png) |
| Expanded synthetic video library | [Desktop](phase-6b-evidence/library-desktop.png) · [Tablet](phase-6b-evidence/library-tablet.png) · [Mobile](phase-6b-evidence/library-mobile.png) |

The ordinary preview retains the existing **two published synthetic reviews**, so one appears as the feature and one in Previous reviews. The expanded-library screenshots use six additional **browser-only synthetic layout fixtures**, clearly labelled, to demonstrate full rows and win/draw/loss presentation. These fixtures are not inserted into the database or presented as real matches. No finished presenter footage is available.

## 6. Validation

**PASS — 180 browser checks, zero failures and six existing viewport skips.** This includes all 30 Review workflow/design cases. The six skips remain the existing popup-animation cases that do not apply to those viewport projects.

| Full-suite check | Result |
| --- | --- |
| Production build / TypeScript, Node.js 24 | PASS |
| Existing unit/service tests | PASS |
| Security boundaries | PASS — 51 checks |
| Database security and isolated recovery | PASS — 335 checks |
| Isolated production smoke | PASS — 16 checks |
| Advertising assets | PASS — 10 configured, 20 available |
| Lint | PASS — no errors; one existing unused-import warning |

No live notification, analytics event or production write was sent. Source hashes match the tested isolated copy.

- Focused Review workflow/design browser checks: **30 passed**, across desktop, tablet and mobile.
- Review domain, database and recovery tests: **13 passed**.
- Matchday tests: **17 passed**.
- Guess the Player tests: **12 passed**.
- Design coverage: required viewport sizes, no horizontal page overflow, 9:16 player and 16:9 thumbnails, corner radii/clipping, equal-height library rows, archive ordering/exclusion, keyboard activation and focus, image fallbacks, configured circular portrait, no autoplay, and correct result badges for home/away/shootout/unresolved states.
- Existing Review coverage: match association, copying summaries, script entry, private preview, approval, publish/edit/replace/unpublish, draft privacy, season filtering, refresh, authentication, stale edits, CSRF, bounded requests and session expiry.

The changes are confined to Review presentation components/styles and UI tests. Database migrations, APIs, server validation, review storage, admin publishing actions, dependencies, global header, Matchday logic, Guess the Player and advertising remain unchanged. The studio's private preview uses the same refined feature presentation as the public page.

Evidence: [full regression](phase-6b-evidence/regression.log), [review tests](phase-6b-evidence/review-tests.log), [Matchday tests](phase-6b-evidence/matchday-tests.log), [game tests](phase-6b-evidence/game-tests.log), [source verification](phase-6b-evidence/verification.json), [local preview checks](phase-6b-evidence/preview-checks.json).

## 7. Remaining limitations

- Real presenter imagery, finished review videos and thumbnails still need owner approval and supply. Actual YouTube decoding/playback, channel permissions and video duration remain **NOT VERIFIED**; browser tests intercept external video frames.
- Club-crest permissions remain unverified. The existing initials fallback is retained.
- Screenshots and responsive tests use Chromium/device emulation, not physical iOS Safari or Android hardware. Keyboard focus, labels, control sizes, clipping and layout are checked; this is not a full assistive-technology certification.
- Phase 6 production prerequisites remain: approved migration/release process, data and content permissions, and hosted recovery coverage. This phase adds no migration, provider, paid service or infrastructure.

## 8. Owner acceptance URLs

- **Public Review:** http://localhost:3307/review
- **Existing review studio:** http://localhost:3307/admin/matchday/reviews
- **Matchday:** http://localhost:3307/matchday
- **Guess the Player:** http://localhost:3307/play/guess-the-player

Administrator test sign-in: `/admin/login`, password **`e2e-admin`**. This is the isolated preview's fake credential. Local publishing affects only its synthetic database. Scripts, video URLs and presenter settings remain under the existing manual owner workflow.

Restart if needed:

```sh
cd /Users/brettinman/Desktop/Clubwire_Leeds/leedswire-phase6b
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3307 --matchday
```

The approved Phase 6 baseline remains preserved in its separate worktree. Stop for owner acceptance; no production release is authorized by this phase.
