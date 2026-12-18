/* Chapter 7 — The Listening Wire.
   First-person maze in the enemy wire room. A small raycaster,
   painted walls, and cartoon soldiers who shoot back.
   No libraries. Sprites live in art/. */
'use strict';

(function () {
  var canvas = document.getElementById('yard');
  var ctx = canvas.getContext('2d');
  var healthEl = document.getElementById('health');
  var armorEl = document.getElementById('armor');
  var bulletsEl = document.getElementById('bullets');
  var hintEl = document.getElementById('hint');
  var toastEl = document.getElementById('toast');
  var loadoutEl = document.getElementById('loadout');
  var startSheet = document.getElementById('start-sheet');
  var pauseSheet = document.getElementById('pause-sheet');
  var winSheet = document.getElementById('win-sheet');
  var loseSheet = document.getElementById('lose-sheet');
  var winTimeEl = document.getElementById('win-time');
  var portraitEl = document.getElementById('portrait');
  var statusEl = document.getElementById('status');

  var BUF_W = 560;
  var BUF_H = 314;
  var FOV_PLANE = 0.72;
  var WALK_SPEED = 2.55;
  var ENEMY_SPEED_SCALE = 0.375;
  var discovered = new Set();
  var mapSheet = document.getElementById('map-sheet');
  var mapCanvas = document.getElementById('maze-map');
  var wallTiles = [];
  var paintedWallTiles = [];
  var paintedLandmarkFaces = new Map();
  var furnishedWallProps = new Image();
  var furnishedWallBase;
  var JAIL_LEFT_TILE = 13;
  var JAIL_RIGHT_TILE = 15;
  var PAINTED_LANDMARK_ART_COUNT = 34;
  var LANDMARKS_PER_WALKABLE_TILE = 34 / 163; // The Listening Post has 163 walkable tiles.
  var floorTiles = [];
  var sceneryFaces = new Map();
  var sceneryTextures = {};
  var steamPoints = [];
  var radioSceneryImg = new Image();
  var radioWallSource = null;
  var PATROL_STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var MAX_HEALTH = 5 + (window.TrentMissionBonus || 0);
  var MAX_ARMOR = 3;
  var stage = new URLSearchParams(location.search).get('stage');
  var listening = stage === 'the-listening-post';
  var gatehouse = stage === 'gatehouse-code';
  if (listening) {
    radioSceneryImg.onload = function () { if (radioWallSource) buildSceneryWalls(radioWallSource); };
    radioSceneryImg.src = '../shelf-escape/art/props/field-radio.webp';
  }
  var maze = listening ? { width: 21, height: 17, seed: 2028, shortcuts: 4, baseGuards: 18 } :
    gatehouse ? { width: 33, height: 25, seed: 99, shortcuts: 16, baseGuards: 30 } :
      { width: 25, height: 19, seed: 1944, shortcuts: 6, baseGuards: 26 };
  var MAP_W = maze.width;
  var MAP_H = maze.height;
  var sceneryFloors = new Uint8Array(MAP_W * MAP_H);
  var dispatchesNeeded = gatehouse ? 0 : listening ? 1 : 3;
  var dispatchesFound = 0, rallyPoint;
  var hasCellKey = false;
  var rudolphFreed = false;
  var cellOpenedAt = 0;
  var nextFootstep = 0;
  var nextGuardStep = 0;
  var rudolphImg = new Image();
  if (gatehouse) rudolphImg.src = '../chapter-2/art/rudolph.webp';
  var closedCellTex = null;
  var openCellTex = null;
  var armorImg = new Image();
  armorImg.src = 'art/painted-body-armor.webp';
  var dispatchImg = new Image();
  var cellKeyImg = new Image();
  var medkitImg = new Image();
  var rifleImg = new Image();
  medkitImg.src = 'art/painted-medkit.webp';
  rifleImg.src = 'art/painted-rifle.webp';
  var rifleKickImg = new Image();
  var rifleSettleImg = new Image();
  var rifleFlashImg = new Image();
  var rifleCaseImg = new Image();
  rifleKickImg.src = 'art/painted-rifle-kick.webp';
  rifleSettleImg.src = 'art/painted-rifle-settle.webp';
  rifleFlashImg.src = 'art/painted-rifle-flash.webp';
  rifleCaseImg.src = 'art/painted-rifle-case.webp';
  if (gatehouse) {
    cellKeyImg.src = '../shelf-escape/art/props/depot-key.webp';
    loadTex('art/rudolph-cell-closed.webp', function (tex) { closedCellTex = tex; });
    loadTex('art/rudolph-cell-open.webp', function (tex) { openCellTex = tex; });
    document.getElementById('corridor-stage-title').textContent = 'Rudolph’s Cell';
    document.getElementById('corridor-stage-goal').textContent =
      'Find the key, walk up to Rudolph’s cell to free him, then reach the green exit.';
    document.getElementById('map-objectives').textContent = 'K = cell key · R = Rudolph’s cell · E = exit · Green = complete or unlocked';
    document.getElementById('wire-win-title').textContent = 'Rudolph is free';
  } else {
    dispatchImg.src = '../chapter-2/art/mail.webp';
    document.getElementById('corridor-stage-title').textContent = listening ? 'The Listening Post' : 'The Corridor';
    document.getElementById('corridor-stage-goal').textContent = listening
      ? 'Collect the dispatch, then reach the green exit.'
      : 'Collect all three dispatches, then reach the green exit.';
    document.getElementById('map-objectives').textContent = 'D = dispatch · E = exit · Green = collected or unlocked';
    document.getElementById('wire-win-title').textContent = 'Dispatches secured';
  }

  var KINDS = [
    { name: 'Soldier', move: 1.05, range: 6.4, wait: 1.55, shot: 4.6, hold: 2.5, h: 0.86, hp: 1, art: 'rifleman' },
    { name: 'Runner', move: 1.65, range: 4.8, wait: 1.05, shot: 5.5, hold: 1.15, h: 0.76, hp: 1, art: 'runner' },
    { name: 'Heavy guard', move: 0.55, range: 9.4, wait: 2.1, shot: 5.8, hold: 5.4, h: 0.96, hp: 2, art: 'heavy' }
  ];

  var MAP;
  var EXIT_X = 2.5;
  var EXIT_Y = 1.5;
  var LEVEL;

  var buf = document.createElement('canvas');
  buf.width = BUF_W;
  buf.height = BUF_H;
  var bctx = buf.getContext('2d', { willReadFrequently: true });
  var frame = bctx.createImageData(BUF_W, BUF_H);
  var pix = frame.data;
  var zbuf = new Float32Array(BUF_W);

  var wallTex = null;
  var landmarkTex = null;
  var landmarkCells;
  var floorTex = null;
  var ceilTex = null;
  var doorImg = new Image();
  var soldierImg = new Image();
  doorImg.src = 'art/door.webp';
  var kindSprites = KINDS.map(function (kind) {
    var image = new Image();
    image.src = 'art/guard-' + kind.art + '.webp';
    return image;
  });
  var guardWalk = new Image();
  var guardProfiles = new Image();
  var guardFrames = [];
  var profileFrames = [];
  var mirroredProfileFrames = [];

  function sliceGuardAtlas(atlas, columns, mirror) {
    var width = atlas.naturalWidth / columns;
    var height = atlas.naturalHeight / KINDS.length;
    return KINDS.map(function (_, row) {
      return Array.from({ length: columns }, function (_, col) {
        var sprite = document.createElement('canvas');
        sprite.width = width;
        sprite.height = height;
        var g = sprite.getContext('2d');
        if (mirror) g.setTransform(-1, 0, 0, 1, width, 0);
        g.drawImage(atlas, col * width, row * height, width, height, 0, 0, width, height);
        return sprite;
      });
    });
  }

  guardWalk.onload = function () { guardFrames = sliceGuardAtlas(guardWalk, 4, false); };
  guardProfiles.onload = function () {
    profileFrames = sliceGuardAtlas(guardProfiles, 2, false);
    mirroredProfileFrames = sliceGuardAtlas(guardProfiles, 2, true);
  };
  guardWalk.src = 'art/guard-walk-atlas.webp';
  guardProfiles.src = 'art/painted-guard-profiles.webp';
  var soldierFallback = makeSoldier();
  var burstImg = makeBurst();
  var kitImg = makeKit();
  var bulletImg = new Image();
  bulletImg.src = 'art/ammo-bullet.webp';
  var bulletFallback = makeBullet();
  var shotImg = makeShot();
  var alertImg = makeAlert();

  var textureTheme = listening ? 'listening' : gatehouse ? 'gatehouse' : 'bunker';
  for (var tile = 0; tile < 3; tile++) {
    (function (index) {
      loadTex('art/' + textureTheme + '-wall-' + index + '.webp', function (tex, image) {
        wallTiles[index] = tex;
        if (index === 0) {
          if (listening) radioWallSource = image;
          furnishedWallBase = image;
          buildSceneryWalls(image);
          buildFurnishedWalls();
        }
      });
      loadTex('art/' + textureTheme + '-floor-' + index + '.webp', function (tex, image) {
        floorTiles[index] = tex;
        if (index === 0 && !listening) buildSceneryFloors(image);
      });
    })(tile);
  }
  loadWallAtlas(textureTheme + '-wall-atlas', 3, 2, 0, 6);
  loadWallAtlas('maze-landmark-wall-atlas', 3, 2, 6, 5);
  loadWallAtlas(textureTheme + '-fixtures-atlas', 3, 3, 17, 9);
  loadWallAtlas(textureTheme + '-equipment-atlas', 4, 2, 26, 8);
  furnishedWallProps.onload = buildFurnishedWalls;
  furnishedWallProps.src = 'art/furnished-wall-props.webp';
  loadTex('art/' + textureTheme + '-landmark.webp', function (tex) { landmarkTex = tex; });
  loadTex('art/wall.webp', function (tex) { wallTex = tex; });
  loadTex('art/floor.webp', function (tex) { floorTex = tex; });
  loadTex('art/ceiling.webp', function (tex) { ceilTex = tex; });
  soldierImg.src = 'art/soldier.webp';

  var player = { x: 1.5, y: 1.5, dirX: 1, dirY: 0, planeX: 0, planeY: FOV_PLANE };
  var enemies = [];
  var pickups = [];
  var shots = [];
  var bursts = [];
  var health = MAX_HEALTH;
  var armor = 0;
  var ammo = readStartAmmo();
  var state = 'title';
  var played = 0;
  var victorySent = false;
  var rotateHold = false;
  var cssW = 844;
  var cssH = 390;
  var dpr = 1;
  var lastFrame = 0;
  var cool = 0;
  var flash = 0;
  var kick = 0;
  var shake = 0;
  var walk = 0;
  var moving = 0;
  var hurtT = 0;
  var toastT = 0;
  var dryNoted = false;
  var horizon = BUF_H * 0.46;

  var pad = { forward: false, back: false, left: false, right: false, fire: false };
  var key = { forward: false, back: false, left: false, right: false, fire: false };

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function reduceMotion() {
    return motionQuery.matches;
  }

  /* Starting bullets use the lives query, the same quiz score wrapping-line reads.
     Missing or unreadable starts at 10. The value is capped at 10. */
  function livesQuery() {
    try {
      return new URLSearchParams(window.location.search).get('lives');
    } catch (ignoreLives) {
      return null;
    }
  }

  function readStartAmmo() {
    var raw = livesQuery();
    var n;
    if (raw == null) return 10;
    raw = String(raw).trim();
    if (!/^\d+$/.test(raw)) return 10;
    n = Number(raw);
    if (n > 10) return 10;
    return n;
  }

  function mulberry32(seed) {
    var a = seed | 0;
    return function () {
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildMaze(seed) {
    var map = [];
    var y;
    var x;
    var row;
    var rng = mulberry32(seed);
    var seen = {};
    var stack;
    var dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    var cur;
    var options;
    var i;
    var nx;
    var ny;
    var pick;
    var tries;
    var made;
    var openH;
    var openV;
    for (y = 0; y < MAP_H; y++) {
      row = [];
      for (x = 0; x < MAP_W; x++) row.push(1);
      map.push(row);
    }
    for (y = 1; y < MAP_H; y += 2) {
      for (x = 1; x < MAP_W; x += 2) map[y][x] = 0;
    }
    stack = [{ x: 1, y: 1 }];
    seen['1,1'] = true;
    while (stack.length) {
      cur = stack[stack.length - 1];
      options = [];
      for (i = 0; i < 4; i++) {
        nx = cur.x + dirs[i][0];
        ny = cur.y + dirs[i][1];
        if (nx > 0 && ny > 0 && nx < MAP_W - 1 && ny < MAP_H - 1 && map[ny][nx] === 0 && !seen[nx + ',' + ny]) {
          options.push([nx, ny, dirs[i][0], dirs[i][1]]);
        }
      }
      if (!options.length) {
        stack.pop();
        continue;
      }
      pick = options[(rng() * options.length) | 0];
      map[cur.y + pick[3] / 2][cur.x + pick[2] / 2] = 0;
      seen[pick[0] + ',' + pick[1]] = true;
      stack.push({ x: pick[0], y: pick[1] });
    }
    tries = 0;
    made = 0;
    while (made < maze.shortcuts && tries < 500) {
      tries += 1;
      x = 1 + ((rng() * (MAP_W - 2)) | 0);
      y = 1 + ((rng() * (MAP_H - 2)) | 0);
      if (map[y][x] !== 1) continue;
      openH = map[y][x - 1] !== 1 && map[y][x + 1] !== 1;
      openV = map[y - 1][x] !== 1 && map[y + 1][x] !== 1;
      if (openH || openV) {
        map[y][x] = 0;
        made += 1;
      }
    }
    return map;
  }

  function buildDistances(map) {
    var dist = [];
    var y;
    var x;
    var q = [1, 1];
    var head = 0;
    for (y = 0; y < MAP_H; y++) {
      dist.push([]);
      for (x = 0; x < MAP_W; x++) dist[y].push(-1);
    }
    dist[1][1] = 0;
    while (head < q.length) {
      x = q[head++];
      y = q[head++];
      visitDist(map, dist, q, x + 1, y, dist[y][x] + 1);
      visitDist(map, dist, q, x - 1, y, dist[y][x] + 1);
      visitDist(map, dist, q, x, y + 1, dist[y][x] + 1);
      visitDist(map, dist, q, x, y - 1, dist[y][x] + 1);
    }
    return dist;
  }

  function visitDist(map, dist, q, x, y, d) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return;
    if (map[y][x] === 1 || dist[y][x] >= 0) return;
    dist[y][x] = d;
    q.push(x, y);
  }

  function separated(list, x, y, min) {
    var i;
    var dx;
    var dy;
    for (i = 0; i < list.length; i++) {
      dx = list[i].x - x;
      dy = list[i].y - y;
      if (dx * dx + dy * dy < min * min) return false;
    }
    return true;
  }

  function nearestFree(pool, target, chosen, already, sep) {
    var rad;
    var cand;
    for (rad = 0; rad < pool.length; rad++) {
      cand = poolAt(pool, target - rad, chosen, already, sep);
      if (cand) return cand;
      if (rad === 0) continue;
      cand = poolAt(pool, target + rad, chosen, already, sep);
      if (cand) return cand;
    }
    return null;
  }

  function poolAt(pool, index, chosen, already, sep) {
    var c;
    if (index < 0 || index >= pool.length) return null;
    c = pool[index];
    if (c.used) return null;
    if (!separated(chosen, c.x, c.y, sep)) return null;
    if (!separated(already, c.x, c.y, Math.max(1.4, sep * 0.45))) return null;
    return c;
  }

  function spreadTake(cells, pred, count, minSep, already) {
    var pool = [];
    var chosen = [];
    var sep = minSep;
    var pass;
    var i;
    var marks;
    var n;
    var target;
    var cand;
    for (i = 0; i < cells.length; i++) {
      if (pred(cells[i]) && !cells[i].used) pool.push(cells[i]);
    }
    if (!pool.length) return chosen;
    for (pass = 0; pass < 6 && chosen.length < count; pass++) {
      marks = [];
      for (n = 0; n < count - chosen.length; n++) {
        target = Math.round(((chosen.length + marks.length + 1) / (count + 1)) * (pool.length - 1));
        cand = nearestFree(pool, target, chosen.concat(marks), already, sep);
        if (!cand) break;
        marks.push(cand);
      }
      for (i = 0; i < marks.length; i++) {
        marks[i].used = true;
        chosen.push(marks[i]);
      }
      if (!marks.length) sep *= 0.62;
    }
    return chosen;
  }

  function makeLevel() {
    var map = buildMaze(maze.seed);
    var dist = buildDistances(map);
    var best = -1;
    var ex = 1;
    var ey = 1;
    var y;
    var x;
    var cells = [];
    var placed = [];
    var enemies = [];
    var pickups = [];
    var boxes;
    var kits;
    var cell = null;
    var i;
    var faceX = 1;
    var faceY = 0;
    for (y = 0; y < MAP_H; y++) {
      for (x = 0; x < MAP_W; x++) {
        if (map[y][x] === 1) continue;
        if ((x !== 1 || y !== 1) && dist[y][x] > best) {
          best = dist[y][x];
          ex = x;
          ey = y;
        }
      }
    }
    map[ey][ex] = 2;
    for (y = 0; y < MAP_H; y++) {
      for (x = 0; x < MAP_W; x++) {
        if (map[y][x] === 1) continue;
        if (x === ex && y === ey) continue;
        cells.push({ x: x + 0.5, y: y + 0.5, d: dist[y][x], used: false });
      }
    }
    cells.sort(function (a, b) { return a.d - b.d || a.x - b.x; });
    if (gatehouse) {
      cell = placeRudolphCell(map, cells, best, placed, pickups);
    } else {
      var dispatchCells = spreadTake(cells, function (cell) {
        return cell.d > best * 0.3 && cell.d < best * 0.85;
      }, dispatchesNeeded, 9, placed);
      dispatchCells.forEach(function (cell) {
        placed.push(cell);
        pickups.push({ x: cell.x, y: cell.y, kind: 'dispatch', bob: 0 });
      });
    }
    var startingAmmo = spreadTake(cells, function (c) { return c.d >= 4 && c.d <= 8; }, 2, 2, placed);
    startingAmmo.forEach(function (cell) {
      placed.push(cell);
      pickups.push({ x: cell.x, y: cell.y, kind: 'ammo', n: 4, bob: 0.4 });
    });
    enemies = spreadTake(cells, function (c) { return c.d >= 9; }, maze.baseGuards, 1.4, placed);
    enemies.sort(function (a, b) { return a.d - b.d; });
    for (i = 0; i < enemies.length; i++) placed.push(enemies[i]);
    boxes = spreadTake(cells, function (c) { return c.d >= 12; }, 12, 2.8, placed);
    for (i = 0; i < boxes.length; i++) {
      placed.push(boxes[i]);
      pickups.push({ x: boxes[i].x, y: boxes[i].y, kind: 'ammo', n: 2, bob: i * 0.8 });
    }
    kits = spreadTake(cells, function (c) { return c.d >= 10; }, 12, 4.5, placed);
    for (i = 0; i < kits.length; i++) {
      pickups.push({ x: kits[i].x, y: kits[i].y, kind: 'health', n: 1, bob: i * 0.6 });
    }
    enemies = enemies.concat(spreadTake(cells, function (c) { return c.d >= 9; }, enemies.length, 1.4, []));
    enemies.sort(function (a, b) { return a.d - b.d; });
    if (map[1][2] === 1 && map[2][1] !== 1) {
      faceX = 0;
      faceY = 1;
    }
    return {
      map: map,
      exitX: ex + 0.5,
      exitY: ey + 0.5,
      faceX: faceX,
      faceY: faceY,
      cell: cell,
      enemies: enemies.map(function (c, index) {
        return { x: c.x, y: c.y, kind: index % 3, bob: index * 0.73 };
      }),
      pickups: pickups
    };
  }

  function placeRudolphCell(map, cells, farthest, placed, pickups) {
    // Put the cell at a dead end and paint the wall opposite the approach.
    var candidates = cells.filter(function (cell) {
      return cell.d > farthest * 0.5 && openNeighbors(map, cell).length === 1;
    });
    var spot = candidates.reduce(function (closest, candidate) {
      return Math.abs(candidate.d - farthest * 0.7) < Math.abs(closest.d - farthest * 0.7) ? candidate : closest;
    });
    spot.used = true;
    placed.push(spot);
    var approach = openNeighbors(map, spot)[0];
    var key = spreadTake(cells, function (cell) {
      return cell.d >= farthest * 0.23 && cell.d <= farthest * 0.47;
    }, 1, 5, placed)[0];
    placed.push(key);
    pickups.push({ x: key.x, y: key.y, kind: 'key', bob: 0 });
    return {
      x: spot.x, y: spot.y,
      wallX: Math.floor(spot.x) - approach[0],
      wallY: Math.floor(spot.y) - approach[1]
    };
  }

  function openNeighbors(map, cell) {
    return PATROL_STEPS.filter(function (step) {
      return map[Math.floor(cell.y) + step[1]][Math.floor(cell.x) + step[0]] !== 1;
    });
  }

  function tileVariant(x, y) {
    return ((x * 17 + y * 31) % 3 + 3) % 3;
  }

  function discoverTile() {
    var x = Math.floor(player.x), y = Math.floor(player.y);
    if (discovered.size === 0) {
      if (x === 1 && y === 1) return;
      revealTile(1, 1);
    }
    revealTile(x, y);
  }

  function revealTile(x, y) {
    discovered.add(x + ',' + y);
    PATROL_STEPS.forEach(function (step) {
      var nx = x + step[0], ny = y + step[1];
      if (MAP[ny] && MAP[ny][nx] === 1) discovered.add(nx + ',' + ny);
    });
  }

  function paintMap() {
    var g = mapCanvas.getContext('2d');
    var size = 24;
    mapCanvas.width = MAP_W * size;
    mapCanvas.height = MAP_H * size;
    g.fillStyle = '#101820';
    g.fillRect(0, 0, mapCanvas.width, mapCanvas.height);
    discovered.forEach(function (key) {
      var xy = key.split(',').map(Number), x = xy[0], y = xy[1];
      g.fillStyle = MAP[y][x] === 1 ? '#a99c83' : '#e8d7b6';
      g.fillRect(x * size, y * size, size, size);
      if (MAP[y][x] === 1) return;
      PATROL_STEPS.forEach(function (step) {
        var nx = x + step[0], ny = y + step[1];
        var tile = MAP[ny] && MAP[ny][nx];
        if ((tile !== 0 && tile !== 2) || discovered.has(nx + ',' + ny)) return;
        g.fillStyle = '#66c884';
        g.fillRect(nx * size, ny * size, size, size);
      });
    });
    var activeObjectives = pickups.filter(function (p) { return p.kind === 'dispatch' || p.kind === 'key'; });
    LEVEL.pickups.forEach(function (p) {
      if (p.kind !== 'dispatch' && p.kind !== 'key') return;
      var collected = !activeObjectives.some(function (other) { return other.x === p.x && other.y === p.y; });
      drawObjectiveMarker(g, size, p, p.kind === 'key' ? 'K' : 'D', p.kind === 'key' ? '#ffdc75' : '#d9acff', collected);
    });
    if (LEVEL.cell) drawObjectiveMarker(g, size, LEVEL.cell, 'R', '#81e9ff', rudolphFreed);
    drawObjectiveMarker(g, size, { x: EXIT_X, y: EXIT_Y }, 'E', '#ffb080', exitUnlocked());
    g.save();
    g.translate((Math.floor(player.x) + 0.5) * size, (Math.floor(player.y) + 0.5) * size);
    g.rotate(Math.atan2(player.dirY, player.dirX));
    g.fillStyle = '#e63131';
    g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, -7); g.lineTo(-7, 7); g.closePath(); g.fill();
    g.restore();
  }

  function drawObjectiveMarker(g, size, point, label, color, complete) {
    var x = Math.floor(point.x) * size;
    var y = Math.floor(point.y) * size;
    g.fillStyle = complete ? '#bde9bb' : color;
    g.fillRect(x + 1, y + 1, size - 2, size - 2);
    g.fillStyle = '#17212a';
    g.font = 'bold 18px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x + size / 2, y + size / 2);
  }

  function openMap() {
    if (state !== 'play') return;
    releasePad();
    state = 'map';
    paintMap();
    mapSheet.hidden = false;
    document.getElementById('close-map').focus();
  }

  function closeMap() {
    if (state !== 'map' || portraitWanted()) return;
    mapSheet.hidden = true;
    state = 'play';
    lastFrame = performance.now();
  }

  function loadTex(src, done) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      var g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      done({
        data: g.getImageData(0, 0, c.width, c.height).data,
        w: c.width,
        h: c.height
      }, c);
    };
    img.src = src;
  }

  function loadWallAtlas(name, columns, rows, start, count) {
    var atlas = new Image();
    atlas.onload = function () {
      var width = atlas.naturalWidth / columns;
      var height = atlas.naturalHeight / rows;
      var tile = document.createElement('canvas');
      tile.width = width;
      tile.height = height;
      var source = tile.getContext('2d', { willReadFrequently: true });
      for (var index = 0; index < count; index++) {
        source.drawImage(atlas, index % columns * width, Math.floor(index / columns) * height,
          width, height, 0, 0, width, height);
        var data = source.getImageData(0, 0, width, height).data;
        paintedWallTiles[start + index] = { data: data, w: width, h: height };
      }
    };
    atlas.src = 'art/' + name + '.webp';
  }

  function buildFurnishedWalls() {
    if (!furnishedWallBase || !furnishedWallProps.naturalWidth) return;
    var canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    var g = canvas.getContext('2d', { willReadFrequently: true });
    var propSize = furnishedWallProps.naturalWidth / 2;
    var tiles = [
      { first: 11, last: 11, x: 10, y: 111, size: 492 }, // Desk against the base of the wall.
      { first: 12, last: 12, x: 74, y: 8, size: 364 },   // Framed portrait at eye level.
      { first: JAIL_LEFT_TILE, last: JAIL_RIGHT_TILE, x: 0, y: 0, size: 512 },
      { first: 16, last: 16, x: 65, y: 7, size: 382 }    // Enamel restroom plaque.
    ];
    tiles.forEach(function (tile, index) {
      g.drawImage(furnishedWallBase, 0, 0, 512, 512);
      g.drawImage(furnishedWallProps, index % 2 * propSize, Math.floor(index / 2) * propSize,
        propSize, propSize, tile.x, tile.y, tile.size, tile.size);
      var surface = { data: g.getImageData(0, 0, 512, 512).data, w: 512, h: 512 };
      for (var i = tile.first; i <= tile.last; i++) paintedWallTiles[i] = surface;
    });
  }

  function sceneryTexture(base, decorate) {
    var canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    var g = canvas.getContext('2d');
    g.drawImage(base, 0, 0, 256, 256);
    decorate(g);
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = .27;
    g.drawImage(base, 0, 0, 256, 256);
    return { data: g.getImageData(0, 0, 256, 256).data, w: 256, h: 256 };
  }

  function buildSceneryWalls(base) {
    if (listening) {
      sceneryTextures.radio = Array.from({ length: 5 }, function (_, glow) {
        return sceneryTexture(base, function (g) {
          g.fillStyle = '#25434a';
          g.fillRect(36, 43, 184, 77);
          var frost = g.createLinearGradient(0, 47, 0, 115);
          frost.addColorStop(0, '#a9b8b7');
          frost.addColorStop(.23, '#c3cdca');
          frost.addColorStop(1, '#537175');
          g.fillStyle = frost;
          g.fillRect(42, 49, 172, 65);
          g.fillStyle = '#e0ece450';
          for (var fleck = 0; fleck < 88; fleck++) {
            g.fillRect(43 + fleck * 67 % 170, 49 + fleck * 19 % 63, 1 + fleck % 3, 1 + fleck % 2);
          }
          g.fillStyle = '#4d6464';
          g.fillRect(125, 49, 5, 65);
          g.fillRect(42, 81, 172, 3);
          g.fillStyle = '#5c5850';
          g.fillRect(26, 173, 204, 10);
          if (radioSceneryImg.naturalWidth) g.drawImage(radioSceneryImg, 71, 126, 106, 49);
          else {
            g.fillStyle = '#36423b';
            g.fillRect(75, 137, 105, 36);
          }
          g.strokeStyle = '#3d5555';
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(0, 193);g.lineTo(161, 193);g.lineTo(161, 164);g.lineTo(256, 164);
          g.moveTo(0, 204);g.lineTo(201, 204);g.lineTo(201, 155);g.lineTo(256, 155);
          g.stroke();
          g.fillStyle = '#397a7b';
          g.fillRect(195, 151, 17, 19);
          var dial = g.createRadialGradient(152, 148, 1, 152, 148, 21);
          dial.addColorStop(0, 'rgba(164,213,170,' + (.4 + glow * .13) + ')');
          dial.addColorStop(1, 'rgba(145,202,154,0)');
          g.fillStyle = dial;
          g.fillRect(131, 127, 42, 42);
        });
      });
    } else if (gatehouse) {
      sceneryTextures.storage = [false, true].map(function (cold) {
        return sceneryTexture(base, function (g) {
          g.fillStyle = cold ? '#8da9bb52' : '#d6a16e38';
          g.fillRect(0, 0, 256, 256);
          g.fillStyle = '#383a3b';
          g.fillRect(34, 43, 188, 60);
          g.fillStyle = cold ? '#73909b' : '#b2a085';
          g.fillRect(40, 49, 176, 48);
          g.fillStyle = '#4f5150';
          for (var bar = 49; bar < 214; bar += 24) g.fillRect(bar, 47, 5, 53);
          g.fillRect(35, 73, 185, 4);
          if (!cold) {
            g.fillStyle = '#625247';
            g.fillRect(31, 170, 194, 15);
            g.fillStyle = '#9e8463';
            g.fillRect(38, 167, 180, 5);
          }
        });
      });
    } else {
      sceneryTextures.vent = Array.from({ length: 6 }, function (_, angle) {
        return sceneryTexture(base, function (g) {
          g.strokeStyle = '#7f7c68';
          g.lineWidth = 10;
          g.beginPath();
          g.moveTo(0, 139);g.lineTo(53, 139);g.lineTo(53, 65);g.lineTo(93, 65);
          g.moveTo(170, 65);g.lineTo(216, 65);g.lineTo(216, 146);g.lineTo(256, 146);g.stroke();
          g.fillStyle = '#656b67';g.fillRect(86, 45, 87, 83);
          g.fillStyle = '#292f2e';g.beginPath();g.arc(130, 86, 33, 0, Math.PI * 2);g.fill();
          g.save();g.translate(130, 86);g.rotate(angle * Math.PI / 9);
          for (var blade = 0; blade < 3; blade++) {
            g.rotate(Math.PI * 2 / 3);
            g.fillStyle = '#999d90';
            g.beginPath();g.moveTo(0, 0);g.quadraticCurveTo(16, -12, 29, -9);
            g.quadraticCurveTo(24, 12, 3, 6);g.closePath();g.fill();
          }
          g.restore();
          g.strokeStyle = '#474e4a';g.lineWidth = 2;
          for (var grille = 66; grille < 118; grille += 10) {
            g.beginPath();g.moveTo(103, grille);g.lineTo(157, grille);g.stroke();
          }
        });
      });
      sceneryTextures.sector = ['01', '02', '03'].map(function (label) {
        return sceneryTexture(base, function (g) {
          g.fillStyle = '#bbad77';g.fillRect(14, 28, 5, 209);g.fillRect(237, 28, 5, 209);
          g.fillRect(14, 28, 228, 5);
          g.fillStyle = '#424744';g.fillRect(95, 52, 66, 38);
          g.font = 'bold 27px monospace';g.textAlign = 'center';
          g.fillStyle = '#d9c894';g.fillText(label, 128, 80);
          for (var stripe = 0; stripe < 13; stripe++) {
            g.fillStyle = stripe % 2 ? '#ac9862' : '#434745';
            g.fillRect(stripe * 20, 199, 20, 11);
          }
        });
      });
    }
  }

  function buildSceneryFloors(base) {
    if (gatehouse) {
      sceneryTextures.straw = Array.from({ length: 5 }, function (_, heat) {
        return sceneryTexture(base, function (g) {
          g.strokeStyle = '#b79a627d';g.lineWidth = 2;
          g.beginPath();
          for (var straw = 0; straw < 50; straw++) {
            var x = 11 + straw * 37 % 223;
            var y = 13 + straw * 73 % 229;
            g.moveTo(x, y);g.lineTo(x + 16, y + (straw % 3 - 1) * 7);
          }
          g.stroke();
          var tint = g.createRadialGradient(128, 128, 0, 128, 128, 125);
          tint.addColorStop(0, 'rgba(190,74,61,' + heat * .095 + ')');
          tint.addColorStop(1, 'rgba(190,74,61,0)');
          g.fillStyle = tint;g.fillRect(0, 0, 256, 256);
        });
      });
    } else {
      sceneryTextures.drain = sceneryTexture(base, function (g) {
        g.fillStyle = '#555653';g.fillRect(62, 60, 132, 136);
        g.fillStyle = '#333937';g.fillRect(69, 67, 118, 122);
        for (var slot = 77; slot <= 177; slot += 12) {
          g.fillStyle = '#727b75';g.fillRect(slot, 74, 4, 108);
        }
        g.fillStyle = '#525952';g.fillRect(69, 125, 118, 5);
      });
    }
  }

  function placeScenery() {
    function mark(x, y, type, index) {
      if (MAP[y]?.[x] !== 0) return false;
      var side = PATROL_STEPS.find(function (step) { return MAP[y + step[1]]?.[x + step[0]] === 1; });
      if (!side) return false;
      sceneryFaces.set(((y * MAP_W + x) * 4) + PATROL_STEPS.indexOf(side), { type: type, index: index });
      return true;
    }
    if (listening) {
      var desk = LEVEL.pickups.find(function (pickup) { return pickup.kind === 'dispatch'; });
      if (desk) mark(desk.x | 0, desk.y | 0, 'radio', 0);
      var entrance = openNeighbors(MAP, { x: 1.5, y: 1.5 })[0];
      steamPoints.push({ x: 1.5 + entrance[0] * 1.25, y: 1.5 + entrance[1] * 1.25 });
    } else if (gatehouse) {
      var key = LEVEL.pickups.find(function (pickup) { return pickup.kind === 'key'; });
      var cell = LEVEL.cell;
      var next = openNeighbors(MAP, cell)[0];
      var cellX = cell.x | 0, cellY = cell.y | 0;
      sceneryFloors[cellY * MAP_W + cellX] = 1;
      sceneryFloors[(cellY + next[1]) * MAP_W + cellX + next[0]] = 2;
      for (var y = 1; y < MAP_H - 1; y++) for (var x = 1; x < MAP_W - 1; x++) {
        if (MAP[y][x] !== 0 || (x === cellX && y === cellY)) continue;
        if (Math.abs(x - cellX) + Math.abs(y - cellY) < 4) mark(x, y, 'storage', 1);
        else if (key && Math.abs(x + .5 - key.x) + Math.abs(y + .5 - key.y) < 3) mark(x, y, 'storage', 0);
      }
    } else {
      var rooms = LEVEL.pickups.filter(function (pickup) { return pickup.kind === 'dispatch'; });
      rooms.forEach(function (room, index) {
        var x = room.x | 0, y = room.y | 0;
        sceneryFloors[y * MAP_W + x] = 1;
        openNeighbors(MAP, room).slice(0, 2).forEach(function (step, side) {
          var xx = x + step[0], yy = y + step[1];
          if (mark(xx, yy, side ? 'vent' : 'sector', index) && side) {
            steamPoints.push({ x: xx + .5, y: yy + .5 });
            sceneryFloors[yy * MAP_W + xx] = 1;
          }
        });
      });
    }
  }

  function placePaintedJail() {
    var best = null;
    var bestDistance = Infinity;
    for (var y = 2; y < MAP_H - 2; y++) for (var x = 2; x < MAP_W - 2; x++) {
      PATROL_STEPS.forEach(function (step, face) {
        // Order by the player's left-to-right view when looking toward the wall.
        var row = [-1, 0, 1].map(function (offset) {
          return { x: x - step[1] * offset, y: y + step[0] * offset };
        });
        var fits = row.every(function (spot) {
          var key = spot.y * MAP_W + spot.x;
          var cell = LEVEL.cell;
          return MAP[spot.y][spot.x] === 0 && MAP[spot.y + step[1]][spot.x + step[0]] === 1 &&
            !landmarkCells.has(key) && !sceneryFaces.has(key * 4 + face) &&
            (!cell || Math.abs(spot.x + .5 - cell.x) + Math.abs(spot.y + .5 - cell.y) >= 3);
        });
        var distance = Math.abs(x - MAP_W / 2) + Math.abs(y - MAP_H / 2);
        if (fits && distance < bestDistance) {
          best = { row: row, face: face };
          bestDistance = distance;
        }
      });
    }
    if (!best) return [];
    best.row.forEach(function (spot, index) {
      paintedLandmarkFaces.set((spot.y * MAP_W + spot.x) * 4 + best.face, JAIL_LEFT_TILE + index);
    });
    return best.row;
  }

  function chooseRepeatedLandmarkArt(landmark, positionsByArt) {
    var best = 0;
    var bestDistance = -1;
    var fewestPlacements = Infinity;
    positionsByArt.forEach(function (positions, art) {
      if ((art >= JAIL_LEFT_TILE && art <= JAIL_RIGHT_TILE) || positions.length > fewestPlacements) return;
      var distance = Math.min.apply(null, positions.map(function (position) {
        return Math.abs(position.x - landmark.x) + Math.abs(position.y - landmark.y);
      }));
      if (positions.length < fewestPlacements || distance > bestDistance) {
        best = art;
        fewestPlacements = positions.length;
        bestDistance = distance;
      }
    });
    return best;
  }

  function placePaintedLandmarks() {
    var jail = placePaintedJail();
    var candidates = [];
    var walkable = 0;
    var cell = LEVEL.cell;
    for (var y = 1; y < MAP_H - 1; y++) for (var x = 1; x < MAP_W - 1; x++) {
      if (MAP[y][x] === 1) continue;
      walkable += 1;
      var key = y * MAP_W + x;
      if (landmarkCells.has(key) || x + y < 5) continue;
      if (jail.some(function (spot) { return spot.x === x && spot.y === y; })) continue;
      if (cell && Math.abs(x + .5 - cell.x) + Math.abs(y + .5 - cell.y) < 3) continue;
      var walls = PATROL_STEPS.map(function (step, face) {
        return MAP[y + step[1]][x + step[0]] === 1 ? face : -1;
      }).filter(function (face) { return face >= 0; });
      if (!walls.length || walls.length === 4) continue;
      var face = walls[0];
      if (walls.length === 3) {
        // The wall opposite the approach is visible before entering a dead end.
        var entrance = PATROL_STEPS.findIndex(function (_, index) { return !walls.includes(index); });
        face = (entrance + 2) % 4;
      }
      var faceKey = key * 4 + face;
      if (sceneryFaces.has(faceKey)) continue;
      candidates.push({ x: x, y: y, faceKey: faceKey, junction: walls.length === 1 });
    }
    // Space the landmarks around the maze and favor decision points.
    var anchors = [{ x: 1, y: 1 }].concat(jail);
    candidates.forEach(function (candidate) {
      candidate.distance = Math.min.apply(null, anchors.map(function (anchor) {
        return Math.abs(anchor.x - candidate.x) + Math.abs(anchor.y - candidate.y);
      }));
    });
    var target = Math.round(walkable * LANDMARKS_PER_WALKABLE_TILE);
    var positionsByArt = Array.from({ length: PAINTED_LANDMARK_ART_COUNT }, function () { return []; });
    for (var i = 0; paintedLandmarkFaces.size < target && candidates.length; i++) {
      if (jail.length && i >= JAIL_LEFT_TILE && i <= JAIL_RIGHT_TILE) continue;
      var best = 0;
      var bestScore = -1;
      candidates.forEach(function (candidate, index) {
        var score = candidate.distance + (candidate.junction ? 5 : 0);
        if (score > bestScore) {
          best = index;
          bestScore = score;
        }
      });
      var landmark = candidates.splice(best, 1)[0];
      var art = i < PAINTED_LANDMARK_ART_COUNT ? i : chooseRepeatedLandmarkArt(landmark, positionsByArt);
      paintedLandmarkFaces.set(landmark.faceKey, art);
      positionsByArt[art].push(landmark);
      candidates.forEach(function (candidate) {
        var distance = Math.abs(landmark.x - candidate.x) + Math.abs(landmark.y - candidate.y);
        candidate.distance = Math.min(candidate.distance, distance);
      });
    }
  }

  function makeBurst() {
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    var rad;
    c.width = 64;
    c.height = 64;
    rad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    rad.addColorStop(0, 'rgba(255, 250, 236, 0.98)');
    rad.addColorStop(0.45, 'rgba(244, 214, 140, 0.7)');
    rad.addColorStop(1, 'rgba(244, 214, 140, 0)');
    g.fillStyle = rad;
    g.beginPath();
    g.arc(32, 32, 30, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function makeKit() {
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    c.width = 64;
    c.height = 64;
    g.fillStyle = '#dfe8d4';
    round(g, 10, 10, 44, 44, 10);
    g.fillStyle = '#2f6a45';
    g.fillRect(28, 16, 8, 32);
    g.fillRect(16, 28, 32, 8);
    return c;
  }

  function makeBullet() {
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    c.width = 64;
    c.height = 64;
    g.translate(32, 32);
    g.rotate(0.62);
    g.fillStyle = '#e2b85a';
    round(g, -9, -10, 18, 34, 3);
    g.fillStyle = '#ad6847';
    g.beginPath();
    g.moveTo(-8, -10);
    g.quadraticCurveTo(-8, -21, 0, -27);
    g.quadraticCurveTo(8, -21, 8, -10);
    g.fill();
    g.fillStyle = '#fff1bb';
    g.fillRect(-5, -8, 3, 25);
    return c;
  }

  function makeShot() {
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    c.width = 48;
    c.height = 48;
    var glow = g.createRadialGradient(24, 24, 5, 24, 24, 24);
    glow.addColorStop(0, '#fff9d4');
    glow.addColorStop(0.36, '#ffc85a');
    glow.addColorStop(0.64, 'rgba(249, 104, 40, 0.88)');
    glow.addColorStop(1, 'rgba(249, 104, 40, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 48, 48);
    g.fillStyle = '#fffceb';
    g.beginPath();
    g.ellipse(24, 24, 7, 5, 0, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function makeAlert() {
    var c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    var g = c.getContext('2d');
    g.fillStyle = '#29180f';
    g.beginPath();
    g.arc(16, 16, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffda81';
    g.fillRect(14, 6, 4, 13);
    g.fillRect(14, 22, 4, 4);
    return c;
  }

  function makeSoldier() {
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    c.width = 180;
    c.height = 320;
    g.translate(90, 0);
    g.fillStyle = '#6d5840';
    round(g, -28, 248, 26, 58, 8);
    round(g, 4, 248, 26, 58, 8);
    g.fillStyle = '#5d6b3a';
    round(g, -46, 118, 92, 140, 28);
    g.fillStyle = '#6d7b46';
    round(g, -34, 150, 28, 70, 12);
    round(g, 8, 150, 28, 70, 12);
    g.fillStyle = '#f0c2a0';
    g.beginPath();
    g.arc(0, 78, 32, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8d7344';
    g.beginPath();
    g.ellipse(0, 58, 40, 28, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#c47a4a';
    g.beginPath();
    g.arc(0, 84, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a2a18';
    g.fillRect(-36, 168, 78, 10);
    return c;
  }

  function round(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fill();
  }

  function say(text) {
    statusEl.textContent = text;
  }

  function soldierSprite() {
    if (soldierImg.complete && soldierImg.naturalWidth > 0) return soldierImg;
    return soldierFallback;
  }

  function facingPlayer(e, dx, dy, distance) {
    return distance < 0.01 || (e.dirX * dx + e.dirY * dy) >= distance * 0.35;
  }

  function enemyImage(e) {
    var frames = guardFrames[e.kind];
    var dx = player.x - e.x;
    var dy = player.y - e.y;
    var along = e.dirX * dx + e.dirY * dy;
    var across = e.dirX * dy - e.dirY * dx;
    var stride = e.moving && !reduceMotion() ? Math.floor(e.walked * 4) % 2 : 0;
    var profiles = across >= 0 ? profileFrames[e.kind] : mirroredProfileFrames[e.kind];
    if (profiles && Math.abs(across) > Math.abs(along)) return profiles[stride];
    if (frames && (along < 0 || e.moving)) return frames[(along < 0 ? 2 : 0) + stride];
    var image = kindSprites[e.kind];
    return image.complete && image.naturalWidth > 0 ? image : soldierSprite();
  }

  function doorReady() {
    return doorImg.complete && doorImg.naturalWidth > 0;
  }

  function freshEnemies() {
    var list = [];
    var i;
    var src;
    for (i = 0; i < LEVEL.enemies.length; i++) {
      src = LEVEL.enemies[i];
      list.push({
        x: src.x,
        y: src.y,
        kind: src.kind,
        alive: true,
        hp: KINDS[src.kind].hp,
        bob: src.bob,
        cool: 0,
        aim: 0,
        dirX: 0,
        dirY: 0,
        walked: src.bob,
        moving: false,
        stun: 0,
        patrolTarget: null,
        patrolPrevious: null,
        office:src.office,
        patrolRandom: mulberry32(i + 1)
      });
    }
    return list;
  }

  function freshPickups() {
    var list = [];
    var i;
    var p;
    for (i = 0; i < LEVEL.pickups.length; i++) {
      p = LEVEL.pickups[i];
      list.push({ x: p.x, y: p.y, kind: p.kind, n: p.n, bob: p.bob });
    }
    return list;
  }

  function aim(dirX, dirY) {
    player.dirX = dirX;
    player.dirY = dirY;
    player.planeX = -dirY * FOV_PLANE;
    player.planeY = dirX * FOV_PLANE;
  }

  function resetPlayer() {
    player.x = 1.5;
    player.y = 1.5;
    aim(LEVEL.faceX, LEVEL.faceY);
  }

  function bulletWord(n) {
    return n === 1 ? 'bullet' : 'bullets';
  }

  function paintIntro() {
    var n = readStartAmmo();
    var raw = livesQuery();
    var line = MAX_HEALTH + ' life points, and ' + n + ' ' + bulletWord(n);
    if (raw != null && /^\d+$/.test(String(raw).trim())) line += ' from the questions';
    loadoutEl.textContent = line + '.';
  }

  function beginRun() {
    window.Field?.begin();
    for(const r of offices){r.warnedAt=null;r.lift=0;MAP[r.y][r.x]=1;}
    rallyPoint = null;
    dispatchesFound = 0;
    hasCellKey = false;
    rudolphFreed = false;
    cellOpenedAt = 0;
    nextGuardStep = 0;
    nextFootstep = 0;
    discovered.clear();
    mapSheet.hidden = true;
    resetPlayer();
    enemies = freshEnemies();
    pickups = freshPickups();
    shots = [];
    bursts = [];
    health = MAX_HEALTH;
    armor = 0;
    ammo = readStartAmmo();
    played = 0;
    cool = 0;
    flash = 0;
    kick = 0;
    shake = 0;
    walk = 0;
    moving = 0;
    hurtT = 0;
    toastT = 0;
    dryNoted = false;
    victorySent = false;
    state = 'play';
    startSheet.hidden = true;
    pauseSheet.hidden = true;
    winSheet.hidden = true;
    loseSheet.hidden = true;
    hintEl.textContent = document.getElementById('corridor-stage-goal').textContent;
    hintEl.hidden = false;
    toastEl.hidden = true;
    renderHud();
    say('Wire room. Health ' + health + '. Bullets ' + ammo + '.');
  }

  function openPause() {
    if (state !== 'play') return;
    state = 'pause';
    pauseSheet.hidden = false;
    releasePad();
  }

  function closePause() {
    if (state !== 'pause') return;
    state = 'play';
    pauseSheet.hidden = true;
    lastFrame = performance.now();
  }

  function giveUp() {
    if (state !== 'pause') return;
    state = 'title';
    pauseSheet.hidden = true;
    startSheet.hidden = false;
    releasePad();
    say('Left the wire room.');
  }

  function releasePad() {
    pad.forward = pad.back = pad.left = pad.right = pad.fire = false;
    var nodes = document.querySelectorAll('.controls button');
    var i;
    for (i = 0; i < nodes.length; i++) nodes[i].classList.remove('held');
  }

  function win() {
    var seconds;
    if (state !== 'play' || !atExit() || !exitUnlocked()) return;
    seconds = Math.max(0, Math.round(played));
    state = 'win';
    releasePad();
    winTimeEl.textContent = 'Through in ' + seconds + ' seconds.';
    winSheet.hidden = false;
    say((gatehouse ? 'Rudolph is free. ' : 'Dispatches secured. ') + seconds + ' seconds.');
    if (!victorySent) {
      victorySent = true;
      window.dispatchEvent(new CustomEvent('listening-wire:complete', {
        detail: { seconds: seconds }
      }));
      if (window.parent !== window) {
        var relay = { type: 'listening-wire:complete', detail: { seconds: seconds } };
        try {
          var relayRun = new URLSearchParams(location.search).get('runId');
          if (relayRun) relay.runId = relayRun;
        } catch (ignoreRelay) {}
        window.parent.postMessage(relay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
      }
    }
  }

  function lose() {
    if (state === 'lose' || state === 'win') return;
    state = 'lose';
    health = 0;
    releasePad();
    var line = window.TrentGameOver('wire', listening ? 0 : gatehouse ? 2 : 1);
    var loseCopy = document.getElementById('lose-copy');
    if (loseCopy) loseCopy.textContent = line;
    loseSheet.hidden = false;
    say('Game over. ' + line);
  }

  function renderHud() {
    healthEl.textContent = String(health);
    armorEl.textContent = armor + ' / ' + MAX_ARMOR;
    bulletsEl.textContent = String(ammo);
  }

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    toastT = 1.6;
    say(text);
  }

  function solid(x, y, radius) {
    var r = radius;
    return cellSolid(x - r, y - r) || cellSolid(x + r, y - r) || cellSolid(x - r, y + r) || cellSolid(x + r, y + r);
  }

  function cellSolid(x, y) {
    var mx = x | 0;
    var my = y | 0;
    if (mx < 0 || my < 0 || mx >= MAP_W || my >= MAP_H) return true;
    return MAP[my][mx] === 1;
  }

  function tryMove(dx, dy) {
    if (!solid(player.x + dx, player.y, 0.16)) player.x += dx;
    if (!solid(player.x, player.y + dy, 0.16)) player.y += dy;
  }

  function turn(a) {
    var c = Math.cos(a);
    var s = Math.sin(a);
    var dx = player.dirX;
    var dy = player.dirY;
    var px = player.planeX;
    var py = player.planeY;
    player.dirX = dx * c - dy * s;
    player.dirY = dx * s + dy * c;
    player.planeX = px * c - py * s;
    player.planeY = px * s + py * c;
  }

  function sees(ex, ey) {
    var dx = player.x - ex;
    var dy = player.y - ey;
    var dist = Math.hypot(dx, dy);
    var steps = (dist / 0.12) | 0;
    var i;
    if (dist < 0.2) return true;
    for (i = 1; i < steps; i++) {
      if (cellSolid(ex + dx * (i / steps), ey + dy * (i / steps))) return false;
    }
    return true;
  }

  function bump(dx, dy) {
    var len = Math.hypot(dx, dy) || 1;
    var ox = -dx / len;
    var oy = -dy / len;
    var step;
    for (step = 0; step < 5; step++) {
      if (!solid(player.x + ox * 0.12, player.y, 0.16)) player.x += ox * 0.12;
      if (!solid(player.x, player.y + oy * 0.12, 0.16)) player.y += oy * 0.12;
    }
    if (!reduceMotion()) shake = 6;
    if (window.TrentSfx) window.TrentSfx.play('body');
    say('A soldier shoved you back.');
  }

  function hurt() {
    if (state !== 'play' || hurtT > 0) return;
    window.Field?.hit(armor>0?'Armor −1':'Health −1');
    var absorbed = armor > 0;
    if (absorbed) armor -= 1;
    else health = Math.max(0, health - 1);
    hurtT = 0.7;
    if (window.TrentSfx) window.TrentSfx.play(Math.random() < 0.5 ? 'grunt' : 'grunt-b');
    if (!reduceMotion()) shake = 8;
    if (health <= 0 && rallyPoint) {
      Object.assign(player, rallyPoint);
      rallyPoint = null;
      health = MAX_HEALTH;
      hurtT = 2;
      shots.length = 0;
      ammo = Math.max(ammo, 8);
      window.Field?.note('Back at the checkpoint');
      return;
    }
    if (health <= 0) {
      lose();
      return;
    }
    showToast(absorbed ? 'Armor absorbed the hit. Armor ' + armor + ' / ' + MAX_ARMOR + '.' : 'Hit. Health ' + health + '.');
  }

  function launchShot(e, kind) {
    var dx = player.x - e.x;
    var dy = player.y - e.y;
    var dist = Math.hypot(dx, dy) || 1;
    shots.push({
      x: e.x + (dx / dist) * 0.38,
      y: e.y + (dy / dist) * 0.38,
      vx: (dx / dist) * kind.shot,
      vy: (dy / dist) * kind.shot,
      life: 2.2
    });
  }

  function trackGuardMovement(e, x, y) {
    var dx = e.x - x;
    var dy = e.y - y;
    var length = Math.hypot(dx, dy);
    e.moving = length > 0.0001;
    if (e.moving) {
      e.dirX = dx / length;
      e.dirY = dy / length;
      e.walked += length;
    }
  }

  function patrol(e, dt) {
    var remaining = WALK_SPEED * ENEMY_SPEED_SCALE * dt;
    if (!e.patrolTarget) {
      e.patrolTarget = { x: Math.floor(e.x) + 0.5, y: Math.floor(e.y) + 0.5 };
    }
    while (remaining > 0) {
      var target = e.patrolTarget;
      var dx = target.x - e.x;
      var dy = target.y - e.y;
      var distance = Math.hypot(dx, dy);
      if (distance > remaining) {
        e.x += dx / distance * remaining;
        e.y += dy / distance * remaining;
        return;
      }
      e.x = target.x;
      e.y = target.y;
      remaining -= distance;
      var exits = PATROL_STEPS.map(function (step) {
        return { x: e.x + step[0], y: e.y + step[1] };
      }).filter(function (next) {
        return !cellSolid(next.x, next.y) && (next.x !== EXIT_X || next.y !== EXIT_Y);
      });
      var previous = e.patrolPrevious;
      var forward = exits.filter(function (next) {
        return !previous || next.x !== previous.x || next.y !== previous.y;
      });
      if (forward.length) exits = forward;
      if (!exits.length) return;
      e.patrolPrevious = target;
      e.patrolTarget = exits[Math.floor(e.patrolRandom() * exits.length)];
    }
  }

  function updateEnemies(dt) {
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (!e.alive) continue;
      var kind = KINDS[e.kind];
      var x = e.x;
      var y = e.y;
      var dx = player.x - x;
      var dy = player.y - y;
      var dist = Math.hypot(dx, dy);
      e.moving = false;
      if(e.office){raiseHatch(e.office,e,dt);continue;}
      e.stun = Math.max(0, e.stun - dt);
      e.cool = Math.max(0, e.cool - dt);

      if (dist < 0.46 && ammo > 0 && e.stun <= 0) {
        bump(dx, dy);
        e.stun = 1.05;
      }
      if (e.stun > 0 || dist >= kind.range + 1.5 || !facingPlayer(e, dx, dy, dist) || !sees(x, y)) {
        e.aim = 0;
        if (e.stun <= 0) {
          patrol(e, dt);
          trackGuardMovement(e, x, y);
        }
        continue;
      }

      e.patrolTarget = null;
      e.patrolPrevious = null;
      e.aim += dt;
      if (dist > 0.01) {
        e.dirX = dx / dist;
        e.dirY = dy / dist;
      }
      if (e.aim > 0.12) {
        var approach = dist > kind.hold + 0.25 ? 1 : e.kind === 2 && dist < kind.hold - 0.7 ? -1 : 0;
        var step = kind.move * ENEMY_SPEED_SCALE * dt * approach;
        var mx = e.dirX * step;
        var my = e.dirY * step;
        if (step && !solid(e.x + mx, e.y, 0.2)) e.x += mx;
        if (step && !solid(e.x, e.y + my, 0.2)) e.y += my;
        trackGuardMovement(e, x, y);
      }

      // Movement sets the visible heading. A guard must face Trent when firing.
      if (!facingPlayer(e, player.x - e.x, player.y - e.y, Math.hypot(player.x - e.x, player.y - e.y))) {
        e.aim = 0;
        continue;
      }
      if (e.cool <= 0 && e.aim >= 2 && dist <= kind.range && sees(e.x, e.y)) {
        // The first shot still comes after the aim. Each shot after that waits twice as long.
        e.cool = kind.wait * 2;
        if (dist < 0.62) hurt();
        else launchShot(e, kind);
        if (state !== 'play') return;
      }
    }
  }

  function panTo(e) {
    var dx=e.x-player.x,dy=e.y-player.y;
    return (dy*player.dirX-dx*player.dirY)/Math.max(.1,Math.hypot(dx,dy));
  }
  function playGuardFootstep() {
    if (!window.TrentSfx || played < nextGuardStep) return;
    var nearest,range=5;
    for(const e of enemies){
      if(!e.alive||!e.moving)continue;
      const d=Math.hypot(player.x-e.x,player.y-e.y);
      if(d<range){range=d;nearest=e;}
    }
    if(!nearest)return;
    nextGuardStep = played + .61;
    window.TrentSfx.play('corridor-step', .8-range*.1,panTo(nearest));
  }

  function updateShots(dt) {
    var i;
    var s;
    var parts;
    var p;
    for (i = shots.length - 1; i >= 0; i--) {
      s = shots[i];
      if (!s) continue;
      s.life -= dt;
      if (s.life <= 0) {
        shots.splice(i, 1);
        continue;
      }
      parts = 4;
      for (p = 0; p < parts; p++) {
        s.x += s.vx * dt / parts;
        s.y += s.vy * dt / parts;
        if (cellSolid(s.x, s.y) || Math.hypot(s.x - player.x, s.y - player.y) < 0.28) {
          var hitPlayer = Math.hypot(s.x - player.x, s.y - player.y) < 0.28;
          shots.splice(i, 1);
          if (hitPlayer) hurt();
          break;
        }
      }
      if (state !== 'play') return;
    }
  }

  function hitEnemy(enemy) {
    enemy.hp -= 1;
    if (enemy.hp <= 0) {
      dropEnemy(enemy);
      return;
    }
    enemy.stun = 0.28;
    bursts.push({ x: enemy.x, y: enemy.y, life: 0.16 });
  }

  function dropEnemy(e) {
    if (!e.alive) return;
    e.alive = false;
    bursts.push({ x: e.x, y: e.y, life: 0.16 });
    pickups.push({ x: e.x, y: e.y, kind: 'ammo', n: 1, bob: e.bob || 0 });
  }

  function removeDead() {
    var i;
    for (i = enemies.length - 1; i >= 0; i--) {
      if (!enemies[i].alive) enemies.splice(i, 1);
    }
  }

  function collectPickups() {
    var i;
    var p;
    for (i = pickups.length - 1; i >= 0; i--) {
      p = pickups[i];
      if (Math.hypot(p.x - player.x, p.y - player.y) > 0.46) continue;
      if (p.kind === 'dispatch') {
        pickups.splice(i, 1);
        dispatchesFound++;
        if (dispatchesFound === Math.ceil(dispatchesNeeded / 2)) {
          rallyPoint = {...player};
          window.Field?.checkpoint();
        }
        if (window.TrentSfx) window.TrentSfx.play('paper');
        showToast('Dispatches: ' + dispatchesFound + '/' + dispatchesNeeded + '.');
        continue;
      }
      if (p.kind === 'key') {
        pickups.splice(i, 1);
        hasCellKey = true;
        rallyPoint = {...player};
        window.Field?.checkpoint();
        if (window.TrentSfx) window.TrentSfx.play('foley-metal-a');
        showToast('Cell key found. Follow the map marker to Rudolph.');
        continue;
      }
      if (p.kind === 'health') {
        if (health < MAX_HEALTH) {
          health += 1;
          if (window.TrentSfx) window.TrentSfx.play('life');
          showToast('Health ' + health + '.');
        } else {
          if (armor >= MAX_ARMOR) continue;
          armor += 1;
          if (window.TrentSfx) window.TrentSfx.play('foley-cloth-b');
          showToast('Body armor ' + armor + ' / ' + MAX_ARMOR + '.');
        }
        pickups.splice(i, 1);
        continue;
      }
      ammo += p.n;
      pickups.splice(i, 1);
      if (window.TrentSfx) window.TrentSfx.play('foley-metal-a');
      dryNoted = false;
      showToast(p.n === 1 ? 'One bullet.' : p.n + ' bullets.');
    }
  }

  function rayWall(angle) {
    var rayDirX = Math.cos(angle);
    var rayDirY = Math.sin(angle);
    var mapX = player.x | 0;
    var mapY = player.y | 0;
    var deltaX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
    var deltaY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);
    var stepX = rayDirX < 0 ? -1 : 1;
    var stepY = rayDirY < 0 ? -1 : 1;
    var sideX = rayDirX < 0 ? (player.x - mapX) * deltaX : (mapX + 1 - player.x) * deltaX;
    var sideY = rayDirY < 0 ? (player.y - mapY) * deltaY : (mapY + 1 - player.y) * deltaY;
    var side = 0;
    var guard = 0;
    var perp;
    while (guard++ < 80) {
      if (sideX < sideY) {
        sideX += deltaX;
        mapX += stepX;
        side = 0;
      } else {
        sideY += deltaY;
        mapY += stepY;
        side = 1;
      }
      if (mapX < 0 || mapY < 0 || mapX >= MAP_W || mapY >= MAP_H || MAP[mapY][mapX] === 1) break;
    }
    perp = side === 0 ? (sideX - deltaX) : (sideY - deltaY);
    return perp > 0 ? perp : 0.05;
  }

  function tryShoot() {
    var aimAngle;
    var wall;
    var best;
    var bestD;
    var n;
    var e;
    var dx;
    var dy;
    var along;
    var perp;
    if (cool > 0 || state !== 'play') return;
    if (ammo <= 0) {
      if (!dryNoted) {
        dryNoted = true;
        showToast('No bullets left.');
      }
      return;
    }
    dryNoted = false;
    ammo -= 1;
    if (window.TrentSfx) window.TrentSfx.play('corridor-shot');
    cool = 0.4;
    flash = 0.08;
    kick = 1;
    aimAngle = Math.atan2(player.dirY, player.dirX);
    wall = rayWall(aimAngle);
    best = null;
    bestD = wall;
    for (n = 0; n < enemies.length; n++) {
      e = enemies[n];
      if (!e.alive || e.office?.lift<1) continue;
      dx = e.x - player.x;
      dy = e.y - player.y;
      along = dx * Math.cos(aimAngle) + dy * Math.sin(aimAngle);
      if (along < 0.3 || along >= bestD) continue;
      perp = Math.abs(dx * Math.sin(aimAngle) - dy * Math.cos(aimAngle));
      if (perp < 0.32) {
        best = e;
        bestD = along;
      }
    }
    if (best) hitEnemy(best);
    hintEl.hidden = true;
  }

  function checkRudolphCell() {
    var cell = LEVEL.cell;
    if (!cell || rudolphFreed) return;
    if (Math.hypot(player.x - cell.x, player.y - cell.y) > 0.46) return;
    if (!hasCellKey) {
      if (toastT <= 0) showToast('Rudolph’s cell is locked. Find the key marked on the map.');
      return;
    }
    rudolphFreed = true;
    cellOpenedAt = played;
    if (window.TrentSfx) {
      window.TrentSfx.play('foley-metal-b');
      window.TrentSfx.play('rudolph-snort', .8);
    }
    showToast('Rudolph is free! Head to the green exit.');
  }

  function exitUnlocked() {
    return gatehouse ? hasCellKey && rudolphFreed : dispatchesFound === dispatchesNeeded;
  }

  function atExit() {
    var ex = player.x | 0;
    var ey = player.y | 0;
    if (ey >= 0 && ex >= 0 && ey < MAP_H && ex < MAP_W && MAP[ey][ex] === 2) return true;
    return Math.hypot(player.x - EXIT_X, player.y - EXIT_Y) < 0.7;
  }

  function update(dt) {
    var speed = WALK_SPEED * dt;
    var turned = false;
    var walked = false;
    var i;
    if (want('left')) {
      turn(-2.35 * dt);
      turned = true;
    }
    if (want('right')) {
      turn(2.35 * dt);
      turned = true;
    }
    if (want('forward')) {
      tryMove(player.dirX * speed, player.dirY * speed);
      walked = true;
    }
    if (want('back')) {
      tryMove(-player.dirX * speed * 0.82, -player.dirY * speed * 0.82);
      walked = true;
    }
    discoverTile();
    moving = walked ? 1 : 0;
    if (walked && !reduceMotion()) walk += dt * 9;
    if (walked && played >= nextFootstep && window.TrentSfx) {
      nextFootstep = played + .42;
      window.TrentSfx.play('corridor-step');
    }
    if (turned || walked) hintEl.hidden = true;
    if (!want('fire')) dryNoted = false;
    if (cool > 0) cool -= dt;
    if (want('fire')) tryShoot();
    if (flash > 0) flash -= dt;
    if (kick > 0) kick = Math.max(0, kick - dt * 5);
    if (shake > 0) shake = Math.max(0, shake - dt * 18);
    if (hurtT > 0) hurtT = Math.max(0, hurtT - dt);
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) toastEl.hidden = true;
    }
    removeDead();
    if (state !== 'play') return;
    collectPickups();
    checkRudolphCell();
    updateEnemies(dt);
    playGuardFootstep();
    if (state !== 'play') return;
    updateShots(dt);
    for (i = bursts.length - 1; i >= 0; i--) {
      bursts[i].life -= dt;
      if (bursts[i].life <= 0) bursts.splice(i, 1);
    }
    if (state === 'play' && atExit()) {
      if (exitUnlocked()) win();
      else if (toastT <= 0) {
        showToast(gatehouse ? 'Exit locked. Free Rudolph first.' :
          'Exit locked. Dispatches: ' + dispatchesFound + '/' + dispatchesNeeded + '.');
      }
    }
  }

  function sample(tex, u, v, shade, fog, di) {
    var tx;
    var ty;
    var ti;
    var r;
    var g;
    var b;
    if (!tex) {
      r = 150;
      g = 140;
      b = 120;
    } else {
      tx = (u * tex.w) | 0;
      ty = (v * tex.h) | 0;
      if (tx < 0) tx = 0;
      if (ty < 0) ty = 0;
      if (tx >= tex.w) tx = tex.w - 1;
      if (ty >= tex.h) ty = tex.h - 1;
      ti = (ty * tex.w + tx) * 4;
      r = tex.data[ti];
      g = tex.data[ti + 1];
      b = tex.data[ti + 2];
    }
    r = r * shade * (1 - fog) + 78 * fog;
    g = g * shade * (1 - fog) + 74 * fog;
    b = b * shade * (1 - fog) + 64 * fog;
    pix[di] = r < 0 ? 0 : r > 255 ? 255 : r;
    pix[di + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    pix[di + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    pix[di + 3] = 255;
  }

  function paintWorld() {
    var dirX = player.dirX;
    var dirY = player.dirY;
    var planeX = player.planeX;
    var planeY = player.planeY;
    var y;
    var x;
    var ceiling;
    var row;
    var fog;
    var stepX;
    var stepY;
    var fx;
    var fy;
    var cx;
    var cy;
    var heat = !rudolphFreed ? 4 : reduceMotion() ? 0 : Math.max(0, 4 - Math.floor((played - cellOpenedAt) * 3));
    var fanFrame = reduceMotion() ? 0 : Math.floor(played * 5) % 6;
    // Moving slats of light are anchored to the floor, even as the camera turns.
    const sway=reduceMotion()?0:.15*Math.sin(played*1.9);
    var dialFrame = reduceMotion() ? 2 : Math.round(2 + Math.sin(played * 1.6) * 2);
    for (y = 0; y < BUF_H; y++) {
      ceiling = y < horizon;
      row = ceiling ? (horizon - y) : (y - horizon);
      if (row < 1) row = 1;
      row = (0.5 * BUF_H) / row;
      fog = row / (row + 16);
      if (fog > 0.42) fog = 0.42;
      stepX = row * (2 * planeX) / BUF_W;
      stepY = row * (2 * planeY) / BUF_W;
      fx = player.x + row * (dirX - planeX);
      fy = player.y + row * (dirY - planeY);
      for (x = 0; x < BUF_W; x += 2) {
        var floorX = Math.floor(fx);
        var floorY = Math.floor(fy);
        cx = fx - floorX;
        cy = fy - floorY;
        if (cx < 0) cx += 1;
        if (cy < 0) cy += 1;
        var di = (y * BUF_W + x) * 4;
        var surface = ceiling ? ceilTex : floorTiles[tileVariant(floorX, floorY)] || floorTex;
        if (!ceiling && !listening && floorX >= 0 && floorX < MAP_W) {
          var detail = sceneryFloors[floorY * MAP_W + floorX];
          if (detail) {
            surface = (gatehouse ? sceneryTextures.straw?.[detail === 1 ? heat : Math.max(0, heat - 2)] :
              sceneryTextures.drain) || surface;
          }
        }
        const slat=fx+fy*.35+sway;
        const shadeFloor=slat-Math.floor(slat)<.24 ? .74 : 1;
        sample(surface, cx, cy, ceiling ? 0.92 : shadeFloor, fog, di);
        pix[di + 4] = pix[di];
        pix[di + 5] = pix[di + 1];
        pix[di + 6] = pix[di + 2];
        pix[di + 7] = 255;
        fx += stepX * 2;
        fy += stepY * 2;
      }
    }

    for (x = 0; x < BUF_W; x++) {
      var cameraX = 2 * x / BUF_W - 1;
      var rayDirX = dirX + planeX * cameraX;
      var rayDirY = dirY + planeY * cameraX;
      var mapX = player.x | 0;
      var mapY = player.y | 0;
      var deltaX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      var deltaY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);
      var stepXi = rayDirX < 0 ? -1 : 1;
      var stepYi = rayDirY < 0 ? -1 : 1;
      var sideX = rayDirX < 0 ? (player.x - mapX) * deltaX : (mapX + 1 - player.x) * deltaX;
      var sideY = rayDirY < 0 ? (player.y - mapY) * deltaY : (mapY + 1 - player.y) * deltaY;
      var side = 0;
      var guard = 0;
      var perp;
      var wallX;
      var lineH;
      var drawStart;
      var drawEnd;
      var shade;
      var texStep;
      var texPos;
      var v;
      let shutter=null;
      while (guard++ < 80) {
        if (sideX < sideY) {
          sideX += deltaX;
          mapX += stepXi;
          side = 0;
        } else {
          sideY += deltaY;
          mapY += stepYi;
          side = 1;
        }
        if (mapX < 0 || mapY < 0 || mapX >= MAP_W || mapY >= MAP_H)break;
        if(MAP[mapY][mapX]===1){
          const hatch=doorCells.get(mapY*MAP_W+mapX);
          if(!hatch?.lift||!hatchTexture)break;
          // Cast through the opening for the real room depth, then overlay the raised panel.
          const depth=Math.max(.05,side?sideY-deltaY:sideX-deltaX);
          let u=side?player.x+depth*rayDirX:player.y+depth*rayDirY;
          u-=Math.floor(u);
          if(side?rayDirY<0:rayDirX>0)u=1-u;
          shutter={u,depth,lift:hatch.lift,shade:side?.86:1};
        }
      }
      perp = side === 0 ? (sideX - deltaX) : (sideY - deltaY);
      if (perp < 0.05) perp = 0.05;
      zbuf[x] = perp;
      if (side === 0) wallX = player.y + perp * rayDirY;
      else wallX = player.x + perp * rayDirX;
      wallX -= Math.floor(wallX);
      if (side === 0 && rayDirX > 0) wallX = 1 - wallX;
      if (side === 1 && rayDirY < 0) wallX = 1 - wallX;
      lineH = (BUF_H / perp) | 0;
      drawStart = ((-lineH / 2) + horizon) | 0;
      drawEnd = ((lineH / 2) + horizon) | 0;
      if (drawStart < 0) drawStart = 0;
      if (drawEnd >= BUF_H) drawEnd = BUF_H - 1;
      shade = (side ? 0.86 : 1);
      fog = perp / (perp + 11);
      if (fog > 0.4) fog = 0.4;
      texStep = 1 / lineH;
      texPos = (drawStart - horizon + lineH / 2) * texStep;
      var face = side === 0 ? (stepXi > 0 ? 0 : 2) : (stepYi > 0 ? 1 : 3);
      var wall = wallTiles[tileVariant(mapX, mapY)] || wallTex;
      var approachX = mapX - (side === 0 ? stepXi : 0);
      var approachY = mapY - (side === 1 ? stepYi : 0);
      if (landmarkTex && landmarkCells.has(approachY * MAP_W + approachX)) wall = landmarkTex;
      var faceKey = (approachY * MAP_W + approachX) * 4 + face;
      var paintedLandmark = paintedLandmarkFaces.get(faceKey);
      wall = paintedWallTiles[paintedLandmark] || wall;
      const sector=divisions[approachY*MAP_W+approachX];
      const roomPanel=approachX>=maze.width||approachY>=maze.height;
      if((roomPanel||paintedLandmark===undefined||paintedLandmark<6)&&!landmarkCells.has(approachY*MAP_W+approachX)){
        wall=(roomPanel||(approachX+approachY+face)%3!==1?
          departmentPanel(sector):paintedWallTiles[26+sector*2+face%2])||wall;
      }
      var decoration = sceneryFaces.get(faceKey);
      if (decoration && !roomPanel) {
        var variant = decoration.type === 'vent' ? fanFrame : decoration.type === 'radio' ? dialFrame : decoration.index;
        wall = sceneryTextures[decoration.type]?.[variant] || wall;
      }
      var cell = LEVEL.cell;
      if (cell && mapX === cell.wallX && mapY === cell.wallY &&
        approachX === Math.floor(cell.x) && approachY === Math.floor(cell.y)) {
        var reveal = rudolphFreed ? Math.min(1, (played - cellOpenedAt) / .45) : 0;
        if (rudolphFreed && reduceMotion()) reveal = 1;
        wall = (wallX < reveal ? openCellTex : closedCellTex) || wall;
      }
      const hatch=doorCells.get(mapY*MAP_W+mapX);
      if(hatch)wall=hatchTexture||wall;
      for (y = drawStart; y <= drawEnd; y++) {
        v = texPos;
        if (v < 0) v = 0;
        if (v > 0.999) v = 0.999;
        texPos += texStep;
        sample(wall, wallX, v, shade, fog, (y * BUF_W + x) * 4);
      }
      if(shutter){
        const h=BUF_H/shutter.depth,top=horizon-h/2;
        const end=Math.min(BUF_H,top+(1-shutter.lift)*h);
        for(y=Math.max(0,Math.ceil(top));y<end;y++){
          sample(hatchTexture,shutter.u,(y-top)/h+shutter.lift,shutter.shade,Math.min(.4,shutter.depth/(shutter.depth+11)),(y*BUF_W+x)*4);
        }
      }
    }
    bctx.putImageData(frame, 0, 0);
  }

  function drawBillboard(image, wx, wy, heightScale, widthMul, alpha, lift) {
    var dx;
    var dy;
    var det;
    var tx;
    var ty;
    var screenX;
    var spriteH;
    var spriteW;
    var left;
    var top;
    var floorY;
    var col;
    var run;
    if (!image || !image.width || alpha <= 0.02) return;
    dx = wx - player.x;
    dy = wy - player.y;
    det = player.planeX * player.dirY - player.dirX * player.planeY;
    if (Math.abs(det) < 1e-6) return;
    tx = (player.dirY * dx - player.dirX * dy) / det;
    ty = (-player.planeY * dx + player.planeX * dy) / det;
    if (ty < 0.08) return;
    screenX = (BUF_W / 2) * (1 + tx / ty);
    spriteH = Math.abs(BUF_H / ty) * heightScale;
    spriteW = spriteH * (image.width / image.height) * widthMul;
    left = screenX - spriteW / 2;
    floorY = horizon + (0.5 * BUF_H) / ty;
    top = floorY - spriteH - (lift || 0) * BUF_H / ty;
    ctx.save();
    ctx.globalAlpha = alpha;
    col = Math.max(0, left) | 0;
    var end = Math.min(BUF_W - 1, left + spriteW) | 0;
    while (col <= end) {
      while (col <= end && !(ty < zbuf[col] - 0.04)) col++;
      run = col;
      while (col <= end && ty < zbuf[col] - 0.04) col++;
      if (col > run) {
        ctx.drawImage(
          image,
          ((run - left) / spriteW) * image.width,
          0,
          Math.max(0.01, ((col - run) / spriteW) * image.width),
          image.height,
          run,
          top,
          col - run,
          spriteH
        );
      }
    }
    ctx.restore();
  }

  function drawSprites() {
    var list = [];
    var i;
    var e;
    var p;
    var bob = reduceMotion() ? 0 : 1;
    for (var point = 0; point < steamPoints.length; point++) {
      var steam = steamPoints[point];
      var dx = steam.x - player.x, dy = steam.y - player.y;
      var distance = dx * dx + dy * dy;
      if (distance < .22 || distance > 30) continue;
      var drift = bob ? (played * .35 + point * .31) % 1 : .4;
      list.push({
        img: vaporImg, x: steam.x, y: steam.y, h: .24 + drift * .21,
        w: 1.5, a: .26 * Math.sin(Math.PI * drift), lift: .47 + drift * .19, d: distance
      });
    }
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i];
      if (!e.alive) continue;
      if(e.office?.lift<1)continue;
      list.push({
        img: enemyImage(e),
        x: e.x,
        y: e.y,
        h: KINDS[e.kind].h,
        w: 1,
        a: 1,
        d: (e.x - player.x) * (e.x - player.x) + (e.y - player.y) * (e.y - player.y)
      });
      if (e.aim > 0) {
        list.push({
          img: alertImg, x: e.x, y: e.y, h: 0.14, w: 1, a: 1,
          lift: KINDS[e.kind].h + 0.04, d: list[list.length - 1].d
        });
      }
    }
    for (i = 0; i < pickups.length; i++) {
      p = pickups[i];
      list.push({
        img: p.kind === 'dispatch' ? dispatchImg :
          p.kind === 'key' ? cellKeyImg :
          p.kind === 'health' ? (health === MAX_HEALTH && armorImg.naturalWidth ? armorImg : medkitImg.naturalWidth ? medkitImg : kitImg) :
            (bulletImg.naturalWidth ? bulletImg : bulletFallback),
        x: p.x,
        y: p.y + (bob ? Math.sin(played * 2 + p.bob) * 0.04 : 0),
        h: 0.34,
        w: 1,
        a: 1,
        d: (p.x - player.x) * (p.x - player.x) + (p.y - player.y) * (p.y - player.y)
      });
    }
    for (i = 0; i < shots.length; i++) {
      list.push({
        img: shotImg,
        x: shots[i].x,
        y: shots[i].y,
        h: 0.31,
        lift: 0.39,
        w: 1,
        a: 1,
        d: (shots[i].x - player.x) * (shots[i].x - player.x) + (shots[i].y - player.y) * (shots[i].y - player.y)
      });
    }
    for (i = 0; i < bursts.length; i++) {
      list.push({
        img: rifleFlashImg.naturalWidth?rifleFlashImg:burstImg,
        x: bursts[i].x,
        y: bursts[i].y,
        h: 0.55,
        w: 1,
        a: Math.max(0, bursts[i].life / 0.16),
        d: (bursts[i].x - player.x) * (bursts[i].x - player.x) + (bursts[i].y - player.y) * (bursts[i].y - player.y)
      });
    }
    var departure = played - cellOpenedAt;
    if (gatehouse && rudolphFreed && departure >= .45 && departure < 1.8 && rudolphImg.naturalWidth) {
      var cell = LEVEL.cell;
      var progress = reduceMotion() ? 0 : (departure - .45) / 1.35;
      var x = cell.x + (player.x - cell.x) * progress * .26;
      var y = cell.y + (player.y - cell.y) * progress * .26;
      list.push({
        img: rudolphImg, x: x, y: y, h: .59, w: 1.27,
        a: Math.min(1, (1.8 - departure) * 3),
        lift: reduceMotion() ? 0 : Math.abs(Math.sin(departure * 13)) * .04,
        d: (x - player.x) * (x - player.x) + (y - player.y) * (y - player.y)
      });
    }
    if (doorReady()) {
      list.push({
        img: doorImg,
        x: EXIT_X,
        y: EXIT_Y,
        h: 0.98,
        w: 0.58,
        a: 1,
        d: (EXIT_X - player.x) * (EXIT_X - player.x) + (EXIT_Y - player.y) * (EXIT_Y - player.y)
      });
    }
    list.sort(function (a, b) { return b.d - a.d; });
    for (i = 0; i < list.length; i++) {
      drawBillboard(list[i].img, list[i].x, list[i].y, list[i].h, list[i].w, list[i].a, list[i].lift);
    }
  }

  function drawGun() {
    var bob = reduceMotion() ? 0 : Math.sin(walk) * 7 * moving;
    var lift = kick * (reduceMotion() ? 10 : 26);
    if (rifleImg.naturalWidth) {
      var height = cssH * 0.39;
      var width = height * rifleImg.naturalWidth / rifleImg.naturalHeight;
      var top = cssH - height + bob + lift;
      var center = cssW * 0.56;
      var motion = !reduceMotion();
      var firedPose = motion && kick > .68 && rifleKickImg.naturalWidth;
      var settlingPose = motion && !firedPose && kick > .18 && rifleSettleImg.naturalWidth;
      var pose = firedPose ? rifleKickImg : settlingPose ? rifleSettleImg : rifleImg;
      ctx.drawImage(pose, center - width / 2, top, width, height);
      if (motion && flash > 0 && rifleFlashImg.naturalWidth) {
        var flashSize = Math.min(68, height * .54) * (.65 + flash * 4);
        ctx.save();
        ctx.globalAlpha = Math.min(1, flash * 15);
        var muzzleY = top + height * (settlingPose ? .22 : .045);
        ctx.drawImage(rifleFlashImg, center - flashSize / 2, muzzleY - flashSize * .65, flashSize, flashSize);
        ctx.restore();
      } else if (flash > 0) {
        ctx.fillStyle = 'rgba(255, 214, 120, 0.9)';
        ctx.beginPath();
        ctx.arc(center - width * .015, top + 4, 10 + flash * 40, 0, Math.PI * 2);
        ctx.fill();
      }
      var eject = (.7 - kick) / .52;
      if (motion && eject > 0 && eject < 1 && rifleCaseImg.naturalWidth) {
        var caseWidth = Math.min(19, height * .14);
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - eject) * 3);
        ctx.translate(center + width * (.13 + eject * .38), top + height * (.51 - .28 * Math.sin(eject * Math.PI)));
        ctx.rotate(eject * Math.PI * 2.1);
        ctx.drawImage(rifleCaseImg, -caseWidth / 2, -caseWidth / 4, caseWidth, caseWidth / 2);
        ctx.restore();
      }
      return;
    }
    ctx.save();
    ctx.translate(cssW * 0.58, cssH * 0.98 + bob + lift);
    ctx.rotate(-0.42 - kick * 0.08);
    ctx.fillStyle = '#d7b394';
    ctx.beginPath();
    ctx.ellipse(18, 8, 26, 18, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b3e22';
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.quadraticCurveTo(70, -6, 118, -18);
    ctx.lineTo(118, 2);
    ctx.quadraticCurveTo(70, 16, -4, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3c4650';
    ctx.fillRect(108, -22, 108, 12);
    ctx.fillStyle = '#8d7344';
    ctx.fillRect(96, -16, 22, 16);
    if (flash > 0) {
      ctx.fillStyle = 'rgba(255, 214, 120, 0.9)';
      ctx.beginPath();
      ctx.arc(214, -16, 16 + flash * 40, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCrosshair() {
    var x = cssW * 0.5;
    var y = cssH * 0.46;
    ctx.strokeStyle = 'rgba(247, 236, 214, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x - 4, y);
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + 10, y);
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x, y - 4);
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 10);
    ctx.stroke();
  }

  function drawBearing(){
    const target=pickups.filter(p=>p.kind==='dispatch'||p.kind==='key')
      .sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0]
      ||(gatehouse&&!rudolphFreed?LEVEL.cell:{x:EXIT_X,y:EXIT_Y});
    if(!target)return;
    const dx=target.x-player.x,dy=target.y-player.y;
    const angle=Math.atan2(dy,dx)-Math.atan2(player.dirY,player.dirX);
    const label=target.kind==='dispatch'?'Papers':target.kind==='key'?'Key':target===LEVEL.cell?'Cell':'Exit';
    ctx.save();ctx.translate(cssW*.5,cssH-26);
    ctx.fillStyle='#0a202ee8';ctx.fillRect(-54,-18,108,36);
    ctx.fillStyle='#ffe1a2';ctx.font='bold 13px system-ui';ctx.textAlign='center';
    ctx.fillText(label+' '+Math.ceil(Math.hypot(dx,dy)),13,5);
    ctx.translate(-34,0);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.fill();ctx.restore();
  }
  function corridorLight(){
    const t=reduceMotion()?0:played;
    const flicker=.13+.02*Math.sin(t*13)+.03*Math.sin(t*4);
    const glow=ctx.createRadialGradient(cssW*.48,0,1,cssW*.48,0,cssH*.92);
    glow.addColorStop(0,gatehouse?'rgba(104,208,255,'+flicker+')':'rgba(255,202,119,'+flicker+')');
    glow.addColorStop(1,'#08182733');
    ctx.fillStyle=glow;ctx.fillRect(0,0,cssW,cssH);
    const sweep=ctx.createLinearGradient(0,0,cssW,0);
    const x=.5+.27*Math.sin(t*.68+player.dirX);
    sweep.addColorStop(x-.16,'#060f1b00');sweep.addColorStop(x,'#060f1b32');sweep.addColorStop(x+.16,'#060f1b00');
    ctx.fillStyle=sweep;ctx.fillRect(0,0,cssW,cssH);
  }
  function render() {
    var mag = reduceMotion() ? 0 : shake;
    paintWorld();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#141810';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buf, mag * Math.sin(played * 40) * 0.4, mag * 0.3, cssW, cssH);
    // Keep the wall depth test in ray columns, but paint actors at screen resolution.
    ctx.save();
    ctx.translate(mag*Math.sin(played*40)*.4,mag*.3);
    ctx.scale(cssW/BUF_W,cssH/BUF_H);
    drawSprites();
    ctx.restore();
    var vg = ctx.createRadialGradient(cssW * 0.5, cssH * 0.46, cssH * 0.2, cssW * 0.5, cssH * 0.46, cssH * 0.72);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(12, 14, 10, 0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, cssW, cssH);
    if (hurtT > 0) {
      ctx.fillStyle = 'rgba(255, 244, 214, ' + Math.min(0.42, hurtT * 0.7) + ')';
      ctx.fillRect(0, 0, cssW, cssH);
    }
    corridorLight();
    drawCrosshair();
    drawGun();
    if(state==='play')drawBearing();
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    // Scale the ray-casting buffer too. The HUD still renders at canvas resolution.
    var quality = window.Field?.density ?? Infinity;
    var nextWidth = quality <= 1.25 ? 384 : quality <= 1.5 ? 448 : 560;
    if (nextWidth !== BUF_W) {
      BUF_W = buf.width = nextWidth;
      BUF_H = buf.height = Math.round(nextWidth * 314 / 560);
      horizon = BUF_H * .46;
      frame = bctx.createImageData(BUF_W, BUF_H);
      pix = frame.data;
      zbuf = new Float32Array(BUF_W);
    }
  }

  function want(name) {
    return !!(pad[name] || key[name]);
  }

  function loop(now) {
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (window.Field?.tick(now, state==='play', state==='pause',render)) {
      requestAnimationFrame(loop);
      return;
    }
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (state === 'play') {
      played += dt;
      update(dt);
    }
    renderHud();
    render();
    requestAnimationFrame(loop);
  }

  function portraitWanted() {
    return window.TrentOrientation.blocked(true);
  }

  function syncPortrait() {
    var show = portraitWanted();
    portraitEl.hidden = !show || window.TrentOrientation.embedded;
    if (show && state === 'play') {
      rotateHold = true;
      openPause();
    } else if (!show && rotateHold && state === 'pause') {
      rotateHold = false;
      closePause();
    }
  }

  function bindHold(id, name) {
    var btn = document.getElementById(id);
    btn.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      event.preventDefault();
      pad[name] = true;
      btn.classList.add('held');
      if (btn.setPointerCapture) btn.setPointerCapture(event.pointerId);
    });
    function up(event) {
      if (event.pointerId != null && btn.hasPointerCapture && btn.hasPointerCapture(event.pointerId)) {
        btn.releasePointerCapture(event.pointerId);
      }
      pad[name] = false;
      btn.classList.remove('held');
    }
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }

  bindHold('forward', 'forward');
  bindHold('back', 'back');
  bindHold('turn-left', 'left');
  bindHold('turn-right', 'right');
  bindHold('fire', 'fire');

  window.addEventListener('keydown', function (event) {
    var moveKey = true;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === 'play') openPause();
      else if (state === 'pause') closePause();
      else if (state === 'map') closeMap();
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') key.forward = true;
    else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') key.back = true;
    else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') key.left = true;
    else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') key.right = true;
    else if (event.key === ' ' || event.key === 'Enter') key.fire = true;
    else moveKey = false;
    if (moveKey) event.preventDefault();
  });

  window.addEventListener('keyup', function (event) {
    if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') key.forward = false;
    else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') key.back = false;
    else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') key.left = false;
    else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') key.right = false;
    else if (event.key === ' ' || event.key === 'Enter') key.fire = false;
  });

  window.addEventListener('blur', releasePad);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) openPause();
  });
  window.addEventListener('pagehide', function () { openPause(); });

  document.getElementById('map').addEventListener('click', openMap);
  document.getElementById('close-map').addEventListener('click', closeMap);
  document.getElementById('start').addEventListener('click', beginRun);
  document.getElementById('resume').addEventListener('click', closePause);
  document.getElementById('give-up').addEventListener('click', giveUp);
  document.getElementById('retry').addEventListener('click', beginRun);
  document.getElementById('again').addEventListener('click', beginRun);
  document.getElementById('pause').addEventListener('click', function () {
    if (state === 'play') openPause();
    else if (state === 'pause') closePause();
  });
  window.TrentOrientation.subscribe(syncPortrait);
  window.addEventListener('resize', function () {
    resize();
    syncPortrait();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      resize();
      syncPortrait();
    });
  }

  // Extend the east and south edges without cutting passages through the mission.
  var offices=[], doorCells=new Map(), divisions, hatchTexture;
  function buildOffices(){
    const oldW=MAP_W,oldH=MAP_H;
    MAP_W+=3;MAP_H+=3;
    for(const row of MAP)row.push(1,1,1);
    while(MAP.length<MAP_H)MAP.push(Array(MAP_W).fill(1));
    sceneryFloors=new Uint8Array(MAP_W*MAP_H);
    divisions=new Uint8Array(MAP_W*MAP_H);
    const offset=listening?0:gatehouse?2:1;
    for(let y=1;y<oldH-1;y++)for(let x=1;x<oldW-1;x++){
      divisions[y*MAP_W+x]=(offset+Math.floor(x/6)+Math.floor(y/5)*2)%4;
    }
    for(const south of [true,false]){
      for(let k=3;k<(south?oldW:oldH)-2;k+=6){
        const dx=south?0:1,dy=1-dx;
        const x=south?k:oldW-1,y=south?oldH-1:k;
        if(MAP[y-dy][x-dx]!==0||LEVEL.cell?.wallX===x&&LEVEL.cell.wallY===y)continue;
        const type=(offices.length+offset)%4;
        const room={x,y,dx,dy,type,lift:0};
        const index=LEVEL.enemies.findIndex((e,i)=>i%4===2&&!e.office);
        if(index<0)continue;
        for(let deep=1;deep<=2;deep++)for(let across=-1;across<=1;across++){
          const col=x+deep*dx+across*dy,row=y+deep*dy+across*dx;
          MAP[row][col]=0;divisions[row*MAP_W+col]=type;
        }
        Object.assign(LEVEL.enemies[index],{office:room,x:x+.5+dx*1.65,y:y+.5+dy*1.65});
        LEVEL.pickups.push({x:x+.5+dx*2+dy,y:y+.5+dy*2+dx,kind:'ammo',n:2,bob:0});
        offices.push(room);doorCells.set(y*MAP_W+x,room);
      }
    }
  }
  function raiseHatch(room,e,dt){
    const hallX=room.x+.5-room.dx,hallY=room.y+.5-room.dy;
    if(!room.lift){
      if(Math.hypot(player.x-hallX,player.y-hallY)>2.8||!sees(hallX,hallY))return;
      if(room.warnedAt==null){
        room.warnedAt=played;
        window.TrentSfx?.play('mac-growl',.9,panTo(e));
        window.Field?.note('Mac growls · '+(panTo(e)<-.22?'Door on the left':panTo(e)>.22?'Door on the right':'Door ahead'),940);
        room.warning=.85;
      }
      room.warning-=dt;
      if(room.warning>0)return;
      window.TrentSfx?.play('depot-shutter',.65,panTo(e));
    }
    room.lift=Math.min(1,room.lift+dt*1.35);
    e.cool=.7;
    if(room.lift<1)return;
    MAP[room.y][room.x]=0;
    const step=Math.min(dt*1.85,Math.hypot(hallX-e.x,hallY-e.y));
    e.x-=step*room.dx;e.y-=step*room.dy;
    e.dirX=-room.dx;e.dirY=-room.dy;e.moving=true;e.walked+=step;
    if(Math.hypot(hallX-e.x,hallY-e.y)<.04||Math.hypot(player.x-e.x,player.y-e.y)<1.55){e.office=null;e.cool=.75;}
  }
  // Animate instruments in texture space so the moving parts follow wall perspective.
  const panelSource=new Image(), panelSize=320;
  const panelDeck=document.createElement('canvas');
  panelDeck.width=panelDeck.height=panelSize;
  const panelCtx=panelDeck.getContext('2d',{willReadFrequently:true});
  const panels=[],lastPaint=[];
  panelSource.src='art/departments.webp';
  loadTex('art/door.webp',tex=>hatchTexture=tex);
  function departmentPanel(type){
    if(!panelSource.naturalWidth)return null;
    const frame=reduceMotion()?0:Math.floor(played*10);
    if(lastPaint[type]===frame)return panels[type];
    lastPaint[type]=frame;
    const w=panelSource.naturalWidth/2,t=frame*.1,c=panelCtx;
    const sx=type%2*w,sy=Math.floor(type/2)*w;
    c.save();c.scale(panelSize/w,panelSize/w);
    c.drawImage(panelSource,sx,sy,w,w,0,0,w,w);
    function lamp(x,y,r,alpha){
      const aura=c.createRadialGradient(x,y,1,x,y,r);
      aura.addColorStop(0,'rgba(255,196,87,'+alpha+')');aura.addColorStop(1,'#ffbf4600');
      c.fillStyle=aura;c.fillRect(x-r,y-r,2*r,2*r);
    }
    const light=[[106,111],[323,49],[104,112],[313,78]][type];
    lamp(...light,170,.24+.14*Math.sin(t*8)+.06*Math.sin(t*27));
    if(type===0){
      c.strokeStyle='#dafa9b';c.lineWidth=4;
      c.beginPath();c.moveTo(110,373);c.lineTo(110+29*Math.cos(t*3),373+29*Math.sin(t*3));c.stroke();
      const a=Math.sin(t*5)*.83;
      c.strokeStyle='#261618';c.beginPath();c.moveTo(488,286);c.lineTo(488+Math.sin(a)*51,286-50*Math.cos(a));c.stroke();
      for(let i=0;i<4;i++)lamp(518+i*14,326,16,.48+.45*Math.sin(t*5+i));
    }else if(type===2){
      c.save();c.translate(128,229);c.rotate(Math.sin(t*1.35)*1.1);
      c.beginPath();c.arc(0,0,49,0,7);c.clip();
      c.drawImage(panelSource,sx+77,sy+178,102,102,-51,-51,102,102);c.restore();
      for(let j=0;j<5;j++){
        const phase=(t*.6+j/5)%1;
        const x=405+phase*80+Math.sin(t*4+j)*8,y=239-phase*115;
        const puff=c.createRadialGradient(x,y,0,x,y,13+phase*46);
        puff.addColorStop(0,'rgba(236,241,248,'+(.45*(1-phase))+')');puff.addColorStop(1,'#ebeef000');
        c.fillStyle=puff;c.fillRect(x-60,y-60,120,120);
      }
      lamp(346,462,130,.53+.16*Math.cos(t*17));
      c.fillStyle='#ffda54';c.fillRect(503,307+18*Math.sin(t*2),6,29-18*Math.sin(t*2));
    }else if(type===1)lamp(509,387,104,.26+.08*Math.cos(t*4));
    else{
      c.fillStyle='#fff9';for(let i=0;i<40;i++)c.fillRect(432+i*41%166,84+(i*23+t*39)%184,3,4);
    }
    c.restore();
    return panels[type]={data:c.getImageData(0,0,panelSize,panelSize).data,w:panelSize,h:panelSize};
  }
  LEVEL = makeLevel();
  MAP = LEVEL.map;
  buildOffices();
  EXIT_X = LEVEL.exitX;
  EXIT_Y = LEVEL.exitY;
  landmarkCells = new Set([Math.floor(EXIT_Y) * MAP_W + Math.floor(EXIT_X)]);
  LEVEL.pickups.forEach(function (pickup) {
    if (pickup.kind === 'dispatch' || pickup.kind === 'key') {
      landmarkCells.add(Math.floor(pickup.y) * MAP_W + Math.floor(pickup.x));
    }
  });
  var vaporImg = document.createElement('canvas');
  vaporImg.width = 96;
  vaporImg.height = 64;
  var vapor = vaporImg.getContext('2d');
  vapor.scale(1.5, 1);
  var mist = vapor.createRadialGradient(32, 32, 0, 32, 32, 32);
  mist.addColorStop(0, 'rgba(214,229,229,.76)');
  mist.addColorStop(1, 'rgba(214,229,229,0)');
  vapor.fillStyle = mist;
  vapor.fillRect(0, 0, 64, 64);
  placeScenery();
  placePaintedLandmarks();
  enemies = freshEnemies();
  pickups = freshPickups();
  paintIntro();
  resize();
  syncPortrait();
  renderHud();
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
