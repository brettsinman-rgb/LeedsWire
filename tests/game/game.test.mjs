import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile,mkdir } from 'node:fs/promises';
import { verifiedCatalogue,makeChallenge,question,ensureSchedule,eligiblePlayers } from '../../scripts/game/engine.mjs';
import { londonDay,nextLondonMidnight,addDays,progress,shareResult } from '../../src/lib/game/domain.mjs';
import { localDatabase } from '../helpers/local-database.mjs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
const data=await verifiedCatalogue(),key='isolated-simulation-key-123456789',epoch='2026-11-25';

test('400-day simulation: first 104 unique answers, 90-day exclusion, balanced difficulty and positions',async()=>{
 const history=[],last=new Map(),positions=[0,0,0],difficulties={easy:0,medium:0,hard:0};let minimum=Infinity;
 for(let i=0;i<400;i++) {
  const day=addDays(epoch,i),snapshot=makeChallenge(data,history,{day,epoch,key});
  assert.deepEqual(snapshot,makeChallenge(data,history,{day,epoch,key}));
  if(last.has(snapshot.player.id)){const gap=i-last.get(snapshot.player.id);minimum=Math.min(minimum,gap);assert.ok(gap>90);}
  last.set(snapshot.player.id,i);difficulties[snapshot.difficulty]++;
  const matches=data.players.filter(p=>p.nationality===snapshot.clues.nationality&&p.primaryPosition.label===snapshot.clues.position&&p.yearsAtLeeds===snapshot.clues.years&&p.leagueAppearances===snapshot.clues.appearances&&p.leagueGoals===snapshot.clues.goals);
  assert.deepEqual(matches.map(p=>p.id),[snapshot.player.id]);
  assert.equal(new Set(snapshot.options.map(o=>o.name)).size,3);assert.equal(snapshot.options.filter(o=>o.token===snapshot.correctToken).length,1);
  for(const option of snapshot.options)assert.equal(data.players.find(p=>p.displayName===option.name).primaryPosition.code,snapshot.player.primaryPosition.code);
  positions[snapshot.options.findIndex(o=>o.token===snapshot.correctToken)]++;
  history.push({day,snapshot});
 }
 assert.equal(new Set(history.slice(0,100).map(h=>h.snapshot.player.id)).size,100);
 assert.equal(new Set(history.slice(0,104).map(h=>h.snapshot.player.id)).size,104);
 assert.ok(positions.every(n=>n>90&&n<180));
 await mkdir('docs/phase-4-evidence',{recursive:true});
 await writeFile('docs/phase-4-evidence/simulation.json',JSON.stringify({days:400,first100Unique:100,first104Unique:104,minimumRepeatGap:minimum,difficulties,answerPositions:positions,failures:0,first100:history.slice(0,100).map(h=>({day:h.day,number:h.snapshot.number,difficulty:h.snapshot.difficulty,player:h.snapshot.player.displayName,answerPosition:h.snapshot.options.findIndex(o=>o.token===h.snapshot.correctToken)+1}))},null,2)+'\n');
});
test('London calendar changes at UK midnight including both DST boundaries',()=>{
 assert.equal(londonDay('2027-06-01T23:00:00Z'),'2027-06-02');
 assert.equal(londonDay('2027-01-01T23:00:00Z'),'2027-01-01');
 assert.equal(nextLondonMidnight('2027-03-28T00:00:00Z'),'2027-03-28T23:00:00.000Z');
 assert.equal(nextLondonMidnight('2027-10-30T23:00:00Z'),'2027-11-01T00:00:00.000Z');
 assert.equal(Date.parse(nextLondonMidnight('2027-03-28T00:00:00Z'))-Date.parse('2027-03-28T00:00:00Z'),23*3600000);
 assert.equal(Date.parse(nextLondonMidnight('2027-10-30T23:00:00Z'))-Date.parse('2027-10-30T23:00:00Z'),25*3600000);
 assert.throws(()=>addDays('2027-02-30',1));
});
test('progress handles missed days, wrong answers, withdrawal, duplicates and tomorrow rollover',()=>{
 const records=[{day:'2026-11-22',correct:true},{day:'2026-11-23',correct:true},{day:'2026-11-24',correct:true}];
 assert.deepEqual(progress(records,'2026-11-25'),{played:3,correct:3,current:3,longest:3,accuracy:100});
 assert.equal(progress(records,'2026-11-26').current,0);
 assert.equal(progress([...records,{day:'2026-11-25',correct:false}],'2026-11-25').current,0);
 assert.equal(progress([...records,{day:'2026-11-24',correct:false}],'2026-11-25').accuracy,67);
 assert.equal(progress(records.map(r=>({...r,withdrawn:r.day==='2026-11-23'})),'2026-11-25').longest,2);
 assert.equal(progress([...records,{day:'2026-02-31',correct:true}],'2026-11-25').played,3);
});
test('pre-answer DTO and share text cannot disclose private answer metadata',()=>{
 const s=makeChallenge(data,[],{day:epoch,epoch,key}),q=question(s);
 assert.deepEqual(Object.keys(q).sort(),['clues','day','difficulty','id','number','options']);
 assert.ok(!JSON.stringify(q).includes(s.player.id));assert.ok(!JSON.stringify(q).includes('correctToken'));
 const text=shareResult({day:epoch,number:1,difficulty:'easy',correct:true,streak:4});
 assert.ok(!text.includes(s.player.displayName));assert.match(text,/LeedsWire/);assert.match(text,/4 day streak/);
});
test('invalid, incomplete, disputed and synthetic records are excluded; exhausted pool fails closed',()=>{
 for(const field of ['verificationStatus','statisticsScope']) {
  const d=structuredClone(data);d.players[0][field]='invalid';assert.equal(eligiblePlayers(d).length,103);
 }
 const d=structuredClone(data);d.players[0].leagueGoals=null;assert.equal(eligiblePlayers(d).length,103);
 delete d.players[1].primaryPosition;assert.equal(eligiblePlayers(d).length,102);
 const exhausted=data.players.map(p=>({day:epoch,snapshot:{player:p}}));assert.throws(()=>makeChallenge(data,exhausted,{day:epoch,epoch,key}),/90-day/);
});
test('SQL scheduling, concurrency, recovery, scoring and withdrawal preserve immutable results',async t=>{
 const db=await localDatabase(15),day=londonDay();
 const rpc=async(op,payload)=>(await db.query('select public.leedswire_game($1,$2::jsonb) result',[op,JSON.stringify(payload)])).rows[0].result;
 try {
  await t.test('partial generation failure leaves valid days and recovers without duplicate publication',async()=>{
   let writes=0;const flaky=async(op,payload)=>{if(op==='publish'&&++writes===3)throw Error('Simulated interrupted job');return rpc(op,payload);};
   await assert.rejects(ensureSchedule(flaky,data,{day,key}),/interrupted/);
   let c=await rpc('context',{});assert.equal(c.history.length,2);assert.ok(c.lastError);
   await Promise.all([ensureSchedule(rpc,data,{day,key}),ensureSchedule(rpc,data,{day,key})]);
   c=await rpc('context',{});assert.equal(c.history.length,7);assert.equal(c.lastError,null);
   assert.equal((await ensureSchedule(rpc,data,{day,key})).published,0);
  });
  let current=(await rpc('context',{})).history.find(h=>h.day===day),visitor='a'.repeat(64);
  await t.test('wrong/invalid options, concurrent submissions and server scoring',async()=>{
   assert.equal((await rpc('answer',{visitor,challengeId:current.id,choice:'not-an-option'})).invalid,true);
   const wrong=current.snapshot.options.find(o=>o.token!==current.snapshot.correctToken).token;
   const results=await Promise.all([rpc('answer',{visitor,challengeId:current.id,choice:wrong}),rpc('answer',{visitor,challengeId:current.id,choice:current.snapshot.correctToken})]);
   assert.equal(results[0].attempt.correct,false);assert.equal(results[1].attempt.correct,false);
   assert.equal((await db.query('select count(*)::int n from games.attempts')).rows[0].n,1);
   assert.equal((await rpc('answer',{visitor:'b'.repeat(64),challengeId:current.id,choice:current.snapshot.correctToken})).attempt.correct,true);
  });
  await t.test('disable remains disabled across jobs; replacement preserves and voids earlier attempts',async()=>{
   let c=await rpc('context',{});await rpc('disable',{id:current.id,expected:c.generation,reason:'Verified correction needed',actor:'test-owner'});
   await ensureSchedule(rpc,data,{day,key});assert.equal((await rpc('get',{visitor:'c'.repeat(64)})).snapshot,null);
   c=await rpc('context',{});const replacement=makeChallenge(data,c.history,{day,epoch:c.epoch,key,version:2});
   assert.equal((await rpc('replace_disabled',{id:current.id,expected:c.generation,reason:'Source correction reviewed',actor:'test-owner',snapshot:replacement})).ok,true);
   const old=await rpc('answer',{visitor,challengeId:replacement.id,choice:replacement.correctToken});
   assert.equal(old.snapshot.id,current.id);assert.equal(old.active,false);assert.equal(old.attempt.correct,false);
   const fresh=await rpc('get',{visitor:'c'.repeat(64)});assert.equal(fresh.snapshot.id,replacement.id);
   assert.equal((await rpc('answer',{visitor:'c'.repeat(64),challengeId:current.id,choice:current.snapshot.correctToken})).stale,true);
  });
  await t.test('anonymous/authenticated roles cannot read answers, results or execute service RPC',async()=>{
   for(const role of ['anon','authenticated']) {
    await db.exec(`set role ${role}`);
    try {await assert.rejects(db.query('select * from games.challenges'),/permission denied/);await assert.rejects(rpc('context',{}),/permission denied/);}
    finally {await db.exec('reset role');}
   }
  });
  await t.test('100 consecutive days publish to PostgreSQL and retries preserve every snapshot',async()=>{
   for(let i=7;i<100;i++)await ensureSchedule(rpc,data,{day:addDays(day,i),key,days:1});
   const before=await rpc('context',{});
   assert.equal(new Set(before.history.filter(h=>h.active).map(h=>h.day)).size,100);
   for(let i=0;i<100;i++)assert.equal((await ensureSchedule(rpc,data,{day:addDays(day,i),key,days:1})).published,0);
   const after=await rpc('context',{});assert.deepEqual(after.history,before.history);
   await writeFile('docs/phase-4-evidence/database-simulation.json',JSON.stringify({consecutiveDays:100,retryRuns:100,activeDailyChallenges:100,duplicatePublications:0,immutableHistory:true,withdrawnVersionsPreserved:true,anonymousAccess:'DENIED'},null,2)+'\n');
  });
  await t.test('local snapshot recovery preserves results; bounded attempt storage is measured',async()=>{
   const snapshot=await db.dumpDataDir('gzip'),restored=new PGlite({loadDataDir:snapshot,extensions:{pgcrypto}});
   try {
    assert.deepEqual((await restored.query('select * from games.attempts order by visitor_hash')).rows,(await db.query('select * from games.attempts order by visitor_hash')).rows);
    assert.equal((await restored.query('select count(*)::int n from games.challenges')).rows[0].n,101);
   } finally {await restored.close();}
   const active=(await db.query('select id,snapshot from games.challenges where day=$1 and active',[day])).rows[0];
   const size=async()=>Number((await db.query("select pg_total_relation_size('games.attempts') n")).rows[0].n);
   const before=await size();
   await db.query(`insert into games.attempts(day,visitor_hash,challenge_id,choice,correct)
     select $1,repeat(md5('synthetic-sizing-'||n::text),2),$2,$3,false from generate_series(1,1000) n`,[day,active.id,active.snapshot.options[0].token]);
   const after=await size();
   await writeFile('docs/phase-4-evidence/storage-estimate.json',JSON.stringify({environment:'Local PGlite PostgreSQL; synthetic attempts only',sampleAttempts:1000,tableAndIndexBytesBefore:before,tableAndIndexBytesAfter:after,incrementBytesPerAttempt:(after-before)/1000,retentionDays:30,realHostedCostVerified:false,snapshotRestore:'PASS: 101 immutable challenge revisions and original attempts'},null,2)+'\n');
  });
 } finally {await db.close();}
});
