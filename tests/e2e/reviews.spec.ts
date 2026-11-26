import {expect,test} from './isolated-test';
import type {Cookie,Page} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import type{AdminReviews,PublicReviews}from '../../src/lib/reviews/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));localStorage.setItem('leedswire:push:snooze-until',String(Date.now()+86400000));});});
// Reuse one normally authenticated session across viewport workers in the isolated copy.
// Keep the production login limits intact; testing each editor action need not sign in again.
async function login(page:Page){
 const sessionFile='.review-test-session.json';
 try{
  const cookies=JSON.parse(await readFile(sessionFile,'utf8')) as Cookie[];
  await page.context().addCookies(cookies);
  if((await page.request.get('/api/admin/reviews')).ok())return;
  await page.context().clearCookies();
 }catch(error){if(!(error instanceof Error&&'code' in error&&error.code==='ENOENT'))throw error;}
 await page.goto('/admin/login');await page.getByLabel('Password',{exact:true}).fill('e2e-admin');await page.getByRole('button',{name:'Sign in'}).click();await expect(page).toHaveURL(/\/admin\/ads$/);
 await writeFile(sessionFile,JSON.stringify(await page.context().cookies()),{mode:0o600});
}
async function capture(page:Page,name:string){await mkdir('docs/phase-6-evidence',{recursive:true});await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'});});await page.waitForFunction(()=>scrollY===0&&(getComputedStyle(document.querySelector('header')!).position!=='fixed'||Math.abs(document.querySelector('header')!.getBoundingClientRect().top)<1));expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:`docs/phase-6-evidence/${name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});}
test('public reviews show linked verified facts, disclosure, reverse chronology and responsive 9:16 presentation',async({page},info)=>{
 const sizes=info.project.name==='desktop'?[[1440,900],[1920,1080]]:info.project.name==='tablet'?[[834,1194]]:[[390,844],[320,720]];
 for(const[width,height]of sizes){await page.setViewportSize({width,height});await page.goto('/review');await expect(page.getByRole('region',{name:'Featured match review'})).toBeVisible();await expect(page.getByText('90 minutes of football. 60 seconds of Aussie banter.')).toBeVisible();
 await expect(page.locator('iframe')).toHaveCount(0);await expect(page.getByRole('note')).toContainText('Synthetic matches');await expect(page.getByText('Fictional AI-generated presenter. Videos created and approved by LeedsWire.')).toBeVisible();await expect(page.getByRole('link',{name:'Full match details & statistics ↗'})).toHaveAttribute('href','/matchday/900001');
 const box=await page.locator('[class*="videoFrame"]').boundingBox();expect(box!.width/box!.height).toBeCloseTo(9/16,2);if(width>1000)expect(box!.height).toBeLessThan(550);
 await page.getByText('Match stats',{exact:true}).click();await expect(page.getByRole('group',{name:'Possession',exact:true})).toContainText('58%');await expect(page.getByRole('group',{name:'Possession',exact:true})).toContainText('42%');await page.getByText('Match stats',{exact:true}).click();
 await capture(page,`review-${width}`);
 }
 const data=await(await page.request.get('/api/reviews')).json() as PublicReviews;expect(data.reviews.map(r=>r.id)).toEqual(['900001','900002']);expect(JSON.stringify(data)).not.toContain('DEMONSTRATION SCRIPT');
 await expect(page.getByRole('region',{name:'Review archive'}).getByRole('button')).toHaveCount(1);await page.getByRole('button',{name:/A point and plenty to say/}).click();await expect(page.getByRole('region',{name:'Featured match review'}).getByRole('heading',{name:'A point and plenty to say.'})).toBeVisible();await expect(page.getByRole('link',{name:'Full match details & statistics ↗'})).toHaveAttribute('href','/matchday/900002');
});
test('season filtering handles multiple seasons and empty or unavailable archives',async({page})=>{
 const data=await(await page.request.get('/api/reviews')).json() as PublicReviews;data.reviews[1].match.kickoff='2025-11-12T15:00:00Z';data.reviews[1].match.season={...data.reviews[1].match.season,id:'older-demo',label:'2025/26'};
 await page.route('**/api/reviews',r=>r.fulfill({json:data}));await page.goto('/review');await page.getByLabel('Season',{exact:true}).selectOption('older-demo');await expect(page.getByRole('region',{name:'Review archive'}).getByRole('button')).toHaveCount(0);await expect(page.getByRole('heading',{name:'A point and plenty to say.',exact:true}).first()).toBeVisible();
 data.reviews=[];await page.reload();await expect(page.getByRole('heading',{name:'The next verdict is on its way.'})).toBeVisible();await page.unroute('**/api/reviews');await page.route('**/api/reviews',r=>r.fulfill({status:503,json:{error:'Unavailable'}}));await page.reload();await expect(page.getByRole('alert',{name:'Review error'})).toContainText('temporarily unavailable');
});
test('private studio requires authentication and rejects cross-site, malformed, oversized and stale writes',async({page})=>{
 await page.goto('/admin/matchday/reviews');await expect(page).toHaveURL(/\/admin\/login$/);expect((await page.request.get('/api/admin/reviews')).status()).toBe(401);expect((await page.request.post('/api/admin/reviews',{data:{action:'save'}})).status()).toBe(401);
 await login(page);const current=await(await page.request.get('/api/admin/reviews')).json() as AdminReviews;const row=current.matches[0];
 expect((await page.request.post('/api/admin/reviews',{headers:{origin:'https://attacker.invalid'},data:{action:'unpublish',id:row.id,version:row.version}})).status()).toBe(403);
 expect((await page.request.post('/api/admin/reviews',{data:{action:'unpublish',id:row.id,version:999999}})).status()).toBe(409);
 expect((await page.request.post('/api/admin/reviews',{headers:{'content-type':'text/plain'},data:'x'})).status()).toBe(415);
 expect((await page.request.post('/api/admin/reviews',{data:{script:'x'.repeat(40000)}})).status()).toBe(413);
 expect((await page.request.post('/api/admin/reviews',{data:{action:'publish',id:row.id,version:row.version,matchRevision:row.revision,approved:false}})).status()).toBe(400);
});
test('owner workflow copies facts, saves and previews scripts, embeds YouTube, publishes, edits and unpublishes without duplicates',async({page},info)=>{
 await login(page);await page.goto('/admin/matchday/reviews');await expect(page.getByRole('textbox',{name:'Review title',exact:true})).toBeVisible();await capture(page,`studio-${info.project.name}`);
 await page.getByLabel('Completed match',{exact:true}).selectOption('900003');
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text:string)=>{sessionStorage.setItem('copied-review-facts',text);}}});});
 await page.getByRole('button',{name:'Copy structured match information',exact:true}).click();const copied=JSON.parse((await page.evaluate(()=>sessionStorage.getItem('copied-review-facts')))!);expect(copied.match.id).toBe('900003');expect(copied.match.score.away).toBe(2);expect(copied.summary.readyForReview).toBe(true);
 await page.getByRole('textbox',{name:'Review title',exact:true}).fill('Demo review for owner acceptance');await page.getByRole('textbox',{name:'Completed script',exact:true}).fill('Synthetic demonstration: Leeds lost 0–2 to Westhaven City. This private script is written by the owner.');await page.getByRole('textbox',{name:'YouTube video URL',exact:true}).fill('https://youtu.be/AbCdEf_12-3');await page.getByRole('textbox',{name:'Optional thumbnail URL',exact:true}).fill('/images/favicon.png');
 await page.getByRole('button',{name:'Save draft',exact:true}).click();await expect(page.getByRole('status')).toContainText('Draft saved');expect((await(await page.request.get('/api/reviews')).json()).reviews.some((r:{id:string})=>r.id==='900003')).toBe(false);
 await page.getByRole('button',{name:'Preview review',exact:true}).click();const preview=page.getByRole('region',{name:'Private review preview'});await expect(preview).toBeVisible();await expect(preview.locator('iframe')).toHaveCount(0);await capture(page,`studio-preview-${info.project.name}`);
 await preview.getByRole('button',{name:'Load review video',exact:true}).click();await expect(preview.locator('iframe')).toHaveAttribute('src','https://www.youtube-nocookie.com/embed/AbCdEf_12-3?autoplay=0&playsinline=1&rel=0');await expect(preview.locator('iframe')).toHaveAttribute('referrerpolicy','strict-origin-when-cross-origin');
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Publish approved review',exact:true}).click();await expect(page.getByRole('status')).toContainText('Review published');let publicData=await(await page.request.get('/api/reviews')).json();expect(publicData.reviews.filter((r:{id:string})=>r.id==='900003')).toHaveLength(1);expect(JSON.stringify(publicData)).not.toContain('This private script');
 await page.getByRole('textbox',{name:'Review title',exact:true}).fill('Revised but private title');await page.getByRole('button',{name:'Save draft',exact:true}).click();await expect(page.getByRole('status')).toContainText('Draft saved');publicData=await(await page.request.get('/api/reviews')).json();expect(publicData.reviews.find((r:{id:string})=>r.id==='900003').content.title).toBe('Demo review for owner acceptance');
 await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Publish approved replacement',exact:true}).click();await expect(page.getByRole('status')).toContainText('Review published');publicData=await(await page.request.get('/api/reviews')).json();expect(publicData.reviews.find((r:{id:string})=>r.id==='900003').content.title).toBe('Revised but private title');expect(publicData.reviews.filter((r:{id:string})=>r.id==='900003')).toHaveLength(1);
 await page.getByRole('button',{name:'Unpublish review',exact:true}).click();await expect(page.getByRole('status')).toContainText('unpublished');expect((await(await page.request.get('/api/reviews')).json()).reviews.some((r:{id:string})=>r.id==='900003')).toBe(false);
});
test('presenter configuration, corrected-match warning and session expiry preserve the privacy boundary',async({page})=>{
 await login(page);await page.goto('/admin/matchday/reviews');await page.getByText('Presenter identity',{exact:true}).click();await page.getByRole('textbox',{name:'Presenter name',exact:true}).fill('The LeedsWire presenter');await page.getByRole('textbox',{name:'Introduction',exact:true}).fill('A fictional Australian Leeds fan. A bit of cheek, a lot of Leeds.');await page.getByRole('button',{name:'Update presenter profile',exact:true}).click();await expect(page.getByRole('status')).toContainText('Presenter profile updated');
 const data=await(await page.request.get('/api/admin/reviews')).json() as AdminReviews;data.matches[0].ready=false;data.matches[0].needsReview=true;let expired=false;await page.route('**/api/admin/reviews',r=>r.fulfill({status:expired?401:200,json:expired?{error:'Unauthorized'}:data}));await page.clock.install();await page.reload();await expect(page.getByText(/underlying match has changed/)).toBeVisible();await expect(page.getByRole('button',{name:'Publish approved replacement',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Copy structured match information',exact:true})).toHaveCount(0);
 expired=true;await page.clock.runFor(61000);await expect(page.getByRole('alert',{name:'Studio error'})).toContainText('session has expired');await expect(page.getByRole('textbox',{name:'Completed script',exact:true})).toHaveCount(0);await page.clock.resume();
});
test('public embeds load only on request and the archive refreshes when publication changes',async({page})=>{
 const data=await(await page.request.get('/api/reviews')).json() as PublicReviews;data.reviews[0].content={...data.reviews[0].content,demoVideo:false,videoId:'AbCdEf_12-3'};let youtubeRequests=0;page.on('request',r=>{if(new URL(r.url()).hostname==='www.youtube-nocookie.com')youtubeRequests++;});
 await page.route('**/api/reviews',r=>r.fulfill({json:data}));await page.clock.install();await page.goto('/review');await expect(page.getByRole('button',{name:'Load review video',exact:true})).toBeVisible();expect(youtubeRequests).toBe(0);await page.getByRole('button',{name:'Load review video',exact:true}).click();await expect(page.locator('iframe')).toHaveAttribute('src',/youtube-nocookie\.com\/embed\/AbCdEf_12-3\?autoplay=0/);expect(youtubeRequests).toBe(1);
 data.reviews.shift();await page.clock.runFor(61000);await expect(page.getByRole('region',{name:'Review archive'}).getByRole('button')).toHaveCount(0);await expect(page.locator('iframe')).toHaveCount(0);await page.clock.resume();
});
