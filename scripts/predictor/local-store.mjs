import {readFile} from 'node:fs/promises';
import {localMatchdayDatabase,isLocalMatchday} from '../matchday/local-store.mjs';
const holder=globalThis;
export async function localPredictorDatabase(){
 if(!isLocalMatchday())throw Error('Isolated predictor store only');
 holder.leedswirePredictorDB??=localMatchdayDatabase().then(async db=>{
  if(!(await db.query("select to_regclass('football.predictions') present")).rows[0].present)await db.exec(await readFile('supabase/migrations/018_score_predictor.sql','utf8'));
  return db;
 }).catch(e=>{holder.leedswirePredictorDB=undefined;throw e;});return holder.leedswirePredictorDB;
}
export async function localPredictorRpc(operation,payload){return(await(await localPredictorDatabase()).query('select public.leedswire_predictor($1,$2::jsonb) result',[operation,JSON.stringify(payload)])).rows[0].result;}
