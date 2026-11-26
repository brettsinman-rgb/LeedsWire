// Run only from the isolated build copy; never loads a production environment.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
assert.equal(process.env.LEEDSWIRE_ISOLATED_TEST,'1');
const base='http://127.0.0.1:3211';
const env={...process.env,VERCEL:'1',VERCEL_ENV:'production',LEEDSWIRE_MATCHDAY_MODE:'demo',LEEDSWIRE_ISOLATED_TEST:'1',LEEDSWIRE_PREDICTOR_ENABLED:'true'};
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','-p','3211'],{env,stdio:'ignore'});
const results=[];
try{
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/matchday')).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100));}assert.ok(ready,'Isolated built server starts');
 for(const [path,fields]of [['/api/matchday',['matches']],['/api/reviews',['reviews']],['/api/predictor',['fixtures','history']]]){
  const response=await fetch(base+path);assert.equal(response.status,200);const data=await response.json();assert.equal(data.mode,'disabled');for(const field of fields)assert.deepEqual(data[field],[]);assert.equal(response.headers.get('set-cookie'),null);results.push({path,result:'PASS: production rejects demo flags, empty response, no guest cookie'});
 }
 const sitemap=await(await fetch(base+'/sitemap.xml')).text();assert.ok(!sitemap.includes('/play'));results.push({path:'/sitemap.xml',result:'PASS: game and Play hub not advertised'});
 process.env.VERCEL_ENV='production';process.env.LEEDSWIRE_MATCHDAY_MODE='demo';
 const {isLocalMatchday,localMatchdayDatabase}=await import('../scripts/matchday/local-store.mjs');assert.equal(isLocalMatchday(),false);await assert.rejects(localMatchdayDatabase,/Isolated Matchday store only/);results.push({check:'Direct local seeder invocation',result:'PASS: refused in production'});
 await writeFile('production-demo-isolation-results.json',JSON.stringify(results,null,2)+'\n');console.log(`${results.length} production demo-isolation checks passed; local only.`);
}finally{server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}
