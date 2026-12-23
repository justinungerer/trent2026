'use strict';

(function (root, makeGame) {
  const game = makeGame();
  if (typeof module === 'object' && module.exports) module.exports = game;
  else root.BlackoutRun = game;
})(globalThis, function () {
  const SPEED_MULTIPLIER = 2.25;
  const distance = value => value * SPEED_MULTIPLIER;
  const DISTANCE = distance(4680);
  const courseLength = index => index === 2 ? DISTANCE * 1.5 : index < 2 ? DISTANCE * 1.33 : DISTANCE;
  const CRUISE = distance(26);
  const BLACKOUT_POINTS = [1260, 2230, 3200].map(distance);
  const WARNING_DISTANCE = 315;
  const BOMB_FLIGHT = 3.6;
  const RUNWAY_HALF = 11.7;
  const BOMB_RADIUS = 2.55;
  const GUN_SHOT_SPACING = 36;
  const RIFLE_TRACK_SPEED = 1.1;
  const RIFLE_SWEEP = 7.5;
  const RIFLE_CLEARANCE = 3;
  const RIFLE_REPORT_INTERVAL = 0.5;
  const RIFLE_NEAR_DISTANCE = 55;
  const RIFLE_MAX_GAIN = 0.75;
  const STOP_DECELERATION = 120;
  const TRAIL_SCALE = 1.5;
  const WIDTH_INCREASE = 1.5;
  const COURSE_WIDTH_SCALE = 1.25 * TRAIL_SCALE * WIDTH_INCREASE;
  const MAIN_WIDTH = 4.7 * COURSE_WIDTH_SCALE * 1.5;
  const BRANCH_WIDTH = 2.8 * COURSE_WIDTH_SCALE * 1.5;
  const FALL_SECONDS = 1.32;
  const POUCH_RADIUS = 3.25;
  const HEART_RADIUS = 3.4;
  const POST_RADIUS = 6.8;
  const POST_APPROACH = 52;
  const POST_HOLD_SECONDS = 1;
  // Alternating offsets steer both branches through the same terrain without closing the fork.
  const ZIGZAGS = [
    [
      [0, 0], [180, -11], [390, 14], [595, -13], [825, 15], [1030, -12],
      [1260, 13], [1490, -15], [1700, 13], [1900, -14], [2110, 12],
      [2330, -13], [2540, 15], [2770, -13], [3000, 13], [3210, -15],
      [3440, 13], [3660, -12], [3880, 15], [4100, -14], [4330, 12], [4600, 0],
      [5000, -13], [5450, 14], [5900, -12], [6220, 0]
    ],
    [
      [0, 0], [160, 13], [350, -15], [550, 16], [735, -16], [925, 14],
      [1110, -14], [1305, 16], [1510, -16], [1735, 15], [1935, -14],
      [2130, 16], [2330, -16], [2535, 15], [2735, -15], [2925, 16],
      [3120, -16], [3315, 15], [3510, -15], [3705, 16], [3925, -14],
      [4140, 15], [4360, -16], [4600, 0],
      [5000, 14], [5450, -15], [5900, 13], [6220, 0]
    ]
  ].map(points => points.map(([z, x]) => [distance(z), x]));
  const MISSED_WARNING_SECONDS = 2;
  const OBSTACLE_HITS = { rock: 'You hit a boulder.', stump: 'You hit a tree stump.', log: 'You hit a fallen tree.' };
  const levels = [
    {
      id: 'the-broken-dispatch',
      title: 'The Broken Dispatch',
      briefing: 'Recover all three dispatch pouches and bring them to the relay hut.',
      objective: 'Pouches', destination: 'Relay hut', marker: 'satchel', markers: [1050, 3190, 5400],
      checkpoints: [0, 650, 2220, 2740, 4170, 4880],
      attacks: { start: 520, end: 5160, guns: 42, bombers: 21 },
      obstacles: { rock: 132, stump: 32 },
      forks: [[155, 590, 1], [690, 1450, -1], [690, 1450, 1], [1455, 1595, -1], [1600, 2220, 1], [2290, 2670, -1], [2750, 3620, 1], [2750, 3620, -1], [3830, 4500, -1], [5000, 5900, -1]]
    },
    {
      id: 'lights-across-the-valley',
      title: 'Lights Across the Valley',
      briefing: 'Follow the signs to all three relay posts. Hold Brake (Space) to stop in each yellow box for one second.',
      objective: 'Confirmations', destination: 'Valley relay', marker: 'post', markers: [1410, 3480, 5450],
      checkpoints: [0, 810, 2240, 2930, 4140, 4880],
      attacks: { start: 480, end: 5919, guns: 58, bombers: 106 },
      obstacles: { rock: 163, stump: 66 },
      forks: [[140, 610, -1], [620, 890, 1], [900, 1820, 1], [900, 1820, -1], [1940, 2350, -1], [2460, 2820, 1], [2940, 3950, -1], [2940, 3950, 1], [4050, 4520, 1], [5050, 5950, 1]]
    },
    {
      id: 'beat-the-blackout',
      title: 'Beat the Blackout',
      briefing: 'Carry the confirmed dispatch to the workshop airstrip. Follow the lanterns when the lights go out.',
      objective: '', destination: 'Workshop airstrip', marker: '', markers: [],
      checkpoints: [0, 1060, 2190, 3290, 4150],
      attacks: { start: 470, end: 6410, guns: 17, bombers: 165 },
      obstacles: { rock: 570, stump: 33 },
      forks: [[155, 615, 1], [740, 1620, -1], [740, 1620, 1], [1650, 1930, 1], [1990, 2830, 1],
        [2880, 3150, -1], [3220, 4060, -1], [3220, 4060, 1], [4110, 4560, 1]]
    }
  ].map((level, index) => ({
    ...level,
    steeringEdge: ZIGZAGS[index] ? 58 : 52,
    markers: level.markers.map(distance),
    checkpoints: [...level.checkpoints.map(distance),courseLength(index)],
    forks: level.forks.map(([start, end, side]) => ({ start: distance(start), end: distance(end), side })),
    attacks: { ...level.attacks, start: distance(level.attacks.start), end: distance(level.attacks.end) }
  }));

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function sfx(kind, gain) {
    if (typeof window !== 'undefined' && window.TrentSfx) window.TrentSfx.play(kind, gain);
  }
  function center(levelIndex, z) {
    const slope = COURSE_WIDTH_SCALE * (1.45 * Math.sin(z / distance(261) + levelIndex) + 0.9 * Math.sin(z / distance(109) + levelIndex * 2));
    const bends = ZIGZAGS[levelIndex];
    if (!bends || z <= bends[0][0] || z >= bends.at(-1)[0]) return slope;
    const next = bends.findIndex(([depth]) => depth > z);
    const [start, left] = bends[next - 1];
    const [end, right] = bends[next];
    const t = (z - start) / (end - start);
    return slope + left + (right - left) * t * t * (3 - 2 * t);
  }

  function forkOffset(fork, z) {
    const position = clamp((z - fork.start) / (fork.end - fork.start), 0, 1);
    const entrance = clamp(Math.min(position, 1 - position) / 0.34, 0, 1);
    return fork.side * 46.5 * entrance * entrance * (3 - 2 * entrance);
  }

  function paceFor(index) {
    const pace = index === 0 ? 1.25 * 0.75 : index === 1 ? 1.25 * 1.25 : 1.25 * 1.3;
    const tuned = pace * 1.25;
    return index === 2 ? tuned * 1.25 : tuned;
  }

  function bombFlight(index) {
    // 3.6s was timed for level 1 before that run was slowed by a quarter.
    const tunedFor = 1.25 * 1.25;
    return index === 0 ? BOMB_FLIGHT * tunedFor / paceFor(index) : BOMB_FLIGHT;
  }

  function trails(levelIndex, z) {
    const main = center(levelIndex, z);
    const mainWidth = levelIndex === 2 ? MAIN_WIDTH * 1.5 : MAIN_WIDTH;
    const path = [{ x: main, width: mainWidth }];
    for (const fork of levels[levelIndex].forks) {
      if (z > fork.start && z < fork.end) path.push({ x: main + forkOffset(fork, z), width: BRANCH_WIDTH });
    }
    return path;
  }

  function bombTarget(index, z, aim) {
    const targets = trails(index, z).map(({ x, width }) =>
      clamp(aim, x - width + BOMB_RADIUS, x + width - BOMB_RADIUS));
    return targets.reduce((nearest, x) => Math.abs(x - aim) < Math.abs(nearest - aim) ? x : nearest);
  }

  function treeLine(index, z) {
    const path = trails(index, z);
    return {
      left: Math.min(...path.map(lane => lane.x - lane.width)),
      right: Math.max(...path.map(lane => lane.x + lane.width))
    };
  }

  function gunnerX(index, z, side) {
    const edge = treeLine(index, z);
    const margin = 3.2;
    return side < 0 ? edge.left + margin : edge.right - margin;
  }

  function courseRandom(index) {
    let state = 18391 + index * 9173;
    return function () {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function createCourse(index) {
    const level = levels[index];
    let length = courseLength(index);
    const random = courseRandom(index);
    const markers = level.markers.map((z, id) => {
      const path = trails(index, z);
      return { type: level.marker, z, id, x: (path[1] || path[0]).x, scale: level.marker ? 2 : 1 };
    });
    const { start, end, guns, bombers } = level.attacks;
    const attackCount = guns + bombers;
    const last = Math.min(end, length - 275);
    const attacks = Array.from({ length: attackCount }, (_, id) => {
      const z = start + (last - start) * id / (attackCount - 1);
      const gun = Math.round((id + 1) * guns / attackCount) > Math.round(id * guns / attackCount);
      const side = (Math.floor(id / 2) + index) % 2 ? 1 : -1;
      const offRoad = index === 2 && !gun && id % 5 === 0;
      const runway = index === 2 && !gun && !offRoad;
      const edge = treeLine(index, z);
      const shooterX = gun ? gunnerX(index, z, side) : side < 0 ? edge.left - 4.8 : edge.right + 4.8;
      return { kind: gun ? 'gun' : 'bomb', z, side, runway, offRoad, shooterX };
    }).filter(attack => index !== 1 || !markers.some(post =>
      attack.z >= post.z - POST_APPROACH - 2 * GUN_SHOT_SPACING &&
      attack.z <= post.z + POST_APPROACH + BOMB_RADIUS));
    if (index === 2 && attackCount > 1) {
      const step = (last - start) / (attackCount - 1);
      const tailEnd = length - 180;
      for (let z = last + step; z <= tailEnd; z += step) {
        const id = attacks.length;
        const gun = id % 11 === 0;
        const side = (Math.floor(id / 2) + index) % 2 ? 1 : -1;
        const offRoad = !gun && id % 5 === 0;
        const edge = treeLine(index, z);
        attacks.push({
          kind: gun ? 'gun' : 'bomb',
          z,
          side,
          runway: !gun && !offRoad,
          offRoad,
          shooterX: gun ? gunnerX(index, z, side) : side < 0 ? edge.left - 4.8 : edge.right + 4.8
        });
      }
    }
    // Leave the whole trail clear while a skier passes a rifle burst.
    const rifles = attacks.filter(attack => attack.kind === 'gun');
    const rifleClearance = z => rifles.some(attack => z >= attack.z - 68 && z <= attack.z + 2 * GUN_SHOT_SPACING + 66);
    const trees = [];
    const edgeMarkers = [];
    const snowbanks = [];
    const forkEntrances = new Map();
    const runway = index === 2;
    const sceneryEnd = runway ? Math.round(length * 1.2) : length;
    for (let start = 35; start < sceneryEnd + 400; start += runway ? 42 : 32) {
      for (const side of [-1, 1]) {
        const z = start + (side > 0 ? 8 : 0);
        const inOpening = level.forks.some(fork => fork.side === side &&
          z >= fork.start - 24 && z < fork.start + (fork.end - fork.start) * 0.105);
        if (inOpening) continue;
        const edge = treeLine(index, z);
        const x = side < 0 ? edge.left : edge.right;
        if (runway) {
          const darkAt = side > 0 ? BLACKOUT_POINTS[Math.min(2, Math.floor(z / distance(1560)))] : undefined;
          edgeMarkers.push({ type: 'lantern', z, x: x + side * 0.7, scale: 1.15, darkAt });
        } else {
          trees.push({ type: 'pine', z, x, scale: 0.8 + (z % 37) / 63 });
        }
      }
    }
    // Outer rows stay in view when the camera is locked to the skier, including past a fork mouth.
    // Levels 1 and 2 fill the unskiable snow outside the lanes. The runway keeps a lighter edge.
    const bands = runway ? [3.4, 7.2, 11.2, 15] : [1.6, 3.5, 5.5, 7.6, 9.8, 12.2, 14.8, 17.6, 20.4];
    const forestStep = runway ? 16 : 11;
    for (let z = 12; z < sceneryEnd + 420; z += forestStep) {
      const edge = treeLine(index, z);
      for (const band of bands) {
        for (const side of [-1, 1]) {
          const jitter = ((z * 3 + band * 5) % 9) - 4;
          trees.push({
            type: 'pine',
            z: z + (side > 0 ? 5 : 0),
            outerBand: bands.indexOf(band),
            x: (side < 0 ? edge.left : edge.right) + side * band + jitter * 0.08,
            scale: 0.92 + ((z + band * 10) % 23) / 70
          });
        }
      }
    }
    for (const fork of level.forks) {
      for (let z = fork.start + 18; z < fork.end; z += 18) {
        const [main, branch] = trails(index, z);
        const gap = Math.abs(branch.x - main.x) - MAIN_WIDTH - BRANCH_WIDTH;
        if (gap < 4.1 || rifleClearance(z)) continue;
        const mainEdge = main.x + fork.side * MAIN_WIDTH;
        const x = mainEdge + fork.side * gap / 2;
        if (!forkEntrances.has(fork)) forkEntrances.set(fork, { z, x });
        if (runway) {
          const slot = Math.round((z - fork.start) / 18);
          if (slot % 2 === 0) edgeMarkers.push({ type: 'lantern', z, x, divider: true, scale: 1.08 });
          else snowbanks.push({ type: 'snowbank', z, x, divider: true, scale: Math.min(1.35, gap / 4.8) });
        } else {
          trees.push({ type: 'pine', z, x, scale: 0.84 + (z % 31) / 100, divider: true });
        }
      }
    }
    if (index === 2 && snowbanks.length) {
      const extra = snowbanks.length * 2;
      const first = 140;
      const span = Math.max(1, length - 270 - first);
      let placed = 0;
      for (let tries = 0; placed < extra && tries < extra * 12; tries++) {
        const z = first + random() * span;
        const path = trails(index, z);
        const main = path[0];
        const radius = 2.1;
        const clear = RUNWAY_HALF + radius + 0.4;
        const bands = [];
        for (const lane of path) {
          const left = lane.x - lane.width + radius;
          const right = lane.x + lane.width - radius;
          if (left < main.x - clear) bands.push([left, Math.min(right, main.x - clear)]);
          if (right > main.x + clear) bands.push([Math.max(left, main.x + clear), right]);
        }
        const usable = bands.filter(([a, b]) => b - a > 0.8);
        if (!usable.length) continue;
        const [a, b] = usable[Math.floor(random() * usable.length)];
        snowbanks.push({
          type: 'snowbank',
          z,
          x: a + random() * (b - a),
          scale: 0.85 + random() * 0.4
        });
        placed++;
      }
    }
    if (index === 1) {
      const extra = Math.round(trees.length * 0.5);
      for (let i = 0; i < extra; i++) {
        const z = 24 + random() * (length + 360);
        const edge = treeLine(index, z);
        const side = random() < 0.5 ? -1 : 1;
        const band = 0.6 + random() * 20;
        trees.push({
          type: 'pine',
          z,
          x: (side < 0 ? edge.left : edge.right) + side * band,
          scale: 0.84 + random() * 0.32
        });
      }
    }
    const obstacles = [];
    const finishClearance = (index < 2 ? DISTANCE : length) - 270;
    function canPlaceObstacle(z, type) {
      const gap = type === 'rock' ? 12 : 29;
      return !rifleClearance(z) && !markers.some(marker => Math.abs(marker.z - z) < 90) &&
        !level.checkpoints.some(point => Math.abs(z - point) < 52) &&
        !obstacles.some(object => Math.abs(object.z - z) < (object.type === 'rock' && type === 'rock' ? gap : 29));
    }
    function placeObstacle(type, z, id, lateral) {
      const path = trails(index, z);
      const log = type === 'log';
      const lane = path[Math.floor(random() * path.length)];
      const scale = 0.8 + (z % 11) / 22;
      const radius = log ? lane.width / 2 : (type === 'stump' ? 1.03 : 0.82) * scale;
      const reach = Math.max(0, lane.width - radius - 0.32);
      const offset = log ? (id % 2 ? 1 : -1) * radius : lateral * reach;
      const art = type === 'rock' || id % 4 < 2 ? type : type + '-alt';
      let x = lane.x + offset;
      if (index === 2 && (type === 'rock' || type === 'stump')) {
        const main = path[0];
        const clear = RUNWAY_HALF + radius + 0.35;
        const spots = [];
        for (const lane of path) {
          const left = lane.x - lane.width + radius + 0.2;
          const right = lane.x + lane.width - radius - 0.2;
          if (left < main.x - clear) spots.push([left, Math.min(right, main.x - clear)]);
          if (right > main.x + clear) spots.push([Math.max(left, main.x + clear), right]);
        }
        const usable = spots.filter(([a, b]) => b - a > 0.5);
        if (usable.length) {
          const [a, b] = usable[Math.floor(random() * usable.length)];
          x = a + random() * (b - a);
        } else {
          const side = random() < 0.5 ? -1 : 1;
          x = main.x + side * (clear + 1);
        }
      }
      obstacles.push({ type, art, z, x, scale, radius });
    }
    function placeObstacles(type, first, count) {
      const positions = Array.from({ length: count }, (_, i) => 2 * (i + random()) / count - 1);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [positions[i], positions[j]] = [positions[j], positions[i]];
      }
      const add = z => {
        placeObstacle(type, z, placed, positions[placed]);
        placed++;
      };
      const spacing = (finishClearance - first) / count;
      let placed = 0;
      for (let slot = 0; slot < count; slot++) {
        const ideal = Math.round(first + slot * spacing);
        const left = Math.max(first, ideal - spacing * 0.48);
        const right = Math.min(finishClearance, ideal + spacing * 0.48);
        for (let offset = 0; offset <= spacing * 0.48; offset += 4) {
          const candidates = offset === 0 ? [ideal] : [ideal + offset, ideal - offset];
          const z = candidates.find(point => point >= left && point <= right && canPlaceObstacle(point, type));
          if (z === undefined) continue;
          add(z);
          break;
        }
      }
      // Refill slots lost to checkpoints and rifle lanes using space between the other obstacles.
      for (let z = first; z <= finishClearance && placed < count; z += 4) {
        if (canPlaceObstacle(z, type)) add(z);
      }
    }
    if (index === 2) placeObstacles('log', 300 + index * 13, 42);
    function scatterOffRoad(type, count, first = 160, end = finishClearance) {
      const span = end - first;
      for (let i = 0; i < count; i++) {
        const z = first + (i + 0.5) * span / count;
        const path = trails(index, z);
        const main = path[0];
        const radius = type === 'stump' ? 1.03 : 0.82;
        const clear = RUNWAY_HALF + radius + 0.4;
        const bands = [];
        for (const lane of path) {
          const left = lane.x - lane.width + radius + 0.25;
          const right = lane.x + lane.width - radius - 0.25;
          if (left < main.x - clear) bands.push([left, Math.min(right, main.x - clear)]);
          if (right > main.x + clear) bands.push([Math.max(left, main.x + clear), right]);
        }
        const usable = bands.filter(([a, b]) => b - a > 0.6);
        if (!usable.length) continue;
        const band = usable[i % usable.length];
        const t = (i % 8) / 7;
        const x = band[0] + t * (band[1] - band[0]);
        const scale = 0.8 + (i % 11) / 22;
        obstacles.push({ type, art: type === 'rock' || i % 4 < 2 ? type : type + '-alt', z, x, scale, radius });
      }
    }
    if (index === 0 || index === 1) {
      scatterThroughLanes('log', index === 0 ? 56 : 72);
      scatterThroughLanes('stump', index === 0 ? 96 : 66);
      placeObstacles('rock', 90 + index * 12, level.obstacles.rock);
      if (index === 0) scatterLargeRocks(Math.round(level.obstacles.rock * 0.5));
    } else if (index === 2) {
      scatterOffRoad('stump', level.obstacles.stump);
      scatterOffRoad('rock', level.obstacles.rock);
      const finale = length * 11 / 12;
      const earlier = obstacles.filter(item => item.z < finale).length / 11;
      const have = obstacles.filter(item => item.z >= finale).length;
      const need = Math.max(0, Math.round(earlier - have));
      for (let i = 0; i < need; i++) {
        const z = finale + (i + 0.5) * (finishClearance - finale) / need;
        const type = i % 5 === 0 ? 'stump' : 'rock';
        const path = trails(index, z);
        const main = path[0];
        const radius = type === 'stump' ? 1.03 : 0.82;
        const clear = RUNWAY_HALF + radius + 0.4;
        const bands = [];
        for (const lane of path) {
          const left = lane.x - lane.width + radius + 0.25;
          const right = lane.x + lane.width - radius - 0.25;
          if (left < main.x - clear) bands.push([left, Math.min(right, main.x - clear)]);
          if (right > main.x + clear) bands.push([Math.max(left, main.x + clear), right]);
        }
        const usable = bands.filter(([a, b]) => b - a > 0.6);
        if (!usable.length) continue;
        const band = usable[i % usable.length];
        const x = band[0] + ((i % 8) / 7) * (band[1] - band[0]);
        obstacles.push({ type, art: type, z, x, scale: 0.9, radius });
      }
    } else {
      placeObstacles('stump', 188 + index * 8, level.obstacles.stump);
      placeObstacles('rock', 90 + index * 12, level.obstacles.rock);
    }
    function scatterLargeRocks(count) {
      const first = 140;
      const span = Math.max(1, finishClearance - first);
      for (let i = 0; i < count; i++) {
        const z = first + random() * span;
        const path = trails(index, z);
        const lane = path[Math.floor(random() * path.length)];
        const scale = 1.9 + random() * 0.6;
        const radius = 0.82 * scale;
        const reach = Math.max(0.4, lane.width - radius - 0.25);
        const x = lane.x + (random() * 2 - 1) * reach;
        obstacles.push({ type: 'rock', art: 'rock', z, x, scale, radius });
      }
    }
    function scatterThroughLanes(type, count) {
      const first = 140;
      const span = Math.max(1, finishClearance - first);
      for (let i = 0; i < count; i++) {
        const z = first + random() * span;
        const path = trails(index, z);
        const lane = path[Math.floor(random() * path.length)];
        const scale = 0.85 + random() * 0.3;
        const radius = type === 'log' ? Math.max(1.4, lane.width * 0.22) : 1.03 * scale;
        const reach = Math.max(0.4, lane.width - radius - 0.25);
        const x = lane.x + (random() * 2 - 1) * reach;
        const artName = random() < 0.5 ? type : type + '-alt';
        obstacles.push({ type, art: artName, z, x, scale, radius });
      }
    }
    if (index < 2) {
      const sectionStart = DISTANCE;
      const sectionEnd = length - 270;
      const earlierSpan = Math.max(1, sectionStart - 140);
      const sectionSpan = Math.max(1, sectionEnd - sectionStart);
      const groups = new Map();
      for (const item of obstacles) {
        if (item.z >= sectionStart) continue;
        const key = item.type === 'rock' && item.scale >= 1.6 ? 'rock-large' : item.type;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      }
      for (const [key, items] of groups) {
        const extra = Math.round(items.length * (sectionSpan / earlierSpan) * 1.25);
        for (let i = 0; i < extra; i++) {
          const z = sectionStart + random() * sectionSpan;
          const path = trails(index, z);
          const lane = path[Math.floor(random() * path.length)];
          const large = key === 'rock-large';
          const type = large ? 'rock' : key;
          const scale = large ? 1.9 + random() * 0.6 : 0.85 + random() * 0.3;
          const radius = type === 'log' ? Math.max(1.4, lane.width * 0.22) : type === 'stump' ? 1.03 * scale : 0.82 * scale;
          const reach = Math.max(0.4, lane.width - radius - 0.25);
          const x = lane.x + (random() * 2 - 1) * reach;
          obstacles.push({
            type,
            art: type === 'rock' || random() < 0.5 ? type : type + '-alt',
            z, x, scale, radius
          });
        }
      }
    }
    if (index < 2) {
      const bins = 40;
      const first = 140;
      const end = length - 270;
      const width = (end - first) / bins;
      const counts = Array(bins).fill(0);
      for (const item of obstacles) {
        if (item.z < first || item.z > end) continue;
        counts[Math.min(bins - 1, Math.floor((item.z - first) / width))]++;
      }
      const ranked = [...counts].sort((a, b) => a - b);
      const busy = ranked.slice(Math.floor(bins * 0.9));
      const dense = Math.round(busy.reduce((sum, count) => sum + count, 0) / busy.length);
      const kinds = index === 0 ? ['log', 'stump', 'rock', 'rock-large'] : ['log', 'stump', 'rock'];
      for (let bin = 0; bin < bins; bin++) {
        const need = dense - counts[bin];
        for (let n = 0; n < need; n++) {
          const typeKey = kinds[n % kinds.length];
          const z = first + (bin + random()) * width;
          const path = trails(index, z);
          const lane = path[Math.floor(random() * path.length)];
          const large = typeKey === 'rock-large';
          const type = large ? 'rock' : typeKey;
          const scale = large ? 1.9 + random() * 0.6 : 0.85 + random() * 0.3;
          const radius = type === 'log' ? Math.max(1.4, lane.width * 0.22) : type === 'stump' ? 1.03 * scale : 0.82 * scale;
          const reach = Math.max(0.4, lane.width - radius - 0.25);
          obstacles.push({
            type,
            art: type === 'rock' || random() < 0.5 ? type : type + '-alt',
            z, x: lane.x + (random() * 2 - 1) * reach, scale, radius
          });
        }
      }
    }
    const signs = [];
    const signedSpans = new Set();
    for (const fork of level.forks) {
      const span = fork.start + ':' + fork.end;
      const twins = level.forks.filter(other => other.start === fork.start && other.end === fork.end);
      const marker = markers.find(item => item.z > fork.start && item.z < fork.end);
      if (twins.length > 1) {
        const wanted = marker ? Math.sign(marker.x - center(index, marker.z)) : twins[0].side;
        if (fork.side !== wanted || signedSpans.has(span)) continue;
        signedSpans.add(span);
      } else if (marker) {
        const rivals = level.forks.filter(other => other !== fork && marker.z > other.start && marker.z < other.end);
        if (rivals.length && Math.sign(marker.x - center(index, marker.z)) !== fork.side) continue;
      }
      const objective = Boolean(marker) && Math.sign(marker.x - center(index, marker.z)) === fork.side;
      if (!objective) continue;
      const branchLabel = index === 0 ? 'Dispatch pouch' : 'Relay message';
      const entrance = forkEntrances.get(fork);
      const z = entrance ? entrance.z - 14 : fork.start;
      const x = entrance ? entrance.x : center(index, z) + fork.side * 8.5;
      signs.push({ type: 'sign', z, x, label: branchLabel, direction: fork.side,
        scale: objective ? 1.45 : 1.15, objective });
    }
    const hearts = [];
    for (let i = 0; i < 10; i++) {
      let z = distance(520) + (length - distance(900)) * (i + 0.5) / 10;
      while (markers.some(marker => Math.abs(marker.z - z) < 70) || attacks.some(attack => Math.abs(attack.z - z) < 36)) z += 24;
      const path = trails(index, z);
      hearts.push({ type: 'heart', z, x: path[i % path.length].x, scale: 1 });
    }
    if (index === 0) {
      const bins = 16;
      const first = 140;
      const span = Math.max(1, finishClearance - first);
      const width = span / bins;
      const counts = Array(bins).fill(0);
      for (const item of obstacles) {
        if (item.z < first || item.z > finishClearance) continue;
        counts[Math.min(bins - 1, Math.floor((item.z - first) / width))]++;
      }
      const emptiest = counts.map((count, bin) => ({ count, bin })).sort((a, b) => a.count - b.count || a.bin - b.bin);
      const extras = [8, 8, 7, 7];
      emptiest.slice(0, extras.length).forEach((area, added) => {
        const guns = extras[added];
        const z0 = first + area.bin * width;
        for (let g = 0; g < guns; g++) {
          const z = z0 + width * (g + 1) / (guns + 1);
          const side = (g + area.bin) % 2 ? 1 : -1;
          attacks.push({
            kind: 'gun',
            z,
            side,
            runway: false,
            offRoad: false,
            shooterX: gunnerX(index, z, side)
          });
        }
      });
    }
    function thinDense(types, fromDenseOnly) {
      const bins = 40;
      const first = 140;
      const end = length - 270;
      const width = (end - first) / bins;
      const binOf = item => Math.min(bins - 1, Math.floor((item.z - first) / width));
      const tallies = Array.from({ length: bins }, () => Object.fromEntries(types.map(type => [type, 0])));
      for (const item of obstacles) {
        if (item.z < first || item.z > end || types.indexOf(item.type) < 0) continue;
        tallies[binOf(item)][item.type]++;
      }
      const ranked = tallies.map((tally, bin) => ({
        bin,
        n: types.reduce((sum, type) => sum + tally[type], 0)
      })).sort((a, b) => b.n - a.n || a.bin - b.bin);
      const dense = new Set(ranked.slice(0, Math.ceil(bins * 0.25)).map(entry => entry.bin));
      const drop = new Set();
      for (const type of types) {
        const all = obstacles.filter(item => item.type === type);
        const candidates = all.filter(item => item.z >= first && item.z <= end && dense.has(binOf(item)));
        if (fromDenseOnly) {
          const byBin = new Map();
          candidates.forEach(item => {
            const bin = binOf(item);
            if (!byBin.has(bin)) byBin.set(bin, []);
            byBin.get(bin).push(item);
          });
          byBin.forEach(items => {
            items.sort((a, b) => a.z - b.z);
            items.slice(0, Math.round(items.length * 0.1)).forEach(item => drop.add(item));
          });
          continue;
        }
        // Level 1 still drops a tenth of the whole course, then the gaps are refilled below.
        const removeCount = Math.round(all.length * 0.1);
        candidates.sort((a, b) => tallies[binOf(b)][type] - tallies[binOf(a)][type] || a.z - b.z);
        candidates.slice(0, removeCount).forEach(item => drop.add(item));
      }
      for (let i = obstacles.length - 1; i >= 0; i--) {
        if (drop.has(obstacles[i])) obstacles.splice(i, 1);
      }
    }
    if (index === 0) thinDense(['log', 'rock'], false);
    if (index === 1) {
      thinDense(['log', 'rock'], true);
      thinDense(['log', 'rock', 'stump'], true);
    }
    if (index === 0) {
      const bins = 40;
      const first = 140;
      const end = length - 270;
      const width = (end - first) / bins;
      const groups = Array.from({ length: bins }, () => []);
      for (const item of obstacles) {
        if (item.z < first || item.z > end) continue;
        groups[Math.min(bins - 1, Math.floor((item.z - first) / width))].push(item);
      }
      const floor = 12;
      const donor = 16;
      for (let moved = 0; moved < 80; moved++) {
        let low = -1;
        let high = -1;
        for (let bin = 0; bin < bins; bin++) {
          if (groups[bin].length < floor && (low < 0 || groups[bin].length < groups[low].length)) low = bin;
          if (groups[bin].length > donor && (high < 0 || groups[bin].length > groups[high].length)) high = bin;
        }
        if (low < 0 || high < 0) break;
        const item = groups[high].pop();
        const slot = groups[low].length + 1;
        const z = first + (low + slot / (floor + 1)) * width;
        const path = trails(index, z);
        const lane = path[slot % path.length];
        const reach = Math.max(0.4, lane.width - item.radius - 0.25);
        item.z = z;
        item.x = lane.x + (slot % 2 ? 1 : -1) * reach * 0.55;
        groups[low].push(item);
      }
      const opening = CRUISE * paceFor(0) * 2;
      const spanAt = z => {
        const path = trails(index, z);
        return Math.max(...path.map(lane => lane.x + lane.width)) - Math.min(...path.map(lane => lane.x - lane.width));
      };
      const wideSparse = [];
      for (let bin = 0; bin < bins; bin++) {
        const z = first + (bin + 0.5) * width;
        if (spanAt(z) >= 70 && groups[bin].length <= 12) wideSparse.push(bin);
      }
      function settle(item, bin) {
        const slot = groups[bin].length + 1;
        const z = first + (bin + slot / (groups[bin].length + 3)) * width;
        const path = trails(index, z);
        const lane = path[slot % path.length];
        if (item.type === 'log') item.radius = Math.max(1.4, lane.width * 0.22);
        const reach = Math.max(0.4, lane.width - item.radius - 0.25);
        item.z = z;
        item.x = lane.x + (slot % 2 ? 1 : -1) * reach * 0.55;
        groups[bin].push(item);
      }
      if (wideSparse.length) {
        obstacles.filter(item => item.z < opening + 12).forEach((item, i) => {
          settle(item, wideSparse[i % wideSparse.length]);
        });
        for (let extra = 0; extra < 3; extra++) {
          const log = { type: 'log', art: extra % 2 ? 'log-alt' : 'log', scale: 0.95, radius: 1.4, z: 0, x: 0 };
          obstacles.push(log);
          settle(log, wideSparse[extra % wideSparse.length]);
        }
      }
    }
    // Switchback bowl beyond the last relay. Keep one edge open on each turn.
    const lip = length;
    length = Math.round(lip * 1.2);
    const spread = (n,i) => lip + 130 + (length-lip-280)*(i+.5)/n;
    if (runway) {
      // The source obstacles are grouped by type. Sampling them in order
      // would put every fallen tree immediately after the last checkpoint.
      for (const type of ['rock', 'stump']) {
        const count = Math.round(obstacles.filter(o => o.type === type).length / 5);
        scatterOffRoad(type, count, lip + 130, length - 270);
      }
      const logs = obstacles.filter(o => o.type === 'log');
      const count = Math.round(logs.length / 5);
      for (let i = 0; i < count; i++) {
        const z = spread(count, i);
        const lane = trails(index, z)[0];
        const radius = lane.width * .45;
        const x = lane.x + (i % 2 ? 1 : -1) * (lane.width - radius);
        obstacles.push({...logs[i], z, x, radius});
      }
    } else {
      const countBefore = obstacles.length;
      const count = Math.round(countBefore / 5);
      for (let i = 0; i < count; i++) {
        if (i % 5 === 2) continue;
        const z = spread(count, i), lane = trails(index, z)[0];
        const side = Math.floor(i / (index + 2)) % 2 ? 1 : -1;
        const item = obstacles[Math.floor(i * countBefore / count)];
        obstacles.push({...item, z, x: lane.x + side * (.25 + .35 * (i % 2)) * lane.width});
      }
      const extraTrees = Math.round(trees.length / 5);
      for (let i = 0; i < extraTrees; i++) {
        const z = spread(extraTrees, i), edge = treeLine(index, z);
        trees.push({...trees[i], z, x: i % 2 ? edge.right + 2 : edge.left - 2});
      }
    }
    const raids=Math.round(attacks.length/5);
    for(let i=0;i<raids;i++){
      const z=spread(raids,i), side=i%2?1:-1, sample=attacks[Math.floor((i+.5)*attacks.length/raids)];
      attacks.push({...sample,z,side,shooterX:gunnerX(index,z,side)});
    }
    for(let i=0;i<2;i++){
      const z=spread(2,i), lane=trails(index,z)[0];
      hearts.push({type:'heart',z,x:lane.x+(i?1:-1)*lane.width*.72,scale:1});
    }
    const finish = { type: index === 2 ? 'hangar' : 'cabin', z: length + 27, x: center(index, length) };
    const separateFromPickups = items => {
      for (const item of items) {
        for (const marker of markers) {
          if (Math.abs(item.z - marker.z) > 120) continue;
          const itemRadius = item.radius || 0.9 * (item.scale || 1);
          const keep = (marker.type === 'post' ? POST_RADIUS : POUCH_RADIUS) + itemRadius + 2.4;
          if (Math.abs(item.x - marker.x) >= keep) continue;
          const side = item.x === marker.x ? 1 : Math.sign(item.x - marker.x);
          item.x = marker.x + side * keep;
        }
      }
    };
    if (index === 1) {
      // Give tight groups of fallen trees shorter ends, both in the art and
      // in the hit test. Single logs keep their full reach.
      const logs = obstacles.filter(item => item.type === 'log');
      for (const log of logs) {
        const nearby = logs.filter(other => Math.abs(other.z - log.z) < 55 && Math.abs(other.x - log.x) < MAIN_WIDTH);
        if (nearby.length >= 3) log.radius *= .8;
      }
      // Leave passing gaps in long rows between the relay trails. Keep the
      // first pine at each sign and leave isolated dividers in place.
      let previous = null, row = 0;
      for (let i = 0; i < trees.length; i++) {
        const pine = trees[i];
        if (pine.divider) {
          row = previous !== null && pine.z === previous + 18 ? row + 1 : 0;
          previous = pine.z;
          if (row % 7 >= 4) trees.splice(i--, 1);
          continue;
        }
        // Set the forest back where the trail sweeps sideways. Use the same
        // positions for rendering and collisions, without moving the objectives.
        const left = pine.x < center(index, pine.z);
        const side = left ? 'left' : 'right';
        const bend = Math.abs(treeLine(index, pine.z + 45)[side] - treeLine(index, pine.z - 45)[side]);
        pine.x += (left ? -1 : 1) * clamp((bend - 4) * .4, 0, 2.2);
      }
    }
    separateFromPickups(obstacles);
    separateFromPickups(trees);
    return { length, markers, obstacles, attacks, trees, hearts, objects: trees.concat(edgeMarkers, snowbanks, obstacles, signs, markers, hearts, finish).sort((a, b) => b.z - a.z) };
  }

  function restore(run, z, x = center(run.index, z)) {
    run.chase = null;
    run.z = z;
    run.x = x;
    run.target = run.x;
    run.lateralVelocity = 0;
    run.speed = CRUISE * paceFor(run.index);
    run.grace = 3;
    run.lastCrash = -Infinity;
    run.recoverAtCheckpoint = false;
    run.attack = null;
    run.lastBlast = null;
    run.pendingReturn = null;
    run.relayHold = 0;
    run.braking = false;
  }

  function createRun(index, bonus = 0) {
    const run = {
      index, level: levels[index], course: createCourse(index), checkpoint: 0, retriesLeft: Math.min(6, 3 + bonus), collected: new Set(),
      elapsed: 0, loops: 0, crashes: 0, damage: 0, fallLimit: Math.min(6, 3 + bonus), finished: false, failed: false,
      notice: '', noticeUntil: 0, braking: false
    };
    restore(run, 0);
    run.grace = 0;
    run.hazards = [...[.11,.34,.57,.79,.92].slice(0,3+index).map(p=>p/1.2),.93].map((p,i)=>{
      let z=run.course.length*p;
      while(run.course.markers.some(m=>Math.abs(m.z-z)<165)) z+=100;
      const lane=trails(index,z)[0];
      return {z, x:lane.x, side:i%2?-1:1, bridge:i%2===1};
    });
    return run;
  }

  function announce(run, message, duration = 4) {
    run.notice = message;
    run.noticeUntil = run.elapsed + duration;
  }

  function retryCheckpoint(run) {
    if (run.finished || run.retriesLeft <= 0) return false;
    run.retriesLeft--;
    // Only a knockout starts a retry with three hearts. Pause retries preserve health.
    if (run.damage >= run.fallLimit) run.damage = run.fallLimit - 3;
    run.failed = false;
    restore(run, run.checkpoint);
    announce(run, run.retriesLeft ? 'Back on the trail.' : 'Last chance. No retries left.');
    return true;
  }

  function takeHit(run, message) {
    run.crashes++;
    run.damage++;
    run.recoverAtCheckpoint = run.damage >= run.fallLimit;
    run.target = run.x;
    run.speed = distance(10);
    run.grace = 2.5;
    run.lastCrash = run.elapsed;
    announce(run, message);
    sfx(message.indexOf('Rifle') === 0 || message.indexOf('bomb') >= 0 ? 'body' : 'snow');
  }

  function step(run, dt, input) {
    if (run.finished || run.failed) return;
    if (run.pendingReturn) {
      run.pendingReturn.remaining -= dt;
      if (run.pendingReturn.remaining > 0) return;
      if (run.damage >= run.fallLimit) {
        run.failed = true;
        run.pendingReturn = null;
        run.speed = 0;
        run.lateralVelocity = 0;
        return;
      }
      const missed = run.pendingReturn.marker;
      run.loops++;
      const fork = run.level.forks.find(item =>
        missed.z > item.start && missed.z < item.end &&
        Math.sign(missed.x - center(run.index, missed.z)) === item.side
      ) || run.level.forks.find(item => missed.z > item.start && missed.z < item.end);
      const returnPoint = fork ? Math.max(0, fork.start - distance(28)) : Math.max(0, missed.z - distance(145));
      const restartX = center(run.index, returnPoint);
      restore(run, returnPoint, restartX);
      run.target = restartX;
      announce(run, 'One life lost. Back before the split.', 6);
      return;
    }
    const falling = run.elapsed - run.lastCrash < FALL_SECONDS;
    if (!falling && run.recoverAtCheckpoint) {
      run.failed = true;
      run.speed = 0;
      run.lateralVelocity = 0;
      return;
    }
    const beforeZ = run.z;
    const beforeX = run.x;
    const beforeSpeed = run.speed;
    const offTrail = !trails(run.index, run.z).some(lane => Math.abs(run.x - lane.x) <= lane.width);
    const fork = run.level.forks.find(item => beforeZ > item.start && beforeZ < item.end);
    const shortcut = run.index === 2 && fork && Math.abs(run.x - center(run.index, beforeZ) - forkOffset(fork, beforeZ)) < 2 && Math.abs(forkOffset(fork, beforeZ)) > 4;
    const pace = paceFor(run.index);
    const preferredSpeed = falling ? 9 : offTrail ? distance(20) * pace : shortcut ? distance(38) * pace : CRUISE * pace;
    if (input.brake && !run.braking) run.target = run.x;
    run.braking = input.brake;
    if (input.brake && !falling) run.speed = Math.max(0, run.speed - STOP_DECELERATION * dt);
    else run.speed += (preferredSpeed - run.speed) * Math.min(1, dt * 3);
    run.z += dt * run.speed;
    run.elapsed += dt;
    run.grace = Math.max(0, run.grace - dt);
    const { left, right } = treeLine(run.index, run.z);
    if (!falling && !input.brake && input.steer) run.target += input.steer * dt * 15;
    if(run.z>courseLength(run.index) && !input.brake && !falling){
      const gust=Math.sin((run.z-courseLength(run.index))/(100-run.index*18));
      run.target+=gust*dt*(2+run.index);
    }
    run.target = clamp(run.target, left, right);
    const steering = !falling && !input.brake;
    const offset = run.target - run.x;
    const desiredVelocity = steering ? clamp(offset * 10, -23, 23) : 0;
    const response = 1 - Math.exp(-dt * 13);
    run.lateralVelocity = steering ? run.lateralVelocity + (desiredVelocity - run.lateralVelocity) * response : 0;
    const moveX = run.x + run.lateralVelocity * dt;
    const reachedTarget = offset * (run.target - moveX) < 0;
    if (reachedTarget || moveX < left || moveX > right) run.lateralVelocity = 0;
    run.x = clamp(reachedTarget ? run.target : moveX, left, right);
    for (const h of run.hazards) {
      const gap=h.z-run.z;
      if(beforeZ<h.z-155 && gap<=155) announce(run,(h.bridge?'Bridge breaking':'Falling pine')+' • Keep '+(h.side===1?'left':'right'));
      if(beforeZ<h.z && gap<=0 && !run.grace && (run.x-h.x)*h.side>0 && Math.abs(run.x-h.x)<6)
        takeHit(run,h.bridge?'Bridge gave way!':'Clipped a falling pine!');
    }
    const progress=run.z/run.course.length;
    if(run.index!==1 && progress>.63 && progress<.75){
      if(!run.chase){
        run.chase={gap:100};
        announce(run,'Avalanche • Stay on the trail');
        sfx('foley-wind-a');
      }
      run.chase.gap=Math.min(140,run.chase.gap+dt*(run.speed-CRUISE*pace*.95));
      if(run.chase.gap<0 && !run.grace){
        takeHit(run,'Caught by the avalanche!');
        run.chase.gap=120;
      }
    }else run.chase=null;
    function crosses(object, radius) {
      if (run.z === beforeZ || object.z < beforeZ || object.z > run.z) return false;
      const fraction = (object.z - beforeZ) / (run.z - beforeZ);
      return Math.abs(beforeX + (run.x - beforeX) * fraction - object.x) < radius;
    }
    let atRelay = false;
    for (const marker of run.course.markers) {
      if (run.collected.has(marker.id)) continue;
      const post = marker.type === 'post';
      if (post) {
        atRelay = !falling && input.brake && beforeSpeed === 0 && run.speed === 0 &&
          Math.abs(marker.z - run.z) <= POST_APPROACH && Math.abs(marker.x - run.x) <= POST_RADIUS;
        if (!atRelay) continue;
        run.relayHold += dt;
        if (run.relayHold + 1e-9 < POST_HOLD_SECONDS) break;
        run.relayHold = 0;
      } else if (!crosses(marker, POUCH_RADIUS)) continue;
      run.collected.add(marker.id);
      sfx('paper');
      announce(run, marker.type === 'post' ? 'Message relayed.' : 'Dispatch pouch recovered.');
    }
    if (!atRelay) run.relayHold = 0;
    for (const heart of run.course.hearts) {
      if (run.recoverAtCheckpoint || heart.taken || run.damage <= 0 || !crosses(heart, HEART_RADIUS)) continue;
      heart.taken = true;
      run.damage--;
      sfx('life');
      announce(run, 'Heart. One life restored.');
    }

    const missed = run.course.markers.find(marker => !run.collected.has(marker.id) && run.z > marker.z + distance(72));
    if (missed && !falling) {
      run.pendingReturn = { marker: missed, remaining: MISSED_WARNING_SECONDS };
      run.damage++;
      sfx('knock');
      sfx('body');
      run.speed = 0;
      run.lateralVelocity = 0;
      run.braking = true;
      return;
    }

    if (!run.attack) {
      const incoming = run.course.attacks.find(attack => attack.kind !== 'bomb' && !attack.resolved && attack.z >= beforeZ && attack.z - run.z <= WARNING_DISTANCE);
      if (incoming) {
        run.attack = { ...incoming, aim: run.x, x: run.x, startedAt: run.elapsed, nextReportAt: run.elapsed, locked: false };
      }
    }
    for (const bomb of run.course.attacks) {
      if (bomb.kind !== 'bomb' || bomb.resolved) continue;
      const lead = bomb.z - run.z;
      if (!bomb.startedAt && lead <= WARNING_DISTANCE && lead > 0) {
        if (bomb.offRoad) {
          bomb.x = center(run.index, bomb.z) + bomb.side * (RUNWAY_HALF + BOMB_RADIUS + 1.1);
        } else if (bomb.runway) {
          const mid = center(run.index, bomb.z);
          const span = Math.max(0.4, RUNWAY_HALF - BOMB_RADIUS);
          const n = Math.sin(bomb.z * 12.9898) * 43758.5453;
          const unit = (n - Math.floor(n)) * 2 - 1;
          bomb.x = mid + unit * span;
        } else {
          bomb.x = bombTarget(run.index, bomb.z, run.x);
        }
        bomb.startedAt = run.elapsed;
        sfx('plane');
        sfx('whistle');
      }
      if (!bomb.startedAt) {
        if (run.z > bomb.z) bomb.resolved = true;
        continue;
      }
      const warned = run.elapsed - bomb.startedAt >= 1.6;
      const crossed = beforeZ < bomb.z && run.z >= bomb.z;
      if (warned && crossed) {
        bomb.resolved = true;
        run.lastBlast = { x: bomb.x, z: bomb.z, expires: run.elapsed + 0.65 };
        sfx('blast');
        if (run.grace === 0 && crosses(bomb, BOMB_RADIUS)) takeHit(run, 'The bomb blast knocked you down.');
      } else if (!warned && run.z > bomb.z + 24) {
        bomb.resolved = true;
      }
    }
    const attack = run.attack;
    if (attack && attack.kind !== 'bomb') {
        if (run.elapsed >= attack.nextReportAt) {
          const range = Math.hypot(attack.shooterX - run.x, attack.z - run.z);
          const nearness = clamp((WARNING_DISTANCE - range) / (WARNING_DISTANCE - RIFLE_NEAR_DISTANCE), 0, 1);
          sfx('rifle', RIFLE_MAX_GAIN * (0.25 + 0.75 * nearness));
          attack.nextReportAt = run.elapsed + RIFLE_REPORT_INTERVAL;
        }
        if (!attack.locked) {
          const adjustment = RIFLE_TRACK_SPEED * dt;
          attack.aim += clamp(run.x - attack.aim, -adjustment, adjustment);
          const edge = treeLine(run.index, attack.z);
          attack.bandLeft = clamp(attack.aim - RIFLE_SWEEP, edge.left + 0.5, edge.right - 0.5);
          attack.bandRight = clamp(attack.aim + RIFLE_SWEEP, edge.left + 0.5, edge.right - 0.5);
          attack.bandNear = attack.z;
          attack.bandFar = attack.z + GUN_SHOT_SPACING;
          if (attack.impactZ === undefined) attack.impactZ = attack.bandNear;
          if (!attack.goal || attack.goal.left <= 0) {
            const spanX = Math.max(0.2, attack.bandRight - attack.bandLeft);
            attack.goal = {
              x: attack.bandLeft + Math.random() * spanX,
              z: attack.bandNear + Math.random() * (attack.bandFar - attack.bandNear),
              left: 0.4 + Math.random() * 0.75
            };
          }
          attack.goal.left -= dt;
          attack.x = clamp(attack.x + clamp(attack.goal.x - attack.x, -16 * dt, 16 * dt), attack.bandLeft, attack.bandRight);
          attack.impactZ = clamp(attack.impactZ + clamp(attack.goal.z - attack.impactZ, -24 * dt, 24 * dt), attack.bandNear, attack.bandFar);
          if (input.brake && !falling && run.speed === 0 && Math.abs(attack.x - run.x) >= RIFLE_CLEARANCE) {
            attack.locked = true;
          }
        }
        const impact = { x: attack.x, z: attack.impactZ ?? attack.z };
        if (run.grace === 0 && crosses(impact, 1.25)) takeHit(run, 'Rifle fire knocked you down.');
        if (run.z >= attack.z + 2 * GUN_SHOT_SPACING) run.attack = null;
    }
    if (run.grace === 0 && run.z !== beforeZ) {
      const tree = run.course.trees.some(pine => {
        const depth = 3.2 * pine.scale;
        if (pine.z < beforeZ - depth || pine.z > run.z + depth) return false;
        const radius = 0.86 * pine.scale;
        const x = (beforeX - pine.x) / radius, z = (beforeZ - pine.z) / depth;
        const dx = (run.x - beforeX) / radius, dz = (run.z - beforeZ) / depth;
        const fraction = clamp(-(x * dx + z * dz) / (dx * dx + dz * dz), 0, 1);
        return (x + fraction * dx) ** 2 + (z + fraction * dz) ** 2 <= 1;
      });
      if (tree) takeHit(run, 'You hit a tree.');
      else {
        const obstacle = run.course.obstacles.find(item => crosses(item, item.radius));
        if (obstacle) takeHit(run, OBSTACLE_HITS[obstacle.type]);
      }
    }
    if (run.index === 2 && BLACKOUT_POINTS.some(point => beforeZ < point && run.z >= point)) {
      announce(run, 'The valley lights are going out. Follow the trail lanterns.');
    }
    const nextCheckpoint = run.level.checkpoints.filter(z => z <= run.z).at(-1);
    if (!run.recoverAtCheckpoint && nextCheckpoint > run.checkpoint) {
      run.checkpoint = nextCheckpoint;
      if(nextCheckpoint===courseLength(run.index))announce(run,'Switchbacks • Steer against the gusts');
    }
    if (!falling && !run.recoverAtCheckpoint && !run.pendingReturn && run.z >= run.course.length && run.collected.size === run.level.markers.length) run.finished = true;
  }

  return { levels, DISTANCE, WARNING_DISTANCE, BOMB_RADIUS, BOMB_FLIGHT, bombFlight, BLACKOUT_POINTS, RUNWAY_HALF, GUN_SHOT_SPACING, RIFLE_SWEEP, FALL_SECONDS, POST_RADIUS, POST_APPROACH, clamp, center, trails, treeLine, createRun, retryCheckpoint, step };
});
