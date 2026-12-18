'use strict';

// Distance is measured in seconds of full-speed travel. Each gate has one
// passable track. Uppercase gates also need a steam blast on that track.
(function (root) {
  const stages = [
    { title: 'Clear the Points', gates: '0210I2120I12', gap: 2.45 },
    { title: 'The Switch Tower', gates: '210G02H01F210H20', gap: 2.05 },
    { title: 'Send the Rescue Train', gates: '021F20H1I20G12F0H21D', gap: 1.8 }
  ];
  const targets = { I: 1, F: 0, G: 1, H: 2, D: 1 };
  const reach = 1.35;
  function createRun(level, notify = () => {}) {
    const stage = stages[level];
    const gates = Array.from(stage.gates, (code, i) => ({
      lane: targets[code] ?? Number(code),
      kind: code === 'I' ? 'Ice' : code === 'D' ? 'Departure' : 'FGH'.includes(code) ? 'Guard' : '',
      at: 3.5 + i * stage.gap, cleared: false
    }));
    const s = { level, gates, index: 0, distance: 0, lane: 1, position: 1,
      lives: 3, combo: 0, best: 0, score: 0, brakes: 2, slow: 0, cooldown: 0, result: '' };
    function switchTo(lane) {
      if (s.result || lane < 0 || lane > 2 || lane === s.lane) return;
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
        gate.cleared = true;
        s.score += 75;
        notify(departure ? 'whistle' : 'whiz', departure ? 'Signal open!' : gate.kind === 'Ice' ? 'Ice broken!' : 'Guard driven off!');
      } else notify('whiz', departure ? 'Reach the signal' : 'Steam burst');
      s.cooldown = .65;
    }
    function tick(dt) {
      if (s.result) return;
      s.distance += dt * (s.slow > 0 ? .32 : 1);
      s.slow = Math.max(0, s.slow - dt);
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.position += Math.sign(s.lane - s.position) * Math.min(Math.abs(s.lane - s.position), dt * 6);
      const gate = gates[s.index];
      if (s.distance < gate.at) return;
      if (Math.abs(s.position - gate.lane) < .5 && (!gate.kind || gate.cleared)) {
        s.best = Math.max(s.best, ++s.combo);
        const points = 100 + Math.min(10, s.combo - 1) * 20;
        s.score += points;
        notify('bell', '+' + points);
      } else {
        s.combo = 0;
        s.lives--;
        notify('knock', gate.lane !== s.lane ? 'Blocked track!' : gate.kind ? 'Missed ' + gate.kind : 'Too late!');
        if (!s.lives || gate.kind === 'Departure') s.result = 'lost';
      }
      if (++s.index === gates.length && !s.result) s.result = 'won';
    }
    return { s, switchTo, brake, steam, tick };
  }
  root.Rush = { createRun, stages, reach };
})(typeof module === 'object' ? module.exports : window);
