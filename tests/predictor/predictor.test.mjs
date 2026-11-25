import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {testDatabase,helpers,visitor} from './helpers.mjs';
import {validatePrediction,personalStatistics} from '../../scripts/predictor/domain.mjs';
const db=await testDatabase(),h=helpers(db),now=new Date(),iso=(minutes)=>new Date(+now+minutes*60000).toISOString();
test('server validation rejects forged points/identity/time and invalid scores',()=>{
 const body={id:'900004',home:2,away:1,version:0,deadline:iso(120)};assert.deepEqual(validatePrediction(body),body);
 for(const extra of [{home:-1},{away:21},{home:1.5},{version:-1},{id:'abc'},{points:3},{visitor:visitor(3)},{now:iso(-60)},{deadline:'invalid'}])assert.throws(()=>validatePrediction({...body,...extra}));
});
test('SQL exact/outcome scoring is non-cumulative for wins, draws and losses',async()=>{
 for(const [ph,pa,rh,ra,expected]of [[2,1,2,1,3],[3,0,2,1,1],[1,1,2,1,0],[0,0,1,1,1],[0,2,1,3,1],[0,2,0,2,3]])assert.equal((await db.query('select football.predictor_points($1,$2,$3,$4) p',[ph,pa,rh,ra])).rows[0].p,expected);
});
test('first submissions, amendments and concurrent stale versions preserve one row per supporter/fixture',()=>h.rollback(async()=>{
 const f=await h.create(970001,iso(120));assert.equal((await h.submit(f,iso(0))).ok,true);assert.equal((await h.submit(f,iso(1),3,0,visitor(),1)).ok,true);assert.equal((await h.predictions(f))[0].version,2);
 const results=await Promise.all([h.submit(f,iso(2),1,1,visitor(),2),h.submit(f,iso(2),4,0,visitor(),2)]);assert.equal(results.filter(r=>r.ok).length,1);assert.equal(results.filter(r=>r.status===409).length,1);assert.equal((await h.predictions(f)).length,1);
}));
test('database deadline rejects exact kickoff and ignores forged public RPC clocks',()=>h.rollback(async()=>{
 const f=await h.create(970002,iso(120));assert.equal((await h.submit(f,iso(120))).status,409);assert.equal((await h.submit(f,iso(121))).status,409);
 const actual=await h.rpc('submit',{id:'900001',home:2,away:1,version:0,deadline:iso(120),now:iso(-10000)});assert.equal(actual.status,409);
}));
test('a public submission delayed across kickoff uses the clock after scoring locks',()=>h.rollback(async()=>{
 const deadline=new Date(Date.now()+500).toISOString();await h.create(970060,deadline);
 await db.exec("alter function football.predictor_sync(uuid,timestamptz) rename to predictor_sync_before_delay; create function football.predictor_sync(f uuid,at timestamptz default null) returns void language plpgsql set search_path=football,pg_temp as $$ begin perform pg_sleep(0.7);perform football.predictor_sync_before_delay(f,at);end $$");
 assert.ok(Date.now()<Date.parse(deadline),'Request begins before kickoff');
 assert.equal((await h.rpc('submit',{id:'970060',home:2,away:1,version:0,deadline})).status,409);
}));
test('early starts lock immediately; a later kickoff cannot reopen an observed start',()=>h.rollback(async()=>{
 const f=await h.create(970003,iso(120));await h.update(f,{status:'live'});assert.equal((await h.submit(f,iso(0))).status,409);
 await h.update(f,{status:'scheduled',kickoff:iso(300)});assert.equal((await h.submit(f,iso(0))).status,409);
}));
test('postponement before kickoff pauses, verified rescheduling reopens and stale kickoff requests fail',()=>h.rollback(async()=>{
 const f=await h.create(970004,iso(120));await h.submit(f,iso(0));await h.update(f,{status:'postponed',kickoff:null,precision:'unknown'});assert.equal((await h.submit(f,iso(30),3,1,visitor(),1)).status,409);
 await h.update(f,{status:'scheduled',kickoff:iso(300),precision:'exact'});assert.equal((await h.submit(f,iso(200),3,1,visitor(),1,iso(120))).status,409);assert.equal((await h.submit(f,iso(200),3,1,visitor(),1)).ok,true);
}));
test('an earlier corrected kickoff excludes an entry submitted after the new deadline',()=>h.rollback(async()=>{
 const f=await h.create(970005,iso(120));await h.submit(f,iso(50));await h.update(f,{kickoff:iso(30)});await h.finish(f,iso(150));assert.equal((await h.predictions(f))[0].points,null);
}));
test('cancelled, abandoned and awarded results are void, and replay after play does not reopen',()=>h.rollback(async()=>{
 for(const[off,status]of ['cancelled','abandoned','awarded'].entries()){const f=await h.create(970010+off,iso(120));await h.submit(f,iso(0));await h.update(f,{status});await h.sync(f,iso(240));assert.equal((await h.state(f)).state,'void');assert.equal((await h.predictions(f))[0].points,null);if(status==='abandoned'){await h.update(f,{status:'scheduled',kickoff:iso(400)});assert.equal((await h.submit(f,iso(250),1,1,visitor(),1)).status,409);}}
}));
test('unconfirmed, disputed and unknown-period results cannot score; cup eligibility remains off',()=>h.rollback(async()=>{
 const f=await h.create(970020,iso(120));await h.submit(f,iso(0));await h.finish(f,iso(240),2,1,false);assert.equal((await h.predictions(f))[0].points,null);
 await h.update(f,{}, {error:'source_revision_conflict'});await h.sync(f,iso(240));assert.equal((await h.state(f)).state,'under_review');
 await h.update(f,{score:{home:2,away:1,scope:'as_reported'}});await h.sync(f,iso(240));assert.equal((await h.predictions(f))[0].points,null);
 const cup=await h.create(970021,iso(120),{competition:{id:'99',name:'Synthetic cup',format:'cup'}});assert.equal((await h.submit(cup,iso(0))).status,409);
 const r=(await db.query("select football.predictor_regulation($1::jsonb) r",[JSON.stringify({score:{home:3,away:2,scope:'after_extra_time',regulation:{home:1,away:1},penalties:null}})])).rows[0].r;assert.deepEqual(r,{home:1,away:1});
}));
test('confirmed final results score automatically, repeat jobs are idempotent, corrections withhold and replace points',()=>h.rollback(async()=>{
 const f=await h.create(970030,iso(120));await h.submit(f,iso(0),2,1);await h.submit(f,iso(0),3,0,visitor(2));await h.submit(f,iso(0),1,1,visitor(3));await h.finish(f,iso(240));assert.deepEqual((await h.predictions(f)).map(r=>r.points).sort(),[0,1,3]);
 const count=(await db.query('select count(*) n from football.predictor_runs where fixture_id=$1',[f])).rows[0].n;await h.sync(f,iso(241));await h.sync(f,iso(242));assert.equal((await db.query('select count(*) n from football.predictor_runs where fixture_id=$1',[f])).rows[0].n,count);
 await h.finish(f,iso(245),1,1,false);assert.ok((await h.predictions(f)).every(r=>r.points===null));await h.finish(f,iso(250),1,1,true);assert.deepEqual((await h.predictions(f)).map(r=>r.points).sort(),[0,0,3]);assert.ok((await h.state(f)).reconciliations>=1);
}));
test('community totals require own submission and five distinct guest records; guest histories remain private',()=>h.rollback(async()=>{
 assert.equal((await h.rpc('state',{id:'900004'})).community,null);const deadline=(await h.rpc('state',{id:'900004'})).fixtures.find(r=>r.match.id==='900004').deadline;
 for(let i=1;i<=5;i++)await h.rpc('submit',{visitor:visitor(i),id:'900004',home:i<4?2:i===4?1:0,away:1,version:0,deadline});
 const own=await h.rpc('state',{id:'900004'});assert.deepEqual(own.community,{available:true,total:5,win:3,draw:1,loss:1});assert.equal(own.history.length,1);assert.equal((await h.rpc('state',{id:'900004',visitor:visitor(8)})).community,null);assert.equal((await h.rpc('state',{visitor:visitor(8)})).history.length,0);assert.ok(!JSON.stringify(own).includes(visitor()));
 const f=(await db.query("select fixture_id from football.matchday_documents where external_id='900004'")).rows[0].fixture_id;await h.update(f,{status:'postponed',kickoff:null,precision:'unknown'});assert.deepEqual((await h.rpc('state',{id:'900004'})).community,own.community);
}));
test('source separation and withdrawn permissions remove public predictions and points',()=>h.rollback(async()=>{
 assert.equal((await h.rpc('state',{source:'footballdata-io'})).fixtures.length,0);
 await db.query("update football.licences set retain_data=false where id='matchday-test'");const r=await h.rpc('state');assert.equal(r.fixtures.length,0);assert.equal(r.history.length,0);
}));
test('statistics define correct outcomes inclusively and recompute streaks after corrections',()=>{
 const history=[3,1,0,3,1,null].map(points=>({points,state:points===null?'void':'scored'}));assert.deepEqual(personalStatistics(history),{totalPredictions:6,scoredPredictions:5,exactScores:2,correctOutcomes:4,totalPoints:8,accuracy:80,currentStreak:2,bestStreak:2});history[2].points=1;assert.equal(personalStatistics(history).bestStreak,5);
});
test('anonymous/authenticated roles cannot read any guest data or call private clock/scoring functions',async()=>{
 for(const role of ['anon','authenticated'])for(const sql of ['select * from football.predictor_guests','select * from football.predictions','select * from football.predictor_matches','select * from football.predictor_runs',"select public.leedswire_predictor('state','{}')","select football.predictor_points(2,1,2,1)"]){await db.exec('begin');try{await db.exec(`set local role ${role}`);await assert.rejects(()=>db.query(sql),e=>e.code==='42501');}finally{await db.exec('rollback');}}
});
test('a scoring failure does not block Matchday ingestion; admin sees it and public reads fail closed',()=>h.rollback(async()=>{
 const f=await h.create(970050,iso(120));
 await db.exec("create or replace function football.predictor_sync(f uuid,at timestamptz default null) returns void language plpgsql set search_path=football,pg_temp as $$ begin raise exception 'synthetic scoring failure';end $$");
 await h.update(f,{venue:'Updated synthetic venue'});
 assert.equal((await db.query('select document->>\'venue\' venue from football.matchday_documents where fixture_id=$1',[f])).rows[0].venue,'Updated synthetic venue');
 const admin=await h.rpc('admin');assert.match(admin.automationError,/Reconciliation failed/);assert.ok(admin.runs.some(r=>r.action==='error'));
 await assert.rejects(()=>h.rpc('state'));
}));
test('local snapshot recovery preserves server guest identity, predictions and scoring state',async()=>{
 const current=await h.rpc('state'),next=current.fixtures.find(r=>r.state==='open');await h.rpc('submit',{id:next.match.id,home:2,away:1,version:0,deadline:next.deadline});
 const snapshot=await db.dumpDataDir('gzip'),restored=new PGlite({loadDataDir:snapshot,extensions:{pgcrypto}});try{await restored.exec("set timezone='UTC'");const result=(await restored.query("select public.leedswire_predictor('state',$1::jsonb) result",[JSON.stringify({source:'synthetic-matchday',visitor:visitor()})])).rows[0].result;assert.equal(result.history.length,1);assert.equal(result.history[0].home,2);}finally{await restored.close();}
});
test.after(async()=>db.close());
