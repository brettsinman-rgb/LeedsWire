import { expect,test } from './isolated-test';
import type { Page,BrowserContext } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
let cookies:Awaited<ReturnType<BrowserContext['cookies']>>|undefined;
async function login(page:Page){
 if(cookies)await page.context().addCookies(cookies);
 else{await page.goto('/admin/login');await page.getByLabel('Password',{exact:true}).fill('e2e-admin');await page.getByRole('button',{name:'Sign in'}).click();await expect(page).toHaveURL(/\/admin\/ads$/);cookies=(await page.context().cookies()).filter(c=>c.name==='leedswire_admin');}
}
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{await page.addInitScript(()=>{localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));localStorage.setItem('leedswire:push:snooze-until',String(Date.now()+86400000));});});
test('private summary page and API require authentication; public match data excludes summaries',async({page})=>{
 await page.goto('/admin/matchday');await expect(page).toHaveURL(/\/admin\/login$/);
 expect((await page.request.get('/api/admin/matchday')).status()).toBe(401);
 const data=await (await page.request.get('/api/matchday')).json();expect(data.matches.every((r:{summary:unknown})=>r.summary===null)).toBe(true);
});
test('read-only admin screen presents existing win, draw and loss summaries without writes',async({page},info)=>{
 await login(page);const methods:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))methods.push(r.method());});
 await page.goto('/admin/matchday');await expect(page.getByText('Leeds win · Confirmed summary',{exact:true})).toBeVisible();
 await expect(page.getByRole('note')).toContainText('SYNTHETIC TEST MATCHES');await expect(page.getByRole('heading',{name:'Supported talking points'})).toBeVisible();
 await expect(page.getByRole('region',{name:'Summary statistics'})).toBeVisible();await expect(page.getByText('58%',{exact:true})).toBeVisible();
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content',/noindex/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await mkdir('docs/phase-5b-evidence',{recursive:true});await page.screenshot({path:`docs/phase-5b-evidence/summary-${info.project.name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
 for(const [id,result] of [['900002','draw'],['900003','loss']]){await page.getByLabel('Completed match').selectOption(id);await expect(page.getByText(`Leeds ${result} · Confirmed summary`,{exact:true})).toBeVisible();await expect(page.locator('[class*="positive"]')).toHaveCount(0);}
 expect(methods.length).toBeGreaterThan(0);expect(methods.every(method=>method==='GET')).toBe(true);
});
test('unverified summaries withhold review facts; polling refreshes and session expiry clears private content',async({page})=>{
 await login(page);const data=await (await page.request.get('/api/admin/matchday')).json();const row=data.matches.find((r:{match:{id:string}})=>r.match.id==='900001');
 row.confirmed=false;let expired=false;
 await page.route('**/api/admin/matchday',route=>{if(expired)return route.fulfill({status:401,json:{error:'Unauthorized'}});return route.fulfill({json:data});});
 await page.clock.install();await page.goto('/admin/matchday');await expect(page.getByText('Summary awaiting verification',{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Supported talking points'})).toHaveCount(0);
 row.confirmed=true;await page.clock.runFor(61000);await expect(page.getByText('Leeds win · Confirmed summary',{exact:true})).toBeVisible();
 expired=true;await page.clock.runFor(61000);await expect(page.getByRole('alert',{name:'Summary error'})).toContainText('session has expired');await expect(page.getByRole('region',{name:'Summary statistics'})).toHaveCount(0);await expect(page.getByLabel('Completed match')).toHaveCount(0);await page.clock.resume();
});
