/* Chapter 10 — The Chimney Road. Painted sprites live in art/. */
'use strict';

(function () {
  var canvas = document.getElementById('roofs');
  var ctx = canvas.getContext('2d');
  var roadEl = document.getElementById('road');
  var fallsEl = document.getElementById('falls');
  var pauseBtn = document.getElementById('pause');
  var hintEl = document.getElementById('hint');
  var startSheet = document.getElementById('start-sheet');
  var pauseSheet = document.getElementById('pause-sheet');
  var winSheet = document.getElementById('win-sheet');
  var loseSheet = document.getElementById('lose-sheet');
  var boardingSheet = document.getElementById('boarding-sheet');
  var boardingHint = document.getElementById('boarding-hint');
  var winTimeEl = document.getElementById('win-time');
  var portraitEl = document.getElementById('portrait');
  var statusEl = document.getElementById('status');
  var levelParams = new URLSearchParams(location.search);
  var stage = levelParams.get('stage') || (location.hash === '#final-fight' ? 'final-fight' : null);
  var finalFightOnly = stage === 'final-fight';
  var eaves = stage === 'the-eaves';
  var flags = stage === 'above-the-lanterns';
  var objectives = [];
  var lanternDescent = [];
  var objectiveNoticeUntil = 0;
  var objectiveNotice = '';

  var VIEW_W = 844;
  var VIEW_H = 390;
  var FALL_INVINCIBILITY = 3;
  var FALL_STREET_CUT = .42;
  var FALL_IMPACT = .78;
  var FALL_DURATION = 1.64;
  const MACK_CHANCE = eaves || flags ? .15 : .30;
  const CATCH_AT = FALL_STREET_CUT + 1.32;
  const BOUNCE_END = CATCH_AT + .58;
  const rescueLedges = [];
  var WORLD_W = 8580;
  var WORLD_TOP = -620;
  var WORLD_BOTTOM = 1120;
  /* Main path is a chain of roofs. role "end" is a dead end: the way on
     is back the way you came. A fall returns you to the last main roof. */
  var PLATFORMS = [
    { x: 0, y: 300, w: 500, name: 'The first roof', role: 'main' },
    { x: 630, y: 348, w: 380, name: 'The lower eave', role: 'main' },
    { x: 560, y: 198, w: 240, name: 'The cold chimney', role: 'end', cap: 'right' },
    { x: 1120, y: 290, w: 340, name: 'The snow step', role: 'main' },
    { x: 1580, y: 248, w: 420, name: 'The broken span', role: 'main' },
    { x: 1760, y: 408, w: 200, name: 'The alley roof', role: 'end', cap: 'right' },
    { x: 1780, y: 558, w: 160, name: 'The dark well', role: 'end', cap: 'right' },
    { x: 2120, y: 220, w: 620, name: 'The long roof', role: 'main' },
    { x: 2460, y: 70, w: 300, name: 'The high gutter', role: 'main' },
    { x: 2360, y: -80, w: 200, name: 'The capped stack', role: 'end', cap: 'right' },
    { x: 2880, y: 24, w: 380, name: 'The ridge', role: 'main' },
    { x: 3380, y: 190, w: 360, name: 'The drop roof', role: 'main' },
    { x: 3220, y: 340, w: 400, name: 'The cellar run', role: 'end', cap: 'left' },
    { x: 3340, y: 490, w: 220, name: 'The sealed hatch', role: 'end', cap: 'left' },
    { x: 3860, y: 190, w: 400, name: 'The lantern roof', role: 'main' },
    { x: 4380, y: 140, w: 680, name: 'The chimney row', role: 'main' },
    { x: 4460, y: -10, w: 300, name: 'The false stair', role: 'end', cap: 'right' },
    { x: 5180, y: 86, w: 320, name: 'The north eave', role: 'main' },
    { x: 5600, y: 10, w: 360, name: 'The high slate', role: 'main' },
    { x: 5480, y: 170, w: 320, name: 'The broken gutter', role: 'end', cap: 'left' },
    { x: 6080, y: 48, w: 700, name: 'The snowball roof', role: 'main' },
    { x: 6560, y: 228, w: 520, name: 'The low road', role: 'main' },
    { x: 7200, y: 176, w: 460, name: 'The narrow cap', role: 'main' },
    { x: 7220, y: 26, w: 120, name: 'The short stack', role: 'end', cap: 'right' },
    { x: 7780, y: 236, w: 260, name: 'The last eave', role: 'main' },
    { x: 285, y: 166, w: 152, name: 'The upper landing', role: 'end' },
    { x: 430, y: 458, w: 235, name: 'The garden roof', role: 'end' },
    { x: 870, y: 88, w: 192, name: 'The frozen dormer', role: 'end', cap: 'left' },
    { x: 980, y: 490, w: 288, name: 'The coal shed', role: 'end' },
    { x: 1300, y: 152, w: 198, name: 'The split gable', role: 'end' },
    { x: 1930, y: 339, w: 226, name: 'The alley crossing', role: 'end' },
    { x: 2055, y: 94, w: 190, name: 'The watch ledge', role: 'end' },
    { x: 2670, y: 333, w: 245, name: 'The bakery eave', role: 'end' },
    { x: 2740, y: -86, w: 184, name: 'The high ridge', role: 'end', cap: 'right' },
    { x: 3100, y: 142, w: 188, name: 'The narrow junction', role: 'end' },
    { x: 3710, y: 372, w: 205, name: 'The curving gutter', role: 'end' },
    { x: 4000, y: 58, w: 217, name: 'The lantern walk', role: 'end' },
    { x: 4250, y: 286, w: 267, name: 'The stable roofs', role: 'end' },
    { x: 4820, y: -91, w: 221, name: 'The shuttered loft', role: 'end', cap: 'right' },
    { x: 5015, y: 222, w: 229, name: 'The lower crossing', role: 'end' },
    { x: 5360, y: -52, w: 193, name: 'The high passage', role: 'end' },
    { x: 5840, y: 139, w: 233, name: 'The winter steps', role: 'end' },
    { x: 5900, y: -116, w: 184, name: 'The frozen crown', role: 'end', cap: 'left' },
    { x: 6700, y: 116, w: 279, name: 'The branch roof', role: 'end' },
    { x: 6900, y: 375, w: 314, name: 'The snowbound annex', role: 'end' },
    { x: 7550, y: 41, w: 214, name: 'The upper run', role: 'end' },
    { x: 7685, y: 373, w: 230, name: 'The roof below the sleigh', role: 'end' },
    { x: 8160, y: 260, w: 420, name: 'The sleigh roof', role: 'main', goal: true }
  ];
  if (eaves || flags) {
    WORLD_W = 2970;
    document.getElementById('roof-stage-title').textContent = eaves ? 'The Eaves' : 'Above the Lanterns';
    document.getElementById('roof-win-title').textContent = eaves ? 'Sleigh boarded' : 'Junction roof reached';
    document.getElementById('roof-objective').textContent = eaves
      ? 'Follow the yellow arrow to the lantern, then board the sleigh.'
      : 'Follow the yellow arrows to all three flags, then reach the junction roof.';
    PLATFORMS = [
      { x: 0, y: 300, w: 386, name: 'First roof', role: 'main' },
      { x: 428, y: 372, w: 315, name: 'Lower gutter', role: 'main' },
      { x: 540, y: 528, w: 335, name: 'Coach house', role: 'main' },
      { x: 916, y: 452, w: 350, name: 'Snowbound eave', role: 'main', cap: 'right' },
      { x: 1330, y: 338, w: 353, name: 'Covered walkway', role: 'main' },
      { x: 1720, y: 312, w: 447, name: 'Junction approach', role: 'main' },
      { x: 2185, y: 264, w: 335, name: 'North dormer', role: 'main', cap: 'left' },
      { x: 2520, y: 239, w: 450, name: 'Junction roof', role: 'main', goal: true }
    ];
    if (eaves) {
      PLATFORMS[0].cap = 'right';
      PLATFORMS[1] = { x: 520, y: -184, w: 260, name: 'The practice landing', role: 'main' };
      WORLD_W *= 2;
      var sleighRoof = PLATFORMS.pop();
      sleighRoof.x = WORLD_W - sleighRoof.w;
      sleighRoof.name = 'The sleigh roof';
      PLATFORMS.push(
        { x: 2580, y: 250, w: 345, name: 'Bellmaker’s roof', role: 'main' },
        { x: 3010, y: 283, w: 380, name: 'Icy tiles', role: 'main' },
        { x: 3470, y: 238, w: 335, name: 'The high shutters', role: 'main' },
        { x: 3890, y: 292, w: 430, name: 'Windward roof', role: 'main' },
        { x: 4400, y: 352, w: 345, name: 'The snow terrace', role: 'main' },
        { x: 4820, y: 294, w: 320, name: 'The glass ridge', role: 'main' },
        { x: 5225, y: 250, w: 210, name: 'The sleigh approach', role: 'main' },
        sleighRoof
      );
      lanternDescent = [
        { x: 906, y: 610, w: 220, name: 'The lower gutter walk', role: 'end' },
        { x: 638, y: 692, w: 236, name: 'The snowbound gallery', role: 'end' },
        { x: 902, y: 774, w: 256, name: 'The alley eave', role: 'end' }
      ];
      PLATFORMS.push.apply(PLATFORMS, lanternDescent);
      objectives = [{ x: 1057, y: lanternDescent[2].y, roof: PLATFORMS.length - 1 }];
    }
    else {
      // The wide roofs form the route without the added terraces or narrow stairs.
      PLATFORMS[3].y = 430;
      PLATFORMS[4].y = 353;
      PLATFORMS.splice(7, 0,
        { x: 360, y: 244, w: 627, name: 'Bell tower step', role: 'end' },
        { x: 1035, y: 166, w: 375, name: 'Bell tower ridge', role: 'end' },
        { x: 1485, y: 208, w: 332, name: 'Dormer walk', role: 'end' },
        { x: 1360, y: 488, w: 676, name: 'Lower lantern walk', role: 'end' });
      objectives = [{ x: 1185, y: 166 }, { x: 1850, y: 488 }];
    }
  }
  if (flags) {
    var extension = PLATFORMS.map(function (roof) {
      return Object.assign({}, roof, { x: roof.x + WORLD_W, name: 'Far ' + roof.name });
    });
    PLATFORMS[PLATFORMS.length - 1].goal = false;
    PLATFORMS = PLATFORMS.concat(extension);
    objectives[1].x += WORLD_W;
    WORLD_W *= 2;
    var baseRoofs = PLATFORMS.slice(0, PLATFORMS.length / 2);
    var onwardWave = [0, 20, -16, 18, -22, 14, 10, -12];
    var onward = baseRoofs.map(function (src, index) {
      var edge = index === 0 || index === baseRoofs.length - 1;
      var roof = {
        x: src.x + WORLD_W,
        y: src.y + (edge ? 0 : onwardWave[index % onwardWave.length]),
        w: src.w,
        name: 'Onward ' + src.name,
        role: src.role,
        cap: src.cap || null,
        goal: false
      };
      // Drop the coach house so its chimney cap is a jump below the gutter.
      if (src.name === 'Coach house') roof.y += 28;
      return roof;
    });
    var onwardGoal = onward.reduce(function (best, roof) {
      return roof.role === 'main' && roof.x + roof.w > best.x + best.w ? roof : best;
    }, onward[0]);
    PLATFORMS.forEach(function (roof) { roof.goal = false; });
    onwardGoal.goal = true;
    onwardGoal.name = 'The far junction';
    var flagHost = onward.filter(function (roof) {
      return roof.role === 'main' && roof !== onwardGoal;
    })[2];
    objectives.push({ x: flagHost.x + 52, y: flagHost.y });
    PLATFORMS = PLATFORMS.concat(onward);
    WORLD_W = Math.max.apply(null, PLATFORMS.map(function (roof) { return roof.x + roof.w; })) + 24;
  }
  var extraChimneys = {
    'Bellmaker’s roof': 0.46,
    'Icy tiles': 0.58,
    'The high shutters': 0.4,
    'Windward roof': 0.66,
    'The snow terrace': 0.5,
    'The glass ridge': 0.36,
    'Coach house': 0.5,
    'Covered walkway': 0.62,
    'Junction approach': 0.42,
    'Bell tower step': 0.55,
    'Dormer walk': 0.4,
    'Lower lantern walk': 0.33,
    'The lower eave': 0.62,
    'The snow step': 0.44,
    'The broken span': 0.7,
    'The long roof': 0.78,
    'The ridge': 0.36,
    'The lantern roof': 0.58,
    'The chimney row': 0.74,
    'The snowball roof': 0.28,
    'The low road': 0.66,
    'The garden roof': 0.48,
    'The coal shed': 0.52,
    'The alley crossing': 0.4,
    'The bakery eave': 0.57,
    'The lantern walk': 0.45,
    'The stable roofs': 0.6,
    'The winter steps': 0.42,
    'The branch roof': 0.5,
    'The snowbound annex': 0.38,
    'The upper run': 0.55
  };
  PLATFORMS.forEach(function (roof) {
    if (roof.cap || roof.goal || roof.w < 150) return;
    var base = roof.name.replace(/^Onward /, '').replace(/^Far /, '');
    if (base === 'First roof' || base === 'The first roof' || base === 'The sleigh roof' || base === 'The sleigh approach' || base === 'The practice landing') return;
    if (Object.prototype.hasOwnProperty.call(extraChimneys, base)) roof.cap = extraChimneys[base];
  });
  var escapeMode = !eaves && !flags;
  var expansion = null;
  var tierAnchors = PLATFORMS.filter(function (roof) { return roof.role === 'main'; }).map(function (roof) {
    return { x: roof.x, y: roof.y, w: roof.w };
  });
  if (!eaves) {
    WORLD_W = Math.round(WORLD_W * (escapeMode ? 1.5 : 1));
    expansion = window.TrentRoofExpansion(PLATFORMS, objectives, { flags: flags, width: WORLD_W });
    WORLD_TOP = expansion.top; WORLD_BOTTOM = expansion.bottom;
  }
  tierAnchors.forEach(function (roof) {
    if (escapeMode) { roof.x *= 1.5; roof.w *= 1.5; }
    if (!eaves) roof.y = 300 + (roof.y - 300) * expansion.scale;
  });
  if (eaves) {
    PLATFORMS.forEach(function (roof) { roof.permanent = true; });
    window.TrentAddRoofTiers(PLATFORMS, tierAnchors, WORLD_W);
  }
  if (!escapeMode) window.TrentAddBombHole(PLATFORMS, authoredRoof(eaves ? 5 : 19));
  var crossings = window.TrentRoofCrossings(PLATFORMS, tierAnchors, objectives, eaves ? 1 : flags ? 2 : 3);
  WORLD_W += crossings.width;
  if (eaves) {
    var tallest = Math.max.apply(null, crossings.sections.map(function (c) { return c.height; }));
    WORLD_TOP -= tallest;
    WORLD_BOTTOM += tallest;
  }
  var GOAL = PLATFORMS.findIndex(function (roof) { return roof.goal; });
  // Keep the old landing as the last safe return before a split skyline.
  // Only the new boarding roof adds a checkpoint. Upper and lower ledges
  // share horizontal space so players can drop out of a missed swing.
  const bellLanding=PLATFORMS[GOAL];
  const destinationName=bellLanding.name;
  bellLanding.name='Bell tower approach';
  bellLanding.goal=false;
  bellLanding.permanent=true;
  const relaySteps=eaves?[85,165,85,0]:flags?[90,175,85,155,75,0]:[85,160,80,0,85,165,80,0];
  let relayX=bellLanding.x+bellLanding.w;
  for(const [i,rise] of relaySteps.entries()){
    const w=i%2?230:185;
    const x=relayX+(i%2?90:70);
    const y=bellLanding.y-rise;
    const span={x,y,w,name:'Bell relay '+(i+1),role:'relay',relay:true,permanent:true};
    PLATFORMS.push(span);
    tierAnchors.push({x,y,w});
    if(i%2===1 && rise>100){
      PLATFORMS.push({x:x-40,y:bellLanding.y+35,w:w+65,name:'Bell gallery',role:'relay',relay:true,permanent:true});
    }
    relayX=x+w;
  }
  GOAL=PLATFORMS.length;
  PLATFORMS.push({...bellLanding,name:destinationName,x:relayX+72,goal:true,w:Math.max(450,bellLanding.w),cap:null});
  WORLD_W=PLATFORMS[GOAL].x+PLATFORMS[GOAL].w+24;
  var finalApproach = escapeMode ? PLATFORMS[GOAL].w : 0;
  if (finalApproach) {
    PLATFORMS[GOAL].w += finalApproach;
    WORLD_W += finalApproach;
  }
  PLATFORMS.forEach(function (roof, index) {
    if (roof.cap) roof.chimneyHeight = 108 * (index % 2 ? 3 : 2);
    roof.drawDepth = 55;
    PLATFORMS.forEach(function (lower) {
      if (lower.y > roof.y && lower.x < roof.x + roof.w && lower.x + lower.w > roof.x) {
        roof.drawDepth = Math.min(roof.drawDepth, lower.y - roof.y);
      }
    });
  });
  if (eaves) PLATFORMS[0].chimneyHeight = 324;
  var SEARCH_SWEEP = 3;
  var SEARCH_BREAK = 5;
  var SEARCHLIGHTS = [];
  var mainRoofs = tierAnchors.slice().sort(function (a, b) { return a.x - b.x; });
  var openingIndex = 0;
  for (var opening = 1; opening < mainRoofs.length; opening++) {
    var before = mainRoofs[opening - 1], after = mainRoofs[opening];
    var leftEdge = before.x + before.w, gap = after.x - leftEdge;
    if (eaves && opening === 1) continue;
    if (gap < 30 || gap > 230) continue;
    if (openingIndex++ % 3 !== 0) continue;
    var lightX = leftEdge + gap / 2;
    var sourceY = Math.max(before.y, after.y) + 230;
    PLATFORMS.forEach(function (lower) {
      if (lower.y > Math.max(before.y, after.y) + 60 && lightX >= lower.x && lightX <= lower.x + lower.w) {
        sourceY = Math.min(sourceY, lower.y - 60);
      }
    });
    SEARCHLIGHTS.push({ left: leftEdge, right: after.x, x: lightX,
      y: sourceY, top: Math.min(before.y, after.y) - 360,
      labelY: Math.min(before.y, after.y) - 78, phase: SEARCHLIGHTS.length * 1.7 });
  }
  var ROOF_BLOCKS = PLATFORMS.map(function (roof, index) {
    if (roof.permanentRoute || (index % 4 === 0 && index !== 4) || index === GOAL ||
        (eaves && (index <= 2 || lanternDescent.includes(roof)))) return null;
    var height = 26 + (index % 3) * 7;
    var width = eaves ? height * .98 : Math.min(44, roof.w * .18);
    return { x: roof.x + roof.w * (roof.relay ? .20 : .58), y: roof.y - height, w: width, h: height, bottom: roof.y, roof: index };
  }).filter(Boolean);
  var SLEIGH_X = PLATFORMS[GOAL].x + finalApproach + 250;
  var SLEIGH_W = 168;
  var GUARD_X = SLEIGH_X - 100;
  var bossBeaten = false;
  var fight = escapeMode ? window.TrentBoxing.create({ onWin: function () { bossBeaten = true; win(); } }) : null;
  var fallingBomb = null, bombNext = 3, roofBlasts = [];
  let landingSnow=null;
  function drawLandingSnow(){
    if(!landingSnow || reduceMotion())return;
    const t=played-landingSnow.at;
    if(t<0 || t>.78)return;
    ctx.save();
    for(let i=0;i<26;i++){
      const side=i%2?1:-1;
      const x=landingSnow.x-camX+side*(6+t*(43+i%7*16));
      const y=landingSnow.y-camY+t*(254*t-56-i%5*21);
      ctx.globalAlpha=(1-t/.78)*.87;
      ctx.fillStyle=i%3?'#f6fcff':'#b0c8e6';
      ctx.beginPath();ctx.arc(x,y,1+i%3,0,7);ctx.fill();
    }
    ctx.restore();
  }
  if (escapeMode) {
    document.getElementById('roof-objective').textContent = 'Jump up the side roofs or climb the chimneys. Leave cracking roofs fast. Reach Hitler at the sleigh.';
  }
  var ICE_PATCHES = [];
  var WIND_ZONES = [];
  var LANTERNS = [];
  var SNOW_ROUTES = [];
  var GRAV = 1480;
  var JUMP = -630;
  var HOP = -420;
  var RUN = 260;
  var LONG = 7;
  var BALLS = 20;
  var smokeStacks = eaves ? [
    { roof: authoredRoof(3), offset: 0.5, phase: 0 },
    { roof: authoredRoof(6), offset: 0.82, phase: 1.9 }
  ] : flags ? [
    { roof: authoredRoof(3), offset: 0.4, phase: 0 },
    { roof: authoredRoof(6), offset: 0.8, phase: 1.9 }
  ] : [
    { roof: widestRoofSection(11), offset: 0.5, phase: 0 },
    { roof: widestRoofSection(18), offset: 0.5, phase: 1.9 }
  ];
  if (escapeMode) {
    ROOF_BLOCKS = [{
      x: PLATFORMS[0].x + 48, y: PLATFORMS[0].y - 26, w: 26, h: 26,
      bottom: PLATFORMS[0].y, roof: 0
    }];
  }
  PLATFORMS.forEach(function (roof) {
    if (!roof.cap || roof.cap === 'left' || roof.cap === 'right') return;
    var x = capX(roof);
    var top = roof.y - roof.chimneyHeight;
    var pierces = PLATFORMS.some(function (other) {
      if (other === roof) return false;
      var foot = x + 21;
      if (foot < other.x + 10 || foot > other.x + other.w - 10) return false;
      return other.y < roof.y - 6 && other.y > top + 6;
    });
    if (pierces) roof.cap = null;
  });
  assignRoofHazards();
  // Assign the original hazards first so a new crossing never reshuffles the
  // tutorial, marker roofs, bomb sections or snowball patrols.
  crossings.sections.forEach(function (section, i) {
    var base = section.base, crest = section.crest;
    var ledges = [base, section.turn, section.step, crest].filter(Boolean);
    PLATFORMS.push.apply(PLATFORMS, ledges);
    var phase = i * 1.17;
    var reverse = !section.up;
    // Leave a full landing on both sides of each wide upper crossing.
    if (escapeMode && crest.w >= 540) {
      window.TrentAddBombHole(PLATFORMS, crest, 84);
      const gap = PLATFORMS[PLATFORMS.length - 2];
      gap.permanentRoute = false;
      if (reverse) section.crest = crest = PLATFORMS[PLATFORMS.length - 1];
    }
    function crate(roof, offset) {
      ROOF_BLOCKS.push({ roof: PLATFORMS.indexOf(roof), x: roof.x + roof.w * offset - 18,
        y: roof.y - 32, w: 36, h: 32, bottom: roof.y });
    }
    // Keep the rungs and the return jump clear. Alternate the exposed end
    // of each crossing between rolling snow, gusts and a swinging lantern.
    var blockPosition = section.lateTurn ? .55 : .64;
    crate(base, reverse ? 1 - blockPosition : blockPosition);
    ICE_PATCHES.push(stripOn(base, reverse ? .57 : .13, section.lateTurn ? 98 : 140, phase));
    if (i % 3 === 0) SNOW_ROUTES.push({ from: crest, to: crest });
    else if (i % 3 === 1) LANTERNS.push(crest);
    else WIND_ZONES.push(stripOn(crest, .37, 122, phase));
    if (!flags || i % 3 !== 2) crate(crest, reverse ? .66 : .34);
    if (escapeMode || (eaves && i % 2)) {
      ICE_PATCHES.push(stripOn(section.step || section.turn, .38, 72, phase));
    }
  });

  if (escapeMode) {
    // Thin the swings in travel order, keeping the switchbacks clear.
    LANTERNS = LANTERNS.filter(r=>!r.crossing).sort((a,b)=>a.x-b.x)
      .filter((roof,i)=>i%4===0);
    // Add the side streets after hazard assignment. Keep the old chimney
    // landings, patrols and bomb targets in their original positions.
    for (const section of crossings.sections) {
      const {base,turn,step,lateTurn}=section;
      function shelf(left,right,y) {
        const roof={x:section.x+left,w:right-left,y,name:base.name+' eaves',
          role:'eaves',crossing:true,permanent:true,permanentRoute:true,drawDepth:45};
        PLATFORMS.push(roof);
        return roof;
      }
      if (section.up) {
        // Divide each chimney climb into three ordinary jumps.
        const rise=(base.y-turn.y)/3;
        section.sidePath=[
          shelf(39,269,base.y-rise),
          shelf(lateTurn?94:160,lateTurn?324:390,base.y-2*rise),
          turn,
          shelf(lateTurn?317:225,lateTurn?547:455,turn.y-rise),
          shelf(336,566,turn.y-2*rise)
        ];
      } else {
        // Walk off the right edge for a broad catch ledge. The old
        // drop back towards the stack stays open to the left.
        section.sidePath=[
          shelf(534,764,base.y-139)
        ];
      }
    }
  }

  var climbImg = new Image();
  var climbHoldsImg = new Image();
  var roofBreakImg = new Image();
  roofBreakImg.src = 'art/painted-roof-break.webp';
  climbHoldsImg.src = 'art/painted-climb-holds.webp';
  var bombImg = new Image();
  bombImg.src = 'art/painted-bomb.webp';
  var projectorImg = new Image();
  climbImg.src = 'art/trent-climbing-painted.webp';
  projectorImg.src = 'art/painted-searchlight.webp';
  var panoramaImg = new Image();
  var streetImg = new Image();
  var timberHouse = new Image();
  var streetBand = null;
  streetImg.src = '../holding-camp/art/brawl-yard.webp';
  timberHouse.src = '../white-rail/art/painted-hut.webp';
  var roofImg = new Image();
  var trentImg = new Image();
  const mackRun = new Image(), trampoline = new Image();
  mackRun.src = '../chapter-2/art/painted-mac-stride.webp';
  trampoline.src = 'art/mack-trampoline.webp';
  var fallImg = new Image();
  var impactStreetImg = new Image();
  var sleighImg = new Image();
  var crateImg = new Image();
  panoramaImg.src = 'art/panorama.webp';
  var eavesBeam = new Image();
  eavesBeam.src = 'art/eaves-beam.webp';
  roofImg.src = 'art/roof.webp';
  trentImg.src = 'art/painted-trent-roof-hd.webp?v=painted-rooftop-2';
  fallImg.src = 'art/painted-trent-fall.webp';
  impactStreetImg.src = 'art/painted-impact-street.webp';
  sleighImg.src = 'art/sleigh.webp';
  crateImg.src = 'art/crate.webp';
  var rooftopArt = {};
  var presentImg = new Image();
  if (eaves) presentImg.src = '../wrapping-line/art/present-ribbon.webp';
  ['chimney', 'roof-crate', 'snowball', 'icicle', 'lantern', 'smoke', 'flag'].forEach(function (name) {
    var image = new Image();
    image.src = 'art/painted-' + name + '.webp';
    rooftopArt[name] = image;
  });

  function paintedProp(name, x, y, width, height) {
    var image = rooftopArt[name];
    if (!imageReady(image)) return false;
    ctx.drawImage(image, x, y, width, height);
    return true;
  }


  var state = 'title';
  var fallScene = null, roofMarks = [];
  var cssW = 844;
  var cssH = 390;
  var dpr = 1;
  var view = { s: 1, ox: 0, oy: 0, jumpLeft: 710, jumpTop: 298 };
  var played = 0;
  var victorySent = false;
  var boardingWarned = false;
  var tutorialReachedTop = false;
  var tutorialAttempt = false;
  var tutorialDoubleJumpHint = false;
  var tutorialPassed = false;
  var rotateHold = false;
  var visualTime = 0;
  var lastFrame = 0;
  var shake = 0;
  var falls = 0;
  var RETRY_LIMIT = window.Field?.retryLimit ?? 3;
  var cp = 0;
  var stood = 0;
  var body = { x: 96, y: 300, vx: 0, vy: 0, face: 1, ground: true, runT: 0, climbing: false, climbT: 0 };
  var climbRoof = null;
  var climbSide = -1;
  var grabDelay = 0;
  var held = { left: false, right: false, climb: false, down: false };
  var stepDirection = 0;
  var stepTime = 0;
  var jumpQueued = 0;
  var coyote = 0;
  var jumpBonus = (window.TrentMissionBonus || 0) * 0.04;
  var airJumps = 1;
  var airBuffer = 0;
  var hurt = 0;
  // Damage protection alone cannot stop a gust from sweeping a rescue off a ledge.
  const RESCUE_FOOTING = 1;
  let footingUntil = 0;
  var camX = 0;
  var camY = 0;
  var lookDown = 0;
  var camSnap = true;
  var cratePrev = 0;
  var onCrate = false;
  var flakes = [];
  var fi;

  for (fi = 0; fi < 42; fi++) {
    flakes.push({
      x: Math.random() * VIEW_W,
      y: Math.random() * VIEW_H,
      v: 16 + Math.random() * 22,
      r: 1 + Math.random() * 1.5,
      drift: Math.random() * 12 - 6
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

  function clamp(v, a, b) {
    if (v < a) return a;
    if (v > b) return b;
    return v;
  }

  function spawnX(roof) {
    if (roof.crossing && roof.cap) return capX(roof) + (roof.cap === 'right' ? -52 : 94);
    return roof.x + Math.min(96, Math.max(48, roof.w * 0.22));
  }

  function hazardRoof(kind) {
    return widestRoofSection({ crate: eaves ? 7 : flags ? 4 : LONG,
      snowball: eaves ? 9 : flags ? 5 : BALLS,
      lantern: eaves ? 13 : flags ? 10 : 14, ice1: flags ? 4 : 10, ice2: flags ? 6 : 22 }[kind]);
  }

  function authoredRoof(index) {
    return PLATFORMS.find(function (roof) { return roof.originalIndex === index; }) || PLATFORMS[index] || PLATFORMS[0];
  }

  function widestRoofSection(index) {
    var original = authoredRoof(index);
    return PLATFORMS.reduce(function (widest, roof) {
      return roof.name === original.name && roof.w > widest.w ? roof : widest;
    }, original);
  }

  function roofStrip(index, offset, width, phase) {
    var roof = widestRoofSection(index);
    var left = roof.w * offset;
    return { roof: roof, x: roof.x + left, y: roof.y, w: Math.min(width, roof.w - left - 14), phase: phase };
  }

  function stripOn(roof, offset, width, phase) {
    var left = Math.max(12, roof.w * offset);
    var span = Math.min(width, roof.w - left - 14);
    if (span < 36) {
      left = 12;
      span = roof.w - 26;
    }
    if (span < 36) return null;
    return { roof: roof, x: roof.x + left, y: roof.y, w: span, phase: phase || 0 };
  }

  function sameRoofFamily(roof) {
    return PLATFORMS.filter(function (other) { return other.name === roof.name; });
  }

  function assignRoofHazards() {
    var occupied = [];
    function mark(roof) {
      if (roof && occupied.indexOf(roof) < 0) occupied.push(roof);
    }
    function open(roof) { return occupied.indexOf(roof) < 0; }
    function addIce(roof) {
      var patch = stripOn(roof, 0.18, Math.min(190, roof.w * 0.46), ICE_PATCHES.length * 0.7);
      if (!patch) return false;
      ICE_PATCHES.push(patch);
      return true;
    }
    function addWind(roof) {
      var zone = stripOn(roof, 0.22, Math.min(210, roof.w * 0.5), WIND_ZONES.length * 1.1);
      if (!zone) return false;
      WIND_ZONES.push(zone);
      return true;
    }
    function addLantern(roof) {
      if (LANTERNS.indexOf(roof) >= 0) return false;
      LANTERNS.push(roof);
      return true;
    }
    function dropBlocks(roof) {
      ROOF_BLOCKS = ROOF_BLOCKS.filter(function (block) { return PLATFORMS[block.roof] !== roof; });
    }

    mark(PLATFORMS[0]);
    mark(PLATFORMS[GOAL]);
    lanternDescent.forEach(mark);
    if (eaves && PLATFORMS[1]) mark(PLATFORMS[1]);
    smokeStacks.forEach(function (stack) {
      sameRoofFamily(stack.roof).forEach(mark);
    });
    PLATFORMS.forEach(function (roof) {
      if (!roof.permanent) mark(roof);
      if (roof.cap) mark(roof);
    });
    if (!escapeMode) {
      mark(hazardRoof('crate'));
      objectives.forEach(function (item) {
        PLATFORMS.forEach(function (roof) {
          if (Math.abs(roof.y - item.y) < 1 && item.x >= roof.x && item.x <= roof.x + roof.w) mark(roof);
        });
      });
    }

    var snowPool = PLATFORMS.filter(function (roof) {
      return open(roof) && roof.permanent !== false && roof.w >= 160;
    }).sort(function (a, b) { return a.x - b.x; });
    var snowUsed = [];
    var snowPairs = [];
    var snowIndex;
    var partnerIndex;
    for (snowIndex = 0; snowIndex < snowPool.length && snowPairs.length < 3; snowIndex++) {
      if (snowUsed.indexOf(snowPool[snowIndex]) >= 0) continue;
      var partner = null;
      var bestGap = 1e9;
      for (partnerIndex = 0; partnerIndex < snowPool.length; partnerIndex++) {
        if (partnerIndex === snowIndex || snowUsed.indexOf(snowPool[partnerIndex]) >= 0) continue;
        var gap = snowPool[partnerIndex].x - (snowPool[snowIndex].x + snowPool[snowIndex].w);
        var rise = Math.abs(snowPool[partnerIndex].y - snowPool[snowIndex].y);
        if (gap < -20 || gap > 900 || rise > 700) continue;
        if (gap < bestGap) {
          bestGap = gap;
          partner = snowPool[partnerIndex];
        }
      }
      if (!partner) continue;
      snowPairs.push({ from: snowPool[snowIndex], to: partner });
      snowUsed.push(snowPool[snowIndex], partner);
    }
    snowPool.forEach(function (roof) {
      if (snowPairs.length >= 3 || snowUsed.indexOf(roof) >= 0) return;
      snowPairs.push({ from: roof, to: roof });
      snowUsed.push(roof);
    });
    snowPairs.slice(0, 3).forEach(function (pair) {
      SNOW_ROUTES.push(pair);
      mark(pair.from);
      mark(pair.to);
      dropBlocks(pair.from);
      dropBlocks(pair.to);
    });

    if (escapeMode) {
      var cycle = 0;
      PLATFORMS.forEach(function (roof) {
        if (!open(roof) || roof.w < 80) return;
        var kind = cycle % 3;
        var placed = kind === 0 ? addIce(roof) : kind === 1 ? addWind(roof) : addLantern(roof);
        if (!placed) placed = addLantern(roof) || addWind(roof) || addIce(roof);
        if (!placed) return;
        cycle++;
        if (cycle % 4 === 0) {
          if (kind === 2) addWind(roof);
          else addLantern(roof);
        }
        mark(roof);
        dropBlocks(roof);
      });
    } else {
      var fraction = eaves ? 0.3 : 0.5;
      var candidates = PLATFORMS.filter(open);
      var target = Math.round(PLATFORMS.length * fraction);
      var picked = [];
      var pick;
      for (pick = 0; pick < target; pick++) {
        var at = Math.floor((pick + 0.5) * candidates.length / Math.max(1, target));
        while (at < candidates.length && picked.indexOf(candidates[at]) >= 0) at++;
        if (at >= candidates.length) break;
        picked.push(candidates[at]);
      }
      picked.forEach(function (roof, index) {
        var placed = index % 2 ? addWind(roof) : addIce(roof);
        if (!placed) placed = addIce(roof) || addWind(roof);
        if (!placed) return;
        mark(roof);
        dropBlocks(roof);
      });
      var lanternRoof = PLATFORMS.filter(function (roof) {
        return open(roof) && roof.w >= 180;
      }).sort(function (a, b) { return b.w - a.w; })[0];
      if (lanternRoof) {
        addLantern(lanternRoof);
        mark(lanternRoof);
        dropBlocks(lanternRoof);
      }
    }
    if (!LANTERNS.length) {
      var fallback = PLATFORMS.filter(function (roof) { return roof.permanent !== false && roof.w >= 160; })[1] || PLATFORMS[0];
      addLantern(fallback);
    }
    if (!ICE_PATCHES.length) addIce(PLATFORMS.filter(function (roof) { return roof.w >= 160; })[2] || PLATFORMS[0]);
    if (!WIND_ZONES.length) addWind(PLATFORMS.filter(function (roof) { return roof.w >= 160; })[3] || PLATFORMS[0]);
    if (!SNOW_ROUTES.length) SNOW_ROUTES.push({ from: PLATFORMS[0], to: PLATFORMS[0] });
    if (escapeMode) {
      var windAndLantern = [];
      LANTERNS.forEach(function (roof) {
        if (windAndLantern.indexOf(roof) >= 0) return;
        if (WIND_ZONES.some(function (zone) { return zone.roof === roof; })) windAndLantern.push(roof);
      });
      windAndLantern.slice(1).forEach(function (roof) {
        var lanternIndex;
        for (lanternIndex = LANTERNS.length - 1; lanternIndex >= 0; lanternIndex--) {
          if (LANTERNS[lanternIndex] === roof) LANTERNS.splice(lanternIndex, 1);
        }
        var iceRoof = null;
        ICE_PATCHES.some(function (patch) {
          if (iceRoof || patch.roof === roof || LANTERNS.indexOf(patch.roof) >= 0) return;
          if (WIND_ZONES.some(function (zone) { return zone.roof === patch.roof; })) return;
          iceRoof = patch.roof;
        });
        if (iceRoof) LANTERNS.push(iceRoof);
      });
      // The tall stone-landing climb packs many swinging lanterns. Keep every
      // other lantern and put wind over ice on the roofs in between.
      var densest = [];
      LANTERNS.forEach(function (seed) {
        var group = LANTERNS.filter(function (roof) {
          return Math.abs((roof.x + roof.w * 0.5) - (seed.x + seed.w * 0.5)) < 280;
        }).sort(function (a, b) { return a.y - b.y; });
        if (group.length < 4) return;
        var gapTotal = 0;
        var gap;
        for (gap = 1; gap < group.length; gap++) gapTotal += group[gap].y - group[gap - 1].y;
        if (gapTotal / (group.length - 1) > 280) return;
        if (group.length > densest.length) densest = group;
      });
      densest.forEach(function (roof, index) {
        if (index % 2 === 0) return;
        var lanternIndex = LANTERNS.indexOf(roof);
        if (lanternIndex >= 0) LANTERNS.splice(lanternIndex, 1);
        ICE_PATCHES = ICE_PATCHES.filter(function (patch) { return patch.roof !== roof; });
        WIND_ZONES = WIND_ZONES.filter(function (zone) { return zone.roof !== roof; });
        addIce(roof);
        addWind(roof);
      });
    }
  }

  function crateBox() {
    var roof = escapeMode ? PLATFORMS[0] : hazardRoof('crate');
    if (roof.destroyed) return { x: -1000, y: -1000, w: 0, h: 0 };
    var w = 112;
    var h = 74;
    var left = roof.x + roof.w * .4 + Math.sin(visualTime * .9) * Math.min(60, roof.w * .15);
    return { x: left, y: roof.y - h, w: w, h: h };
  }

  function snowballs() {
    return SNOW_ROUTES.map(function (route, index) {
      var roof = route.from;
      if (!roof || roof.destroyed) roof = route.to;
      if (!roof || roof.destroyed) return { x: -1000, y: -1000, r: 0, roofY: -1000 };
      var left = roof.x + 28;
      var right = roof.x + roof.w - 28;
      var room = Math.max(8, right - left);
      // Each ball keeps pacing its own roof instead of hopping between routes.
      var ping = (visualTime * 70 + index * room * 0.55) % (room * 2);
      if (ping > room) ping = room * 2 - ping;
      return { x: left + ping, y: roof.y - 22, r: 22, roofY: roof.y };
    });
  }

  function icicleAt(x, roofY, phase) {
    var period = 2.9;
    var t = (visualTime + phase) % period;
    var len = 54;
    var tip = roofY - 124;
    var mode = 'hang';
    if (t < 1.15) mode = 'warn';
    else if (t < 1.42) {
      mode = 'fall';
      tip = (roofY - 124) + ((roofY - 8) - (roofY - 124)) * ((t - 1.15) / 0.27);
    } else if (t < 2.05) {
      mode = 'down';
      tip = roofY - 8;
    }
    return { x: x, hang: tip - len, tip: tip, roofY: roofY, mode: mode, shake: mode === 'warn', impactAge: t - 1.42 };
  }

  function bobOn(roof) {
    if (!roof || roof.destroyed) return null;
    var angle = Math.sin(visualTime * Math.PI * 2 / 3.15 + roof.x * 0.01) * 0.85;
    var len = 130;
    var pivotX = roof.x + roof.w * 0.35;
    var pivotY = roof.y - 150;
    return {
      px: pivotX,
      py: pivotY,
      x: pivotX + Math.sin(angle) * len,
      y: pivotY + Math.cos(angle) * len,
      r: 16,
      roof: roof
    };
  }

  function lanternBobs() {
    var list = [];
    var i;
    for (i = 0; i < LANTERNS.length; i++) {
      var bob = bobOn(LANTERNS[i]);
      if (bob) list.push(bob);
    }
    return list;
  }

  function lanternBob() {
    var list = lanternBobs();
    return list.length ? list[0] : { px: -1000, py: -1000, x: -1000, y: -1000, r: 0 };
  }

  function smokeList() {
    return smokeStacks.filter(function (stack) {
      return !stack.roof.destroyed;
    }).map(function (stack) {
      return puffAt(stack.roof.x + stack.roof.w * stack.offset, stack.roof.y, stack.phase);
    });
  }

  function puffAt(x, roofY, phase) {
    var period = 3.8;
    var t = (visualTime + phase) % period;
    if (t < 1.05) return { x: x, y: roofY, h: 0, danger: false, pot: true };
    if (t < 1.9) return { x: x, y: roofY, h: 36, danger: false, pot: true };
    var grow = t < 3.25 ? 158 : 158 * (1 - (t - 3.25) / 0.55);
    return { x: x, y: roofY, h: grow, danger: grow > 70, pot: true };
  }

  function renderHud() {
    var road = eaves
      ? PLATFORMS[stood].name + (objectives[0].taken ? ' · Lantern recovered' : ' · Find the lantern')
      : objectives.length ? PLATFORMS[stood].name + ' · ' + objectives.filter(function (item) { return item.taken; }).length + '/' + objectives.length
      : PLATFORMS[stood].name;
    if(attic)road='Occupied attic';
    if (roadEl.textContent !== road) roadEl.textContent = road;
    var remaining = String(Math.max(0, RETRY_LIMIT - falls));
    if (fallsEl.textContent !== remaining) {
      fallsEl.textContent = remaining;
      fallsEl.className = falls ? 'warn' : '';
    }
  }

  function placeOn(index, protection = 0.45) {
    var roof = PLATFORMS[index];
    climbRoof = null;
    body.climbing = false;
    body.climbT = 0;
    grabDelay = launchTime = 0;
    body.x = spawnX(roof);
    body.y = slopeTop(roof,body.x);
    if (eaves && index === 0 && tutorialReachedTop && !tutorialPassed) {
      body.x = capX(roof) + 21;
      body.y = roof.y - roof.chimneyHeight;
    }
    body.vx = 0;
    body.vy = 0;
    stepTime = 0;
    body.ground = true;
    body.face = 1;
    airJumps = 1;
    airBuffer = 0;
    jumpQueued = 0;
    onCrate = false;
    hurt = protection;
    footingUntil = 0;
    stood = index;
    rememberLedge();
    camSnap = true;
    cratePrev = crateBox().x;
  }

  function beginRun() {
    if (state === 'encounter') closeEncounter();
    var retryingAfterFall = state === 'lost';
    window.Field?.begin();
    objectiveNoticeUntil = 0;
    objectiveNotice = '';
    objectives.forEach(function (item) { item.taken = false; });
    falls = 0;
    rescueLedges.length = 0;
    fallScene = null;
    played = 0;
    PLATFORMS.forEach(function (roof) { roof.destroyed = false; });
    attic=null;atticDone=false;snowCap=0;roofFlock=null;roofMarks=[];
    swing=raid=null;launchTime=0;nextRaid=15;drifts=[];
    // Keep the chimney tutorial, objectives and boarding platform on solid ground.
    const clearSpan=(r,i)=>i>0 && i!==GOAL && !(eaves&&i===1) && r.role==='main' &&
      r.permanent && !r.cap && !r.goal && !objectives.some(o=>o.roof===i || (o.x>=r.x&&o.x<=r.x+r.w&&Math.abs(o.y-r.y)<160));
    slideRoof=PLATFORMS.find((r,i)=>clearSpan(r,i)&&r.w>=330);
    let spans=0;
    PLATFORMS.forEach((r,i)=>{
      r.shed=false;
      r.fragile=r!==bellLanding && r!==slideRoof && clearSpan(r,i) && r.w>=160 && spans++%2===0;
      r.crackAt=r.rebuildAt=0;
      const edge=r.x+r.w;
      // Check the entire arc, including the reach of Trent's boots.
      r.swing=!r.crossing && i>0 && i!==GOAL && !r.goal && r!==slideRoof && r.w>145 &&
        !PLATFORMS.some((other,j)=>{
          if(j<i&&other.swing&&Math.abs(other.x+other.w-edge)<480&&Math.abs(other.y-r.y)<340)return true;
          if(other.cap&&capX(other)<edge+188&&capX(other)+42>edge-106&&
             other.y>r.y-224&&other.y-other.chimneyHeight<r.y-24)return true;
          return other!==r&&other.x<edge+185&&other.x+other.w>edge-100&&
            other.y>r.y-260&&other.y<r.y-24;
        });
      r.releasedAt=-Infinity;
    });
    landingSnow=null;
    fallingBomb = null; roofBlasts = []; bombNext = 3; bossBeaten = false;
    if (fight) fight.stop();
    shake = 0;
    jumpQueued = 0;
    coyote = 0;
    airJumps = 1;
    airBuffer = 0;
    victorySent = false;
    boardingWarned = false;
    tutorialReachedTop = tutorialAttempt = tutorialDoubleJumpHint = tutorialPassed = false;
    boardingSheet.hidden = true;
    boardingHint.hidden = true;
    held.left = held.right = held.climb = held.down = false;
    lookDown = 0;
    placeOn(0, retryingAfterFall ? FALL_INVINCIBILITY : undefined);
    cp = 0;bellLanding.announced=false;
    state = 'play';
    startSheet.hidden = true;
    pauseSheet.hidden = true;
    winSheet.hidden = true;
    loseSheet.hidden = true;
    hintEl.hidden = true;
    renderHud();
    say(eaves ? 'Recover the lantern from the lower roof.' : escapeMode ? 'Escape the bombing and reach the final sleigh.' : 'The sleigh is at the end of the road.');
    if (finalFightOnly) {
      placeOn(GOAL); body.x = GUARD_X; checkBoarding();
    }
  }

  function openPause() {
    if (state !== 'play') return;
    state = 'pause';
    stepTime = 0;
    held.left = false;
    held.right = false;
    held.climb = false;
    held.down = false;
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
    say('Gave up. The sleigh is still waiting.');
  }

  function win() {
    var seconds;
    if (state === 'win') return;
    seconds = Math.max(0, Math.round(played));
    state = 'win';
    winTimeEl.textContent = 'Across in ' + seconds + ' seconds.';
    winSheet.hidden = false;
    say('Route cleared in ' + seconds + ' seconds.');
    if (!victorySent) {
      victorySent = true;
      window.dispatchEvent(new CustomEvent('chimney-road:complete', {
        detail: { seconds: seconds }
      }));
      if (window.parent !== window) {
        var relay = { type: 'chimney-road:complete', detail: { seconds: seconds } };
        try {
          var relayRun = levelParams.get('runId');
          if (relayRun) relay.runId = relayRun;
        } catch (ignoreRelay) {}
        window.parent.postMessage(relay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
      }
    }
  }

  function hitRoofHazard(reason) {
    // Supported hits stagger Trent. Only airborne hits and actual falls
    // should cut to the street impact in the escape.
    if (escapeMode && (body.ground || body.climbing || swing)) {
      hurt = 1.1;
      if (!reduceMotion()) shake = 5;
      if (body.ground && !chimneyUnderfoot()) body.vx = -body.face * 145;
      window.TrentSfx?.play('foley-impact-a');
      return;
    }
    drop(reason);
  }

  // Save the actual takeoff surface, including chimney caps and roof blocks.
  // Older intact roofs are useful if a bomb takes out the most recent one.
  function rememberLedge() {
    const roof = PLATFORMS[stood];
    if (!body.ground || body.climbing || onCrate || roof.destroyed) return;
    let spot = rescueLedges[0];
    if (!spot || spot.index !== stood) {
      spot = {index:stood};
      rescueLedges.unshift(spot);
      if (rescueLedges.length > 12) rescueLedges.pop();
    }
    spot.x = body.x;
    spot.y = body.y;
    spot.face = body.face;
  }

  function returnToLedge() {
    const spot = rescueLedges.find(p=>!PLATFORMS[p.index].destroyed);
    if (!spot) {
      placeOn(PLATFORMS[cp].destroyed ? 0 : cp, FALL_INVINCIBILITY);
      return;
    }
    const {index,x,y,face} = spot;
    const roof = PLATFORMS[index];
    placeOn(index,FALL_INVINCIBILITY);
    if (roof.cap && Math.abs(y-(roof.y-roof.chimneyHeight))<1) {
      body.x = capX(roof)+21;
      body.y = y;
    } else {
      const block = ROOF_BLOCKS.find(b=>b.roof===index && Math.abs(y-b.y)<1 && x>=b.x && x<=b.x+b.w);
      body.x = block ? block.x+block.w/2 : clamp(x,roof.x+20,roof.x+roof.w-20);
      body.y = block ? y : slopeTop(roof,body.x);
    }
    body.face = face;
    if (roof.fragile) roof.crackAt = 0;
    rememberLedge();
  }

  function mackRoll() { return Math.random(); }

  function drop(reason) {
    if (state !== 'play') return;
    if (eaves && tutorialAttempt && !tutorialPassed) {
      tutorialDoubleJumpHint = true;
      tutorialAttempt = false;
    }
    boardingHint.hidden = true;
    rememberLedge();
    const rescue = mackRoll() < MACK_CHANCE;
    if (!rescue) {
      window.Field?.hit(falls < RETRY_LIMIT ? 'Back to the checkpoint' : 'No retries left');
      falls += 1;
    }
    raid=swing=null;launchTime=0;
    releaseClimb();
    held.left = held.right = held.climb = held.down = false;
    body.ground = false;
    body.vx = 0;
    body.vy = Math.max(120, body.vy);
    if(reason && !rescue){
      const below=PLATFORMS.filter(r=>!r.destroyed&&body.x>=r.x&&body.x<=r.x+r.w&&r.y>=body.y-10&&r.y<body.y+330)
        .sort((a,b)=>a.y-b.y)[0];
      if(below)roofMarks.push({roof:below,x:body.x,t:visualTime});
    }
    // WebKit can retain an old media query when motion settings change in play.
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const still = reduceMotion();
    fallScene = { rescue, still, time: still ? (rescue ? CATCH_AT-.3 : FALL_IMPACT-.12) : 0, reason: reason,
      x: clamp(body.x - camX, 235, VIEW_W - 235) };
    state = 'falling';
    say('Trent is falling.');
    renderHud();
  }

  function updateFall(dt) {
    var before = fallScene.time;
    fallScene.time += dt;
    if (fallScene.time < FALL_STREET_CUT) {
      body.vy += GRAV * dt;
      body.y += body.vy * dt;
    }
    if (fallScene.rescue) {
      const scene = fallScene;
      if (!scene.called && scene.time >= FALL_STREET_CUT) {
        scene.called = true;
        window.TrentSfx?.play('bark');
        say('Mack races in with a trampoline!');
      }
      if (before < CATCH_AT && scene.time >= CATCH_AT) {
        window.TrentSfx?.play('bow');
        window.Field?.note('Mack saved you! • No retry lost',1600);
      }
      if (!scene.returning && scene.time >= (scene.still ? CATCH_AT+.18 : BOUNCE_END)) {
        scene.returning = true;
        returnToLedge();
        if (fallingBomb?.roof === PLATFORMS[stood]) {
          fallingBomb.due = Math.max(fallingBomb.due,played + RESCUE_FOOTING);
        }
      }
      if (scene.returning && (scene.still || scene.time >= BOUNCE_END+.38)) finishFall();
      return;
    }
    if (before < FALL_IMPACT && fallScene.time >= FALL_IMPACT) {
      if (window.TrentSfx) window.TrentSfx.play('foley-impact-b');
      if (!reduceMotion()) shake = 13;
    }
    if (fallScene.time < FALL_DURATION) return;
    finishFall();
  }

  function finishFall() {
    if (fallScene.rescue) {
      if (!fallScene.returning) returnToLedge();
      fallScene = null;
      state = 'play';
      footingUntil = played + RESCUE_FOOTING;
      landingSnow = {x:body.x,y:body.y,at:played};
      window.TrentSfx?.play('snow-step');
      say('Mack saved Trent. Back on the roof.');
      renderHud();
      return;
    }
    if (falls > RETRY_LIMIT) {
      var line = window.TrentGameOver('chimney', eaves ? 0 : flags ? 1 : 2);
      var loseCopy = document.getElementById('lose-copy');
      if (loseCopy) loseCopy.textContent = line;
      state = 'lost';
      loseSheet.hidden = false;
      say('Game over. ' + line);
      renderHud();
      return;
    }
    var reason = fallScene.reason;
    fallScene = null;
    placeOn(cp, FALL_INVINCIBILITY);
    state = 'play';
    say(reason || 'Back on the roof.');
    renderHud();
  }

  document.getElementById('retry-lose').addEventListener('click', beginRun);
  document.getElementById('close-boarding').addEventListener('click', function () {
    if (state !== 'boarding') return;
    state = 'play';
    boardingSheet.hidden = true;
    lastFrame = performance.now();
    say('Follow the lantern beneath the coach house, then climb back to the sleigh.');
  });

  const encounter = document.getElementById('last-roof');
  const movie = encounter.querySelector('video');
  const resumeFilm = document.getElementById('film-resume');
  const skipFilm = document.getElementById('film-skip');

  function syncEncounter() {
    if (state !== 'encounter') return;
    if (document.hidden || portraitWanted()) {
      movie.pause();
      return;
    }
    if (!movie.paused || movie.ended || !resumeFilm.hidden) return;
    movie.play().catch(function (error) {
      if (state !== 'encounter' || document.hidden || portraitWanted() || !movie.paused) return;
      if (error.name === 'NotSupportedError') return finishEncounter();
      resumeFilm.hidden = false;
    });
  }

  function closeEncounter() {
    encounter.hidden = true;
    movie.pause();
    window.dispatchEvent(new CustomEvent('trent:encounter-film', {detail:null}));
    movie.removeAttribute('src');
    movie.load();
  }

  function startBoxing() {
    state = 'boxing';
    fight.start();
    document.getElementById('box-start').focus({preventScroll:true});
  }

  function finishEncounter() {
    if (state !== 'encounter') return;
    closeEncounter();
    startBoxing();
  }

  function beginEncounter() {
    fallingBomb = null;
    held.left = held.right = held.climb = held.down = false;
    if (finalFightOnly) return startBoxing();
    state = 'encounter';
    resumeFilm.hidden = true;
    encounter.hidden = false;
    movie.src = 'art/last-roof.mp4?v=legend-1';
    window.dispatchEvent(new CustomEvent('trent:encounter-film', {detail:movie}));
    syncEncounter();
  }
  // A held movement touch can carry over into the film on mobile.
  encounter.addEventListener('contextmenu', event => event.preventDefault());
  movie.addEventListener('ended', finishEncounter);
  movie.addEventListener('error', finishEncounter);
  resumeFilm.addEventListener('click', function () {
    resumeFilm.hidden = true;
    syncEncounter();
  });
  skipFilm.addEventListener('click', finishEncounter);
  document.addEventListener('visibilitychange', syncEncounter);

  function checkBoarding() {
    var roof = PLATFORMS[GOAL];
    if (escapeMode && !bossBeaten) {
      if (body.x >= GUARD_X - 42 && body.y >= roof.y - 178 && body.y <= roof.y + 25) {
        if (state === 'play') beginEncounter();
      }
      return;
    }
    var nearSleigh = body.y <= roof.y + 2 && body.y >= roof.y - 84 &&
      body.x >= SLEIGH_X - 12 && body.x <= SLEIGH_X + SLEIGH_W + 12;
    if (!nearSleigh) {
      boardingWarned = false;
      boardingHint.hidden = true;
      return;
    }
    if (objectives.every(function (item) { return item.taken; })) {
      win();
    } else if (eaves) {
      if (!boardingWarned) {
        boardingWarned = true;
        state = 'boarding';
        stepTime = 0;
        held.left = held.right = held.climb = held.down = false;
        boardingSheet.hidden = false;
        document.getElementById('close-boarding').focus();
      }
    } else {
      var missing = objectives.filter(function (item) { return !item.taken; }).length;
      var message = 'You still need to collect ' + missing + (missing === 1 ? ' flag.' : ' flags.');
      if (objectiveNotice !== message) say(message);
      objectiveNoticeUntil = played + 4;
      objectiveNotice = message;
      boardingHint.hidden = true;
    }
  }

  function windTime(zone) {
    return (visualTime + zone.phase) % 4.4;
  }

  function inWind(zone) {
    return !zone.roof.destroyed && windTime(zone) >= 2.55 && Math.abs(body.y - zone.y) < 112 &&
      body.x >= zone.x && body.x <= zone.x + zone.w;
  }

  function hitsBob(bob) {
    var y;
    for (y = body.y - 96; y <= body.y - 10; y += 18) {
      if (Math.hypot(body.x - bob.x, y - bob.y) < bob.r + 12) return true;
    }
    return false;
  }

  function overlapsBody(x, y, w, h) {
    var top = body.y - 108;
    var bot = body.y - 4;
    if (bot < y || top > y + h) return false;
    if (body.x + 14 < x || body.x - 14 > x + w) return false;
    return true;
  }

  var swing=null,raid=null,nextRaid=15,drifts=[],slideRoof;
  const bulbs=new Image(),blastArt=new Image();
  bulbs.src='art/christmas-bulbs.webp';
  blastArt.src='../frosted-skies/art/painted-missile-explosion.webp';
  var launchTime=0;
  var raidPlane=new Image();
  raidPlane.src='../blackout-run/art/bomber-side.webp';
  // Each descent returns to the authored roof height at the far edge.
  const slideDrop=118;
  function slopeTop(roof,x){
    if(roof!==slideRoof)return roof.y;
    return roof.y-slideDrop*clamp(1-(x-roof.x)/roof.w,0,1);
  }
  const cordLength=145,handHeight=119;
  function swingPoint(roof,t){
    const phase=t*3.05,angle=-.98*Math.cos(phase);
    const speed=cordLength*.98*3.05*Math.sin(phase);
    return {x:roof.x+roof.w+58+Math.sin(angle)*cordLength,
      y:roof.y-290+Math.cos(angle)*cordLength,
      vx:speed*Math.cos(angle),vy:-speed*Math.sin(angle),angle};
  }
  function gripPoint(roof){
    if(swing?.roof===roof)return swingPoint(roof,swing.time);
    const age=played-roof.releasedAt;
    // Finish the empty string's arc before it settles back at the takeoff point.
    return swingPoint(roof,age<roof.returnTime?roof.releasePhase+age:0);
  }
  function rideLights(){
    const grip=gripPoint(swing.roof);
    body.x=grip.x-15;body.y=grip.y+handHeight;
    body.vx=grip.vx;body.vy=grip.vy;
  }
  function releaseSwing(){
    const roof=swing.roof;
    roof.releasedAt=played;
    roof.releasePhase=swing.time%(2*Math.PI/3.05);
    roof.returnTime=2*Math.PI/3.05-roof.releasePhase;
    // A late tap on the return arc should still carry Trent across the gap.
    const dir=held.left?-1:1;
    body.vx=dir*clamp(RUN+.38*dir*body.vx,315,415);
    body.vy=JUMP+Math.min(0,body.vy)*.38;
    body.face=dir;body.ground=false;
    swing=null;airJumps=1;grabDelay=.55;launchTime=.6;
    jumpQueued=airBuffer=coyote=0;
  }
  function catchLights(){
    if(held.down)return false;
    for(const roof of PLATFORMS){
      if(!roof.swing||roof.destroyed||Math.abs(roof.x+roof.w-body.x)>275)continue;
      // Auto-catch on the way up from the launch roof. Keep drops and
      // approaches from other roofs optional with the original climb input.
      if(!held.climb&&(body.vy>=0||roof!==PLATFORMS[stood]||launchTime))continue;
      const grip=gripPoint(roof);
      const dx=grip.x-body.x-15,dy=grip.y-body.y+handHeight;
      if(Math.abs(dx)>90||Math.abs(dy)>48||Math.hypot(dx,dy)>96)continue;
      const age=played-roof.releasedAt;
      swing={roof,time:age<roof.returnTime?roof.releasePhase+age:0};
      onCrate=false;launchTime=jumpQueued=airBuffer=coyote=0;
      rideLights();
      window.TrentSfx?.play('bell');
      window.Field?.note('Tap Jump again to launch',2100);
      return true;
    }
    return false;
  }
  const bulbColors=['255,56,27','255,191,51','47,255,151','80,192,255'];
  function drawString(roof){
    const grip=gripPoint(roof),x=grip.x-camX,y=grip.y-camY;
    if(y< -42||y>VIEW_H+210)return;
    const px=roof.x+roof.w+58-camX,py=roof.y-290-camY;
    ctx.save();
    ctx.strokeStyle='#123524';ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(px-400,py-135);
    ctx.quadraticCurveTo(px,py+135,px+400,py-135);
    ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
    ctx.strokeStyle='#719269';ctx.lineWidth=1.5;ctx.stroke();
    const outage=roofBlasts.find(b=>b.bomb && Math.abs(b.x-roof.x-roof.w*.5)<roof.w*.5+330 && Math.abs(b.y-roof.y)<380);
    for(let i=0;i<7;i++){
      const f=i/7,color=i%4;
      // Lose individual bulbs briefly. Keep the grip and route readable.
      const dim=outage && !reduceMotion() && i%3!==0 && outage.age>i*.032 && outage.age<.55+i*.055;
      const pulse=reduceMotion()?.75:.5+.5*Math.sin(visualTime*4.4+i*2.3+roof.x);
      ctx.save();
      ctx.translate(px+(x-px)*f,py+(y-py)*f);
      ctx.rotate(-grip.angle+(i%2?1:-1)*.94);
      const light=ctx.createRadialGradient(0,16,0,0,16,24);
      light.addColorStop(0,'rgba('+bulbColors[color]+','+(dim?0:.32+pulse*.62)+')');
      light.addColorStop(1,'rgba('+bulbColors[color]+',0)');
      ctx.fillStyle=light;ctx.fillRect(-24,-8,48,48);
      if(imageReady(bulbs)){
        const w=bulbs.naturalWidth/2,h=bulbs.naturalHeight/2;
        ctx.globalAlpha=dim?.23:.68+.32*pulse;
        ctx.drawImage(bulbs,color%2*w,Math.floor(color/2)*h,w,h,-14,-2,28,29);
      }
      ctx.restore();
    }
    paintedProp('lantern',x-13,y-4,26,32);
    if(!swing&&body.ground&&!held.down&&roof===PLATFORMS[stood]&&
       Math.abs(grip.x-body.x-15)<=90&&grip.y<body.y-handHeight){
      ctx.strokeStyle='#ffdf88';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y+11,20,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle='#071325eb';ctx.fillRect(x-60,y-56,120,26);
      ctx.fillStyle='#ffe6a6';ctx.font='bold 14px Georgia';ctx.textAlign='center';
      ctx.fillText('Jump to swing',x,y-38);
    }
    ctx.restore();
  }
  function updateLooseTiles(){
    for(const roof of PLATFORMS){
      if(!roof.fragile)continue;
      if(roof.rebuildAt && played>=roof.rebuildAt){
        roof.destroyed=false;roof.rebuildAt=0;roof.shed=false;
      }
      const supporting=body.ground&&!body.climbing&&!onCrate&&!swing&&PLATFORMS[stood]===roof;
      if(supporting&&!roof.crackAt&&!roof.destroyed){
        roof.crackAt=played+1.85;
        window.Field?.note('Roof cracking • Jump clear!',1300);
        window.TrentSfx?.play('foley-metal-a');
      }
      if(!roof.crackAt||played<roof.crackAt)continue;
      roof.destroyed=true;roof.crackAt=0;roof.rebuildAt=played+3;
      if(supporting){body.ground=false;coyote=.17;}
      roofBlasts.push({x:roof.x+roof.w/2,y:roof.y,width:roof.w,depth:roof.drawDepth,age:0});
      window.TrentSfx?.play('foley-impact-b');
    }
  }
  function openAir(x,y){
    return !PLATFORMS.some(r=>{
      if(r.destroyed||x+124<r.x||x-124>r.x+r.w)return false;
      if(y+56>=r.y-(r===slideRoof?slideDrop:0)&&y-56<=r.y+r.drawDepth)return true;
      return r.cap&&x+124>=capX(r)&&x-124<=capX(r)+42&&
        y+56>=r.y-r.chimneyHeight&&y-56<=r.y;
    });
  }
  function rooftopAction(dt){
    updateLooseTiles();
    if(escapeMode && !raid && played>nextRaid && stood!==GOAL && !body.climbing && !chimneyUnderfoot()){
      const y=body.y-148;
      const x=[155,295,0,-155].map(offset=>body.x+body.face*offset).find(x=>openAir(x,y));
      if(x!==undefined){
        raid={x,y,start:played};nextRaid=played+20;
        window.Field?.note('Air raid • Stay low',1350);
        window.TrentSfx?.play('plane');
      }else nextRaid=played+.35;
    }
    if(raid){
      var age=played-raid.start;
      if(age>2.25 && !raid.fired){
        raid.fired=true;roofFlock={x:raid.x,y:raid.y,start:played};window.TrentSfx?.play('burst');
        if(!body.ground&&!body.climbing&&!swing&&!hurt&&overlapsBody(raid.x-82,raid.y-32,164,64))
          drop('Air raid • Stay low until the plane passes');
      }
      if(age>3)raid=null;
    }
    if(body.ground&&!body.climbing && stood>0){
      var roof=PLATFORMS[stood];
      if(!roof.shed && roof.w>=160){
        roof.shed=true;
        if(roof===slideRoof)window.Field?.note('Snow slide • Left brakes, jump at the lip',1550);
        drifts.push({roof,x:roof===slideRoof?roof.x:roof.x+roof.w,y:roof.y,start:played});
      }
    }
    for(const snow of drifts){
      if(played-snow.start>.68){
        snow.x+=(snow.roof===slideRoof?335:-185)*dt;
        snow.y=slopeTop(snow.roof,snow.x);
        if(played>=footingUntil && body.ground && !body.climbing && Math.abs(snow.x-body.x)<35 && Math.abs(snow.y-body.y)<12)
          body.vx=Math.max(-RUN,body.vx+(snow.roof===slideRoof?580:-950)*dt);
      }
    }
    drifts=drifts.filter(s=>!s.roof.destroyed&&played-s.start<3.2&&(s.roof!==slideRoof||s.x<s.roof.x+s.roof.w));
  }
  function drawRooftopAction(){
    for(const roof of PLATFORMS){
      if(!roof.swing || roof.destroyed || Math.abs(roof.x+roof.w-body.x)>620)continue;
      drawString(roof);
    }
    for(const s of drifts){
      for(let j=0;j<6;j++)paintedProp('smoke',s.x-camX-j*7,s.y-camY-22-j%2*8,70,33);
    }
    if(!raid)return;
    const t=played-raid.start,x=raid.x-camX,y=raid.y-camY;
    if(imageReady(raidPlane))ctx.drawImage(raidPlane,-235+t*(VIEW_W+235)/3,36,235,85);
    for(let k=0;k<6;k++){
      drawFireball(x-77+k*29,y+27,(t-2.12-k*.038)/.64,76+(k%3)*13);
    }
  }
  function requestJump() {
    if(state!=='play')return;
    if(attic){if(attic.y>=286)attic.vy=-500;return;}
    if(swing){releaseSwing();return;}
    if (body.climbing) {
      releaseClimb();
      body.vy = HOP;
      airJumps = 1;
      return;
    }
    if (eaves && tutorialReachedTop && !tutorialPassed && body.ground && stood === 0) tutorialAttempt = true;
    if (body.ground || coyote > 0 || !airJumps) jumpQueued = 0.20 + jumpBonus;
    else airBuffer = 0.52;
  }

  function nearChimney() {
    return PLATFORMS.find(function (roof) {
      return !roof.destroyed && roof.cap && body.x >= capX(roof) - 28 && body.x <= capX(roof) + 70 &&
        body.y <= roof.y + 8 && body.y > roof.y - roof.chimneyHeight + 0.1;
    });
  }

  function chimneyUnderfoot() {
    var found = null;
    if (!body.ground) return null;
    PLATFORMS.forEach(function (roof) {
      if (found || roof.destroyed || !roof.cap) return;
      var x = capX(roof);
      var top = roof.y - roof.chimneyHeight;
      if (Math.abs(body.y - top) < 3 && body.x >= x - 10 && body.x <= x + 52) found = roof;
    });
    return found;
  }

  function releaseClimb() {
    if (climbRoof && body.climbing) {
      body.x = capX(climbRoof) + (climbSide < 0 ? -14 : 56);
      grabDelay = .22;
    }
    climbRoof = null;
    body.climbing = false;
  }

  function grabChimney(roof) {
    climbSide = body.x < capX(roof) + 21 ? -1 : 1;
    climbRoof = roof;
    body.x = capX(roof) + 21;
    body.vx = body.vy = 0;
    body.ground = false;
    body.climbing = true;
    body.climbT = 0;
    jumpQueued = airBuffer = coyote = 0;
    if (window.TrentSfx) window.TrentSfx.play('foley-cloth-b');
  }

  function stepClimb(dt) {
    if (climbRoof && climbRoof.destroyed) { climbRoof = null; body.climbing = false; }
    var cap = chimneyUnderfoot();
    var descend = held.down && !held.climb && (body.climbing || cap);
    if (!held.climb && !descend) {
      if (body.climbing && (climbSide < 0 ? held.left && !held.right : held.right && !held.left)) releaseClimb();
      return body.climbing;
    }
    if (descend) {
      if (!climbRoof) {
        climbRoof = cap;
        if (!climbRoof) return false;
        climbSide = body.x < capX(climbRoof) + 21 ? -1 : 1;
        body.climbT = 0;
      }
      body.x = capX(climbRoof) + 21;
      body.y = Math.min(climbRoof.y, body.y + 180 * dt);
      body.vx = body.vy = 0;
      body.ground = false;
      body.climbing = true;
      body.climbT += dt;
      jumpQueued = airBuffer = coyote = 0;
      if (body.y >= climbRoof.y - 0.5) {
        body.y = climbRoof.y;
        body.ground = true;
        body.climbing = false;
        airJumps = 1;
        body.x = capX(climbRoof) + (climbSide < 0 ? -18 : 60);
        stood = PLATFORMS.indexOf(climbRoof);
        if (climbRoof.permanent || (!escapeMode && climbRoof.role === 'main')) cp = stood;
        climbRoof = null;
      }
      return true;
    }
    if (!climbRoof) {
      if (grabDelay > 0) return false;
      var anchor = nearChimney();
      if (!anchor) return false;
      grabChimney(anchor);
    }
    var top = climbRoof.y - climbRoof.chimneyHeight;
    body.x = capX(climbRoof) + 21;
    body.y = Math.max(top, body.y - 180 * dt);
    body.vx = body.vy = 0;
    body.ground = false; body.climbing = true; body.climbT += dt;
    jumpQueued = airBuffer = coyote = 0;
    if (body.y <= top) {
      body.ground = true; body.climbing = false; airJumps = 1;
      stood = PLATFORMS.indexOf(climbRoof);
      if (eaves && stood === 0) tutorialReachedTop = true;
      if (climbRoof.permanent || (!escapeMode && climbRoof.role === 'main')) cp = stood;
      climbRoof = null;
    }
    return true;
  }

  function resolveChimneyWalls(prevX, prevY) {
    return PLATFORMS.some(function (roof) {
      if (roof.destroyed || !roof.cap) return;
      var x = capX(roof), top = roof.y - roof.chimneyHeight;
      if (prevY <= top + 1 || body.y <= top + 1 || body.y - 48 >= roof.y) return;
      if (body.x + 13 <= x || body.x - 13 >= x + 42) return;
      var leftSide = prevX <= x + 21;
      var pressingIn = leftSide ? held.right && !held.left : held.left && !held.right;
      if (!body.ground && grabDelay <= 0 && pressingIn && body.y < roof.y - 1) {
        grabChimney(roof);
        return true;
      }
      if (leftSide) body.x = x - 14;
      else body.x = x + 56;
      body.vx = 0;
    });
  }

  function searchlightState(light) {
    var t = (played + light.phase) % (SEARCH_SWEEP + SEARCH_BREAK);
    return { active: t < SEARCH_SWEEP, remaining: t < SEARCH_SWEEP ? SEARCH_SWEEP - t : SEARCH_SWEEP + SEARCH_BREAK - t,
      slope: Math.sin(t / SEARCH_SWEEP * Math.PI * 2) * 0.65 };
  }

  function searchlightPolygon(light, beam) {
    var distance = light.y - light.top, tip = light.x + beam.slope * distance;
    return [{ x: light.x - 5, y: light.y }, { x: tip - distance * .075, y: light.top },
      { x: tip + distance * .075, y: light.top }, { x: light.x + 5, y: light.y }];
  }

  // Low stacks belong to the background of fragile roof sections. Only
  // ladder chimneys participate in climbing, collision and checkpoints.
  function breakableStack(roof) {
    if (roof.permanent) return null;
    if (roof.cap) return {x:capX(roof)+21,h:roof.chimneyHeight};
    if (!escapeMode) return null;
    return {x:roof.x+roof.w*.36,h:72};
  }

  function updateBombing(dt) {
    roofBlasts.forEach(function (blast) {
      var previousAge = blast.age;
      blast.age += dt;
      if (previousAge < .32 && blast.age >= .32 && window.TrentSfx) {
        window.TrentSfx.play('foley-metal-a');
      }
    });
    roofBlasts = roofBlasts.filter(function (blast) { return blast.age < 1; });
    if (!fallingBomb && played >= bombNext) {
      var roof = PLATFORMS[stood];
      if (!roof || roof.destroyed || roof.permanent || Math.abs(body.y - roof.y) > 100) {
        roof = PLATFORMS.filter(function (candidate) {
          return !candidate.permanent && !candidate.destroyed &&
            Math.abs(candidate.y - body.y) < 170 &&
            candidate.x < body.x + 380 && candidate.x + candidate.w > body.x - 380;
        }).sort(function (a, b) {
          return Math.abs(a.x + a.w / 2 - body.x) - Math.abs(b.x + b.w / 2 - body.x);
        })[0];
      }
      if (roof) {
        fallingBomb = { roof: roof, x: roof.x + roof.w / 2, y: roof.y, due: played + 2.2, startY: camY - 140 };
        if (window.TrentSfx) window.TrentSfx.play('whistle');
      }
      bombNext = played + (escapeMode ? (roof ? 3.4 : .25) : 5);
    }
    if (fallingBomb && played >= fallingBomb.due) {
      var target = fallingBomb;
      if (!target.roof.permanent) target.roof.destroyed = true;
      roofBlasts.push({ bomb:true, chimney:breakableStack(target.roof), x: target.x, y: target.y, width: target.roof.w, depth: target.roof.drawDepth, age: 0 });
      if (window.TrentSfx) {
        window.TrentSfx.play('blast');
        window.TrentSfx.play('foley-impact-b');
      }
      fallingBomb = null;
      if (!reduceMotion()) shake = 9;
    }
  }

  function drawRoofBreakPiece(frame, x, y, width, height, opacity, angle) {
    var cell = roofBreakImg.naturalWidth / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = opacity;
    ctx.drawImage(roofBreakImg, frame % 2 * cell, Math.floor(frame / 2) * cell, cell, cell,
      -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  function drawPaintedRoofBreak(blast, x, y) {
    var age = blast.age;
    var width = Math.min(340, blast.width);
    var motion = !reduceMotion();
    if (age < .16) {
      drawRoofBreakPiece(0, x, y - 33, width * .58, 105, .8 * (1 - age / .16), 0);
    }
    if (!motion) return;
    if (age < .7) {
      for (var side = -1; side <= 1; side += 2) {
        var split = width * .2 + age * 95;
        var fall = -105 * age + age * age * 270;
        drawRoofBreakPiece(1, x + side * split, y + fall, width * .48, 83,
          Math.min(1, (1 - age / .7) * 2), side * age * 2.8);
      }
    }
    var fragments = 1 - age;
    drawRoofBreakPiece(2, x + age * 30, y - age * 60 + age * age * 190, width * .6, 120, fragments, age * .65);
    var spread = width * (.58 + age * .75);
    drawRoofBreakPiece(3, x - age * 47, y - 38 - age * 26, spread, spread * .53,
      Math.sin(age * Math.PI) * .54, 0);
  }

  function drawFireball(x,y,age,size){
    if(age<0||age>=1||!imageReady(blastArt))return;
    const cell=blastArt.naturalWidth/2;
    const phase=reduceMotion()?1:Math.min(3,age<.10?age*10:1+(age-.10)*3);
    const frame=Math.floor(phase);
    const width=size*(reduceMotion()?1:.58+.52*Math.min(1,age*4));
    ctx.save();
    ctx.translate(x,y-width*.34);
    for(let n=frame;n<=Math.min(3,frame+1);n++){
      ctx.globalAlpha=(1-Math.abs(phase-n))*Math.min(1,(1-age)*3);
      ctx.drawImage(blastArt,n%2*cell,Math.floor(n/2)*cell,cell,cell,-width/2,-width/2,width,width);
    }
    ctx.restore();
  }

  function drawBombing() {
    if (fallingBomb) {
      var target = fallingBomb, x = target.x - camX, y = target.y - camY;
      var left = Math.max(0, target.due - played), progress = 1 - left / 2.2;
      ctx.strokeStyle = '#ff4c35';ctx.lineWidth = 4;ctx.beginPath();ctx.ellipse(x, y - 5, 77, 15, 0, 0, Math.PI * 2);ctx.stroke();
      ctx.fillStyle = '#ffe0ab';ctx.font = 'bold 18px system-ui';ctx.textAlign = 'center';ctx.fillText('BOMB ' + left.toFixed(1) + 's', x, y - 35);
      var by = target.startY + (target.y - target.startY) * progress;
      if (imageReady(bombImg)) ctx.drawImage(bombImg, x - 22, by - camY - 50, 44, 64);
    }
    roofBlasts.forEach(function (blast) {
      var x = blast.x - camX, y = blast.y - camY, radius = 35 + blast.age * 150;
      var fire = ctx.createRadialGradient(x, y - 20, 2, x, y - 20, radius);
      fire.addColorStop(0, 'rgba(255,245,176,' + (1 - blast.age) + ')');fire.addColorStop(.35, 'rgba(255,112,35,' + (1 - blast.age) + ')');fire.addColorStop(1, 'rgba(60,40,45,0)');
      ctx.fillStyle = fire;ctx.beginPath();ctx.arc(x, y - 20, radius, 0, Math.PI * 2);ctx.fill();
      if(blast.bomb)drawFireball(x,y,blast.age,clamp(blast.width,220,340));
      if (imageReady(roofBreakImg)) {
        drawPaintedRoofBreak(blast, x, y);
        return;
      }
      if (!imageReady(roofImg) || reduceMotion()) return;
      var pieceW = blast.width / 6;
      var pieceH = Math.min(blast.depth, blast.width * roofImg.naturalHeight / roofImg.naturalWidth);
      var sourceW = roofImg.naturalWidth / 6;
      for (var i = 0; i < 6; i++) {
        var side = i - 2.5;
        var px = x + side * (pieceW + blast.age * 65);
        var py = y + pieceH / 2 - (55 + (i % 3) * 34) * blast.age + blast.age * blast.age * 290;
        ctx.save();
        ctx.translate(px, py);
        ctx.globalAlpha = Math.min(1, (1 - blast.age) * 1.7);
        ctx.rotate(side * blast.age * 2.1);
        ctx.drawImage(roofImg, i * sourceW, 0, sourceW, roofImg.naturalHeight,
          -pieceW / 2, -pieceH / 2, pieceW, pieceH);
        ctx.restore();
      }
    });
  }

  function drawSearchlights() {
    SEARCHLIGHTS.forEach(function (light) {
      if (light.right < camX - 300 || light.left > camX + VIEW_W + 300) return;
      var beam = searchlightState(light), x = light.x - camX, y = light.y - camY;
      if (beam.active) {
        var distance = light.y - light.top, tip = x + beam.slope * distance;
        var glow = ctx.createLinearGradient(x, y, tip, light.top - camY);
        glow.addColorStop(0, 'rgba(255,244,176,.64)'); glow.addColorStop(1, 'rgba(255,244,176,.06)');
        ctx.fillStyle = glow;
        var polygon = searchlightPolygon(light, beam);
        ctx.beginPath();
        polygon.forEach(function (point, index) {
          if (index === 0) ctx.moveTo(point.x - camX, point.y - camY);
          else ctx.lineTo(point.x - camX, point.y - camY);
        });
        ctx.closePath();ctx.fill();
      }
      if (imageReady(projectorImg)) ctx.drawImage(projectorImg, x - 36, y - 20, 72, 72);

    });
  }

  function drawSearchlightCues() {
    SEARCHLIGHTS.forEach(function (light) {
      var beam = searchlightState(light);
      if (Math.abs(body.x - light.x) < 430) {
        var x = clamp(light.x - camX, 100, VIEW_W - 100);
        var y = clamp(light.labelY - camY, x>VIEW_W-240 ? 157 : 83, VIEW_H - 32);
        ctx.fillStyle = '#102635e8';ctx.fillRect(x - 95, y - 22, 190, 30);
        ctx.fillStyle = beam.active ? '#ffe09a' : '#aef6b4';ctx.font = 'bold 15px system-ui';ctx.textAlign = 'center';
        ctx.fillText((beam.active ? 'Searchlight · ' : 'Clear · ') + beam.remaining.toFixed(1) + 's', x, y - 2);
      }
    });
  }

  var attic=null,atticDone=false,snowCap=0,roofFlock=null;
  var loft=new Image();loft.src='art/attic.webp';
  function crossAttic(dt){
    const a=attic;
    a.t+=dt;
    if(a.t<0)return;
    if(a.exit){
      a.exit+=dt;
      a.y-=dt*280;
      if(a.exit>.94){
        placeOn(PLATFORMS.indexOf(slideRoof),1.6);
        body.x=slideRoof.x+slideRoof.w-88;body.y=slopeTop(slideRoof,body.x);
        attic=null;camSnap=true;
      }
      return;
    }
    const dir=Number(held.right)-Number(held.left);
    if(a.t>.55){
      a.x=clamp(a.x+dir*275*dt,52,754);
      if(dir)a.face=dir;
      a.walk=dir!==0;
    }
    a.vy+=1260*dt;a.y+=a.vy*dt;
    if(a.y>=286){a.y=286;a.vy=0;}
    a.guard=424+158*Math.cos(a.t*1.86);
    if(a.t>a.cool && Math.abs(a.x-a.guard)<40&&a.y>238){
      a.cool=a.t+1.45;a.x-=38;a.vy=-215;
      window.TrentSfx?.play('foley-impact-a');
    }
    if(a.x>=750){a.exit=.01;a.y=286;window.TrentSfx?.play('bell');}
  }
  function drawAttic(){
    const a=attic,t=a.t;
    if(imageReady(loft))ctx.drawImage(loft,0,0,VIEW_W,VIEW_H);
    else{ctx.fillStyle='#362620';ctx.fillRect(0,0,VIEW_W,VIEW_H);}
    if(!reduceMotion()){
      const light=ctx.createRadialGradient(325,70,1,325,70,108);
      light.addColorStop(0,'rgba(255,188,62,'+(.22+.06*Math.sin(t*11))+')');light.addColorStop(1,'#ffac2700');
      ctx.fillStyle=light;ctx.fillRect(210,0,240,190);
      for(let j=0;j<24;j++){
        const v=(j*19+t*66)%300;
        ctx.fillStyle='#ffebc288';ctx.fillRect(98+38*Math.sin(j*42+t)+v*.18,v,2,2);
      }
      if(t<1.4)paintedProp('smoke',24,225-t*25,174,88);
      if(t>.54&&t<1.03)Winter.effect(ctx,3,(t-.54)*8,106,292,122);
    }
    function actor(img,n,cols,x,y,h,face){
      if(!imageReady(img))return;
      const w=img.naturalWidth/cols,d=img.naturalHeight/2;
      ctx.save();ctx.translate(x,y);ctx.scale(face,1);
      ctx.drawImage(img,n%cols*w,Math.floor(n/cols)*d,w,d,-h*w/d/2,-h,h*w/d,h);ctx.restore();
    }
    const f=reduceMotion()?0:Math.floor(t*10)%4;
    actor(Winter.image('chapter-2/art/painted-guard-stride.webp'),4+f,4,a.guard,282,104,Math.sin(t*1.86)>0?-1:1);
    if(a.exit)actor(climbImg,f,2,762,a.y,106,1);
    else actor(trentImg,a.y<286?(a.vy<0?6:7):a.walk?2+f:0,4,a.x,a.y,112,a.face);
    if(!a.exit){
      ctx.save();ctx.fillStyle='#0e1725dc';ctx.fillRect(248,47,348,30);
      ctx.textAlign='center';ctx.font='bold 16px system-ui';ctx.fillStyle='#ffe8ae';
      ctx.fillText('Jump past the guard and reach the ladder  →',422,68);ctx.restore();
    }
    ctx.fillStyle='rgba(12,16,25,'+clamp(Math.max(1-t*4,(a.exit-.62)*3),0,1)+')';
    ctx.fillRect(0,0,VIEW_W,VIEW_H);
  }
  function update(dt) {
    if(attic){crossAttic(dt);return;}
    if (body.ground) rememberLedge();
    if(escapeMode&&!atticDone&&slideRoof&&body.ground&&PLATFORMS[stood]===slideRoof&&body.x>=slideRoof.x+slideRoof.w*.68){
      atticDone=true;attic={t:reduceMotion()?0:-.44,x:104,y:0,vy:130,face:1,exit:0,guard:582,cool:0};
      raid=null;drifts=[];jumpQueued=0;window.TrentSfx?.play('foley-impact-b');return;
    }
    snowCap=body.ground&&Math.abs(body.vx)<5?Math.min(1,snowCap+dt*.13):0;
    rooftopAction(dt);
    if(state!=='play')return;
    if(swing){
      swing.time+=dt;
      rideLights();
      updateBombing(dt);
      if(swing.roof.destroyed)releaseSwing();
      return;
    }
    grabDelay=Math.max(0,grabDelay-dt);
    launchTime=Math.max(0,launchTime-dt);
    if(!body.ground&&!body.climbing&&!grabDelay&&(held.climb||body.vy<0)&&catchLights())return;
    var dir = 0;
    var box;
    var n;
    var roof;
    var prevY;
    var best;
    var ball;
    var ice;
    var bob;
    var puff;
    var puffs;
    var si;
    var onIce = body.ground && ICE_PATCHES.some(function (ice) {
      return ice.roof!==slideRoof && !ice.roof.destroyed && Math.abs(body.y - ice.y) < 2 && body.x >= ice.x && body.x <= ice.x + ice.w;
    });
    var inGust = played >= footingUntil && WIND_ZONES.some(inWind);
    var wasGrounded = body.ground;
    if (held.left) dir -= 1;
    if (held.right) dir += 1;
    if (!held.left && !held.right && stepTime > 0) dir = stepDirection;
    stepTime = Math.max(0, stepTime - dt);
    if (!stepClimb(dt)) {
      if (dir < 0) body.face = -1;
      if (dir > 0) body.face = 1;
      const airSpeed=body.vx;
      const sliding=body.ground&&!onCrate&&slideRoof&&PLATFORMS[stood]===slideRoof;
      if(sliding&&dir>=0){
        body.face=1;
        body.vx=Math.max(145,body.vx+450*dt);
      }else if(dir) body.vx += dir * (onIce ? 620 : 1600) * dt;
      else if(!launchTime||body.ground)body.vx *= Math.max(0, 1 - (onIce ? 1.7 : 10) * dt);

      if (inGust) body.vx -= 4600 * dt;
      body.vx = clamp(body.vx, launchTime ? -415 : inGust ? -RUN - 85 : -RUN, sliding ? 415 : body.ground ? RUN : Math.max(RUN,Math.min(415,airSpeed)));
      if (jumpQueued > 0) jumpQueued -= dt;
      if (body.ground) {
        coyote = 0.17 + jumpBonus;
        airJumps = 1;
        airBuffer = 0;
      } else {
        coyote -= dt;
        if (airBuffer > 0) airBuffer -= dt;
      }
      if (jumpQueued > 0 && coyote > 0) {
        body.vy = JUMP;
        body.ground = false;
        coyote = 0;
        jumpQueued = 0;
        airBuffer = 0;
      } else if (!body.ground && airJumps > 0 && airBuffer > 0 && body.vy > -70) {
        body.vy = HOP;
        airJumps = 0;
        airBuffer = 0;
      }
      body.vy += GRAV * dt;
      if (body.vy > 820) body.vy = 820;
      box = crateBox();
      if (onCrate) body.x += box.x - cratePrev;
      cratePrev = box.x;
      var prevX = body.x;
      body.x += body.vx * dt;
      prevY = body.y;
      body.y += body.vy * dt;
      if (resolveChimneyWalls(prevX, prevY)) return;
      body.ground = false;
      onCrate = false;
      best = null;
      if (body.vy >= 0 && prevY <= box.y + 8 && body.y >= box.y && body.x >= box.x + 8 && body.x <= box.x + box.w - 8) {
        best = { top: box.y, id: -1 };
      }
      for (n = 0; n < PLATFORMS.length; n++) {
        roof = PLATFORMS[n];
        if (roof.destroyed) continue;
        if (body.vy < 0) break;
        if (roof.cap) {
          var cap = capX(roof);
          var capTop = roof.y - roof.chimneyHeight;
          if (prevY <= capTop + 6 && body.y >= capTop && body.x >= cap - 4 && body.x <= cap + 46 &&
              (!best || capTop < best.top)) best = { top: capTop, id: n };
        }
        var top=slopeTop(roof,body.x);
        if (prevY > top + 8 && !(roof===slideRoof&&n===stood&&wasGrounded)) continue;
        if (body.y < top && !(roof===slideRoof && n===stood && wasGrounded && body.vy>=0)) continue;
        var edgeInset = roof.section || roof.permanentRoute ? 0 : 10;
        if (body.x < roof.x + edgeInset || body.x > roof.x + roof.w - edgeInset) continue;
        if (!best || top < best.top) best = { top: top, id: n };
      }
      for (var obstacleIndex = 0; obstacleIndex < ROOF_BLOCKS.length; obstacleIndex++) {
        var obstacle = ROOF_BLOCKS[obstacleIndex];
        if (PLATFORMS[obstacle.roof].destroyed || PLATFORMS[obstacle.roof]===slideRoof) continue;
        if (body.x < obstacle.x - 11 || body.x > obstacle.x + obstacle.w + 11 || body.y - 30 > obstacle.bottom) continue;
        if (body.vy >= 0 && prevY <= obstacle.y + 5 && body.y >= obstacle.y &&
            body.x >= obstacle.x && body.x <= obstacle.x + obstacle.w && (!best || obstacle.y < best.top)) {
          best = { top: obstacle.y, id: obstacle.roof };
        } else if (prevY > obstacle.y && body.y > obstacle.y && body.y <= obstacle.bottom + 6) {
          if (prevX <= obstacle.x - 10) body.x = obstacle.x - 11;
          else if (prevX >= obstacle.x + obstacle.w + 10) body.x = obstacle.x + obstacle.w + 11;
        }
      }
      if (best) {
        if(!wasGrounded && body.vy>300 && best.id>=0 && !reduceMotion())
          landingSnow={x:body.x,y:best.top,at:played};
        if (!wasGrounded && body.vy > 150 && window.TrentSfx) {
          window.TrentSfx.play('snow-step');
        }
        launchTime=0;
        body.y = best.top;
        body.vy = 0;
        body.ground = true;
        if (best.id < 0) onCrate = true;
        else {
          stood = best.id;
          if (!PLATFORMS[best.id].relay && !PLATFORMS[best.id].fragile && (PLATFORMS[best.id].permanent || (!escapeMode && PLATFORMS[best.id].role === 'main'))) cp = best.id;
        }
      }
      if (!onCrate && body.x > box.x - 16 && body.x < box.x + box.w + 16 && body.y > box.y + 18 && body.y - 48 < box.y + box.h) {
        if (body.x < box.x + box.w / 2) body.x = box.x - 18;
        else body.x = box.x + box.w + 18;
        body.vx = body.x < box.x ? Math.min(body.vx, 0) : Math.max(body.vx, 0);
      }
    }
    if (eaves && !tutorialPassed && tutorialReachedTop) {
      var tutorialTop = PLATFORMS[0].y - PLATFORMS[0].chimneyHeight;
      if (body.ground && stood === 1 && Math.abs(body.y - PLATFORMS[1].y) < 1) {
        tutorialPassed = true; tutorialAttempt = false; tutorialDoubleJumpHint = false;
      } else {
        if (body.x > capX(PLATFORMS[0]) + 46) tutorialAttempt = true;
        if (tutorialAttempt && body.y > tutorialTop + 60) {
          drop('Try a double jump: tap Jump again near the top of your first jump.');
          return;
        }
      }
    }
    if (Math.abs(body.vx) > 30 && body.ground) body.runT += dt;
    hurt = Math.max(0, hurt - dt);
    if (hurt === 0) {
      ball = snowballs().find(function (snow) {
        return body.y > snow.roofY - 40 && body.y < snow.roofY + 24 && Math.abs(body.x - snow.x) < snow.r + 12;
      });
      if (ball) {
        hitRoofHazard('The snowball knocked you off.');
      } else {
        ice = firstIcicle();
        if (ice.mode === 'fall' && overlapsBody(ice.x - 16, ice.hang, 32, ice.tip - ice.hang)) {
          hitRoofHazard('The icicle knocked you off.');
        } else {
          ice = secondIcicle();
          if (ice.mode === 'fall' && overlapsBody(ice.x - 16, ice.hang, 32, ice.tip - ice.hang)) {
            hitRoofHazard('The icicle knocked you off.');
          } else {
            var lanternHit = false;
            lanternBobs().forEach(function (swing) {
              if (hitsBob(swing)) lanternHit = true;
            });
            if (lanternHit) hitRoofHazard('The lantern knocked you off.');
            else {
              puffs = smokeList();
              for (si = 0; si < puffs.length; si++) {
                puff = puffs[si];
                if (!puff.danger) continue;
                if (overlapsBody(puff.x - 34, puff.y - 18 - puff.h, 68, puff.h)) {
                  hitRoofHazard('The smoke knocked you off.');
                  break;
                }
              }
            }
          }
        }
      }
    }
    if (state === 'play' && stood===PLATFORMS.indexOf(bellLanding) && !bellLanding.announced){
      bellLanding.announced=true;
      window.Field?.note('Checkpoint • Swing high or drop to the bell gallery');
    }
    if (state === 'play') updateBombing(dt);
    if (escapeMode && state === 'play' && body.ground) {
      PLATFORMS.forEach(function (roof, index) { if (roof.permanent && !roof.relay && !roof.fragile && !roof.destroyed && Math.abs(body.y - roof.y) < 1 && body.x >= roof.x + 10 && body.x <= roof.x + roof.w - 10) cp = index; });
    }
    if (state === 'play' && (body.y > WORLD_BOTTOM - 120 || body.x < -40 || body.x > WORLD_W + 40)) drop();
    if (state !== 'play') return;
    objectives.forEach(function (item) {
      var pickupWidth = eaves ? 64 : 28;
      if (item.taken || Math.abs(item.x - body.x) > pickupWidth || Math.abs(item.y - body.y) > 40) return;
      item.taken = true;
      if (window.TrentSfx) window.TrentSfx.play(eaves ? 'foley-metal-a' : 'foley-cloth-b');
      say(eaves ? 'Lantern recovered.' : 'Route marker collected.');

    });
    checkBoarding();
  }

  function firstIcicle() {
    if (eaves) return icicleAt(1470, PLATFORMS[4].y, 0);
    var roof = hazardRoof('ice1'); if (roof.destroyed) return {x:-1000,hang:-1000,tip:-1000,roofY:-1000,mode:'down'}; return icicleAt(roof.x + roof.w * .45, roof.y, 0);
  }

  function secondIcicle() {
    if (eaves) return icicleAt(2300, PLATFORMS[6].y, 1.3);
    var roof = hazardRoof('ice2'); if (roof.destroyed) return {x:-1000,hang:-1000,tip:-1000,roofY:-1000,mode:'down'}; return icicleAt(roof.x + roof.w * .55, roof.y, 1.3);
  }

  function trentFrame() {
    if (!body.ground) return body.vy < 0 ? 6 : 7;
    if (Math.abs(body.vx) > 30) {
      if (reduceMotion()) return 2;
      return 2 + (Math.floor(body.runT * 1000 / 90) % 4);
    }
    if (reduceMotion()) return 0;
    return Math.floor(visualTime * 1000 / 520) % 2;
  }

  function followCamera(dt) {
    var look = body.face * 56;
    var wantLook = state === 'play' && held.down && !body.climbing ? 300 : 0;
    if (camSnap || reduceMotion()) lookDown = wantLook;
    else lookDown += (wantLook - lookDown) * Math.min(1, dt * 6);
    // Leave the starting roof clear of the directional pad. Keep lower
    // landings above Jump while looking ahead on short screens.
    var crossing = PLATFORMS[stood].crossing;
    var tx = clamp(body.x + (crossing ? -410 + look * .4 : -310 + look), -165, WORLD_W - VIEW_W);
    var dropLook = !swing && !body.ground && !body.climbing ? clamp((body.vy - 100) * .12, 0, 58) : 0;
    // Bring the grip into view before takeoff and hold the pivot steady while riding.
    const ledge=PLATFORMS[stood];
    const nearLights=ledge.swing&&!ledge.destroyed&&body.ground&&ledge.x+ledge.w-body.x<325;
    const lift=nearLights?100*clamp((325-(ledge.x+ledge.w-body.x))/155,0,1):0;
    const focus=swing?swing.roof.y-314:body.y-202-lift+Math.max(lookDown,dropLook);
    var ty=clamp(focus,WORLD_TOP,WORLD_BOTTOM-VIEW_H);
    var k;
    if (camSnap || reduceMotion()) {
      camX = tx;
      camY = ty;
      camSnap = false;
      return;
    }
    k = Math.min(1, dt * 5.5);
    camX += (tx - camX) * k;
    camY += (ty - camY) * k;
  }

  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#07111c');
    g.addColorStop(0.55, '#16324e');
    g.addColorStop(1, '#0e1c2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function drawPanorama() {
    var iw;
    var ih;
    var scale;
    var dw;
    var dh;
    var extra;
    var u;
    var v;
    var span;
    if (!imageReady(panoramaImg)) return;
    iw = panoramaImg.naturalWidth;
    ih = panoramaImg.naturalHeight;
    scale = Math.max(VIEW_W / iw, (VIEW_H * 1.85) / ih);
    dw = iw * scale;
    dh = ih * scale;
    extra = Math.max(0, dw - VIEW_W);
    u = Math.max(0, camX) / Math.max(1, WORLD_W - VIEW_W);
    span = Math.max(1, (WORLD_BOTTOM - WORLD_TOP) - VIEW_H);
    v = (camY - WORLD_TOP) / span;
    ctx.drawImage(panoramaImg, -u * extra * 0.35, -v * (dh - VIEW_H) * 0.9, dw, dh);
  }

  function roofLight(x, y, rx, ry, color) {
    if (x < -rx || x > VIEW_W + rx || y < -ry || y > VIEW_H + ry) return;
    ctx.save();
    ctx.translate(x, y);ctx.scale(rx, ry);
    var fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, color);fade.addColorStop(1, 'transparent');
    ctx.fillStyle = fade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function drawStreetBand(y, alpha) {
    if (!imageReady(streetImg)) return;
    if (!streetBand) {
      streetBand = document.createElement('canvas');
      streetBand.width = 1040;
      streetBand.height = 219;
      var paint = streetBand.getContext('2d');
      paint.drawImage(streetImg, 0, streetImg.naturalHeight * .12,
        streetImg.naturalWidth, streetImg.naturalHeight * .53, 0, 0, 1040, 219);
      var fade = paint.createLinearGradient(0, 0, 0, 219);
      fade.addColorStop(0, 'transparent');fade.addColorStop(.31, '#fff');
      fade.addColorStop(.62, '#fff');fade.addColorStop(1, 'transparent');
      paint.globalCompositeOperation = 'destination-in';
      paint.fillStyle = fade;paint.fillRect(0, 0, 1040, 219);
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    var shift = (camX * .28) % streetBand.width;
    ctx.drawImage(streetBand, -shift, y);
    ctx.drawImage(streetBand, streetBand.width - shift, y);
    ctx.restore();
  }

  function drawEavesVillage() {
    drawStreetBand(clamp(254 - camY * .13, 217, 379), camX < 190 ? .29 : .62);
    if (camX > 190 && imageReady(timberHouse)) {
      var first = Math.max(1, Math.floor(camX * .56 / 390));
      for (var house = first; house <= first + 3; house++) {
        var x = house * 390 - camX * .56;
        var y = Math.max(VIEW_H - 14, 448 - camY * .23);
        ctx.save();
        ctx.globalAlpha = .57;
        ctx.filter = 'saturate(.63)';
        ctx.drawImage(timberHouse, x - 93, y - 146, 203, 146);
        ctx.restore();
        roofLight(x - 35, y - 58, 51, 32, 'rgba(223,168,104,.34)');
        if (!reduceMotion()) {
          var phase = (visualTime * .27 + house * .31) % 1;
          ctx.save();
          ctx.globalAlpha = Math.sin(phase * Math.PI) * .48;
          paintedProp('smoke', x + 26 + phase * 38, y - 147 - phase * 59, 48 + phase * 42, 59);
          ctx.restore();
        }
      }
    }
    var lantern = objectives[0];
    if (lantern && !lantern.taken) {
      roofLight(lantern.x - camX + 33, lantern.y - camY + 16, 133, 83, 'rgba(239,179,89,.27)');
    }
  }

  function drawBellTower(x, y) {
    if (x < -110 || x > VIEW_W + 110) return;
    ctx.save();ctx.translate(x, y);
    ctx.globalAlpha = .82;
    var stone = ctx.createLinearGradient(-55, 0, 51, 0);
    stone.addColorStop(0, '#26384a');stone.addColorStop(.61, '#4c5867');stone.addColorStop(1, '#283a4b');
    ctx.fillStyle = stone;
    ctx.fillRect(-53, -188, 106, 212);
    if (imageReady(roofImg)) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = .47;
      ctx.drawImage(roofImg, 0, roofImg.naturalHeight * .31, roofImg.naturalWidth, roofImg.naturalHeight * .62,
        -53, -188, 106, 212);
      ctx.restore();
    }
    ctx.fillStyle = '#26384b';
    ctx.beginPath();ctx.moveTo(-64, -188);ctx.lineTo(0, -259);ctx.lineTo(64, -188);ctx.closePath();ctx.fill();
    ctx.strokeStyle = '#8496a8';ctx.lineWidth = 5;
    ctx.beginPath();ctx.moveTo(-64, -187);ctx.lineTo(0, -259);ctx.lineTo(64, -187);ctx.stroke();
    ctx.fillStyle = '#1b2d3d';
    ctx.fillRect(-27, -179, 54, 27);
    ctx.fillStyle = '#c2bba9';
    ctx.beginPath();ctx.arc(0, -111, 20, 0, Math.PI * 2);ctx.fill();
    ctx.strokeStyle = '#384555';ctx.lineWidth = 2.4;
    var time = reduceMotion() ? 0 : visualTime;
    ctx.beginPath();
    ctx.moveTo(0, -111);ctx.lineTo(Math.sin(.7 + time * .06) * 15, -111 - Math.cos(.7 + time * .06) * 15);
    ctx.moveTo(0, -111);ctx.lineTo(-8, -105);ctx.stroke();
    var flap = Math.sin(time * 2.7) * 5;
    ctx.fillStyle = '#657280';
    ctx.beginPath();ctx.moveTo(0, -254);ctx.lineTo(0, -272);
    ctx.quadraticCurveTo(18, -278 + flap, 40, -267 + flap);ctx.lineTo(4, -263);ctx.closePath();ctx.fill();
    ctx.restore();
  }

  function drawLanternValley() {
    var streetY = clamp(268 - camY * .18, 234, 377);
    drawStreetBand(streetY, .67);
    roofLight(VIEW_W * .28, 58, 300, 108, 'rgba(161,186,208,.23)');
    var high = objectives[0];
    var low = objectives[1];
    if (high) drawBellTower(VIEW_W * .58 + (high.x - camX - VIEW_W / 2) * .32, streetY + 92);
    if (low) {
      var x = VIEW_W * .64 + (low.x - camX - VIEW_W / 2) * .35;
      roofLight(x, streetY + 76, 151, 49, 'rgba(223,167,96,.21)');
    }
  }

  function drawBlackoutStreet() {
    var calm = clamp((SLEIGH_X - body.x) / 950, 0, 1);
    var y = clamp(279 - camY * .16, 223, 382);
    drawStreetBand(y, .76);
    var darkness = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    darkness.addColorStop(0, 'rgba(13,23,40,.26)');
    darkness.addColorStop(1, 'rgba(12,24,40,.59)');
    ctx.fillStyle = darkness;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    roofLight(SLEIGH_X - camX, PLATFORMS[GOAL].y - camY - 31, 245, 135, 'rgba(234,174,100,.45)');
    if (reduceMotion()) return;
    var distant = (visualTime % 11) / .55;
    if (distant < 1 && calm > 0) {
      roofLight(119, 77, 260, 103, 'rgba(219,165,131,' + Math.sin(distant * Math.PI) * calm * .26 + ')');
      roofLight(183, y + 80, 101, 43, 'rgba(212,159,114,' + Math.sin(distant * Math.PI) * calm * .18 + ')');
    }
    roofBlasts.forEach(function (blast) {
      var x = blast.x - camX;
      if (x < -180 || x > VIEW_W + 180) return;
      var y = blast.y - camY;
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * blast.age) * .47;
      paintedProp('smoke', x - 84 + blast.age * 37, y + blast.age * 43 - 30, 172, 87);
      ctx.restore();
      roofLight(x, y * .55, 178, 66, 'rgba(227,174,124,' + Math.max(0, .23 - blast.age * .63) + ')');
    });
  }

  function drawRoofs() {
    var n;
    var roof;
    var dh;
    if (!imageReady(roofImg)) return;
    for (n = 0; n < PLATFORMS.length; n++) {
      roof = PLATFORMS[n];
      if (roof.destroyed || roof.x + roof.w < camX || roof.x > camX + VIEW_W || roof.y < camY - 300 || roof.y-(roof===slideRoof?slideDrop:0) > camY + VIEW_H) continue;
      dh = Math.min(roof.drawDepth, roof.w * roofImg.naturalHeight / roofImg.naturalWidth);
      if (imageReady(eavesBeam) && roof !== slideRoof && !roof.fragile && roof.w >= 120 && roof.drawDepth >= 55) {
        // Keep the beam's decorative lamp out of the playable lantern route.
        const x=roof.x-camX+roof.w*.055, y=roof.y-camY+dh*.64;
        const w=roof.w*.89, h=Math.min(72,roof.w*.16);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x,y,w,h*.46);
        ctx.rect(x,y,w*.42,h);
        ctx.rect(x+w*.58,y,w*.42,h);
        ctx.clip();
        ctx.drawImage(eavesBeam,x,y,w,h);
        ctx.restore();
      }
      if(roof===slideRoof){
        ctx.save();ctx.translate(roof.x-camX,roof.y-camY-slideDrop);ctx.transform(1,slideDrop/roof.w,0,1,0,0);
        ctx.drawImage(roofImg,0,0,roof.w,dh);ctx.restore();
      }else ctx.drawImage(roofImg, roof.x - camX, roof.y - camY, roof.w, dh);
      if(roof!==slideRoof && roof.w>138 && !reduceMotion()){
        const gust=(visualTime*.31+n*.73)%1;
        Front.air(ctx,2,roof.x-camX+roof.w-42+gust*81,roof.y-camY-8,169,46,.66*Math.sin(gust*Math.PI));
      }
      if(roof.fragile){
        ctx.save();ctx.translate(roof.x-camX,roof.y-camY);
        const stress=roof.crackAt?clamp(1-(roof.crackAt-played)/1.85,0,1):0;
        ctx.strokeStyle=stress>.58?'#ffae65':'#382f34';ctx.lineWidth=2+stress*2;
        for(let x=26;x<roof.w-8;x+=53){
          ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-8,9);ctx.lineTo(x+3,14);
          ctx.lineTo(x-5,19+stress*34);ctx.stroke();
          if(stress&&!reduceMotion())paintedProp('smoke',x-18,43*((played*2+x*.31)%1),39*stress,19*stress);
        }
        ctx.restore();
      }
      if (!escapeMode && roof.permanentRoute && roof!==slideRoof) { ctx.fillStyle = '#eac976'; ctx.fillRect(roof.x - camX + 8, roof.y - camY + Math.min(16, dh * .55), roof.w - 16, Math.min(4, dh * .35)); }
    }
  }

  function capX(roof) {
    var span = Math.max(0, roof.w - 74);
    if (roof.cap === 'left') return roof.x + 16;
    if (roof.cap === 'right') return roof.x + roof.w - 58;
    var along = typeof roof.cap === 'number' ? roof.cap : 0.5;
    return roof.x + 16 + span * Math.max(0, Math.min(1, along));
  }

  function drawCaps() {
    var n;
    var roof;
    var x;
    var y;
    for (n = 0; n < PLATFORMS.length; n++) {
      roof = PLATFORMS[n];
      if (roof.destroyed || !roof.cap) continue;
      x = capX(roof) - camX;
      y = roof.y - camY;
      var height = roof.chimneyHeight;
      if (x < -56 || x > VIEW_W + 6 || y < 0 || y - height > VIEW_H) continue;
      Winter.contact(ctx,x+21,y+5,38,8,.78);
      var painted = paintedProp('chimney', x - 6, y - height, 54, height+6);
      if (!painted) {
        ctx.fillStyle = '#5c4034';
        ctx.fillRect(x, y - height + 24, 42, height - 24);
      }
      ctx.fillStyle = '#b28c5c';
      for (var rung = 18; rung <= height - 20; rung += 18) ctx.fillRect(x + 7, y - rung, 28, 4);
      if (!painted) {
        ctx.fillStyle = '#c5d0dc';
        ctx.fillRect(x - 6, y - height + 14, 54, 12);
        ctx.fillStyle = '#241c18';
        ctx.fillRect(x + 10, y - height, 22, 16);
      }
    }
  }

  function drawRoofBlocks() {
    ROOF_BLOCKS.forEach(function (obstacle) {
      if (PLATFORMS[obstacle.roof].destroyed || PLATFORMS[obstacle.roof]===slideRoof) return;
      var x = obstacle.x - camX;
      var y = obstacle.y - camY;
      if (x > VIEW_W + 50 || x + obstacle.w < -50) return;
      if (eaves && imageReady(presentImg)) {
        var width = obstacle.h * presentImg.naturalWidth / presentImg.naturalHeight;
        ctx.drawImage(presentImg, x + (obstacle.w - width) / 2, y, width, obstacle.h);
        return;
      }
      if (paintedProp('roof-crate', x - 2, y - 3, obstacle.w + 4, obstacle.h + 3)) return;
      ctx.fillStyle = '#614838';
      ctx.fillRect(x, y, obstacle.w, obstacle.h);
      ctx.fillStyle = '#a37c58';
      ctx.fillRect(x + 4, y + 7, obstacle.w - 8, obstacle.h - 11);
      ctx.fillStyle = '#e3edf3';
      ctx.fillRect(x - 2, y - 3, obstacle.w + 4, 8);
    });
  }

  function drawIce() {
    ICE_PATCHES.forEach(function (ice) {
      if (ice.roof.destroyed || ice.roof===slideRoof) return;
      var x = ice.x - camX;
      var y = ice.y - camY;
      ctx.fillStyle = 'rgba(130, 211, 235, .8)';
      ctx.beginPath();
      ctx.ellipse(x + ice.w / 2, y + 3, ice.w / 2, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e0fbff';
      ctx.lineWidth = 2;
      for (var line = 14; line < ice.w - 22; line += 31) {
        ctx.beginPath();
        ctx.moveTo(x + line, y + 4);
        ctx.lineTo(x + line + 18, y + 1);
        ctx.stroke();
      }
    });
  }

  function drawWind() {
    WIND_ZONES.forEach(function (zone) {
      if (zone.roof.destroyed) return;
      var t = windTime(zone);
      if (t < 1.75) return;
      var blowing = t >= 2.55;
      var x = zone.x - camX;
      var y = zone.y - camY;
      ctx.strokeStyle = blowing ? 'rgba(219, 244, 255, .86)' : 'rgba(219, 244, 255, .48)';
      ctx.lineWidth = blowing ? 3 : 2;
      for (var streak = 0; streak < 9; streak++) {
        var shift = reduceMotion() ? 0 : visualTime * (blowing ? 200 : 65);
        var offset = zone.w - 45 - ((shift + streak * 57) % (zone.w - 45));
        var height = 12 + (streak * 23) % 105;
        ctx.beginPath();
        ctx.moveTo(x + 42 + offset, y - height);
        ctx.quadraticCurveTo(x + 16 + offset, y - height - 6, x + offset, y - height);
        ctx.stroke();
      }
    });
  }

  function drawCrate() {
    var box = crateBox();
    if (!imageReady(crateImg)) return;
    Winter.contact(ctx,box.x-camX+box.w/2,box.y-camY+box.h,box.w*.7,7);
    ctx.drawImage(crateImg, box.x - camX, box.y - camY, box.w, box.h);
  }

  function drawSnowball() {
    snowballs().forEach(function (ball) {
      if (ball.r <= 0) return;
      var x = ball.x - camX;
      var y = ball.y - camY;
      Winter.contact(ctx,x,ball.roofY-camY+2,ball.r*1.18,7,.74);
      ctx.save();
      ctx.translate(x, y);
      if (!reduceMotion()) ctx.rotate((ball.x / Math.max(1, ball.r)) % (Math.PI * 2));
      var paintedBall = paintedProp('snowball', -ball.r, -ball.r, ball.r * 2, ball.r * 2);
      ctx.restore();
      if (paintedBall) return;
      ctx.fillStyle = '#f4f7fb';
      ctx.beginPath();
      ctx.arc(x, y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d5e2ef';
      ctx.beginPath();
      ctx.arc(x - 6, y - 6, ball.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawIcicle(ice) {
    var x = ice.x - camX + (ice.shake && !reduceMotion() ? Math.sin(visualTime * 46) * 3 : 0);
    var hang = ice.hang - camY;
    var tip = ice.tip - camY;
    if (ice.mode === 'down') {
      if (ice.impactAge === undefined || ice.impactAge > .32) return;
      var scatter = reduceMotion() ? .8 : ice.impactAge / .32;
      ctx.save();
      ctx.globalAlpha = reduceMotion() ? .65 : 1 - scatter;
      for (var shard = 0; shard < 5; shard++) {
        var side = shard - 2;
        var shardX = x + side * (5 + 12 * scatter);
        var shardY = tip - Math.sin(scatter * Math.PI) * (10 + Math.abs(side) * 4);
        paintedProp('icicle', shardX - 3, shardY - 8, 6, 9);
      }
      ctx.restore();
      return;
    }
    if (ice.mode === 'hang' || ice.mode === 'warn') {
      ctx.fillStyle = 'rgba(210, 224, 234, 0.45)';
      ctx.beginPath();
      ctx.ellipse(ice.x - camX, ice.roofY - camY + 2, 18, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (paintedProp('icicle', x - 13, hang, 26, tip - hang)) {
      if (ice.mode === 'warn') {
        ctx.strokeStyle = '#e9f8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 7, hang + 8);
        ctx.lineTo(x + 2, hang + 15);
        ctx.lineTo(x - 3, hang + 23);
        ctx.stroke();
      }
      return;
    }
    ctx.fillStyle = ice.mode === 'warn' ? '#d7ecf6' : '#e7f3f8';
    ctx.beginPath();
    ctx.moveTo(x - 12, hang);
    ctx.lineTo(x + 12, hang);
    ctx.lineTo(x, tip);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 120, 140, 0.7)';
    ctx.stroke();
  }

  function drawLantern() {
    lanternBobs().forEach(function (bob) {
      ctx.strokeStyle = '#cbb48a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bob.px - camX, bob.py - camY);
      ctx.lineTo(bob.x - camX, bob.y - camY);
      ctx.stroke();
      if (paintedProp('lantern', bob.x - camX - 15, bob.y - camY - 17, 30, 39)) return;
      ctx.fillStyle = '#f0d7a8';
      ctx.beginPath();
      ctx.arc(bob.x - camX, bob.y - camY, bob.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6230';
      ctx.fillRect(bob.x - camX - 7, bob.y - camY - 4, 14, 10);
    });
  }

  function drawPuffs() {
    var list = smokeList();
    var i;
    var p;
    var x;
    var y;
    for (i = 0; i < list.length; i++) {
      p = list[i];
      x = p.x - camX;
      y = p.y - camY;
      if (!paintedProp('chimney', x - 20, y - 36, 40, 36)) {
        ctx.fillStyle = '#6a5348';
        ctx.fillRect(x - 16, y - 28, 32, 28);
        ctx.fillStyle = '#d5dde6';
        ctx.fillRect(x - 20, y - 34, 40, 8);
      }
      if (p.h < 8) continue;
      ctx.globalAlpha = p.danger ? .86 : .54;
      var paintedSmoke = paintedProp('smoke', x - 35, y - 36 - p.h, 70, p.h + 15);
      ctx.globalAlpha = 1;
      if (paintedSmoke) continue;
      ctx.fillStyle = p.danger ? 'rgba(206, 214, 222, 0.72)' : 'rgba(206, 214, 222, 0.4)';
      ctx.beginPath();
      ctx.ellipse(x, y - 36 - p.h * 0.45, p.danger ? 30 : 14, Math.max(12, p.h * 0.45), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawOpeningLesson() {
    if (!eaves || tutorialPassed || body.x > PLATFORMS[1].x + 60) return;
    if (tutorialReachedTop && !tutorialDoubleJumpHint) return;
    var x = capX(PLATFORMS[0]) + 21 - camX;
    var cardX = clamp(x + 205, 180, VIEW_W - 170), cardY = 105;
    ctx.fillStyle = '#102635f2';ctx.fillRect(cardX - 150, cardY, 300, 62);
    ctx.fillStyle = '#fff1d4';ctx.font = 'bold 19px system-ui';ctx.textAlign = 'center';
    ctx.fillText(tutorialDoubleJumpHint ? 'Try a double jump' : 'Climb this chimney', cardX, cardY + 24);
    ctx.font = 'bold 15px system-ui';
    ctx.fillText(tutorialDoubleJumpHint ? 'Tap Jump again near the top' : 'Hold the left-side ▲ button', cardX, cardY + 48);
    if (!tutorialReachedTop) {
      var y = clamp(PLATFORMS[0].y - 100 - camY, 178, VIEW_H - 90);
      ctx.strokeStyle = '#ff3030';ctx.fillStyle = '#ff3030';ctx.lineWidth = 5;
      ctx.beginPath();ctx.moveTo(x + 72, y);ctx.lineTo(x + 13, y);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x + 6, y);ctx.lineTo(x + 31, y - 15);ctx.lineTo(x + 31, y + 15);ctx.closePath();ctx.fill();
    }
  }

  function drawCrossingCues() {
    // Point back toward a missed marker when the player retraces the route.
    var back = objectives.some(function (o) { return !o.taken && o.x < body.x - 120; });
    function chevron(x, y, dx, dy) {
      x -= camX; y -= camY;
      if (x < 16 || y < 70 || x > VIEW_W - 16 || y > VIEW_H - 16) return;
      if (y > 290 && (flags || x < 150 || x > view.jumpLeft - 18)) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      for (var i = -10; i <= 2; i += 12) {
        ctx.moveTo(i - 4, -9); ctx.lineTo(i + 5, 0); ctx.lineTo(i - 4, 9);
      }
      ctx.strokeStyle = '#15212e'; ctx.lineWidth = 9; ctx.stroke();
      ctx.strokeStyle = '#ffdb74'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
    }
    crossings.sections.forEach(function (section) {
      if (section.x > camX + VIEW_W || section.x + crossings.span < camX) return;
      var dir = section.up ? 1 : -1;
      var base = section.base, turn = section.turn, crest = section.crest;
      if (section.up !== back) {
        [base, turn].forEach(function (r, i) {
          var x = capX(r) + 21;
          var turnBack = section.lateTurn ? i === 1 : i === 0;
          var side = turnBack ? -dir : dir;
          chevron(x + (r.cap === 'left' ? 42 : -42), r.y - 90, 0, -1);
          chevron(x + side * 62, r.y - r.chimneyHeight - 34, side, -1);
        });
        if (section.step) chevron(section.step.x + section.step.w / 2, section.step.y - 38, dir, -1);
      } else {
        [crest, section.step, turn].forEach(function (r) {
          if (!r) return;
          var side = r === (section.lateTurn ? section.step : turn) ? dir : -dir;
          chevron(r.x + (side < 0 ? -22 : r.w + 22), r.y + 22, 0, 1);
        });
      }
    });
  }

  function drawLedgeCues() {
    var above = null;
    var below = null;
    PLATFORMS.forEach(function (roof) {
      if (roof.destroyed || roof.crossing) return;
      var dx = Math.max(roof.x - body.x, body.x - (roof.x + roof.w), 0);
      // Warn about the leading edge of a lower roof while Jump covers it.
      var edge = roof.x - camX;
      var covered = edge >= view.jumpLeft - 10 && edge < VIEW_W &&
        roof.y - camY >= view.jumpTop - 8 && roof.y - camY < VIEW_H;
      if (covered) cue(roof, view.jumpTop - 40, 1, edge);
      if (covered || dx > 235) return;
      var screenY = roof.y - camY;
      if (screenY < 22 && (!above || roof.y > above.y)) above = roof;
      if (screenY > VIEW_H - 25 && (!below || roof.y < below.y)) below = roof;
    });
    cue(above, 86, -1);
    cue(below, VIEW_H - 40, 1);

    function cue(roof, y, dir, edge) {
      if (!roof) return;
      var x = edge === undefined
        ? clamp(roof.x + roof.w / 2 - camX, 213, VIEW_W - 120)
        : Math.min(edge, VIEW_W - 36);
      if (y > view.jumpTop - 32) x = Math.min(x, view.jumpLeft - 36);
      ctx.fillStyle = '#102b3c';
      ctx.beginPath();
      ctx.arc(x, y, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff3030';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, y - dir * 16);
      ctx.lineTo(x, y + dir * 14);
      ctx.moveTo(x - 12, y + dir * 2);
      ctx.lineTo(x, y + dir * 14);
      ctx.lineTo(x + 12, y + dir * 2);
      ctx.stroke();
    }
  }

  function drawObjectiveGuides() {
    if (state !== 'play' || (!eaves && !flags)) return;
    var remaining = objectives.filter(function (item) { return !item.taken; });
    remaining.forEach(function (item, index) {
      var x = VIEW_W / 2 + (index - (remaining.length - 1) / 2) * (remaining.length > 2 ? 86 : 124);
      var label = eaves ? 'LANTERN' : 'FLAG ' + (objectives.indexOf(item) + 1);
      drawObjectiveArrow(item, label, x);
    });
  }

  function drawObjectiveArrow(item, label, x) {
    var y = flags ? VIEW_H - 53 : VIEW_H / 2;
    var angle = Math.atan2(item.y - camY - 32 - y, item.x - camX - x);

    ctx.save();
    ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.ox, dpr * view.oy);
    ctx.fillStyle = '#102b3cf2';
    ctx.fillRect(x - 57, y - 23, 114, 64);
    ctx.fillStyle = '#ffdb54';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 27);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-17, -4);
    ctx.lineTo(2, -4);
    ctx.lineTo(2, -12);
    ctx.lineTo(19, 0);
    ctx.lineTo(2, 12);
    ctx.lineTo(2, 4);
    ctx.lineTo(-17, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSleigh() {
    var w = SLEIGH_W;
    var h;
    var roof = PLATFORMS[GOAL];
    if (!imageReady(sleighImg)) return;
    h = w * sleighImg.naturalHeight / sleighImg.naturalWidth;
    ctx.drawImage(sleighImg, SLEIGH_X - camX, roof.y - camY - h + 10, w, h);
    if (!reduceMotion()) {
      var glint = (visualTime * 0.22) % 1;
      ctx.save();
      ctx.globalAlpha = Math.sin(glint * Math.PI) * .65;
      ctx.fillStyle = '#fff3cb';
      ctx.fillRect(SLEIGH_X - camX + w * (.18 + glint * .58), roof.y - camY - h * .25, 6, 2);
      ctx.restore();
    }
  }

  function drawTrent() {
    var frame;
    var destH = 132;
    if (!fallScene?.returning && body.ground && !body.climbing && !swing) Winter.contact(ctx,body.x-camX,body.y-camY+3,33,7,.74);
    if (fallScene?.returning && imageReady(fallImg)) {
      const t = clamp((fallScene.time-BOUNCE_END)/.38,0,1);
      drawFallPose(0,body.x-camX,body.y-camY-150*(1-t*t),132);
      return;
    }
    if (state === 'falling' && imageReady(fallImg)) {
      drawFallPose(fallScene.time < .2 ? 0 : 1, body.x - camX, body.y - camY, 124);
      return;
    }
    if ((body.climbing || swing) && imageReady(climbHoldsImg)) {
      var goingDown = held.down && !held.climb;
      var crown = swing ? 0 : climbRoof.y - climbRoof.chimneyHeight;
      var approachingEnd = !swing && (goingDown ? climbRoof.y - body.y < 30 : body.y - crown < 33);
      var gripFrame = swing ? 1 : 0;
      if (!swing && !reduceMotion()) {
        if (approachingEnd) gripFrame = goingDown ? 0 : 3;
        else if (body.climbT < .16) gripFrame = goingDown ? 3 : 0;
        else {
          var stride = Math.floor((body.climbT - .16) * 6) % 2;
          gripFrame = goingDown ? 2 - stride : 1 + stride;
        }
      }
      var cellW = climbHoldsImg.naturalWidth / 2;
      var cellH = climbHoldsImg.naturalHeight / 2;
      var gripWidth = destH * cellW / cellH;
      ctx.save();
      ctx.translate(body.x - camX, body.y - camY);
      if(swing){
        ctx.translate(15,-handHeight);
        ctx.rotate(-gripPoint(swing.roof).angle*.34);
        ctx.translate(-15,handHeight);
      }
      if (gripFrame === 2) ctx.scale(-1, 1);
      ctx.drawImage(climbHoldsImg, gripFrame % 2 * cellW, Math.floor(gripFrame / 2) * cellH,
        cellW, cellH, -gripWidth / 2, -destH * .98, gripWidth, destH);
      ctx.restore();
      return;
    }
    if (body.climbing && imageReady(climbImg)) {
      var still = reduceMotion();
      var descending = held.down && !held.climb;
      var cycle = Math.floor(body.climbT * 8) % 4;
      var climbFrame = still ? 0 : descending ? (4 - cycle) % 4 : cycle;
      var cw = climbImg.naturalWidth / 2, ch = climbImg.naturalHeight / 2;
      var width = destH * cw / ch;
      var entry = still ? 0 : Math.max(0, 1 - body.climbT / .19);
      ctx.save();
      ctx.translate(body.x - camX + climbSide * 8 * entry, body.y - camY);
      ctx.rotate(climbSide * entry * .095);
      ctx.drawImage(climbImg, climbFrame % 2 * cw, Math.floor(climbFrame / 2) * ch, cw, ch,
        -width / 2, -destH, width, destH);
      ctx.restore();
      return;
    }
    if (!imageReady(trentImg)) return;
    frame = trentFrame();
    var frameW = trentImg.naturalWidth / 4;
    var frameH = trentImg.naturalHeight / 2;
    var paintedW = destH * frameW / frameH;
    ctx.save();
    ctx.translate(body.x - camX, body.y - camY);
    if (body.face < 0) ctx.scale(-1, 1);
    if(body.ground && slideRoof && PLATFORMS[stood]===slideRoof){if(!reduceMotion()&&body.vx>100)paintedProp('smoke',-66,-16,68,27);
      ctx.rotate(-.30);ctx.scale(1,.79);}
    ctx.drawImage(trentImg,
      frame % 4 * frameW, Math.floor(frame / 4) * frameH, frameW, frameH,
      -paintedW / 2, -destH * 0.982, paintedW, destH);
    ctx.restore();
  }

  function drawFallPose(frame, x, y, size) {
    var cellW = fallImg.naturalWidth / 2;
    var cellH = fallImg.naturalHeight / 2;
    var width = size * cellW / cellH;
    ctx.drawImage(fallImg, frame % 2 * cellW, Math.floor(frame / 2) * cellH, cellW, cellH,
      x - width / 2, y - size, width, size);
  }

  function drawMackRescue() {
    const {time,still} = fallScene;
    const age = time-FALL_STREET_CUT;
    const bounce = time-CATCH_AT;
    // Pull the catch away from the touch controls. Enter from the nearer side.
    const x = clamp(fallScene.x,350,VIEW_W-350);
    const dir = x < VIEW_W/2 ? 1 : -1;
    const progress = still ? 1 : clamp(age/1.22,0,1);
    const remaining = (dir>0 ? x : VIEW_W-x)+245;
    const slide = remaining*(1-progress)*(1-.43*progress);
    const spring = still ? 0 : Math.sin(Math.PI*clamp(bounce/.24,0,1));
    const floor = 329, bed = floor-60+25*spring;
    const frame = progress===1 ? 0 : 4+Math.floor(age*14)%4;
    const dogX = 163+Math.sin(Math.PI*clamp((age-1.22)/.47,0,1))*7;
    ctx.save();
    ctx.translate(x-dir*slide,0);
    ctx.scale(dir,1);
    Winter.contact(ctx,0,floor,109,9,.78);
    Winter.contact(ctx,dogX,floor-3,58,9,.88);
    if (progress<1) Winter.effect(ctx,3,age*10,-87,floor,64,true);
    if (imageReady(mackRun)) {
      const w=mackRun.naturalWidth/4,h=mackRun.naturalHeight/2;
      ctx.drawImage(mackRun,frame%4*w,Math.floor(frame/4)*h,w,h,dogX-56,floor-72,112,76);
    }
    // Two strands of the tow line meet at Mack's collar.
    ctx.lineCap='round';
    for (const dy of [0,5]) {
      ctx.beginPath();
      ctx.moveTo(96,bed+9+dy);
      ctx.quadraticCurveTo(132,bed+20+dy+5*progress,dogX+14,floor-39);
      ctx.strokeStyle='#372416';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#ddb477';ctx.lineWidth=1.6;ctx.stroke();
    }
    if (imageReady(trampoline)) {
      ctx.drawImage(trampoline,-107,bed-12,214,floor-bed+15);
    } else {
      ctx.fillStyle='#9e2921';ctx.fillRect(-101,bed,202,12);
      ctx.fillStyle='#86786b';ctx.fillRect(-88,bed+12,7,floor-bed-12);ctx.fillRect(81,bed+12,7,floor-bed-12);
    }
    ctx.restore();
    if (imageReady(fallImg)) {
      const descent = still ? 1 : clamp(age/(CATCH_AT-FALL_STREET_CUT),0,1);
      const rise = still ? 0 : clamp((bounce-.12)/.46,0,1);
      const y = 45+(bed+10-45)*descent*descent - 345*rise*(1.42-.42*rise);
      drawFallPose(rise>.12 ? 0 : 1,x-36*(1-descent),y,133);
    }
  }

  function drawStreetImpact() {
    drawSky();
    if (imageReady(impactStreetImg)) {
      ctx.drawImage(impactStreetImg, 0, 0, VIEW_W, VIEW_H);
    } else {
      drawPanorama();
      ctx.fillStyle = '#65788d';
      ctx.fillRect(0, 286, VIEW_W, 104);
    }
    if (fallScene.rescue) {
      drawMackRescue();
      return;
    }
    var x = fallScene.x;
    var streetY = 314;
    var sinceImpact = fallScene.time - FALL_IMPACT;
    if (sinceImpact < 0) {
      var approach = clamp((fallScene.time - FALL_STREET_CUT) / (FALL_IMPACT - FALL_STREET_CUT), 0, 1);
      if (imageReady(fallImg)) drawFallPose(1, x - 36 * (1 - approach), 45 + (streetY - 45) * approach * approach, 133);
      return;
    }

    // An irregular pool stays on the snow while the airborne drops settle.
    var spread = Math.min(1, .22 + Math.sqrt(sinceImpact) * 1.5);
    ctx.fillStyle = '#5b111e';
    ctx.beginPath();
    ctx.ellipse(x + 11, streetY + 2, 86 * spread, 14 * spread, -.04, 0, Math.PI * 2);
    ctx.fill();
    for (var i = 0; i < 24; i++) {
      var angle = i * 2.39996;
      var distance = 43 + (i * 19 % 97);
      var drift = Math.min(1, sinceImpact * (2.6 + i % 3));
      var height = reduceMotion() ? 0 : Math.max(0, sinceImpact * (125 + i % 5 * 30) - sinceImpact * sinceImpact * 520);
      ctx.fillStyle = i % 3 === 0 ? '#a42d3e' : '#751a29';
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(angle) * distance * drift,
        streetY + Math.sin(angle) * distance * .18 * drift - height,
        2 + i % 5, 1.5 + i % 3, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    if (imageReady(fallImg)) {
      Aftermath.stain(ctx,x+8,streetY+3,126,sinceImpact*4);
      const bounce=reduceMotion()?1:clamp(sinceImpact*2,0,1);
      Aftermath.prop(ctx,7,x+66+bounce*83,streetY-42*Math.sin(bounce*Math.PI),42,bounce*6.28);
      drawFallPose(sinceImpact < .11 ? 2 : 3, x, streetY + 1, 133);
    } else if (imageReady(trentImg)) {
      ctx.save();
      ctx.translate(x, streetY - 20);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(trentImg, 0, 0, trentImg.naturalWidth / 4, trentImg.naturalHeight / 2, -42, -64, 84, 115);
      ctx.restore();
    }
    drawSnow();
  }

  function drawSnow() {
    var f;
    if (reduceMotion()) return;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (fi = 0; fi < flakes.length; fi++) {
      f = flakes[fi];
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render(dt) {
    if (state === 'boxing') { fight.draw(ctx, cssW, cssH, dpr); return; }
    var mag = reduceMotion() ? 0 : shake;
    followCamera(dt || 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.setTransform(
      dpr * view.s, 0, 0, dpr * view.s,
      dpr * (view.ox + Math.sin(visualTime * 34) * mag),
      dpr * (view.oy + (reduceMotion() ? 0 : Math.cos(visualTime * 29) * mag * 0.4))
    );
    if(attic&&attic.t>=0){drawAttic();return;}
    if (fallScene && !fallScene.returning && fallScene.time >= FALL_STREET_CUT) {
      drawStreetImpact();
      return;
    }
    drawSky();
    drawPanorama();
    Front.aurora(ctx,VIEW_W,174,visualTime,escapeMode?.25:.48);
    Front.drift(ctx,1,VIEW_W,106,166,visualTime*.47,camX*.06,.24);
    if (eaves) drawEavesVillage();
    else if (flags) drawLanternValley();
    else if (escapeMode) drawBlackoutStreet();
    drawSearchlights();
    for(let i=0;i<3;i++){
      const x=((i*571-camX*.27)%1713+1713)%1713-150;
      if(imageReady(timberHouse)){
        ctx.save();ctx.globalAlpha=.81;
        ctx.drawImage(timberHouse,x-118,VIEW_H-174,256,190);
        Front.prop(ctx,12,x,VIEW_H-34,70);
        Front.light(ctx,x,VIEW_H-66,82,.34+.09*Math.sin(visualTime*6));
        ctx.restore();
      }
    }
    // Keep the distant patrol on the snowy street below the roof route.
    if (imageReady(roofImg)) {
      ctx.save();
      ctx.globalAlpha=.55;
      for (let i=-1;i<3;i++) ctx.drawImage(roofImg,0,0,roofImg.naturalWidth,roofImg.naturalHeight*.36,i*530-28-(camX*.27%530),VIEW_H-18,592,28);
      ctx.globalAlpha=.78;
      for(let i=0;i<3;i++){
        const patrol=(i*571-(camX*.27+visualTime*37)%571);
        Winter.contact(ctx,patrol,VIEW_H-13,34,6);
        Front.prop(ctx,4,patrol,VIEW_H-13,58,Math.sin(visualTime*9)*.04);
      }
      ctx.restore();
    }
    if(escapeMode)for(const roof of PLATFORMS){
      if(roof.cap||roof.destroyed||roof.permanent||roof.x>camX+VIEW_W||roof.x+roof.w<camX)continue;
      const stack=breakableStack(roof);
      ctx.save();ctx.globalAlpha=.8;
      paintedProp('chimney',stack.x-camX-17,roof.y-camY-stack.h,34,stack.h+4);
      ctx.restore();
    }
    Front.drift(ctx,0,VIEW_W,VIEW_H*.84,135,visualTime,camX*.16,.36);
    drawRoofs();
    drawCaps();
    drawRooftopAction();
    drawIce();
    drawRoofBlocks();
    drawCrate();
    drawSnowball();
    drawIcicle(firstIcicle());
    drawIcicle(secondIcicle());
    drawLantern();
    drawPuffs();
    drawWind();
    drawSleigh();
    if (escapeMode && !bossBeaten) fight.drawGuard(ctx, GUARD_X - camX, PLATFORMS[GOAL].y - camY, 178);
    drawBombing();
    for(const m of roofMarks){
      if(!m.roof.destroyed)Aftermath.stain(ctx,m.x-camX,slopeTop(m.roof,m.x)-camY,47,visualTime-m.t);
    }
    if(fallScene?.reason && !fallScene.rescue)Aftermath.spray(ctx,body.x-camX,body.y-camY-74,-body.face,fallScene.time,1.15);
    objectives.forEach(function (item) {
      if (item.taken) return;
      var x = item.x - camX;
      var y = item.y - camY;
      if (eaves) {
        ctx.fillStyle = 'rgba(255, 202, 110, .26)';
        ctx.beginPath();
        ctx.arc(x, y - 33, 36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(x, flags ? y - 4 : y - 58);
      if (!reduceMotion()) ctx.rotate(Math.sin(visualTime * 2 + item.x * .01) * (flags ? .06 : .09));
      paintedProp(flags ? 'flag' : 'lantern', -19, flags ? -54 : 0, 38, 54);
      ctx.restore();
    });
    if(roofFlock)Winter.birds(ctx,roofFlock.x-camX,roofFlock.y-camY,played-roofFlock.start);
    if(attic){
      const age=.44+attic.t,x=body.x-camX,y=body.y-camY;
      ctx.fillStyle='#1a1012';ctx.beginPath();ctx.ellipse(x,y+12,74*age/.44,23,.12,0,7);ctx.fill();
      ctx.save();ctx.beginPath();ctx.rect(0,0,VIEW_W,y+19);ctx.clip();
      ctx.translate(0,age*age*770);drawTrent();ctx.restore();
      if(imageReady(roofBreakImg))drawPaintedRoofBreak({age,width:192},x,y);
      ctx.fillStyle='rgba(12,16,25,'+clamp((age-.32)/.12,0,1)+')';ctx.fillRect(0,0,VIEW_W,VIEW_H);
      return;
    }
    drawLandingSnow();
    drawTrent();
    if(state==='play'&&!body.climbing){
      Front.coat(ctx,body.x-camX,body.y-camY,129,played,10,body.face,Math.abs(body.vx)>45);
      Front.radio(10,played);
      if(snowCap>.28){ctx.fillStyle='#e9faff';ctx.beginPath();ctx.ellipse(body.x-camX,body.y-camY-121,11*snowCap,3*snowCap,0,0,7);ctx.fill();}
    }
    Front.ash(ctx,VIEW_W,VIEW_H,visualTime);
    for(const blast of roofBlasts){
      Front.light(ctx,blast.x-camX,blast.y-camY,461,.96-blast.age);
      if(blast.chimney){
        const a=blast.age,stack=blast.chimney;
        for(let j=0;j<4;j++){
          const delay=j*.047;
          const t=a-delay,art=rooftopArt.chimney;
          if(t<0||reduceMotion()||!imageReady(art))continue;
          // Sample the actual painted masonry, excluding the snow cap and clear edges.
          const bw=art.naturalWidth*.39,bh=art.naturalHeight*.071;
          for(let k=0;k<8;k++){
            const i=j*8+k,side=k%2?1:-1;
            ctx.save();ctx.globalAlpha*=Math.min(1,(1-a)*4);
            ctx.translate(stack.x-camX+side*(10+t*(40+i*6)),
              blast.y-camY-stack.h*(j*4+Math.floor(k/2)+.5)/16+t*(460*t-90-i%5*48));
            ctx.rotate(side*t*(4+i%11));
            ctx.drawImage(art,art.naturalWidth*.11+k%2*bw,art.naturalHeight*(.21+i%9*.072),bw,bh,-11,-6,22,12);
            ctx.restore();
          }
        }
        Winter.effect(ctx,0,3,stack.x-camX,blast.y-camY-a*80,148);
      }
      if(blast.bomb&&!blast.chimney)Front.fragments(ctx,blast.x-camX,blast.y-camY-42,169,blast.age,true);
    }
    Winter.weather(ctx,VIEW_W,VIEW_H,visualTime);
    drawSearchlightCues();
    if (!PLATFORMS[stood].crossing) drawLedgeCues();
    drawCrossingCues();
    drawSnow();
    drawOpeningLesson();
    drawObjectiveGuides();
    if (state === 'play' && objectiveNoticeUntil > played) {
      ctx.fillStyle = '#102b3cf2';
      ctx.fillRect(VIEW_W / 2 - 240, 64, 480, 46);
      ctx.fillStyle = '#fff1df';
      ctx.font = 'bold 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(objectiveNotice, VIEW_W / 2, 94);
    }
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    dpr = Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(1000000 / (cssW * cssH))));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    view.s = Math.min(cssW / VIEW_W, cssH / VIEW_H);
    if (view.s < 0.01) view.s = 0.01;
    view.ox = (cssW - VIEW_W * view.s) / 2;
    view.oy = (cssH - VIEW_H * view.s) / 2;
    var jump = document.getElementById('jump').getBoundingClientRect();
    view.jumpLeft = (jump.left - rect.left - view.ox) / view.s;
    view.jumpTop = (jump.top - rect.top - view.oy) / view.s;
  }

  function loop(now) {
    var dt = (now - lastFrame) / 1000;
    var f;
    lastFrame = now;
    if (state === 'encounter') {
      requestAnimationFrame(loop);
      return;
    }
    if (window.Field?.tick(now, state==='play'||state==='falling'||(state==='boxing'&&fight.state().mode==='fight'), state==='pause'||(state==='boxing'&&fight.state().mode==='pause'),render)) {
      requestAnimationFrame(loop);
      return;
    }
    if (dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (state !== 'pause' && state !== 'boarding') visualTime += dt;
    if (state === 'boxing' && !portraitWanted() && !document.hidden) { if (fight.state().mode === 'fight') played += dt; fight.update(dt); }
    if (state === 'play') {
      played += dt;
      update(dt);
    }
    if (state === 'falling' && !portraitWanted() && !document.hidden) updateFall(dt);
    if (shake > 0 && (state === 'play' || state === 'falling' || state === 'lost')) shake = Math.max(0, shake - dt * 35);
    if (!reduceMotion() && state !== 'pause') {
      for (fi = 0; fi < flakes.length; fi++) {
        f = flakes[fi];
        f.y += f.v * dt;
        f.x += f.drift * dt;
        if (f.y > VIEW_H + 6) {
          f.y = -6;
          f.x = Math.random() * VIEW_W;
        }
        if (f.x < -8) f.x = VIEW_W + 4;
        if (f.x > VIEW_W + 8) f.x = -4;
      }
    }
    renderHud();
    render(dt);
    requestAnimationFrame(loop);
  }

  function portraitWanted() {
    return window.TrentOrientation.blocked(true);
  }

  function syncPortrait() {
    syncEncounter();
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

  function bindHold(button, key) {
    var pointer = null;
    var direction = key === 'left' ? -1 : key === 'right' ? 1 : 0;
    button.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || state !== 'play' || pointer !== null) return;
      event.preventDefault();
      held[key] = true;
      pointer = event.pointerId;
      if (direction) {
        stepDirection = direction;
        stepTime = 0.12;
      }
      button.classList.add('held');
      hintEl.hidden = true;
      if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
    });
    function release(event) {
      if (event.pointerId !== pointer) return;
      pointer = null;
      held[key] = false;
      if (event.type !== 'pointerup' && direction === stepDirection) stepTime = 0;
      button.classList.remove('held');
    }
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }

  bindHold(document.getElementById('left'), 'left');
  bindHold(document.getElementById('right'), 'right');
  bindHold(document.getElementById('climb'), 'climb');
  bindHold(document.getElementById('down'), 'down');

  document.getElementById('jump').addEventListener('pointerdown', function (event) {
    if (event.button !== 0) return;
    event.preventDefault();
    requestJump();
    hintEl.hidden = true;
    if (event.currentTarget.setPointerCapture) event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.classList.add('held');
  });
  document.getElementById('jump').addEventListener('pointerup', function (event) {
    event.currentTarget.classList.remove('held');
  });
  document.getElementById('jump').addEventListener('pointercancel', function (event) {
    event.currentTarget.classList.remove('held');
  });

  window.addEventListener('keydown', function (event) {
    if (state === 'encounter') {
      if (event.key === 'Escape' && !portraitWanted()) finishEncounter();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (state === 'play') openPause();
      else if (state === 'pause') closePause();
      return;
    }
    if (state === 'falling') return;
    if (event.key === 'ArrowLeft') held.left = true;
    else if (event.key === 'ArrowRight') held.right = true;
    else if (event.key === 'ArrowUp') held.climb = true;
    else if (event.key === 'ArrowDown') held.down = true;
    else if (event.key === ' ') { if (!event.repeat) requestJump(); }
    else return;
    event.preventDefault();
    hintEl.hidden = true;
  });

  window.addEventListener('keyup', function (event) {
    if (event.key === 'ArrowLeft') held.left = false;
    if (event.key === 'ArrowRight') held.right = false;
    if (event.key === 'ArrowUp') held.climb = false;
    if (event.key === 'ArrowDown') held.down = false;
  });

  window.addEventListener('blur', function () {
    stepTime = 0;
    held.left = false;
    held.right = false;
    held.climb = false;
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

  resize();
  syncPortrait();
  cratePrev = crateBox().x;
  if (finalFightOnly) beginRun();
  lastFrame = performance.now();
  requestAnimationFrame(loop);
})();
