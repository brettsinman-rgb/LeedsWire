# Phase 5C — Premium Matchday redesign

25 November 2026 · Local owner acceptance candidate · Baseline `88a3df8` · Branch `phase-5c/premium-matchday`

**Ready for local owner review.** The Matchday composition, typography and football presentation have been redesigned. Nothing has been deployed, merged into the production branch or pushed. Additional expenditure: **A$0**.

## 1. Design delivered

- A near-white match band replaces the previous dashboard-like arrangement. Next fixture and latest result sit together on desktop and stack on mobile, with dominant teams, central time/score, competition, date, venue, countdown and available scorers.
- Compact Overview, Fixtures, Results and League Table links navigate within the same page. Links from match details and direct bookmarks work after asynchronous data loading.
- Fixture and result rows use a shared five-column structure: home name, neutral crest fallback, time/score, fallback, away name. The central column stays aligned across all rows. Date/competition groups, fine separators, stronger Leeds typography and W/D/L circles distinguish results.
- The league table now occupies the full content width. It presents position, movement, club, P/W/D/L/GF/GA/GD/points, last-five form and next opponent when supplied. Leeds has a restrained yellow row. Form letters and accessible labels supplement colour.
- Mobile initially shows position, club, played, goal difference and points. **All statistics** reveals the complete horizontally scrollable table, with the club column pinned. Keyboard users can focus and scroll the region. Tablet includes a scrolling hint.
- Individual match pages have a central scoreboard, aligned scorer information, a compact event timeline, separate comparison values and yellow/blue bars, and clear starting lineups. Mobile lineups stack by club so player names have sufficient room.
- The existing private, read-only administrator summary screen shares the new typography and surfaces. Its authorization, GET-only data loading, polling, verification conditions and session-expiry handling are preserved.

The official LeedsWire favicon, global website header, advertising, Guess the Player and unrelated pages are unchanged. Matchday styles are scoped; no global font or stylesheet replacement was made.

## 2. Typography and crest permissions

**Manrope variable font, locally hosted.** The unmodified 200–800 weight font is supplied under the SIL Open Font License 1.1, which permits commercial embedding and redistribution with the notice. Next.js serves it locally using `next/font/local`; browser checks confirmed the font loaded and no external font requests were made. The source asset is 164,700 bytes. No package or paid font service was added.

The pinned [Google Fonts source](https://github.com/google/fonts/tree/b31870aff700ab7a1d74fa0c6887d95beb9e0037/ofl/manrope), [included licence](../src/components/matchday/fonts/OFL.txt), [provenance](../src/components/matchday/fonts/provenance.json) and file hashes in the verification manifest document the font.

**Club crest rights remain NOT VERIFIED.** The [Phase 2D rights review](phase-2d-licensing-privacy.md) did not establish permission for the existing Leeds club crest. No new club marks were downloaded or reused here. All Matchday club slots therefore use consistent neutral initials with “crest unavailable” accessible labels/tooltips. These are expressly fallbacks, not invented official crests. The official LeedsWire icon retains its original colours and proportions. Licensed club assets can replace the fallbacks following separate rights verification.

## 3. Screenshots

[Open the complete review gallery](phase-5c-evidence/index.html). All matches, opponents, performances and standings shown are synthetic, clearly labelled test data. The supplied reference screenshots informed composition only; their football facts and branded artwork were not imported.

| Viewport | Overview | Individual match | Statistics |
| --- | --- | --- | --- |
| 1920 × 1080 | [Full page](phase-5c-evidence/overview-1920.png) · [First viewport](phase-5c-evidence/overview-1920-viewport.png) | [Match](phase-5c-evidence/match-1920.png) | [Comparison](phase-5c-evidence/statistics-1920.png) |
| 1440 × 900 | [Overview](phase-5c-evidence/overview-1440.png) | [Match](phase-5c-evidence/match-1440.png) | [Comparison](phase-5c-evidence/statistics-1440.png) |
| 834 × 1194 tablet | [Overview](phase-5c-evidence/overview-834.png) | [Match](phase-5c-evidence/match-834.png) | [Comparison](phase-5c-evidence/statistics-834.png) |
| 390 × 844 mobile | [Overview](phase-5c-evidence/overview-390.png) | [Match](phase-5c-evidence/match-390.png) | [Comparison](phase-5c-evidence/statistics-390.png) |
| 320 × 720 mobile | [Overview](phase-5c-evidence/overview-320.png) | [Match](phase-5c-evidence/match-320.png) | [Comparison](phase-5c-evidence/statistics-320.png) |

Additional evidence includes the [full 20-team table](phase-5c-evidence/league-table-1920.png), [expanded mobile table](phase-5c-evidence/table-expanded-390.png), [administrator summary](phase-5c-evidence/summary-desktop.png), and draw/loss/upcoming/postponed/missing/conflicting/empty/error states in the gallery.

## 4. Representative table and data integrity

The local demo now uses 20 teams and a deterministic round-robin match ledger. Eleven rounds produce coherent played, won, drawn, lost, goals and points totals. Previous-round standings establish movement; the last five results and next round establish form and next opponent. Leeds’s three most recent results remain the approved synthetic loss, draw and win; its next opponent remains Eastborough United.

The domain test checks 20 unique clubs, unique sequential positions, valid previous positions, balanced goals for/against and wins/losses, P = W + D + L, points = 3W + D, five distinct opponents in each form sequence, reciprocal next fixtures and agreement with the existing Leeds examples. [Synthetic table JSON](phase-5c-evidence/synthetic-league.json).

These optional presentation fields are attached only by the isolated local demo store. No production database columns, migrations, API provider mapping or ingestion process were changed. Real-provider rows without verified movement, form or next-opponent fields display **—**. No qualification/relegation markers are asserted without verified rules. The demo's “official” standings-basis test value is part of a synthetic fixture contract, not a claim about a real league table.

## 5. Validation

| Check | Result |
| --- | --- |
| Existing full isolated regression suite | **PASS — 141 browser cases, 0 failures, 6 intentional viewport skips** |
| Final focused Matchday suite | **PASS — 39 cases** across desktop, tablet and mobile, including all five requested screenshot sizes |
| Matchday domain/database/worker tests | **PASS — 17**, including the new 20-team coherence check |
| Guess the Player engine/database tests | **PASS — 12** |
| Existing unit/service tests | **PASS** in the full regression run |
| Security boundaries | **PASS — 51 checks** |
| Database security and isolated recovery | **PASS — 335 checks** |
| Production build / TypeScript | **PASS**, final source, Node.js 24, unchanged dependency lockfile |
| Production smoke | **PASS — 16 checks**, isolated fake services |
| ESLint | **PASS**, no errors; one pre-existing unused `hash` import warning in the Matchday test file |
| Advertising asset validation | **PASS — 10 configured, 20 available** |
| Approved Phase 5B worktree | **PASS — clean at 88a3df8** |

The combined coverage represents **150 unique passing browser cases** and six intentional skips, not 180 distinct cases: the focused run repeats 30 existing Matchday cases and adds nine new ones. The six skips select desktop/mobile-specific popup animation cases for their applicable viewports. Both mobile audio checks that failed in Phase 5B passed in this full run; this observation does not establish the cause of the earlier intermittent failures.

The final focused run covers score alignment, local font loading, neutral fallback labels, 20 rows, missing optional fields, mobile expansion and keyboard scrolling, internal/bookmarked navigation, no page-level horizontal overflow, readable secondary-text contrast, visible focus, fixture/detail states, live refresh, statistics, XIs, private summary protection and session expiry. Browser tests use Chromium with tablet/mobile emulation; this is not a physical-device Safari/Android or complete accessibility audit.

An earlier focused run had three test-only failures because its font assertion expected the family name “Manrope”; Next.js generated “matchdayFont”. The corrected assertion checks the loaded local font face. Final screenshots also wait for the existing header animation, and the table close-up uses a full-page clip to avoid a fixed-header overlap. No unrelated header change was made.

Evidence: [full regression](phase-5c-evidence/regression.log), [final Matchday browser run](phase-5c-evidence/matchday-browser.log), [initial test assertion failures](phase-5c-evidence/matchday-browser-initial.log), [build](phase-5c-evidence/build.log), [lint](phase-5c-evidence/lint.log), [Matchday tests](phase-5c-evidence/matchday-tests.log), [game tests](phase-5c-evidence/game-tests.log), [verification manifest](phase-5c-evidence/verification.json).

## 6. Limits and preserved scope

- The preview uses invented matches and a synthetic table, not live football data. It does not call the football account or send supporter notifications.
- Live-data activation, extended native provider-field mapping, commercial display/storage/video permissions, request headroom and quota-boundary reconciliation remain separate [Phase 5 requirements](phase-5-matchday-centre.md). This design phase does not claim to resolve them.
- Genuine club crests remain unavailable pending rights verification. Missing real form/movement/next opponents remain unavailable rather than inferred from the limited Leeds fixture list.
- Supabase-identity browser tests were not rerun; the preserved administrator flow was tested using isolated legacy credentials.
- The existing persistent local fixture store retains its seeded dates and does not simulate ongoing ingestion. No provider, database schema, cron schedule, production setting, credential, game dataset or subscription was changed.

## 7. Local owner preview

**http://localhost:3305/matchday**

Match example: **http://localhost:3305/matchday/900001**. Private summaries: **http://localhost:3305/admin/matchday**. Game: **http://localhost:3305/play/guess-the-player**.

For the private local screen, sign into `/admin/login` using the isolated test password `e2e-admin`, then open `/admin/matchday`. This is a fake local environment, not a production credential.

The new checkout is `leedswire-phase5c`; Phase 5B remains separate. Restart the preview if needed:

```sh
cd /Users/brettinman/Desktop/Clubwire_Leeds/leedswire-phase5c
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3305 --matchday
```

**Stop for owner acceptance. No production action is proposed or authorized by this report.**
