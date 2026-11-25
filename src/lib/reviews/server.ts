import 'server-only';
import {matchdayMode} from '../matchday/store';
import {securityRpc,RequestSecurityError} from '../security';
import {reviewDraft,presenterProfile} from '../../../scripts/reviews/domain.mjs';
import type{AdminReviews,PublicReviews}from './types';
async function rpc<T>(operation:string,payload:Record<string,unknown>={}):Promise<T>{
 const mode=matchdayMode();if(mode==='disabled')throw new RequestSecurityError(503,'Reviews are not available yet.');
 const input={...payload,source:mode==='demo'?'synthetic-matchday':'footballdata-io'};
 const result=mode==='demo'?await(await import('../../../scripts/reviews/local-store.mjs')).localReviewRpc(operation,input):await securityRpc('leedswire_reviews',{input_operation:operation,input_payload:input});
 const response=result as {error?:string;status?:number};if(response.error)throw new RequestSecurityError(response.status??400,response.error);return result as T;
}
export async function publicReviews():Promise<PublicReviews>{
 if(matchdayMode()==='disabled')return{mode:'disabled',presenter:{name:'The LeedsWire presenter',description:'A fictional Australian Leeds fan.',image:''},reviews:[]};
 return{...await rpc<Omit<PublicReviews,'mode'>>('public'),mode:matchdayMode()};
}
export async function adminReviews():Promise<AdminReviews>{return{...await rpc<Omit<AdminReviews,'mode'>>('admin'),mode:matchdayMode()};}
export async function manageReview(input:unknown,actor:string){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new RequestSecurityError(400,'Review request required.');
 const p=input as Record<string,unknown>;if(!Number.isSafeInteger(p.version)||Number(p.version)<0)throw new RequestSecurityError(400,'A current version is required.');
 let payload:Record<string,unknown>={version:p.version,actor};
 try{
  if(p.action==='presenter')payload.profile=presenterProfile(p.profile);
  else{
   if(!['save','publish','unpublish'].includes(String(p.action))||typeof p.id!=='string'||!/^\d{1,20}$/.test(p.id))throw Error('Select a completed match and a supported action.');
   payload={...payload,id:p.id,matchRevision:p.matchRevision};
   if(p.action!=='unpublish'&&(!Number.isSafeInteger(p.matchRevision)||Number(p.matchRevision)<1))throw Error('A current match revision is required.');
   if(p.action==='save')payload.draft=reviewDraft(p.draft);
   if(p.action==='publish')payload.approved=p.approved===true;
  }
 }catch(e){throw new RequestSecurityError(400,e instanceof Error?e.message:'Invalid review fields.');}
 return rpc(String(p.action),payload);
}
