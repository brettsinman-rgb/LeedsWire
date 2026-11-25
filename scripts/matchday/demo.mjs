// Offline reproducible summary evidence. All football facts here are invented test fixtures.
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { localDatabase } from '../../tests/helpers/local-database.mjs';
import { demoBundles,demoTable } from './fixtures.mjs';
import { normaliseDetails,standingsSnapshot } from './domain.mjs';
import { persistMatch } from './worker.mjs';
const out=resolve(process.argv[2]||'docs/phase-5-evidence'),now=new Date(),source='synthetic-matchday';
const db=await localDatabase(16);
try{
 await db.exec(`insert into football.sources values('synthetic-matchday','Synthetic Matchday','local:test','synthetic','');insert into football.licences(id,source_id,dataset_scope,state,retain_data,commercial_display,terms_url,evidence_url,reviewed_at) values('matchday-test','synthetic-matchday','all','test_only',true,false,'local:test','local:test',now());`);
 const rpc=async(op,p)=>(await db.query('select public.leedswire_matchday($1,$2::jsonb) result',[op,JSON.stringify(p)])).rows[0].result;
 const table=standingsSnapshot(demoTable(now),now.toISOString());await mkdir(out,{recursive:true});
 for(const bundle of demoBundles(now).slice(0,3)){
  const match=normaliseDetails(bundle.match,bundle.events,bundle.stats);
  await persistMatch(rpc,match,{source,checkedAt:new Date(+now-6*60000).toISOString(),table});
  const {summary}=await persistMatch(rpc,match,{source,checkedAt:now.toISOString(),table});
  if(!summary.readyForReview)throw Error('Synthetic summary failed verification');
  await writeFile(resolve(out,`summary-${summary.outcome}.json`),JSON.stringify({notice:'SYNTHETIC TEST MATCH — not a real Leeds result or player performance. Local demonstration only.',...summary},null,2)+'\n');
  console.log(`Synthetic ${summary.outcome}: ${summary.matchId}, confirmed, ${summary.goals.length} goals, ${summary.statistics.length} statistics.`);
 }
}finally{await db.close();}
