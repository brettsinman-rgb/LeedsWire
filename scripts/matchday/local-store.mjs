import { hash } from '../football/ingestion.mjs';
import { createHash } from 'node:crypto';
import { localDatabase } from '../../tests/helpers/local-database.mjs';
import { normaliseDetails,standingsSnapshot } from './domain.mjs';
import { demoBundles,demoTable } from './fixtures.mjs';
import { persistMatch } from './worker.mjs';
const holder=globalThis;
export function isLocalMatchday(){return process.env.VERCEL_ENV!=='production'&&process.env.LEEDSWIRE_MATCHDAY_MODE==='demo'&&process.env.LEEDSWIRE_ISOLATED_TEST==='1';}
export async function localMatchdayDatabase(){
 if(!isLocalMatchday())throw Error('Isolated Matchday store only');
 const dir=process.env.LEEDSWIRE_MATCHDAY_LOCAL_DIR||`/tmp/leedswire-matchday-${createHash('sha256').update(process.cwd()).digest('hex').slice(0,12)}`;
 holder.leedswireMatchdayDB??=localDatabase(16,dir).then(async db=>{
  await db.exec(`insert into football.sources(id,name,homepage,kind) values('synthetic-matchday','SYNTHETIC MATCHDAY TEST DATA','local:matchday','synthetic') on conflict do nothing;
  insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,terms_url,evidence_url,reviewed_at) values('matchday-test','synthetic-matchday','all','test_only',true,false,'local:test','local:test',now()) on conflict do nothing;`);
  const rpc=async(op,p)=>(await db.query('select public.leedswire_matchday($1,$2::jsonb) result',[op,JSON.stringify(p)])).rows[0].result;
  if(!(await db.query('select 1 from football.matchday_documents limit 1')).rows.length){
   const now=new Date(),earlier=new Date(+now-6*60000).toISOString(),table=standingsSnapshot(demoTable(now),now.toISOString());
   for(const bundle of demoBundles(now)){
    const m=normaliseDetails(bundle.match,bundle.events,bundle.stats);
    await persistMatch(rpc,m,{source:'synthetic-matchday',checkedAt:earlier,table});
    await persistMatch(rpc,m,{source:'synthetic-matchday',checkedAt:now.toISOString(),table});
   }
   await rpc('standings',{source:'synthetic-matchday',table,hash:hash(table)});
  }
  return db;
 }).catch(e=>{holder.leedswireMatchdayDB=undefined;throw e;});
 return holder.leedswireMatchdayDB;
}
export async function localRpc(operation,payload){
 const db=await localMatchdayDatabase();const result=(await db.query('select public.leedswire_matchday($1,$2::jsonb) result',[operation,JSON.stringify(payload)])).rows[0].result;
 // Presentation-only local demo metadata; no production schema or provider mapping changes.
 if(['read','admin'].includes(operation)&&result.table?.synthetic){
  const example=demoTable(new Date(result.table.as_of));
  result.table.rows=result.table.rows.map(row=>{const demo=example.rows.find(r=>r.team_id===row.team_id);return demo?{...row,form:demo.form,previousPosition:demo.previousPosition,nextOpponent:demo.nextOpponent}:row;});
 }
 return result;
}
