import {test,expect} from './isolated-test';
// Isolated presentation test only: local synthetic responses exercise the provider label.
// No real provider access and no publication of synthetic responses.
test('provider attribution covers Matchday, details, Review, homepage and Predictor',async({page})=>{
 await page.addInitScript(()=>{sessionStorage.setItem('leedswire-popup-dismissed','true');sessionStorage.setItem('leedswire-next-fixture-seen','true');});
 for(const endpoint of ['matchday','reviews','predictor'])await page.route(`**/api/${endpoint}*`,async route=>{const response=await route.fetch();const json=await response.json();await route.fulfill({json:{...json,mode:'provider'}});});
 for(const path of ['/matchday','/matchday/900001','/review','/','/play/score-predictor']){
  await page.goto(path);await expect(page.getByRole('link',{name:'Footballdata.io',exact:true}).first()).toBeVisible();
  await expect(page.getByRole('link',{name:'Footballdata.io',exact:true}).first()).toHaveAttribute('href','https://footballdata.io/');
 }
});
