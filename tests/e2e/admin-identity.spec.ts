import { expect, test } from './isolated-test';
test.beforeEach(async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('leedswire:pwa:snooze-until', String(Date.now() + 86400000)));
});
test('Supabase identity with MFA opens advertising controls without a legacy password',async({page})=>{
  await page.goto('/admin/login');
  await page.getByLabel('Email',{exact:true}).fill('owner@example.invalid');
  await page.getByLabel('Password',{exact:true}).fill('identity-test-password');
  await page.getByLabel('Authenticator code',{exact:true}).fill('000000');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByText('Sign-in failed.',{exact:false})).toBeVisible();
  await page.getByLabel('Email',{exact:true}).fill('owner@example.invalid');
  await page.getByLabel('Password',{exact:true}).fill('identity-test-password');
  await page.getByLabel('Authenticator code',{exact:true}).fill('123456');
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page).toHaveURL(/\/admin\/ads$/);
  await expect(page.getByRole('heading',{name:'Advertising Controls'})).toBeVisible();
  await page.getByRole('button',{name:'Logout'}).click();
  await expect(page).toHaveURL(/loggedOut=1/);
});

test('login attempts are throttled before further password checks',async({page},info)=>{
  for(let attempt=1;attempt<=11;attempt++) {
    await page.goto('/admin/login');
    await page.getByLabel('Email',{exact:true}).fill(`throttle-${info.project.name}@example.invalid`);
    await page.getByLabel('Password',{exact:true}).fill('wrong-password');
    await page.getByRole('button',{name:'Sign in'}).click();
    await expect(page).toHaveURL(attempt<=10?/error=invalid/:/error=limited/);
  }
});
