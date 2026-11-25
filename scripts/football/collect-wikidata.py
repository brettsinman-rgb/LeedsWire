"""Explicit, free CC0 research refresh. Never called by tests, builds or cron.

Usage: python3 scripts/football/collect-wikidata.py --refresh
TLS validation remains enabled; failed HTTP requests stop the collection.
"""
import datetime
import hashlib
import json
import pathlib
import subprocess
import sys
import tempfile
import time
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[2]
QUERY = '''SELECT ?player (MIN(?start) AS ?firstStart) WHERE {
 ?player wdt:P31 wd:Q5; p:P54 ?membership.
 ?membership ps:P54 wd:Q1128631.
 OPTIONAL { ?membership pq:P580 ?start. }
} GROUP BY ?player ORDER BY ?player LIMIT 1000'''


def get(url):
    with tempfile.TemporaryDirectory(prefix='leedswire-cc0-') as directory:
        destination = pathlib.Path(directory) / 'response.json'
        subprocess.run(['curl', '--fail', '--silent', '--show-error', '--max-time', '60',
                        '-A', 'LeedsWireDataResearch/1.0 (+https://www.leedswire.com)',
                        '-H', 'Accept: application/json', url, '-o', str(destination)], check=True)
        result = json.loads(destination.read_text())
    time.sleep(1)  # Small, serial batches. No automatic retries or full-dataset crawl.
    return result


def entities(ids):
    result = {}
    for start in range(0, len(ids), 50):
        params = urllib.parse.urlencode(dict(action='wbgetentities', format='json',
            ids='|'.join(ids[start:start+50]), props='labels|aliases|claims|info', languages='en'))
        result.update(get('https://www.wikidata.org/w/api.php?' + params)['entities'])
    return result


if __name__ == '__main__':
    if sys.argv[1:] != ['--refresh']:
        sys.exit('Network refresh requires --refresh; existing dataset is sufficient for offline tests.')
    response = get(
        'https://query.wikidata.org/sparql?' + urllib.parse.urlencode(dict(query=QUERY, format='json')))
    rows = response['results']['bindings']
    dated = sorted((r for r in rows if 'firstStart' in r), key=lambda r: (r['firstStart']['value'], r['player']['value']))
    # Evenly sampled through the observed chronology, not a claim of representative coverage.
    count = min(120, len(dated))
    if count < 2:
        sys.exit('Insufficient public results; existing dataset preserved.')
    chosen = [dated[round(i * (len(dated)-1) / (count-1))] for i in range(count)]
    ids = [r['player']['value'].rsplit('/', 1)[1] for r in chosen]
    fetched = entities(ids)
    records, vocabulary = [], set()
    for qid in ids:
        entity = fetched[qid]
        claims = {p: entity.get('claims', {}).get(p, []) for p in ('P54', 'P27', 'P413')}
        claims['P54'] = [c for c in claims['P54'] if c.get('mainsnak', {}).get('datavalue', {}).get('value', {}).get('id') == 'Q1128631']
        for p in ('P27', 'P413'):
            vocabulary.update(c.get('mainsnak', {}).get('datavalue', {}).get('value', {}).get('id') for c in claims[p])
        records.append(dict(id=qid, label=entity.get('labels', {}).get('en', {}).get('value'),
            aliases=[a['value'] for a in entity.get('aliases', {}).get('en', [])],
            revision=entity.get('lastrevid'), modified=entity.get('modified'), claims=claims,
            verification='observed', source_url=f'https://www.wikidata.org/wiki/{qid}'))
    words = entities(sorted(vocabulary - {None}))
    output = dict(source='Wikidata structured main-namespace data', licence='CC0-1.0',
        licence_url='https://www.wikidata.org/wiki/Wikidata:Licensing',
        retrieved_at=datetime.datetime.now(datetime.timezone.utc).isoformat(), query=QUERY,
        query_result_count=len(rows), selection='120 evenly spaced dated memberships; not a complete squad or history',
        warning='Source observations only. Citizenship is not sporting nationality. Statistics scopes and career membership levels are unverified. No images or biographies imported.',
        vocabulary={k:v.get('labels', {}).get('en', {}).get('value', k) for k,v in words.items()}, players=records)
    path = ROOT / 'data/football/wikidata-observations.json'
    path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(dict(records=len(records), sha256=hashlib.sha256(path.read_bytes()).hexdigest(), output=str(path))))
