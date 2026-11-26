// Run only from the isolated build copy; never loads a production environment.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
assert.equal(process.env.LEEDSWIRE_ISOLATED_TEST,'1');
const base='http://127.0.0.1:3211';
const env={...process.env,VERCEL:'1',VERCEL_ENV:'production',LEEDSWIRE_MATCHDAY_MODE:'demo',LEEDSWIRE_ISOLATED_TEST:'1',LEEDSWIRE_PREDICTOR_ENABLED:'true',LEEDSWIRE_GAME_STORE:'local'};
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
 process.env.LEEDSWIRE_GAME_STORE='local';process.env.LEEDSWIRE_ISOLATED_TEST='1';
 const {localGameDatabase}=await import('../scripts/game/local-store.mjs');await assert.rejects(localGameDatabase,/Local store is disabled/);results.push({check:'Parked game local store',result:'PASS: production refuses local store even with copied isolation flags'});
 const game=await fetch(base+'/api/play/daily');assert.equal(game.status,503);assert.equal(game.headers.get('set-cookie'),null);assert.equal((await game.json()).question,undefined);results.push({path:'/api/play/daily',result:'PASS: production cannot fall back to local test store/key'});
 const browser=await chromium.launch({headless:true});try{const page=await browser.newPage();await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.fulfill({body:''}));await page.goto(base+'/review');await page.getByRole('heading',{name:'The next verdict is on its way.'}).waitFor();assert.equal(await page.locator('iframe').count(),0);results.push({path:'/review',result:'PASS: staged production displays empty review state with no demonstration video'});}finally{await browser.close();}
 await writeFile('production-demo-isolation-results.json',JSON.stringify(results,null,2)+'\n');console.log(`${results.length} production demo-isolation checks passed; local only.`);
}finally{server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}
