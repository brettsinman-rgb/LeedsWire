// Offline replay only: consumes an explicitly supplied private Phase 9B capture.
// No credentials, HTTP requests, hosted database or persistent database writes.
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {localDatabase} from '../../tests/helpers/local-database.mjs';
import {mapFootballResponse} from './footballdata.mjs';
import {normaliseDetails,standingsSnapshot} from './domain.mjs';
import {persistMatch} from './worker.mjs';
import {providerTeamMatchesName} from '../football/club-identity.mjs';
const dir=process.argv[2];if(!dir)throw Error('Supply private capture directory explicitly');
const ledger=JSON.parse(await readFile(join(resolve(dir),'ledger.json'),'utf8'));
assert.ok(ledger.requests.length<=30);
const find=(path,last=false)=>{const rows=ledger.requests.filter(r=>r.path===path&&r.status==='success');return last?rows.at(-1):rows[0];};
const read=async(path,last=false)=>{const e=find(path,last);assert.ok(e,path);const r=JSON.parse(await readFile(join(dir,e.file),'utf8'));return {...r,mapped:mapFootballResponse(path,r.body,r.at,{officialFixtures})};};
const officialFixtures=JSON.parse(await readFile(join(dir,'official-fixtures.json'),'utf8'));
const usageCapture=JSON.parse(await readFile(join(dir,find('/account/usage',true).file),'utf8'));
const usage=usageCapture.body.data.usage,usageMeta=usageCapture.body.meta;
const conservativeUsed=Math.max(usage.requests_used,usageMeta.requests_used);
const schedule=await read('/teams/193/matches?league_id=15&season_id=103535&limit=100&page=1');
const matches=schedule.mapped.matches.map(r=>normaliseDetails(r));
const tableResponse=await read('/seasons/103535/standings');const table=standingsSnapshot(tableResponse.mapped,tableResponse.at);
assert.equal(table.rows.length,20);
const completed=matches.filter(m=>m.status==='finished');
const tally={played:0,won:0,drawn:0,lost:0,goals_for:0,goals_against:0};
for(const m of completed){const h=m.home.id==='193',gf=m.score[h?'home':'away'],ga=m.score[h?'away':'home'];tally.played++;tally[gf>ga?'won':gf===ga?'drawn':'lost']++;tally.goals_for+=gf;tally.goals_against+=ga;}
const leeds=table.rows.find(r=>r.team_id===193);for(const k of Object.keys(tally))assert.equal(tally[k],leeds[k]);
const db=await localDatabase(18);const source='footballdata-io';
try{
 // Model granted permission ONLY inside this disposable database to exercise the release path.
 // This is NOT evidence of permission and must never be exported or applied to Supabase.
 await db.exec(`insert into football.sources values('footballdata-io','Local validation ONLY','local:phase9b','provider','');
 insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,terms_url,evidence_url,reviewed_at) values('local-validation-not-permission','footballdata-io','all','permitted',true,true,'local:test-only','local:test-only',now());`);
 const rpc=async(op,p)=>(await db.query('select public.leedswire_matchday($1,$2::jsonb) result',[op,JSON.stringify(p)])).rows[0].result;
 const details=[];
 for(const id of [740745801,1000023055,905082997]){
  const first=await read(`/matches/${id}`),second=await read(`/matches/${id}`,true),events=await read(`/matches/${id}/events`),stats=await read(`/matches/${id}/stats`);
  const a=normaliseDetails(first.mapped,events.mapped,first.mapped.statistics_payload),b=normaliseDetails(second.mapped,events.mapped,second.mapped.statistics_payload);
  assert.deepEqual(a,b);assert.ok(a.goalsAgree);assert.equal(a.coverage.events,'complete');assert.equal(a.lineups.home.length+a.lineups.away.length,22);assert.equal(a.stats.length,9);
  assert.deepEqual(a.stats,normaliseDetails(first.mapped,events.mapped,stats.mapped).stats);
  assert.ok(Date.parse(second.at)-Date.parse(first.at)>=300000);
  assert.equal((await persistMatch(rpc,a,{source,checkedAt:first.at})).confirmed,false);
  assert.equal((await persistMatch(rpc,b,{source,checkedAt:second.at})).confirmed,true);
  const state=(await db.query('select pm.state,pm.result_home,pm.result_away from football.predictor_matches pm join football.matchday_documents d using(fixture_id) where d.external_id=$1',[a.id])).rows[0];
  assert.equal(state.state,'scored');assert.equal(state.result_home,a.score.home);assert.equal(state.result_away,a.score.away);
  const s=a.score;const wrong=s.home===s.away?[1,0]:[0,0],outcome=s.home===s.away?[s.home+1,s.away+1]:s.home>s.away?[s.home+1,s.away]:[s.home,s.away+1];
  for(const [p,expected] of [[[s.home,s.away],3],[outcome,1],[wrong,0]])assert.equal((await db.query('select football.predictor_points($1,$2,$3,$4) p',[...p,s.home,s.away])).rows[0].p,expected);
  details.push({id,result:`${a.home.name} ${s.home}–${s.away} ${a.away.name}`,goals:a.events.filter(e=>['goal','penalty_goal','own_goal'].includes(e.kind)).map(e=>`${e.player.name} ${e.time.label}`),starters:22,statistics:a.stats.length,confirmed:true});
 }
 const future=(await read('/matches/994840701')).mapped,m=normaliseDetails(future);assert.equal(m.precision,'exact');assert.equal(m.score,null);
 const checked=new Date().toISOString();await persistMatch(rpc,m,{source,checkedAt:checked});
 const visitor='1'.padStart(64,'0');
 const submit=async(version,at,home=2)=>(await db.query('select football.predictor_submit($1,$2,$3,$4,$5,$6,$7::timestamptz,$8::timestamptz) result',[source,visitor,m.id,home,1,version,m.kickoff,at])).rows[0].result;
 assert.equal((await submit(0,checked)).ok,true);assert.equal((await submit(1,checked,3)).ok,true);
 // Simulated boundary clock: real future fixture, no actual supporter prediction.
 assert.equal((await submit(2,m.kickoff)).status,409);
 const conflicts=matches.filter(m=>m.warnings.includes('kickoff_source_conflict'));
 for(const c of conflicts){await persistMatch(rpc,c,{source,checkedAt:checked});const r=(await db.query("select public.leedswire_predictor('submit',$1::jsonb) result",[JSON.stringify({source,visitor,id:c.id,home:1,away:0,version:0,deadline:'2026-12-01T00:00:00Z'})])).rows[0].result;assert.equal(r.status,409);}
 const disagreements=conflicts.map(m=>{const raw=schedule.body.data.matches.find(r=>String(r.match_id)===m.id),other=officialFixtures.find(f=>providerTeamMatchesName(m.home,f.homeTeam)&&providerTeamMatchesName(m.away,f.awayTeam)&&Math.abs(Date.parse(f.kickoffAt)-raw.date_unix*1000)<7*86400000);return {id:m.id,match:`${m.home.name} v ${m.away.name}`,provider:new Date(raw.date_unix*1000).toISOString(),official:other?.kickoffAt};});
 console.log(JSON.stringify({requests:ledger.requests.length,lastUsage:conservativeUsed,remaining:2000-conservativeUsed,usageMetadata:usageMeta.requests_used,usageBody:usage.requests_used,fixtures:matches.length,completed:completed.length,upcoming:matches.length-completed.length,exactUpcoming:matches.filter(m=>m.status==='scheduled'&&m.precision==='exact').length,table:{teams:20,leeds:{position:leeds.position,...tally,points:leeds.points}},details,disagreements,predictor:{realResultPoints:'3/1/0 PASS',realUpcomingSubmitAmend:'PASS',simulatedKickoffLock:'PASS',conflictingKickoffsBlocked:conflicts.length},permission:'Disposable test assumption only; commercial and retention permissions remain unverified'},null,2));
}finally{await db.close();}
