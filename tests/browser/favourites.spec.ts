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

test('compare favourites directly and clear them independently',async({page})=>{
  await page.goto('en/');
  const gallery=page.locator('.gallery-launch-panel .compare-button');
  await gallery.click();
  for(const name of ['S9','S10']){
    await page.getByRole('button',{name:'Favourite '+name,exact:true}).click();
    await page.getByRole('checkbox',{name:'Compare '+name,exact:true}).check();
  }
  await page.getByRole('button',{name:'Close gallery'}).click();
  await page.locator('.hero-favourites .favourite-compare').click();
  await expect(page.locator('.model-comparison-dialog')).toBeVisible();
  await page.getByRole('button',{name:/Back to favourites/}).click();
  await gallery.click();
  await page.getByRole('button',{name:'Clear favourites'}).click();
  await page.locator('.saved-models').getByText('Clear all',{exact:true}).click();
  await expect(page.locator('.saved-models')).toHaveCount(0);
  await expect(page.locator('.gallery-card input:checked')).toHaveCount(2);
});

test('choose two or three from a longer favourites list',async({page})=>{
  await page.goto('en/');
  await page.locator('.gallery-launch-panel .compare-button').click();
  for(const name of ['S9','S10','S12','S18']){
    await page.getByRole('button',{name:'Favourite '+name,exact:true}).click();
  }
  await page.getByRole('button',{name:'Close gallery'}).click();
  const picker=page.locator('.favourite-picker');
  await picker.locator('summary').click();
  const models=picker.locator('input');
  await models.nth(0).check();
  await expect(picker.locator('button')).toBeDisabled();
  await models.nth(1).check();
  await expect(picker.locator('button')).toBeEnabled();
  await models.nth(2).check();
  await expect(models.nth(3)).toBeDisabled();
  await picker.locator('button').click();
  await expect(page.locator('.model-comparison-dialog')).toBeVisible();
});
