# Phase 8B — Homepage challenge removal

26 November 2026. Local owner review only.

Removed the homepage Daily Guess the Player component, including its heading, card, answers and progress information. Removed the two-column feature wrapper; the retained Review uses its existing side-by-side layout on larger screens and its unchanged stacked layout on mobile. No empty challenge column remains.

The dedicated `/play/guess-the-player` route, game components, database, APIs, automation, Up Next Score Predictor and Review component/data logic are unchanged. News, media, advertising and navigation remain in place. Original Phase 7B and exploration Phase 8 worktrees remain clean.

Preview: http://localhost:3312/ — existing isolated sample feeds, no production connection.

Validation: **42 focused browser tests passed**, zero failures, across desktop, tablet and mobile (`home-integration.spec.ts` and `game.spec.ts`). This includes retained game play, persistence, administration, security and daily rollover, plus Up Next submission, amendments and locking. Obsolete homepage-play tests were removed; dedicated-game coverage remains. Targeted ESLint and `git diff --check` passed. The full regression suite and production build were not repeated for this limited UI removal.

Direct preview checks at 1440, 834 and 390 pixels: no horizontal overflow, no JavaScript page errors, and no homepage requests to the daily game API. Screenshots use isolated sample content; external video thumbnails are blocked during capture.

Screenshots: [desktop](phase-8b-homepage-refinement-evidence/homepage-desktop.png), [tablet](phase-8b-homepage-refinement-evidence/homepage-tablet.png), [mobile](phase-8b-homepage-refinement-evidence/homepage-mobile.png).

A$0 expenditure. No production changes, merge, push or deployment. Awaiting owner review.
