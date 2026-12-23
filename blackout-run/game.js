'use strict';

(() => {
  const { levels, DISTANCE, WARNING_DISTANCE, BOMB_RADIUS, bombFlight, BLACKOUT_POINTS, RUNWAY_HALF, GUN_SHOT_SPACING, RIFLE_SWEEP, FALL_SECONDS, POST_RADIUS, POST_APPROACH, clamp, center, treeLine, createRun, retryCheckpoint, step } = BlackoutRun;
  const GUNNER_SIGHT = WARNING_DISTANCE * 2;
  const GUNNER_PULSE = .26;
  const BOMB_RELEASE = .42;
  const RUNWAY_WIND_INTERVAL = 13;
  const el = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const embedded = window.parent !== window && params.has('runId');
  const stage = levels.findIndex(level => level.id === params.get('stage'));
  const bonus = /^[1-3]$/.test(params.get('bonus') || '') ? Number(params.get('bonus')) : 0;

  function sendToCampaign(type) {
    const target = location.origin === 'null' ? '*' : location.origin;
    window.parent.postMessage({ type, runId: params.get('runId') }, target);
  }
  const canvas = el('slope');
  const steerLeft = el('steer-left');
  const steerRight = el('steer-right');
  const brake = el('brake');
  const bindings = { ArrowLeft: 'left', ArrowRight: 'right', ' ': 'brake', ArrowDown: 'brake' };
  const ctx = canvas.getContext('2d');
  const ground = document.createElement('canvas');
  const groundCtx = ground.getContext('2d');
  const skierLayer = document.createElement('canvas');
  const skierPaint = skierLayer.getContext('2d');
  const groundTiles = [];
  const blackoutLayers = [];
  const art = {};
  const scenery = ['valley', 'forest', 'airstrip'];
  const surfaces = ['powder-trail', 'relay-trail', 'runway-ice'];
  const surfaceTint = ['#9fa6c30a', '#3c58551f', '#19334b20'];
  const skiPoses = ['ski-glide', 'ski-tuck', 'ski-carve', 'ski-plant', 'ski-straight', 'ski-turn'];
  const fallPoses = [
    { name: 'ski-stumble', until: 0.19, height: 0.96 },
    { name: 'ski-fall-bridge', fallback: 'ski-tumble', until: 0.31, height: 0.81 },
    { name: 'ski-tumble', until: 0.46, height: 0.72 },
    { name: 'ski-slide', until: 0.70, height: 0.53 },
    { name: 'ski-rise', until: 0.88, height: 0.82 },
    { name: 'ski-stand-bridge', fallback: 'ski-rise', until: 1, height: 0.91 }
  ];
  const GUNNER_SCALE = 1.3 * 1.25;
  const bounds = {
    pine: [4.4, 6.4], rock: [1.95, 0.95], sign: [2.55, 3.5],
    satchel: [1.33, 1.1], post: [3.4, 4.5], cabin: [6.1, 4.7], hangar: [9, 4.9],
    lantern: [0.8, 1.3], rifleman: [2.6 * GUNNER_SCALE, 4.1 * GUNNER_SCALE], stump: [2.35, 1.65], log: [2, 1.85], snowbank: [4.6, 1.15], heart: [1.15, 1.15]
  };
  let selected = 0;
  let run = createRun(selected);
  let state = 'menu';
  let width, height, horizon, skiLine, focal;
  let paintTime = 0;
  let relayReply = null;
  let lastFrame = 0;
  let cameraX = 0;
  let lean = 0;
  let motionPhase = 0;
  let brakeBlend = 0;
  const keys = new Set();
  const pointers = new Map();
  const held = control => pointers.has(control) || [...keys].some(key => bindings[key] === control);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const flakes = Array.from({ length: 62 }, (_, i) => ({
    x: (i * 0.61803398875) % 1,
    y: (i * 0.41421356237) % 1,
    size: 0.8 + (i % 7) * 0.21,
    speed: 0.027 + (i % 11) * 0.004
  }));
  const gusts = Array.from({ length: 140 }, (_, i) => ({
    x: (i * .61803398875) % 1, y: (i * .41421356237) % 1,
    speed: .42 + (i % 13) * .04, length: 2 + i % 11
  }));
  const selection = levels.map((level, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${index + 1} · ${level.title}`;
    button.addEventListener('click', () => choose(index));
    el('levels').append(button);
    return button;
  });

  function clearInput() {
    keys.clear();
    pointers.clear();
    steerLeft.classList.remove('held');
    steerRight.classList.remove('held');
    brake.classList.remove('held');
  }

  function show(next) {
    state = next;
    clearInput();
    el('start-sheet').hidden = state !== 'menu';
    el('steer-pad').hidden = state !== 'run';
    brake.hidden = run.index !== 1;
    el('paused').hidden = state !== 'paused';
    el('results').hidden = state !== 'results';
    el('gameover').hidden = state !== 'gameover';
    el('hud').hidden = state !== 'run' && state !== 'paused';
    updateMissedWarning();
    if (next === 'paused') {
      el('checkpoint').hidden = !run.checkpoint || !run.retriesLeft;
      el('checkpoint').textContent = checkpointLabel();
      el('resume').focus({ preventScroll: true });
    }
    if (next === 'results') el('next').focus({ preventScroll: true });
    if (next === 'gameover') el(run.retriesLeft ? 'retry-slope' : 'restart-level').focus({ preventScroll: true });
  }

  function choose(index) {
    selected = index;
    run = createRun(index, bonus);
    relayReply = null;
    cameraX = run.x;
    lean = 0;
    motionPhase = 0;
    brakeBlend = 0;
    el('briefing').textContent = levels[index].briefing;
    if (embedded) el('mode-label').textContent = `Chapter 1 · Level ${index + 1} · ${levels[index].title}`;
    el('retry-limit').textContent = run.retriesLeft;
    el('briefing-bonus').hidden = bonus === 0;
    if (bonus) el('briefing-bonus').textContent = `Quiz bonus · ${bonus} extra ${bonus === 1 ? 'life' : 'lives'}.`;
    selection.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    show('menu');
  }

  function start(index) {
    window.Field?.begin();
    selected = index;
    run = createRun(index, bonus);
    relayReply = null;
    run.speed = 0;
    el('level-name').textContent = `Level ${index + 1} · ${levels[index].title}`;
    cameraX = run.x;
    lean = 0;
    motionPhase = 0;
    brakeBlend = 0;
    show('run');
    updateHud();
  }

  function finish() {
    el('result-title').textContent = run.index === 2 ? 'Warning delivered' : run.index === 1 ? 'Dispatch confirmed' : 'Dispatch recovered';
    const seconds = Math.round(run.elapsed);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    el('result-details').textContent = `${time} on the trail · ${run.crashes} ${run.crashes === 1 ? 'fall' : 'falls'}`;
    el('next').textContent = run.index === 2 ? 'Playtest menu' : 'Next level';
    show('results');
    if (embedded) sendToCampaign('blackout-run:complete');
  }

  function checkpointLabel() {
    return (run.checkpoint ? 'Retry checkpoint' : 'Retry from start') + ' · ' + run.retriesLeft + ' left';
  }

  function gameOver() {
    const canRetry = run.retriesLeft > 0;
    el('failure-title').textContent = canRetry ? 'Out of hearts' : 'Game over';
    el('gameover-copy').textContent = canRetry
      ? 'Continue with three hearts. Pick up hearts on the trail to recover more.'
      : window.TrentGameOver('night', run.index) + ' No checkpoint retries left.';
    el('retry-slope').hidden = !canRetry;
    el('restart-level').classList.toggle('primary', !canRetry);
    el('retry-slope').textContent = checkpointLabel();
    el('restart-level').textContent = canRetry ? 'Restart level' : 'Retry Level';
    show('gameover');
  }

  const actions = {
    start: () => { if (state === 'menu') start(selected); },
    pause: () => show('paused'),
    resume: () => show('run'),
    checkpoint: () => {
      if ((state !== 'paused' && state !== 'gameover') || !retryCheckpoint(run)) return;
      cameraX=run.x;
      relayReply=null;
      show('run');
      updateHud();
    },
    'retry-slope': () => actions.checkpoint(),
    choose: () => choose(selected),
    'menu-back': () => choose(selected),
    'restart-sequence': () => sendToCampaign('trent:restart-minigame'),
    replay: () => start(selected),
    'retry-current': () => start(selected),
    'restart-level': () => start(selected),
    next: () => selected === 2 ? choose(selected) : start(selected + 1)
  };
  for (const [id, handler] of Object.entries(actions)) el(id).addEventListener('click', handler);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'run') show('paused');
  });

  function skierSize() {
    return Math.min(height * 0.21, width * 0.36);
  }

  function viewPosition() {
    return run.x;
  }

  function holdControl(button, control) {
    button.addEventListener('pointerdown', event => {
      if (state !== 'run' || event.button !== 0 || pointers.has(control)) return;
      event.preventDefault();
      pointers.set(control, event.pointerId);
      button.classList.add('held');
      button.setPointerCapture(event.pointerId);
    });
    const release = event => {
      if (pointers.get(control) !== event.pointerId) return;
      pointers.delete(control);
      if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
      button.classList.remove('held');
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', event => event.preventDefault());
  }
  holdControl(steerLeft, 'left');
  holdControl(steerRight, 'right');
  holdControl(brake, 'brake');
  document.addEventListener('keydown', event => {
    const control = bindings[event.key];
    if (state !== 'run' || !control || (control === 'brake' && run.index !== 1)) return;
    event.preventDefault();
    keys.add(event.key);
  });
  document.addEventListener('keyup', event => {
    keys.delete(event.key);
  });
  window.addEventListener('blur', clearInput);

  let resizePending = true;
  function resize() {
    resizePending = false;
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    const dpr = Math.min(window.Field?.density ?? Infinity, devicePixelRatio, 2.5, Math.max(1, Math.sqrt(1000000 / (nextWidth * nextHeight))));
    if (!nextWidth || !nextHeight) return;
    if (width === nextWidth && height === nextHeight && canvas.width === Math.round(width * dpr)) return;
    width = nextWidth;
    height = nextHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ground.width = Math.round(width);
    ground.height = Math.round(height);
    const spriteBounds = Math.ceil(skierSize() * 2.7);
    skierLayer.width = skierLayer.height = spriteBounds;
    horizon = height * 0.345;
    const padBottom = parseFloat(getComputedStyle(el('steer-pad')).bottom) || 8;
    skiLine = Math.min(height * 0.895, height - padBottom - 72);
    focal = Math.min(width * 0.043, height * 0.062);
  }
  // Changing canvas dimensions inside its own observer can re-enter WebKit layout.
  window.addEventListener('resize', () => { resizePending = true; });
  new ResizeObserver(() => { resizePending = true; }).observe(el('ski-game'));

  function project(x, distance, view) {
    const depth = 1 / (1 + distance / 61);
    return {
      x: width / 2 + (x - view) * focal * depth,
      y: horizon + (skiLine - horizon) * depth,
      scale: focal * depth
    };
  }

  function drawBackdrop(view) {
    const image = art[scenery[run.index]];
    ctx.fillStyle = '#223b58';
    ctx.fillRect(0, 0, width, height);
    if (!image) return;
    const aspectWidth = Math.max(width + 25, height * image.width / image.height);
    const left = (width - aspectWidth) / 2 - view * 1.1;
    ctx.drawImage(image, left, 0, aspectWidth, height);
    if (run.index === 2) {
      blackoutLayers.forEach(({ mask, x, y }, group) => {
        if (run.z < BLACKOUT_POINTS[group]) return;
        ctx.drawImage(mask, left + x * aspectWidth, y * height,
          mask.width / image.width * aspectWidth, mask.height / image.height * height);
      });
    }
  }

  function buildBlackoutLayers(image) {
    // Each strip contains one group of painted airfield lamps. Recolor only the warm pixels.
    const banks = [0.516, 0.607, 0.685, 0.781];
    const top = Math.floor(image.height * 0.318);
    const bottom = Math.ceil(image.height * 0.401);
    for (let group = 0; group < banks.length - 1; group++) {
      const left = Math.round(banks[group] * image.width);
      const mask = document.createElement('canvas');
      mask.width = Math.round(banks[group + 1] * image.width) - left;
      mask.height = bottom - top;
      const layer = mask.getContext('2d');
      layer.drawImage(image, -left, -top);
      let pixels;
      try {
        pixels = layer.getImageData(0, 0, mask.width, mask.height);
      } catch (error) {
        if (error.name === 'SecurityError') return;
        throw error;
      }
      for (let i = 0; i < pixels.data.length; i += 4) {
        const warmth = clamp((pixels.data[i] - pixels.data[i + 2] + 8) / 22, 0, 1);
        const value = Math.min(81, pixels.data[i + 2] * 0.64);
        pixels.data[i] = value * 0.67;
        pixels.data[i + 1] = value * 0.80;
        pixels.data[i + 2] = value;
        pixels.data[i + 3] = 255 * warmth;
      }
      layer.putImageData(pixels, 0, 0);
      blackoutLayers.push({ mask, x: left / image.width, y: top / image.height });
    }
  }

  function drawGround(view) {
    const tile = groundTiles[run.index];
    if (tile) {
      groundCtx.clearRect(0, 0, width, height);
      const sourceHeight = tile.height / 3;
      const period = sourceHeight * 2;
      const phase = (period - run.z * 1.7 % period) % period;
      const span = tile.width * 0.78;
      const sourceLeft = (tile.width - span) * (0.5 + clamp(view / 70, -0.48, 0.48));
      groundCtx.drawImage(tile, sourceLeft, phase, span, sourceHeight * 0.72, 0, horizon, width, height - horizon);
      groundCtx.fillStyle = surfaceTint[run.index];
      groundCtx.fillRect(0, horizon, width, height - horizon);
      const blend = groundCtx.createLinearGradient(0, horizon + height * 0.045, 0, horizon + height * 0.16);
      blend.addColorStop(0, 'transparent');
      blend.addColorStop(1, 'white');
      groundCtx.globalCompositeOperation = 'destination-in';
      groundCtx.fillStyle = blend;
      groundCtx.fillRect(0, 0, width, height);
      groundCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(ground, 0, 0);
    }

  }

  function drawLamp(x, y, radius, color, strength) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, `rgba(${color},${strength})`);
    halo.addColorStop(0.25, `rgba(${color},${strength * 0.48})`);
    halo.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawMast(x, y, size, broken) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    const top = broken ? -0.68 : -1;
    ctx.save();
    if(broken){ctx.beginPath();ctx.rect(-.5,top,1,-top);ctx.clip();}
    const painted=Winter.prop(ctx,'mast',-.225,-1,.45,1);
    ctx.restore();
    if(painted){
      if(!broken&&!reducedMotion.matches){
        ctx.fillStyle='rgba(255,103,49,'+(.48+.42*Math.sin(paintTime*5))+')';
        ctx.beginPath();ctx.arc(0,-.945,.046,0,7);ctx.fill();
      }
      ctx.restore();return;
    }
    ctx.strokeStyle = '#364453';
    ctx.lineWidth = 0.036;
    ctx.beginPath();
    ctx.moveTo(-0.14, 0);
    ctx.lineTo(0, top);
    ctx.lineTo(0.14, 0);
    ctx.moveTo(-0.11, -0.22);
    ctx.lineTo(0.08, -0.40);
    ctx.lineTo(-0.05, -0.56);
    ctx.lineTo(0.04, top + 0.08);
    ctx.moveTo(-0.22, top + 0.10);
    ctx.lineTo(0.22, top + 0.10);
    if (broken) {
      ctx.moveTo(0, top);
      ctx.lineTo(0.24, top - 0.12);
      ctx.lineTo(0.34, top + 0.12);
      ctx.quadraticCurveTo(0.22, -0.24, 0.40, -0.14);
    } else {
      ctx.moveTo(-0.15, -0.95);
      ctx.lineTo(0.15, -0.95);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawTimberline(view) {
    const descent = run.z / run.course.length;
    if (descent < 0.47) {
      ctx.save();
      ctx.globalAlpha = 0.78 * clamp((0.47 - descent) * 8, 0, 1);
      const base=width*.24-view*.33;
      Winter.contact(ctx,base,horizon+height*.012,width*.064,height*.008,.32);
      drawMast(base,horizon+height*.012,width*.14,true);
      ctx.restore();
    }
    // Side slopes stay beyond the ski corridor and frame the existing collision trees.
    const start = Math.max(240, Math.floor(run.z / 240) * 240);
    for (let z = start + 720; z >= start; z -= 240) {
      const depth = z - run.z;
      if (depth < 55) continue;
      const edge = treeLine(run.index, z);
      const left = Math.round(z / 240) % 2 === 0;
      const x = left ? edge.left - 11 : edge.right + 11;
      const point = project(x, depth, view);
      if (point.x < -45 || point.x > width + 45) continue;
      const rock = z < run.course.length * 0.48;
      const image = art[rock ? 'rock' : 'pine'];
      if (!image) continue;
      const w = point.scale * (rock ? 10.5 : 8.7);
      const h = w * image.height / image.width;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.drawImage(image, point.x - w / 2, point.y - h, w, h);
      ctx.restore();
    }
    if (reducedMotion.matches) return;
    for (let streak = 0; streak < 5; streak++) {
      const drift = (paintTime * (0.23 + streak * 0.017) + streak * 0.29) % 1;
      const x = (drift * 1.8 - 0.44) * width;
      const y = horizon + height * (0.15 + streak * 0.03);
      const span = width * (0.28 + streak * 0.033);
      const powder = ctx.createLinearGradient(x - span / 2, y, x + span / 2, y);
      powder.addColorStop(0, 'rgba(228,240,247,0)');
      powder.addColorStop(0.54, 'rgba(228,240,247,.16)');
      powder.addColorStop(1, 'rgba(228,240,247,0)');
      ctx.fillStyle = powder;
      ctx.beginPath();
      ctx.ellipse(x, y, span / 2, height * (0.004 + streak * 0.001), -0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRelayStations(view) {
    if (!art.cabin) return;
    // The first two messages have distinct stations. The third stays at its existing trail post.
    for (const marker of run.course.markers.slice(0, 2)) {
      const timber = marker.id === 1;
      const z = marker.z + 65;
      const distance = z - run.z;
      if (distance < 36 || distance > 840) continue;
      const edge = treeLine(run.index, z);
      const left = marker.x < center(run.index, marker.z);
      const x = left ? edge.left - 6 : edge.right + 6;
      const point = project(x, distance, view);
      point.x = left ? clamp(point.x, width * 0.16, width * 0.31) : clamp(point.x, width * 0.69, width * 0.84);
      point.y = Math.min(point.y, horizon + height * 0.064);
      const w = clamp(point.scale * (timber ? 10 : 12), width * 0.13, width * 0.25);
      const h = w * art.cabin.height / art.cabin.width * (timber ? 1.2 : 0.78);
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, (840 - distance) / 140, (distance - 36) / 42);
      if (art.rock) {
        ctx.drawImage(art.rock, point.x - w * 0.68, point.y - h * 0.18, w * 1.36, h * 0.32);
      }
      ctx.filter = timber ? 'saturate(.28) brightness(.83)' : 'saturate(.49)';
      ctx.drawImage(art.cabin, point.x - w / 2, point.y - h, w, h);
      ctx.filter = 'none';
      if (timber) {
        drawMast(point.x + w * 0.33, point.y - h * 0.41, h * 0.76, false);
        ctx.fillStyle = '#d0edffb3';
        ctx.fillRect(point.x + w * 0.13, point.y - h * 0.46, w * 0.13, h * 0.10);
      } else if (art.rock) {
        ctx.drawImage(art.rock, point.x - w * 0.53, point.y - h * 0.24, w * 0.47, h * 0.26);
        ctx.drawImage(art.rock, point.x + w * 0.09, point.y - h * 0.20, w * 0.44, h * 0.22);
      }
      drawLamp(point.x + w * 0.18, point.y - h * 0.40, Math.max(4, w * 0.24),
        timber ? '173,219,252' : '245,182,94', 0.65);
      ctx.restore();
    }
    if (!relayReply) return;
    const age = run.elapsed - relayReply.time;
    if (age < 0 || age > 4) return;
    const x = width * (relayReply.side < 0 ? 0.80 : 0.20) - view * 0.43;
    const y = horizon * 0.91;
    const envelope = Math.min(1, age * 5, (4 - age) * 1.2);
    drawLamp(x, y, width * 0.033, '174,213,246', envelope * 0.52);
  }

  function drawAirfield(view) {
    const spacing = 210;
    const first = Math.floor(run.z / spacing) * spacing;
    for (let z = first + spacing * 4; z > first; z -= spacing) {
      const distance = z - run.z;
      if (distance < 55 || z >= run.course.length - 35) continue;
      const side = Math.round(z / spacing) % 2 ? 1 : -1;
      const edge = treeLine(run.index, z);
      const point = project(side < 0 ? edge.left - 8 : edge.right + 8, distance, view);
      if (point.x < -45 || point.x > width + 45) continue;
      const w = point.scale * 14;
      const h = w * 0.36;
      if (art.rock) {
        // Flatten the painted rock into a bank around the service apron.
        ctx.save();
        ctx.globalAlpha = 0.59;
        ctx.fillStyle = '#464e56';
        ctx.beginPath();
        ctx.ellipse(point.x, point.y - h * 0.12, w * 0.43, h * 0.41, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(art.rock, point.x - w / 2, point.y - h, w * 0.35, h);
        ctx.drawImage(art.rock, point.x + w * 0.15, point.y - h * 0.88, w * 0.35, h * 0.88);
        ctx.restore();
      }
      const cutoff = BLACKOUT_POINTS[Math.min(BLACKOUT_POINTS.length - 1, Math.floor(z / 3300))];
      if (run.z < cutoff) {
        for (let lamp = -1; lamp <= 1; lamp++) {
          drawLamp(point.x + lamp * w * 0.23, point.y - h * 0.35, Math.max(2.5, w * 0.11),
            '171,194,190', 0.42);
        }
      }
    }
    const gate = run.course.length - 260;
    const at = gate - run.z;
    if (at < 45 || at > 720) return;
    const point = project(treeLine(run.index, gate).right + 5, at, view);
    const mast = Math.max(width * 0.06, point.scale * 9);
    const time = reducedMotion.matches ? 0 : paintTime;
    const flutter = Math.sin(time * 5) * mast * 0.065;
    ctx.strokeStyle = '#5d6874';
    ctx.lineWidth = Math.max(1, mast * 0.039);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x, point.y - mast);
    ctx.stroke();
    ctx.save();
    ctx.translate(point.x, point.y - mast * 0.9);
    for (let stripe = 0; stripe < 5; stripe++) {
      const left = stripe * 0.12;
      const right = left + 0.12;
      const top = reach => reach * flutter + reach * mast * 0.045;
      const bottom = reach => top(reach) + (0.20 - reach * 0.17) * mast;
      ctx.fillStyle = stripe % 2 ? '#d2d8d7' : '#a95145';
      ctx.beginPath();
      ctx.moveTo(left * mast, top(left));
      ctx.lineTo(right * mast, top(right));
      ctx.lineTo(right * mast, bottom(right));
      ctx.lineTo(left * mast, bottom(left));
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRunway(view) {
    const half = RUNWAY_HALF;
    const step = 48;
    const first = Math.ceil((run.z - 30) / step) * step;
    ctx.fillStyle = 'rgba(78, 86, 96, 0.42)';
    for (let mark = first; mark < run.z + 520; mark += step) {
      const near = mark - run.z;
      const far = near + step + 2;
      const beginX = center(run.index, mark);
      const endX = center(run.index, mark + step);
      const corners = [project(beginX - half, near, view), project(beginX + half, near, view),
        project(endX + half, far, view), project(endX - half, far, view)];
      ctx.beginPath();
      corners.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fill();
    }
    const spacing = 102;
    const dash = Math.ceil((run.z - 28) / spacing) * spacing;
    ctx.fillStyle = '#eef3f8cc';
    for (let mark = dash; mark < run.z + 500; mark += spacing) {
      const near = mark - run.z;
      const far = near + 27;
      const beginX = center(run.index, mark);
      const endX = center(run.index, mark + 27);
      const corners = [project(beginX - 0.28, near, view), project(beginX + 0.28, near, view),
        project(endX + 0.28, far, view), project(endX - 0.28, far, view)];
      ctx.beginPath();
      corners.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPostApproach(view) {
    for (const post of run.course.markers) {
      if (post.type !== 'post' || run.collected.has(post.id)) continue;
      const distance = post.z - run.z;
      if (distance < -POST_APPROACH || distance > 260) continue;
      const near = Math.max(-13, distance - POST_APPROACH);
      const far = distance + POST_APPROACH;
      const corners = [project(post.x - POST_RADIUS, near, view), project(post.x + POST_RADIUS, near, view),
        project(post.x + POST_RADIUS, far, view), project(post.x - POST_RADIUS, far, view)];
      ctx.save();
      ctx.fillStyle = run.relayHold > 0 && Math.abs(distance) <= POST_APPROACH ? '#f8ba4866' : '#f8ba4829';
      ctx.strokeStyle = '#ffd46cdb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      corners.forEach(({ x, y }, i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHangarDoors(image, w, h, distance) {
    const clear = clamp(1 - (distance - 40) / 410, 0, 1);
    const open = clear * clear * (3 - 2 * clear);
    const left = -w * 0.166;
    const top = -h * 0.515;
    const bayWidth = w * 0.35;
    const bayHeight = h * 0.43;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, bayWidth, bayHeight);
    ctx.clip();
    const interior = ctx.createLinearGradient(0, top, 0, top + bayHeight);
    interior.addColorStop(0, 'rgba(14,20,24,.24)');
    interior.addColorStop(0.57, 'rgba(18,24,25,.94)');
    interior.addColorStop(1, 'rgba(36,35,29,.83)');
    ctx.fillStyle = interior;
    ctx.fillRect(left, top, bayWidth, bayHeight);
    if (open > 0.18 && art.sleigh) {
      const sleighWidth = bayWidth * 0.53;
      const sleighHeight = sleighWidth * art.sleigh.height / art.sleigh.width;
      drawLamp(left + bayWidth * 0.51, top + bayHeight * 0.66, bayWidth * 0.43, '223,178,108', 0.37);
      ctx.filter = 'brightness(.31) saturate(.62)';
      ctx.drawImage(art.sleigh, left + bayWidth * 0.26, top + bayHeight * 0.84 - sleighHeight, sleighWidth, sleighHeight);
      ctx.filter = 'none';
    }
    // The shutter faces reuse the painted planks from each side of the doorway.
    const panel = bayWidth / 2;
    const travel = panel * open;
    ctx.drawImage(image, image.width * 0.219, image.height * 0.49, image.width * 0.105, image.height * 0.44,
      left - travel, top, panel, bayHeight);
    ctx.drawImage(image, image.width * 0.699, image.height * 0.49, image.width * 0.074, image.height * 0.44,
      left + panel + travel, top, panel, bayHeight);
    ctx.restore();
  }

  // Keep small painted scenery at a matching resolution instead of resampling
  // a full-size sprite for each distant tree on every frame.
  const previews = new WeakMap();
  function courseSprite(image,w,h) {
    const pixels=Math.max(w,h)*canvas.width/width;
    const edge=pixels<=80?80:256;
    const longest=Math.max(image.width,image.height);
    if(pixels>edge||longest<=edge)return image;
    let sizes=previews.get(image);
    if(!sizes){sizes={};previews.set(image,sizes);}
    if(!sizes[edge]){
      const tile=document.createElement('canvas');
      tile.width=Math.max(1,Math.round(edge*image.width/longest));
      tile.height=Math.max(1,Math.round(edge*image.height/longest));
      const brush=tile.getContext('2d');
      brush.imageSmoothingQuality='high';
      brush.drawImage(image,0,0,tile.width,tile.height);
      sizes[edge]=tile;
    }
    return sizes[edge];
  }
  function drawObject(object, view, edgePadding = 0) {
    if (object.type === 'heart' && object.taken) return;
    const distance = object.z - run.z;
    // Distant outer trees overlap at phone resolution. Keep every lane edge,
    // divider and close tree, including every tree in the collision range.
    if(distance>150 && object.outerBand!=null && object.outerBand%2===1)return;
    const hangar = object.type === 'hangar';
    const relayHut = run.index === 0 && object.type === 'cabin';
    const marker = object.type === 'satchel' || object.type === 'post';
    const keyMessage = marker || object.objective || object.type === 'cabin' || hangar;
    const messageReach = marker ? 580 : 500;
    if (distance < -18 || (object.id !== undefined && run.collected.has(object.id))) return;
    const sight = object.type === 'rifleman' ? GUNNER_SIGHT : 395;
    if (!hangar && (relayHut ? distance > 3200 : distance > sight && !(keyMessage && distance < messageReach))) return;
    const depth = hangar ? Math.min(distance, 610) : relayHut ? Math.min(distance, 1050) : distance;
    const point = project(object.x, depth, view);
    if (edgePadding) point.x = clamp(point.x, edgePadding, width - edgePadding);
    const dim = bounds[object.type];
    const image = art[object.art || object.type];
    if (!image || !dim) return;
    const approach = hangar ? 1 + 1.1 * clamp(1 - distance / 460, 0, 1) : 1;
    const scale = point.scale * (object.scale ?? 1) * approach;
    const landmark = hangar || relayHut || object.type === 'post' || object.objective;
    const markerFloor = object.type === 'post' ? 0.075 * (object.scale ?? 1) : 0.075;
    const structureScale = landmark ? Math.max(scale, width * (hangar ? 0.105 : markerFloor) / dim[0]) : scale;
    const boxW = dim[0] * structureScale, boxH = dim[1] * structureScale;
    const ratio = object.type === 'log'
      ? 2 * object.radius * point.scale / image.width
      : Math.min(boxW / image.width, boxH / image.height);
    const w = image.width * ratio, h = image.height * ratio;
    if(!keyMessage && (point.x+w/2<0 || point.x-w/2>width || point.y-h>height))return;
    const heading = keyMessage;
    const bob = marker && !reducedMotion.matches ? Math.sin(paintTime * 4) * scale * 0.22 : 0;
    if(!marker && w>9 && distance<300)
      Winter.contact(ctx,point.x+w*.08,point.y,w*.65,Math.max(1.6,w*.085),.28);
    if(object.type==='pine'&&!object.flip){
      const alpha=ctx.globalAlpha;
      if(distance>80)ctx.globalAlpha=clamp(1-(distance-80)/380,.32,1);
      ctx.drawImage(courseSprite(image,w,h),point.x-w/2,point.y-h,w,h);
      ctx.globalAlpha=alpha;
      return;
    }
    ctx.save();
    if(object.type==='pine'&&distance>80){
      ctx.globalAlpha=clamp(1-(distance-80)/380,.32,1);
    }
    if (object.type === 'lantern' && object.darkAt <= run.z) ctx.filter = 'brightness(0.30) saturate(0.55)';
    if (marker) {
      ctx.shadowColor = '#ffd36a';
      ctx.shadowBlur = scale * 2.4;
    }
    ctx.translate(point.x, point.y);
    if (object.flip) ctx.scale(-1, 1);
    if (relayHut) ctx.globalAlpha = clamp((3200 - distance) / 960, 0, 1);
    ctx.drawImage(courseSprite(image,w,h), -w / 2, -h - bob, w, h);
    if (relayHut) drawLamp(w * 0.15, -h * 0.41, Math.max(w * 0.26, 3), '245,182,94', 0.64);
    if (hangar) {
      drawHangarDoors(image, w, h, distance);
      const glow = reducedMotion.matches ? .55 : .55 + Math.sin(paintTime * 2.8) * .16;
      for (const side of [-1, 1]) {
        const lampX = side * w * .28;
        const lampY = -h * .42;
        const radius = Math.max(1, w * .11);
        const halo = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, radius);
        halo.addColorStop(0, `rgba(255,217,149,${glow})`);
        halo.addColorStop(1, 'rgba(255,217,149,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(lampX - radius, lampY - radius, radius * 2, radius * 2);
      }
    }
    ctx.restore();
    if (heading && distance >= (object.type === 'post' ? -12 : 18) && distance < messageReach) {
      const caption = object.label ? `${object.direction < 0 ? '← ' : ''}${object.label}${object.direction > 0 ? ' →' : ''}`
        : marker ? (object.type === 'post' ? `Relay message ${object.id + 1}` : 'Dispatch pouch') : run.level.destination;
      ctx.save();
      const beacon = object.type === 'post' || object.objective;
      const fontSize = beacon ? 14 : 12;
      ctx.font = `800 ${fontSize}px system-ui`;
      ctx.textAlign = 'center';
      const padding = 8;
      const half = ctx.measureText(caption).width / 2 + padding;
      const labelX = clamp(point.x, half + 6, width - half - 6);
      const labelY = point.y - h - 10;
      ctx.fillStyle = beacon ? '#f8c665' : '#142b40e8';
      ctx.fillRect(labelX - half, labelY - fontSize - 4, half * 2, fontSize + 9);
      ctx.fillStyle = beacon ? '#1c2634' : '#ffe4ab';
      ctx.fillText(caption, labelX, labelY);
      ctx.restore();
    }
    return { x: point.x, y: point.y, w, h };
  }

  function drawAirRaid(attack, view, throughBlizzard = false) {
    const progress = clamp((run.elapsed - attack.startedAt) / bombFlight(run.index), 0, 1);
    const planeWidth = width * 0.32;
    const span = width + planeWidth;
    const along = -planeWidth * 0.5 + progress * span;
    const x = attack.side < 0 ? along : width - along;
    const y = horizon * 0.62;
    const plane = art.bomber;
    if (plane && progress < 1) {
      const planeHeight = planeWidth * plane.height / plane.width;
      ctx.save();
      // Add back a little silhouette contrast after the Level 2 whiteout.
      if (throughBlizzard) ctx.globalAlpha = .063;
      ctx.translate(x, y);
      if (attack.side > 0) ctx.scale(-1, 1);
      ctx.drawImage(plane, -planeWidth / 2, -planeHeight / 2, planeWidth, planeHeight);
      ctx.restore();
    }
    const release = BOMB_RELEASE;
    if (!throughBlizzard && progress > release && art.bomb) {
      const drop = clamp((progress - release) / (1 - release), 0, 1);
      const releaseAlong = -planeWidth * 0.5 + release * span;
      const origin = attack.side < 0 ? releaseAlong : width - releaseAlong;
      const impact = project(attack.x, Math.max(0, attack.z - run.z), view);
      const size = 10 + drop * 19;
      const dropX = origin + (impact.x - origin) * drop;
      const dropY = y + (impact.y - y) * drop ** 1.6;
      ctx.drawImage(art.bomb, dropX - size / 2, dropY - size * 1.5, size, size * 1.5);
    }
  }

  function drawRifleZone(attack, view) {
    const near = Math.max(0, attack.z - run.z);
    const far = Math.max(near, attack.z + GUN_SHOT_SPACING - run.z);
    const left = attack.bandLeft ?? attack.x - RIFLE_SWEEP;
    const right = attack.bandRight ?? attack.x + RIFLE_SWEEP;
    const corners = [project(left, far, view), project(right, far, view), project(right, near, view), project(left, near, view)];
    ctx.save();
    ctx.fillStyle = 'rgba(255, 214, 140, 0.06)';
    ctx.strokeStyle = 'rgba(255, 226, 170, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    corners.slice(1).forEach(point => ctx.lineTo(point.x, point.y));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawGunner(attack, view, age) {
    const pulse = age === undefined ? null : age % GUNNER_PULSE;
    const distance = attack.z - run.z;
    const moving = !reducedMotion.matches;
    const pose = pulse !== null && moving
      ? pulse < .07 ? 'gunner-fire' : pulse < .17 ? 'gunner-reset' : 'gunner-raise'
      : distance < WARNING_DISTANCE * 1.25 ? 'gunner-raise' : 'gunner-ready';
    const painted = Boolean(art[pose]);
    const geometry = drawObject({ type: 'rifleman', art: painted ? pose : 'rifleman',
      x: attack.shooterX, z: attack.z, flip: attack.side > 0 }, view, 18);
    if (!geometry || !painted) return null;
    return {
      x: geometry.x - attack.side * geometry.w * .43,
      y: geometry.y - geometry.h * (pose === 'gunner-fire' ? .82 : .80)
    };
  }

  function flyoverVisible(bomb) {
    return bomb.kind === 'bomb' && bomb.startedAt && run.elapsed - bomb.startedAt <= bombFlight(run.index);
  }

  function drawAttack(view) {
    if (state === 'run' || state === 'paused') {
      const firing = run.attack && run.attack.kind !== 'bomb' ? run.attack : null;
      for (const gun of run.course.attacks) {
        if (gun.kind !== 'gun') continue;
        const distance = gun.z - run.z;
        if (distance < -18 || distance > GUNNER_SIGHT) continue;
        if (firing && firing.z === gun.z && firing.side === gun.side) continue;
        drawGunner(gun, view);
      }
    }
    const attack = run.attack;
    if (attack && attack.kind !== 'bomb') {
      const distance = attack.z - run.z;
      drawRifleZone(attack, view);
      const impactDistance = Math.max(0, (attack.impactZ ?? attack.z) - run.z);
      const target = project(attack.x, impactDistance, view);
      const radius = target.scale * 1.25;
      ctx.save();
      ctx.fillStyle = 'rgba(244, 96, 32, 0.62)';
      ctx.strokeStyle = '#ffe19a';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, radius, Math.max(4, radius * 0.28), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      const age = run.elapsed - attack.startedAt;
      let muzzle = drawGunner(attack, view, age);
      if (!muzzle) {
        const point = project(attack.shooterX, distance, view);
        muzzle = {
          x: clamp(point.x, 18, width - 18) - attack.side * point.scale * .53 * GUNNER_SCALE,
          y: point.y - point.scale * 1.9 * GUNNER_SCALE
        };
      }
      const cadence = GUNNER_PULSE;
      const roundsFired = Math.floor(age / cadence);
      for (let round = Math.max(0, roundsFired - 1); round <= roundsFired; round++) {
        const sinceShot = age - round * cadence;
        const progress = sinceShot / 0.34;
        if (progress >= 1) continue;
        const landing = impactDistance;
        const hit = project(attack.x, landing, view);
        const point = t => [muzzle.x + (hit.x - muzzle.x) * t, muzzle.y + (hit.y - muzzle.y) * t];
        if (sinceShot < 0.07) {
          ctx.fillStyle = '#ffe4a2';
          ctx.beginPath();
          ctx.arc(muzzle.x, muzzle.y, Math.max(2, 7 * (1 - sinceShot / 0.07)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(...point(Math.max(0, progress - 0.30)));
        ctx.lineTo(...point(progress));
        ctx.strokeStyle = '#f69939';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#fff1aa';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    for (const bomb of run.course.attacks) {
      if (!flyoverVisible(bomb)) continue;
      if (!bomb.resolved && bomb.z >= run.z - 8) {
        const distance = bomb.z - run.z;
        const target = project(bomb.x, Math.max(0, distance), view);
        const radius = target.scale * BOMB_RADIUS;
        ctx.save();
        ctx.fillStyle = '#f6504655';
        ctx.strokeStyle = '#ff9e83';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(target.x, target.y, radius, Math.max(4, radius * 0.28), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      drawAirRaid(bomb, view);
    }
    const blast = run.lastBlast;
    if (!blast || blast.expires <= run.elapsed || !art.blast) return;
    const point = project(blast.x, Math.max(-25, blast.z - run.z), view);
    const age=Math.max(0,.65-(blast.expires-run.elapsed));
    const h=Math.min(height*.27,point.scale*7);
    if(art.pine && !reducedMotion.matches){
      ctx.save();ctx.translate(point.x+(blast.x<run.x?-1:1)*h*.54,point.y);
      ctx.rotate((blast.x<run.x?-1:1)*Math.min(1.5,age*3.2));ctx.globalAlpha=Math.min(1,(.65-age)*5);
      ctx.drawImage(art.pine,-h*.34,-h,h*.68,h);ctx.restore();
      Front.fragments(ctx,point.x,point.y-h*.34,h,age,true);
    }
    Front.light(ctx,point.x,point.y,h*3,.65-age);
    const fraction = clamp((blast.expires - run.elapsed) / 0.65, 0, 1);
    const size = point.scale * (4.4 + (1 - fraction) * 2);
    ctx.save();
    ctx.globalAlpha = fraction;
    ctx.drawImage(art.blast, point.x - size / 2, point.y - size * 0.84, size, size);
    if (art.weatherEffects && !reducedMotion.matches) {
      const cell = art.weatherEffects.width / 2;
      const plume = size * (1.3 + (1 - fraction) * .65);
      ctx.globalAlpha = Math.sin((1 - fraction) * Math.PI) * .84;
      ctx.drawImage(art.weatherEffects, cell, cell, cell, cell,
        point.x - plume / 2, point.y - plume * .67, plume, plume);
    }
    ctx.restore();
  }

  // The trail samples world coordinates. Steering the camera cannot drag
  // earlier ski cuts across the snow.
  const cuts=[];
  let trailRun;
  function skiWake(view,point,size,turn,fall){
    const last=cuts.at(-1);
    if(trailRun!==run || (last && (last.z>run.z || last.z<run.z-12))){
      cuts.length=0;
      trailRun=run;
    }
    // The painted carve poses shift both boots sideways relative to the torso.
    const offset=brakeBlend>=.15?0:Math.sign(lean)*size*.38*turn;
    if(!cuts.length || run.z-cuts.at(-1).z>.55)
      cuts.push({x:run.x+offset/focal,z:run.z,broken:!!fall});
    while(cuts.length>42 || cuts[0].z<run.z-22) cuts.shift();
    ctx.save();
    const line=cuts.map(s=>({...project(s.x,s.z-run.z,view),broken:s.broken}));
    for(const side of [-1,1]){
      ctx.beginPath();
      let pen=false;
      for(const p of line){
        if(p.broken){pen=false;continue;}
        const x=p.x+side*size*.065*p.scale/focal;
        if(pen)ctx.lineTo(x,p.y);else ctx.moveTo(x,p.y);
        pen=true;
      }
      ctx.lineWidth=Math.max(2,size*.039);ctx.strokeStyle='#deefff66';ctx.stroke();
      ctx.lineWidth=Math.max(1,size*.019);ctx.strokeStyle='#27406567';ctx.stroke();
    }
    if(!fall && !reducedMotion.matches && run.speed>3 && (turn>.14 || run.braking)){
      const force=run.braking?1:turn;
      for(let i=0;i<24;i++){
        const age=(run.elapsed*2.7+i*.618)%1;
        const side=run.braking?(i%2?1:-1):-Math.sign(lean);
        const x=point.x+offset+side*size*(.08+age*force*(.26+i%6*.067));
        const y=point.y+size*(age*.26-force*age*(1-age)*(1+i%5*.27));
        ctx.fillStyle='rgba(227,241,255,'+(.8*(1-age))+')';
        ctx.beginPath();ctx.arc(x,y,Math.max(.8,size*.014)*(1-age*.65),0,7);ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSkier(view) {
    const fallProgress = (run.elapsed - run.lastCrash) / FALL_SECONDS;
    const fall = fallProgress < 1 ? fallPoses.find(pose => fallProgress < pose.until) : null;
    const point = project(run.x, 0, view);
    const size = skierSize();
    const lowMotion = reducedMotion.matches;

    skierPaint.setTransform(1, 0, 0, 1, 0, 0);
    skierPaint.clearRect(0, 0, skierLayer.width, skierLayer.height);
    skierPaint.translate(skierLayer.width / 2, skierLayer.height / 2);
    skierPaint.globalCompositeOperation = 'source-over';
    function pose(name, heightScale = 1, anchor = 0.5, mirror = false) {
      const image = art[name];
      if (!image) return;
      const h = size * heightScale;
      const w = h * image.width / image.height;
      skierPaint.save();
      if (mirror) skierPaint.scale(-1, 1);
      skierPaint.drawImage(image, -w * anchor, -h, w, h);
      skierPaint.restore();
    }

    const stroke = (1 - Math.cos(motionPhase * Math.PI * 2)) / 2;
    const bob = fall || lowMotion || run.braking ? 0 : (stroke - 0.5) * 3;
    const turn = clamp((Math.abs(lean) - 1.5) / 17, 0, 1);
    Winter.contact(ctx,point.x,point.y-3,size*.28,size*.068,.61);
    skiWake(view,point,size,turn,fall);
    if(!lowMotion&&!fall&&(turn>.12||run.braking)){
      const side=lean<0?1:-1;
      Front.air(ctx,2,point.x+side*size*.23,point.y-3,size*.94,size*.38,run.braking?.74:turn*.68);
    }
    const mirror = lean < 0;
    if (fall) {
      const frame = fall.fallback && (lowMotion || !art[fall.name]) ? fall.fallback : fall.name;
      pose(frame, fall.height);
    } else if (brakeBlend >= 0.35) {
      pose('ski-brake');
    } else if (!lowMotion && brakeBlend >= .15 && art['ski-brake-entry']) {
      pose('ski-brake-entry', .98);
    } else if (turn >= 0.35) {
      if (!lowMotion) skierPaint.rotate(lean * 0.005);
      pose(turn > 0.72 && art['ski-turn'] ? 'ski-turn' : 'ski-carve', 0.96, 0.42, mirror);
    } else if (!lowMotion && turn >= .16 && art['ski-carve-entry']) {
      pose('ski-carve-entry', .98, .39, mirror);
    } else if (lowMotion) {
      pose('ski-glide');
    } else {
      const step = Math.floor(motionPhase * 4) % 4;
      const push = step === 0 || step === 2;
      pose(push ? 'ski-plant' : 'ski-glide', push ? 0.98 : 1, 0.5, step === 2);
    }
    if(fall){
      ctx.save();
      const impact=Math.sin(Math.min(1,fallProgress*1.5)*Math.PI);
      const dir=lean<0?-1:1;
      if(!lowMotion){
        ctx.translate(point.x,point.y);
        ctx.translate(dir*impact*size*.17,-impact*size*.19);
        ctx.rotate(dir*impact*.68);
        ctx.translate(-point.x,-point.y);
      }
      Aftermath.spray(ctx,point.x,point.y-size*.58,dir,fallProgress*FALL_SECONDS,size/140);
      if(!lowMotion)Aftermath.prop(ctx,2,point.x-dir*fallProgress*size*.6,point.y-impact*size*.81,size*.21,fallProgress*8);
    }
    ctx.drawImage(skierLayer, point.x - skierLayer.width / 2, point.y + bob - skierLayer.height / 2);
    if(fall)ctx.restore();
    else Front.coat(ctx,point.x,point.y+bob,size,run.elapsed,2,1,true);
    if(run.damage>=run.fallLimit-1){
      for(let i=0;i<8;i++){
        const p=(i+(lowMotion?0:run.elapsed*5)%1)/8;
        Aftermath.stain(ctx,point.x+(i%2?1:-1)*size*.09-lean*p,point.y+p*size*.66,size*.048,p);
      }
    }
  }

  function drawSnowfall() {
    const still = reducedMotion.matches;
    const time = still ? 0 : paintTime;
    ctx.save();
    ctx.fillStyle = '#f4fbff';
    for (const flake of flakes) {
      const y = ((flake.y + time * flake.speed) % 1) * height;
      const x = ((flake.x + time * flake.speed * 0.57) % 1) * width;
      ctx.globalAlpha = 0.29 + flake.size * 0.17;
      ctx.beginPath();
      ctx.ellipse(x, y, flake.size * 0.67, flake.size * (still ? 0.8 : 1.23), -0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRelayBlizzard(view) {
    const entry = project(0, 395, view).y;
    const edge = entry + (skiLine - entry) * .05;
    const time = reducedMotion.matches ? 0 : paintTime;
    const whiteout = ctx.createLinearGradient(0, 0, 0, edge);
    whiteout.addColorStop(0, '#a2b6caad');
    whiteout.addColorStop(.70, '#b9cbdbe8');
    whiteout.addColorStop(entry / edge, '#ccdbe6f2');
    whiteout.addColorStop(1, '#c3d5e500');
    ctx.save();
    ctx.fillStyle = whiteout;
    ctx.fillRect(0, 0, width, edge);
    const plume = art.weatherEffects;
    if (plume) {
      const cell = plume.width / 2;
      for (let i = 0; i < 5; i++) {
        const x = ((i * .34 + time * (.08 + i * .013)) % 1.8 - .48) * width;
        const y = edge * (.04 + (i % 3) * .15);
        ctx.globalAlpha = .25 + i % 3 * .06;
        ctx.drawImage(plume, cell + 2, cell + 2, cell - 4, cell - 4, x, y, width * .68, edge * .5);
      }
    }
    ctx.strokeStyle = '#f3fbff';
    ctx.lineCap = 'round';
    for (const gust of gusts) {
      const x = ((gust.x + time * gust.speed) % 1) * width;
      const y = ((gust.y + time * gust.speed * .13) % 1) * edge;
      ctx.globalAlpha = .54 * clamp((edge - y) / (edge - entry), 0, 1);
      ctx.lineWidth = .65 + gust.length * .09;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + gust.length, y + gust.length * .23);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCrossings(view){
    for(const h of run.hazards){
      const gap=h.z-run.z;
      if(gap>240||gap< -12)continue;
      const p=project(h.x,gap,view), s=p.scale;
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(h.side*s,s);
      if(h.bridge){
        const water=ctx.createLinearGradient(0,-.6,0,1.3);
      water.addColorStop(0,'#0a1c2a');water.addColorStop(.7,'#295473');water.addColorStop(1,'#94bfd4');
      ctx.fillStyle=water;ctx.fillRect(-6,-.6,12,1.9);
      ctx.fillStyle='#daefffa8';
      for(let i=0;i<20;i++)ctx.fillRect((i*2.7-gap*.016+12)%11-5.5,.15+i%5*.22,.48,.05);
        for(let k=-6;k<6;k++){
          const drop=k>=0?Math.max(0,1-gap/100-k*.06):0;
          ctx.save();ctx.translate(k+.5,drop*drop*3);
          ctx.rotate(drop*1.5);
          if(Winter.prop(ctx,'plank',-.51,-.65,1.02,2.04)){ctx.restore();continue;}
          ctx.fillStyle=k%2?'#966341':'#744c32';
          ctx.fillRect(-.48,-.62,.96,1.92);
        ctx.fillStyle='#341e16';
        ctx.fillRect(-.48,1.07,.96,.24);
        for(let j=0;j<7;j++){
          ctx.fillStyle=j%2?'#ffd28755':'#40281955';
          ctx.fillRect(-.42+j*.13,-.37,.045,1.16+.25*Math.sin(k+j));
        }
        ctx.fillStyle='#201a14';ctx.fillRect(-.08,.82,.16,.15);
          ctx.fillStyle='#e1f4ff';ctx.fillRect(-.48,-.63,.96,.23);
          ctx.restore();
        }
      }else if(art.pine){
        ctx.translate(6,0);ctx.rotate(-1.52*clamp(1-gap/150,0,1));
        ctx.drawImage(art.pine,-1.5,-6,3,6);
      }
      ctx.restore();
    }
  }
  function drawRush(){
    if(reducedMotion.matches)return;
    ctx.save();
    const rush=clamp(run.speed/65,0,1);
    ctx.strokeStyle='rgba(225,247,255,'+rush*.44+')';
    for(let i=0;i<32;i++){
      const phase=(paintTime*1.5+i*.377)%1, side=i%2?1:-1;
      const x=width/2+side*width*(.31+phase*.22),y=horizon+height*((i*.31)% .52)*phase;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+side*14*rush,y+(y-horizon)*.1);ctx.stroke();
    }
    for(const side of [-1,1]){
      ctx.globalAlpha=rush*.76;
      Winter.effect(ctx,3,Math.floor(paintTime*12+side+4)%4,width/2+side*21-lean*.23,skiLine+26,48+rush*26,side<0);
    }
    for(let i=0;i<48;i++){
      const t=(paintTime*1.8+i*.61803)%1;
      ctx.globalAlpha=(1-t)*rush*.6;
      ctx.fillStyle='#eaf9ff';
      ctx.beginPath();ctx.arc(width/2+(i%2?1:-1)*(9+t*(19+27*Math.sin(i*13)))-lean*t,skiLine+t*57+Math.sin(i)*6,1+t*2,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  function drawAvalanche(){
    if(!run.chase)return;
    const front=height*.76+run.chase.gap*height*.0013;
    for(let i=0;i<16;i++){
      const radius=width*.23,x=width*i/15,y=front+radius*.48+Math.sin(i*7+(reducedMotion.matches?0:paintTime*6))*12;
      const cloud=ctx.createRadialGradient(x,y,1,x,y,radius);
      cloud.addColorStop(0,'#f9ffff');cloud.addColorStop(.52,'#d3e5efdf');cloud.addColorStop(1,'#dfedfa00');
      ctx.fillStyle=cloud;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
  }
  function draw() {
    const view = viewPosition();
    drawBackdrop(view);
    drawGround(view);
    Front.aurora(ctx,width,horizon*.62,run.elapsed,run.index===2?.67:.52);
    Front.drift(ctx,0,width,horizon-3,height*.14,run.elapsed,view*1.3,.46);
    Front.radio(1,run.elapsed);
    if (run.index === 0) drawTimberline(view);
    else if (run.index === 1) {
      drawRelayStations(view);
      drawPostApproach(view);
    } else {
      drawRunway(view);
      drawAirfield(view);
    }
    const objects = run.course.objects;
    // Authored scenery is sorted from far to near. Draw the foreground last.
    let foreground=0;
    while(foreground<objects.length && objects[foreground].z>=run.z){
      const object=objects[foreground++];
      if(object.z-run.z<=Math.max(580,GUNNER_SIGHT)||object.type==='hangar'||object.type==='cabin')drawObject(object,view);
    }
    for(let i=Math.ceil(run.z/135);i*135-run.z<380;i++){
      const side=i%2?1:-1,z=i*135,edge=treeLine(run.index,z);
      const pt=project((side<0?edge.left:edge.right)-side*1.4,z-run.z,view);
      const w=Math.min(width*.49,pt.scale*14);
      if(pt.x < -w || pt.x > width+w)continue;
      if(i%3===1){
        Front.prop(ctx,1,pt.x,pt.y,w);Front.fire(ctx,pt.x,pt.y-w*.28,w*.52,run.elapsed);
      }else{
        Aftermath.stain(ctx,pt.x,pt.y,w*.44);
        Aftermath.prop(ctx,1,pt.x,pt.y,w*.62);
        Aftermath.prop(ctx,6,pt.x+w*.34,pt.y,w*.34,.34);
        Aftermath.prop(ctx,3,pt.x-side*w*.36,pt.y+w*.04,w*.47,side*1.19);
        Aftermath.prop(ctx,2,pt.x+side*w*.21,pt.y+w*.11,w*.15,.31);
      }
    }
    drawCrossings(view);
    drawAttack(view);
    drawRush();
    drawSkier(view);
    drawAvalanche();
    for(let i=foreground;i<objects.length && objects[i].z>=run.z-18;i++)drawObject(objects[i],view);
    if (run.index === 1) {
      drawRelayBlizzard(view);
      for (const bomb of run.course.attacks) {
        if (flyoverVisible(bomb)) drawAirRaid(bomb, view, true);
      }
    }
    Front.ash(ctx,width,height,run.elapsed,.5);
    drawSnowfall();
  }

  let livesShown = '';
  function paintLives(left) {
    const total = run.fallLimit;
    const key = left + '/' + total;
    const lives = el('lives');
    if (key === livesShown) return;
    livesShown = key;
    Aftermath.badge(lives,1-left/total);
    lives.replaceChildren();
    for (let i = 0; i < total; i++) {
      const mark = document.createElement('span');
      mark.textContent = '♥';
      if (i >= left) mark.className = 'spent';
      lives.append(mark);
    }
    lives.setAttribute('aria-label', `${left} of ${total} lives`);
  }

  function updateMissedWarning() {
    const warning = el('missed-warning');
    const missed = state === 'run' && run.pendingReturn?.marker;
    if (missed) {
      const message = missed.type === 'post' ? 'FAILED TO STOP FOR THE RELAY · 1 LIFE' : 'DISPATCH MISSED · 1 LIFE';
      if (warning.textContent !== message) warning.textContent = message;
    }
    warning.hidden = !missed;
    el('relay-confirmed').hidden = state !== 'run' || !relayReply || run.elapsed - relayReply.time >= 3;
  }

  function updateHud() {
    updateMissedWarning();
    const progress = Math.floor(Math.min(run.z / run.course.length, 1) * 100);
    const falls = Math.max(0, run.fallLimit - run.damage);
    const status = run.level.objective ? `${run.level.objective} ${run.collected.size}/${run.course.markers.length}` : 'Deliver the warning';
    if (el('run-status').textContent !== status) el('run-status').textContent = status;
    paintLives(falls);
    const retries = 'Retries ' + run.retriesLeft;
    if (el('retries').textContent !== retries) el('retries').textContent = retries;
    if (el('progress').value !== progress) el('progress').value = progress;
    const marker = run.course.markers.find(item => !run.collected.has(item.id));
    let hint = '';
    const fork = marker && run.level.forks.find(item => marker.z > item.start && marker.z < item.end);
    const sign = fork && run.course.objects.find(item => item.type === 'sign' && item.objective && item.z >= fork.start && item.z < fork.end);
    if (run.relayHold > 0) {
      hint = `Hold Brake · ${(1 - run.relayHold).toFixed(1)}s to handoff`;
    } else if (sign && run.z >= sign.z - 420 && run.z <= sign.z + 40) {
      hint = sign.direction < 0 ? '← Take the left fork at the sign' : 'Take the right fork at the sign →';
    } else if (marker && marker.z - run.z < 560) {
      const direction = marker.x - run.x;
      const arrow = Math.abs(direction) < 1.8 ? '↑' : direction < 0 ? '←' : '→';
      hint = marker.type === 'post' && run.z <= marker.z + POST_APPROACH ? `${arrow} Stop in the yellow box for 1 second`
        : marker.z < run.z ? 'Back before the split' : `${arrow} Dispatch pouch ahead`;
    } else if (run.speed < 1 && !run.braking) hint = 'Hold an arrow to steer';
    else if (run.index === 2 && progress > 25 && progress < 95) {
      hint = 'Follow the trail lanterns';
    }
    const bombing = run.course.attacks.some(attack => attack.kind === 'bomb' && attack.startedAt && !attack.resolved);
    if ((run.attack || bombing) && run.relayHold === 0) {
      hint = bombing ? 'Bomber overhead. Leave the marked area.'
        : run.attack.locked ? 'The aim is fixed. Ski past the marked lane.'
          : 'Gunfire ahead. Steer clear of the marked lane.';
    }
    const hintElement = el('route-hint');
    hintElement.classList.toggle('danger', Boolean(run.attack) || bombing);
    if (hintElement.textContent !== hint) hintElement.textContent = hint;
    const notice = run.elapsed < run.noticeUntil ? run.notice : '';
    if (el('notice').textContent !== notice) el('notice').textContent = notice;
  }

  let waitingForPortrait = false;
  function syncOrientation() {
    const blocked = window.TrentOrientation.blocked(false);
    if (blocked !== waitingForPortrait) clearInput();
    waitingForPortrait = blocked;
    el('rotate').hidden = !blocked || window.TrentOrientation.embedded;
  }
  window.TrentOrientation.subscribe(syncOrientation);
  syncOrientation();

  function tick(now) {
    if (resizePending) resize();
    const dt = window.Field?.tick(now, state==='run', state==='paused') ? 0 : lastFrame ? Math.min(0.065, (now - lastFrame) / 1000) : 0;
    lastFrame = now;
    paintTime += dt;
    if (state === 'run' && !waitingForPortrait && dt > 0) {
      const steering = Number(held('right')) - Number(held('left'));
      const previousTime = run.elapsed;
      const previousIntel = run.collected.size;
      const damage=run.crashes, post=run.checkpoint;
      step(run, dt, { brake: run.index === 1 && held('brake'), steer: steering });
      if(run.crashes>damage) window.Field?.hit('Crash');
      if(run.checkpoint>post)window.Field?.checkpoint('Trail checkpoint');
      if (run.index === 1 && run.collected.size > previousIntel) {
        const marker = run.course.markers[[...run.collected].at(-1)];
        relayReply = { time: run.elapsed, side: marker.x < center(run.index, marker.z) ? -1 : 1 };
      }
      if (window.TrentSfx) {
        if (run.index === 2 && Math.floor(run.elapsed / RUNWAY_WIND_INTERVAL) >
            Math.floor(previousTime / RUNWAY_WIND_INTERVAL)) {
          window.TrentSfx.play('foley-wind-b', .5);
        }
        if (run.collected.size > previousIntel) {
          window.TrentSfx.play(run.index === 1 ? 'foley-cloth-a' : 'paper');
        }
        for (const attack of run.course.attacks) {
          if (attack.kind !== 'bomb' || !attack.startedAt) continue;
          if (attack.startedAt > previousTime && !attack.resolved) window.TrentSfx.play('plane');
          const release = attack.startedAt + bombFlight(run.index) * BOMB_RELEASE;
          if (!attack.resolved && previousTime < release && run.elapsed >= release) {
            window.TrentSfx.play('whistle');
          }
        }
      }
      lean += (run.lateralVelocity - lean) * (1 - Math.exp(-dt * 7));
      brakeBlend += (Number(run.braking) - brakeBlend) * (1 - Math.exp(-dt * 8));
      motionPhase = (motionPhase + dt * (0.85 + run.speed / 85)) % 1;
      cameraX = run.x;
      updateHud();
      if (run.failed) gameOver();
      else if (run.finished) finish();
    }
    if (width && height && !waitingForPortrait) draw();
    requestAnimationFrame(tick);
  }

  if (embedded) {
    el('levels').hidden = true;
    el('choose').hidden = true;
    el('restart-sequence').hidden = false;
    el('next').hidden = true;
    el('replay').hidden = true;
    el('menu-back').hidden = true;
  }
  choose(stage < 0 ? 0 : stage);
  const sources = Object.fromEntries([...scenery, ...surfaces, 'ski-brake', 'ski-brake-entry', 'ski-carve-entry', ...skiPoses, 'gunner-ready', 'gunner-raise', 'gunner-fire', 'gunner-reset', 'stump-alt', 'log-alt', ...fallPoses.map(pose => pose.name), ...Object.keys(bounds)]
    .map(name => [name, `art/${name}.webp`]));
  Object.assign(sources, {
    rifleman: '../listening-wire/art/guard-rifleman.webp',
    bomber: 'art/bomber-side.webp',
    sleigh: '../chimney-road/art/sleigh.webp',
    bomb: '../chimney-road/art/painted-bomb.webp',
    blast: '../frosted-skies/art/painted-missile-explosion.webp',
    weatherEffects: '../prologue/art/painted-weather-effects.webp',
    heart: '../chapter-2/art/painted-heart.webp'
  });
  el('start').disabled = true;
  Promise.all(Object.entries(sources).map(([name, source]) => {
    const image = new Image();
    image.src = source;
    return image.decode().then(() => { art[name] = image; });
  })).then(() => {
    buildBlackoutLayers(art.airstrip);
    for (const [index,surface] of surfaces.entries()) {
      // Embedded levels never switch courses without loading a new frame.
      if(embedded && index!==selected)continue;
      const image = art[surface];
      const tile = document.createElement('canvas');
      tile.width = image.width;
      tile.height = image.height * 3;
      const layer = tile.getContext('2d');
      layer.drawImage(image, 0, 0);
      layer.drawImage(image, 0, 2 * image.height);
      layer.translate(0, 2 * image.height);
      layer.scale(1, -1);
      layer.drawImage(image, 0, 0);
      groundTiles[index]=tile;
    }
    el('start').disabled = false;
  }).catch(() => {
    el('briefing').textContent = 'The painted course could not load. Reload to try again.';
  });
  requestAnimationFrame(tick);
})();
