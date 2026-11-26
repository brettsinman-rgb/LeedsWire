import { expect,test } from './isolated-test';
import { mkdir } from 'node:fs/promises';
import type { Matchday } from '../../src/lib/matchday/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));});});
test('Matchday shows labelled fixtures, local time, countdown, latest result and reliable table',async({page},info)=>{
 const response=page.waitForResponse('**/api/matchday');await page.goto('/matchday');const data=await (await response).json() as Matchday;
 await expect(page.getByRole('heading',{name:'Matchday Centre',exact:true})).toBeVisible();await expect(page.getByRole('note')).toContainText('SYNTHETIC TEST MATCHES');
 await expect(page.getByRole('heading',{name:'Next fixture',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Latest result',exact:true})).toBeVisible();
 await expect(page.getByRole('table',{name:'League standings'})).toBeVisible();await expect(page.getByRole('link',{name:/Kingsmere FC Postponed/})).toBeVisible();
 const next=data.matches.find(r=>r.match.id==='900004')!;const date=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Australia/Brisbane',timeZoneName:'short'}).format(new Date(next.match.kickoff!));await expect(page.getByText(date,{exact:true}).first()).toBeVisible();
 const clock=page.getByLabel('Match countdown');await expect(clock).toHaveText(/\d+d \d\d:\d\d:\d\d/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await mkdir('docs/phase-5-evidence',{recursive:true});await page.screenshot({path:`docs/phase-5-evidence/matchday-${info.project.name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
});
test('detail pages render scorers, stoppage time, starting XIs, substitutions, cards and comparison bars',async({page},info)=>{
 await page.goto('/matchday/900001');await expect(page.getByRole('heading',{name:'Match stats',exact:true})).toBeVisible();
 await expect(page.getByText('90+2′',{exact:true})).toBeVisible();await expect(page.getByText('Substitution · Leeds United · off → on')).toBeVisible();
 await expect(page.getByText('Yellow card · Northbridge Athletic')).toBeVisible();
 await expect(page.getByRole('heading',{name:'Starting lineups',exact:true})).toBeVisible();expect(await page.locator('[class*="lineups"] li').count()).toBe(22);
 await expect(page.getByText('Possession',{exact:true})).toBeVisible();await expect(page.getByText('58%',{exact:true})).toBeVisible();
 await page.screenshot({path:`docs/phase-5-evidence/detail-${info.project.name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
 await page.goto('/matchday/900002');await expect(page.getByText('Red card · Riverside Rovers')).toBeVisible();
 await page.goto('/matchday/900006');await expect(page.getByText('Postponed',{exact:true})).toBeVisible();await expect(page.getByLabel('Match countdown')).toHaveCount(0);await expect(page.getByText('Confirmed starting XI unavailable.')).toHaveCount(2);
});
test('missing, stale, conflicting, abandoned, extra-time and penalty data remain explicit',async({page},info)=>{
 const data=await (await page.request.get('/api/matchday')).json() as Matchday,row=data.matches.find(r=>r.match.id==='900001')!;
 row.match.stats=[];row.match.lineups={home:[],away:[]};row.stale=true;row.issue='source_revision_conflict';row.match.warnings=['scorers_do_not_reconcile'];row.match.status='abandoned';
 await page.route('**/api/matchday',r=>r.fulfill({json:data}));await page.goto('/matchday/900001');
 await expect(page.getByText('Data under review',{exact:true})).toBeVisible();await expect(page.getByText(/Verified statistics are not available/)).toBeVisible();await expect(page.getByText(/Updates are delayed/)).toBeVisible();
 row.match.status='finished';row.issue=null;row.stale=false;row.match.score={home:1,away:1,scope:'after_extra_time',regulation:{home:0,away:0},penalties:{home:4,away:3}};
 await page.reload();await expect(page.getByText(/After extra time · 90 mins 0–0/)).toBeVisible();await expect(page.getByText(/Penalties 4–3 · separate/)).toBeVisible();
 await page.screenshot({path:`docs/phase-5-evidence/edge-states-${info.project.name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
 await page.unroute('**/api/matchday');await page.route('**/api/matchday',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));await page.reload();await expect(page.getByRole('alert',{name:'Matchday error'})).toContainText('temporarily unavailable');
});
test('automatic refresh updates status while cron and summary APIs require authorization',async({page})=>{
 const data=await (await page.request.get('/api/matchday')).json() as Matchday;let calls=0;
 await page.route('**/api/matchday',r=>{calls++;if(calls>1){const row=data.matches.find(r=>r.match.id==='900004')!;row.match.status='postponed';row.match.kickoff=null;}return r.fulfill({json:data});});
 await page.clock.install();await page.goto('/matchday/900004');await expect(page.getByLabel('Match countdown')).toBeVisible();await page.clock.runFor(61000);await expect(page.getByText('Postponed',{exact:true})).toBeVisible();await expect(page.getByLabel('Match countdown')).toHaveCount(0);
 expect((await page.request.get('/api/cron/matchday')).status()).toBe(401);expect((await page.request.get('/api/admin/matchday')).status()).toBe(401);
 await page.clock.resume();await page.goto('/');await page.locator('header').first().getByRole('link',{name:'Matchday',exact:true}).click();await expect(page).toHaveURL(/\/matchday$/);
});
