import { expect,test } from './isolated-test';
import { mkdir } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import type { Matchday } from '../../src/lib/matchday/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{
 await mkdir('docs/phase-5c-evidence',{recursive:true});
 await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));localStorage.setItem('leedswire:push:snooze-until',String(Date.now()+86400000));});
});
async function capture(page:Page,name:string){
 await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'});});
 await page.waitForFunction(()=>scrollY===0&&Math.abs(document.querySelector('header')!.getBoundingClientRect().top)<1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`docs/phase-5c-evidence/${name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
}
test('premium layout retains aligned rows, 20 clubs, local font and accessible full statistics at every review size',async({page},info)=>{
 const sizes=info.project.name==='desktop'?[[1920,1080],[1440,900]]:info.project.name==='tablet'?[[834,1194]]:[[390,844],[320,720]];
 const fontRequests:string[]=[];page.on('request',r=>{if(r.resourceType()==='font')fontRequests.push(r.url());});
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.goto('/matchday');
  const table=page.getByRole('table',{name:'League standings'});await expect(table.locator('tbody tr')).toHaveCount(20);
  await expect(table.getByLabel('Last five, oldest to newest')).toHaveCount(20);
  await expect(table.getByLabel('Next opponent:',{exact:false})).toHaveCount(20);
  await expect(page.getByRole('img',{name:'Leeds United: crest unavailable'}).first()).toBeVisible();
  const centers=await page.locator('[class*="fixtureRow"] [class*="score"]').evaluateAll(nodes=>nodes.map(el=>{const b=el.getBoundingClientRect();return b.x+b.width/2;}));
  expect(centers).toHaveLength(6);expect(Math.max(...centers)-Math.min(...centers)).toBeLessThan(1);
  const nav=page.getByRole('navigation',{name:'Matchday sections'});await nav.getByRole('link',{name:'League Table',exact:true}).click();await expect(page).toHaveURL(/#league-table$/);
  await expect(nav.getByRole('link',{name:'League Table',exact:true})).toHaveAttribute('aria-current','location');
  await expect(page.locator('#league-table')).toBeInViewport();
  const shell=page.locator('[class*="shell"]').first();expect(await shell.evaluate(el=>getComputedStyle(el).fontFamily)).toContain('matchdayFont');
  expect(await page.evaluate(async()=>{await document.fonts.ready;return Array.from(document.fonts).some(face=>face.family==='matchdayFont'&&face.status==='loaded');})).toBe(true);
  await nav.getByRole('link',{name:'Overview',exact:true}).click();await capture(page,`overview-${width}`);
  if(width===1920){await page.screenshot({path:'docs/phase-5c-evidence/overview-1920-viewport.png',scale:'css',style:'nextjs-portal{display:none}'});const clip=await page.locator('#league-table').evaluate(el=>{const b=el.getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height};});await page.screenshot({path:'docs/phase-5c-evidence/league-table-1920.png',fullPage:true,clip,scale:'css',style:'nextjs-portal{display:none}'});}
  if(width<700){
   await expect(table.getByRole('columnheader',{name:'GF',exact:true})).toBeHidden();
   await page.getByRole('button',{name:'All statistics',exact:true}).click();
   await expect(table.getByRole('columnheader',{name:'GF',exact:true})).toBeVisible();
   const region=page.getByRole('region',{name:'Scrollable league table'});await region.focus();
   await page.keyboard.press('ArrowRight');await expect.poll(()=>region.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await region.evaluate(el=>el.scrollLeft=el.scrollWidth);await page.screenshot({path:`docs/phase-5c-evidence/table-expanded-${width}.png`,scale:'css',style:'nextjs-portal{display:none}'});
   await page.getByRole('button',{name:'Key statistics',exact:true}).click();
  }
  await page.goto('/matchday/900001');await expect(page.getByRole('region',{name:'Match statistics'})).toBeVisible();
  await expect(page.locator('[class*="lineups"] li')).toHaveCount(22);
  await expect(page.getByText('58%',{exact:true})).toBeVisible();await expect(page.getByText('Substitution · Leeds United · off → on')).toBeVisible();
  await capture(page,`match-${width}`);
  await page.getByRole('region',{name:'Match statistics'}).screenshot({path:`docs/phase-5c-evidence/statistics-${width}.png`,scale:'css'});
 }
 expect(fontRequests.length).toBeGreaterThan(0);expect(fontRequests.every(url=>['localhost','127.0.0.1'].includes(new URL(url).hostname))).toBe(true);
});
test('missing movement, form and next opponents stay explicitly unavailable',async({page})=>{
 const data=await (await page.request.get('/api/matchday')).json() as Matchday;
 for(const row of data.table!.rows){delete row.previousPosition;delete row.form;delete row.nextOpponent;}
 await page.route('**/api/matchday',r=>r.fulfill({json:data}));await page.goto('/matchday');
 const table=page.getByRole('table',{name:'League standings'});await expect(table.locator('tbody tr')).toHaveCount(20);
 if(page.viewportSize()!.width<700)await page.getByRole('button',{name:'All statistics',exact:true}).click();
 await expect(table.getByLabel('Position movement unavailable',{exact:true})).toHaveCount(20);
 await expect(table.getByTitle('Verified last-five sequence unavailable',{exact:true})).toHaveCount(20);
 await expect(table.getByTitle('Next opponent unavailable',{exact:true})).toHaveCount(20);
 await expect(table.getByLabel('Last five, oldest to newest')).toHaveCount(0);
 await expect(table.getByLabel('Next opponent:',{exact:false})).toHaveCount(0);
});
test('section links work from detail pages and direct bookmarked URLs after asynchronous data loads',async({page})=>{
 await page.goto('/matchday/900001');await expect(page.getByRole('region',{name:'Match statistics'})).toBeVisible();
 await page.getByRole('navigation',{name:'Matchday sections'}).getByRole('link',{name:'League Table',exact:true}).click();
 await expect(page).toHaveURL(/\/matchday#league-table$/);await expect(page.locator('#league-table')).toBeInViewport();
 await expect(page.getByRole('navigation',{name:'Matchday sections'}).getByRole('link',{name:'League Table',exact:true})).toHaveAttribute('aria-current','location');
 await page.goto('/matchday#fixtures');await expect(page.locator('#fixtures')).toBeInViewport();
 await expect(page.getByRole('navigation',{name:'Matchday sections'}).getByRole('link',{name:'Fixtures',exact:true})).toHaveAttribute('aria-current','location');
});
