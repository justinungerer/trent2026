'use strict';
(function () {
  var MAX_ENEMY_HP = 2120;
  var STUN_SECONDS = 3;
  var STUN_COOLDOWN_SECONDS = 3;
  var PUNCH_FLASH_SECONDS = .16;
  var FIRST_FLASH_END = .30;
  var HEADS = [[229, 8, 58, 79], [747, 8, 58, 81], [1231, 10, 65, 83], [230, 518, 59, 81], [728, 524, 63, 86], [1240, 582, 69, 88]];
  var RECOIL_HEADS = [[.28, .026, .138, .161], [.552, .026, .137, .161],
    [.392, .028, .138, .155], [.414, .019, .134, .168]];
  var SAME_SIDE_LIMIT = 3;
  var WINDUP_SECONDS = 2;
  var DODGE_SECONDS = 1.15;
  var ATTACK_WARNINGS = {
    left: 'Left hook. Hold Dodge Right or Block.',
    right: 'Right hook. Hold Dodge Left or Block.',
    straight: 'Straight punch. Hold Block or either dodge.',
    upper: 'Uppercut. Hold Block or either dodge.'
  };
  var HIT_BLUR_SECONDS = { straight: 1, left: 2, right: 2, upper: 3 };
  var SPLASH_DROPS = [
    [0, 0, 33], [.05, -.07, 22], [-.04, .09, 25], [.12, .07, 10],
    [.17, -.12, 8], [.05, -.18, 10], [.24, -.02, 5], [.16, .18, 6],
    [-.02, .25, 9], [.08, .28, 4], [.30, -.13, 4], [.21, .12, 3]
  ];
  var HITS_PER_STAR = 3;
  var PUNCHES = {
    left: { windup: .09, recovery: .20, damage: 4, cost: 6, side: -1 },
    right: { windup: .14, recovery: .23, damage: 6, cost: 8, side: 1 },
    upper: { windup: .22, recovery: .24, damage: 18, cost: 12, side: 1 }
  };
  function ready(image) { return image.complete && image.naturalWidth > 0; }
  window.TrentBoxing = { create: function (options) {
    var enemy = new Image(), hero = new Image(), ring = new Image(), face = new Image(), forwardGlove = new Image();
    var ridgeChimney = new Image();
    ridgeChimney.src = 'art/painted-chimney.webp';
    var rooftopSnow = Array.from({ length: 31 }, function (_, index) {
      return { x: (index * 0.618034) % 1, y: (index * 0.381931) % 1, r: .65 + index % 5 * .22 };
    });
    forwardGlove.src = 'art/trent-forward-glove.png';
    var heroContact = new Image();
    heroContact.src = 'art/painted-trent-contact.webp';
    var opponentRecoil = new Image();
    opponentRecoil.src = 'art/painted-opponent-recoil.webp';
    var faceMarks = ['nose', 'eye', 'cheek', 'scrape'].map(function (mark) {
      var texture = new Image();
      texture.src = 'art/painted-' + mark + '-mark.webp';
      return texture;
    });
    face.src = 'art/hitler-front-historical.jpg';
    enemy.src = 'art/hitler-boxing-painted.webp'; hero.src = 'art/trent-boxing-painted.webp'; ring.src = 'art/boxing-rooftop.webp';
    var host = document.createElement('div'); host.className = 'boxing-ui'; host.hidden = true;
    host.innerHTML = '<div class="boxing-hud"><span>Trent <strong id="box-player-hp"></strong> <strong id="box-player-hit" hidden></strong></span><span id="box-clock"></span><span>Hitler <strong id="box-enemy-hp"></strong></span></div>' +
      '<div class="boxing-cue"><strong id="box-guard"></strong><span id="box-cue"></span><progress id="box-windup" max="1" aria-hidden="true" hidden></progress></div><div class="boxing-left"><button id="box-block">Block</button><button id="box-left">Dodge left</button><button id="box-right">Dodge right</button></div>' +
      '<button class="boxing-pause" id="box-pause">Menu</button>' +
      '<div class="boxing-right"><button id="box-uppercut">Uppercut <span id="box-stars"></span></button><button id="box-punch-left">Left punch</button><button id="box-punch-right">Right punch</button></div>' +
      '<div class="sheet" id="box-sheet"><div class="card"><h1 id="box-title">The final fight</h1><div id="box-copy"></div><button id="box-start">Fight</button><p class="boxing-art-credit"><a href="art/ART-SOURCES.md" target="_blank" rel="noopener">Portrait: Bundesarchiv / CC BY-SA 3.0</a></p></div></div>';
    document.querySelector('.stage').appendChild(host);
    var get = function (id) { return host.querySelector('#' + id); };
    var bout = null;
    var defensePointer = null;
    var canvas = document.getElementById('roofs');
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function reset() {
      defensePointer = null;
      bout = { mode: 'intro', hp: 20 + (window.TrentMissionBonus || 0), max: 20 + (window.TrentMissionBonus || 0), enemy: MAX_ENEMY_HP,
        stains:[], landed:0, received:0, slow:0, round: 1, chain:0, secondWind:true, down:0, perfectUntil:0, dodgeAt:-10,
        time: 0, stamina: 100, phase: 'guard', timer: 1.5, attack: 'left', cycle: 0,
        dodge: 0, dodgeTime: 0, dodgeCool: 0, dodgeHeld: false, block: false,
        punch: null, queuedPunch: null, stars: 0, punchStreak: 0, lastPunchSide: 0, sameSideHits: 0, stunCooldown: 0,
        guardSide: -1, evadeSide: 0, evadeTime: 0, playerHitTime: 0, playerDamage: 0,
        hitVision: 0, hitVisionDuration: 0, hitSide: 1,
        counterHits: 0, counterLimit: 0, flash: 0, lastImpact: null,
        victory: 0, cue: 'Punch the highlighted side.' };
    }
    function modal(title, copy, label) {
      get('box-title').textContent = title;
      var briefing = get('box-copy');
      if (Array.isArray(copy)) {
        var list = document.createElement('ul');
        list.className = 'game-steps';
        copy.forEach(function (line) {
          var item = document.createElement('li');
          item.textContent = line;
          list.appendChild(item);
        });
        briefing.replaceChildren(list);
      } else briefing.textContent = copy;
      get('box-start').textContent = label; get('box-sheet').hidden = false;
    }
    function start() {
      reset();host.hidden = false;document.querySelector('.move').hidden = true;document.getElementById('jump').hidden = true;document.querySelector('.hud').hidden = true;
      modal('Hitler guards the sleigh', [
        'Tap the lit punch. Switch sides after three hits. Rest to regain stamina.',
        'Land three punches in a row to earn an Uppercut. It can stun the boss.',
        'On a flash, hold Block or dodge as shown. Defend every swing in a combo.',
        'Release to counter. Block earns one punch, dodge earns two. Dodge at impact for double damage.',
        'One comeback per fight. Tap Rise five times in 8 seconds.'
      ], 'Fight');
      window.dispatchEvent(new CustomEvent('trent:boss-music', { detail: true }));
      sync();
    }
    function stop() {
      if (!host.hidden) window.dispatchEvent(new CustomEvent('trent:boss-music', { detail: false }));
      clearDefense();
      host.hidden = true;if (bout) bout.mode = 'off';
      canvas.style.filter = '';
      document.querySelector('.move').hidden = false;document.getElementById('jump').hidden = false;document.querySelector('.hud').hidden = false;
    }
    function clearDefense() {
      defensePointer = null;
      if (!bout) return;
      bout.block = false;
      bout.dodgeHeld = false;
      bout.dodgeTime = 0;
    }
    function dodge(side, held) {
      if (!bout || bout.corner || bout.down || bout.mode !== 'fight' || (!held && bout.dodgeCool > 0)) return;
      if (bout.punch && bout.punch.resolved) bout.punch = null;
      bout.queuedPunch = null;
      bout.stamina = Math.max(0, bout.stamina - 10);
      bout.dodgeAt=bout.time;
      bout.dodge = side;
      bout.dodgeTime = DODGE_SECONDS;
      bout.dodgeCool = DODGE_SECONDS;
      bout.dodgeHeld = Boolean(held);
      bout.block = false;
    }
    function dodgeOffset() {
      var elapsed = DODGE_SECONDS - bout.dodgeTime;
      var lean = Math.min(1, elapsed / .13);
      var release = bout.dodgeHeld ? 1 : Math.min(1, bout.dodgeTime / .18);
      return bout.dodge * 72 * lean * release;
    }
    function adaptiveDodgeSide() {
      return bout.phase !== 'stun' && bout.sameSideHits >= SAME_SIDE_LIMIT ? bout.lastPunchSide : 0;
    }
    function guardedSide() {
      if (bout.phase === 'stun'||bout.perfectUntil>bout.time) return 0;
      var counterOpen = bout.phase === 'recover' && bout.counterHits < bout.counterLimit;
      return adaptiveDodgeSide() || (counterOpen ? 0 : bout.guardSide);
    }
    function punch(kind) {
      if (!bout || bout.corner || bout.down || bout.mode !== 'fight' || !PUNCHES[kind] || bout.block || bout.dodgeHeld) return;
      // Keep the opening the player saw when tapping, even if the next guard starts during the animation.
      var request = { kind: kind, guarded: kind !== 'upper' && PUNCHES[kind].side === guardedSide() };
      if (bout.punch) bout.queuedPunch = request;
      else startPunch(request);
    }
    function startPunch(request) {
      var kind = request.kind, move = PUNCHES[kind];
      if (kind === 'upper' && !bout.stars) {
        bout.cue = 'Land ' + (HITS_PER_STAR - bout.punchStreak) + ' more in a row for a star.';
        sync();
        return;
      }
      if (bout.stamina < move.cost) {
        bout.cue = 'Catch your breath. Dodge the next punch.';
        sync();
        return;
      }
      if(bout.down)return;
      var adaptedSide = bout.perfectUntil>bout.time ? 0 : adaptiveDodgeSide();
      var evaded = kind !== 'upper' && bout.phase !== 'stun' &&
        (adaptedSide ? adaptedSide === move.side : request.guarded);
      bout.punch = { kind: kind, elapsed: 0, offset: dodgeOffset(), resolved: false, evaded: evaded };
      bout.dodgeTime = 0;
      bout.block = false;
      bout.stamina -= move.cost;
      if (kind === 'upper') bout.stars--;
      if (evaded) {
        bout.evadeSide = -move.side;
        bout.evadeTime = .42;
      }
      sync();
    }
    function resolvePunch(action, move) {
      if (action.evaded) {
        bout.cue = bout.punchStreak ? 'He dodged. Streak reset.' : 'He dodged the covered side.';
        bout.punchStreak = 0;
        return;
      }
      var upper = action.kind === 'upper';
      var earnedStar = false;
      var stunned = upper && bout.phase !== 'stun' && bout.stunCooldown <= 0;
      if (stunned) {
        bout.phase = 'stun';
        bout.timer = STUN_SECONDS;
        bout.evadeTime = 0;
      }
      if (!upper) {
        bout.sameSideHits = move.side === bout.lastPunchSide ? Math.min(SAME_SIDE_LIMIT, bout.sameSideHits + 1) : 1;
        bout.lastPunchSide = move.side;
        if (++bout.punchStreak >= HITS_PER_STAR) {
          earnedStar = bout.stars < 3;
          if (earnedStar) bout.stars++;
          bout.punchStreak = 0;
        }
      }
      const counter=bout.perfectUntil>bout.time;
      bout.enemy = Math.max(0, bout.enemy - move.damage*(counter?2:1));
      if(counter)bout.perfectUntil=0;
      const round=bout.enemy>MAX_ENEMY_HP*2/3?1:bout.enemy>MAX_ENEMY_HP/3?2:3;
      if(bout.enemy && round!==bout.round){
        bout.corner=2.1;bout.queuedPunch=null;bout.punch=null;
      bout.round=round;bout.chain=0;bout.phase='recover';bout.timer=2.4;
        bout.counterLimit=2;bout.stamina=100;
        window.TrentSfx?.play('bell');

      }
      if (bout.phase === 'recover') bout.counterHits++;
      bout.landed++;
      if(upper && !reduceMotion.matches)bout.slow=.19;
      if(upper||bout.landed%4===1)recordImpact(-move.side);
      bout.flash = .20;
      bout.lastImpact = action.kind;
      if (window.TrentSfx) {
        window.TrentSfx.play(upper ? 'foley-impact-b' : 'foley-impact-a');
        if (upper) window.TrentSfx.play('body');
      }
      var hit = stunned ? 'Guard broken! He’s stunned.' : upper ? 'Uppercut lands!' : action.kind === 'left' ? 'Left lands!' : 'Right lands!';
      bout.cue = hit + (earnedStar ? ' +1 star.' : '');
      if (bout.enemy === 0) {
        bout.mode = 'victory';
        bout.victory = 2.25;
        bout.punch={kind:'upper',elapsed:.18,resolved:true,offset:0};
        bout.evadeTime=0;bout.lastImpact='upper';bout.queuedPunch=null;
        bout.cue = 'Hitler is beaten. The sleigh is clear!';
      }
    }
    function beginAttack(followUp) {
      if(!followUp)bout.chain=bout.round-1;
      var phase = bout.enemy > MAX_ENEMY_HP * 2 / 3 ? 0 : bout.enemy > MAX_ENEMY_HP / 3 ? 1 : 2;
      var patterns = [['left','right','straight','left'],['right','upper','left','straight'],['upper','right','left','upper','straight']];
      bout.attack = patterns[phase][bout.cycle % patterns[phase].length];bout.cycle++;
      bout.phase = 'tell';
      bout.timer = bout.windup = followUp ? 1.08 : WINDUP_SECONDS-(bout.round-1)*.19;
      if (window.TrentSfx) window.TrentSfx.play('foley-cloth-b');
    }
    function recordImpact(side) {
      const n=bout.landed+bout.received;
      // Keep every mark for this bout. The finite opponent health bounds the count.
      const sample=seed=>Math.abs(Math.sin((n+seed)*12.9898)*43758.5453)%1;
      bout.stains.push({x:side*(34+sample(0)*158),y:224+sample(17)*108,
        r:7+sample(34)*19,angle:(sample(51)-.5)*.68,t:bout.time});
    }
    function strike() {
      var dodged = (bout.dodgeHeld || bout.dodgeTime > 0) && (bout.attack === 'left' ? bout.dodge > 0 : bout.attack === 'right' ? bout.dodge < 0 : true);
      var blocked = !dodged && bout.block;
      if (blocked) {
        bout.stamina = Math.max(0, bout.stamina - 18);
        if (window.TrentSfx) window.TrentSfx.play('block');
      }
      const perfect=dodged&&bout.time-bout.dodgeAt<=.28;
      if(perfect){
        bout.perfectUntil=bout.time+1.38;bout.chain=0;bout.stamina=Math.min(100,bout.stamina+24);
        window.Field?.note('Perfect dodge • Double counter',1050);
        window.TrentSfx?.play('bell',.66);
      }
      bout.counterLimit = dodged ? 2 : blocked ? 1 : 0;
      bout.counterHits = 0;
      if (!dodged && !blocked) {
        bout.playerDamage = Math.min(bout.hp, bout.attack === 'upper' ? 2 : 1);
        window.Field?.hit('Health −'+bout.playerDamage);
        bout.hp -= bout.playerDamage;
        bout.received+=bout.playerDamage;
        recordImpact(bout.attack==='right'?-1:1);
        if (window.TrentSfx) window.TrentSfx.play('body');
        bout.playerHitTime = .55;
        bout.hitVisionDuration = Math.max(bout.hitVision, HIT_BLUR_SECONDS[bout.attack]);
        bout.hitVision = bout.hitVisionDuration;
        bout.hitSide = bout.attack === 'right' ? -1 : 1;
        bout.stamina = Math.max(0, bout.stamina - 12);
        bout.cue = bout.punchStreak ? 'Hit! Streak reset.' : 'Hit! Watch the next wind-up.';
        bout.punchStreak = 0;
      } else {
        if (dodged && window.TrentSfx) window.TrentSfx.play('snow-step');
        bout.cue = dodged ? 'Good dodge. Get ready to counter.' : 'Blocked. Get ready to counter.';
      }
      if(!bout.hp&&bout.secondWind){
        bout.secondWind=false;bout.down=8;bout.rise=0;bout.chain=0;bout.punch=bout.queuedPunch=null;
        clearDefense();bout.cue='Tap Rise five times to stand';return;
      }
      if (!bout.hp) { bout.mode = 'lost';modal('Game over', window.TrentGameOver('final', 0), 'Restart level'); }
    }
    function update(dt) {
      if (!bout) return;
      if (bout.mode === 'fight' || bout.mode === 'lost' || bout.mode === 'victory') {
        bout.hitVision = Math.max(0, bout.hitVision - dt);
      }
      if (bout.mode === 'victory') {
        if(bout.punch)bout.punch.elapsed+=dt*(bout.victory>1.56?.08:.34);
        bout.flash=Math.max(0,bout.flash-dt*.23);
        if(bout.replay>0){
        bout.replay-=dt;
        if(bout.replay<=0){stop();options.onWin();}
      }else if((bout.victory-=dt)<=0){
        bout.replay=1.8;
      }
      return;
    }
    if(bout.mode==='fight'&&bout.corner>0){
      bout.corner=Math.max(0,bout.corner-dt);
      bout.flash=0;
      if(!bout.corner){window.TrentSfx?.play('bell');bout.cue='Attack before the guard comes up.';sync();}
      return;
    }
      if (bout.mode !== 'fight') return;
      if(bout.down){
        bout.down=Math.max(0,bout.down-dt);
        if(!bout.down){bout.mode='lost';modal('Game over',window.TrentGameOver('final',0),'Restart level');}
        sync();return;
      }
      if(bout.slow>0){
        bout.slow=Math.max(0,bout.slow-dt);
        dt*=.35;
      }
      bout.time += dt;bout.stamina = Math.min(100, bout.stamina + (bout.block ? 5 : 18) * dt);
      bout.dodgeTime = Math.max(0,bout.dodgeTime-dt);bout.dodgeCool = Math.max(0,bout.dodgeCool-dt);
      bout.flash = Math.max(0, bout.flash - dt);
      bout.playerHitTime = Math.max(0, bout.playerHitTime - dt);
      bout.evadeTime = Math.max(0, bout.evadeTime - dt);
      bout.stunCooldown = Math.max(0, bout.stunCooldown - dt);
      bout.timer -= dt;
      if (bout.timer <= 0) {
        if (bout.phase === 'guard') beginAttack();
        else if (bout.phase === 'tell') {
          bout.phase = 'strike';
          bout.timer = .25;
          strike();
        } else if (bout.phase==='strike' && bout.chain>0){
          bout.chain--;beginAttack(true);
        } else if (bout.phase === 'strike') {
          bout.phase = 'recover';
          bout.timer = 1.25;
          if (bout.counterLimit) bout.cue = bout.counterLimit === 2 ? 'Open! Land two punches.' : 'Open! Land one punch.';
        } else {
          if (bout.phase === 'stun') bout.stunCooldown = STUN_COOLDOWN_SECONDS;
          bout.phase = 'guard';
          bout.counterLimit = 0;
          bout.guardSide *= -1;
          bout.timer = bout.enemy > MAX_ENEMY_HP * 2 / 3 ? 1.5 : bout.enemy > MAX_ENEMY_HP / 3 ? 1.25 : 1;
          bout.cue = 'Punch the highlighted side.';
        }
      }
      if (bout.punch) {
        var action = bout.punch, move = PUNCHES[action.kind];
        action.elapsed += dt;
        if (!action.resolved && action.elapsed >= move.windup && bout.mode === 'fight') {
          action.resolved = true;
          resolvePunch(action, move);
        }
        if (action.elapsed >= move.windup + move.recovery) bout.punch = null;
      }
      if (!bout.punch && bout.queuedPunch && bout.mode === 'fight') {
        var queued = bout.queuedPunch;
        bout.queuedPunch = null;
        startPunch(queued);
      }
      sync();
    }
    function hudText(node, value) {
      if (node.textContent !== value) node.textContent = value;
    }
    function sync() {
      host.classList.toggle('ringside',!!(bout?.corner||bout?.mode==='victory'));
      if (!bout) return;
      host.querySelector('.boxing-hud').style.visibility=bout.mode==='victory'?'hidden':'';
      hudText(get('box-player-hp'), bout.hp + '/' + bout.max);
      var playerHit = get('box-player-hit');
      if (playerHit.hidden !== (bout.playerHitTime <= 0)) playerHit.hidden = bout.playerHitTime <= 0;
      hudText(playerHit, '−' + bout.playerDamage + ' HP');
      var enemyPercent = bout.enemy > 0 ? Math.max(1, Math.floor(100 * bout.enemy / MAX_ENEMY_HP)) : 0;
      hudText(get('box-enemy-hp'), enemyPercent + '%');
      var uppercutLabel = bout.stars ? bout.stars + '★' : bout.punchStreak + '/' + HITS_PER_STAR;
      if (bout.stars && bout.stunCooldown > 0) uppercutLabel += ' · Stun ' + Math.ceil(bout.stunCooldown) + 's';
      hudText(get('box-stars'), uppercutLabel);
      get('box-uppercut').classList.toggle('charged', bout.stars > 0);
      hudText(get('box-clock'), 'R' + bout.round + ' · ' + Math.floor(bout.time/60) + ':' + String(Math.floor(bout.time%60)).padStart(2,'0') + ' · Stamina ' + Math.round(bout.stamina));
      var guard = guardedSide();
      var guardLabel = guard < 0 ? 'Left covered · Right open' : guard > 0 ? 'Right covered · Left open' : 'Both sides open';
      if (bout.phase === 'stun') guardLabel = 'Stunned · Both sides open';
      else if (adaptiveDodgeSide()) guardLabel = guard < 0 ? 'Dodging left · Right open' : 'Dodging right · Left open';
      hudText(get('box-guard'),bout.down?'Count '+Math.ceil(bout.down)+' • '+bout.rise+'/5':bout.mode==='victory'?'K.O.':guardLabel);
      get('box-punch-left').classList.toggle('open-side', guard !== -1);
      get('box-punch-right').classList.toggle('open-side', guard !== 1);
      var warning = bout.mode === 'fight' && bout.phase === 'tell';
      hudText(get('box-cue'), warning ? ATTACK_WARNINGS[bout.attack] : bout.cue);
      var windup = get('box-windup');
      if (windup.hidden !== !warning) windup.hidden = !warning;
      if (warning) windup.value = Math.max(0, bout.timer / (bout.windup||WINDUP_SECONDS));
      hudText(get('box-block'), bout.down ? 'Rise ' + bout.rise + '/5' : 'Block');
      get('box-block').classList.toggle('defending', bout.block || !!bout.down);
      get('box-left').classList.toggle('defending', bout.dodgeHeld && bout.dodge < 0);
      get('box-right').classList.toggle('defending', bout.dodgeHeld && bout.dodge > 0);
    }
    function sprite(ctx,img,cols,rows,frame,x,y,height) {
      if (!ready(img)) return;
      var sw=img.naturalWidth/cols,sh=img.naturalHeight/rows,w=height*sw/sh;
      ctx.drawImage(img,frame%cols*sw,Math.floor(frame/cols)*sh,sw,sh,x-w/2,y-height,w,height);
    }
    // Historical face over the painted poses: the approved portrait/body fallback.
    function faceBox(frame, x, y, height, recoilPose) {
      if (recoilPose !== undefined) {
        var poseHead = RECOIL_HEADS[recoilPose];
        return { x: x - height / 2 + poseHead[0] * height,
          y: y - height + poseHead[1] * height, w: poseHead[2] * height, h: poseHead[3] * height };
      }
      var head = HEADS[frame], scale = height / 512;
      return { x: x - height / 2 + (head[0] % 512) * scale,
        y: y - height + (head[1] % 512) * scale, w: head[2] * scale, h: head[3] * scale };
    }
    function enemySprite(ctx,frame,x,y,height,healthFraction,warningFlash,headRecoil,recoilPose) {
      ctx.save();
      if (warningFlash) ctx.filter = 'brightness(1.75)';
      if (recoilPose === undefined) sprite(ctx,enemy,3,2,frame,x,y,height);
      else sprite(ctx,opponentRecoil,2,2,recoilPose,x,y,height);
      ctx.restore();
      if(bout?.received && recoilPose===undefined){
        const gloves=[[89,37,111,37],[99,48,119,42],[77,42,99,59],[87,38,114,38],[86,44,112,39],[91,119,110,119]][frame];
        for(let i=0;i<4;i+=2)Aftermath.wound(ctx,x+(gloves[i]-100)*height/200,y-height+gloves[i+1]*height/200,height*.026,Math.min(1,bout.received/7));
      }
      if(!ready(face)||!ready(enemy))return;
      var head = faceBox(frame, x, y, height, recoilPose);
      var dx = head.x, dy = head.y;
      ctx.save();
      if (headRecoil) {
        ctx.translate(dx + head.w / 2, dy + head.h * .85);
        ctx.rotate(headRecoil * .14);
        ctx.translate(-dx - head.w / 2, -dy - head.h * .85 - Math.abs(headRecoil) * head.h * .07);
      }
      ctx.beginPath();
      ctx.ellipse(dx + head.w / 2, dy + head.h / 2, head.w / 2, head.h / 2, 0, 0, Math.PI * 2);
      ctx.clip();
      drawExpression(ctx,dx,dy,head.w,head.h,healthFraction,warningFlash);
      ctx.restore();
    }

    function drawExpression(ctx,dx,dy,width,height,health,flash){
      ctx.save();
      ctx.translate(dx,dy);
      ctx.scale(width/116,height/161);
      ctx.filter=flash?'sepia(.35) brightness(1.45)':'sepia(.35)';
      ctx.drawImage(face,174,18,116,161,0,0,116,161);
      const dazed=bout && (bout.phase==='stun'||bout.mode==='victory');
      const angry=bout && bout.phase==='tell'&&!dazed;
      const impact=bout && bout.flash>0;
      const squint=impact?1:dazed?.8:angry?.48:(1-health)*.38;
      // Shift the brows inward on a wind-up and compress the lids on impact.
      for(const x of [40,81]){
        ctx.save();
        ctx.translate(x,71);
        ctx.rotate((x<60?1:-1)*(angry?.24:dazed?-.13:.02));
        const lid=7*squint;
        ctx.drawImage(face,174+x-17,70,34,13,-17,-19,34,13+lid);
        ctx.drawImage(face,174+x-17,83,34,14,-17,-6+lid,34,14-1.8*lid);
        ctx.drawImage(face,174+x-17,97,34,10,-17,8-.8*lid,34,10+.8*lid);
        ctx.restore();
      }
      ctx.filter='none';
      if(angry||impact||dazed){
        ctx.save();ctx.translate(60,127);ctx.rotate(impact?-.17:0);
        ctx.beginPath();ctx.moveTo(-16,2);ctx.quadraticCurveTo(0,-5,16,2);
        ctx.quadraticCurveTo(0,dazed?17:impact?12:6,-16,2);
        ctx.fillStyle='#321f1b';ctx.fill();
        ctx.clip();ctx.fillStyle='#d2beaa';ctx.fillRect(-12,-2,24,angry?5:3);
        ctx.restore();
      }
      if(health<1)Aftermath.faceDamage(ctx,0,0,116,161,1-health,true);
      if(health<=.75){
        if(faceMarks.every(ready))drawPaintedFaceDamage(ctx,0,0,116,161,health);
        else drawFaceDamage(ctx,0,0,116,161,health);
      }
      ctx.restore();
    }
    function drawPaintedFaceDamage(ctx, x, y, width, height, healthFraction) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(width / 116, height / 161);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = .85;
      if (healthFraction <= .5) ctx.drawImage(faceMarks[1], 62, 63, 39, 30);
      if (healthFraction <= .25) {
        ctx.drawImage(faceMarks[1], 18, 62, 35, 26);
        ctx.drawImage(faceMarks[2], 69, 87, 35, 32);
        ctx.drawImage(faceMarks[2], 24, 96, 28, 25);
        ctx.drawImage(faceMarks[3], 38, 125, 20, 13);
      }
      ctx.drawImage(faceMarks[0], 59, 104, 13, 33);
      ctx.restore();
    }
    function drawBruise(ctx, x, y, width, height, centerColor, edgeColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(width, height);
      var bruise = ctx.createRadialGradient(-.12, -.15, .05, 0, 0, 1);
      bruise.addColorStop(0, centerColor);
      bruise.addColorStop(.52, edgeColor);
      bruise.addColorStop(1, 'rgba(54, 23, 60, 0)');
      ctx.fillStyle = bruise;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    function drawFaceDamage(ctx, x, y, width, height, healthFraction) {
      // Draw in portrait coordinates so injuries follow the face in every pose.
      ctx.translate(x, y);
      ctx.scale(width / 116, height / 161);
      if (healthFraction <= .5) {
        drawBruise(ctx, 82, 78, 23, 17, 'rgba(52, 28, 65, .80)', 'rgba(104, 49, 93, .64)');
      }
      if (healthFraction <= .25) {
        drawBruise(ctx, 35, 76, 20, 15, 'rgba(49, 27, 68, .84)', 'rgba(118, 44, 86, .61)');
        drawBruise(ctx, 88, 103, 23, 20, 'rgba(92, 30, 55, .85)', 'rgba(124, 53, 78, .62)');
        drawBruise(ctx, 37, 110, 18, 14, 'rgba(124, 38, 44, .72)', 'rgba(139, 61, 54, .53)');
        ctx.strokeStyle = '#751d29';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(89, 60);ctx.lineTo(99, 65);
        ctx.moveTo(53, 129);ctx.lineTo(44, 137);
        ctx.stroke();
      }
      ctx.fillStyle = '#8f252d';
      ctx.beginPath();
      ctx.moveTo(65, 108);
      ctx.quadraticCurveTo(71, 111, 70, 118);
      ctx.quadraticCurveTo(72, 123, 70, 132);
      ctx.quadraticCurveTo(68, 138, 65, 134);
      ctx.lineTo(64, 119);
      ctx.quadraticCurveTo(60, 117, 60, 113);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cf5553';
      ctx.fillRect(66, 116, 2, 12);
    }
    function drawGuard(ctx,x,y,height) {
      enemySprite(ctx,0,x,y,height);ctx.fillStyle='#fff0d6';ctx.font='bold 18px system-ui';ctx.textAlign='center';ctx.fillText('Hitler',x,y-height-8);
    }
    // Reuse the painted sleeve and glove as an articulated arm aimed into the ring.
    function drawPunchArm(ctx, shoulderX, shoulderY, gloveX, gloveY, mirror, scale) {
      var sourceAngle = Math.atan2(-41, 124);
      var length = Math.hypot(gloveX - shoulderX, gloveY - shoulderY);
      ctx.save();
      ctx.translate(shoulderX, shoulderY);
      ctx.rotate(Math.atan2(gloveY - shoulderY, gloveX - shoulderX));
      ctx.scale(length / Math.hypot(124, 41), (mirror ? -1 : 1) * scale * .48);
      ctx.rotate(-sourceAngle);
      ctx.translate(-343, -135);
      ctx.beginPath();
      ctx.moveTo(316, 112);ctx.lineTo(447, 60);ctx.lineTo(508, 62);
      ctx.lineTo(516, 110);ctx.lineTo(464, 130);ctx.lineTo(344, 170);
      ctx.closePath();ctx.clip();
      var frameWidth = hero.naturalWidth / 2, frameHeight = hero.naturalHeight / 2;
      ctx.drawImage(hero, frameWidth, 0, frameWidth, frameHeight, 0, 0, frameWidth, frameHeight);
      ctx.restore();
    }
    function drawStunStars(ctx, x, y, scale) {
      var orbit = reduceMotion.matches ? 0 : (STUN_SECONDS - bout.timer) * 5;
      ctx.fillStyle = '#ffdc73';
      ctx.strokeStyle = '#69401b';
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      for (var star = 0; star < 3; star++) {
        var angle = orbit + star * Math.PI * 2 / 3;
        var starX = x + Math.cos(angle) * 34 * scale;
        var starY = y + Math.sin(angle) * 6 * scale;
        ctx.beginPath();
        for (var point = 0; point < 10; point++) {
          var ray = point * Math.PI / 5 - Math.PI / 2;
          var radius = (point % 2 === 0 ? 8 : 3.6) * scale;
          var tipX = starX + Math.cos(ray) * radius, tipY = starY + Math.sin(ray) * radius;
          if (point === 0) ctx.moveTo(tipX, tipY);
          else ctx.lineTo(tipX, tipY);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    function drawHitSplash(ctx, width, height) {
      if (!bout || bout.hitVision <= 0) {
        if (canvas.style.filter) canvas.style.filter = '';
        return;
      }
      var remaining = bout.hitVision / bout.hitVisionDuration;
      var fade = Math.min(1, bout.hitVision / .65);
      var blur = (1 + 4 * remaining) * fade;
      canvas.style.filter = 'blur(' + blur.toFixed(2) + 'px)';
      var scale = height / 390, side = bout.hitSide;
      var spread = reduceMotion.matches ? 1 : Math.min(1, .65 + (1 - remaining) * 2.5);
      var originX = width * (side > 0 ? .085 : .915);
      var originY = height * .55;

      ctx.save();
      ctx.globalAlpha = .72 * fade;
      ctx.fillStyle = '#821720';
      ctx.beginPath();
      SPLASH_DROPS.forEach(function (drop) {
        var x = originX + side * width * drop[0] * spread;
        var y = originY + height * drop[1] * spread;
        var size = drop[2] * scale;
        ctx.moveTo(x + Math.cos(.56) * size, y + side * Math.sin(.56) * size);
        ctx.ellipse(x, y, size, size * .64, side * .56, 0, Math.PI * 2);
      });
      ctx.fill();
      ctx.restore();
    }
    function ringGlow(ctx, x, y, rx, ry, color) {
      ctx.save();
      ctx.translate(x, y);ctx.scale(rx, ry);
      var light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, color);light.addColorStop(1, 'transparent');
      ctx.fillStyle = light;ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    // Bake settled marks once, at phone pixel density, for the rest of the bout.
    function drawCanvasMarks(ctx,center,scale){
      if(!bout.stains.length)return;
      if(!bout.mat){
        const mat=document.createElement('canvas');
        mat.width=928;mat.height=340;
        bout.mat=mat;bout.settled=0;
      }
      function mark(c,m,age){
        c.save();c.translate(m.x,m.y);c.rotate(m.angle);
        Aftermath.stain(c,0,0,m.r,age);c.restore();
      }
      const mat=bout.mat.getContext('2d');
      mat.setTransform(2,0,0,2,464,-382);
      while(bout.settled<bout.stains.length && bout.time-bout.stains[bout.settled].t>=3){
        mark(mat,bout.stains[bout.settled++],3);
      }
      ctx.save();ctx.translate(center,0);ctx.scale(scale,scale);
      ctx.drawImage(bout.mat,-232,191,464,170);
      for(let i=bout.settled;i<bout.stains.length;i++){
        const m=bout.stains[i];mark(ctx,m,bout.time-m.t);
      }
      ctx.restore();
    }
    function drawRing(ctx, width, height, telling) {
      ctx.fillStyle = '#101b2c';
      ctx.fillRect(0, 0, width, height);
      if (ready(ring)) ctx.drawImage(ring, 0, -height * .023, width, height * 1.046);
      const wind=bout?.time||0;
      Front.drift(ctx,1,width,height*.113,height*.34,wind*.55,0,.24);
      Front.shaft(ctx,width*.21,height*.082,width*.042,height*.63,height*.245,wind);
      if (ready(ridgeChimney)) {
        ctx.save();
        ctx.globalAlpha = .46;
        ctx.filter = 'brightness(.48) saturate(.63)';
        ctx.drawImage(ridgeChimney, width * .317, height * .155, height * .045, height * .121);
        ctx.drawImage(ridgeChimney, width * .805, height * .212, height * .033, height * .092);
        ctx.restore();
      }
      ringGlow(ctx, width * .49, height * .31, width * .32, height * .42,
        telling ? 'rgba(11,21,36,.75)' : 'rgba(11,21,36,.50)');
      ringGlow(ctx, width * .966, height * .344, width * .097, height * .104, 'rgba(249,194,117,.37)');
      ringGlow(ctx, width * .885, height * .366, width * .068, height * .081, 'rgba(233,181,111,.30)');
      if (!reduceMotion.matches) {
        var time = bout ? bout.time : 0;
        ctx.save();
        for (var i = 0; i < rooftopSnow.length; i++) {
          var flake = rooftopSnow[i];
          var x = ((flake.x + time * (.016 + flake.r * .011)) % 1) * width;
          var y = ((flake.y + time * (.029 + flake.r * .01)) % 1) * height * .76;
          ctx.fillStyle = telling ? 'rgba(221,234,245,.19)' : 'rgba(221,234,245,.48)';
          ctx.beginPath();ctx.ellipse(x, y, flake.r, flake.r * .72, -.35, 0, Math.PI * 2);ctx.fill();
        }
        ctx.restore();
      }
      if (bout && bout.mode === 'victory') {
        var warmth = Math.min(1, Math.max(0, 1 - bout.victory / 1.2));
        ringGlow(ctx, width * .77, height * .68, width * .66, height * .47,
          'rgba(247,180,101,' + (reduceMotion.matches ? .36 : .14 + warmth * .52) + ')');
      }
    }

    const survivor=new Image();
    survivor.src='../assets/last-light.webp';
    function aftermath(ctx,width,height){
      const k=Math.max(width/survivor.naturalWidth,height/survivor.naturalHeight);
      const w=survivor.naturalWidth*k,h=survivor.naturalHeight*k;
      ctx.drawImage(survivor,(width-w)/2,(height-h)*.18,w,h);
    }
    function replay(ctx,c,s){
    const t=(1.8-bout.replay)*1.54,side=bout.lastImpact==='left'?-1:1;
    const reach=Math.min(1,t/.52),fall=Math.max(0,t-.52);
    ctx.save();ctx.translate(c,0);ctx.scale(s,s);
    ctx.fillStyle='#091a2c55';ctx.fillRect(-700,0,1400,390);
    const x=side*(35+fall*68),y=443+fall*fall*207-48*Math.sin(Math.min(1,fall)*Math.PI);
    enemySprite(ctx,fall>.36?5:0,x,y,420,0,false,fall*.8,fall>0?2:undefined);
    const thrust=Math.max(0,reach-Math.max(0,fall-.22)*1.6);
    const hx=side*(-125+thrust*127);
    if(ready(heroContact)){
      sprite(ctx,heroContact,2,2,thrust<.48?3:thrust<.78?1:2,hx,507-thrust*87,356);
    }else sprite(ctx,hero,2,2,0,hx,507-thrust*87,356);
    if(fall>0&&fall<.68)drawStunStars(ctx,x,y-383,1);
    ctx.fillStyle='#681f21';ctx.fillRect(-700,339,1400,15);
    ctx.fillStyle='#eab194';ctx.fillRect(-700,341,1400,3);
    ctx.fillStyle='#111928ef';ctx.fillRect(-87,310,174,29);
    ctx.textAlign='center';ctx.fillStyle='#ffe2a1';ctx.font='bold 15px system-ui';ctx.fillText('RINGSIDE REPLAY',0,330);
    ctx.restore();
  }
  function draw(ctx, width, height, dpr) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRing(ctx, width, height, bout && bout.mode === 'fight' && bout.phase === 'tell');

      var scale = height / 390, center = width / 2;
    if(bout)drawCanvasMarks(ctx,center,scale);
    if(bout?.replay>0){
      if(ready(survivor)&&(reduceMotion.matches||bout.replay<1.04))aftermath(ctx,width,height);
      else replay(ctx,center,scale);
      return;
    }
    if(bout?.mode==='victory'&&!reduceMotion.matches){
      const t=2.25-bout.victory,zoom=1+.32*Math.sin(Math.min(1,t/1.9)*Math.PI);
      ctx.translate(center,130*scale);ctx.scale(zoom,zoom);ctx.translate(-center,-130*scale);
    }
      if(bout && !reduceMotion.matches){
        const power=Math.max(bout.flash*28,(bout.playerHitTime-.38)*40);
        ctx.translate(Math.sin(bout.time*100)*power,Math.cos(bout.time*84)*power*.64);
      }
      var enemyFrame = 0, enemyShift = 0, recoil = 0;
      if (bout) {
        if (bout.mode === 'victory') enemyFrame = 5;
        else if (bout.phase === 'tell') enemyFrame = bout.attack === 'right' ? 2 : 1;
        else if (bout.phase === 'strike') enemyFrame = bout.attack === 'right' ? 4 : 3;
        else if (bout.phase === 'stun') enemyFrame = bout.timer > STUN_SECONDS - .5 ? 5 : 0;
        if (bout.evadeTime > 0) {
          enemyFrame = bout.evadeSide < 0 ? 2 : 1;
          enemyShift = bout.evadeSide * 66 * Math.sin(Math.PI * Math.min(1, bout.evadeTime / .42));
        }
        recoil = bout.flash / .20 * (bout.lastImpact === 'left' ? 10 : -10);
      }
      var enemyX = center + (enemyShift + recoil) * scale;
      var warningFlash = bout && bout.mode === 'fight' && bout.phase === 'tell' &&
        (bout.timer <= PUNCH_FLASH_SECONDS || (bout.timer > FIRST_FLASH_END && bout.timer <= FIRST_FLASH_END + PUNCH_FLASH_SECONDS));
      if (warningFlash) {
        var flashY = 132 * scale, flashRadius = 81 * scale;
        var glow = ctx.createRadialGradient(enemyX, flashY, 0, enemyX, flashY, flashRadius);
        glow.addColorStop(0, 'rgba(255, 226, 151, .66)');
        glow.addColorStop(1, 'rgba(255, 226, 151, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(enemyX - flashRadius, flashY - flashRadius, flashRadius * 2, flashRadius * 2);
      }
      var enemyBottom = (435 - Math.abs(recoil) * .6) * scale;
      if(bout?.mode==='victory'&&!reduceMotion.matches){
        const t=2.25-bout.victory;
        enemyBottom+=scale*(Math.max(0,t-.62)**2*154-54*Math.sin(Math.min(1,t/.97)*Math.PI));
      }
      var headRecoil = reduceMotion.matches ? 0 : recoil / 10;
      var preparing = bout && bout.mode === 'fight' && bout.phase === 'tell' && !reduceMotion.matches;
      var attackSide = preparing ? Number(bout.attack === 'right') - Number(bout.attack === 'left') : 0;
      var weightShift = attackSide * 4 * scale;
      var crouch = preparing ? 5 * scale : 0;
      var recoilPose;
      if (bout && (bout.mode === 'fight'||bout.mode==='victory') && bout.flash > 0 && !reduceMotion.matches && ready(opponentRecoil)) {
        recoilPose = bout.flash <= .075 ? 3 : bout.lastImpact === 'upper' ? 2 :
          bout.lastImpact === 'left' ? 1 : 0;
      }
      enemySprite(ctx, enemyFrame, enemyX + weightShift, enemyBottom + crouch, 380 * scale,
        bout ? bout.enemy / MAX_ENEMY_HP : 1, warningFlash, headRecoil, recoilPose);
      var head = faceBox(enemyFrame, enemyX + weightShift, enemyBottom + crouch, 380 * scale, recoilPose);
      if (bout && bout.phase === 'stun' && bout.mode !== 'victory') {
        drawStunStars(ctx, enemyX, (enemyFrame === 5 ? 94 : 49) * scale, scale);
      }
      var guard = bout && guardedSide();
      if (bout && bout.mode === 'fight' && guard) {
        var coveredX = enemyX + guard * 29 * scale;
        var arcStart = guard < 0 ? Math.PI / 2 : -Math.PI / 2;
        ctx.strokeStyle = '#ffd389';
        ctx.lineWidth = 3 * scale;
        ctx.beginPath();
        ctx.arc(coveredX, 131 * scale, 20 * scale, arcStart, arcStart + Math.PI);
        ctx.stroke();
      }

      var action = bout && bout.punch;
      var heroShift = bout ? dodgeOffset() : 0;
      var lunge = 0, extension = 0;
      if (action) {
        var move = PUNCHES[action.kind];
        var reach = Math.min(1, action.elapsed / move.windup);
        var retract = Math.max(0, (action.elapsed - move.windup - .045) / (move.recovery - .045));
        extension = reach * Math.max(0, 1 - retract);
        lunge = extension * (action.kind === 'upper' ? 61 : 55);
        heroShift = action.offset * (1 - reach) - move.side * extension * 9;
      }
      if (bout && bout.playerHitTime > .35 && !reduceMotion.matches) {
        heroShift += Math.sin((.55 - bout.playerHitTime) * 50) * (bout.playerHitTime - .35) * 45;
      }
      var heroX = center + heroShift * scale;
      var heroFeet = (470 - lunge + (bout?.down?100-bout.rise*14:0)) * scale;
      if(bout?.corner>0){
      const k=reduceMotion.matches?1:Math.min(1,(2.1-bout.corner)*2,bout.corner*2);
      const stride=reduceMotion.matches?0:Math.sin(k*Math.PI*3);
      const cornerX=center-Math.min(width*.32,255*scale);
      heroX+=k*(cornerX+48*scale-center);
      heroFeet+=scale*(k*34-6*Math.abs(stride));
      ctx.save();ctx.globalAlpha=k;ctx.translate(cornerX,0);ctx.scale(scale,scale);
      const pad=ctx.createLinearGradient(-22,0,22,0);
      pad.addColorStop(0,'#0b182a');pad.addColorStop(.46,'#416e94');pad.addColorStop(1,'#112840');
      ctx.fillStyle=pad;ctx.fillRect(-22,146,44,244);
      for(let i=0;i<3;i++){
        const y=182+i*76;
        ctx.fillStyle='#1b2c45';ctx.fillRect(-28,y-16,56,32);
        ctx.strokeStyle='#efdfbe';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-26,y);ctx.lineTo(-450,y+48);ctx.stroke();
      }
      ctx.restore();
      ctx.save();ctx.fillStyle='#101b2bec';ctx.translate(center,95*scale);ctx.scale(scale,scale);
      ctx.fillRect(-167,-30,334,67);ctx.textAlign='center';ctx.fillStyle='#ffe2a1';ctx.font='bold 22px system-ui';
      ctx.fillText(bout.round===2?'ROUND TWO':'FINAL ROUND',0,-4);
      ctx.font='bold 15px system-ui';ctx.fillStyle='white';
      ctx.fillText('Evade '+(bout.round===2?'two':'three')+' punches, then counter.',0,21);ctx.restore();
    }
    if (action && ready(heroContact) && !reduceMotion.matches && extension > .22) {
        var pose = extension < .44 ? 3 : action.kind === 'upper' ? 2 : action.kind === 'left' ? 0 : 1;
        ctx.save();
        if (pose === 0) {
          ctx.translate(heroX * 2, 0);
          ctx.scale(-1, 1);
        }
        sprite(ctx, heroContact, 2, 2, pose, heroX, heroFeet, 280 * scale);
        ctx.restore();
      } else {
        const blocking=bout && bout.block;
        sprite(ctx, hero, 2, 2, blocking ? 3 : 0, heroX, heroFeet, 280 * scale);
        if(bout?.landed && ready(hero)){
          const gloves=blocking?[[80,59],[120,55]]:[[81,32],[124,31]];
          for(const [x,y] of gloves)Aftermath.wound(ctx,heroX+(x-100)*1.4*scale,
            heroFeet+(y-200)*1.4*scale,10*scale,Math.min(1,bout.landed/14));
        }
      }
      if (action && extension > .02 && ready(hero)) {
        var side = PUNCHES[action.kind].side;
        var shoulderX = heroX + side * 28 * scale, shoulderY = (246 - lunge) * scale;
        var goalX = action.evaded ? center + side * 18 * scale :
          head.x + head.w * (action.kind === 'upper' ? .5 : .5 + side * .21);
        var goalY = head.y + head.h * (action.kind === 'upper' ? .91 : .64);
        var gloveX = shoulderX + (goalX - shoulderX) * extension + side * 10 * scale * (1 - extension);
        var gloveY = shoulderY + (goalY - shoulderY) * extension - 22 * scale * (1 - extension);
        drawPunchArm(ctx, shoulderX, shoulderY, gloveX, gloveY, side < 0, scale);
        if (ready(forwardGlove)) {
          var gloveSize = (17 + 18 * extension) * scale;
          ctx.save();
          ctx.translate(gloveX, gloveY);
          ctx.rotate(action.kind === 'upper' ? -.3 : side * .12);
          ctx.scale(side, 1);
          ctx.drawImage(forwardGlove, -gloveSize / 2, -gloveSize / 2, gloveSize, gloveSize);
          if(bout.landed)Aftermath.wound(ctx,0,-gloveSize*.11,gloveSize*.45,Math.min(1,bout.landed/14));
          ctx.restore();
        }
      }
      if (bout && bout.flash > 0) {
        var impactSide = PUNCHES[bout.lastImpact].side;
        const t=(.20-bout.flash)*2;
        const impactX=head.x+head.w*.5;
        Aftermath.spray(ctx,impactX,head.y+head.h*.73,-impactSide,t,scale,bout.lastImpact==='upper');
        if(!reduceMotion.matches&&bout.lastImpact==='upper'){
          ctx.save();ctx.fillStyle='#cfe9f7cc';
          for(let n=0;n<16;n++){
            ctx.beginPath();
            ctx.arc(impactX+Math.sin(n*7)*t*245*scale,head.y+head.h*.58-(t*(185+n*15)-560*t*t)*scale,scale*(1+n%2),0,7);
            ctx.fill();
          }
          ctx.restore();
        }
        var impactY = head.y + head.h * (bout.lastImpact === 'upper' ? .91 : .64);
        ctx.strokeStyle = 'rgba(255,220,138,' + Math.min(1, bout.flash/.16) + ')';
        ctx.lineWidth = 2.5 * scale;
        ctx.beginPath();
        for (var i = 0; i < 6; i++) {
          var angle = i * Math.PI / 3, x = head.x + head.w * (bout.lastImpact === 'upper' ? .5 : .5 + impactSide * .21), y = impactY;
          ctx.moveTo(x + Math.cos(angle) * 10 * scale, y + Math.sin(angle) * 10 * scale);
          ctx.lineTo(x + Math.cos(angle) * 22 * scale, y + Math.sin(angle) * 22 * scale);
        }
        ctx.stroke();
      }
      if(bout && bout.mode!=='victory' && ready(face) && (bout.flash>0 || bout.phase==='tell'||bout.phase==='stun'||bout.enemy<=MAX_ENEMY_HP*.75)){
        ctx.save();
        ctx.translate(width-193*scale,106*scale);ctx.scale(scale,scale);
        ctx.beginPath();ctx.arc(0,0,47,0,Math.PI*2);
        ctx.fillStyle='#17232c';ctx.fill();ctx.lineWidth=3;
        ctx.strokeStyle=bout.phase==='tell'?'#ff8866':'#d8b875';ctx.stroke();ctx.clip();
        drawExpression(ctx,-45,-61,90,125,bout.enemy/MAX_ENEMY_HP,false);
        ctx.restore();
      }
      if(bout && bout.mode!=='victory'){
        Aftermath.portrait(ctx,65*scale,106*scale,44*scale,Math.min(1,bout.received/bout.max));
        if(bout.playerHitTime>0)Aftermath.spray(ctx,heroX,heroFeet-245*scale,bout.hitSide,.55-bout.playerHitTime,scale);
      }
      if(bout?.mode==='fight'&&!reduceMotion.matches){
        const phase=bout.time%11.8,flash=Math.max(0,1-Math.abs(phase-6)*4);
        if(flash){
          ctx.save();ctx.strokeStyle='rgba(226,246,255,'+flash+')';ctx.lineWidth=2*scale;
          ctx.beginPath();ctx.moveTo(width*.69,0);ctx.lineTo(width*.65,height*.095);
          ctx.lineTo(width*.665,height*.09);ctx.lineTo(width*.63,height*.22);ctx.stroke();ctx.restore();
          Front.light(ctx,width*.63,height*.15,width*.63,.59*flash,'169,206,255');
        }
        Front.light(ctx,width*.18,height*.44,width*.47,.45*Math.max(0,1-Math.abs(phase-2.1)*2));
        Front.ash(ctx,width,height,bout.time,.5);
      }
      drawHitSplash(ctx, width, height);
      if (bout && bout.mode!=='victory') {
        ctx.fillStyle = '#371d20';
        var gaugeTop = Math.max(28, 32 * scale);
        ctx.fillRect(center - 120 * scale, gaugeTop, 240 * scale, 5);
        ctx.fillStyle = '#ec6257';
        ctx.fillRect(center - 120 * scale, gaugeTop, 240 * scale * bout.enemy / MAX_ENEMY_HP, 5);
      }
    }
    function bindDefense(id, side) {
      var button = get(id);
      button.addEventListener('pointerdown', function (event) {
        if (event.button !== 0 || !bout || bout.corner || bout.mode !== 'fight') return;
        event.preventDefault();
        if(bout.down){
          if(!side && ++bout.rise>=5){
            bout.down=0;bout.hp=Math.ceil(bout.max*.35);bout.stamina=90;bout.phase='guard';bout.timer=1.8;
            bout.cue='Back on your feet';window.TrentSfx?.play('bell');
          }
          sync();return;
        }
        defensePointer = event.pointerId;
        if (side) {
          dodge(side, true);
        } else {
          if (bout.punch && bout.punch.resolved) bout.punch = null;
          bout.queuedPunch = null;
          bout.dodgeHeld = false;
          bout.dodgeTime = 0;
          bout.block = true;
        }
        button.setPointerCapture(event.pointerId);
        sync();
      });
      function release(event) {
        if (defensePointer !== event.pointerId) return;
        // A quick tap still works just before impact. An early dodge needs to be held.
        var tapWindow = side && event.type === 'pointerup' ? Math.max(0, bout.dodgeTime - .85) : 0;
        clearDefense();
        bout.dodgeTime = tapWindow;
        sync();
      }
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (event) {
        button.addEventListener(event, release);
      });
    }
    bindDefense('box-left', -1);
    bindDefense('box-right', 1);
    bindDefense('box-block', 0);
    [['box-punch-left', 'left'], ['box-punch-right', 'right'], ['box-uppercut', 'upper']].forEach(function (binding) {
      get(binding[0]).addEventListener('click', function () { punch(binding[1]); });
    });
    function pause() {
      if (!bout || bout.mode !== 'fight') return;
      clearDefense();
      bout.mode = 'pause';
      sync();
      modal('Paused', 'The bout resumes from this moment.', 'Resume');
    }
    get('box-pause').onclick = pause;
    get('box-start').onclick=function(){
      if(bout.mode==='lost')reset();
      bout.mode='fight';get('box-sheet').hidden=true;sync();
      window.dispatchEvent(new CustomEvent('trent:boss-music', { detail: true }));
    };
    document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
    window.addEventListener('blur', clearDefense);
    window.TrentOrientation.subscribe(function () {
      if (window.TrentOrientation.blocked(true)) clearDefense();
    });
    return {start:start,stop:stop,update:update,draw:draw,drawGuard:drawGuard,ready:function(){return [enemy,hero,ring,face].every(ready)},
      // State and controls also support deterministic balance and progression checks.
      state:function(){return bout},dodge:dodge,punch:punch,begin:function(){get('box-start').click()}};
  }};
})();
