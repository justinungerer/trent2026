'use strict';

const { test, expect } = require('@playwright/test');

async function enterCode(page, code) {
  await page.goto('/');
  await page.locator('#pin').fill(code);
  await page.locator('#campaign-start').click();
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
    'prologue', 'night', 'frost', 'rail', 'yard', 'tower', 'shelf', 'wire', 'camp', 'wrap', 'chimney'
  ]);
  expect(placed.last).toBe(true);
  expect(placed.belowButtons).toBe(true);
  expect(placed.top).toBeGreaterThan(80);

  page.once('dialog', dialog => dialog.dismiss());
  await pausedSelect.selectOption('night');
  await expect(pausedSelect).toHaveValue('chimney');
  await expect(game.locator('#pause-sheet')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.evaluate(() => {
    const chapterSelect = document.getElementById('game').contentDocument.getElementById('mission-level');
    chapterSelect.value = 'night';
    chapterSelect.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#intro-kicker')).toContainText('Chapter 1');
});

test('a chapter password cannot open later chapters', async ({ page }) => {
  await enterCode(page, 'rail');
  await expect(page.locator('#test-mode')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Locked/ })).toHaveCount(7);
  await expect(page.getByRole('button', { name: /Chapter 4/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Chapter 10/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Continue at Chapter 3/ })).toBeEnabled();
  await expect(page.locator('#mission-level')).toBeHidden();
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
      count: chapterSelect.options.length
    };
  });
  expect(placed.last).toBe(true);
  expect(placed.belowButtons).toBe(true);
  expect(placed.count).toBe(11);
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
