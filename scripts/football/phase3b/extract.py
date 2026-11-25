"""Deterministic extraction and cross-checks of the licensed research snapshots.
No AI facts, no network, no inferred missing statistics.
"""
import datetime
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[3]
CACHE = pathlib.Path('/tmp/leedswire-phase3b-research')
COUNTRIES = dict(ENG='England', SCO='Scotland', WAL='Wales', NIR='Northern Ireland',
    IRL='Republic of Ireland', RSA='South Africa', AUS='Australia', GHA='Ghana', NOR='Norway',
    FRA='France', SWE='Sweden', DEN='Denmark', ESP='Spain', SPA='Spain', ITA='Italy',
    NZL='New Zealand', JAM='Jamaica', USA='United States', FIN='Finland', POR='Portugal',
    SUI='Switzerland', CHE='Switzerland', NED='Netherlands', BRA='Brazil', DOM='Dominican Republic',
    POL='Poland', MKD='North Macedonia', SEN='Senegal', CIV='Ivory Coast', ARG='Argentina',
    GER='Germany', AUT='Austria', CZE='Czech Republic', SVK='Slovakia', UKR='Ukraine', IRN='Iran',
    ISL='Iceland', ROU='Romania', BEL='Belgium', IRISH='Ireland')


def without_notes(text):
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'<ref\b[^>]*?/\s*>', '', text, flags=re.S|re.I)
    return re.sub(r'<ref\b[^>]*>.*?</ref\s*>', '', text, flags=re.S|re.I)


def clean(text):
    text = without_notes(text)
    text = re.sub(r'\[\[([^\[\]]+)\]\]', lambda m:m[1].split('|')[-1], text)
    text = re.sub(r'\{\{(?:nowrap|small|nobold)\|([^{}]*)\}\}', r'\1', text, flags=re.I)
    text = re.sub(r'<[^>]+>', ' ', text)
    return ' '.join(html.unescape(text.replace("'''", '').replace("''", '')).split()).strip()


def infobox(text):
    original = without_notes(text)
    match = re.search(r'\{\{Infobox football biography\b', original, re.I)
    if not match:
        return {}, ''
    depth, links, cursor, start, parts = 1, 0, match.end(), match.end(), []
    while cursor < len(original):
        pair=original[cursor:cursor+2]
        if pair=='{{': depth+=1;cursor+=2;continue
        if pair=='}}':
            depth-=1
            if depth==0:
                parts.append(original[start:cursor]);break
            cursor+=2;continue
        if pair=='[[': links+=1;cursor+=2;continue
        if pair==']]': links-=1;cursor+=2;continue
        if original[cursor]=='|' and depth==1 and links==0:
            parts.append(original[start:cursor]);start=cursor+1
        cursor+=1
    fields={}
    for part in parts:
        if '=' in part:
            key,value=part.split('=',1);fields[key.strip().lower()]=value.strip()
    return fields, original[cursor+2:]


def period(text):
    text=clean(text).replace('—','–').replace('-','–')
    match=re.fullmatch(r'(\d{4})(?:–(\d{4})?)?', text)
    if not match:
        raise ValueError('ambiguous-career-years')
    start=int(match[1]);end=int(match[2]) if match[2] else (None if '–' in text else start)
    if start<1919 or start>2026 or (end is not None and (end<start or end>2026)):
        raise ValueError('invalid-career-years')
    return start,end


def count(text):
    text=clean(text)
    if not re.fullmatch(r'\d{1,4}',text):
        raise ValueError('missing-or-uncertain-league-statistic')
    return int(text)


def snak_value(snak):
    return snak.get('datavalue',{}).get('value')


def wd_year(claim,prop):
    values=claim.get('qualifiers',{}).get(prop,[])
    if len(values)!=1:return None
    v=snak_value(values[0])
    if not isinstance(v,dict) or v.get('precision',0)<9:return None
    return int(v['time'][1:5])


def wd_count(claim,prop):
    values=claim.get('qualifiers',{}).get(prop,[])
    if len(values)!=1:return None
    v=snak_value(values[0])
    if not isinstance(v,dict) or not re.fullmatch(r'\+?\d+',v.get('amount','')):return None
    return int(v['amount'])


def extract(page, candidate, entity):
    text=page.get('revisions',[{}])[0].get('slots',{}).get('main',{}).get('*','')
    fields,lead=infobox(text)
    reasons=[]
    if not fields:raise ValueError('no-footballer-infobox')
    qid=page.get('pageprops',{}).get('wikibase_item')
    if not qid:raise ValueError('missing-stable-identity')
    full=clean(fields.get('full_name',fields.get('fullname','')))
    if not full:
        bold=re.search(r"'''([^']+)'''",lead)
        full=clean(bold[1]) if bold else ''
    if len(full.split())<2 or '{{'in full or len(full)>120:reasons.append('full-name-not-established')
    countries=candidate.get('countries',[])
    nationality=COUNTRIES.get(countries[0]) if len(countries)==1 else None
    if not nationality:reasons.append('nationality-ambiguous')
    teams=[clean(v) for k,v in fields.items() if re.fullmatch(r'national_team\d+',k) and clean(v)]
    football_country={'Republic of Ireland':'Ireland'}.get(nationality,nationality)
    if teams and football_country and not any(football_country in team for team in teams):
        reasons.append('football-nationality-conflict')
    position=clean(fields.get('position',''))
    if not position or '{{'in position:reasons.append('position-missing')
    spells=[]
    for key,value in fields.items():
        found=re.fullmatch(r'clubs(\d+)',key)
        club_name=clean(value).replace('→','').replace('(loan)','').strip()
        if not found or club_name not in ('Leeds United','Leeds United F.C.','Leeds United A.F.C.'):continue
        index=found[1];start,end=period(fields.get('years'+index,''))
        spells.append(dict(startYear=start,endYear=end,membership='loan' if '(loan)'in value else 'senior',
            appearances=count(fields.get('caps'+index,'')),goals=count(fields.get('goals'+index,'')),
            sourceFields={k:fields.get(k,'') for k in ['clubs'+index,'years'+index,'caps'+index,'goals'+index]}))
    if not spells:raise ValueError('no-complete-leeds-senior-spell')
    spells.sort(key=lambda s:(s['startYear'],s['endYear'] or 9999))
    current=any(s['endYear'] is None for s in spells)
    update=clean(fields.get('club_update',fields.get('pcupdate','')))
    match=re.search(r'(\d{1,2}) ([A-Za-z]+) (\d{4})',update)
    asof=datetime.datetime.strptime(match[0],'%d %B %Y').date().isoformat() if match else None
    if current and (not asof or not 0 <= (datetime.date(2026,11,25)-datetime.date.fromisoformat(asof)).days <= 8):reasons.append('current-player-statistics-stale-or-undated')
    claims=[c for c in entity.get('claims',{}).get('P54',[]) if c.get('rank')!='deprecated' and
        isinstance(snak_value(c.get('mainsnak',{})),dict) and snak_value(c['mainsnak']).get('id')=='Q1128631']
    corroboration=[]
    for spell in spells:
        matched=[c for c in claims if wd_count(c,'P1350')==spell['appearances'] and wd_count(c,'P1351')==spell['goals']
            and wd_year(c,'P580')==spell['startYear'] and wd_year(c,'P582')==spell['endYear']]
        corroboration.append([c['id'] for c in matched])
    if not all(corroboration):reasons.append('league-totals-or-spells-not-corroborated')
    return dict(id=qid,displayName=candidate['display'],fullName=full,nationality=nationality,listNationalityCodes=countries,
        position=position,listPosition=candidate.get('position'),nationalityCheck='international-team-agreement' if teams else 'explicit-list-nationality',spells=spells,current=current,asOf=asof,
        leagueAppearances=sum(s['appearances'] for s in spells),leagueGoals=sum(s['goals'] for s in spells),
        source=dict(title=page['title'],pageId=page['pageid'],revision=page['revisions'][0]['revid'],
            timestamp=page['revisions'][0]['timestamp'],url='https://en.wikipedia.org/?oldid='+str(page['revisions'][0]['revid']),
            infoboxFields={k:v for k,v in fields.items() if k in ['full_name','fullname','name','position','club_update','pcupdate']
                or re.fullmatch(r'national_team\d+',k)}),
        wikidata=dict(revision=entity.get('lastrevid'),claims=[c for c in claims if c['id'] in sum(corroboration,[])]),
        corroboration=corroboration,exclusions=reasons)


def main():
    listing=json.loads((CACHE/'candidates.json').read_text())
    pages,redirects={},{}
    for path in sorted(CACHE.glob('players-*.json')):
        response=json.loads(path.read_text())['query']
        pages.update({p['title']:p for p in response['pages'].values()})
        redirects.update({x['from']:x['to'] for x in response.get('redirects',[])})
        redirects.update({x['from']:x['to'] for x in response.get('normalized',[])})
    entities={}
    for path in sorted(CACHE.glob('entities-*.json')):entities.update(json.loads(path.read_text()).get('entities',{}))
    result=[]
    for candidate in listing['players']:
        title=candidate['title'];seen=set()
        while title in redirects and title not in seen:seen.add(title);title=redirects[title]
        page=pages.get(title,{})
        try:
            record=extract(page,candidate,entities.get(page.get('pageprops',{}).get('wikibase_item'),{}))
        except (ValueError,KeyError,TypeError) as error:
            record=dict(displayName=candidate['display'],sourceTitle=title,exclusions=[str(error)])
        result.append(record)
    (CACHE/'extracted.json').write_text(json.dumps(dict(listRevision=listing['list_revision'],players=result),ensure_ascii=False,indent=2)+'\n')
    from collections import Counter
    print(json.dumps(dict(records=len(result),eligible=sum(not r['exclusions'] for r in result),
        exclusions=dict(Counter(reason for r in result for reason in r['exclusions']))),indent=2))


if __name__=='__main__':main()
