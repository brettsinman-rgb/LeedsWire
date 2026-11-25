"""Create the reviewed real-player release from frozen, licensed source checks."""
import datetime
import hashlib
import json
import pathlib
import re
from extract import CACHE, ROOT, clean

OUT = ROOT / 'data/football/real'
LICENCE = 'https://creativecommons.org/licenses/by-sa/4.0/'
NOW = datetime.datetime.now(datetime.timezone.utc).isoformat()


def primary(position):
    # Use the explicit Leeds-list role, not a later-career role inferred from statistics.
    value=clean(re.sub(r'<span\b[^>]*display\s*:\s*none[^>]*>.*?</span>','',position,flags=re.I|re.S))
    roles={'GK':('GK','Goalkeeper'),'DF':('DF','Defender'),'CB':('DF','Centre-back'),
        'LB':('DF','Left-back'),'RB':('DF','Right-back'),'FB':('DF','Full-back'),
        'MF':('MF','Midfielder'),'CM':('MF','Central midfielder'),'DM':('MF','Defensive midfielder'),
        'AM':('MF','Attacking midfielder'),'LM':('MF','Left midfielder'),'RM':('MF','Right midfielder'),
        'FW':('FW','Forward'),'ST':('FW','Striker'),'CF':('FW','Centre-forward'),
        'IF':('FW','Inside forward'),'IL':('FW','Inside left'),'IR':('FW','Inside right'),
        'LW':('FW','Left winger'),'RW':('FW','Right winger'),'W':('FW','Winger')}
    if value not in roles:raise ValueError('Ambiguous Leeds role: '+position)
    code,label=roles[value]
    return dict(code=code,label=label,sourceCode=value,definition='Explicit position in the Leeds player list; broad code is a display classification.')


def years(spells):
    return '; '.join(str(s['startYear']) if s['startYear']==s['endYear'] else
        str(s['startYear'])+'–'+str(s['endYear'] or 'present') for s in spells)


def main():
    OUT.mkdir(exist_ok=True)
    extracted=json.loads((CACHE/'extracted.json').read_text())
    selected=[p for p in extracted['players'] if not p['exclusions']]
    for p in selected:p['primaryPosition']=primary(p['listPosition'])
    assert len({p['id'] for p in selected})==len(selected)
    definition=next(p for p in json.loads((CACHE/'list-and-definition.json').read_text())['query']['pages'].values() if p['title'].startswith('Template:'))
    definition_revision=definition['revisions'][0]['revid']
    source=dict(licence='CC-BY-SA-4.0',licenceUrl=LICENCE,authors='Wikipedia contributors; Wikidata contributors (CC0)',
        changes='Selected named player fields, normalised roles and senior spells, summed same-club league rows; biographies and images excluded.',
        collectedAt=NOW,listRevision=extracted['listRevision'],definitionRevision=definition_revision,
        statisticsDefinition='Senior domestic league appearances including substitutes and league goals. Cups, European matches, playoffs and friendlies excluded. Youth and other-club appearances excluded. Former-player totals cover all listed Leeds senior spells.',
        verificationStandard='Source-checked: Wikipedia biography league fields and dates agree per spell with Wikidata qualifiers. Name/role/nationality are checked against attributed source fields. The two Wikimedia sources can share upstream material; this is not an independent match-by-match audit.',
        positionPolicy='Use the single explicit position from the Leeds player list as the game primary role. Keep general biography roles separately; a player may have changed roles at other clubs. GK/DF/MF/FW are broad display classifications.',
        nationalityPolicy='Football nationality as listed in the Leeds player list, corroborated against international-team fields where present. Not a claim about passports or place of birth.',
        corroborationQuerySha256=hashlib.sha256((CACHE/'corroboration.rq').read_bytes()).hexdigest(),
        players=selected)
    source_path=OUT/'source-checks.json'
    source_path.write_text(json.dumps(source,ensure_ascii=False,indent=2)+'\n')
    players=[]
    for p in selected:
        references=[dict(title=p['source']['title']+' — Wikipedia contributors',url=p['source']['url'],licence='CC-BY-SA-4.0'),
            dict(title='Leeds players — nationality and Leeds position',url='https://en.wikipedia.org/?oldid='+str(extracted['listRevision']),licence='CC-BY-SA-4.0'),
            dict(title='Football biography statistical definition',url='https://en.wikipedia.org/?oldid='+str(definition_revision),licence='CC-BY-SA-4.0'),
            dict(title=p['id']+' — Wikidata contributors',url='https://www.wikidata.org/wiki/'+p['id'],licence='CC0-1.0')]
        players.append(dict(id=p['id'],wikipediaPageId=p['source']['pageId'],displayName=p['displayName'],fullName=p['fullName'],nationality=p['nationality'],
            primaryPosition=p['primaryPosition'],allListedPositions=p['position'],
            leedsSpells=[{k:v for k,v in s.items() if k!='sourceFields'} for s in p['spells']],
            yearsAtLeeds=years(p['spells']),leagueAppearances=p['leagueAppearances'],leagueGoals=p['leagueGoals'],
            current=p['current'],statisticsScope='league',statisticsAsOf=p['asOf'] if p['current'] else None,
            verificationStatus='verified',verificationLevel='source-checked',verifiedAt=NOW,
            verificationMethod='Exact senior-spell years, league appearances and goals agree in attributed biography fields and Wikidata statements; no missing statistic filled.',
            sourceReferences=references,corroboratingStatementIds=sum(p['corroboration'],[]),
            commercialUsage=dict(permitted=True,retain=True,licence='CC-BY-SA-4.0',licenceUrl=LICENCE,
                conditions=['Attribute linked Wikipedia contributors and Wikidata','Link CC BY-SA 4.0','Indicate data transformations','Share adapted data/clue text under the same licence; no added restrictions']),
            attribution='Adapted from Wikipedia contributors (CC BY-SA 4.0) and Wikidata contributors (CC0).'))
    output=dict(version=1,createdAt=NOW,club='Leeds United',clubWikidataId='Q1128631',licence='CC-BY-SA-4.0',licenceUrl=LICENCE,
        sourceSnapshotSha256=hashlib.sha256(source_path.read_bytes()).hexdigest(),
        statisticsDefinition=source['statisticsDefinition'],verificationStandard=source['verificationStandard'],
        playerCount=len(players),players=players)
    (OUT/'players.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
    exclusions=[dict(name=p['displayName'],id=p.get('id'),sourceTitle=p.get('source',{}).get('title',p.get('sourceTitle')),reasons=p['exclusions']) for p in extracted['players'] if p['exclusions']]
    (OUT/'excluded.json').write_text(json.dumps(dict(reviewedAt=NOW,playable=False,records=exclusions),ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(dict(verifiedPlayers=len(players),excluded=len(exclusions),currentPlayers=sum(p['current'] for p in players))))


if __name__=='__main__':main()
