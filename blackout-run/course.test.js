'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

test('rifle reports get louder as the skier approaches and stay below the old peak', () => {
  const reports = [];
  const env = {
    module: { exports: {} },
    window: { TrentSfx: { play(kind, gain) { if (kind === 'rifle') reports.push(gain); } } },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'course.js'), 'utf8'), env);
  const { createRun, step, WARNING_DISTANCE } = env.module.exports;
  const brake = { brake: true, steer: 0 };

  for (let level = 0; level < 3; level++) {
    reports.length = 0;
    const run = createRun(level);
    const z = WARNING_DISTANCE + 10;
    run.course.attacks = [{ kind: 'gun', z, shooterX: run.x, side: 1 }];
    run.z = z - WARNING_DISTANCE;
    run.speed = 0;

    step(run, .0625, brake);
    assert.deepEqual(reports, [.1875]);
    step(run, .0625, brake);
    assert.equal(reports.length, 1);

    for (const range of [200, 110, 30, 10]) {
      run.z = z - range;
      for (let frame = 0; frame < 8; frame++) step(run, .0625, brake);
    }
    assert.equal(reports.length, 5);
    assert.ok(reports[0] < reports[1] && reports[1] < reports[2] && reports[2] < reports[3]);
    assert.equal(reports[3], .75);
    assert.equal(reports[4], .75);
  }
});

test('the last fall at the finish takes priority over a checkpoint or victory', () => {
  const { createRun, step, center, FALL_SECONDS } = require('./course.js');
  const run = createRun(0);
  run.z = run.course.length - 1;
  run.x = center(run.index, run.z);
  run.target = run.x;
  run.speed = 40;
  run.damage = run.fallLimit - 1;
  run.grace = 0;
  run.course.obstacles = [{ z: run.course.length, x: run.x, radius: 4, type: 'rock' }];
  run.course.attacks = [];
  run.course.trees = [];
  run.course.hearts = [];
  run.course.markers.forEach(marker => run.collected.add(marker.id));

  step(run, .1, { brake: false, steer: 0 });
  assert.ok(run.z >= run.course.length);
  assert.equal(run.damage, run.fallLimit);
  assert.equal(run.checkpoint, 0);
  assert.equal(run.finished, false);

  step(run, FALL_SECONDS + .01, { brake: false, steer: 0 });
  step(run, .01, { brake: false, steer: 0 });
  assert.equal(run.failed, true);
  assert.equal(run.finished, false);
});

test('checkpoints save progress without healing or replenishing retries on all three slopes', () => {
  const {createRun, step, retryCheckpoint, center} = require('./course.js');
  for (const level of [0, 1, 2]) {
    const run = createRun(level, 2);
    run.damage = 2;
    run.grace = 3;
    run.course.attacks = [];
    run.course.markers.forEach(marker => run.collected.add(marker.id));
    const heart = {z:run.level.checkpoints[1] + 2, x:center(level, run.level.checkpoints[1])};
    run.course.hearts = [heart];
    const coast = () => step(run, .01, {steer:0, brake:false});
    run.z = run.level.checkpoints[1] - .01;
    run.x = run.target = heart.x;
    coast();
    assert.equal(run.checkpoint, run.level.checkpoints[1]);
    assert.equal(run.damage, 2);
    assert.equal(retryCheckpoint(run), true);
    assert.equal(run.damage, 2);
    for (let frame=0; frame<20; frame++) coast();
    assert.equal(heart.taken, true);
    assert.equal(run.damage, 1);
    assert.equal(retryCheckpoint(run), true);
    for (let frame=0; frame<20; frame++) coast();
    assert.equal(run.damage, 1);
    run.z = run.level.checkpoints[2] - .01;
    coast();
    assert.equal(run.checkpoint, run.level.checkpoints[2]);
    assert.equal(run.damage, 1);
    assert.equal(run.retriesLeft, 3);
    assert.equal(retryCheckpoint(run), true);
    assert.equal(retryCheckpoint(run), true);
    assert.equal(run.retriesLeft, 1);
    run.damage = run.fallLimit;
    run.failed = true;
    assert.equal(retryCheckpoint(run), true);
    assert.equal(run.fallLimit - run.damage, 3);
    assert.equal(run.retriesLeft, 0);
    run.failed = true;
    run.damage = run.fallLimit;
    assert.equal(retryCheckpoint(run), false);
    assert.equal(run.failed, true);
    assert.equal(run.damage, run.fallLimit);
    assert.equal(createRun(level).retriesLeft, 3);
  }
});
test('only the first two slopes have lighter final switchback sections', () => {
  const {createRun} = require('./course.js');
  for (const index of [0, 1, 2]) {
    const {course, level} = createRun(index);
    const start = level.checkpoints.at(-1);
    const before = course.obstacles.filter(o => o.z < start).length;
    const normal = Math.round(before / 5);
    const expected = index === 2 ? normal : Math.round(normal * .8);
    assert.equal(course.obstacles.length - before, expected);
  }
});

test('Level 2 allows a full-speed crossing through each dense pine row', () => {
  const {createRun, trails, step} = require('./course.js');
  for (const z of [657, 7767, 12208.5]) {
    const run = createRun(1);
    const [main, branch] = trails(1, z);
    const side = Math.sign(branch.x - main.x);
    const middle = (main.x + branch.x + side * (main.width - branch.width)) / 2;
    run.z = z - 60;
    run.x = run.target = middle - 6;
    // Isolate the turn from any unrelated missed relay behind the skier.
    for (const post of run.course.markers) if (post.z < run.z) run.collected.add(post.id);
    for (let frame = 0; frame < 70; frame++) step(run, 1/60, {steer: 1, brake: false});
    assert.equal(run.crashes, 0);
    assert.ok(run.z > z + 50 && run.x > middle + 8);
  }
});

test('Level 3 keeps the runway clear between evenly spaced fallen trees', () => {
  const {createRun, center, RUNWAY_HALF} = require('./course.js');
  const {course, level} = createRun(2);
  const start = level.checkpoints.at(-1);
  const last = course.obstacles.filter(o => o.z >= start);
  const logs = last.filter(o => o.type === 'log');
  assert.ok(logs.length >= 7);
  for (const [i, log] of logs.entries()) {
    if (i) assert.ok(log.z - logs[i - 1].z >= 300);
  }
  for (const o of last) {
    const gap = Math.abs(o.x - center(2, o.z)) - o.radius;
    assert.ok(gap >= (o.type === 'log' ? 2 : RUNWAY_HALF));
  }
});

test('Level 3 terrain allows a full-speed run from the last checkpoint to the hangar', () => {
  const {createRun, center, step} = require('./course.js');
  for (const fps of [30, 60, 120]) {
    const run = createRun(2);
    run.z = run.level.checkpoints.at(-1);
    run.x = run.target = center(2, run.z);
    run.course.attacks = []; // Isolate terrain, retaining the gusts and breaking bridge.
    for (let frame = 0; frame < fps * 24 && !run.finished; frame++) {
      const aim = center(2, run.z + 18) + 1;
      step(run, 1 / fps, {steer: Math.sign(aim - run.target), brake: false});
    }
    assert.equal(run.crashes, 0);
    assert.equal(run.finished, true);
  }
});
