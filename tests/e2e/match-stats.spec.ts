import {test,expect} from './isolated-test';
import type {Page,Locator} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import type {Matchday,Statistic} from '../../src/lib/matchday/types';
import type {PublicReviews} from '../../src/lib/reviews/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));localStorage.setItem('leedswire:push:snooze-until',String(Date.now()+86400000));});});
async function capture(page:Page,panel:Locator,name:string){
 await mkdir('docs/match-stats-evidence',{recursive:true});await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'});});
 await expect.poll(()=>page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});return scrollY===0&&Math.abs(document.querySelector('header')!.getBoundingClientRect().top)<1;})).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`docs/match-stats-evidence/${name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
 const viewport=page.viewportSize()!;await page.setViewportSize({...viewport,height:Math.max(viewport.height,1200)});
 await panel.screenshot({path:`docs/match-stats-evidence/${name}-module.png`,scale:'css',style:'nextjs-portal{display:none} header{visibility:hidden!important}'});
 await page.setViewportSize(viewport);
}
test('shared Match stats retains supplied values, home/away orientation and responsive comparison graphics',async({page},info)=>{
 const data=await(await page.request.get('/api/matchday')).json() as Matchday;
 const match=data.matches.find(r=>r.match.id==='900001')!.match;
 const sizes=info.project.name==='desktop'?[[1920,1080],[1440,900]]:info.project.name==='tablet'?[[834,1194]]:[[390,844],[320,720]];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});
  for(const view of ['matchday','review']){
   await page.goto(view==='matchday'?'/matchday/900001':'/review');
   const panel=view==='matchday'?page.getByRole('region',{name:'Match stats',exact:true}):page.locator('details').filter({has:page.locator('summary').filter({hasText:'Match stats'})});
   if(view==='review'){const toggle=panel.locator('summary');await toggle.focus();await page.keyboard.press('Enter');await expect(panel).toHaveAttribute('open','');await expect(toggle).toBeFocused();await toggle.evaluate(el=>(el as HTMLElement).blur());}
   await expect(panel).toBeVisible();await expect(page.getByText('Match figures',{exact:true})).toHaveCount(0);
   for(const s of match.stats){const row=panel.getByRole('group',{name:s.label,exact:true});await expect(row).toBeVisible();const home=row.getByLabel(`${match.home.name}: ${s.home}${s.unit==='percent'?'%':''}`,{exact:true}),away=row.getByLabel(`${match.away.name}: ${s.away}${s.unit==='percent'?'%':''}`,{exact:true});await expect(home).toBeVisible();await expect(away).toBeVisible();expect((await home.boundingBox())!.x).toBeLessThan((await away.boundingBox())!.x);const fills=await row.locator('i').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().width));if(s.home&&s.away)expect(fills[0]/fills[1]).toBeCloseTo(s.home/s.away,1);}
   await capture(page,panel,`${view}-${width}`);
  }
 }
});
test('additional supplied metrics render without fabricated values or nonempty zero bars',async({page})=>{
 // Browser-only synthetic presentation cases; sourcing and database records stay unchanged.
 const data=await(await page.request.get('/api/matchday')).json() as Matchday;
 const reviews=await(await page.request.get('/api/reviews')).json() as PublicReviews;
 const stats=[{key:'accurate_passes',label:'Accurate passes',unit:'count',home:321,away:287},{key:'passing_accuracy',label:'Passing accuracy',unit:'percent',home:83.5,away:79.2},{key:'yellow_cards',label:'Yellow cards',unit:'count',home:2,away:2},{key:'red_cards',label:'Red cards',unit:'count',home:0,away:0},{key:'big_chances_missed',label:'Big chances missed',unit:'count',home:0,away:1},{key:'xg',label:'Expected goals',unit:'decimal',home:1.84,away:null}] as unknown as Statistic[];
 data.matches.find(r=>r.match.id==='900001')!.match.stats=stats;reviews.reviews[0].match.stats=stats;
 await page.route('**/api/matchday',r=>r.fulfill({json:data}));await page.route('**/api/reviews',r=>r.fulfill({json:reviews}));
 for(const path of ['/matchday/900001','/review']){
  await page.goto(path);if(path==='/review')await page.locator('summary').filter({hasText:'Match stats'}).click();
  await expect(page.getByRole('group',{name:'Accurate passes',exact:true})).toContainText('321');await expect(page.getByRole('group',{name:'Passing accuracy',exact:true})).toContainText('83.5%');
  const red=page.getByRole('group',{name:'Red cards',exact:true});expect(await red.locator('i').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().width))).toEqual([0,0]);
  const xg=page.getByRole('group',{name:'Expected goals',exact:true});await expect(xg).toContainText('1.84');await expect(xg).toContainText('—');await expect(xg.locator('[data-complete=false]')).toHaveCSS('opacity','0');
  await expect(page.getByRole('group',{name:'Big chances missed',exact:true})).toContainText('1');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});
