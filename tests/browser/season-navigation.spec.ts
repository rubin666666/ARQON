import {test,expect} from '@playwright/test';

test('model capacities, prices and seasonal difference survive reload',async({page})=>{
 await page.goto('en/');
 const launch=()=>page.locator('#calculator-launch').click();
 const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
 const fill=async(id:string,value:string)=>{
  const field=page.locator('#eng-'+id);
  await field.click();await field.fill(value);await field.press('Tab');
 };
 await launch();
 const models=page.locator('#calc-model');
 await expect(models.locator('option')).toHaveCount(6);
 await expect(models.locator('option').first()).toContainText('t/h');
 await models.selectOption('sahara-s10');
 await click('Next');
 await fill('dryerPrice','3456789');await fill('fuelPrice','71');await fill('electricityPrice','8');await fill('elevatorTariff','150');
 await click('Results');
 const diff=page.locator('.seasonal-difference');
 await expect(diff).toContainText('Savings with your own dryer');
 await expect(diff.locator('.seasonal-rate')).toContainText('% less than the elevator cost');
 const before=await diff.locator('b').innerText();
 await page.reload();await launch();
 await expect(models).toHaveValue('sahara-s10');
 await click('Next');
 await expect(page.locator('#eng-dryerPrice')).toHaveValue('3 456 789');
 await click('Results');
 await expect(diff.locator('b')).toHaveText(before);
 await page.locator('.calculator-progress button').nth(1).click();
 await fill('elevatorTariff','1');await click('Results');
 await expect(diff).toContainText('Extra cost with your own dryer');
 await expect(diff.locator('.seasonal-rate')).toContainText('% more than the elevator cost');
 await page.locator('.calculator-progress button').nth(1).click();
 await fill('elevatorTariff','0');await click('Results');
 await expect(diff).toBeVisible();
 await expect(diff.locator('.seasonal-rate')).toHaveCount(0);
});

test('native mobile dismiss closes the top dialog only',async({page,isMobile,browserName})=>{
 test.skip(!isMobile||browserName!=='chromium','Android platform close requests');
 await page.addInitScript(()=>{
  type Host=Window & {CloseWatcher:new()=>EventTarget & {requestClose():void;destroy():void}; dismiss:()=>void};
  const host=window as unknown as Host;
  const stack=new Set<InstanceType<Host['CloseWatcher']>>();
  host.dismiss=()=>Array.from(stack).at(-1)?.requestClose();
  host.CloseWatcher=class extends host.CloseWatcher{
   constructor(){super();stack.add(this);}
   destroy(){stack.delete(this);super.destroy();}
  };
 });
 await page.goto('en/');
 const dismiss=async(selector:string)=>{
  await expect(page.locator(selector)).toBeVisible();
  await page.evaluate(()=>(window as unknown as {dismiss:()=>void}).dismiss());
  await expect(page.locator(selector)).toHaveCount(0);
 };
 await page.locator('#calculator-launch').click();
 if(await page.locator('.calculator-model-options:not([open])').count())await page.locator('.calculator-model-options summary').click();
 await page.locator('.calculator-browse-models').click();
 await page.locator('.model-specifications-button').first().click();
 await page.locator('.model-drawer .model-photo').click();
 await dismiss('.model-photo-viewer');
 await dismiss('.model-drawer');
 for(const name of ['S9','S10'])await page.getByRole('checkbox',{name:'Compare '+name,exact:true}).check();
 await page.getByRole('button',{name:'Compare specifications',exact:true}).click();
 await dismiss('.model-comparison-dialog');
 await dismiss('.gallery-dialog');
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await page.getByRole('button',{name:'Results',exact:true}).click();
 await page.getByRole('button',{name:'Download detailed PDF',exact:true}).click();
 await dismiss('.engineering-lead-dialog');
 await page.locator('.scenario-extras summary').first().click();
 await page.getByRole('button',{name:'Reset',exact:true}).click();
 await dismiss('.engineering-lead-dialog');
 await expect(page.locator('#calculator-result')).toBeVisible();
 await dismiss('.calculator-window');
 await page.locator('#technology .dryer-description-launch').click();
 await dismiss('.dryer-description-dialog');
 await page.locator('.flow-enlarge-button').click();
 await dismiss('.flow-dialog');
 for(const topic of await page.locator('.about-mobile-links button').all()){
  await topic.click();await dismiss('.about-topic-dialog');
 }
 await page.getByRole('button',{name:'Menu',exact:true}).click();
 await dismiss('.menu-dialog');
});

test('partial results link to missing data and seasonal time',async({page})=>{
  await page.goto('en/');
  await page.locator('#calculator-launch').click();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.locator('.calc-advanced > summary').click();
  const hours=page.locator('#eng-availableHours');
  await expect(hours).toBeVisible();
  await hours.fill('1');
  const settings=page.locator('.calc-advanced > summary');
  await settings.click();
  await expect(hours).toBeHidden();
  await expect(settings).toContainText('Included in calculation');
  await settings.click();
  await expect(hours).toHaveValue('1');
  await settings.click();
  await page.getByRole('button',{name:'Results',exact:true}).click();
  await page.locator('.missing-jump').click();
  await expect(page.locator('#missing-summary')).toBeFocused();
  await expect(page.locator('.season-shortfall')).toContainText('Short by');
  await page.locator('.season-shortfall button').click();
  await expect(hours).toBeFocused();
});
