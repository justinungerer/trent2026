'use strict';
(function () {
  var script = document.currentScript || document.querySelector('script[src*="sfx.js"]');
  var root = script && script.src ? script.src.replace(/sfx\.js.*$/, 'assets/audio/sfx/') : 'assets/audio/sfx/';
  var aliases = {
    right: 'stamp', wrong: 'knock', action: 'punch', elf: 'bell', rifle: 'gunfire'
  };
  // The music player is set to 0.35. Effects stay just under that so they can be heard.
  var level = 0.32;
  var volume = {
    whistle: level * 0.75, snow: level * 1.25, laser: level * 0.75 * 0.75,
    gunfire: level * 0.95, oof: level * 1.05,
    stamp: level * 0.95, knock: level * 1.0, miss: level * 0.9, paper: level * 1.0,
    life: level * 0.9, bell: level * 0.85, bow: level * 0.95, lever: level * 1.0,
    whiz: level * 0.9, zap: level * 1.0, block: level * 1.05,
    punch: level * 1.05, punch2: level * 1.05, body: level * 1.1
  };
  var gap = {
    plane: 1600, whistle: 1400, blast: 520, rifle: 380, burst: 700, rail: 800,
    laser: 80, flame: 280, gunfire: 220, oof: 280,
    stamp: 120, knock: 140, miss: 160, paper: 180, life: 220, bell: 260,
    bow: 160, lever: 200, whiz: 140, zap: 220, block: 120, punch: 90, body: 140
  };
  var scale = document.documentElement.getAttribute('data-game') === 'frosted-skies' ? 0.5 : 1;
  var last = {};
  var active = 0;

  function play(kind) {
    kind = aliases[kind] || kind;
    if (kind === 'punch' && Math.random() < 0.5) kind = 'punch2';
    var now = performance.now();
    if (last[kind] && now - last[kind] < (gap[kind] || 110)) return;
    if (active >= 3) return;
    last[kind] = now;
    var clip = new Audio(root + kind + '.wav?v=real-foley');
    clip.volume = (volume[kind] || level) * scale;
    active += 1;
    var done = function () { active = Math.max(0, active - 1); };
    clip.addEventListener('ended', done, { once: true });
    clip.play().catch(done);
  }

  window.TrentSfx = { play: play };
})();
