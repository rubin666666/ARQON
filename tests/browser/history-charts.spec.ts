import {test,expect} from '@playwright/test';

test('compare saved seasons without replacing current inputs and restore a deletion',async({page})=>{
  await page.goto('en/');
  await page.locator('#calculator-launch').click();
  const next=page.locator('.calculator-wizard-footer .button').last();
  for(const id of ['sahara-s9','sahara-s10']){
    await page.locator('#calc-model').selectOption(id);
    await next.click();
    await next.click();
    if(id==='sahara-s9')await next.click();
  }
  const history=page.locator('.recent-seasons');
  await history.locator('summary').click();
  const picks=history.locator('.choose-season');
  await picks.first().click();await picks.last().click();
  await expect(history.locator('.scenario-table')).toBeVisible();
  await expect(page.locator('#calc-model')).toHaveValue('sahara-s10');
  await history.locator('input').first().fill('North');
  await history.getByRole('button',{name:'Delete'}).first().click();
  await page.getByRole('button',{name:'Undo deletion'}).click();
  await expect(history.locator('input').first()).toHaveValue('North');
});

test('catalogue and season charts download independently',async({page},info)=>{
  await page.goto('./');
  const download=async(selector:string,name:string)=>{
    const file=page.waitForEvent('download');
    await page.locator(selector+' .chart-download').click();
    const pdf=await file;
    expect(pdf.suggestedFilename()).toBe('SAHARA-charts.pdf');
    await pdf.saveAs('work/'+name+'-'+info.project.name+'.pdf');
  };
  await page.locator('.model-chart summary').click();
  await download('.model-chart','catalogue');
  await page.locator('#calculator-launch').click();
  const next=page.locator('.calculator-wizard-footer .button').last();
  await next.click();
  for(const [id,value] of [['fuelPrice','71'],['electricityPrice','8'],['dryerPrice','15000000'],['elevatorTariff','150']]){
    const field=page.locator('#eng-'+id);
    await field.click();await field.fill(value);await field.press('Tab');
  }
  await next.click();
  await download('.season-insights','season');
});

test('language switch keeps section and route after reload',async({page})=>{
  await page.goto('./');
  for(const section of ['products','technology','calculator','about','faq']){
    await page.evaluate(id=>{location.hash=id;},section);
    for(const en of [true,false]){
      await page.getByRole('button',{name:en?'English':'Українська',exact:true}).click();
      await expect(page.locator('html')).toHaveAttribute('lang',en?'en':'uk');
      expect(new URL(page.url()).hash).toBe('#'+section);
      expect(new URL(page.url()).pathname.endsWith('/en/')).toBe(en);
    }
  }
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  expect(new URL(page.url()).hash).toBe('#faq');
  await expect(page.locator('#faq')).toBeVisible();
});

for(const [width,height] of [[640,400],[844,390],[320,568]]){
  test('reflow and short windows '+width,async({page},info)=>{
    test.skip(info.project.name!=='desktop','Dedicated viewport pass');
    await page.setViewportSize({width,height});
    for(const path of ['./','en/']){
      await page.goto(path);
      await page.evaluate(()=>document.fonts.ready);
      await page.locator('.model-chart summary').click();
      for(const id of ['products','technology','about','calculator','faq']){
        await page.locator('#'+id).scrollIntoViewIfNeeded();
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      for(const selector of ['.gallery-launch-panel .compare-button','.hero-calculator','.dryer-description-launch:not(.about-dialog-launch)']){
        await page.locator(selector).first().click();
        const dialog=page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await expect.poll(()=>dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
        await expect(dialog.locator('.modal-close').first()).toBeInViewport();
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
      }
    }
  });
}
