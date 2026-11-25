import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seasonYears,timestamp,normaliseMatch,freshAt,playerGaps,challengeCandidate,reviewGaps } from '../../scripts/football/domain.mjs';
import { requestWithBudget } from '../../scripts/football/ingestion.mjs';
const now='2026-11-25T00:00:00Z';
const evidence={verification:'verified',licenceState:'permitted',commercialDisplay:true,retainData:true,method:'ISOLATED TEST EVIDENCE ONLY',references:['local:test']};
const player=(i=1)=>({id:`TEST-${i}`,identity:{fullName:`TEST Person ${i}`,aliases:[],evidence},
  nationality:{name:'TEST Nation',basis:'sporting',evidence},position:{code:'MF',primary:true,evidence},
  career:{clubId:'TEST Club',membership:'senior',startYear:2000,endYear:2005,current:false,evidence},
  statistics:{clubId:'TEST Club',scope:'league',startYear:2000,endYear:2005,appearances:100+i,goals:i,complete:true,evidence}});
const raw=()=>({match_id:1,season:{season_id:1},league:{league_id:1},home_team:{team_id:1},away_team:{team_id:2},
  match_date:'2026-11-24T20:00:00+00:00',status:'complete',score:{home:0,away:1}});

test('historical seasons, century boundaries and calendar-year seasons retain explicit bounds',()=>{
  for(const v of ['1999/00','19992000','1999-2000']) assert.deepEqual(seasonYears(v),{start:1999,end:2000});
  assert.deepEqual(seasonYears('1940'),{start:1940,end:1940});
  assert.deepEqual(seasonYears('2026/27'),{start:2026,end:2027});
  for(const v of ['2026/25','1900/99','not a season','1799','2201','2026/31']) assert.throws(()=>seasonYears(v));
});
test('timestamps preserve UTC instants, reject timezone guesses and invalid dates',()=>{
  assert.equal(timestamp('2026-11-25T06:00:00+10:00'),'2026-11-24T20:00:00.000Z');
  for(const v of ['2026-11-24T20:00:00','2026-02-30T00:00:00Z','invalid']) assert.throws(()=>timestamp(v));
  assert.equal(new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Brisbane',hour:'numeric',hour12:false}).format(new Date(timestamp('2026-11-24T20:00:00Z'))),'06');
});
test('normaliser never invents score scope, zero goals, IDs, or exact kickoff times',()=>{
  assert.equal(normaliseMatch(raw()).homeGoals,0);
  assert.equal(normaliseMatch(raw()).scoreScope,'as_reported');
  assert.equal(normaliseMatch({...raw(),status:'postponed',score:null,match_date:null}).homeGoals,null);
  assert.equal(normaliseMatch({...raw(),match_date:'2026-11-24'}).kickoffPrecision,'date_only');
  for(const changed of [{status:'future_provider_status'},{score:{home:2}},{score:{home:-1,away:0}},{home_team:{}},{match_id:0},{score:null}]) assert.throws(()=>normaliseMatch({...raw(),...changed}));
});
test('freshness distinguishes missing/stale/future observations from recent success',()=>{
  assert.equal(freshAt('2026-11-24T23:59:00Z',now,120000),true);
  for(const date of ['invalid','2026-11-20T00:00:00Z','2026-11-26T00:00:00Z']) assert.equal(freshAt(date,now,120000),false);
});
test('game gate requires field-level verified rights, definitions and complete period statistics',()=>{
  assert.deepEqual(playerGaps(player(),now),[]);
  for(const [field,change] of [['identity',{evidence:{...evidence,verification:'observed'}}],['position',{evidence:{...evidence,verification:'synthetic'}}],
    ['career',{evidence:{...evidence,commercialDisplay:false}}],['statistics',{scope:'unknown'}],['nationality',{basis:'citizenship'}],
    ['statistics',{appearances:null}],['statistics',{endYear:2004}],['statistics',{evidence:{...evidence,expiresAt:'2020-01-01'}}]]) {
    const p=player();p[field]={...p[field],...change};assert.ok(playerGaps(p,now).length>0);
  }
  const active=player();active.career.current=true;active.career.endYear=null;
  assert.ok(playerGaps(active,now).length>0);active.statistics.asOf='2026-11-24';assert.deepEqual(playerGaps(active,now),[]);
});
test('challenge has three distinct believable names and one correct answer; blocks repeated/ambiguous aliases',()=>{
  const candidates=[player(1),player(2),player(3)];const policy={now,day:'2026-11-25'};
  const challenge=challengeCandidate(candidates,'TEST-1',policy);
  assert.equal(challenge.options.length,3);assert.equal(challenge.options.filter(p=>p.id===challenge.correctId).length,1);
  assert.equal(challenge.clues.scope,'league');
  assert.throws(()=>challengeCandidate(candidates,'TEST-1',{...policy,usedIds:['TEST-1']}),/repeated/);
  assert.throws(()=>challengeCandidate([...candidates,player(1)],'TEST-1',policy),/Duplicate/);
  const ambiguous=player(4);ambiguous.statistics={...player(1).statistics};
  assert.throws(()=>challengeCandidate([...candidates,ambiguous],'TEST-1',policy),/Ambiguous/);
  candidates[1].identity.aliases=['  TEST  Person 1 '];
  assert.throws(()=>challengeCandidate(candidates,'TEST-1',policy),/Insufficient/);
});
test('review gate reconciles own goals without counting shootouts and suppresses unverified standings',()=>{
  const event={kind:'own_goal',state:'confirmed',period:'second_half',minute:91,playerId:'TEST player',creditedClubId:'home',evidence};
  const match={status:'finished',evidence,seasonId:'TEST season',competition:'TEST cup',opposition:'TEST opponent',homeId:'home',awayId:'away',finishedAt:'2026-11-24T22:00:00Z',
    result:{scope:'after_extra_time',home:1,away:0,evidence},coverage:{events:'complete',lineups:'complete',statistics:'complete'},
    events:[event],lineups:Array.from({length:22},(_,i)=>({playerId:`TEST-${i}`,clubId:i<11?'home':'away',role:'starter',confirmed:true,evidence})),
    statistics:[{metric:'shots',value:1,evidence}]};
  assert.deepEqual(reviewGaps(match,now),{gaps:[],coreReady:true,standingsReady:false});
  match.events.push({...event,kind:'penalty_goal',period:'shootout'});
  assert.equal(reviewGaps(match,now).coreReady,true);
  match.events[0].state='overturned';assert.ok(reviewGaps(match,now).gaps.includes('events:score-mismatch'));
  match.events[0].state='confirmed';match.coverage.events='partial';assert.equal(reviewGaps(match,now).coreReady,false);
  match.coverage.events='complete';match.result.scope='as_reported';assert.equal(reviewGaps(match,now).coreReady,false);
  match.standings={basis:'official',complete:true,evidence,seasonId:'TEST season',asOf:'2026-11-24T23:00:00Z'};assert.equal(reviewGaps(match,now).standingsReady,true);
  match.standings.asOf='2026-11-27T20:00:00Z';assert.equal(reviewGaps(match,now).standingsReady,false);
  match.standings.asOf='2026-11-24T20:00:00Z';assert.equal(reviewGaps(match,now).standingsReady,false);
});
test('ingestion is disabled by default and cannot send without an explicit budget reservation',async()=>{
  let calls=0;const request=async()=>{calls++;return {status:200,data:{}};};
  assert.equal((await requestWithBudget({request})).status,'disabled');
  assert.equal((await requestWithBudget({enabled:true,reserve:async()=>false,request})).status,'quota_blocked');assert.equal(calls,0);
});
test('bounded retries count every request and stop on authentication/quota failures',async()=>{
  let reservations=0,calls=0;const waits=[];
  const run=await requestWithBudget({enabled:true,reserve:async()=>{reservations++;return true;},request:async()=>{calls++;return {status:calls<3?503:200,data:{ok:true}};},sleep:async ms=>waits.push(ms)});
  assert.deepEqual([run.status,reservations,calls],['received',3,3]);assert.deepEqual(waits,[1000,2000]);
  for(const status of [401,403,404]) assert.equal((await requestWithBudget({enabled:true,reserve:async()=>true,request:async()=>({status})})).attempts,1);
  for(const response of [{status:429},{status:429,retryAfter:'3600'},{status:429,retryAfter:'1',quotaExhausted:true}]) {
    assert.equal((await requestWithBudget({enabled:true,reserve:async()=>true,request:async()=>response})).status,'rate_limited');
  }
  assert.equal((await requestWithBudget({enabled:true,reserve:async()=>true,request:async()=>{throw Error('SECRET MUST NOT LOG');},sleep:async()=>{}})).status,'retry_exhausted');
});
test('Retry-After is honoured and retries cannot exceed their request allocation',async()=>{
  let quota=1;const waits=[];
  const out=await requestWithBudget({enabled:true,reserve:async()=>quota-->0,request:async()=>({status:429,retryAfter:'2'}),sleep:async n=>waits.push(n)});
  assert.equal(out.status,'quota_blocked');assert.equal(out.attempts,1);assert.deepEqual(waits,[2000]);
});
