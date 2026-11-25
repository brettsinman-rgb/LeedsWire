import 'server-only';
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';
import {matchdayMode} from '../matchday/store';
import {securityRpc,RequestSecurityError,clientAddress} from '../security';
import {validatePrediction,personalStatistics} from '../../../scripts/predictor/domain.mjs';
import type {PredictorState,PredictorAdmin} from './types';
export const predictorEnabled=()=>process.env.LEEDSWIRE_PREDICTOR_ENABLED==='true'&&matchdayMode()!=='disabled';
const source=()=>matchdayMode()==='demo'?'synthetic-matchday':'footballdata-io';
function key(){if(matchdayMode()==='demo')return 'isolated-predictor-key-not-for-production-2026';const k=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!k||k.length<32)throw new RequestSecurityError(503,'Score Predictor is unavailable.');return k;}
const digest=(s:string)=>createHmac('sha256',key()).update('leedswire-predictor:'+s).digest('hex');
async function limit(scope:string,identity:string,maximum:number,seconds:number){
 const input={input_key:digest(scope+':'+identity),input_limit:maximum,input_seconds:seconds};let allowed;
 if(matchdayMode()==='demo'){const db=await(await import('../../../scripts/predictor/local-store.mjs')).localPredictorDatabase();allowed=(await db.query('select public.consume_security_limit($1,$2,$3) allowed',Object.values(input))).rows[0].allowed;}
 else allowed=await securityRpc('consume_security_limit',input);
 if(!allowed)throw new RequestSecurityError(429,'Too many requests. Please try again shortly.');
}
async function guest(request:Request,create:boolean){
 await limit('ip',clientAddress(request.headers),120,60);
 const jar=await cookies();let value=jar.get('leedswire_predictor')?.value;
 const valid=value&&/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(value)&&timingSafeEqual(Buffer.from(value.split('.')[1]),Buffer.from(digest('cookie:'+value.split('.')[0])));
 if(!valid){if(!create)throw new RequestSecurityError(401,'Reload Score Predictor to begin.');const token=randomBytes(32).toString('hex');value=token+'.'+digest('cookie:'+token);jar.set('leedswire_predictor',value,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/api/predictor',maxAge:365*86400});}
 return digest('guest:'+value!.split('.')[0]);
}
async function rpc<T>(operation:string,payload:Record<string,unknown>={}):Promise<T>{
 if(!predictorEnabled())throw new RequestSecurityError(503,'Score Predictor is not available yet.');
 const input={...payload,source:source()};
 const result=matchdayMode()==='demo'?await(await import('../../../scripts/predictor/local-store.mjs')).localPredictorRpc(operation,input):await securityRpc('leedswire_predictor',{input_operation:operation,input_payload:input});
 const error=result as {error?:string;status?:number};if(error.error)throw new RequestSecurityError(error.status??400,error.error);return result as T;
}
function dto(result:Omit<PredictorState,'statistics'|'mode'>):PredictorState{return{...result,mode:matchdayMode(),statistics:personalStatistics(result.history)};}
export async function predictorState(request:Request){
 if(!predictorEnabled())return{mode:'disabled',serverNow:new Date().toISOString(),selectedId:null,fixtures:[],history:[],community:null,statistics:personalStatistics([])};
 const id=new URL(request.url).searchParams.get('fixture');if(id!==null&&!/^\d{1,20}$/.test(id))throw new RequestSecurityError(400,'Invalid fixture.');
 return dto(await rpc('state',{visitor:await guest(request,true),id}));
}
export async function submitPrediction(request:Request,body:unknown){
 let input;try{input=validatePrediction(body);}catch(e){throw new RequestSecurityError(400,e instanceof Error?e.message:'Invalid prediction.');}
 const visitor=await guest(request,false);await limit('submit',visitor,20,60);
 await rpc('submit',{...input,visitor});return dto(await rpc('state',{visitor,id:input.id}));
}
export async function predictorAdmin():Promise<PredictorAdmin>{return{...await rpc<Omit<PredictorAdmin,'mode'>>('admin'),mode:matchdayMode()};}
export async function reconcilePredictions(actor='scheduled',reason='Scheduled reconciliation'){
 if(!predictorEnabled())return{status:'disabled',checked:0};
 try{return await rpc<{ok:boolean;checked:number}>('reconcile',{actor,reason});}catch(error){try{await rpc('error');}catch{/* Database outages are also visible as a failed cron response. */}throw error;}
}
export async function managePredictor(body:unknown,actor:string){
 const p=body as Record<string,unknown>|null;
 if(!p||p.action!=='reconcile'||p.confirm!==true||typeof p.reason!=='string'||p.reason.trim().length<5||p.reason.length>300||Object.keys(p).some(k=>!['action','confirm','reason'].includes(k)))throw new RequestSecurityError(400,'Confirm reconciliation and provide a reason (5–300 characters).');
 return reconcilePredictions(actor,p.reason.trim());
}
