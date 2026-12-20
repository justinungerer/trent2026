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

  // Reflections share a pair of short, filtered delay lines per game frame.
  // Music and movies stay on their original dry path.
  const rooms={
    'prologue':[.12,.085], 'blackout-run':[.24,.12], 'frosted-skies':[.29,.11],
    'white-rail':[.095,.15], 'chapter-2':[.086,.14], 'rescue-junction':[.075,.15],
    'shelf-escape':[.058,.24], 'listening-wire':[.082,.31],
    'holding-camp':[.095,.18], 'wrapping-line':[.048,.18], 'chimney-road':[.19,.11]
  };
  const path=window.location?.pathname||'';
  const room=rooms[path.split('/').filter(p=>p&&p!=='index.html').pop()];
  let reflections;
  function echo(output){
    if(!reflections){
      reflections=context.createBiquadFilter();
      reflections.type='lowpass';
      reflections.frequency.value=3100;
      for(const scale of [1,1.63]){
        const delay=context.createDelay(),wet=context.createGain();
        delay.delayTime.value=room[0]*scale;
        wet.gain.value=room[1]/(scale*scale);
        reflections.connect(delay);delay.connect(wet);wet.connect(context.destination);
      }
    }
    output.connect(reflections);
  }

  function applyVolume(audio, volume, pan, ambient=false) {
    var nodes = mediaNodes.get(audio);
    if (!nodes) {
      audio.volume = volume;
      // iOS may ignore HTML media volume. Route through a gain node on that path.
      if (!(ambient && room) && !pan && Math.abs(audio.volume - volume) < 0.001) {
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
          if (ambient && room && context.createDelay && context.createBiquadFilter) echo(stereo||gain);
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
