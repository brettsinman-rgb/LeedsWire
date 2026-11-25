# Real Leeds United player release — 25 November 2026

104 former players, 203 candidates reviewed. No synthetic or current-player record is in this playable release. See the [completion report](../../../docs/phase-3b-real-player-report.md) and [ten original offline cards](../../../docs/phase-3b-challenges.html).

- `players.json`: game-ready facts, stable Wikidata identity, Wikipedia page ID, full/display names, football nationality, explicit Leeds primary position, separate senior/loan spells, summed Leeds league totals, verification and commercial conditions.
- `source-checks.json`: selected source fields, fixed Wikipedia revision links, matched Wikidata statement IDs/qualifiers and verification decisions. Its SHA-256 is pinned in `players.json`. Wikidata statements were captured through the public query service; an entity revision is **not** claimed. The captured statement values are retained for audit.
- `corroboration.rq`: the bounded public Wikidata query used for the checks. The query hash is in the source snapshot.
- `excluded.json`: 99 non-playable candidates and explicit exclusion reasons. Never merge this file into the challenge pool.
- `challenges.json`: ten deterministic **private review** examples, including answers. Do not expose this file as a pre-answer game response.

The definition is senior domestic league appearances (including substitute appearances) and league goals. Exclude cups, European matches, playoffs, friendlies, youth and other clubs. Sum all listed Leeds senior and loan spells. Do not substitute the Leeds list's all-competition totals. Years represent the biography's senior spell years at year precision; separate spells remain separate in the card. Nationality is football nationality, not citizenship. Primary position is the list's explicit Leeds role; general biography roles are retained separately.

“Verified” means **source-checked**: all per-spell years, appearances and goals agree exactly between a typed league-statistics biography and Wikidata qualifiers. Names, nationality and roles are checked against the attributed fields; international-team fields corroborate nationality where supplied. These sources can share upstream material. This is not an independent match-by-match audit, and future corrections remain possible. Unknown values are never turned into zero.

## Permissions and attribution

Adapted data and clue text are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Wikipedia contributors are credited through each linked article/revision; Wikidata structured contributions are [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing). Commercial reuse is permitted subject to the applicable conditions: retain attribution, link the licence, indicate changes, and distribute adapted data/clue text under the same licence without additional restrictions. See [Wikimedia reuse terms](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content).

Changes: selected factual fields, normalised roles and spell years, summed same-club league rows, selected three answer options and original clue formatting. No biographies, photos, club logos or proprietary game artwork are imported. The data licence does not claim rights to those assets, or an endorsement by a player or club. It applies to the adapted dataset and clues; it is not a relicensing of the existing LeedsWire application.

Suggested credit, with the record's source links: “Adapted from Wikipedia contributors (CC BY-SA 4.0) and Wikidata contributors (CC0). League totals and roles normalised; Leeds spells combined.” Put specific source links in the answer reveal and keep general licence credit visible during play.

## Local reproduction

Use Node.js 24 and the existing lockfile. No `.env` file, API key, production access or network is needed for these commands:

```sh
npm run test:football
python3 scripts/football/phase3b/test_extract.py
node scripts/football/phase3b/prepare.mjs
node scripts/football/phase3b/prepare.mjs --save-local /tmp/leedswire-real-player-database
node scripts/football/phase3b/check-cards.mjs
```

The prepare command applies the existing 14 migrations to isolated PGlite, imports only these real players and generates the examples. `--save-local` also writes a compressed local database and hash manifest, then reloads it to verify the 104-player restore. It accepts a filesystem directory, never a hosted database. Rerunning the importer is idempotent. Importing over Phase 3 observations retains their evidence and unknown-scope statistics; the verified league records remain distinct.

The owner-review snapshot is outside Git at `/Users/brettinman/Desktop/Clubwire_Leeds/phase3b-local-data/football.tar.gz`. It contains only the fresh local test schema and these public licensed facts; no production/supporter records or credentials. It is a local development artifact, not a production backup.

## Optional future research refresh

`collect.py --refresh` explicitly accesses only free public Wikimedia APIs, fills missing cached responses in `/tmp/leedswire-phase3b-research`, and stops on errors. It is not called by builds or challenge generation. To obtain new revisions, archive/remove that **research cache only** before a separately intended refresh. Then run `extract.py`, `build_dataset.py`, copy `corroboration.rq` from the cache, and rerun the validations/prepare command. New source facts require review before replacing this pinned release; neither a current-player date nor missing totals can be guessed.

No ongoing subscription or live AI research is needed to use this historical release. The existing synthetic fixtures remain under their original Phase 3 paths and tests.
