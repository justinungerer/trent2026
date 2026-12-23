'use strict';
const { test, expect } = require('@playwright/test');
const slot='trent-campaign-save';
test.use({hasTouch:true,isMobile:true});
test.describe.configure({mode:'parallel'});
test.beforeEach(async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.locator('#campaign-start')).toBeVisible();
});
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),slot);
async function finish(page,chapter,index,score=9){
  await page.evaluate(({chapter,index,score})=>{
    const ch=byId(chapter);
    active={chapter:ch,levels:TrentLevels[chapter],levelIndex:index,score,
      flightLoadout:chapter==='frost'?['laser','missile','volley']:undefined};
    finishMission();
  },{chapter,index,score});
  await page.locator('#intro-skip').click();
}
test('save and quit restores weapons and quiz bonus after reload',async({page})=>{
  await finish(page,'frost',0);
  await page.locator('#save-quit').click();
  await expect(page.locator('#continue-game')).toContainText('Level 2');
  await page.reload();
  await page.click('#continue-open');
  await page.locator('#continue-game').click();
  await expect(page.locator('#intro-kicker')).toContainText('Level 2');
  await page.locator('#intro-skip').click();
  const game=page.frameLocator('#game');
  await game.locator('#action').click();
  expect(await game.locator('body').evaluate(()=>player.stack)).toEqual(['laser','missile','volley']);
  expect(new URL(await page.locator('#game').getAttribute('src')).searchParams.get('bonus')).toBe('2');
});
test('restore Buddy equipment, auto-save, backup and settings',async({page})=>{
  await finish(page,'shelf',0,10);
  await page.check('#auto-save');
  await page.click('#save-quit');
  await expect(page.locator('#continue-open')).toBeEnabled();
  const first=await saved(page);
  await page.reload();
  await page.click('#continue-open');
  await page.click('#continue-game');
  await page.click('#intro-skip');
  await expect(page.frameLocator('#game').locator('#action')).toBeVisible();
  const query=new URL(await page.locator('#game').getAttribute('src')).searchParams;
  expect(query.get('charges')).toBe('4');
  await page.evaluate(()=>finishMission());
  await page.click('#intro-skip');
  await expect(page.locator('#intro-kicker')).toContainText('Level 3');
  expect((await saved(page)).level).not.toBe(first.level);
  await page.reload();
  await page.click('#continue-open');
  await page.click('#auto-save-setting');
  expect((await saved(page)).auto).toBe(false);
  await page.evaluate(k=>localStorage.setItem(k,'{'),slot);
  await page.reload();
  await expect(page.locator('#home-status')).toContainText('Recovered');
  await expect(page.locator('#continue-game')).toContainText('Level 2');
});
test('password sharing and chapter transitions keep campaign separate',async({page})=>{
  await finish(page,'night',2);
  await expect(page.locator('.pin-code')).toHaveText('SKY');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async d=>window.lastShare=d}));
  await page.click('#share-password');
  expect((await page.evaluate(()=>window.lastShare)).text).toContain('SKY');
  await page.click('#save-quit');
  await expect(page.locator('#continue-open')).toBeEnabled();
  const first=await saved(page);
  await page.click('#password-open');
  await page.fill('#pin','HOME');
  await page.click('#pin-submit');
  await expect(page.locator('.chapter-menu-row').last()).toContainText('Continue at');
  expect(await saved(page)).toEqual(first);
  await page.reload();
  await page.click('#continue-open');
  await page.click('#continue-game');
  await expect(page.locator('#intro-kicker')).toContainText('Chapter 2');
});
test('new game and earlier saves require consent, skipping leaves old save intact',async({page})=>{
  await finish(page,'rail',1);
  await page.click('#save-quit');
  await expect(page.locator('#continue-open')).toBeEnabled();
  const first=await saved(page);
  const warnings=[];
  page.on('dialog',async d=>{warnings.push(d.message());await d.dismiss();});
  await page.click('#campaign-start');
  await expect(page.locator('#continue-open')).toBeEnabled();
  await finish(page,'prologue',0,0);
  await page.click('#save-continue');
  await page.click('#skip-save');
  expect(warnings).toHaveLength(2);
  expect(await saved(page)).toEqual(first);
});
test('failed storage never claims success and never blocks play',async({page})=>{
  await finish(page,'night',0);
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota');};});
  await page.click('#save-continue');
  await expect(page.locator('.save-result')).toContainText('Save failed');
  await page.click('#skip-save');
  await expect(page.locator('#intro-kicker')).toContainText('Level 2');
});
test('test mode skips save prompts and victory is resumable',async({page})=>{
  await page.evaluate(()=>{testMode=true;});
  await finish(page,'prologue',0,0);
  await expect(page.locator('#intro-kicker')).toContainText('Level 2');
  expect(await saved(page)).toBeNull();
  await page.reload();
  await finish(page,'chimney',2);
  await page.click('#save-quit');
  await expect(page.locator('#continue-game')).toContainText('100%');
  await page.reload();
  await page.click('#continue-open');
  await page.click('#continue-game');
  await expect(page.locator('#ending')).toBeVisible();
});
test('small phone fits all choices and the campaign map can share again',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await finish(page,'shelf',2);
  await expect(page.locator('#skip-save')).toBeInViewport({ratio:1});
  await page.tap('#save-quit');
  await page.tap('#headquarters-open');
  await page.getByRole('button',{name:'Campaign map'}).tap();
  await page.tap('.menu-password summary');
  await expect(page.locator('.menu-password .pin-code')).toHaveText('WIRE');
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await page.tap('#copy-password');
  await expect(page.locator('.menu-password small')).toContainText('Touch and hold');
});
test('auto-save waits at the chapter popup and starts the correct film', async ({page})=>{
  await finish(page,'frost',1);
  await page.check('#auto-save');
  await page.tap('#save-continue');
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 2 · Level 3');
  await finish(page,'frost',2);
  const popup=page.getByRole('dialog',{name:'White Rail'});
  await expect(popup).toBeVisible();
  await expect(popup.locator('.save-result')).toContainText('Saved on this device');
  await popup.getByRole('button',{name:'Start Chapter 3'}).tap();
  await expect(popup).toBeHidden();
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 3');
  await expect(page.locator('#intro-video')).toHaveAttribute('src',/rail\.mp4/);
});
test('chapter popup can continue without writing a save', async ({page})=>{
  await finish(page,'shelf',2);
  await page.getByRole('button',{name:'Start Chapter 7 without saving'}).tap();
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 7');
  expect(await saved(page)).toBeNull();
});
test('exit to title during regular campaign keeps the last save intact',async({page})=>{
  await finish(page,'frost',0);
  await page.tap('#save-continue');
  await page.tap('#intro-skip');
  const game=page.frameLocator('#game');
  await game.locator('#action').tap();
  const before=await saved(page);
  await game.locator('#pause').tap();
  await game.getByRole('button',{name:'Exit to title screen'}).tap();
  await page.locator('#mission-exit [value=leave]').tap();
  await expect(page.locator('#continue-game')).toContainText('Level 2');
  expect(await saved(page)).toEqual(before);
});

test('retake quiz from a save upgrades the same level and keeps its weapons',async({page})=>{
  await finish(page,'frost',0,6);
  await page.click('#save-quit');
  const before=await saved(page);
  await page.reload();
  await page.click('#continue-open');
  await page.waitForSelector('#retake-save');
  await page.evaluate(()=>{testMode=true;});
  await page.click('#retake-save');
  await page.getByText('Begin questions').click();
  for(let i=0;i<10;i++){
    await page.locator('.choice:has(em):enabled').evaluate(b=>b.click());
    await page.locator('.quiz-review .primary').click();
  }
  await expect(page.getByText('Rewards upgraded')).toBeVisible();
  expect(await saved(page)).toEqual({...before,score:10});
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.locator('#intro-kicker')).toContainText('Level 2');
  await page.click('#intro-skip');
  await expect(page.frameLocator('#game').locator('#action')).toBeVisible();
  const params=new URL(await page.locator('#game').getAttribute('src')).searchParams;
  expect(params.get('bonus')).toBe('3');
  expect(JSON.parse(params.get('loadout'))).toEqual(before.loadout);
});

test('retake quiz after game over keeps better rewards and restarts the same level',async({page})=>{
  await finish(page,'frost',1,9);
  await page.click('#save-quit');
  const before=await saved(page);
  await page.click('#continue-open');
  await page.click('#continue-game');
  await page.click('#intro-skip');
  const game=page.frameLocator('#game');
  await game.locator('#action').click();
  await game.locator('body').evaluate(()=>{
    Field.checkpoint();
    if(Field.retriesLeft!==5) throw Error('Missing quiz retries');
    for(let i=0;i<5;i++)Field.autoRetry();
    gameOver('hull');
  });
  await game.locator('.retake-quiz').click();
  await expect(page.getByText('Begin questions')).toBeVisible();
  await page.getByText('Keep rewards and play').click();
  await expect(game.locator('#action')).toBeVisible();
  await game.locator('#action').click();
  expect(await game.locator('body').evaluate(()=>[Field.retriesLeft,MAX_HULL,player.stack])).toEqual([5,5,before.loadout]);
  expect(new URL(await page.locator('#game').getAttribute('src')).searchParams.get('sequence')).toBe('3');
  expect(await saved(page)).toEqual(before);
});

test('retake quiz cannot downgrade Buddy equipment or change the bookmark',async({page})=>{
  await finish(page,'shelf',1,10);
  await page.click('#save-quit');
  const before=await saved(page);
  await page.click('#continue-open');
  await page.waitForSelector('#retake-save');
  await page.evaluate(()=>{testMode=true;});
  await page.click('#retake-save');
  await page.getByText('Begin questions').click();
  for(let i=0;i<10;i++){
    await page.locator('.choice:has(em):enabled').evaluate(b=>{
      const wrong=[...b.parentNode.children].filter(choice=>choice!==b);
      wrong[0].click();
      wrong[1].click();
    });
    await page.locator('.quiz-review .primary').click();
  }
  await expect(page.getByText('Rewards kept')).toBeVisible();
  expect(await saved(page)).toEqual(before);
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.click('#intro-skip');
  await expect(page.locator('#game')).toHaveAttribute('src',/ribbon=enchanted/);
});

test('Command HQ offers the same optional retake on a small phone',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await finish(page,'yard',0,7);
  await page.tap('#save-quit');
  await page.tap('#continue-open');
  await expect(page.locator('#retake-save')).toBeInViewport({ratio:1});
  await page.tap('#close-save');
  await page.tap('#headquarters-open');
  await page.getByRole('button',{name:'Campaign map'}).tap();
  await page.getByRole('button',{name:'Retake quiz before continuing'}).tap();
  await page.getByText('Keep rewards and play').tap();
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 4 · Level 2');
});

test('chapter reward previews match on first quizzes and retakes',async({page})=>{
  const rewards=['hearts','hull points','hit limit','Send Mack','steam','enchanted ribbons',
    'maze','Santa','wrapping and loading','final fight'];
  for(const [index,keyword] of rewards.entries()){
    const table=page.locator('.quiz-rewards');
    await page.evaluate(i=>afterIntro(CHAPTERS[i],{}),index+1);
    await expect(table.locator('th')).toHaveText(['8/10','9/10','10/10']);
    const rows=await table.locator('td').allTextContents();
    expect(rows[2]).toContain(keyword);
    for(const [i,row] of rows.entries()) expect(row).toContain((i+1)+' extra retr');
    expect(new Set(rows).size).toBe(3);
    await expect(page.getByText('Begin questions')).toBeInViewport({ratio:1});
    await page.evaluate(i=>retakeQuiz(CHAPTERS[i],9,()=>{}),index+1);
    await expect(table.locator('td')).toHaveText(rows);
    await expect(table.locator('th:has(strong)')).toContainText('9/10');
    await expect(page.getByText('Keep rewards and play')).toBeInViewport({ratio:1});
  }
});

test('quiz tiers give each chapter extra retries without refilling at checkpoints',async({page})=>{
  test.setTimeout(90000);
  for(let i=1;i<=10;i++){
    const bonus=1+(i-1)%3;
    await page.goto('/');
    await page.evaluate(([i,score])=>launchGame(CHAPTERS[i],score,{}),[i,7+bonus]);
    await page.locator('#intro-skip').tap();
    const game=page.frameLocator('#game');
    await expect(game.locator('#action, #start').first()).toBeVisible();
    if(i===1) await expect(game.locator('#retry-limit')).toHaveText(String(3+bonus));
    const counts=await game.locator('body').evaluate(()=>{
      Field.begin();
      const initial=Field.retriesLeft;
      Field.checkpoint();
      Field.autoRetry();
      Field.checkpoint();
      const after=Field.retriesLeft;
      Field.begin();
      return [initial,after,Field.retriesLeft];
    });
    expect(counts).toEqual([3+bonus,2+bonus,3+bonus]);
  }
});
