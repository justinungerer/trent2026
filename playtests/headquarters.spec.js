'use strict';
const {test,expect}=require('@playwright/test');
test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
test.beforeEach(async({page})=>{
  await page.goto('/');
  await expect(page.locator('#headquarters-open')).toBeVisible();
});
async function enter(page,name){
  await page.locator('#headquarters-open').tap();
  await page.getByRole('button',{name,exact:true}).tap();
}
async function seed(page,index=0){
  await page.evaluate(index=>{
    const ch=CHAPTERS[index], level=TrentLevels[ch.id][2];
    TrentSaves.importSave({chapter:ch.id,level:level.id,version:1,savedAt:Date.now()-2*86400000,score:9,auto:false});
    records[level.id]={score:9450,clears:1,best:110,time:110,hits:0};
    localStorage.setItem(logKey,JSON.stringify(records));showStart();
  },index);
}
test('new player map, locked missions and install assets',async({page,request})=>{
  await enter(page,'Campaign map');
  await expect(page.locator('.hq-map button')).toHaveCount(11);
  await page.locator('.hq-map button').last().tap();
  await expect(page.locator('.hq-detail button:enabled')).toHaveCount(0);
  await page.locator('.hq-map button').first().tap();
  await expect(page.locator('.hq-detail button:enabled')).toHaveCount(0);
  await page.getByText('Close',{exact:true}).tap();
  await page.click('#password-open');
  await page.fill('#pin','BEACH');
  await page.tap('#pin-submit');
  await page.reload();
  await enter(page,'Campaign map');
  await expect(page.locator('.hq-detail button:enabled,.menu-password')).toHaveCount(0);
  const manifest=await (await request.get('/app.webmanifest')).json();
  expect(manifest.display).toBe('standalone');
  for(const icon of manifest.icons)expect((await request.get(icon.src)).ok()).toBeTruthy();
});
test('medals, journal, recap and story resume',async({page})=>{
  await seed(page);
  await enter(page,'Trophy room');
  await expect(page.locator('.hq-award')).toHaveCount(50);
  await expect(page.locator('.hq-award.Gold')).toHaveCount(1);
  await page.locator('.hq-head button').first().tap();
  await page.getByText('Field journal',{exact:true}).tap();
  await expect(page.locator('.hq-paper h3')).toContainText('Seawall');
  const contrast=await page.locator('.hq-paper').evaluate(paper=>{
    function luminance(color){
      const [r,g,b]=color.match(/\d+/g).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    }
    const background=luminance(getComputedStyle(paper).backgroundColor);
    return Math.min(...Array.from(paper.querySelectorAll('small,h3,p,em'),el=>
      (background+.05)/(luminance(getComputedStyle(el).color)+.05)));
  });
  expect(contrast).toBeGreaterThanOrEqual(7);
  await page.getByText('Close',{exact:true}).tap();
  await page.click('#continue-open');
  await page.locator('#continue-game').tap();
  await expect(page.locator('#hq-title')).toHaveText('Previously');
  await page.getByText('Skip recap · Continue').tap();
  await expect(page.locator('#intro-kicker')).toContainText('Chapter 1');
});
test('radio and cinema restore headquarters without starting gameplay',async({page})=>{
  await seed(page);
  await enter(page,'Christmas metal');
  await expect(page.locator('.hq-nav button')).toHaveCount(17);
  await page.locator('.hq-nav button').last().tap();
  await expect(page.locator('.hq audio')).toHaveAttribute('src',/silent-night/);
  await page.getByText('Next',{exact:true}).tap();
  await expect(page.locator('.hq audio')).toHaveAttribute('src',/jingle-bells/);
  await page.locator('.hq-head button').first().tap();
  await page.getByText('Film theater',{exact:true}).tap();
  await page.getByText('Ramp and Rally',{exact:true}).tap();
  await page.locator('#intro-skip').tap();
  await expect(page.locator('#hq-title')).toHaveText('Film theater');
  await page.getByText('After Ramp and Rally',{exact:true}).tap();
  await page.locator('#intro-skip').tap();
  await expect(page.locator('#mission')).toBeHidden();
  await expect(page.locator('#hq-title')).toHaveText('Film theater');
});
test('save export, clean import and corrupt file rejection',async({page})=>{
  await seed(page,4);await enter(page,'Save transfer');
  const file=page.waitForEvent('download');
  await page.getByText('Export save and medals').tap();
  const path=await (await file).path();
  await page.evaluate(()=>localStorage.clear());
  await page.reload();await enter(page,'Save transfer');
  const input=page.locator('.hq input[type=file]');
  await input.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await expect(page.locator('.hq [role=status]')).toContainText('Invalid');
  page.once('dialog',d=>d.accept());
  await input.setInputFiles(path);
  await expect(page.locator('#continue-game')).toContainText('Chapter 5');
  await page.reload();await enter(page,'Trophy room');
  await expect(page.locator('.hq-award.Gold')).toHaveCount(1);
});
test('New Game Plus preserves the bookmark on both failed and successful targets',async({page})=>{
  await seed(page,10);
  const bookmark=await page.evaluate(()=>TrentSaves.read().raw);
  await enter(page,'New Game Plus');
  for(const hits of [2,1]){
    await page.locator('.hq-body .hq-gold').first().tap();
    await page.locator('#intro-skip').tap();
    const game=page.frameLocator('#game');
    await expect(game.locator('#start')).toBeVisible();
    await page.evaluate(hits=>{
      document.querySelector('#game').contentWindow.Field.report=()=>({hits,seconds:90});
      finishMission();
    },hits);
    await expect(page.locator('.hq-label')).toHaveText(hits===2?'Try again':'Veteran mission cleared');
    await page.getByText('Second tour',{exact:true}).tap();
    expect(await page.evaluate(()=>TrentSaves.read().raw)).toBe(bookmark);
  }
  await expect(page.locator('.hq-body .hq-gold')).toContainText('02 ·');
});
test('custom touch layout is applied in the level frame',async({page})=>{
  await enter(page,'Controls');
  await page.locator('.hq-slider input').first().fill('110');
  await page.getByText('Save layout').tap();
  await page.getByText('Close',{exact:true}).tap();
  await page.evaluate(()=>launchGame(CHAPTERS[8],0,{selectedLevel:0,returnToMenu:showStart}));
  await page.locator('#intro-skip').tap();
  const game=page.frameLocator('#game');
  await game.locator('#start').tap();
  await page.setViewportSize({width:667,height:375});
  await expect(game.locator('.attacks')).toHaveCSS('scale','1.1');
  await expect(game.locator('#dropkick')).toBeInViewport({ratio:1});
});

test('headquarters hotspots and complete campaign collection',async({page})=>{
  await seed(page,10);
  await page.evaluate(()=>{
    for(const ch of CHAPTERS)for(const level of TrentLevels[ch.id])
      records[level.id]={best:75,score:9625,clears:1,time:75,hits:0,plus:true};
    showStart();
  });
  await enter(page,'Pet Mack');
  await expect(page.locator('.hq-label')).toContainText('Mack');
  await page.getByRole('button',{name:'Medals',exact:true}).tap();
  await expect(page.locator('.hq-label')).toContainText('50 / 50');
  await page.locator('.hq-head button').first().tap();
  await page.getByRole('button',{name:'Journal',exact:true}).tap();
  const entries=page.getByLabel('Journal entry');
  await expect(entries.locator('option')).toHaveCount(33);
  for(let n=0;n<33;n++){
    await entries.selectOption(String(n));
    await page.locator('.hq-paper img').evaluate(img=>img.decode());
    await expect(page.locator('.hq-paper p').first()).not.toBeEmpty();
  }
  await page.locator('.hq-head button').first().tap();
  await page.getByRole('button',{name:'Films',exact:true}).tap();
  await page.getByLabel('Film chapter').selectOption('10');
  await expect(page.getByText('The Last Roof',{exact:true})).toBeEnabled();
});

test('map replay returns to the selected chapter without changing the bookmark',async({page})=>{
  await seed(page,4);
  const before=await page.evaluate(()=>TrentSaves.read().raw);
  await enter(page,'Campaign map');
  await expect(page.locator('.hq-missions button').first()).toContainText('Continue');
  await page.locator('.hq-map button').first().tap();
  await page.locator('.hq-missions button').first().tap();
  await page.locator('#intro-skip').tap();
  await expect(page.locator('#mission-menu')).toHaveText('Campaign map');
  await page.locator('#mission-menu').tap();
  await page.getByRole('button',{name:'Leave level'}).tap();
  await expect(page.locator('.hq-map button').first()).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>TrentSaves.read().raw)).toBe(before);
});

test('mission debrief shows the current medal and resumes from the next map row',async({page})=>{
  await page.evaluate(()=>launchGame(CHAPTERS[0],0,{}));
  await page.locator('#intro-skip').tap();
  await expect(page.frameLocator('#game').locator('#start')).toBeVisible();
  await page.evaluate(()=>{
    const id=TrentLevels[CHAPTERS[0].id][0].id;
    records[id]={best:60,score:9700,hits:0,clears:1,time:60};
    document.querySelector('#game').contentWindow.Field.report=()=>({hits:1,seconds:150});
    finishMission();
  });
  await page.locator('#intro-skip').tap();
  await expect(page.locator('.dispatch-art span')).toContainText('Silver');
  await page.locator('#save-quit').tap();
  await enter(page,'Campaign map');
  await expect(page.locator('.hq-missions button').first()).toContainText('Gold');
  await page.locator('.hq-missions button').nth(1).tap();
  await expect(page.locator('#intro-kicker')).toContainText('Level 2');
});

test('headquarters stays usable on small screens and rotation',async({page})=>{
  await seed(page,7);
  await page.setViewportSize({width:320,height:568});
  await page.locator('#headquarters-open').tap();
  for(const [width,height] of [[320,568],[640,360],[390,844]]){
    await page.setViewportSize({width,height});
    for(const name of ['Campaign map','Controls','Save transfer','Trophy room','Film theater','Field journal','Christmas metal']){
      await page.getByRole('button',{name,exact:true}).tap();
      expect(await page.locator('.hq-body').evaluate(b=>b.scrollWidth-b.clientWidth)).toBeLessThanOrEqual(1);
      await page.locator('.hq-head button').first().tap();
    }
  }
});

test('title places headquarters on the bottom row and old scores cannot unlock the campaign',async({page})=>{
  await page.evaluate(()=>{
    const id=TrentLevels[CHAPTERS[10].id][2].id;
    localStorage.setItem(logKey,JSON.stringify({[id]:{best:50,score:9750,clears:1,time:50,hits:0}}));
  });
  await page.goto('/?play=chapter-10');
  await expect(page.locator('#home-status')).toContainText('password');
  await expect(page.locator('#start-rules,#saved-chapters')).toHaveCount(0);
  await expect(page.locator('.start-home > .home-actions button').nth(2)).toHaveId('headquarters-open');
  await enter(page,'Trophy room');
  await expect(page.locator('.hq-award button')).toHaveCount(0);
  for(const name of ['Campaign map','Film theater','Field journal','New Game Plus']){
    await page.locator('.hq-head button').first().tap();
    await page.getByRole('button',{name,exact:true}).tap();
    await expect(page.locator('.hq-body')).not.toContainText('A hero’s welcome');
    await expect(page.locator('.hq-missions button:enabled,.hq-paper,.hq-gold')).toHaveCount(0);
  }
  await page.locator('.hq-head button').last().tap();
  await page.click('#password-open');
  await page.fill('#pin','NIGHT');
  await page.tap('#pin-submit');
  await page.reload();
  await enter(page,'Film theater');
  await expect(page.locator('option:enabled')).toHaveCount(0);
  await expect(page.locator('.hq-body')).not.toContainText('A hero’s welcome');
});
test('unsaved levels do not open the journal or grant replays',async({page})=>{
  await page.evaluate(()=>launchGame(CHAPTERS[0],0,{}));
  for(let i=0;i<2;i++){
    await page.locator('#intro-skip').tap();
    await expect(page.frameLocator('#game').locator('#start')).toBeVisible();
    await page.evaluate(()=>finishMission());
    await page.locator('#intro-skip').tap();
    await page.locator('#skip-save').tap();
  }
  await page.reload();
  await expect(page.locator('#continue-game')).toHaveCount(0);
  await enter(page,'Field journal');
  await expect(page.locator('.hq-label')).toHaveText('No entries yet');
  await page.locator('.hq-head button').first().tap();
  await page.getByRole('button',{name:'Campaign map'}).tap();
  await expect(page.locator('.hq-detail button:enabled')).toHaveCount(0);
});
test('a chapter password alone does not write journal pages',async({page})=>{
  await page.click('#password-open');
  await page.fill('#pin','CAMP');
  await page.tap('#pin-submit');
  await page.reload();
  await enter(page,'Field journal');
  await expect(page.locator('.hq-label')).toHaveText('No entries yet');
});
test('latest save limits HQ even after a victory password and a later campaign',async({page})=>{
  await seed(page,10);
  await page.click('#password-open');
  await page.fill('#pin','HOME2026');
  await page.tap('#pin-submit');
  await page.evaluate(()=>{
    const ch=CHAPTERS[1],level=TrentLevels[ch.id][0];
    TrentSaves.importSave({version:1,chapter:ch.id,level:level.id,savedAt:Date.now(),score:7,auto:false});
    for(const chapter of CHAPTERS)for(const m of TrentLevels[chapter.id])
      records[m.id]={score:9700,time:60,best:60,hits:0,clears:1,journal:true,plus:true};
    localStorage.setItem(logKey,JSON.stringify(records));
  });
  await page.reload();
  await page.tap('#headquarters-open');
  await expect(page.locator('.hq-label')).toContainText('4 / 33');
  const visit=async name=>{
    if(await page.locator('.hq[data-view=room]').count()===0)await page.locator('.hq-head button').first().tap();
    await page.getByRole('button',{name,exact:true}).tap();
  };
  await visit('Campaign map');
  await expect(page.locator('.hq-missions button:enabled')).toHaveCount(2);
  await expect(page.locator('.hq-missions button').last()).toBeDisabled();
  await page.locator('.hq-map button').last().tap();
  await expect(page.locator('.hq-detail button:enabled')).toHaveCount(0);
  await page.locator('.menu-password summary').tap();
  await expect(page.locator('.pin-code')).toHaveText('NIGHT');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>window.shared=data.text}));
  await page.tap('#share-password');
  expect(await page.evaluate(()=>window.shared)).toContain('NIGHT');
  await visit('Field journal');
  await expect(page.getByLabel('Journal entry').locator('option')).toHaveCount(4);
  await page.getByText('Previous entry').tap();
  await expect(page.getByLabel('Journal entry')).toHaveValue('2');
  await page.getByText('Next entry').tap();
  await expect(page.getByText('Next entry')).toBeDisabled();
  await visit('Film theater');
  await expect(page.locator('option:enabled')).toHaveCount(2);
  await page.getByLabel('Film chapter').selectOption('1');
  await expect(page.locator('.hq-nav button:enabled')).toHaveCount(3);
  await expect(page.locator('.hq-body')).not.toContainText('A hero’s welcome');
  await visit('Trophy room');
  await expect(page.locator('.hq-award button')).toHaveCount(4);
  await visit('New Game Plus');
  await expect(page.locator('.hq-body button')).toHaveCount(0);
  await visit('Save transfer');
  const file=page.waitForEvent('download');
  await page.getByText('Export save and medals').tap();
  const data=JSON.parse(require('node:fs').readFileSync(await (await file).path(),'utf8'));
  expect(Object.keys(data.records)).toHaveLength(4);
});

test('Hall of heroes honours only chapters in the current save',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await enter(page,'Hall of heroes');
  await expect(page.locator('.hq-body')).toContainText('No decorations yet');
  await page.getByRole('button',{name:'Close',exact:true}).tap();
  for(const index of [10,2]){
    await seed(page,index);
    await enter(page,'Hall of heroes');
    await expect(page.locator('.honour-wall button')).toHaveCount(index+1);
    for(const title of ['Field post','Mack','Enemy file','Tree']){
      await page.getByRole('button',{name:title,exact:true}).tap();
      await expect(page.locator('.honour-detail')).not.toBeEmpty();
      expect(await page.locator('.hq-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    }
    await expect(page.locator('.honour-tree button')).toHaveCount(index+1);
    await expect(page.locator('.honour-display>img')).toHaveCount(index===10?1:0);
    await page.locator('.honour-tree button').first().tap();
    await expect(page.locator('.honour-detail')).toContainText('Channel Star');
    await page.getByRole('button',{name:'Close',exact:true}).tap();
    await enter(page,'Campaign map');
    await expect(page.locator('.liberated')).toHaveCount(index+1);
    await page.getByRole('button',{name:'Close',exact:true}).tap();
  }
});
