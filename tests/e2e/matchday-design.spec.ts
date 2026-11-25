import { expect,test } from './isolated-test';
import { mkdir } from 'node:fs/promises';
import type { Page,TestInfo } from '@playwright/test';
import type { Matchday } from '../../src/lib/matchday/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{
 await mkdir('docs/phase-5b-evidence',{recursive:true});
 await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));});
});
async function capture(page:Page,name:string,info:TestInfo){
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.waitForFunction(()=>window.scrollY===0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`docs/phase-5b-evidence/${name}-${info.project.name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
}
test('editorial overview retains readable light surfaces, table, keyboard focus and mobile fit',async({page},info)=>{
 await page.goto('/matchday');await expect(page.getByRole('table',{name:'League standings'})).toBeVisible();
 const contrast=await page.locator('[class*="rowMeta"], [class*="rowMatch"], [class*="tableNote"], [class*="sectionLabel"]').evaluateAll(nodes=>{
  const luminance=(s:string)=>{const rgb=s.match(/[\d.]+/g)!.slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
  return nodes.map(node=>{let parent:Element|null=node,bg='';while(parent){bg=getComputedStyle(parent).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')break;parent=parent.parentElement;}const a=luminance(getComputedStyle(node).color),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});
 });
 expect(Math.min(...contrast)).toBeGreaterThanOrEqual(4.5);
 const fixture=page.getByRole('link',{name:/Kingsmere FC Postponed/});await fixture.focus();expect(await fixture.evaluate(el=>getComputedStyle(el).outlineStyle)).toBe('solid');
 await page.getByRole('heading',{name:'Matchday Centre',exact:true}).click();await capture(page,'matchday',info);
 await page.getByRole('table',{name:'League standings'}).screenshot({path:`docs/phase-5b-evidence/table-${info.project.name}.png`,scale:'css'});
 if(info.project.name==='mobile'){await page.setViewportSize({width:320,height:720});await capture(page,'matchday-narrow',info);}
});
test('detail and statistics retain all figures; positive colour only marks a confirmed Leeds win',async({page},info)=>{
 await page.goto('/matchday/900001');await expect(page.getByRole('region',{name:'Match statistics'})).toBeVisible();
 await expect(page.locator('[class*="positive"]')).toHaveText('Full time');
 await expect(page.getByText('58%',{exact:true})).toBeVisible();await expect(page.getByText('1.84',{exact:true})).toBeVisible();
 await capture(page,'detail',info);await page.getByRole('region',{name:'Match statistics'}).screenshot({path:`docs/phase-5b-evidence/stats-${info.project.name}.png`,scale:'css'});
 for(const [id,name] of [['900002','draw'],['900003','loss'],['900004','upcoming'],['900006','postponed']]){
  await page.goto(`/matchday/${id}`);await expect(page.getByRole('heading',{name:'Starting lineups',exact:true})).toBeVisible();await expect(page.locator('[class*="positive"]')).toHaveCount(0);await capture(page,name,info);
 }
 if(info.project.name==='mobile'){await page.setViewportSize({width:320,height:720});await page.goto('/matchday/900001');await expect(page.getByRole('region',{name:'Match statistics'})).toBeVisible();await capture(page,'detail-narrow',info);}
});
test('warning, unconfirmed, empty and failed-data states remain legible on the revised surfaces',async({page},info)=>{
 const data=await (await page.request.get('/api/matchday')).json() as Matchday;
 const row=data.matches.find(r=>r.match.id==='900001')!;row.confirmed=false;row.stale=true;row.issue='source_revision_conflict';row.match.stats=[];row.match.lineups={home:[],away:[]};
 await page.route('**/api/matchday',r=>r.fulfill({json:data}));await page.goto('/matchday/900001');
 await expect(page.getByText('Data under review',{exact:true})).toBeVisible();await expect(page.locator('[class*="positive"]')).toHaveCount(0);await capture(page,'missing-conflicting',info);
 data.matches=[];data.table=null;await page.goto('/matchday');await expect(page.getByText('Reliable standings are not currently available.')).toBeVisible();await capture(page,'empty',info);
 await page.unroute('**/api/matchday');await page.route('**/api/matchday',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));await page.reload();await expect(page.getByRole('alert',{name:'Matchday error'})).toBeVisible();await capture(page,'unavailable',info);
});
