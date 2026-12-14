import {test,expect} from '@playwright/test';

test('model capacity scale and scenario columns stay aligned at narrow widths',async({page})=>{
 await page.setViewportSize({width:320,height:700});
 await page.goto('en/');
 const bars=page.locator('.product-preview .capacity-bar > span');
 await expect(bars).toHaveCount(6);
 const ratios=await bars.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width/node.parentElement!.getBoundingClientRect().width));
 expect(ratios[0]).toBeCloseTo(6/30,2);
 expect(ratios[5]).toBeCloseTo(1,2);
 const click=async(name:string)=>page.getByRole('button',{name,exact:true}).click();
 await page.locator('#calculator-launch').click();
 await click('Next');
 await click('Results');
 await click('Pin scenario A');
 await click('Edit scenario B');
 const volume=page.locator('#eng-volume');
 await volume.click();
 await volume.fill('2345');
 await volume.press('Tab');
 await click('Next');
 await click('Results');
 const row=page.locator('.scenario-table tbody tr[data-different="true"]').first();
 await expect(page.locator('.scenario-table .scenario-delta').first()).toHaveText(/B vs A [−+].+ h$/);
 await expect(row.locator('td[data-scenario=a] .scenario-key')).toHaveText('A');
 await expect(row.locator('td[data-scenario=b] .scenario-key')).toHaveText('B');
 await expect(page.locator('.scenario-values')).toContainText('2,345');
 expect(await page.locator('.scenario-table-wrap').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
});
