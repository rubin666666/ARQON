import {test,expect} from '@playwright/test';

test('focused field stays inside the calculator body when keyboard space is reduced',async({page})=>{
 await page.setViewportSize({width:390,height:440});
 await page.goto('en/');
 await page.locator('#calculator-launch').click();
 await page.getByRole('button',{name:'Next',exact:true}).click();
 const field=page.locator('#eng-dryerPrice');
 await field.evaluate(el=>{
  document.querySelector('.calculator-window-body')!.scrollTop=0;
  (el as HTMLInputElement).focus({preventScroll:true});
 });
 await expect.poll(()=>field.evaluate(el=>{
  const r=el.getBoundingClientRect(),b=document.querySelector('.calculator-window-body')!.getBoundingClientRect();
  return r.top>=b.top && r.bottom<=b.bottom;
 })).toBe(true);
});

test('closing calculator restores the page position and launch button',async({page})=>{
 await page.goto('en/');
 const launch=page.locator('#calculator-launch');
 await launch.scrollIntoViewIfNeeded();
 await launch.click();
 const y=await page.evaluate(()=>window.scrollY);
 await page.getByRole('button',{name:'Close calculator',exact:true}).click();
 await expect(launch).toBeFocused();
 await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeCloseTo(y,0);
});

