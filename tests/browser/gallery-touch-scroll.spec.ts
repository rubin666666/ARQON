import {test,expect} from '@playwright/test';

test('touch scrolling from gallery controls does not activate them',async({page,browserName,isMobile})=>{
 test.skip(browserName!=='chromium'||!isMobile,'Touch gesture uses a mobile Chromium context');
 await page.goto('en/');
 await page.getByRole('button',{name:'Open model gallery',exact:true}).click();
 const session=await page.context().newCDPSession(page);
 for(const selector of ['.model-specifications-button','.model-card-compare']){
  const target=page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box=(await target.boundingBox())!;
  const x=box.x+box.width/2,y=box.y+box.height/2;
  const before=await page.locator('.gallery-dialog .model-dialog-scroll').evaluate(el=>el.scrollTop);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=6;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*20}]});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect(page.locator('.model-drawer')).toHaveCount(0);
  await expect(page.locator('.gallery-card input:checked')).toHaveCount(0);
  await expect.poll(()=>page.locator('.gallery-dialog .model-dialog-scroll').evaluate(el=>el.scrollTop)).toBeGreaterThan(before);
 }
});

