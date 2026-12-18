'use strict';

(function () {
  const runId = new URLSearchParams(location.search).get('runId');
  try {
    if (!runId || window.parent === window || !window.parent.TrentCampaign?.canOpenRescueJunction(window, runId)) return;
  } catch (error) {
    return;
  }

  const { createYard, stages, width, height, switchRails, pointOn, carSpacing } = window.RescueYard;
  const byId = id => document.getElementById(id);
  const canvas = byId('map');
  const ctx = canvas.getContext('2d');
  const status = byId('status');
  const objective = byId('objective');
  const nearby = byId('nearby');
  const use = byId('interact');
  const startSheet = byId('start-sheet');
  const pauseSheet = byId('pause-sheet');
  const resultSheet = byId('result-sheet');
  const keys = new Set();
  const pointers = new Map();
  let level = 0;
  let yard = createYard();
  let mode = 'briefing';
  let last = 0;
  let animationId = 0;
  let elapsed = 0;
  let walking = false;
  let throwUntil = 0;

  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function label(text, x, y, color = '#fff1ca') {
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    const half = Math.ceil(ctx.measureText(text).width / 2);
    rect('#0e1929', x - half - 4, y - 11, half * 2 + 8, 15);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function sound(name) {
    window.TrentSfx?.play(name);
  }

  function drawTrack(points, color, size) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }

  function drawYard() {
    const { rails, platforms, controls, station } = yard.layout;
    const sky = ['#182941', '#25304b', '#192c39'][level];
    rect(sky, 0, -50, width, height + 50);
    rect('#b9d2db', 555, 30, 24, 24);
    rect(sky, 552, 27, 14, 20);
    for (let i = 0; i < 54; i++) {
      const x = (i * 89 + Math.floor(elapsed * (4 + i % 4))) % width;
      const y = (i * 47 + Math.floor(elapsed * (8 + i % 5))) % height;
      rect(i % 5 ? '#7d95a7' : '#bfced7', x, y, i % 5 ? 1 : 2, 1);
    }
    for (let x = 0; x < width; x += 29) {
      const top = 115 + x * 13 % 39;
      rect('#233951', x + 10, top, 8, 61);
      rect('#233951', x + 6, top + 8, 16, 43);
      rect('#233951', x + 2, top + 16, 24, 37);
    }
    rect('#627d98', 0, 166, width, 98);
    rect('#495f77', 0, 213, width, 51);
    for (let x = 0; x < width; x += 19) {
      rect('#92aabc', x, 174 + x * 19 % 83, 8, 2);
    }
    for (const points of rails) drawTrack(points, '#1d2c3d', 11);
    ctx.setLineDash([2, 5]);
    for (const points of rails) drawTrack(points, '#9e8880', 9);
    ctx.setLineDash([]);
    for (const points of rails) drawTrack(points, '#c5cbd2', 4);
    for (const key of Object.keys(controls)) {
      const selectedRail = switchRails[key]?.[yard.state[key]];
      if (selectedRail) drawTrack(selectedRail, '#ffca75', 4);
    }

    for (const { left, right, y } of platforms) {
      const span = right - left;
      const deck = y === platforms[0].y;
      for (let x = left + 3; x < right - 3; x += deck ? 49 : span - 10) {
        rect('#26394b', x, y + 4, 4, deck ? 13 : 21);
        rect('#425773', x + 4, y + 5, 2, deck ? 12 : 20);
      }
      if (y === 129 && left < 530) {
        rect('#694e48', left + 1, y + 4, span - 2, 21);
        rect('#9b7360', left + 5, y + 8, span - 10, 3);
        rect('#9b7360', left + 5, y + 17, span - 10, 3);
      }
      rect('#a9bfce', left, y, span, 3);
      rect('#425773', left, y + 3, span, 5);
    }

    rect('#483e4b', 552, 151, 61, 18);
    rect('#bb9a79', 550, 147, 66, 4);
    rect('#5e4650', 594, 123, 24, 22);
    rect('#d1dce1', 592, 120, 28, 4);
    rect('#ffce7e', 603, 127, 9, 10);
    if (level === 0) drawPerson(570, 147, '#599963', '#cf5c50', 0, 0, 1);
    if (level === 2) {
      for (let x = 540; x < 600; x += 14) {
        rect('#6f818b', x, 180, 3, 22);
        rect('#283f4c', x + 3, 180, 2, 22);
      }
    }
    label(station, level === 2 ? 591 : 570, 111);
    label('SPUR', 600, 206, '#cbdce7');
    label('SHED', 601, 230, '#cbdce7');
  }

  function drawControl(key) {
    const { x, y, positions, label: name, labelY = y - 36 } = yard.layout.controls[key];
    const close = yard.nearby() === key;
    if (!positions) {
      const green = yard.signalGreen(key);
      rect('#284157', x - 4, y - 24, 8, 24);
      rect('#0e1929', x - 8, y - 30, 16, 16);
      rect(green ? '#98ef9c' : '#f57a72', x - 4, y - 26, 8, 8);
      label(name.toUpperCase(), x, labelY, close ? '#ffcc79' : undefined);
      return;
    }
    const setting = yard.state[key];
    const right = setting === positions[1];
    const locked = yard.locked(key);
    rect('#283847', x - 10, y - 5, 20, 5);
    rect('#c8d2d5', x - 2, y - 13, 4, 10);
    rect('#c8d2d5', x + (right ? 0 : -7), y - 17, 7, 5);
    rect(locked ? '#e57870' : '#ffca75', x + (right ? 5 : -10), y - 21, 5, 6);
    const labelX = key === 'exit' && canvas.clientWidth < 650 ? x - 48 : x;
    label(name.toUpperCase() + ' · ' + setting.toUpperCase(), labelX, labelY,
      locked ? '#f4a299' : close ? '#ffcc79' : undefined);
  }

  function drawPerson(x, y, coat, hat, step, reach, facing) {
    rect('#202331', x - 5, y - 8, 4, 8 - step);
    rect('#202331', x + 1, y - 8, 4, 8 + step);
    rect(coat, x - 6, y - 19, 12, 12);
    rect('#f1ba92', x - 4, y - 26, 8, 8);
    rect(hat, x - 6, y - 29, 12, 5);
    rect(hat, x + (facing > 0 ? 4 : -8), y - 25, 4, 2);
    if (reach) rect('#f1ba92', x + (facing > 0 ? 4 : -13), y - 16, 9, 3);
  }

  function drawTrain(train) {
    if (train.motion === 'queued' || train.motion === 'departed') return;
    for (let car = train.cars; car >= 0; car--) {
      const distance = train.distance - car * carSpacing;
      if (distance < 0) continue;
      if (distance > train.track.length) continue;
      const p = pointOn(train.track, distance);
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(p.angle);
      rect('#172332', -13, -5, 26, 7);
      rect(train.color[0], -12, car ? -15 : -13, 24, car ? 11 : 9);
      rect(train.color[1], -11, -14, 20, 2);
      rect('#222934', -10, -1, 5, 4);
      rect('#222934', 5, -1, 5, 4);
      if (!car) {
        rect('#2b3b4c', 4, -19, 4, 7);
        rect('#e8bd80', 9, -11, 4, 3);
      }
      ctx.restore();
    }
  }

  function draw() {
    rect('#495f77', 0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(0, 38);
    ctx.scale(1, .88);
    drawYard();
    for (const train of Object.values(yard.state.trains)) drawTrain(train);
    Object.keys(yard.layout.controls).forEach(drawControl);
    const { x, y, grounded, facing } = yard.state.player;
    const step = walking && grounded ? Math.round(Math.sin(elapsed * 48) * 2) : 0;
    drawPerson(x, y, '#48768f', '#d7ad67', step, elapsed < throwUntil, facing);
    ctx.restore();
  }

  function write(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function render() {
    const key = yard.nearby();
    write(status, yard.state.message);
    write(objective, yard.objective());
    write(byId('level-number'), 'Level ' + (level + 1) + ' of ' + stages.length +
      ' · ' + yard.state.completed + ' / ' + yard.layout.plan.length + ' moves');
    const control = yard.layout.controls[key];
    write(nearby, control ? control.label + (control.positions ? ' lever' : '') + ' in reach' : '');
    use.dataset.ready = String(Boolean(key));
    draw();
  }

  function frame(now) {
    if (mode !== 'play') return;
    const dt = Math.max(0, Math.min(.033, (now - last) / 1000));
    last = now;
    elapsed += dt;
    const direction = Number(keys.has('right') || Array.from(pointers.values()).includes('right')) -
      Number(keys.has('left') || Array.from(pointers.values()).includes('left'));
    walking = direction !== 0;
    yard.tick(dt, direction);
    render();
    if (yard.state.won) {
      stop('result');
      const next = stages[level + 1];
      write(byId('result-title'), yard.layout.result);
      write(byId('result-copy'), next?.opening || yard.state.message);
      byId('next').hidden = !next;
      if (next) write(byId('next'), 'Next yard: ' + next.title);
      byId('done').hidden = Boolean(next);
      resultSheet.hidden = false;
      byId('result-title').focus();
      sound('bell');
    } else {
      animationId = requestAnimationFrame(frame);
    }
  }

  function play() {
    mode = 'play';
    last = performance.now();
    animationId = requestAnimationFrame(frame);
  }

  function stop(nextMode) {
    mode = nextMode;
    cancelAnimationFrame(animationId);
    keys.clear();
    pointers.clear();
  }

  function begin() {
    stop('briefing');
    yard = createYard(level);
    write(byId('yard-title'), yard.layout.title);
    elapsed = throwUntil = 0;
    walking = false;
    startSheet.hidden = pauseSheet.hidden = resultSheet.hidden = true;
    byId('yard-ui').hidden = false;
    window.parent.postMessage({ type: 'rescue-junction:ready', runId }, location.origin);
    render();
    play();
    canvas.focus();
  }

  function pause() {
    if (mode !== 'play') return;
    stop('pause');
    pauseSheet.hidden = false;
    byId('resume').focus();
  }

  function resume() {
    if (mode !== 'pause' || document.hidden || window.TrentOrientation.blocked(true)) return;
    pauseSheet.hidden = true;
    play();
    canvas.focus();
  }

  function interact() {
    if (mode !== 'play') return;
    const action = yard.interact();
    if (action) {
      const target = yard.layout.controls[yard.nearby()];
      yard.state.player.facing = target.x < yard.state.player.x ? -1 : 1;
      throwUntil = elapsed + .25;
      sound(action);
    }
    render();
  }

  function jump() {
    if (mode === 'play' && yard.jump()) sound('whiz');
  }

  const movementKeys = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && !event.repeat) {
      if (mode === 'play') pause();
      else if (mode === 'pause') resume();
    } else if (mode === 'play' && movementKeys[key]) {
      keys.add(movementKeys[key]);
    } else if (mode === 'play' && (key === 'e' || (key === ' ' && !(event.target instanceof HTMLButtonElement)))) {
      if (!event.repeat) key === 'e' ? interact() : jump();
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', event => keys.delete(movementKeys[event.key.toLowerCase()]));
  window.addEventListener('blur', () => { keys.clear(); pointers.clear(); });

  for (const direction of ['left', 'right']) {
    const button = byId(direction);
    button.addEventListener('pointerdown', event => {
      if (mode !== 'play' || event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, direction);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(end, event => pointers.delete(event.pointerId));
    }
  }
  function bindAction(button, action) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      action();
    });
    button.addEventListener('click', event => {
      if (event.detail === 0) action();
    });
  }

  bindAction(byId('jump'), jump);
  bindAction(use, interact);
  byId('start').addEventListener('click', begin);
  byId('restart').addEventListener('click', begin);
  byId('retry').addEventListener('click', begin);
  byId('next').addEventListener('click', () => {
    if (mode !== 'result' || level + 1 >= stages.length) return;
    level++;
    begin();
  });
  byId('pause').addEventListener('click', pause);
  byId('resume').addEventListener('click', resume);
  byId('done').addEventListener('click', () => {
    window.parent.postMessage({ type: 'rescue-junction:complete', runId }, location.origin);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.TrentOrientation.subscribe(() => {
    if (window.TrentOrientation.blocked(true)) pause();
  });
  function syncSafeArea() {
    const root = document.documentElement.style;
    const parent = window.frameElement?.parentElement;
    if (!parent) return;
    const style = window.parent.getComputedStyle(parent);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const name = '--yard-safe-' + side;
      const value = style.getPropertyValue(name).trim();
      if (root.getPropertyValue(name) !== value) root.setProperty(name, value);
    }
  }

  window.addEventListener('resize', syncSafeArea);
  syncSafeArea();
  canvas.tabIndex = 0;
  byId('locked').hidden = true;
  startSheet.hidden = false;
})();
