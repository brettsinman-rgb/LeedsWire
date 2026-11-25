import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]||'.'),base='http://localhost:3212';
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR||'/tmp',NODE_ENV:'production',VERCEL:'1',
 LEEDSWIRE_ISOLATED_TEST:'1',NEXT_TELEMETRY_DISABLED:'1',LEEDSWIRE_GAME_STORE:'local',LEEDSWIRE_GAME_LOCAL_DIR:resolve(root,'.game-db'),
 SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'isolated-not-a-key',YOUTUBE_API_KEY:'isolated-not-a-key',
 LEEDSWIRE_ADMIN_PASSWORD:'e2e-admin',CRON_SECRET:'isolated-cron-only',FOOTBALLDATA_IO_KEY:'',API_FOOTBALL_KEY:'',
 LEEDSWIRE_PUSH_ENABLED:'false',LEEDSWIRE_FULLTIME_PUSH_ENABLED:'false',LEEDSWIRE_DAILY_BRIEF_PUSH_ENABLED:'false',
 VAPID_PUBLIC_KEY:'',VAPID_PRIVATE_KEY:'',VAPID_SUBJECT:'',NODE_OPTIONS:`--require=${JSON.stringify(resolve(root,'tests/fixtures/offline-network.cjs'))}`};
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','-p','3212'],{cwd:root,env,stdio:'ignore'});
let browser;
try {
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/play')).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,'Production-mode local server did not start');
 browser=await chromium.launch();const context=await browser.newContext(),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.fulfill({body:''}));
 const first=page.waitForResponse('**/api/play/daily');await page.goto(base+'/play/guess-the-player');
 const initial=await (await first).json();assert.equal(initial.result,null);assert.equal(initial.question.options.length,3);assert.ok(!JSON.stringify(initial).includes('correctToken'));
 const answer=page.waitForResponse('**/api/play/answer');await page.getByRole('group',{name:'WHO IS THE PLAYER?'}).getByRole('button').first().click();const scored=await (await answer).json();
 assert.equal(scored.result.selected,initial.question.options[0].token);assert.equal(scored.result.correct,scored.result.selected===scored.result.correctToken);
 const cookie=(await context.cookies(base+'/api/play/daily')).find(c=>c.name==='leedswire_player');assert.ok(cookie?.httpOnly&&cookie?.secure&&cookie.sameSite==='Lax');
 const again=await page.evaluate(async({id,choice})=>(await fetch('/api/play/answer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({challengeId:id,choice})})).json(),{id:initial.question.id,choice:initial.question.options[1].token});
 assert.equal(again.result.selected,scored.result.selected);assert.equal(again.result.correct,scored.result.correct);
 await page.reload();await page.getByRole('region',{name:'Challenge result'}).waitFor();assert.deepEqual(errors,[]);
 const result={productionBuildGame:'PASS',serverScoring:'PASS',secureHttpOnlyCookie:'PASS',duplicateProtection:'PASS',reloadRecovery:'PASS',initialAnswerLeakage:false,pageErrors:0,hostedRequests:0};
 await writeFile('docs/phase-4-evidence/production-game-smoke.json',JSON.stringify(result,null,2)+'\n');console.log(result);
} finally {await browser?.close();child.kill('SIGTERM');}
