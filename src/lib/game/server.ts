import 'server-only';
import { createHmac,randomBytes,timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { securityRpc,RequestSecurityError,clientAddress } from '../security';
import { londonDay,nextLondonMidnight } from './domain.mjs';
import { ensureSchedule,verifiedCatalogue,makeChallenge,question,reveal } from '../../../scripts/game/engine.mjs';
import type { Daily } from './types';

const COOKIE='leedswire_player';
type Snapshot=ReturnType<typeof makeChallenge>;
type History={id:string;day:string;version:number;active:boolean;snapshot:Snapshot;reason:string;disabledReason?:string};
type Context={epoch:string;generation:number;eligible:number;excluded:number;lastSuccess:string|null;lastError:string|null;history:History[];participation:{attempts:number;correct:number;withdrawn:number}};
type Stored={snapshot:Snapshot|null;active:boolean;attempt:{choice:string;correct:boolean}|null;exists:boolean;withdrawnIds:string[];stale?:boolean;invalid?:boolean;unavailable?:boolean};
const local=()=>process.env.VERCEL_ENV!=='production'&&process.env.LEEDSWIRE_GAME_STORE==='local';
export function gameKey() {
  if(local() && (process.env.VERCEL!=='1'||process.env.LEEDSWIRE_ISOLATED_TEST==='1'))return 'local-review-game-key-never-hosted-2026';
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key || key.length<32)throw new RequestSecurityError(503,'The daily game is temporarily unavailable.');
  return key;
}
export async function gameRpc<T>(operation:string,payload:object):Promise<T> {
  if(local()) {const {localGameRpc}=await import('../../../scripts/game/local-store.mjs');return localGameRpc(operation,payload) as Promise<T>;}
  return securityRpc<T>('leedswire_game',{input_operation:operation,input_payload:payload});
}
const hmac=(value:string)=>createHmac('sha256',gameKey()).update('leedswire-game:'+value).digest('hex');
export async function gameLimit(request:Request,scope:string,identity:string,limit:number,seconds:number) {
  const input={input_key:hmac(`${scope}:${identity}`),input_limit:limit,input_seconds:seconds};
  let allowed:boolean;
  if(local()) {
    const {localGameDatabase}=await import('../../../scripts/game/local-store.mjs');const db=await localGameDatabase();
    allowed=(await db.query('select public.consume_security_limit($1,$2,$3) allowed',Object.values(input))).rows[0].allowed as boolean;
  } else allowed=await securityRpc<boolean>('consume_security_limit',input);
  if(!allowed)throw new RequestSecurityError(429,'A few too many requests. Please try again shortly.');
}
export async function visitor(request:Request,create:boolean) {
  await gameLimit(request,'ip',clientAddress(request.headers),120,60);
  const jar=await cookies();let value=jar.get(COOKIE)?.value;
  const valid=()=>{
    if(!value || !/^[a-f0-9]{48}\.[a-f0-9]{64}$/.test(value))return false;
    const [id,sig]=value.split('.');return timingSafeEqual(Buffer.from(sig),Buffer.from(hmac('cookie:'+id)));
  };
  if(!valid()) {
    if(!create)throw new RequestSecurityError(401,'Please reload the game to begin.');
    const id=randomBytes(24).toString('hex');value=id+'.'+hmac('cookie:'+id);
    jar.set(COOKIE,value,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/api/play',maxAge:365*86400});
  }
  return hmac('visitor:'+value!.split('.')[0]);
}
export async function schedule() {
  const data=await verifiedCatalogue();
  return ensureSchedule(gameRpc,data,{day:londonDay(),key:gameKey()});
}
export async function daily(request:Request):Promise<Daily> {
  const id=await visitor(request,true);let row=await gameRpc<Stored>('get',{visitor:id});
  if(!row.exists) {await schedule();row=await gameRpc<Stored>('get',{visitor:id});}
  return dto(row);
}
function dto(row:Stored):Daily {
  const now=new Date();
  return {day:londonDay(now),serverNow:now.toISOString(),nextAt:nextLondonMidnight(now),withdrawnIds:row.withdrawnIds||[],
    question:row.snapshot && row.active?question(row.snapshot):null,
    result:row.snapshot && row.attempt?reveal(row.snapshot,row.attempt,!row.active):null,
    unavailable:!row.snapshot || (!row.active&&!row.attempt)} as Daily;
}
export async function answer(request:Request,body:unknown) {
  const id=await visitor(request,false);await gameLimit(request,'answer',id,12,60);
  if(!body || typeof body!=='object')throw new RequestSecurityError(400,'Choose one of the three players.');
  const {challengeId,choice}=body as Record<string,unknown>;
  if(typeof challengeId!=='string'||!/^[a-f0-9]{32}$/.test(challengeId)||typeof choice!=='string'||!/^[a-f0-9]{24}$/.test(choice))throw new RequestSecurityError(400,'Choose one of the three players.');
  const row=await gameRpc<Stored>('answer',{visitor:id,challengeId,choice});
  if(row.stale)throw new RequestSecurityError(409,'This challenge has changed. Reload to see the current game.');
  if(row.invalid)throw new RequestSecurityError(400,'That answer is not an option.');
  if(row.unavailable)throw new RequestSecurityError(503,'This challenge is unavailable. Please return tomorrow.');
  return dto(row);
}
export async function adminState() {
  let error:string|null=null;
  try {await schedule();}catch{error='Generation failed. Existing challenges retained. Check the source catalogue and database, then retry.';}
  const state=await gameRpc<Context>('context',{});
  if(error)state.lastError=error;
  return {...state,today:londonDay(),history:state.history.filter(h=>h.day>=londonDay()).sort((a,b)=>a.day.localeCompare(b.day)||b.version-a.version)};
}
export async function manageGame(body:unknown,actor:string) {
  if(!body||typeof body!=='object')throw new RequestSecurityError(400,'Invalid game action.');
  const {action,id,reason}=body as Record<string,unknown>;
  if(action==='generate')return schedule();
  if(!['disable','replace'].includes(String(action)) || typeof id!=='string' || typeof reason!=='string'||reason.trim().length<5||reason.length>300)throw new RequestSecurityError(400,'Choose a challenge and give a reason (5–300 characters).');
  const context=await gameRpc<Context>('context',{}),old=context.history.find(h=>h.id===id);
  if(!old||old.day<londonDay())throw new RequestSecurityError(400,'Only current or upcoming challenges can be managed.');
  const payload:Record<string,unknown>={id,reason:reason.trim(),actor,expected:context.generation};
  let operation=String(action);
  if(action==='replace') {
    payload.snapshot=makeChallenge(await verifiedCatalogue(),context.history,{day:old.day,epoch:context.epoch,key:gameKey(),version:old.version+1});
    if(!old.active)operation='replace_disabled';
  }
  const result=await gameRpc<{ok:boolean}>(operation,payload);
  if(!result.ok)throw new RequestSecurityError(409,'The schedule changed. Refresh before trying again.');
  return result;
}
