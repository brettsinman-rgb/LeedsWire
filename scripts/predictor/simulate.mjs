// Offline 38-match season. Private SQL clock parameters; never accepted by an HTTP endpoint.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {testDatabase,helpers,visitor} from '../../tests/predictor/helpers.mjs';
import {personalStatistics} from './domain.mjs';
const out=resolve(process.argv[2]||'docs/phase-7-evidence'),db=await testDatabase(),h=helpers(db),start=Date.now()+86400000;
const history=[],rounds=[];let duplicateChecks=0,deadlineRejections=0;const season={id:'103799',label:'2026/27 · synthetic simulation',start:2026,end:2027};
try{
 for(let i=0;i<38;i++){
  const kick=new Date(start+i*7*86400000).toISOString(),before=new Date(Date.parse(kick)-3600000).toISOString(),after=new Date(Date.parse(kick)+2*3600000).toISOString();
  const home=i%2===0?{id:'193',name:'Leeds United'}:{id:String(800+i),name:`Synthetic opponent ${i+1}`},away=i%2===0?{id:String(800+i),name:`Synthetic opponent ${i+1}`}:{id:'193',name:'Leeds United'};
  const f=await h.create(980001+i,kick,{season,home,away});await db.query('update football.matchday_documents set checked_at=$2 where fixture_id=$1',[f,before]);
  const predicted=i%3===0?[2,1]:i%3===1?[3,0]:[0,1];
  for(let g=1;g<=5;g++){const scores=g===1?predicted:g===2?[2,1]:g===3?[1,1]:g===4?[3,0]:[0,2];assert.equal((await h.submit(f,before,...scores,visitor(g))).ok,true);}
  assert.equal((await h.submit(f,kick,4,0,visitor(),1)).status,409);deadlineRejections++;
  await h.finish(f,after,2,1,false);assert.ok((await h.predictions(f)).every(p=>p.points===null));
  await h.finish(f,after,2,1,true);const row=(await db.query('select p.* from football.predictions p join football.predictor_guests g on g.id=p.supporter_id where p.fixture_id=$1 and g.guest_hash=$2',[f,visitor()])).rows[0];
  const expected=i%3===0?3:i%3===1?1:0;assert.equal(row.points,expected);
  const beforeRepeat=JSON.stringify(await h.predictions(f));await h.sync(f,after);await h.sync(f,after);assert.equal(JSON.stringify(await h.predictions(f)),beforeRepeat);duplicateChecks+=2;
  const m=(await db.query('select document from football.matchday_documents where fixture_id=$1',[f])).rows[0].document;
  history.push({match:m,home:predicted[0],away:predicted[1],points:row.points,state:'scored',result:{home:2,away:1}});rounds.push({round:i+1,id:m.id,prediction:predicted,result:[2,1],points:row.points});
 }
 const stats=personalStatistics(history);assert.deepEqual(stats,{totalPredictions:38,scoredPredictions:38,exactScores:13,correctOutcomes:26,totalPoints:52,accuracy:68,currentStreak:2,bestStreak:2});
 // A corrected final result replaces the last round's point and recomputes season/streak totals.
 const last=(await db.query("select fixture_id from football.matchday_documents where external_id='980038'")).rows[0].fixture_id,at=new Date(start+37*7*86400000+3*3600000).toISOString();
 await h.finish(last,at,0,1,false);assert.ok((await h.predictions(last)).every(p=>p.points===null));await h.finish(last,at,0,1,true);await h.sync(last,at);
 history[37]={...history[37],match:(await db.query('select document from football.matchday_documents where fixture_id=$1',[last])).rows[0].document,points:0,result:{home:0,away:1}};const corrected=personalStatistics(history);assert.equal(corrected.totalPoints,51);assert.equal(corrected.currentStreak,0);assert.equal(corrected.scoredPredictions,38);
 const result={notice:'SYNTHETIC OFFLINE SIMULATION — not real Leeds results or participation.',matches:38,guests:5,serverPredictions:190,deadlineRejections,duplicateScoringChecks:duplicateChecks,unconfirmedResultsScored:0,initialStatistics:stats,correctedStatistics:corrected,rounds,publicClockOverride:false};
 const latest=history[37],fixture={match:latest.match,state:'scored',deadline:latest.match.kickoff,issue:null,result:latest.result,prediction:{home:latest.home,away:latest.away,points:latest.points,version:1,late:false,updatedAt:new Date(Date.parse(latest.match.kickoff)-3600000).toISOString()}};
 // Aggregate the actual five stored submissions; the final fixture has Leeds away.
 const counts=(await db.query('select count(*)::int total, count(*) filter (where away>home)::int win, count(*) filter (where away=home)::int draw, count(*) filter (where away<home)::int loss from football.predictions where fixture_id=$1',[last])).rows[0];assert.equal(counts.total,5);assert.equal(counts.win+counts.draw+counts.loss,counts.total);
 const presentation={mode:'demo',serverNow:at,selectedId:latest.match.id,fixtures:[fixture],history,community:{available:true,...counts},statistics:corrected};
 await mkdir(out,{recursive:true});await writeFile(resolve(out,'season-simulation.json'),JSON.stringify(result,null,2)+'\n');await writeFile(resolve(out,'season-presentation.json'),JSON.stringify(presentation,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
}finally{await db.close();}
