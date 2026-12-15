import {test,expect} from '@playwright/test';

test('switching a linked dryer updates the specifications, print view and calculator',async({page})=>{
  await page.goto('en/?model=sahara-s9');
  const picker=page.getByRole('combobox',{name:'Switch model'});
  await picker.selectOption('sahara-s12');
  await expect(page).toHaveURL(/model=sahara-s12/);
  await expect(page.locator('.model-drawer [data-slot="dialog-title"]')).toHaveText('S12');
  await expect(page.locator('.model-print-sheet h1')).toContainText('S12');
  await expect(page.locator('.model-specs dd').first()).toContainText('11 t/h');
  await page.getByRole('button',{name:'Calculate for S12'}).click();
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s12');
  await page.getByRole('button',{name:'Next',exact:true}).click();
  const progress=page.locator('.price-progress progress');
  await expect(progress).toHaveJSProperty('value',0);
  await page.locator('#eng-electricityPrice').fill('8');
  await expect(progress).toHaveJSProperty('value',1);
  await page.locator('#eng-electricityPrice').fill('-1');
  await expect(progress).toHaveJSProperty('value',0);
});
