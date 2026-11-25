import 'server-only';
import { matchdayRpc } from './store';
// Shared only after explicit provider-mode activation and a permitted database licence.
// Existing notification requests can use the reserved allowance; background jobs cannot.
export async function sharedFootballRequest<T>(path:string,load:()=>Promise<T>,background=false):Promise<T>{
 const clean=new URL(path,'https://footballdata.io');clean.searchParams.sort();const key=clean.pathname+clean.search;
 for(let attempt=0;attempt<2;attempt++){
  const claim=await matchdayRpc<{cached?:T;token?:string;blocked?:string}>('cache_claim',{path:key,background});
  if(claim.cached)return claim.cached;
  if(!claim.token)throw Error(claim.blocked==='quota'?'Provider allowance unavailable':'Provider request already in progress');
  try{const response=await load();await matchdayRpc('cache_finish',{path:key,token:claim.token,response});return response;}
  catch(e){await matchdayRpc('cache_finish',{path:key,token:claim.token}).catch(()=>{});
   if(attempt===1||!(e instanceof Error)||!/\((502|503|504)\)|timeout|fetch failed/i.test(e.message))throw Error('Football provider temporarily unavailable');
   await new Promise(r=>setTimeout(r,1000));
  }
 }
 throw Error('Football provider temporarily unavailable');
}
