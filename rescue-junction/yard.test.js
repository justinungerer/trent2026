'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Rush: { createRun, stages, reach } } = require('./yard.js');

for (const [level,stage] of stages.entries()) {
  test(stage.title+' can be completed perfectly with human reaction delays',()=>{
    const run=createRun(level), s=run.s;
    for(let i=0;i<3000 && !s.result;i++) {
      if(s.phase==='tower') {
        if(i%26===0) {
          const threat=s.enemies.filter(e=>e.hp && e.x<840).sort((a,b)=>a.x-b.x)[0];
          if(threat) { run.switchTo(threat.lane); run.steam(); }
        }
        run.tick(.02);
        continue;
      }
      if(s.phase==='duel') {
        const b=s.boss;
        if(b.open && b.time<1.45) { run.switchTo(b.lane); run.steam(); }
        if(!b.open && b.time<1) run.switchTo(b.safe ?? (b.target+1)%3);
        run.tick(.02);
        continue;
      }
      const gate=s.gates[s.index], left=gate.at-s.distance;
      if(left<1.25) run.switchTo(gate.lane);
      if(left<.7 && gate.kind && !gate.cleared) run.steam();
      run.tick(.02);
    }
    assert.equal(s.result,'won');
    assert.equal(s.best,[14,21,15][level]);
    assert.equal(s.lives,3);
  });
  test(stage.title+' stops after three impacts',()=>{
    const run=createRun(level);
    for(let i=0;i<2000;i++) run.tick(.02);
    assert.equal(run.s.result,'lost');
    assert.equal(run.s.lives,0);
  });
}
test('brake is limited and does not stack',()=>{
  const run=createRun(0);
  run.brake(); run.brake(); run.tick(.05);
  assert.equal(run.s.brakes,1);
  assert.ok(run.s.distance<.02);
  for(let i=0;i<60;i++) run.tick(.05);
  run.brake();
  assert.equal(run.s.brakes,0);
});
test('steam needs the right track and range',()=>{
  const run=createRun(2), s=run.s;
  const gate=s.gates[s.index=3];
  s.distance=gate.at-reach-.1;
  run.steam();
  assert.equal(gate.cleared,false);
  run.switchTo(2);
  for(let i=0;i<14;i++) run.tick(.05);
  run.steam();
  assert.equal(gate.cleared,false);
});
test('last departure needs an explicit signal',()=>{
  const run=createRun(2), s=run.s;
  s.index=s.gates.length-1;
  s.distance=s.gates[s.index].at-.01;
  run.tick(.02);
  assert.equal(s.result,'lost');
});

test('both sidings are safe, but only the star track charges a shield',()=>{
  const run=createRun(0), s=run.s;
  function cross(i,lane) {
    s.index=i;
    s.position=s.lane=lane;
    s.distance=s.gates[i].at-.01;
    run.tick(.02);
  }
  const gate=s.gates[2];
  cross(2,3-gate.blocked-gate.lane);
  assert.equal(s.lives,3);
  assert.equal(s.stars,0);
  cross(6,s.gates[6].lane);
  cross(10,s.gates[10].lane);
  assert.equal(s.shield,true);
  cross(11,0);
  assert.equal(s.lives,3);
  assert.equal(s.shield,false);
});
test('a second blast clears the guard pair after a short cooldown',()=>{
  const run=createRun(2), s=run.s;
  const gate=s.gates[s.index=9];
  s.distance=gate.at-1;
  run.switchTo(gate.lane);
  run.steam();
  run.steam();
  assert.equal(gate.cleared,false);
  for(let i=0;i<6;i++) run.tick(.05);
  run.steam();
  assert.equal(gate.cleared,true);
});

test('only a successful late express dodge earns the close call bonus',()=>{
  const run=createRun(0), s=run.s;
  const gate=s.gates[s.index=2];
  s.position=s.lane=gate.blocked;
  s.distance=gate.at-.42;
  run.switchTo(gate.lane);
  for(let i=0;i<10;i++) run.tick(.05);
  assert.equal(s.score,700);
  assert.equal(s.lives,3);
});

test('tower whistle freezes the wave but lets Trent keep firing',()=>{
  const run=createRun(1),s=run.s;
  for(let i=0;i<40;i++) run.tick(.05);
  const before=s.clock;
  run.brake();
  run.tick(.05);
  assert.equal(s.clock,before);
  run.steam();
  assert.equal(s.stopped,1);
});
test('an armored train rejects early shots and punishes staying in its sights',()=>{
  const run=createRun(2),s=run.s;
  s.index=5;
  s.position=s.lane=0;
  s.distance=s.gates[5].at-.01;
  run.tick(.02);
  assert.equal(s.phase,'duel');
  run.steam();
  assert.equal(s.boss.hits,0);
  for(let i=0;i<36;i++) run.tick(.05);
  assert.equal(s.lives,2);
  assert.equal(s.boss.open,true);
});
