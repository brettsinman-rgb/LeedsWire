import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { observation } from '../ingestion.mjs';
import { stableId,seedSources } from '../seed.mjs';
import { challengeCandidate,playerGaps } from '../domain.mjs';

export async function loadRealPlayers() {
  // Commands run from the repository root; also works inside Next's server bundles.
  const dataset=JSON.parse(await readFile(resolve(process.cwd(),'data/football/real/players.json'),'utf8'));
  const bytes=await readFile(resolve(process.cwd(),'data/football/real/source-checks.json'));
  if(createHash('sha256').update(bytes).digest('hex')!==dataset.sourceSnapshotSha256) throw Error('Source snapshot mismatch');
  const checked=JSON.parse(bytes);
  return validateRealPlayers(dataset,checked);
}

export function validateRealPlayers(dataset,checked) {
  if(dataset.playerCount!==dataset.players.length || new Set(dataset.players.map(p=>p.id)).size!==dataset.players.length) throw Error('Duplicate or missing player identity');
  for(const p of dataset.players) {
    const source=checked.players.find(s=>s.id===p.id);
    if(!source || source.exclusions.length || source.fullName!==p.fullName || source.displayName!==p.displayName || source.nationality!==p.nationality
      || source.source.pageId!==p.wikipediaPageId || JSON.stringify(source.primaryPosition)!==JSON.stringify(p.primaryPosition)) throw Error('Unchecked identity fields');
    if(p.verificationStatus!=='verified' || p.current || p.statisticsScope!=='league') throw Error('Only verified, completed Leeds careers in this release');
    if(!p.commercialUsage?.permitted || !p.commercialUsage?.retain || p.commercialUsage.licence!=='CC-BY-SA-4.0'
      || p.commercialUsage.conditions.length!==4 || p.sourceReferences.length<4) throw Error('Missing commercial attribution conditions');
    if(!['GK','DF','MF','FW'].includes(p.primaryPosition.code) || !p.primaryPosition.label) throw Error('Missing position');
    let appearances=0,goals=0;
    p.leedsSpells.forEach((s,i)=>{
      const original=source.spells[i];
      if(!original || !Number.isInteger(s.appearances) || !Number.isInteger(s.goals) || s.appearances<0 || s.goals<0
        || s.startYear<1919 || !s.endYear || s.endYear<s.startYear
        || ['startYear','endYear','appearances','goals','membership'].some(k=>s[k]!==original[k])
        || !source.corroboration[i]?.length) throw Error('Unverified career statistics');
      const values=(claim,prop)=>claim.qualifiers?.[prop]?.map(v=>v.datavalue?.value) || [];
      const year=(claim,prop)=>{const v=values(claim,prop);return v.length===1 && v[0]?.precision>=9 ? Number(v[0].time.slice(1,5)):null;};
      const count=(claim,prop)=>{const v=values(claim,prop);return v.length===1 && /^\+?\d+$/.test(v[0]?.amount)?Number(v[0].amount):null;};
      const matches=source.wikidata.claims.filter(c=>source.corroboration[i].includes(c.id)
        && c.rank!=='deprecated' && c.mainsnak?.datavalue?.value?.id==='Q1128631'
        && year(c,'P580')===s.startYear && year(c,'P582')===s.endYear
        && count(c,'P1350')===s.appearances && count(c,'P1351')===s.goals);
      if(!matches.length) throw Error('Corroborating statement does not agree');
      appearances+=s.appearances;goals+=s.goals;
    });
    if(!p.leedsSpells.length || p.leedsSpells.length!==source.spells.length || appearances!==p.leagueAppearances || goals!==p.leagueGoals) throw Error('Incorrect league totals');
    const years=p.leedsSpells.map(s=>s.startYear===s.endYear?String(s.startYear):`${s.startYear}–${s.endYear}`).join('; ');
    if(p.yearsAtLeeds!==years) throw Error('Incorrect display years');
  }
  return dataset;
}

export function gamePlayer(p) {
  const evidence={verification:p.verificationStatus,licenceState:'permitted',commercialDisplay:p.commercialUsage.permitted,
    retainData:p.commercialUsage.retain,method:p.verificationMethod,references:p.sourceReferences.map(s=>s.url)};
  const startYear=Math.min(...p.leedsSpells.map(s=>s.startYear)),endYear=Math.max(...p.leedsSpells.map(s=>s.endYear));
  return {id:p.id,identity:{fullName:p.fullName,aliases:[p.displayName],evidence},
    nationality:{name:p.nationality,basis:'sporting',evidence},position:{code:p.primaryPosition.code,primary:true,evidence},
    career:{clubId:'Q1128631',membership:'senior',startYear,endYear,current:false,evidence},
    statistics:{clubId:'Q1128631',scope:'league',startYear,endYear,appearances:p.leagueAppearances,goals:p.leagueGoals,complete:true,evidence}};
}

const digest=value=>createHash('sha256').update(value).digest('hex');
export function generateExamples(dataset,{startDay='2026-11-25',count=10}={}) {
  if(!Number.isInteger(count)||count<1||count>dataset.players.length) throw Error('Invalid example count');
  const pool=dataset.players.map(gamePlayer),usedIds=[],out=[];
  for(let index=0;index<count;index++) {
    const day=new Date(Date.parse(startDay+'T00:00:00Z')+index*86400000).toISOString().slice(0,10);
    const difficulty=['easy','medium','hard'][index%3],internal=difficulty==='medium'?'standard':difficulty;
    const candidates=dataset.players.filter(p=>!usedIds.includes(p.id)
      && (difficulty==='easy'?p.leagueAppearances>=180 && p.leedsSpells[0].startYear>=1960
        :difficulty==='medium'?p.leagueAppearances>=80 && p.leagueAppearances<=300:p.leagueAppearances<=180))
      .sort((a,b)=>digest(day+':'+a.id).localeCompare(digest(day+':'+b.id)));
    let chosen;
    for(const p of candidates) {
      try {
        const challenge=challengeCandidate(pool,p.id,{now:dataset.createdAt,day,usedIds,difficulty:internal});
        chosen={...challenge,difficulty,playerId:p.id,answer:p.displayName,fullName:p.fullName,
          clues:{...challenge.clues,positionLabel:p.primaryPosition.label,yearsText:p.yearsAtLeeds},
          options:challenge.options.map(o=>({id:o.id,name:dataset.players.find(p=>p.id===o.id).displayName})),
          attribution:p.attribution,licenceUrl:dataset.licenceUrl,sources:p.sourceReferences};
        break;
      } catch(error) {
        if(!/Answer unavailable|Insufficient believable|Ambiguous clues/.test(error.message)) throw error;
      }
    }
    if(!chosen) throw Error('Not enough unambiguous candidates at this difficulty');
    usedIds.push(chosen.playerId);out.push(chosen);
  }
  return out;
}

export async function importRealPlayers(db,dataset) {
  if(!(db instanceof PGlite)) throw Error('This importer accepts local PGlite only');
  const club=await seedSources(db,dataset.createdAt);
  await db.exec(`insert into football.sources(id,name,homepage,kind,notes) values('wikipedia','Wikipedia contributors','https://en.wikipedia.org','open_data',
    'CC BY-SA 4.0. Attribute linked contributors, link licence, indicate changes and share adapted data under the same licence. No images imported.') on conflict do nothing;
    insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,raw_redistribution,terms_url,evidence_url,reviewed_at)
    values('wikipedia-cc-by-sa-4','wikipedia','players','permitted',true,true,true,'https://creativecommons.org/licenses/by-sa/4.0/',
    'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use','2026-11-25') on conflict do nothing;`);
  for(const p of dataset.players) {
    if(playerGaps(gamePlayer(p),dataset.createdAt).length) throw Error('Player fails Phase 3 evidence gate');
    const id=stableId('wikidata:'+p.id);
    await db.transaction(async tx=>{
      const obs=await observation(tx,{source:'wikipedia',licence:'wikipedia-cc-by-sa-4',dataset:'players',key:p.id,
        payload:p,fetchedAt:dataset.createdAt,verification:'verified',method:p.verificationMethod,references:p.sourceReferences.map(s=>s.url)});
      for(const [source,external] of [['wikidata',p.id],['wikipedia',String(p.wikipediaPageId)]]) {
        const existing=(await tx.query(`select player_id from football.external_ids where source_id=$1 and entity_kind='player' and external_id=$2`,[source,external])).rows[0];
        if(existing && existing.player_id!==id) throw Error('Existing provider identity conflict');
      }
      await tx.query(`insert into football.players(id,full_name,observation_id) values($1,$2,$3) on conflict(id) do update set full_name=excluded.full_name,observation_id=excluded.observation_id`,[id,p.fullName,obs]);
      await tx.query(`insert into football.external_ids(source_id,entity_kind,external_id,player_id) values('wikidata','player',$1,$2) on conflict do nothing`,[p.id,id]);
      // Page IDs identify articles across title changes; revisions belong to provenance.
      await tx.query(`insert into football.external_ids(source_id,entity_kind,external_id,player_id) values('wikipedia','player',$1,$2) on conflict do nothing`,[String(p.wikipediaPageId),id]);
      for(const alias of new Set([p.fullName,p.displayName])) await tx.query(`insert into football.player_aliases(player_id,alias,kind,observation_id) values($1,$2,'display',$3) on conflict do nothing`,[id,alias,obs]);
      await tx.query(`insert into football.nationalities(code,name) values($1,$1) on conflict do nothing`,[p.nationality]);
      await tx.query(`insert into football.player_nationalities(player_id,nationality_code,basis,observation_id) values($1,$2,'sporting',$3) on conflict(player_id,nationality_code,basis) do update set observation_id=excluded.observation_id`,[id,p.nationality,obs]);
      await tx.query(`update football.player_positions set is_primary=false where player_id=$1 and position_code<>$2 and is_primary`,[id,p.primaryPosition.code]);
      await tx.query(`insert into football.player_positions(player_id,position_code,is_primary,observation_id) values($1,$2,true,$3) on conflict(player_id,position_code) do update set is_primary=true,observation_id=excluded.observation_id`,[id,p.primaryPosition.code,obs]);
      for(let i=0;i<p.leedsSpells.length;i++) {
        const s=p.leedsSpells[i];
        await tx.query(`insert into football.club_careers(id,player_id,club_id,start_year,end_year,date_precision,membership,is_current,observation_id)
          values($1,$2,$3,$4,$5,'year',$6,false,$7) on conflict(id) do update set start_year=excluded.start_year,end_year=excluded.end_year,membership=excluded.membership,observation_id=excluded.observation_id`,
          [stableId(`wikipedia:${p.id}:spell:${i}`),id,club,s.startYear,s.endYear,s.membership,obs]);
      }
      await tx.query(`insert into football.player_statistics(player_id,club_id,scope,period_start_year,period_end_year,appearances,goals,is_complete,observation_id)
        values($1,$2,'league',$3,$4,$5,$6,true,$7) on conflict(player_id,club_id,season_id,competition_id,scope,period_start_year,period_end_year,as_of)
        do update set appearances=excluded.appearances,goals=excluded.goals,is_complete=true,observation_id=excluded.observation_id`,
        [id,club,Math.min(...p.leedsSpells.map(s=>s.startYear)),Math.max(...p.leedsSpells.map(s=>s.endYear)),p.leagueAppearances,p.leagueGoals,obs]);
    });
  }
  return {players:dataset.players.length,syntheticPlayers:0,scope:'league',hostedWrites:0};
}
