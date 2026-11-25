import {readFile} from 'node:fs/promises';
import {localMatchdayDatabase,isLocalMatchday} from '../matchday/local-store.mjs';
const holder=globalThis;
export async function localReviewDatabase(){
 if(!isLocalMatchday())throw Error('Isolated review store only');
 holder.leedswireReviewDB??=localMatchdayDatabase().then(async db=>{
  if(!(await db.query("select to_regclass('football.match_reviews') present")).rows[0].present){
   await db.exec(await readFile(new URL('../../supabase/migrations/017_match_reviews.sql',import.meta.url),'utf8'));
   const rpc=async(op,p)=>(await db.query('select public.leedswire_reviews($1,$2::jsonb) result',[op,JSON.stringify({source:'synthetic-matchday',actor:'local-demo-seed',...p})])).rows[0].result;
   for(const [id,title,description] of [['900001','Late drama. Proper Leeds.','A stoppage-time winner, a deep breath and a very Leeds finish.'],['900002','A point and plenty to say.','Honours even away from home. Plenty for our Aussie fan to unpack.'],['900003','One to put behind us.','A draft review awaiting the owner’s finished video.']]){
    await rpc('save',{id,version:0,matchRevision:1,draft:{title,description,script:'DEMONSTRATION SCRIPT — invented match, not for publication as real football. The owner will paste a finished 45–60 second script here after checking the structured match facts.',videoId:'DEMO0000001',thumbnail:'',demoVideo:true}});
    if(id!=='900003')await rpc('publish',{id,version:1,matchRevision:1,approved:true});
   }
  }return db;
 }).catch(e=>{holder.leedswireReviewDB=undefined;throw e;});return holder.leedswireReviewDB;
}
export async function localReviewRpc(operation,payload){const db=await localReviewDatabase();return(await db.query('select public.leedswire_reviews($1,$2::jsonb) result',[operation,JSON.stringify(payload)])).rows[0].result;}
