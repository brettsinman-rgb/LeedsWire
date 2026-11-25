import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { localDatabase } from '../helpers/local-database.mjs';
import { seedWikidata,seedSynthetic,seedSyntheticMatch,stableId } from '../../scripts/football/seed.mjs';
import { applyFixture,observation } from '../../scripts/football/ingestion.mjs';

test('isolated PostgreSQL foundation, permissions, imports and corrections',async t=>{
  const db=await localDatabase(12);
  const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
  const publicState=async()=>JSON.stringify((await db.query(`select c.relname,c.relacl,c.relrowsecurity,c.relkind from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' order by c.relname`)).rows);
  const before=await publicState();
  try {
    for(const file of ['013_football_foundation.sql','014_football_ingestion.sql']) await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
    await t.test('additive migrations preserve all existing public objects and grants',async()=>{assert.equal(await publicState(),before);});
    const sample=await seedSynthetic(db);await seedWikidata(db);
    const base={externalId:'test-match',seasonExternalId:'1',competitionExternalId:'1',homeExternalId:'1',awayExternalId:'2',
      kickoffAt:'2026-11-24T20:00:00Z',kickoffPrecision:'exact',status:'scheduled',homeGoals:null,awayGoals:null,scoreScope:'regular_time'};
    const evidence={source:'synthetic',licence:'synthetic-test',fetchedAt:'2026-11-24T18:00:00Z',verification:'synthetic'};
    let fixture;
    await t.test('120 real observations and 120 synthetic players stay separately labelled and reimport is idempotent',async()=>{
      assert.deepEqual((await db.query(`select o.verification,count(*)::int n from football.players p join football.observations o on p.observation_id=o.id group by 1 order by 1`)).rows,[{verification:'disputed',n:1},{verification:'observed',n:119},{verification:'synthetic',n:120}]);
      assert.equal((await one(`select count(*)::int n from football.club_careers where player_id=$1`,[stableId('wikidata:Q5549290')])).n,0);
      const counts=JSON.stringify((await db.query(`select (select count(*) from football.players) p,(select count(*) from football.club_careers) c,(select count(*) from football.player_statistics) s,(select count(*) from football.observations) o`)).rows);
      await seedSynthetic(db);await seedWikidata(db);
      assert.equal(JSON.stringify((await db.query(`select (select count(*) from football.players) p,(select count(*) from football.club_careers) c,(select count(*) from football.player_statistics) s,(select count(*) from football.observations) o`)).rows),counts);
      assert.equal((await one(`select count(*)::int n from football.clubs where supported`)).n,1);
      assert.equal((await one(`select count(*)::int n from football.observations where verification='verified'`)).n,0);
      assert.equal((await one(`select count(*)::int n from football.player_statistics s join football.observations o on o.id=s.observation_id where o.source_id='wikidata' and (s.scope<>'unknown' or s.is_complete)`)).n,0);
    });
    await t.test('all 28 tables and all functions deny anonymous/authenticated access; no public RPC added',async()=>{
      const tables=(await db.query(`select tablename from pg_tables where schemaname='football'`)).rows;
      assert.equal(tables.length,28);
      for(const role of ['anon','authenticated']) {
        for(const {tablename} of tables) for(const access of ['SELECT','INSERT','UPDATE','DELETE']) assert.equal((await one('select has_table_privilege($1,$2,$3) ok',[role,`football.${tablename}`,access])).ok,false);
        const functions=(await db.query(`select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='football'`)).rows;
        for(const f of functions) assert.equal((await one('select has_function_privilege($1,$2,$3) ok',[role,f.oid,'EXECUTE'])).ok,false);
        await db.exec(`set role ${role}`);
        try { await assert.rejects(db.query('select * from football.players'),/permission denied/); }
        finally { await db.exec('reset role'); }
      }
      assert.equal((await one(`select count(*)::int n from pg_tables t join pg_class c on c.relname=t.tablename join pg_namespace n on n.oid=c.relnamespace and n.nspname=t.schemaname where t.schemaname='football' and not c.relrowsecurity`)).n,0);
      await db.exec('set role service_role');
      try { assert.equal((await one('select count(*)::int n from football.players')).n,240);await assert.rejects(db.query('delete from football.correction_history'),/permission denied/); }
      finally { await db.exec('reset role'); }
    });
    await t.test('unverified/expired retention, wrong dataset and synthetic promotion are rejected',async()=>{
      await assert.rejects(observation(db,{source:'footballdata-io',licence:'footballdata-unverified',dataset:'players',key:'1',payload:{},fetchedAt:evidence.fetchedAt}),/permission/);
      await assert.rejects(db.query(`update football.observations set verification='verified',verification_method='test',reference_urls=array['local:test'] where id=$1`,[sample.obs]),/Synthetic/);
      await db.exec(`insert into football.licences(id,source_id,dataset_scope,state,retain_data,terms_url,evidence_url,reviewed_at,expires_at)
        values('expired','wikidata','players','permitted',true,'local:test','local:test',now(),now()-interval '1 day'),
        ('catalogue-only','wikidata','catalogue','permitted',true,'local:test','local:test',now(),null)`);
      for(const licence of ['expired','catalogue-only']) await assert.rejects(observation(db,{source:'wikidata',licence,dataset:'players',key:'not-imported',payload:{},fetchedAt:evidence.fetchedAt}),/permission/);
      await assert.rejects(observation(db,{source:'wikidata',licence:'wikidata-cc0',dataset:'players',key:'not-verified',payload:{},fetchedAt:evidence.fetchedAt,verification:'verified'}),/check constraint/);
    });
    await t.test('names can collide; source IDs and per-player aliases cannot duplicate',async()=>{
      await db.query(`insert into football.players(id,full_name,observation_id) values($1,'SYNTHETIC Player 001',$2)`,[stableId('collision'),sample.obs]);
      await assert.rejects(db.query(`insert into football.external_ids(source_id,entity_kind,external_id,player_id) values('synthetic','player','1',$1)`,[stableId('collision')]),/duplicate/);
      await db.query(`insert into football.player_aliases(player_id,alias,kind,observation_id) values($1,'Test Alias','display',$2)`,[sample.players[0],sample.obs]);
      await assert.rejects(db.query(`insert into football.player_aliases(player_id,alias,kind,observation_id) values($1,'TEST ALIAS','display',$2)`,[sample.players[0],sample.obs]),/duplicate/);
      await db.query(`insert into football.player_aliases(player_id,alias,kind,observation_id) values($1,'TEST ALIAS','display',$2)`,[sample.players[1],sample.obs]);
    });
    await t.test('statistics distinguish league/all-competition/unknown scopes and reject negatives and mismatched seasons',async()=>{
      assert.equal((await one(`select count(*)::int n from football.player_statistics where player_id=$1`,[sample.players[0]])).n,2);
      await assert.rejects(db.query(`update football.player_statistics set goals=-1 where player_id=$1`,[sample.players[0]]),/check constraint/);
      await assert.rejects(db.query(`update football.player_statistics set season_id=$1 where scope='all_competitions'`,[sample.season]));
      await assert.rejects(db.query(`update football.player_statistics set season_id=$1 where scope='league'`,[sample.season]),/must agree/);
      await db.query(`insert into football.player_statistics(player_id,club_id,scope,appearances,goals,observation_id) values($1,$2,'unknown',null,0,$3)`,[sample.players[0],sample.home,sample.obs]);
      const row=await one(`select appearances,goals from football.player_statistics where player_id=$1 and scope='unknown'`,[sample.players[0]]);assert.deepEqual(row,{appearances:null,goals:0});
    });
    await t.test('historical career/season ranges and a single primary position are enforced',async()=>{
      await assert.rejects(db.query(`update football.club_careers set end_year=start_year-1 where player_id=$1`,[sample.players[0]]),/check constraint/);
      await assert.rejects(db.query(`update football.seasons set end_year=2025 where id=$1`,[sample.season]),/check constraint/);
      await assert.rejects(db.query(`insert into football.player_positions values($1,'GK',true,$2)`,[sample.players[0],sample.obs]),/duplicate/);
    });
    await t.test('fixture upsert is idempotent; rescheduling changes time without changing identity',async()=>{
      fixture=(await applyFixture(db,base,evidence)).id;
      assert.equal((await applyFixture(db,base,evidence)).status,'unchanged');
      assert.equal((await applyFixture(db,Object.fromEntries(Object.entries(base).reverse()),evidence)).status,'unchanged');
      const changed={...base,status:'postponed',kickoffAt:null,kickoffPrecision:'unknown'};
      assert.equal((await applyFixture(db,changed,{...evidence,fetchedAt:'2026-11-24T19:00:00Z'})).id,fixture);
      assert.equal(new Date((await one('select kickoff_at from football.fixtures where id=$1',[fixture])).kickoff_at).toISOString(),'2026-11-24T20:00:00.000Z');
      const result=await applyFixture(db,{...base,kickoffAt:'2026-11-25T20:00:00Z'},{...evidence,fetchedAt:'2026-11-24T20:00:00Z'});
      assert.equal(result.id,fixture);assert.equal(result.status,'corrected');
      assert.equal((await one(`select count(*)::int n from football.correction_history where table_name='fixtures'`)).n,2);
    });
    await t.test('stale/conflicting identity and absent mappings cannot overwrite last known good',async()=>{
      assert.equal((await applyFixture(db,base,evidence)).status,'stale');
      await assert.rejects(applyFixture(db,{...base,homeExternalId:'2',awayExternalId:'1'},{...evidence,fetchedAt:'2026-11-25T21:00:00Z'}),/identity conflict/);
      await assert.rejects(applyFixture(db,{...base,homeExternalId:'999'},evidence),/Unmapped club/);
      await assert.rejects(applyFixture(db,{...base,status:'live'}, {...evidence,fetchedAt:'2026-11-24T20:00:00Z'}),/same source revision/);
      assert.equal((await one('select count(*)::int n from football.fixtures')).n,1);
    });
    await t.test('cup rematches use separate provider identities; final ET and shootout scores remain separate',async()=>{
      const cup={...base,externalId:'cup-match',status:'finished',homeGoals:2,awayGoals:2,scoreScope:'after_extra_time',regulationHome:1,regulationAway:1,shootoutHome:5,shootoutAway:4};
      const id=(await applyFixture(db,cup,evidence)).id;
      const score=await one(`select home_goals,away_goals,regulation_home,shootout_home from football.results where fixture_id=$1`,[id]);
      assert.deepEqual(score,{home_goals:2,away_goals:2,regulation_home:1,shootout_home:5});
      await assert.rejects(applyFixture(db,{...cup,homeGoals:3},{...evidence,fetchedAt:'2026-11-24T19:00:00Z'}),/check constraint/);
      assert.equal((await one('select home_goals from football.results where fixture_id=$1',[id])).home_goals,2);
      await assert.rejects(applyFixture(db,{...cup,status:'scheduled'},{...evidence,fetchedAt:'2026-11-24T19:00:00Z'}),/Finality reversal/);
      await applyFixture(db,{...cup,shootoutHome:6,shootoutAway:5},{...evidence,fetchedAt:'2026-11-24T20:00:00Z'});
      assert.equal((await one(`select count(*)::int n from football.correction_history where table_name='results'`)).n,1);
      await applyFixture(db,{...base,externalId:'replay'},evidence);
      assert.equal((await one('select count(*)::int n from football.fixtures')).n,3);
    });
    await t.test('a second provider cannot silently duplicate an existing fixture or take over its result',async()=>{
      await db.exec(`insert into football.sources(id,name,homepage,kind) values('synthetic-secondary','SYNTHETIC SECONDARY','local:test','synthetic');
        insert into football.licences(id,source_id,dataset_scope,state,retain_data,terms_url,evidence_url,reviewed_at)
        values('secondary-test','synthetic-secondary','all','test_only',true,'local:test','local:test',now())`);
      for(const [kind,external,id] of [['club','1',sample.home],['club','2',sample.away],['competition','1',sample.competition],['season','1',sample.season]]) {
        await db.query(`insert into football.external_ids(source_id,entity_kind,external_id,${kind}_id) values('synthetic-secondary',$1,$2,$3)`,[kind,external,id]);
      }
      const second={...evidence,source:'synthetic-secondary',licence:'secondary-test'};
      await assert.rejects(applyFixture(db,base,second),/cross-provider duplicate/);
      await db.query(`insert into football.external_ids(source_id,entity_kind,external_id,fixture_id) values('synthetic-secondary','fixture',$1,$2)`,[base.externalId,fixture]);
      await assert.rejects(applyFixture(db,base,second),/Cross-provider correction/);
      assert.equal((await one('select count(*)::int n from football.fixtures')).n,3);
    });
    await t.test('events, lineups and stats reject nonparticipants and duplicate players',async()=>{
      await assert.rejects(db.query(`insert into football.lineups values($1,$2,$3,'starter','MF',1,90,true,$4)`,[fixture,stableId('wikidata:Q1128631'),sample.players[0],sample.obs]),/not a fixture participant/);
      await db.query(`insert into football.lineups values($1,$2,$3,'starter','MF',1,90,true,$4)`,[fixture,sample.home,sample.players[0],sample.obs]);
      await assert.rejects(db.query(`insert into football.lineups values($1,$2,$3,'starter','MF',1,90,true,$4)`,[fixture,sample.away,sample.players[0],sample.obs]),/duplicate/);
      await assert.rejects(db.query(`insert into football.match_statistics(fixture_id,club_id,metric,unit,value,observation_id) values($1,$2,'possession','percent',101,$3)`,[fixture,sample.home,sample.obs]),/check constraint/);
    });
    await t.test('requests fail closed with unknown quotas, consume atomically, retain a safety reserve and never reset automatically',async()=>{
      assert.equal((await one(`select football.reserve_request('synthetic') ok`)).ok,false);
      await db.exec(`insert into football.request_budgets(source_id,window_start,window_end,request_limit,safety_reserve) values('synthetic',now()-interval '1 day',now()+interval '1 day',3,1)`);
      assert.equal((await one(`select football.reserve_request('synthetic') ok`)).ok,false);
      await db.exec(`update football.request_budgets set free_entitlement_verified=true,evidence_url='local:test',reviewed_at=now()`);
      const reservations=await Promise.all([1,2,3,4].map(()=>one(`select football.reserve_request('synthetic') ok`)));
      assert.equal(reservations.filter(r=>r.ok).length,2);
      assert.equal((await one(`select requests_used from football.request_budgets`)).requests_used,2);
      await db.exec(`update football.request_budgets set window_end=now()-interval '1 hour',requests_used=0`);
      assert.equal((await one(`select football.reserve_request('synthetic') ok`)).ok,false);
    });
    await t.test('jobs default disabled; leases prevent duplicate work and stale workers cannot finish jobs',async()=>{
      const {id}=await one(`insert into football.ingestion_jobs(source_id,dataset,logical_key) values('synthetic','matches','fixture:1') returning id`);
      assert.equal((await one('select football.claim_job($1) token',[id])).token,null);
      await db.query('update football.ingestion_jobs set enabled=true where id=$1',[id]);
      const {token}=await one('select football.claim_job($1) token',[id]);assert.ok(token);
      assert.equal((await one('select football.claim_job($1) token',[id])).token,null);
      assert.equal((await one(`select football.finish_job($1,$2,false,'provider_unavailable',now()+interval '5 minutes') ok`,[id,stableId('wrong-token')])).ok,false);
      assert.equal((await one(`select football.finish_job($1,$2,false,'provider_unavailable',now()+interval '5 minutes') ok`,[id,token])).ok,true);
      assert.equal((await one('select consecutive_failures from football.ingestion_jobs where id=$1',[id])).consecutive_failures,1);
      assert.equal((await one('select football.claim_job($1) token',[id])).token,null);
      await db.query(`insert into football.ingestion_runs(job_id,window_key,status) values($1,'test-window','succeeded')`,[id]);
      await assert.rejects(db.query(`insert into football.ingestion_runs(job_id,window_key,status) values($1,'test-window','running')`,[id]),/duplicate/);
    });
    await t.test('synthetic full-match demonstration retains lineup/event/statistics/standings provenance and deduplicates',async()=>{
      const id=await seedSyntheticMatch(db,sample);await seedSyntheticMatch(db,sample);
      assert.equal((await one('select count(*)::int n from football.lineups where fixture_id=$1',[id])).n,24);
      assert.equal((await one('select count(*)::int n from football.match_events where fixture_id=$1',[id])).n,5);
      assert.equal((await one('select count(*)::int n from football.match_statistics where fixture_id=$1',[id])).n,2);
      assert.equal((await one(`select count(*)::int n from football.match_events e join football.observations o on o.id=e.observation_id where e.fixture_id=$1 and o.verification='synthetic'`,[id])).n,5);
      await assert.rejects(db.query(`update football.match_events set club_id=$1 where fixture_id=$2`,[stableId('wikidata:Q1128631'),id]),/not a fixture participant/);
      await assert.rejects(db.query(`update football.standings_rows set played=2`),/check constraint/);
    });
    await t.test('existing public object permissions remain unchanged after ingestion',async()=>{assert.equal(await publicState(),before);});
  } finally {await db.close();}
});
