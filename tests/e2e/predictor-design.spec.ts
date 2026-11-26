import {expect,test} from './isolated-test';
import type {Page} from '@playwright/test';
import {mkdir,readFile} from 'node:fs/promises';
import type {PredictorState} from '../../src/lib/predictor/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));localStorage.setItem('leedswire:push:snooze-until',String(Date.now()+86400000));Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{}});});});
async function capture(page:Page,name:string){
 await mkdir('docs/phase-7b-evidence',{recursive:true});await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'});});
 await expect.poll(()=>page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});return scrollY===0&&Math.abs(document.querySelector('header')!.getBoundingClientRect().top)<1;})).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`docs/phase-7b-evidence/${name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
}
test('compact widget shows the next eligible fixture and preserves submitted, locked and scored states',async({page},info)=>{
 await page.goto('/play/score-predictor');const card=page.getByRole('region',{name:'Score prediction',exact:true});await expect(card).toBeVisible();
 const state=await(await page.request.get('/api/predictor')).json() as PredictorState;
 const next=state.fixtures.filter(f=>f.state==='open').sort((a,b)=>Date.parse(a.deadline!)-Date.parse(b.deadline!))[0];expect(state.selectedId).toBe(next.match.id);
 await expect(card.getByRole('heading',{name:next.match.home.name,exact:true})).toBeVisible();await expect(card.getByRole('heading',{name:next.match.away.name,exact:true})).toBeVisible();await expect(card.getByText('V',{exact:true})).toBeVisible();await expect(page.getByRole('combobox')).toBeHidden();
 const sizes=info.project.name==='desktop'?[[1920,1080],[1440,900]]:info.project.name==='tablet'?[[834,1194]]:[[390,844],[320,720]];
 for(const[width,height]of sizes){await page.setViewportSize({width,height});await capture(page,`unsubmitted-${width}`);expect((await card.boundingBox())!.height).toBeLessThan(500);const controls=card.getByRole('button',{name:/Increase|Decrease/});for(const control of await controls.all()){const box=(await control.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);}}
 if(info.project.name==='mobile')await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Increase Leeds United score',exact:true}).click();await page.getByRole('button',{name:'Increase Leeds United score',exact:true}).click();await page.getByRole('button',{name:'Increase Eastborough United score',exact:true}).click();await page.getByRole('button',{name:'Submit Prediction',exact:true}).click();
 await expect(page.getByRole('status')).toHaveCount(1);await expect(page.getByRole('status')).toHaveAttribute('aria-label','Saved prediction');await expect(page.getByRole('status')).toContainText('Prediction submitted');await expect(page.getByRole('status')).toContainText('2–1');await capture(page,`state-submitted-${info.project.name}`);
 // Presentation-only locked response, based on the actual submitted record. Database deadlines remain untouched.
 const locked=await(await page.request.get('/api/predictor')).json() as PredictorState;const fixture=locked.fixtures.find(f=>f.match.id===locked.selectedId)!;fixture.state='locked';fixture.match.status='live';locked.serverNow=new Date(Date.parse(fixture.deadline!)+1000).toISOString();
 await page.route('**/api/predictor*',r=>r.fulfill({json:locked}));await page.reload();await expect(card.getByText('Predictions locked',{exact:true})).toBeVisible();await expect(page.getByLabel('Leeds United predicted score',{exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Update Prediction'})).toHaveCount(0);await expect(page.getByLabel('Saved prediction',{exact:true})).toContainText('2–1');await capture(page,`locked-${info.project.name}`);
 // Actual Phase 7 offline season output, retained as clearly labelled synthetic presentation data.
 const scored=JSON.parse(await readFile('docs/phase-7-evidence/season-presentation.json','utf8')) as PredictorState;await page.unroute('**/api/predictor*');await page.route('**/api/predictor*',r=>r.fulfill({json:scored}));await page.reload();await expect(page.getByLabel('Saved prediction',{exact:true})).toContainText('0/3 points');const stats=page.getByRole('complementary',{name:'Your season statistics'});await expect(stats.locator('dl>div')).toHaveCount(7);await expect(stats).toContainText('51');await expect(stats).toContainText('66%');await capture(page,`scored-${info.project.name}`);
 const history=page.getByRole('region',{name:'Recent prediction history'});await expect(history.locator('article').first()).toBeHidden();await history.locator('summary').click();await expect(history.locator('article')).toHaveCount(8);await expect(history.locator('article').first()).toBeVisible();await capture(page,`history-${info.project.name}`);
});
test('secondary fixture selection and information remain keyboard accessible and the embedded widget fits its container',async({page},info)=>{
 await page.goto('/play/score-predictor');await expect(page.getByRole('region',{name:'Score prediction',exact:true})).toBeVisible();
 for(const label of ['Scoring rules','Guest progress']){const toggle=page.locator('summary').filter({hasText:label});await toggle.focus();await page.keyboard.press('Enter');await expect(toggle.locator('..')).toHaveAttribute('open','');await expect(toggle.locator('..').locator('p')).toBeVisible();await page.keyboard.press('Enter');await expect(toggle.locator('..')).not.toHaveAttribute('open','');}
 const choose=page.locator('summary').filter({hasText:'Change fixture'});await choose.focus();await page.keyboard.press('Enter');await page.getByRole('combobox').selectOption('900005');await expect(page.getByLabel('Southbank Town predicted score',{exact:true})).toBeVisible();await page.reload();await expect(page.getByLabel('Leeds United predicted score',{exact:true})).toBeVisible();await expect(page.getByRole('combobox')).toBeHidden();
 await page.goto('/play/score-predictor?fixture=900005');await expect(page.getByLabel('Southbank Town predicted score',{exact:true})).toBeVisible();
 await page.goto('/matchday');await page.locator('summary').filter({hasText:'Score Predictor'}).click();const card=page.getByRole('region',{name:'Score prediction',exact:true});await expect(card).toBeVisible();expect((await card.boundingBox())!.height).toBeLessThan(550);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await capture(page,`embedded-${info.project.name}`);
});
