import {test,expect} from '@playwright/test';

test('named estimates persist privately and restore the original inputs',async({page})=>{
  await page.goto('en/');
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
  await page.locator('#calculator-launch').click();
  await page.locator('#calc-model').selectOption('sahara-s10');
  await click('Next');
  for(const [id,value] of [['fuelPrice','71'],['electricityPrice','8'],['dryerPrice','3456789'],['elevatorTariff','150']]){
    const field=page.locator('#eng-'+id);
    await field.click();await field.fill(value);await field.press('Tab');
  }
  await click('Results');
  await page.locator('.recovery-chart summary').click();
  await expect(page.locator('.recovery-chart progress').first()).toBeVisible();
  await page.locator('.fuel-cases summary').click();
  await expect(page.locator('.fuel-cases .insight-row')).toHaveCount(3);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
  await click('Copy summary');
  await expect(page.locator('.season-insights textarea')).toHaveValue(/S10.*[\s\S]*Seasonal savings/);
  await page.locator('.recent-seasons summary').click();
  await page.locator('.recent-row input').fill('Farm A');
  await expect(page.locator('.recent-row input')).toHaveValue('Farm A');
  expect(page.url()).not.toContain('Farm');
  await page.reload();
  await page.locator('#calculator-launch').click();
  await page.locator('#calc-model').selectOption('sahara-s9');
  await page.locator('.recent-seasons summary').click();
  await expect(page.locator('.recent-row input')).toHaveValue('Farm A');
  await page.locator('.recent-row button').first().click();
  await expect(page.locator('#calculator-result')).toBeVisible();
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s10');
  await page.locator('.recent-seasons summary').click();
  await page.locator('.recent-row button').last().click();
  await expect(page.locator('.recent-seasons')).toHaveCount(0);
});

test('search FAQ by answer and compare six models for another crop',async({page})=>{
  await page.goto('en/');
  const query=page.locator('.faq-search input');
  await query.fill('recovery');
  await expect(page.locator('.faq-topic[open]')).toHaveCount(1);
  await expect(page.locator('.faq-list summary').first()).toBeVisible();
  await query.fill('zzzzzzz');
  await expect(page.locator('.faq-search output')).toContainText('No matches');
  await page.locator('.faq-search button').click();
  await expect(page.locator('.faq-topic')).toHaveCount(3);
  await page.locator('.model-chart summary').click();
  const rates=page.locator('.model-chart .insight-row b');
  await expect(rates).toHaveCount(6);
  const before=await rates.allTextContents();
  await page.locator('.model-chart select').selectOption({index:1});
  expect(await rates.allTextContents()).not.toEqual(before);
});
