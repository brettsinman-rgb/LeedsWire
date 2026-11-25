import { createHmac } from 'node:crypto';
import { loadRealPlayers,gamePlayer } from '../football/phase3b/real-players.mjs';
import { playerGaps } from '../football/domain.mjs';
import { addDays,dayNumber } from '../../src/lib/game/domain.mjs';

export const ROTATION_DAYS=90;
const rank=(key,value)=>createHmac('sha256',key).update(value).digest('hex');
const signature=p=>JSON.stringify([p.primaryPosition.code,p.nationality,p.yearsAtLeeds,p.leagueAppearances,p.leagueGoals]);
let catalogue;
export async function verifiedCatalogue() {
  // The approved database export is pinned and validated before scheduling; never sent to a client.
  catalogue ??= loadRealPlayers().catch(error=>{catalogue=undefined;throw error;});
  return catalogue;
}
export function eligiblePlayers(dataset) {
  return dataset.players.filter(p=>{
    try {return p.verificationStatus==='verified' && p.verificationLevel==='source-checked' && !p.current
      && p.statisticsScope==='league' && playerGaps(gamePlayer(p),dataset.createdAt).length===0;}
    catch {return false;}
  });
}
export function makeChallenge(dataset,history,{day,epoch,key,version=1}) {
  if(!key || key.length<16)throw Error('Scheduling key unavailable');
  const number=dayNumber(day,epoch);if(number<1)throw Error('Day precedes game launch');
  const difficulty=['easy','medium','hard'][(number-1)%3];
  const pool=eligiblePlayers(dataset),counts=new Map();
  pool.forEach(p=>counts.set(signature(p),(counts.get(signature(p))||0)+1));
  const recent=new Set(history.filter(h=>h.day>=addDays(day,-ROTATION_DAYS)).map(h=>h.snapshot.player.id));
  const used=new Set(history.map(h=>h.snapshot.player.id));
  // Prefer suitable appearance bands, then use a secret-keyed daily order. Public
  // source facts and source code alone must not forecast the official answer.
  const preference=p=>difficulty==='easy'?(p.leagueAppearances>=250 && p.leedsSpells[0].startYear>=1950?0:1)
    :difficulty==='hard'?(p.leagueAppearances<=140?0:1):(p.leagueAppearances>=80&&p.leagueAppearances<=250?0:1);
  const candidates=pool.filter(p=>!recent.has(p.id) && counts.get(signature(p))===1)
    .sort((a,b)=>Number(used.has(a.id))-Number(used.has(b.id)) || preference(a)-preference(b) || rank(key,day+a.id).localeCompare(rank(key,day+b.id)));
  for(const player of candidates) {
    const start=player.leedsSpells[0].startYear;
    // Same broad role is required. Prefer matching nationality and nearby era; hard prioritises both.
    const score=p=>Math.abs(p.leedsSpells[0].startYear-start)+(p.nationality===player.nationality?-30:0)
      +(p.primaryPosition.label===player.primaryPosition.label?-10:0);
    const wrong=pool.filter(p=>p.id!==player.id && p.primaryPosition.code===player.primaryPosition.code
      && p.displayName!==player.displayName && p.fullName!==player.fullName)
      .sort((a,b)=>score(a)-score(b) || rank(key,day+a.id).localeCompare(rank(key,day+b.id))).slice(0,2);
    if(wrong.length!==2 || new Set([player,...wrong].map(p=>p.displayName)).size!==3)continue;
    const seed=`${day}:${version}:${dataset.sourceSnapshotSha256}`;
    const options=[player,...wrong].map(p=>({token:rank(key,seed+':option:'+p.id).slice(0,24),name:p.displayName,id:p.id}))
      .sort((a,b)=>rank(key,seed+':order:'+a.id).localeCompare(rank(key,seed+':order:'+b.id)));
    // An unkeyed hash could be enumerated against the public 104-player catalogue.
    const id=rank(key,seed+':challenge:'+player.id).slice(0,32);
    return {id,day,version,number,difficulty,sourceHash:dataset.sourceSnapshotSha256,
      clues:{nationality:player.nationality,position:player.primaryPosition.label,years:player.yearsAtLeeds,appearances:player.leagueAppearances,goals:player.leagueGoals},
      options:options.map(({token,name})=>({token,name})),correctToken:options.find(o=>o.id===player.id).token,player,
      // A derived, verified fact, without adding unsourced biographical claims.
      fact:player.leedsSpells.length>1?`These league totals span ${player.leedsSpells.length} recorded Leeds spells, including loan spells where listed.`:
        player.fullName!==player.displayName?`His full recorded name is ${player.fullName}.`:null};
  }
  throw Error('No unambiguous player satisfies the 90-day rotation');
}

export function question(snapshot) {
  // Explicit allowlist: no answer, player ID, provenance, fact, hash or future schedule.
  return {id:snapshot.id,day:snapshot.day,number:snapshot.number,difficulty:snapshot.difficulty,clues:snapshot.clues,options:snapshot.options};
}
export function reveal(snapshot,attempt,withdrawn=false) {
  return {...question(snapshot),selected:attempt.choice,correct:attempt.correct,withdrawn,answer:snapshot.player.displayName,
    correctToken:snapshot.correctToken,fact:snapshot.fact,sources:snapshot.player.sourceReferences,attribution:snapshot.player.attribution};
}

export async function ensureSchedule(rpc,dataset,{day,key,days=7}) {
  const init=await rpc('init',{epoch:day,sourceHash:dataset.sourceSnapshotSha256,eligible:eligiblePlayers(dataset).length,excluded:99});
  if(init.sourceHash!==dataset.sourceSnapshotSha256)throw Error('Catalogue version differs from scheduled source');
  let published=0;
  try {
    for(let i=0;i<days;i++) {
      const target=addDays(day,i);let done=false;
      for(let retry=0;retry<4 && !done;retry++) {
        const context=await rpc('context',{});
        // A disabled day stays disabled until an explicit reviewed replacement.
        if(context.history.some(h=>h.day===target)) {done=true;break;}
        const snapshot=makeChallenge(dataset,context.history,{day:target,epoch:context.epoch,key});
        const result=await rpc('publish',{snapshot,expected:context.generation,reason:'Automatic schedule'});
        if(result.ok){published++;done=true;}
      }
      if(!done)throw Error('Concurrent scheduling; retry next run');
    }
    await rpc('status',{error:null});return {published,through:addDays(day,days-1)};
  } catch(error) {
    await rpc('status',{error:'Schedule incomplete. Existing challenges retained; next run retries.'}).catch(()=>{});
    throw error;
  }
}
