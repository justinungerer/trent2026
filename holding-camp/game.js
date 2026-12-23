/* Chapter 8 — The Holding Camp.
   Side-view yard brawler. Santa walks the lane, jabs, and uppercuts.
   Painted strips live in art/brawl-*.webp. Feet share one anchor.
   Dropkicks launch guards across the lane. */
'use strict';

(function () {
  var canvas = document.getElementById('yard');
  var ctx = canvas.getContext('2d');
  var gateEl = document.getElementById('gate');
  var pipsEl = document.getElementById('pips');
  var pauseBtn = document.getElementById('pause');
  var hintEl = document.getElementById('hint');
  var startSheet = document.getElementById('start-sheet');
  var pauseSheet = document.getElementById('pause-sheet');
  var winSheet = document.getElementById('win-sheet');
  var loseSheet = document.getElementById('lose-sheet');
  var winTimeEl = document.getElementById('win-time');
  var portraitEl = document.getElementById('portrait');
  var statusEl = document.getElementById('status');

  /* Higher-resolution phone landscape. Old view was 844×390.
     Old walk was the gate at 752 minus the start at 88 = 664.
     This lane is five times that distance, in the same screen-widths. */
  var VIEW_W = 1280;
  var CAMERA_MARGIN = VIEW_W / 3;
  var VIEW_H = 592;
  var stage = new URLSearchParams(location.search).get('stage');
  var cellPassage = stage === 'the-cell-passage';
  var gateFight = stage === 'hold-the-gate';
  var keyTaken = false;
  var keyTurnAt = 0;
  var BAND_TOP = cellPassage ? 190 : Math.round(VIEW_H * 0.22);
  var BAND_H = cellPassage ? 384 : Math.round(VIEW_H * 0.75);
  var BAND_BOT = BAND_TOP + BAND_H;
  var blockMap = cellPassage ? createCellBlock(ctx,BAND_TOP,BAND_BOT,VIEW_W) : null;
  var OLD_WALK = 664;
  var OLD_VIEW = 844;
  var yardPassage = !cellPassage && !gateFight;
  var GATE_GUARD_LIMIT = 2;
  var WALK = cellPassage ? 8520 : gateFight ? 1770 * 3 : Math.round(Math.round(OLD_WALK * 5 * (VIEW_W / OLD_VIEW)) * 3 * .8);
  WALK = Math.round(WALK * 1.25);
  var START_X = 340;
  var OUTBOUND = 1;
  var GATE_X = START_X + WALK;
  var EXIT_X = cellPassage ? START_X + WALK / 2 : GATE_X;
  var EXIT_Y = BAND_TOP + 156;
  var WORLD_R = GATE_X + 240;
  var CRATE_HALF_WIDTH = 62;
  var CRATE_HALF_DEPTH = 42;
  var obstacles = [
    [0.10, 0.62], [0.20, 0.30], [0.31, 0.78], [0.43, 0.13],
    [0.54, 0.91], [0.66, 0.45], [0.77, 0.73], [0.88, 0.27]
  ].map(function (slot, index) {
    return { type: ['crate','barrel','fence'][index % 3], x: START_X + WALK * slot[0], y: BAND_TOP + BAND_H * slot[1] };
  });
  // Keep the original obstacle indices stable for checkpoint restores.
  if(!cellPassage){
    for(const c of obstacles.filter(o=>o.type==='barrel')){
      obstacles.push({type:'fence',x:c.x+478,y:c.y});
    }
  }
  obstacles.push({type:'fence',x:START_X+.81*WALK,y:BAND_TOP+.32*BAND_H},
    {type:'barrel',x:START_X+.852*WALK,y:BAND_TOP+.64*BAND_H});
  if (cellPassage) {
    // Breakable side routes through the staggered aisles.
    for (const [x,y,type] of [[950,298,'crate'],[1890,505,'fence'],[3020,317,'crate'],
      [4220,279,'barrel'],[5050,487,'crate'],[6650,473,'fence'],[7560,308,'barrel'],
      [7950,245,'fence'],[9870,462,'crate']]) obstacles.push({x,y,type});
    gateEl.previousElementSibling.textContent='Cell block';
    canvas.setAttribute('aria-label','Santa fights through the cell block to recover the key and return to Intake.');
    hintEl.textContent='Move around bunks. Smash wooden barriers.';
    document.getElementById('camp-move').textContent = 'Steer around bunks and bars. Use them to stop charges. Smash crates and fences to open shortcuts.';
    document.getElementById('start').textContent = 'Escape the cell block';
  }
  var SANTA_H = Math.round(VIEW_H * 0.28);
  var MAX_HP = 5 + (window.TrentMissionBonus || 0);
  var MAX_STAMINA = 10;
  const DROP_KICK_COST = MAX_STAMINA * .75;
  var STAMINA_REFILL = (MAX_STAMINA / 5) * 0.75;
  var staminaEl = document.getElementById('stamina');
  var staminaMeter = document.getElementById('stamina-meter');
  var weaponHitsEl = document.getElementById('weapon-hits');
  var weaponLabelEl = document.getElementById('weapon-label');
  var movePad = document.getElementById('move-pad');
  var moveStick = { pointer: null, x: 0, y: 0 };
  var KNUCKLE_PUNCH_RATE = 1.3;
  var WEAPON = {
    club: { name: 'Billy club', label: 'Club hits left', hits: 5, spent: 'The billy club broke.' },
    knuckles: { name: 'Brass knuckles', label: 'Knuckle hits left', hits: 10, spent: 'The brass knuckles broke.' },
    chain: { name: 'Chain', label: 'Chain hits left', hits: 5, spent: 'The chain broke.' }
  };
  var FR = window.CAMP_FRAMES;
  FR.santa.dropkick = { src: 'art/santa-dropkick.webp', n: 4, columns: 2 };
  const kickButton = document.getElementById('dropkick');

  var KIND = {
    light: { hp: 2, h: 0.9, speed: 168, wind: 0.3, reach: 64, cool: 0.7, jab: 0.82 },
    mid: { hp: 4, h: 1.02, speed: 124, wind: 0.28, reach: 74, cool: 0.78, jab: 0.55 },
    heavy: { hp: 6, h: 1.16, speed: 86, wind: 0.4, reach: 88, cool: 0.95, jab: 0.4 },
    warden: { hp: yardPassage ? 20 : 10, h: 1.24, speed: 112, wind: 0.48, reach: 94, cool: 0.9, jab: 0.65, boss: 'Key Warden' },
    enforcer: { hp: yardPassage ? 24 : 12, h: 1.34, speed: 98, wind: 0.62, reach: 108, cool: 1.05, jab: 0.35, boss: 'Yard Enforcer' }
  };

  var CLIP = {
    santa: {
      idle: { ms: 180, loop: true },
      walk: { ms: 91, loop: true },
      dropkick: { ms: 105, hit: 2, dmg: 4, reach: 150, cool: .18 },
      punch: { ms: 50, hit: 2, dmg: 1, reach: 92, cool: 0.1 },
      upper: { ms: 120, hit: 2, dmg: 3, reach: 84, cool: 0.26 },
      club: { ms: 85, hit: 2, dmg: 3, reach: 115, cool: 0.19 },
      chain: { ms: 100, hit: 2, dmg: 2, reach: 230, cool: 0.23 },
      knuckles: { ms: 50 / KNUCKLE_PUNCH_RATE, hit: 2, dmg: 1, reach: 92, cool: 0.1 / KNUCKLE_PUNCH_RATE },
      hit: { ms: 140, hold: true },
      defeat: { ms: 200, hold: true }
    },
    light: {
      idle: { ms: 240, loop: true },
      walk: { ms: 110, loop: true },
      punch: { ms: 48, hit: 2 },
      upper: { ms: 105, hit: 2 },
      hit: { ms: 140, hold: true },
      defeat: { ms: 160, hold: true }
    },
    mid: {
      idle: { ms: 200, loop: true },
      walk: { ms: 130, loop: true },
      punch: { ms: 58, hit: 2 },
      upper: { ms: 115, hit: 2 },
      hit: { ms: 160, hold: true },
      defeat: { ms: 200, hold: true }
    },
    heavy: {
      idle: { ms: 260, loop: true },
      walk: { ms: 160, loop: true },
      punch: { ms: 70, hit: 2 },
      upper: { ms: 120, hit: 2 },
      hit: { ms: 180, hold: true },
      defeat: { ms: 180, hold: true }
    }
  };

  Object.keys(WEAPON).forEach(function (kind) {
    CLIP.santa[kind + 'Idle'] = CLIP.santa.idle;
    CLIP.santa[kind + 'Walk'] = CLIP.santa.walk;
  });
  CLIP.warden = CLIP.mid;
  CLIP.enforcer = CLIP.heavy;

  var WAVE_PLAN = [
    { at: 0.08, foes: [{ k: 'light', side: 'right' }, { k: 'light', side: 'left' }] },
    { at: 0.18, foes: [{ k: 'light', side: 'left' }, { k: 'light', side: 'right' }, { k: 'light', side: 'right' }] },
    { at: 0.3, foes: [{ k: 'mid', side: 'right' }, { k: 'mid', side: 'left' }] },
    { at: 0.42, foes: [{ k: 'light', side: 'left' }, { k: 'mid', side: 'right' }, { k: 'light', side: 'right' }] },
    { at: 0.55, foes: [{ k: 'heavy', side: 'right' }, { k: 'light', side: 'left' }, { k: 'light', side: 'left' }] },
    { at: 0.68, foes: [{ k: 'mid', side: 'left' }, { k: 'light', side: 'right' }, { k: 'light', side: 'left' }, { k: 'mid', side: 'right' }] },
    { at: 0.8, foes: [{ k: 'heavy', side: 'left' }, { k: 'mid', side: 'right' }, { k: 'light', side: 'left' }] },
    { at: 0.92, foes: [{ k: 'heavy', side: 'right' }, { k: 'mid', side: 'left' }, { k: 'light', side: 'right' }, { k: 'light', side: 'right' }] }
  ];

  var PICK_PLAN = [
    { at: 0.24, y: 0.62 },
    { at: 0.62, y: 0.4 }
  ];
  var cellKey = { x: GATE_X - 80, y: EXIT_Y };
  if (cellPassage || gateFight) {
    document.getElementById('camp-stage-title').textContent = cellPassage ? 'The Cell Passage' : 'Hold the Gate';
    if (cellPassage) {
      document.getElementById('camp-win-title').textContent = 'The exit is open';
      document.getElementById('camp-win-copy').textContent = 'Santa brought the key back and unlocked the passage door.';
    }
    document.getElementById('camp-goal').textContent = cellPassage
      ? 'Fight across the passage, take the key at the far right, then return to the exit halfway back.'
      : 'Clear both gatehouse groups and reach the yard gate.';
    WAVE_PLAN = cellPassage ? [
      { at: 0.12, foes: [{ k: 'light', side: 'right' }, { k: 'light', side: 'left' }] },
      { at: 0.29, foes: [{ k: 'light', side: 'left' }, { k: 'mid', side: 'right' }] },
      { at: 0.47, foes: [{ k: 'light', side: 'right' }, { k: 'light', side: 'left' }] },
      { at: 0.65, foes: [{ k: 'mid', side: 'left' }, { k: 'light', side: 'right' }, { k: 'light', side: 'left' }] },
      { at: 0.80, foes: [{ k: 'mid', side: 'right' }, { k: 'light', side: 'left' }, { k: 'mid', side: 'right' }] }
    ] : [
      { at: 0.19, foes: [{ k: 'light', side: 'right' }, { k: 'light', side: 'left' }, { k: 'mid', side: 'right' }] },
      { at: 0.66, foes: [{ k: 'mid', side: 'left' }, { k: 'heavy', side: 'right' }, { k: 'light', side: 'right' }, { k: 'mid', side: 'left' }] }
    ];
  }

  // Repeat the authored encounters across three sections.
  var originalPlan = WAVE_PLAN;
  if (cellPassage) {
    WAVE_PLAN = [];
    for (var half = 0; half < 2; half++) {
      originalPlan.forEach(function (wave) {
        WAVE_PLAN.push({ at: (half + wave.at) / 2, foes: wave.foes });
      });
    }
    PICK_PLAN = [
      { at: 0.16, y: 0.79 }, { at: 0.35, y: 0.30 },
      { at: 0.57, y: 0.65 }, { at: 0.81, y: 0.43 }
    ];
    WAVE_PLAN.push({ at: 0.94, foes: [{ k: 'warden', side: 'right' }] });
  } else {
    WAVE_PLAN = [];
    for (var section = 0; section < 3; section++) {
      originalPlan.forEach(function (wave) {
        WAVE_PLAN.push({
          at: (section + wave.at) / 3,
          foes: yardPassage ? Array.from({ length: Math.round(wave.foes.length * 1.5) }, function (_, i) {
            return wave.foes[i % wave.foes.length];
          }) : wave.foes,
          batches: gateFight ? 2 : 1,
          extraGroup: gateFight
        });
      });
    }
    if (yardPassage) {
      WAVE_PLAN = WAVE_PLAN.flatMap(function (wave) {
        var split = Math.ceil(wave.foes.length / 2);
        return [
          { at: wave.at, foes: wave.foes.slice(0, split) },
          { at: wave.at + .018, foes: wave.foes.slice(split) }
        ];
      }).filter(function (wave) { return wave.foes.length; });
      WAVE_PLAN.push({
        at: 0.955,
        foes: [{ k: 'light', side: 'left' }, { k: 'mid', side: 'right' }, { k: 'heavy', side: 'right' }]
      });
      WAVE_PLAN.sort(function (left, right) { return left.at - right.at; });
    }
    var enforcer = { k: 'enforcer', side: 'right' };
    WAVE_PLAN.push({
      at: 0.98,
      together: yardPassage,
      foes: yardPassage ? [{ k: 'warden', side: 'left' }, enforcer] : [enforcer]
    });
  }
  // Reserve the final stretch for pincer teams. Keep the original boss wave last.
  if(cellPassage)PICK_PLAN.push({at:.925,y:.27});
  const finale=WAVE_PLAN.pop();
  const force=WAVE_PLAN.reduce((n,w)=>n+w.foes.length*(w.batches||1)*(w.extraGroup?2:1),0);
  WAVE_PLAN.forEach(w=>w.at*=.8);
  const reinforcements=Math.max(2,Math.round(force/4));
  const teams=Math.ceil(reinforcements/3);
  for(let i=0;i<teams;i++){
    const flank=(i%2===0)!==gateFight;
    const foes=Array.from({length:Math.min(3,reinforcements-i*3)},(_,j)=>({
      k:j===0?(cellPassage?'mid':'heavy'):j===1?'light':'mid',
      side:(j===0)===flank?'left':'right'
    }));
    WAVE_PLAN.push({at:.81+.135*i/teams,foes,together:true});
  }
  WAVE_PLAN.push(finale);
  document.getElementById('camp-goal').textContent = cellPassage
    ? 'Beat the Key Warden on the far right. Take the key from his desk back to the Intake door halfway along the passage.'
    : gateFight ? 'Clear each section of guards. Beat the Yard Enforcer at the gate.'
    : 'Beat the Warden and Enforcer together. You control Santa. Trent and Mack distract them at the gate.';
  var towerNote = document.getElementById('camp-towers');
  if (towerNote) {
    towerNote.hidden = cellPassage;
    if (yardPassage) towerNote.textContent = 'Each time the light catches you, the tower fires once.';
    if (gateFight) towerNote.textContent = 'Move out of the light. The tower fires bursts until you escape.';
  }

  var LIGHT_R = 86;
  var LIGHT_REARM_TIME = .18;
  var outsideSearchlights = LIGHT_REARM_TIME;
  const towerReach = VIEW_W * .55;
  const routeTowers = [];
  if (!cellPassage) {
    // Keep the first encounter in place and leave the whole boss viewport clear.
    const towerGap = VIEW_W * 1.2 * 1.3;
    const arenaLeft = START_X + WALK * finale.at - 6 - CAMERA_MARGIN * 2;
    for (let towerX = START_X + VIEW_W * .6; towerX + towerReach + LIGHT_R < arenaLeft; towerX += towerGap) {
      routeTowers.push({
        x: towerX,
        aimX: towerX,
        aimY: BAND_TOP + BAND_H * 0.5,
        destX: towerX,
        destY: BAND_TOP + BAND_H * 0.5,
        wander: 0,
        shotsLeft: 0,
        shotIn: 0,
        hold: false,
        bolts: []
      });
    }
  }

  let towers = routeTowers;
  var yardImg = new Image();
  var backRooms = new Image();
  var escapeYard = new Image();
  var holdingBay = new Image();
  if (cellPassage) backRooms.src = '../shelf-escape/art/intake-rooms.webp';
  if (yardPassage) {
    escapeYard.src = 'art/yard.webp';
    holdingBay.src = 'art/gatehouse.webp';
  }
  var arrivalLamps = [null, null];
  var rearWalls = new Map();
  var towerImg = new Image();
  var impactDustImg = new Image();
  var guardBrawlImg = new Image();
  var santaContactImg = new Image();
  var guardBlockImg = new Image();
  var campSettingsImg = new Image();
  var exitBayImg = new Image();
  var exitBay = null;
  var muzzleImg = new Image();
  guardBlockImg.src = 'art/painted-guard-blocks.webp';
  if (cellPassage || gateFight) {
    campSettingsImg.src = 'art/painted-camp-settings.webp';
  }
  exitBayImg.src = cellPassage ? 'art/painted-passage-exit.webp' : 'art/painted-yard-exit.webp';
  if (gateFight) muzzleImg.src = '../listening-wire/art/painted-rifle-flash.webp';
  var guardBlockColumn = { light: 0, mid: 1, heavy: 2, warden: 3, enforcer: 4 };
  guardBrawlImg.src = 'art/painted-guard-brawl.webp';
  santaContactImg.src = 'art/painted-santa-contact.webp';
  var guardBrawlRows = { light: 0, mid: 1, heavy: 2 };
  var santaContactFrames = { punch: 0, upper: 1, club: 2, knuckles: 3 };
  towerImg.src = 'art/painted-watchtower.webp';
  impactDustImg.src = 'art/painted-impact-dust.webp';
  var gateImg = new Image();
  var heartImg = new Image();
  var crateImg = new Image();
  crateImg.src = '../white-rail/art/painted-crate.webp';
  var cookieImg = new Image();
  var chainReachArt = new Image();
  chainReachArt.src = 'art/painted-chain-reach.webp';
  var weaponArt = {};
  var weaponFiles = { club: 'billy-club', knuckles: 'brass-knuckles', chain: 'painted-chain-pickup' };
  Object.keys(weaponFiles).forEach(function (kind) {
    var image = new Image();
    image.src = 'art/' + weaponFiles[kind] + '.webp';
    weaponArt[kind] = image;
  });
  cookieImg.src = 'art/stamina-cookie.webp';
  var keyImg = new Image();
  if (cellPassage) keyImg.src = '../shelf-escape/art/props/depot-key.webp';
  yardImg.src = cellPassage ? 'art/painted-passage-floor.webp' :
    gateFight ? 'art/gatehouse.webp' : 'art/brawl-yard.webp';
  gateImg.src = 'art/brawl-gate.webp';
  heartImg.src = '../chapter-2/art/painted-heart.webp';

  var images = {};
  var kindName;
  var animName;
  for (kindName in FR) {
    if (!FR[kindName] || !FR[kindName].idle) continue;
    for (animName in FR[kindName]) {
      if (!FR[kindName][animName] || !FR[kindName][animName].src) continue;
      var spec = FR[kindName][animName];
      if (!images[spec.src]) {
        images[spec.src] = new Image();
        images[spec.src].src = spec.src;
      }
      spec.img = images[spec.src];
    }
  }

  var state = 'title';
  var cssW = 844;
  var cssH = 390;
  var dpr = 1;
  var view = { s: 1, ox: 0, oy: 0 };
  var played = 0;
  var nextCampSteps = 0;
  var nextSantaStep = 0;
  const snowSteps=[];
  function drawSnowSteps(){
    if(cellPassage || !santa)return;
    const prev=snowSteps.at(-1);
    if(prev && (prev.at>played || Math.hypot(santa.x-prev.x,santa.y-prev.y)>100))snowSteps.length=0;
    const last=snowSteps.at(-1);
    if(!last || Math.hypot(santa.x-last.x,santa.y-last.y)>29){
      const side=last?-last.side:1;
      const angle=last?Math.atan2(santa.y-last.y,santa.x-last.x):0;
      snowSteps.push({x:santa.x,y:santa.y,at:played,side,angle});
      if(snowSteps.length>64)snowSteps.shift();
    }
    for(const f of snowSteps){
      const alpha=Math.min(1,1-(played-f.at-9)/7);
      if(alpha<=0 || f.x<cam-24 || f.x>cam+VIEW_W+24)continue;
      ctx.save();ctx.translate(f.x-cam,f.y);ctx.scale(1,.54);ctx.rotate(f.angle);ctx.translate(0,6*f.side);
      ctx.globalAlpha=alpha;
      ctx.fillStyle='#4155749c';ctx.fillRect(-11,-4,6,8);
      ctx.beginPath();ctx.ellipse(3,0,7,4.5,0,0,7);ctx.fill();
      ctx.strokeStyle='#e9f6ff73';ctx.beginPath();ctx.ellipse(3,0,7,4.5,0,.4,2.45);ctx.stroke();ctx.restore();
    }
  }
  var victorySent = false;
  var rotateHold = false;
  var visualTime = 0;
  var lastFrame = 0;
  var shake = 0;
  var cam = 0;
  var held = { left: false, right: false, up: false, down: false };
  var santa;
  var foes;
  var waves;
  var picks;
  var flakes = [];
  var n;

  for (n = 0; n < 28; n++) {
    flakes.push({
      x: Math.random() * VIEW_W,
      y: Math.random() * VIEW_H,
      v: 14 + Math.random() * 22,
      r: 1.1 + Math.random() * 1.6,
      drift: Math.random() * 6 - 3
    });
  }

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function reduceMotion() {
    return motionQuery.matches;
  }

  function imageReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function say(text) {
    statusEl.textContent = text;
  }

  function sfx(kind) {
    if (kind === 'camp-punch' && Math.random() < 0.5) kind = 'camp-punch-b';
    if (kind === 'camp-hit' && Math.random() < 0.5) kind = 'camp-hit-b';
    if (window.TrentSfx) window.TrentSfx.play(kind);
  }

  function clamp(v, a, b) {
    if (v < a) return a;
    if (v > b) return b;
    return v;
  }

  function crateAt(x, y) {
    return obstacles.find(function (crate) {
      return !crate.broken && Math.abs(x - crate.x) < CRATE_HALF_WIDTH && Math.abs(y - crate.y) < CRATE_HALF_DEPTH;
    });
  }

  function moveSanta(dx, dy) {
    var x = clamp(santa.x + dx, 48, frontX());
    if (!crateAt(x, santa.y) && !blockMap?.at(x,santa.y)) santa.x = x;
    var y = clamp(santa.y + dy, BAND_TOP + 12, BAND_BOT - 8);
    if (!crateAt(santa.x, y) && !blockMap?.at(santa.x,y)) santa.y = y;
  }

  function makeWaves() {
    var out = [];
    var i;
    var j;
    var src;
    var foesPlan;
    for (i = 0; i < WAVE_PLAN.length; i++) {
      src = WAVE_PLAN[i];
      foesPlan = [];
      for (j = 0; j < src.foes.length; j++) {
        foesPlan.push({ k: src.foes[j].k, side: src.foes[j].side });
      }
      out.push({ at: src.at, foes: foesPlan, spawned: false, returnSpawned: false, members: [], pending: [], extraGroup: !!src.extraGroup, together: !!src.together, batches: src.batches || 1, sent: 0, nextAt: 0 });
    }
    return out;
  }

  function makePicks() {
    var out = [];
    var i;
    var src;
    for (i = 0; i < PICK_PLAN.length; i++) {
      src = PICK_PLAN[i];
      out.push({
        x: START_X + OUTBOUND * src.at * WALK,
        y: BAND_TOP + BAND_H * src.y,
        got: false
      });
    }
    for (var slot = 1; slot <= (cellPassage || yardPassage ? 10 : 8); slot++) {
      out.push({
        x: START_X + slot * WALK / (cellPassage || yardPassage ? 11 : 9),
        y: BAND_TOP + BAND_H * (slot % 2 ? .5 : .73),
        got: false, stamina: true
      });
    }
    if (blockMap) for (const pick of out) {
      blockMap.unstick(pick);
      const crate=crateAt(pick.x,pick.y);
      if (crate) pick.y=crate.y+(crate.y>BAND_TOP+80?-56:56);
    }
    return out;
  }

  function freshSanta() {
    return {
      x: START_X,
      y: BAND_TOP + BAND_H * 0.62,
      face: OUTBOUND,
      hp: MAX_HP,
      stamina: MAX_STAMINA,
      staminaWarning: 0,
      areaWarning: 0,
      weapon: null,
      atk: '',
      atkT: 0,
      cool: 0,
      stun: 0,
      down: 0,
      iframe: 0,
      buffer: '',
      anim: 'idle',
      animT: 0,
      hitDone: false
    };
  }

  function depthMul(y) {
    var t = (y - BAND_TOP) / BAND_H;
    return 0.8 + 0.2 * clamp(t, 0, 1);
  }

  function swingDur(kind, anim) {
    return FR[kind][anim].n * CLIP[kind][anim].ms / 1000;
  }

  function hitAt(kind, anim) {
    var nframes = FR[kind][anim].n;
    var frame = CLIP[kind][anim].hit || 0;
    if (frame > nframes - 1) frame = nframes - 1;
    return frame * CLIP[kind][anim].ms / 1000;
  }

  function clipFrame(kind, anim, time) {
    var spec = CLIP[kind][anim];
    var count = FR[kind][anim].n;
    var i = Math.floor(time * 1000 / spec.ms);
    if (i < 0) i = 0;
    if (spec.loop) return i % count;
    if (i >= count) return count - 1;
    return i;
  }

  function pipsText() {
    var text = '';
    var i;
    var hp = santa.hp;
    if (santa.down > 0) hp = 0;
    for (i = 0; i < hp; i++) text += '♥';
    for (; i < MAX_HP; i++) text += '♡';
    return text;
  }

  function living() {
    var i;
    var count = 0;
    for (i = 0; i < foes.length; i++) {
      if (foes[i].state !== 'gone') count += 1;
    }
    return count;
  }

  function waveClear(wave) {
    var i;
    if (!wave.spawned || wave.sent < wave.batches || wave.pending.length) return false;
    for (i = 0; i < wave.members.length; i++) {
      if (wave.members[i].state !== 'gone') return false;
    }
    return true;
  }

  function allClear() {
    var i;
    for (i = 0; i < waves.length; i++) {
      if (!waveClear(waves[i])) return false;
    }
    return true;
  }

  function frontX() {
    if (cellPassage) return GATE_X + 40;
    for (var i = 0; i < waves.length; i++) {
      if (!waveClear(waves[i])) return Math.min(GATE_X, START_X + waves[i].at * WALK + VIEW_W * 0.55);
    }
    return GATE_X + 40;
  }

  function updateAreaWarning(forward, dt) {
    if (!forward && !santa.areaWarning) return;
    var limit = frontX();
    var locked = cellPassage ? !keyTaken && !waveClear(waves[waves.length - 1]) : limit <= GATE_X;
    if (!locked || santa.x < limit - 1) {
      santa.areaWarning = 0;
      return;
    }
    if (forward) {
      if (!santa.areaWarning) say('Clear the area to move on.');
      santa.areaWarning = 1.5;
    } else {
      santa.areaWarning = Math.max(0, santa.areaWarning - dt);
    }
  }

  function initialCamera() {
    return 0;
  }

  function exitLabel() {
    return keyTaken ? 'Exit' : 'Exit needs key';
  }

  const bossHealth=document.getElementById('boss-health');
  function renderHud() {
    const pair=waves?.[waves.length-1];
    const duel=yardPassage && pair?.spawned && !waveClear(pair);
    bossHealth.hidden=!duel;
    gateEl.parentElement.hidden=!!duel;
    if(duel)pair.members.forEach((e,i)=>{
      const bar=bossHealth.children[i], max=KIND[e.kind].hp;
      const text=Math.max(0,e.hp)+'/'+max;
      if(bar.firstElementChild.textContent!==text){
        bar.firstElementChild.textContent=text;
        bar.style.setProperty('--life',100*Math.max(0,e.hp)/max+'%');
      }
    });
    var left = living();
    if (state === 'win') gateEl.textContent = 'Open';
    else if (cellPassage) gateEl.textContent = keyTaken
      ? (santa.x > EXIT_X+58 ? '← Intake' : santa.x < EXIT_X-58 ? 'Intake →' : 'Exit')
      : santa.x>=cellKey.x-62 ? (waveClear(waves[waves.length-1])?'Take key':'Key Warden') : blockMap.room(santa.x)+' →';
    else if (allClear()) gateEl.textContent = 'The gate';
    else if (left === 1) gateEl.textContent = '1 guard';
    else if (left === 0) {
      var pending = waves.find(function (wave) { return wave.spawned && (wave.pending.length || wave.sent < wave.batches); });
      var nextArrival = pending && pending.pending.length ? pending.pending[0].at : Infinity;
      if (pending && pending.sent < pending.batches) nextArrival = Math.min(nextArrival, pending.nextAt);
      gateEl.textContent = pending ? 'Reinforcements ' + Math.max(0, Math.ceil(nextArrival - played)) + 's' : 'Walk on';
    }
    else gateEl.textContent = left + ' guards';
    pipsEl.textContent = pipsText();
    Aftermath.badge(pipsEl,1-santa.hp/MAX_HP,'santa');
    staminaEl.textContent = Math.floor(santa.stamina * 2) / 2 + '/' + MAX_STAMINA;
    staminaMeter.value = santa.stamina;
    const tired = santa.stamina < DROP_KICK_COST;
    kickButton.classList.toggle('tired', tired);
    kickButton.setAttribute('aria-disabled', String(tired));
    weaponHitsEl.parentElement.hidden = !santa.weapon;
    if (santa.weapon) {
      weaponLabelEl.textContent = WEAPON[santa.weapon.kind].label;
      weaponHitsEl.textContent = String(santa.weapon.hits);
    }
  }

  const campMarks = yardPassage ? [.2,.4,.6,.79] : [.4,.79];
  let campPost, lastMark=0;
  function saveCamp(mark, message) {
    if(mark<=lastMark)return;
    lastMark=mark;
    campPost=JSON.stringify({played,cam,keyTaken,picks,foes,x:santa.x,y:santa.y,
      weapon:yardPassage ? santa.weapon : undefined,
      crates:obstacles.map(({broken,dents})=>({broken,dents})),
      waves:waves.map(w=>({...w,members:w.members.map(e=>foes.indexOf(e)).filter(id=>id>=0)}))});
    window.Field?.checkpoint(message);
  }
  var kickMarks=[],gateBreach=null,fallenGuards=[],bloodTrail=[],lastTrack=0;
  var flying=[],tracks=[],lorry=null;
  var truckArt=new Image();truckArt.src='../chapter-2/art/cover.webp';
  const rescue = document.getElementById('rescue');
  const film = rescue.querySelector('video');
  const allies = [];
  const supportArt = {};
  if (yardPassage) {
    for (const [name,path] of Object.entries({
      run:'chimney-road/art/painted-trent-roof-hd',
      dog:'chapter-2/art/painted-mac-stride'
    })) {
      supportArt[name]=new Image();
      supportArt[name].src='../'+path+'.webp';
    }
    film.preload='auto';
    film.src='art/reinforcements.mp4?v=legend-1';
  }
  let introDelay=0, filmTime=0, stalledFor=0, lastCue=0;
  const cues=[[.35,'mac-growl'],[1.67,'bark'],[2.18,'bark'],[2.75,'depot-shutter'],
    [3.12,'camp-approach'],[4.92,'snow-step'],[5.3,'snow-step'],[5.7,'snow-step'],[6.1,'snow-step']];

  function startRescue() {
    state='rescue';
    hintEl.hidden=true;
    resetMoveStick();
    held.left=held.right=held.up=held.down=false;
    introDelay=.65;
    filmTime=stalledFor=lastCue=0;
    if(!film.error)film.currentTime=0;
    say('Trent and Mack rush into the yard.');
  }

  function joinFight() {
    if(state!=='rescue')return;
    film.pause();
    rescue.hidden=true;
    state='play';
    lastFrame=performance.now();
    santa.iframe=Math.max(santa.iframe,1.2);
    for(const dog of [false,true]){
      allies.push({dog,x:GATE_X+(dog?24:-34),y:BAND_TOP+(dog?162:128),
        face:-1,next:0,attack:-1,steps:0,arrived:played});
    }
    say('Trent and Mack are attacking. You control Santa.');
  }
  film.addEventListener('ended',joinFight);
  film.addEventListener('error',joinFight);
  rescue.querySelector('button').addEventListener('click',joinFight);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause();});

  function playRescue(dt) {
    if(introDelay>0){
      introDelay-=dt;
      if(introDelay>0){
        // Let the gate and snowfall move while the combat clock stays stopped.
        visualTime+=dt;
        shake=Math.max(0,shake-dt*22);
        drift(dt);
        render();
        return;
      }
      if(film.error)return joinFight();
      rescue.hidden=false;
    }
    if(film.ended)return joinFight();
    if(film.paused)film.play().catch(error=>{if(error.name!=='AbortError')joinFight();});
    if(film.currentTime>filmTime) {filmTime=film.currentTime;stalledFor=0;}
    else if((stalledFor+=dt)>2.5)return joinFight();
    while(lastCue<cues.length && film.currentTime>=cues[lastCue][0])sfx(cues[lastCue++][1]);
  }

  function updateAllies(dt) {
    const bosses=waves[waves.length-1].members;
    for(const a of allies){
      const preferred=bosses[a.dog?1:0];
      const e=preferred.hp>0?preferred:bosses.find(b=>b.hp>0);
      const side=a.dog?1:-1;
      const alone=e && bosses.every(b=>b===e || b.hp<=0);
      const flank=alone?side:e && e.x<cam+110?1:e && e.x>cam+VIEW_W-110?-1:side;
      // Pass behind the Warden or around the Enforcer instead of running through them.
      const crossing=e && (a.x-e.x)*flank<42;
      const lane=crossing?(a.dog?105:-105):(a.dog?22:12);
      const retreat=clamp((a.next-played-.9)*1.6,0,1);
      const x=e?e.x+flank*((a.dog?111:96)+retreat*48):santa.x-(a.dog?85:160);
      const y=e?e.y+lane:santa.y+side*54;
      const dx=clamp(x,cam+34,WORLD_R)-a.x,dy=clamp(y,BAND_TOP+12,BAND_BOT-8)-a.y;
      const dist=Math.hypot(dx,dy);
      a.moving=dist>6 && a.attack<0;
      if(a.moving){
        const step=Math.min(dist,dt*(a.dog?505:385));
        a.x+=dx*step/dist;a.y+=dy*step/dist;
        a.steps+=step;
        if(!a.dog)a.shuffle=(a.shuffle||0)+step*(dx*a.face<0?-1:1);
        if(Math.abs(dx)>6)a.face=Math.sign(dx);
        if(e && (retreat>0 || (!a.dog && !crossing)))a.face=e.x>a.x?1:-1;
      }
      if(!a.dog){
        // Finish the approach in profile, then shuffle in guard between blows.
        a.pace=clamp((a.pace||0)+(a.moving?1:-1)*dt*10,0,1);
        if(!a.guarding && e && !crossing && dist<56){a.guarding=true;a.steps=0;}
        if(a.guarding && dist>230 && a.attack<0)a.guarding=false;
        a.guard=clamp((a.guard||0)+(a.guarding?1:-1)*dt*6,0,1);
      }
      if(!e){a.attack=-1;if(!a.moving)a.face=1;continue;}
      if(!a.moving && a.attack<0)a.face=e.x>a.x?1:-1;
      if(dist<18 && played>=a.next && e.state==='go' && !e.flight){
        a.attack=0;a.latched=false;a.face=e.x>a.x?1:-1;a.target=e;
        a.next=played+(a.dog?2.8:2.35);
      }
      if(a.attack<0)continue;
      const before=a.attack;
      a.attack+=dt;
      if(before<.24 && a.attack>=.24 && e===a.target && e.state==='go' && !e.flight &&
         Math.abs(e.x-a.x)<137 && Math.abs(e.y-a.y)<58){
        // Briefly draw a boss off Santa. Never cancel a telegraphed strike or finish a boss.
        e.distractedUntil=played+(a.dog ? .62:.46);
        e.face=-a.face;
        e.assistHit=played;
        if(a.dog)a.latched=true;
        if(!e.assistDamage && e.hp>1){
          e.hp--;e.assistDamage=true;
          e.struckAt=played;e.hitDir=a.face;e.assistHeight=a.dog ? .36 : .68;
        }
        sfx(a.dog?'bark':'camp-punch');
      }
      if(a.attack>.58){a.attack=-1;a.steps=0;}
    }
  }

  // Rig the planted stride in the roof atlas (cell 2, coordinates in its 512px square).
  // The far fist stays up while the near sleeve pivots at shoulder and elbow.
  const trentParts={
    rear:new Path2D('M60 512V288L211 272L296 256L322 355L309 364L290 512Z'),
    front:new Path2D('M245 318L296 256L340 271H440V512H311L311 366Z'),
    body:new Path2D('M163 145V45H445V280L332 273L310 294L201 386L88 325L109 290L213 249L248 226L258 190L296 161L252 148Z'),
    sleeve:new Path2D('M211 166L274 149Q320 126 324 172Q316 204 260 201L234 211Q196 205 211 166Z'),
    glove:new Path2D('M148 244L166 208L213 168Q249 155 253 199L205 244L183 276L149 265Z')
  };
  function drawTrent(a,image,h){
    const t=Math.max(0,a.attack);
    const ramp=(start,end)=>{
      const u=clamp((t-start)/(end-start),0,1);
      return u*u*(3-2*u);
    };
    const load=ramp(0,.11)-ramp(.11,.22);
    const strike=ramp(.11,.245)-ramp(.27,.54);
    const snap=ramp(.145,.24)-ramp(.255,.46);
    const guard=a.guard;
    const breath=Math.sin(visualTime*5)*guard;
    const part=path=>{
      ctx.save();ctx.clip(path);
      ctx.drawImage(image,1024,0,512,512,0,0,512,512);
      ctx.restore();
    };
    ctx.save();
    ctx.scale(h/460,h/460);
    ctx.translate(-256,-504);
    // Transfer weight from the trailing boot to the lead boot as the fist extends.
    const step=(a.shuffle||0)*Math.PI/68;
    const sway=Math.sin(step)*a.pace;
    const lift=Math.cos(step)*a.pace;
    for(const dir of [-1,1]){
      ctx.save();
      ctx.translate(259,298-Math.max(0,dir*lift)*24);
      ctx.rotate(dir*sway*.18+(dir<0 ? .23*strike:0));
      ctx.translate(-259,-298);
      part(dir<0?trentParts.rear:trentParts.front);
      ctx.restore();
    }
    ctx.translate(262,282);
    ctx.rotate(-.29*guard-.09*load+.35*strike+.014*breath);
    ctx.translate(-262,-282);
    part(trentParts.body);
    ctx.translate(294,171);
    const shoulder=-1.68*guard+.26*load-1.35*strike;
    ctx.rotate(shoulder);
    ctx.translate(-294,-171);
    part(trentParts.sleeve);
    ctx.translate(226,186);
    ctx.rotate(-3.09*guard+.16*load+.92*snap-shoulder+.04*breath);
    ctx.translate(-226,-186);
    part(trentParts.glove);
    ctx.restore();
  }

  // Extended stride, cell 7 (472 x 318). Separate the jaw at the cheek
  // so the mouth can snap shut on the actual hit frame, without the tongue.
  const mackParts={
    body:new Path2D('M0 0H256L284 109Q260 177 340 200L375 232H472V318H0Z'),
    head:new Path2D('M251 0H472V178L414 177L393 163Q367 193 343 174L350 204Q268 202 262 117Z'),
    jaw:new Path2D('M337 175L352 184L385 187L405 196L371 211L344 203Z')
  };
  function drawMackBite(image,h,open,pitch,tug){
    const part=path=>{
      ctx.save();ctx.clip(path);
      ctx.drawImage(image,1416,318,472,318,0,0,472,318);
      ctx.restore();
    };
    ctx.save();
    ctx.scale(h/318,h/318);
    ctx.translate(-236,-286);
    ctx.translate(300,160);
    ctx.rotate(pitch);
    ctx.translate(-300,-160);
    part(mackParts.body);
    ctx.translate(309,168);
    ctx.rotate(-pitch*.65-open*.19+tug*.17);
    ctx.translate(-309,-168);
    ctx.fillStyle='#391519';
    ctx.beginPath();ctx.moveTo(337,163);ctx.lineTo(411,158);
    ctx.lineTo(398-14*open,185+31*open);ctx.lineTo(342,196);ctx.fill();
    ctx.save();
    ctx.translate(343,177);ctx.rotate(.56*open-.19);ctx.translate(-343,-177);
    part(mackParts.jaw);
    ctx.restore();
    ctx.fillStyle='#fff0cd';
    ctx.beginPath();ctx.moveTo(384,161);ctx.lineTo(399,161);ctx.lineTo(388,182+9*open);ctx.fill();
    part(mackParts.head);
    ctx.restore();
  }

  function drawMackAttack(a,image,h){
    const t=a.attack;
    const ramp=(start,end)=>{
      const u=clamp((t-start)/(end-start),0,1);
      return u*u*(3-2*u);
    };
    const bite=a.latched && !a.target.flight && a.target.hp>0;
    const wind=ramp(0,.055)-ramp(.055,.12);
    const thrust=ramp(.055,.24)-ramp(bite ? .34:.25,.525);
    const tug=bite?Math.sin(Math.PI*ramp(.245,.365)):0;
    const open=ramp(.085,.185)-ramp(.196,.24)+(bite ? .52:0)*(ramp(.34,.39)-ramp(.39,.46));
    const gap=(a.target.x-a.x)*a.face;
    const reach=clamp(gap-h*.53,0,104);
    const x=a.x-cam+a.face*(reach*thrust-7*wind+3*tug);
    const lift=clamp(a.y-a.target.y+SANTA_H*KIND[a.target.kind].h*depthMul(a.target.y)*.36-h*.37,20,67);
    const up=clamp((t-.065)/.175,0,1);
    const down=clamp((t-(bite ? .32:.24))/(bite ? .185:.265),0,1);
    const height=lift*(up*(2-up)-down*down)-6*tug;
    shadow(x,a.y,h*(.43-.11*thrust),a.y<BAND_TOP+BAND_H*.45);
    ctx.save();
    ctx.globalAlpha=clamp((played-a.arrived)*5,0,1);
    if(!reduceMotion() && imageReady(impactDustImg)){
      const puff=clamp((t-(t<.49 ? .05:.49))/.18,0,1);
      ctx.save();
      ctx.globalAlpha=.55*Math.sin(Math.PI*puff);
      ctx.drawImage(impactDustImg,a.x-cam-a.face*24-32,a.y-23,64,30);
      ctx.restore();
    }
    ctx.translate(x,a.y-height);
    ctx.scale(a.face,1);
    if(t>=.09 && t<.425){
      drawMackBite(image,h,open,-.32*(1-up)+.23*down-.21*tug,tug);
    }else{
      const frame=t<.09 || t>.505?5:6;
      ctx.drawImage(image,(frame%4)*472,318,472,318,-h*236/318,-h*.93,h*472/318,h);
    }
    ctx.restore();
  }

  function drawAlly(a) {
    const attacking=a.attack>=0;
    const image=a.dog?supportArt.dog:supportArt.run;
    if(!imageReady(image))return;
    const sw=image.naturalWidth/4,sh=image.naturalHeight/2;
    const h=SANTA_H*(a.dog ? .59:1.02)*depthMul(a.y);
    if(a.dog && attacking)return drawMackAttack(a,image,h);
    const lunge=clamp(Math.min((a.attack-.09)/.15,(.58-a.attack)/.3),0,1);
    const drive=lunge*lunge*(3-2*lunge);
    const stride=Math.floor(a.steps/(a.dog?32:38))%4;
    const frame=a.moving?(a.dog?4:2)+stride:0;
    const reach=a.target && attacking ? clamp((a.target.x-a.x)*a.face-h*.46,0,65):0;
    const w=h*sw/sh,x=a.x-cam+a.face*drive*reach;
    shadow(x,a.y,h*(a.dog ? .43:.23),a.y<BAND_TOP+BAND_H*.45);
    ctx.save();
    if(attacking && !reduceMotion() && imageReady(impactDustImg)){
      const t=a.attack/.58;
      const dust=48+38*t;
      ctx.save();
      ctx.globalAlpha=.75*(1-t);
      ctx.drawImage(impactDustImg,a.x-cam-a.face*26-dust/2,a.y-dust*.45,dust,dust*.48);
      ctx.restore();
    }
    ctx.globalAlpha=clamp((played-a.arrived)*5,0,1);
    ctx.translate(x,a.y);
    ctx.scale(a.face,1);
    if(!a.dog && (a.guard>0 || attacking))drawTrent(a,image,h);
    else ctx.drawImage(image,frame%4*sw,Math.floor(frame/4)*sh,sw,sh,-w/2,-h*(a.dog ? .96 : .985),w,h);
    ctx.restore();
  }

  function beginRun() {
    allies.length=0;
    kickMarks=[];gateBreach=null;fallenGuards=[];bloodTrail=[];lastTrack=0;
    flying=[];tracks=[];lorry=null;
    if(!window.Field?.begin(state==='lose' && !!campPost)){campPost=null;lastMark=0;}
    arrivalLamps = [null, null];
    resetMoveStick();
    keyTaken = false;
    obstacles.forEach(c=>{c.broken=false;c.dents=0;});
    santa = freshSanta();
    foes = [];
    waves = makeWaves();
    picks = makePicks();
    played = 0;
    nextCampSteps = 0;
    nextSantaStep = 0; snowSteps.length=0;
    shake = 0;
    cam = initialCamera();
    victorySent = false;
    resetTowers();
    if(campPost){
      const saved=JSON.parse(campPost);
      ({played,cam,keyTaken,picks,waves,foes}=saved);
      // Waves and the active combat list must refer to the same guards.
      for(const wave of waves)wave.members=wave.members.map(id=>foes[id]);
      saved.crates.forEach((c,i)=>Object.assign(obstacles[i],c));
      Object.assign(santa,{x:saved.x,y:saved.y,iframe:3});
      if(yardPassage)santa.weapon=saved.weapon;
      window.Field?.note('Back at the camp checkpoint');
    }
    state = 'play';
    startSheet.hidden = true;
    pauseSheet.hidden = true;
    winSheet.hidden = true;
    loseSheet.hidden = true;
    hintEl.hidden = cellPassage;
    renderHud();
    say(cellPassage || gateFight ? document.getElementById('camp-goal').textContent
      : 'Santa has ' + MAX_HP + ' hit points. The wreath gate is down the yard.');
  }

  function openPause() {
    if (state !== 'play') return;
    state = 'pause';
    resetMoveStick();
    pauseSheet.hidden = false;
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
    say('Gave up. The gate is still shut.');
  }

  function showLose() {
    if (state === 'lose' || state === 'win') return;
    state = 'lose';
    var line = window.TrentGameOver('camp', cellPassage ? 0 : gateFight ? 1 : 2);
    var loseCopy = document.getElementById('lose-copy');
    if (loseCopy) loseCopy.textContent = line;
    const title = window.Field?.failureTitle || 'Game over';
    loseSheet.querySelector('h1').textContent = title;
    loseSheet.hidden = false;
    say(title + '. ' + line);
  }

  function win() {
    var seconds;
    if (state === 'win') return;
    seconds = Math.max(0, Math.round(played));
    state = 'win';
    winTimeEl.textContent = 'Out in ' + seconds + ' seconds.';
    winSheet.hidden = false;
    say((cellPassage ? 'Exit unlocked. ' : 'Through the gate. ') + seconds + ' seconds.');
    if (!victorySent) {
      victorySent = true;
      window.dispatchEvent(new CustomEvent('holding-camp:complete', {
        detail: { seconds: seconds }
      }));
      if (window.parent !== window) {
        var relay = { type: 'holding-camp:complete', detail: { seconds: seconds } };
        try {
          var relayRun = new URLSearchParams(location.search).get('runId');
          if (relayRun) relay.runId = relayRun;
        } catch (ignoreRelay) {}
        window.parent.postMessage(relay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
      }
    }
  }

  function nearestFoe(attack) {
    var aimReach = attack === 'chain' ? CLIP.santa.chain.reach : 150;
    var aimDepth = attack === 'dropkick' || attack === 'chain' ? 52 : 80;
    var best = null;
    var bestD = 1e9;
    var i;
    var e;
    var dx;
    var dy;
    var d;
    for (i = 0; i < foes.length; i++) {
      e = foes[i];
      if (e.state === 'gone' || e.state === 'out' || e.hp <= 0) continue;
      dx = e.x - santa.x;
      dy = e.y - santa.y;
      d = Math.abs(dx) + Math.abs(dy) * 1.4;
      if (Math.abs(dx) < aimReach && Math.abs(dy) < aimDepth && d < bestD && (!blockMap || blockMap.clear(santa,e))) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }

  function dropkickReady() {
    if (santa.stamina >= DROP_KICK_COST) return true;
    santa.staminaWarning = 1.25;
    santa.warningText = 'Need 75% stamina';
    say(santa.warningText);
    return false;
  }

  function beginAttack(name) {
    if (name === 'dropkick' && !dropkickReady()) {
      santa.buffer = '';
      return;
    }
    if (name !== 'dropkick' && santa.weapon && (santa.weapon.kind !== 'knuckles' || name === 'punch')) name = santa.weapon.kind;
    var cost = name === 'dropkick' ? DROP_KICK_COST : name === 'upper' ? 3 : name === 'punch' ? 1 : 0;
    if (santa.stamina < cost) {
      santa.buffer = '';
      santa.staminaWarning = 1.25;
      santa.warningText = 'Out of stamina';
      say(santa.warningText);
      return;
    }
    santa.staminaWarning = 0;
    santa.stamina -= cost;
    var foe = nearestFoe(name);
    santa.atk = name;
    santa.atkT = 0;
    santa.hitDone = false;
    santa.buffer = '';
    santa.cool = 0;
    if (foe) santa.face = foe.x < santa.x ? -1 : 1;
    else santa.face = Math.sign(horizontalInput()) || santa.face;
  }

  function requestAttack(name) {
    if (state !== 'play') return;
    if (santa.down > 0) return;
    if (santa.stun > 0 || santa.atk || santa.cool > 0) {
      if (name === 'dropkick' && !dropkickReady()) return;
      santa.buffer = name;
      return;
    }
    beginAttack(name);
  }

  function guardLoot(roll) {
    // Keep cookies and hearts at 12.5% each. Only the final yard doubles weapons.
    if (roll >= (yardPassage ? 0.45 : 0.35)) return null;
    return {
      stamina: roll < 0.125,
      weapon: roll < 0.25 ? null :
        roll < (yardPassage ? 0.33 : 0.29) ? 'club' :
        roll < (yardPassage ? 0.41 : 0.33) ? 'knuckles' : 'chain'
    };
  }

  function dropGuardPickup(guard) {
    if (!guard.loot) return;
    var weapon = guard.loot.weapon, stamina = guard.loot.stamina;
    guard.loot = null;

    var x = clamp(guard.x, 48, frontX());
    var y = guard.y;
    var crate = crateAt(x, y);
    if (crate) {
      var above = crate.y - CRATE_HALF_DEPTH - 8;
      var below = crate.y + CRATE_HALF_DEPTH + 8;
      y = below > BAND_BOT - 8 || (above >= BAND_TOP + 12 && y <= crate.y) ? above : below;
    }

    const drop={ x, y, got:false, stamina, weapon };
    blockMap?.unstick(drop);
    picks.push(drop);
    say(weapon === 'chain' ? 'A guard dropped an iron chain.' :
      weapon === 'knuckles' ? 'A guard dropped brass knuckles.' :
      weapon === 'club' ? 'A guard dropped a billy club.' :
      stamina ? 'A guard dropped a stamina cookie.' : 'A guard dropped a heart.');
  }

  function hurtFoe(e, dmg, direction = santa.face, attack = '') {
    if (e.flight) return;
    e.hp -= dmg;
    e.struckAt=played;e.hitDir=direction;e.assistHeight=null;
    if(santa.weapon && santa.atk===santa.weapon.kind)santa.weapon.stained=true;
    const uppercut=attack==='upper';
    const force=uppercut ? 170 : (dmg>1 || e.hp<=0 ? 100 : 22);
    const dir=direction,from=e.x;
    let block=obstacles.filter(o=>!o.broken&&Math.abs(o.y-e.y)<58&&(o.x-from)*dir>0&&(o.x-from)*dir<force+32)
      .sort((a,b)=>Math.abs(a.x-from)-Math.abs(b.x-from))[0];
    const limit=dir>0?Math.min(WORLD_R,cam+VIEW_W-30):Math.max(40,cam+30);
    let distance=Math.max(0,Math.min(force,(limit-from)*dir,block?(block.x-from)*dir-26:force));
    if(force>22 && blockMap){
      for(let step=1;step<=distance;step++){
        if(blockMap.at(from+dir*step,e.y)){distance=step-1;block=null;break;}
      }
    }
    e.x=clamp(from+dir*distance,40,WORLD_R);
    blockMap?.unstick(e);
    if(force>22){
      e.knock={from,to:e.x,t:played,impact:distance<force,uppercut,
        y:e.y,dir,age:0,hits:attack==='collision'?null:[]};
      if(distance<force){
        if(block){
          block.hit=visualTime;block.dents=(block.dents||0)+1;
          if(block.dents>=2 && block.type!=='barrel'){
            block.broken=true;launch(block,dir);
          }
        }
        Front.sound(block?'wood-step':'foley-metal-b',.98);
      }
    }
    e.y = clamp(e.y + (e.y >= santa.y ? 10 : -10), BAND_TOP + 16, BAND_BOT - 8);
    if (!reduceMotion()) shake = dmg > 1 ? 7 : 4;
    sfx('camp-punch');
    resolveHit(e);
  }

  // Sweep the visible arc, including knockouts. Secondary hits never start a cascade.
  function knockProgress(knock,age) {
    return clamp(age/(knock.uppercut ? .26 : .21),0,1);
  }

  function knockContacts(e,dt) {
    const k=e.knock;
    if(!k?.hits || k.to===k.from)return;
    const start=knockProgress(k,k.age);
    k.age+=dt;
    const end=knockProgress(k,k.age);
    const from=k.to+(k.from-k.to)*(1-start)**2;
    const to=k.to+(k.from-k.to)*(1-end)**2;
    for(let i=0;i<foes.length;i++){
      const other=foes[i];
      if(other===e || other.hp<=0 || other.flight || other.state==='gone' ||
         k.hits.includes(i) || Math.abs(other.y-k.y)>48 ||
         (other.x-from)*k.dir<0 || (other.x-to)*k.dir>40 ||
         (blockMap && !blockMap.clear({x:from,y:k.y},other)))continue;
      if(obstacles.some(o=>!o.broken && Math.abs(o.y-k.y)<58 &&
         (o.x-from)*k.dir>0 && (other.x-o.x)*k.dir>=0))continue;
      k.hits.push(i);
      other.rushing=0;
      hurtFoe(other,1,k.dir,'collision');
    }
    if(end===1)k.hits=null;
  }

  function resolveHit(e) {
    if (e.hp <= 0) {
      fallenGuards.push({x:e.x,y:e.y,t:played});
      e.hp = 0;
      e.state = 'out';
      e.t = 0;
      e.anim = 'defeat';
      e.animT = 0;
      e.alpha = 1;
      say('A guard goes down.');
      dropGuardPickup(e);
    } else {
      e.state = 'hurt';
      e.t = 0.26;
      e.anim = 'hit';
      e.animT = 0;
      say(e.kickImpact === played ? 'Dropkick!' : 'The mitten lands.');
    }
  }

  // Keep the body in the wave until it lands, even on a knockout.
  // Foe indices survive checkpoint serialization, unlike object references.
  function kickImpact(e, dir) {
    e.kickImpact = played;
    e.rushing = 0;
    kickMarks.push({x:e.x,y:e.y,t:played,dir});
    if (kickMarks.length > 32) kickMarks.shift();
    if (!reduceMotion()) shake = 9;
    sfx('foley-impact-b');
  }

  function startFlight(e, damage) {
    e.hp = Math.max(0, e.hp - damage);
    e.knock = null;
    e.state = 'airborne';
    e.anim = 'hit';
    e.animT = 0;
    e.hitDir = santa.face;
    e.flight = {dir:santa.face, age:0, hits:[]};
    kickImpact(e, santa.face);
  }

  function advanceFlight(e, dt) {
    const f = e.flight;
    const limit = f.dir > 0 ? Math.min(WORLD_R,cam+VIEW_W-30) : Math.max(40,cam+30);
    let distance = Math.min(dt,.4-f.age)*800;
    f.age += dt;
    e.animT += dt;
    // Sweep the lane in small steps so a dropped frame cannot skip a wall.
    while (distance > 0) {
      const step = Math.min(8,distance);
      const x = e.x + f.dir*step;
      if ((x-limit)*f.dir > 0 || blockMap?.at(x,e.y)) break;
      const barrier = obstacles.find(o=>!o.broken && Math.abs(o.y-e.y)<58 &&
        (o.x-e.x)*f.dir>=0 && (o.x-x)*f.dir<26);
      if (barrier) {
        barrier.dents = (barrier.dents || 0) + 2;
        launch(barrier,f.dir);
        break;
      }
      distance -= step;
      e.x = x;
      for (let i=0;i<foes.length;i++) {
        const other = foes[i];
        if (other===e || other.flight || other.hp<=0 || other.state==='gone' ||
            f.hits.includes(i) || Math.abs(other.y-e.y)>48 ||
            (other.x-x)*f.dir < -step || (other.x-x)*f.dir>40 ||
            (blockMap && !blockMap.clear(e,other))) continue;
        f.hits.push(i);
        kickImpact(other,f.dir);
        hurtFoe(other,2,f.dir,'collision');
      }
    }
    if (distance>0 || f.age>=.4) {
      e.flight = null;
      kickImpact(e,f.dir);
      resolveHit(e);
    }
  }

  function launch(c,face){
    c.hit=visualTime;c.broken=true;
    flying.push({x:c.x,y:c.y,t:0,face,type:c.type});
  }
  function yardAction(dt){
    const last=tracks[tracks.length-1];
    if(!last||Math.hypot(santa.x-last.x,santa.y-last.y)>26)
      tracks.push({x:santa.x,y:santa.y,t:visualTime,side:last?-last.side:1});
    tracks=tracks.filter(p=>visualTime-p.t<12).slice(-90);
    if(lorry){
      const v=lorry;
      v.t+=dt;v.x+=v.face*420*dt;
      if(v.t>1.65)lorry=null;
      for(const e of foes){
        if(e.hp<=0||e.state==='gone'||KIND[e.kind].boss||v.hit.has(e))continue;
        if(Math.abs(v.x-e.x)<104&&Math.abs(v.y-e.y)<60){
          v.hit.add(e);hurtFoe(e,3);
        }
      }
      for(const c of obstacles){
        if(!c.broken&&Math.abs(v.x-c.x)<114&&Math.abs(v.y-c.y)<70)launch(c,v.face);
      }
    }
    flying=flying.filter(p=>p.t<1);
    for(const p of flying){
      p.t+=dt;
      const barrel=p.type==='barrel';
      if(barrel && p.t<.27 || p.spent)continue;
      if(!barrel)p.x+=p.face*496*dt;
      if(blockMap?.at(p.x,p.y)){p.spent=true;continue;}
      for(const e of foes){
        if(!e.hp||e.state==='gone'||KIND[e.kind].boss)continue;
        if(Math.hypot(e.x-p.x,(e.y-p.y)*1.2)<(barrel?218:58) && (!blockMap || blockMap.clear(p,e))){
          hurtFoe(e,barrel?4:2);
          if(!barrel){p.t=1;break;}
        }
      }
      for(const c of obstacles)if(!c.broken&&Math.hypot(c.x-p.x,c.y-p.y)<(barrel?270:65)){
        launch(c,p.face);if(!barrel)p.t=1;
      }
      if(barrel){
        // The blast releases the parked lorry. Its momentum can break a second barricade.
        if(!cellPassage)lorry={x:p.x+112,y:p.y,face:p.face,t:0,hit:new Set()};
        p.spent=true;sfx('foley-impact-b');if(!reduceMotion())shake=8;}
    }
  }
  function yardLife(){
    ctx.save();
    for(const p of tracks){
      const t=visualTime-p.t;
      ctx.fillStyle='rgba(26,51,74,'+.38*(1-t/12)+')';
      ctx.beginPath();ctx.ellipse(p.x-cam,p.y+4*p.side,9,3,.18*p.side,0,7);ctx.fill();
      if(t<.5&&!reduceMotion())Winter.effect(ctx,3,t*8,p.x-cam,p.y+5,37,p.side<0);
    }
    const x=START_X+WALK*.20-cam,y=BAND_TOP-5;
    if(x>-120&&x<VIEW_W+120){
      const t=reduceMotion()?0:visualTime;
      const flurry=t%7,duck=Math.max(0,1-Math.abs(flurry-1.14)*2.8);
      const speaking=Math.sin(t*4)>0;
      const check=Math.max(0,Math.sin((flurry-4)*Math.PI/1.6))*(flurry>4&&flurry<5.6?1:0);
      ctx.save();ctx.translate(x-41-8*duck,y);ctx.rotate(.14*check);
      Winter.soldier(ctx,2,0,0,86+Math.sin(t*2)-duck*10);
      if(check){
        // Open the field pouch and raise the inspection lamp toward the rifle.
        ctx.fillStyle='#573b26';ctx.fillRect(-10,-42,16,13);
        ctx.fillStyle='#917149';ctx.fillRect(-10,-42-6*check,16,6);
        ctx.fillStyle='#ffe2a1';ctx.shadowColor='#ffb747';ctx.shadowBlur=10;
        ctx.fillRect(2-13*check,-43-24*check,4,5);
      }
      ctx.restore();
      Winter.soldier(ctx,3,x+30+8*duck,y,85+Math.sin(t*3)-duck*9);
      if(!reduceMotion()&&flurry<1.7){
        // A clump falls from the roof and both sentries jump back.
        ctx.fillStyle='#e3effc';
        for(let i=0;i<15;i++){
          const dt=flurry-1,spread=Math.max(0,dt);
          ctx.beginPath();ctx.arc(x+(i-7)*(1.25+spread*18),y-28+Math.min(0,dt)*185-spread*(48+i*4)+spread*spread*191,2+i%4,0,7);ctx.fill();
        }
      }
      if(speaking)Winter.vapor(ctx,x+24,y-72,t*3,.54,-1);
      Winter.vapor(ctx,x-31,y-76,t,.72,1);
      Winter.effect(ctx,1,Math.floor(t*8)%4,x,y,63);
    }
    ctx.restore();
  }
  function drawLorry(x,y,face,alpha){
    if(!imageReady(truckArt))return;
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x-cam,y);ctx.scale(face,1);
    ctx.drawImage(truckArt,0,0,1254,577,-106,-91,212,98);ctx.restore();
  }
  function airborne(){
    if(lorry){
      const v=lorry;
      drawLorry(v.x,v.y,v.face,Math.max(0,Math.min(1,(1.65-v.t)*3)));
      if(!reduceMotion())Winter.vapor(ctx,v.x-v.face*98-cam,v.y,v.t*2,2,-v.face);
    }
    for(const p of flying){
      ctx.save();ctx.translate(p.x-cam,p.y-38);
      if(p.type==='barrel'){
        const age=Math.max(0,(p.t-.27)/.73);
        if(p.spent&&Winter.effect(ctx,0,age*4,0,62,174+age*120)){
          ctx.restore();continue;
        }
        const radius=18+Math.max(0,p.t-.27)*283;
        const flash=ctx.createRadialGradient(0,0,0,0,0,radius);
        flash.addColorStop(0,'#fff1ac');flash.addColorStop(.44,'#ff861bba');flash.addColorStop(1,'#a5441400');
        ctx.fillStyle=flash;ctx.globalAlpha=Math.max(0,1-p.t);ctx.fillRect(-radius,-radius,2*radius,2*radius);
      }else if(imageReady(crateImg)){
        ctx.translate(0,-Math.sin(Math.PI*p.t)*40);
        if(!reduceMotion())ctx.rotate(p.t*p.face*10);
        const h=p.type==='crate'?58:17;
        ctx.drawImage(crateImg,0,0,crateImg.width,crateImg.height*h/58,-38,-h/2,76,h);
      }
      ctx.restore();
    }
  }
  function strike() {
    var clip = CLIP.santa[santa.atk];
    var i;
    var e;
    var dx;
    var dy;
    var best = null;
    var bestD = clip.reach;
    for (i = 0; i < foes.length; i++) {
      e = foes[i];
      if (e.state === 'gone' || e.state === 'out' || e.hp <= 0) continue;
      dx = (e.x - santa.x) * santa.face;
      dy = Math.abs(e.y - santa.y);
      if (dx > -12 && dx < bestD && dy < 52 && (!blockMap || blockMap.clear(santa,e))) {
        best = e;
        bestD = dx;
      }
    }
    if (!best || santa.atk === 'dropkick') {
      const crate=obstacles.filter(c=>!c.broken && Math.abs(c.y-santa.y)<65 && (!blockMap || blockMap.clear(santa,c)) &&
        (c.x-santa.x)*santa.face>0 && (c.x-santa.x)*santa.face<(best ? bestD : clip.reach+62))
        .sort((a,b)=>(a.x-b.x)*santa.face)[0];
      if(crate){
        crate.dents=(crate.dents||0)+(santa.atk==='punch'?1:2);
        crate.broken=crate.dents>=2;crate.hit=visualTime;
        sfx('foley-metal-a');if(!reduceMotion())shake=5;
        if(crate.broken){
          if (santa.atk !== 'dropkick') santa.stamina=MAX_STAMINA;
          launch(crate,santa.face);
          window.Field?.note(crate.type==='barrel'?'Barrel ignited!':santa.atk==='dropkick'?'Flying timber':'Flying timber  •  Stamina restored',950);
        }
        return;
      }
    }
    if (!best) {
      sfx(santa.atk === 'chain' ? 'foley-metal-a' : 'camp-glove-miss');
      return;
    }
    if (santa.atk === 'dropkick') {
      startFlight(best,clip.dmg);
      return;
    }
    var weaponStrike = santa.weapon && santa.weapon.kind === santa.atk;
    var blocked = Math.random() < (KIND[best.kind].boss ? .30 : .15);
    if (!blocked || weaponStrike) hurtFoe(best, clip.dmg, santa.face, santa.atk);
    if (blocked && best.hp > 0) {
      best.state = 'block';
      best.anim = 'hit';
      best.animT = 0;
      best.t = .24;
      best.face = -santa.face;
      best.cool = Math.max(best.cool, .24);
      sfx('block');
      if (!weaponStrike) say('The guard blocked the blow.');
    }
    if (santa.atk === 'upper') sfx('foley-impact-a');
    if (santa.atk === 'club') sfx('foley-impact-b');
    if (santa.atk === 'knuckles' || santa.atk === 'chain') sfx('foley-metal-a');
    if (weaponStrike && --santa.weapon.hits === 0) {
      if (santa.weapon.kind === 'club') sfx('camp-club-snap');
      say(WEAPON[santa.weapon.kind].spent);
      santa.weapon = null;
    }
  }

  function hurtSanta(from, reason) {
    if (santa.iframe > 0 || santa.down > 0) return;
    window.Field?.hit('Health −1');
    santa.hp -= 1; santa.struckAt=played; santa.hitDir=santa.x>from.x?1:-1;
    santa.iframe = 0.62;
    santa.stun = 0.2;
    santa.atk = '';
    santa.buffer = '';
    santa.face = from.x < santa.x ? -1 : 1;
    moveSanta(-santa.face * 34, santa.y < from.y ? -16 : 16);
    if (!reduceMotion()) shake = 7;
    sfx('camp-hit');
    if (santa.hp <= 0) {
      santa.hp = 0;
      santa.down = 1.2;
      santa.stun = 0;
      say('Santa sits down dizzy.');
    } else {
      say(reason || ('Santa staggers. ' + santa.hp + ' hit points left.'));
    }
  }

  function foeStrike(e) {
    var dx = (santa.x - e.x) * e.face;
    var dy = Math.abs(santa.y - e.y);
    // Only Santa gets the weapon's bonus reach and damage.
    var weapon = e.loot?.weapon;
    if (weapon === 'chain') sfx('foley-metal-a');
    if (dx > -8 && dx < KIND[e.kind].reach && dy < 46 && (!blockMap || blockMap.clear(e,santa))) {
      if (weapon === 'club') sfx('foley-impact-b');
      if (weapon === 'knuckles') sfx('foley-metal-b');
      hurtSanta(e);
    } else sfx('camp-glove-miss');
  }

  function spawnWave(wave) {
    wave.spawned = true;
    wave.sent++;
    wave.nextAt = played + 5;
    for (var i = 0; i < wave.foes.length; i++) {
      if (!wave.together && (yardPassage || gateFight)) wave.pending.push({ index: i, at: played + i * .45 });
      else spawnFoe(wave, i);
    }
    // The gatehouse gets a second, individually timed group.
    // Its first guard follows the last original batch by two seconds.
    if (wave.extraGroup && wave.sent === wave.batches) {
      var afterOriginal = played + (wave.foes.length - 1) * .45;
      for (var extra = 0; extra < wave.foes.length * wave.batches; extra++) {
        wave.pending.push({ index: extra % wave.foes.length, at: afterOriginal + (extra + 1) * 2 });
      }
    }
    releaseEntrants(wave);
    if(yardPassage && wave.together && wave===waves[waves.length-1])startRescue();
  }

  function releaseEntrants(wave) {
    while (wave.pending.length && played >= wave.pending[0].at) {
      if (gateFight && living() >= GATE_GUARD_LIMIT) break;
      spawnFoe(wave, wave.pending.shift().index);
      if (gateFight && wave.pending.length) wave.pending[0].at = Math.max(wave.pending[0].at, played + .45);
    }
  }

  function spawnFoe(wave, i) {
    var slots = [0.22, 0.75, 0.39, 0.86, 0.54];
    var slot = (waves.indexOf(wave) + wave.members.length) % slots.length;
    var spec = wave.foes[i];
    if(!cellPassage && wave===waves[waves.length-1] && !gateBreach){
      // Retire the whole battery, including shots in progress, even if Santa backs up.
      towers = [];
      gateBreach={t:played,side:spec.side==='right'?1:-1};
      Front.sound('depot-shutter',1.3);Front.sound('foley-impact-b',1);
      if(!reduceMotion())shake=9;
    }
    if (gateFight) {
      var side = spec.side === 'right' ? 1 : 0;
      arrivalLamps[side] = { at: visualTime, x: cam + (side ? VIEW_W - 155 : 155) };
    }
    var e = {
      kind: spec.k,
      loot: guardLoot(Math.random()),
      x: spec.side === 'right' ? cam + VIEW_W + 36 + i * 38 : cam - 36 - i * 38,
      y: BAND_TOP + BAND_H * slots[slot],
      face: spec.side === 'right' ? -1 : 1,
      hp: KIND[spec.k].hp,
      state: 'go',
      t: 0,
      cool: 0.35 + i * 0.12,
      anim: 'walk',
      animT: Math.random() * 0.4,
      hitDone: false,
      alpha: 1,
      aimY: 0
    };
    if (wave.together) e.x = cam + (spec.side === 'right' ? VIEW_W - 155 : 155);
    e.x = clamp(e.x, 24, WORLD_R);
    blockMap?.unstick(e);
    foes.push(e);
    wave.members.push(e);
  }

  function spawnReturningGuards() {
    // The final wave is the Key Warden. Only the regular guards on the way back return.
    for (var i = waves.length - 2; i >= 0; i--) {
      var wave = waves[i];
      var checkpoint = START_X + wave.at * WALK;
      if (checkpoint <= EXIT_X) break;
      if (wave.returnSpawned || santa.x > checkpoint) continue;
      wave.returnSpawned = true;
      wave.members.slice().forEach(function (guard, index) {
        if (guard.hp <= 0) spawnFoe(wave, index);
      });
    }
  }

  function considerSpawns() {
    if (cellPassage && keyTaken) {
      spawnReturningGuards();
      return;
    }
    var i;
    var wave;
    var line;
    for (i = 0; i < waves.length; i++) {
      wave = waves[i];
      releaseEntrants(wave);
      if (waveClear(wave)) continue;
      line = wave.at * WALK;
      if ((!wave.spawned && (santa.x - START_X) * OUTBOUND >= line - 6) ||
          (wave.spawned && wave.sent < wave.batches && played >= wave.nextAt)) {
        if (yardPassage && i === waves.length - 1) {
          if (!waves.slice(0, i).every(waveClear)) return;
          // Save before spawning so a retry runs the normal entrance and ally setup.
          saveCamp(1,'Checkpoint • Final gate');
        }
        spawnWave(wave);
      }
      if (gateFight) return;
    }
  }

  function updateFoe(e, dt) {
    var kind = KIND[e.kind];
    var dx;
    var dy;
    var dist;
    var dur;
    var prev;
    var when;
    if (e.flight) return advanceFlight(e,dt);
    if(e.knock?.hits)knockContacts(e,dt);
    if (e.cool > 0) e.cool -= dt;
    if (e.state === 'gone') return;
    if (e.state === 'out') {
      e.anim = 'defeat';
      e.animT += dt;
      e.t += dt;
      e.alpha=clamp((.5-e.t)*5,0,1);
      if (e.t > 0.5) {
        e.state = 'gone';
        e.alpha = 0;
      }
      return;
    }
    if (santa.down > 0) {
      e.anim = 'idle';
      e.animT += dt;
      return;
    }
    if (e.state === 'hurt' || e.state === 'block') {
      e.anim = 'hit';
      e.animT += dt;
      e.t -= dt;
      if (e.t <= 0) e.state = 'go';
      return;
    }
    if(e.state==='go' && e.distractedUntil>played){
      e.anim='idle';e.animT+=dt;
      return;
    }
    dx = santa.x - e.x;
    dy = santa.y - e.y;
    if (dx < 0) e.face = -1;
    else e.face = 1;
    if (e.state === 'wind') {
      e.animT = 0;
      e.y += (e.aimY - e.y) * Math.min(1, dt * 1.4);
      e.t -= dt;
      if (e.t <= 0) {
        e.state = 'swing';
        e.t = 0;
        e.hitDone = false;
        e.animT = 0;
      }
      return;
    }
    if (e.state === 'swing') {
      dur = swingDur(e.kind, e.anim);
      prev = e.t;
      e.t += dt;
      e.animT = e.t;
      when = hitAt(e.kind, e.anim);
      if (!e.hitDone && prev < when && e.t >= when) {
        e.hitDone = true;
        foeStrike(e);
      }
      if (e.t >= dur) {
        e.state = 'go';
        e.cool = kind.cool;
        e.anim = 'idle';
        e.animT = 0;
      }
      return;
    }
    if(e.kind==='heavy' && !e.rushing && e.cool<=0 && Math.abs(dx)>130 && Math.abs(dx)<340 && Math.abs(dy)<55){
      e.rushing=1.25;e.line=e.face;
    }
    if(e.rushing>0){
      e.rushing-=dt;
      if(e.rushing>.55){e.anim='idle';return;}
      e.anim='walk';e.animT+=dt*2;e.x=clamp(e.x+e.line*465*dt,25,WORLD_R);
      if(blockMap?.at(e.x,e.y)){
        blockMap.unstick(e);
        e.rushing=0;
        sfx('foley-metal-b');
      }else if(Math.abs(dx)<50&&Math.abs(dy)<38){hurtSanta(e,'Shoulder charge');e.rushing=0;}
      if(e.rushing<=0){e.cool=1.65;e.state='hurt';e.t=.6;}
      return;
    }
    if(blockMap){
      const waypoint=blockMap.chase(e,santa);
      if(waypoint!==santa){
        const distLeft=Math.hypot(waypoint.x-e.x,waypoint.y-e.y);
        const step=Math.min(1,kind.speed*dt/distLeft);
        e.face=waypoint.x<e.x?-1:1;
        e.x+=(waypoint.x-e.x)*step;
        e.y+=(waypoint.y-e.y)*step;
        e.anim='walk';e.animT+=dt;
        return;
      }
    }
    if(e.kind==='light'&&e.cool>.32&&Math.abs(dx)<125){
      e.x=clamp(e.x-e.face*205*dt,24,WORLD_R);e.anim='walk';e.animT+=dt;return;
    }
    if (Math.abs(dx) < kind.reach * 0.88 && Math.abs(dy) < 45 && e.cool <= 0) {
      e.state = 'wind';
      e.anim = !e.attacked || Math.random() < kind.jab ? 'punch' : 'upper';
      e.attacked = true;
      e.t = kind.wind + (e.anim === 'upper' ? 0.2 : 0);
      e.aimY = santa.y;
      e.animT = 0;
      return;
    }
    dist = Math.sqrt(dx * dx + dy * dy) || 1;
    var beforeX = e.x;
    var beforeY = e.y;
    if (Math.abs(dx) > kind.reach * 0.5 || Math.abs(dy) > 34) {
      e.x += dx / dist * kind.speed * dt;
      e.y += dy / dist * kind.speed * 0.92 * dt;
    }
    e.x = clamp(e.x, 20, WORLD_R);
    e.y = clamp(e.y, BAND_TOP + 16, BAND_BOT - 8);
    var anim = Math.hypot(e.x - beforeX, e.y - beforeY) > 0.01 ? 'walk' : 'idle';
    if (anim !== e.anim) e.animT = 0;
    e.anim = anim;
    e.animT += dt;
  }

  function separateFoes() {
    var i;
    var j;
    var a;
    var b;
    var dx;
    var push;
    for (i = 0; i < foes.length; i++) {
      for (j = i + 1; j < foes.length; j++) {
        a = foes[i];
        b = foes[j];
        if (a.flight || b.flight || a.state === 'gone' || b.state === 'gone' || a.state === 'out' || b.state === 'out') continue;
        dx = b.x - a.x;
        if (Math.abs(dx) < 36 && Math.abs(b.y - a.y) < 28) {
          push = dx >= 0 ? 1 : -1;
          a.x -= push * 10;
          b.x += push * 10;
          if (b.y >= a.y) b.y += 8;
          else a.y += 8;
        }
      }
    }
  }

  function updatePickups() {
    if (cellPassage && !keyTaken && waveClear(waves[waves.length - 1]) && Math.abs(cellKey.x - santa.x) < 48 &&
        Math.abs(cellKey.y - santa.y) < 46) {
      keyTaken = true;
      keyTurnAt = visualTime;
      sfx('foley-metal-a');
      say('Key collected. Watch for returning guards on the way to the exit.');
    }
    var i;
    var p;
    for (i = 0; i < picks.length; i++) {
      p = picks[i];
      if (p.got) continue;
      if (Math.abs(p.x - santa.x) < 36 && Math.abs(p.y - santa.y) < 42 && (!blockMap || blockMap.clear(santa,p))) {
        if (p.weapon) {
          if (santa.weapon) continue;
          var gear = WEAPON[p.weapon];
          santa.weapon = { kind: p.weapon, hits: gear.hits };
          santa.staminaWarning = 0;
          p.got = true;
          sfx('paper');
          say(gear.name + ' collected. ' + gear.hits + ' hits remaining.');
          continue;
        }
        if (p.stamina) {
          if (santa.stamina >= MAX_STAMINA) continue;
          santa.stamina = MAX_STAMINA;
          p.got = true;
          sfx('life');
          say('Cookie collected. Stamina restored.');
          continue;
        }
        if (santa.hp >= MAX_HP) continue;
        santa.hp += 1;
        p.got = true;
        sfx('life');
        say('Heart recovered. Santa has ' + santa.hp + ' hit points.');
      }
    }
  }

  function update(dt) {
    yardAction(dt);
    var mx = 0;
    var my = 0;
    var moving;
    var prev;
    var when;
    var clip;
    var i;
    santa.stamina = Math.min(MAX_STAMINA, santa.stamina + STAMINA_REFILL * dt);
    santa.staminaWarning = Math.max(0, santa.staminaWarning - dt);
    if (santa.iframe > 0) santa.iframe -= dt;
    if (santa.cool > 0) santa.cool -= dt;
    if (santa.down > 0) {
      santa.down -= dt;
      santa.anim = 'defeat';
      santa.animT += dt;
      if (santa.down <= 0) showLose();
      return;
    }
    if (santa.stun > 0) {
      santa.stun -= dt;
      santa.anim = 'hit';
      santa.animT += dt;
    }
    if (santa.atk) {
      clip = CLIP.santa[santa.atk];
      prev = santa.atkT;
      santa.atkT += dt;
      santa.anim = santa.atk;
      santa.animT = santa.atkT;
      when = hitAt('santa', santa.atk);
      if (!santa.hitDone && prev < when && santa.atkT >= when) {
        santa.hitDone = true;
        strike();
      }
      if (santa.atkT >= swingDur('santa', santa.atk)) {
        santa.cool = clip.cool;
        santa.atk = '';
        santa.anim = 'idle';
        santa.animT = 0;
      }
    } else if (santa.stun <= 0 && santa.buffer && santa.cool <= 0) {
      beginAttack(santa.buffer);
    }
    if (!santa.atk && santa.stun <= 0) {
      mx = horizontalInput();
      my = moveStick.pointer === null ? Number(held.down) - Number(held.up) : moveStick.y;
      var length = Math.max(1, Math.hypot(mx, my));
      mx /= length;
      my /= length;
      if (mx < 0) santa.face = -1;
      if (mx > 0) santa.face = 1;
      var beforeX = santa.x;
      var beforeY = santa.y;
      moveSanta(mx * 360 * dt, my * 230 * dt);
      if (window.TrentSfx && played >= nextSantaStep && Math.hypot(santa.x - beforeX, santa.y - beforeY) > .03) {
        nextSantaStep = played + .41;
        if(santa.hp===1 && played>lastTrack){
          bloodTrail.push({x:santa.x,y:santa.y,side:bloodTrail.length?-bloodTrail[bloodTrail.length-1].side:1});lastTrack=played+.32;
          if(bloodTrail.length>60)bloodTrail.shift();
        }
        window.TrentSfx.play(cellPassage?'corridor-step':'snow-step', .38);
      }
      moving = santa.x !== beforeX || santa.y !== beforeY;
      if (santa.anim !== (moving ? 'walk' : 'idle')) {
        santa.anim = moving ? 'walk' : 'idle';
        santa.animT = 0;
      } else {
        santa.animT += dt;
      }
    }
    santa.y = clamp(santa.y, BAND_TOP + 12, BAND_BOT - 8);
    santa.x = clamp(santa.x, 48, frontX());
    var leftLimit = santa.x - CAMERA_MARGIN * 2;
    var rightLimit = santa.x - CAMERA_MARGIN;
    cam = clamp(clamp(cam, leftLimit, rightLimit), 0, WORLD_R - VIEW_W);
    for(let j=campMarks.length-1;j>=0 && campMarks[j]>lastMark;j--){
      const mark=campMarks[j];
      if(santa.x<START_X+WALK*mark)continue;
      saveCamp(mark,mark===.79?'Checkpoint • Pincer attack — guard both sides':'Camp checkpoint');
      break;
    }
    considerSpawns();
    if(state==='rescue')return;
    if(allies.length)updateAllies(dt);
    santa.x = clamp(santa.x, 48, frontX());
    for (i = 0; i < foes.length; i++) updateFoe(foes[i], dt);
    separateFoes();
    if (window.TrentSfx && played >= nextCampSteps && foes.some(function (foe) {
      return foe.state === 'go' && foe.anim === 'walk' && Math.abs(santa.x - foe.x) < VIEW_W * .55;
    })) {
      nextCampSteps = played + 1.35;
      window.TrentSfx.play('camp-approach', .45);
    }
    for (i = 0; i < foes.length; i++) {
      foes[i].y = clamp(foes[i].y, BAND_TOP + 16, BAND_BOT - 8);
      foes[i].x = clamp(foes[i].x, 20, WORLD_R);
      blockMap?.unstick(foes[i]);
    }
    updatePickups();
    updateTowers(dt);
    updateAreaWarning(mx > 0, dt);
    if (cellPassage) {
      if (keyTaken && Math.abs(santa.x - EXIT_X) < 58 && Math.abs(santa.y - EXIT_Y) < 62) win();
    } else if (allClear() && santa.x >= GATE_X - 18) win();
  }

  function retargetTower(tower) {
    tower.destX = clamp(tower.x + (Math.random() * 2 - 1) * towerReach, 80, WORLD_R - 40);
    tower.destY = BAND_TOP + 28 + Math.random() * (BAND_H - 56);
    tower.wander = 0.85 + Math.random() * 1.35;
  }

  function resetTowers() {
    towers = routeTowers;
    outsideSearchlights = LIGHT_REARM_TIME;
    towers.forEach(function (tower) {
      tower.aimX = tower.x;
      tower.aimY = BAND_TOP + BAND_H * 0.45;
      tower.shotsLeft = 0;
      tower.shotIn = 0;
      tower.hold = false;
      tower.bolts = [];
      retargetTower(tower);
    });
  }

  function towerSees(tower) {
    return Math.hypot(santa.x - tower.aimX, santa.y - tower.aimY) < LIGHT_R;
  }

  function fireTower(tower) {
    sfx('gunfire');
    if (!reduceMotion()) shake = 5;
    tower.bolts.push({
      x: tower.x,
      y: 108,
      tx: santa.x,
      ty: santa.y - 36,
      life: gateFight ? .26 : .16
    });
    hurtSanta({ x: tower.x, y: 108 }, 'Searchlight. ' + Math.max(0, santa.hp - 1) + ' hit points left.');
  }

  function updateTowers(dt) {
    var i;
    var tower;
    var bolt;
    var sweepTime = dt * (gateFight ? .5 : 1);
    var firstSpot = null;
    for (i = 0; i < towers.length; i++) {
      tower = towers[i];
      tower.wander -= sweepTime;
      if (tower.wander <= 0) retargetTower(tower);
      var step = Math.min(1, sweepTime * 1.7);
      tower.aimX += (tower.destX - tower.aimX) * step;
      tower.aimY += (tower.destY - tower.aimY) * step;
      var spotted = santa.down <= 0 && towerSees(tower);
      if (!gateFight) {
        if (spotted && !firstSpot) firstSpot = tower;
      } else if (!spotted) {
        tower.shotsLeft = 0;
        tower.hold = false;
      } else if (!tower.hold) {
        tower.hold = true;
        tower.shotsLeft = 1;
        tower.shotIn = 1.5;
        fireTower(tower);
      } else if (tower.shotsLeft > 0) {
        tower.shotIn -= dt;
        if (tower.shotIn <= 0) {
          tower.shotsLeft = 0;
          fireTower(tower);
        }
      }
      for (bolt = tower.bolts.length - 1; bolt >= 0; bolt--) {
        tower.bolts[bolt].life -= dt;
        if (tower.bolts[bolt].life <= 0) tower.bolts.splice(bolt, 1);
      }
    }
    // Continuous contact across overlapping pools counts as one exposure.
    if (!gateFight && firstSpot) {
      if (outsideSearchlights >= LIGHT_REARM_TIME) fireTower(firstSpot);
      outsideSearchlights = 0;
    } else {
      outsideSearchlights = Math.min(LIGHT_REARM_TIME, outsideSearchlights + dt);
    }
  }

  function drawSearchlights() {
    var i;
    var tower;
    var ox;
    var oy;
    var tx;
    var ty;
    var pool;
    for (i = 0; i < towers.length; i++) {
      tower = towers[i];
      ox = tower.x - cam;
      oy = 108;
      tx = tower.aimX - cam;
      ty = tower.aimY;
      if (tx < -LIGHT_R && ox < -40) continue;
      if (tx > VIEW_W + LIGHT_R && ox > VIEW_W + 40) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 226, 150, 0.22)';
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      pool = ctx.createRadialGradient(tx, ty, 10, tx, ty, LIGHT_R);
      pool.addColorStop(0, 'rgba(255, 236, 176, 0.62)');
      pool.addColorStop(1, 'rgba(255, 214, 110, 0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.arc(tx, ty, LIGHT_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTowerBurst(shot, fade) {
    var age = (1 - fade) * .26;
    var phase = reduceMotion() ? 1 : Math.floor(age * 36) % 3;
    var dx = shot.tx - shot.x;
    var dy = shot.ty - shot.y;
    ctx.save();
    ctx.translate(shot.x - cam, shot.y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = Math.min(1, fade * 1.65);
    var length = [39, 88, 54][phase];
    var height = [15, 44, 23][phase];
    ctx.drawImage(muzzleImg, -length * .16, -height / 2, length, height);
    if (!reduceMotion()) {
      var distance = Math.hypot(dx, dy);
      for (var pulse = 0; pulse < 3; pulse++) {
        var along = (age - pulse * .045) * 7;
        if (along <= 0 || along >= 1) continue;
        ctx.drawImage(muzzleImg, distance * along, (pulse - 1) * 4 - 3, 21, 6);
      }
    }
    ctx.restore();
  }

  function drawTowers(boltsOnly=false) {
    var i;
    var tower;
    var x;
    var bolt;
    for (i = 0; i < towers.length; i++) {
      tower = towers[i];
      x = tower.x - cam;
      if (!boltsOnly && x > -70 && x < VIEW_W + 70) {
        if (imageReady(towerImg)) {
          var towerHeight = 160;
          var towerWidth = towerHeight * towerImg.naturalWidth / towerImg.naturalHeight;
          ctx.drawImage(towerImg, x - towerWidth / 2, 43, towerWidth, towerHeight);
        } else {
          ctx.fillStyle = '#241c16';
          ctx.fillRect(x - 7, 78, 14, 86);
          ctx.fillStyle = '#5c4632';
          ctx.fillRect(x - 30, 64, 60, 34);
          ctx.fillStyle = '#3d2e22';
          ctx.beginPath();
          ctx.moveTo(x - 38, 66);
          ctx.lineTo(x, 40);
          ctx.lineTo(x + 38, 66);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#e6d7a4';
          ctx.fillRect(x - 16, 70, 10, 12);
          ctx.fillRect(x + 6, 70, 10, 12);
        }
        if (!gateFight) {
          ctx.save();
          ctx.translate(x, 112);
          ctx.rotate(Math.atan2(tower.aimY - 112, tower.aimX - tower.x));
          ctx.fillStyle = '#584b36';
          ctx.fillRect(-8, -7, 20, 14);
          ctx.restore();
        }
      }
      if(yardPassage && !boltsOnly)continue;
      for (bolt = 0; bolt < tower.bolts.length; bolt++) {
        var shot = tower.bolts[bolt];
        var fade = clamp(shot.life / (gateFight ? .26 : .16), 0, 1);
        ctx.save();
        if (gateFight && imageReady(muzzleImg)) {
          drawTowerBurst(shot, fade);
        } else {
          ctx.globalAlpha = fade;
          ctx.strokeStyle = '#fff1b0';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(shot.x - cam, shot.y);
          ctx.lineTo(shot.tx - cam, shot.ty);
          ctx.stroke();
        }
        ctx.globalAlpha = fade;
        if (!reduceMotion() && imageReady(impactDustImg)) {
          var spread = 20 + (1 - fade) * 46;
          var height = spread * impactDustImg.naturalHeight / impactDustImg.naturalWidth;
          ctx.drawImage(impactDustImg, shot.tx - cam - spread / 2, shot.ty + 5 - height, spread, height);
        } else if (!reduceMotion()) {
          ctx.fillStyle = '#d2c4b0';
          for (var mote = -2; mote <= 2; mote++) {
            ctx.beginPath();
            ctx.ellipse(shot.tx - cam + mote * (2 + (1 - fade) * 9),
              shot.ty - (1 - fade) * (8 + Math.abs(mote) * 3), 3, 2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  function drawYard() {
    var fence = cellPassage ? .51 : FR.yardHorizon || .39;
    var drawH;
    var drawW;
    var originY;
    var i;
    var x;
    var start;
    ctx.fillStyle = '#10243c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!imageReady(yardImg)) return;
    drawH = (VIEW_H - BAND_TOP) / (1 - fence);
    drawW = drawH * (yardImg.naturalWidth / yardImg.naturalHeight);
    originY = BAND_TOP - fence * drawH;
    var offset = 0;
    start = Math.floor((cam - offset) / drawW) - 1;
    for (i = start; i < start + 5; i++) {
      x = Math.round(offset + i * drawW - cam);
      if (i % 2) {
        ctx.save();
        ctx.translate(x + drawW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(yardImg, 0, originY, drawW + 1, drawH);
        ctx.restore();
      } else ctx.drawImage(yardImg, x, originY, drawW + 1, drawH);
    }
  }

  function campGlow(x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    var light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, 'transparent');
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function rearWall(image, alpha) {
    if (!imageReady(image) || alpha <= 0) return;
    var width = 985;
    var height = 242;
    if (!rearWalls.has(image)) {
      var layer = document.createElement('canvas');
      layer.width = width; layer.height = height;
      var paint = layer.getContext('2d');
      paint.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight * .64, 0, 0, width, height);
      var fade = paint.createLinearGradient(0, height * .62, 0, height);
      fade.addColorStop(0, '#fff');fade.addColorStop(1, 'transparent');
      paint.globalCompositeOperation = 'destination-in';
      paint.fillStyle = fade;paint.fillRect(0, 0, width, height);
      rearWalls.set(image, layer);
    }
    var first = Math.floor(cam / width);
    ctx.save();
    ctx.globalAlpha = alpha;
    for (var tile = first; tile <= first + 2; tile++) {
      ctx.drawImage(rearWalls.get(image), tile * width - cam, -20, width + 1, height);
    }
    ctx.restore();
  }

  function drawCampScenery() {
    var progress = clamp((cam + VIEW_W / 2 - START_X) / WALK, 0, 1);
    var time = reduceMotion() ? 0 : visualTime;
    if (cellPassage) {
      var exit = EXIT_X - cam;
      if (exit > -95 && exit < VIEW_W + 95) {
        campGlow(exit, EXIT_Y - 202, 101, 64, keyTaken ? 'rgba(242,185,112,.59)' : 'rgba(139,156,168,.26)');
      }
      var key = cellKey.x - cam;
      if (key > -85 && key < VIEW_W + 85) {
        campGlow(key, BAND_TOP + 24, 112, 82, 'rgba(191,159,111,.28)');
        if(!blockMap.desk(key,cellKey.y))drawCampSetting(2,key,cellKey.y+8,115,68);
      }
      return;
    }
    if (gateFight) {
      const rearX = START_X + WALK * .48 - cam;
      if (rearX >= -270 && rearX <= VIEW_W + 270 && imageReady(crateImg)) {
        for (let stack = -1; stack <= 1; stack++) {
          ctx.drawImage(crateImg, rearX + stack * 57, BAND_TOP + 76 - Math.abs(stack) * 8, 70, 55);
        }
      }
      arrivalLamps.forEach(function (lamp) {
        if (!lamp) return;
        var age = visualTime - lamp.at;
        if (age < 0 || age > 2.4) return;
        var x = lamp.x - cam;
        campGlow(x, 97, 138, 85, 'rgba(238,194,119,' + (1 - age / 2.4) * .44 + ')');
      });
      towers.forEach(function (tower) {
        var x = tower.x - cam;
        if (x >= -130 && x <= VIEW_W + 130) campGlow(x, 102, 130, 69, 'rgba(211,174,114,.18)');
      });
      return;
    }
    rearWall(holdingBay, .89 * clamp((.32 - progress) * 5, 0, 1));
    const gateBlend=imageReady(exitBayImg)?clamp((VIEW_W+650-(GATE_X-cam))/520,0,1):0;
    rearWall(escapeYard, .86 * (1-gateBlend) * clamp((progress - .52) * 4, 0, 1));
    drawGate();
    drawTowers();
    if (!reduceMotion()) {
      ctx.fillStyle = 'rgba(225,235,243,.31)';
      for (var flake = 0; flake < 32; flake++) {
        var x = ((flake * 101 - cam * .28 + time * 29) % VIEW_W + VIEW_W) % VIEW_W;
        var y = 26 + (flake * 43 + time * 12) % 133;
        ctx.fillRect(x, y, 2, 1.5);
      }
    }
    var road = GATE_X - cam;
    if (road < VIEW_W + 220) {
      var light = allClear() ? .52 : .20;
      campGlow(road - 71, 119, 82, 46, 'rgba(240,197,122,' + light + ')');
      campGlow(road + 59, 110, 76, 43, 'rgba(240,197,122,' + light + ')');
    }
  }

  // Points in each painted cell, including the idle and walking poses.
  const weaponTips={
    club:[[51,58],[53,58],[49,55],[46,6],[75,14],[92,28],[81,61]],
    chain:[[38,70],[34,72],[31,69],[18,27],[13,14],null,[82,47]],
    knuckles:[[63,24],[63,27],[64,31],[64,54],[69,24],[83,26],[68,24]]
  };
  function drawSheet(kind, anim, frame, x, y, face, height, alpha) {
    var pack = FR[kind];
    var spec = pack[anim];
    var img = spec.img;
    var s;
    var i;
    if (!imageReady(img)) return;
    var frameW = spec.rows ? img.naturalWidth / spec.columns : pack.w;
    var frameH = spec.rows ? img.naturalHeight / spec.rows : pack.h;
    var anchorX = spec.rows ? frameW * spec.anchorX : pack.ax;
    var anchorY = spec.rows ? frameH * spec.anchorY : pack.ay;
    s = height / frameH;
    i = frame;
    if (i < 0) i = 0;
    if (i >= spec.n) i = spec.n - 1;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(x, y);
    if (face < 0) ctx.scale(-1, 1);
    var sourceFrame = spec.frames ? spec.frames[i] : i + (spec.start || 0);
    var columns = spec.columns || spec.n;
    ctx.drawImage(
      img,
      (sourceFrame % columns) * frameW, Math.floor(sourceFrame / columns) * frameH, frameW, frameH,
      -anchorX * s,
      -anchorY * s,
      frameW * s,
      frameH * s
    );
    if(kind==='santa' && santa.weapon?.stained && anim.startsWith(santa.weapon.kind)){
      const tip=weaponTips[santa.weapon.kind][sourceFrame];
      if(tip)Aftermath.wound(ctx,(tip[0]*.01*frameW-anchorX)*s,(tip[1]*.01*frameH-anchorY)*s,height*.082);
    }
    ctx.restore();
  }

  function drawBrawlPose(image, columns, rows, frame, x, y, face, height, alpha, stillAllowed) {
    if (!imageReady(image) || (reduceMotion() && !stillAllowed)) return false;
    var sourceW = image.naturalWidth / columns;
    var sourceH = image.naturalHeight / rows;
    var width = height * sourceW / sourceH;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face, 1);
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, frame % columns * sourceW, Math.floor(frame / columns) * sourceH,
      sourceW, sourceH, -width / 2, -height * .98, width, height);
    ctx.restore();
    return true;
  }

  function drawGuardBrawl(e, height) {
    if(yardPassage && KIND[e.kind].boss)return false;
    if (e.state === 'block') {
      var recoil = !reduceMotion() && e.animT >= .09 && e.animT < .18 ? 5 : 0;
      return drawBrawlPose(guardBlockImg, 5, 2, guardBlockColumn[e.kind] + recoil,
        e.x - cam, e.y, -e.face, height, e.alpha, true);
    }
    var row = guardBrawlRows[e.kind];
    if (row === undefined) return false;
    var pose = guardPose(e);
    if (pose < 0) return false;
    return drawBrawlPose(guardBrawlImg, 3, 3, row * 3 + pose, e.x - cam, e.y, e.face, height, e.alpha);
  }

  function guardPose(e) {
    if (e.state === 'wind') return 0;
    if (e.state === 'hurt') return 2;
    if (e.state !== 'swing') return -1;
    var contact = hitAt(e.kind, e.anim);
    return e.t < contact ? 0 : e.t < contact + .09 ? 1 : 2;
  }

  // Leading glove positions in sprite heights, measured from the feet.
  var walkGrips = [[.18,.66],[.18,.54],[.17,.56],[.19,.68],[.19,.55],[.16,.54]];
  var brawlGrips = [[.22,.75],[.42,.76],[.1,.73]];
  function drawGuardWeapon(e, h, anim, frame, brawl, lean) {
    var weapon = e.loot?.weapon;
    if (!weapon || !imageReady(weaponArt[weapon])) return;
    var pose = guardPose(e);
    var grip;
    if (brawl) grip = e.state === 'block' ? [.15,.78] : brawlGrips[pose];
    else if (anim === 'walk') grip = walkGrips[frame];
    else if ((anim === 'punch' || anim === 'upper') && frame >= 2) grip = [.40,.79];
    else if (anim === 'hit' && !KIND[e.kind].boss) grip = [.07,.68];
    else grip = e.kind === 'warden' ? [.17,.74] : [.11,.74];

    ctx.save();
    ctx.translate(e.x - cam, e.y);
    ctx.scale(e.face * h, h);
    var lift = brawl && e.kind === 'heavy' && pose === 1 ? .04 : 0;
    ctx.translate(grip[0] - (brawl ? 0 : lean / h), -grip[1] - lift);
    ctx.globalAlpha = e.alpha;
    var art = weaponArt[weapon];
    if (weapon === 'knuckles') {
      ctx.rotate(pose === 1 ? .18 : -.32);
      ctx.drawImage(art, -.07, -.057, .16, .11);
    } else if (weapon === 'club') {
      var angle = pose === 1 ? 1.62 : pose === 0 ? .12 : .72;
      if (e.state === 'swing' && !reduceMotion()) {
        var age = e.t - hitAt(e.kind, e.anim);
        angle = .12 + 1.5 * clamp(1 + age / .09, 0, 1) - .9 * clamp((age - .05) / .12, 0, 1);
      }
      ctx.rotate(angle);
      ctx.drawImage(art, -.05, -.31, .10, .40);
    } else if (e.state === 'swing' && imageReady(chainReachArt)) {
      var delta = e.t - hitAt(e.kind, e.anim);
      var extension = reduceMotion() ? (pose === 1 ? 1 : 0) : clamp(1 - Math.abs(delta) / .14, 0, 1);
      ctx.rotate(1.45 - extension * 1.36);
      ctx.drawImage(chainReachArt, -.03, -.043, .24 + .17 * extension, .086);
    } else {
      ctx.drawImage(art, -.08, -.04, .19, .21);
    }
    ctx.restore();
  }

  function drawSantaBrawl(height, alpha) {
    if (santa.anim === 'dropkick') {
      const img = FR.santa.dropkick.img;
      if (!imageReady(img)) {
        drawSheet('santa', 'upper', 1, santa.x-cam, santa.y, santa.face, height, alpha);
        return true;
      }
      const frame = clipFrame('santa','dropkick',santa.animT);
      const size = height * 1.18;
      const lift = reduceMotion() ? 0 : Math.sin(Math.PI * clamp((santa.animT-.06)/.30,0,1))*.26;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(santa.x-cam,santa.y-height*lift);
      ctx.scale(santa.face,1);
      ctx.drawImage(img,frame%2*img.width/2,Math.floor(frame/2)*img.height/2,img.width/2,img.height/2,
        -size*[.45,.38,.23,.42][frame],-size*[.87,.71,.69,.82][frame],size,size);
      ctx.restore();
      return true;
    }
    var frame = santaContactFrames[santa.atk];
    if (frame === undefined || !santa.hitDone) return false;
    var contactAge = santa.atkT - hitAt('santa', santa.atk);
    if(contactAge>=.09 || !drawBrawlPose(santaContactImg,2,2,frame,santa.x-cam,santa.y,santa.face,height,alpha))return false;
    if(frame>=2 && santa.weapon?.stained){
      Aftermath.wound(ctx,santa.x-cam+santa.face*height*(frame===2?.43:.264),
        santa.y-height*(frame===2?.665:.69),height*.085);
    }
    return true;
  }

  function shadow(x, y, width, far) {
    Winter.contact(ctx,x+width*.12,y+3,width*1.45,far?9:15,far ? .52 : .69);
    Winter.contact(ctx,x,y,width*.92,far?4:6,.52);
  }

  function drawCampSetting(frame, x, bottom, width, height) {
    if (!imageReady(campSettingsImg)) return false;
    var sw = campSettingsImg.naturalWidth / 2;
    var sh = campSettingsImg.naturalHeight / 2;
    ctx.drawImage(campSettingsImg, frame % 2 * sw, Math.floor(frame / 2) * sh, sw, sh,
      x - width / 2, bottom - height, width, height);
    return true;
  }

  function drawExitBay() {
    var x = EXIT_X - cam;
    if (!imageReady(exitBayImg)) return false;
    var width = Math.round(VIEW_W * (yardPassage ? 2.08 : 1.52));
    if (x < -width / 2 || x > VIEW_W + width / 2) return true;
    if (!exitBay) {
      exitBay = document.createElement('canvas');
      exitBay.width = width;
      exitBay.height = VIEW_H;
      var paint = exitBay.getContext('2d');
      var threshold = cellPassage ? EXIT_Y : BAND_TOP + (yardPassage ? 83 : 144);
      var split = Math.round(exitBayImg.naturalHeight * (cellPassage ? .54 : .77));
      var sw = exitBayImg.naturalWidth;
      const top=yardPassage?Math.round(exitBayImg.naturalHeight*.31):0;
      paint.drawImage(exitBayImg, 0, top, sw, split-top, 0, 0, width, threshold);
      paint.drawImage(exitBayImg, 0, split, sw, exitBayImg.naturalHeight - split,
        0, threshold, width, VIEW_H - threshold);
      var blend = paint.createLinearGradient(0, 0, width, 0);
      blend.addColorStop(0, 'transparent');
      blend.addColorStop(yardPassage ? .095 : .29, '#fff');
      blend.addColorStop(yardPassage ? .905 : .71, '#fff');
      blend.addColorStop(1, 'transparent');
      paint.globalCompositeOperation = 'destination-in';
      paint.fillStyle = blend;
      paint.fillRect(0, 0, width, VIEW_H);
    }
    ctx.drawImage(exitBay, x - width / 2, 0);
    return true;
  }

  function drawGate() {
    if (cellPassage) {
      var doorX = EXIT_X - cam;
      var label = exitLabel();
      var builtIn = drawExitBay();
      if (!builtIn && !drawCampSetting(0, doorX, EXIT_Y + 3, 298, 168) && imageReady(gateImg)) {
        ctx.drawImage(gateImg, doorX - 66, EXIT_Y - 165, 132, 168);
      }
      if (keyTaken) {
        var open = reduceMotion() ? 1 : clamp((visualTime - keyTurnAt) / .6, 0, 1);
        var doorwayWidth = 82;
        var doorwayLeft = doorX - 36;
        if (!builtIn && imageReady(backRooms)) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(doorwayLeft + doorwayWidth * (1 - open), EXIT_Y - 126, doorwayWidth * open, 104);
          ctx.clip();
          ctx.drawImage(backRooms, backRooms.naturalWidth * .43, backRooms.naturalHeight * .12,
            backRooms.naturalWidth * .2, backRooms.naturalHeight * .56, doorwayLeft, EXIT_Y - 126, doorwayWidth, 104);
          ctx.restore();
        }
        campGlow(doorX, EXIT_Y - 40, 53, 63, 'rgba(239,169,96,' + open * .34 + ')');
      }
      if (builtIn && !keyTaken) {
        ctx.save();
        ctx.strokeStyle = 'rgba(22,20,16,.87)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(doorX - 31, EXIT_Y - 56);
        ctx.lineTo(doorX + 31, EXIT_Y - 56);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.font = 'bold 24px system-ui';
      ctx.textAlign = 'center';
      var width = ctx.measureText(label).width + 20;
      ctx.fillStyle = '#111b25';
      ctx.fillRect(doorX - width / 2, EXIT_Y - 156, width, 36);
      ctx.fillStyle = keyTaken ? '#c9ffc8' : '#ffe4a3';
      ctx.fillText(label, doorX, EXIT_Y - 130);
      if (!keyTaken) {
        ctx.fillStyle = '#ffe4a3';
        ctx.fillText(waveClear(waves[waves.length - 1]) ? 'Building key' : 'Defeat the Key Warden', cellKey.x - cam, cellKey.y - 132);
        if (imageReady(keyImg)) {
          const ready=waveClear(waves[waves.length-1]);
          const px=cellKey.x-cam+27,py=cellKey.y-48;
          ctx.fillStyle='#291b14';
          ctx.fillRect(px-45,py-17,90,28);
          if (ready) campGlow(px,py,75,49,'rgba(255,198,65,.65)');
          ctx.drawImage(keyImg,px-42,py-26,84,46);
        }
      }
      ctx.restore();
      return;
    }
    if(yardPassage && drawExitBay())return;
    if (gateFight && (drawExitBay() || drawCampSetting(1, GATE_X - cam, BAND_BOT + 8, 404, 192))) {
      return;
    }
    if (!imageReady(gateImg)) return;
    var gh = VIEW_H * 0.58;
    var gw = gh * (gateImg.naturalWidth / gateImg.naturalHeight);
    ctx.drawImage(gateImg, GATE_X - cam - gw * 0.5, BAND_BOT - gh + 8, gw, gh);
  }

  function drawPickup(p) {
    var bob = reduceMotion() ? 0 : Math.sin(visualTime * 3 + p.x) * 3;
    var s = 46;
    var gh;
    var art = p.weapon ? weaponArt[p.weapon] : p.stamina ? cookieImg : heartImg;
    if (!imageReady(art)) return;
    if (p.weapon) {
      gh = p.weapon === 'club' ? 66 : p.weapon === 'chain' ? 48 : 39;
      s = gh * art.naturalWidth / art.naturalHeight;
      ctx.save();
      ctx.translate(p.x - cam, p.y - 27 + bob);
      ctx.rotate(p.weapon === 'club' ? 0.54 : 0.18);
      ctx.shadowColor = '#ffd078';
      ctx.shadowBlur = 10;
      ctx.drawImage(art, -s / 2, -gh / 2, s, gh);
      ctx.restore();
      return;
    }
    gh = s * (art.naturalHeight / art.naturalWidth);
    ctx.drawImage(art, p.x - cam - s * 0.5, p.y - gh + bob, s, gh);
  }

  function drawDots(e, height) {
    var i;
    var x0 = e.x - cam - (e.hp - 1) * 6;
    if (e.hp <= 0 || e.state === 'out' || e.state === 'gone') return;
    for (i = 0; i < e.hp; i++) {
      ctx.fillStyle = '#f3d7a2';
      ctx.beginPath();
      ctx.arc(x0 + i * 12, e.y - height - 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSnow() {
    var f;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (n = 0; n < flakes.length; n++) {
      f = flakes[n];
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCrate(crate) {
    var x = crate.x - cam;
    var bottom = crate.y + 24;
    if(crate.broken){
      const t=reduceMotion()?1:Math.min(1,(visualTime-crate.hit)*2);
      ctx.save();
      for(let i=0;i<10;i++){
        ctx.save();ctx.translate(x+(i-5)*17*t,bottom-i%3*7-Math.sin(t*Math.PI)*(28+i*6));
        ctx.rotate(i*t*2);
        if(imageReady(crateImg))ctx.drawImage(crateImg,crateImg.width*.2,crateImg.height*(.2+.05*i),crateImg.width*.5,crateImg.height*.12,-18,-5,36,10);
        ctx.restore();
      }
      ctx.restore();return;
    }
    if(crate.dents)x+=Math.sin(visualTime*40)*Math.max(0,1-(visualTime-crate.hit)*5)*7;
    shadow(x, bottom, 56, false);
    if (crate.type !== 'crate' && imageReady(crateImg)) {
      ctx.save();
      ctx.translate(x,bottom);
      const wood=(x,y,w,h)=>ctx.drawImage(crateImg,crateImg.naturalWidth*.18,crateImg.naturalHeight*.28,
        crateImg.naturalWidth*.63,crateImg.naturalHeight*.46,x,y,w,h);
      if(crate.type==='fence'){
        for(const side of [-56,41]){
          if(Winter.prop(ctx,'plank',side,-108,17,108))continue;
          wood(side,-104,16,103);
          ctx.fillStyle='#eaf5fc';ctx.fillRect(side-1,-107,18,5);
        }
        for(const y of [-85,-43]){
          wood(-75,y,150,19);
          ctx.fillStyle='#e3ecf8';ctx.fillRect(-75,y-2,150,4);
          ctx.fillStyle='#261919';
          for(const x of [-49,49]){ctx.beginPath();ctx.arc(x,y+10,3,0,7);ctx.fill();}
        }
      }else{
        if(Winter.prop(ctx,'barrel',-48,-116,96,118)){ctx.restore();return;}
        const light=ctx.createLinearGradient(-48,0,48,0);
        light.addColorStop(0,'#190d07dc');light.addColorStop(.36,'#ffcc781c');light.addColorStop(1,'#0a0504d9');
        ctx.beginPath();ctx.moveTo(-43,-101);ctx.bezierCurveTo(-53,-67,-53,-38,-43,-8);
        ctx.ellipse(0,-8,43,9,0,Math.PI,0,true);
        ctx.bezierCurveTo(53,-38,53,-67,43,-101);ctx.closePath();ctx.clip();
        for(let x=-50;x<50;x+=10)wood(x,-103,10,106);
        for(let y of [-94,-58,-24]){
          ctx.fillStyle='#435060';ctx.fillRect(-52,y,104,10);
          ctx.fillStyle='#cdd8e2';ctx.fillRect(-52,y,104,2);
        }
        ctx.fillStyle=light;ctx.fillRect(-52,-103,104,108);
        ctx.restore();ctx.save();ctx.translate(x,bottom);
        ctx.beginPath();ctx.ellipse(0,-100,44,9,0,0,7);
        ctx.fillStyle='#533726';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#aebacd';ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (cellPassage) {
      var scale = depthMul(crate.y);
      ctx.save();
      ctx.filter = 'brightness(.78) sepia(.14)';
      var embedded = drawCampSetting(Math.floor(crate.x / 420) % 2 + 2, x, bottom + 4, 150 * scale, 93 * scale);
      ctx.restore();
      if (embedded) return;
    }
    if (imageReady(crateImg)) {
      var w = 136;
      var h = w * crateImg.naturalHeight / crateImg.naturalWidth;
      ctx.drawImage(crateImg, x - w / 2, bottom - h, w, h);
    } else {
      ctx.fillStyle = '#725442';
      ctx.fillRect(x - 62, bottom - 92, 124, 92);
    }
  }

  function render() {
    var mag = reduceMotion() ? 0 : shake;
    var list = [];
    var i;
    var e;
    var h;
    var far;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.setTransform(
      dpr * view.s, 0, 0, dpr * view.s,
      dpr * (view.ox + Math.sin(visualTime * 40) * mag),
      dpr * view.oy
    );
    drawYard();
    blockMap?.backdrop(cam,reduceMotion()?0:visualTime,campGlow);
    blockMap?.rear(cam,reduceMotion()?0:visualTime,campGlow,state==='play');
    if(!yardPassage)drawGate();
    drawCampScenery();
    if(cellPassage){
      for(let x=320-cam%617;x<VIEW_W+170;x+=617)
        Front.shaft(ctx,x,15,-124,370,129,visualTime,true);
    }else{
      Front.drift(ctx,0,VIEW_W,BAND_TOP+102,276,visualTime,cam*.32,.24);
      Front.drift(ctx,2,VIEW_W,BAND_TOP+162,94,visualTime,cam*.8,.48);
    }
    if(state==='play')Front.radio(8,played);
    if(gateBreach && !yardPassage){
      const a=played-gateBreach.t,x=gateBreach.side>0?VIEW_W-167:167;
      if(a<3){
        ctx.save();ctx.globalAlpha=Math.min(1,3-a);
        const sweep=reduceMotion()?0:Math.sin(a*3)*136;
        const bottom=BAND_TOP+BAND_H*.58;
        const open=reduceMotion()?1:Math.min(1,a*1.35);
        for(const side of [-1,1]){
          const lamp=x+side*93;
          ctx.fillStyle='#fff7cd35';ctx.beginPath();ctx.moveTo(lamp,bottom-257);
          ctx.lineTo(x+sweep+side*52-74,bottom+35);
          ctx.lineTo(x+sweep+side*52+74,bottom+35);ctx.fill();
          if(imageReady(gateImg)){
            const half=gateImg.naturalWidth/2;
            ctx.save();ctx.translate(x+side*open*137,bottom);
            ctx.rotate(side*open*.16);
            ctx.drawImage(gateImg,side<0?0:half,0,half,gateImg.naturalHeight,side<0?-163:0,-219,163,219);
            ctx.restore();
          }
          Front.light(ctx,lamp,bottom-257,53,.9,'255,247,205');
        }
        Front.light(ctx,x,BAND_TOP,354,.78,'225,240,255');
        Front.fragments(ctx,x,BAND_TOP,172,a);
        for(let i=0;i<7;i++){
          Winter.effect(ctx,0,3,x+Math.sin(i*3)*80*a,bottom-12-i*18-a*23,107+a*21);
        }
        ctx.restore();
      }
    }
    if(!cellPassage){
      yardLife();
      for(const c of obstacles)if(c.type==='barrel'&&!c.broken)drawLorry(c.x+112,c.y,1,1);
    }
    for (const m of kickMarks) {
      const age = played-m.t;
      if (m.x<cam-220 || m.x>cam+VIEW_W+220) continue;
      Aftermath.stain(ctx,m.x-cam,m.y,44,age);
      Aftermath.spray(ctx,m.x-cam,m.y-100,m.dir,age,1.45,false,-.18);
      Aftermath.spray(ctx,m.x-cam,m.y-85,-m.dir,age,.85,true);
    }
    for(const m of fallenGuards){
      if(Math.abs(m.x-cam-VIEW_W/2)>VIEW_W/2+160)continue;
      Aftermath.stain(ctx,m.x-cam,m.y,54,played-m.t);
      if(played-m.t>.34)Aftermath.prop(ctx,1,m.x-cam,m.y,108);
    }
    drawSnowSteps();
    for(const f of bloodTrail)Aftermath.footprint(ctx,f.x-cam,f.y,0,1,f.side);
    drawSearchlights();
    if(blockMap) for(const prop of blockMap.props){
      if(prop.x>cam-130 && prop.x<cam+VIEW_W+130)list.push({y:prop.y,prop});
    }
    obstacles.forEach(function (crate) {
      if (Math.abs(crate.x - cam - VIEW_W / 2) < VIEW_W / 2 + 80) {
        list.push({ y: crate.y + 24, crate: crate });
      }
    });
    if (picks) {
      for (i = 0; i < picks.length; i++) {
        if (!picks[i].got) list.push({ y: picks[i].y, pick: picks[i] });
      }
    }
    if (foes) {
      for (i = 0; i < foes.length; i++) {
        e = foes[i];
        if (e.state === 'gone' || e.alpha <= 0) continue;
        list.push({ y: e.y, foe: e });
      }
    }
    for(const ally of allies){
      // Keep Santa visible when a helper reaches across his lane.
      const close=Math.abs(ally.x-santa.x)<118 && Math.abs(ally.y-santa.y)<68;
      const depth=ally.attack>=0 && Math.abs(ally.target.y-ally.y)<58
        ? Math.max(ally.y,ally.target.y+1) : ally.y;
      list.push({y:close?Math.min(depth,santa.y-1):depth,ally});
    }
    if (santa) list.push({ y: santa.y, hero: true });
    list.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < list.length; i++) {
      if(list[i].ally){drawAlly(list[i].ally);continue;}
      if (list[i].prop) {
        const prop=list[i].prop;
        blockMap.draw(prop,prop.x-cam,santa,foes,shadow,campGlow,reduceMotion()?0:visualTime);
        continue;
      }
      if (list[i].crate) {
        drawCrate(list[i].crate);
        continue;
      }
      if (list[i].pick) {
        drawPickup(list[i].pick);
        continue;
      }
      if (list[i].foe) {
        e = list[i].foe;
        h = SANTA_H * KIND[e.kind].h * depthMul(e.y);
        ctx.save();
        if(e.knock&&!reduceMotion()){
          const age=played-e.knock.t,t=knockProgress(e.knock,age);
          ctx.translate((e.knock.from-e.knock.to)*(1-t)*(1-t),-Math.sin(t*Math.PI)*(e.knock.uppercut ? 48 : 24));
          if(e.knock.impact){
            Front.fragments(ctx,e.x-cam,e.y-h*.45,70,age-.16);
            Aftermath.spray(ctx,e.x-cam,e.y-h*.65,-e.hitDir,age-.16,.72);
          }
        }
        far = e.y < BAND_TOP + BAND_H * 0.45;
        shadow(e.x - cam, e.y, h * 0.22, far);
        if(yardPassage && KIND[e.kind].boss && e.state==='out' && !e.flight && !reduceMotion()){
          const fall=clamp(e.t/.34,0,1);
          ctx.translate(e.x-cam,e.y);
          ctx.rotate((e.hitDir || -e.face)*1.48*fall*fall);
          ctx.translate(cam-e.x,-e.y);
        }
        if (e.flight && !reduceMotion()) {
          const arc = Math.sin(Math.PI*e.flight.age/.4);
          ctx.translate(e.x-cam,e.y-h*.5-arc*80);
          ctx.rotate(e.flight.dir*arc*1.24);
          ctx.translate(cam-e.x,h*.5-e.y);
        }
        // Recoil around the planted foot without changing the boss's costume or hitbox.
        const blocked=yardPassage && KIND[e.kind].boss && e.state==='block';
        const reaction=blocked?e.animT:played-e.assistHit;
        if((blocked || e.state==='go') && reaction<.34 && !reduceMotion()){
          const weight=Math.sin(Math.PI*Math.sqrt(reaction/.34));
          ctx.translate(e.x-cam,e.y);
          ctx.rotate(-e.face*weight*.13);
          ctx.translate(cam-e.x,-e.y);
        }
        var foeAnim = e.anim;
        if (foeAnim === 'walk' && !imageReady(FR[e.kind].walk.img)) foeAnim = 'idle';
        var foeFrame = foeAnim === 'walk' && reduceMotion() ? 0 : clipFrame(e.kind, foeAnim, e.animT);
        var windLean = e.state === 'wind' && !reduceMotion() ? Math.min(8, e.t * 24) : 0;
        var brawl = drawGuardBrawl(e, h);
        if (!brawl) {
          drawSheet(e.kind, foeAnim, foeFrame, e.x - cam - e.face * windLean, e.y, e.face, h, e.alpha);
        }
        drawGuardWeapon(e, h, foeAnim, foeFrame, brawl, windLean);
        if (!yardPassage && KIND[e.kind].boss && e.state !== 'gone' && e.state !== 'out') {
          ctx.fillStyle = '#291a1a'; ctx.fillRect(e.x - cam - 60, e.y - h - 22, 120, 10);
          ctx.fillStyle = '#ef5247'; ctx.fillRect(e.x - cam - 60, e.y - h - 22, 120 * Math.max(0, e.hp) / KIND[e.kind].hp, 10);
          ctx.fillStyle = '#fff4d9'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(KIND[e.kind].boss + ' ' + Math.max(0, e.hp) + '/' + KIND[e.kind].hp, e.x - cam, e.y - h - 28);
        }
        if(e.rushing>.55){
          ctx.fillStyle='#e2332855';ctx.fillRect(e.x-cam,e.y-10,e.line*320,18);
          ctx.fillStyle='#ffe499';ctx.font='bold 18px system-ui';ctx.fillText('CHARGE',e.x-cam-30,e.y-h-14);
        }
        if(e.hp<KIND[e.kind].hp && e.hp>0){
          const loss=1-e.hp/KIND[e.kind].hp;
          Aftermath.wound(ctx,e.x-cam+e.face*h*.04,e.y-h*.84,h*.14,loss);
          if(loss>=.5)Aftermath.wound(ctx,e.x-cam,e.y-h*.6,h*.24,loss);
        }
        if (e.kickImpact!=null) {
          Aftermath.wound(ctx,e.x-cam,e.y-h*.66,h*.32);
          Aftermath.wound(ctx,e.x-cam,e.y-h*.82,h*.16);
          if (e.flight) Aftermath.spray(ctx,e.x-cam,e.y-h*.65,-e.flight.dir,e.flight.age,1.1);
        }
        if(e.struckAt!=null)Aftermath.spray(ctx,e.x-cam,e.y-h*(e.assistHeight||.78),e.hitDir,played-e.struckAt,.55);
        if(!yardPassage || !KIND[e.kind].boss)drawDots(e, h);
        ctx.restore();
        continue;
      }
      h = SANTA_H * depthMul(santa.y);
      shadow(santa.x - cam, santa.y, h * 0.2, false);
      var anim = santa.anim;
      if (santa.weapon && anim === 'idle') anim = santa.weapon.kind + 'Idle';
      if (santa.weapon && anim === 'walk') anim = santa.weapon.kind + 'Walk';
      if (anim !== 'dropkick' && !imageReady(FR.santa[anim].img)) {
        anim = WEAPON[santa.anim] ? 'punch' : santa.anim;
      }
      var santaAlpha = santa.iframe > 0 && !(yardPassage && gateBreach && played-gateBreach.t<1.2) && !reduceMotion() && Math.floor(visualTime * 16) % 2 ? .45 : 1;
      if (!drawSantaBrawl(h, santaAlpha)) {
        var hurtLean = anim === 'hit' && !reduceMotion() ? santa.stun / .2 * 8 : 0;
        var pose = clipFrame('santa', anim, santa.animT);
        ctx.save();
        if(cellPassage&&anim==='idle'){
          const slump=reduceMotion()?.04:.065+.024*Math.cos(played*4);
          ctx.translate(santa.x-cam,santa.y);ctx.transform(1,0,-santa.face*slump,1-slump,0,0);
          ctx.translate(cam-santa.x,-santa.y);
        }
        drawSheet('santa', anim, pose,
          santa.x - cam - santa.face * hurtLean, santa.y, santa.face, h, santaAlpha);
        if(cellPassage && (anim==='idle'||anim==='walk')){
          ctx.translate(santa.x-cam,santa.y);ctx.scale(santa.face*h,h);
          ctx.strokeStyle='#322925';ctx.lineWidth=.039;
          ctx.beginPath();ctx.moveTo(-.132,-.45);ctx.lineTo(-.037,-.48);ctx.stroke();
          ctx.strokeStyle='#b2aba1';ctx.lineWidth=.009;ctx.stroke();
          for(let j=0;j<4;j++){
            const swing=reduceMotion()?0:Math.sin(played*6)*.014*j;
            ctx.beginPath();ctx.ellipse(-.104+swing,-.432+j*.035,.013,.024,0,0,7);
            ctx.strokeStyle='#221c18';ctx.lineWidth=.017;ctx.stroke();
            ctx.strokeStyle='#b8b6af';ctx.lineWidth=.006;ctx.stroke();
          }
        }
        ctx.restore();
        if (anim === 'chain' && pose === CLIP.santa.chain.hit && imageReady(chainReachArt)) {
          // The painted extension starts at the glove and ends at the world-space reach.
          var chainStart = h * 148 / 420;
          ctx.save();
          ctx.globalAlpha = santaAlpha;
          ctx.translate(santa.x - cam, santa.y);
          ctx.scale(santa.face, 1);
          ctx.drawImage(chainReachArt, chainStart, -h * .715, CLIP.santa.chain.reach - chainStart, h * 36 / 420);
          if(santa.weapon?.stained)Aftermath.wound(ctx,CLIP.santa.chain.reach-12,-h*.67,h*.08);
          ctx.restore();
        }
      }
    }
    if(santa){
      if(cellPassage){
        Front.prop(ctx,15,START_X-cam+65,BAND_TOP+BAND_H*.62+16,50);
        Aftermath.wound(ctx,santa.x-cam+santa.face*9,santa.y-SANTA_H*.74,11);
        Aftermath.wound(ctx,santa.x-cam,santa.y-SANTA_H*.49,19);
        Winter.vapor(ctx,santa.x-cam+12,santa.y-SANTA_H*.76,played*2,1.1,santa.face);
      }
      if(santa.struckAt!=null)Aftermath.spray(ctx,santa.x-cam,santa.y-SANTA_H*.7,santa.hitDir,played-santa.struckAt,.56);

    }
    airborne();
    if (!cellPassage && !reduceMotion()){
      drawSnow();Winter.weather(ctx,VIEW_W,VIEW_H,visualTime);
      if(santa)Winter.vapor(ctx,santa.x-cam+santa.face*19,santa.y-SANTA_H*.79,visualTime,.8,santa.face);
    }
    drawTowers(yardPassage);
    if (state === 'play' && santa.areaWarning > 0 && bossHealth.hidden) drawSantaNotice('Clear the area to move on');
    else if (santa.staminaWarning > 0) drawSantaNotice(santa.warningText);
  }

  function drawSantaNotice(text) {
    ctx.save();
    ctx.font = '800 28px system-ui';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var width = ctx.measureText(text).width;
    var santaX = santa.x - cam;
    var x = santaX + 62;
    if (x + width > VIEW_W - 16) x = santaX - width - 62;
    var y = santa.y - SANTA_H * depthMul(santa.y) * 0.62;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#161d29';
    ctx.fillStyle = '#ffe3a6';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    view.s = Math.min(cssW / VIEW_W, cssH / VIEW_H);
    if (view.s < 0.01) view.s = 0.01;
    view.ox = (cssW - VIEW_W * view.s) / 2;
    view.oy = (cssH - VIEW_H * view.s) / 2;
  }

  function drift(dt) {
    var f;
    if (reduceMotion() || state === 'pause') return;
    for (n = 0; n < flakes.length; n++) {
      f = flakes[n];
      f.y += f.v * dt;
      f.x += f.drift * dt;
      if (f.y > VIEW_H + 4) {
        f.y = -4;
        f.x = Math.random() * VIEW_W;
      }
      if (f.x < -8) f.x = VIEW_W + 4;
      if (f.x > VIEW_W + 8) f.x = -4;
    }
  }

  function loop(now) {
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if(state==='rescue'){
      if(document.hidden || window.TrentOrientation.blocked(true)) film.pause();
      else playRescue(clamp(dt,0,.1));
      requestAnimationFrame(loop);
      return;
    }
    if (window.Field?.tick(now, state==='play', state==='pause',render)) {
      requestAnimationFrame(loop);
      return;
    }
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (!santa) {
      santa = freshSanta();
      foes = [];
      waves = makeWaves();
      picks = makePicks();
    }
    if (state !== 'pause') visualTime += dt;
    if (state === 'play') {
      played += dt;
      update(dt);
      if (shake > 0) shake = Math.max(0, shake - dt * 22);
    }
    drift(dt);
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

  function horizontalInput() {
    return moveStick.pointer === null ? Number(held.right) - Number(held.left) : moveStick.x;
  }

  function setMoveStick(x, y, radius) {
    moveStick.x = x;
    moveStick.y = y;
    movePad.style.setProperty('--stick-x', x * radius + 'px');
    movePad.style.setProperty('--stick-y', y * radius + 'px');
  }

  function resetMoveStick() {
    var pointer = moveStick.pointer;
    moveStick.pointer = null;
    setMoveStick(0, 0, 0);
    if (pointer !== null && movePad.hasPointerCapture(pointer)) movePad.releasePointerCapture(pointer);
  }

  function aimMoveStick(event) {
    if (event.pointerId !== moveStick.pointer) return;
    var rect = movePad.getBoundingClientRect();
    var radius = rect.width * 0.31;
    var dx = event.clientX - rect.left - rect.width / 2;
    var dy = event.clientY - rect.top - rect.height / 2;
    var distance = Math.hypot(dx, dy);
    if (distance < radius * 0.14 || radius === 0) {
      setMoveStick(0, 0, radius);
      return;
    }
    var scale = Math.max(distance, radius);
    setMoveStick(dx / scale, dy / scale, radius);
  }

  movePad.addEventListener('pointerdown', function (event) {
    if (state !== 'play' || event.button !== 0 || moveStick.pointer !== null) return;
    event.preventDefault();
    moveStick.pointer = event.pointerId;
    movePad.setPointerCapture(event.pointerId);
    hintEl.hidden = true;
    aimMoveStick(event);
  });
  movePad.addEventListener('pointermove', aimMoveStick);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
    movePad.addEventListener(type, function (event) {
      if (event.pointerId === moveStick.pointer) resetMoveStick();
    });
  });

  function bindAttack(button, name) {
    button.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.classList.add('held');
      hintEl.hidden = true;
      requestAttack(name);
    });
    function up(event) {
      event.currentTarget.classList.remove('held');
    }
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }

  bindAttack(kickButton, 'dropkick');
  bindAttack(document.getElementById('punch'), 'punch');
  bindAttack(document.getElementById('upper'), 'upper');

  window.addEventListener('keydown', function (event) {
    if(state==='rescue'){
      if(event.key==='Escape' || event.key==='Enter')joinFight();
      return;
    }
    var map = {
      arrowleft: 'left',
      arrowright: 'right',
      arrowup: 'up',
      arrowdown: 'down',
      a: 'left',
      d: 'right',
      w: 'up',
      s: 'down'
    };
    var key;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === 'play') openPause();
      else if (state === 'pause') closePause();
      return;
    }
    if (event.repeat) return;
    if (event.key.toLowerCase() === 'l') {
      event.preventDefault();
      hintEl.hidden = true;
      requestAttack('dropkick');
      return;
    }
    if (event.key === 'j' || event.key === 'J' || event.key === 'z' || event.key === 'Z' || event.key === ' ') {
      event.preventDefault();
      hintEl.hidden = true;
      requestAttack('punch');
      return;
    }
    if (event.key === 'k' || event.key === 'K' || event.key === 'u' || event.key === 'U' || event.key === 'x' || event.key === 'X') {
      event.preventDefault();
      hintEl.hidden = true;
      requestAttack('upper');
      return;
    }
    key = map[event.key.toLowerCase()];
    if (!key) return;
    event.preventDefault();
    held[key] = true;
    hintEl.hidden = true;
  });

  window.addEventListener('keyup', function (event) {
    var map = {
      arrowleft: 'left',
      arrowright: 'right',
      arrowup: 'up',
      arrowdown: 'down',
      a: 'left',
      d: 'right',
      w: 'up',
      s: 'down'
    };
    var key = map[event.key.toLowerCase()];
    if (key) held[key] = false;
  });

  window.addEventListener('blur', function () {
    resetMoveStick();
    held.left = false;
    held.right = false;
    held.up = false;
    held.down = false;
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) openPause();
  });
  window.addEventListener('pagehide', function () { openPause(); });

  document.getElementById('start').addEventListener('click', beginRun);
  document.getElementById('resume').addEventListener('click', closePause);
  document.getElementById('give-up').addEventListener('click', giveUp);
  document.getElementById('retry').addEventListener('click', beginRun);
  document.getElementById('retry-lose').addEventListener('click', beginRun);
  pauseBtn.addEventListener('click', function () {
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

  santa = freshSanta();
  cam = initialCamera();
  foes = [];
  waves = makeWaves();
  picks = makePicks();
  resize();
  syncPortrait();
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
