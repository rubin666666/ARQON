import {test,expect} from '@playwright/test';

test('saved models survive reload independently of comparison', async ({page})=>{
  await page.goto('en/');
  const gallery=page.locator('.gallery-launch-panel .compare-button');
  const save=page.getByRole('button',{name:'Favourite S10',exact:true});
  await gallery.click();
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed','true');
  await page.reload();
  await page.locator('.hero-favourites button').filter({hasText:'S10'}).click();
  await expect(page.locator('.model-drawer [data-slot="dialog-title"]')).toHaveText('S10');
  await page.getByRole('button',{name:'Close details'}).click();
  await gallery.click();
  await expect(page.locator('.gallery-card input:checked')).toHaveCount(0);
  await page.locator('.gallery-dialog .saved-models button').click();
  await expect(page.locator('#gallery-sahara-s10 h3')).toBeFocused();
  await save.click();
  await expect(page.locator('.saved-models')).toHaveCount(0);
  await expect(page.locator('.hero-favourites')).toHaveCount(0);
});

test('short landscape view leaves room for specifications',async({page})=>{
  await page.setViewportSize({width:568,height:320});
  await page.goto('./');
  await page.locator('.gallery-launch-panel .compare-button').click();
  await page.locator('.model-specifications-button').first().click();
  const body=page.locator('.model-drawer .model-dialog-scroll');
  await expect(body).toBeVisible();
  expect(await body.evaluate(el=>el.clientHeight)).toBeGreaterThan(130);
});
