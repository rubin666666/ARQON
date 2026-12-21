import {test,expect} from '@playwright/test';
for(const width of [320,390])test(`compact controls and calmer motion at ${width}`,async({page},info)=>{
 await page.setViewportSize({width,height:568});await page.goto('./');
 await expect(page.locator('body')).toHaveCSS('animation-name','none');
 await page.getByRole('button',{name:'Меню',exact:true}).click();
 const menu=page.locator('.menu-dialog');
 await expect(menu.locator('.menu-model-picker')).not.toHaveAttribute('open','');
 await expect(menu.getByRole('link',{name:'Питання та відповіді',exact:true})).toBeInViewport();
 await menu.locator('.menu-model-picker > summary').click();
 await expect(menu.locator('.menu-models a')).toHaveCount(6);
 await menu.getByRole('button',{name:'Закрити меню',exact:true}).click();
 await page.locator('#calculator-launch').click();
 const dialog=page.locator('.calculator-window'),body=dialog.locator('.calculator-window-body');
 await expect(dialog.locator('.calculator-instructions')).not.toHaveAttribute('open','');
 await expect(page.locator('#calc-model')).toBeInViewport();
 expect(await body.evaluate(el=>el.clientHeight)).toBeGreaterThan(270);
 await page.screenshot({path:`work/compact-calc-${width}-${info.project.name}.png`});
 await dialog.locator('.calculator-instructions > summary').click();
 await expect(dialog.locator('.calculator-instructions .calculator-step-guide')).toBeVisible();
 await dialog.locator('.calculator-instructions > summary').click();
 await page.getByRole('button',{name:'Далі',exact:false}).click();
 await expect(page.locator('#eng-fuel')).toBeInViewport();
 const input=dialog.locator('input[type="text"],input[type="number"]').filter({visible:true}).first();
 await input.scrollIntoViewIfNeeded();await input.focus();
 const before=await body.evaluate(el=>el.scrollTop);
 await page.evaluate(()=>window.visualViewport?.dispatchEvent(new Event('resize')));
 await page.waitForTimeout(100);
 expect(Math.abs((await body.evaluate(el=>el.scrollTop))-before)).toBeLessThan(15);
 await page.getByRole('button',{name:'Закрити калькулятор',exact:true}).click();
 await page.getByRole('button',{name:'Відкрити галерею моделей',exact:true}).click();
 // A desktop pointer can land on the photo after the dialog opens and trigger its hover scale.
 await page.mouse.move(0,0);
 await expect.poll(async()=>(await page.locator('.gallery-card .model-photo img').first().boundingBox())!.height).toBeLessThanOrEqual(90);
 await page.getByRole('button',{name:'Закрити галерею',exact:true}).click();
 expect(await page.locator('.flow-description').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(175);
});
test('desktop keeps menu models and calculator guidance expanded',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('./');
 await page.getByRole('button',{name:'Меню',exact:true}).click();
 await expect(page.locator('.menu-models')).toBeVisible();
 await expect(page.locator('.menu-links a[href="#technology"],.menu-links a[href="#faq"],.menu-links a[href="#about"]')).toHaveCount(0);
 await expect(page.locator('.menu-model-picker > summary')).toBeHidden();
 await page.getByRole('button',{name:'Закрити меню',exact:true}).click();
 await page.locator('#calculator-launch').click();
 await expect(page.locator('.calculator-instructions .calculator-step-guide')).toBeVisible();
 await expect(page.locator('.calculator-instructions > summary')).toBeHidden();
});


test('enlarged calculator text and keyboard leave the focused field visible',async({page,isMobile})=>{
 test.skip(!isMobile,'Mobile viewport');
 await page.setViewportSize({width:320,height:568});
 await page.goto('./');
 await page.locator('#calculator-launch').click();
 const input=page.locator('#eng-dailyHours');
 await input.focus();
 await page.locator('.calculator-window :is(button,label,input,output,[data-slot=dialog-title])').evaluateAll(nodes=>{
  const sizes=nodes.map(n=>parseFloat(getComputedStyle(n).fontSize));
  nodes.forEach((n,i)=>(n as HTMLElement).style.setProperty('font-size',sizes[i]*1.5+'px','important'));
 });
 const resize=async(height:number)=>page.evaluate(h=>{
  const viewport=window.visualViewport!;
  Object.defineProperty(viewport,'height',{configurable:true,value:h});
  viewport.dispatchEvent(new Event('resize'));
 },height);
 for(const [width,height,visible] of [[320,568,270],[844,390,200]]){
  await page.setViewportSize({width,height});
  await resize(visible);
  await expect.poll(async()=>input.evaluate((el,h)=>{
   const rect=el.getBoundingClientRect();
   const area=document.querySelector('.calculator-window-body')!.getBoundingClientRect();
   const footer=document.querySelector('.calculator-wizard-footer')!.getBoundingClientRect();
   const label=document.querySelector('label[for="eng-dailyHours"]')!.getBoundingClientRect();
   return label.top>=area.top-1 && rect.bottom<=area.bottom+1 && footer.bottom<=h+1;
  },visible)).toBe(true);
 }
 await page.setViewportSize({width:320,height:568});
 await resize(568);
 await expect(page.locator('.calculator-progress')).toBeVisible();
 await expect(page.locator('.calculator-context')).toBeVisible();
 await expect(input).toBeFocused();
});
