# Phase 5B — Matchday design refinement

25 November 2026 · Local owner review · Approved functional baseline: `dd38bc0` · Branch: `phase-5b/matchday-design`

**The refined Matchday interface is ready for local visual acceptance.** Changes are confined to Matchday presentation, its scoped stylesheet and the requested read-only administrator summary screen, plus review evidence and browser tests. The approved Phase 5 worktree remains clean and unchanged.

## 1. Design refinements

- Retained the dark navy shell and official LeedsWire icon. Major panels now use warm off-white, with platinum surfaces distinguishing the latest result and statistics.
- Deep Leeds blue replaces pale text on the light panels; slate secondary text makes competition, venue, dates and status easier to distinguish.
- Yellow marks the next-fixture label, countdown, panel rules and Leeds league-table row. Subtle green appears only for confirmed, non-stale, unconflicted Leeds wins; draws, losses and unconfirmed results remain neutral. This is a presentation rule, not a change to result calculation or storage.
- Stronger page titles, more confident section headings, larger scores and aligned tabular numerals establish a clearer hierarchy. The Matchday-only system-font stack adds no font files, requests, dependencies or licensing requirements.
- Fixture rows, table columns, event timing and lineups have clearer dividers, spacing and text weights. Layouts remain compact and adapt down to 320px.
- Statistics use larger aligned values, centred labels, a quieter platinum surface, explicit home/away colour keys and more distinct yellow/blue comparison bars. Existing values and comparison calculations are preserved.
- Missing data, unconfirmed results, postponed fixtures, conflicts and delayed updates retain their existing messages and behaviour, with readable warning surfaces.

The runtime change affects four files: `MatchdayCentre.tsx`, `matchday.module.css`, the new `MatchdaySummaries.tsx` presentation component and `/admin/matchday/page.tsx`. APIs, provider integration, database schema, fixtures, results, existing polling, countdown calculations, summary generation, game logic and data are unchanged. No global stylesheet, website header, advertising or unrelated page was redesigned.

## 2–5. Desktop, mobile, centre, match and statistics screenshots

[Open the complete screenshot gallery](phase-5b-evidence/index.html).

| View | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Main Matchday Centre | [View](phase-5b-evidence/matchday-desktop.png) | [View](phase-5b-evidence/matchday-tablet.png) | [View](phase-5b-evidence/matchday-mobile.png) |
| Individual match | [View](phase-5b-evidence/detail-desktop.png) | [View](phase-5b-evidence/detail-tablet.png) | [View](phase-5b-evidence/detail-mobile.png) |
| Updated stats/comparison | [View](phase-5b-evidence/stats-desktop.png) | [View](phase-5b-evidence/stats-tablet.png) | [View](phase-5b-evidence/stats-mobile.png) |
| League table | [View](phase-5b-evidence/table-desktop.png) | [View](phase-5b-evidence/table-tablet.png) | [View](phase-5b-evidence/table-mobile.png) |
| Administrator summaries | [View](phase-5b-evidence/summary-desktop.png) | [View](phase-5b-evidence/summary-tablet.png) | [View](phase-5b-evidence/summary-mobile.png) |

The gallery also contains win/draw/loss, upcoming/postponed, missing/conflicting, empty/unavailable states and 320px centre/detail captures. All new football examples remain clearly labelled synthetic test fixtures.

**Summary presentation:** As requested, `/admin/matchday` is an administrator-only, read-only screen using the existing `/api/admin/matchday` endpoint. It shows stored win/draw/loss summaries, factual incidents, key substitutions, recorded contributions, comparison statistics, supported talking points, league snapshot caveats and limitations. A match selector changes the view; the screen polls stored data every 60 seconds. The existing login guard and API authorization remain in force, and the page is marked noindex. Unverified or superseded summaries withhold review facts; an expired session clears private content. No summary generation, database writes, scriptwriter or publishing controls were added.

## 6. Regression and browser results

| Check | Result |
| --- | --- |
| Production build, TypeScript, ESLint, ad-asset validation | PASS on Node.js 24.22.3 |
| Existing unit/service regressions | PASS |
| Security boundaries | 51 checks PASS |
| Database security and snapshot recovery | 335 checks PASS |
| Production smoke with isolated services | 16 checks PASS |
| Existing Matchday browser functionality | 12 cases PASS across desktop/tablet/mobile |
| New Matchday design checks | 9 cases PASS; final screenshot run also 9/9 |
| Read-only administrator summary screen | 9 cases PASS, including authentication, no-write checks, refresh and session expiry |
| Matchday domain/database/worker tests | 16 PASS |
| Guess the Player engine/database tests | 12 PASS; existing game browser cases also PASS |
| Combined cross-site browser result | 139 unique PASS; two unresolved audio failures; six intentional viewport skips |
| Runtime source vs successful isolated build | Exact byte match |
| Existing data, APIs, automation, deployment settings and assets | Unchanged from `dd38bc0` |

Screenshots cover 1920px desktop, 834px tablet, 390px mobile and additional 320px centre/detail layouts. The authenticated summary screen is also checked at the desktop/tablet/mobile sizes. No horizontal document overflow was observed in these checks.

The existing Matchday browser cases cover fixtures, timezone conversion, countdown, events, XIs, statistics, table, refresh, authorization, missing/conflicting data, extra time and penalties. The design cases additionally check contrast of key secondary/fixture text (at least 4.5:1), visible keyboard focus, positive-result colour rules, full-page fit and narrow-mobile layouts. This is targeted accessibility verification, not a complete WCAG audit.

The final build includes the administrator screen. Lint reports no errors and one existing unused-import warning in the unchanged Matchday logic test file. The administrator tests initially exposed a test-fixture assumption about React development effect replay; the corrected fixture passed all nine checks without an application change.

The full suite initially recorded 129 passes, three failures and six intentional viewport skips. The popup animation passed when rerun unchanged. Both mobile audio playback checks continued to fail and reproduced on the unchanged approved Phase 5 baseline (`dd38bc0`): the audio clock did not advance normally. This comparison does not establish the underlying cause, and those two checks are **not claimed as passing**. Audio code, assets, tests and global styles have not been modified in Phase 5B. Desktop/tablet audio checks passed in the full run.

Evidence: [full regression](phase-5b-evidence/regression.log), [mobile recheck](phase-5b-evidence/mobile-recheck.log), [approved-baseline audio comparison](phase-5b-evidence/baseline-audio.log), [final design checks](phase-5b-evidence/design-browser.log), [administrator summary checks](phase-5b-evidence/summary-browser.log), [final build](phase-5b-evidence/build.log), [final lint](phase-5b-evidence/lint.log), [Matchday logic tests](phase-5b-evidence/matchday-tests.log), [game tests](phase-5b-evidence/game-tests.log), [source verification](phase-5b-evidence/verification.json).

No test sent real supporter notifications or wrote to production services.

## 7. Remaining limitations

- The two baseline-reproducible mobile audio test failures remain unresolved. A fully green cross-site browser suite is not claimed.
- Administrator browser checks use the isolated legacy login flow. Hosted Supabase-identity behaviour was not reverified in this phase.
- Browser checks use Chromium desktop and tablet/mobile emulation. Physical-device Safari and Android testing were not performed.
- Summary viewing is private and read-only. It depends on existing stored summaries and their verification status; it does not generate scripts or videos.
- Phase 5's real-data mapping, commercial-permission and account-headroom requirements remain as recorded in the [Phase 5 report](phase-5-matchday-centre.md). This design pass neither resolves nor changes them.
- The persistent local demo does not ingest live data. Its clearly labelled synthetic fixture dates and freshness are preserved between restarts.

**Additional expenditure: A$0.** No new fonts, packages, providers, subscriptions or paid services. No production database changes, deployment, merge or push.

## 8. Local owner preview

**http://localhost:3304/matchday**

Individual match: **http://localhost:3304/matchday/900001**.

Administrator summaries: **http://localhost:3304/admin/matchday**. The isolated preview uses the test password `e2e-admin` at `/admin/login`; after login, open the summary URL. This password belongs only to the fake local review environment—do not use or change production credentials.

The original Phase 5 preview remains separately available on port 3303. Phase 5B runs from its isolated worktree, with fake service credentials, blocked outbound application requests and local stores. If stopped, restart from `leedswire-phase5b`:

```sh
PATH=/tmp/leedswire-phase2c-tools/node_modules/.bin:$PATH npm run dev:game -- 3304 --matchday
```

Check the next fixture, latest result, list/table hierarchy and individual match statistics on desktop and mobile. No production action is proposed in this phase. Work stops here for owner review.
