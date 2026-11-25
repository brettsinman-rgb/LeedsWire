import { chromium } from '@playwright/test';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const results=[];
try {
  const html=await readFile('docs/phase-3b-challenges.html','utf8');
  for(const [label,width,height] of [['desktop',1280,900],['mobile',375,812]]) {
    const page=await browser.newPage({viewport:{width,height}}),errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{requests.push(route.request().url());return route.abort();});
    await page.setContent(html);
    assert.equal(await page.locator('article').count(),10);
    assert.equal(await page.locator('button').count(),30);
    assert.equal(await page.locator('button[data-correct="true"]').count(),10);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    const first=page.locator('article').first();
    await first.locator('button[data-correct="true"]').click();
    assert.match(await first.locator('.feedback').innerText(),/Correct/);
    assert.equal(await first.locator('button:disabled').count(),3);
    assert.equal(await first.locator('details').getAttribute('open'),'');
    const second=page.locator('article').nth(1);
    await second.locator('button[data-correct="false"]').first().click();
    assert.match(await second.locator('.feedback').innerText(),/Not this time/);
    assert.equal(await page.locator('article a[href="https://creativecommons.org/licenses/by-sa/4.0/"]').count(),10);
    await page.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=false);scrollTo(0,0);});
    await mkdir('docs/phase-3b-evidence',{recursive:true});
    await page.screenshot({path:`docs/phase-3b-evidence/cards-${label}.png`});
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    results.push({viewport:label,width,height,cards:10,buttons:30,correctAnswers:10,overflow:false,interactions:'PASS',networkRequests:0,pageErrors:0});
    await page.close();
  }
} finally {await browser.close();}
await writeFile('docs/phase-3b-evidence/card-checks.json',JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));
