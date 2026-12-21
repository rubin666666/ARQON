import {test,expect} from '@playwright/test';

test('model previews reopen the chosen card and images support keyboard navigation',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('en/');
  await page.locator('.model-list > summary').click();
  const preview=page.getByRole('button',{name:'Open product gallery: S10',exact:true});
  await preview.click();
  const card=page.locator('.gallery-card').filter({has:page.getByRole('heading',{name:'S10',exact:true})});
  const image=card.getByRole('button',{name:'Enlarge image S10',exact:true});
  await image.click();
  await expect(page.getByRole('button',{name:'← Back to models',exact:true})).toBeFocused();
  await expect(page.locator('.photo-navigation output')).toHaveText('1 / 2');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.photo-navigation output')).toHaveText('2 / 2');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.photo-navigation output')).toHaveText('1 / 2');
  await page.keyboard.press('Escape');
  await expect(image).toBeFocused();
  await card.getByRole('button',{name:'Open specifications',exact:true}).click();
  await page.getByRole('button',{name:'Close details',exact:true}).click();
  await expect(card.getByRole('button',{name:'Open specifications',exact:true})).toBeFocused();
  await page.locator('.gallery-card').last().scrollIntoViewIfNeeded();
  await page.getByRole('button',{name:'Close gallery',exact:true}).click();
  await expect(preview).toBeFocused();
  await preview.click();
  await expect(card.getByRole('heading',{name:'S10',exact:true})).toBeInViewport();
});

test('three-model comparison fits a narrow screen without horizontal scrolling',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('en/');
  await page.getByRole('button',{name:'Open model gallery',exact:true}).click();
  for(const model of ['S9','S10','S12'])await page.getByRole('checkbox',{name:`Compare ${model}`,exact:true}).check();
  await page.getByRole('button',{name:'Compare specifications',exact:true}).click();
  const table=page.getByRole('region',{name:'Specifications table',exact:true});
  await table.focus();
  await table.press('ArrowRight');
  expect(await table.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await expect(table.locator('.pair-spec')).toHaveCount(18);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog',{name:'SAHARA models',exact:true})).toBeVisible();
});

test('company and dryer tabs and FAQ remain usable on a narrow screen',async({page})=>{
  await page.setViewportSize({width:320,height:740});
  await page.goto('en/');
  for(const [name,close] of [['More about the company','Close company description'],['More about the dryer','Close dryer description']]) {
    const launcher=page.getByRole('button',{name:new RegExp(name)});
    await launcher.click();
    const dialog=page.getByRole('dialog',{name,exact:true});
    await expect(dialog.getByRole('tabpanel')).toHaveCount(1);
    await expect(dialog.getByRole('button',{name:close,exact:true})).toBeInViewport();
    for(const tab of await dialog.getByRole('tab').all()) {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected','true');
      await expect(dialog.getByRole('tabpanel')).toHaveCount(1);
      const panel=dialog.getByRole('tabpanel');
      expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
      await expect(dialog.getByRole('button',{name:close,exact:true})).toBeInViewport();
    }
    await page.keyboard.press('Escape');
    await expect(launcher).toBeFocused();
  }
  for(const topic of await page.locator('#faq .faq-topic > summary').all())await topic.click();
  const questions=page.locator('#faq .faq-list details');
  expect(await questions.count()).toBeGreaterThan(0);
  for(const question of await questions.all()) {
    await question.locator('summary').click();
    await expect(question).toHaveAttribute('open','');
    await expect(question.locator('p')).toBeVisible();
    await question.locator('summary').press('Enter');
    await expect(question).not.toHaveAttribute('open','');
  }
});

test('drying stages stay attached to the diagram when enlarged',async({page},testInfo)=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('en/');
 const process=page.locator('#technology .flow-description .drying-process');
 await expect(process.locator('li')).toHaveCount(3);
 await expect(process).toContainText('Wet grain enters the receiving hopper.');
 await expect(process).toContainText('Cooling');
 if(page.viewportSize()!.width<=1000){
  const steps=await process.boundingBox(),legend=await page.locator('.flow-figure .flow-caption').boundingBox();
  expect(legend!.y+legend!.height).toBeLessThanOrEqual(steps!.y+1);
 }
 await page.locator('.flow-image-button').scrollIntoViewIfNeeded();
 const before=await page.locator('.flow-image-button').boundingBox();
 const panel=page.locator('.flow-description');
 await panel.evaluate(el=>{el.scrollTop=200;});
 if(page.viewportSize()!.width<=1000)expect(await panel.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 else expect(await panel.evaluate(el=>el.scrollHeight<=el.clientHeight+1)).toBe(true);
 const after=await page.locator('.flow-image-button').boundingBox();
 expect(after!.y).toBeCloseTo(before!.y,0);
 await page.screenshot({path:`work/process-${testInfo.project.name}.png`});
 await page.getByRole('button',{name:'Enlarge drying diagram',exact:true}).click();
 const stage=page.locator('.diagram-canvas');
 const relative=()=>stage.evaluate(el=>{
  const box=el.getBoundingClientRect(),marker=el.querySelector('.stage-drying')!.getBoundingClientRect();
  return (marker.x+marker.width/2-box.x)/box.width;
 });
 await expect(stage.locator('.drying-marker')).toHaveCount(3);
 expect(await relative()).toBeCloseTo(.5,2);
 await page.getByRole('button',{name:'Zoom in',exact:true}).click();
 expect(await relative()).toBeCloseTo(.5,2);
 await page.getByRole('button',{name:'Close diagram',exact:true}).click();
 await expect(page.locator('#technology + #products .dryer-finder')).toBeVisible();
 await expect(page.locator('.technology-next')).toHaveCount(0);
 await page.getByRole('button',{name:'Open model gallery',exact:true}).click();
 await page.getByRole('button',{name:'Calculate S10',exact:true}).click();
 await expect(page.locator('#calc-model')).toHaveValue('sahara-s10');
});
