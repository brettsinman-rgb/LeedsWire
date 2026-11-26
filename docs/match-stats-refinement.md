# Matchday / Review — Match stats refinement

26 November 2026 · Local owner review · Baseline `bf45c7a` · Branch `ui/match-stats`

The statistics presentation now uses one shared **Match stats** component in Matchday detail pages, private Matchday summaries, public Reviews and the private Review studio. Review retains its existing expandable section. “Match figures” has been removed from the active interface.

## Presentation

- Home team and values remain on the left; away team and values remain on the right, regardless of which side Leeds occupies.
- Centred stat labels, prominent tabular numerals and paired horizontal bars replace the plain Review rows. Each half-track uses the same scale within that statistic, based on the larger supplied value. Colour identifies the team side, not whether a higher figure is better.
- Local Manrope, deep Leeds blue, muted yellow, platinum surfaces and a rounded comparison container follow the approved design. The component remains legible at 1920, 1440, 834, 390 and 320 pixels.
- Possession, shots, shots on target, corners and expected goals retain the existing values and units. Additional supplied labels/units can use the same component without a new UI mapping. Browser-only synthetic tests cover accurate passes, passing accuracy, cards and big chances missed; those statistics have **not** been added to the provider integration.
- Missing values are not invented or converted to zero. A missing side displays “—” without a comparison bar. A genuine 0–0 comparison leaves both tracks empty. The existing empty-state and Review section-availability behaviour are preserved.

## Screenshots

[Open the complete gallery](match-stats-evidence/index.html). All match data is clearly labelled synthetic local test data, using the existing fixtures.

| View | Matchday | Review, expanded |
| --- | --- | --- |
| Desktop 1440 | [Full page](match-stats-evidence/matchday-1440.png) · [Match stats](match-stats-evidence/matchday-1440-module.png) | [Full page](match-stats-evidence/review-1440.png) · [Match stats](match-stats-evidence/review-1440-module.png) |
| Tablet 834 | [Full page](match-stats-evidence/matchday-834.png) · [Match stats](match-stats-evidence/matchday-834-module.png) | [Full page](match-stats-evidence/review-834.png) · [Match stats](match-stats-evidence/review-834-module.png) |
| Mobile 390 | [Full page](match-stats-evidence/matchday-390.png) · [Match stats](match-stats-evidence/matchday-390-module.png) | [Full page](match-stats-evidence/review-390.png) · [Match stats](match-stats-evidence/review-390-module.png) |
| Small mobile 320 | [Full page](match-stats-evidence/matchday-320.png) | [Full page](match-stats-evidence/review-320.png) |

The gallery also includes 1920px desktop captures. Module-only screenshots retain the selected width, use sufficient capture height and temporarily hide the fixed global header/development badge so the entire graphic is visible. Full-page screenshots retain the original desktop, tablet and mobile viewport sizes; application header behaviour is unchanged.

## Validation

**PASS — all existing regression checks pass.** The complete run passed 204 browser cases with six unchanged viewport-specific popup-animation skips. The 198 prior browser cases remain covered, with six additional comparison cases.

| Check | Result |
| --- | --- |
| Production build / TypeScript, Node.js 24 | PASS |
| Full browser regression | 204 passed, zero failed, six existing skips |
| Football, Guess the Player, Matchday, Review and Predictor domain tests | 94 passed |
| Security boundaries | 51 checks passed |
| Database security and isolated snapshot restoration | 335 checks passed |
| Production-mode smoke checks | 17 passed |
| Final lint | Zero errors; unchanged unused `hash` warning in `tests/matchday/matchday.test.mjs` |

The tests include guest prediction, Review publication/editing, media/audio, ads, existing news pages, authentication and notification protections. All external test services are isolated; no real supporter notification was sent. Final screenshots are regenerated with the dedicated six comparison checks after capture-only adjustments. Evidence: [verification manifest](match-stats-evidence/verification.json), [full regression](match-stats-evidence/regression.log), [domain tests](match-stats-evidence/domain-tests.log), [final screenshots and comparison tests](match-stats-evidence/comparison-tests.log).

Existing label assertions were updated for the requested rename. New browser checks verify exact supplied values, left/right team identity, proportional bar lengths, keyboard expansion, all five viewport widths, future supplied metrics, zero values and missing values. No network, source adapter, database, scheduling, prediction or Review publication logic was changed.

## Local preview

- [Matchday example](http://localhost:3309/matchday/900001)
- [LeedsWire Review](http://localhost:3309/review) — expand **Match stats** beneath the scoreboard

The isolated preview uses fake service credentials and synthetic matches; real notifications and external integrations are blocked. Restart with Node.js 24 and `npm run dev:game -- 3309 --matchday` from this worktree if needed.

**No production changes, merge, push or deployment. A$0 additional expenditure.** Existing provider coverage and permission limitations remain unchanged. Stop for owner review.
