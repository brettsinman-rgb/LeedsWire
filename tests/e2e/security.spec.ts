import { expect, test } from './isolated-test';

test('administrative APIs reject missing and forged sessions', async ({ request }) => {
  for (const route of ['/api/admin/ads/update','/api/admin/ads/creatives/update','/api/admin/ads/creatives/upload','/api/debug/push/test','/api/debug/push/daily-brief','/api/debug/push/full-time','/api/debug/push/full-time/test']) {
    expect((await request.post(route,{data:{},headers:{cookie:'leedswire_admin=v1.forged'}})).status()).toBe(401);
  }
  for (const route of ['/api/debug/sources','/api/debug/api-football','/api/debug/footballdata-io']) expect((await request.get(route)).status()).toBe(401);
});

test('public mutations reject malformed, oversized, cross-site and unsafe push inputs', async ({ request }) => {
  for (const route of ['/api/push/subscribe','/api/push/unsubscribe','/api/article-ratings']) {
    expect((await request.post(route,{data:'{bad',headers:{'content-type':'application/json'}})).status()).toBe(400);
    expect((await request.post(route,{data:'x'.repeat(9000),headers:{'content-type':'application/json'}})).status()).toBe(413);
    expect((await request.post(route,{data:{},headers:{origin:'https://attacker.invalid'}})).status()).toBe(403);
  }
  expect((await request.post('/api/push/subscribe',{data:{endpoint:'https://127.0.0.1/private',keys:{auth:'bad',p256dh:'bad'}}})).status()).toBe(400);
});

test('push preferences and removal require subscription proof', async ({ request }, info) => {
  const endpoint=`https://fcm.googleapis.com/fcm/send/fixture-${info.project.name}`;
  const keys={p256dh:Buffer.concat([Buffer.from([4]),Buffer.alloc(64,1)]).toString('base64url'),auth:Buffer.alloc(16,2).toString('base64url')};
  expect((await request.post('/api/push/subscribe',{data:{endpoint,keys}})).status()).toBe(200);
  const statusUrl=`/api/push/status?endpoint=${encodeURIComponent(endpoint)}`;
  expect((await (await request.get(statusUrl)).json()).subscribed).toBe(false);
  expect((await (await request.get(statusUrl,{headers:{'x-leedswire-push-auth':keys.auth}})).json()).subscribed).toBe(true);
  expect((await request.post('/api/push/subscribe',{data:{endpoint,keys:{...keys,auth:Buffer.alloc(16,9).toString('base64url')}}})).status()).toBe(403);
  expect((await request.post('/api/push/unsubscribe',{data:{endpoint}})).status()).toBe(403);
  expect((await request.post('/api/push/unsubscribe',{data:{endpoint},headers:{'x-leedswire-push-auth':keys.auth}})).status()).toBe(200);
  expect((await (await request.get(statusUrl,{headers:{'x-leedswire-push-auth':keys.auth}})).json()).subscribed).toBe(false);
});

test('administrator session persists across reload and new tabs; logout revokes it and cross-site writes fail', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel('Password',{exact:true}).fill('e2e-admin');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page).toHaveURL(/\/admin\/ads$/);
  const cookie=(await page.context().cookies()).find(c=>c.name==='leedswire_admin')!;
  expect(cookie.httpOnly).toBe(true);expect(cookie.sameSite).toBe('Lax');
  await page.reload();
  await expect(page.getByRole('heading',{name:'Advertising Controls',exact:true})).toBeVisible();
  const otherTab=await page.context().newPage();
  await otherTab.goto('/admin/ads');
  await expect(otherTab.getByRole('heading',{name:'Advertising Controls',exact:true})).toBeVisible();
  expect((await page.context().cookies()).find(c=>c.name==='leedswire_admin')?.value).toBe(cookie.value);
  expect((await page.context().request.post('/api/admin/ads/update',{data:{settingKey:'POPUP_ENABLED',settingValue:false},headers:{origin:'https://attacker.invalid'}})).status()).toBe(403);
  for (const data of [null,{creativeId:123,action:'delete'},{creativeId:'malformed',action:'activate'}]) {
    expect((await page.context().request.post('/api/admin/ads/creatives/update',{data:JSON.stringify(data),headers:{'content-type':'application/json'}})).status()).toBe(400);
  }
  await page.getByRole('button',{name:'Logout'}).click();
  await expect(page).toHaveURL(/loggedOut=1/);
  await otherTab.reload();
  await expect(otherTab).toHaveURL(/\/admin\/login$/);
  await otherTab.close();
  expect((await page.context().request.post('/api/admin/ads/update',{data:{},headers:{cookie:`${cookie.name}=${cookie.value}`}})).status()).toBe(401);
});

test('public subscription throttling returns 429 with retry guidance',async({request},info)=>{
  const headers={'x-forwarded-for':`192.0.2.${['desktop','tablet','mobile'].indexOf(info.project.name)+1}`};
  for(let attempt=1;attempt<=21;attempt++) {
    const response=await request.post('/api/push/subscribe',{data:{},headers});
    expect(response.status()).toBe(attempt<=20?400:429);
    if(attempt===21) expect(response.headers()['retry-after']).toBe('900');
  }
});
