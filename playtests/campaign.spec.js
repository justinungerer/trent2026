'use strict';

const { test, expect } = require('@playwright/test');

const games = [
  ['prologue', '#stick', 'ArrowRight'],
  ['blackout-run', '#steer-left', 'ArrowLeft'],
  ['frosted-skies', 'canvas', 'ArrowRight'],
  ['white-rail', '#pump', 'Space'],
  ['chapter-2', '#pad', 'ArrowRight'],
  ['rescue-junction', '#swap', 's'],
  ['shelf-escape', '#jump', 'ArrowRight'],
  ['listening-wire', '#map', 'ArrowUp'],
  ['holding-camp', '#move-pad', 'ArrowRight'],
  ['wrapping-line', '#mark-up', 'ArrowUp'],
  ['chimney-road', '#jump', 'ArrowRight'],
  ['final-fight', '#box-left']
];

const upright = { width: 390, height: 844 };
const sideways = { width: 844, height: 390 };
const smallPhone = { width: 320, height: 568 };
const chapterFilms = ['prologue', 'night', 'frost', 'rail', 'yard', 'tower',
  'shelf', 'wire', 'camp', 'wrap', 'chimney'];

async function press(locator, touch) {
  if (touch) await locator.tap();
  else await locator.click();
}

async function enterCode(page, touch, code) {
  await page.goto('/');
  await press(page.locator('#password-open'), touch);
  await page.locator('#pin').fill(code);
  await press(page.locator('#pin-submit'), touch);
}

async function expectInsideViewport(locator) {
  const placement = await locator.evaluate(element => {
    const box = element.getBoundingClientRect();
    const bounds = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const parentBox = parent.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        bounds.left = Math.max(bounds.left, parentBox.left);
        bounds.right = Math.min(bounds.right, parentBox.right);
      }
      if (style.overflowY !== 'visible') {
        bounds.top = Math.max(bounds.top, parentBox.top);
        bounds.bottom = Math.min(bounds.bottom, parentBox.bottom);
      }
    }
    return { box: box.toJSON(), bounds };
  });
  const { box, bounds } = placement;
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
  expect(box.left).toBeGreaterThanOrEqual(bounds.left - 1);
  expect(box.top).toBeGreaterThanOrEqual(bounds.top - 1);
  expect(box.right).toBeLessThanOrEqual(bounds.right + 1);
  expect(box.bottom).toBeLessThanOrEqual(bounds.bottom + 1);
}

async function expectReachableWithShiftedViewport(page, locator, activate = false) {
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    const changes = { offsetTop: 88, offsetLeft: 22, width: innerWidth - 116, height: innerHeight - 146 };
    for (const [key, value] of Object.entries(changes)) {
      Object.defineProperty(viewport, key, { configurable: true, value });
    }
    viewport.dispatchEvent(new Event('resize'));
    viewport.dispatchEvent(new Event('scroll'));
  });
  try {
    const geometry = await locator.evaluate(button => {
      const box = button.getBoundingClientRect();
      const viewport = window.visualViewport;
      const target = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return {
        top: box.top - viewport.offsetTop,
        right: viewport.offsetLeft + viewport.width - box.right,
        left: box.left - viewport.offsetLeft,
        bottom: viewport.offsetTop + viewport.height - box.bottom,
        hit: target === button || button.contains(target)
      };
    });
    expect(geometry.top).toBeGreaterThanOrEqual(8);
    expect(geometry.right).toBeGreaterThanOrEqual(8);
    expect(geometry.left).toBeGreaterThanOrEqual(8);
    expect(geometry.bottom).toBeGreaterThanOrEqual(8);
    expect(geometry.hit).toBe(true);
    if (activate) await locator.tap();
  } finally {
    await page.evaluate(() => {
      const viewport = window.visualViewport;
      for (const key of ['offsetTop', 'offsetLeft', 'width', 'height']) delete viewport[key];
      viewport.dispatchEvent(new Event('resize'));
      viewport.dispatchEvent(new Event('scroll'));
    });
  }
}

async function playLevel(page, touch, chapter, level) {
  const boss = chapter === 11;
  await enterCode(page, touch, '19820424');
  await press(page.locator('#test-mode'), touch);
  const row = page.locator('.chapter-menu-row').nth(boss ? 10 : chapter);
  await row.locator('select').selectOption(boss ? 'final-fight' : String(level - 1));
  await press(row.locator('.chapter-minigame'), touch);
  if (!boss) {
    await expect(page.locator('#intro-kicker')).toContainText(`Level ${level}`);
    await expect(page.locator('#dispatch-time')).toContainText(chapter ? 'until dawn' : '06 JUN 44');
    const expectedId = await page.evaluate(
      ({ chapterId, level }) => window.TrentLevels[chapterId][level - 1].id,
      { chapterId: chapterFilms[chapter], level }
    );
    const movie = page.locator('#intro-video');
    const filmVersion = await page.evaluate(id => window.TrentFilmCaptions[id]?.videoVersion, expectedId)
      || (chapter === 1 ? 'continuity-portrait-3' : 'continuity-portrait-1');
    await expect(movie).toHaveAttribute('src', `./assets/level-video/${expectedId}.mp4?v=${filmVersion}`);
    await expect.poll(() => movie.evaluate(video => video.duration), { timeout: 12000 }).toBeGreaterThan(46);
    await expect(movie).toHaveJSProperty('playbackRate', 1.15);
    await press(page.locator('#intro-skip'), touch);
  }
  const game = page.frameLocator('#game');
  const start = game.locator(boss ? '#box-start' : '#start, #action');
  if (touch) {
    await expect(start).toBeVisible();
    await expectInsideViewport(start);
    const menu = await page.locator('#mission-menu').boundingBox();
    const card = await game.locator('.card:visible').first().boundingBox();
    expect(card.y).toBeGreaterThanOrEqual(menu.y + menu.height);
  }
  await press(start, touch);
  if (touch && ![1,2,5].includes(chapter)) {
    await expect(page.locator('#turn-gate')).toBeVisible();
    await page.setViewportSize(sideways);
  }
  await expect(page.locator('#turn-gate')).toBeHidden();
  await expect(start).toBeHidden();
  return game;
}

// Measure in the game frame, not the campaign window. Report timing rather
// than making pass/fail depend on the host's GPU or worker count.
async function sampleFrames(game) {
  return game.locator('canvas').first().evaluate(() => new Promise(resolve => {
    const times = [];
    function record(now) {
      times.push(now);
      if (times.length < 16) return requestAnimationFrame(record);
      const gaps = times.slice(1).map((time, i) => Math.round(time - times[i]));
      resolve({ median: gaps.sort((a, b) => a - b)[7], max: gaps[14] });
    }
    requestAnimationFrame(record);
  }));
}

test('chapter password, quiz, saved progress and level retries', async ({ page, hasTouch }) => {
  test.setTimeout(75000);
  await enterCode(page, hasTouch, 'bad-code');
  await expect(page.locator('#pin')).toHaveAttribute('aria-invalid', 'true');
  await enterCode(page, hasTouch, ' signal9 ');
  await press(page.getByRole('button', { name: /Continue at Chapter 5/ }), hasTouch);
  await press(page.locator('#intro-skip'), hasTouch);
  await press(page.getByText('Begin questions'), hasTouch);
  for (let question = 1; question <= 10; question++) {
    if (question === 1) {
      await press(page.locator('.choice:not(.choice-quiz-correct)').first(), hasTouch);
      await expect(page.locator('.quiz-strike')).toContainText('One strike');
    }
    await press(page.locator('.choice-quiz-correct'), hasTouch);
    await press(page.locator('.quiz-review .primary'), hasTouch);
  }
  await expect(page.locator('.pin-code')).toHaveText('SIGNAL9');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await press(page.locator('.pin-card .primary'), hasTouch);
  const levelSkip = page.locator('#intro-skip');
  await expect(levelSkip).toBeVisible();
  if (hasTouch) await expectReachableWithShiftedViewport(page, levelSkip, true);
  else await press(levelSkip, false);
  const game = page.frameLocator('#game');
  await expect(game.locator('#start')).toBeVisible({ timeout: 35000 });
  await expect(page.locator('#game')).toHaveAttribute('src', /bonus=3/);
  await press(game.locator('#start'), hasTouch);
  await expect(game.locator('#start')).toBeHidden();
  await expect(game.locator('#steam')).toHaveText('Steam');
  await expect(game.locator('#swap')).toHaveText('Swap 5');
  await press(game.locator('#swap'), hasTouch);
  await expect(game.locator('#swap')).toHaveText('Swap 4');
  await press(game.locator('#pause'), hasTouch);
  await press(game.locator('#restart'), hasTouch);
  await expect(game.locator('#pause-sheet')).toBeHidden();
  await expect(game.locator('#swap')).toHaveText('Swap 5');
  await press(game.locator('#pause'), hasTouch);
  await press(game.getByText('Restart Minigame').first(), hasTouch);
  if (hasTouch) await page.setViewportSize(upright);
  await press(page.locator('#intro-skip'), hasTouch);
  await expect(game.locator('#start')).toBeVisible();
  for (const [i, id] of ['clear-the-points','tower-routes','send-the-rescue-train'].entries()) {
    if (i) {
      await expect(page.locator('#intro-video')).toHaveAttribute('src', new RegExp(id+'[.]mp4'));
      await press(levelSkip, hasTouch);
    }
    await expect(game.locator('#chapter-label')).toContainText('Level '+(i+1));
    await game.locator('#start').evaluate(button => {
      const win = button.ownerDocument.defaultView;
      const runId = new URL(win.location.href).searchParams.get('runId');
      win.parent.postMessage({type:'rescue-junction:complete',runId},win.location.origin);
    });
    await expect(page.locator('#intro-kicker')).toHaveText(i===2?'Chapter 5 · Complete':'Chapter 5 · Level '+(i+1)+' complete');
    await press(levelSkip, hasTouch);
    if(i<2) await press(page.locator('#skip-save'), hasTouch);
  }
  await expect(page.locator('.pin-code')).toHaveText('DEPOT');
  await enterCode(page, hasTouch, 'rail');
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('trent-campaign-pin'))).toBe('SWITCH');
  await enterCode(page, hasTouch, 'DEPOT');
  expect(await page.evaluate(() => localStorage.getItem('trent-campaign-pin'))).toBe('DEPOT');
});

test('Test Mode uses one button to preview the closing for the selected level', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const loaded = new Set();
  page.on('response', response => {
    const pathname = new URL(response.url()).pathname;
    if (response.ok() && pathname.includes('/assets/chapter-scenes/')) loaded.add(pathname.split('/').pop());
  });
  await enterCode(page, hasTouch, 'RAIL');
  await press(page.locator('#test-mode'), hasTouch);
  await expect(page.locator('.chapter-menu-row')).toHaveCount(4);
  const row = page.locator('.chapter-menu-row').nth(3);
  await row.locator('.chapter-level').selectOption('1');
  await press(row.getByRole('button', { name: /^Level closing/ }), hasTouch);
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 3 · Level 2 complete');
  await expect.poll(() => [...loaded].sort()).toEqual(['rail-03.webp', 'rail-04.webp']);
  const artwork = () => page.locator('#intro-canvas').evaluate(canvas => {
    const thumb = document.createElement('canvas');
    thumb.width = thumb.height = 24;
    const ctx = thumb.getContext('2d');
    ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    const pixels = ctx.getImageData(0, 0, thumb.width, thumb.height).data;
    return { colors: new Set(pixels).size, pixels: Array.from(pixels).join(',') };
  });
  await expect.poll(async () => (await artwork()).colors).toBeGreaterThan(12);
  const initialFrame = (await artwork()).pixels;
  await expect.poll(async () => (await artwork()).pixels).not.toBe(initialFrame);
  await expect(page.locator('#mission')).toBeHidden();
  if (hasTouch) await expectInsideViewport(page.locator('#intro-skip'));
  await press(page.locator('#intro-skip'), hasTouch);
  await expect(page.getByRole('heading', { name: 'Chapter menu' })).toBeVisible();

  await row.locator('.chapter-level').selectOption('2');
  await press(row.getByRole('button', { name: /^Level closing/ }), hasTouch);
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 3 · Complete');
  await expect.poll(() => [...loaded].sort()).toEqual([
    'rail-03.webp', 'rail-04.webp', 'rail-05.webp', 'rail-06.webp',
    'rail-07.webp', 'rail-08.webp', 'rail-09.webp'
  ]);
  await press(page.locator('#intro-menu'), hasTouch);
  await expect(page.getByRole('heading', { name: 'Chapter menu' })).toBeVisible();
  await expect(row.getByRole('button', { name: /^Level closing/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('trent-campaign-pin'))).toBe('RAIL');
});

test('regular campaign displays both level closings before the chapter ending and password', async ({ page, hasTouch }) => {
  test.setTimeout(50000);
  await enterCode(page, hasTouch, 'BEACH');
  await expect(page.getByRole('button', { name: /^Level closing/ })).toHaveCount(0);
  await press(page.getByRole('button', { name: /^Continue at Prologue/ }), hasTouch);
  await press(page.locator('#intro-skip'), hasTouch);
  const chapters = ['ramp-and-rally', 'normandy-crossing', 'through-the-seawall'];
  const track = page.locator('#soundtrack');
  let previous = '';
  for (const [index, level] of chapters.entries()) {
    await expect(page.locator('#intro-kicker')).toHaveText('Prologue · Level ' + (index + 1));
    await expect.poll(() => track.evaluate(a => a.paused ? 0 : a.currentTime)).toBeGreaterThan(.1);
    const song = await track.evaluate(a => a.src);
    expect(song).not.toBe(previous);
    previous = song;
    await track.evaluate(a => { a.currentTime = 8; });
    await expect(page.locator('#intro-video')).toHaveAttribute('src', new RegExp(level + '\\.mp4'));
    await press(page.locator('#intro-skip'), hasTouch);
    const game = page.frameLocator('#game');
    await expect(game.locator('#start, #action')).toBeVisible();
    await expect(track).toHaveJSProperty('src', song);
    expect(await track.evaluate(a => a.currentTime)).toBeGreaterThanOrEqual(7.9);
    await game.locator('#start, #action').evaluate(element => {
      const gameWindow = element.ownerDocument.defaultView;
      const runId = new URL(gameWindow.location.href).searchParams.get('runId');
      gameWindow.parent.postMessage({ type: 'prologue:complete', runId }, gameWindow.location.origin);
    });
    await expect(page.locator('#mission')).toBeHidden();
    await expect(page.locator('#intro-kicker')).toHaveText(index === 2 ? 'Prologue · Complete' : 'Prologue · Level ' + (index + 1) + ' complete');
    await expect(track).toHaveJSProperty('src', song);
    await expect(track).toHaveJSProperty('paused', false);
    expect(await track.evaluate(a => a.currentTime)).toBeGreaterThanOrEqual(7.9);
    if (index !== 1) await press(page.locator('#intro-skip'), hasTouch);
    else await expect(page.locator('#save-continue')).toBeVisible({ timeout: 29000 });
    if (index < 2) await press(page.locator('#save-continue'), hasTouch);
  }
  await expect(page.locator('.pin-code')).toHaveText('NIGHT');
  await expect(page.getByRole('dialog')).toContainText('Chapter 1');
  await press(page.getByRole('button', { name: 'Save & start Chapter 1' }), hasTouch);
  await expect(page.locator('#intro-video')).toHaveAttribute('src', /night\.mp4/);
  await expect(page.locator('#intro-title')).toHaveAttribute('aria-description',/Dear Santa.*Take Santa alive.*Buddy had spied.*relay crews.*Hockey had taught Trent.*Left wing, Mack/);
  await expect.poll(()=>page.locator('#intro-video').evaluate(v=>v.duration)).toBeCloseTo(3727/24,2);
  await expect.poll(() => page.locator('#intro-video').evaluate(v => v.currentTime)).toBeGreaterThan(.1);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', true);
});

test('Midnight Freight occupies Chapter 5 with portrait controls and no prototype entry', async ({ page, hasTouch }) => {
  const game = await playLevel(page, hasTouch, 5, 1);
  const savedPin = await page.evaluate(() => localStorage.getItem('trent-campaign-pin'));
  const rows = page.locator('.chapter-menu-row');
  await expect(game.locator('#level-choice')).toBeHidden();
  await expect(game.locator('#map')).toBeVisible();
  if (hasTouch) {
    await page.setViewportSize(smallPhone);
    const mission = page.locator('#mission');
    // Simulate a late safe-area update, after the iframe's resize has settled.
    await expect.poll(() => game.locator('body').evaluate(el => el.ownerDocument.defaultView.innerHeight)).toBe(568);
    await mission.evaluate(node => node.style.setProperty('--yard-safe-bottom','21px'));
    await expect.poll(async () => {
      const drop = await game.locator('#drop').boundingBox();
      return drop.y + drop.height;
    }).toBeLessThanOrEqual(547);
  }
  for (const button of ['#left', '#rotate', '#right', '#swap', '#drop']) {
    await expectInsideViewport(game.locator(button));
    await press(game.locator(button),hasTouch);
  }
  await expect(game.locator('#swap')).toHaveText('Swap 2');
  if (hasTouch) {
    await page.setViewportSize(sideways);
    await expect(page.locator('#turn-gate')).toBeVisible();
    await page.setViewportSize(upright);
    await expect(page.locator('#turn-gate')).toBeHidden();
    if (await game.locator('#resume').isVisible()) await press(game.locator('#resume'),hasTouch);
  }
  await expect(async () => {
    const menu = await page.locator('#mission-menu').boundingBox();
    const pause = await game.locator('#pause').boundingBox();
    expect(menu.y).toBeCloseTo(pause.y + pause.height + 8, 0);
    expect(menu.x + menu.width).toBeCloseTo(pause.x + pause.width, 0);
  }).toPass();
  await press(game.locator('#pause'), hasTouch);
  await expect(game.locator('#pause-sheet')).toBeVisible();
  await press(game.locator('#resume'), hasTouch);
  await expect(game.locator('#pause-sheet')).toBeHidden();
  await press(page.locator('#mission-menu'), hasTouch);
  await expect(page.locator('#mission-exit')).toBeVisible();
  await press(page.getByRole('button', { name: 'Leave level' }), hasTouch);
  if (hasTouch) await page.setViewportSize(upright);
  await expect(rows).toHaveCount(11);
  await expect(page.getByRole('button', { name: /^Chapter X/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('trent-campaign-pin'))).toBe(savedPin);
});

test('test mode returns to the chapter menu within the entered password unlocks', async ({ page, hasTouch }) => {
  await page.addInitScript(() => localStorage.setItem('trent-campaign-pin', 'HOME2026'));
  await enterCode(page, hasTouch, 'RAIL');
  const testMode = page.locator('#test-mode');
  await expect(testMode).toHaveAttribute('aria-pressed', 'false');
  await press(testMode, hasTouch);
  const rows = page.locator('.chapter-menu-row');
  await expect(rows).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Final fight only' })).toHaveCount(0);

  const rail = rows.last();
  await press(rail.getByRole('button', { name: /^Continue at Chapter 3/ }), hasTouch);
  await expectInsideViewport(page.locator('#intro-menu'));
  await press(page.locator('#intro-menu'), hasTouch);
  await expect(testMode).toHaveAttribute('aria-pressed', 'true');

  await press(rail.getByRole('button', { name: /^Continue at Chapter 3/ }), hasTouch);
  await press(page.locator('#intro-skip'), hasTouch);
  await press(page.getByRole('button', { name: 'Begin questions' }), hasTouch);
  await press(page.getByRole('button', { name: 'Chapter menu', exact: true }), hasTouch);

  const picker = rail.locator('.chapter-level');
  await expect(picker.locator('option')).toHaveCount(3);
  await picker.selectOption('1');
  await press(rail.locator('.chapter-minigame'), hasTouch);
  await press(page.locator('#intro-skip'), hasTouch);
  const game = page.frameLocator('#game');
  await expect(page.locator('#game')).toHaveAttribute('src', /sequence=2/);
  await press(game.locator('#start'), hasTouch);
  if (hasTouch) await page.setViewportSize(sideways);
  await press(game.locator('#pause'), hasTouch);

  const chapter = game.getByRole('combobox', { name: 'Chapter', exact: true });
  await expect(chapter).toBeVisible();
  expect(await chapter.locator('option').evaluateAll(options => options.map(option => option.value)))
    .toEqual(['chapter-menu', 'prologue', 'night', 'frost', 'rail']);
  await chapter.selectOption('chapter-menu');
  await expect(page.getByRole('dialog', { name: 'Leave this level?' })).toBeVisible();
  await press(page.getByRole('button', { name: 'Stay in level' }), hasTouch);
  await expect(chapter).toHaveValue('rail');
  await expect(page.locator('#mission')).toBeVisible();
  await chapter.selectOption('chapter-menu');
  await press(page.getByRole('button', { name: 'Leave level', exact: true }), hasTouch);
  if (hasTouch) await page.setViewportSize(upright);
  await expect(page.getByRole('heading', { name: 'Chapter menu' })).toBeVisible();
  await expect(testMode).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(4);
  await expect(page.locator('#mission')).toBeHidden();
});

async function openEnding(page, touch) {
  await press(page.getByText('Ending video'), touch);
  if (touch) {
    await expect(page.locator('#turn-note')).toHaveText('The ending film plays in landscape.');
    await page.setViewportSize(sideways);
    await expect(page.locator('#turn-gate')).toBeHidden();
  }
}

test('cast credits introduce the rescue team and lead into the title screen', async ({ page, hasTouch }) => {
  test.setTimeout(75000);
  await page.goto('/');
  await press(page.locator('#campaign-start'), hasTouch);
  const movie = page.locator('.opening-film video');
  await expect(movie).toHaveAttribute('aria-label', /Trent Ungerer.*Mack.*Buddy.*Rudolph.*Santa Claus/);
  await expect.poll(() => movie.evaluate(v => v.duration)).toBe(51.5);
  await expect(movie).not.toHaveAttribute('aria-label', /Bring me Santa|Hitler/);
  await expect(movie).toHaveJSProperty('muted', true);
  const song = page.locator('#soundtrack');
  await expect(song).toHaveAttribute('src', /01-jingle-bells\.mp3$/);
  await expect.poll(() => song.evaluate(a => a.currentTime)).toBeGreaterThan(.2);
  await expect(page.locator('#logo-begin')).toBeVisible({timeout: 65000});
  await expect(song).toHaveJSProperty('paused', false);
  expect(await song.evaluate(a => a.currentTime)).toBeGreaterThan(42);
  await expect(page.getByRole('region', {name: 'Opening credits'})).toBeVisible();
});

test('opening, credits, music toggle and ending', async ({ page, hasTouch }) => {
  await page.goto('/');
  await press(page.locator('#campaign-start'), hasTouch);
  await expect.poll(() => page.locator('.opening-film video').evaluate(video => video.currentTime)).toBeGreaterThan(.1);
  await expect(page.locator('.opening-film video')).toHaveJSProperty('playbackRate', 1.15);
  const openingSkip = page.locator('.opening-film button');
  if (hasTouch) await expectReachableWithShiftedViewport(page, openingSkip, true);
  else await press(openingSkip, false);
  const track = page.locator('#soundtrack');
  await expect.poll(() => track.evaluate(audio => audio.currentTime)).toBeGreaterThan(.1);
  await press(page.locator('#music'), hasTouch);
  await expect(track).toHaveJSProperty('paused', true);
  const position = await track.evaluate(audio => audio.currentTime);
  await press(page.locator('#music'), hasTouch);
  await expect.poll(() => track.evaluate(audio => audio.currentTime)).toBeGreaterThan(position);
  await press(page.locator('#logo-begin'), hasTouch);
  await expect(page.locator('#intro-kicker')).toHaveText('Prologue');
  await press(page.locator('#intro-skip'), hasTouch);
  await expect(page.locator('#intro-kicker')).toContainText('Level 1');
  await enterCode(page, hasTouch, '19820424');
  await openEnding(page, hasTouch);
  await press(page.locator('#ending-play'), hasTouch);
  await expect.poll(() => page.locator('#ending-video').evaluate(video => video.currentTime)).toBeGreaterThan(.1);
  if (hasTouch) await expectReachableWithShiftedViewport(page, page.locator('#ending-skip'));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#ending-video')).toHaveJSProperty('paused', true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => page.locator('#ending-video').evaluate(video => video.paused ? 0 : video.currentTime)).toBeGreaterThan(.1);
  await expect(page.locator('#ending-video')).toHaveJSProperty('playbackRate', 1.15);
  await press(page.locator('#ending-skip'), hasTouch);
  if (hasTouch) await page.setViewportSize(upright);
  await expect(page.locator('#ending-copy')).toContainText('HOME2026');
  await press(page.locator('#ending-home'), hasTouch);
  await expect(page.locator('#campaign-start')).toBeVisible();
});

test('opening respects music off and restores the chapter menu on completion', async ({ page, hasTouch }) => {
  await enterCode(page, hasTouch, '19820424');
  await press(page.locator('#music'), hasTouch);
  await press(page.getByText('Opening film', { exact: true }), hasTouch);
  const film = page.locator('.opening-film video');
  await expect.poll(() => film.evaluate(video => video.currentTime)).toBeGreaterThan(.1);
  await expect(film).toHaveJSProperty('muted', true);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', true);
  await film.evaluate(video => { video.currentTime = video.duration - 1; });
  await expect(page.getByText('Opening film', { exact: true })).toBeVisible();
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', true);
  await press(page.locator('#music'), hasTouch);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
});

test('the extended victory film finishes on Trent’s completion screen', async ({ page, hasTouch }) => {
  await enterCode(page, hasTouch, '19820424');
  await openEnding(page, hasTouch);
  await press(page.locator('#ending-play'), hasTouch);
  const movie = page.locator('#ending-video');
  await expect.poll(() => movie.evaluate(video => video.duration)).toBeCloseTo(120 + 83/24, 1);
  if (hasTouch) {
    await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(.1);
    const bounds = await movie.boundingBox();
    expect(bounds.width).toBeGreaterThan(bounds.height);
    await page.setViewportSize(upright);
    await expect(movie).toHaveJSProperty('paused', true);
    const pausedAt = await movie.evaluate(v => v.currentTime);
    await page.setViewportSize(sideways);
    await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(pausedAt);
  }
  await movie.evaluate(video => { video.currentTime = video.duration - 1; });
  await expect(page.locator('#ending-gate h1')).toHaveText('Trent saved Christmas!');
  if (hasTouch) {
    await expect(page.locator('#turn-heading')).toHaveText('Turn your phone upright');
    await page.setViewportSize(upright);
    await expect(page.locator('#turn-gate')).toBeHidden();
  }
  await expect(page.locator('#ending-copy')).toContainText('HOME2026');
  await expect(page.locator('#ending-home')).toBeVisible();
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
  await expect(movie).not.toHaveAttribute('src', /mp4/);
});

test('a failed ending stays recoverable', async ({ page, hasTouch }) => {
  await enterCode(page, hasTouch, '19820424');
  await openEnding(page, hasTouch);
  // Feed invalid bytes to the media decoder even when WebKit fetches video outside page routing.
  await page.locator('#ending-video').evaluate(video => {
    const invalid = URL.createObjectURL(new Blob(['invalid video'], { type: 'video/mp4' }));
    const source = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(video, 'src', {
      get() { return source.get.call(this); },
      set() { source.set.call(this, invalid); }
    });
  });
  await press(page.locator('#ending-play'), hasTouch);
  await expect(page.locator('#ending-copy')).toContainText('did not start');
  await expect(page.locator('#ending-home')).toBeHidden();
  await press(page.locator('#ending-skip'), hasTouch);
  if (hasTouch) await page.setViewportSize(upright);
  await expect(page.locator('#ending-copy')).toContainText('HOME2026');
});

for (const [chapter, film] of chapterFilms.entries()) {
  test(`chapter opening fits the phone and plays (${film})`, async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'Phone layout');
    await page.setViewportSize(smallPhone);
    await enterCode(page, true, '19820424');
    const opening = page.locator('.chapter-menu-row').nth(chapter).getByRole('button', { name: /^Cutscene only/ });
    await opening.tap();
    const movie = page.locator('#intro-video');
    const skip = page.locator('#intro-skip');
    const filmVersion = await page.evaluate(id => window.TrentFilmCaptions[id]?.videoVersion, film)
      || 'continuity-portrait-3';
    await expect(movie).toHaveAttribute('src', `./assets/intro-video/${film}.mp4?v=${filmVersion}`);
    await expect.poll(() => movie.evaluate(video => video.duration), { timeout: 12000 }).toBeGreaterThan(film === 'shelf' ? 95 : 60);
    if (film === 'shelf') {
      await expect(page.locator('#intro-title')).toHaveAttribute('aria-description', /Three men stepped out of the dark.*rifle butt drove the air.*ribbon gun lay just outside/);
    }
    await expect.poll(() => movie.evaluate(video => video.currentTime), { timeout: 12000 }).toBeGreaterThan(.1);
    await expect(movie).toHaveJSProperty('playbackRate', 1.15);
    for (const size of [smallPhone, { width: 390, height: 690 }, upright]) {
      await page.setViewportSize(size);
      await expect(movie).toBeVisible();
      await expect(movie).toHaveCSS('object-fit', 'contain');
      await expectInsideViewport(movie);
      await expectInsideViewport(page.locator('#dispatch-time'));
      await expect(page.locator('#dispatch-time')).toContainText(chapter ? '25 DEC 44' : '06 JUN 44');
      const heading = await page.locator('#intro-title').boundingBox();
      expect(Math.abs(heading.x + heading.width / 2 - size.width / 2)).toBeLessThan(1);
      await expectInsideViewport(skip);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    }
    await expectReachableWithShiftedViewport(page, skip, true);
    await expect(page.locator('#cinema')).toBeHidden();
  });
}

test('small phone Start and credits fit and stay centered', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Phone layout');
  await page.setViewportSize(smallPhone);
  await page.goto('/');
  await expectInsideViewport(page.locator('#campaign-start'));
  await page.locator('#campaign-start').tap();
  await page.locator('.opening-film button').tap();
  const title = await page.locator('.logo-title').boundingBox();
  expect(Math.abs(title.x + title.width / 2 - smallPhone.width / 2)).toBeLessThan(1);
  await expectInsideViewport(page.locator('#logo-begin'));
});

test('ski briefings fit on a short phone without hiding Start skiing', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Phone layout');
  await page.setViewportSize(smallPhone);
  for (const stage of ['the-broken-dispatch', 'lights-across-the-valley', 'beat-the-blackout']) {
    await page.goto(`/blackout-run/?stage=${stage}&bonus=3`);
    const start = page.locator('#start');
    await expect(start).toBeVisible();
    await expectInsideViewport(start);
    await start.tap();
    await expect(page.locator('#steer-left')).toBeVisible();
    await expectInsideViewport(page.locator('#steer-left'));
    await expectInsideViewport(page.locator('#steer-right'));
  }
});

test('Special Delivery pause actions fit in a short landscape viewport', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Phone layout');
  await page.setViewportSize(smallPhone);
  const game = await playLevel(page, true, 4, 1);
  await page.setViewportSize({ width: 568, height: 270 });
  await game.locator('#pause').tap();
  const resume = game.locator('#panel #start');
  await expect(resume).toHaveText('Resume');
  await expectInsideViewport(resume);
  await expectInsideViewport(game.locator('#restart-sequence'));
  await expectInsideViewport(game.getByRole('slider', { name: 'Music' }));
  await expectInsideViewport(game.getByRole('slider', { name: 'Sound effects' }));
  await resume.tap();
  await expect(game.locator('#panel')).toBeHidden();
});

test('menu audio levels follow the player across minigames', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Phone layout');
  const game = await playLevel(page, true, 4, 1);
  await game.getByRole('button', { name: 'Menu', exact: true }).tap();
  const music = game.getByRole('slider', { name: 'Music' });
  const effects = game.getByRole('slider', { name: 'Sound effects' });
  await expect(music).toHaveValue('100');
  await expect(effects).toHaveValue('50');
  for (const [slider, value] of [[music, '30'], [effects, '25']]) {
    await slider.evaluate((input, value) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }
  await expect.poll(() => page.locator('#soundtrack').evaluate(audio => audio.volume)).toBeCloseTo(0.105);
  await page.setViewportSize(upright);
  const next = await playLevel(page, true, 5, 1);
  await next.getByRole('button', { name: 'Menu', exact: true }).tap();
  await expect(next.getByRole('slider', { name: 'Music' })).toHaveValue('30');
  await expect(next.getByRole('slider', { name: 'Sound effects' })).toHaveValue('25');
});

for (const [chapter, [name, control, key]] of games.entries()) {
  const boss = name === 'final-fight';
  for (const level of boss ? [1] : [1, 2, 3]) {
    test(`${name} ${level}`, async ({ page, hasTouch }, info) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', res => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
      const game = await playLevel(page, hasTouch, chapter, level);
      const url = new URL(await page.locator('#game').getAttribute('src'));
      expect(url.pathname).toContain(boss ? 'chimney-road' : name);
      if (!boss) expect(url.searchParams.get('sequence')).toBe(String(level));
      const pause = game.locator(boss ? '#box-pause' : '#pause');
      await expect(pause).toHaveAccessibleName('Menu');
      const resume = game.locator(boss ? '#box-start' : '#resume, #action, #panel #start');
      const action = game.locator(control);
      const before = await action.textContent();
      if (hasTouch) {
        const portrait = [1,2,5].includes(chapter);
        const frame = await page.locator('#game').boundingBox();
        await expect.poll(async () => {
          const menu = await page.locator('#mission-menu').boundingBox();
          const pauseBox = await pause.boundingBox();
          return Math.max(
            Math.abs(menu.y - (pauseBox.y + pauseBox.height + 8)),
            Math.abs(menu.x + menu.width - (pauseBox.x + pauseBox.width))
          );
        }).toBeLessThanOrEqual(1);
        expect(frame).toEqual(portrait
          ? { x: 0, y: 0, width: 390, height: 844 }
          : { x: 0, y: 0, width: 844, height: 390 });
        if (chapter === 4) {
          await expect(game.locator('canvas')).toHaveCSS('height', '390px');
          const exit = await game.locator('canvas').evaluate(canvas => {
            // Render the exit from its approach using the game's own camera and label styling.
            const { x, y } = run.player;
            const fillText = ctx.fillText;
            const rect = canvas.getBoundingClientRect();
            const scale = rect.width / canvas.width;
            let bounds;
            ctx.fillText = function (text, x, y) {
              if (/^(FREIGHT OFFICE|MAIL HATCH|SERVICE GATE)/.test(text)) {
                const ink = ctx.measureText(text);
                const stroke = ctx.lineWidth / 2;
                const transform = ctx.getTransform();
                const start = transform.transformPoint(new DOMPoint(
                  x - ink.actualBoundingBoxLeft - stroke, y - ink.actualBoundingBoxAscent - stroke
                ));
                const end = transform.transformPoint(new DOMPoint(
                  x + ink.actualBoundingBoxRight + stroke, y + ink.actualBoundingBoxDescent + stroke
                ));
                bounds = { x: rect.left + start.x * scale, y: rect.top + start.y * scale,
                  width: (end.x - start.x) * scale, height: (end.y - start.y) * scale };
              }
              return fillText.call(ctx, text, x, y);
            };
            try {
              run.player.x = depot.x - 120 * LEVEL_SCALE;
              run.player.y = depot.y + 100 * LEVEL_SCALE;
              render();
              return bounds;
            } finally {
              ctx.fillText = fillText;
              run.player.x = x;
              run.player.y = y;
            }
          });
          for (const control of [page.locator('#mission-menu'), pause]) {
            const box = await control.boundingBox();
            expect(exit.x + exit.width <= box.x || box.x + box.width <= exit.x ||
              exit.y + exit.height <= box.y || box.y + box.height <= exit.y).toBe(true);
          }
        }
        await expect(action).toBeVisible();
        await expectInsideViewport(action);
        await expectInsideViewport(pause);
      }
      if (hasTouch || !key) {
        const size = await action.boundingBox();
        if (hasTouch) await action.tap({ position: { x: size.width * .75, y: size.height / 2 } });
        else await action.click();
        if (name === 'listening-wire') await press(game.locator('#close-map'), hasTouch);
      } else {
        await page.keyboard.down(key);
      }
      if (name === 'listening-wire') {
        const ammo = game.locator('#bullets');
        const beforeShot = Number(await ammo.textContent());
        const fire = game.locator('#fire');
        await fire.hover();
        await page.mouse.down();
        try {
          await expect.poll(async () => Number(await ammo.textContent())).toBeLessThan(beforeShot);
        } finally {
          await page.mouse.up();
        }
      }
      const sample = await sampleFrames(game);
      if (!hasTouch && key) await page.keyboard.up(key);
      console.log(`${info.project.name} ${name} ${level} frame ms median/max: ${sample.median}/${sample.max}`);
      if (name === 'rescue-junction') await expect(action).not.toHaveText(before);
      await press(pause, hasTouch);
      await expect(resume).toBeVisible();
      await expect(game.getByRole('slider', { name: 'Music' }).filter({ visible: true })).toHaveValue('100');
      await expect(game.getByRole('slider', { name: 'Sound effects' }).filter({ visible: true })).toHaveValue('50');
      await press(resume, hasTouch);
      await expect(resume).toBeHidden();
      if (name === 'prologue' && level === 1) {
        await press(page.locator('#mission-menu'), hasTouch);
        await expect(page.getByRole('dialog', { name: 'Leave this level?' })).toBeVisible();
        await press(page.getByRole('button', { name: 'Stay in level' }), hasTouch);
        await expect(page.locator('#mission')).toBeVisible();
      }
      await press(page.locator('#mission-menu'), hasTouch);
      await press(page.getByRole('button', { name: 'Leave level', exact: true }), hasTouch);
      if (hasTouch) await page.setViewportSize(upright);
      await expect(page.locator('#test-mode')).toBeVisible();
      await expect(page.locator('#mission')).toBeHidden();
      expect(errors).toEqual([]);
    });
  }
}

for (const chapter of [1, 2, 7, 8, 9, 10]) {
  test('compact phone layout and controls in chapter ' + chapter, async ({ page, hasTouch }) => {
    test.skip(!hasTouch);
    const game = await playLevel(page, true, chapter, 3);
    await page.setViewportSize(chapter <= 2 ? smallPhone : { width: 568, height: 280 });
    const menu = page.locator('#mission-menu');
    if (chapter <= 2) {
      await expect.poll(async () => {
        const button = await menu.boundingBox();
        const field = await game.locator(chapter === 1 ? '#progress' : 'canvas').boundingBox();
        return chapter === 1 ? field.x + field.width <= button.x : field.y >= button.y + button.height;
      }).toBe(true);
      return;
    }
    if (chapter === 7) await expect(game.locator('#hint')).toContainText('Rudolph');
    if (chapter === 8) {
      const hud = await game.locator('.hud').boundingBox();
      expect((await game.locator('#hint').boundingBox()).y).toBeGreaterThan(hud.y + hud.height);
    }
    if (chapter === 9) {
      const bays = await game.locator('#cargo-bays').boundingBox();
      const load = await game.locator('#wrap-box').boundingBox();
      expect(bays.y).toBeGreaterThanOrEqual(load.y);
      expect(bays.x + bays.width).toBeLessThanOrEqual(load.x);
    }
    await game.locator('#pause').tap();
    await game.getByRole('button', { name: 'Retry Level', exact: true }).tap();
    await expect(game.locator('#pause-sheet')).toBeHidden();
    await expect(game.locator('#start-sheet')).toBeHidden();
    await expect(game.locator('#status')).not.toContainText('Gave up');
    await expect(page.locator('#turn-gate')).toBeHidden();
  });
}

test('Frosted Skies pulse spares bosses and recharges only on a fresh attempt', async ({ page, hasTouch }) => {
  const game = await playLevel(page, hasTouch, 2, 3);
  const power = game.getByRole('button', { name: 'Pulse ×1' });
  await expect(power).toBeVisible();
  const result = await game.locator('canvas').evaluate(() => {
    spawnBoss('flagship');
    const boss = enemies[enemies.length - 1];
    boss.y = 135;
    const oldHp = boss.hp;
    const engines = boss.engines.slice();
    const scout = { kind: 'drone', x: 64, y: 175, hp: 2 };
    enemies.push(scout);
    bolts.push({ boss: true, x: 8, y: 100, vx: 0, vy: 80 }, { boss: false });
    pulse.click();
    const second = { ...scout, x: 125, hp: 2 };
    enemies.push(second);
    discharge();
    const outcome = [boss.hp === oldHp, boss.engines.every((v,i) => engines[i] === v),
      scout.hp <= 0, second.hp === 2, bolts.length === 1 && bolts[0].boss];
    enemies.length = 0;
    return outcome;
  });
  expect(result).toEqual([true, true, true, true, true]);
  await press(game.locator('#pause'), hasTouch);
  await press(game.locator('#action'), hasTouch);
  await expect(game.getByRole('button', { name: 'Spent' })).toBeDisabled();
  await press(game.locator('#pause'), hasTouch);
  await press(game.locator('#retry-current'), hasTouch);
  await expect(power).toBeEnabled();
});

test('replaying a completed level saves a record without advancing the campaign', async ({ page, hasTouch }) => {
  await enterCode(page, hasTouch, 'NIGHT');
  const saved = () => page.evaluate(() => localStorage.getItem('trent-campaign-pin'));
  const before = await saved();
  const history = page.locator('.mission-records').first();
  await press(history.locator('summary'), hasTouch);
  await press(history.locator('button').nth(1), hasTouch);
  await expect(page.locator('#intro-video')).toHaveAttribute('src', /normandy-crossing/);
  await press(page.locator('#intro-skip'), hasTouch);
  await page.frameLocator('#game').locator('#start').evaluate(element => {
    const win = element.ownerDocument.defaultView;
    const runId = new URL(win.location.href).searchParams.get('runId');
    win.parent.postMessage({ type: 'prologue:complete', runId }, win.location.origin);
  });
  await expect(history.locator('summary')).toBeVisible();
  await press(history.locator('summary'), hasTouch);
  await expect(history.locator('button').nth(1)).toContainText('Best');
  expect(await saved()).toBe(before);
});

// Expose only the scripted scenario in the test browser. The shipped games stay private.
async function playScenario(page, touch, chapter, level, scenario, reducedMotion = false) {
  await page.route('**/' + games[chapter][0] + '/game.js*', async route => {
    const response = await route.fetch();
    const script = await response.text();
    const hook = '\nwindow.checkScenario = ' + scenario.toString() + ';\n';
    // Flight, yard and depot are plain scripts. Other chapters close over their state.
    const body = [2,4,6].includes(chapter) ? script + hook :
      script.replace(/\}\)\(\);\s*$/, () => hook + '})();');
    await route.fulfill({ response, body });
  });
  const game = await playLevel(page, touch, chapter, level);
  if (reducedMotion) await page.emulateMedia({reducedMotion:'reduce'});
  return game.locator('body').evaluate(() => window.checkScenario());
}

test('train impact renders during the handcar slip and costs one hit', async ({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,3,1,()=>{
    hitProtection=0;
    const before=slips;
    beginSlip({kind:'engine',lane:occupiedLane(),x:distance+1,w:2});
    slipT=.2;
    render();
    return [state,trainImpact,slips-before];
  });
  expect(result).toEqual(['slip',true,1]);
});

test('camp guards show hits and leave a casualty only on defeat', async ({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,1,()=>{
    spawnFoe(waves[0],0);
    const guard=foes[foes.length-1];
    guard.x=santa.x+80;
    hurtFoe(guard,1);
    render();
    const injured=[guard.struckAt===played,fallenGuards.length];
    hurtFoe(guard,10);
    played+=.6;
    render();
    return [...injured,fallenGuards.length];
  });
  expect(result).toEqual([true,0,1]);
});

test('grenades throw nearby soldiers away from the blast and spare distant guards', async ({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,0,1,()=>{
    const x=player.x+265,y=player.y;
    soldiers=[-32,26,102].map(dx=>({mode:'stand',x:x+dx,y,wrap:false}));
    hazards=[{kind:'grenade',tx:x,ty:y,t:.95,flight:1,r:58,spent:false}];
    updateHazards(.1);
    seaTime+=.17;
    render();
    return [fallen.map(s=>s.blast),soldiers[2].mode];
  });
  expect(result).toEqual([[-1,1],'stand']);
});

test('camp weapon marks follow the equipped weapon through contact and recovery', async ({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,1,()=>{
    return ['club','chain','knuckles'].map(kind=>{
      spawnFoe(waves[0],0);
      const guard=foes[foes.length-1];
      Object.assign(guard,{x:santa.x+60,y:santa.y,hp:1});
      Object.assign(santa,{weapon:{kind,hits:3},face:1,anim:kind,atk:kind,hitDone:true,
        atkT:hitAt('santa',kind),animT:hitAt('santa',kind)});
      strike();
      render();
      santa.anim='idle';santa.atk='';render();
      return [santa.weapon.stained,santa.weapon.hits,guard.hp];
    });
  });
  expect(result).toEqual(Array(3).fill([true,2,0]));
});

test('beach wounds leave alternating prints and casualties until a fresh run', async ({page,hasTouch}) => {
  const result=await playScenario(page,hasTouch,0,1,()=>{
    controlVector=()=>({x:1,y:0});
    player.stumbles=player.maxHearts-1;
    for(let i=0;i<30;i++)updatePlay(.02);
    const soldier=soldiers.find(s=>!s.wrap);
    stopSoldier(soldier,true);
    updateSoldiers(.5,false);
    updateSoldiers(.02,false);
    render();
    const trail=tracks.map(p=>p.side);
    const before=[fallen.length,bladeHit,soldiers.includes(soldier)];
    resetWorld();
    return {trail,before,after:[fallen.length,bladeHit,tracks.length]};
  });
  expect(result.trail.slice(0,2)).toEqual([1,-1]);
  expect(result.before).toEqual([1,true,false]);
  expect(result.after).toEqual([0,false,0]);
});

for (const skip of [false, true]) {
  test('last roof encounter ' + (skip ? 'recovers blocked playback and skips' : 'finishes before boxing'), async ({page, hasTouch}) => {
    const downloads=[];
    page.on('download',file=>downloads.push(file.suggestedFilename()));
    if (skip) await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.closest('#last-roof') && !this.dataset.blocked) {
          this.dataset.blocked = '1';
          return Promise.reject(new DOMException('Tap required', 'NotAllowedError'));
        }
        return play.call(this);
      };
    });
    const approach = await playScenario(page, hasTouch, 10, 3, () => {
      placeOn(GOAL);
      body.x = GUARD_X - 55;
      held.right = true;
      return state;
    });
    expect(approach).toBe('play');
    const game = page.frameLocator('#game');
    const movie = game.locator('#last-roof video');
    await expect(movie).toBeVisible();
    await expect(movie).toHaveAttribute('controlslist',/nodownload/);
    await expect(movie).toHaveCSS('pointer-events','none');
    expect(await movie.evaluate(v=>v.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})))).toBe(false);
    await expect(game.locator('#box-start')).toBeHidden();
    if (skip) await press(game.locator('#film-resume'), hasTouch);
    await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(.12);
    await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', true);
    if (skip) {
      await press(game.locator('#film-skip'), hasTouch);
    } else {
      if (hasTouch) {
        await page.setViewportSize(upright);
        await expect(movie).toHaveJSProperty('paused', true);
        await page.setViewportSize(sideways);
        await expect(movie).toHaveJSProperty('paused', false);
      }
      await movie.evaluate(v => { v.currentTime = v.duration - .6; });
    }
    await expect(game.locator('#box-start')).toBeVisible();
    await expect(movie).toBeHidden();
    expect(downloads).toEqual([]);
    await expect(page.locator('#soundtrack')).toHaveAttribute('src', /enter-sandman/);
    await press(game.locator('#box-start'), hasTouch);
    await expect(game.locator('#box-left')).toBeVisible();
  });
}

for (const level of [1, 2, 3]) {
  test('optional beach rescues add full hearts in prologue level ' + level, async ({page, hasTouch}) => {
    const result = await playScenario(page, hasTouch, 0, level, () => {
      const initial = [soldiers.length, player.maxHearts, casualties.length];
      const ammoBefore = ammo;
      const health = [];
      const waiting = [];
      const positions = casualties.map(a => (a.x - START_X) / (GOAL_X - START_X));
      casualties.forEach((a, i) => {
        player.x = a.x;
        player.y = a.y;
        if (i === 1) player.stumbles = 1;
        beachRescue(.02, {x:1,y:0});
        waiting.push(!a.drag && !a.saved);
        keyBrace = true;
        for (let j=0; j<50; j++) beachRescue(.02, {x:1,y:0});
        keyBrace = false;
        health.push([a.saved, player.maxHearts, player.stumbles, marksEl.querySelectorAll('i:not(.used)').length]);
      });
      const rounds = ammo - ammoBefore;
      player.stumbles = player.maxHearts-2;
      startStumble();
      updateStumble(STUMBLE_TIME);
      const beforeLast = state;
      startStumble();
      updateStumble(STUMBLE_TIME);
      const lastHeart = state;
      beachPost = {x:player.x, y:player.y, dispatch:dispatches.map(d => d.taken)};
      beginRun();
      const restored = [player.maxHearts, casualties.filter(a => a.saved).length];
      state = 'pause';
      beginRun();
      return {initial, positions, waiting, health, rounds, beforeLast, lastHeart, restored, fresh:[player.maxHearts, marksEl.childElementCount]};
    });
    expect(result.initial).toEqual([15,3,4]);
    expect(result.positions[1]).toBeGreaterThan(.5);
    expect(result.positions[2]).toBeGreaterThan(.7);
    expect(result.positions[3]).toBeGreaterThan(.8);
    expect(result.waiting).toEqual([true,true,true,true]);
    expect(result.health).toEqual([[true,4,0,4],[true,5,1,4],[true,6,1,5],[true,7,1,6]]);
    expect(result.rounds).toBe(16);
    expect(result.beforeLast).toBe('play');
    expect(result.lastHeart).toBe('lose');
    expect(result.restored).toEqual([7,4]);
    expect(result.fresh).toEqual([3,3]);
  });
}

test('Mack crosses under a stopped truck and emerges on the opposite side',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,1,()=>{
    run.time=7;run.player.shield=100;update(.01);
    const v=run.trucks[0];
    Object.assign(run.pup,{x:v.x-103*LEVEL_SCALE,y:v.y-5*LEVEL_SCALE});
    Object.assign(run.player,{x:v.x-130*LEVEL_SCALE,y:v.y+20});
    companion(.02);
    const duck=run.pup.duck>run.time;
    for(let i=0;i<48;i++){run.time+=.02;companion(.02);}
    return [v.parked,duck,run.pup.x>v.x+95*LEVEL_SCALE];
  });
  expect(result).toEqual([true,true,true]);
});

test('Mack holds a fleeing guard and the emergency rescue is consumed once',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,1,()=>{
    const p=run.player,g=run.guards[0];
    run.guards=[g];
    Object.assign(g,{x:p.x-48*LEVEL_SCALE,y:p.y});
    sendMac();update(.02);update(.02);
    const held=run.mac.tugUntil>run.time;
    run.mac=null;
    Object.assign(p,{hull:1,shield:0});
    Object.assign(g,{x:p.x,y:p.y,distracted:0});
    update(.02);
    return [held,p.hull,run.pup.save,p.shield>run.time];
  });
  expect(result).toEqual([true,1,false,true]);
});

test('yard companion finds a physical pickup and celebrates at delivery',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,1,()=>{
    run.player.hull=2;run.pup.dig=run.time+.01;run.time+=.02;
    companion(.02);
    const find=run.pup.find;
    const found=run.hearts.includes(find)&&!find.taken&&run.player.hull===2;
    Object.assign(run.player,{x:find.x,y:find.y,shield:100});
    run.time+=.6;update(.02);
    const recovered=find.taken&&run.player.hull===3;
    Object.assign(run.player,{x:depot.x,y:depot.y});
    run.count=caches.length;update(.02);
    for(let i=0;i<27;i++)update(.02);
    return [found,recovered,!!run.delivered,run.pup.pose,distance(run.pup,run.player)<40*LEVEL_SCALE];
  });
  expect(result).toEqual([true,true,true,7,true]);
});

test('Mack still tugs the lever when clearing the last cargo on a train',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,5,1,()=>{
    run.s.cleared=run.s.stage.ends[0]-1;
    run.s.board.at(-1)[0]=2;
    run.s.bone=true;
    action('mac');
    render();
    return [run.s.route,run.s.bone,run.s.transit>0,dog.tug>0];
  });
  expect(result).toEqual([1,false,true,true]);
});

for(const level of [1,2,3]) test('camp uppercut damages only guards in the flight path once in level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,level,()=>{
    foes.length=0;
    obstacles.length=0;
    santa.x=cam+220;
    for(const dx of [55,145,180]){
      spawnFoe(waves[0],0);
      Object.assign(foes.at(-1),{x:santa.x+dx,y:santa.y,hp:6});
    }
    foes[2].y+=70;
    const first=foes[0], start=first.x;
    requestAttack('upper');
    const random=Math.random;
    try{Math.random=()=>.9;strike();}finally{Math.random=random;}
    for(let i=0;i<18;i++){
      played+=.02;updateFoe(first,.02);
      if(i===6)render();
    }
    return [first.knock.to-start,first.hp,foes[1].hp,foes[2].hp,!!first.flight,santa.stamina];
  });
  expect(result).toEqual([170,3,5,6,false,7]);
});

for(const level of [2,3]) test('camp searchlights leave the boss fight clear in level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,level,()=>{
    const xs=towers.map(t=>t.x);
    const boss=waves.at(-1);
    const clear=xs.at(-1)+towerReach+LIGHT_R<START_X+WALK*boss.at-6-CAMERA_MARGIN*2;
    const spacing=xs.slice(1).every((x,i)=>Math.abs(x-xs[i]-VIEW_W*1.2*1.3)<.001);
    const tower=towers[0];
    santa.x=tower.aimX;santa.y=tower.aimY;santa.iframe=0;
    updateTowers(0);
    const live=tower.bolts.length>0;
    spawnWave(boss);
    if(state==='rescue')joinFight();
    santa.iframe=0;
    const hp=santa.hp;
    updateTowers(2);render();
    const safe=towers.length===0 && santa.hp===hp;
    beginRun();
    return [xs.length,spacing,clear,live,safe,towers.length,towers.every(t=>!t.bolts.length)];
  });
  const count=level===2?3:7;
  expect(result).toEqual([count,true,true,true,true,count,true]);
});

test('camp knockout hits a guard to the left but cannot hit through a crate',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,2,()=>{
    foes.length=0;obstacles.length=0;
    for(const dx of [500,430,365]){
      spawnFoe(waves[0],0);
      Object.assign(foes.at(-1),{x:cam+dx,y:santa.y,hp:3,loot:null});
    }
    obstacles.push({x:cam+380,y:santa.y,broken:false,dents:0,type:'crate'});
    hurtFoe(foes[0],3,-1,'upper');
    for(let i=0;i<16;i++)updateFoe(foes[0],.025);
    return foes.map(e=>e.hp);
  });
  expect(result).toEqual([0,2,3]);
});

test('camp dropkick is ready at 75% stamina and launches a knockout through a line of guards',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,3,async()=>{
    await FR.santa.dropkick.img.decode();
    const kick=kickButton.getBoundingClientRect();
    const punch=document.getElementById('punch').getBoundingClientRect();
    const above=kick.bottom<=punch.top && kick.top>=0 && Math.abs(kick.right-punch.right)<1;
    foes.length=0;
    obstacles.length=0;
    santa.x=cam+210;
    santa.weapon={kind:'club',hits:4};
    for (const dx of [85,190,305,240]) {
      spawnFoe(waves[0],0);
      Object.assign(foes.at(-1),{x:santa.x+dx,y:santa.y+(dx===240?75:0),hp:dx===85?4:6,loot:null});
    }
    santa.stamina=7.49;
    renderHud();
    santa.cool=.1;
    requestAttack('dropkick');
    const queued=!!santa.buffer;
    santa.cool=0;
    requestAttack('dropkick');
    const denied=!queued && !santa.atk && santa.stamina===7.49 && kickButton.classList.contains('tired');
    santa.stamina=7.5;
    renderHud();
    const ready=!kickButton.classList.contains('tired') && kickButton.getAttribute('aria-disabled')==='false';
    kickButton.dispatchEvent(new PointerEvent('pointerdown',{button:0}));
    kickButton.dispatchEvent(new PointerEvent('pointerup'));
    const paid=santa.stamina;
    santa.anim=santa.atk;
    santa.animT=santa.atkT=hitAt('santa',santa.atk);
    strike();
    const first=foes[0];
    for(let i=0;i<21;i++){
      played+=.02;
      updateFoe(first,.02);
      if(i===7)render();
    }
    return [above,denied,ready,paid,santa.weapon.hits,first.state,Math.round(first.x-santa.x),
      ...foes.map(e=>e.hp),fallenGuards.length];
  });
  expect(result).toEqual([true,true,true,0,4,'out',405,0,4,4,6,1]);
});

test('camp dropkick sends a surviving heavy left into a crate',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,2,()=>{
    foes.length=0;
    santa.x=cam+510;
    const crate={type:'crate',x:santa.x-240,y:santa.y};
    obstacles.length=0;
    obstacles.push(crate);
    spawnFoe(waves[0],0);
    const heavy=foes[0];
    Object.assign(heavy,{kind:'heavy',x:santa.x-80,y:santa.y,hp:6,rushing:1});
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'l'}));
    if (!santa.atk) return 'No keyboard attack';
    strike();
    for(let i=0;i<10;i++) updateFoe(heavy,.02);
    return [santa.face,heavy.hp,heavy.rushing,heavy.state,heavy.x>crate.x,
      crate.broken,crate.dents,flying.at(-1)?.face];
  });
  expect(result).toEqual([-1,2,0,'hurt',true,true,2,-1]);
});

test('a camp barrel releases a lorry that breaks a second obstacle',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,3,()=>{
    const barrel=obstacles.find(o=>o.type==='barrel');
    const fence=obstacles.find(o=>o.type==='fence'&&o.x===barrel.x+478);
    launch(barrel,1);
    yardAction(.1);
    const waiting=!lorry&&!fence.broken;
    for(let j=0;j<52;j++)yardAction(.02);
    render();
    return [waiting,!!lorry,fence.broken];
  });
  expect(result).toEqual([true,true,true]);
});

test('the attic collapse, ladder exit and return to the roof happen once',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,10,3,()=>{
    const index=PLATFORMS.indexOf(slideRoof);
    placeOn(index);body.x=slideRoof.x+.7*slideRoof.w;
    body.y=slopeTop(slideRoof,body.x);update(.02);render(.02);
    const entered=!!attic;
    held.right=true;
    let climbing=false;
    for(let i=0;i<400&&attic;i++){
      update(.02);
      if(attic?.exit)climbing=true;
    }
    held.right=false;update(.02);
    return [entered,climbing,atticDone,!attic,stood===index,state];
  });
  expect(result).toEqual([true,true,true,true,true,'play']);
});

for (const level of [1, 2, 3]) {
  test('Mack routes through guard rooms to every objective and the exit '+level,async({page,hasTouch})=>{
    const result=await playScenario(page,hasTouch,7,level,()=>{
      beginRun();
      const roomOf=p=>roomTiles.get(Math.floor(p.y)*MAP_W+Math.floor(p.x));
      if(!pickups.some(p=>p.kind==='ammo'&&roomOf(p)?.d<=4))throw Error('Missing starting supplies');
      if(!pickups.every(p=>roomOf(p)&&!roomOf(p).jail))throw Error('Unprotected pickup');
      if(gatehouse&&(!roomOf(LEVEL.cell)?.jail||roomOf(LEVEL.cell)===roomOf(pickups.find(p=>p.kind==='key'))))throw Error('Missing jail');
      for(const room of offices){
        const guard=enemies.find(e=>e.office===room);
        if(!guard)throw Error('Unstaffed guard room');
        Object.assign(player,roomPoint(room,-1));
        for(let i=0;i<80&&room.lift<1;i++)raiseHatch(room,guard,.025);
        if(room.lift!==1)throw Error('Inaccessible guard room');
      }
      if(gatehouse){
        player.x=LEVEL.cell.x;player.y=LEVEL.cell.y;
        checkRudolphCell();
        if(rudolphFreed)throw Error('Jail opened without the key');
      }
      beginRun();
      let doors=0;
      for(let i=0;i<MAP_W*MAP_H&&!finishedRoute();i++){
        const step=scentRoute();
        if(!step)throw Error('No route to objective');
        const door=doorCells.get(Math.floor(step.y)*MAP_W+Math.floor(step.x));
        if(door&&door.lift<1){
          const guard=enemies.find(e=>e.office===door);
          for(let n=0;n<80&&door.lift<1;n++)raiseHatch(door,guard,.025);
          doors++;
        }
        if(solid(step.x,step.y,.16))throw Error('Compass sent player through wall');
        player.x=step.x;player.y=step.y;
        collectPickups();checkRudolphCell();
        if (sealed && missionReady()) update(0);
      }
      function finishedRoute(){return atExit()&&exitUnlocked();}
      return {won:finishedRoute(),doors,rooms:offices.length};
    });
    expect(result.won).toBe(true);
    expect(result.doors).toBe([2,4,3][level-1]);
    expect(result.rooms).toBeGreaterThan([5,7,9][level-1]);
  });

  test('guard door blocks shots until open and resets on retry ' + level, async ({page, hasTouch}) => {
    const result = await playScenario(page, hasTouch, 7, level, () => {
      const door = offices[0];
      const guard = enemies.find(e => e.office === door);
      player.x = door.x + .5 - door.dx * 1.35;
      player.y = door.y + .5 - door.dy * 1.35;
      aim(door.dx, door.dy);
      const shot = () => rayWall(Math.atan2(door.dy, door.dx));
      const before = shot();
      raiseHatch(door, guard, .35);
      if (door.lift !== 0 || door.warnedAt == null) throw Error('Mack must warn before the door opens');
      raiseHatch(door, guard, .55);
      paintWorld();
      const protectedDuringLift = door.lift > 0 && door.lift < 1 && shot() === before;
      for (let i = 0; i < 100 && guard.office; i++) raiseHatch(door, guard, .025);
      const emerged = !guard.office && door.lift === 1 && shot() > before + 2;
      beginRun();
      return [protectedDuringLift, emerged, door.lift, MAP[door.y][door.x]];
    });
    expect(result).toEqual([true, true, 0, 1]);
  });

  test('two Jump presses swing and launch without direction buttons ' + level, async ({page, hasTouch}) => {
    await playScenario(page, hasTouch, 10, level, () => {
      const index = PLATFORMS.findIndex(r => r.swing && r.role === 'main' && !r.fragile);
      placeOn(index, 5);
      const roof = PLATFORMS[index];
      body.x = roof.x + roof.w - 150;
      roof.shed = true;
      camSnap = true;
      window.lightState = () => swing ? 'swing' : launchTime && body.vx > 0 ? 'launch' : 'free';
    });
    const game = page.frameLocator('#game');
    const read = () => game.locator('body').evaluate(() => window.lightState());
    await press(game.locator('#jump'), hasTouch);
    await expect.poll(read).toBe('swing');
    await press(game.locator('#jump'), hasTouch);
    expect(await read()).toBe('launch');
  });

  test('Christmas lights hold until a directed jump ' + level, async ({page, hasTouch}) => {
    const result = await playScenario(page, hasTouch, 10, level, () => {
      const index = PLATFORMS.findIndex(r => r.swing && r.role === 'main' && !r.fragile);
      if (index < 0) return 'missing lights';
      placeOn(index);
      const roof = PLATFORMS[index];
      body.x = roof.x + roof.w - 85;
      hurt = 5;
      held.climb = true;
      requestJump();
      for (let i = 0; i < 28 && !swing; i++) update(.016);
      held.climb = false;
      if (!swing) return 'missed grip';
      const start = body.x;
      for (let i = 0; i < 70; i++) update(.016);
      const crossed = swing?.roof === roof && body.x > start + 150;
      held.right = true;
      requestJump();
      held.right = false;
      return [crossed, !swing, body.vx > 0, body.vy < 0, airJumps];
    });
    expect(result).toEqual([true, true, true, true, 1]);
  });

  test('loose tiles preserve checkpoint and snow slide accelerates ' + level, async ({page, hasTouch}) => {
    const result = await playScenario(page, hasTouch, 10, level, () => {
      const index = PLATFORMS.findIndex(r => r.fragile);
      const tile = PLATFORMS[index];
      const checkpoint = cp;
      placeOn(index);
      body.x = tile.x + 40;
      update(.02);
      played = tile.crackAt + .01;
      updateLooseTiles();
      const fell = tile.destroyed && !body.ground && cp === checkpoint;
      played += 3.1;
      updateLooseTiles();
      placeOn(PLATFORMS.indexOf(slideRoof));
      body.x = slideRoof.x + 14;
      const start = body.y = slopeTop(slideRoof, body.x);
      for (let i = 0; i < 25; i++) update(.02);
      return [fell, !tile.destroyed, body.ground, body.vx > RUN, body.y > start + 20];
    });
    expect(result).toEqual([true, true, true, true, true]);
  });
}

test('flight checkpoint keeps weapons, spent pulse and attempt counters', async ({page,hasTouch}) => {
  const game=await playLevel(page,hasTouch,2,3);
  await game.locator('body').evaluate(()=>{
    discharge();
    Field.hit();
    score=350;
    time=finaleAt*.45;
    update(.01);
    gameOver('hull');
  });
  await expect(game.locator('.field-retries')).toHaveText('Retries 3');
  await press(game.getByRole('button',{name:'Retry checkpoint · 3 left'}),hasTouch);
  expect(await game.locator('body').evaluate(()=>[time>=finaleAt*.45,pulse.disabled,score>=350,Field.report().hits]))
    .toEqual([true,true,true,1]);
  await press(game.locator('#pause'),hasTouch);
  await press(game.locator('#retry-current'),hasTouch);
  expect(await game.locator('body').evaluate(()=>[Field.saved,pulse.disabled,Field.report().hits])).toEqual([false,false,0]);
});

test('freight retry restores the board and countdown blocks immediate actions', async ({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,5,2,()=>{
    cancelAnimationFrame(frame);
    run.s.board[run.s.board.length-1][2]=5;
    run.s.route=1;
    run.s.score=837;
    last=performance.now()-10;
    animate(performance.now());
    cancelAnimationFrame(frame);
    run.s.score=0;
    run.s.result='lost';
    animate(performance.now()+20);
    byId('retry').click();
    return [run.s.score,run.s.route,run.s.board[run.s.board.length-1][2],Field.saved];
  });
  expect(result).toEqual([837,1,5,true]);
  const game=page.frameLocator('#game');
  await press(game.locator('#pause'),hasTouch);
  await press(game.locator('#resume'),hasTouch);
  await expect(game.locator('.field-ready')).toBeVisible();
  const swap=game.locator('#swap'), before=await swap.textContent();
  await press(swap,hasTouch);
  await expect(swap).toHaveText(before);
  await expect(game.locator('.field-ready')).toBeHidden();
  await press(swap,hasTouch);
  await expect(swap).not.toHaveText(before);
});

test('camp checkpoint restores wave membership and cleared cover',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,1,()=>{
    spawnFoe(waves[0],0);
    obstacles[0].broken=true;
    santa.x=START_X+WALK*.51;
    update(.01);
    showLose();
    beginRun();
    return [santa.x>START_X+WALK*.5,foes.includes(waves[0].members[0]),obstacles[0].broken,santa.hp===MAX_HP];
  });
  expect(result).toEqual([true,true,true,true]);
});

test('camp yard saves four route checkpoints and the cleared boss approach',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,3,()=>{
    const marks=[];
    for(const mark of [.2,.4,.6,.79,1]){
      beginRun();
      for(const w of waves.slice(0,-1))Object.assign(w,{spawned:true,sent:w.batches});
      const x=START_X+WALK*Math.min(mark,.985);
      santa.x=x;
      santa.weapon={kind:'club',hits:2};
      update(0);
      if(mark===1){
        if(state!=='rescue')throw Error('Missing boss entrance');
        joinFight();
      }
      santa.x=START_X;
      santa.weapon=null;
      update(0);
      showLose();beginRun();
      if(santa.x!==x || santa.weapon?.hits!==2 || Field.retriesLeft!==2)throw Error('Bad checkpoint '+mark);
      marks.push(lastMark);
    }
    update(0);
    if(state!=='rescue')throw Error('Boss entrance not restored');
    joinFight();
    return {marks,bosses:foes.map(e=>e.kind),helpers:allies.length};
  });
  expect(result).toEqual({marks:[.2,.4,.6,.79,1],bosses:['warden','enforcer'],helpers:2});
});

test('conveyor checkpoint restores the same deck, loaded bays and deadline',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,9,3,()=>{
    spawned=Math.ceil(roundDeck.length/2);
    beltTime=roundDeck[spawned-1].at;
    cargo.forEach(bay=>{for(let i=0;i<10;i++)bay.push(roundDeck[0].type);});
    update(.01);
    const original=roundDeck;
    cargo[0].length=0;
    endRun('lives');
    beginRun();
    return [roundDeck===original,cargo[0].length,beltTime>0,timeLeft===deadline-beltTime];
  });
  expect(result).toEqual([true,10,true,true]);
});

test('completed level replay keeps independent best times and scores in campaign statistics',async({page,hasTouch})=>{
  await enterCode(page,hasTouch,'HOME2026');
  const row=page.locator('.chapter-menu-row').nth(2);
  for(const [points,seconds] of [[12500,62],[700,35]]){
    await press(row.locator('summary'),hasTouch);
    await press(row.locator('.mission-records button').first(),hasTouch);
    await press(page.locator('#intro-skip'),hasTouch);
    const game=page.frameLocator('#game');
    await press(game.locator('#action'),hasTouch);
    await game.locator('body').evaluate((_,[points,seconds])=>{
      Field.begin();
      for(let i=0;i<=seconds*10;i++)Field.tick(100+i*100,true,false);
      Field.hit();
      score=points;
      clearFlight('Complete');
      document.getElementById('action').click();
    },[points,seconds]);
    await expect(row.locator('summary')).toBeVisible();
  }
  await press(row.locator('summary'),hasTouch);
  await expect(row.locator('.mission-records button').first()).toContainText('Best 0:35 · 12500 pts');
  await page.evaluate(()=>{showEnding();showRestored();});
  const stats=page.locator('#final-stats');
  await expect(stats).toBeVisible();
  await expect(stats.locator('dd')).toHaveText(['1','2','1:37','0:35','2','9675']);
  await expect(page.locator('#ending-home')).toBeEnabled();
});

test('ski checkpoint retries keep dispatches and stop after the third retry',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,1,2,()=>{
    run.checkpoint=run.level.checkpoints[1];
    run.collected.add(0);
    const attempts=[];
    for (let i=0; i<4; i++) {
      run.failed=true;
      run.damage=run.fallLimit;
      gameOver();
      if (el('retry-slope').hidden) break;
      el('retry-slope').click();
      attempts.push([state,run.z===run.checkpoint,run.fallLimit-run.damage,run.failed,
        run.collected.has(0),el('retries').textContent]);
    }
    return attempts;
  });
  expect(result).toEqual([2,1,0].map(n=>['run',true,3,false,true,'Retries '+n]));
  const game=page.frameLocator('#game');
  await expect(game.locator('#failure-title')).toHaveText('Game over');
  await expect(game.locator('#gameover .retake-quiz')).toBeVisible();
  await expect(game.locator('#retry-slope')).toBeHidden();
  await press(game.locator('#restart-level'),hasTouch);
  await expect(game.locator('#retries')).toHaveText('Retries 3');
  await expect(game.locator('#lives .spent')).toHaveCount(0);
});

test('freight renderer reduces pixel cost after sustained slow frames',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,5,1,()=>{
    const before=canvas.width;
    for(let i=1;i<=140;i++)Field.tick(performance.now()+i*60,true,false);
    return [canvas.width<=before,canvas.width,canvas.height,Field.density];
  });
  expect(result).toEqual([true,420,780,1]);
});

test('turning the phone back repaints the corridor during the countdown',async({page,hasTouch})=>{
  test.skip(!hasTouch,'Phone rotation');
  const game=await playLevel(page,true,7,2);
  await expect(game.locator('#bullets')).toBeVisible();
  await page.waitForTimeout(300);
  await page.setViewportSize(upright);
  await expect(page.locator('#turn-gate')).toBeVisible();
  await page.waitForTimeout(300);
  await page.setViewportSize(sideways);
  await expect(game.locator('.field-ready')).toBeVisible();
  const painted=await game.locator('canvas').first().evaluate(canvas=>{
    const ctx=canvas.getContext('2d');
    const colors=new Set();
    for(let y=1;y<8;y++)for(let x=1;x<10;x++){
      colors.add(ctx.getImageData(canvas.width*x/10,canvas.height*y/8,1,1).data.join(','));
    }
    return colors.size;
  });
  expect(painted).toBeGreaterThan(8);
  await expect(game.locator('.field-ready')).toBeHidden();
});

test('opening can retry a failed video and skip back to the menu', async ({page, hasTouch}) => {
  await enterCode(page, hasTouch, '19820424');
  await press(page.getByText('Opening film', {exact:true}), hasTouch);
  const film = page.locator('.opening-film video');
  await film.evaluate(video => {
    video.src = URL.createObjectURL(new Blob(['invalid video'], {type:'video/mp4'}));
  });
  await expect(page.locator('.film-recovery')).toContainText('couldn’t play');
  await press(page.getByRole('button', {name:'Try again', exact:true}), hasTouch);
  await expect.poll(() => film.evaluate(video => video.currentTime)).toBeGreaterThan(.1);
  await expect(page.locator('.film-recovery')).toHaveCount(0);
  await press(page.locator('.opening-film .overlay-skip'), hasTouch);
  await expect(page.getByText('Opening film', {exact:true})).toBeVisible();
});

for (const chapter of [0, 1, 2, 5, 6]) {
  test('compact pause opens at the top in chapter ' + chapter, async ({page, hasTouch}) => {
    test.skip(!hasTouch);
    const game = await playLevel(page, true, chapter, 3);
    const portrait = [1,2,5].includes(chapter);
    await page.setViewportSize(portrait ? smallPhone : {width:568, height:300});
    await game.locator('#pause').tap();
    const picker = game.locator('#mission-level');
    await expect(picker).toBeVisible();
    const menu = await page.locator('#mission-menu').boundingBox();
    const card = picker.locator('..');
    const heading = await card.locator('h1,h2').first().boundingBox();
    expect(heading.y).toBeGreaterThanOrEqual((await card.boundingBox()).y);
    if (portrait) expect(heading.y).toBeGreaterThanOrEqual(menu.y + menu.height);
    if (chapter === 5) await expect(card.locator('.touch-guide')).toBeVisible();
    await picker.scrollIntoViewIfNeeded();
    await expectInsideViewport(picker);
    await card.getByRole('button', {name:/^Resume/}).tap();
    await expect(picker).toBeHidden();
  });
}

test('level film uses the gameplay playlist and separate sound effects', async ({ page, hasTouch }) => {
  await enterCode(page, hasTouch, '19820424');
  await press(page.locator('#test-mode'), hasTouch);
  await press(page.locator('.chapter-menu-row').nth(5).locator('.chapter-minigame'), hasTouch);
  const movie = page.locator('#intro-video');
  await expect.poll(() => movie.evaluate(v => v.currentTime), { timeout: 12000 }).toBeGreaterThan(.15);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
  await expect(movie).toHaveJSProperty('muted', false);
  await page.evaluate(() => window.TrentAudioSettings.set('effects', 0));
  await expect(movie).toHaveJSProperty('muted', true);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
});

test('painted fallback keeps the story visible with reduced motion', async ({ page, hasTouch }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enterCode(page, hasTouch, '19820424');
  await press(page.locator('.chapter-menu-row').nth(4).getByRole('button', { name: /^Cutscene only/ }), hasTouch);
  await expect(page.locator('#intro-video')).not.toHaveAttribute('src', /mp4/);
  await expect.poll(() => page.locator('#intro-canvas').evaluate(canvas => {
    const sample = document.createElement('canvas');
    sample.width = sample.height = 24;
    const ctx = sample.getContext('2d');
    ctx.drawImage(canvas, 0, 0, 24, 24);
    return new Set(ctx.getImageData(0, 0, 24, 24).data).size;
  })).toBeGreaterThan(60);
});

test('blocked opening audio can be restored without restarting the film', async ({ page, hasTouch }) => {
  await page.addInitScript(() => {
    const play = HTMLVideoElement.prototype.play;
    let block = true;
    HTMLVideoElement.prototype.play = function () {
      if (!this.muted && block) {
        block = false;
        return Promise.reject(new DOMException('Tap required', 'NotAllowedError'));
      }
      return play.call(this);
    };
  });
  await enterCode(page, hasTouch, '19820424');
  await press(page.getByText('Opening film', { exact: true }), hasTouch);
  const movie = page.locator('.opening-film video');
  await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(.2);
  await expect(movie).toHaveJSProperty('muted', true);
  const sound = page.getByRole('button', { name: 'Play sound' });
  await press(sound, hasTouch);
  await expect(sound).toBeHidden();
  await expect(movie).toHaveJSProperty('muted', false);
  await expect(movie).toHaveJSProperty('paused', false);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', true);
});

test('closing effects recover from autoplay denial and rotation while level music continues', async ({page, hasTouch}) => {
  await page.setViewportSize(smallPhone);
  await page.addInitScript(() => {
    const play = HTMLAudioElement.prototype.play;
    HTMLAudioElement.prototype.play = function () {
      if (this.src.includes('bridge-audio') && !window.closingCue) {
        window.closingCue = this;
        return Promise.reject(new DOMException('Tap required', 'NotAllowedError'));
      }
      return play.call(this);
    };
  });
  await enterCode(page, hasTouch, '19820424');
  await press(page.locator('#test-mode'), hasTouch);
  await press(page.locator('.chapter-menu-row').nth(10).getByRole('button', {name: /^Level closing/}), hasTouch);
  const sound = page.locator('#intro-sound');
  await expect(sound).toBeVisible();
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
  const menu = await page.locator('#intro-menu').boundingBox();
  const heading = await page.locator('.intro-heading').boundingBox();
  expect(heading.y).toBeGreaterThan(menu.y + menu.height);
  await press(sound, hasTouch);
  await expect.poll(() => page.evaluate(() => window.closingCue.currentTime)).toBeGreaterThan(.1);
  await expect(sound).toBeHidden();
  await page.setViewportSize(sideways);
  // A mouse-driven desktop resize never invokes the phone rotation gate.
  await expect.poll(() => page.evaluate(() => window.closingCue.paused)).toBe(hasTouch);
  if (!hasTouch) {
    const position = await page.evaluate(() => window.closingCue.currentTime);
    await expect.poll(() => page.evaluate(() => window.closingCue.currentTime)).toBeGreaterThan(position);
  }
  await page.setViewportSize(smallPhone);
  await expect.poll(() => page.evaluate(() => window.closingCue.paused)).toBe(false);
  await press(page.locator('#intro-menu'), hasTouch);
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
  expect(await page.evaluate(() => window.closingCue.paused)).toBe(true);
});

test('opening flows into the prologue and level one without a burst of menu music', async ({page, hasTouch}) => {
  await page.goto('/');
  await press(page.locator('#campaign-start'), hasTouch);
  await press(page.locator('.opening-film button'), hasTouch);
  await press(page.locator('#logo-begin'), hasTouch);
  await page.evaluate(() => {
    window.playlistStarts = 0;
    document.querySelector('#soundtrack').addEventListener('playing', () => window.playlistStarts++);
  });
  async function finishFilm(movie) {
    await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(.1);
    await movie.evaluate(v => { v.currentTime = v.duration - .6; });
  }
  await expect(page.locator('.opening-film video')).toHaveCount(0);
  const movie = page.locator('#intro-video');
  await expect(movie).toHaveAttribute('src', /prologue\.mp4/);
  expect(await page.evaluate(() => window.playlistStarts)).toBe(0);
  await finishFilm(movie);
  await expect(movie).toHaveAttribute('src', /ramp-and-rally\.mp4/);
  await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(.1);
  await expect.poll(() => page.evaluate(() => window.playlistStarts)).toBe(1);
  await finishFilm(movie);
  await expect(page.frameLocator('#game').locator('#start, #action')).toBeVisible();
  await expect(page.locator('#soundtrack')).toHaveJSProperty('paused', false);
});

test('switching to stills mid-film preserves the current story position', async ({page, hasTouch}) => {
  await enterCode(page, hasTouch, '19820424');
  await press(page.locator('.chapter-menu-row').nth(6).getByRole('button', {name: /^Cutscene only/}), hasTouch);
  const movie = page.locator('#intro-video');
  await expect.poll(() => movie.evaluate(v => v.currentTime)).toBeGreaterThan(.1);
  await movie.evaluate(v => { v.currentTime = v.duration * .7; });
  const progress = () => page.locator('#intro-progress').evaluate(el => parseFloat(el.style.transform.slice(7)));
  await expect.poll(progress).toBeGreaterThan(.69);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(movie).toHaveJSProperty('paused', true);
  await expect(page.locator('#cinema')).not.toHaveClass(/has-video/);
  expect(await progress()).toBeGreaterThan(.69);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(progress).toBeGreaterThan(.71);
  await expect(movie).toHaveJSProperty('paused', true);
});

for (const level of [1,2,3]) test('Chapter 2 corner steering and bridge shield in level ' + level, async ({page, hasTouch}) => {
  const game = await playLevel(page, hasTouch, 2, level);
  const result = await game.locator('canvas').evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const point = (x,y) => ({clientX:rect.left+x*rect.width/W, clientY:rect.top+y*rect.height/H});
    const corners = [];
    time = 26;
    for (const [x,y] of [[0,0],[W,0],[W,H],[0,H]]) {
      beginSteer(1, point(player.x,player.y));
      steer(1, point(x,y));
      update(.05);
      endSteer(1, true);
      corners.push([player.x,player.y]);
    }
    time = 33;
    passId = 2;
    const span = bridge();
    player.x = span.x;
    player.y = span.y - 1;
    player.shield = 0;
    const initial = score;
    flyPass(.01);
    flyPass(.01);
    return {corners, shield:player.shield, reward:score-initial};
  });
  expect(result.corners).toEqual([[25,45],[455,45],[455,715],[25,715]]);
  expect(result.shield).toBe(2);
  expect(result.reward).toBe(100);
});

test('siege bomber keeps at least half of every volley after losing both wings', async ({page,hasTouch})=>{
  const game = await playLevel(page,hasTouch,2,2);
  const volleys = await game.locator('canvas').evaluate(()=>{
    spawnBoss('flagship');
    const boss = enemies.at(-1);
    boss.y = 150;
    function cycle(){
      return [0,1,2].map(()=>{
        bolts.length = 0;
        shoot(boss);
        return bolts.length;
      });
    }
    const intact = cycle();
    harm(boss,100,boss.x-50,boss.y);
    const oneWing = cycle();
    harm(boss,100,boss.x+50,boss.y);
    return [intact,oneWing,cycle()];
  });
  expect(volleys).toEqual([[7,7,6],[7,6,5],[7,5,4]]);
});

test('marked scouts have 96 HP and escape at 14.25 seconds', async ({page, hasTouch}) => {
  const game = await playLevel(page, hasTouch, 2, 1);
  const result = await game.locator('canvas').evaluate(() => {
    spawnObjectiveWave();
    const scout = enemies.at(-1);
    const initial = workshopHull;
    for (let frame=0; frame<284; frame++) fly(scout, .05);
    const before = [!!scout.escaped, workshopHull];
    fly(scout, .051);
    return [scout.hp, scout.maxHp, ...before, scout.escaped, initial-workshopHull];
  });
  expect(result).toEqual([96,96,false,3,true,1]);
});


test('flight exhausts three checkpoint retries then restarts fresh',async({page,hasTouch})=>{
  const game=await playLevel(page,hasTouch,2,1);
  const body=game.locator('body');
  await body.evaluate(()=>{ time=finaleAt*.45; update(.01); });
  for(let left=3;left>=0;left--){
    await expect(game.locator('.field-retries')).toHaveText('Retries '+left);
    await body.evaluate(()=>gameOver('hull'));
    await expect(game.locator('.retake-quiz')).toBeVisible({visible:!left});
    if(left){
      await press(game.getByRole('button',{name:'Retry checkpoint · '+left+' left'}),hasTouch);
      expect(await body.evaluate(()=>time>=finaleAt*.45)).toBe(true);
    }
  }
  await expect(game.getByRole('heading',{name:'Game over'})).toBeVisible();
  await expect(game.getByRole('button',{name:/Retry checkpoint/})).toHaveCount(0);
  await press(game.getByRole('button',{name:'Retry Level',exact:true}),hasTouch);
  expect(await body.evaluate(()=>[Field.saved,Field.retriesLeft,time<finaleAt*.45])).toEqual([false,3,true]);
});

test('radio checkpoints share three automatic retries across pickups',async({page,hasTouch})=>{
  const attempts=await playScenario(page,hasTouch,7,1,()=>{
    const results=[];
    for(let i=0;i<4;i++){
      if(i<2){rallyPoint={...player}; Field.checkpoint();}
      health=1;armor=0;hurtT=0;hurt();
      results.push([state,Field.retriesLeft]);
    }
    return results;
  });
  await expect(page.frameLocator('#game').locator('.retake-quiz')).toBeVisible();
  expect(attempts).toEqual([['play',2],['play',1],['play',0],['lose',0]]);
});

for (const level of [1,2,3]) test('Mack catches the last rooftop fall on level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,10,level,async()=>{
    await Promise.all([mackRun.decode(),trampoline.decode(),fallImg.decode()]);
    const index=PLATFORMS.findIndex(r=>r.relay);
    placeOn(index);
    body.x=PLATFORMS[index].x+56;
    rememberLedge();
    const origin=body.x, checkpoint=cp;
    body.ground=false;
    body.x+=300;
    falls=RETRY_LIMIT;
    let rolls=0;
    mackRoll=()=>{rolls++;return escapeMode ? .29999 : .14999;};
    drop('snow');
    for(let i=0;i<24;i++)updateFall(.05);
    render(.01);
    const slowed=state==='falling' && fallScene.time>FALL_IMPACT && !fallScene.returning;
    for(let i=0;i<36 && state==='falling';i++){
      updateFall(.05);
      if(i%3===0) render(.01);
    }
    const saved=[slowed,rolls,state,falls,stood===index,body.x===origin,body.ground,
      cp===checkpoint,hurt,roofMarks.length,fallScene];
    const next=index+1;
    placeOn(next);
    PLATFORMS[next].destroyed=true;
    drop();
    updateFall(3);
    return [...saved,stood===index,rolls];
  });
  expect(result).toEqual([true,1,'play',3,true,true,true,true,3,0,null,true,2]);
});

test('Mack gives Trent time to jump off a windy roof under bombardment',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,10,3,()=>{
    const index=PLATFORMS.findIndex(r=>!r.permanent && !r.cap && r.w>=100);
    const roof=PLATFORMS[index];
    placeOn(index);
    body.x=roof.x+14;
    rememberLedge();
    const x=body.x;
    WIND_ZONES.push({roof,x:roof.x,w:roof.w,y:body.y,phase:3-visualTime});
    fallingBomb={roof,x,y:roof.y,startY:roof.y-500,due:played+.05};
    mackRoll=()=>0;
    body.ground=false;
    hitRoofHazard('Airborne hit');
    for(let i=0;i<60 && state==='falling';i++) updateFall(.05);
    function advance(n) {
      for(let i=0;i<n;i++){ played+=.02;update(.02); }
    }
    advance(36);
    // Land just inside the lip instead of balancing on the last few pixels.
    const safe=body.ground && stood===index && Math.abs(body.x-(roof.x+20))<1 && !roof.destroyed;
    requestJump();
    advance(2);
    const jumped=!body.ground && body.vy<0;
    advance(15);
    return [safe,jumped,roof.destroyed,falls,state];
  });
  expect(result).toEqual([true,true,true,0,'play']);
});

test('Mack restores a chimney top with reduced motion and no impact',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,10,1,()=>{
    const roof=PLATFORMS[0];
    body.x=capX(roof)+21;
    body.y=roof.y-roof.chimneyHeight;
    rememberLedge();
    body.ground=false;
    body.y=WORLD_BOTTOM;
    mackRoll=()=>0;
    update(0);
    updateFall(.1);
    render(.01);
    const short=fallScene.still;
    updateFall(.4);
    return [short,state,falls,body.y===roof.y-roof.chimneyHeight,body.x===capX(roof)+21];
  },true);
  expect(result).toEqual([true,'play',0,true,true]);
});

test('rooftop checkpoint gives three returns and then game over',async({page,hasTouch})=>{
  const attempts=await playScenario(page,hasTouch,10,1,()=>{
    const results=[];
    // Two consecutive saves on the last life must not change the damage record.
    for(const roll of [.15,.8,.99,.14999,0,.15]){
      mackRoll=()=>roll;
      drop('snow');
      for(let frame=0;frame<60 && state==='falling';frame++) updateFall(.05);
      results.push([state,fallsEl.textContent,Field.report().hits]);
    }
    beginRun();
    results.push([state,fallsEl.textContent,Field.report().hits]);
    return results;
  });
  expect(attempts).toEqual([
    ['play','2',1],['play','1',2],['play','0',3],
    ['play','0',3],['play','0',3],['lost','0',4],['play','3',0]
  ]);
});


test('rail checkpoint restores three times and then resets the route',async({page,hasTouch})=>{
  const attempts=await playScenario(page,hasTouch,3,1,()=>{
    distance=790;railAction(.01);
    const results=[];
    for(let i=0;i<4;i++){
      failLine();beginRun();
      results.push([distance===785,Field.retriesLeft]);
    }
    return results;
  });
  expect(attempts).toEqual([[true,2],[true,1],[true,0],[false,3]]);
});

test('yard checkpoint preserves pickups until retries run out',async({page,hasTouch})=>{
  const attempts=await playScenario(page,hasTouch,4,1,()=>{
    for(const item of run.mail.slice(0,Math.ceil(caches.length/2))){
      run.player.x=item.x;run.player.y=item.y;update(.01);
    }
    const results=[];
    for(let i=0;i<4;i++){
      mode='lost';ui.start.click();
      results.push([run.count>0,Field.retriesLeft]);
    }
    return results;
  });
  expect(attempts).toEqual([[true,2],[true,1],[true,0],[false,3]]);
});


test('Chapter 2 carries winning weapons through both films, retries and level replays',async({page,hasTouch})=>{
  await enterCode(page,hasTouch,'SKY');
  await page.goto('/?play=chapter-2');
  await press(page.getByRole('button',{name:'Play Chapter 2'}),hasTouch);
  const skip=page.locator('#intro-skip');
  await press(skip,hasTouch);
  const game=page.frameLocator('#game');
  const body=game.locator('body');
  const loadouts=[['laser'],['laser','missile','volley'],['laser','missile','volley','homing','flame']];
  for(const level of [1,2,3]){
    await expect(page.locator('#intro-kicker')).toContainText('Level '+level);
    await press(skip,hasTouch);
    await press(game.locator('#action'),hasTouch);
    expect(await body.evaluate(()=>player.stack)).toEqual(loadouts[level-1]);
    if(level===3){
      await body.evaluate(()=>{player.shield=player.guard=0;hit();});
      await press(game.locator('#pause'),hasTouch);
      await press(game.locator('#retry-current'),hasTouch);
      expect(await body.evaluate(()=>player.stack)).toEqual(loadouts[2]);
      break;
    }
    await body.evaluate((_,kinds)=>{
      for(const kind of kinds)grant({kind,x:player.x,y:player.y});
      clearFlight('Complete');
    },level===1?['missile','volley']:['homing','flame']);
    await press(game.getByRole('button',{name:'Continue',exact:true}),hasTouch);
    await expect(page.locator('#intro-kicker')).toContainText('Level '+level+' complete');
    await press(skip,hasTouch);
  }
  for(const level of [1,3,2]){
    const replay=await playLevel(page,hasTouch,2,level);
    expect(await replay.locator('body').evaluate(()=>player.stack)).toEqual(loadouts[level-1]);
  }
});


for (const level of [1,2,3]) test('Chapter 2 enemy fire rate in level ' + level, async ({page,hasTouch})=>{
  const game = await playLevel(page,hasTouch,2,level);
  const rates = await game.locator('body').evaluate(()=>{
    enemies.length = 0;
    spawnBoss('flagship');
    const boss = enemies.at(-1);
    const drone = {kind:'drone',x:100,y:150,age:0,hp:4,fire:2};
    enemies.push(drone);
    const before = enemies.map(e=>e.fire);
    update(.02);
    return [boss,drone].map((e,i)=>(before[i]-e.fire)/.02);
  });
  const previousRate = [0.6375,0.31875,0.51][level-1];
  // The final aircraft in flights 2 and 3 waits until it enters firing range.
  expect(rates[0]).toBeCloseTo(level===1 ? previousRate * .85 : 0,6);
  expect(rates[1]).toBeCloseTo(previousRate * .85,6);
});


test('Siding Signals has four broken bridges and restores the last crossing after retry',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,3,1,()=>{
    const crossings=bridges.map(b=>{
      distance=b.x-94;
      railAction(.01);
      distance=b.x+1;
      const blocked=[0,1,2].filter(lane=>{
        fromLane=toLane=lane;
        return obstacles.some(hitTest);
      });
      return [b.falling!=null,blocked];
    });
    failLine();beginRun();
    const after=bridges.filter(b=>b.x>distance);
    for(const b of after){distance=b.x-94;railAction(.01);}
    return [crossings,after.map(b=>b.falling!=null && obstacles.includes(b))];
  });
  expect(result).toEqual([[[true,[1]],[true,[0]],[true,[2]],[true,[1]]],[true]]);
});

for(const level of [1,2,3]) test('express approaches on the occupied track in rail level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,3,level,async()=>{
    await engine.decode();
    distance=railEvents[0];
    railAction(.01);
    const far=project(distance+train.remaining*28,train.lane);
    railAction(1);
    const near=project(distance+train.remaining*28,train.lane);
    render();
    return [engine.src.endsWith('/painted-express-front.webp'),train.lane===occupiedLane(),near.scale>far.scale,near.y>far.y];
  });
  expect(result).toEqual([true,true,true,true]);
});


test('Level 3 flagship wing damage halves volleys at most without changing cadence',async({page,hasTouch})=>{
  const game = await playLevel(page,hasTouch,2,3);
  const results = await game.locator('canvas').evaluate(()=>{
    return [-1,1].map(side=>{
      spawnBoss('flagship');
      const boss = enemies.at(-1);
      boss.y = 150;
      function cycle(){
        return [0,1,2].map(()=>{
          bolts.length = 0;
          shoot(boss);
          return [bolts.length,boss.fire === CRAFT.flagship.reload];
        });
      }
      const intact = cycle();
      harm(boss,200,boss.x+side*50,boss.y);
      const oneWing = cycle();
      harm(boss,200,boss.x-side*50,boss.y);
      return [intact,oneWing,cycle()];
    });
  });
  for(const cycles of results){
    expect(cycles).toEqual([[7,4,6],[5,3,5],[4,2,3]].map(counts=>counts.map(n=>[n,true])));
  }
});


test('Siding Signals shows the acceleration hint for three seconds even after pumping',async({page,hasTouch})=>{
  const game=await playLevel(page,hasTouch,3,1);
  const hint=game.locator('#hint');
  await expect(hint).toHaveText('Tap repeatedly to accelerate');
  await press(game.locator('#pump'),hasTouch);
  await expect(hint).toBeVisible();
  await expectInsideViewport(hint);
  await expect(hint).toBeHidden({timeout:4000});
});


test('White Rail tunnel blocks falling bombs, covered impacts and queued flyovers',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,3,2,async()=>{
    await tunnelArt.decode();
    const jet={x:500,y:52};
    distance=620;speed=12;
    dropBomb(jet);
    const protectedEntrance=bombs.length===0;
    bombs.push({x:630,w:4,lane:1,fall:.91,damagesTrack:true});
    flyovers.push({...jet,speed:100});
    const count=obstacles.length;
    let clear=true;
    for(distance=635;distance<=940;distance++){
      updateFlyovers(.01);
      dropBomb(jet);
      updateBombs(.02);
      if(flyovers.length||bombs.length||puffs.length||obstacles.length!==count)clear=false;
    }
    updateFlyovers(.01);
    const exitCount=flyovers.length;
    dropBomb(jet);
    const resumed=bombs.length===1;
    distance=790;railAction(.01);failLine();beginRun();
    updateFlyovers(.01);dropBomb(jet);
    return [protectedEntrance,clear,exitCount,resumed,inTunnel(),flyovers.length,bombs.length];
  });
  expect(result).toEqual([true,true,0,true,true,0,0]);
});


test('all 17 metal songs play before a repeat across level starts and a reload',async({page,hasTouch})=>{
  test.setTimeout(60000);
  await enterCode(page,hasTouch,'19820424');
  const songs=await page.evaluate(()=>TrentPlaylist.files);
  expect(new Set(songs).size).toBe(17);
  const played=[];
  const player=page.locator('#soundtrack');
  for(let i=0;i<18;i++){
    if(i===8) await enterCode(page,hasTouch,'19820424');
    const song=await player.evaluate(audio=>{
      TrentMusic.startLevel('rail','main',true);
      const source=audio.src;
      TrentMusic.startLevel('rail','main');
      if(source!==audio.src)throw Error('Track changed entering gameplay');
      return source.split('/').pop();
    });
    expect(songs).toContain(song);
    await expect.poll(()=>player.evaluate(a=>a.paused ? 0 : a.currentTime)).toBeGreaterThan(.04);
    played.push(song);
  }
  expect(played.slice(0,17).sort()).toEqual(songs.sort());
  expect(played[17]).not.toBe(played[16]);
  await player.evaluate(a=>{ a.currentTime=12; TrentMusic.startBoss(); });
  await expect(player).toHaveAttribute('src',/metallica-enter-sandman/);
  await expect.poll(()=>player.evaluate(a=>a.currentTime)).toBeGreaterThan(.04);
  await page.evaluate(()=>TrentMusic.endBoss());
  await expect.poll(()=>player.evaluate(a=>a.currentTime)).toBeGreaterThan(11.9);
  expect(await player.evaluate(a=>a.src.split('/').pop())).toBe(played[17]);
});

for(const level of [1,2,3]) test('camp guard drop rates in level '+level,async({page,hasTouch})=>{
  const counts=await playScenario(page,hasTouch,8,level,()=>{
    const totals={};
    for(let i=0;i<1000;i++){
      const loot=guardLoot(i/1000);
      const kind=loot?.weapon || (loot?.stamina?'cookie':loot?'heart':'none');
      totals[kind]=(totals[kind]||0)+1;
    }
    return totals;
  });
  expect(counts).toEqual(level===3
    ? {cookie:125,heart:125,club:80,knuckles:80,chain:40,none:550}
    : {cookie:125,heart:125,club:40,knuckles:40,chain:20,none:650});
});

test('camp guards wield their exact drops and each strike costs one heart',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,3,()=>{
    const random=Math.random;
    const wave=waves[0];
    return [.25,.33,.41,.45,.125,.1].map((roll,i)=>{
      try {
        Math.random=()=>roll;
        spawnFoe(wave,0);
      } finally { Math.random=random; }
      const foe=foes.at(-1);
      const weapon=foe.loot?.weapon || null;
      santa.hp=MAX_HP;
      santa.down=santa.iframe=0;
      foe.x=santa.x+40;foe.y=santa.y;
      foe.state='swing';foe.anim=i%2?'upper':'punch';
      foe.t=hitAt(foe.kind,foe.anim)-.01;
      updateFoe(foe,.02);
      render();
      santa.iframe=0;
      updateFoe(foe,.02);
      const count=picks.length;
      hurtFoe(foe,100);
      const drop=picks[count];
      return [weapon,MAX_HP-santa.hp,foe.loot,drop?.weapon || (drop?.stamina?'cookie':drop?'heart':null)];
    });
  });
  expect(result).toEqual([
    ['club',1,null,'club'],['knuckles',1,null,'knuckles'],['chain',1,null,'chain'],
    [null,1,null,null],[null,1,null,'heart'],[null,1,null,'cookie']
  ]);
});

test('the final camp wave opens the gate and a heavy hit stops at a crate',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,3,()=>{
    const last=waves[waves.length-1];
    spawnFoe(last,0);
    const foe=foes[foes.length-1];
    santa.face=1;
    foe.x=santa.x+38;foe.y=santa.y;
    const crate={type:'crate',x:foe.x+71,y:foe.y,broken:false};
    obstacles.push(crate);
    hurtFoe(foe,3);
    played+=.18;render();
    return [!!gateBreach,foe.knock.impact,foe.x<crate.x,crate.dents];
  });
  expect(result).toEqual([true,true,true,1]);
});

test('bombers shatter a real roof stack without destroying a climbing route',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,10,3,()=>{
    const index=PLATFORMS.findIndex(r=>!r.permanent&&!r.destroyed&&!r.cap);
    placeOn(index);
    const target=PLATFORMS[index];
    bombNext=played;
    updateBombing(.01);
    const chosen=fallingBomb?.roof===target;
    played=fallingBomb.due+.01;
    updateBombing(.01);
    updateBombing(.25);
    render(0);
    const stack=roofBlasts.find(b=>b.bomb)?.chimney;
    return [chosen,target.destroyed,stack?.x>target.x&&stack.x<target.x+target.w,
      PLATFORMS.filter(r=>r.permanent&&r.cap).every(r=>!breakableStack(r)&&!r.destroyed)];
  });
  expect(result).toEqual([true,true,true,true]);
});

for(const level of [1,2,3])test('V-Shot fires two straight piercing paths in flight '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,2,level,()=>{
    enemies=[];shots=[];parcels=[];kills=8;nextWave=time+5;
    player.x=240;player.y=540;
    player.stack=['laser'];player.cool=[2]; // isolate the two new shots
    fell({kind:'wisp',x:player.x,y:player.y,hp:0});
    update(.01);
    const x=player.x+stackShift(1);
    const targets=[-50,-28,0,28,50].map(offset=>({
      kind:'wisp',x:x+offset,base:x+offset,y:player.y-24-Math.abs(offset)*3.1,
      hp:10,side:0,age:0,fire:5
    }));
    targets[2].y-=94;
    enemies=targets.slice();
    for(let i=0;i<8;i++)update(.02);
    render();
    return {stack:player.stack,angles:shots.map(s=>Math.round(Math.atan2(s.vx,-s.vy)*180/Math.PI)),
      damage:targets.map(e=>10-e.hp)};
  });
  expect(result).toEqual({stack:['laser','volley'],angles:[-20,20],damage:[2,2,0,2,2]});
  await expect(page.frameLocator('#game').locator('#weapon')).toContainText('V-SHOT');
});

test('flagship armor sheds in stages and fires follow hull damage',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,2,3,()=>{
    spawnBoss('flagship');
    const e=enemies.at(-1);
    e.x=240;e.y=260;e.age=3;
    return [.2,.2,.34].map(fraction=>{
      harm(e,e.maxHp*fraction,e.x,e.y);
      time+=.16;render();
      return [e.panelsLost,e.panelTime<time,e.hp<e.maxHp*.5];
    });
  });
  expect(result).toEqual([[1,true,false],[2,true,false],[4,true,true]]);
});

test('switch station raid and final collapse use separate one-shot sounds',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,5,3,()=>{
    const sounds=[];
    const original=Front.sound;
    try{
      Front.sound=name=>sounds.push(name);
      run.s.seconds=10.03;render();render();
      run.s.seconds=12;departure=.79;render();render();
      return [sounds.filter(x=>x==='blast').length,sounds.filter(x=>x==='steel-grind').length];
    }finally{Front.sound=original;}
  });
  expect(result).toEqual([1,1]);
});

test('Trent looks back before leaving the beach',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,0,1,()=>{
    player.x=GOAL_X;
    dispatches.forEach(d=>d.taken=true);
    win();
    lookBack=1;render();
    return [state,player.facing,victorySent,worldToX(player.x)>cssW*.6];
  });
  expect(result).toEqual(['lookback',-1,false,true]);
});

test('stable cage triggers one alarm, capped pursuit and automatic Mack defense',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,3,()=>{
    const sounds=[];
    const play=window.TrentSfx.play;
    window.TrentSfx.play=(kind,...args)=>{sounds.push(kind);play(kind,...args);};
    const p=run.player,door=run.mail[0];
    const visit=o=>{p.x=o.x;p.y=o.y;p.shield=100;update(.02);};
    visit(door);
    const locked=!door.taken&&!run.rescue;
    run.mail.slice(1).forEach(visit);
    const ready=run.count===6&&!run.rescue;
    Object.assign(run.pup,{x:door.x+45,y:door.y});
    const g=run.guards[0];
    Object.assign(g,{x:door.x+85,y:door.y});
    visit(door);
    const released=door.taken&&run.rescue.x===door.x&&macButton.disabled;
    const before=run.time;
    if(run.cutTime){
      for(let i=0;i<40;i++)update(.02);
      if(run.time!==before||sounds.includes('stable-alarm'))throw Error('The pursuit started before the chain broke');
      for(let i=0;i<53;i++)update(.02);
    }
    let peak=0,defended=false;
    for(let i=0;i<100;i++){
      if(i===50){run.inSpotlight=false;Object.assign(run.lights[0],{x:p.x,y:p.y});}
      update(.02);
      peak=Math.max(peak,run.guards.filter(a=>a.chase).length);
      if(g.distracted>run.time && g.maul!=null && run.fightMarks.length)defended=true;
    }
    keys.add('d');
    for(let i=0;i<36;i++)update(.02);
    keys.clear();
    const followed=run.rescue.x>door.x;
    visit(depot);
    return {locked,ready,released,capped:run.pursuit.size===5&&peak>0&&peak<=5,defended,followed,escaped:!!run.delivered,
      alarms:sounds.filter(s=>s==='stable-alarm').length};
  });
  expect(result).toEqual({locked:true,ready:true,released:true,capped:true,defended:true,followed:true,escaped:true,alarms:1});
});

// Exercise the new checkpoint boundary inside each running game. Jump to the
// approach so the assertions don't depend on animation speed or quiz loadout.
const extensionChecks = [
  () => {
    player.x=(oldGoal+START_X)/2+2;beachAction(.01);
    const first=beachPost;
    player.x=oldGoal+1;beachAction(.01);
    const post=beachPost;
    lose();beginRun();
    return first.x<post.x && player.x===post.x && GOAL_X>player.x && Field.retriesLeft===2;
  },
  () => {
    const z=run.level.checkpoints.at(-1);
    run.level.markers.forEach((_,i)=>run.collected.add(i));
    run.z=z-.01;run.x=run.target=center(run.index,z);
    step(run,.02,{steer:0,brake:false});
    return run.checkpoint===z && run.course.length>z && retryCheckpoint(run) && run.z===z;
  },
  () => {
    time=finaleAt*.45;update(.01);
    enemies=[];miniQueue=[];minisAlive=0;
    if(intercept)spawnObjectiveWave();
    else {minisAlive++;spawnBoss('boss');}
    time=finaleAt-CROSSING_SECONDS;update(.01);
    spawn();
    const fan=enemies.some(e=>e.crossing);
    gameOver('hull');ui.action.click();
    const restored=intercept?enemies.some(e=>e.objective):minisAlive===1;
    return restored && fan && flightPost.crossing && time>=finaleAt-CROSSING_SECONDS && time<finaleAt && Field.retriesLeft===2;
  },
  () => {
    distance=790;railAction(.01);
    distance=1561;railAction(.01);
    failLine();beginRun();
    return distance===1560 && FINISH>distance && obstacles.some(o=>o.x>distance) && Field.retriesLeft===2;
  },
  () => {
    for(const item of run.mail.slice(Number(stable))){
      run.player.x=item.x;run.player.y=item.y;run.player.shield=5;update(.01);
    }
    mode='lost';ui.start.click();
    return run.count===caches.length-Number(stable) && !blocked(depot.x,depot.y,radius) && Field.retriesLeft===2;
  },
  async () => {
    const s=run.s;
    s.route=s.stage.ends.length-2;s.cleared=s.stage.ends[s.route];s.delay=.001;
    await new Promise(resolve=>setTimeout(resolve,300));
    if(!freightPost||freightPost.route!==s.stage.ends.length-1)return false;
    s.result='lost';begin(s.level,true);
    return run.s.route===s.stage.ends.length-1 && !run.s.result && Field.retriesLeft===2;
  },
  () => {
    guards=[];player.x=annex+76;player.y=0;update(.01);
    player.x+=120;player.dying=.81;update(.01);
    render();
    return shelfPost>=annex && player.x===shelfPost && player.x<routeEnd && Field.retriesLeft===2;
  },
  () => {
    dispatchesFound=dispatchesNeeded;hasCellKey=rudolphFreed=true;
    pickups=pickups.filter(p=>p.kind!=='key'&&p.kind!=='dispatch');
    update(.01);
    const key=pickups.find(p=>p.release);
    if(!key || exitUnlocked() || !scentRoute())return false;
    player.x=key.x;player.y=key.y;collectPickups();
    return exitUnlocked() && !!rallyPoint;
  },
  () => {
    for(const w of waves)if(w.at<.79)Object.assign(w,{spawned:true,sent:w.batches,members:[],pending:[]});
    santa.x=START_X+WALK*.8;update(.01);
    showLose();beginRun();
    return lastMark===.79 && santa.x>START_X+WALK*.78 && waves.some(w=>w.together && w.at<.96) && Field.retriesLeft===2;
  },
  () => {
    spawned=Math.ceil(roundDeck.length*.41);sorted=44;score=200;
    if(loading)cargo=cargo.map(()=>Array(9).fill(PRESENT_TYPES[0]));
    update(0);
    if(!beltPost)return false;
    spawned=roundDeck.findIndex(p=>p.divert!==undefined)+1;
    sorted=76;score=325;
    if(loading)cargo=cargo.map(()=>Array(16).fill(PRESENT_TYPES[0]));
    beltTime=roundDeck[spawned-1].at;
    update(0);
    state='over';beginRun();
    return beltPost.divert && beltTime>0 && Field.retriesLeft===2;
  },
  () => {
    const landing=PLATFORMS.indexOf(bellLanding);
    placeOn(landing);cp=landing;
    mackRoll=()=>1;
    drop('snow');finishFall();render(.01);
    const relay=PLATFORMS.filter(r=>r.role==='relay');
    if(stood!==landing || relay.length<4 || GUARD_X<=bellLanding.x+bellLanding.w)return false;
    // Cross the new span with real jump physics, bypassing the optional swings.
    // Isolate platform reachability from random lantern and snowball impacts.
    tutorialPassed=true;hurt=30;
    held.right=held.down=true;
    for(let i=0;i<1350 && state==='play';i++){
      if(stood===GOAL)return true;
      if(body.ground && stood>=0){
        const roof=PLATFORMS[stood];
        const block=ROOF_BLOCKS.find(b=>b.roof===stood && b.x>body.x && b.x-body.x<35);
        if(block || roof.x+roof.w-body.x<32)requestJump();
      }
      visualTime+=1/60;
      update(1/60);
    }
    return [state,body.x,body.y,stood,PLATFORMS[stood]?.name,PLATFORMS[stood]?.x,fallScene?.reason,PLATFORMS[GOAL].x];
  }
];
test.describe('extension checkpoint',()=>{
  test.describe.configure({mode:'parallel'});
  for(const [chapter,check] of extensionChecks.entries())for(const level of [1,2,3]){
    test(games[chapter][0]+' stage '+level,async({page,hasTouch})=>{
      test.skip(!hasTouch);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      expect(await playScenario(page,true,chapter,level,check)).toBe(true);
      expect(errors).toEqual([]);
    });
  }
});

test('natural chapter ending waits for a decision after the last shot',async({page,hasTouch})=>{
  test.skip(!hasTouch, 'Phone campaign');
  test.setTimeout(85000);
  await page.goto('/');
  await page.waitForSelector('#campaign-start');
  await page.tap('#music');
  await page.evaluate(()=>{
    const chapter=byId('frost');
    active={chapter,levels:TrentLevels.frost,levelIndex:2,score:7};
    finishMission();
  });
  const pop=page.getByRole('dialog',{name:'White Rail'});
  await page.waitForTimeout(36000);
  await expect(pop).toBeHidden();
  await expect(page.locator('#intro-canvas')).toBeVisible();
  await expect(pop).toBeVisible({timeout:30000});
  await page.waitForTimeout(1200);
  await pop.getByRole('button',{name:'Save & start Chapter 3'}).tap();
  await expect(page.locator('#intro-kicker')).toHaveText('Chapter 3');
});

test('cell passage routes, pickups and guard pursuit work on both legs',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,1,()=>{
    const open=(x,y)=>!blockMap.at(x,y)&&!crateAt(x,y);
    const inaccessible=picks.filter(p=>!open(p.x,p.y));
    // Search the walking band with all breakable cover intact.
    const routes=new Map(),queue=[{x:START_X,y:400}];
    const key=p=>p.x+','+p.y;
    routes.set(key(queue[0]),null);
    for(let i=0;i<queue.length;i++){
      const p=queue[i];
      for(const [dx,dy] of [[16,0],[-16,0],[0,16],[0,-16]]){
        const x=p.x+dx,y=p.y+dy,id=x+','+y;
        if(x<START_X||x>GATE_X||y<BAND_TOP+16||y>BAND_BOT-8||routes.has(id)||!open(x,y))continue;
        routes.set(id,p);queue.push({x,y});
      }
    }
    const close=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<22;
    for(const p of picks)if(!queue.some(q=>close(p,q)))throw Error('Unreachable pickup at '+key(p));
    const route=[];
    for(let p=queue.find(q=>close(cellKey,q));p;p=routes.get(key(p)))route.unshift(p);
    function walk(p){
      moveSanta(p.x-santa.x,p.y-santa.y);
      if(Math.hypot(p.x-santa.x,p.y-santa.y)>1)throw Error('Obstruction at '+key(p));
    }
    for(const p of route)walk(p);
    const boss=waves.at(-1);
    Object.assign(boss,{spawned:true,sent:boss.batches,pending:[],members:[]});
    updatePickups();
    const areas=new Set(route.map(p=>blockMap.room(p.x)));
    for(const p of route.reverse()){
      if(p.x<EXIT_X)break;
      walk(p);
    }
    moveSanta(EXIT_X-santa.x,EXIT_Y-santa.y);
    const guard={x:START_X,y:300};
    for(let i=0;i<3500&&!close(guard,santa);i++){
      const point=blockMap.chase(guard,santa),dx=point.x-guard.x,dy=point.y-guard.y;
      const step=Math.min(1,5/Math.hypot(dx,dy));
      guard.x+=dx*step;guard.y+=dy*step;
      if(blockMap.at(guard.x,guard.y))throw Error('Guard walked through cover');
    }
    return {inaccessible,keyTaken,rooms:areas.size,exit:close(santa,{x:EXIT_X,y:EXIT_Y}),caught:close(guard,santa)};
  });
  expect(result).toEqual({inaccessible:[],keyTaken:true,rooms:7,exit:true,caught:true});
});

test('cell block cover stops charges and chains, guards can flank it',async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,8,1,()=>{
    spawnFoe(waves[0],0);
    const guard=foes.at(-1);
    Object.assign(guard,{x:588,y:320,kind:'heavy',state:'go',rushing:.5,line:1,hp:5});
    Object.assign(santa,{x:790,y:320,face:-1,atk:'chain',weapon:{kind:'chain',hits:2}});
    const hp=santa.hp;
    strike();
    const blocked=guard.hp===5;
    for(let i=0;i<10&&guard.rushing>0;i++)updateFoe(guard,.02);
    const stopped=guard.state==='hurt' && guard.x<600 && santa.hp===hp;
    let flanked=false;
    for(let i=0;i<460;i++){
      updateFoe(guard,.02);
      if(blockMap.at(guard.x,guard.y))throw Error('Guard clipped through bunks');
      if(guard.state==='wind'){flanked=true;break;}
    }
    return {blocked,stopped,flanked};
  });
  expect(result).toEqual({blocked:true,stopped:true,flanked:true});
});

test('largest custom layout keeps all four cargo bays clear of Load',async({page,hasTouch})=>{
  test.skip(!hasTouch);
  await page.addInitScript(()=>localStorage.setItem('trent-touch-v1',
    JSON.stringify({size:115,lift:42,inset:24,opacity:85})));
  const game=await playLevel(page,true,9,3);
  for(const [width,height] of [[568,280],[568,320],[844,390]]){
    await page.setViewportSize({width,height});
    const load=game.locator('#wrap-box');
    await expectInsideViewport(load);
    const bays=game.locator('#cargo-bays');
    await expectInsideViewport(bays);
    const a=await bays.boundingBox(),b=await load.boundingBox();
    expect(a.x+a.width<=b.x||a.y+a.height<=b.y).toBe(true);
  }
});
for(const level of [2,3])test('final aircraft fires every second in Chapter 2 level '+level,async({page,hasTouch})=>{
  const game=await playLevel(page,hasTouch,2,level);
  const frames=await game.locator('canvas').evaluate(()=>{
    spawnBoss('flagship');
    const boss=enemies.at(-1);
    boss.y=150;
    player.shield=20;
    const fired=[];
    for(let frame=1;frame<=360;frame++){
      if(frame===121)boss.engines[0]=0;
      if(frame===241)boss.engines[1]=0;
      const before=boss.mode;
      update(1/60);
      if(boss.mode!==before)fired.push(frame);
    }
    return fired;
  });
  expect(frames).toEqual([60,120,180,240,300,360]);
});
for(const level of [1,2,3]) test('rail hazards cost one hit even when overlapping in level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,3,level,()=>{
    const hazards=['gap','engine','shell','patrol','barrier'];
    return hazards.map(kind=>{
      slips=0;
      hitProtection=0;
      state='play';
      const impact={kind,lane:occupiedLane(),x:distance+1,w:2};
      beginSlip(impact);
      const first=slips;
      for(const other of hazards)beginSlip({...impact,kind:other});
      return [first,slips,hitProtection];
    });
  });
  expect(result).toEqual(Array(5).fill([1,1,3]));
});
for(const level of [1,2,3]) test('yard routes and flashlight edges retain their original clearance in level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,level,()=>{
    // Compare against the pre-cache stepping rules, including diagonal corners.
    let seed=31;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const point=()=>({x:random()*world.w,y:random()*world.h});
    for(let i=0;i<450;i++){
      const a=point(),b=point(),r=i%2?GUARD_RADIUS:macRadius;
      const steps=Math.max(1,Math.ceil(distance(a,b)/(8*LEVEL_SCALE)));
      let clear=true;
      for(let j=1;j<=steps;j++){
        const x=a.x+(b.x-a.x)*(j/steps),y=a.y+(b.y-a.y)*(j/steps);
        const hit=x<r||y<r||x>world.w-r||y>world.h-r||
          shelves.some(s=>Math.hypot(x-clamp(x,s.x,s.x+s.w),y-clamp(y,s.y,s.y+s.h))<r);
        if(hit!==blocked(x,y,r))return 'collision grid';
        if(hit){clear=false;break;}
      }
      if(clearPath(a,b,r)!==clear)return 'route';
      const angle=i%3?random()*Math.PI*2:0;
      let reach=0;
      for(let j=1;j<=24;j++){
        const d=sightRange*j/24,x=a.x+Math.cos(angle)*d,y=a.y+Math.sin(angle)*d;
        if(x<0||y<0||x>world.w||y>world.h||shelves.some(s=>x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h))break;
        reach=d;
      }
      if(visionReach(a,angle)!==reach)return 'flashlight';
    }
    return 'match';
  });
  expect(result).toBe('match');
});

for(const level of [1,2,3]) test('yard overlapping alerts cap pursuit at five in level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,level,()=>{
    const p=run.player;
    p.shield=100;
    // Every patrol sees Trent at once, followed by overlapping spotlight waves.
    for(const g of run.guards)Object.assign(g,{x:p.x+90,y:p.y,angle:Math.PI,suspicion:1});
    update(1/60);
    const count=()=>run.guards.filter(g=>g.chase).length;
    const sight=count();
    let peak=0,patrolling=false;
    for(let i=0;i<360;i++){
      if(i%47===0)alertGuards();
      update(1/60);
      peak=Math.max(peak,count());
      if(run.guards.some(g=>!g.chase&&g.moving))patrolling=true;
    }
    return {sight,peak,patrolling};
  });
  expect(result).toEqual({sight:5,peak:5,patrolling:true});
});

for(const level of [1,2,3]) test('yard guard pileup during a mine stun costs one heart in level '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,4,level,()=>{
    const p=run.player;
    p.shield=0;
    run.mines=[{x:p.x,y:p.y,spent:false}];
    const collide=()=>{
      for(const g of run.guards)Object.assign(g,{x:p.x,y:p.y,chase:true,chaseUntil:run.time+5,suspicion:1,distracted:0});
      update(.02);
    };
    collide();
    const first=[p.hull,p.stunnedUntil>run.time,run.guards.length>1];
    for(let i=0;i<149;i++)collide();
    const afterStun=p.hull;
    collide();collide();
    return [first,afterStun,p.hull];
  });
  expect(result).toEqual([[2,true,true],2,1]);
});

for(const [chapter,[name]] of games.entries()) test('pause exits to title from '+name,async({page,hasTouch})=>{
  const game=await playLevel(page,hasTouch,chapter,1);
  const exit=game.getByRole('button',{name:'Exit to title screen'});
  await expect(exit).toHaveCount(0);
  await press(game.locator(chapter===11?'#box-pause':'#pause'),hasTouch);
  await press(exit,hasTouch);
  const dialog=page.getByRole('dialog',{name:'Exit to title screen?'});
  await press(dialog.getByText('Stay in level'),hasTouch);
  await expect(exit).toBeVisible();
  await press(exit,hasTouch);
  await press(dialog.getByRole('button',{name:'Exit to title screen'}),hasTouch);
  if(hasTouch)await page.setViewportSize(upright);
  await expect(page.locator('#campaign-start')).toBeVisible();
  await expect(page.locator('#game')).not.toHaveAttribute('src',/.+/);
  await expect(page.locator('#turn-gate')).toBeHidden();
});

for(const level of [1,2]) test('office key comes off its wall peg in maze '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,7,level,async()=>{
    beginRun();
    enemies=[];
    const boxes=pickups.filter(p=>p.kind==='ammo');
    const total=boxes.reduce((n,p)=>n+p.n,0);
    const tiles=new Set(pickups.map(p=>p.x+','+p.y));
    if(tiles.size!==pickups.length)throw Error('Overlapping pickups');
    const office=roomTiles.get(Math.floor(sealRoom.y)*MAP_W+Math.floor(sealRoom.x));
    await cellKeyImg.decode();
    for(const dispatch of pickups.filter(p=>p.kind==='dispatch')){
      Object.assign(player,{x:dispatch.x,y:dispatch.y});
      collectPickups();update(0);
    }
    const view=()=>{
      Object.assign(player,roomPoint(office,1.6));
      aim(office.dx,office.dy);
      toastT=0;toastEl.hidden=true;
      render();
    };
    view();
    const hanging=!!keyPanels[1]&&!exitUnlocked();
    Object.assign(player,sealRoom);
    collectPickups();view();
    return {count:boxes.length,total,hanging,empty:!!keyPanels[0]&&exitUnlocked()};
  });
  expect(result).toMatchObject({hanging:true,empty:true});
  if(level===1)expect(result).toMatchObject({count:20,total:46});
});

for(const level of [1,2,3]) test('automatic bayonet on forward contact in maze '+level,async({page,hasTouch})=>{
  const result=await playScenario(page,hasTouch,7,level,()=>{
    beginRun();
    const guard=enemies[0];
    const reset=(hp,rounds,gap)=>{
      resetPlayer();
      enemies=[guard];
      ammo=rounds;thrust=0;cool=0;
      Object.assign(guard,{kind:hp===2?2:0,office:null,hp,alive:true,stun:.5,
        x:player.x+gap*player.dirX,y:player.y+gap*player.dirY});
    };
    reset(1,0,.42);
    update(.02);
    const idle=guard.alive;
    pad.forward=true;
    update(.02);
    const empty=!guard.alive&&ammo===1&&thrust>0;
    reset(2,6,.49);
    pad.fire=true;
    update(.02);
    const first=guard.hp===1&&ammo===6&&!flash;
    for(let i=0;i<18;i++)update(.02);
    const repeat=!guard.alive&&ammo===7;
    pad.fire=false;
    reset(1,0,-.3);
    update(.02);
    const behind=guard.alive;
    reset(1,0,.42);
    guard.office={lift:0};
    const locked=!pressBayonet(.05);
    reset(1,0,.9);
    update(.02);
    const distant=guard.alive;
    pad.forward=false;
    return {idle,empty,first,repeat,behind,locked,distant};
  });
  expect(result).toEqual({idle:true,empty:true,first:true,repeat:true,behind:true,locked:true,distant:true});
});

test('camp double boss entrance pauses combat then restores Santa with two limited helpers',async({page,hasTouch})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await playScenario(page,hasTouch,8,3,()=>{
    beginRun();
    for(const wave of waves.slice(0,-1)){
      wave.spawned=true;wave.sent=wave.batches;
    }
    santa.x=START_X+WALK*.98;
    cam=WORLD_R-VIEW_W;
    santa.iframe=30;
    window.snapshot=()=>({state,played,x:santa.x,attack:santa.atk,
      party:allies.length,hp:waves.at(-1).members.map(e=>e.hp),
      helped:waves.at(-1).members.map(e=>!!e.distractedUntil)});
  });
  const game=page.frameLocator('#game');
  const snapshot=()=>game.locator('body').evaluate(()=>window.snapshot());
  const video=game.locator('#rescue video');
  await expect(video).toBeVisible();
  await expect(game.locator('.field-retries')).toBeHidden();
  const entry=await snapshot();
  expect(entry.hp).toEqual([20,24]);
  await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(.4);
  expect(await snapshot()).toEqual(entry);
  if(hasTouch)await game.locator('#rescue button').tap();
  await expect(video).toBeHidden({timeout:11000});
  expect((await snapshot()).party).toBe(2);
  await expect.poll(async()=> (await snapshot()).helped,{timeout:9000}).toEqual([true,true]);
  expect((await snapshot()).hp).toEqual([19,23]);
  await expect(game.locator('#boss-health div')).toHaveText(['Warden 19/20','Enforcer 23/24']);
  await expectInsideViewport(game.locator('#boss-health'));
  await expect(page.locator('#mission-menu')).toBeVisible();
  await press(game.locator('#punch'),hasTouch);
  expect((await snapshot()).attack).toBe('punch');
  expect(errors).toEqual([]);
});
