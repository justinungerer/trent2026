'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const path = require('node:path');

const game = fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8');
function loadFunctions(first, next, context) {
  vm.runInNewContext(game.slice(game.indexOf('  function ' + first), game.indexOf('  function ' + next)), context);
}

test('holding camp blocks use the guard type odds and let weapon damage through', () => {
  let roll;
  const context = {
    Math: { abs: Math.abs, max: Math.max, random: () => roll },
    blockMap: null,
    KIND: { light: {}, warden: { boss: 'Key Warden' } },
    CLIP: { santa: { punch: { reach: 92, dmg: 1 }, club: { reach: 115, dmg: 3 }, knuckles: { reach: 92, dmg: 1 }, chain: { reach: 230, dmg: 2 } } },
    sfx() {},
    say() {},
    hurtFoe(guard, damage) { guard.hp -= damage; }
  };
  loadFunctions('strike()', 'hurtSanta(', context);
  for (const [kind, threshold] of [['light', .15], ['warden', .30]]) {
    for (const [attack, damage, chance, blocked] of [
      ['punch', 0, threshold - .001, true], ['punch', 1, threshold, false],
      ['club', 3, 0, true], ['knuckles', 1, 0, true], ['chain', 2, 0, true]
    ]) {
      roll = chance;
      const guard = { x: attack === 'chain' ? 229 : 20, y: 0, hp: 6, state: 'go', kind, cool: 0 };
      const weapon = attack === 'punch' ? null : { kind: attack, hits: 2 };
      context.santa = { x: 0, y: 0, face: 1, atk: attack, weapon };
      context.foes = [guard];
      context.strike();
      assert.equal(guard.hp, 6 - damage);
      assert.equal(guard.state === 'block', blocked);
      if (weapon) assert.equal(weapon.hits, 1);
    }
  }
});

test('overlapping searchlights shoot once per continuous level 3 exposure', () => {
  const towers = [0, 1].map(() => ({ aimX: 0, aimY: 0, destX: 0, destY: 0, wander: 99, bolts: [] }));
  const shots = [];
  const context = {
    towers, Math, gateFight: false, santa: { x: 0, down: 0 }, LIGHT_REARM_TIME: .18, outsideSearchlights: .18,
    towerSees(tower) { return Math.abs(context.santa.x - tower.aimX) < 86; },
    fireTower(tower) { shots.push(tower); }
  };
  loadFunctions('updateTowers(dt)', 'drawSearchlights()', context);
  for (let frame = 0; frame < 30; frame++) context.updateTowers(.1);
  assert.equal(shots.length, 1);
  context.santa.x = 100;
  context.updateTowers(.08);
  context.santa.x = 0;
  context.updateTowers(.1);
  assert.equal(shots.length, 1);
  context.santa.x = 100;
  context.updateTowers(.2);
  context.santa.x = 0;
  context.updateTowers(.1);
  assert.equal(shots.length, 2);
});
