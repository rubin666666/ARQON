import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('en/');
  await page.getByRole('link', { name: 'Open calculator', exact: true }).first().click();
  await expect(page.getByRole('dialog', { name: 'Efficiency calculator' })).toBeVisible();
});

test('invalid and empty input stays focused; grouped decimals survive reload', async ({ page }) => {
  const volume = page.locator('#eng-volume');
  await volume.click();
  for (const value of ['', 'abc', '-1', '0', '1,2,3']) {
    await volume.fill(value);
    await volume.press('Enter');
    await expect(volume).toBeFocused();
    await expect(volume).toHaveAttribute('aria-invalid', 'true');
  }
  await volume.fill('1\u202f234,');
  await volume.press('Tab');
  await expect(volume).toHaveValue('1 234');
  await page.reload();
  await page.getByRole('button', { name: 'Continue my calculation', exact: true }).first().click();
  await expect(volume).toHaveValue('1 234');
  await volume.click();
  await volume.fill(',5');
  await volume.press('Tab');
  await expect(volume).toHaveValue('0.5');
});

test('model and crop selection reach a partial result without invented prices', async ({ page }) => {
  const models = page.getByRole('combobox', { name: 'Dryer model', exact: true });
  await expect(models.locator('option[value="sahara-s10"]')).toHaveText(/^S10 · \d+(?:\.\d+)? t\/h$/);
  await models.selectOption('sahara-s10');
  await expect(models).toHaveValue('sahara-s10');
  await expect(page.locator('#calc-crop option')).toHaveText([
    'Corn · 25% → 15%', 'Sunflower · 14% → 7%', 'Rapeseed · 12% → 9%',
  ]);
  await page.getByRole('combobox', { name: 'Crop', exact: true }).selectOption('sunflower');
  await expect(page.locator('.engineering-reference')).toContainText('14% → 7%');
  await page.getByRole('combobox', { name: 'Crop', exact: true }).selectOption('rapeseed');
  await expect(page.locator('.engineering-reference')).toContainText('12% → 9%');
  await page.getByRole('combobox', { name: 'Crop', exact: true }).selectOption('corn');
  await expect(page.locator('.engineering-reference')).toContainText('25% → 15%');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Results', exact: true }).click();
  await expect(page.locator('#calculator-result')).toBeFocused();
  await expect(page.locator('#calculator-result')).toContainText('S10');
  await expect(page.locator('#calculator-result')).toContainText('What is needed for a complete calculation');
  await expect(page.locator('.missing-inputs li').first()).toBeHidden();
  await page.locator('.missing-jump').click();
  await expect(page.locator('.missing-inputs li').first()).toBeVisible();
  await page.getByRole('button', { name: 'Enter value', exact: true }).first().click();
  await expect(page.locator('#calculator-inputs input:focus')).toBeVisible();
});

test('partial results link directly to each missing price and allow closing from the first step', async ({page}) => {
  const footer = page.locator('.calculator-wizard-footer');
  await footer.getByText('Next').click();
  await footer.getByText('Results').click();
  await expect(page.locator('summary').filter({hasText:'What is needed for a complete calculation'})).toHaveCount(1);
  await expect(page.locator('.missing-inputs li').first()).toBeHidden();
  await page.locator('.missing-jump').click();
  await expect(page.locator('.missing-inputs li').first()).toBeVisible();
  const items = page.locator('.missing-inputs li');
  await expect(items.filter({hasText:'Fuel price'})).toHaveCount(1);
  await items.filter({hasText:'Electricity price'}).getByRole('button').click();
  const price = page.locator('#eng-electricityPrice');
  await expect(price).toBeFocused();
  await price.fill('5');
  await footer.getByText('Results').click();
  await expect(items.filter({hasText:'Electricity price'})).toHaveCount(0);
  await items.filter({hasText:'Fuel price'}).getByRole('button').click();
  await expect(page.locator('#eng-fuelPrice')).toBeFocused();
  await footer.getByText('Back').click();
  await footer.getByText('Close').click();
  await expect(footer).toBeHidden();
});

test('Tab order, Enter, Escape and focus return', async ({ page }) => {
  const hours = page.locator('#eng-dailyHours');
  const volume = page.locator('#eng-volume');
  await hours.focus();
  await hours.press('Tab');
  await expect(volume).toBeFocused();
  await volume.press('Shift+Tab');
  await expect(hours).toBeFocused();
  await hours.press('Enter');
  await expect(volume).toBeFocused();
  await volume.press('Enter');
  await expect(page.locator('#calculator-step-title')).toBeFocused();
  // Tab must wrap inside the dialog, never reach the page behind it.
  await page.locator('.calculator-wizard-footer').getByRole('button', { name: 'Results', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close calculator', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.calculator-wizard-footer').getByRole('button', { name: 'Results', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open calculator', exact: true }).first()).toBeFocused();
});

test('energy prices and model quote produce a complete result', async ({ page }) => {
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  for (const [id,value] of [['fuelPrice','70,5'],['electricityPrice','8'],['dryerPrice','2 000 000'],['elevatorTariff','150']]) {
    const field=page.locator(`#eng-${id}`);
    await field.click();
    await field.fill(value);
    await field.press('Tab');
  }
  await page.getByRole('button', { name: 'Results', exact: true }).click();
  await expect(page.locator('#calculator-result')).toBeFocused();
  await expect(page.locator('#calculator-result')).not.toContainText('What is needed for a complete calculation');
  await expect(page.getByRole('button', { name: 'Share scenario', exact: true })).toBeEnabled();
});


test('results reveal an invalid field inside a collapsed optional section',async({page})=>{
 await page.getByRole('button',{name:'Next',exact:true}).click();
 const advanced=page.locator('.calc-advanced > summary');
 await advanced.click();
 await expect(page.locator('.calc-advanced > .advanced-group')).toHaveCount(3);
 await expect(page.locator('#eng-elevatorDistanceKm')).toBeVisible();
 await page.getByRole('checkbox',{name:'Dry grain for other farms',exact:true}).check();
 const volume=page.locator('#eng-serviceVolume');
 await volume.click();await volume.fill('0');await volume.press('Tab');
 await advanced.click();
 await expect(volume).toBeHidden();
 await page.getByRole('button',{name:'Results',exact:true}).click();
 await expect(page.locator('.calc-advanced')).toHaveAttribute('open','');
 await expect(volume).toBeFocused();
 await expect(volume).toHaveAttribute('aria-describedby',/eng-serviceVolume-error/);
 await expect(page.locator('#eng-serviceVolume-error')).toHaveText('Value must be greater than zero.');
 await volume.fill('100');await volume.press('Tab');
 await expect(volume).toHaveAttribute('aria-invalid','false');
});

test('replacing a grouped price preserves the new amount and caret',async({page})=>{
  await page.locator('.calculator-wizard-footer .button').last().click();
  const price=page.locator('#eng-dryerPrice');
  for(const [raw,display] of [['3456789','3 456 789'],['1234567','1 234 567'],['900000','900 000']]){
    await price.fill(raw);
    await price.press('Tab');
    await expect(price).toHaveValue(display);
  }
  await price.focus();
  await price.evaluate((el:HTMLInputElement)=>el.setSelectionRange(1,3));
  await page.keyboard.type('12');
  await price.press('Tab');
  await expect(price).toHaveValue('912 000');
});
