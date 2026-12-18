'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createYard } = require('./yard.js');

const step = 1 / 120;

function until(yard, predicate, direction = 0) {
  for (let frame = 0; frame < 1400; frame++) {
    if (predicate()) return;
    yard.tick(step, direction);
  }
  assert.fail(yard.state.message);
}

function grounded(yard) {
  until(yard, () => yard.state.player.grounded);
}

function walkTo(yard, x) {
  const direction = Math.sign(x - yard.state.player.x);
  until(yard, () => Math.abs(yard.state.player.x - x) < 1.2, direction);
  grounded(yard);
}

function jump(yard, x) {
  assert.equal(yard.jump(), true);
  if (x === undefined) grounded(yard);
  else walkTo(yard, x);
}

function standAt(yard, key) {
  const { x, y } = yard.layout.controls[key];
  if (key === 'entry' || key === 'exit' || key === 'bridge') {
    walkTo(yard, { entry: 208, exit: 435, bridge: 341 }[key]);
    jump(yard);
    assert.equal(yard.state.player.y, 129);
    jump(yard, x);
    if (key === 'bridge') jump(yard);
  } else {
    walkTo(yard, x);
    if (y === 129) jump(yard);
  }
  assert.equal(yard.nearby(), key);
}

function operate(yard, key, expected) {
  standAt(yard, key);
  assert.equal(yard.interact(), expected, yard.state.message);
}

function play(level, steps, beforeStep) {
  const yard = createYard(level);
  for (const key of steps) {
    beforeStep?.(yard, key);
    const move = yard.state.completed;
    const leg = yard.layout.plan[move];
    const signal = !yard.layout.controls[key].positions;
    standAt(yard, key);
    if (signal) until(yard, () => yard.state.trains[leg.train].motion === 'waiting');
    assert.equal(yard.interact(), signal ? 'rail' : 'lever', yard.state.message);
    if (signal) {
      const train = yard.state.trains[leg.train];
      assert.equal(yard.signalGreen(key), true);
      for (const required of Object.keys(leg.switches)) assert.equal(yard.locked(required), true);
      until(yard, () => yard.state.completed === move + 1);
      assert.notEqual(train.motion, 'moving');
    }
  }
  assert.ok(yard.state.won);
  assert.deepEqual(yard.state.trains.rescue.track.points.at(-1), [593, 176]);
  return yard;
}

test('yard one adds a through movement, siding departure and local depot signal', () => {
  const yard = createYard();
  assert.equal(yard.interact(), null);
  operate(yard, 'south', null);
  assert.match(yard.state.message, /next train uses Signal A/);
  walkTo(yard, 254);
  assert.equal(yard.nearby(), null, 'the ground below Entry cannot reach its lever');
  operate(yard, 'signal', null);
  assert.match(yard.state.message, /Entry to Siding/);

  const moves = ['entry', 'signal', 'entry', 'south', 'sidingExit', 'sidingSignal',
    'exit', 'signal', 'depotPoints', 'depotSignal'];
  const finished = play(0, moves);
  assert.equal(moves.length, 10);
  assert.equal(finished.state.completed, 5);
  assert.deepEqual(finished.state.trains.freight.track.points.at(-1), [625, 252]);
});

test('yard two routes the pilot into the spur and rethrows the depot points for Buddy', () => {
  const moves = ['entry', 'signal', 'entry', 'exit', 'south', 'exit', 'south',
    'depotPoints', 'depotSignal', 'sidingExit', 'sidingSignal', 'signal', 'depotPoints', 'depotSignal'];
  const yard = play(1, moves);
  assert.equal(moves.length, 14);
  assert.equal(yard.state.completed, 7);
  assert.deepEqual(yard.state.trains.pilot.track.points.at(-1), [622, 218]);
  assert.equal(yard.state.trains.supply.motion, 'departed');
});

test('yard three requires both bridge operators, a locked span and eight successful movements', () => {
  const early = createYard(2);
  operate(early, 'bridge', null);
  assert.match(early.state.message, /stop at Signal D/);

  const moves = ['entry', 'exit', 'south', 'entry', 'signal', 'entry', 'exit', 'south',
    'latch', 'depotSignal', 'sidingExit', 'sidingSignal', 'exit', 'south', 'exit', 'signal',
    'latch', 'bridge', 'latch', 'depotSignal'];
  const yard = play(2, moves, (yard, key) => {
    if (yard.state.completed !== 7 || key !== 'latch') return;
    if (yard.state.latch === 'locked') {
      operate(yard, 'bridge', null);
      assert.match(yard.state.message, /Open the latch/);
    } else {
      operate(yard, 'depotSignal', null);
      assert.match(yard.state.message, /Latch to Locked/);
    }
  });
  assert.equal(moves.length, 20);
  assert.equal(yard.state.completed, 8);
  assert.equal(yard.state.latch, 'locked');
  assert.equal(yard.state.trains.mail.motion, 'departed');
});
