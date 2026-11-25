import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadRealPlayers,validateRealPlayers,gamePlayer,generateExamples,importRealPlayers } from '../../scripts/football/phase3b/real-players.mjs';
import { playerGaps } from '../../scripts/football/domain.mjs';
import { seedWikidata,stableId } from '../../scripts/football/seed.mjs';
import { localDatabase } from '../helpers/local-database.mjs';

const dataset=await loadRealPlayers();
const checked=JSON.parse(await readFile('data/football/real/source-checks.json','utf8'));
test('104 unique completed Leeds careers have licensed evidence for every game field',()=>{
  assert.equal(dataset.playerCount,104);
  assert.equal(new Set(dataset.players.map(p=>p.wikipediaPageId)).size,104);
  for(const p of dataset.players) {
    assert.deepEqual(playerGaps(gamePlayer(p),dataset.createdAt),[]);
    assert.equal(p.current,false);
    assert.equal(p.statisticsScope,'league');
    assert.equal(p.verificationLevel,'source-checked');
    assert.equal(p.sourceReferences[0].url,checked.players.find(s=>s.id===p.id).source.url);
    assert.ok(p.sourceReferences.every(s=>s.url.startsWith('https://')));
    assert.ok(!/synthetic/i.test(p.fullName));
  }
});
test('mismatching totals, identity, displayed years, uncertain dates and missing statistics fail closed',()=>{
  for(const mutate of [p=>p.leagueGoals++,p=>p.leedsSpells[0].goals=null,p=>p.fullName='Wrong Player',
    p=>p.displayName='Wrong Player',p=>p.yearsAtLeeds='1920–present',p=>p.current=true,
    p=>p.statisticsScope='all_competitions',p=>p.commercialUsage.permitted=false]) {
    const altered=structuredClone(dataset);mutate(altered.players[0]);
    assert.throws(()=>validateRealPlayers(altered,checked));
  }
  for(const mutate of [c=>c.qualifiers.P1350[0].datavalue.value.amount='999',
    c=>c.qualifiers.P580[0].datavalue.value.precision=8,c=>c.rank='deprecated']) {
    const altered=structuredClone(checked);altered.players[0].wikidata.claims.forEach(mutate);
    assert.throws(()=>validateRealPlayers(dataset,altered),/does not agree/);
  }
});
test('all candidate exclusions are separate and cannot enter the playable release',async()=>{
  const excluded=JSON.parse(await readFile('data/football/real/excluded.json','utf8'));
  assert.equal(excluded.playable,false);assert.equal(excluded.records.length,99);
  for(const p of excluded.records) {
    assert.ok(p.reasons.length);assert.ok(!dataset.players.some(x=>x.id===p.id));
  }
  for(const name of ['Tony Yeboah','Gary Kelly','Peter Lorimer'])assert.ok(excluded.records.some(p=>p.name===name));
});
test('ten reproducible examples have three distinct plausible options and exactly one matching answer',()=>{
  const examples=generateExamples(dataset);
  assert.deepEqual(examples,generateExamples(dataset));assert.equal(new Set(examples.map(e=>e.correctId)).size,10);
  assert.deepEqual(new Set(examples.map(e=>e.difficulty)),new Set(['easy','medium','hard']));
  for(const e of examples) {
    assert.equal(e.options.length,3);assert.equal(new Set(e.options.map(o=>o.name)).size,3);
    assert.equal(e.options.filter(o=>o.id===e.correctId).length,1);
    const answer=dataset.players.find(p=>p.id===e.correctId);
    const matches=dataset.players.filter(p=>p.primaryPosition.code===e.clues.position && p.nationality===e.clues.nationality
      && p.yearsAtLeeds===e.clues.yearsText && p.leagueAppearances===e.clues.appearances && p.leagueGoals===e.clues.goals);
    assert.deepEqual(matches.map(p=>p.id),[answer.id]);
    for(const option of e.options) {
      const p=dataset.players.find(p=>p.id===option.id);
      assert.equal(p.primaryPosition.code,answer.primaryPosition.code);
      assert.ok(Math.abs(p.leedsSpells[0].startYear-answer.leedsSpells[0].startYear)<=(e.difficulty==='hard'?5:e.difficulty==='medium'?15:30));
    }
  }
  const multiple=dataset.players.filter(p=>p.leedsSpells.length>1);
  assert.ok(multiple.length>0);assert.ok(multiple.every(p=>p.yearsAtLeeds.includes('; ')));
});
test('real import is local only, repeatable, private and preserves existing Phase 3 observations',async t=>{
  await assert.rejects(importRealPlayers({},dataset),/local PGlite/);
  const db=await localDatabase(14);
  const one=async sql=>(await db.query(sql)).rows[0];
  try {
    await seedWikidata(db);
    const before=(await db.query(`select id,payload_hash,verification from football.observations order by id`)).rows;
    const oldIds=(await db.query('select id from football.players')).rows.map(p=>p.id);
    const oldStats=(await db.query(`select s.* from football.player_statistics s join football.observations o on o.id=s.observation_id where o.source_id='wikidata' order by s.id`)).rows;
    await importRealPlayers(db,dataset);
    await t.test('existing identities merge and prior unknown-scope evidence is retained',async()=>{
      const expected=new Set([...oldIds,...dataset.players.map(p=>stableId('wikidata:'+p.id))]).size;
      assert.equal((await one('select count(*)::int n from football.players')).n,expected);
      assert.deepEqual((await db.query(`select id,payload_hash,verification from football.observations where id=any($1::uuid[]) order by id`,[before.map(o=>o.id)])).rows,before);
      assert.deepEqual((await db.query(`select s.* from football.player_statistics s join football.observations o on o.id=s.observation_id where o.source_id='wikidata' order by s.id`)).rows,oldStats);
      assert.equal((await one(`select count(*)::int n from football.player_statistics s join football.observations o on o.id=s.observation_id where o.source_id='wikipedia' and o.verification='verified' and s.scope='league' and s.is_complete`)).n,104);
    });
    await t.test('reimport does not duplicate facts or observations',async()=>{
      const counts=async()=>one(`select (select count(*) from football.players) p,(select count(*) from football.club_careers) c,(select count(*) from football.player_statistics) s,(select count(*) from football.observations) o`);
      const first=await counts();await importRealPlayers(db,dataset);assert.deepEqual(await counts(),first);
      assert.equal((await one(`select count(*)::int n from football.observations where verification='synthetic'`)).n,0);
    });
    await t.test('existing anonymous and authenticated restrictions remain intact',async()=>{
      for(const role of ['anon','authenticated']) {
        await db.exec(`set role ${role}`);
        try {await assert.rejects(db.query('select * from football.players'),/permission denied/);}
        finally {await db.exec('reset role');}
      }
    });
  } finally {await db.close();}
});
