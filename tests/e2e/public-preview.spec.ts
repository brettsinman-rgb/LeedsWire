import {expect,test} from './isolated-test';
test('existing public advertising preview remains available',async({page})=>{
  await page.addInitScript(()=>{sessionStorage.setItem('leedswire-popup-dismissed','true');sessionStorage.setItem('leedswire-next-fixture-seen','true');});
  expect((await page.goto('/ad-preview'))?.status()).toBe(200);
  await expect(page.getByRole('heading',{name:'Homepage ads',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Media ads',exact:true})).toBeVisible();
});
