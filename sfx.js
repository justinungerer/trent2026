'use strict';
(function () {
  var script = document.currentScript;
  var root = script && script.src ? script.src.replace(/sfx\.js.*$/, 'assets/audio/sfx/') : 'assets/audio/sfx/';
  var aliases = { right: 'stamp', wrong: 'knock', action: 'punch', elf: 'bell' };
  // Music plays at 0.35. Every effect stays under that, and repeating hazards wait before sounding again.
  var volume = {
    plane: 0.12, whistle: 0.14, blast: 0.22, rifle: 0.15, burst: 0.16, whiz: 0.12,
    body: 0.18, snow: 0.16, punch: 0.18, punch2: 0.18, block: 0.14,
    paper: 0.13, life: 0.14, bell: 0.1, stamp: 0.12, knock: 0.14,
    lever: 0.13, rail: 0.12, bark: 0.14, zap: 0.13, bow: 0.13, miss: 0.12
  };
  var gap = { plane: 1600, whistle: 1400, blast: 520, rifle: 380, burst: 700, rail: 800 };
  var last = {};
  var active = 0;

  function play(kind) {
    kind = aliases[kind] || kind;
    if (kind === 'punch' && Math.random() < 0.5) kind = 'punch2';
    var now = performance.now();
    if (last[kind] && now - last[kind] < (gap[kind] || 110)) return;
    if (active >= 3) return;
    last[kind] = now;
    var clip = new Audio(root + kind + '.wav');
    clip.volume = volume[kind] || 0.14;
    active += 1;
    var done = function () { active = Math.max(0, active - 1); };
    clip.addEventListener('ended', done, { once: true });
    clip.play().catch(done);
  }

  window.TrentSfx = { play: play };
})();
