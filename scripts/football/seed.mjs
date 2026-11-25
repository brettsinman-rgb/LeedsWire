import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { hash, observation, applyFixture } from './ingestion.mjs';

export function stableId(value) {
  const hex = hash(value);
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;
}
const valueOf = snak => snak?.datavalue?.value;
const yearOf = snak => {
  const v = valueOf(snak);
  return v?.precision >= 9 && /^\+\d{4}-/.test(v.time) ? Number(v.time.slice(1,5)) : null;
};
const countOf = snak => {
  const value = Number(valueOf(snak)?.amount);
  return Number.isSafeInteger(value) && value>=0 ? value : null;
};
function localOnly(db) {
  if (!(db instanceof PGlite)) throw Error('Seed accepts isolated PGlite only; no hosted database target');
}
export async function seedSources(db, fetchedAt='2026-11-25T00:00:00Z') {
  localOnly(db);
  await db.exec(`insert into football.sources(id,name,homepage,kind) values
    ('wikidata','Wikidata','https://www.wikidata.org/','open_data'),
    ('synthetic','SYNTHETIC TEST DATA — NOT FOOTBALL FACTS','local:test-fixtures','synthetic'),
    ('footballdata-io','Footballdata.io','https://footballdata.io/','provider') on conflict do nothing;
    insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,raw_redistribution,terms_url,evidence_url,reviewed_at) values
    ('wikidata-cc0','wikidata','all','permitted',true,true,true,'https://www.wikidata.org/wiki/Wikidata:Licensing','https://www.wikidata.org/wiki/Wikidata:Licensing','2026-11-25'),
    ('synthetic-test','synthetic','all','test_only',true,false,false,'local:test-only','local:test-only','2026-11-25'),
    ('footballdata-unverified','footballdata-io','all','unverified',false,false,false,'https://footballdata.io/terms',null,null)
    on conflict do nothing;`);
  const clubObs = await observation(db,{source:'wikidata',licence:'wikidata-cc0',dataset:'catalogue',key:'Q1128631',
    payload:{id:'Q1128631',name:'Leeds United F.C.'},fetchedAt,references:['https://www.wikidata.org/wiki/Q1128631']});
  const club = stableId('wikidata:Q1128631');
  await db.query(`insert into football.clubs(id,name,country,supported,observation_id) values($1,'Leeds United','England',true,$2) on conflict do nothing`,[club,clubObs]);
  await db.query(`insert into football.external_ids(source_id,entity_kind,external_id,club_id) values('wikidata','club','Q1128631',$1) on conflict do nothing`,[club]);
  return club;
}

export async function seedWikidata(db) {
  localOnly(db);
  const sample = JSON.parse(await readFile(new URL('../../data/football/wikidata-observations.json',import.meta.url),'utf8'));
  const review = JSON.parse(await readFile(new URL('../../data/football/editorial-review.json',import.meta.url),'utf8'));
  const club = await seedSources(db,sample.retrieved_at);
  for (const record of sample.players) {
    if (!record.label || !/^Q\d+$/.test(record.id)) continue;
    const player = stableId(`wikidata:${record.id}`);
    const disputed = review.decisions.some(d=>d.entity===record.id && d.status==='disputed');
    const obs = await observation(db,{source:'wikidata',licence:'wikidata-cc0',dataset:'players',key:record.id,
      payload:record,fetchedAt:sample.retrieved_at,updatedAt:record.modified || null,verification:disputed?'disputed':'observed',references:[record.source_url]});
    await db.query(`insert into football.players(id,full_name,observation_id) values($1,$2,$3) on conflict do nothing`,[player,record.label,obs]);
    await db.query(`insert into football.external_ids(source_id,entity_kind,external_id,player_id) values('wikidata','player',$1,$2) on conflict do nothing`,[record.id,player]);
    for (const alias of new Set([record.label,...record.aliases])) {
      await db.query(`insert into football.player_aliases(player_id,alias,kind,observation_id) values($1,$2,'display',$3) on conflict do nothing`,[player,alias,obs]);
    }
    for (const claim of record.claims.P27.filter(c=>c.rank!=='deprecated')) {
      const qid = valueOf(claim.mainsnak)?.id;
      if (!qid) continue;
      await db.query(`insert into football.nationalities(code,name) values($1,$2) on conflict do nothing`,[qid,sample.vocabulary[qid] || qid]);
      await db.query(`insert into football.player_nationalities(player_id,nationality_code,basis,observation_id) values($1,$2,'citizenship',$3) on conflict do nothing`,[player,qid,obs]);
    }
    for (const claim of record.claims.P413.filter(c=>c.rank!=='deprecated')) {
      const qid = valueOf(claim.mainsnak)?.id;
      if (!qid) continue;
      await db.query(`insert into football.positions(code,name) values($1,$2) on conflict do nothing`,[qid,sample.vocabulary[qid] || qid]);
      await db.query(`insert into football.player_positions(player_id,position_code,is_primary,observation_id) values($1,$2,false,$3) on conflict do nothing`,[player,qid,obs]);
    }
    for (const claim of (disputed ? [] : record.claims.P54).filter(c=>c.rank!=='deprecated')) {
      if (valueOf(claim.mainsnak)?.id!=='Q1128631') continue;
      const q = claim.qualifiers || {};
      const start = yearOf(q.P580?.[0]), end = yearOf(q.P582?.[0]);
      // An end-only claim is retained in the source artifact, not forced into a career interval.
      if (start===null && end!==null) continue;
      if (start!==null && (start<1800 || start>2200 || (end!==null && end<start))) continue;
      await db.query(`insert into football.club_careers(id,player_id,club_id,start_year,end_year,date_precision,membership,observation_id)
        values($1,$2,$3,$4,$5,$6,'unknown',$7) on conflict do nothing`,[stableId(claim.id),player,club,start,end,start===null?'unknown':'year',obs]);
      const apps = countOf(q.P1350?.[0]), goals = countOf(q.P1351?.[0]);
      if (apps!==null || goals!==null) await db.query(`insert into football.player_statistics(player_id,club_id,scope,period_start_year,period_end_year,appearances,goals,is_complete,observation_id)
        values($1,$2,'unknown',$3,$4,$5,$6,false,$7) on conflict do nothing`,[player,club,start,end,apps,goals,obs]);
    }
  }
  return sample.players.length;
}

export async function seedSynthetic(db) {
  localOnly(db);
  await seedSources(db);
  const obs = await observation(db,{source:'synthetic',licence:'synthetic-test',dataset:'catalogue',key:'demo-v1',
    payload:{synthetic:true,version:1},fetchedAt:'2026-11-25T00:00:00Z',verification:'synthetic',references:['local:synthetic']});
  const home=stableId('synthetic:home'), away=stableId('synthetic:away'), competition=stableId('synthetic:league'), season=stableId('synthetic:season');
  for (const [id,name] of [[home,'SYNTHETIC Leeds Test XI'],[away,'SYNTHETIC Opponent Test XI']]) {
    await db.query(`insert into football.clubs(id,name,supported,observation_id) values($1,$2,false,$3) on conflict do nothing`,[id,name,obs]);
  }
  await db.query(`insert into football.competitions(id,name,format,observation_id) values($1,'SYNTHETIC Test League','league',$2) on conflict do nothing`,[competition,obs]);
  await db.query(`insert into football.seasons(id,competition_id,label,start_year,end_year,observation_id) values($1,$2,'2026/27',2026,2027,$3) on conflict do nothing`,[season,competition,obs]);
  for (const [kind,external,id] of [['club','1',home],['club','2',away],['competition','1',competition],['season','1',season]]) {
    await db.query(`insert into football.external_ids(source_id,entity_kind,external_id,${kind}_id) values('synthetic',$1,$2,$3) on conflict do nothing`,[kind,external,id]);
  }
  await db.exec(`insert into football.nationalities(code,name) values('TEST','SYNTHETIC Sporting Nation') on conflict do nothing`);
  const players = [];
  for (let i=1;i<=120;i++) {
    const player=stableId(`synthetic:player:${i}`), name=`SYNTHETIC Player ${String(i).padStart(3,'0')}`;
    const evidence=await observation(db,{source:'synthetic',licence:'synthetic-test',dataset:'players',key:`player:${i}`,payload:{synthetic:true,i},
      fetchedAt:'2026-11-25T00:00:00Z',verification:'synthetic',references:['local:synthetic']});
    players.push(player);
    await db.query(`insert into football.players(id,full_name,observation_id) values($1,$2,$3) on conflict do nothing`,[player,name,evidence]);
    await db.query(`insert into football.external_ids(source_id,entity_kind,external_id,player_id) values('synthetic','player',$1,$2) on conflict do nothing`,[String(i),player]);
    await db.query(`insert into football.player_positions values($1,$2,true,$3) on conflict do nothing`,[player,['GK','DF','MF','FW'][i%4],evidence]);
    await db.query(`insert into football.player_nationalities values($1,'TEST','sporting',$2) on conflict do nothing`,[player,evidence]);
    const start=1919 + i%102, end=start+5;
    await db.query(`insert into football.club_careers(id,player_id,club_id,start_year,end_year,date_precision,membership,is_current,observation_id)
      values($1,$2,$3,$4,$5,'year','senior',false,$6) on conflict do nothing`,[stableId(`synthetic:career:${i}`),player,home,start,end,evidence]);
    for (const scope of ['league','all_competitions']) await db.query(`insert into football.player_statistics(player_id,club_id,scope,period_start_year,period_end_year,appearances,goals,is_complete,observation_id)
      values($1,$2,$3,$4,$5,$6,$7,true,$8) on conflict do nothing`,[player,home,scope,start,end,i+(scope==='league'?0:10),i%23,evidence]);
    await db.query(`insert into football.player_facts(id,player_id,fact,observation_id) values($1,$2,'SYNTHETIC testing record; this is not a real footballer.',$3) on conflict do nothing`,[stableId(`synthetic:fact:${i}`),player,evidence]);
  }
  return {home,away,competition,season,obs,players};
}

export async function seedSyntheticMatch(db,sample) {
  localOnly(db);
  const {id}=await applyFixture(db,{externalId:'demo-match',seasonExternalId:'1',competitionExternalId:'1',homeExternalId:'1',awayExternalId:'2',
    kickoffAt:'2026-11-24T20:00:00Z',kickoffPrecision:'exact',status:'finished',homeGoals:2,awayGoals:1,scoreScope:'regular_time'},
  {source:'synthetic',licence:'synthetic-test',fetchedAt:'2026-11-25T00:00:00Z',verification:'synthetic'});
  const obs=(await db.query('select observation_id from football.fixtures where id=$1',[id])).rows[0].observation_id;
  for(let i=0;i<24;i++) {
    const club=i<11 || i===22 ? sample.home : sample.away;
    await db.query(`insert into football.lineups(fixture_id,club_id,player_id,role,confirmed,observation_id) values($1,$2,$3,$4,true,$5) on conflict do nothing`,
      [id,club,sample.players[i],i<22?'starter':'bench',obs]);
  }
  const events=[['1',sample.home,sample.players[0],'goal',20,null],['2',sample.home,sample.players[11],'own_goal',40,null],
    ['3',sample.away,sample.players[12],'penalty_goal',60,null],['4',sample.home,sample.players[0],'substitution',70,sample.players[22]],
    ['5',sample.away,sample.players[13],'yellow_card',80,null]];
  for(const [external,club,player,kind,minute,related] of events) {
    await db.query(`insert into football.match_events(fixture_id,source_id,external_id,club_id,player_id,kind,period,minute,related_player_id,state,observation_id)
      values($1,'synthetic',$2,$3,$4,$5,$6,$7,$8,'confirmed',$9) on conflict do nothing`,[id,external,club,player,kind,minute<=45?'first_half':'second_half',minute,related,obs]);
  }
  for(const [club,value] of [[sample.home,55],[sample.away,45]]) {
    await db.query(`insert into football.match_statistics(fixture_id,club_id,metric,unit,value,observation_id) values($1,$2,'possession','percent',$3,$4) on conflict do nothing`,[id,club,value,obs]);
  }
  for(const dataset of ['events','lineups','statistics']) await db.query(`insert into football.fixture_coverage values($1,$2,'complete',$3) on conflict do nothing`,[id,dataset,obs]);
  const standing=stableId('synthetic:standings');
  const standingObs=await observation(db,{source:'synthetic',licence:'synthetic-test',dataset:'standings',key:'demo-table',payload:{synthetic:true,season:sample.season},fetchedAt:'2026-11-25T00:00:00Z',verification:'synthetic'});
  await db.query(`insert into football.standings_snapshots(id,season_id,as_of,basis,observation_id) values($1,$2,'2026-11-24T23:00:00Z','official',$3) on conflict do nothing`,[standing,sample.season,standingObs]);
  await db.query(`insert into football.standings_rows(snapshot_id,club_id,position,played,won,drawn,lost,goals_for,goals_against,points)
    values($1,$2,1,1,1,0,0,2,1,3),($1,$3,2,1,0,0,1,1,2,0) on conflict do nothing`,[standing,sample.home,sample.away]);
  return id;
}
