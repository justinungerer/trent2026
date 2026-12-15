'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('important effects replace routine sounds and cleanup is idempotent', () => {
  const clips = [];
  class FakeAudio {
    constructor(url) { this.url = url; this.events = {}; clips.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
    addEventListener(event, callback) { this.events[event] = callback; }
  }
  let now = 1000;
  const window = {};
  const document = {
    currentScript: { src: 'https://example.test/sfx.js' },
    addEventListener() {},
  };
  vm.runInNewContext(fs.readFileSync('sfx.js', 'utf8'), {
    window, document, Audio: FakeAudio, performance: { now: () => now++ }, Math,
  });
  window.TrentSfx.play('gunfire');
  window.TrentSfx.play('snow');
  window.TrentSfx.play('rail');
  window.TrentSfx.play('block');
  assert.equal(clips[1].paused, true);
  assert.match(clips.at(-1).url, /block\.wav/);
  clips[1].events.ended();
  window.TrentSfx.play('laser');
  assert.doesNotMatch(clips.at(-1).url, /laser\.wav/);
  clips.at(-1).events.error();
  window.TrentSfx.play('laser');
  assert.match(clips.at(-1).url, /laser\.wav/);
});

test('effects use the saved level and update a clip that is already playing', () => {
  const clips = [];
  let changeVolume;
  class FakeAudio {
    constructor() { clips.push(this); }
    play() { return Promise.resolve(); }
    addEventListener() {}
  }
  const window = { TrentAudioSettings: {
    subscribe(kind, callback) { changeVolume = callback; callback(0.5); },
    applyVolume(clip, volume) { clip.volume = volume; }
  } };
  vm.runInNewContext(fs.readFileSync('sfx.js', 'utf8'), {
    window, Audio: FakeAudio, performance: { now: () => 1000 }, Math,
    document: { currentScript: { src: 'https://example.test/sfx.js' }, addEventListener() {} }
  });
  window.TrentSfx.play('stamp');
  assert.equal(clips.at(-1).volume, 0.16);
  changeVolume(0.25);
  assert.equal(clips.at(-1).volume, 0.08);
  changeVolume(0);
  assert.equal(clips.at(-1).volume, 0);
  window.TrentSfx.play('block');
  assert.equal(clips.length, 2);
});
