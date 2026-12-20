import {test,expect} from '@playwright/test';
for(const size of [{width:1440,height:900},{width:1000,height:900},{width:1001,height:900},{width:390,height:844},{width:320,height:568}])test(`hero capabilities and company groups at ${size.width}`,async({page},info)=>{
 await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});await page.goto('./');
 await expect(page.locator('#about > .benefits, #about > .about-overview')).toHaveCount(0);
 await page.locator('#about').scrollIntoViewIfNeeded();
 const mobile=size.width<=1000;
 for(const topic of ['Компетенції','Міжнародна мережа']){
   if(mobile)await page.locator('.about-mobile-links').getByRole('button',{name:topic}).click();
   else {
     await page.locator('.about-dialog-launch').click();
     await page.getByRole('tab',{name:topic}).click();
   }
   const dialog=page.getByRole('dialog');
   const cards=topic==='Компетенції'?dialog.locator('.about-expertise-groups > section'):dialog.locator('.about-modal-network > div');
   await expect(cards).toHaveCount(topic==='Компетенції'?4:3);
   await expect(cards.first()).toBeVisible();
   expect(await cards.evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
   if(topic==='Компетенції')await expect(dialog.locator('.benefits > div:visible')).toHaveCount(3);
   await page.keyboard.press('Escape');
   await expect(dialog).toBeHidden();
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
 await page.screenshot({path:`work/about-order-${size.width}-${info.project.name}.png`});
});
