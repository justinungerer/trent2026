'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Rush: { createRun, stages, reach } } = require('./yard.js');

for (const [level,stage] of stages.entries()) {
  test(stage.title+' can be completed perfectly with human reaction delays',()=>{
    const run=createRun(level), s=run.s;
    for(let i=0;i<3000 && !s.result;i++) {
      const gate=s.gates[s.index], left=gate.at-s.distance;
      if(left<1.25) run.switchTo(gate.lane);
      if(left<.7 && gate.kind && !gate.cleared) run.steam();
      run.tick(.02);
    }
    assert.equal(s.result,'won');
    assert.equal(s.best,stage.gates.length);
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
  const run=createRun(1), s=run.s;
  const gate=s.gates[s.index=3];
  s.distance=gate.at-reach-.1;
  run.steam();
  assert.equal(gate.cleared,false);
  run.switchTo(0);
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
  const gate=s.gates[s.index=11];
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
