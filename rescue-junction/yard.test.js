'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createYard } = require('./yard.js');

const step = 1 / 120;

function until(yard, predicate, direction = 0) {
  for (let frame = 0; frame < 900; frame++) {
    if (predicate()) return;
    yard.tick(step, direction);
  }
  assert.fail(yard.state.message);
}

function walkTo(yard, x) {
  const direction = Math.sign(x - yard.state.player.x);
  until(yard, () => Math.abs(yard.state.player.x - x) < 1.2, direction);
  until(yard, () => yard.state.player.grounded);
}

function climbToLever(yard, crateX, leverX) {
  walkTo(yard, crateX);
  assert.equal(yard.jump(), true);
  until(yard, () => yard.state.player.grounded);
  assert.equal(yard.state.player.y, 129);
  assert.equal(yard.jump(), true);
  walkTo(yard, leverX);
  assert.equal(yard.state.player.y, 102);
}

test('the rescue requires Trent to park the freight and throw both levers in person', () => {
  const yard = createYard();
  const { state } = yard;
  assert.equal(yard.interact(), null);
  assert.equal(state.entry, 'main');

  walkTo(yard, 93);
  assert.equal(yard.interact(), null);
  assert.equal(state.freight.motion, 'waiting');

  walkTo(yard, 254);
  assert.equal(yard.nearby(), null, 'standing under the lever is out of reach');
  assert.equal(yard.interact(), null);
  assert.equal(state.entry, 'main');

  climbToLever(yard, 208, 254);
  assert.equal(yard.nearby(), 'entry');
  assert.equal(yard.interact(), 'lever');
  assert.equal(state.entry, 'siding');

  walkTo(yard, 93);
  assert.equal(yard.interact(), 'rail');
  assert.equal(yard.locked('entry'), true);
  until(yard, () => state.rescue.motion === 'waiting');
  assert.equal(state.freight.motion, 'parked');
  assert.equal(yard.locked('entry'), false);
  assert.equal(yard.interact(), null, 'rescue cannot follow freight into siding');

  climbToLever(yard, 208, 254);
  assert.equal(yard.interact(), 'lever');
  assert.equal(state.entry, 'main');

  walkTo(yard, 93);
  assert.equal(yard.interact(), null, 'rescue cannot depart with Exit on Through');

  climbToLever(yard, 435, 481);
  assert.equal(yard.interact(), 'lever');
  assert.equal(state.exit, 'depot');
  assert.equal(state.rescue.motion, 'waiting', 'throwing the exit lever does not release the train');

  walkTo(yard, 93);
  assert.equal(yard.interact(), 'rail');
  assert.equal(yard.locked('exit'), true);
  assert.equal(state.won, false);
  until(yard, () => state.won);
  assert.equal(state.rescue.route, 'depot');
  assert.equal(state.rescue.motion, 'arrived');
  assert.equal(state.freight.motion, 'parked');
});
