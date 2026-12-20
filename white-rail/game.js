/* Chapter 3 - White Rail.
   Track ties, obstacles and the yard are projected from their fixed track positions.
   Pump to advance, then move left or right to change track lanes. */
'use strict';

(function () {
  var canvas = document.getElementById('rail');
  var ctx = canvas.getContext('2d');
  var speedEl = document.getElementById('speed');
  var slipsEl = document.getElementById('slips');
  var protectionEl = document.getElementById('hit-protection');
  var distanceEl = document.getElementById('distance');
  var pauseBtn = document.getElementById('pause');
  var trackUpBtn = document.getElementById('track-up');
  var trackDownBtn = document.getElementById('track-down');
  var pumpBtn = document.getElementById('pump');
  var brakeBtn = document.getElementById('brake');
  var hintEl = document.getElementById('hint');
  var startSheet = document.getElementById('start-sheet');
  var pauseSheet = document.getElementById('pause-sheet');
  var loseSheet = document.getElementById('lose-sheet');
  var winSheet = document.getElementById('win-sheet');
  var winTimeEl = document.getElementById('win-time');
  var loseTitleEl = document.getElementById('lose-title');
  var loseCopyEl = document.getElementById('lose-copy');
  var portraitEl = document.getElementById('portrait');
  var statusEl = document.getElementById('status');

  if (!canvas || !ctx) return;

  var VIEW_W = 844;
  var VIEW_H = 390;
  var VIEW_DEPTH = 94;
  var TRACK_SPACING = 146;
  var HORIZON_Y = 53;
  var CART_Y = 339, patrolLane, patrolGuard=new Image();
  patrolGuard.src='../chapter-2/art/guard.webp';
  var stage = new URLSearchParams(location.search).get('stage');
  var siding = stage === 'siding-signals';
  var loadingSpur = stage === 'the-loading-spur';
  var middleLevel = !siding && !loadingSpur;
  var GAP_HITS = loadingSpur ? 1 : 2;
  var TRACK_COUNT = loadingSpur ? 5 : 3;
  var CENTER_LANE = (TRACK_COUNT - 1) / 2;
  var FINISH = 1950;
  var BRIDGE_HALF = 30;
  function onBridgeBank(at) {
    return siding && bridges.some(b => Math.abs(at - b.x) <= BRIDGE_HALF + 13);
  }
  var DENSITY_SCALE = FINISH / 1200 * TRACK_COUNT / 3;
  var BOMBER_COUNT = Math.round((siding ? 16 : loadingSpur ? 36 * 0.5 : 26) * DENSITY_SCALE);
  var TANK_COUNT = siding ? 0 : Math.round(3.75 * TRACK_COUNT * (middleLevel ? 1.5 : 1));
  var TANK_SHOTS = middleLevel ? 2 : 1;
  var TANK_SHOT_INTERVAL = 1.5;
  var SHELL_TIME = 1.25 * 1.5;
  /* Level 3 bombers cut 1.5× the old four stretches on every track.
     The other planes still pass, but their bombs do not cut a rail. */
  var BREAKS_PER_TRACK = Math.round(6 * FINISH / 1560);
  function railBreakPlan() {
    var plan = [];
    var i;
    var lane;
    var g;
    var shift;
    for (i = 0; i < BOMBER_COUNT; i++) plan.push(-1);
    if (!loadingSpur) return plan;
    shift = Math.max(1, Math.round(BOMBER_COUNT / (TRACK_COUNT * BREAKS_PER_TRACK)));
    for (lane = 0; lane < TRACK_COUNT; lane++) {
      for (g = 0; g < BREAKS_PER_TRACK; g++) {
        var slot = Math.round(((g + 0.5) / BREAKS_PER_TRACK) * (BOMBER_COUNT - 1) + lane * shift) % BOMBER_COUNT;
        var guard = 0;
        while (plan[slot] !== -1 && guard < BOMBER_COUNT) {
          slot = (slot + 1) % BOMBER_COUNT;
          guard++;
        }
        plan[slot] = lane;
      }
    }
    return plan;
  }
  var railBreaksByPlane = railBreakPlan();
  var HIT_PROTECTION_SECONDS = 3;
  document.getElementById('rail-goal').textContent = 'Cross 1,560 m, then ride the rolling grades for another 390 m. Finish on any track.';
  document.getElementById('rail-gap-hits').textContent = GAP_HITS === 1 ? 'one' : 'two';
  var tankHelp = document.getElementById('tank-help');
  tankHelp.hidden = TANK_COUNT === 0;
  if (TANK_SHOTS === 2) tankHelp.textContent += ' Tanks fire twice.';
  /* Half the old 0.30, so the climb to the new top takes about twice the pumps. */
  var DECAY = 0.15;
  /* Letting go of the pump can stop the car before a break in the rail. */
  var COAST = 1.15;
  var MAX_SPEED = 164.025 * 1.15;
  var SPEED_FLOOR = 0.45;
  var PUMP_COOLDOWN = 0.34;
  var PUMP_TAP_SECONDS = 0.15;
  var PUMP_RATE_MAX = 1 / PUMP_COOLDOWN;
  var START_SPEED = 4.6;
  var SWITCH_TIME = 0.2;
  /* Half the old cart length so the smaller handcar is harder to clip. */
  var NOSE = 0.625;
  var TAIL = 0.25;

  var PATTERN = [
    { kind: 'crate', lane: 1, x: 34, w: 2.4 },
    { kind: 'crate', lane: 0, x: 58, w: 2.4 },
    { kind: 'gap', lane: 2, x: 82, w: 3.6 },
    { kind: 'arm', lane: 1, x: 108, w: 2.3 },
    { kind: 'crate', lane: 2, x: 132, w: 2.5 },
    { kind: 'gap', lane: 0, x: 156, w: 3.8 },
    { kind: 'crate', lane: 0, x: 182, w: 2.4 },
    { kind: 'crate', lane: 2, x: 183.2, w: 2.5 },
    { kind: 'gap', lane: 1, x: 208, w: 4.0 },
    { kind: 'arm', lane: 0, x: 234, w: 2.3 },
    { kind: 'crate', lane: 2, x: 258, w: 2.6 },
    { kind: 'gap', lane: 0, x: 282, w: 4.0 },
    { kind: 'crate', lane: 1, x: 283.4, w: 2.4 },
    { kind: 'arm', lane: 2, x: 310, w: 2.3 },
    { kind: 'crate', lane: 0, x: 334, w: 2.4 },
    { kind: 'gap', lane: 1, x: 358, w: 4.2 },
    { kind: 'arm', lane: 0, x: 386, w: 2.3 },
    { kind: 'crate', lane: 2, x: 387.2, w: 2.6 },
    { kind: 'gap', lane: 2, x: 410, w: 3.6 },
    { kind: 'crate', lane: 1, x: 432, w: 2.4 }
  ];

  var sheds = [
    { x: 96, w: 12, h: 7.2 },
    { x: 248, w: 16, h: 8.4 },
    { x: 360, w: 11, h: 6.4 }
  ];
  if (siding || loadingSpur) {
    var stageTitle = siding ? 'Siding Signals' : 'The Loading Spur';
    document.getElementById('rail-stage-title').textContent = stageTitle;
  }
  var route = PATTERN;
  var sectors = siding ? 4 : loadingSpur ? 6 : 5;
  var sectorSize = (loadingSpur ? 1090 : 1150) / sectors;
  PATTERN = Array.from({ length: sectors }, function (_, sector) {
    return route.filter(function (_, index) { return index % 5 !== sector % 5; }).map(function (ob) {
      return { kind: ob.kind, lane: (ob.lane + sector) % 3,
        x: 24 + sector * sectorSize + ob.x / 454 * (sectorSize - 16), w: ob.w };
    });
  }).flat();
  var obstacleCount = Math.round(PATTERN.length * .9);
  PATTERN = PATTERN.filter(function (_, index, obstacles) {
    return Math.floor((index + 1) * obstacleCount / obstacles.length) >
      Math.floor(index * obstacleCount / obstacles.length);
  });
  var sourcePattern = PATTERN;
  var scaledCount = Math.round(sourcePattern.length * DENSITY_SCALE * (middleLevel ? 0.5 : 1));
  PATTERN = Array.from({ length: scaledCount }, function (_, index) {
    var source = sourcePattern[index % sourcePattern.length];
    return {
      kind: source.kind,
      lane: (index * 2 + Math.floor(index / TRACK_COUNT)) % TRACK_COUNT,
      x: 32 + index * (FINISH - 70) / (scaledCount - 1),
      w: source.w
    };
  });
  sheds = siding ? [{ x: 305, w: 11, h: 7 }, { x: 600, w: 15, h: 8 }, { x: 885, w: 17, h: 7 }]
    : loadingSpur ? [{ x: 390, w: 24, h: 11 }, { x: 700, w: 25, h: 9 }, { x: 1160, w: 23, h: 10 }]
    : sheds.map(function (shed) { return { x: shed.x * 2.6, w: shed.w, h: shed.h }; });

  var flakes = buildFlakes();

  /* rails.webp is 1600×900. Sky is the painting above the rails.
     The rail band is the snowy bed. RAIL_ANCHOR is the rail center. */
  var SKY_SRC_H = 668;
  // Six pump poses fill a 3-by-2 sheet, with both boots on the same baseline.
  var PUMP_FRAMES = 6;

  var obstacleArt = {};
  ['crate', 'arm', 'gap', 'lantern', 'hut', 'tank', 'track', 'rail-ends', 'snowbank', 'telegraph', 'spur-lantern', 'pump-handle', 'cart-wheel', 'tank-recoil', 'tank-smoke'].forEach(function (name) {
    var image = new Image();
    image.src = 'art/painted-' + name + '.webp';
    obstacleArt[name] = image;
  });
  var bomberProfile = new Image();
  bomberProfile.src = '../blackout-run/art/bomber-side.webp';
  var railsImg = new Image();
  var handcarImg = new Image();
  var trentImg = new Image();
  railsImg.src = 'art/rails.webp';
  handcarImg.src = 'art/painted-handcar-rear.webp';
  trentImg.src = 'art/painted-trent-pump-rear.webp';
  var trentRideImg = new Image();
  trentRideImg.src = 'art/painted-trent-ride.webp';

  var state = 'title';
  var pausedState = 'play';
  var distance = 0;
  var flyovers = [];
  var nextFlyover = 0;
  var speed = 0;
  var slips = 0;
  var slipLimit = 3 + (window.TrentMissionBonus || 0);
  var fromLane = CENTER_LANE;
  var toLane = CENTER_LANE;
  var laneT = 1;
  var pumpCool = 0;
  var pumpRate = 0;
  var sincePump = 8;
  var pumpAnim = 1;
  var trainImpact = false;
  var slipT = 0;
  var shake = 0;
  var hitProtection = 0;
  var safeLane = -1;
  var safeUntil = 0;
  var obstacles = makeObstacles();
  var bombs = [];
  var puffs = [];
  var tanks = makeTanks();
  var tankShots = [];
  var hintDismissed = false;
  var accelerationHintLeft = 0;
  var defaultHint = hintEl.textContent;
  var visualTime = 0;
  var cssW = 844;
  var cssH = 390;
  var dpr = 1;
  var view = { s: 1, ox: 0, oy: 0 };
  var runStart = 0;
  var pauseAccum = 0;
  var pauseBegan = 0;
  var victorySent = false;
  var rotateHold = false;
  var lastFrame = 0;
  var pumpHeld = false;
  var pumpTapLeft = 0;
  var spaceHeld = false;
  var pumpId = 0;
  var brakeHeld = false;
  var brakeId = 0;
  var dragging = false;
  var dragId = 0;
  var dragX = 0;
  var dragAccum = 0;

  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function reduceMotion() {
    return motionQuery.matches;
  }

  function clamp(v, a, b) {
    if (v < a) return a;
    if (v > b) return b;
    return v;
  }



  function imageReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function buildFlakes() {
    var list = [];
    var i;
    for (i = 0; i < 40; i++) {
      list.push({
        x: ((i * 73) % 1000) / 1000,
        y: ((i * 41) % 1000) / 1000,
        r: 1.1 + (i % 4) * 0.55,
        s: 0.08 + (i % 5) * 0.035,
        a: 0.35 + (i % 4) * 0.12
      });
    }
    return list;
  }

  function makeObstacles() {
    var list = [];
    var i;
    var src;
    for (i = 0; i < PATTERN.length; i++) {
      src = PATTERN[i];
      list.push({
        kind: src.kind,
        lane: src.lane,
        x: src.x,
        w: src.w,
        cleared: false
      });
    }
    return list;
  }

  // A shared camera projects every object from track distance into the same scene.
  function project(worldDistance, lane, lateral) {
    var ahead = worldDistance - distance;
    var scale = 22 / (22 + Math.max(-8, ahead));
    // Follow part of each eased lane change so adjacent rails stay in the shot.
    var cameraLane = CENTER_LANE + (visualLane() - CENTER_LANE) * 0.47;
    return {
      x: VIEW_W * 0.5 + ((lane - cameraLane) * TRACK_SPACING + (lateral || 0)) * scale,
      y: HORIZON_Y + (CART_Y - HORIZON_Y) * scale,
      scale: scale
    };
  }

  function inView(worldDistance) {
    return worldDistance > distance - 8 && worldDistance <= distance + VIEW_DEPTH;
  }

  function visualLane() {
    var t = laneT >= 1 ? 1 : laneT * laneT * (3 - 2 * laneT);
    return clamp(fromLane + (toLane - fromLane) * t, 0, TRACK_COUNT - 1);
  }

  function occupiedLane() {
    if (fromLane === toLane || laneT >= 0.58) return toLane;
    return fromLane;
  }

  function playing() {
    return state === 'play' || (state === 'slip' && slips < slipLimit);
  }

  function say(text) {
    statusEl.textContent = text;
  }

  function renderHud() {
    var kmh = Math.round(Math.max(0, speed) * 3.6) + ' km/h';
    var left = Math.max(0, Math.ceil(FINISH - distance)) + ' m';
    Aftermath.badge(slipsEl,slips/slipLimit);
    var slipLine = slips + ' / ' + slipLimit;
    if (speedEl.textContent !== kmh) speedEl.textContent = kmh;
    if (distanceEl.textContent !== left) distanceEl.textContent = left;
    if (slipsEl.textContent !== slipLine) slipsEl.textContent = slipLine;
    protectionEl.hidden = !playing() || hitProtection <= 0;
    var hint = accelerationHintLeft > 0 ? 'Tap repeatedly to accelerate' : defaultHint;
    if (hintEl.textContent !== hint) hintEl.textContent = hint;
    hintEl.hidden = (hintDismissed && accelerationHintLeft === 0) || (state !== 'play' && state !== 'slip');
  }

  function refreshTrackButtons() {
    var upLimit = toLane <= 0;
    var downLimit = toLane >= TRACK_COUNT - 1;
    trackUpBtn.classList.toggle('limit', upLimit);
    trackDownBtn.classList.toggle('limit', downLimit);
    trackUpBtn.setAttribute('aria-disabled', upLimit ? 'true' : 'false');
    trackDownBtn.setAttribute('aria-disabled', downLimit ? 'true' : 'false');
  }

  function refreshPump() {
    var held = pumpTapLeft > 0 && (pumpHeld || spaceHeld) && playing();
    pumpBtn.classList.toggle('held', held);
    pumpBtn.setAttribute('aria-pressed', held ? 'true' : 'false');
    brakeBtn.classList.toggle('held', brakeHeld && playing());
    brakeBtn.setAttribute('aria-pressed', String(brakeHeld && playing()));
  }

  let scrapeAt=-10,scrapeSide=1,railTime=0;
  var engine = new Image(), railPost=0, train, pursuit, bridges=[], railEvents;
  engine.src='./art/painted-express-front.webp';
  function railAction(dt) {
    if (distance>785 && !railPost) {railPost=785;window.Field?.checkpoint('Signal house • Checkpoint');}
    if (distance >= 1560 && railPost < 1560) {
      railPost = 1560;
      window.Field?.checkpoint('Checkpoint • Rolling grades — pump uphill, brake downhill');
    }
    if (railEvents.length && distance>=railEvents[0] && !train){
      railEvents.shift();
      train={lane:occupiedLane(),remaining:2.65};
      window.TrentSfx?.play('whistle');
      window.Field?.note('Express on track '+(train.lane+1)+' • Switch tracks');
    }
    if(train){
      train.remaining-=dt;
      if(train.remaining<=0){
        if(train.lane===occupiedLane() && adjacentLaneClear(train.lane,distance,2))
          beginSlip({kind:'engine',lane:train.lane,x:distance+1,w:2});
        if(Math.abs(train.lane-occupiedLane())===1){
          scrapeSide=Math.sign(train.lane-occupiedLane());scrapeAt=visualTime;Front.sound('steel-grind',.8,scrapeSide*.6);
        }
        train=null;
      }
    }
    for (const bridge of bridges) {
      if (bridge.falling != null || distance <= bridge.x-95 || distance >= bridge.x) continue;
      bridge.falling=visualTime;
      window.Field?.note('Bridge out • Avoid track '+(bridge.lane+1));
      window.TrentSfx?.play('foley-metal-b');
    }
    if(!siding && distance>310 && distance<1240){
      if(pursuit===null){patrolLane=occupiedLane();pursuit=72;window.Field?.note('Patrol behind • Keep pumping');}
      patrolLane+=(visualLane()-patrolLane)*Math.min(1,dt*2.1);
      pursuit=clamp(pursuit+(speed-8)*dt,0,85);
      if(pursuit<=0){beginSlip({kind:'patrol',lane:occupiedLane(),x:distance+1,w:1});pursuit=78;}
    } else pursuit=null;
  }
  function drawTrackGlow(kind,y){
    const w=kind==='crate'?62:86;
    const halo=ctx.createRadialGradient(0,y*.5,1,0,y*.5,60);
    halo.addColorStop(0,'#ffc97855');halo.addColorStop(1,'#ffab1600');
    ctx.fillStyle=halo;ctx.fillRect(-70,y-50,140,140);
    ctx.strokeStyle='#ffd990';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-w/2,y);ctx.lineTo(w/2,y);ctx.stroke();
  }
  const TUNNEL_START = 635, TUNNEL_END = 940;
  const tunnelArt = new Image();
  if (middleLevel) tunnelArt.src = './art/painted-tunnel.webp';
  function inTunnel(x = distance, width = 0) {
    return middleLevel && x + width >= TUNNEL_START && x <= TUNNEL_END;
  }

  function drawTunnel() {
    const mouth = project(distance + VIEW_DEPTH, CENTER_LANE);
    ctx.fillStyle = '#202838';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!imageReady(tunnelArt)) return;
    // The painted portal sits 36% down the image. Keep it at the far end of the rails.
    const h = (VIEW_H - mouth.y) / .64;
    const w = h * tunnelArt.naturalWidth / tunnelArt.naturalHeight;
    const left = mouth.x - w/2, top = VIEW_H - h;
    ctx.drawImage(tunnelArt, left, top, w, h);
    const pulse = reduceMotion() ? 1 : 1 + .08*Math.sin(visualTime*5);
    for (const x of [.128, .895]) {
      railHaze({x:left+w*x, y:top+h*.16, scale:pulse}, 68, 76, 'rgba(255,164,60,.32)');
    }
    const exit = clamp((distance - TUNNEL_END + 65) / 65, 0, 1);
    railHaze({x:mouth.x, y:mouth.y-12, scale:1+exit*3}, 48, 38, 'rgba(199,231,255,.35)');
  }
  function warningLamp(x,y){
    var light=ctx.createRadialGradient(x,y,1,x,y,35);
    light.addColorStop(0,'#fff5a5');light.addColorStop(.24,'#ff9a27ec');light.addColorStop(1,'#ff5b1200');
    ctx.fillStyle=light;ctx.fillRect(x-35,y-35,70,70);
    ctx.fillStyle='#fff9d0';ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fill();
  }
  function drawPatrol(){
    if(pursuit===null||!imageReady(handcarImg)||!imageReady(patrolGuard))return;
    const progress=1-pursuit/85;
    const p=project(distance-8+progress*3.3,patrolLane);
    const beat=reduceMotion()?0:Math.sin(visualTime*10);
    ctx.save();ctx.translate(p.x,p.y+beat*1.3);ctx.scale(p.scale*.55,p.scale*.55);
    ctx.drawImage(handcarImg,-53,-112,106,121);
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);ctx.translate(-22,-27);
      ctx.rotate(.05*beat);ctx.drawImage(patrolGuard,-28,-80+beat*7,59,82-beat*7);ctx.restore();
      warningLamp(side*42,-18);
    }
    ctx.strokeStyle='#271916';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-46,-60+beat*9);ctx.lineTo(46,-60+beat*9);ctx.stroke();
    ctx.restore();
    ctx.save();ctx.translate(248,VIEW_H-28);
    ctx.fillStyle='#071e2fee';ctx.fillRect(-59,-23,118,40);
    ctx.fillStyle=pursuit<22?'#ff8768':'#ffdb8f';ctx.fillRect(-50,6,100*pursuit/85,5);
    ctx.textAlign='center';ctx.font='bold 15px system-ui';ctx.fillText('Patrol '+Math.ceil(pursuit)+' m',0,-2);ctx.restore();
  }
  function drawRailAction(){
    for (const bridge of bridges) {
      if (bridge.falling == null || !inView(bridge.x)) continue;
      var b=project(bridge.x,bridge.lane);
      var drop=clamp((visualTime-bridge.falling)*1.6,0,1);
      ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.scale,b.scale);
      for (const side of [-1,1]) warningLamp(side*48,-8);
      if (drop === 1 || reduceMotion()) { ctx.restore(); continue; }
      ctx.globalAlpha=1-drop;
      ctx.fillStyle='#1d2631';ctx.fillRect(-62,-24,124,40);
      for(var j=0;j<5;j++){
        ctx.save();ctx.translate(0,j*8-20+drop*j*j*4);ctx.rotate(drop*(j-2)*.35);
        var timber = obstacleArt.track;
        if (imageReady(timber)) ctx.drawImage(timber, timber.naturalWidth*.36, timber.naturalHeight*(.036+j*.003),
          timber.naturalWidth*.26, timber.naturalHeight*.015, -60,-4,120,7);
        ctx.restore();
      }
      ctx.restore();
    }
    if(train && imageReady(engine)){
      var t = project(distance + train.remaining * 28, train.lane);
      var width = 136, height = width * engine.naturalHeight / engine.naturalWidth;
      var motion = reduceMotion() ? 0 : visualTime;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.scale, t.scale);
      for (var i=0; i<7; i++) {
        var age = (motion * .85 + i/7) % 1;
        railHaze({x:age*42, y:-height-age*86, scale:1}, 16+age*66, 16+age*36,
          'rgba(47,55,70,' + (.92*(1-age)) + ')');
      }
      if(!reduceMotion() && train.remaining<1.65){
        const speed=1-train.remaining/1.65;
        for(const side of [-1,1]){
          for(let n=0;n<24;n++){
            const age=(motion*2.1+n*.618)%1;
            const x=side*(49+age*(57+102*speed)*(1+n%4*.12));
            const y=age*32-age*(1-age)*(98+n%6*30);
            ctx.fillStyle='rgba(226,241,255,'+(.82*(1-age)*speed)+')';
            ctx.beginPath();ctx.arc(x,y,1+n%3,0,7);ctx.fill();
          }
        }
      }
      ctx.translate(0, Math.sin(motion*29)*1.2);
      ctx.drawImage(engine,-width/2,-height,width,height);
      railHaze({x:0,y:-height*.626,scale:1}, 46+Math.sin(motion*9)*3, 35, 'rgba(255,206,104,.67)');
      ctx.restore();
    }

  }
  function resetWorld() {
    distance = 0;lastBark=0;railTime=0;scrapeAt=-10;
    flyovers = [];
    nextFlyover = 0;
    speed = 0;
    slips = 0;
    fromLane = CENTER_LANE;
    toLane = CENTER_LANE;
    laneT = 1;
    pumpCool = 0;
    pumpTapLeft = 0;
    pumpRate = 0;
    sincePump = 8;
    pumpAnim = 1;
    slipT = 0;
    shake = 0;
    hitProtection = 0;
    safeLane = -1;
    safeUntil = 0;
    obstacles = makeObstacles();
    train=pursuit=null;
    railEvents=siding?[270]:middleLevel?[240,780,1170]:[175,680,1120,1390];
    if (!siding) railEvents.push(middleLevel ? 1730 : 1810);
    bridges = [{kind:'gap', lane:CENTER_LANE, x:515, w:9}];
    if (siding) bridges.push(
      {kind:'gap', lane:0, x:960, w:10},
      {kind:'gap', lane:2, x:1350, w:12}
    );
    if (siding) bridges.push({kind:'gap',lane:1,x:1760,w:11});
    // A travelling line of barriers leaves an open rail on each bend.
    const tail = obstacles.filter(o => o.x > 1560);
    tail.forEach((o,i) => {
      const sweep = Math.floor(i / (loadingSpur ? 3 : 2)) % (2 * (TRACK_COUNT - 1));
      const open = Math.abs(sweep - TRACK_COUNT + 1);
      o.lane = (open + 1 + i % (TRACK_COUNT-1)) % TRACK_COUNT;
    });
    obstacles = obstacles.filter(o => !bridges.some(b => Math.abs(o.x-b.x) <= 22));
    obstacles.push(...bridges);
    bombs = [];
    puffs = [];
    tanks = makeTanks();
    tankShots = [];
    brakeHeld = false;
    brakeId = 0;
        hintDismissed = false;
    dragging = false;
    dragAccum = 0;
    refreshTrackButtons();
  }

  function beginRun() {
    var keepPump = pumpHeld;
    var keepSpace = spaceHeld;
    resetWorld();
    if(window.Field?.begin(state==='lose' && !!railPost)){
      distance=railPost;railEvents=railEvents.filter(x=>x>distance+50);
      nextFlyover=Math.ceil((distance-12)*BOMBER_COUNT/(FINISH-114));
      hitProtection=3;
    }else railPost=0;
    accelerationHintLeft = siding && !railPost ? 3 : 0;
    pumpHeld = keepPump;
    spaceHeld = keepSpace;
    speed = START_SPEED;
    victorySent = false;
    pauseAccum = 0;
    runStart = performance.now();
    lastFrame = runStart;
    state = 'play';
    startSheet.hidden = true;
    pauseSheet.hidden = true;
    loseSheet.hidden = true;
    winSheet.hidden = true;
    renderHud();
    say('On the line.');
    if (document.activeElement && document.activeElement.blur && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
  }

  function openPause() {
    if (state !== 'play' && state !== 'slip') return;
    pausedState = state;
    pauseBegan = performance.now();
    state = 'pause';
    pauseSheet.hidden = false;
    dragging = false;
    dragAccum = 0;
    brakeHeld = false;
    brakeId = 0;
    say('Paused.');
  }

  function closePause() {
    if (state !== 'pause') return;
    pauseAccum += performance.now() - pauseBegan;
    state = pausedState || 'play';
    pauseSheet.hidden = true;
    lastFrame = performance.now();
    say('On the line.');
  }

  function restartLine() {
    pumpHeld = false;
    spaceHeld = false;
    beginRun();
    say('Back at the start of the line.');
  }

  function win() {
    var seconds;
    if (state === 'win' || state === 'lose') return;
    seconds = Math.max(0, Math.round((performance.now() - runStart - pauseAccum) / 1000));
    state = 'win';
    distance = FINISH;
    speed = 0;
    bombs = [];
    dragging = false;
    winTimeEl.textContent = 'On the line for ' + seconds + (seconds === 1 ? ' second.' : ' seconds.');
    winSheet.hidden = false;
    say('The yard mouth. ' + seconds + ' seconds.');
    if (!victorySent) {
      victorySent = true;
      window.dispatchEvent(new CustomEvent('white-rail:complete', {
        detail: { seconds: seconds }
      }));
      if (window.parent !== window) {
        var relay = { type: 'white-rail:complete', detail: { seconds: seconds } };
        try {
          var relayRun = new URLSearchParams(location.search).get('runId');
          if (relayRun) relay.runId = relayRun;
        } catch (ignoreRelay) {}
        window.parent.postMessage(relay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
      }
    }
  }

  function showLose(title, copy, status) {
    if (state === 'win' || state === 'lose') return;
    speed = 0;
    state = 'lose';
    if (loseTitleEl) loseTitleEl.textContent = title;
    if (loseCopyEl) loseCopyEl.textContent = copy;
    loseSheet.hidden = false;
    say(status);
  }

  function failLine() {
    var line = window.TrentGameOver('rail', siding ? 0 : loadingSpur ? 2 : 1);
    const title = window.Field?.failureTitle || 'Game over';
    showLose(title, line, title + '. ' + line);
  }

  function doPump() {
    var gap;
    var instant;
    if (!playing()) return;
    if (pumpCool > 0) return;
    gap = sincePump;
    pumpCool = PUMP_COOLDOWN;
    pumpAnim = 0;
    if (window.TrentSfx) window.TrentSfx.play('lever', .75);
    hintDismissed = true;
    sincePump = 0;
    if (gap > 4) return;
    if (gap <= PUMP_COOLDOWN + 0.05) instant = PUMP_RATE_MAX;
    else instant = 1 / gap;
    pumpRate += (instant - pumpRate) * 0.7;
  }

  function changeLane(dir) {
    var next;
    if (!playing()) return;
    next = toLane + dir;
    if (next < 0 || next >= TRACK_COUNT) return;
    if (next === toLane && laneT >= 1) return;
    fromLane = occupiedLane();
    toLane = next;
    laneT = 0;
    if (window.TrentSfx) window.TrentSfx.play('foley-metal-b');
    hintDismissed = true;
    refreshTrackButtons();
  }

  function beginSlip(ob) {
    if (hitProtection > 0) return;
    trainImpact=ob.kind==='engine';
    if(trainImpact)window.TrentSfx?.play('foley-metal-b');
    hitProtection = HIT_PROTECTION_SECONDS;
    window.Field?.hit(ob.kind==='gap'&&GAP_HITS===2?'Rail gap · 2 hits':'Track hit');
    var hits = ob.kind === 'gap' ? GAP_HITS : 1;
    slips = Math.min(slipLimit, slips + hits);
    speed *= 0.5;
    if (speed < SPEED_FLOOR) speed = SPEED_FLOOR;
    distance = Math.max(0, ob.x - 1.05);
    ob.cleared = true;
    safeLane = ob.lane;
    safeUntil = ob.x + ob.w + 0.45;
    slipT = 0;
    state = 'slip';
    if (window.TrentSfx) window.TrentSfx.play(ob.kind === 'gap' ? 'body' : 'snow');
    if (slips >= slipLimit) speed = 0;
    if (!reduceMotion()) shake = 8;
    renderHud();
    say((ob.kind === 'gap' ? 'Rail gap. ' : '') + (hits === 2 ? 'Two hits. ' : 'One hit. ') + slips + ' of ' + slipLimit + '.');
  }

  function hitTest(ob) {
    var nose;
    var tail;
    if (ob.cleared) return false;
    if (ob.lane !== occupiedLane()) return false;
    if (ob.lane === safeLane && distance < safeUntil) return false;
    nose = distance + NOSE;
    tail = distance - TAIL;
    return nose > ob.x && tail < ob.x + ob.w;
  }

  function checkHits() {
    var i;
    var slip = null;
    for (i = 0; i < obstacles.length; i++) {
      if (!hitTest(obstacles[i])) continue;
      if (obstacles[i].kind === 'gap') {
        beginSlip(obstacles[i]);
        return;
      }
      if (!slip) slip = obstacles[i];
    }
    if (slip) beginSlip(slip);
  }

  function integrate(dt) {
    var pumping = pumpTapLeft > 0 && (pumpHeld || spaceHeld) && !brakeHeld;
    var effort;
    var target;
    var rate;
    sincePump += dt;
    if (sincePump > PUMP_COOLDOWN * 1.35) {
      pumpRate += (0 - pumpRate) * (1 - Math.exp(-2.2 * dt));
    }
    if (pumpCool > 0) pumpCool -= dt;
    pumpTapLeft = Math.max(0, pumpTapLeft - dt);
    effort = pumpRate / PUMP_RATE_MAX;
    if (effort < 0.04) effort = 0;
    if (effort > 1) effort = 1;
    if (!pumping || effort === 0) target = 0;
    else target = SPEED_FLOOR + (MAX_SPEED - SPEED_FLOOR) * effort;
    if(distance>=1560){
      const grade = Math.sin((distance-1560) * Math.PI / (siding ? 95 : middleLevel ? 78 : 62));
      if (grade>0) target=Math.max(target,brakeHeld?7:grade*29);
      else target*=1+.28*grade;
    } else if(loadingSpur && distance>1290){
      if(distance-speed*dt<=1290)window.Field?.note('Runaway descent • Brake to slow');
      target=Math.max(target,brakeHeld?9:30+(distance-1290)*.04);
    }
    rate = speed > target ? COAST * (brakeHeld ? 2 : 1) : DECAY;
    speed += (target - speed) * (1 - Math.exp(-rate * dt));
    if (speed < 0.03 && target === 0) speed = 0;
    if (speed < 0) speed = 0;
    if (pumpAnim < 1) pumpAnim = Math.min(1, pumpAnim + dt / 0.32);
    if (laneT < 1) {
      laneT = Math.min(1, laneT + dt / SWITCH_TIME);
      if (laneT >= 1) fromLane = toLane;
    }
    var previousJoint = Math.floor(distance / 24);
    distance += speed * dt;
    if (window.TrentSfx && Math.floor(distance / 24) > previousJoint) window.TrentSfx.play('rail');
    if (distance < 0) distance = 0;
  }

  function stretchBlocked(x, w, ignore) {
    var clearance = NOSE + TAIL + .25;
    return obstacles.concat(bombs, tankShots).some(function (ob) {
      return ob !== ignore && ob.damagesTrack !== false &&
        x < ob.x + ob.w + clearance && x + w > ob.x - clearance;
    });
  }

  /* Keep every new hazard away from obstacles and reservations on every track. */
  function placeGapX(x, w) {
    var tries;
    for (tries = 0; tries < 24; tries++) {
      if (x + w > FINISH - 4) return -1;
      if (!stretchBlocked(x, w)) return x;
      x += 1.5;
    }
    return -1;
  }

  function laneBlockedAt(lane, x, w) {
    var clearance = NOSE + TAIL + 4;
    return obstacles.concat(bombs, tankShots).some(function (ob) {
      return ob.lane === lane && ob.damagesTrack !== false &&
        x < ob.x + ob.w + clearance && x + w > ob.x - clearance;
    });
  }

  function adjacentLaneClear(lane, x, w) {
    var open = false;
    if (lane > 0) open = open || !laneBlockedAt(lane - 1, x, w);
    if (lane < TRACK_COUNT - 1) open = open || !laneBlockedAt(lane + 1, x, w);
    return open;
  }

  function placeTankImpact(preferred, lane) {
    var w = .2;
    var offsets = [0];
    var step;
    for (step = 1; step <= 14; step++) offsets.push(step * 2.5, -step * 2.5);
    for (var i = 0; i < offsets.length; i++) {
      var x = preferred + offsets[i];
      if (x < distance + 8 || x + w > FINISH - 4) continue;
      if (adjacentLaneClear(lane, x, w)) return x;
    }
    return -1;
  }

  function dropBomb(jet) {
    if (inTunnel()) return;
    var lane = occupiedLane();
    var w = 4.2;
    // Put the gap ahead of the cart when the bomb lands, even at full speed.
    var lead = 23 + speed;
    var x = placeGapX(distance + lead, w);
    var forced = false;
    var breaksRail = x >= 0;
    if (loadingSpur) {
      breaksRail = jet.breakLane >= 0;
      if (breaksRail) {
        lane = jet.breakLane;
        forced = true;
        x = Math.min(Math.max(distance + 8, distance + lead), FINISH - w - 4);
      }
    }
    if (x < 0) x = Math.min(distance + lead, FINISH - w);
    if (inTunnel(x, w)) return;
    bombs.push({ x: x, lane: lane,
      w: w, fromX: jet.x, fromY: jet.y, fall: 0, damagesTrack: breaksRail, forced: forced });
  }

  function updateBombs(dt) {
    if (inTunnel()) {
      bombs.length = puffs.length = 0;
      return;
    }
    for (var i = bombs.length - 1; i >= 0; i--) {
      var bomb = bombs[i];
      bomb.fall += dt;
      if (bomb.fall < .08 && !bomb.voiced) {
        bomb.voiced = true;
        if (window.TrentSfx) window.TrentSfx.play('whistle');
      }
      if (bomb.fall < .92) continue;
      if (bomb.damagesTrack && (bomb.forced || !stretchBlocked(bomb.x, bomb.w, bomb))) {
        obstacles.push({ kind: 'gap', lane: bomb.lane, x: bomb.x, w: bomb.w, cleared: false });
      }
      puffs.push({ x: bomb.x + bomb.w * .5, lane: bomb.lane, t: 0 });
      if (window.TrentSfx) window.TrentSfx.play('blast');
      bombs.splice(i, 1);
      if (!reduceMotion()) shake = Math.max(shake, 4);
    }
    puffs.forEach(function (puff) { puff.t += dt; });
    puffs = puffs.filter(function (puff) { return puff.t <= .45; });
  }

  function updateFlyovers(dt) {
    while (nextFlyover < BOMBER_COUNT && distance >= 12 + nextFlyover * (FINISH - 114) / (BOMBER_COUNT - 1)) {
      // Consume covered flyovers so they cannot all spawn at the exit.
      if (inTunnel()) { nextFlyover++; continue; }
      flyovers.push({
        x: VIEW_W + 55,
        y: 36 + (nextFlyover % 3) * 24,
        speed: 156 + (nextFlyover % 5) * 18,
        breakLane: railBreaksByPlane[nextFlyover]
      });
      nextFlyover += 1;
      if (window.TrentSfx) window.TrentSfx.play('plane', .7);
    }
    if (inTunnel()) { flyovers.length = 0; return; }
    flyovers.forEach(function (jet) {
      jet.x -= jet.speed * dt;
      if (!jet.dropped && jet.x <= VIEW_W - 96) {
        jet.dropped = true;
        dropBomb(jet);
      }
    });
    flyovers = flyovers.filter(function (jet) { return jet.x > -75; });
  }

  function makeTanks() {
    return Array.from({ length: TANK_COUNT }, function (_, index) {
      return {
        x: 190 + index * (FINISH - 300) / Math.max(1, TANK_COUNT - 1),
        side: index % 2 ? 1 : -1,
        shotsFired: 0,
        followUpIn: 0
      };
    });
  }

  function tankPoint(tank) {
    return project(tank.x, tank.side < 0 ? -.95 : TRACK_COUNT - .05);
  }

  function updateTanks(dt) {
    if (!playing()) return;
    tanks.forEach(function (tank) {
      if (tank.shotsFired >= TANK_SHOTS) return;
      if (tank.shotsFired) {
        tank.followUpIn -= dt;
        if (tank.followUpIn > 1e-9) return;
      } else if (tank.x < distance || tank.x > distance + VIEW_DEPTH + 40) return;
      var lane = occupiedLane();
      var preferred = distance + Math.max(12, speed * SHELL_TIME);
      var impactX = middleLevel ? placeTankImpact(preferred, lane) : placeGapX(preferred, .2);
      if (impactX < 0) {
        if (middleLevel) {
          if (tank.shotsFired) {
            tank.placeTries = (tank.placeTries || 0) + 1;
            if (tank.placeTries > 8) tank.shotsFired = TANK_SHOTS;
            else tank.followUpIn = 0.45;
          }
          return;
        }
        if (TANK_SHOTS === 1) return;
      }
      tank.shotsFired++;
      tank.placeTries = 0;
      tank.followUpIn = TANK_SHOT_INTERVAL;
      tankShots.push({ x: impactX, w: .2, lane: lane, tank: tank, t: 0, evaded: false, damagesTrack: impactX >= 0 });
      if (window.TrentSfx) window.TrentSfx.play('gunfire');
    });
    for (var index = tankShots.length - 1; index >= 0; index--) {
      var shot = tankShots[index];
      if (shot.lane !== occupiedLane()) shot.evaded = true;
      shot.t += dt;
      if (shot.t < SHELL_TIME) continue;
      tankShots.splice(index, 1);
      if (window.TrentSfx) window.TrentSfx.play('blast');
      if (!shot.evaded && playing()) {
        beginSlip({ kind: 'shell', lane: shot.lane, x: distance + 1.05, w: .2 });
      }
    }
  }

  function drawTanks() {
    tanks.forEach(function (tank) {
      if (tank.x < distance - 12 || tank.x > distance + VIEW_DEPTH + 40) return;
      var point = tankPoint(tank);
      var image = obstacleArt.tank;
      if (!imageReady(image)) return;
      var width = 190 * point.scale;
      var height = width * image.naturalHeight / image.naturalWidth;
      var firing = tankShots.find(function (shot) { return shot.tank === tank && shot.t < .23; });
      var recoilArt = obstacleArt['tank-recoil'];
      var retracted = firing && firing.t < .10 && !reduceMotion() && imageReady(recoilArt);
      ctx.drawImage(retracted ? recoilArt : image, point.x - width / 2, point.y - height, width, height);
      var muzzleY = point.y - height * (retracted ? .49 : .08);
      if (firing && !reduceMotion()) {
        var age = firing.t / .23;
        ctx.save();
        ctx.globalAlpha = (1 - age) * .64;
        var smoke = obstacleArt['tank-smoke'];
        if (age > .14 && imageReady(smoke)) {
          var puff = width * (.14 + age * .28);
          ctx.drawImage(smoke, point.x - puff / 2 + age * 10 * point.scale,
            muzzleY - puff * .75 - age * 8 * point.scale, puff, puff * .8);
        } else {
          ctx.fillStyle = '#ffe4a7';
          ctx.beginPath();
          ctx.arc(point.x, muzzleY, Math.max(1, (6 + age * 12) * point.scale), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });
    tankShots.forEach(function (shot) {
      var source = tankPoint(shot.tank);
      var target = project(distance, shot.lane);
      var progress = clamp(shot.t / SHELL_TIME, 0, 1);
      ctx.fillStyle = shot.evaded ? '#ffe2a3' : '#ff5745';
      ctx.beginPath();
      ctx.ellipse(target.x, target.y + 3, 38, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      var x = source.x + (target.x - source.x) * progress;
      var y = source.y - 8 * source.scale + (target.y - source.y + 8 * source.scale) * progress;
      ctx.fillStyle = '#fff1ad';
      ctx.beginPath();
      ctx.ellipse(x, y, 4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPlaneAt(jet) {
    var motion = !reduceMotion();
    var phase = visualTime * 5 + jet.y * .046;
    ctx.save();
    ctx.translate(jet.x, jet.y + (motion ? Math.sin(phase) * 2.7 : 0));
    if (motion) ctx.rotate(Math.cos(phase) * .035);
    if (imageReady(bomberProfile)) {
      var width = 146;
      var height = width * bomberProfile.naturalHeight / bomberProfile.naturalWidth;
      ctx.scale(-1, 1);
      ctx.drawImage(bomberProfile, -width / 2, -height / 2, width, height);
      if (motion) {
        var propX = width * .31;
        var propY = height * .09;
        var blur = Math.abs(Math.sin(visualTime * 34 + jet.y));
        ctx.fillStyle = 'rgba(177,190,197,' + (.16 + blur * .18) + ')';
        ctx.beginPath();
        ctx.ellipse(propX, propY, 1.4 + blur * 2.4, height * .41, .04, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(194,199,190,.53)';
        ctx.lineWidth = 1;
        var blade = Math.cos(visualTime * 34 + jet.y) * height * .37;
        ctx.beginPath();
        ctx.moveTo(propX - blur * 2.8, propY - blade);
        ctx.lineTo(propX + blur * 2.8, propY + blade);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.scale(1.76, 1.76);
    ctx.fillStyle = '#2a3544';
    roundRect(-26, -5, 50, 10, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-40, 3);
    ctx.lineTo(-24, 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -4);
    ctx.lineTo(26, -15);
    ctx.lineTo(18, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d5e4f0';
    ctx.fillRect(-16, -3, 7, 4);
    ctx.fillStyle = '#58677b';
    ctx.beginPath();
    ctx.moveTo(-5, 1);
    ctx.lineTo(21, 13);
    ctx.lineTo(11, 14);
    ctx.lineTo(-22, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBombs() {
    bombs.forEach(function (bomb) {
      var target = project(bomb.x + bomb.w * .5, bomb.lane);
      var u = clamp(bomb.fall / .92, 0, 1);
      ctx.fillStyle = 'rgba(236, 112, 53, 0.55)';
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, 34 * target.scale, 9 * target.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      const art=Winter.image('chimney-road/art/painted-bomb.webp');
      if(art.naturalWidth){
        const h=19+12*u,w=h*art.naturalWidth/art.naturalHeight;
        ctx.drawImage(art,bomb.fromX+(target.x-bomb.fromX)*u-w/2,bomb.fromY+(target.y-bomb.fromY)*u*u-h/2,w,h);
        return;
      }
      ctx.fillStyle = '#25211f';
      ctx.beginPath();
      ctx.ellipse(bomb.fromX + (target.x - bomb.fromX) * u, bomb.fromY + (target.y - bomb.fromY) * u * u, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    puffs.forEach(function (puff) {
      if (!inView(puff.x)) return;
      var point = project(puff.x, puff.lane);
      var u = puff.t / 0.45;
      if(Winter.effect(ctx,0,u*4,point.x,point.y+7*point.scale,(82+u*54)*point.scale))return;
      ctx.fillStyle = 'rgba(244,248,252,' + ((1 - u) * 0.75) + ')';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, (8 + u * 24) * point.scale, (5 + u * 8) * point.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function updatePlay(dt) {
    railTime+=dt;
    integrate(dt);
    railAction(dt);
    if(state!=='play')return;
    updateBombs(dt);
    updateTanks(dt);
    if (state !== 'play') return;
    checkHits();
    if (state !== 'play') return;
    checkRailObjective();
  }

  function checkRailObjective() {
    if (distance >= FINISH) win();
  }

  function updateSlip(dt) {
    slipT += dt;
    if (slips >= slipLimit) {
      speed = 0;
      if (pumpAnim < 1) pumpAnim = Math.min(1, pumpAnim + dt / 0.32);
      if (slipT >= 0.42) failLine();
      return;
    }
    integrate(dt);
    updateBombs(dt);
    updateTanks(dt);
    if (state !== 'slip') return;
    checkHits();
    if (state !== 'slip') return;
    checkRailObjective();
    if (state !== 'slip') return;
    if (slipT >= 0.42) state = 'play';
  }

  function updateFlakes(dt) {
    var i;
    var f;
    var wind = speed * 0.04;
    for (i = 0; i < flakes.length; i++) {
      f = flakes[i];
      f.y += f.s * dt;
      f.x -= wind * dt;
      if (f.y > 1.08) f.y = -0.06;
      if (f.x < -0.08) f.x += 1.12;
    }
  }

  function roundRect(x, y, w, h, r) {
    var rr = r || 0;
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    if (rr > w / 2) rr = w / 2;
    if (rr > h / 2) rr = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawSky() {
    if (imageReady(railsImg)) {
      ctx.drawImage(railsImg, 0, 0, railsImg.naturalWidth, SKY_SRC_H, 0, 0, VIEW_W, 170);
    }
    var ground = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
    ground.addColorStop(0, 'rgba(172,197,218,0)');
    ground.addColorStop(0.34, '#a0bbce');
    ground.addColorStop(1, '#dae9f2');
    ctx.fillStyle = ground;
    ctx.fillRect(0, HORIZON_Y, VIEW_W, VIEW_H - HORIZON_Y);
    if (imageReady(groundSnow)) {
      ctx.save();
      ctx.globalAlpha = .39;
      var start = Math.floor((distance - 8) / 13) * 13;
      for (var band = start; band < distance + VIEW_DEPTH + 45; band += 13) {
        var near = project(band, CENTER_LANE);
        var far = project(band + 13, CENTER_LANE);
        var height = near.y - far.y;
        if (height <= 0) continue;
        ctx.drawImage(groundSnow, 0, groundSnow.naturalHeight * .27, groundSnow.naturalWidth, groundSnow.naturalHeight * .46,
          0, far.y, VIEW_W, height + .6);
      }
      ctx.restore();
    }
  }

  function lineAcross(p, halfWidth, color, lineWidth) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(p.x - halfWidth * p.scale, p.y);
    ctx.lineTo(p.x + halfWidth * p.scale, p.y);
    ctx.stroke();
  }

  function trackStrip(lane, near, far) {
    if (far <= near) return;
    if (imageReady(obstacleArt.track)) {
      drawPaintedTrack(lane, near, far);
      return;
    }
    var a = project(near, lane);
    var b = project(far, lane);
    var half = 49;
    ctx.fillStyle = '#9cafbd';
    ctx.beginPath();
    ctx.moveTo(a.x - half * a.scale, a.y);
    ctx.lineTo(b.x - half * b.scale, b.y);
    ctx.lineTo(b.x + half * b.scale, b.y);
    ctx.lineTo(a.x + half * a.scale, a.y);
    ctx.closePath();
    ctx.fill();
    for (var tie = Math.ceil(near / 2.8) * 2.8; tie < far; tie += 2.8) {
      var p = project(tie, lane);
      lineAcross(p, 39, '#63564f', 6 * p.scale);
    }
    for (var side = -1; side <= 1; side += 2) {
      var offset = side * 28;
      ctx.fillStyle = lane === toLane ? '#dce2d9' : '#c2d2dc';
      ctx.beginPath();
      ctx.moveTo(a.x + (offset - 3.2) * a.scale, a.y);
      ctx.lineTo(b.x + (offset - 3.2) * b.scale, b.y);
      ctx.lineTo(b.x + (offset + 3.2) * b.scale, b.y);
      ctx.lineTo(a.x + (offset + 3.2) * a.scale, a.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPaintedTrack(lane, near, far) {
    var image = obstacleArt.track;
    for (var cursor = near; cursor < far;) {
      var tile = Math.floor(cursor / 18);
      var end = Math.min(far, cursor + 1.4, (tile + 1) * 18);
      var a = project(cursor, lane);
      var b = project(end, lane);
      var left = Math.min(a.x - 49 * a.scale, b.x - 49 * b.scale);
      var right = Math.max(a.x + 49 * a.scale, b.x + 49 * b.scale);
      var sourceY = image.naturalHeight * (1 - (end - tile * 18) / 18);
      var sourceHeight = image.naturalHeight * (end - cursor) / 18;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x - 49 * a.scale, a.y);
      ctx.lineTo(b.x - 49 * b.scale, b.y);
      ctx.lineTo(b.x + 49 * b.scale, b.y);
      ctx.lineTo(a.x + 49 * a.scale, a.y);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(image, 0, sourceY, image.naturalWidth, sourceHeight,
        left, b.y, right - left, a.y - b.y + 1);
      ctx.restore();
      cursor = end;
    }
  }

  function drawTracks() {
    var near = distance - 8;
    var far = Math.min(FINISH + 12, distance + VIEW_DEPTH);
    for (var lane = 0; lane < TRACK_COUNT; lane++) {
      ctx.save();
      if(train && train.lane===lane && !reduceMotion()){
        const strength=Math.max(0,1-train.remaining/2.65);
        ctx.translate(Math.sin(visualTime*62)*strength*1.45,Math.cos(visualTime*48)*strength);
      }
      var cursor = near;
      var gaps = obstacles.filter(function (ob) {
        return ob.lane === lane && ob.kind === 'gap' && ob.x + ob.w > near && ob.x < far;
      }).sort(function (a, b) { return a.x - b.x; });
      gaps.forEach(function (gap) {
        trackStrip(lane, cursor, gap.x);
        var a = project(Math.max(near, gap.x), lane);
        var b = project(Math.min(far, gap.x + gap.w), lane);
        if (imageReady(obstacleArt.gap)) {
          var gapScale = Math.max(a.scale, b.scale);
          if (!siding || !bridges.includes(gap)) ctx.drawImage(obstacleArt.gap, Math.min(a.x, b.x) - 42 * gapScale, b.y,
            Math.abs(a.x - b.x) + 84 * gapScale, Math.max(3, a.y - b.y));
          var railEnds = obstacleArt['rail-ends'];
          if (gap.x >= near && imageReady(railEnds)) {
            var endWidth = 76 * a.scale;
            var endHeight = endWidth * railEnds.naturalHeight / railEnds.naturalWidth;
            ctx.drawImage(railEnds, a.x - endWidth / 2, a.y - endHeight * .68, endWidth, endHeight);
          }
          cursor = Math.max(cursor, gap.x + gap.w);
          return;
        }
        ctx.fillStyle = '#1c2730';
        ctx.beginPath();
        ctx.moveTo(a.x - 42 * a.scale, a.y);
        ctx.lineTo(b.x - 42 * b.scale, b.y);
        ctx.lineTo(b.x + 42 * b.scale, b.y);
        ctx.lineTo(a.x + 42 * a.scale, a.y);
        ctx.fill();
        cursor = Math.max(cursor, gap.x + gap.w);
      });
      trackStrip(lane, cursor, far);
      ctx.restore();
    }
  }

  function drawTrackObstacle(ob) {
    if (ob.kind === 'gap' || !inView(ob.x)) return;
    var p = project(ob.x + ob.w / 2, ob.lane);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    var sprite = obstacleArt[ob.kind];
    if (imageReady(sprite)) {
      var w = ob.kind === 'crate' ? 62 : 92;
      var h = w * sprite.naturalHeight / sprite.naturalWidth;
      Winter.contact(ctx,0,0,w*.69,9,.53);
      ctx.drawImage(sprite, -w / 2, -h, w, h);
      ctx.restore();
      return;
    }
    if (ob.kind === 'crate') {
      var wood = ctx.createLinearGradient(0, -50, 0, 0);
      wood.addColorStop(0, '#d5a36d');
      wood.addColorStop(1, '#704425');
      ctx.fillStyle = wood;
      roundRect(-29, -50, 58, 50, 4);
      ctx.fill();
      ctx.strokeStyle = '#644025';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#eef6fc';
      ctx.fillRect(-26, -51, 52, 7);
    } else if (ob.kind === 'arm') {
      ctx.fillStyle = '#453934';
      ctx.fillRect(-43, -68, 7, 68);
      ctx.fillStyle = '#ead8bf';
      ctx.fillRect(-42, -56, 79, 11);
      ctx.fillStyle = '#a83e31';
      for (var stripe = -31; stripe < 32; stripe += 22) ctx.fillRect(stripe, -56, 8, 11);
      drawLantern(37, -50);
    }
    ctx.restore();
  }

  function drawTracksideProp(image, position, worldWidth) {
    if (!imageReady(image)) return;
    var width = worldWidth * position.scale;
    var height = width * image.naturalHeight / image.naturalWidth;
    if (position.x + width / 2 < 0 || position.x - width / 2 > VIEW_W || position.y - height > VIEW_H) return;
    Winter.contact(ctx,position.x+width*.08,position.y-1,width*.71,width*.103,.39);
    ctx.drawImage(image, position.x - width / 2, position.y - height, width, height);
  }

  var sidingPine = new Image();
  sidingPine.src = '../blackout-run/art/pine.webp';
  var cuttingRock = new Image();
  cuttingRock.src = '../blackout-run/art/rock.webp';
  var groundSnow = new Image();
  groundSnow.src = '../blackout-run/art/snow.webp';
  var freightTrain = new Image();
  freightTrain.src = '../switch-tower/art/train.webp';
  var railPaintings = {};
  ['firs', 'granite', 'signal-house', 'timber', 'water-tower', 'freight-wagon',
    'cliff', 'freight-stack', 'semaphore', 'ravine'].forEach(function (name) {
    var image = new Image();
    image.src = 'art/painted-rail-' + name + '.webp';
    railPaintings[name] = image;
  });
  var sceneryWidths = {
    firs: 139, granite: 106, 'signal-house': 140, timber: 106, 'water-tower': 107,
    'freight-wagon': 170, cliff: 158, 'freight-stack': 122, semaphore: 54
  };
  var woodlandScenery = ['firs', 'granite', 'firs', 'timber', 'signal-house', 'cliff', 'semaphore'];
  var cuttingScenery = ['cliff', 'granite', 'firs', 'cliff', 'timber', 'semaphore', 'signal-house'];
  var yardScenery = ['freight-stack', 'freight-wagon', 'water-tower', 'timber',
    'signal-house', 'freight-wagon', 'semaphore', 'granite'];

  function drawPaintedTrackside() {
    var spacing = siding ? 15 : 13;
    var near = Math.max(1, Math.ceil((distance - 7) / spacing));
    var far = Math.floor(Math.min(FINISH, distance + VIEW_DEPTH) / spacing);
    for (var slot = far; slot >= near; slot--) {
      var at = slot * spacing;
      if (onBridgeBank(at)) continue;
      var palette = loadingSpur || (middleLevel && at > FINISH * .72) ? yardScenery
        : middleLevel && at > FINISH * .22 ? cuttingScenery : woodlandScenery;
      for (var side = 0; side < 2; side++) {
        var name = palette[(slot * 3 + side * 4 + Math.floor(slot / 5)) % palette.length];
        var offset = .99 + (slot * 7 + side * 3) % 5 * .11;
        var p = project(at, side ? TRACK_COUNT - 1 + offset : -offset);
        var width = sceneryWidths[name] * (.9 + ((slot + side) % 4) * .08);
        drawTracksideProp(railPaintings[name], p, width);
      }
    }
  }

  function bridgeSpan(start, end) {
    var near = Math.max(start, distance - 8);
    var far = Math.min(end, distance + VIEW_DEPTH);
    return far > near ? { near: near, far: far } : null;
  }

  function drawBridgeBed(bridge) {
    var startX = bridge.x - BRIDGE_HALF, endX = bridge.x + BRIDGE_HALF;
    var bankStart = startX - 13;
    var bankEnd = endX + 13;
    var river = bridgeSpan(bankStart, bankEnd);
    if (!river) return;
    var image = railPaintings.ravine;
    var nearY = project(river.near, CENTER_LANE).y;
    var farY = project(river.far, CENTER_LANE).y;
    if (imageReady(image)) {
      var sourceY = (bankEnd - river.far) / (bankEnd - bankStart) * image.naturalHeight;
      var sourceH = (river.far - river.near) / (bankEnd - bankStart) * image.naturalHeight;
      ctx.drawImage(image, 0, sourceY, image.naturalWidth, sourceH, 0, farY, VIEW_W, nearY - farY);
    }
    var deck = bridgeSpan(startX, endX);
    if (!deck) return;
    var left = -.44;
    var right = TRACK_COUNT - .56;
    var nearLeft = project(deck.near, left);
    var nearRight = project(deck.near, right);
    var farLeft = project(deck.far, left);
    var farRight = project(deck.far, right);
    ctx.fillStyle = '#554b45';
    ctx.beginPath();
    ctx.moveTo(nearLeft.x, nearLeft.y);
    ctx.lineTo(farLeft.x, farLeft.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.closePath();
    // Cut the failed track out of the deck so the river stays visible below it.
    var hole = bridgeSpan(bridge.x, bridge.x + bridge.w);
    if (hole) {
      var a = project(hole.near, bridge.lane);
      var b = project(hole.far, bridge.lane);
      ctx.moveTo(a.x - 60*a.scale, a.y);
      ctx.lineTo(b.x - 60*b.scale, b.y);
      ctx.lineTo(b.x + 60*b.scale, b.y);
      ctx.lineTo(a.x + 60*a.scale, a.y);
      ctx.closePath();
    }
    ctx.fill('evenodd');
    ctx.save();
    ctx.clip('evenodd');
    var deckHalf = (CENTER_LANE - left) * TRACK_SPACING;
    var timber = obstacleArt.track;
    for (var board = Math.floor(deck.near / 2.6); board * 2.6 < deck.far; board++) {
      var a = project(Math.max(deck.near, board * 2.6), CENTER_LANE);
      var b = project(Math.min(deck.far, (board + 1) * 2.6), CENTER_LANE);
      if (imageReady(timber)) {
        var x = Math.min(a.x - deckHalf * a.scale, b.x - deckHalf * b.scale);
        var rightEdge = Math.max(a.x + deckHalf * a.scale, b.x + deckHalf * b.scale);
        ctx.drawImage(timber, timber.naturalWidth * .36, timber.naturalHeight * (.036 + board % 3 * .003),
          timber.naturalWidth * .26, timber.naturalHeight * .015, x, b.y, rightEdge - x, a.y - b.y + .6);
      }
      lineAcross(b, deckHalf, '#302922', Math.max(.6, 1.5 * b.scale));
    }
    ctx.restore();
  }

  function drawBridgeRails(bridge) {
    var startX = bridge.x - BRIDGE_HALF, endX = bridge.x + BRIDGE_HALF;
    var span = bridgeSpan(startX, endX);
    if (!span) return;
    [-.44, TRACK_COUNT - .56].forEach(function (side) {
      for (var start = startX; start < endX; start += 7.5) {
        var near = Math.max(start, span.near);
        var far = Math.min(start + 7.5, span.far);
        if (far <= near) continue;
        var a = project(near, side);
        var b = project(far, side);
        var topA = a.y - 44 * a.scale;
        var topB = b.y - 44 * b.scale;
        ctx.lineWidth = Math.max(1, 5.5 * b.scale);
        ctx.strokeStyle = '#353a42';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x, topA);
        ctx.lineTo(b.x, topB);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(a.x, a.y);
        ctx.lineTo(b.x, topB);
        ctx.stroke();
        ctx.strokeStyle = '#b9c9d2';
        ctx.lineWidth = Math.max(.65, 2 * b.scale);
        ctx.beginPath();
        ctx.moveTo(a.x, topA - 2 * a.scale);
        ctx.lineTo(b.x, topB - 2 * b.scale);
        ctx.stroke();
      }
    });
  }

  function railHaze(p, width, height, color) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(width * p.scale, height * p.scale);
    var fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, color);
    fade.addColorStop(1, 'rgba(159,180,194,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function drawSidingScenery(at, lane, marker) {
    var p = project(at, lane);
    drawTracksideProp(sidingPine, p, 74 + marker % 3 * 14);
    if (marker % 3 !== 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    ctx.strokeStyle = '#66655f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-54, -31);
    ctx.lineTo(35, -30);
    ctx.moveTo(-51, -12);
    ctx.lineTo(34, -11);
    for (var post = -52; post <= 37; post += 29) {
      ctx.moveTo(post, 0);
      ctx.lineTo(post, -37);
    }
    ctx.stroke();
    var flutter = reduceMotion() ? 0 : Math.sin(visualTime * 3.5 + marker) * 7;
    ctx.fillStyle = '#8a817c';
    ctx.beginPath();
    ctx.moveTo(35, -36);
    ctx.quadraticCurveTo(48, -40 + flutter, 62, -32 + flutter);
    ctx.lineTo(59, -23 + flutter);
    ctx.quadraticCurveTo(45, -30, 35, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCutting(at, lane, marker) {
    var p = project(at, lane);
    if (imageReady(cuttingRock)) {
      var w = (150 + marker % 4 * 14) * p.scale;
      var h = (110 + marker % 3 * 34) * p.scale;
      ctx.drawImage(cuttingRock, p.x - w / 2, p.y - h, w, h);
    }
    if (marker % 3 === 0) {
      var drift = reduceMotion() ? .35 : (visualTime * .38 + marker * .17) % 1;
      railHaze({ x: p.x + drift * 34 * p.scale, y: p.y - (75 - drift * 52) * p.scale, scale: p.scale },
        56, 23, 'rgba(234,242,245,.36)');
    }
    if (marker % 7 !== 0) return;
    var left = project(at, -.85);
    var right = project(at, TRACK_COUNT - .15);
    var top = p.y - 210 * p.scale;
    ctx.strokeStyle = '#504c45';
    ctx.lineWidth = 10 * p.scale;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(left.x, top);
    ctx.lineTo(right.x, top);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
    ctx.strokeStyle = '#b2c2c9';
    ctx.lineWidth = 5 * p.scale;
    ctx.beginPath();
    ctx.moveTo(left.x, top - 6 * p.scale);
    ctx.lineTo(right.x, top - 6 * p.scale);
    ctx.stroke();
  }

  function drawFreightScenery(at, lane, marker) {
    var p = project(at, lane);
    if (marker % 4 === 0) {
      drawTracksideProp(obstacleArt.hut, project(at + 7, lane < 0 ? lane - .56 : lane + .56), 158);
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    if (marker % 7 === 0) {
      ctx.strokeStyle = '#665f56';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(-21, -102);
      ctx.lineTo(25, 0);
      ctx.moveTo(25, 0);
      ctx.lineTo(20, -102);
      ctx.lineTo(-28, 0);
      ctx.stroke();
      ctx.fillStyle = '#777b7b';
      ctx.fillRect(-30, -135, 59, 39);
      ctx.fillStyle = '#bbccd3';
      ctx.beginPath();
      ctx.ellipse(-.5, -135, 33, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (imageReady(freightTrain)) {
      ctx.filter = 'brightness(.79) saturate(.57)';
      if (marker % 5 === 0) ctx.drawImage(freightTrain, -83, -112, 166, 114);
      else ctx.drawImage(freightTrain, 0, freightTrain.naturalHeight * .43,
        freightTrain.naturalWidth * .34, freightTrain.naturalHeight * .53, -62, -66, 124, 66);
    } else {
      var wagon = ctx.createLinearGradient(0, -77, 0, -9);
      wagon.addColorStop(0, '#737a80');
      wagon.addColorStop(.23, '#65544e');
      wagon.addColorStop(1, '#443e3a');
      ctx.fillStyle = wagon;
      ctx.fillRect(-58, -77, 116, 62);
      ctx.fillStyle = '#d3dce0';
      ctx.fillRect(-61, -79, 122, 8);
      ctx.fillStyle = '#30353b';
      ctx.fillRect(-58, -15, 116, 7);
      for (var board = -50; board < 60; board += 16) ctx.fillRect(board, -69, 2, 54);
    }
    ctx.restore();
    if (marker % 5 === 0) {
      var drift = reduceMotion() ? .45 : (visualTime * .28 + marker * .18) % 1;
      railHaze({ x: p.x - drift * 67 * p.scale, y: p.y - (87 + drift * 32) * p.scale, scale: p.scale },
        56, 24, 'rgba(219,233,239,.38)');
    }
  }

  function drawRailScenery() {
    var spacing = siding ? 33 : loadingSpur ? 21 : 27;
    for (var marker = Math.floor((distance + VIEW_DEPTH) / spacing);
      marker >= Math.max(1, Math.ceil((distance - 2) / spacing)); marker--) {
      var at = marker * spacing;
      if (at > FINISH + 6) continue;
      if (onBridgeBank(at)) continue;
      var side = marker % 2 ? -1 : 1;
      var lane = side < 0 ? -.98 : TRACK_COUNT - .02;
      if (siding) drawSidingScenery(at, lane, marker);
      else if (middleLevel && at > FINISH * .30 && at < FINISH * .72) drawCutting(at, lane, marker);
      else if ((loadingSpur && (at > FINISH * .49 || marker % 2 === 0)) || (middleLevel && at > FINISH * .72)) {
        drawFreightScenery(at, lane, marker);
      }
    }
    if (middleLevel) {
      var cloud = reduceMotion() ? .4 : (visualTime * .06) % 1;
      railHaze({ x: VIEW_W * (cloud * 1.45 - .2), y: 162, scale: 1 }, 255, 82, 'rgba(54,73,99,.19)');
      flyovers.forEach(function (jet) {
        railHaze({ x: jet.x - 30, y: 125 + jet.y * .34, scale: 1 }, 50, 13, 'rgba(42,59,79,.24)');
      });
    }
    if (loadingSpur && inView(FINISH)) {
      var platform = project(FINISH, TRACK_COUNT - .13);
      drawTracksideProp(obstacleArt.hut, platform, 212);
      for (var lamp = -1; lamp <= 1; lamp++) {
        railHaze({ x: platform.x + lamp * 46 * platform.scale, y: platform.y - 71 * platform.scale, scale: platform.scale },
          28, 34, 'rgba(237,189,122,.46)');
      }
    }
  }

  function drawTrackside() {
    var spacing = 54;
    var near = Math.max(1, Math.ceil((distance - 3) / spacing));
    var far = Math.floor(Math.min(FINISH, distance + VIEW_DEPTH) / spacing);
    for (var marker = far; marker >= near; marker--) {
      var side = marker % 2 ? -1 : 1;
      var lane = side < 0 ? -1.38 : TRACK_COUNT + .38;
      var at = marker * spacing;
      if (onBridgeBank(at)) continue;
      drawTracksideProp(obstacleArt.snowbank, project(at, lane), 132);
      if (marker % 3 === 0) drawTracksideProp(obstacleArt.telegraph, project(at - 9, lane), 34);
    }
    sheds.forEach(function (shed, index) {
      if (!inView(shed.x)) return;
      var p = project(shed.x, index % 2 ? TRACK_COUNT - .2 : -.8);
      var w = 64 * p.scale;
      var h = shed.h * 7 * p.scale;
      if (imageReady(obstacleArt.hut)) {
        ctx.drawImage(obstacleArt.hut, p.x - w * .8, p.y - h, w * 1.6, h);
        if (siding) railHaze({ x: p.x - w * .38, y: p.y - h * .5, scale: p.scale },
          26, 20, 'rgba(244,190,109,.6)');
        return;
      }
      ctx.fillStyle = '#674833';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#e9f1f9';
      ctx.beginPath();
      ctx.moveTo(p.x - w * .65, p.y - h);
      ctx.lineTo(p.x, p.y - h - 19 * p.scale);
      ctx.lineTo(p.x + w * .65, p.y - h);
      ctx.fill();
      ctx.fillStyle = '#e8bf77';
      ctx.fillRect(p.x - w * .13, p.y - h * .6, w * .26, h * .26);
    });
    if (!inView(FINISH)) return;
    var gate = project(FINISH, 1);
    ctx.strokeStyle = '#755137';
    ctx.lineWidth = 12 * gate.scale;
    ctx.beginPath();
    ctx.moveTo(gate.x - 206 * gate.scale, gate.y);
    ctx.lineTo(gate.x - 206 * gate.scale, gate.y - 98 * gate.scale);
    ctx.lineTo(gate.x + 206 * gate.scale, gate.y - 98 * gate.scale);
    ctx.lineTo(gate.x + 206 * gate.scale, gate.y);
    ctx.stroke();
    var lantern = obstacleArt['spur-lantern'];
    var lanternY = gate.y - 98 * gate.scale;
    if (!imageReady(lantern)) {
      drawLantern(gate.x, lanternY + 8 * gate.scale);
      return;
    }
    var lanternHeight = 38 * gate.scale;
    var lanternWidth = lanternHeight * lantern.naturalWidth / lantern.naturalHeight;
    ctx.save();
    ctx.translate(gate.x, lanternY);
    if (!reduceMotion()) ctx.rotate(Math.sin(visualTime * 2.7) * .16);
    ctx.drawImage(lantern, -lanternWidth / 2, 0, lanternWidth, lanternHeight);
    ctx.restore();
  }

  function drawLantern(x, y) {
    if (imageReady(obstacleArt.lantern)) {
      ctx.drawImage(obstacleArt.lantern, x - 9, y - 13, 18, 27);
      return;
    }
    var g = ctx.createRadialGradient(x, y, 1, x, y, 16);
    g.addColorStop(0, 'rgba(255, 220, 160, 0.9)');
    g.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c56a';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function trentFrame() {
    var frame;
    if (pumpAnim >= 1 || reduceMotion()) return 0;
    frame = Math.floor(pumpAnim * PUMP_FRAMES);
    return clamp(frame, 0, PUMP_FRAMES - 1);
  }

  function slipAngle() {
    var u;
    var kick;
    if (state !== 'slip') {
      if (reduceMotion()) return 0;
      return Math.sin(visualTime * 1.3) * 0.012;
    }
    u = clamp(slipT / 0.42, 0, 1);
    kick = Math.sin(u * Math.PI);
    return kick * (reduceMotion() ? 0.05 : 0.2);
  }

  function drawTrent(footX, footY) {
    var frame;
    if (!imageReady(trentImg)) return;
    frame = trentFrame();
    var frameW = trentImg.naturalWidth / 3;
    var frameH = trentImg.naturalHeight / 2;
    /* Another 25% on the earlier 15% player scale. */
    var height = 113 * 1.15 * 1.25;
    var width = height * frameW / frameH;
    if (!reduceMotion() && imageReady(trentRideImg)) {
      var rideFrame = state === 'slip' ? (slipT < .22 ? 2 : 3) :
        brakeHeld && speed > 0 ? 1 : speed > .2 && pumpAnim >= 1 ? 0 : -1;
      if (rideFrame >= 0) {
        var cellW = trentRideImg.naturalWidth / 2;
        var cellH = trentRideImg.naturalHeight / 2;
        var rideWidth = height * cellW / cellH;
        var anchors = [.54, .47, .53, .46];
        var baseline = rideFrame < 2 ? .94 : .96;
        ctx.drawImage(trentRideImg, rideFrame % 2 * cellW, Math.floor(rideFrame / 2) * cellH,
          cellW, cellH, footX - rideWidth * anchors[rideFrame], footY - height * baseline, rideWidth, height);
        return;
      }
    }
    var lean = brakeHeld && speed > 0 && !reduceMotion() ? -.08 : 0;
    ctx.save();
    ctx.translate(footX, footY);
    ctx.rotate(lean);
    ctx.drawImage(trentImg,
      frame % 3 * frameW, Math.floor(frame / 3) * frameH, frameW, frameH,
      -width / 2, -height * 0.94, width, height);
    ctx.restore();
  }

  function drawCartWheels() {
    var wheel = obstacleArt['cart-wheel'];
    if (!imageReady(wheel)) return;
    var phase = reduceMotion() ? 0 : (distance * 4) % 1;
    for (var side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.translate(side * 46, -10);
      if (side < 0) ctx.scale(-1, 1);
      ctx.drawImage(wheel, -8, -16, 16, 33);
      if (speed > .2 && !reduceMotion()) {
        ctx.fillStyle = 'rgba(221,232,240,.19)';
        ctx.fillRect(-4, -12 + phase * 24, 8, 1.7);
      }
      ctx.restore();
    }
  }

  function drawPumpHandle(deckTop, footY) {
    var handle = obstacleArt['pump-handle'];
    if (!imageReady(handle)) return;
    var stroke = reduceMotion() ? 0 : Math.sin(Math.PI * pumpAnim);
    var pivot = deckTop + (footY - deckTop) * .57;
    ctx.drawImage(handle, -37, pivot + stroke * 17 - 12, 74, 21);
  }

  function drawHandcar() {
    var v = visualLane();
    var point = project(distance, v);
    var sc = 0.455 * 1.25;
    var kick = state === 'slip' ? Math.sin(clamp(slipT / 0.42, 0, 1) * Math.PI) : 0;
    var handW = 106;
    var footY = -12;

    var bob = 0;
    if (!reduceMotion() && speed > 0.2) bob = Math.sin(distance * 4.6) * Math.min(1.5, speed * 0.08);
    ctx.save();
    ctx.translate(point.x, point.y + bob);
    if(trainImpact && kick){
      Aftermath.spray(ctx,0,-55,v>CENTER_LANE?1:-1,slipT,1);
      if(!reduceMotion()){
        for(let i=0;i<7;i++){
          const d=i%2?-1:1;
          Aftermath.prop(ctx,i%2?6:8,d*(12+i*8)*slipT*5,-kick*(34+i*14),16+i*3,d*slipT*12);
        }
        ctx.translate(22*kick,-56*kick);
        ctx.rotate(-.55*kick);
      }
    }
    ctx.rotate(slipAngle());
    ctx.scale(sc, sc);

    ctx.fillStyle = 'rgba(30, 40, 52, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 40, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (kick > 0.04) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.42 * kick) + ')';
      ctx.beginPath();
      ctx.ellipse(-28, 2, 14 + kick * 12, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(24, 3, 10 + kick * 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (imageReady(handcarImg)) {
      var handH = handW * handcarImg.naturalHeight / handcarImg.naturalWidth;
      ctx.drawImage(handcarImg, -handW / 2, 6 - handH, handW, handH);
      footY = 6 - handH * 0.38;
      drawCartWheels();
      drawPumpHandle(6 - handH, footY);
    }
    drawTrent(0, footY);
    Front.coat(ctx,0,footY,155,visualTime,3,1,speed>9);
    ctx.restore();
  }

  function drawSnow() {
    var i;
    var f;
    for (i = 0; i < flakes.length; i++) {
      f = flakes[i];
      ctx.fillStyle = 'rgba(255, 255, 255, ' + f.a + ')';
      ctx.beginPath();
      ctx.arc(f.x * VIEW_W, f.y * VIEW_H, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  var lastBark=0;
  function sidingTracks(){
    if(!loadingSpur||distance<FINISH-120)return;
    if(distance>FINISH-88 && visualTime>=lastBark){
      lastBark=visualTime+8;window.TrentSfx?.play('bark',.43,.73);
    }
    const at=project(FINISH,CENTER_LANE);
    const left=visualLane()>CENTER_LANE;
    const x=clamp(at.x+(left?-1:1)*310*at.scale,112,VIEW_W-115);
    const y=at.y+10;
    ctx.save();ctx.translate(x,y);ctx.scale(at.scale,at.scale);
    const car=railPaintings['freight-wagon'];
    const shade=ctx.createRadialGradient(0,0,1,0,0,102);
    shade.addColorStop(0,'#071426');shade.addColorStop(.63,'#13212def');shade.addColorStop(1,'#13212d00');
    ctx.save();ctx.translate(0,-18);ctx.scale(1,.27);
    ctx.fillStyle=shade;ctx.fillRect(-103,-103,206,206);ctx.restore();
    if(imageReady(car))ctx.drawImage(car,-103,-12-206*car.height/car.width,206,206*car.height/car.width);
    for(let i=0;i<9;i++)Winter.paw(ctx,(left?1:-1)*(16+i*10),8+i*8+(i%2)*5,5,left?-.8:.8);
    if(distance>FINISH-43 && visualTime%3.2<2.5){
      for(const a of [-7,7]){ctx.fillStyle='#ffd375';ctx.beginPath();ctx.arc(a,-10,4,0,7);ctx.fill();}
    }
    ctx.restore();
  }
  function drawWorld() {
    CART_Y=siding?339:339-70*clamp(Math.min(distance-280,1270-distance)/30,0,1);
    if (inTunnel()) {
      drawTunnel();
    } else {
      drawSky();
      Front.light(ctx,VIEW_W*.64,HORIZON_Y-4,92,.43,'255,192,118');
      Front.drift(ctx,0,VIEW_W,HORIZON_Y+13,108,visualTime,0,.63);
      if (siding) bridges.forEach(drawBridgeBed);
      drawPaintedTrackside();
      drawRailScenery();
      for(const side of [-1,1]){
        const phase=reduceMotion()?.45:(visualTime*.34+(side+1)*.24)%1;
        Front.air(ctx,2,VIEW_W*(.5+side*.38)+phase*70,HORIZON_Y+69+phase*36,365,79,.62*Math.sin(phase*Math.PI));
      }
      for(let i=Math.ceil((distance-7)/132);i*132-distance<VIEW_DEPTH;i++){
        if(onBridgeBank(i*132))continue;
        const side=i%2?1:-1,p=project(i*132,CENTER_LANE+side,side*167),w=215*p.scale;
        Front.prop(ctx,i%2?2:3,p.x,p.y,w);
        if(i%2===0){
          // Abandoned luggage and a stretcher along the station apron.
          Aftermath.prop(ctx,3,p.x-side*w*.32,p.y+w*.08,w*.39,-.16);
          Aftermath.prop(ctx,7,p.x-side*w*.54,p.y+w*.12,w*.23);
        }
        if(i%2===0)Front.fire(ctx,p.x,p.y-w*.46,w*.39,visualTime);
      }
      flyovers.forEach(drawPlaneAt);
    }
    drawTracks();
    if(!inTunnel()){
      for(let i=Math.ceil((distance-8)/57);i*57<distance+VIEW_DEPTH;i++){
        const side=i%2?1:-1;
        if(onBridgeBank(i*57))continue;
        const p=project(i*57,CENTER_LANE+side,side*97);
        Aftermath.stain(ctx,p.x,p.y,66*p.scale);
        Aftermath.prop(ctx,[8,3,7,1][i%4],p.x,p.y,98*p.scale);
        Aftermath.prop(ctx,2,p.x-side*44*p.scale,p.y,28*p.scale);
      }
    }
    if (siding) bridges.forEach(drawBridgeRails);
    if(!inTunnel())drawTrackside();
    var visible = obstacles.filter(function (ob) { return inView(ob.x); })
      .sort(function (a, b) { return b.x - a.x; });
    visible.forEach(function (ob) { if (ob.x >= distance) drawTrackObstacle(ob); });
    if (!inTunnel()) drawBombs();
    drawTanks();
    drawRailAction();
    if(inTunnel()){
      for(const ob of visible){
        if(ob.cleared||ob.x<distance)continue;
        const p=project(ob.x+ob.w/2,ob.lane);
        ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.scale,p.scale);
        const art=obstacleArt[ob.kind];
        const y=ob.kind==='gap'?-8:imageReady(art)?-(ob.kind==='crate'?62:92)*art.naturalHeight/art.naturalWidth+6:-54;
        if(ob.kind!=='gap')drawTrackGlow(ob.kind,y);
        for(const s of [-1,1])warningLamp(s*(ob.kind==='crate'?24:38),y);
        ctx.restore();
      }
    }
    sidingTracks();
    drawPatrol();
    drawHandcar();
    if(state==='play')Front.radio(3,railTime);
    Front.fragments(ctx,project(distance,visualLane()).x+scrapeSide*40,CART_Y,90,visualTime-scrapeAt);
    for(const b of bridges){
      const behind=distance-b.x;
      if(behind<0||behind>11)continue;
      for(let j=0;j<4;j++){
        const p=project(b.x+j*2,b.lane),age=Math.max(0,behind-j*2);
        Front.prop(ctx,14,p.x,p.y+age*age*4,88*p.scale,age*.14);
        Front.fragments(ctx,p.x,p.y,62,age*.24,true);
      }
    }
    visible.forEach(function (ob) { if (ob.x < distance) drawTrackObstacle(ob); });
    if(!reduceMotion()&&!inTunnel()&&imageReady(sidingPine)){
      // Sweep the low branches across the bottom of the handcar on clear stretches.
      const sweep=distance%211;
      if(sweep<9&&speed>1&&distance>15&&!visible.some(o=>!o.cleared&&o.x>=distance&&o.x<distance+18)){
        const x=(VIEW_W+520)*sweep/9-260;
        ctx.save();ctx.globalAlpha=.72;
        ctx.drawImage(sidingPine,x-198,CART_Y-45,396,660);ctx.restore();
      }
      const phase=(distance%164)/164;
      if(phase>.55){
        const k=(phase-.55)/.45,side=Math.floor(distance/164)%2;
        const w=118+235*k,x=side?VIEW_W-63+k*176:63-k*176;
        ctx.drawImage(sidingPine,x-w/2,VIEW_H+36-w*1.65,w,w*1.85);
      }
    }
    if (!inTunnel()) {
      drawSnow();
      Winter.weather(ctx,VIEW_W,VIEW_H,visualTime);
    }
  }

  function drawVignette() {
    var v = ctx.createRadialGradient(cssW * 0.5, cssH * 0.45, cssW * 0.2, cssW * 0.5, cssH * 0.5, cssW * 0.72);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)');
    v.addColorStop(1, 'rgba(8, 16, 28, 0.28)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  function shakeOffset() {
    if (reduceMotion() || shake <= 0.15) return { x: 0, y: 0 };
    return {
      x: Math.sin(visualTime * 53) * shake,
      y: Math.cos(visualTime * 46) * shake * 0.62
    };
  }

  function render() {
    var jog = shakeOffset();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#16345c';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.setTransform(
      dpr * view.s, 0, 0, dpr * view.s,
      dpr * (view.ox + jog.x * view.s),
      dpr * (view.oy + jog.y * view.s)
    );
    drawWorld();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawVignette();
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    var s;
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    s = Math.min(cssW / VIEW_W, cssH / VIEW_H);
    if (s < 0.01) s = 0.01;
    view.s = s;
    view.ox = (cssW - VIEW_W * s) / 2;
    view.oy = (cssH - VIEW_H * s) / 2;
  }

  function designPoint(event) {
    var rect = canvas.getBoundingClientRect();
    var x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * cssW;
    var y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * cssH;
    return {
      x: (x - view.ox) / view.s,
      y: (y - view.oy) / view.s
    };
  }

  function loop(now) {
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (window.Field?.tick(now, playing(), state==='pause',render)) {
      requestAnimationFrame(loop);
      return;
    }
    if (dt < 0) dt = 0;
    if (playing()) accelerationHintLeft = Math.max(0, accelerationHintLeft - dt);
    if (dt > 0.05) dt = 0.05;
    if (state !== 'pause') {
      visualTime += dt;
      if (!reduceMotion()) updateFlakes(dt);
    }
    // Substep fast travel and let a fatal slip finish before showing game over.
    var remaining = dt;
    while (remaining > 0 && (state === 'play' || state === 'slip')) {
      var step = Math.min(remaining, .02);
      hitProtection = hitProtection > step + 1e-9 ? hitProtection - step : 0;
      if (state === 'play') updatePlay(step);
      else updateSlip(step);
      if (playing()) updateFlyovers(step);
      remaining -= step;
    }
    if (state !== 'pause' && shake > 0) shake = Math.max(0, shake - dt * 24);
    refreshPump();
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
    if (show && (state === 'play' || state === 'slip')) {
      rotateHold = true;
      openPause();
    } else if (!show && rotateHold && state === 'pause') {
      rotateHold = false;
      closePause();
    }
  }

  function fromButton(event) {
    var el = event.target;
    return !!(el && el.closest && el.closest('button'));
  }

  function bindStep(button, dir) {
    button.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      event.preventDefault();
      changeLane(dir);
      button.dataset.skipClick = '1';
    });
    button.addEventListener('click', function () {
      if (button.dataset.skipClick === '1') {
        button.dataset.skipClick = '';
        return;
      }
      changeLane(dir);
    });
    button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }

  bindStep(trackUpBtn, -1);
  bindStep(trackDownBtn, 1);

  pumpBtn.addEventListener('pointerdown', function (event) {
    if (event.button !== 0 || !playing()) return;
    event.preventDefault();
    pumpHeld = true;
    pumpTapLeft = PUMP_TAP_SECONDS;
    pumpId = event.pointerId;
    doPump();
    if (pumpBtn.setPointerCapture) pumpBtn.setPointerCapture(event.pointerId);
  });

  function endPump(event) {
    if (event.pointerId !== pumpId) return;
    pumpHeld = false;
    pumpId = 0;
  }

  pumpBtn.addEventListener('pointerup', endPump);
  pumpBtn.addEventListener('pointercancel', endPump);
  pumpBtn.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  brakeBtn.addEventListener('pointerdown', function (event) {
    if (event.button !== 0 || !playing()) return;
    event.preventDefault();
    brakeHeld = true;
    if (speed > 0 && window.TrentSfx) window.TrentSfx.play('foley-metal-a');
    brakeId = event.pointerId;
    hintDismissed = true;
    if (brakeBtn.setPointerCapture) brakeBtn.setPointerCapture(event.pointerId);
  });

  function endBrake(event) {
    if (event.pointerId !== brakeId) return;
    brakeHeld = false;
    brakeId = 0;
  }

  brakeBtn.addEventListener('pointerup', endBrake);
  brakeBtn.addEventListener('pointercancel', endBrake);
  brakeBtn.addEventListener('lostpointercapture', endBrake);
  brakeBtn.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  canvas.addEventListener('pointerdown', function (event) {
    var p;
    if (event.button !== 0) return;
    if (!playing()) return;
    p = designPoint(event);
    if (p.x > VIEW_W * 0.52) return;
    event.preventDefault();
    dragging = true;
    dragId = event.pointerId;
    dragX = p.x;
    dragAccum = 0;
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
  });

  window.addEventListener('pointermove', function (event) {
    var p;
    if (!dragging || event.pointerId !== dragId) return;
    p = designPoint(event);
    if (!playing()) {
      dragX = p.x;
      dragAccum = 0;
      return;
    }
    dragAccum += p.x - dragX;
    dragX = p.x;
    while (dragAccum >= 42) {
      dragAccum -= 42;
      changeLane(1);
    }
    while (dragAccum <= -42) {
      dragAccum += 42;
      changeLane(-1);
    }
  });

  function endDrag(event) {
    if (!dragging || event.pointerId !== dragId) return;
    dragging = false;
    dragId = 0;
    dragAccum = 0;
  }

  window.addEventListener('pointerup', function (event) {
    endPump(event);
    endBrake(event);
    endDrag(event);
  });
  window.addEventListener('pointercancel', function (event) {
    endPump(event);
    endBrake(event);
    endDrag(event);
  });
  canvas.addEventListener('contextmenu', function (event) { event.preventDefault(); });

  window.addEventListener('keydown', function (event) {
    var key = event.key;
    if (key === 'Escape') {
      event.preventDefault();
      if (state === 'play' || state === 'slip') openPause();
      else if (state === 'pause') closePause();
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown' || key === 'w' || key === 'W' || key === 's' || key === 'S') {
      if (playing()) {
        event.preventDefault();
        if (!event.repeat) changeLane(key === 'ArrowLeft' || key === 'ArrowUp' || key === 'w' || key === 'W' ? -1 : 1);
      }
      return;
    }
    if (event.code === 'Space' || key === ' ') {
      if (fromButton(event)) return;
      event.preventDefault();
      if (event.repeat || !playing()) return;
      spaceHeld = true;
      pumpTapLeft = PUMP_TAP_SECONDS;
      doPump();
    }
  });

  window.addEventListener('keyup', function (event) {
    if (event.code === 'Space' || event.key === ' ') spaceHeld = false;
  });

  window.addEventListener('blur', function () {
    brakeHeld = false;
    brakeId = 0;
    pumpHeld = false;
    spaceHeld = false;
    dragging = false;
    dragAccum = 0;
    pumpId = 0;
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) return;
    pumpHeld = false;
    spaceHeld = false;
    dragging = false;
    openPause();
  });
  window.addEventListener('pagehide', function () {
    pumpHeld = false;
    spaceHeld = false;
    dragging = false;
    openPause();
  });

  document.addEventListener('touchmove', function (event) {
    var el = event.target;
    if (el && el.closest && el.closest('.sheet')) return;
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', function (event) {
    event.preventDefault();
  });

  document.getElementById('start').addEventListener('click', beginRun);
  document.getElementById('resume').addEventListener('click', closePause);
  document.getElementById('restart').addEventListener('click', restartLine);
  document.getElementById('retry').addEventListener('click', beginRun);
  document.getElementById('retry-lose').addEventListener('click', restartLine);
  pauseBtn.addEventListener('click', function () {
    if (state === 'play' || state === 'slip') openPause();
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

  refreshTrackButtons();
  renderHud();
  resize();
  syncPortrait();
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
