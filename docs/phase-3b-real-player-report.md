# LeedsWire 2.0 — Phase 3B: real player data

Completed locally on **25 November 2026 (Australia/Brisbane)**, based on approved Phase 3 commit `c85f1df`, retaining Phase 2D `e09453b`. Branch: `phase-3b/real-player-data`.

**GO to develop the first historical Guess the Player game.** Delivered **104 source-checked, commercially reusable former players**, a populated local Phase 3 database, and ten original card examples. Additional expenditure: **A$0**. No production changes, deployment, migrations, paid services, new football provider or live notifications.

## 1. Existing football provider capabilities

The existing **Footballdata.io** key was tested privately through its normal authenticated API. This is the existing `footballdata.io` service, not the separate similarly named football-data.org service. The account endpoint reports **plan `free`, monthly limit 2,000**. Initial remaining allowance: 1,897. Final check: 114 used, **1,886 remaining**. Ten bounded diagnostic endpoint requests and two account checks were made. Account-wide counters also serve the unchanged production integration; they are not a billing statement. No credentials or raw response exports are in this release.

Evidence: [initial account check](phase-3b-evidence/provider-account.json), [final account check](phase-3b-evidence/provider-account-final.json), [ten endpoint checks](phase-3b-evidence/provider-probes.json), [capability and quality summary](phase-3b-evidence/provider-capabilities.json). All ten diagnostic requests returned HTTP 200 / success / Free plan. This replaces the earlier uncertainty about endpoint access under the current account.

| Requested information | Current-account result | Evidence and limits |
|---|---|---|
| Goalscorers and goal times | **PASS — available, normalisation needed** | `/matches/{id}/events` supplies names/IDs, team side, goal type, assists and raw time. One stoppage-time goal had a NULL normalised minute but raw `90+1`. |
| Starting lineups | **PASS — available** | `/matches/{id}` supplied 11 starters per side in both samples, with names, IDs, positions and shirt numbers; nine bench rows per side. |
| Match statistics | **PASS — available** | `/matches/{id}/stats` supplied shots/on target, possession, xG, corners, cards, fouls and other groups listed in the evidence. |
| Substitutions | **PASS — available, filtering needed** | Event and bench data contain incoming/outgoing players and raw times. Each sample labelled all 18 bench rows as substitutions; only ten had outgoing players. Eight unused bench rows must be rejected. |
| Current squad information | **PASS for season roster; current registration NOT VERIFIED** | `/teams/193/players?season_id=103535&league_id=15` returned 27 player-season rows for 2026/27. Unfiltered response mixed 53 rows across two seasons. This alone cannot establish today's registered/available first-team squad. |
| Player statistics | **PASS — available, incomplete/inconsistent fields** | `/players/8906` returned a profile and five season entries; the scoped `/players/8906/stats` request succeeded. Appearances, minutes, goals, assists, cards and detailed metrics are represented, with NULLs and conflicting total/home/away splits. |

The checks cover two completed Premier League matches (IDs `740745801` and `1000023055`), one team/season and one detailed player profile. Cup coverage, every historical season, live latency and comprehensive accuracy are **NOT VERIFIED**. Successful retrieval is evidence of access, not an independent confirmation of every football fact.

The existing fixtures, results and full-time notification adapter, configuration and request schedule are unchanged. No real notification was manually triggered.

## 2. Additional match data and future Aussie reviews

The existing account already exposes most inputs needed for a factual 45–60 second review: match identity, venue, final/half-time scores, scorers, assists, event times, cards, lineups, substitutions and team statistics. Attendance and update fields also appear. No replacement provider or additional API access is currently justified by the tested endpoint availability.

Before a future review can safely use these responses:

- Reconcile confirmed goals with the final score. A penalty goal appeared both as a goal and a separate penalty event; counting both would invent an extra goal. Handle own goals, disallowed goals and shootouts explicitly when those cases are encountered.
- Parse stoppage time from the supplied raw time when the normalised minute is absent. All substitution normalised minutes were NULL in these samples; actual times are present in raw/bench fields. Missing times remain missing if those fields cannot establish them.
- Reject unused-bench “substitutions” with absent outgoing players and sentinel `-1` times. Preserve canonical provider player IDs; raw upstream IDs use a different identifier space.
- Require settled final status, consistent score/goal counts, adequate source freshness and a later correction check. Do not turn a NULL statistic into zero. Player appearances/minutes totals did not equal their home-plus-away splits in the inspected profile, so those splits cannot be used interchangeably.
- State measurable facts only. Possession, shots and xG can support narrow comparisons, not invented tactical explanations, atmosphere, injuries, quotes or claims that a player “dominated”. Table implications require a complete fresh standings snapshot; that endpoint was not tested in this phase, so omit such claims until verified.

A later lean script template can allocate roughly 10 seconds to result/context, 20–25 to verified scoring moments, and the remaining time to one or two supported observations and a short Leeds-focused sign-off. Duration needs a spoken timing check; around 100–140 words is a starting production constraint, not a guaranteed runtime. Aussie phrasing can be original without generating new facts. The owner remains the manual Higgsfield video producer. **No review generator, AI service, video automation or publishing flow was implemented.**

**Rights remain separate from access:** Footballdata.io's terms make commercial use and long-term retention dependent on the plan/agreement, and restrict standalone raw redistribution. The API plan response does not establish this account's commercial display/video or permanent storage rights. Obtain written clarification before new commercial reuse or bulk historical storage; this is not a reason to replace the functioning integration or buy a plan now. No provider facts were imported into the game dataset. [Provider terms](https://footballdata.io/terms).

## 3. Historical sources and usage permissions

| Source | How it was used | Reuse basis |
|---|---|---|
| English Wikipedia player biographies, pinned revisions | Full names, general roles, senior Leeds spells, explicitly league-only appearances/goals; international teams where present | Adapted facts/clues released under CC BY-SA 4.0 with article attribution and change notice. |
| Leeds United player list, revision `1372337087` | Candidate identities, explicit football nationality and Leeds playing position | Same attribution/share-alike conditions. Its **all-competition totals were not used** for league clues. |
| Football biography template documentation, revision `1383292937` | Establishes the domestic league statistical definition, including substitute appearances and excluding playoffs | Linked source definition retained with every player. |
| Wikidata structured career claims | Exact per-spell corroboration of start/end years, appearances and goals, with statement IDs and actual date precision | CC0 structured data. Captured claim values retained; no unverified entity revision asserted. |

Commercial adaptation and redistribution are allowed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) with attribution, a licence link, a notice of changes and share-alike for the adapted data/clue text; do not add restrictions to that material. The release includes these conditions and source links per record and card. [Wikimedia reuse terms](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content) and [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) provide the source basis. This does not claim rights to player photos, logos or endorsement, and does not relicense the existing application.

No restricted archive was scraped. No non-commercial-only dataset, proprietary EA artwork, images or copied biography prose is included. The reusable historical dataset does not require an ongoing provider subscription or AI research.

## 4. Verified game-ready players

**104 verified former players from 203 candidates reviewed; 99 excluded.** The accepted set covers **113 senior/loan spells, 1920–2023, 15 football nationalities**, with 6 goalkeepers, 32 defenders, 25 midfielders and 41 forwards under broad display categories.

Examples of coverage: Billy Bremner, Jack Charlton, Norman Hunter and Eddie Gray; Gary Speed, Gary McAllister, Lucas Radebe, Nigel Martyn and Mark Viduka; Championship-era Robert Snodgrass, Fabian Delph, Lewis Cook and Chris Wood; cult favourites Vinnie Jones, Ian Baird and Rodolph Austin; recent former players Kalvin Phillips, Raphinha and Rodrigo Moreno. These category descriptions are editorial examples, not new database classifications.

**Current squad members: 0 game-ready.** The researched current candidates had stale/undated totals or lacked exact corroboration. They remain excluded, even when a provider profile exists. The 100-player target is exceeded without treating stale current totals as verified. A later current-player addition needs fresh dated league totals and adequate reusable evidence.

“Verified” is explicitly **source-checked**, not independently audited match by match: biography league fields and Wikidata qualifiers agree exactly for every accepted senior spell. The Wikimedia sources can share upstream material. Nationality is explicitly listed football nationality; 78 records also match supplied international-team fields, while 26 rely on the explicit list field. Position is the single stated Leeds role, not an inference from goals or a later club role. Unknown statistics remain unknown and excluded.

Artifacts: [game-ready JSON](../data/football/real/players.json), [source checks](../data/football/real/source-checks.json), [excluded candidates](../data/football/real/excluded.json), [definitions, attribution and local commands](../data/football/real/README.md).

The existing Phase 3 schema was populated in a fresh **local PGlite database only** and saved at `/Users/brettinman/Desktop/Clubwire_Leeds/phase3b-local-data/football.tar.gz`, with a SHA-256 manifest alongside it. Reloading that archive recovered all 104 verified players. It contains no synthetic players, production records or credentials. No schema expansion or new migration was necessary. An integration test also imported over the earlier Phase 3 observations and confirmed stable identity merging, retained prior evidence and idempotence.

## 5. Ten automatically generated challenges

Open the [original interactive card examples](phase-3b-challenges.html). The offline file includes answers for owner review; it is not a public game endpoint. It works without a server, images, external fonts, network requests or AI. [Machine-readable examples](../data/football/real/challenges.json) and [standalone table](phase-3b-evidence/challenges.md) are included.

All appearances/goals below are **senior Leeds domestic league totals**, summed across listed Leeds spells. Separate spells are shown separately, including loans in the same calendar year. Each answer links to its pinned player source; the card adds nationality/position, statistical-definition and Wikidata references.

| # | Difficulty | Position · nationality | Leeds years | League apps | League goals | Choices | Answer |
|---|---|---|---|---:|---:|---|---|
| 1 | easy | Forward · England | 1967–1975 | 220 | 77 | Eddie Gray / Lee Chapman / Mick Jones | [Mick Jones](https://en.wikipedia.org/?oldid=1381998457) |
| 2 | medium | Left-back · Scotland | 1920–1924 | 96 | 0 | Willis Edwards / Jimmy Frew / Wilf Copping | [Jimmy Frew](https://en.wikipedia.org/?oldid=1382998061) |
| 3 | hard | Forward · England | 1998–2004 | 172 | 38 | Alan Smith / Michael Bridges / Jason Wilcox | [Alan Smith](https://en.wikipedia.org/?oldid=1386948859) |
| 4 | easy | Left-back · England | 1972–1982 | 399 | 24 | Chris Fairclough / Chris Whyte / Trevor Cherry | [Trevor Cherry](https://en.wikipedia.org/?oldid=1386551003) |
| 5 | medium | Forward · England | 1993–1997; 2004–2005 | 169 | 38 | Jason Wilcox / Brian Deane / Michael Bridges | [Brian Deane](https://en.wikipedia.org/?oldid=1381389702) |
| 6 | hard | Central midfielder · England | 2014–2016 | 80 | 1 | Lewis Cook / Kalvin Phillips / Rodolph Austin | [Lewis Cook](https://en.wikipedia.org/?oldid=1385916646) |
| 7 | easy | Striker · England | 1991–1998 | 212 | 53 | Eddie Gray / Rod Wallace / Michael Bridges | [Rod Wallace](https://en.wikipedia.org/?oldid=1385223494) |
| 8 | medium | Central midfielder · Jamaica | 2012–2015 | 101 | 8 | Rodolph Austin / Neil Kilkenny / Stephen McPhail | [Rodolph Austin](https://en.wikipedia.org/?oldid=1385595126) |
| 9 | hard | Midfielder · Norway | 1999–2006 | 143 | 8 | Carlton Palmer / Stephen McPhail / Eirik Bakke | [Eirik Bakke](https://en.wikipedia.org/?oldid=1387243888) |
| 10 | easy | Centre-back · England | 1989; 1989–1995 | 192 | 21 | Mel Sterland / Chris Fairclough / Chris Whyte | [Chris Fairclough](https://en.wikipedia.org/?oldid=1386996157) |

Generation reuses the Phase 3 evidence and ambiguity checks. A stable date/ID ranking selects an eligible answer, avoids repeat answers within the generated batch and rotates options. Each question has exactly three different names and one matching clue set across the accepted pool. Distractors share the broad playing position and begin at Leeds within 30 years for easy, 15 for medium and five for hard. Easy answers have at least 180 appearances and begin from 1960; medium uses 80–300 appearances; hard uses at most 180. These are reproducible initial difficulty heuristics, not yet calibrated through supporter play-testing.

No user-facing website design, branding or advertising was changed. The original navy/gold card treatment is an isolated review artifact. A public implementation must serve an answer-free question response and reveal answer-specific source links only after answering, while keeping general attribution visible. The underlying openly licensed dataset is not secret.

## 6. Data accuracy and validation

| Check | Result |
|---|---|
| Unique identities, full required fields, licence conditions, complete league scope and Phase 3 game gates | **PASS — 104/104** |
| Exact source-field totals, per-spell years and Wikidata qualifiers; source snapshot checksum | **PASS — all 113 spells** |
| Missing/changed stats, name mismatches, ambiguous dates, deprecated statements and missing permissions rejected | **PASS** |
| Current/unverified/excluded/synthetic records absent from playable release | **PASS** |
| Ten deterministic challenges, three distinct options, one correct answer, plausible position/era constraints | **PASS** |
| Local import, preserved prior Phase 3 observations, repeat import, anonymous/authenticated denial | **PASS** |
| Database archive reload | **PASS — 104 verified players restored** |
| Football test suite | **PASS — 35 tests**, including existing Phase 3 tests |
| Python source extraction tests | **PASS — 5 tests** |
| Original cards at 1280×900 and 375×812 | **PASS — ten cards each, correct/incorrect interaction, no overflow, page errors or network requests** |
| Node.js 24 production build, lint and isolated application regressions | **PASS — production build, 51 security checks, 335 database/recovery checks, 16 production smoke checks, 84 browser tests** |
| Existing viewport-specific skips | **Six expected project combinations skipped** across three targeted popup tests; no new skip added |
| Separate Phase 2D identity-mode regression | **PASS — 6 tests** |
| Live production behaviour or hosted database import | **NOT VERIFIED in Phase 3B — no production change was attempted** |

Evidence: [data audit](phase-3b-evidence/data-validation.json), [card checks](phase-3b-evidence/card-checks.json), [desktop screenshot](phase-3b-evidence/cards-desktop.png), [mobile screenshot](phase-3b-evidence/cards-mobile.png), and the [final validation manifest](phase-3b-evidence/validation-manifest.json).

Conflicting records are excluded rather than “fixed” by guessing. Examples include Tony Yeboah (league versus all-competition totals disagree across sources), Gary Kelly and Peter Lorimer (unreconciled career totals), and Jermaine Beckford (goal-count disagreement). Their source conflicts are not presented as verified game facts. The checked data remains correctable if better evidence later establishes a discrepancy.

## 7. Remaining limitations

- The accepted pool covers former players; current-squad clues await fresh reusable corroboration. It is an initial game pool, not an exhaustive Leeds archive.
- Exact agreement between two Wikimedia representations is stronger than a single unchecked extraction, but not independent corroboration from original match sheets. All records disclose that verification level and source lineage.
- Senior years are year precision; transfers within a season and loan/permanent transitions can share a year. Multiple spells are explicitly displayed. Sporting nationality and primary Leeds role are defined choices, not exhaustive citizenship/position histories.
- The offline preview contains answers and supports a ten-question demonstration only. A persistent daily schedule, answer API, scoring and public integration remain first-game development work. Difficulty and distractor quality should be refined through play-testing.
- API availability is verified for the sampled coverage, but new commercial provider reuse rights, all-competition completeness, current registration and live accuracy are not. Future reviews need the specific normalisation and reconciliation checks above, not a new provider by default.
- Phase 2D/3 hosted release and recovery requirements remain as previously documented. Nothing in this phase authorises production schema access, a new deployment, or supporter accounts.

## 8. Expenditure genuinely required

**A$0 required and A$0 additional expenditure incurred.** Existing Free API access was sufficient for bounded capability checks. Historical data, local PostgreSQL/PGlite validation, card rendering and automatic question selection need no new subscription, paid API or AI service. No upgrade was activated. Other existing infrastructure costs remain as previously verified or NOT VERIFIED where billing evidence is unavailable; this phase did not inspect or change their billing.

If the provider later confirms a paid commercial right is necessary for a new match-review product, return to the owner with that written requirement and actual price before any purchase. There is no demonstrated spending requirement for the first historical game.

## 9. Readiness and recommended next phase

**GO for the first playable historical Guess the Player game using this pinned 104-player pool.** Next phase should implement the small game loop: render a card, accept one of three names, reveal the answer with sources, calculate a score, and add a simple share result. Keep existing ads/branding, reuse the available facts and choose an appropriate repeat policy. A daily version needs a stable challenge assignment and server-side answer validation; do not send the private review JSON as the public question payload.

Keep supporter accounts, leaderboards, new data services and match-review automation outside that first slice. Preserve the existing security boundaries, retain the dataset's licence/attribution, test the real-data game locally, and seek separate owner approval before any hosted database or production release work.

**Phase 3B stops here for owner review.** The working production application, fixtures/results and notification schedules remain untouched.
