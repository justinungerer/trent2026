'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const game = fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8');

function loadBelt(stage) {
  const nodes = new Map();
  function node(id) {
    if (!nodes.has(id)) {
      const listeners = new Map();
      nodes.set(id, {
        textContent: id === 'damage-warning' ? 'Damaged package got by! -2' : '',
        classList: { toggle() {}, remove() {} },
        setAttribute() {},
        getContext: () => ({}),
        getBoundingClientRect: () => ({ width: 844, height: 390 }),
        querySelectorAll: () => ['bay-1', 'bay-2', 'bay-3', 'bay-4'].map(node),
        querySelector: (selector) => node(id + ' ' + selector),
        addEventListener: (event, callback) => listeners.set(event, callback),
        click: () => listeners.get('click')()
      });
    }
    return nodes.get(id);
  }
  const window = {
    matchMedia: () => ({ matches: true }),
    addEventListener() {},
    dispatchEvent() {},
    TrentOrientation: { blocked: () => false, subscribe() {} },
    TrentGameOver: () => 'The line fell silent.'
  };
  window.parent = window;
  vm.runInNewContext(game.replace(/\}\)\(\);\s*$/, `
    window.inspectBelt = {
      deck: () => roundDeck,
      snapshot: () => ({score, sorted, state, lives, bowsLeft}),
      place(type, offset) {
        const box = {type, x: TARGET + offset, y: markY, speed: SPEED};
        parcels = [box];
        return box;
      },
      step(dt) {
        update(dt);
        renderHud();
      },
      finish(points) {
        score = points;
        spawned = roundDeck.length;
        beltTime = deadline;
        update(0);
      },
      types: PRESENT_TYPES
    };
  })();`), {
    window, document: { getElementById: node, addEventListener() {} },
    location: { search: '?stage=' + stage }, URLSearchParams, performance,
    Image: class {}, CustomEvent: class {}, requestAnimationFrame() {}
  });
  node('start').click();
  return { ...window.inspectBelt, node };
}

test('sorting converts a quarter of intact crates and preserves the point distribution', () => {
  const belt = loadBelt('sort-the-first-crates');
  const crates = Array.from(belt.deck(), entry => entry.type);
  const changed = crates.filter(type => type.damaged && type.points > 0);
  assert.equal(changed.length, 23);
  assert.equal(crates.filter(type => type.damaged).length, 53);
  assert.deepEqual([1, 3, 5].map(points => crates.filter(type => type.points === points).length), [40, 30, 20]);
  assert.deepEqual(crates.slice(0, 4).map(type => type.id), ['plain', 'ribbon', 'torn', 'gilt']);

  belt.place(changed[0], 0);
  belt.node('reject-box').click();
  assert.equal(belt.snapshot().sorted, 1);
  assert.equal(belt.snapshot().lives, 3);

  belt.place(changed[1], 0);
  belt.node('wrap-box').click();
  assert.equal(belt.snapshot().sorted, 1);
  assert.equal(belt.snapshot().lives, 2);
});

test('packing lets players discard damaged packages and charges each missed one once', () => {
  const belt = loadBelt('packing-line');
  assert.equal(belt.node('reject-box').textContent, 'Discard');
  const good = belt.place(belt.types[2], 0);
  belt.node('reject-box').click();
  assert.equal(good.judged, undefined);
  belt.node('wrap-box').click();
  assert.equal(belt.snapshot().score, 6);

  const bows = belt.snapshot().bowsLeft;
  belt.place(belt.types[3], 0);
  belt.node('reject-box').click();
  belt.step(0.05);
  assert.equal(belt.snapshot().bowsLeft, bows);
  assert.equal(belt.snapshot().score, 6);

  belt.place(belt.types[4], -90);
  belt.step(0.05);
  assert.equal(belt.snapshot().score, 4);
  assert.equal(belt.snapshot().lives, 7);
  assert.equal(belt.node('damage-warning').hidden, false);
  for (let frame = 0; frame < 30; frame++) belt.step(0.05);
  assert.equal(belt.snapshot().score, 4);
  assert.equal(belt.node('damage-warning').hidden, true);

  belt.place(belt.types[3], 0);
  belt.node('wrap-box').click();
  belt.step(0.05);
  assert.equal(belt.snapshot().score, 2);
  assert.equal(belt.snapshot().lives, 6);
});

test('packing ends at its 250-point goal and loading still lets damaged packages pass', () => {
  for (const [points, result] of [[249, 'over'], [250, 'win']]) {
    const belt = loadBelt('packing-line');
    belt.step(0);
    assert.equal(belt.node('run').textContent, '0 / 250');
    belt.finish(points);
    assert.equal(belt.snapshot().state, result);
  }
  const loading = loadBelt('load-the-sleigh');
  assert.equal(loading.node('reject-box').hidden, true);
  loading.place(loading.types[4], -90);
  loading.step(0.05);
  assert.equal(loading.snapshot().score, 0);
  assert.equal(loading.node('damage-warning').hidden, true);
});

test('full bay blocks every Load attempt until another bay is selected', () => {
  const belt = loadBelt('load-the-sleigh');
  const load = belt.node('wrap-box');
  for (let i = 0; i < 20; i++) {
    belt.place(belt.types[0], 0);
    load.click();
  }
  const bows = belt.snapshot().bowsLeft;
  for (const [type, offset] of [[0, 200], [4, 0], [0, 0]]) {
    const box = belt.place(belt.types[type], offset);
    load.click();
    assert.match(belt.node('belt-message').textContent, /BAY 1 IS FULL/);
    assert.equal(box.judged, undefined);
    assert.equal(belt.snapshot().bowsLeft, bows);
  }
  belt.node('bay-2').click();
  load.click();
  belt.step(0);
  assert.doesNotMatch(belt.node('belt-message').textContent, /IS FULL/);
  assert.equal(belt.snapshot().bowsLeft, bows - 1);
});
