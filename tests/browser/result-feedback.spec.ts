import {test,expect} from '@playwright/test';
for(const en of [false,true])test(`large results fit narrow screens ${en?'EN':'UK'}`,async({page})=>{
 await page.setViewportSize({width:320,height:740});await page.goto(en?'en/':'./');await page.locator('#calculator-launch').click();
 await page.locator('#eng-volume').click();await page.locator('#eng-volume').fill('999999999');await page.locator('#eng-volume').press('Tab');
 await page.getByRole('button',{name:en?'Next':'Далі',exact:true}).click();
 for(const [id,value] of [['dryerPrice','999999999'],['fuelPrice','99'],['electricityPrice','10'],['elevatorTariff','999']]){const field=page.locator('#eng-'+id);const section=field.locator('xpath=ancestor::details[1]');if(await section.count()&&await section.getAttribute('open')===null)await section.locator('summary').first().click();await field.click();await field.fill(value);await page.locator('#eng-'+id).press('Tab');}
 await page.getByRole('button',{name:en?'Results':'Результат',exact:true}).click();
 const costs=page.locator('.seasonal-costs');
 await expect(costs).toBeVisible();
 await expect(page.locator('.cost-breakdown')).not.toHaveAttribute('open','');
 await expect(page.locator('#calculator-result .engineering-outcomes')).toBeVisible();
 await page.locator('.cost-breakdown > summary').click();
 await expect(costs).toBeVisible();
 await expect(costs.locator('strong')).toHaveCount(2);
 await expect(costs.locator('strong').last()).toContainText(en?'UAH':'грн');
 await expect(costs.locator('.cost-per-tonne')).toHaveCount(2);
 await expect(costs.locator('[data-cheaper="true"] .cost-label small')).toHaveText(en?'Lower cost':'Дешевше');
 const bars=await costs.locator('.cost-track > span').evaluateAll(items=>items.map(n=>n.getBoundingClientRect().width));
 expect(bars[0]).toBeGreaterThan(0);
 expect(bars[1]).toBeGreaterThan(bars[0]);
 const total=page.locator('#calculator-result .engineering-outcomes .metric-large').first();
 await expect(total).toBeVisible();
 expect(await total.evaluate(el=>el.parentElement!.clientWidth)).toBeGreaterThan(150);
 const overflow=await page.locator('#calculator-result dd, .seasonal-costs, .seasonal-costs strong').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length&&n.scrollWidth>n.clientWidth+2).map(n=>({text:n.textContent,width:n.clientWidth,scroll:n.scrollWidth})));
 expect(overflow).toEqual([]);
});

test('sharing shows a pending state and confirms copying',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>new Promise<void>(resolve=>Object.assign(window,{finishCopy:resolve}))}}));
 await page.goto('en/');await page.locator('#calculator-launch').click();
 await page.getByRole('button',{name:'Next',exact:true}).click();await page.getByRole('button',{name:'Results',exact:true}).click();
 await page.getByRole('button',{name:'Share scenario',exact:true}).click();
 const pending=page.getByRole('button',{name:'Copying…',exact:true});await expect(pending).toBeDisabled();await expect(pending).toHaveAttribute('aria-busy','true');
 await page.evaluate(()=>(window as unknown as {finishCopy:()=>void}).finishCopy());
 await expect(page.getByRole('button',{name:'Share scenario',exact:true})).toBeEnabled();await expect(page.getByText('Link copied.',{exact:true})).toBeVisible();
});
