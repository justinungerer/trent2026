'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createYard, MAX_STRIKES } = require('./yard.js');

function until(yard, predicate) {
  for (let tick = 0; tick < 900; tick++) {
    if (predicate()) return;
    yard.tick(.05);
  }
  assert.fail(yard.state.message + ' · ' + yard.state.trains.map(train => train.state).join(', '));
}

function waiting(yard, id) {
  until(yard, () => yard.state.trains[id].state === 'waiting');
}

function away(yard, id) {
  until(yard, () => yard.state.trains[id].state === 'away');
}

function playToRescue(yard) {
  waiting(yard, 0);
  assert.equal(yard.release('north'), true);
  assert.equal(yard.reserved('entry'), true);
  assert.equal(yard.flip('entry'), false);
  away(yard, 0);

  waiting(yard, 1);
  assert.equal(yard.release('north'), true);
  waiting(yard, 2);
  assert.equal(yard.state.trains[1].state, 'moving');
  assert.equal(yard.release('south'), false);
  assert.equal(yard.state.signals.south, false);
  away(yard, 1);
  assert.equal(yard.release('south'), true);
  away(yard, 2);

  waiting(yard, 3);
  assert.equal(yard.release('north'), false);
  assert.match(yard.state.message, /priority train/);
  assert.equal(yard.flip('entry'), true);
  assert.equal(yard.release('north'), true);
  waiting(yard, 4);
  until(yard, () => yard.state.trains[3].at === 'siding');
  assert.equal(yard.release('siding'), false);
  assert.equal(yard.flip('entry'), true);
  assert.equal(yard.flip('exit'), true);
  assert.equal(yard.release('north'), true);
  away(yard, 4);
  assert.equal(yard.flip('exit'), true);
  assert.equal(yard.release('siding'), true);
  away(yard, 3);

  waiting(yard, 5);
  assert.equal(yard.release('south'), true);
  waiting(yard, 6);
  assert.equal(yard.state.rescueTime > 0, true);
  assert.equal(yard.flip('exit'), false);
  away(yard, 5);
}

test('the seven-train schedule requires the siding and an unobstructed rescue route', () => {
  const yard = createYard();
  playToRescue(yard);
  assert.equal(yard.state.departures, 6);
  assert.equal(yard.flip('exit'), true);
  assert.equal(yard.release('north'), true);
  assert.equal(yard.state.rescueTime, null);
  assert.equal(yard.state.status, 'running');
  away(yard, 6);
  assert.equal(yard.state.status, 'won');
  assert.equal(yard.state.departures, 7);
  assert.equal(yard.state.strikes, 0);
});

test('ordinary freight may wait and the rescue window retries only the rescue train', () => {
  const yard = createYard();
  waiting(yard, 0);
  for (let i = 0; i < 500; i++) yard.tick(.05);
  assert.equal(yard.state.strikes, 0);
  assert.equal(yard.state.trains[0].state, 'waiting');
  playToRescue(yard);
  until(yard, () => yard.state.strikes === 1);
  assert.match(yard.state.message, /departure window/);
  assert.equal(yard.state.departures, 6);
  waiting(yard, 6);
  assert.ok(yard.state.rescueTime > 0);
  assert.equal(yard.flip('exit'), true);
  assert.equal(yard.release('north'), true);
  away(yard, 6);
  assert.equal(yard.state.status, 'won');
});

test('misrouting costs one strike and retries the same train until the yard closes', () => {
  const yard = createYard();
  assert.equal(yard.flip('exit'), true);
  for (let strike = 1; strike <= MAX_STRIKES; strike++) {
    waiting(yard, 0);
    assert.equal(yard.release('north'), true);
    until(yard, () => yard.state.strikes === strike);
    assert.equal(yard.state.departures, 0);
    assert.equal(yard.state.signals.north, false);
  }
  assert.equal(yard.state.status, 'lost');
});
