# Local football data

`wikidata-observations.json` is a frozen **CC0 structured-data research sample**, not a verified Leeds roster or a publication dataset. It retains English labels/aliases and P54 (Leeds membership), P27 (citizenship), P413 (position) statements, qualifiers, claim IDs, references and entity revisions. It excludes images and biographies. The licence reference and retrieval timestamp are embedded in the file. No referenced third-party dataset was followed or copied.

`editorial-review.json` records a detected pre-formation membership conflict. The importer retains that person observation as disputed and excludes its careers/statistics, rather than silently correcting it. Other source records remain observed, not verified. Nationality is imported as citizenship, positions have no assumed primary ordering, missing end dates do not mean current, and statistical qualifiers retain unknown scope.

The source query returned 910 candidates, of which 770 had start dates. The sample selects 120 evenly spaced entries in the observed chronology. This sampling can include youth/loan players, incorrect memberships and incomplete records; it is not an independent claim that every candidate played senior football for Leeds. Source revisions are not proof of accuracy.

Run `npm run demo:football` from the repository root for an **ephemeral local PostgreSQL** demonstration. It creates its own isolated managed-role stand-ins, applies migrations 001–014, loads this sample and creates 120 unmistakably named synthetic players plus a synthetic match. The database is discarded on exit. The seeder only accepts PGlite; no production connection or credentials are accepted. See `docs/phase-3-evidence/dataset-counts.json` for the captured output.

Synthetic appearances, goals, events and tables are invented **solely as test fixtures**. Their `test_only` licence has commercial display disabled and every observation is `synthetic`. They cannot pass the verified-data helper. Unit tests separately use fictional in-memory evidence to test the success branch of verification logic; they do not promote stored synthetic records.

The explicit research refresh is `python3 scripts/football/collect-wikidata.py --refresh`. It makes free, serial public Wikidata requests with TLS validation and an identifying user agent. It is never invoked by npm tests/builds/cron. Refreshing changes evidence and requires re-review of identities, exceptions, counts and tests; a live network fetch is not needed to reproduce this phase. Respect endpoint failures and rate limits. Do not substitute a paid or restricted provider into this collector.

The 100-player game target requires separately verified full/display names, sporting nationality, primary position, senior/loan Leeds spells, explicit league/all-competition totals and period/as-of dates. Preserve the source observation and create a reviewed evidence revision rather than changing an unverified qualifier into a guessed fact.
