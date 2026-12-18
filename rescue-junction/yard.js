'use strict';

// Distance is measured in seconds of full-speed travel. Ordinary gates have one
// passable track. Express encounters leave two tracks open and reward a close pass.
(function (root) {
  const stages = [
    { title: 'Clear the Points', gates: '0210I2120I1201', gap: 2.2 },
    { title: 'The Switch Tower', gates: '210G02H01F210H201G02', gap: 1.95 },
    { title: 'Send the Rescue Train', gates: '021F20H1I20G12F0H210G20D', gap: 1.8 }
  ];
  const targets = { I: 1, F: 0, G: 1, H: 2, D: 1 };
  const reach = 1.35;
  function createRun(level, notify = () => {}) {
    const stage = stages[level];
    const gates = Array.from(stage.gates, (code, i) => {
      const express = i % 4 === 2 && !isNaN(Number(code));
      const lane = targets[code] ?? Number(code);
      // Put the oncoming engine on the previous ideal line when possible.
      const prev = stage.gates[i-1];
      const previousLane = targets[prev] ?? Number(prev);
      return {
        express, blocked: previousLane === lane ? (lane+1)%3 : previousLane,
        double: level === 2 && (i===11 || i===20),
        hits: 0,
        lane,
        kind: code === 'I' ? 'Ice' : code === 'D' ? 'Departure' : 'FGH'.includes(code) ? 'Guard' : '',
        at: 3.5 + i * stage.gap, cleared: false
      };
    });
    const s = { level, gates, index: 0, distance: 0, lane: 1, position: 1,
      stars: 0, shield: false, pace: 1, lives: 3, combo: 0, best: 0, score: 0, brakes: 2, slow: 0, cooldown: 0, result: '' };
    function switchTo(lane) {
      if (s.result || lane < 0 || lane > 2 || lane === s.lane) return;
      const gate = gates[s.index];
      if (gate.express && Math.abs(s.position-gate.blocked)<.5 && gate.at-s.distance<.52 && !s.slow) {
        gate.closeCall = true;
      }
      s.lane = lane;
      notify('lever');
    }
    function brake() {
      if (s.result || !s.brakes || s.slow) return;
      s.brakes--;
      s.slow = 2.5;
      notify('rail', 'Emergency brake');
    }
    function steam() {
      if (s.result || s.cooldown) return;
      const gate = gates[s.index];
      const departure = gate.kind === 'Departure';
      if (gate.kind && !gate.cleared && gate.lane === s.lane && gate.at - s.distance <= reach) {
        gate.hits++;
        if (gate.double && gate.hits===1) {
          s.cooldown=.25;
          notify('whiz','Blast again!');
          return;
        }
        gate.cleared = true;
        s.score += 75;
        notify(departure ? 'whistle' : 'whiz', departure ? 'Signal open!' : gate.kind === 'Ice' ? 'Ice broken!' : 'Guard driven off!');
      } else notify('whiz', departure ? 'Reach the signal' : 'Steam burst');
      s.cooldown = .65;
    }
    function tick(dt) {
      if (s.result) return;
      const progress = s.index / gates.length;
      s.pace = 1 + Math.floor(progress*4)*.075 + (s.index%6===5 ? .16 : 0);
      s.distance += dt * (s.slow > 0 ? .32 : s.pace);
      s.slow = Math.max(0, s.slow - dt);
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.position += Math.sign(s.lane - s.position) * Math.min(Math.abs(s.lane - s.position), dt * 6);
      const gate = gates[s.index];
      if (s.distance < gate.at) return;
      const aligned = Math.abs(s.position - gate.lane) < .5;
      const safe = gate.express ? Math.abs(s.position-gate.blocked) > .5 :
        aligned && (!gate.kind || gate.cleared);
      if (safe) {
        const star = gate.express && aligned;
        if (star) {
          s.stars++;
          if (s.stars % 2 === 0) s.shield = true;
        }
        s.best = Math.max(s.best, ++s.combo);
        const points = (gate.closeCall ? 250 : 0) + (star ? 450 : 100) + Math.min(10, s.combo - 1) * 20;
        s.score += points;
        const award = gate.closeCall ? 'Close call! ' : star ? (s.stars%2 ? '★ ' : 'Shield! ') : '';
        notify(star ? 'life' : 'bell', award + '+' + points);
      } else {
        s.combo = 0;
        if (s.shield && gate.kind !== 'Departure') {
          s.shield=false;
          notify('block','Shield saved you!');
        } else {
          s.lives--;
          notify('knock', gate.lane !== s.lane ? 'Blocked track!' : gate.kind ? 'Missed ' + gate.kind : 'Too late!');
          if (!s.lives || gate.kind === 'Departure') s.result = 'lost';
        }
      }
      if (++s.index === gates.length && !s.result) s.result = 'won';
    }
    return { s, switchTo, brake, steam, tick };
  }
  root.Rush = { createRun, stages, reach };
})(typeof module === 'object' ? module.exports : window);
