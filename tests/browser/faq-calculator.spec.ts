import { test, expect } from '@playwright/test';

test('FAQ opens the requested calculator control without changing inputs', async ({page}) => {
  await page.goto('en/');
  for (const [index,id] of ['calc-crop','calc-model','calc-method','eng-elevatorTariff','calc-share'].entries()) {
    const button = page.locator('#faq .faq-share [aria-haspopup="dialog"]').nth(index);
    await button.locator('xpath=ancestor::details/summary').click();
    await button.click();
    const field = page.locator('#'+id);
    await expect(field).toBeFocused();
    await expect(field).toBeInViewport();
    if (id==='calc-crop') await field.selectOption('sunflower');
    if (id==='calc-method') await expect(field.locator('..')).toHaveAttribute('open','');
    if (id==='calc-share') await expect(page.locator('#calc-crop')).toHaveValue('sunflower');
    await page.getByRole('button',{name:'Close calculator',exact:true}).click();
    await expect(page.locator('.calculator-window')).toBeHidden();
  }
});
