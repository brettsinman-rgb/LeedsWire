import 'server-only';
import { securityRpc } from '../security';
export const matchdayMode=()=>process.env.VERCEL_ENV!=='production'&&process.env.LEEDSWIRE_MATCHDAY_MODE==='demo'&&process.env.LEEDSWIRE_ISOLATED_TEST==='1'?'demo':process.env.LEEDSWIRE_MATCHDAY_MODE==='provider'?'provider':'disabled';
export async function matchdayRpc<T>(operation:string,payload:object):Promise<T>{
 if(matchdayMode()==='demo'){const {localRpc}=await import('../../../scripts/matchday/local-store.mjs');return localRpc(operation,payload) as Promise<T>;}
 if(matchdayMode()!=='provider')throw Error('Matchday disabled');
 return securityRpc<T>('leedswire_matchday',{input_operation:operation,input_payload:payload});
}
