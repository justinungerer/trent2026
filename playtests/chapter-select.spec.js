'use strict';

const { test, expect } = require('@playwright/test');

async function enterCode(page, code) {
  await page.goto('/');
  await page.click('#password-open');
  await page.locator('#pin').fill(code);
  await page.locator('#pin-submit').click();
}

async function startChimney(page) {
  await enterCode(page, '19820424');
  await page.locator('#test-mode').click();
  const row = page.locator('.chapter-menu-row').nth(10);
  await row.locator('.chapter-minigame').click();
  await page.locator('#intro-skip').click();
  const game = page.frameLocator('#game');
  await game.locator('#start').click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(game.locator('#start-sheet')).toBeHidden();
  return game;
}

test('test-mode chapter select sits under the pause menu and follows the password', async ({ page }) => {
  const game = await startChimney(page);
  const select = page.locator('#mission-level');
  await expect(select).toBeHidden();

  await game.locator('#pause').click();
  await expect(game.locator('#pause-sheet')).toBeVisible();
  const pausedSelect = game.locator('#mission-level');
  await expect(pausedSelect).toBeVisible();
  const placed = await page.evaluate(() => {
    const card = document.getElementById('game').contentDocument.querySelector('#pause-sheet .card');
    const chapterSelect = card.querySelector('#mission-level');
    const box = chapterSelect.getBoundingClientRect();
    const buttons = [...card.querySelectorAll('button')].map(button => button.getBoundingClientRect().bottom);
    return {
      values: [...chapterSelect.options].map(option => option.value),
      last: card.lastElementChild === chapterSelect,
      belowButtons: box.top >= Math.max.apply(null, buttons) - 1,
      top: box.top
    };
  });
  expect(placed.values).toEqual([
    'chapter-menu', 'prologue', 'night', 'frost', 'rail', 'yard', 'tower', 'shelf', 'wire', 'camp', 'wrap', 'chimney'
  ]);
  expect(placed.last).toBe(true);
  expect(placed.belowButtons).toBe(true);
  expect(placed.top).toBeGreaterThan(80);

  await pausedSelect.selectOption('night');
  await expect(page.getByRole('dialog', { name: 'Leave this level?' })).toBeVisible();
  await page.getByRole('button', { name: 'Stay in level' }).click();
  await expect(pausedSelect).toHaveValue('chimney');
  await expect(game.locator('#pause-sheet')).toBeVisible();
  await pausedSelect.selectOption('night');
  await page.getByRole('button', { name: 'Leave level', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#intro-kicker')).toContainText('Chapter 1');
});

test('a chapter password cannot open later chapters', async ({ page }) => {
  await enterCode(page, 'rail');
  const testMode = page.locator('#test-mode');
  await expect(testMode).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: /Locked/ })).toHaveCount(7);
  await expect(page.getByRole('button', { name: /Chapter 4/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Chapter 10/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Continue at Chapter 3/ })).toBeEnabled();
  await expect(page.locator('#mission-level')).toBeHidden();

  await testMode.click();
  await expect(testMode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.chapter-menu-row')).toHaveCount(4);
  await expect(page.getByRole('button', { name: /Chapter (4|10)/ })).toHaveCount(0);
});

test('blackout pause keeps the chapter select under the pause panel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterCode(page, '19820424');
  await page.locator('#test-mode').click();
  const row = page.locator('.chapter-menu-row').nth(1);
  await row.locator('.chapter-minigame').click();
  await page.locator('#intro-skip').click();
  const game = page.frameLocator('#game');
  await game.locator('#start').click();
  await expect(game.locator('#start-sheet')).toBeHidden();
  await expect(page.locator('#mission-level')).toBeHidden();
  await game.locator('#pause').click();
  await expect(game.locator('#paused')).toBeVisible();
  const pausedSelect = game.locator('#mission-level');
  await expect(pausedSelect).toBeVisible();
  const placed = await page.evaluate(() => {
    const panel = document.getElementById('game').contentDocument.querySelector('#paused .panel');
    const chapterSelect = panel.querySelector('#mission-level');
    const box = chapterSelect.getBoundingClientRect();
    const buttons = [...panel.querySelectorAll('button')].map(button => button.getBoundingClientRect().bottom);
    return {
      last: panel.lastElementChild === chapterSelect,
      belowButtons: box.top >= Math.max.apply(null, buttons) - 1,
      options: [...chapterSelect.options].map(option => option.value)
    };
  });
  expect(placed.last).toBe(true);
  expect(placed.belowButtons).toBe(true);
  expect(placed.options).toEqual([
    'chapter-menu', 'prologue', 'night', 'frost', 'rail', 'yard', 'tower', 'shelf', 'wire', 'camp', 'wrap', 'chimney'
  ]);
});

test('a shared pause card keeps the chapter select under its buttons', async ({ page }) => {
  await enterCode(page, '19820424');
  await page.locator('#test-mode').click();
  await page.locator('.chapter-menu-row').nth(4).locator('.chapter-minigame').click();
  await page.locator('#intro-skip').click();
  const game = page.frameLocator('#game');
  await game.locator('#start').click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(game.locator('#panel')).toBeHidden();
  await expect(page.locator('#mission-level')).toBeHidden();
  await game.locator('#pause').click();
  await expect(game.locator('#mission-level')).toBeVisible();
  const placed = await page.evaluate(() => {
    const card = document.getElementById('game').contentDocument.querySelector('#panel .card');
    const chapterSelect = card.querySelector('#mission-level');
    const box = chapterSelect.getBoundingClientRect();
    const buttons = [...card.querySelectorAll('button')].map(button => button.getBoundingClientRect().bottom);
    return card.lastElementChild === chapterSelect && box.top >= Math.max.apply(null, buttons) - 1;
  });
  expect(placed).toBe(true);
});
