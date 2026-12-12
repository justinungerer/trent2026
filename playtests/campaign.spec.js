'use strict';

const { test, expect } = require('@playwright/test');

const games = [
  ['prologue', '#stick', 'ArrowRight'],
  ['blackout-run', '#steer-left', 'ArrowLeft'],
  ['frosted-skies', 'canvas', 'ArrowRight'],
  ['white-rail', '#pump', 'Space'],
  ['chapter-2', '#pad', 'ArrowRight'],
  ['switch-tower', '#lever-0', '1'],
  ['shelf-escape', '#jump', 'ArrowRight'],
  ['listening-wire', '#map', 'ArrowUp'],
  ['holding-camp', '#move-pad', 'ArrowRight'],
  ['wrapping-line', '#mark-up', 'ArrowUp'],
  ['chimney-road', '#jump', 'ArrowRight'],
  ['final-fight', '#box-left']
];

const upright = { width: 390, height: 844 };
const sideways = { width: 844, height: 390 };

async function press(locator, touch) {
  if (touch) await locator.tap();
  else await locator.click();
}

async function enterCode(page, touch, code) {
  await page.goto('/');
  await page.locator('#pin').fill(code);
  await press(page.locator('#campaign-start'), touch);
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
    await press(page.locator('#intro-skip'), touch);
  }
  const game = page.frameLocator('#game');
  const start = game.locator(boss ? '#box-start' : '#start, #action');
  await press(start, touch);
  if (touch && chapter !== 1 && chapter !== 2) {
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
  await expect(page.locator('#intro-skip')).toBeHidden();
  const game = page.frameLocator('#game');
  await expect(game.locator('#start')).toBeVisible({ timeout: 35000 });
  await expect(page.locator('#game')).toHaveAttribute('src', /bonus=3/);
  await press(game.locator('#start'), hasTouch);
  if (hasTouch) await page.setViewportSize(sideways);
  await expect(game.locator('#start')).toBeHidden();
  const lever = game.locator('#lever-0');
  const initial = await lever.getAttribute('aria-pressed');
  await press(lever, hasTouch);
  await expect(lever).not.toHaveAttribute('aria-pressed', initial);
  await press(game.locator('#pause'), hasTouch);
  await press(game.locator('#restart'), hasTouch);
  await expect(game.locator('#pause-sheet')).toBeHidden();
  await expect(game.locator('#misses')).toHaveText('0 / 4 · 0');
  await press(game.locator('#pause'), hasTouch);
  await press(game.getByText('Restart Minigame').first(), hasTouch);
  if (hasTouch) await page.setViewportSize(upright);
  await press(page.locator('#intro-skip'), hasTouch);
  await expect(game.locator('#start')).toBeVisible();
  await enterCode(page, hasTouch, 'rail');
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('trent-campaign-pin'))).toBe('SWITCH');
});

test('opening, credits, music toggle and ending', async ({ page, hasTouch }) => {
  await page.goto('/');
  await press(page.locator('#campaign-start'), hasTouch);
  await expect.poll(() => page.locator('.opening-film video').evaluate(video => video.currentTime)).toBeGreaterThan(.1);
  await press(page.locator('.opening-film button'), hasTouch);
  const track = page.locator('#soundtrack');
  await expect.poll(() => track.evaluate(audio => audio.currentTime)).toBeGreaterThan(.1);
  await press(page.locator('#music'), hasTouch);
  await expect(track).toHaveJSProperty('paused', true);
  const position = await track.evaluate(audio => audio.currentTime);
  await press(page.locator('#music'), hasTouch);
  await expect.poll(() => track.evaluate(audio => audio.currentTime)).toBeGreaterThan(position);
  await press(page.locator('#logo-begin'), hasTouch);
  await press(page.locator('.opening-film button'), hasTouch);
  await expect(page.locator('#intro-kicker')).toHaveText('Prologue');
  await press(page.locator('#intro-skip'), hasTouch);
  await expect(page.locator('#intro-kicker')).toContainText('Level 1');
  await enterCode(page, hasTouch, '19820424');
  await press(page.getByText('Ending video'), hasTouch);
  await press(page.locator('#ending-play'), hasTouch);
  await expect.poll(() => page.locator('#ending-video').evaluate(video => video.currentTime)).toBeGreaterThan(.1);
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
  await press(page.locator('#ending-skip'), hasTouch);
  await expect(page.locator('#ending-copy')).toContainText('HOME2026');
  await press(page.locator('#ending-home'), hasTouch);
  await expect(page.locator('#campaign-start')).toBeVisible();
});

test('a failed ending stays recoverable', async ({ page, hasTouch }) => {
  await page.route('**/ending.mp4*', route => route.abort());
  await enterCode(page, hasTouch, '19820424');
  await press(page.getByText('Ending video'), hasTouch);
  await press(page.locator('#ending-play'), hasTouch);
  await expect(page.locator('#ending-copy')).toContainText('did not start');
  await expect(page.locator('#ending-home')).toBeHidden();
  await press(page.locator('#ending-skip'), hasTouch);
  await expect(page.locator('#ending-copy')).toContainText('HOME2026');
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
      const resume = game.locator(boss ? '#box-start' : '#resume, #action, #panel #start');
      const action = game.locator(control);
      const before = await action.getAttribute('aria-pressed');
      if (hasTouch || !key) {
        const size = await action.boundingBox();
        if (hasTouch) await action.tap({ position: { x: size.width * .75, y: size.height / 2 } });
        else await action.click();
        if (name === 'listening-wire') await press(game.locator('#close-map'), hasTouch);
      } else {
        await page.keyboard.down(key);
      }
      const sample = await sampleFrames(game);
      if (!hasTouch && key) await page.keyboard.up(key);
      console.log(`${info.project.name} ${name} ${level} frame ms median/max: ${sample.median}/${sample.max}`);
      if (name === 'switch-tower') await expect(action).not.toHaveAttribute('aria-pressed', before);
      await press(pause, hasTouch);
      await expect(resume).toBeVisible();
      await press(resume, hasTouch);
      await expect(resume).toBeHidden();
      await press(page.locator('#mission-menu'), hasTouch);
      if (hasTouch) await page.setViewportSize(upright);
      await expect(page.locator('#test-mode')).toBeVisible();
      await expect(page.locator('#mission')).toBeHidden();
      expect(errors).toEqual([]);
    });
  }
}
