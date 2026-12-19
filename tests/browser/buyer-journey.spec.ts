import {test,expect} from '@playwright/test';

test('finder explains the recommendation and passes grain and time to the detailed calculator',async({page})=>{
  await page.goto('en/');
  await page.locator('.hero a[href="#products"]').click();
  const finder=page.locator('.dryer-finder');
  await finder.locator('input').first().fill('850');
  await finder.locator('input').last().fill('125');
  await expect(finder.locator('h3')).toContainText('S9');
  await finder.locator('input').last().fill('1');
  await expect(finder).toContainText('None of the six');
  await finder.locator('input').last().fill('124');
  await expect(finder.locator('h3')).toContainText('S10');
  const quote=finder.locator('.quote-draft');
  await quote.locator('summary').click();
  const draft=quote.locator('textarea');
  await expect(draft).toHaveValue(/S10/);
  expect(await draft.inputValue()).toContain('850');
  await draft.fill('Custom request');
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
  await quote.locator('button').click();
  await expect(quote.locator('output')).toContainText('Text selected');
  await finder.locator('select').selectOption({index:1});
  await expect(finder).toContainText('14%');
  await finder.locator('select').selectOption({index:0});
  await finder.locator('.finder-actions button').first().click();
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s10');
  await expect(page.locator('#eng-volume')).toHaveValue('850');
  await expect(page.locator('#eng-availableHours')).toHaveValue('124');
});

test('quick estimate matches the full calculation and does not overwrite it',async({page})=>{
  await page.goto('en/');
  const quick=page.locator('.quick-season');
  await quick.locator(':scope > summary').click();
  await quick.locator('details summary').click();
  const fields=quick.locator('input');
  await fields.first().fill('-1');
  await expect(fields.first()).toHaveAttribute('aria-invalid','true');
  const prices=[['dryerPrice','3456789'],['fuelPrice','71'],['electricityPrice','8'],['elevatorTariff','150']];
  await fields.first().fill('1000');
  for(const [i,[,value]] of prices.entries())await fields.nth(i+1).fill(value);
  await expect(quick.locator('output strong')).toContainText('Savings');
  const savings=await quick.locator('output strong').innerText();
  await expect(quick.locator('.cost-per-tonne')).toHaveCount(2);
  await quick.locator('.volume-check summary').click();
  const scenarios=quick.locator('.volume-check li');
  await expect(scenarios).toHaveCount(3);
  await expect(scenarios.first()).toContainText('750 t');
  await expect(scenarios.last()).toContainText('1,250 t');
  await expect(fields.first()).toHaveValue('1000');
  await page.locator('#calculator-launch').click();
  const next=page.locator('.calculator-wizard-footer .button').last();
  await next.click();
  for(const [id,value] of prices){
    const field=page.locator('#eng-'+id);
    await expect(field).toHaveValue('');
    await field.click();await field.fill(value);await field.press('Tab');
  }
  await next.click();
  await expect(page.locator('.seasonal-difference b')).toBeVisible();
  expect(savings).toContain(await page.locator('.seasonal-difference b').innerText());
});

test('wet limit and next model, shortlist survives a reload',async({page})=>{
  await page.goto('en/');
  const finder=page.locator('.dryer-finder');
  await finder.locator('input').first().fill('850');
  await finder.locator('input').last().fill('125');
  const cards=finder.locator('.fit-grid article');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('850 t');
  await expect(cards.last()).toContainText('S10');
  await cards.last().locator('[aria-pressed]').click();
  await expect(finder.locator('.saved-dryers')).toContainText('S10');
  await page.reload();
  await expect(finder.locator('.saved-dryers')).toContainText('S10');
  await finder.locator('.saved-dryers button').last().click();
  await expect(finder.locator('.saved-dryers')).toHaveCount(0);
});

test('transfer keeps earlier draft in history and builds buyer summary',async({page})=>{
  await page.goto('en/');
  await page.locator('#calculator-launch').click();
  const volume=page.locator('#eng-volume');
  await volume.click();await volume.fill('745');await volume.press('Tab');
  await page.keyboard.press('Escape');
  const quick=page.locator('.quick-season');
  await quick.locator(':scope > summary').click();
  await quick.locator('select').first().selectOption('sahara-s10');
  await quick.locator('input').first().fill('1250');
  await quick.locator('details summary').click();
  await quick.locator('input').nth(1).fill('3456789');
  await quick.locator('.transfer-estimate').click();
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s10');
  expect((await volume.inputValue()).replace(/[^0-9]/g,'')).toBe('1250');
  expect(await page.evaluate(()=>localStorage.getItem('arqon-recent-seasons-v1'))).toContain('745');
  const next=page.locator('.calculator-wizard-footer .button').last();
  await next.click();
  expect((await page.locator('#eng-dryerPrice').inputValue()).replace(/[^0-9]/g,'')).toBe('3456789');
  await next.click();
  await page.locator('.buyer-summary summary').click();
  await expect(page.locator('.buyer-summary ul')).toContainText('SAHARA S10');
});
