'use strict';

(function () {
  var defaults = { music: 1, effects: 0.5 };
  var keyPrefix = 'trent-audio-';
  var values = {};
  var listeners = { music: new Set(), effects: new Set() };
  var mediaNodes = new WeakMap();
  var context = null;

  function fromStorage(kind, value) {
    var number = Number(value);
    return value !== null && value !== '' && Number.isFinite(number) && number >= 0 && number <= 1
      ? number : defaults[kind];
  }

  Object.keys(defaults).forEach(function (kind) {
    try { values[kind] = fromStorage(kind, localStorage.getItem(keyPrefix + kind)); }
    catch (error) { values[kind] = defaults[kind]; }
  });

  function update(kind, value) {
    if (values[kind] === value) return;
    values[kind] = value;
    listeners[kind].forEach(function (listener) { listener(value); });
  }

  function set(kind, value) {
    update(kind, value);
    try { localStorage.setItem(keyPrefix + kind, String(value)); } catch (error) {}
  }

  window.addEventListener('storage', function (event) {
    Object.keys(defaults).forEach(function (kind) {
      if (event.key === keyPrefix + kind || event.key === null) {
        update(kind, fromStorage(kind, event.newValue));
      }
    });
  });

  function subscribe(kind, listener) {
    listeners[kind].add(listener);
    listener(values[kind]);
  }

  function unlock() {
    if (context && context.state !== 'running') context.resume().catch(function () {});
  }

  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (event) {
    document.addEventListener(event, unlock, true);
  });

  function applyVolume(audio, volume, pan) {
    var nodes = mediaNodes.get(audio);
    if (!nodes) {
      audio.volume = volume;
      // iOS may ignore HTML media volume. Route through a gain node on that path.
      if (!pan && Math.abs(audio.volume - volume) < 0.001) {
        audio.muted = false;
        return;
      }
      var AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        try {
          if (!context) context = new AudioContext();
          var gain = context.createGain();
          var source = context.createMediaElementSource(audio);
          audio.volume = 1;
          source.connect(gain);
          var stereo = pan && context.createStereoPanner ? context.createStereoPanner() : null;
          if (stereo) {
            stereo.pan.value = Math.max(-1, Math.min(1, pan));
            gain.connect(stereo);
            stereo.connect(context.destination);
          } else gain.connect(context.destination);
          nodes = { source: source, gain: gain, stereo: stereo };
          mediaNodes.set(audio, nodes);
        } catch (error) {}
      }
    }
    if (nodes) {
      nodes.gain.gain.value = volume;
      audio.muted = false;
      unlock();
    } else audio.muted = volume === 0;
  }

  function release(audio) {
    var nodes = mediaNodes.get(audio);
    if (!nodes) return;
    nodes.source.disconnect();
    nodes.gain.disconnect();
    if (nodes.stereo) nodes.stereo.disconnect();
    mediaNodes.delete(audio);
  }

  window.TrentAudioSettings = {
    set: set,
    subscribe: subscribe,
    applyVolume: applyVolume,
    release: release
  };
})();
