/* D-Day prologue. Walk Trent from the landing craft to the seawall.
   Painted sprites in art/. Layout is documented in art/ART-SOURCES.md.

   Walk speed is 360, one and a half times the previous 240. An open beach
   is a short run. Waves, mines, and soldiers make a careful crossing longer. */
'use strict';

(function () {
  var canvas = document.getElementById('beach');
  var ctx = canvas.getContext('2d');
  var distanceEl = document.getElementById('distance');
  var marksEl = document.getElementById('marks');
  var pauseBtn = document.getElementById('pause');
  var braceBtn = document.getElementById('brace');
  var fireBtn = document.getElementById('fire');
  var hintEl = document.getElementById('hint');
  var movementNote = document.getElementById('movement-note');
  var contactObstacle = null;
  var movementNotice = '';
  var guideActive = false;
  var startSheet = document.getElementById('start-sheet');
  var pauseSheet = document.getElementById('pause-sheet');
  var loseSheet = document.getElementById('lose-sheet');
  var winSheet = document.getElementById('win-sheet');
  var winTimeEl = document.getElementById('win-time');
  var winHoldEl = document.getElementById('win-hold');
  var portraitEl = document.getElementById('portrait');
  var statusEl = document.getElementById('status');

  var BEACH_W = 840;
  var RADIUS = 18;
  var MIN_X = 280;
  var START_X = 430;
  var START_Y = 340;
  var GOAL_X = 6960;
  var SPEED = 450;
  var SHOT_SPEED = 700;
  var FIRE_GAP = 0.42;
  var STAB_TIME = 0.34;
  var STAB_REACH = 40;
  var SOLDIER_RANGE = 640;
  var TOTAL_METERS = 80;
  var stage = new URLSearchParams(location.search).get('stage');
  var rally = stage === 'ramp-and-rally';
  var breach = stage === 'through-the-seawall';
  var dispatches = [];
  var STUMBLE_TIME = 1.05;
  var START_AMMO = 10;
  var AMMO_PER_PICKUP = 2;
  var SURF_SPEED = 220;
  var SURF_VOLUME_SCALE = 1.5;
  var SURF_TEXTURE_SCALE = 4;
  var SURF_ART_WIDTH = 128;
  var SURF_ART_CREST_OFFSET = SURF_ART_WIDTH / 4;

  var obstacles = [];
  var wireGaps = [];
  var waves = [];

  var smokes = [
    { x: 2680, w: 920 },
    { x: 4760, w: 860 }
  ];

  var mines = [
    { x: 1560, y: 204, r: 16 },
    { x: 2520, y: 214, r: 16 },
    { x: 3080, y: 118, r: 16 },
    { x: 4200, y: 78, r: 16 },
    { x: 5100, y: 150, r: 16 },
    { x: 6100, y: 72, r: 16 }
  ];
  var packs = [
    { x: 2060, y: 42, r: 14 },
    { x: 3580, y: 228, r: 14 },
    { x: 5980, y: 48, r: 14 }
  ];
  if (rally || breach) {
    GOAL_X = rally ? 3650 : START_X + 2 * (6960 - START_X);
    TOTAL_METERS = rally ? 44 : 160;
    if (breach) hintEl.textContent = 'Collect three dispatches. Reach the shelter.';
    document.getElementById('landing-title').textContent = rally ? 'Ramp and Rally' : 'Through the Seawall';
    document.getElementById('landing-goal').textContent = rally
      ? 'Recover all three sealed dispatches, then carry them to the shingle ridge.'
      : 'Recover all three dispatches from the breach and carry them to the shelter.';
    document.getElementById('landing-win-title').textContent = rally ? 'Dispatch delivered' : 'Shelter reached';
  }
  var puffs = buildPuffs();

  var state = 'title';
  var pausedState = 'play';
  if (!breach) {
    GOAL_X = START_X + 2 * (GOAL_X - START_X);
    TOTAL_METERS *= 2;
  }
  // The last quarter crosses a double breach. The two lanes rejoin at each log.
  var oldGoal = GOAL_X;
  GOAL_X += (oldGoal - START_X) / 4;
  TOTAL_METERS *= 1.25;
  var WALL_X = GOAL_X + 42;
  var hearts = [];
  var openings = breach ? [570, 345, 125, 620, 240] : [140, 530, 280, 620, 390];
  var firstColumnX = START_X + 630;
  // Leave 30 units after the last log, which extends 415 units past its column.
  var lastColumnX = GOAL_X - 445;
  var columns = rally ? 12 : Math.ceil((lastColumnX - firstColumnX) / 650) + 1;
  var columnSpacing = rally ? 650 : (lastColumnX - firstColumnX) / (columns - 1);
  for (var column = 0; column < columns; column++) {
    var gateX = firstColumnX + column * columnSpacing;
    var split = gateX >= oldGoal;
    var gapY = split ? (column % 2 ? 120 : 220) : openings[column % openings.length];
    wireGaps.push({ x: gateX + 27, y: gapY + 80 });
    obstacles.push(
      { kind: 'wire', x: gateX, y: 0, w: 54, h: gapY },
      { kind: 'wire', x: gateX, y: gapY + 160, w: 54, h: BEACH_W - gapY - 160 },
      { kind: 'log', x: gateX + 170, y: gapY < 400 ? gapY + 245 : gapY - 165, w: 245, h: 42 },
      { kind: 'hedgehog', x: gateX + 95, y: gapY + 20, r: 22 }
    );
    if (split) {
      const wire = obstacles[obstacles.length - 3];
      const forkY = breach ? 630 : rally ? 520 : 590;
      wire.h = forkY - wire.y;
      obstacles.push({kind:'wire', x:gateX, y:forkY+150, w:54, h:BEACH_W-forkY-150});
      wireGaps.push({x:gateX+27,y:forkY+75});
      if (column % 2) gapY = forkY;
    }
    if (column % 2 === 0) mines.push({ x: gateX + 355, y: gapY + 18, r: 16 });
    // The seawall crossing adds one extra heart for every two regular ones.
    if (column % 2 === 0 || (!rally && column % 4 === 1)) {
      hearts.push({ x: gateX + 460, y: gapY + 110, r: 18 });
    }
    if (rally || column % 3 === 1) packs.push({ x: gateX + 320, y: gapY + 103, r: 14 });
    // Stage the first pass in view of the landing craft.
    if (column === 0) reserveImpact(rally ? 754 : 635, 175);
    else reserveImpact(gateX + 315, gapY > 400 ? 200 : 680);
  }
  if (rally) dispatches = [{ x: 1940, y: 470 }, { x: 3890, y: 270 }, { x: 5970, y: 410 }];
  if (breach) dispatches = [{ x: 2400, y: 210 }, { x: 6400, y: 420 }, { x: 10500, y: 625 }];
  if (!rally && !breach) dispatches = [{ x: 2400, y: 410 }, { x: 6400, y: 260 }, { x: 10500, y: 560 }];
  if (!rally && !breach) document.getElementById('landing-goal').textContent = 'Recover all three dispatches and carry them across the shingle ground to the seawall.';
  var mineCount = mines.length;
  for (var mineIndex = 0; mineIndex < mineCount; mineIndex++) {
    var extraMine = { x: START_X + 500 + mineIndex * (GOAL_X - START_X - 800) / mineCount, y: 180 + mineIndex % 4 * 150, r: 16 };
    if (!placePickup(extraMine, mines)) throw new Error('No open beach position for mine');
    mines.push(extraMine);
  }
  // Level 1 gets 10% more mines. Levels 2 and 3 get 20% more.
  var mineBoost = rally || breach ? 0.2 : 0.1;
  var boostedMines = Math.round(mines.length * (1 + mineBoost)) - mines.length;
  for (var boostIndex = 0; boostIndex < boostedMines; boostIndex++) {
    var boostedMine = {
      x: START_X + 640 + boostIndex * (GOAL_X - START_X - 900) / Math.max(1, boostedMines),
      y: 120 + boostIndex % 5 * 130,
      r: 16
    };
    if (!placePickup(boostedMine, mines)) throw new Error('No open beach position for mine');
    mines.push(boostedMine);
  }
  var placed = mines.slice();
  packs.concat(hearts, dispatches).forEach(function (item) {
    if (!placePickup(item, placed)) throw new Error('No open beach position for pickup');
    placed.push(item);
  });
  var hazardSmoke = [];
  if (!rally) {
    coverGroup(mines, .20 * (breach ? 1.25 : 1), 94);
    coverGroup(packs, .20, 94);
    coverGroup(hearts, .20 * (breach ? 1.25 : 1), 94);
    coverGroup(obstacles.filter(function (o) { return o.kind === 'log'; }), 1 / 7, 155);
    coverGroup(obstacles.filter(function (o) { return o.kind === 'hedgehog'; }), (breach ? 1.25 : 1) / 7, 112);
    coverGroup(obstacles.filter(function (o) { return o.kind === 'crater'; }), 1 / 7, 112);
    coverGroup(wireGaps, .20, 106);
    obstacles.filter(function (o) { return o.kind === 'wire' && o.h >= 110; })
      .forEach(function (wire, index) {
        if (index % 5 !== 1) return;
        var section = { x: wire.x + wire.w / 2, y: wire.y + wire.h * (index % 2 ? .65 : .35) };
        markSmoke(section, 105);
        wire.smoke = section.smoke;
      });
  }
  var stabUntil = 0;
  var stabFacing = 1;
  var blood = [], fallen = [], tracks = [], bloodStep = 0, blastFall = 0, bladeHit = false;
  function coverGroup(items, rate, radius) {
    var ordered = items.slice().sort(function (a, b) { return a.x - b.x; });
    var count = Math.round(ordered.length * rate);
    for (var i = 0; i < count; i++) {
      markSmoke(ordered[Math.floor((i + .5) * ordered.length / count)], radius);
    }
  }
  function markSmoke(item, radius) {
    item.smoke = { x: item.x + (item.w || 0) / 2, y: item.y + (item.h || 0) / 2, radius: radius };
    hazardSmoke.push(item);
  }
  var BASE_HEARTS = 3;
  var player = { maxHearts: BASE_HEARTS, x: START_X, y: START_Y, stumbles: 0, step: 0, facing: 1 };
  var seaTime = 0;
  var footprints = [];
  var lastPrint = null;
  var nextBeachWind = 4;
  var visualTime = 0;
  var stumbleT = 0;
  var lean = 0;
  var shake = 0;
  var cameraX = 0;
  var cameraY = 0;
  var nextWave = 1.2;
  var waveLane = 0;
  var cssW = 844;
  var cssH = 390;
  var dpr = 1;
  var sandTop = 100;
  var sandH = 200;
  var scale = 1;
  var runStart = 0;
  var pauseAccum = 0;
  var pauseBegan = 0;
  var victorySent = false;
  var stick = document.getElementById('stick');
  var stickKnob = document.getElementById('stick-knob');
  var rotateHold = false;

  var keys = new Set();
  var keyBrace = false;
  var bracePointer = false;
  var keyFire = false;
  var firePointer = false;
  var fireQueued = false;
  var aim = { x: 1, y: 0 };
  var fireLeft = 0;
  var ammo = START_AMMO;
  var surfHold = -1;
  var ammoEl = document.getElementById('ammo');
  var flash = 0;
  var shots = [];
  var hazards = [];
  var soldiers = [];
  var soldierMask = null;
  var soldierFrames = 0;
  var dragging = false;
  var dragId = null;
  var dragX = 0;
  var dragY = 0;
  var originX = 0;
  var originY = 0;
  var lastFrame = 0;

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* trent.webp: 14 equal frames, feet on one baseline.
     idle 2, walk 6, brace 2, stumble 4. Anchor is the feet. */
  var TRENT = { w: 539, h: 574, anchorX: 327, anchorY: 564 };
  /* soldier.webp: 10 equal frames, feet on one baseline.
     walk 4, fire 2, hit 2, wrap 2. Anchor is the feet. */
  var SOLDIER = { w: 516, h: 552, anchorX: 206, anchorY: 539 };
  /* Painted bounds of each soldier frame, left top right bottom.
     Used only when the bitmap itself cannot be read. */
  var SOLDIER_BOX = [
    [26, 19, 369, 539],
    [85, 19, 354, 539],
    [17, 19, 370, 540],
    [89, 19, 373, 539],
    [97, 19, 442, 539],
    [102, 19, 478, 539],
    [65, 19, 364, 539],
    [101, 18, 498, 538],
    [95, 19, 367, 539],
    [28, 289, 381, 539]
  ];
  var trentImg = new Image();
  var trentWalkImg = new Image();
  var trentActionImg = new Image();
  var trentReactionImg = new Image();
  var trentStabImg = new Image();
  trentStabImg.src = 'art/painted-trent-stab.webp';
  trentReactionImg.src = 'art/painted-trent-beach-reactions.webp';
  trentWalkImg.src = 'art/painted-trent-walk.webp';
  trentActionImg.src = 'art/painted-trent-actions.webp';
  var soldierImg = new Image();
  var beachImg = new Image();
  var craftImg = new Image();
  var weatherEffects = new Image();
  weatherEffects.src = 'art/painted-weather-effects.webp';
  var fieldWall = new Image();
  fieldWall.src = 'art/seawall-field.webp';
  var wallImg = new Image();
  var hedgehogImg = new Image();
  var wireImg = new Image();
  trentImg.src = 'art/trent.webp';
  soldierImg.addEventListener('load', buildSoldierMask);
  soldierImg.src = 'art/soldier.webp';
  if (imageReady(soldierImg)) buildSoldierMask();
  beachImg.src = breach ? 'art/seawall-breach.webp' : rally ? 'art/beach-ground.webp' : 'art/shingle-staging.webp';
  craftImg.src = 'art/craft.webp';
  wallImg.src = 'art/seawall.webp';
  hedgehogImg.src = 'art/hedgehog.webp';
  wireImg.src = 'art/wire.webp';
  var obstacleVariants = {};
  ['wire', 'crater', 'hedgehog', 'log'].forEach(function (kind) {
    var image = new Image();
    image.src = 'art/painted-' + kind + '-alt.webp';
    obstacleVariants[kind] = image;
  });
  var surfStages = new Image();
  surfStages.src = 'art/painted-surf-stages.webp';
  var surfArt = [1, 2, 3].map(function (variant) {
    var image = new Image();
    image.src = 'art/painted-surf-' + variant + '.webp';
    return { image: image, texture: null };
  });
  var surfRandom = new Uint32Array(1);
  var mineImg = new Image();
  var logImg = new Image();
  var heartImg = new Image();
  logImg.src = 'art/painted-log.webp';
  heartImg.src = '../chapter-2/art/painted-heart.webp';
  var ammoImg = new Image();
  var dispatchImg = new Image();
  var craterImg = new Image();
  craterImg.src = 'art/painted-crater.webp';
  if (dispatches.length) dispatchImg.src = '../chapter-2/art/mail.webp';
  mineImg.src = 'art/mine.webp';
  ammoImg.src = '../listening-wire/art/ammo-bullet.webp';

  var moving = false;

  function reduceMotion() {
    return motionQuery.matches;
  }

  function clamp(v, a, b) {
    if (v < a) return a;
    if (v > b) return b;
    return v;
  }

  function unit() {
    return clamp(cssH / 390, 0.85, 1.25);
  }

  function buildPuffs() {
    var list = [];
    var s;
    var i;
    for (s = 0; s < smokes.length; s++) {
      for (i = 0; i < 12; i++) {
        list.push({
          x: smokes[s].x + ((i + 0.35) / 12) * smokes[s].w,
          y: 24 + ((i * 97 + s * 40) % 230),
          rad: 84 + (i % 4) * 28,
          phase: i * 1.4 + s
        });
      }
    }
    return list;
  }

  // These sites were reserved during layout so no drop can bury a pickup.
  // They enter the collision list only after a bomber reaches the beach.
  var bombSites = obstacles.filter(o => o.kind === 'crater');
  var beachLayout = obstacles.filter(o => o.kind !== 'crater');
  var STRIKE_TIME = 1.55, FALL_TIME = .94;
  var strikes = [], shellScars = [], nextFlyover = 0;
  var bomber = new Image(), bomb = new Image(), bomberMask;
  bomber.src = '../frosted-skies/art/painted-formation-bomber.webp';
  bomb.src = '../chimney-road/art/painted-bomb.webp';

  function launchStrike(target, directed) {
    var strike = {
      x: target.x, y: target.y, land: seaTime + STRIKE_TIME, direction: target.x >= player.x ? 1 : -1,
      site: directed ? null : target, spent: false, whistled: false
    };
    strikes.push(strike);
    nextFlyover = strike.land + .3;
    window.TrentSfx?.play('plane', .72);
    return strike;
  }

  function impact(strike) {
    strike.spent = true;
    if (strike.site) {
      var site = strike.site;
      site.hit = true;
      // If Trent ran inside the landing zone, let him step out first.
      site.clearing = hitsObstacle(site, player.x, player.y);
      obstacles.push(site);
    } else {
      // Player-targeted shells may hit a wire opening. Leave shallow marks
      // there instead of adding impassable terrain to a mandatory passage.
      shellScars.push(strike);
      if (shellScars.length > 24) shellScars.shift();
    }
    window.TrentSfx?.play('blast', strike.site ? .75 : 1);
    if (!reduceMotion()) shake = Math.max(shake, strike.site ? 4 : 9);
    if (strike.site) return;
    blastNearby(strike.x, strike.y);
    var near = Math.hypot(strike.x-player.x,strike.y-player.y)<70;
    var protectedByLog = obstacles.some(o=>o.kind==='log' && hitsObstacle(o,(strike.x+player.x)/2,(strike.y+player.y)/2));
    obstacles=obstacles.filter(o=>o.kind!=='log' || Math.hypot(strike.x-clamp(strike.x,o.x,o.x+o.w),strike.y-o.y)>100);
    if (near && !protectedByLog && state === 'play') {
      if (isBracing()) rewardBrace();
      else startStumble(strike.x);
    }
  }

  function updateStrikes() {
    for (const site of bombSites) {
      if (site.clearing && !hitsObstacle(site, player.x, player.y)) site.clearing = false;
    }
    if (state === 'play' && seaTime >= nextFlyover && nextShell - seaTime > STRIKE_TIME + .15) {
      var site = bombSites.find(o => !o.hit &&
        Math.abs(worldToX(o.x) - cssW / 2) < cssW / 2 - 24 &&
        worldToY(o.y) > 42 && worldToY(o.y) < cssH - 24);
      if (site) launchStrike(site, false);
    }
    for (var i = strikes.length - 1; i >= 0; i--) {
      var strike = strikes[i];
      var remaining = strike.land - seaTime;
      if (!strike.whistled && remaining <= FALL_TIME) {
        strike.whistled = true;
        window.TrentSfx?.play('whistle', .8);
      }
      if (!strike.spent && remaining <= 0) impact(strike);
      if (remaining < -1.65) strikes.splice(i, 1);
    }
  }


  function resetWorld() {
    obstacles = beachLayout.slice();
    strikes = [];
    shellScars = [];
    nextFlyover = .35;
    bombSites.forEach(site => { site.hit = site.clearing = false; });
    stabUntil = 0;
    blood.length = fallen.length = tracks.length = 0;bloodStep=blastFall=0;bladeHit=false;
    footprints.length = 0;
    lastPrint = null;
    dispatches.forEach(function (item) { item.taken = false; });
    hearts.forEach(function (item) { item.taken = false; });
    mines.forEach(function (mine) { mine.spent = false;mine.fuse=0; });
    waves = [];
    nextWave = 1.2;
    waveLane = 0;
    cameraY = 0;
    player.x = START_X;
    player.y = START_Y;
    frameCamera();
    player.maxHearts = BASE_HEARTS;
    player.stumbles = 0;
    player.step = 0;
    player.facing = 1;
    moving = false;
    seaTime = 0;
    nextBeachWind = 4;
    stumbleT = 0;
    lean = 0;
    shake = 0;
    aim.x = 1;
    aim.y = 0;
    fireLeft = 0;
    ammo = START_AMMO;
    flash = 0;
    shots = [];
    var p;
    for (p = 0; p < packs.length; p++) packs[p].taken = false;
    surfHold = -1;
    hazards = [];
    soldiers = makeSoldiers();
    guideActive = false;
    clearFireHold();
    renderHud();
  }

  function crestPose(wave) {
    return wave.x1 - (seaTime - wave.born) * SURF_SPEED;
  }

  function crestShape(wave) {
    return { mid: wave.reach, amp: wave.amp };
  }

  function crestPoint(head, mid, amp, t) {
    var a = (t - 0.5) * Math.PI;
    return {
      x: head + (1 - Math.cos(a)) * 130,
      y: mid + Math.sin(a) * amp
    };
  }

  function crestTouchIndex() {
    var i;
    var wave;
    var shape;
    var head;
    var s;
    var p;
    var dx;
    var dy;
    for (i = 0; i < waves.length; i++) {
      wave = waves[i];
      if (player.x < wave.x0 || player.x > wave.x1) continue;
      shape = crestShape(wave);
      head = crestPose(wave);
      for (s = 0; s <= 12; s++) {
        p = crestPoint(head, shape.mid, shape.amp, s / 12);
        if (p.x < wave.x0 || p.x > wave.x1) continue;
        dx = player.x - p.x;
        dy = player.y - p.y;
        if (dx * dx + dy * dy < 32 * 32) return i;
      }
    }
    return -1;
  }

  function heldInZone() {
    return surfHold >= 0 && crestTouchIndex() === surfHold;
  }

  function isBracing() {
    return bracePointer || keyBrace;
  }

  function hitsObstacle(o, x, y) {
    var dx;
    var dy;
    var rad;
    if (o.w !== undefined) {
      dx = x - clamp(x, o.x, o.x + o.w);
      dy = y - clamp(y, o.y, o.y + o.h);
      return dx * dx + dy * dy < RADIUS * RADIUS;
    }
    dx = x - o.x;
    dy = y - o.y;
    rad = RADIUS + o.r;
    return dx * dx + dy * dy < rad * rad;
  }

  function blocked(x, y) {
    if (x < MIN_X) return true;
    if (y < RADIUS || y > BEACH_W - RADIUS) return true;
    return Boolean(blockingObstacle(x, y));
  }

  function blockingObstacle(x, y) {
    return obstacles.find(function (obstacle) { return !obstacle.clearing && hitsObstacle(obstacle, x, y); });
  }

  function craterFits(x, y) {
    var i;
    var ob;
    var dx;
    var dy;
    var mine;
    if (x < MIN_X + 80 || x > GOAL_X - 80 || y < 70 || y > BEACH_W - 70) return false;
    for (i = 0; i < obstacles.length; i++) {
      ob = obstacles[i];
      if (ob.w !== undefined) {
        dx = x - clamp(x, ob.x, ob.x + ob.w);
        dy = y - clamp(y, ob.y, ob.y + ob.h);
        if (dx * dx + dy * dy < 45 * 45) return false;
      } else if (Math.hypot(x - ob.x, y - ob.y) < 45 + ob.r) return false;
    }
    for (i = 0; i < mines.length; i++) {
      mine = mines[i];
      if (Math.hypot(x - mine.x, y - mine.y) < 45 + mine.r) return false;
    }
    return true;
  }

  function reserveImpact(x, y) {
    var step;
    var ring;
    var angle;
    var cx;
    var cy;
    for (step = 0; step < 160; step++) {
      ring = step ? 22 * Math.ceil(step / 10) : 0;
      angle = step * Math.PI / 5;
      cx = x + ring * Math.cos(angle);
      cy = y + ring * Math.sin(angle);
      if (!craterFits(cx, cy)) continue;
      obstacles.push({ kind: 'crater', x: cx, y: cy, r: 45 });
      return;
    }
    throw new Error('No open beach position for crater');
  }

  function placePickup(item, occupied) {
    var originX = item.x;
    var originY = item.y;
    for (var step = 0; step < 320; step++) {
      var ring = step ? 30 * Math.ceil(step / 12) : 0;
      var angle = step * Math.PI / 6;
      var x = originX + ring * Math.cos(angle);
      var y = originY + ring * Math.sin(angle);
      if (x < MIN_X + 40 || x > GOAL_X - 45 || y < 44 || y > BEACH_W - 44) continue;
      if (obstacles.some(function (ob) {
        if (ob.w !== undefined) return Math.hypot(x - clamp(x, ob.x, ob.x + ob.w), y - clamp(y, ob.y, ob.y + ob.h)) < 52;
        return Math.hypot(x - ob.x, y - ob.y) < ob.r + 52;
      })) continue;
      if (occupied.some(function (other) { return Math.hypot(x - other.x, y - other.y) < 86; })) continue;
      item.x = x;
      item.y = y;
      return true;
    }
    return false;
  }

  function tryMove(dx, dy) {
    if(rally && player.x<740){
      dx*=player.x<500?.56:.68;dy*=.62;
      if(player.x<490&&rampAge<3)dy=clamp(player.y+dy,START_Y-17,START_Y+17)-player.y;
    }
    var nx = player.x + dx;
    var ny = player.y + dy;
    if (nx > GOAL_X) {
      var missing = dispatches.filter(function (item) { return !item.taken; }).length;
      if (missing) movementNotice = 'Find ' + missing + (missing === 1 ? ' more dispatch' : ' more dispatches');
    }
    if (nx > GOAL_X) nx = GOAL_X;
    if (!blocked(nx, ny)) {
      player.x = nx;
      player.y = ny;
      return;
    }
    contactObstacle = blockingObstacle(nx, ny) || null;
    var names = { wire: 'Barbed wire', log: 'Fallen log', crater: 'Crater', hedgehog: 'Steel barrier' };
    movementNotice = contactObstacle ? names[contactObstacle.kind] + ' ahead. Go around.' : 'Edge of the beach';
    if (!blocked(nx, player.y)) {
      player.x = nx;
      return;
    }
    if (!blocked(player.x, ny)) player.y = ny;
  }

  function pushBack(dist) {
    var left = dist;
    var step;
    while (left > 0.5) {
      step = Math.min(4, left);
      if (blocked(player.x - step, player.y)) break;
      player.x -= step;
      left -= step;
    }
  }

  function keyboardVector() {
    var x = 0;
    var y = 0;
    var m;
    if (keys.has('arrowleft') || keys.has('a')) x -= 1;
    if (keys.has('arrowright') || keys.has('d')) x += 1;
    if (keys.has('arrowup') || keys.has('w')) y -= 1;
    if (keys.has('arrowdown') || keys.has('s')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    m = Math.hypot(x, y);
    return { x: x / m, y: y / m };
  }

  function touchVector() {
    var m;
    var u;
    if (!dragging) return { x: 0, y: 0 };
    m = Math.hypot(dragX, dragY);
    if (m < 16) return { x: 0, y: 0 };
    u = Math.min(1, (m - 16) / 56);
    return { x: (dragX / m) * u, y: (dragY / m) * u };
  }

  function controlVector() {
    var keysVec = keyboardVector();
    if (keysVec.x !== 0 || keysVec.y !== 0) return keysVec;
    return touchVector();
  }

  function smokeCover(x) {
    var cover = 0;
    var i;
    var fade;
    for (i = 0; i < smokes.length; i++) {
      if (x < smokes[i].x || x > smokes[i].x + smokes[i].w) continue;
      fade = Math.min(48, x - smokes[i].x, smokes[i].x + smokes[i].w - x) / 48;
      cover = Math.max(cover, 0.92 * clamp(fade, 0, 1));
    }
    return cover;
  }

  function obstacleAlpha(x, y) {
    var dist = Math.hypot(x - player.x, y - player.y);
    var reveal = 1;
    if (dist < 168) reveal = Math.max(0, (dist - 40) / 128);
    return 1 - smokeCover(x) * reveal * 0.94;
  }

  function hazardSmokeCover(patch) {
    if (!patch) return 0;
    var distance = Math.hypot(patch.x - player.x, patch.y - player.y);
    return clamp((distance - patch.radius - 38) / 140, 0, 1);
  }

  function metersLeft() {
    var span = GOAL_X - START_X;
    var left = Math.max(0, GOAL_X - player.x);
    return Math.round((left / span) * TOTAL_METERS);
  }

  function renderHud() {
    Aftermath.badge(marksEl,player.stumbles/player.maxHearts);
    distanceEl.textContent = metersLeft() + ' m';
    while (marksEl.childElementCount < player.maxHearts) marksEl.appendChild(document.createElement('i'));
    while (marksEl.childElementCount > player.maxHearts) marksEl.lastElementChild.remove();
    for (var i = 0; i < player.maxHearts; i++) {
      marksEl.children[i].classList.toggle('used', i < player.stumbles);
    }
    marksEl.setAttribute('aria-label', (player.maxHearts - player.stumbles) + ' of ' + player.maxHearts + ' hearts');
    if (ammoEl) ammoEl.textContent = String(ammo);
  }

  function elapsedMs() {
    var now = performance.now();
    var paused = pauseAccum;
    if (state === 'pause') paused += now - pauseBegan;
    return Math.max(0, now - runStart - paused);
  }

  function formatClock(totalSeconds) {
    var m = Math.floor(totalSeconds / 60);
    var s = totalSeconds % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  function say(text) {
    statusEl.textContent = text;
  }

  var shell, nextShell, braceUntil, beachPost, sprint;
  function beachAction(dt) {
    var rush = breach && GOAL_X-player.x < 950 && !missingDispatches().length;
    if (rush && !sprint) window.Field?.note('Seawall • Sprint through the barrage');
    sprint = rush;
    if ((!beachPost && player.x > (START_X+oldGoal)/2) || (player.x >= oldGoal && beachPost && beachPost.x < oldGoal)) {
      beachPost = {x:player.x,y:player.y,dispatch:dispatches.map(d=>d.taken)};
      window.Field?.checkpoint(player.x >= oldGoal ? 'Checkpoint • Split wire — choose either opening' : 'Rally point secured');
    }
    if (seaTime >= nextShell) {
      shell = launchStrike({
        x: clamp(player.x+aim.x*105, MIN_X, GOAL_X),
        y: clamp(player.y+aim.y*105, 30, BEACH_W-30)
      }, true);
      nextShell = seaTime + (rush?2.4:breach?6:9);
    }
    updateStrikes();
  }
  function rewardBrace(){
    if (seaTime<braceUntil) return;
    braceUntil=seaTime+1.2;
    window.TrentSfx?.play('block');
    window.Field?.note('Braced • Held ground',700);
  }
  var casualties=[],cases=[],detonations=[],rampAge=0;
  function placeCasualty(start) {
    // Reserve a clear drag path all the way to the log, including future bomb sites.
    for (let x=start; x<GOAL_X-220; x+=40) {
      for (const y of [340,430,250,530,160,615]) {
        if ([0,30,60,90,120,150].some(d => blocked(x+d,y) ||
          bombSites.some(site => hitsObstacle(site,x+d,y)) ||
          placed.some(item => Math.hypot(item.x-x-d,item.y-y)<74))) continue;
        return {x,y,originX:x,coverY:y,safe:x+148,drag:false,saved:false};
      }
    }
    throw new Error('No clear rescue route on the beach');
  }
  function setupLanding(restore){
    cases=[];detonations=[];rampAge=restore?2:0;
    if(rally&&!restore){player.x=350;window.Field?.note('Move right · Wade ashore',2000);}
    if (!restore) {
      const span = GOAL_X - START_X;
      casualties = [1040, START_X + span * .56, START_X + span * .72, START_X + span * .91].map(placeCasualty);
    } else {
      // Keep the same soldiers on checkpoint retries so none can pay out twice.
      for (const a of casualties) {
        a.drag=false;
        a.x=a.saved?a.safe:a.originX;
        a.y=a.coverY;
        if (a.saved) player.maxHearts++;
      }
      renderHud();
    }
  }
  function nearbyCasualty(radius) {
    return casualties.find(a => !a.saved && (a.drag || Math.hypot(player.x-a.x,player.y-a.y)<radius));
  }
  function beachRescue(dt,stick){
    rampAge+=dt;
    const a=nearbyCasualty(68);
    if(!a)return;
    if(!a.drag){
      movementNotice='Hold Brace and move right to rescue';
      if(isBracing())a.drag=true;
    }
    if(!a.drag)return;
    if(!isBracing()){a.drag=false;return;}
    const pace=SPEED*dt*.6;
    const dy=stick.x>0 && Math.abs(stick.y)<.2
      ? clamp(a.coverY-player.y,-pace,pace) : stick.y*pace;
    tryMove(stick.x*pace,dy);
    a.x=player.x-32;a.y=player.y+4;
    movementNotice='Drag to the marked log';
    if(Math.hypot(player.x-a.safe,player.y-a.coverY)<57){
      a.savedAt=seaTime;a.saved=true;a.drag=false;a.x=a.safe;a.y=a.coverY;
      player.maxHearts++;
      ammo+=4;
      movementNotice='';
      window.Field?.note('Soldier safe · +1 heart · +4 ammo',1900);
      window.TrentSfx?.play('bell');
      renderHud();
      say('Soldier rescued. ' + marksEl.getAttribute('aria-label'));
    }
  }
  function blastNearby(x,y,radius=112){
    for(const s of soldiers){
      if(s.mode==='stand' && Math.hypot(s.x-x,s.y-y)<radius)stopSoldier(s,false,Math.sign(s.x-x)||1);
    }
    for(const mine of mines)if(!mine.spent && !mine.fuse && Math.hypot(x-mine.x,y-mine.y)<145)mine.fuse=seaTime+.23;
  }
  function beachDebris(){
    for(const a of casualties){
      if(Math.abs(worldToX(a.x)-cssW/2)>=cssW)continue;
      const x=worldToX(a.x),y=worldToY(a.y),s=unit();
      const tx=worldToX(a.safe),ty=worldToY(a.coverY);
      if(imageReady(logImg))ctx.drawImage(logImg,tx-46*s,ty+7*s,106*s,35*s);
      if(a.saved){
        const recovery=reduceMotion()?1:clamp((seaTime-a.savedAt)/1.45,0,1);
        if(recovery<1 && imageReady(trentWalkImg)){
          const w=trentWalkImg.naturalWidth/4,h=trentWalkImg.naturalHeight/2;
          const frame=Math.floor(recovery*12)%8;
          ctx.save();ctx.translate(x-54*s*(1-recovery),y+Math.sin(recovery*18)*3*s);
          ctx.rotate(.16+.08*Math.sin(recovery*12));ctx.scale(s,s);
          ctx.drawImage(trentWalkImg,frame%4*w,Math.floor(frame/4)*h,w,h,-45*w/h,-85,90*w/h,90);
          ctx.fillStyle='#eddbb9';ctx.fillRect(-10,-64,9,6);
          Aftermath.wound(ctx,-6,-60,6);ctx.restore();
        }else Aftermath.prop(ctx,0,x,y+4*s,82*s);
      }
      else {
        Aftermath.stain(ctx,x,y,30*s,seaTime);
        Winter.soldier(ctx,a.drag?0:1,x-(a.drag?15*s:0),y,86*s);
      }
      if(!a.saved){
        ctx.save();ctx.textAlign='center';ctx.font='bold 13px system-ui';
        const px=a.drag?tx:x,py=(a.drag?ty:y)-85*s;
        ctx.fillStyle='#102437eb';ctx.fillRect(px-43,py-15,86,23);
        ctx.fillStyle='#ffe6a8';ctx.fillText(a.drag?'COVER ↓':'✚ HELP',px,py+1);ctx.restore();
      }
    }
    if(!reduceMotion())for(const mark of cases){
      const t=Math.min(.55,seaTime-mark.t);
      ctx.save();ctx.translate(worldToX(mark.x)-mark.face*63*t,worldToY(mark.y)-43-92*t+308*t*t);
      ctx.rotate(t*22);ctx.fillStyle='#edbc66';ctx.fillRect(-3,-1,6,2);ctx.restore();
    }
    for(const d of detonations){
      const age=seaTime-d.t;
      ctx.fillStyle='#311d1499';ctx.beginPath();ctx.ellipse(worldToX(d.x),worldToY(d.y),13*unit(),6*unit(),0,0,7);ctx.fill();
      if(!reduceMotion()&&age<1)drawWeatherEffect(0,worldToX(d.x)-25,worldToY(d.y)-age*34,54,.65*(1-age));
    }
  }
  function drawFlyovers() {
    if (!strikes.length || !imageReady(bomber)) return;
    if (!bomberMask) {
      bomberMask = document.createElement('canvas');
      bomberMask.width = 512;
      bomberMask.height = Math.round(512 * bomber.naturalHeight / bomber.naturalWidth);
      var ink = bomberMask.getContext('2d');
      ink.drawImage(bomber, 0, 0, 512, bomberMask.height);
      ink.globalCompositeOperation = 'source-in';
      ink.fillStyle = '#111724';
      ink.fillRect(0, 0, 512, bomberMask.height);
    }
    for (const strike of strikes) {
      var t = STRIKE_TIME - (strike.land - seaTime);
      if (t >= 1.4) continue;
      var dir = strike.direction;
      var travel = reduceMotion() ? 0 : (t - .72) * 1250;
      var wing = 405 * scale;
      var length = wing * bomberMask.height / 512;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, Math.max(0,worldToY(0)), cssW, BEACH_W * scale);
      ctx.clip();
      ctx.translate(worldToX(strike.x + dir * travel), worldToY(strike.y - travel * .18));
      ctx.scale(1, .76);
      ctx.rotate(-dir * (Math.PI / 2 + .18));
      ctx.globalAlpha = (reduceMotion() ? .25 : .54) * clamp(Math.min(t,1.4-t)*4,0,1);
      ctx.drawImage(bomberMask, -wing/2, -length/2, wing, length);
      ctx.restore();
    }
  }

  function drawAirStrikes() {
    for (const strike of strikes) {
      var x = worldToX(strike.x), y = worldToY(strike.y);
      var age = seaTime - strike.land;
      if (age < 0) {
        if (age < -FALL_TIME) continue;
        var p = 1 + age / FALL_TIME;
        var lift = (1 - p*p) * Math.min(310 * scale, Math.max(80, y - 35));
        var drift = strike.direction * 138 * scale * (1 - p);
        var size = (72 - 31 * p) * unit();
        ctx.save();
        ctx.fillStyle = 'rgba(26,19,14,' + (.22 + p*.54) + ')';
        ctx.beginPath();
        ctx.ellipse(x - drift, y, (7 + p*10)*unit(), (4 + p*4)*unit(), 0, 0, Math.PI*2);
        ctx.fill();
        ctx.translate(x - drift, y - lift);
        ctx.rotate(-strike.direction * (.55 - .43*p));
        if (imageReady(bomb)) {
          var w = size * bomb.naturalWidth / bomb.naturalHeight;
          ctx.drawImage(bomb, -w/2, -size*.88, w, size);
        } else {
          ctx.fillStyle = '#38382a';
          ctx.beginPath();ctx.ellipse(0,-size*.35,size*.17,size*.44,0,0,Math.PI*2);ctx.fill();
        }
        ctx.restore();
        continue;
      }
      if (age < .52) {
        var phase = age / .52;
        var width = (112 + Math.sqrt(phase)*108)*unit();
        Front.light(ctx,x,y,width*2.5,(1-phase)*.85);
        if (!Winter.effect(ctx,0,phase*4,x,y+22*unit(),width)) {
          drawWeatherEffect(2,x,y,width,1-phase);
        }
        if (!reduceMotion()) {
          ctx.save();
          ctx.globalAlpha = 1 - phase;
          for (var n=0;n<18;n++) {
            var side = Math.cos(n*2.4), speed = 95+(n*53)%160;
            ctx.fillStyle = n%3 ? '#473428' : '#dcac6c';
            ctx.beginPath();
            ctx.ellipse(x+side*speed*age*unit(), y+((330*age-speed)*age)*unit(),
              2+n%3,1+n%2,n+age*8,0,Math.PI*2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      if (age > .18) {
        var smokeAge = (age-.18)/1.47;
        drawWeatherEffect(0,x-28*smokeAge,y-(20+smokeAge*62)*unit(),
          (85+96*smokeAge)*unit(),.78*(1-smokeAge));
      }
    }
  }

  function drawBarrage(){
    if(!shell || shell.spent)return;
    var x=worldToX(shell.x),y=worldToY(shell.y),r=70*scale;
    ctx.save();ctx.strokeStyle='#ffe0a4';ctx.fillStyle='#d6402444';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#ef592f';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(x,y,r*Math.max(0,(shell.land-seaTime)/STRIKE_TIME),0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  function beginRun() {
    var restore = window.Field?.begin(state==='lose' && !!beachPost) && beachPost;
    resetWorld();
    if(restore){
      player.x=restore.x;player.y=restore.y;
      dispatches.forEach((d,i)=>d.taken=restore.dispatch[i]);
      window.Field?.note('Back at the rally point');
    }else beachPost=null;
    setupLanding(restore);
    nextShell=seaTime+5;braceUntil=0;shell=null;sprint=false;
    runStart = performance.now();
    pauseAccum = 0;
    state = 'play';
    startSheet.hidden = true;
    pauseSheet.hidden = true;
    loseSheet.hidden = true;
    winSheet.hidden = true;
    winHoldEl.hidden = true;
    say('On the beach.');
  }

  function openPause() {
    if (state !== 'play' && state !== 'stumble') return;
    pausedState = state;
    pauseBegan = performance.now();
    state = 'pause';
    pauseSheet.hidden = false;
    keyBrace = false;
    bracePointer = false;
    braceBtn.classList.remove('held');
    clearFireHold();
    dragging = false;
    dragX = 0;
    dragY = 0;
  }

  function closePause() {
    if (state !== 'pause') return;
    pauseAccum += performance.now() - pauseBegan;
    state = pausedState || 'play';
    pauseSheet.hidden = true;
    lastFrame = performance.now();
  }

  function startStumble(sourceX,direction) {
    blastFall=Number.isFinite(sourceX)?(sourceX>player.x?-1:1):0;
    window.Field?.hit('Hit · ' + (player.maxHearts - player.stumbles - 1) + ' hearts left');
    player.stumbles += 1;
    blood.push({x:player.x,y:player.y,time:seaTime,angle:direction??((blastFall||-player.facing)>0?0:Math.PI)});
    state = 'stumble';
    stumbleT = 0;
    player.facing = 1;
    renderHud();
    if (window.TrentSfx) window.TrentSfx.play('oof');
    say(marksEl.getAttribute('aria-label'));
  }

  function lose() {
    var copy;
    if (state === 'lose' || state === 'win') return;
    copy = document.getElementById('lose-copy');
    var line = window.TrentGameOver('prologue', rally ? 0 : breach ? 2 : 1);
    if (copy) copy.textContent = line;
    state = 'lose';
    const title = window.Field?.failureTitle || 'Game over';
    loseSheet.querySelector('h1').textContent = title;
    loseSheet.hidden = false;
    say(title + '. ' + line);
  }

  let lookBack=0;
  function win() {
    if(rally && !reduceMotion() && state==='play'){
      state='lookback';lookBack=0;player.facing=-1;moving=false;
      document.body.classList.add('look-back');return;
    }
    var seconds;
    if (state === 'win') return;
    seconds = Math.max(0, Math.round(elapsedMs() / 1000));
    document.body.classList.remove('look-back');
    state = 'win';
    player.x = GOAL_X;
    winTimeEl.textContent = 'Time on the sand: ' + formatClock(seconds);
    winHoldEl.hidden = true;
    winSheet.hidden = false;
    say('The seawall. ' + seconds + ' seconds.');
    if (!victorySent) {
      victorySent = true;
      window.dispatchEvent(new CustomEvent('prologue:complete', {
        detail: { seconds: seconds }
      }));
      if (window.parent !== window) {
        var relay = { type: 'prologue:complete', detail: { seconds: seconds } };
        try {
          var relayRun = new URLSearchParams(location.search).get('runId');
          if (relayRun) relay.runId = relayRun;
        } catch (ignoreRelay) {}
        window.parent.postMessage(relay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
      }
    }
  }

  function clearFireHold() {
    keyFire = false;
    firePointer = false;
    fireQueued = false;
    fireBtn.classList.remove('held');
  }

  function makeSoldiers() {
    var count = 15;
    var list = [];
    var home;
    var lo;
    var hi;
    for (var i = 0; i < count; i++) {
      var x = START_X + 650 + i * (GOAL_X - START_X - 1050) / count;
      home = 90 + i % 5 * 150;
      lo = clamp(home - 72, 18, BEACH_W - 18);
      hi = clamp(home + 72, 18, BEACH_W - 18);
      if (hi - lo < 88) {
        if (lo <= 18) hi = Math.min(BEACH_W - 18, lo + 110);
        else lo = Math.max(18, hi - 110);
      }
      list.push({
        x: x,
        y: home,
        lo: lo,
        hi: hi,
        vy: (i % 2 === 0 ? 1 : -1) * (44 + (i % 4) * 8),
        walk: i * 0.17,
        wrap: i % 2 === 1,
        mode: 'stand',
        t: 0,
        cool: 2 * (1.1 + (i % 4) * 0.45),
        facing: -1,
        away: 1,
        smoke: breach && i % 5 === 2 ? { x: x, y: home, radius: 94 } : null
      });
    }
    return list;
  }

  function missingDispatches() {
    return dispatches.filter(function (item) { return !item.taken; });
  }

  function respawnSoldiersOffscreen() {
    var fresh = makeSoldiers();
    var view = cssW / Math.max(scale, 0.001);
    var edge = player.x - view / 2;
    fresh.forEach(function (soldier, index) {
      soldier.x = edge - 220 - index * 180;
      if (soldier.x < MIN_X + 70) soldier.x = MIN_X + 70 + (index % 5) * 110;
      soldier.y = 70 + (index % 6) * ((BEACH_W - 140) / 6);
      soldier.lo = clamp(soldier.y - 72, 18, BEACH_W - 18);
      soldier.hi = clamp(soldier.y + 72, 18, BEACH_W - 18);
      soldier.mode = 'stand';
      soldier.cool = 0.5 + (index % 3) * 0.35;
      if (soldier.smoke) {
        soldier.smoke.x = soldier.x;
        soldier.smoke.y = soldier.y;
      }
    });
    soldiers = fresh;
    hazards = [];
  }

  function nearestDispatch() {
    var left = missingDispatches();
    if (!left.length) return null;
    left.sort(function (a, b) {
      return Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y);
    });
    return left[0];
  }

  function buildSoldierMask() {
    var w = SOLDIER.w;
    var h = SOLDIER.h;
    var frames;
    var c;
    var g;
    var data;
    var bits;
    var frame;
    var px;
    var py;
    var src;
    var idx;
    if (soldierMask || !imageReady(soldierImg)) return;
    frames = Math.max(1, Math.round(soldierImg.naturalWidth / w));
    c = document.createElement('canvas');
    c.width = w * frames;
    c.height = h;
    g = c.getContext('2d');
    if (!g) return;
    g.drawImage(soldierImg, 0, 0, c.width, c.height);
    try {
      data = g.getImageData(0, 0, c.width, c.height).data;
    } catch (ignoreMask) {
      return;
    }
    bits = new Uint8Array(Math.ceil((w * h * frames) / 8));
    idx = 0;
    for (frame = 0; frame < frames; frame++) {
      for (py = 0; py < h; py++) {
        for (px = 0; px < w; px++) {
          src = py * (w * frames) + frame * w + px;
          if (data[src * 4 + 3] > 16) bits[idx >> 3] |= 1 << (idx & 7);
          idx += 1;
        }
      }
    }
    soldierFrames = frames;
    soldierMask = bits;
  }

  function moveActiveSoldiers(dt) {
    var i;
    var s;
    for (i = 0; i < soldiers.length; i++) {
      s = soldiers[i];
      if (s.mode !== 'stand') continue;
      s.facing = player.x < s.x ? -1 : 1;
      s.walk += dt;
      if (s.hi - s.lo < 1) continue;
      s.y += s.vy * dt;
      if (s.y <= s.lo) {
        s.y = s.lo;
        s.vy = Math.abs(s.vy);
      } else if (s.y >= s.hi) {
        s.y = s.hi;
        s.vy = -Math.abs(s.vy);
      }
    }
  }

  function aimUnit() {
    var m = Math.hypot(aim.x, aim.y);
    if (m < 0.05) return { x: player.facing < 0 ? -1 : 1, y: 0 };
    return { x: aim.x / m, y: aim.y / m };
  }

  function stopSoldier(s, stabbed, blast, direction) {
    const dir=blast || (s.x<player.x?-1:1);
    fallen.push({x:s.x,y:s.y,time:seaTime,dir,blast,stabbed});
    if(fallen.length>48)fallen.shift();
    if(stabbed)bladeHit=true;
    blood.push({x:s.x,y:s.y,angle:direction??(dir<0?Math.PI:0),time:seaTime});
    s.t = 0;
    if (s.wrap && placePickup(s, mines.concat(packs, hearts, dispatches,
      soldiers.filter(function (other) { return other !== s && other.mode === 'parcel'; })))) {
      s.mode = 'parcel';
      s.pickupAt = seaTime + (stabbed ? .1 : 0);
      return;
    }
    s.mode = blast ? 'gone' : stabbed ? 'stabbed' : 'back';
    s.away = player.x <= s.x ? 1 : -1;
  }

  function soldierAttack(s) {
    var dx = player.x - s.x;
    var dy = player.y - s.y;
    var dist = Math.hypot(dx, dy) || 1;
    var ang;
    if (Math.random() < 0.55) {
      ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.22;
      hazards.push({
        kind: 'gunfire',
        x: s.x + (dx / dist) * 22,
        y: s.y + (dy / dist) * 22,
        vx: Math.cos(ang) * 520,
        vy: Math.sin(ang) * 520,
        life: 1.45,
        spent: false,
        hop: 0
      });
      if (window.TrentSfx) {
        var close = dist < 285;
        window.TrentSfx.play(close ? 'gunfire' : 'beach-distant-fire', close ? 1 : .63);
      }
      return;
    }
    hazards.push({
      kind: 'grenade',
      x: s.x,
      y: s.y,
      x0: s.x,
      y0: s.y,
      tx: clamp(player.x + (Math.random() - 0.5) * 120, MIN_X, GOAL_X),
      ty: clamp(player.y + (Math.random() - 0.5) * 80, 24, BEACH_W - 24),
      t: 0,
      flight: 0.9 + Math.random() * 0.35,
      life: 0.3,
      r: 34,
      hop: 0,
      spent: false
    });
  }

  function tryStab(beforeX, beforeY) {
    if (seaTime < stabUntil) return;
    var dx = player.x - beforeX;
    var dy = player.y - beforeY;
    var travel = Math.hypot(dx, dy);
    if (!travel) return;
    var nearest = STAB_REACH;
    var target = null;
    soldiers.forEach(function (soldier) {
      if (soldier.mode !== 'stand') return;
      var offsetX = soldier.x - beforeX;
      var offsetY = soldier.y - beforeY;
      if ((dx * offsetX + dy * offsetY) / travel < Math.hypot(offsetX, offsetY) * .5) return;
      var dist = Math.hypot(soldier.x - player.x, soldier.y - player.y);
      if (dist > nearest) return;
      nearest = dist;
      target = soldier;
    });
    if (!target) return;
    stabFacing = Math.abs(dx) > .1 ? Math.sign(dx) : player.facing;
    stabUntil = seaTime + STAB_TIME;

    stopSoldier(target, true);
    if (window.TrentSfx) window.TrentSfx.play('body', .72);
  }

  function updateSoldiers(dt, allowFire) {
    var i;
    var s;
    var dx;
    var dy;
    var dist;
    for (i = soldiers.length - 1; i >= 0; i--) {
      s = soldiers[i];
      if (s.mode === 'gone') {
        soldiers.splice(i, 1);
        continue;
      }
      if (s.mode === 'back') {
        s.t += dt;
        s.x += s.away * 150 * dt;
        if (s.t > 0.62) s.mode = 'gone';
        continue;
      }
      if (s.mode === 'stabbed') {
        s.t += dt;
        if (s.t > .36) s.mode = 'gone';
        continue;
      }
      if (s.mode === 'parcel') continue;
      s.facing = player.x < s.x ? -1 : 1;
      if (!allowFire) continue;
      s.cool -= dt;
      if (s.cool > 0) continue;
      dx = player.x - s.x;
      dy = player.y - s.y;
      dist = Math.hypot(dx, dy);
      if (dist > SOLDIER_RANGE) {
        s.cool = 0.4;
        continue;
      }
      s.cool = 2 * (2.15 + Math.random() * 2.2);
      if (Math.random() < 0.8) soldierAttack(s);
    }
  }

  function hazardHits(h, hitR) {
    var dx = h.x - player.x;
    var dy = h.y - player.y;
    return dx * dx + dy * dy < hitR * hitR;
  }

  function updateHazards(dt) {
    var i;
    var h;
    var u;
    var hitR;
    var remove;
    for (i = hazards.length - 1; i >= 0; i--) {
      h = hazards[i];
      remove = false;
      hitR = 0;
      if (h.kind === 'gunfire') {
        h.life -= dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        hitR = 22;
        if (h.life <= 0 || h.y < -40 || h.y > BEACH_W + 40 || h.x < MIN_X - 240 || h.x > WALL_X + 80) remove = true;
      } else if (h.kind === 'grenade') {
        h.t += dt;
        u = h.t / h.flight;
        if (u >= 1) {
          h.kind = 'burst';
          h.x = h.tx;
          h.y = h.ty;
          h.t = 0;
          h.life = 0.3;
          blastNearby(h.x,h.y,h.r);
          h.hop = 0;
          hitR = h.r;
          if (window.TrentSfx) window.TrentSfx.play('blast');
        } else {
          h.x = h.x0 + (h.tx - h.x0) * u;
          h.y = h.y0 + (h.ty - h.y0) * u;
          h.hop = Math.sin(Math.min(1, u) * Math.PI);
          hitR = 18;
        }
      } else {
        h.t += dt;
        h.life -= dt;
        hitR = h.r;
        if (h.life <= 0) remove = true;
      }
      if (h.kind==='gunfire' && obstacles.some(o=>o.kind==='log' && hitsObstacle(o,h.x,h.y))) remove=true;
      if (!remove && !h.spent && hitR > 0 && hazardHits(h, hitR)) {
        /* Brace stops rifle fire. A grenade, in the air or when it bursts, still lands. */
        if (h.kind === 'gunfire' && isBracing()) {
          rewardBrace();
          h.spent = true;
          remove = true;
        } else {
          h.spent = true;
          if (h.kind !== 'burst') remove = true;
          if (state === 'play') {
            if (!reduceMotion()) shake = 7;
            startStumble(h.kind==='gunfire'?undefined:h.x,h.kind==='gunfire'?Math.atan2(h.vy,h.vx):undefined);
          }
        }
      }
      if (remove) hazards.splice(i, 1);
    }
  }

  function soldierPixel(s, wx, wy) {
    var destH = 112 * unit();
    var sc = destH / SOLDIER.h;
    var face = s.facing < 0 ? -1 : 1;
    var lift = 14 * unit();
    return {
      x: (wx - s.x) * face * (scale / sc) + SOLDIER.anchorX,
      y: ((wy - s.y) * scale - lift) / sc + SOLDIER.anchorY,
      rad: 2.5 / sc
    };
  }

  function soldierOpaque(frame, px, py) {
    var ix = Math.round(px);
    var iy = Math.round(py);
    var idx;
    if (!soldierMask || frame < 0 || frame >= soldierFrames) return false;
    if (ix < 0 || iy < 0 || ix >= SOLDIER.w || iy >= SOLDIER.h) return false;
    idx = (frame * SOLDIER.h + iy) * SOLDIER.w + ix;
    return (soldierMask[idx >> 3] & (1 << (idx & 7))) !== 0;
  }

  function bulletStampHits(frame, px, py, rad) {
    var r;
    var y;
    var x;
    var box;
    r = Math.ceil(rad);
    if (soldierMask) {
      if (px + r < 0 || py + r < 0 || px - r >= SOLDIER.w || py - r >= SOLDIER.h) return false;
      for (y = -r; y <= r; y++) {
        for (x = -r; x <= r; x++) {
          if (x * x + y * y > rad * rad) continue;
          if (soldierOpaque(frame, px + x, py + y)) return true;
        }
      }
      return false;
    }
    box = SOLDIER_BOX[frame] || SOLDIER_BOX[0];
    return px >= box[0] - rad && px <= box[2] + rad && py >= box[1] - rad && py <= box[3] + rad;
  }

  /* The bullet is the drawn streak. Any overlap with the painted soldier counts. */
  function shotMeetsSoldier(x0, y0, x1, y1, s) {
    var a;
    var b;
    var dist;
    var stride;
    var cover;
    var steps;
    var i;
    var t;
    var frame;
    if (scale < 0.001) return false;
    a = soldierPixel(s, x0, y0);
    b = soldierPixel(s, x1, y1);
    dist = Math.hypot(b.x - a.x, b.y - a.y);
    stride = Math.max(1, a.rad * 0.85);
    cover = Math.hypot(stride * 0.5, a.rad);
    if (Math.max(a.x, b.x) + cover < 0 || Math.max(a.y, b.y) + cover < 0) return false;
    if (Math.min(a.x, b.x) - cover >= SOLDIER.w || Math.min(a.y, b.y) - cover >= SOLDIER.h) return false;
    steps = Math.max(1, Math.ceil(dist / stride));
    frame = soldierIndex(s);
    for (i = 0; i <= steps; i++) {
      t = i / steps;
      if (bulletStampHits(frame, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, cover)) return true;
    }
    return false;
  }

  function updateShots(dt) {
    var i;
    var j;
    var shot;
    var s;
    var k;
    var back;
    var x0;
    var y0;
    var hit;
    for (i = shots.length - 1; i >= 0; i--) {
      hit = false;
      shot = shots[i];
      shot.life -= dt;
      const live=mines.find(m=>!m.spent&&!m.fuse&&Math.hypot(m.x-shot.x,m.y-shot.y)<28);
      if(live){detonations.push({x:live.x,y:live.y,t:seaTime});live.fuse=seaTime+.05;shots.splice(i,1);continue;}
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      k = Math.hypot(shot.vx, shot.vy) || 1;
      back = Math.max(12, Math.hypot(shot.vx * dt, shot.vy * dt));
      x0 = shot.x - (shot.vx / k) * back;
      y0 = shot.y - (shot.vy / k) * back;
      for (j = 0; j < soldiers.length; j++) {
        s = soldiers[j];
        if (s.mode !== 'stand') continue;
        if (shotMeetsSoldier(x0, y0, shot.x, shot.y, s)) {
          detonations.push({x:s.x,y:s.y,t:seaTime});
          stopSoldier(s,false,0,Math.atan2(shot.vy,shot.vx));
          shots.splice(i, 1);
          hit = true;
          break;
        }
      }
      if (hit) continue;
      /* The figure is drawn well above the feet, so a shot through the
         helmet is above the sand before it leaves the picture. */
      if(shot.life<=0&&shot.y>0&&shot.y<BEACH_W)detonations.push({x:shot.x,y:shot.y,t:seaTime});
      if (shot.life <= 0 || shot.y < -280 || shot.y > BEACH_W + 60 || shot.x < -240 || shot.x > WALL_X + 80) {
        shots.splice(i, 1);
      }
    }
  }

  function tryShoot() {
    var dir;
    if (state !== 'play') return;
    if (fireLeft > 0) return;
    if (!fireQueued && !keyFire && !firePointer) return;
    fireQueued = false;
    if (ammo <= 0) return;
    cases.push({x:player.x,y:player.y,face:player.facing,t:seaTime});if(cases.length>28)cases.shift();
    ammo -= 1;
    renderHud();
    fireLeft = FIRE_GAP;
    flash = 0.08;
    Front.sound('ratchet',.38);
    dir = aimUnit();
    shots.push({
      x: player.x + dir.x * 18,
      y: player.y + dir.y * 18,
      vx: dir.x * SHOT_SPEED,
      vy: dir.y * SHOT_SPEED,
      life: 1.05
    });
  }

  function tickWeapons(dt) {
    if (fireLeft > 0) fireLeft = Math.max(0, fireLeft - dt);
    if (flash > 0) flash = Math.max(0, flash - dt);
  }

  function updateSurf(dt) {
    var hit;
    if (isBracing()) {
      if (crestTouchIndex()>=0) rewardBrace();
      surfHold = -1;
      return;
    }
    if (state !== 'play') return;
    hit = crestTouchIndex();
    if (hit >= 0) {
      if (surfHold < 0 && window.TrentSfx) window.TrentSfx.play('beach-wave-hit', SURF_VOLUME_SCALE);
      surfHold = hit;
    }
    if (!heldInZone()) {
      surfHold = -1;
      return;
    }
    pushBack(waves[surfHold].push * dt);
  }

  function updateMinesAndPacks() {
    var i;
    var mine;
    var pack;
    var s;
    var dx;
    var dy;
    for (i = 0; i < mines.length; i++) {
      mine = mines[i];
      if (mine.spent) continue;
      if(mine.fuse&&seaTime>=mine.fuse){
        mine.spent=true;blastNearby(mine.x,mine.y);
        hazards.push({kind:'burst',mine:true,x:mine.x,y:mine.y,r:52,t:0,life:.35,spent:true});
        window.TrentSfx?.play('blast',.72);
        obstacles=obstacles.filter(o=>o.kind!=='log'||Math.hypot(o.x-mine.x,o.y-mine.y)>122);
        continue;
      }
      dx = player.x - mine.x;
      dy = player.y - mine.y;
      if (dx * dx + dy * dy > (mine.r + RADIUS) * (mine.r + RADIUS)) continue;
      mine.spent = true;blastNearby(mine.x,mine.y);
      hazards.push({ kind: 'burst', mine: true, x: mine.x, y: mine.y, r: 52, t: 0, life: .3, spent: true });
      if (!reduceMotion()) shake = 12;
      startStumble(mine.x);
      return true;
    }
    for (i = soldiers.length - 1; i >= 0; i--) {
      s = soldiers[i];
      if (s.mode !== 'parcel' || seaTime < s.pickupAt) continue;
      dx = player.x - s.x;
      dy = player.y - s.y;
      if (dx * dx + dy * dy > 40 * 40) continue;
      ammo += AMMO_PER_PICKUP;
      if (window.TrentSfx) window.TrentSfx.play('foley-metal-a');
      soldiers.splice(i, 1);
      say('Two more bullets.');
    }
    for (i = 0; i < packs.length; i++) {
      pack = packs[i];
      if (pack.taken) continue;
      dx = player.x - pack.x;
      dy = player.y - pack.y;
      if (dx * dx + dy * dy > (pack.r + RADIUS) * (pack.r + RADIUS)) continue;
      pack.taken = true;
      ammo += AMMO_PER_PICKUP;
      if (window.TrentSfx) window.TrentSfx.play('foley-metal-a');
      say('Two more bullets.');
    }
    return false;
  }

  function updatePlay(dt) {
    contactObstacle = null;
    movementNotice = '';
    updateTravelingWave();
    if (seaTime >= nextBeachWind) {
      nextBeachWind = seaTime + 13;
      if (window.TrentSfx) window.TrentSfx.play('foley-wind-a', .36);
    }
    beachAction(dt);
    if (state!=='play') return;
    var stick = controlVector();
    var beforeX = player.x;
    var beforeY = player.y;
    var moved;
    var bracing = isBracing();
    if (stick.x !== 0 || stick.y !== 0) {
      hintEl.hidden = true;
      aim.x = stick.x;
      aim.y = stick.y;
      if (stick.x < -0.25) player.facing = -1;
      else if (stick.x > 0.25) player.facing = 1;
    }
    updateSurf(dt);
    if (!bracing && surfHold < 0) {
      if (stick.x || stick.y) tryMove(stick.x * SPEED * dt * (sprint?1.32:1), stick.y * SPEED * dt * (sprint?1.32:1));
    } else if (surfHold >= 0) {
      movementNotice = 'Wave pushing back. Hold Brace.';
    } else if (stick.x || stick.y) {
      movementNotice = 'Braced. Release Brace to walk.';
    }
    beachRescue(dt,stick);
    if (!bracing) tryStab(beforeX, beforeY);
    if (updateMinesAndPacks()) return;
    hearts.forEach(function (item) {
      if (!item.taken && player.stumbles > 0 && Math.hypot(player.x - item.x, player.y - item.y) < 38) {
        item.taken = true;
        player.stumbles--;
        if (window.TrentSfx) window.TrentSfx.play('life');
        say('Life recovered.');
      }
    });
    dispatches.forEach(function (item) {
      if (!item.taken && Math.hypot(player.x - item.x, player.y - item.y) < 36) {
        item.taken = true;
        if (window.TrentSfx) window.TrentSfx.play('paper');
        say('Dispatch recovered.');
      }
    });
    if (player.x >= GOAL_X - 24) {
      var missingDispatchesList = missingDispatches();
      if (missingDispatchesList.length) {
        movementNotice = 'Collect ' + missingDispatchesList.length + (missingDispatchesList.length === 1 ? ' more dispatch' : ' more dispatches') + ' to complete this level.';
        if (!guideActive) {
          guideActive = true;
          respawnSoldiersOffscreen();
        }
      }
    }
    moved = Math.hypot(player.x - beforeX, player.y - beforeY);
    moving = !bracing && moved > 0.01;
    if (moving) {
      var priorStep = Math.floor(player.step / 6.75);
      player.step += moved * .09;
      if(player.stumbles>=player.maxHearts-1 && player.step-bloodStep>2.4){
        bloodStep=player.step;
        tracks.push({x:player.x,y:player.y,angle:Math.atan2(stick.y,stick.x),side:tracks.length?-tracks[tracks.length-1].side:1});
        if(tracks.length>70)tracks.shift();
      }
      if (rally && player.x < START_X + 1500 && !reduceMotion() && (stick.x || stick.y)
          && (!lastPrint || Math.hypot(player.x - lastPrint.x, player.y - lastPrint.y) >= 26)) {
        lastPrint = { x: player.x, y: player.y, t: seaTime, angle: Math.atan2(stick.y, stick.x),
          side: lastPrint ? -lastPrint.side : 1 };
        footprints.push(lastPrint);
        if (footprints.length > 32) footprints.shift();
      }
      if (window.TrentSfx && (stick.x || stick.y) && Math.floor(player.step / 6.75) > priorStep) {
        var wetSand = surfHold >= 0 || (rally && player.x < START_X + 950);
        const muddy=obstacles.some(o=>o.kind==='crater'&&Math.hypot(o.x-player.x,o.y-player.y)<o.r+43);
        const foot=muddy?'mud-step':rally&&player.x<740?'beach-wave-hit':wetSand?'beach-sand-step':'beach-shingle-step';
        window.TrentSfx.play(foot,foot==='beach-wave-hit'?.25:.56);
      }
    }
    if (lean > 0) lean = Math.max(0, lean - dt);
    if (player.x >= GOAL_X && dispatches.every(function (item) { return item.taken; })) {
      win();
      return;
    }
    tickWeapons(dt);
    tryShoot();
    moveActiveSoldiers(dt);
    updateShots(dt);
    updateSoldiers(dt, true);
    updateHazards(dt);
  }

  function updateStumble(dt) {
    updateStrikes();
    stumbleT += dt;
    tickWeapons(dt);
    moveActiveSoldiers(dt);
    updateShots(dt);
    updateSoldiers(dt, false);
    updateHazards(dt);
    updateSurf(dt);
    if (stumbleT < STUMBLE_TIME) return;
    if (player.stumbles >= player.maxHearts) lose();
    else state = 'play';
  }

  function updateTravelingWave() {
    var wave = waves[0];
    if (wave && crestPose(wave) + 130 < wave.x0) {
      waves = [];
      surfHold = -1;
    }
    if (waves.length || seaTime < nextWave) return;
    var ys = [0.72, 0.27, 0.55, 0.38];
    var reach = clamp(cameraY + (cssH * ys[waveLane % ys.length] - sandTop) / scale, 75, BEACH_W - 75);
    waves = [{ x0: cameraX, x1: cameraX + cssW / scale + 25, born: seaTime,
      reach: reach, amp: [94, 134, 112, 120][waveLane % 4], push: 360,
      paint: crypto.getRandomValues(surfRandom)[0] % surfArt.length }];
    waveLane++;
    if (window.TrentSfx) window.TrentSfx.play('beach-breaker', .7 * SURF_VOLUME_SCALE);
    nextWave = seaTime + cssW / scale / SURF_SPEED + 2;
  }

  function braceNeeded() {
    var i;
    var wave;
    var shape;
    var head;
    var s;
    var p;
    var dx;
    var dy;
    if (state !== 'play') return false;
    if (surfHold >= 0) return true;
    for (i = 0; i < waves.length; i++) {
      wave = waves[i];
      if (player.x < wave.x0 - 20 || player.x > wave.x1 + 20) continue;
      shape = crestShape(wave);
      head = crestPose(wave);
      for (s = 0; s <= 8; s++) {
        p = crestPoint(head, shape.mid, shape.amp, s / 8);
        dx = p.x - player.x;
        dy = p.y - player.y;
        if (dx > -40 && dx < 150 && dx * dx + dy * dy < 120 * 120) return true;
      }
    }
    return false;
  }

  function refreshBrace() {
    var hot = braceNeeded();
    var held = isBracing() && (state === 'play' || state === 'stumble');
    braceBtn.classList.toggle('warn', hot && !held);
    braceBtn.classList.toggle('held', held);
    braceBtn.setAttribute('aria-pressed', held ? 'true' : 'false');
  }

  function refreshFire() {
    var held = (keyFire || firePointer) && (state === 'play' || state === 'stumble');
    fireBtn.classList.toggle('held', held);
    fireBtn.setAttribute('aria-pressed', held ? 'true' : 'false');
  }

  function worldToX(x) { return (x - cameraX) * scale; }
  function worldToY(y) { return sandTop + (y - cameraY) * scale; }

  function frameCamera() {
    var view = cssW / Math.max(scale, 0.001);
    cameraX = player.x - view / 2;
    if(state==='lookback')cameraX-=view*.24*Math.sin(lookBack*Math.PI/2);
    // Look ahead from the ramp so the first bomb lands clear of the chapter menu.
    if (rally && player.x < 740) {
      var lookAhead = clamp(bombSites[0].x - START_X - view * .21, 0, view * .18);
      cameraX += lookAhead * clamp((740 - player.x) / (740 - START_X), 0, 1);
    }
    var screenY = worldToY(player.y);
    if (screenY > cssH * .75) cameraY += (screenY - cssH * .75) / scale;
    if (screenY < cssH * .25) cameraY -= (cssH * .25 - screenY) / scale;
    cameraY = clamp(cameraY, 0, BEACH_W - (cssH - sandTop) / scale);
  }

  function imageReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function drawBeach() {
    if (!imageReady(beachImg)) return;
    var iw = beachImg.naturalWidth;
    var ih = beachImg.naturalHeight;
    var width = Math.max(cssW * 1.15, cssH * iw / ih);
    var travel = clamp((cameraX + 180) / (WALL_X + 180), 0, 1);
    var x = -(width - cssW) * travel;
    var split = Math.round(ih * .24);
    var top = worldToY(0);
    if (top > 0) ctx.drawImage(beachImg, 0, 0, iw, split, x, 0, width, top + 1);
    ctx.drawImage(beachImg, 0, split, iw, ih - split, x, top, width, BEACH_W * scale);
  }

  function drawTidalBeach() {
    var tide = worldToY(0);
    if (tide > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cssW, tide + 15);
      ctx.clip();
      for (var boat = 0; boat < 2; boat++) {
        var x = cssW * (.35 + boat * .34) - cameraX * .055 * scale;
        var y = tide * (.95 - boat * .08) + 11 + Math.sin(visualTime * 1.4 + boat * 2.1) * 1.4;
        var width = Math.min(tide * .98, cssH * (.20 - boat * .056));
        var wake = ctx.createLinearGradient(x - width * 1.55, y, x, y);
        wake.addColorStop(0, 'rgba(174,199,195,0)');
        wake.addColorStop(1, 'rgba(194,211,201,.45)');
        ctx.fillStyle = wake;
        ctx.beginPath();
        ctx.ellipse(x - width * .72, y + 1, width * .83, width * .036, 0, 0, Math.PI * 2);
        ctx.fill();
        if (imageReady(craftImg)) {
          ctx.globalAlpha = boat === 0 ? .58 : .35;
          var height = width * craftImg.naturalHeight / craftImg.naturalWidth;
          ctx.drawImage(craftImg, x - width / 2, y - height * .86, width, height);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }
    // The tide pools are fixed to the beach. Only drawSurf paints the moving hazard.
    var start = Math.floor(cameraX / 430) - 2;
    var end = start + Math.ceil(cssW / (430 * scale)) + 4;
    for (var segment = start; segment <= end; segment++) {
      var poolX = worldToX(segment * 430 + 130);
      var poolY = worldToY(34 + 16 * Math.sin(segment * 1.7));
      var pool = ctx.createLinearGradient(poolX, poolY - 11 * scale, poolX, poolY + 18 * scale);
      pool.addColorStop(0, 'rgba(89,108,105,.09)');
      pool.addColorStop(.54, 'rgba(69,99,101,.37)');
      pool.addColorStop(1, 'rgba(146,137,113,.06)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(poolX, poolY, 250 * scale, 15 * scale, -.028, 0, Math.PI * 2);
      ctx.fill();
    }
    if (reduceMotion()) return;
    footprints.forEach(function (print) {
      var fade = 1 - (seaTime - print.t) / 4;
      if (fade <= 0) return;
      ctx.save();
      ctx.translate(worldToX(print.x), worldToY(print.y));
      ctx.rotate(print.angle);
      ctx.fillStyle = 'rgba(51,48,41,' + fade * .34 + ')';
      ctx.beginPath();
      ctx.ellipse(-7 * scale, print.side * 8 * scale, 8 * scale, 4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawShingleRidge() {
    // Leave a shallow horizon in view when the camera tracks Trent down the beach.
    var edge = Math.max(cssH * .12, worldToY(0));
    ctx.save();
    ctx.globalAlpha = worldToY(0) < edge ? .76 : 1;
    var basin = Math.floor(cameraX / 390) - 1;
    var last = basin + Math.ceil(cssW / (390 * scale)) + 2;
    for (var section = basin; section <= last; section++) {
      var worldX = section * 390;
      var x = worldToX(worldX);
      var width = 390 * scale;
      var dune = clamp((worldX - GOAL_X * .17) / (GOAL_X * .45), 0, 1);
      var crest = edge - (9 + dune * (30 + 18 * Math.sin(section * 2.4))) * scale;
      var fill = ctx.createLinearGradient(x, crest, x, edge + 7 * scale);
      fill.addColorStop(0, dune > .45 ? '#85806a' : '#797d77');
      fill.addColorStop(1, dune > .45 ? '#555449' : '#686c63');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, edge);
      ctx.quadraticCurveTo(x + width * .42, crest, x + width, edge);
      ctx.closePath();
      ctx.fill();
      var prop = section % 3 === 0 ? logImg : wireImg;
      if (imageReady(prop)) {
        ctx.save();
        ctx.globalAlpha = .58;
        ctx.drawImage(prop, x + width * .24, edge - (14 + dune * 18) * scale,
          (prop === logImg ? 111 : 49) * scale, (prop === logImg ? 11 : 26) * scale);
        ctx.restore();
      }
      ctx.fillStyle = '#504b42';
      ctx.fillRect(x + width * .76, edge - (12 + dune * 18) * scale, 4 * scale, 12 * scale);
    }
    var flash = reduceMotion() ? 0 : Math.max(0, 1 - ((visualTime + 2) % 8) / .42);
    var smokeY = edge * .53;
    var drift = reduceMotion() ? .5 : (visualTime / 9) % 1;
    var progress = clamp(1 - (WALL_X - player.x) / (cssW / scale * 1.35), 0, 1);
    if (progress > 0 && imageReady(wallImg)) {
      var crown = Math.min(edge, (16 + 88 * progress) * scale);
      var wallX = worldToX(WALL_X) - Math.min(cssW * .63, 470 * scale);
      ctx.drawImage(wallImg, 0, 0, wallImg.naturalWidth, wallImg.naturalHeight * .22,
        wallX, edge - crown, 548 * scale, crown);
    }
    for (var bank = 0; bank < 3; bank++) {
      var offset = (drift + bank / 3) % 1;
      var smokeX = cssW * (.24 + bank * .19 + offset * .22);
      drawWeatherEffect(1, smokeX, smokeY, cssW * (.19 + offset * .08),
        Math.sin(Math.PI * offset) * (.42 + flash * .25));
      if (flash > 0 && bank === 1) {
        var glow = ctx.createRadialGradient(smokeX, smokeY, 0, smokeX, smokeY, cssH * .26);
        glow.addColorStop(0, 'rgba(240,182,124,' + flash * .4 + ')');
        glow.addColorStop(1, 'rgba(240,182,124,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(smokeX - cssH * .26, smokeY - cssH * .26, cssH * .52, cssH * .52);
      }
    }
    ctx.restore();
  }

  function drawBreachGround() {
    var ground = ctx.createLinearGradient(worldToX(START_X), 0, worldToX(START_X + 2100), 0);
    ground.addColorStop(0, 'rgba(114,121,119,.12)');
    ground.addColorStop(1, 'rgba(65,52,39,.27)');
    ctx.fillStyle = ground;
    ctx.fillRect(0, worldToY(0), cssW, BEACH_W * scale);
    var first = Math.max(0, Math.floor((cameraX - START_X - 480) / 95));
    var last = first + Math.ceil(cssW / (95 * scale)) + 3;
    for (var tuft = first; tuft < last; tuft++) {
      var x = worldToX(START_X + 480 + tuft * 95);
      var y = worldToY(24 + (tuft % 2) * (BEACH_W - 60) + 8 * Math.sin(tuft * 1.9));
      ctx.strokeStyle = tuft % 3 === 0 ? 'rgba(210,209,181,.44)' : 'rgba(81,89,59,.43)';
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      for (var blade = -2; blade <= 2; blade++) {
        ctx.moveTo(x + blade * 2 * scale, y);
        ctx.lineTo(x + blade * 6 * scale, y - (12 - Math.abs(blade) * 3) * scale);
      }
      ctx.stroke();
    }
    if (!imageReady(wallImg)) return;
    var left = worldToX(MIN_X);
    if (left < -230 * scale) return;
    drawFieldWall(left, true);
    for (var wallY = 30; wallY < BEACH_W; wallY += 94) {
      ctx.strokeStyle = '#63574a';
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(left - 13 * scale, worldToY(wallY));
      ctx.lineTo(left + 3 * scale, worldToY(wallY + 8));
      ctx.lineTo(left + 11 * scale, worldToY(wallY + 5));
      ctx.stroke();
    }
    if (reduceMotion()) return;
    ctx.fillStyle = 'rgba(201,190,164,.34)';
    for (var grain = 0; grain < 14; grain++) {
      var fall = (visualTime * .28 + grain * .137) % 1;
      ctx.fillRect(left + (5 + (grain % 4) * 13 + fall * 21) * scale,
        worldToY(34 + grain * 52 + fall * 58), 2 * scale, 2 * scale);
    }
  }

  function drawShelter() {
    var x = worldToX(GOAL_X + 115);
    if (x > cssW + 190 * scale) return;
    // The exit is a whole finish line, so keep the doorway on a fixed central lane.
    var y = worldToY(BEACH_W / 2);
    var ready = dispatches.every(function (item) { return item.taken; });
    var width = 114 * scale;
    var height = 146 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(-width, height * .35);
    ctx.lineTo(-width, -height * .57);
    ctx.quadraticCurveTo(-width * .45, -height, 0, -height * .57);
    ctx.lineTo(0, height * .35);
    ctx.closePath();
    var concrete = ctx.createLinearGradient(-width, 0, 0, 0);
    concrete.addColorStop(0, '#807c66');
    concrete.addColorStop(1, '#414442');
    ctx.fillStyle = concrete;
    ctx.fill();
    if (imageReady(wallImg)) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = .65;
      ctx.drawImage(wallImg, wallImg.naturalWidth * .09, wallImg.naturalHeight * .14,
        wallImg.naturalWidth * .75, wallImg.naturalHeight * .69,
        -width * 1.05, -height * .83, width * 1.1, height * 1.19);
      ctx.restore();
    }
    ctx.fillStyle = '#444139';
    ctx.fillRect(-width * .80, -height * .41, width * .61, height * .76);
    var recess = ctx.createLinearGradient(0, -height * .37, 0, height * .35);
    recess.addColorStop(0, '#171c1a');
    recess.addColorStop(1, '#35372c');
    ctx.fillStyle = recess;
    ctx.fillRect(-width * .75, -height * .37, width * .51, height * .72);
    if (ready) {
      var lamp = ctx.createRadialGradient(-width * .5, -height * .44, 0,
        -width * .5, -height * .44, width * .58);
      lamp.addColorStop(0, 'rgba(255,199,107,.88)');
      lamp.addColorStop(1, 'rgba(255,174,83,0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(-width * 1.1, -height, width * 1.2, height);
    }
    ctx.fillStyle = ready ? '#ffd59a' : '#828073';
    ctx.fillRect(-width * .53, -height * .47, width * .07, height * .04);
    ctx.fillStyle = '#53544c';
    ctx.fillRect(-width * .27, -height * .85, width * .12, height * .2);
    ctx.restore();
    var plume = reduceMotion() ? .45 : (visualTime * .3) % 1;
    drawWeatherEffect(1, x - width * (.2 - plume * .23), y - height * (.8 + plume * .52),
      width * (.35 + plume * .26), .32 * Math.sin(plume * Math.PI));
  }

  function drawWeatherEffect(frame, x, y, width, opacity) {
    if (!imageReady(weatherEffects)) return false;
    var cell = weatherEffects.naturalWidth / 2;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(weatherEffects, frame % 2 * cell, Math.floor(frame / 2) * cell, cell, cell,
      x - width / 2, y - width * .64, width, width);
    ctx.restore();
    return true;
  }

  function drawCraft() {
    var w;
    var h;
    var rampX;
    var baseY;
    if (!rally || !imageReady(craftImg)) return;
    w = 260 * unit();
    h = w * (craftImg.naturalHeight / craftImg.naturalWidth);
    rampX = worldToX(500);
    baseY = worldToY(START_Y) + 43*unit();
    var surge = reduceMotion() ? 0 : Math.sin(visualTime * 2.2);
    drawWeatherEffect(0, rampX - w * .45 + surge * w * .07, baseY - h * .07,
      w * (1.02 + surge * .08), .45 + surge * .13);
    ctx.save();ctx.translate(rampX-w*.31,baseY-h*.35+surge*2*unit());
    if(!reduceMotion())ctx.rotate(-.09*Math.max(0,1-rampAge/.86));
    ctx.drawImage(craftImg,-w*.69,-h*.65,w,h);ctx.restore();
  }

  function drawCrater(o, alpha) {
    var x = worldToX(o.x);
    var y = worldToY(o.y);
    var rx = o.r * scale * 1.2;
    var ry = Math.max(4, o.r * scale * 0.7);
    if (rx < 2) return;
    var g = ctx.createRadialGradient(x - rx * 0.2, y - ry * 0.25, ry * 0.15, x, y, rx);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(86, 84, 78, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + ry * 0.2, rx * 1.08, ry * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
    g.addColorStop(0, '#4e504c');
    g.addColorStop(0.72, '#3a3c38');
    g.addColorStop(1, '#9a968e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 232, 224, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.9, ry * 0.88, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function obstacleSprite(kind, original, index) {
    var alternate = obstacleVariants[kind];
    return index % 2 === 0 && imageReady(alternate) ? alternate : original;
  }

  function drawWire(o, alpha, index) {
    var image = obstacleSprite('wire', wireImg, index);
    if (!imageReady(image)) return;
    var x = worldToX(o.x);
    var w = o.w * scale;
    ctx.save();
    for (var y = o.y; y < o.y + o.h; y += 54) {
      var h = Math.min(54, o.y + o.h - y) * scale;
      var top = worldToY(y);
      var patchCover = o.smoke && Math.abs(y + 27 - o.smoke.y) < o.smoke.radius ? hazardSmokeCover(o.smoke) : 0;
      ctx.globalAlpha = Math.max(.75, alpha) * (1 - patchCover * .96);
      if (top + h > 0 && top < cssH) ctx.drawImage(image, x, top, w, h);
    }
    ctx.restore();
  }

  function drawBlockingGround() {
    ctx.save();
    ctx.globalAlpha = .5;
    obstacles.forEach(function (o) {
      if (state !== 'play' || contactObstacle !== o) return;
      var x = worldToX(o.x);
      var y = worldToY(o.y);
      var width = (o.w || o.r * 2) * scale;
      var height = (o.h || o.r * 2) * scale;
      if (x + width < 0 || x - width > cssW || y + height < 0 || y - height > cssH) return;
      ctx.beginPath();
      if (o.w !== undefined) ctx.rect(x, y, width, height);
      else ctx.arc(x, y, o.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(240, 153, 60, .30)';
      ctx.fill();
      ctx.strokeStyle = '#ffc16d';
      ctx.lineWidth = 3;
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawHedgehog(o, alpha, index) {
    var d;
    var image = obstacleSprite('hedgehog', hedgehogImg, index);
    if (!imageReady(image)) return;
    d = o.r * scale * 3.1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, worldToX(o.x) - d / 2, worldToY(o.y) - d / 2, d, d);
    ctx.restore();
  }

  function drawObstacles() {
    var i;
    var o;
    var alpha;
    for (i = 0; i < obstacles.length; i++) {
      o = obstacles[i];
      if (o.kind !== 'crater') continue;
      alpha = obstacleAlpha(o.x, o.y);
      if (alpha < 0.04) continue;
      var visibility = 1 - hazardSmokeCover(o.smoke) * .94;
      ctx.save();
      ctx.globalAlpha = visibility;
      if (!drawPainted(obstacleSprite('crater', craterImg, i), o.x, o.y, o.r * 2.9)) drawCrater(o, alpha * visibility);
      ctx.restore();
    }
    for (i = 0; i < obstacles.length; i++) {
      o = obstacles[i];
      if (o.kind === 'crater') continue;
      if (o.kind === 'log') {
        var log = obstacleSprite('log', logImg, i);
        ctx.save();
        ctx.globalAlpha = 1 - hazardSmokeCover(o.smoke) * .94;
        if (imageReady(log)) ctx.drawImage(log, worldToX(o.x), worldToY(o.y), o.w * scale, o.h * scale);
        else { ctx.fillStyle = '#49382c'; ctx.fillRect(worldToX(o.x), worldToY(o.y), o.w * scale, o.h * scale); }
        ctx.restore();
        continue;
      }
      alpha = obstacleAlpha(o.kind === 'wire' ? o.x + o.w / 2 : o.x, o.kind === 'wire' ? o.y + o.h / 2 : o.y);
      if (alpha < 0.04) continue;
      if (o.kind === 'wire') drawWire(o, alpha, i);
      else drawHedgehog(o, alpha * (1 - hazardSmokeCover(o.smoke) * .94), i);
    }
  }

  function drawFieldWall(edge, behind) {
    var wall = imageReady(fieldWall) ? fieldWall : wallImg;
    var h = BEACH_W * scale;
    var w = h * .29;
    var x = edge - w * (behind ? .78 : .21);
    if (x > cssW || x+w < 0) return;
    ctx.drawImage(wall, x, worldToY(0), w, h);
  }

  function drawWall() {
    if (!imageReady(wallImg)) return;
    drawFieldWall(worldToX(WALL_X), false);
    if (breach) {
      drawShelter();
      for (var drift = 0; drift < 3; drift++) {
        var phase = reduceMotion() ? .35 : (visualTime * .29 + drift / 3) % 1;
        var driftX = worldToX(MIN_X + 40 + phase * 205);
        if (driftX < -160 || driftX > cssW + 160) continue;
        drawWeatherEffect(1, driftX, worldToY(145 + drift * 207) - phase * 17 * unit(),
          (128 + phase * 125) * unit(), Math.sin(phase * Math.PI) * .33);
      }
    }
    if (!rally && !breach) {
      drawFieldWall(worldToX(MIN_X), true);
    }
  }

  function drawSmoke() {
    var i;
    var puff;
    var driftX;
    var driftY;
    var x;
    var y;
    var rad;
    var g;
    for (i = 0; i < puffs.length; i++) {
      puff = puffs[i];
      driftX = 0;
      driftY = 0;
      if (!reduceMotion()) {
        driftX = Math.sin(visualTime * 0.45 + puff.phase) * 18;
        driftY = Math.cos(visualTime * 0.32 + puff.phase) * 8;
      }
      x = worldToX(puff.x) + driftX;
      y = worldToY(puff.y) + driftY;
      rad = puff.rad * scale;
      if (rad < 2 || x < -rad || x > cssW + rad) continue;
      g = ctx.createRadialGradient(x, y, rad * 0.15, x, y, rad);
      g.addColorStop(0, 'rgba(214, 218, 214, 0.42)');
      g.addColorStop(0.55, 'rgba(186, 192, 188, 0.22)');
      g.addColorStop(1, 'rgba(186, 192, 188, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function traceCrest(wave, head, mid, amp) {
    var steps = 16;
    var s;
    var p;
    var started = false;
    var any = false;
    ctx.beginPath();
    for (s = 0; s <= steps; s++) {
      p = crestPoint(head, mid, amp, s / steps);
      if (p.x < wave.x0 || p.x > wave.x1) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(worldToX(p.x), worldToY(p.y));
        started = true;
        any = true;
      } else ctx.lineTo(worldToX(p.x), worldToY(p.y));
    }
    return any;
  }

  function surfTexture(art) {
    if (art.texture) return art.texture;
    var image = art.image;
    if (!imageReady(image)) return null;
    var texture = document.createElement('canvas');
    texture.width = Math.ceil((SURF_ART_WIDTH + crestPoint(0, 0, 1, 0).x) * SURF_TEXTURE_SCALE);
    texture.height = image.naturalHeight;
    var paint = texture.getContext('2d');
    // Bend the painted foam once so its leading edge follows the collision curve.
    for (var row = 0; row < texture.height; row++) {
      var height = 2 * (row + 0.5) / texture.height - 1;
      var point = crestPoint(0, 0, 1, 0.5 + Math.asin(height) / Math.PI);
      paint.drawImage(image, 0, row, image.naturalWidth, 1,
        Math.round(point.x * SURF_TEXTURE_SCALE), row, SURF_ART_WIDTH * SURF_TEXTURE_SCALE, 1);
    }
    art.texture = texture;
    return texture;
  }

  function drawSurfStage(wave, head, shape) {
    if (!imageReady(surfStages) || reduceMotion()) return;
    var span = wave.x1 - wave.x0;
    var travel = clamp((wave.x1 - head) / span, 0, 1.15);
    var stage = Math.min(3, travel * 3.4);
    var lower = Math.floor(stage);
    var blend = stage - lower;
    var cell = surfStages.naturalWidth / 2;
    var width = (122 + travel * 42) * scale;
    var height = shape.amp * 2 * scale;
    var left = worldToX(head - 27 + travel * 38);
    var top = worldToY(shape.mid - shape.amp);
    var fade = .82 * (1 - clamp((travel - .9) / .25, 0, 1));
    ctx.save();
    ctx.globalAlpha = fade * (1 - blend);
    ctx.drawImage(surfStages, lower % 2 * cell, Math.floor(lower / 2) * cell, cell, cell,
      left, top, width, height);
    if (blend > 0) {
      var next = lower + 1;
      ctx.globalAlpha = fade * blend;
      ctx.drawImage(surfStages, next % 2 * cell, Math.floor(next / 2) * cell, cell, cell,
        left, top, width, height);
    }
    ctx.restore();
  }

  function drawSurf() {
    var i;
    var wave;
    var shape;
    var head;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (i = 0; i < waves.length; i++) {
      wave = waves[i];
      if (worldToX(wave.x1) < -50 || worldToX(wave.x0) > cssW + 50) continue;
      shape = crestShape(wave);
      head = crestPose(wave);
      var texture = surfTexture(surfArt[wave.paint]);
      if (texture) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(worldToX(wave.x0), 0, (wave.x1 - wave.x0) * scale, cssH);
        ctx.clip();
        ctx.drawImage(texture, worldToX(head - SURF_ART_CREST_OFFSET), worldToY(shape.mid - shape.amp),
          texture.width * scale / SURF_TEXTURE_SCALE, 2 * shape.amp * scale);
        drawSurfStage(wave, head, shape);
        if (!reduceMotion()) {
          var foamAge = seaTime - wave.born;
          ctx.fillStyle = 'rgba(235,249,249,.36)';
          for (var fleck = 0; fleck < 12; fleck++) {
            var phase = (foamAge * .86 + fleck * .37) % 1;
            var edge = crestPoint(head, shape.mid, shape.amp, (fleck + .5) / 12);
            ctx.globalAlpha = 1 - phase;
            ctx.beginPath();
            ctx.ellipse(worldToX(edge.x + 6 + phase * 34), worldToY(edge.y),
              Math.max(1, (2 + phase * 8) * scale), Math.max(.6, 2 * scale), 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
        continue;
      }
      if (!traceCrest(wave, head, shape.mid, shape.amp)) continue;
      ctx.strokeStyle = 'rgba(118, 164, 174, 0.5)';
      ctx.lineWidth = Math.max(4, 34 * scale);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 252, 252, 0.95)';
      ctx.lineWidth = Math.max(1.5, 4 * scale);
      ctx.stroke();
      if (!traceCrest(wave, head + 18, shape.mid + 4, shape.amp * 0.62)) continue;
      ctx.strokeStyle = 'rgba(232, 246, 246, 0.75)';
      ctx.lineWidth = Math.max(1.5, 2.5 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPainted(img, x, y, worldW) {
    var px;
    var py;
    var dw;
    var dh;
    if (!imageReady(img)) return false;
    dw = worldW * scale;
    dh = dw * (img.naturalHeight / img.naturalWidth);
    px = worldToX(x);
    py = worldToY(y);
    if (px < -dw || px > cssW + dw) return true;
    ctx.drawImage(img, px - dw * 0.5, py - dh * 0.62, dw, dh);
    return true;
  }

  function drawCartoonMine(x, y) {
    var px = worldToX(x);
    var py = worldToY(y);
    var rad = 15 * scale;
    if (px < -40 || px > cssW + 40) return;
    ctx.fillStyle = 'rgba(176, 154, 116, 0.95)';
    ctx.beginPath();
    ctx.ellipse(px, py + rad * 0.55, rad * 1.4, rad * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e6848';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#243028';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py - rad);
    ctx.lineTo(px, py - rad - 8);
    ctx.moveTo(px - rad * 0.75, py + rad * 0.15);
    ctx.lineTo(px - rad - 7, py + rad * 0.6);
    ctx.moveTo(px + rad * 0.75, py + rad * 0.15);
    ctx.lineTo(px + rad + 7, py + rad * 0.6);
    ctx.stroke();
  }

  function drawAmmoFallback(x, y) {
    var px = worldToX(x);
    var py = worldToY(y);
    if (px < -40 || px > cssW + 40) return;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#e2c07a';
    ctx.fillRect(-11, -3, 17, 6);
    ctx.beginPath();
    ctx.moveTo(6, -3);
    ctx.lineTo(14, 0);
    ctx.lineTo(6, 3);
    ctx.fill();
    ctx.restore();
  }

  function drawMinesAndPacks() {
    var i;
    var mine;
    var pack;
    for (i = 0; i < mines.length; i++) {
      mine = mines[i];
      if (mine.spent) continue;
      ctx.save();
      ctx.globalAlpha = 1 - hazardSmokeCover(mine.smoke) * .96;
      if (!drawPainted(mineImg, mine.x, mine.y, 62)) drawCartoonMine(mine.x, mine.y);
      ctx.restore();
    }
    for (i = 0; i < packs.length; i++) {
      pack = packs[i];
      if (pack.taken) continue;
      drawAmmo(pack);
    }
    dispatches.forEach(function (item) {
      if (item.taken) return;
      drawPainted(dispatchImg, item.x, item.y, 52);
      ctx.fillStyle = '#fff3c7';
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px system-ui';
      ctx.fillText('DISPATCH', worldToX(item.x), worldToY(item.y) - 34);
    });
    hearts.forEach(function (item) {
      if (item.taken) return;
      ctx.save();
      ctx.globalAlpha = 1 - hazardSmokeCover(item.smoke) * .96;
      drawPainted(heartImg, item.x, item.y, 46);
      ctx.restore();
    });
  }

  function drawAmmo(item) {
    ctx.save();
    ctx.globalAlpha = 1 - hazardSmokeCover(item.smoke) * .96;
    if (!drawPainted(ammoImg, item.x, item.y, 45)) drawAmmoFallback(item.x, item.y);
    ctx.restore();
  }

  function drawCover(patch) {
    var x = worldToX(patch.x), y = worldToY(patch.y), radius = patch.radius * scale;
    if (x < -radius * 2 || x > cssW + radius * 2 || y < -radius || y > cssH + radius) return;
    var alpha = hazardSmokeCover(patch);
    if (alpha <= .015) return;
    var drift = reduceMotion() ? 0 : Math.sin(visualTime * .69 + patch.x * .016) * radius * .18;
    if(moving&&!reduceMotion()){
      const force=clamp(1-Math.hypot(patch.x-player.x,patch.y-player.y)/patch.radius,0,1);
      drift+=force*radius*.55*player.facing;
      y-=force*radius*.27;
    }
    var fog = ctx.createRadialGradient(x, y, radius * .08, x, y, radius * 1.2);
    fog.addColorStop(0, 'rgba(129,130,125,' + alpha * .73 + ')');
    fog.addColorStop(1, 'rgba(129,130,125,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(x - radius * 1.2, y - radius * 1.2, radius * 2.4, radius * 2.4);
    drawWeatherEffect(1, x + drift * .7, y + radius * .27, radius * 2.3, alpha * .78);
    drawWeatherEffect(1, x - radius * .55 + drift, y + radius * .06, radius * 1.4, alpha * .46);
  }

  function drawAftermath(){
    const s=unit();
    if(rally){
      for(const [x,y] of [[615,260],[687,570]]){
        Aftermath.stain(ctx,worldToX(x),worldToY(y),94*s,seaTime,true);
        Aftermath.prop(ctx,1,worldToX(x),worldToY(y),102*s);
      }
    }
    for(let i=0;i<6;i++){
      const x=worldToX(START_X+930+i*830);
      if(x< -120||x>cssW+120)continue;
      const y=worldToY(i%2?BEACH_W-64:116);
      Aftermath.prop(ctx,[3,7,6][i%3],x,y,86*s);
      Aftermath.prop(ctx,2,x+52*s,y+5*s,29*s);
    }
    for(const m of tracks){
      const x=worldToX(m.x);
      if(x>-20&&x<cssW+20)Aftermath.footprint(ctx,x,worldToY(m.y),m.angle,s,m.side);
    }
    for(const m of fallen){
      const age=seaTime-m.time,t=reduceMotion()?1:clamp(age/(m.blast?.62:m.stabbed?.36:.62),0,1);
      const x=worldToX(m.x)+m.dir*(m.blast?110*s:m.stabbed?0:93*scale)*t,y=worldToY(m.y);
      if(x< -150||x>cssW+150)continue;
      Aftermath.stain(ctx,x,y,51*s,age-.25,rally&&m.x<740);
      ctx.save();ctx.globalAlpha=m.blast?1:clamp((t-.32)*1.6,0,1);
      Aftermath.prop(ctx,1,x,y-(m.blast?90:m.stabbed?0:12)*s*4*t*(1-t),109*s,m.dir*(t-1)*(m.blast?3:1));
      if(m.blast)Aftermath.prop(ctx,7,x-m.dir*80*t*s,y-290*t*(1-t)*s,36*s,m.dir*12.56*t);
      Aftermath.prop(ctx,2,x+m.dir*64*t*s,y-180*t*(1-t)*s,24*s,m.dir*6.28*t);
      ctx.restore();
    }
  }

  function drawBlood() {
    blood = blood.filter(function (hit) { return seaTime - hit.time < .28; });
    blood.forEach(function (hit) {
      var age = (seaTime - hit.time) / .28;
      ctx.save();
      ctx.translate(worldToX(hit.x), worldToY(hit.y) - 54 * unit());
      Aftermath.spray(ctx,0,0,1,age*.28,unit()*.7,false,hit.angle);
      ctx.rotate(hit.angle);
      ctx.globalAlpha = (1 - age) * .84;
      ctx.fillStyle = '#801c25';
      for (var i = 0; i < 9; i++) {
        var spread = (i % 2 ? -1 : 1) * i * 1.8;
        ctx.beginPath();
        ctx.ellipse((i * 2 + 2) * (.32 + age) * unit(), spread * (.35 + age) * unit(),
          (3.7 - i * .28) * unit(), (2.5 - i * .15) * unit(), spread * .04, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function trentIndex() {
    var pose = state === 'pause' ? pausedState : state;
    var n;
    if (pose === 'stumble' || pose === 'lose') {
      n = Math.min(3, Math.floor((stumbleT / STUMBLE_TIME) * 4));
      return 10 + n;
    }
    if (pose === 'play' && isBracing()) {
      n = reduceMotion() ? 0 : Math.floor(visualTime / 0.18) % 2;
      return 8 + n;
    }
    if (pose === 'play' && moving) {
      n = reduceMotion() ? 0 : Math.floor(player.step / 1.35) % 6;
      return 2 + n;
    }
    n = reduceMotion() ? 0 : Math.floor(visualTime / 0.48) % 2;
    return n;
  }

  function trentReaction(pose) {
    if (!imageReady(trentReactionImg)) return -1;
    if (pose === 'stumble') {
      var age = stumbleT / STUMBLE_TIME;
      if (age < .26) return 2;
      if (age > .58 && player.stumbles < player.maxHearts) return 3;
    }
    if (pose === 'play') {
      if (isBracing()) return 0;
      if (flash > 0 && !reduceMotion()) return 1;
    }
    return -1;
  }

  function drawTrent() {
    var index;
    var destH;
    var destW;
    var s;
    var face;
    var pose = state === 'pause' ? pausedState : state;
    var reaction = trentReaction(pose);
    var stabbing = pose === 'play' && !isBracing() && seaTime < stabUntil && imageReady(trentStabImg);
    var walking = reaction < 0 && pose === 'play' && moving && !isBracing();
    var painted = walking ? trentWalkImg : trentActionImg;
    if (reaction < 0 && !imageReady(painted) && !imageReady(trentImg)) return;
    index = trentIndex();
    destH = 112 * unit();
    destW = destH * (TRENT.w / TRENT.h);
    s = destH / TRENT.h;
    face = stabbing ? stabFacing : player.facing < 0 ? -1 : 1;
    ctx.save();
    var feetX = worldToX(player.x);
    var feetY = worldToY(player.y);
    var depth = 0.84 + 0.18 * clamp(player.y / BEACH_W, 0, 1);
    Winter.contact(ctx,feetX,feetY+1,destW*.31*depth,destH*.083,.68);
    const ramp=rally?clamp((player.x-350)/150,0,1):1;
    const climb=reduceMotion()?0:Math.sin(ramp*Math.PI);
    ctx.translate(feetX,feetY-(1-ramp)*14*unit()-climb*19);
    if(blastFall && player.stumbles>=player.maxHearts && (pose==='stumble'||pose==='lose') && !reduceMotion()){
      const t=clamp(stumbleT/STUMBLE_TIME,0,1);
      ctx.translate(blastFall*destH*.6*t,-destH*.52*Math.sin(t*Math.PI));
      ctx.rotate(blastFall*t*.69);
    }
    ctx.scale(face * depth, depth);
    if(climb>0)ctx.rotate(.22*climb);
    if(casualties.some(a=>a.drag))ctx.rotate(.22);
    if (!reduceMotion() && pose === 'play' && isBracing()) {
      ctx.rotate(-.075 + Math.sin(visualTime * 13) * (surfHold >= 0 ? .04 : .016));
    }
    if (stabbing) {
      var stabFrame = reduceMotion() ? 1 : clamp(Math.floor((seaTime - stabUntil + STAB_TIME) * 4 / STAB_TIME), 0, 3);
      var stabCell = trentStabImg.naturalWidth / 2;
      var stabSize = destH * 1.19;
      ctx.drawImage(trentStabImg, stabFrame % 2 * stabCell, Math.floor(stabFrame / 2) * stabCell,
        stabCell, stabCell, -stabSize * .42, -stabSize * .94, stabSize, stabSize);
      if(bladeHit){
        ctx.save();ctx.scale(stabSize,stabSize);
        ctx.translate([.325,.50,.43,.315][stabFrame],[-.414,-.47,-.443,-.433][stabFrame]);
        ctx.rotate([.15,.03,.03,.08][stabFrame]);
        ctx.fillStyle='#680d19';ctx.fillRect(-.037,-.012,.085,.02);
        Aftermath.wound(ctx,.025,0,.042);ctx.restore();
      }
    } else if (reaction >= 0) {
      // Trim the atlas dividers. Align the planted boots with the existing shadow.
      var cell = trentReactionImg.naturalWidth / 2;
      var inset = 10;
      var size = destH * .92;
      var anchors = [.5, .59, .58, .55];
      ctx.drawImage(trentReactionImg, reaction % 2 * cell + inset,
        Math.floor(reaction / 2) * cell + inset, cell - inset * 2, cell - inset * 2,
        -anchors[reaction] * size, -size * .97, size, size);
    } else if (imageReady(painted)) {
      var frame = walking ? (reduceMotion() ? 0 : Math.floor(player.step * 8 / 8.1) % 8)
        : (index >= 8 ? index - 6 : index);
      var frameW = painted.naturalWidth / 4;
      var frameH = painted.naturalHeight / 2;
      var paintedW = destH * frameW / frameH;
      ctx.drawImage(painted, frame % 4 * frameW, Math.floor(frame / 4) * frameH,
        frameW, frameH, -paintedW / 2, -destH * 0.94, paintedW, destH);
    } else {
      ctx.drawImage(trentImg, index * TRENT.w, 0, TRENT.w, TRENT.h,
        -TRENT.anchorX * s, -TRENT.anchorY * s, destW, destH);
    }
    ctx.restore();
  }

  function soldierFiring(s) {
    var i;
    var h;
    var dx;
    var dy;
    var age;
    for (i = 0; i < hazards.length; i++) {
      h = hazards[i];
      if (h.kind === 'grenade') {
        dx = h.x0 - s.x;
        dy = h.y0 - s.y;
        if (dx * dx + dy * dy < 9 && h.t < 0.24) return true;
      } else if (h.kind === 'gunfire') {
        age = 1.45 - h.life;
        if (age >= 0 && age < 0.24) {
          dx = h.x - s.x;
          dy = h.y - s.y;
          if (dx * dx + dy * dy < 180 * 180) return true;
        }
      }
    }
    return false;
  }

  function soldierIndex(s) {
    var n;
    if (s.mode === 'stabbed') return s.t < .12 ? 6 : 7;
    if (s.mode === 'back') {
      if (s.t < 0.24) {
        n = reduceMotion() ? 0 : (s.t < 0.12 ? 0 : 1);
        return 6 + n;
      }
      n = reduceMotion() ? 0 : Math.floor((s.t - 0.24) / 0.12) % 4;
      return n;
    }
    if (soldierFiring(s)) {
      n = reduceMotion() ? 0 : Math.floor(visualTime / 0.12) % 2;
      return 4 + n;
    }
    n = reduceMotion() ? 0 : Math.floor(s.walk / 0.12) % 4;
    return n;
  }

  function drawSoldier(s) {
    if (s.mode === 'gone') return;
    var x;
    var y;
    var index;
    var destH;
    var destW;
    var sc;
    var face;
    if (s.mode === 'parcel') {
      drawAmmo(s);
      return;
    }
    if (!imageReady(soldierImg)) return;
    x = worldToX(s.x);
    y = worldToY(s.y);
    if (x < -180 || x > cssW + 180) return;
    index = soldierIndex(s);
    destH = 112 * unit();
    destW = destH * (SOLDIER.w / SOLDIER.h);
    sc = destH / SOLDIER.h;
    if (s.mode === 'back' && s.t >= 0.24) face = s.away < 0 ? -1 : 1;
    else face = s.facing < 0 ? -1 : 1;
    ctx.save();
    ctx.globalAlpha = (1 - hazardSmokeCover(s.smoke) * .96) *
      (s.mode === 'stabbed' ? Math.max(0, 1 - s.t / .36) : s.mode === 'back' ? Math.max(0, 1 - s.t / .62) : 1);
    ctx.translate(x, y);
    ctx.scale(face, 1);
    ctx.drawImage(
      soldierImg,
      index * SOLDIER.w, 0, SOLDIER.w, SOLDIER.h,
      -SOLDIER.anchorX * sc, -SOLDIER.anchorY * sc, destW, destH
    );
    ctx.restore();
  }

  function drawSoldiers() {
    var i;
    for (i = 0; i < soldiers.length; i++) drawSoldier(soldiers[i]);
  }

  function drawHazards() {
    var i;
    var h;
    var x;
    var y;
    var k;
    var lift;
    var rad;
    var head;
    var tail;
    for (i = 0; i < hazards.length; i++) {
      h = hazards[i];
      x = worldToX(h.x);
      if (x < -50 || x > cssW + 50) continue;
      y = worldToY(h.y);
      if (h.kind === 'gunfire') {
        k = Math.hypot(h.vx, h.vy) || 1;
        head = { x: x, y: y - 10 * unit() };
        tail = {
          x: worldToX(h.x - (h.vx / k) * 16),
          y: worldToY(h.y - (h.vy / k) * 16) - 10 * unit()
        };
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#1c2430';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.stroke();
        ctx.strokeStyle = '#f7f4ec';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (h.kind === 'grenade') {
        lift = (h.hop || 0) * 28 * unit();
        ctx.fillStyle = 'rgba(36, 40, 36, 0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 8, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        if(Winter.prop(ctx,'grenade',x-8,y-lift-15,16,24))continue;
        ctx.fillStyle = '#3e463c';
        ctx.beginPath();
        ctx.arc(x, y - lift, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d9d3c4';
        ctx.beginPath();
        ctx.arc(x - 2, y - lift - 2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'burst') {
        var age = clamp(h.t / .3, 0, 1);
        if(age<1&&Winter.effect(ctx,0,age*4,x,y+11*unit(),(94+age*63)*unit()))continue;
        if (h.mine && drawWeatherEffect(2, x, y - (reduceMotion() ? 0 : age * 12 * unit()),
          (65 + age * 85) * unit(), 1 - age)) continue;
        rad = (8 + (h.t / 0.3) * h.r) * scale;
        ctx.strokeStyle = 'rgba(239, 230, 214, ' + Math.max(0, 1 - h.t / 0.3) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, rad), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(214, 210, 200, ' + (0.28 * Math.max(0, 1 - h.t / 0.3)) + ')';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, rad * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawShots() {
    var i;
    var shot;
    var k;
    var x;
    var y;
    for (i = 0; i < shots.length; i++) {
      shot = shots[i];
      k = Math.hypot(shot.vx, shot.vy) || 1;
      x = worldToX(shot.x);
      y = worldToY(shot.y) - 14 * unit();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#16384c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(worldToX(shot.x - (shot.vx / k) * 12), worldToY(shot.y - (shot.vy / k) * 12) - 14 * unit());
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = '#f0d7a8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function drawAim() {
    var dir;
    var x;
    var y;
    if (state === 'title' || state === 'win' || state === 'lose') return;
    dir = aimUnit();
    x = worldToX(player.x + dir.x * 42);
    y = worldToY(player.y + dir.y * 42) - 16 * unit();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dir.y, dir.x));
    ctx.scale(2, 2);
    ctx.fillStyle = '#ff3030';
    ctx.strokeStyle = '#16384c';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(3, 7);
    ctx.lineTo(3, 3);
    ctx.lineTo(-13, 3);
    ctx.lineTo(-13, -3);
    ctx.lineTo(3, -3);
    ctx.lineTo(3, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (flash > 0) {
      ctx.fillStyle = 'rgba(244, 231, 176, 0.95)';
      ctx.beginPath();
      ctx.arc(worldToX(player.x + dir.x * 20), worldToY(player.y + dir.y * 20) - 16 * unit(), 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    var jx = 0;
    var jy = 0;
    if (cssW < 2 || cssH < 2) return;
    frameCamera();
    if (shake > 0.4 && !reduceMotion()) {
      jx = (Math.random() - 0.5) * shake;
      jy = (Math.random() - 0.5) * shake;
      shake *= 0.86;
    } else {
      shake = 0;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.translate(jx, jy);
    drawBeach();
    const coastline = Math.max(0,worldToY(0));
    // Smoke on the far shore tracks the horizon rather than the landing craft.
    for(let i=0;i<3;i++){
      const x=cssW*(.16+i*.38)-cameraX*scale*.034;
      const drift=reduceMotion()?0:Math.sin(seaTime*.46+i)*cssW*.012;
      Front.air(ctx,3,x+drift,coastline*.56,cssW*.26,cssH*.31,.55);
    }
    Front.drift(ctx,0,cssW,coastline,cssH*.16,seaTime,cameraX*scale*.07,.44);
    if(!reduceMotion()){
      for(let i=0;i<3;i++){
        const t=(seaTime+i*2.19)%6.8,x=cssW*(.22+i*.29),y=cssH*.14;
        if(t<.5){
          ctx.fillStyle='#ffdd97';ctx.fillRect(x+t*215,y-12*Math.sin(t*6),15,1);
        }else if(t<2.4){
          const k=t-.5;
          if(k<.18){ctx.fillStyle='#ffd17b';ctx.beginPath();ctx.arc(x+107,y,5,0,7);ctx.fill();}
          drawWeatherEffect(0,x+90-9*k,y-10*k,32+k*12,.56-k*.28);
        }
      }
    }
    if (rally) {
      drawTidalBeach();
      if(player.x<1340){
        const end=worldToX(770);
        for(let i=0;i<5;i++){
          const t=reduceMotion()?.4:(seaTime*.39+i*.72)%1;
          Front.air(ctx,2,end-68+46*t,coastline+(i+.4)*cssH*.2,cssH*.52,cssH*.17,.56*Math.sin(t*Math.PI));
        }
        const water=ctx.createLinearGradient(end-288,0,end,0);
        water.addColorStop(0,'#2349569e');water.addColorStop(.73,'#456a7869');water.addColorStop(1,'#d9ece600');
        ctx.save();ctx.fillStyle=water;ctx.fillRect(0,Math.max(0,worldToY(0)),Math.max(0,end),cssH);
        ctx.strokeStyle='#d2e8e960';ctx.lineWidth=2;
        for(let i=0;i<65;i++){
          const t=reduceMotion()?0:seaTime;
          const x=end-55-((i*117+37*t)%545),y=worldToY((i*79)%BEACH_W);
          ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+12,y+3*Math.sin(i+t*4),x+26,y);ctx.stroke();
        }
        ctx.restore();
      }
    }
    else if (breach) drawBreachGround();
    else drawShingleRidge();
    ctx.save();
    ctx.globalAlpha = .73;
    for (const scar of shellScars) drawPainted(craterImg, scar.x, scar.y, 81);
    ctx.restore();
    drawObstacles();
    if(rally && player.x<1450){
      const clock=reduceMotion()?0:seaTime,age=clock%14;
      const x=worldToX(301),y=worldToY(180),w=150*unit();
      ctx.save();ctx.beginPath();ctx.rect(x-w,y-w*1.4,w*2,w*1.42);ctx.clip();
      ctx.globalAlpha=.84*clamp((14-age)*2,0,1);
      Front.prop(ctx,0,x,y+Math.max(0,age-3)*w*.115,w,Math.max(0,age-3)*.096);
      ctx.restore();
      if(age>3&&age<10){Front.fire(ctx,x,y-w*.25,w*.59,age);Front.fragments(ctx,x,y-35,w,age-3);}
    }
    drawCraft();
    drawWall();
    drawSmoke();
    drawSurf();
    drawFlyovers();
    drawBlockingGround();
    if(rally){
      const a=reduceMotion()?0:seaTime;
      for(let i=0;i<7;i++){
        const x=worldToX(880+i*760),y=worldToY(i%2?91:BEACH_W-94),u=unit();
        if(x<-120||x>cssW+120)continue;
        const age=(a+i*2)%10;
        if(age>=4.85&&age<5.03&&!reduceMotion()){
          ctx.save();ctx.strokeStyle='#ffdc8e';ctx.lineWidth=2*u;
          ctx.beginPath();ctx.moveTo(x+234*u,y-54*u);ctx.lineTo(x+60*u,y-32*u);ctx.stroke();ctx.restore();
        }
        if(age<5)Winter.soldier(ctx,Math.floor(age*4)%2,x+age*12*u,y,58*u);
        else{
          Aftermath.stain(ctx,x+60*u,y,35*u,age-5);
          Aftermath.prop(ctx,1,x+60*u,y,68*u,Math.max(0,1-(age-5)*3)*1.4);
          Aftermath.spray(ctx,x+60*u,y-36*u,-1,age-5,.5*u);
        }
      }
    }
    drawAftermath();
    drawMinesAndPacks();
    beachDebris();
    drawSoldiers();
    drawBarrage();
    hazardSmoke.forEach(function (item) { if (item.kind !== 'crater' || item.hit) drawCover(item.smoke); });
    soldiers.forEach(function (soldier) { if (soldier.smoke) drawCover(soldier.smoke); });
    drawHazards();
    drawAirStrikes();
    drawShots();
    drawTrent();
    if(rally&&player.x<740){
      const x=worldToX(player.x),y=worldToY(player.y);
      if(player.x>=500){
        const depth=clamp((740-player.x)/140,0,1);
        ctx.fillStyle='#415e66ab';ctx.beginPath();ctx.ellipse(x,y-6*depth,29,12*depth,0,0,7);ctx.fill();
        for(let i=0;i<3;i++){
          const p=((reduceMotion()?0:seaTime)*1.6+i/3)%1;ctx.strokeStyle='rgba(231,250,255,'+(1-p)+')';
          ctx.beginPath();ctx.ellipse(x,y-6,15+28*p,4+8*p,0,0,7);ctx.stroke();
        }
        drawWeatherEffect(0,x-35,y-15,70,.47);
      }
    }
    drawBlood();
    if(state==='play'||state==='lookback'){
      Front.coat(ctx,worldToX(player.x),worldToY(player.y),104*unit(),seaTime,1,player.facing,moving);
      Front.radio(0,seaTime);
    }
    for(const strike of strikes){
      const age=seaTime-strike.land;
      if(age>=0&&age<.52)Front.light(ctx,worldToX(strike.x),worldToY(strike.y),370*unit(),.58*(1-age/.52));
    }
    Front.ash(ctx,cssW,cssH,seaTime,.6);
    if(state==='lookback'){
      const x=worldToX(GOAL_X-379),y=worldToY(player.y);
      Front.fire(ctx,x-92,y-26,96,seaTime);
      Aftermath.prop(ctx,1,x+74,y+16,94);
      Aftermath.stain(ctx,x+64,y+19,42);
      Front.prop(ctx,10,x+lookBack*26,y+24,113,Math.sin(lookBack*7)*.04);
      Front.cut(ctx,cssW,cssH,lookBack/2,'The men still on the beach needed him to keep going.');
      return;
    }
    if (!nearbyCasualty(100)) drawAim();
    if((!rally||player.x>=740)&&!nearbyCasualty(90))drawDispatchArrow();
  }

  function drawDispatchArrow() {
    var target;
    var dx;
    var dy;
    var angle;
    var sx;
    var sy;
    var margin;
    var ax;
    var ay;
    var fit;
    if (!guideActive || state !== 'play') return;
    target = nearestDispatch();
    if (!target) return;
    dx = target.x - player.x;
    dy = target.y - player.y;
    angle = Math.atan2(dy, dx);
    margin = 42;
    sx = worldToX(target.x);
    sy = worldToY(target.y);
    if (sx > margin && sx < cssW - margin && sy > margin && sy < cssH - margin) {
      ax = sx;
      ay = sy - 58;
    } else {
      fit = Math.min((cssW / 2 - margin) / Math.max(Math.abs(sx - cssW / 2), 1), (cssH / 2 - margin) / Math.max(Math.abs(sy - cssH / 2), 1));
      ax = cssW / 2 + (sx - cssW / 2) * fit;
      ay = cssH / 2 + (sy - cssH / 2) * fit;
    }
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = '#f8c665';
    ctx.strokeStyle = '#1c2634';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    sandTop = cssH * 0.27;
    sandH = cssH * 0.52;
    scale = sandH / 280;
  }

  function portraitWanted() {
    return window.TrentOrientation.blocked(true);
  }

  function syncPortrait() {
    var show = portraitWanted();
    portraitEl.hidden = !show || window.TrentOrientation.embedded;
    if (show && (state === 'play' || state === 'stumble')) {
      rotateHold = true;
      openPause();
    } else if (!show && rotateHold && state === 'pause') {
      rotateHold = false;
      closePause();
    }
  }

  function loop(now) {
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (window.Field?.tick(now, state==='play'||state==='stumble', state==='pause',render)) {
      if(state==='play'||state==='stumble')pauseAccum+=Math.max(0,dt)*1000;
      requestAnimationFrame(loop);
      return;
    }
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (!reduceMotion() && state !== 'pause') visualTime += dt;
    if (state === 'play') {
      seaTime += dt;
      updatePlay(dt);
    } else if(state==='lookback'){
      lookBack+=dt;seaTime+=dt;
      player.facing=-1;
      if(lookBack>=2)win();
    } else if (state === 'stumble') {
      seaTime += dt;
      updateStumble(dt);
    }
    if (state === 'play' || state === 'stumble' || state === 'pause') renderHud();
    var notice = state === 'play' ? movementNotice : '';
    if (movementNote.textContent !== notice) movementNote.textContent = notice;
    movementNote.hidden = !notice;
    refreshBrace();
    refreshFire();
    render();
    requestAnimationFrame(loop);
  }

  function leftHalf(event) {
    var rect = canvas.getBoundingClientRect();
    return (event.clientX - rect.left) <= rect.width * 0.5;
  }

  stick.addEventListener('pointerdown', function (event) {
    if (event.button !== 0) return;
    if (state !== 'play') return;
    dragging = true;
    dragId = event.pointerId;
    hintEl.hidden = true;
    moveStick(event);
    if (stick.setPointerCapture) stick.setPointerCapture(event.pointerId);
  });

  function moveStick(event) {
    var rect = stick.getBoundingClientRect();
    var x = event.clientX - (rect.left + rect.width / 2);
    var y = event.clientY - (rect.top + rect.height / 2);
    var max = rect.width * 0.33;
    var reach = Math.hypot(x, y) || 1;
    var limit = Math.min(1, max / reach);
    dragX = x * limit;
    dragY = y * limit;
    stickKnob.style.transform = 'translate(' + dragX + 'px,' + dragY + 'px)';
  }

  window.addEventListener('pointermove', function (event) {
    if (!dragging || event.pointerId !== dragId) return;
    moveStick(event);
  });

  function endDrag(event) {
    if (!dragging || event.pointerId !== dragId) return;
    dragging = false;
    dragId = null;
    dragX = 0;
    dragY = 0;
    stickKnob.style.transform = '';
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  fireBtn.addEventListener('pointerdown', function (event) {
    if (event.button !== 0) return;
    event.preventDefault();
    firePointer = true;
    fireQueued = true;
    hintEl.hidden = true;
    if (fireBtn.setPointerCapture) fireBtn.setPointerCapture(event.pointerId);
  });
  fireBtn.addEventListener('pointerup', function () { firePointer = false; });
  fireBtn.addEventListener('pointercancel', function () { firePointer = false; });
  fireBtn.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  braceBtn.addEventListener('pointerdown', function (event) {
    if (event.button !== 0) return;
    event.preventDefault();
    bracePointer = true;
    if (braceBtn.setPointerCapture) braceBtn.setPointerCapture(event.pointerId);
  });
  braceBtn.addEventListener('pointerup', function () { bracePointer = false; });
  braceBtn.addEventListener('pointercancel', function () { bracePointer = false; });
  braceBtn.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  window.addEventListener('keydown', function (event) {
    var move = event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    if (move) event.preventDefault();
    if (event.code === 'Space' && (state === 'play' || state === 'stumble')) {
      event.preventDefault();
      keyBrace = true;
      hintEl.hidden = true;
    }
    if ((event.key === 'f' || event.key === 'F') && state === 'play') {
      event.preventDefault();
      if (!event.repeat) fireQueued = true;
      keyFire = true;
      hintEl.hidden = true;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === 'play' || state === 'stumble') openPause();
      else if (state === 'pause') closePause();
    }
    keys.add(event.key.toLowerCase());
  });

  window.addEventListener('keyup', function (event) {
    keys.delete(event.key.toLowerCase());
    if (event.code === 'Space') keyBrace = false;
    if (event.key === 'f' || event.key === 'F') keyFire = false;
  });

  window.addEventListener('blur', function () {
    keys.clear();
    keyBrace = false;
    bracePointer = false;
    clearFireHold();
    dragging = false;
    dragX = 0;
    dragY = 0;
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) openPause();
  });
  window.addEventListener('pagehide', function () { openPause(); });

  document.getElementById('start').addEventListener('click', beginRun);
  document.getElementById('resume').addEventListener('click', closePause);
  document.getElementById('restart').addEventListener('click', beginRun);
  document.getElementById('retry').addEventListener('click', beginRun);
  document.getElementById('continue').addEventListener('click', function () {
    winHoldEl.hidden = false;
  });
  pauseBtn.addEventListener('click', function () {
    if (state === 'play' || state === 'stumble') openPause();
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

  resize();
  resetWorld();
  syncPortrait();
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
