import {test,expect} from '@playwright/test';
import {PDFDocument} from 'pdf-lib';
import config from '../../config/site.json' with {type:'json'};

for(const en of [false,true])test(`specification navigation and clean print ${en?'EN':'UK'}`,async({page,browserName})=>{
 await page.goto((en?'en/':'./')+'?model=sahara-s9');
 const drawer=page.locator('.model-drawer');
 const nav=drawer.locator('.model-spec-nav');
 await expect(nav.getByRole('button')).toHaveCount(3);
 expect(await nav.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 for(const index of [2,0,1]){
  await nav.getByRole('button').nth(index).click();
  const heading=drawer.locator('.model-specification-group h3').nth(index);
  await expect(heading).toBeFocused();
  await expect(nav.getByRole('button').nth(index)).toHaveAttribute('aria-current','location');
  await expect(heading).toBeInViewport();
  const a=await heading.boundingBox(),b=await nav.boundingBox();
  expect(a!.y).toBeGreaterThanOrEqual(b!.y+b!.height-1);
 }
 await page.evaluate(()=>{window.print=()=>document.body.setAttribute('data-print-called','true');});
 await drawer.getByRole('button',{name:en?'Print specifications':'Друкувати характеристики',exact:true}).click();
 await expect(page.locator('body')).toHaveAttribute('data-print-called','true');
 await expect(page.locator('.model-print-sheet')).toBeHidden();
 await page.emulateMedia({media:'print'});
 const sheet=page.locator('.model-print-sheet');
 await expect(sheet).toBeVisible();
 await expect(drawer).toBeHidden();
 await expect(sheet.locator('[data-print-spec]')).toHaveCount(18);
 for(const spec of config.models[0].specifications){
  const row=sheet.locator(`[data-print-spec="${spec.id}"]`);
  await expect(row.locator('th')).toHaveText(spec.label[en?'en':'uk']);
  await expect(row.locator('td')).toHaveText(spec.value[en?'en':'uk']);
 }
 await expect(sheet).toContainText(config.models[0].equipment[en?'en':'uk']);
 if(browserName==='chromium'){
  const pdf=await page.pdf({path:`work/specifications-${en?'en':'uk'}.pdf`,preferCSSPageSize:true});
  expect((await PDFDocument.load(pdf)).getPageCount()).toBeLessThanOrEqual(3);
 }
 await page.screenshot({path:`work/print-sheet-${en?'en':'uk'}-${test.info().project.name}.png`,fullPage:true});
 await page.emulateMedia({media:'screen'});
 await expect(drawer).toBeVisible();
 await drawer.getByRole('button',{name:en?'Close details':'Закрити подробиці',exact:true}).click();
 await expect(page.locator('.model-print-sheet')).toHaveCount(0);
});

for(const en of [false,true])test(`FAQ links open the exact answer ${en?'EN':'UK'}`,async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Clipboard unavailable'))}});});
 await page.goto(en?'en/':'./');
 const items=page.locator('#faq .faq-list details');
 for(let index=0;index<await items.count();index++){
  const item=items.nth(index);
  const topic=item.locator('xpath=ancestor::details[1]');
  if(await topic.getAttribute('open')===null)await topic.locator(':scope > summary').click();
  await item.locator('summary').click();
  const expectedAnswer=await item.locator('p').innerText();
  expect(expectedAnswer.length).toBeGreaterThan(0);
  await item.getByRole('button',{name:en?'Copy link to question':'Скопіювати посилання на запитання',exact:true}).click();
  const url=await item.getByRole('textbox').inputValue();
  expect(new URL(url).hash).toBe('#'+await item.getAttribute('id'));
  expect(new URL(url).search).toBe('');
  await page.goto(url);
  const linked=page.locator(new URL(url).hash);
  await expect(linked).toHaveAttribute('open','');
  await expect(linked.locator('summary')).toBeInViewport();
  await expect(linked.locator('p')).toHaveText(expectedAnswer);
  await page.goto(en?'en/':'./');
 }
});

for(const en of [false,true])test('season print summary '+(en?'EN':'UK'),async({page,browserName})=>{
  await page.goto(en?'en/':'./');
  await page.locator('.hero-calculator').click();
  const next=page.locator('.calculator-wizard-footer .button').last();
  await next.click();
  if(en){
    for(const [id,value] of [['fuelPrice','70'],['electricityPrice','8'],['dryerPrice','2000000'],['elevatorTariff','150']]){
      await page.locator('#eng-'+id).fill(value);
    }
  }
  await next.click();
  const sheet=page.locator('.calculator-print-sheet');
  await expect(sheet).toHaveCount(1);
  await expect(sheet).toBeHidden();
  await page.evaluate(()=>{window.print=()=>document.body.setAttribute('data-print-called','true');});
  await page.getByRole('button',{name:en?'Print summary':'Друкувати підсумок',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-print-called','true');
  await page.emulateMedia({media:'print'});
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(en?'Preliminary estimate':'Бракує даних');
  await expect(sheet.locator('h1')).toContainText('S9');
  await expect(sheet.locator('table')).toHaveCount(2);
  await expect(page.locator('.calculator-window')).toBeHidden();
  if(browserName==='chromium'){
    const pdf=await PDFDocument.load(await page.pdf({format:'A4',preferCSSPageSize:true}));
    expect(pdf.getPageCount()).toBe(1);
  }
  await page.emulateMedia({media:'screen'});
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
});
