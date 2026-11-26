# Phase 8B — Original design integration

> Subsequent owner refinement: the homepage Daily Challenge has been removed. See [homepage refinement](phase-8b-homepage-refinement.md) for the current preview and checks. The integration report and screenshots below record the earlier state.

26 November 2026 · Local owner acceptance · `phase-8b/original-design-integration`

Phase 8B starts directly from approved **013e0f1**. The unapproved Phase 8 design at **d5b10a0** remains a separate creative exploration. Neither preserved worktree has been overwritten. No merge, push, deployment, production database change, new provider, subscription or additional expenditure has occurred. **A$0.**

## Owner previews and recovery checkpoints

| Version | Local preview | Worktree / checkpoint |
| --- | --- | --- |
| Phase 8B, original design with integrations | http://localhost:3312/ | `../leedswire-phase8b`, branch `phase-8b/original-design-integration` |
| Approved original, unchanged | http://localhost:3310/ | `../leedswire-phase7b`, commit `013e0f1` |
| Phase 8 exploration, unchanged | http://localhost:3311/ | `../leedswire-phase8`, commit `d5b10a0` |

Additional local recovery branches: `recovery/phase8b-original-013e0f1` and `recovery/phase8b-exploration-d5b10a0`. The existing complete `../phase8-approved-recovery.bundle` was verified again; it contains the approved original and earlier live checkpoint. It does not contain the later Phase 8 exploration, which is preserved in its separate branch/worktree and recovery ref.

All three previews run the existing local review launcher with explicit fake service credentials and intercepted external services. Stores are isolated by worktree path. They are not connected to production. The original comparison screenshots were captured during Phase 8 from the same unchanged `013e0f1` codebase; synthetic timestamps and daily cards can differ between captures.

## Updated original homepage

- Original navy backgrounds, background imagery, official logo, header branding, typography, yellow accents, hero, rounded news cards and three-column desktop news presentation are retained.
- The original six-story selection is split after the first three stories to insert a compact Daily Challenge and Review row. The second three stories remain below it whenever the existing aggregation returns enough articles. The earlier noninteractive Play promotion is replaced by actual play within this row.
- Original Club Media layout, all existing channel rows, source attribution, publisher links, advertising formats, placement order, side skins, popup controls, footer, audio and PWA installation remain in place.
- No Phase 8 platinum homepage, editorial header, media redesign or broad typography change was adopted.

## Navigation

Primary navigation now contains News, Transfers, Premier League News, Matchday, The Review, Media and Audio. Play is removed from primary navigation; all game routes and the Play directory remain available. The official logo still links home. Desktop navigation fits within the original header. On mobile and tablet it stays in a single horizontally scrollable row, preserving the original header height; swiping and keyboard focus reveal every link. Active destinations expose `aria-current` and existing keyboard/scroll-reveal behavior is preserved.

The initial mobile/tablet header offsets match the measured original-height navigation, avoiding an insertion shift. The existing ResizeObserver continues to measure the actual header, including the existing installation CTA.

## Up Next and Score Predictor

The existing dark slide-in retains club names, validated crest URLs when supplied, competition, date, local time, venue, home/away marker, dismissal, reduced-motion treatment and analytics events.

- A compact **Make a prediction** disclosure opens the approved score controls and yellow submission button inside the tile. There is no separate homepage predictor panel.
- Saved score confirmation, amendments until kickoff, sharing and a discreet season/history link use the existing ScorePredictor component and API. Dedicated-page community graphics remain unchanged.
- The two feeds have no shared fixture identifier. A unique match is required on **home team, away team, competition and exact kickoff** before controls can submit. Only case, whitespace and a trailing FC suffix are normalised. Ambiguous records, mismatches, missing competition, changed kickoff, missing records and unavailable services cannot silently select another match. No approximate club-name matching is used.
- Existing server deadline, guest identity, version checks, scoring, rate limits and automated settlement are unchanged. The popup reads server time for countdown/locking through the existing predictor.
- Expansion and keyboard focus pause the existing 15-second auto-dismiss timer. Escape and the close control work; manually opening it restores focus to the opener on close. The close control stays at the top of a bounded, scrollable tile on small screens.
- **Up Next · predict** beside the existing homepage Matchday link reopens the tile after dismissal. An unavailable fixture receives explicit feedback. Existing once-per-session automatic presentation remains.

In the isolated demo only, an empty official fixture response can display a clearly labelled synthetic upcoming match from the existing Matchday API. The live official-fixture source and its six-hour cache are unchanged. No new provider or production fallback is introduced. Synthetic clubs are shown as names, without invented crests.

## Compact Daily Challenge

The homepage reuses the same daily question, API, guest cookie, receipt store, verified player card and answer logic as the dedicated game. Gold, silver and electric-blue treatments retain their official icon, career clues and statistics.

The compact feature contains the mystery/revealed card, three answers, correct/incorrect feedback, streak, sharing and expandable verified source details. The full four-metric panel, countdown and detailed browser-progress explanation remain on the dedicated page, accessible through **Your daily game & progress**. Licence attribution remains visible on the homepage. A completed answer does not pull the visitor past the news when they return to the homepage; a deliberate answer still focuses the result.

## Latest LeedsWire Review

The dark, rounded homepage feature includes the latest public review headline, teams/opposition, final score with existing period/penalty caveats, match date, thumbnail when supplied and a link to the full Review. The existing branded placeholder is used until an approved presenter asset is supplied. Synthetic sample commentary is labelled. Missing data is described as unavailable rather than filled with invented scores.

The existing public Review API retains its permission/publication filtering. Its visible-tab refresh is reused; no video generation or script automation was added. The dedicated platinum Review page is unchanged. Matchday, its full league table, form indicators, Match stats comparison bars and individual matches are also unchanged.

## Screenshots and validation

[Open the screenshot gallery](phase-8b-evidence/index.html).

Screenshots are actual browser captures. Popup images were refreshed on the same-source isolated local preview with the Next.js development badge hidden; locked popup states are simulated synthetic UI states.

The gallery includes the full homepage at 1920 × 1080, 1440 × 900, 834 × 1194, 390 × 844 and 320 × 740; original comparisons; navigation; all three player-card treatments; correct/incorrect answers; Up Next collapsed/open/saved/locked; and the retained light Matchday, Review and predictor pages.

**PASS:** Node.js 24 production build, TypeScript and all regression checks. **237 browser tests passed, zero failed, six pre-existing viewport-specific skips**. No failing test was disabled.

- 27 new integration checks across desktop/tablet/mobile: navigation, original layout, all three player-card treatments, both answer outcomes, sharing, both directions of saved daily progress, same prediction across homepage/dedicated/Matchday, amendments, mismatch/ambiguity refusal, locked controls, auto-dismiss pause, focus restoration, reopening and unavailable data.
- Focused final mobile rerun: **19 passed**, including the original first-screen game fit and video hydration.
- Football, game, Matchday, Review and predictor domain suites: **94 passed**.
- Existing security boundary suite: **51 checks passed**.
- Database security and isolated snapshot recovery: **335 checks passed**, using temporary local databases only.
- Production-mode smoke suite: **17 checks passed**, including SEO/analytics, image optimisation, PWA and cookie protections. No live analytics or notifications were sent.
- Advertising asset validation and original responsive placements/administration: PASS.
- Lint: zero errors; one existing unused `hash` warning in `tests/matchday/matchday.test.mjs`.
- Final source hashes match the isolated tested copy. Both preserved worktrees remain clean at their original commits. Original hero, news cards/grid, media rows, advertising, backend, security, APIs, schedules, migrations, dependencies, player-card artwork, Matchday and Review implementation files are unchanged.

Existing navigation selectors were adapted for the requested primary-navigation change and embedded game header; video assertions now target the video dialog explicitly when Up Next is also visible. All functional assertions remain. The first focused run found a new screenshot selector targeting the section heading rather than the news grid; it was corrected before this successful full run. The first full run also exposed the broad video-dialog selector while the synthetic fixture popup was visible; that selector was corrected without changing playback or hydration assertions. The first full run also reached the existing administrator login limit because the new tests repeatedly signed in. They now reuse the same normally authenticated local session as existing Review/Predictor tests, without reusing guest attempts or weakening any production limit. Final mobile review found that wrapping the added navigation links pushed the dedicated game below its approved first-screen fit. The navigation now scrolls horizontally on mobile/tablet at the original height. The media hydration test dismisses the existing popups, as other media tests do; popup behavior is verified independently. All issues were resolved before the final pass.

[Verification manifest](phase-8b-evidence/verification.json) · [Full regression log](phase-8b-evidence/full-regression.log) · [Domain tests](phase-8b-evidence/domain-tests.log).

## Remaining limitations

- Local Chromium viewport emulation does not certify physical iOS/Android devices, Safari/Firefox or production-network performance.
- The local preview uses synthetic news/media/matches and real verified historical player records. No live notification was sent and no production credential was used.
- Popup prediction availability deliberately depends on agreement between the existing official fixture feed and existing predictor schedule. Different naming beyond the explicitly supported formatting, a cup fixture, unavailable data or a changed kickoff can leave the tile visible without prediction controls. The dedicated predictor remains available through its existing route; no replacement provider is required.
- An expanded popup can scroll internally on small screens; it remains collapsed until requested. The original header and advertising sizes are preserved, including the existing tall mobile mid-page creative.
- Guest progress retains its existing browser/device limitations. No accounts or new games were introduced.
- Presenter video is not yet supplied. Existing content, image, crest and football-data permissions and earlier release-readiness requirements remain outstanding; no rights were broadened or inferred from public availability.
- Existing publisher and media integrations were exercised through isolated fixtures, not a fresh live entitlement or production-service audit.

## Exact procedure to reject Phase 8B

1. Stop only the Phase 8B local preview process on port 3312. Leave its branch unmerged/unpushed for reference; no reset or deletion is necessary.
2. Continue using `../leedswire-phase7b` at `013e0f1` and http://localhost:3310/ . This retains all approved functionality and security work with the original appearance.
3. Keep the separate `../leedswire-phase8` exploration at `d5b10a0` if desired; it has not been adopted or changed.
4. If a preserved worktree is unavailable, run the applicable command from another surviving LeedsWire worktree, choosing a fresh target directory:

```sh
git worktree add ../leedswire-original-recovered -b recovery/original-for-owner recovery/phase8b-original-013e0f1
git worktree add ../leedswire-exploration-recovered -b recovery/exploration-for-owner recovery/phase8b-exploration-d5b10a0
```

5. If the shared repository is unavailable, recover the approved original from its previously verified complete bundle:

```sh
git clone --branch recovery/phase8-approved-013e0f1 ../phase8-approved-recovery.bundle ../leedswire-original-recovered
```

6. Under Node.js 24 in the chosen worktree, run `npm ci`, then the existing isolated launcher. Use port 3310 for the original, 3311 for the exploration or 3312 for Phase 8B, stopping only a process already using the chosen port:

```sh
npm run dev:game -- 3310 --matchday
```

No production rollback or database restore is required. No production change has been made. **Stop for owner acceptance.**
