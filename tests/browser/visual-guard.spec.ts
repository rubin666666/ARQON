import {test,expect} from '@playwright/test';

for(const width of [768,1024,2560,3440]){
  test('layout and theme stability at '+width,async({page},info)=>{
    test.skip(info.project.name!=='desktop','Chromium desktop viewport sweep');
    await page.setViewportSize({width,height:width<1000?1024:1080});
    await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
    await page.goto(width===1024||width===3440?'en/':'./');
    const toggle=page.getByRole('button',{name:/Toggle theme|Перемкнути тему/}).first();
    await toggle.waitFor();
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.locator('.model-list > summary').click();
  await page.locator('.model-chart summary').click();
    const survey=()=>page.evaluate(()=>{
      const problems:string[]=[];
      const root=document.documentElement;
      if(root.scrollWidth>root.clientWidth+1)problems.push('page overflow');
      const nodes=[...document.querySelectorAll<HTMLElement>('.hero-links .button, .product-preview, .model-chart, .faq-search, .faq-topic, #calculator-launch')].filter(el=>el.offsetWidth);
      const boxes=nodes.map(el=>el.getBoundingClientRect());
      boxes.forEach((rect,i)=>{
        const el=nodes[i];
        if(rect.left < -1||rect.right>root.clientWidth+1||el.scrollWidth>el.clientWidth+2)
          problems.push('overflow '+el.className);
        for(const other of boxes.slice(i+1)){
          if(Math.min(rect.right,other.right)-Math.max(rect.left,other.left)>2&&
            Math.min(rect.bottom,other.bottom)-Math.max(rect.top,other.top)>2)
            problems.push('overlap '+el.className);
        }
      });
      return {problems,layout:boxes.map(r=>[r.x+window.scrollX,r.y+window.scrollY,r.width,r.height].map(Math.round))};
    });
    try{
      const light=await survey();
      expect(light.layout.length).toBeGreaterThanOrEqual(13);
      expect(light.problems).toEqual([]);
      await toggle.click();
      await expect(page.locator('html')).toHaveClass(/dark/);
      await expect.poll(survey).toEqual(light);
    }catch(error){
      await page.screenshot({path:info.outputPath('layout.png'),fullPage:true});
      throw error;
    }
  });
}

test('saved calculator keeps its three actions aligned below the introduction',async({page},info)=>{
  test.skip(info.project.name!=='desktop','Wide desktop viewport');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1736,height:960});
  await page.goto('./');
  await page.locator('#calculator-launch').click();
  const volume=page.locator('#eng-volume');
  await volume.click();
  await volume.fill('820');
  await volume.press('Tab');
  await page.keyboard.press('Escape');
  const card=page.locator('.calculator-launch-card');
  await expect(card.locator('#calculator-launch')).toContainText('Продовжити');
  for(const width of [1736,2560,1280]){
    await page.setViewportSize({width,height:960});
    const boxes=await card.locator(':scope > div:first-child, :scope > #calculator-launch, :scope > .estimate-toggle').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
    const [intro,primary,quick,example]=boxes;
    expect(primary.top).toBeGreaterThan(intro.bottom);
    for(const id of ['quick','example']){
      await card.locator('#toggle-'+id).click();
      const panel=card.locator('#panel-'+id);
      await expect(panel).toBeVisible();
      await expect(card.locator('.estimate-panel:visible')).toHaveCount(1);
      expect(await panel.evaluate(el=>el.clientWidth)).toBeGreaterThan(800);
      const positions=await card.locator(':scope > button').evaluateAll(items=>items.map(item=>item.getBoundingClientRect().top));
      expect(Math.max(...positions)-Math.min(...positions)).toBeLessThan(1);
      await card.locator('#toggle-'+id).click();
    }
    expect(Math.abs(intro.x+intro.width/2-(quick.x+quick.width/2))).toBeLessThan(1);
    for(const item of [quick,example]){
      expect(item.top).toBe(primary.top);
      expect(item.height).toBe(primary.height);
    }
  }
});

for(const locale of ['./','en/'])test('open FAQ and landscape calculator stay readable '+locale,async({page},info)=>{
  test.skip(info.project.name!=='mobile','Touch landscape coverage');
  await page.setViewportSize({width:568,height:320});
  await page.goto(locale);
  await page.evaluate(()=>document.fonts.ready);
  for(const topic of await page.locator('#faq .faq-topic > summary').all())await topic.click();
  const questions=page.locator('#faq .faq-list summary');
  expect(await questions.count()).toBeGreaterThan(0);
  for(const summary of await questions.all()){
    await summary.click();
    await expect(summary.locator('..')).toHaveAttribute('open','');
    expect(await summary.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  await page.locator('#calculator-launch').click();
  const body=page.locator('.calculator-window-body');
  const close=page.locator('.calculator-window-heading .modal-close');
  await expect(close).toBeInViewport();
  await expect.poll(()=>body.evaluate(el=>el.clientHeight)).toBeGreaterThan(190);
  for(const step of await page.locator('.calculator-progress button').all()){
    await expect(step).toBeInViewport();
    await step.click();
    await expect(step).toHaveAttribute('aria-current','step');
  }
  await expect(page.locator('#calculator-result')).toBeVisible();
  await close.click();
  await expect(body).toBeHidden();
});
