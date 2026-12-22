import {test,expect} from '@playwright/test';
import config from '../../config/site.json' with {type:'json'};

test('crop guide uses manufacturer values and comparison returns to the same position',async({page})=>{
  await page.goto('en/');
  await page.locator('.gallery-launch-panel .compare-button').click();
  const guide=page.locator('.capacity-picker');
  await guide.locator('summary').click();
  for(const [index,spec] of config.models[0].specifications.slice(0,3).entries()){
    await guide.locator('fieldset button').nth(index).click();
    await expect(guide.locator('p[aria-live]')).toContainText(spec.label.en);
    await expect(guide.locator('.regime-note')).toHaveCount(index===0?0:1);
    await expect(page.locator('.gallery-conditions')).toHaveText(spec.label.en);
    await expect(page.locator('.gallery-card .spec-conditions')).toHaveCount(0);
    const cards=page.locator('.gallery-card .gallery-capacity > div');
    await expect(cards).toHaveCount(6);
    await expect(cards.first().locator('.spec-crop')).toHaveText(spec.label.en.split(':')[0]);
    const links=guide.locator('.capacity-shortcuts button');
    for(const [i,model] of config.models.entries()){
      await expect(links.nth(i)).toContainText(model.specifications[index].value.en);
    }
  }
  await guide.locator('.capacity-shortcuts button').nth(1).click();
  await expect(page.locator('#gallery-sahara-s10 h3')).toBeFocused();
  for(const name of ['S10','S12'])await page.getByRole('checkbox',{name:'Compare '+name,exact:true}).check();
  const scroll=page.locator('.gallery-dialog > .model-dialog-scroll');
  await scroll.evaluate(el=>{el.scrollTop=100;});
  await page.getByRole('button',{name:'Compare specifications',exact:true}).click();
  await expect(page.locator('.difference-count')).toContainText('Differences');
  await expect(page.locator('.model-comparison-dialog .capacity-bar:visible')).toHaveCount(6);
  await page.locator('.comparison-change-models').click();
  await expect(page.locator('.model-comparison-dialog')).toBeHidden();
  await expect.poll(()=>scroll.evaluate(el=>Math.round(el.scrollTop))).toBe(100);
});

test('returning from gallery keeps the calculator step and billing unit',async({page})=>{
  await page.goto('en/');
  await page.locator('#calculator-launch').click();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  const hint=page.locator('#eng-elevatorTariff-hint');
  await expect(hint).toContainText('multiplier of 10');
  await page.locator('input[name="elevator-basis"][value="tonne"]').check();
  if(await page.locator('.calculator-model-options:not([open])').count())await page.locator('.calculator-model-options summary').click();
  await page.locator('.calculator-browse-models').click();
  await page.getByRole('button',{name:'Close gallery',exact:true}).click();
  await expect(page.locator('.calculator-progress [aria-current="step"] button')).toContainText('Prices and costs');
  await expect(hint).toContainText('Full price');
});
