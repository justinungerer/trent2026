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
