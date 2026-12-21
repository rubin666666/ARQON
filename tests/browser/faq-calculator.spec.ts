import { test, expect } from '@playwright/test';

test('FAQ opens the requested calculator control without changing inputs', async ({page}) => {
  await page.goto('en/');
  for(const topic of await page.locator('#faq .faq-topic > summary').all())await topic.click();
  for (const [index,id] of ['calc-crop','calc-model','calc-method','eng-elevatorTariff','calc-share'].entries()) {
    const button = page.locator('#faq .faq-share [aria-haspopup="dialog"]').nth(index);
    await button.locator('xpath=ancestor::details[1]/summary').click();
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
