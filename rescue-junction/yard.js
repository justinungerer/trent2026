'use strict';

// Distance is measured in seconds of full-speed travel. Ordinary gates have one
// passable track. Express encounters leave two tracks open and reward a close pass.
(function (root) {
  const stages = [
    { title: 'Clear the Points', gates: '0210I2120I1201', gap: 2.2 },
    { title: 'Hold the Tower', gates: '', tip: 'Select a rail and fire Steam at approaching guards. Stop three waves before they wreck the signals. Heavy guards need two hits. You have two whistle blasts to freeze them.' },
    { title: 'Rescue Express', gates: '021F20H1IG2D', gap: 1.75, tip: 'Run six crossings, then duel the guard train. Dodge the red rails. Match its rail and fire Steam when its vent turns gold. Break all three vents and sprint to the middle departure signal.' }
  ];
  const targets = { I: 1, F: 0, G: 1, H: 2, D: 1 };
  const reach = 1.35;
  // Arrival time, rail, approach duration, hits. Later squads overlap.
  const waves = [
    [[0,1,5],[2,0,4],[4,2,4],[5,1,4,2],[7,0,3]],
    [[0,2,4,2],[.5,0,4],[2,1,3],[3,0,4,2],[4,2,3],[5,1,4,2],[6,0,4]],
    [[0,0,4,2],[0,2,4,2],[1,1,3],[2,2,3],[3,0,3,2],[4,1,3,2],[5,2,3],[5,0,4],[6,1,4,2]]
  ];
  function defense(s, notify) {
    Object.assign(s,{ wave:0, clock:-1, enemies:[], stopped:0, shot:null });
    function spawn() {
      s.enemies=waves[s.wave].map(([at,lane,duration,hp=1])=>({at,lane,duration,hp,heavy:hp===2,x:910}));
    }
    spawn();
    function steam() {
      if(s.cooldown || s.result) return;
      const enemy=s.enemies.filter(e=>e.hp && e.lane===s.lane && e.x<890).sort((a,b)=>a.x-b.x)[0];
      s.shot={lane:s.lane,x:enemy?.x ?? 900};
      s.cooldown=.4;
      notify('whiz');
      if(!enemy) return;
      if(--enemy.hp) { notify('block','One more!'); return; }
      s.stopped++;
      s.best=Math.max(s.best,++s.combo);
      s.score+=100+Math.min(10,s.combo)*10;
      notify('bell','Guard stopped');
    }
    function tick(dt) {
      if(s.slow>0) return;
      s.clock+=dt;
      for(const enemy of s.enemies) {
        if(!enemy.hp || enemy.at>s.clock) continue;
        const start=enemy.lane===0 ? 695 : 910;
        enemy.x=start-(start-175)*(s.clock-enemy.at)/enemy.duration;
        if(enemy.x<=175) {
          enemy.hp=0;
          s.combo=0;
          notify('knock','Signal hit!');
          if(!--s.lives) { s.result='lost'; return; }
        }
      }
      if(!s.enemies.some(e=>e.hp)) {
        if(s.wave===waves.length-1) { s.result='won'; return; }
        s.wave++;
        s.clock=-1.6;
        spawn();
        notify('whistle','Wave '+(s.wave+1));
      }
    }
    return {steam,tick};
  }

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
        double: level === 2 && i===9,
        hits: 0,
        lane,
        kind: code === 'I' ? 'Ice' : code === 'D' ? 'Departure' : 'FGH'.includes(code) ? 'Guard' : '',
        at: 3.5 + i * stage.gap, cleared: false
      };
    });
    const s = { level, gates, index: 0, distance: 0, lane: 1, position: 1,
      stars: 0, shield: false, pace: 1, lives: 3, combo: 0, best: 0, score: 0, brakes: 2, slow: 0, cooldown: 0, result: '' };
    const tower=level===1 ? defense(s,notify) : null;
    s.phase=tower ? 'tower' : 'run';
    function lockOn() {
      const boss=s.boss;
      boss.open=false;
      boss.time=1.7-.18*boss.round;
      boss.target=s.lane;
      boss.safe=boss.round===0 ? null : (s.lane+1+boss.turn%2)%3;
      boss.lane=boss.safe===null ? boss.target : (boss.safe+1)%3;
      boss.turn++;
      notify('rail','Switch now!');
    }
    function duel(dt) {
      s.battleTime+=dt;
      const boss=s.boss;
      boss.time-=dt;
      if(boss.time>0) return;
      if(boss.open) { lockOn(); return; }
      const hit=boss.safe===null ? Math.abs(s.position-boss.target)<.55 : Math.abs(s.position-boss.safe)>.45;
      if(hit) {
        s.combo=0;
        if(s.shield) s.shield=false;
        else if(!--s.lives) s.result='lost';
        notify('knock','Caught in steam!');
      } else notify('whistle','Vent open!');
      boss.open=true;
      boss.time=2.35-.2*boss.round;
    }
    function switchTo(lane) {
      if (s.result || lane < 0 || lane > 2 || lane === s.lane) return;
      const gate = gates[s.index];
      if (gate?.express && Math.abs(s.position-gate.blocked)<.5 && gate.at-s.distance<.52 && !s.slow) {
        gate.closeCall = true;
      }
      s.lane = lane;
      notify('lever');
    }
    function brake() {
      if (s.result || !s.brakes || s.slow) return;
      s.brakes--;
      s.slow = 2.5;
      notify(tower?'whistle':'rail', tower?'Guards frozen':'Emergency brake');
    }
    function steam() {
      if (s.result || s.cooldown) return;
      const gate = gates[s.index];
      if(tower) return tower.steam();
      if(s.phase==='duel') {
        const boss=s.boss;
        s.cooldown=.36;
        notify('whiz');
        if(!boss.open || s.lane!==boss.lane || Math.abs(s.position-boss.lane)>.45) return;
        s.score+=150;
        if(++boss.hits<boss.round+1) return;
        boss.hits=0;
        s.best=Math.max(s.best,++s.combo);
        if(++boss.round===3) {
          s.phase='sprint';
          s.score+=500;
          notify('whistle','Line clear! Go!');
        } else lockOn();
        return;
      }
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

      s.slow = Math.max(0, s.slow - dt);
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.position += Math.sign(s.lane - s.position) * Math.min(Math.abs(s.lane - s.position), dt * 6);
      if(tower) return tower.tick(dt);
      if(s.phase==='duel') return duel(dt*(s.slow > 0 ? .32 : 1));
      s.distance += dt * (s.slow > 0 ? .32 : s.pace);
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
      s.index++;
      if(s.result) return;
      if(level===2 && s.index===6) {
        s.phase='duel';
        s.battleTime=s.distance;
        s.boss={round:0,hits:0,turn:0};
        lockOn();
      } else if(s.index===gates.length) s.result='won';
    }
    return { s, switchTo, brake, steam, tick };
  }
  root.Rush = { createRun, stages, reach };
})(typeof module === 'object' ? module.exports : window);
