const {test,expect}=require('@playwright/test');
const upright={width:390,height:844},sideways={width:844,height:390};
test.use({hasTouch:true,isMobile:true,viewport:upright});

test('held joystick works after clearing a level and rotating back during the next level',async({page,browserName})=>{
  await page.route('**/holding-camp/game.js*',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace(/\}\)\(\);\s*$/, 'window.readX=()=>santa.x;})();');
    await route.fulfill({response,body});
  });
  await page.goto('/');
  await page.evaluate(()=>launchGame(byId('camp'),0,{}));
  const game=page.frameLocator('#game');
  const stick=game.locator('#move-pad');
  const start=async()=>{
    await page.locator('#intro-skip').tap();
    await game.locator('#start').tap();
    await page.setViewportSize(sideways);
    await expect(game.locator('#start')).toBeHidden();
    await expect(stick).toBeVisible();
  };
  const client=browserName==='chromium'?await page.context().newCDPSession(page):null;
  const hold=async()=>{
    const b=await stick.boundingBox();
    const x=b.x+b.width*.8,y=b.y+b.height/2;
    if(client)return client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await page.mouse.move(x,y);
    await page.mouse.down();
  };
  const release=()=>client?client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):page.mouse.up();
  await start();
  await hold();
  await page.evaluate(()=>finishMission());
  await release();
  await page.setViewportSize(upright);
  await page.locator('#intro-skip').tap();
  await page.locator('#save-continue').tap();
  await expect(page.locator('#intro-kicker')).toContainText('Level 2');
  await start();
  const x=()=>stick.evaluate(()=>window.readX());
  // The pause sheet changes on resize. Wait for the game loop to observe
  // each orientation before rotating again, or no countdown is scheduled.
  const retries=game.locator('.field-retries');
  await expect(retries).toBeVisible();
  await page.setViewportSize(upright);
  await expect(page.locator('#turn-gate')).toBeVisible();
  await expect(game.locator('#pause-sheet')).toBeVisible();
  await expect(retries).toBeHidden();
  await page.setViewportSize(sideways);
  const count=game.locator('.field-ready');
  await expect(count).toBeVisible();
  const before=await x();
  await hold();
  await expect(count).toBeVisible();
  expect(await x()).toBe(before);
  await expect(count).toBeHidden();
  await expect.poll(x).toBeGreaterThan(before+2);
  await release();
  await expect.poll(()=>stick.evaluate(p=>p.style.getPropertyValue('--stick-x'))).toBe('0px');
});
