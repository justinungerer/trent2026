const assert = require('node:assert/strict');
const { createRun, BOMB_FLIGHT, bombFlight, treeLine, POST_APPROACH, POST_RADIUS } = require('../blackout-run/course.js');

function counts(index) {
  const tally = {};
  const course = createRun(index).course;
  // Preserve the original course checks and measure the extra checkpoint leg separately.
  const originalLength = Math.round(course.length / 1.2);
  const original = course.obstacles.filter(item => item.z < originalLength);
  for (const item of original) tally[item.type] = (tally[item.type] || 0) + 1;
  assert.equal(course.obstacles.length - original.length, Math.round(Math.round(original.length / 5) * (index < 2 ? .8 : 1)),
    'the extended leg should reflect the 20% thinning on slopes 1 and 2');
  assert.ok(course.obstacles.every(item => item.z < course.length), 'obstacle past finish');
  return tally;
}

const level1 = counts(0);
assert.equal(level1.log, 143, 'level 1 should keep its logs plus a few in the wide gaps');
const opening = createRun(0).speed * 2;
const early = createRun(0).course.obstacles.filter(item => item.z < opening);
assert.equal(early.length, 0, 'the first two seconds should have no obstacles');
assert.equal(level1.rock, 297, 'level 1 rocks should be 10% lower');
assert.equal(level1.stump, 200, 'level 1 stumps should stay');

const level2 = counts(1);
assert.equal(level2.log, 197, 'level 2 logs should only be trimmed inside the dense quarter');
assert.equal(level2.rock, 157, 'level 2 rocks should only be trimmed inside the dense quarter');
assert.equal(level2.stump, 182, 'level 2 stumps should only be trimmed inside the dense quarter');
// Rifle lanes now avoid relay stops, changing where logs and rocks can spawn.
const relay = createRun(1).course;
for (const post of relay.markers) {
  assert.ok(!relay.attacks.some(a => Math.abs(a.z - post.z) <= POST_APPROACH), 'attack inside relay stop');
  assert.ok(!relay.obstacles.some(o => Math.abs(o.z - post.z) <= POST_APPROACH &&
    Math.abs(o.x - post.x) < POST_RADIUS + o.radius), 'obstacle inside relay stop');
}
const level3 = counts(2);
assert.deepEqual(level3, { log: 42, stump: 36, rock: 579 });

function spread(index, extension = false) {
  const course = createRun(index).course;
  const boundary = Math.round(course.length / 1.2);
  // Exclude the checkpoint approach and departure, just as at start and finish.
  const first = extension ? boundary + 130 : 140;
  const end = extension ? course.length - 150 : boundary - 270;
  const bins = extension ? 8 : 40;
  const width = (end - first) / bins;
  const tallies = Array(bins).fill(0);
  for (const item of course.obstacles) {
    if (item.z < first || item.z > end) continue;
    tallies[Math.min(bins - 1, Math.floor((item.z - first) / width))]++;
  }
  return { min: Math.min(...tallies), max: Math.max(...tallies) };
}
const speed1 = createRun(0).speed;
const speed2 = createRun(1).speed;
const speed3 = createRun(2).speed;
assert.ok(Math.abs(speed1 - speed2 * 0.6) < 1e-6, 'level 1 should ski at 75% of its previous pace');
assert.ok(Math.abs(speed1 * bombFlight(0) - (speed1 / 0.75) * BOMB_FLIGHT) < 1e-6, 'level 1 bombs should land as the skier arrives');
assert.equal(bombFlight(1), BOMB_FLIGHT);
assert.equal(bombFlight(2), BOMB_FLIGHT);
assert.ok(Math.abs(speed3 / speed2 - 1.3) < 1e-6, 'level 3 pace should stay');
for (const index of [0, 1, 2]) {
  const added = spread(index, true);
  // The first two slopes are thinned. The runway uses the varied opening pattern.
  const [min,max] = [[12,13],[10,12],[12,18]][index];
  assert.ok(added.min >= min && added.max <= max, 'checkpoint obstacle range on slope ' + (index + 1));
}
const level1Spread = spread(0);
const level2Spread = spread(1);
assert.ok(level1Spread.min >= 12, 'level 1 still has an empty stretch ' + level1Spread.min);
assert.ok(level1Spread.max >= level1Spread.min + 4, 'level 1 should keep some denser stretches');
assert.ok(level2Spread.min >= 12, 'level 2 still has an empty stretch ' + level2Spread.min);
assert.ok(level2Spread.max > level2Spread.min, 'level 2 should keep some denser stretches');
for (const index of [0, 1, 2]) {
  const guns = createRun(index).course.attacks.filter(attack => attack.kind === 'gun');
  assert.ok(guns.length > 0, 'level ' + (index + 1) + ' should have gunners');
  for (const gun of guns) {
    const edge = treeLine(index, gun.z);
    const inset = gun.side < 0 ? gun.shooterX - edge.left : edge.right - gun.shooterX;
    assert.ok(inset > 1 && inset < 6, 'gunner should stand on the snow edge, inset ' + inset);
  }
}
console.log('LEVEL 1', level1, 'spread', level1Spread, 'speed', speed1);
console.log('LEVEL 2', level2, 'spread', level2Spread);
