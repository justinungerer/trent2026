'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { webkit } = require('playwright');

const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.route('http://localhost/**', route => {
      const pathname = new URL(route.request().url()).pathname;
      const file = path.join(root, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
      if (/\.(mp3|mp4|wav)$/.test(pathname)) return route.fulfill({ status: 204 });
      return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
    });
    await page.goto('http://localhost/');
    const start = page.locator('#campaign-start');
    const password = page.locator('#pin');
    for(const [width,height] of [[320,568],[390,844],[768,1024]]){
      await page.setViewportSize({width,height});
      const grid=page.locator('.start-home > .home-actions button');
      assert.deepEqual(await grid.allInnerTexts(),['New Game','Continue Game','Headquarters','Password']);
      const [a,b,c,d]=await grid.evaluateAll(buttons=>buttons.map(b=>b.getBoundingClientRect().toJSON()));
      assert.ok(a.y===b.y && c.y===d.y && a.x===c.x && b.x===d.x);
      assert.ok(a.right<b.x && a.bottom<c.y && a.y>height*.7 && d.bottom<=height);
    }
    assert.ok(await page.locator('#continue-open').isDisabled());
    assert.ok(await password.isHidden());
    await page.tap('#password-open');
    await page.tap('#pin-submit');
    assert.equal(await password.getAttribute('aria-invalid'),'true');
    await page.tap('#pin-cancel');
    assert.ok(await password.isHidden());
    await page.tap('#password-open');
    await password.fill('NIGHT');
    await password.press('Enter');
    await page.getByRole('heading', { name: 'Chapter menu' }).waitFor();
    await page.evaluate(() => showStart());
    await start.tap();
    assert.match(await page.locator('.opening-film video').getAttribute('src'), /cast\.mp4/);
    console.log('PASS: start screen order, password cancellation, password submission, and new game.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
