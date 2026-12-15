'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

test('volume preferences persist and use a gain node when media volume is read-only', () => {
  const storage = new Map();
  const events = {};
  const gain = { gain: { value: 1 }, connect() {}, disconnect() {} };
  let sourceCount = 0;
  class FakeAudioContext {
    constructor() { this.state = 'running'; }
    createGain() { return gain; }
    createMediaElementSource() {
      sourceCount++;
      return { connect() {}, disconnect() {} };
    }
  }
  const window = {
    AudioContext: FakeAudioContext,
    addEventListener(name, listener) { events[name] = listener; }
  };
  vm.runInNewContext(fs.readFileSync('audio-settings.js', 'utf8'), {
    window, document: { addEventListener() {} },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
  });
  const audible = { get volume() { return 1; }, set volume(value) {} };
  const settings = window.TrentAudioSettings;
  settings.subscribe('music', value => settings.applyVolume(audible, value * 0.35));
  assert.equal(gain.gain.value, 0.35);
  settings.set('music', 0.5);
  assert.equal(storage.get('trent-audio-music'), '0.5');
  assert.equal(gain.gain.value, 0.175);
  events.storage({ key: 'trent-audio-music', newValue: '0' });
  assert.equal(gain.gain.value, 0);
  assert.equal(sourceCount, 1);
  let effects;
  settings.subscribe('effects', value => { effects = value; });
  assert.equal(effects, 0.5);
});
