import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('harvest estimate uses dried grain and the selected model reaches PDF', async ({page})=>{
  test.setTimeout(60000);
  await page.goto('en/');
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
  await page.locator('.hero a[href="#products"]').click();
  await click('Open model gallery');
  await page.locator('.capacity-picker summary').click();
  const mass=page.locator('.harvest-guide input').first();
  const hours=page.locator('.harvest-guide input').last();
  await mass.fill('850');
  await mass.press('Enter');
  await expect(hours).toBeFocused();
  await hours.fill('125');
  await hours.press('Enter');
  await expect(hours).not.toBeFocused();
  const time=page.locator('.harvest-time').first();
  await expect(time).toContainText('125 h');
  await expect(time).toContainText('Within time');
  await expect(page.locator('.harvest-overview')).toContainText('750 t');
  await expect(page.locator('.harvest-overview')).toContainText('S9');
  await page.locator('.harvest-guide input').last().fill('124');
  await expect(time).toContainText('Over time');
  await expect(time.locator('.harvest-delta')).toContainText('slower than S10');
  await expect(page.locator('.capacity-shortcuts [data-best-fit="true"] .harvest-delta')).toHaveText('Recommended');
  await expect(page.locator('.harvest-delta').nth(2)).toContainText('faster than S10');
  await expect(page.locator('.harvest-overview')).toContainText('S10');
  await page.locator('.recommended-jump').click();
  await expect(page.locator('#gallery-sahara-s10 h3')).toBeFocused();
  await page.locator('.capacity-shortcuts button').first().click();
  await click('Calculate S9');
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s9');
  const fill=async(id:string,value:string)=>{
    const input=page.locator('#eng-'+id);
    await input.click();await input.fill(value);await input.press('Tab');
  };
  await fill('volume','850');
  await click('Next');
  for(const [id,value] of [['dryerPrice','3500000'],['fuelPrice','72'],['electricityPrice','9'],['elevatorTariff','150']])await fill(id,value);
  await click('Results');
  await expect(page.locator('.season-recovery progress')).toBeVisible();
  await click('Download detailed PDF');
  await page.locator('.engineering-lead-dialog input').first().fill('Test farm');
  await page.locator('.engineering-lead-dialog input').last().fill('test@example.com');
  const pending=page.waitForEvent('download');
  await click('Download file');
  const content=await readFile(await (await pending).path());
  expect(content.subarray(0,5).toString()).toBe('%PDF-');
});

test('full screen keeps controls reachable with larger phone text',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('./');
  await page.addStyleTag({content:'html {font-size:125%!important} body :is(button,label,summary,p) {font-size:1rem!important}'});
  await page.locator('.gallery-launch-panel .compare-button').click();
  await page.locator('.model-photo').first().click();
  const viewer=page.locator('.model-photo-viewer');
  const image=viewer.locator('.gallery-image-viewport');
  await expect(image).toBeVisible();
  expect((await image.boundingBox())!.height).toBeGreaterThan(120);
  await viewer.locator('.photo-expand').click();
  await expect(viewer).toHaveAttribute('data-expanded','true');
  for(const control of ['.photo-expand','.model-photo-close','.photo-navigation','.gallery-image-viewport']){
    await expect(viewer.locator(control)).toBeInViewport({ratio:0.98});
  }
  await viewer.locator('.photo-navigation button').last().click();
  await expect(viewer.locator('.photo-navigation output')).toHaveText('2 / 2');
  await viewer.locator('.photo-expand').click();
  await expect(viewer.locator('.photo-explanation')).toBeVisible();
});
