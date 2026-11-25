import {expect,test} from './isolated-test';
import type {Page} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import type {PublicReviews} from '../../src/lib/reviews/types';
test.use({timezoneId:'Australia/Brisbane'});
test.beforeEach(async({page})=>{await page.addInitScript(()=>{sessionStorage.setItem('leedswire-next-fixture-seen','true');sessionStorage.setItem('leedswire-popup-dismissed','true');localStorage.setItem('leedswire:pwa:snooze-until',String(Date.now()+86400000));localStorage.setItem('leedswire:push:snooze-until',String(Date.now()+86400000));});});
async function capture(page:Page,name:string){
 await mkdir('docs/phase-6b-evidence',{recursive:true});await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'});});
 await page.waitForFunction(()=>scrollY===0&&Math.abs(document.querySelector('header')!.getBoundingClientRect().top)<1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`docs/phase-6b-evidence/${name}.png`,fullPage:true,scale:'css',style:'nextjs-portal{display:none}'});
}
async function feed(page:Page){return await(await page.request.get('/api/reviews')).json() as PublicReviews;}
function library(data:PublicReviews){
 // Browser-only synthetic layout coverage; never written to the match/review database.
 const titles=['A point and plenty to say.','One to put behind us.','Three points. No complaints.','A draw with a bit of drama.','A long afternoon away.','That’s more like it.'];
 data.reviews=[data.reviews[0],...titles.map((title,i)=>{
  const row=structuredClone(data.reviews[0]);row.id=String(910001+i);row.match.id=row.id;row.match.kickoff=new Date(Date.parse(data.reviews[0].match.kickoff!)-(i+1)*7*86400000).toISOString();row.content.title=title;
  row.match.away.name=`Synthetic opponent ${i+1}`;row.match.score={home:i%3===0?1:i%3===1?0:2,away:1,scope:'regular',regulation:null,penalties:null};row.match.events=[];row.match.coverage.events='unavailable';row.match.stats=[];return row;
 })];return data;
}
test('compact introduction, rounded feature, scoreboard and mobile layout preserve keyboard access',async({page},info)=>{
 const sizes=info.project.name==='desktop'?[[1920,1080],[1440,900]]:info.project.name==='tablet'?[[834,1194]]:[[390,844],[320,720]];
 for(const[width,height]of sizes){
  await page.setViewportSize({width,height});await page.goto('/review');const feature=page.getByRole('region',{name:'Featured match review'});await expect(feature).toBeVisible();
  await expect(page.getByText('Leeds through an Aussie lens',{exact:true})).toHaveCount(0);await expect(page.getByText('After the final whistle',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'The LeedsWire Review.'})).toBeVisible();await expect(page.getByRole('heading',{name:'Previous reviews',exact:true})).toBeVisible();
  await expect(feature.getByLabel('Leeds win',{exact:true})).toBeVisible();await expect(feature.getByLabel('Leeds United goalscorers')).toContainText('90+2′');await expect(feature.getByLabel('Northbridge Athletic goalscorers')).toContainText('61′');
  await expect(feature.getByRole('img',{name:'Presenter portrait pending'})).toBeVisible();await expect(feature.getByRole('complementary',{name:'Review presenter'})).toContainText('Fictional AI-generated presenter.');
  const frame=feature.locator('[class*="videoFrame"]');const box=await frame.boundingBox();expect(box!.width/box!.height).toBeCloseTo(9/16,2);if(width>1000)expect(box!.height).toBeLessThan(550);
  expect(await frame.evaluate(el=>getComputedStyle(el).overflow)).toBe('hidden');expect(await frame.evaluate(el=>parseFloat(getComputedStyle(el).borderRadius))).toBe(16);expect(await feature.evaluate(el=>parseFloat(getComputedStyle(el).borderRadius))).toBeCloseTo(18.4,1);
  await expect(page.locator('iframe')).toHaveCount(0);await expect(feature.getByText(/45–60 seconds/)).toHaveCount(0);
  await capture(page,`review-${width}`);
 }
 const archive=page.getByRole('region',{name:'Review archive'});await expect(archive.getByRole('button')).toHaveCount(1);await expect(archive.getByRole('button',{name:/Late drama/})).toHaveCount(0);
 const card=archive.getByRole('button').first();await card.focus();await expect(card).toBeFocused();expect(await card.evaluate(el=>getComputedStyle(el).outlineStyle)).not.toBe('none');await page.keyboard.press('Enter');
 await expect(page.getByRole('heading',{name:'A point and plenty to say.',exact:true})).toBeFocused();await page.getByRole('button',{name:'Back to latest ↗',exact:true}).click();await expect(page.getByRole('heading',{name:'Late drama. Proper Leeds.',exact:true})).toBeFocused();
 await page.getByRole('button',{name:'Preview demo',exact:true}).click();await expect(page.getByRole('status')).toContainText('No presenter video supplied');await expect(page.locator('iframe')).toHaveCount(0);
});
test('video library preserves chronological order, equal card sizes and responsive columns without duplicating the feature',async({page},info)=>{
 const data=library(await feed(page));await page.route('**/api/reviews',r=>r.fulfill({json:data}));await page.goto('/review');const archive=page.getByRole('region',{name:'Review archive'});const cards=archive.getByRole('button');await expect(cards).toHaveCount(6);
 await expect(cards.first()).toHaveAccessibleName('Watch A point and plenty to say.');await expect(cards.last()).toHaveAccessibleName('Watch That’s more like it.');
 const boxes=await cards.evaluateAll(els=>els.map(el=>({x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y,height:el.getBoundingClientRect().height})));
 const columns=boxes.filter(b=>Math.abs(b.y-boxes[0].y)<1).length;expect(columns).toBe(info.project.name==='desktop'?3:info.project.name==='tablet'?2:1);if(columns>1)expect(new Set(boxes.slice(0,columns).map(b=>Math.round(b.height))).size).toBe(1);
 const art=cards.first().locator('[class*="thumbnail"]').first(),box=await art.boundingBox();expect(box!.width/box!.height).toBeCloseTo(16/9,2);expect(await art.evaluate(el=>getComputedStyle(el).overflow)).toBe('hidden');expect(await art.evaluate(el=>parseFloat(getComputedStyle(el).borderRadius))).toBe(16);
 await expect(cards.first().getByText('Demo thumbnail',{exact:true})).toBeVisible();await expect(archive.getByLabel('Leeds draw',{exact:true})).toHaveCount(2);await expect(archive.getByLabel('Leeds loss',{exact:true})).toHaveCount(2);await expect(archive.getByLabel('Leeds win',{exact:true})).toHaveCount(2);
 await capture(page,`library-${info.project.name}`);
});
test('configured imagery clips correctly, failed images fall back, and external video still requires an explicit click',async({page})=>{
 const data=await feed(page);data.presenter.image='/images/favicon.png';data.reviews[0].content={...data.reviews[0].content,demoVideo:false,videoId:'AbCdEf_12-3',thumbnail:'/images/favicon.png'};data.reviews[1].content.thumbnail='/images/favicon.png';
 await page.route('**/api/reviews',r=>r.fulfill({json:data}));await page.goto('/review');const feature=page.getByRole('region',{name:'Featured match review'}),archive=page.getByRole('region',{name:'Review archive'});
 await expect(feature.getByRole('img',{name:'Review thumbnail',exact:true})).toBeVisible();const portrait=feature.getByRole('img',{name:data.presenter.name,exact:true});expect(await portrait.evaluate(el=>getComputedStyle(el).borderRadius)).toBe('50%');
 await expect(archive.locator('[data-artwork="image"]')).toHaveCount(1);expect(await archive.locator('[data-artwork="image"]>img').evaluate(el=>getComputedStyle(el).objectFit)).toBe('cover');
 await expect(page.locator('iframe')).toHaveCount(0);await page.getByRole('button',{name:'Load review video',exact:true}).click();await expect(page.locator('iframe')).toHaveAttribute('src',/autoplay=0&playsinline=1/);
 data.presenter.image='/images/review-design-missing.png';for(const review of data.reviews)review.content.thumbnail='/images/review-design-missing.png';await page.route('**/images/review-design-missing.png',r=>r.fulfill({status:404,body:''}));await page.reload();
 await expect(feature.getByRole('img',{name:'Presenter portrait pending'})).toBeVisible();await expect(feature.locator('[data-artwork="placeholder"]')).toHaveCount(1);await expect(archive.locator('[data-artwork="placeholder"]')).toHaveCount(1);
});
test('outcome badges handle away results and shootouts without mislabelling unresolved scores',async({page})=>{
 const data=await feed(page);data.reviews=[data.reviews[0]];await page.route('**/api/reviews',r=>r.fulfill({json:data}));const match=data.reviews[0].match;match.home.id='999';match.away.id='193';match.score={home:2,away:1,scope:'regular',regulation:null,penalties:null};
 await page.goto('/review');const feature=page.getByRole('region',{name:'Featured match review'});await expect(feature.getByLabel('Leeds loss',{exact:true})).toBeVisible();
 match.score={home:1,away:1,scope:'after_extra_time',regulation:{home:0,away:0},penalties:{home:3,away:4}};await page.reload();await expect(feature.getByLabel('Leeds win',{exact:true})).toBeVisible();await expect(feature.getByText('1–1',{exact:true})).toBeVisible();await expect(feature.getByText(/Penalties 3–4, separate/)).toBeVisible();
 match.score.scope='as_reported';await page.reload();await expect(feature.locator('[data-result]')).toHaveCount(0);await expect(feature.getByText('Reported score · score period not established')).toBeVisible();
 match.status='awarded';await page.reload();await expect(feature.locator('[data-result]')).toHaveCount(0);await expect(feature.getByText('Awarded result',{exact:true})).toBeVisible();
});
