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

for(const en of [true,false])test('gallery keeps the current dryer in view and returns without changing the calculation '+en,async({page})=>{
  await page.goto(en?'en/':'./');
  await page.locator('.hero-calculator').click();
  await page.locator('#calc-model').selectOption('sahara-s16');
  await page.locator('#eng-volume').fill('850');
  if(await page.locator('.calculator-model-options:not([open])').count())await page.locator('.calculator-model-options summary').click();
  await page.locator('.calculator-browse-models').click();
  const selected=page.locator('#gallery-sahara-s16');
  await expect(selected.locator('h3')).toBeInViewport();
  await selected.locator('.model-specifications-button').click();
  await page.locator('.detail-model-switch').selectOption('sahara-s10');
  await page.locator('.model-drawer .dialog-back').click();
  await expect(page.locator('#gallery-sahara-s10 h3')).toBeInViewport();
  await page.locator('.gallery-resume').click();
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s16');
  await expect(page.locator('#eng-volume')).toHaveValue('850');
});
