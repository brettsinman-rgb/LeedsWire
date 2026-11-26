import { hash } from '../football/ingestion.mjs';
import { normaliseDetails,nextCheck,summaryFor,standingsSnapshot } from './domain.mjs';
export async function persistMatch(rpc,match,{source,checkedAt,job=null,token=null,table=null}){
 if(match.status==='finished'&&(Date.parse(match.kickoff)>Date.parse(checkedAt)||Date.parse(match.finishedAt)>Date.parse(checkedAt)||Date.parse(match.finishedAt)<Date.parse(match.kickoff)))throw Error('invalid_match_chronology');
 const digest=hash({...match,sourceUpdatedAt:null});
 const saved=await rpc('store',{source,match,hash:digest,checkedAt,next:nextCheck(match,checkedAt),job,token});
 if(saved.stale||saved.quarantined)return saved;
 const summary=summaryFor(match,{confirmed:saved.confirmed,checkedAt,table,revision:saved.revision});
 await rpc('summary',{source,id:match.id,hash:digest,summary,next:match.status==='finished'&&!saved.confirmed?new Date(Date.parse(checkedAt)+5*60000).toISOString():nextCheck(match,checkedAt)});
 return {...saved,summary};
}
// One leased bounded batch, at most two detail bundles. No requests from public page reads.
export async function runMatchday({rpc,get,source='footballdata-io',now=()=>new Date().toISOString(),discover=true,clock=()=>Date.now()}){
 const claim=await rpc('claim',{source});if(!claim.token)return {status:'already_running_or_not_due',accepted:0,requests:0};
 let requests=0,accepted=0,error=null;const started=clock();
 // Leave time for one bounded provider call and the final database write before the lease expires.
 const call=async path=>{if(clock()-started>85000||requests>=10)throw Error('batch_limit');requests++;return get(path);};
 try{
  const due=await rpc('due',{source});let ids=due.map(r=>r.match.id).slice(0,2);
  const state=await rpc('admin',{source});
  let table=standingsSnapshot(state.table,now());
  const scheduleClaim=discover?await rpc('claim',{source,key:'matchday-schedule'}):{};
  // One daily schedule sweep (bounded pagination). Partial lists do not delete stored fixtures.
  if(scheduleClaim.token){
   let scope='';
   if(source==='footballdata-io'){
    const date=new Date(now()),year=date.getUTCFullYear()-(date.getUTCMonth()<6?1:0);
    const seasons=await call('/leagues/15/seasons');
    const current=seasons.seasons?.filter(s=>s.year===Number(`${year}${year+1}`));
    if(current?.length!==1)throw Error('provider_season_ambiguous');
    scope=`league_id=15&season_id=${current[0].season_id}&`;
   }
   const list=await call(`/teams/193/matches?${scope}limit=100&page=1`);
   if(!Array.isArray(list.matches))throw Error('malformed_schedule');
   const pages=list.pagination?.total_pages??1;
   if(!Number.isInteger(pages)||pages<1||pages>3)throw Error('schedule_pagination_requires_review');
   for(let page=2;page<=pages;page++){const more=await call(`/teams/193/matches?${scope}limit=100&page=${page}`);if(!Array.isArray(more.matches))throw Error('malformed_schedule');list.matches.push(...more.matches);}
   list.matches=[...new Map(list.matches.map(m=>[String(m.match_id),m])).values()];
   const known=new Set(state.matchIds??state.matches.map(r=>r.match.id));
   const unseen=list.matches.filter(raw=>!known.has(String(raw.match_id)));let discovered=0;
   for(const raw of unseen){
    if(discovered>=20||clock()-started>85000)break; // resume discovery without erasing older detailed records
    discovered++;
    const match=normaliseDetails(raw);
    const saved=await persistMatch(rpc,match,{source,checkedAt:now(),...claim,table});if(saved.quarantined)error='match_conflict';else accepted++;
   }
   const season=list.matches.find(m=>m.season?.season_id)?.season.season_id;
   if(season){try{table=standingsSnapshot(await call(`/seasons/${season}/standings`),now());if(table)await rpc('standings',{source,table,hash:hash(table)});}catch{/* Optional: absent standings never create league claims. */}}
   await rpc('finish',{source,...scheduleClaim,ok:true,requests,accepted:discovered,next:new Date(Date.parse(now())+(discovered<unseen.length?5*60000:24*3600000)).toISOString()});
   ids=(await rpc('due',{source})).map(r=>r.match.id).slice(0,2);
  }
  for(const id of ids){
   const detail=await call(`/matches/${id}`);
   let events=null,stats=detail.statistics_payload??null;
   if(['complete','live','half_time'].includes(detail.status)){
    try{events=await call(`/matches/${id}/events`);}catch{error='events_unavailable';}
    if(!stats)try{stats=await call(`/matches/${id}/stats`);}catch{error='statistics_unavailable';}
   }
   const match=normaliseDetails(detail,events,stats);
   const saved=await persistMatch(rpc,match,{source,checkedAt:now(),...claim,table});if(saved.quarantined)error='match_conflict';else accepted++;
  }
 }catch(e){error=['malformed_schedule','schedule_pagination_requires_review','batch_limit'].includes(e?.message)?e.message:'ingestion_failed';}
 await rpc('finish',{source,...claim,ok:!error,error,requests,accepted,next:new Date(Date.parse(now())+(error?15:5)*60000).toISOString()});
 return {status:error?'partial_or_failed':'updated',error,accepted,requests};
}
