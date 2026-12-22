import {test,expect} from '@playwright/test';
for(const en of [false,true])test(`${en?'EN':'UA'} introduction explains the product before models and company`,async({page},testInfo)=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(en?'en/':'./');
 await expect(page.locator('h1')).toHaveText(en?'Grain dryers SAHARA for your farm':'Зерносушарки SAHARA для вашого господарства');
 await page.locator('#technology .dryer-description-launch').click();
 await expect(page.locator('.dryer-dialog-panel .dryer-note').first()).toContainText(en?'moisture removal':'видалення вологи');
 await page.keyboard.press('Escape');
 await expect(page.locator('.grain-path')).toBeHidden();
 await page.locator('.drying-options summary').click();
 await expect(page.locator('.dry-options h3')).toHaveCount(2);
 await expect(page.locator('.grain-path')).toBeVisible();
 const order=await page.locator('main section[id]').evaluateAll(nodes=>nodes.map(node=>node.id));
 expect(order).not.toContain('dryer-benefits');
 await expect(page.locator('#technology #why-dry')).toHaveCount(1);
 await expect(page.locator('.dry-options dt')).toHaveCount(6);
 await expect(page.locator('.finder-shortcut')).toHaveAttribute('href','#products');
 expect(order.filter(id=>['technology','products','calculator','about','faq'].includes(id))).toEqual(['technology','products','calculator','about','faq']);
 expect(order.indexOf('technology')).toBeLessThan(order.indexOf('products'));
 await expect(page.locator('.product-preview')).toHaveCount(6);
 await expect(page.locator('.product-preview').first()).toBeHidden();
 await page.locator('.model-list summary').click();
 await expect(page.locator('.product-preview').first()).toBeVisible();
 if((page.viewportSize()?.width??0)===390){
   await page.evaluate(()=>document.fonts.ready);
   const cards=await page.locator('.product-preview').evaluateAll(nodes=>nodes.map(el=>({
     top:Math.round(el.getBoundingClientRect().top),height:el.clientHeight,overflow:el.scrollWidth-el.clientWidth
   })));
   expect(new Set(cards.map(card=>card.top)).size).toBe(3);
   expect(new Set(cards.map(card=>card.height)).size).toBe(1);
   expect(cards.every(card=>card.overflow<=1)).toBe(true);
 }
 await expect(page.locator('.product-benefit-grid article')).toHaveCount(0);
 expect(order.indexOf('products')).toBeLessThan(order.indexOf('about'));
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:`work/introduction-${en?'en':'ua'}-${testInfo.project.name}.png`});
 await page.locator('.hero-links a[href="#technology"]').click();
 await expect(page).toHaveURL(/#technology$/);
 await page.locator('.hero-links a[href="#products"]').click();
 await expect(page).toHaveURL(/#products$/);
 await page.getByRole('link',{name:en?'Open calculator':'Відкрити калькулятор',exact:true}).click();
 await expect(page.locator('.calculator-wizard')).toBeVisible();
});
