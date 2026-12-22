import {test,expect} from '@playwright/test';

test('a stalled PDF font request times out and unlocks retry',async({page})=>{
  test.setTimeout(40000);
  await page.goto('en/');
  await page.getByRole('link',{name:'Open calculator',exact:true}).click();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByRole('button',{name:'Results',exact:true}).click();
  await page.getByRole('button',{name:'Download detailed PDF',exact:true}).click();
  await page.route('**/fonts/NotoSans.ttf',()=>{});
  await page.getByRole('button',{name:'Download file',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('Could not generate the file. Please retry.',{timeout:25000});
  await expect(page.getByRole('button',{name:'Download file',exact:true})).toBeEnabled();
});

test('closing a pending PDF cancels it and permits a fresh download',async({page})=>{
  test.setTimeout(60000);
  await page.goto('en/');
  await page.getByRole('link',{name:'Open calculator',exact:true}).click();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByRole('button',{name:'Results',exact:true}).click();
  await page.getByRole('button',{name:'Download detailed PDF',exact:true}).click();
  let release!:()=>void;
  const hold=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/fonts/NotoSans.ttf',async route=>{await hold;await route.continue().catch(()=>{});});
  const request=page.waitForRequest('**/fonts/NotoSans.ttf');
  let downloads=0;page.on('download',()=>downloads++);
  await page.getByRole('button',{name:'Download file',exact:true}).click();
  await request;
  await page.getByRole('button',{name:'Close report',exact:true}).click();
  await expect(page.getByRole('button',{name:'Download detailed PDF',exact:true})).toBeEnabled();
  release();await page.unroute('**/fonts/NotoSans.ttf');
  await page.getByRole('button',{name:'Download detailed PDF',exact:true}).click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download file',exact:true}).click();
  expect(await (await download).failure()).toBeNull();
  await expect(page.getByRole('dialog',{name:'Calculation result PDF',exact:true})).toHaveCount(0);
  expect(downloads).toBe(1);
});

test('mobile hero and window content load only the required resources',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const requests:string[]=[];page.on('request',r=>requests.push(r.url()));
  await page.goto('en/');
  await page.evaluate(()=>document.fonts.ready);
  await expect(page.locator('.hero-product-art img')).toHaveCount(1);
  expect(requests.filter(url=>url.includes('/images/sahara-product-v2-640.webp'))).toHaveLength(1);
  expect(requests.some(url=>url.includes('/images/sahara-product-v2-800.webp'))).toBe(false);
  expect(requests.some(url=>url.includes('/images/sahara-product-v2-1200'))).toBe(false);
  expect(requests.some(url=>url.endsWith('/sahara-hero.webp'))).toBe(false);
  expect(requests.filter(url=>/model-explorer-content|about-panels|dryer-panels/.test(url))).toEqual([]);
  await page.getByRole('button',{name:/More about the company/}).click();
  await expect(page.getByRole('dialog').getByRole('heading',{name:'Who we are',exact:true})).toBeVisible();
  expect(requests.some(url=>url.includes('about-panels'))).toBe(false);
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Open model gallery',exact:true}).click();
  await expect(page.locator('.gallery-card')).toHaveCount(6);
  await expect(page.locator('.gallery-series-note')).toHaveCount(1);
  await page.locator('.gallery-card .model-specifications-button').first().click();
  await page.locator('.model-drawer .model-photo img').evaluate((img:HTMLImageElement)=>img.decode());
  expect(requests.filter(url=>url.endsWith('/sahara-preview.webp'))).toHaveLength(1);
  expect(requests.some(url=>url.includes('model-explorer-content'))).toBe(false);
});



test('unavailable hero keeps its dimensions and uses a placeholder',async({page})=>{
 await page.route('**/images/sahara-product-v2*.webp',route=>route.abort());
 await page.goto('en/');
 const image=page.locator('.hero-art img:visible, .hero-mobile-art img:visible');
 await expect(image).toHaveAttribute('data-unavailable','true');
 expect(await image.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 const bounds=await image.boundingBox();expect(bounds?.width).toBeGreaterThan(100);
});





test('a valid photo still displays after an unavailable gallery image',async({page})=>{
 await page.route('**/sahara-hero*.webp',route=>route.abort());
 await page.goto('en/');
 await page.getByRole('button',{name:'Open model gallery',exact:true}).click();
 await page.getByRole('button',{name:'Enlarge image S10',exact:true}).click();
 const photo=page.locator('.model-photo-stage img');
 await expect(photo).toHaveAttribute('data-unavailable','true');
 await page.getByRole('button',{name:'Next image',exact:true}).click();
 await expect(photo).not.toHaveAttribute('data-unavailable','true');
 await expect.poll(()=>photo.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
});


test('all information windows work after the loaded page loses network access',async({page,context,isMobile})=>{
 await page.goto('en/');
 await page.getByRole('button',{name:'Open model gallery',exact:true}).waitFor();
 await context.setOffline(true);
 try {
  await page.getByRole('button',{name:/More about the company/}).click();
  await expect(page.getByRole('dialog').getByRole('heading',{name:'Who we are',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/More about the company/})).toBeFocused();
  const dryer=page.getByRole('button',{name:/More about the dryer/});
  // Finish focus-induced scrolling before the pointer is pressed/released.
  await dryer.focus();
  await dryer.scrollIntoViewIfNeeded();
  if(isMobile)await dryer.tap();else await dryer.click();
  await expect(page.getByRole('tab').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/More about the dryer/})).toBeFocused();
  await page.getByRole('button',{name:'Open model gallery',exact:true}).click();
  await expect(page.locator('.gallery-card')).toHaveCount(6);
  await page.getByRole('button',{name:'Open specifications',exact:true}).first().click();
  await expect(page.locator('.model-specification-groups')).toBeVisible();
 await expect(page.locator('.model-specs')).toHaveCount(3);
 await expect(page.locator('.model-specs [data-spec-id]')).toHaveCount(18);
 for(const group of await page.locator('.model-specs').all())await expect(group).toBeVisible();
 } finally {await context.setOffline(false);}
});

test('wide hero aligns with the header and requests one full-size image',async({page},info)=>{
  test.skip(info.project.name!=='desktop','Wide desktop viewport');
  await page.setViewportSize({width:2534,height:1258});
  const requests:string[]=[];
  page.on('request',r=>{if(r.url().includes('/images/sahara-product-v2'))requests.push(r.url());});
  await page.goto('./');
  await page.evaluate(()=>document.fonts.ready);
  const art=page.locator('.hero-product-art img');
  await expect.poll(()=>art.evaluate((i:HTMLImageElement)=>i.naturalWidth)).toBeGreaterThan(1500);
  expect(requests).toHaveLength(1);
  await expect(page.locator('.hero-links .button').last()).toBeInViewport({ratio:1});
  const title=await page.locator('.hero h1').boundingBox();
  const logo=await page.locator('header .brand').boundingBox();
  expect(Math.abs(title!.x-logo!.x)).toBeLessThan(32);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
