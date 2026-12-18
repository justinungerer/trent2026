'use strict';

(function () {
  const runId = new URLSearchParams(location.search).get('runId');
  try {
    if (!runId || window.parent === window || !window.parent.TrentCampaign?.canOpenRescueJunction(window, runId)) return;
  } catch (error) {
    return;
  }

  const { createYard, pointOn, tracks, signalLabels, destinationLabels, MAX_STRIKES, carSpacing } = window.RescueYard;
  const byId = id => document.getElementById(id);
  const startSheet = byId('start-sheet');
  const pauseSheet = byId('pause-sheet');
  const resultSheet = byId('result-sheet');
  const screen = byId('yard-ui');
  const canvas = byId('map');
  const ctx = canvas.getContext('2d');
  const status = byId('status');
  const VIEW_W = 960;
  const VIEW_H = 390;

  const signals = Object.fromEntries(Object.keys(signalLabels).map(at => [at, byId('signal-' + at)]));
  const points = { entry: byId('points-entry'), exit: byId('points-exit') };
  let yard = createYard();
  let mode = 'briefing';
  let selectedId = null;
  let last;
  let animationId = 0;

  function sound(name) {
    if (window.TrentSfx) window.TrentSfx.play(name);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(box.width * ratio));
    const height = Math.max(1, Math.round(box.height * ratio));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    if (mode !== 'briefing') draw();
  }

  function write(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function selectTrain(id) {
    selectedId = id;
    renderHud();
    draw();
  }

  const dispatch = byId('dispatch-list');
  const cards = yard.state.trains.map(train => {
    const button = document.createElement('button');
    const name = document.createElement('strong');
    const detail = document.createElement('span');
    button.type = 'button';
    button.className = 'train-card';
    button.hidden = true;
    name.textContent = train.name;
    button.append(name, detail);
    button.addEventListener('click', () => selectTrain(train.id));
    dispatch.appendChild(button);
    return { button, detail };
  });

  function selection() {
    const selected = yard.state.trains[selectedId];
    if (selected && selected.state !== 'away') return selected;
    return yard.state.trains.find(train => train.state === 'waiting') ||
      yard.state.trains.find(train => train.state === 'moving') || yard.nextArrivals()[0];
  }

  function renderHud() {
    const { state } = yard;
    const active = selection();
    const shown = new Set([...state.trains.filter(train => ['moving', 'waiting'].includes(train.state)),
      ...yard.nextArrivals()]);
    write(byId('departures'), state.departures + ' / ' + state.trains.length);
    write(byId('strikes'), state.strikes + ' / ' + MAX_STRIKES);
    byId('rescue-clock').hidden = state.rescueTime === null;
    if (state.rescueTime !== null) write(byId('seconds'), Math.ceil(state.rescueTime) + 's');
    Object.entries(points).forEach(([key, button]) => {
      const direction = destinationLabels[state.switches[key]];
      const locked = yard.reserved(key);
      write(button.lastElementChild, direction);
      button.dataset.locked = String(locked);
      button.setAttribute('aria-label', (key === 'entry' ? 'Entry' : 'Exit') + ' points, ' + direction + (locked ? ', locked' : ''));
    });
    Object.entries(signals).forEach(([key, button]) => {
      const green = state.signals[key];
      const info = yard.inspect(key);
      button.dataset.blocked = String(Boolean(info?.obstruction));
      button.setAttribute('aria-pressed', String(green));
      button.setAttribute('aria-label', 'Signal ' + signalLabels[key] + ', ' + (green ? 'green' : 'red'));
    });
    state.trains.forEach(train => {
      const { button, detail } = cards[train.id];
      button.hidden = !shown.has(train);
      button.setAttribute('aria-pressed', String(train === active));
      const phase = train.state === 'waiting' ? 'at ' + signalLabels[train.at] :
        train.state === 'moving' ? 'moving' : train.state === 'arriving' ? 'approaching' : 'queued';
      write(detail, destinationLabels[train.destination] + ' · ' + phase);
    });
    const details = active
      ? active.name + ' · ' + active.cars + (active.cars === 1 ? ' car' : ' cars') + '. ' +
        (active.id === 6 ? 'Timed departure.' : active.id === 4 ? 'Priority.' : 'Can wait.')
      : '';
    write(byId('train-info'), details);
    write(status, state.message);
  }

  function drawTrack(track, color, width, dash) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    track.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawTrain(train, highlight) {
    const rescue = train.id === 6;
    // Each car samples the same rail at a different distance behind the engine.
    for (let i = train.cars; i >= 0; i--) {
      const distance = train.pos - i * carSpacing;
      if (distance < 0) continue;
      const p = pointOn(train.path, distance);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = '#080f17';
      ctx.fillRect(-12, -9, 24, 18);
      ctx.fillStyle = i === 0 ? rescue ? '#a74535' : '#38555d' : rescue ? '#814237' : '#695746';
      ctx.fillRect(-11, -7, 22, 14);
      ctx.strokeStyle = highlight ? '#f3d194' : '#a2a09a';
      ctx.lineWidth = highlight ? 2 : 1;
      ctx.strokeRect(-11, -7, 22, 14);
      ctx.fillStyle = i ? '#c0a2784d' : '#fbd28c';
      ctx.fillRect(i ? -8 : 8, i ? -4 : -3, i ? 15 : 4, i ? 8 : 6);
      ctx.restore();
    }
  }

  function draw() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // Use screen-space proportions for controls, but keep vehicles legible on narrow phones.
    ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    const active = selection();
    const preview = active?.state === 'waiting' ? yard.inspect(active.at) : null;
    Object.values(tracks).forEach(track => drawTrack(track, '#131923', 28));
    Object.values(tracks).forEach(track => drawTrack(track, '#828487', 22, [3, 10]));
    Object.values(tracks).forEach(track => drawTrack(track, '#c5d0d6', 14));
    Object.values(tracks).forEach(track => drawTrack(track, '#2c3440', 9));
    if (preview) {
      const destination = preview.candidate.to;
      const warning = destination !== active.destination && destination !== 'siding';
      const color = preview.obstruction ? '#ec8c80' : warning ? '#f4b667' : '#a9e2c3';
      const legs = preview.candidate.path.points.slice(
        (active.at === 'siding' ? tracks.sidingIn : tracks[active.at]).points.length - 1
      );
      drawTrack({ points: legs }, color, 5, preview.obstruction ? [13, 9] : []);
    }
    yard.state.trains.forEach(train => {
      if (['arriving', 'waiting', 'moving'].includes(train.state)) drawTrain(train, train === active);
    });
  }

  function showResult() {
    mode = 'result';
    const won = yard.state.status === 'won';
    write(byId('result-title'), won ? 'The rescue train is through' : 'The depot route is closed');
    write(byId('result-copy'), won
      ? 'The last car cleared the yard. Buddy will hear the train coming.'
      : 'Three strikes stopped the dispatch. Restart the yard to try the rescue again.');
    resultSheet.hidden = false;
    byId('result-title').focus();
    sound(won ? 'bell' : 'miss');
  }

  function frame(now) {
    animationId = 0;
    if (mode !== 'play') return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
    last = now;
    yard.tick(dt);
    renderHud();
    draw();
    if (yard.state.status === 'running') animationId = requestAnimationFrame(frame);
    else showResult();
  }

  function play() {
    mode = 'play';
    last = performance.now();
    if (!animationId) animationId = requestAnimationFrame(frame);
  }

  function begin() {
    if (animationId) cancelAnimationFrame(animationId);
    animationId = 0;
    yard = createYard();
    selectedId = null;
    startSheet.hidden = pauseSheet.hidden = resultSheet.hidden = true;
    screen.hidden = false;
    resize();
    play();
    byId('pause').focus();
  }

  function pause() {
    if (mode !== 'play') return;
    mode = 'pause';
    if (animationId) cancelAnimationFrame(animationId);
    animationId = 0;
    pauseSheet.hidden = false;
    byId('resume').focus();
  }

  function resume() {
    if (mode !== 'pause' || document.hidden || window.TrentOrientation.blocked(true)) return;
    pauseSheet.hidden = true;
    play();
    byId('pause').focus();
  }

  function act(action, key) {
    if (mode !== 'play') return;
    const changed = yard[action](key);
    if (changed) sound(action === 'flip' ? 'lever' : 'rail');
    renderHud();
    draw();
  }

  Object.entries(points).forEach(([key, button]) => button.addEventListener('click', () => act('flip', key)));
  Object.entries(signals).forEach(([key, button]) => button.addEventListener('click', () => act('release', key)));
  canvas.addEventListener('click', event => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) * VIEW_W / box.width;
    const y = (event.clientY - box.top) * VIEW_H / box.height;
    let closest;
    let radius = 25;
    yard.state.trains.forEach(train => {
      if (!['arriving', 'waiting', 'moving'].includes(train.state)) return;
      for (let i = 0; i <= train.cars; i++) {
        const point = pointOn(train.path, train.pos - i * carSpacing);
        const distance = Math.hypot((point.x - x) * box.width / VIEW_W, (point.y - y) * box.height / VIEW_H);
        if (distance < radius) {
          closest = train;
          radius = distance;
        }
      }
    });
    if (closest) selectTrain(closest.id);
  });
  window.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    const point = { '1': 'entry', '2': 'exit' }[key];
    const signal = { a: 'north', b: 'south', s: 'siding' }[key];
    if (key === 'escape') {
      if (mode === 'play') pause();
      else if (mode === 'pause') resume();
    } else if (point && mode === 'play') act('flip', point);
    else if (signal && mode === 'play') act('release', signal);
    else return;
    event.preventDefault();
  });
  byId('start').addEventListener('click', begin);
  byId('restart').addEventListener('click', begin);
  byId('retry').addEventListener('click', begin);
  byId('pause').addEventListener('click', pause);
  byId('resume').addEventListener('click', resume);
  byId('done').addEventListener('click', () => {
    window.parent.postMessage({ type: 'rescue-junction:complete', runId }, location.origin);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.TrentOrientation.subscribe(() => {
    if (window.TrentOrientation.blocked(true)) pause();
    resize();
  });
  window.addEventListener('resize', resize);
  byId('locked').hidden = true;
  startSheet.hidden = false;
})();
