"""Explicit free Wikimedia research; never part of builds, cron or game generation.
Raw pages stay in the temporary research directory. Final extracts carry attribution.
"""
import json
import pathlib
import re
import subprocess
import time
import urllib.parse

CACHE = pathlib.Path('/tmp/leedswire-phase3b-research')
CACHE.mkdir(exist_ok=True)
UA = 'LeedsWireDataResearch/1.0 (+https://www.leedswire.com)'


def fetch(params, name, host='en.wikipedia.org'):
    path = CACHE / (name + '.json')
    if path.exists():
        return json.loads(path.read_text())
    url = 'https://' + host + '/w/api.php?' + urllib.parse.urlencode(params)
    subprocess.run(['curl', '--fail', '--silent', '--show-error', '--max-time', '60',
                    '-A', UA, url, '-o', str(path)], check=True)
    result = json.loads(path.read_text())
    if 'error' in result:
        path.unlink()
        raise RuntimeError('Wikimedia rejected the request; collection stopped: ' + str(result['error'].get('code')))
    time.sleep(1)
    return result


def wiki(titles, name):
    return fetch(dict(action='query', format='json', redirects=1, prop='revisions|pageprops',
        rvprop='ids|timestamp|content', rvslots='main', titles='|'.join(titles), maxlag=5), name)


def content(page):
    return page.get('revisions', [{}])[0].get('slots', {}).get('main', {}).get('*', '')


def candidates(page):
    section = content(page).split('==Notable players==')[1]
    table = re.split(r'^\|\}\s*$', section, maxsplit=1, flags=re.M)[0]
    result = []
    for row in re.split(r'^\|-.*$', table, flags=re.M):
        match = re.search(r'\{\{[Ss]ortname\|([^{}]+)\}\}', row)
        if not match:
            continue
        parts = [p.strip() for p in match[1].split('|')]
        options = dict(p.split('=', 1) for p in parts[2:] if '=' in p)
        plain = [p for p in parts if '=' not in p]
        name = ' '.join(parts[:2]).strip()
        title = plain[2] if len(plain) > 2 and plain[2] else name + (
            ' (' + options['dab'] + ')' if 'dab' in options else '')
        cells = re.sub(r'\n\|(?![-}])', '||', row.strip()).split('||')
        if len(cells) != 6:
            result.append(dict(title=title, display=name, extraction_error='ambiguous list columns'))
            continue
        result.append(dict(title=title, display=name,
            countries=re.findall(r'\{\{(?:fba|flagicon)\|([^}|]+)', cells[1], re.I),
            position=cells[2].strip(), years=cells[3].strip(),
            list_appearances=cells[4].strip(), list_goals=cells[5].strip()))
    return result


def corroborate(qids):
    # The public query service supplies just the required career qualifiers.
    # Respect errors/rate limits; no retries or fallback around access restrictions.
    query = '''SELECT ?player ?statement ?start ?end ?apps ?goals ?startPrecision ?endPrecision WHERE {
 VALUES ?player { %s }
 ?player p:P54 ?statement. ?statement ps:P54 wd:Q1128631.
 FILTER NOT EXISTS { ?statement wikibase:rank wikibase:DeprecatedRank }
 OPTIONAL {?statement pqv:P580 ?sv. ?sv wikibase:timeValue ?start; wikibase:timePrecision ?startPrecision.}
 OPTIONAL {?statement pqv:P582 ?ev. ?ev wikibase:timeValue ?end; wikibase:timePrecision ?endPrecision.}
 OPTIONAL {?statement pq:P1350 ?apps.} OPTIONAL {?statement pq:P1351 ?goals.}
} ORDER BY ?player ?start''' % ' '.join('wd:'+q for q in qids)
    query_path = CACHE/'corroboration.rq'
    result_path = CACHE/'corroboration.json'
    if not result_path.exists():
        query_path.write_text(query)
        subprocess.run(['curl','--fail','--silent','--show-error','--max-time','60',
            '-A',UA,'-G','https://query.wikidata.org/sparql','--data-urlencode','query@'+str(query_path),
            '--data-urlencode','format=json','-o',str(result_path)],check=True)
    entities={}
    for row in json.loads(result_path.read_text())['results']['bindings']:
        qid=row['player']['value'].rsplit('/',1)[-1]
        statement=row['statement']['value'].rsplit('/',1)[-1].replace('-','$',1)
        qualifiers={}
        for key,prop in [('start','P580'),('end','P582'),('apps','P1350'),('goals','P1351')]:
            if key not in row:continue
            value=({'time':'+'+row[key]['value'],'precision':int(row[key+'Precision']['value'])}
                if key in ('start','end') else {'amount':row[key]['value']})
            qualifiers[prop]=[{'datavalue':{'value':value}}]
        claim=dict(id=statement,rank='normal',mainsnak={'datavalue':{'value':{'id':'Q1128631'}}},
            qualifiers=qualifiers,source_statement_url=row['statement']['value'])
        claims=entities.setdefault(qid,{'claims':{'P54':[]}})['claims']['P54']
        # Multiple qualifier combinations stay separate and are checked per spell.
        if claim not in claims:claims.append(claim)
    (CACHE/'entities-sparql.json').write_text(json.dumps({'entities':entities},indent=2)+'\n')
    return len(entities)


if __name__ == '__main__':
    import sys
    if sys.argv[1:] != ['--refresh']:
        sys.exit('Use --refresh only for an authorised free source research refresh.')
    base = wiki(['List of Leeds United F.C. players', 'Template:Infobox football biography/doc'], 'list-and-definition')
    pages = list(base['query']['pages'].values())
    source = next(p for p in pages if p['title'].startswith('List of Leeds'))
    people = candidates(source)
    (CACHE / 'candidates.json').write_text(json.dumps(dict(list_revision=source['revisions'][0]['revid'],players=people), indent=2))
    titles = list(dict.fromkeys(p['title'] for p in people))
    for index in range(0, len(titles), 20):
        batch = wiki(titles[index:index+20], f'players-{index//20:02}')
        pages.extend(batch['query']['pages'].values())
        print('Public article batch', index//20+1, 'complete', flush=True)
    qids = sorted({p.get('pageprops', {}).get('wikibase_item') for p in pages} - {None})
    corroborate(qids)
    print(json.dumps(dict(candidate_players=len(people),pages=len(pages),entities=len(qids))))
