const assert = require('node:assert/strict');
const { createRun } = require('../blackout-run/course.js');

function counts(index) {
  const tally = {};
  for (const item of createRun(index).course.obstacles) tally[item.type] = (tally[item.type] || 0) + 1;
  return tally;
}

const level1 = counts(0);
assert.equal(level1.log, 140, 'level 1 logs should be 10% lower');
assert.equal(level1.rock, 297, 'level 1 rocks should be 10% lower');
assert.equal(level1.stump, 200, 'level 1 stumps should stay');

const level2 = counts(1);
assert.deepEqual(level2, { log: 210, stump: 189, rock: 168 });
const level3 = counts(2);
assert.deepEqual(level3, { log: 42, stump: 36, rock: 579 });

const course = createRun(0).course;
const first = 140;
const end = course.length - 270;
const bins = 40;
const width = (end - first) / bins;
const tallies = Array.from({ length: bins }, () => ({ log: 0, rock: 0 }));
for (const item of course.obstacles) {
  if (item.z < first || item.z > end || (item.type !== 'log' && item.type !== 'rock')) continue;
  const bin = Math.min(bins - 1, Math.floor((item.z - first) / width));
  tallies[bin][item.type]++;
}
const busiest = Math.max(...tallies.map(tally => tally.log + tally.rock));
assert.ok(busiest <= 15, 'the densest stretches should be thinner, got ' + busiest);
console.log('LEVEL 1', level1, 'busiest bin', busiest);
