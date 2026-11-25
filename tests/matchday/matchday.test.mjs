import test from 'node:test';
import assert from 'node:assert/strict';
import { localDatabase } from '../helpers/local-database.mjs';
import { demoBundles,demoTable } from '../../scripts/matchday/fixtures.mjs';
import { normaliseDetails,matchTime,standingsSnapshot,summaryFor,nextCheck } from '../../scripts/matchday/domain.mjs';
import { persistMatch,runMatchday } from '../../scripts/matchday/worker.mjs';
import { hash } from '../../scripts/football/ingestion.mjs';
const now=new Date(),source='synthetic-matchday',at=now.toISOString(),before=new Date(+now-6*60000).toISOString();
const bundles=demoBundles(now),norm=(b=bundles[0])=>normaliseDetails(b.match,b.events,b.stats),clone=structuredClone;
async function database(){const db=await localDatabase(16);await db.exec(`insert into football.sources values('synthetic-matchday','Synthetic Matchday','local:test','synthetic','');insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,terms_url,evidence_url,reviewed_at) values('matchday-test','synthetic-matchday','all','test_only',true,false,'local:test','local:test',now());`);return db;}
const rpcFor=db=>async(op,p)=>(await db.query('select public.leedswire_matchday($1,$2::jsonb) result',[op,JSON.stringify(p)])).rows[0].result;
test('win, draw and loss summaries use reconciled facts and no inferred tactical claims',()=>{
 const table=standingsSnapshot(demoTable(now),at);assert.ok(table);
 const summaries=bundles.slice(0,3).map(b=>summaryFor(norm(b),{confirmed:true,checkedAt:at,table}));
 assert.deepEqual(summaries.map(s=>s.outcome),['win','draw','loss']);
 for(const s of summaries){assert.equal(s.readyForReview,true);assert.equal(s.synthetic,true);assert.ok(s.goals.length);assert.ok(s.leaguePosition);assert.match(s.limitations.at(-1),/No tactical/);}
 assert.equal(norm().events.filter(e=>['goal','penalty_goal'].includes(e.kind)).length,3);
});
test('stoppage time, invalid sentinel, own goal, duplicate penalty, unused bench and overturned goals',()=>{
 assert.deepEqual(matchTime('90+2'),{minute:90,added:2,label:'90+2′'});assert.equal(matchTime('-1'),null);assert.equal(matchTime('n/a'),null);
 const b=clone(bundles[0]);b.events.events.find(e=>e.event_id==='w3').minute=92;assert.equal(norm(b).events.find(e=>e.id==='w3').time.label,'90+2′');b.events.events.push({...b.events.events[0]},{...b.events.events[0],event_id:'overturned',state:'overturned'}, {...b.events.events[0],event_id:'shootout',period:'shootout'}, {type:'substitution',time:'-1'});
 assert.equal(norm(b).events.filter(e=>e.kind==='goal').length,2);assert.ok(norm(b).warnings.includes('unusable_events_omitted'));
 const own=clone(bundles[0]);own.events.events[0].type='own_goal';own.events.events[0].credited_team_id=193;assert.equal(norm(own).goalsAgree,true);
 delete own.events.events[0].credited_team_id;assert.equal(norm(own).goalsAgree,false);
});
test('unknown fields, missing values, conflicts and unsupported statuses fail closed',()=>{
 const b=clone(bundles[0]);b.stats.statistics.possession.home=null;b.stats.statistics.shots_on_target.home=100;
 const m=norm(b);assert.ok(!m.stats.some(s=>s.key==='possession'));assert.ok(!m.stats.some(s=>s.key==='shots_on_target'));
 b.events.events.pop();b.events.events.shift();assert.equal(norm(b).goalsAgree,false);assert.equal(summaryFor(norm(b),{confirmed:true,checkedAt:at}).readyForReview,false);
 b.match.status='unknown';assert.throws(()=>norm(b),/Unknown match/);
 const incomplete=normaliseDetails(bundles[0].match);assert.equal(incomplete.coverage.events,'missing');assert.equal(incomplete.stats.length,0);
});
test('partial starting XI never appears as a confirmed eleven',()=>{const b=clone(bundles[0]);b.match.lineups.home.pop();assert.equal(norm(b).lineups.home.length,0);assert.equal(norm(b).coverage.lineups,'partial');});
test('postponed, abandoned, extra time and shootout scores remain separate',()=>{
 const p=norm(bundles[5]);assert.equal(p.kickoff,null);assert.equal(p.status,'postponed');assert.equal(summaryFor(p,{confirmed:true,checkedAt:at}).readyForReview,false);
 const b=clone(bundles[1]);b.match.status='abandoned';assert.equal(summaryFor(norm(b),{confirmed:true,checkedAt:at}).readyForReview,false);
 b.match.status='complete';b.match.score={home:1,away:1,scope:'after_extra_time',regulation:{home:1,away:1},shootout:{home:4,away:3}};
 const m=norm(b);assert.equal(m.score.home,1);assert.equal(m.score.penalties.home,4);assert.equal(summaryFor(m,{confirmed:true,checkedAt:at}).outcome,'loss');assert.equal(summaryFor(m,{confirmed:true,checkedAt:at}).decidedBy,'penalties');assert.equal(m.events.filter(e=>e.kind==='goal').length,2);
 b.match.score.shootout.away=4;assert.equal(norm(b).score.penalties,null);assert.equal(summaryFor(norm(b),{confirmed:true,checkedAt:at}).readyForReview,false);
});
test('standings require complete, coherent, fresh rows and matching season',()=>{
 const table=demoTable(now);assert.ok(standingsSnapshot(table,at));table.rows.pop();assert.equal(standingsSnapshot(table,at),null);
 const wrong=demoTable(now);wrong.rows[0].points++;assert.equal(standingsSnapshot(wrong,at),null);
 const stale=demoTable(new Date(+now-72*3600000));assert.equal(standingsSnapshot(stale,at),null);
 const t=standingsSnapshot(demoTable(now),at);t.seasonId='999';assert.equal(summaryFor(norm(),{confirmed:true,checkedAt:at,table:t}).leaguePosition,null);
});
test('durable confirmation, idempotence, correction audit, stale/conflicting revisions and private permissions',async()=>{
 const db=await database(),rpc=rpcFor(db);try{
  const future=norm();future.kickoff=new Date(+now+86400000).toISOString();await assert.rejects(persistMatch(rpc,future,{source,checkedAt:at}),/chronology/);
  const m=norm();m.sourceUpdatedAt=before;
  const first=await persistMatch(rpc,m,{source,checkedAt:before});assert.equal(first.confirmed,false);assert.equal(first.summary.readyForReview,false);
  const repeated=await persistMatch(rpc,m,{source,checkedAt:before});assert.equal(repeated.confirmed,false);
  const final=await persistMatch(rpc,m,{source,checkedAt:at});assert.equal(final.confirmed,true);assert.equal(final.summary.readyForReview,true);
  assert.equal((await db.query('select count(*) n from football.fixtures')).rows[0].n,1);
  assert.equal((await db.query('select count(*) n from football.lineups')).rows[0].n,22);
  assert.equal((await db.query('select count(*) n from football.match_events')).rows[0].n,5);
  const c=clone(m);c.score.home=3;const conflict=await persistMatch(rpc,c,{source,checkedAt:at});assert.equal(conflict.quarantined,true);
  assert.equal((await rpc('admin',{source})).matches[0].summary,null);
  c.sourceUpdatedAt=at;const corrected=await persistMatch(rpc,c,{source,checkedAt:at});assert.equal(corrected.confirmed,false);assert.equal(corrected.revision,2);
  assert.equal((await persistMatch(rpc,m,{source,checkedAt:before})).stale,true);
  assert.ok((await db.query("select count(*) n from football.correction_history where table_name='matchday_documents'")).rows[0].n>0);
  for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);await assert.rejects(db.query("select public.leedswire_matchday('read','{}')"));await assert.rejects(db.query('select * from football.matchday_documents'));await db.exec('reset role');}
  await db.exec("update football.licences set state='restricted' where id='matchday-test'");assert.equal((await rpc('read',{source})).matches.length,0);
 }finally{await db.close();}
});
test('jobs are leased; concurrent calls, provider failure and retries are bounded and observable',async()=>{
 const db=await database(),rpc=rpcFor(db);try{
  let requests=0;
  const failed=await runMatchday({rpc,source,now:()=>at,get:async()=>{requests++;throw Error('upstream unavailable');}});assert.equal(failed.status,'partial_or_failed');assert.equal(requests,1);
  const duplicate=await runMatchday({rpc,source,get:async()=>{requests++;throw Error();}});assert.equal(duplicate.requests,0);
  await db.exec("update football.ingestion_jobs set next_due_at=now()-interval '1 minute',lease_token=null,lease_until=null");
  const claims=await Promise.all([rpc('claim',{source}),rpc('claim',{source})]);assert.equal(claims.filter(c=>c.token).length,1);
  const admin=await rpc('admin',{source});assert.ok(admin.jobs.some(j=>j.last_error_code==='ingestion_failed'));
 }finally{await db.close();}
});
test('worker imports fixtures, detailed events and standings using the same pipeline without network',async()=>{
 const db=await database(),rpc=rpcFor(db);try{
  const get=async path=>{if(path.startsWith('/teams/'))return {matches:bundles.map(b=>b.match)};if(path.includes('/standings'))return demoTable(now);const [,id,part]=path.split('/').slice(1);const b=bundles.find(b=>String(b.match.match_id)===id);if(!b)throw Error('missing');return part==='events'?b.events:part==='stats'?b.stats:b.match;};
  const run=await runMatchday({rpc,source,get,now:()=>at});assert.equal(run.status,'updated');assert.ok(run.requests<=8);
  const s=await rpc('admin',{source});assert.equal(s.matches.length,6);assert.equal(s.table.rows.length,20);
  assert.equal((await db.query('select count(*) n from football.standings_snapshots')).rows[0].n,1);
 }finally{await db.close();}
});
test('quota reservations count failures, protect notification reserve, deduplicate and block unlicensed use',async()=>{
 const db=await database(),rpc=rpcFor(db);try{
  await db.exec("insert into football.sources values('footballdata-io','Provider','https://footballdata.io','provider','')");
  await assert.rejects(rpc('cache_claim',{path:'/matches/1'}),/permission/i);
  await db.exec("insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,terms_url,evidence_url,reviewed_at) values('test-authorised','footballdata-io','all','permitted',true,true,'local:test','local:test',now());insert into football.request_budgets values('footballdata-io',now()-interval '1 day',now()+interval '1 day',true,3,0,1,'local:test',now())");
  const one=await rpc('cache_claim',{path:'/matches/1',background:true});assert.ok(one.token);
  assert.equal((await rpc('cache_claim',{path:'/matches/1',background:true})).blocked,'in_progress');
  await rpc('cache_finish',{path:'/matches/1',token:one.token,response:{data:{synthetic:true},meta:{requests_used:1,requests_limit:3}}});
  assert.equal((await rpc('cache_claim',{path:'/matches/1'})).cached.data.synthetic,true);
  const two=await rpc('cache_claim',{path:'/matches/2',background:true});assert.ok(two.token);
  await rpc('cache_finish',{path:'/matches/2',token:two.token});
  assert.equal((await rpc('cache_claim',{path:'/matches/3',background:true})).blocked,'quota');
  assert.ok((await rpc('cache_claim',{path:'/matches/3',background:false})).token);
  assert.equal((await rpc('cache_claim',{path:'/matches/4',background:false})).blocked,'quota');
 }finally{await db.close();}
});
test('localised kickoff handles London DST, Brisbane and date-only fixtures without changing stored time',async()=>{
 const {kickoffLabel,countdown}=await import('../../src/lib/matchday/display.ts');
 const utc='2027-03-28T01:30:00Z';assert.match(kickoffLabel(utc,'exact','Europe/London'),/02:30/);assert.match(kickoffLabel(utc,'exact','Australia/Brisbane'),/11:30/);
 assert.match(kickoffLabel('2027-03-28T00:00:00Z','date_only','America/Los_Angeles'),/28 Mar 2027.*Time TBC/);
 assert.equal(countdown(utc,Date.parse(utc)-86461000),'1d 00:01:01');assert.equal(countdown(utc,Date.parse(utc)),'Awaiting match update');
});
test('no league implications without a known finish time; shared lineup identities are rejected',()=>{
 const b=clone(bundles[0]);delete b.match.finished_at;const m=norm(b),table=standingsSnapshot(demoTable(now),at);assert.equal(summaryFor(m,{confirmed:true,checkedAt:at,table}).leaguePosition,null);
 b.match.lineups.away[0].player_id=b.match.lineups.home[0].player_id;assert.equal(norm(b).coverage.lineups,'missing');
});

test('schedule pagination is bounded and an elapsed batch stops before another provider call',async()=>{
 const db=await database(),rpc=rpcFor(db);try{
  let calls=0;
  const get=async path=>{calls++;if(path.includes('page=1'))return {matches:[bundles[3].match],pagination:{total_pages:2}};if(path.includes('page=2'))return {matches:[bundles[4].match]};if(path.includes('standings'))return demoTable(now);throw Error('unexpected detail');};
  const result=await runMatchday({rpc,get,source,now:()=>at});assert.equal(result.status,'updated');assert.equal(calls,3);assert.equal((await rpc('read',{source})).matches.length,2);
  await db.exec("update football.ingestion_jobs set next_due_at=now()-interval '1 minute',lease_token=null,lease_until=null");
  let ticks=0;const timed=await runMatchday({rpc,get,source,now:()=>at,clock:()=>ticks++?86000:0});assert.equal(timed.error,'batch_limit');assert.equal(timed.requests,0);assert.equal(calls,3);
 }finally{await db.close();}
});
test('future completed matches cannot produce a ready review; key substitutes are evidenced by later goals',()=>{
 const m=norm();m.kickoff=new Date(+now+86400000).toISOString();assert.equal(summaryFor(m,{confirmed:true,checkedAt:at}).readyForReview,false);
 const summary=summaryFor(norm(),{confirmed:true,checkedAt:at});assert.equal(summary.keySubstitutions.length,1);assert.equal(summary.keySubstitutions[0].related.name,'Blake Example 1001');
});

test('Matchday reuses an existing Phase 3 fixture identity instead of creating a duplicate',async()=>{
 const db=await database(),rpc=rpcFor(db);try{
  await persistMatch(rpc,norm(),{source,checkedAt:at});
  // Give the pre-existing Phase 3 fixture an identity different from Matchday's hash ID.
  const original='11111111-2222-4333-8444-555555555555';
  await db.exec(`insert into football.fixtures select (jsonb_populate_record(null::football.fixtures,to_jsonb(f)||jsonb_build_object('id','${original}'))).* from football.fixtures f;update football.external_ids set fixture_id='${original}' where entity_kind='fixture';delete from football.matchday_documents;`);
  await persistMatch(rpc,norm(),{source,checkedAt:at});
  assert.equal((await db.query('select fixture_id from football.matchday_documents')).rows[0].fixture_id,original);
  assert.equal((await db.query('select count(*) n from football.fixtures')).rows[0].n,2);
  assert.deepEqual((await rpc('admin',{source})).matchIds,['900001']);
 }finally{await db.close();}
});

test('distant fixtures use weekly checks and approach kickoff gradually to limit request usage',()=>{
 const m=norm(bundles[3]);
 for(const [ahead,interval] of [[30*86400000,7*86400000],[4*86400000,86400000],[86400000,6*3600000],[3600000,15*60000]]){
  m.kickoff=new Date(+now+ahead).toISOString();assert.equal(Date.parse(nextCheck(m,at))-(+now),interval);
 }
});

test('20-team demo standings, form, movement and next opponents are coherent and match the existing Leeds fixtures',()=>{
 const raw=demoTable(now),table=standingsSnapshot(raw,at);assert.ok(table);assert.equal(raw.synthetic,true);assert.equal(raw.rows.length,20);
 assert.equal(new Set(raw.rows.map(r=>r.team_id)).size,20);
 assert.deepEqual(raw.rows.map(r=>r.position),Array.from({length:20},(_,i)=>i+1));
 assert.deepEqual(raw.rows.map(r=>r.previousPosition).sort((a,b)=>a-b),Array.from({length:20},(_,i)=>i+1));
 for(const r of raw.rows){
  assert.equal(r.played,11);assert.equal(r.won+r.drawn+r.lost,r.played);assert.equal(r.points,3*r.won+r.drawn);
  assert.equal(r.form.length,5);assert.equal(new Set(r.form.map(f=>f.opponent)).size,5);
  for(const f of r.form)assert.equal(f.result,f.goals>f.conceded?'W':f.goals<f.conceded?'L':'D');
  const next=raw.rows.find(n=>String(n.team_id)===r.nextOpponent.id);assert.ok(next);assert.equal(next.name,r.nextOpponent.name);assert.equal(next.nextOpponent.id,String(r.team_id));
 }
 for(const [a,b] of [['won','lost'],['goals_for','goals_against']])assert.equal(raw.rows.reduce((n,r)=>n+r[a],0),raw.rows.reduce((n,r)=>n+r[b],0));
 const leeds=raw.rows.find(r=>r.team_id===193);
 assert.deepEqual(leeds.form.slice(-3).map(f=>f.result),['L','D','W']);
 assert.deepEqual(leeds.form.slice(-3).map(f=>[f.goals,f.conceded]),[[0,2],[1,1],[2,1]]);
 assert.equal(leeds.nextOpponent.name,bundles[3].match.away_team.team_name);
});
