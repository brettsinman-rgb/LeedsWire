import { expect,test } from './isolated-test';
import type { Page,BrowserContext } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
let adminCookies:Awaited<ReturnType<BrowserContext['cookies']>>|undefined;
async function admin(page:Page){
 // Reuse a normally authenticated session rather than exhausting the owner's real login limit.
 if(adminCookies)await page.context().addCookies(adminCookies);
 else {await page.goto('/admin/login');await page.getByLabel('Password',{exact:true}).fill('e2e-admin');await page.getByRole('button',{name:'Sign in'}).click();await expect(page).toHaveURL(/\/admin\/ads$/);adminCookies=(await page.context().cookies()).filter(c=>c.name==='leedswire_admin');}
 const response=await page.context().request.get('/api/admin/games');expect(response.status()).toBe(200);
 const state=await response.json();return state.history.find((h:{day:string;active:boolean})=>h.day===state.today&&h.active).snapshot;
}
test.beforeEach(async({page})=>{await page.addInitScript(()=>{localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');});});

test('daily card hides its answer, supports keyboard play and preserves one official attempt',async({page},info)=>{
 const snapshot=await admin(page),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const pending=page.waitForResponse('/api/play/daily');await page.goto('/play/guess-the-player');const response=await pending,body=await response.json();
 expect(body.question.options).toHaveLength(3);expect(body.result).toBeNull();expect(JSON.stringify(body)).not.toContain('correctToken');expect(JSON.stringify(body)).not.toContain(snapshot.player.id);expect(JSON.stringify(body)).not.toContain('sourceReferences');
 await expect(page.getByRole('heading',{name:'Who am I?'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await mkdir('docs/phase-4-evidence',{recursive:true});
 await page.addStyleTag({content:'nextjs-portal{display:none}'});
 await page.screenshot({path:`docs/phase-4-evidence/game-${info.project.name}.png`,fullPage:true});
 const correct=snapshot.options.find((o:{token:string})=>o.token===snapshot.correctToken).name;
 const option=page.getByRole('button',{name:new RegExp(correct)});await option.focus();await page.keyboard.press('Enter');
 await expect(page.getByRole('heading',{name:'That’s the one. MOT!'})).toBeFocused();await expect(page.getByRole('heading',{name:correct,exact:true})).toBeVisible();
 for(const button of await page.getByRole('group',{name:'YOUR DAILY RESULT'}).getByRole('button').all())await expect(button).toBeDisabled();
 await page.getByText('Your shareable result',{exact:true}).click();expect(await page.locator('pre').innerText()).not.toContain(correct);
 await page.screenshot({path:`docs/phase-4-evidence/result-${info.project.name}.png`,fullPage:true});
 const wrong=snapshot.options.find((o:{token:string})=>o.token!==snapshot.correctToken).token;
 const again=await page.context().request.post('/api/play/answer',{data:{challengeId:snapshot.id,choice:wrong},headers:{origin:'http://localhost:3200'}});
 expect((await again.json()).result.correct).toBe(true);
 await page.evaluate(()=>localStorage.removeItem('leedswire:guess-player:progress:v1'));await page.reload();
 await expect(page.getByRole('heading',{name:'That’s the one. MOT!'})).toBeVisible();expect(errors).toEqual([]);
});
test('incorrect answer, unavailable data and anonymous browser storage limits are handled',async({page})=>{
 const snapshot=await admin(page);await page.goto('/play/guess-the-player');
 const wrong=snapshot.options.find((o:{token:string})=>o.token!==snapshot.correctToken).name;
 await page.getByRole('button',{name:new RegExp(wrong)}).click();await expect(page.getByRole('heading',{name:'Not this time. There’s always tomorrow.'})).toBeVisible();
 await page.reload();await expect(page.getByRole('heading',{name:'Not this time. There’s always tomorrow.'})).toBeVisible();
 await page.route('**/api/play/daily',route=>route.fulfill({status:503,json:{error:'The daily game is temporarily unavailable.'}}));
 await page.reload();await expect(page.getByRole('alert',{name:'Game error'})).toContainText('temporarily unavailable');await expect(page.getByRole('button',{name:'Reload game'})).toBeVisible();
});
test('public game and admin endpoints reject forged, oversized, cross-site and duplicate abuse',async({page})=>{
 await page.goto('/play/guess-the-player');await expect(page.getByRole('heading',{name:'Who am I?'})).toBeVisible();const request=page.context().request;
 expect((await request.get('/api/admin/games')).status()).toBe(401);
 expect((await request.post('/api/admin/games',{data:{action:'generate'}})).status()).toBe(401);
 expect((await request.get('/api/cron/games')).status()).toBe(401);
 expect((await request.post('/api/play/answer',{data:{},headers:{origin:'https://attacker.invalid'}})).status()).toBe(403);
 expect((await request.post('/api/play/answer',{data:'x'.repeat(1500),headers:{origin:'http://localhost:3200','content-type':'application/json'}})).status()).toBe(413);
 expect((await request.post('/api/play/answer',{data:{},headers:{origin:'http://localhost:3200',cookie:'leedswire_player=forged'}})).status()).toBe(401);
 for(let i=0;i<13;i++){const r=await request.post('/api/play/answer',{data:{},headers:{origin:'http://localhost:3200'}});expect(r.status()).toBe(i<12?400:429);}
});
test('Play navigation, homepage promotion and administration preserve other site routes',async({page},info)=>{
 await page.goto('/');await expect(page.getByRole('link',{name:'Play today',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Play',exact:true}).click();await expect(page).toHaveURL(/\/play$/);
 await page.getByRole('link',{name:'Play today’s challenge'}).click();await expect(page).toHaveURL(/\/play\/guess-the-player$/);
 await admin(page);await page.goto('/admin/games');await expect(page.getByText('104 eligible players',{exact:true})).toBeVisible();
 await page.screenshot({path:`docs/phase-4-evidence/admin-${info.project.name}.png`,fullPage:true});
});
test('admin withdrawal and safe replacement preserve an existing player result',async({page})=>{
 const snapshot=await admin(page);await page.goto('/play/guess-the-player');await page.getByRole('button',{name:new RegExp(snapshot.options[0].name)}).click();await expect(page.getByRole('region',{name:'Challenge result'})).toBeVisible();
 const request=page.context().request,headers={origin:'http://localhost:3200'};
 expect((await request.post('/api/admin/games',{data:{action:'disable',id:snapshot.id,reason:'Local test of safe correction'},headers})).status()).toBe(200);
 await page.reload();await expect(page.getByRole('heading',{name:'Challenge withdrawn'})).toBeVisible();
 expect((await request.post('/api/admin/games',{data:{action:'replace',id:snapshot.id,reason:'Local test replacement verified'},headers})).status()).toBe(200);
 await page.reload();await expect(page.getByRole('heading',{name:'Challenge withdrawn'})).toBeVisible();
 expect((await (await request.get('/api/play/daily')).json()).result.id).toBe(snapshot.id);
});
test('easy, medium and hard cards render from scheduled real records with accessible controls',async({page},info)=>{
 await admin(page);const state=await (await page.context().request.get('/api/admin/games')).json();
 for(const difficulty of ['easy','medium','hard']) {
  const s=state.history.find((h:{active:boolean;snapshot:{difficulty:string}})=>h.active&&h.snapshot.difficulty===difficulty).snapshot;
  const question={id:s.id,day:s.day,number:s.number,difficulty:s.difficulty,clues:s.clues,options:s.options};
  await page.route('**/api/play/daily',route=>route.fulfill({json:{day:s.day,serverNow:new Date().toISOString(),nextAt:new Date(Date.now()+86400000).toISOString(),question,result:null,withdrawnIds:[]}}));
  await page.goto('/play/guess-the-player');const card=page.getByRole('region',{name:'Player career clues'});await expect(card.getByText(difficulty,{exact:true})).toBeVisible();
  await page.addStyleTag({content:'nextjs-portal{display:none}'});
  await card.screenshot({path:`docs/phase-4-evidence/card-${difficulty}-${info.project.name}.png`});
  expect(await page.getByRole('heading',{level:1}).count()).toBe(1);
  for(const button of await page.getByRole('group',{name:'WHO IS THE PLAYER?'}).getByRole('button').all()) {const box=await button.boundingBox();expect(box!.height).toBeGreaterThanOrEqual(44);expect((await button.innerText()).length).toBeGreaterThan(2);}
  await page.unroute('**/api/play/daily');
 }
 await page.setViewportSize({width:320,height:900});await page.reload();await expect(page.getByRole('heading',{name:'Who am I?'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
test('copy and native share contain branding, result and streak without the player identity',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text:string)=>sessionStorage.setItem('shared-copy',text)}});
  Object.defineProperty(navigator,'share',{configurable:true,value:async(value:{text:string})=>sessionStorage.setItem('shared-native',value.text)});
 });
 const s=await admin(page);await page.goto('/play/guess-the-player');await page.getByRole('button',{name:new RegExp(s.options[0].name)}).click();
 await page.getByRole('button',{name:'Copy result'}).click();await expect(page.getByText('Result copied. Bring a mate into the game.')).toBeVisible();
 await page.getByRole('button',{name:'Share',exact:true}).click();
 const texts=await page.evaluate(()=>[sessionStorage.getItem('shared-copy'),sessionStorage.getItem('shared-native')]);
 expect(texts[0]).toBe(texts[1]);expect(texts[0]).toContain('LeedsWire');expect(texts[0]).toContain('day streak');expect(texts[0]).not.toContain(s.player.displayName);
});
test('countdown rolls into the next London day and unavailable browser storage remains playable',async({page})=>{
 await admin(page);const state=await (await page.context().request.get('/api/admin/games')).json();const snapshots=state.history.filter((h:{active:boolean})=>h.active).slice(0,2).map((h:{snapshot:Record<string,unknown>})=>h.snapshot);
 let calls=0;await page.clock.install({time:new Date('2027-03-28T22:59:59Z')});
 await page.route('**/api/play/daily',route=>{const index=calls++?1:0,s=snapshots[index];return route.fulfill({json:{day:index?'2027-03-29':'2027-03-28',serverNow:index?'2027-03-28T23:00:01Z':'2027-03-28T22:59:59Z',nextAt:index?'2027-03-29T23:00:00Z':'2027-03-28T23:00:00Z',question:{id:s.id,day:index?'2027-03-29':'2027-03-28',number:index+1,difficulty:s.difficulty,clues:s.clues,options:s.options},result:null,withdrawnIds:[]}});});
 await page.goto('/play/guess-the-player');await page.clock.runFor(100);await expect(page.getByText('2027-03-28',{exact:true})).toBeVisible();await page.clock.runFor(2000);await expect(page.getByText('2027-03-29',{exact:true})).toBeVisible();
 await page.clock.resume();await page.unroute('**/api/play/daily');
 await page.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('Blocked','SecurityError');};});
 await page.reload();await expect(page.getByText('Browser storage is unavailable.',{exact:false})).toBeVisible();await expect(page.getByRole('heading',{name:'Who am I?'})).toBeVisible();
});
