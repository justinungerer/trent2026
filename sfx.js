'use strict';
(function () {
  var script = document.currentScript || document.querySelector('script[src*="sfx.js"]');
  var root = script && script.src ? script.src.replace(/sfx\.js.*$/, 'assets/audio/sfx/') : 'assets/audio/sfx/';
  var aliases = {
    right: 'stamp', wrong: 'knock', action: 'punch', elf: 'bell', rifle: 'gunfire'
  };
  // Keep the per-clip balance when adjusting the shared effects slider.
  var level = 0.32;
  var volume = {
    whistle: level * 0.75, snow: level * 1.15, laser: level * 0.75 * 0.75,
    'beach-wave-hit': level * 1.15,
    'nose-laser': level * .64, gunfire: level * 1.05, oof: level * 1.1,
    stamp: level * 1.0, knock: level * 1.05, miss: level * 0.95, paper: level * 1.05,
    life: level * 0.95, bell: level * 0.9, bow: level * 1.0, lever: level * 1.05,
    whiz: level * 0.95, zap: level * 1.05, block: level * 1.1,
    punch: level * 1.1, punch2: level * 1.1, body: level * 1.15,
    'camp-punch': level * 0.22, 'camp-punch-b': level * 0.22,
    'camp-hit': level * 0.22, 'camp-hit-b': level * 0.22,
    grunt: level * 1.15, 'grunt-b': level * 1.15
  };
  var gap = {
    plane: 1600, whistle: 1400, blast: 520, rifle: 380, burst: 700, rail: 800,
    laser: 80, 'nose-laser': 220, flame: 280, gunfire: 220, oof: 280,
    stamp: 120, knock: 140, miss: 160, paper: 180, life: 220, bell: 260,
    bow: 160, lever: 200, whiz: 140, zap: 220, block: 120, punch: 90, body: 140,
    'camp-punch': 70, 'camp-punch-b': 70, 'camp-hit': 120, 'camp-hit-b': 120,
    grunt: 220, 'grunt-b': 220
  };
  var scale = 0.5;
  var last = {};
  var active = [];
  var audioSettings = window.TrentAudioSettings;
  var important = {
    'stable-alarm': true, block: true, life: true, paper: true, zap: true, body: true,
    'beach-wave-hit': true,
    'foley-impact-a': true, 'foley-impact-b': true,
    'camp-hit': true, 'camp-hit-b': true, whistle: true,
    'foley-paper-a': true, 'foley-paper-b': true, 'depot-radio': true, 'depot-shutter': true
  };
  var unlocked = false;
  var cacheTag = 'camp-smack';

  function setClipVolume(clip, volume) {
    if (audioSettings) audioSettings.applyVolume(clip, volume);
    else clip.volume = volume;
  }

  if (audioSettings) audioSettings.subscribe('effects', function (volume) {
    scale = volume;
    active.forEach(function (entry) {
      setClipVolume(entry.clip, Math.min(1, entry.baseVolume * scale));
    });
  });

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      var silent = new Audio(root + 'knock.wav?v=' + cacheTag);
      setClipVolume(silent, scale ? 0.001 : 0);
      var releaseUnlock = function () { if (audioSettings) audioSettings.release(silent); };
      silent.addEventListener('ended', releaseUnlock, { once: true });
      silent.addEventListener('error', releaseUnlock, { once: true });
      silent.play().catch(releaseUnlock);
    } catch (error) {}
  }

  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);

  function play(kind, gain, pan) {
    unlock();
    if (!scale) return;
    kind = aliases[kind] || kind;
    if (kind === 'paper') kind = Math.random() < 0.5 ? 'foley-paper-a' : 'foley-paper-b';
    if (kind === 'snow-step') kind = Math.random() < 0.5 ? 'snow-step-a' : 'snow-step-b';
    if (kind === 'punch' && Math.random() < 0.5) kind = 'punch2';
    var now = performance.now();
    var rateKey = kind.indexOf('snow-step-') === 0 ? 'snow-step' :
      kind.indexOf('foley-paper-') === 0 ? 'paper' : kind;
    if (last[rateKey] && now - last[rateKey] < (gap[rateKey] || 110)) return;
    if (active.length >= 3) {
      if (!important[kind]) return;
      var replace = active.find(function (entry) { return !important[entry.kind]; });
      if (!replace && kind === 'stable-alarm') replace = active[0];
      if (!replace) return;
      replace.clip.pause();
      replace.done();
    }
    last[rateKey] = now;
    var clip = new Audio(root + kind + '.wav?v=' + cacheTag);
    var baseVolume = (volume[kind] || level) * (gain ?? 1);
    const ambient=/^(gunfire|burst|blast|camp-|foley-impact|foley-metal|bark|bell|snow-step|punch|knock|steel-|body)/.test(kind);
    if ((pan || ambient) && audioSettings) audioSettings.applyVolume(clip, Math.min(1, baseVolume * scale), pan, ambient);
    else setClipVolume(clip, Math.min(1, baseVolume * scale));
    var entry = { kind: kind, clip: clip, baseVolume: baseVolume };
    var done = function () {
      var index = active.indexOf(entry);
      if (index !== -1) {
        active.splice(index, 1);
        if (audioSettings) audioSettings.release(clip);
      }
    };
    entry.done = done;
    active.push(entry);
    clip.addEventListener('ended', done, { once: true });
    clip.addEventListener('error', done, { once: true });
    clip.play().catch(done);
  }

  window.TrentSfx = { play: play, unlock: unlock };
})();
