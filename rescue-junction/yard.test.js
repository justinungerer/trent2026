'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Freight:{createRun,stages,W,H,width}}=require('./yard');
const fixed=level=>createRun(level,()=>{},()=>0);
function wait(run,seconds){
  for(let i=0;i<Math.round(seconds*50);i++)run.tick(.02);
}
test('turns preserve the special crate and kick safely at the wall',()=>{
  const r=fixed(0),s=r.s;
  s.cells=Array.from({length:4},(_,y)=>({x:0,y,color:1,power:y===0?'blast':undefined}));
  s.x=8;
  assert.ok(r.act('rotate'));
  assert.equal(s.x,5);
  assert.equal(s.cells[0].power,'blast');
  assert.equal(r.landing(),H-1);
});
test('a completed load clears nine crates and sends only its train away',()=>{
  const r=fixed(0),s=r.s;
  s.route=s.stage.ends.length-1;s.cleared=s.stage.goal-W;
  s.board[H-1].fill(1);
  s.board[H-1][4]=0;
  s.cells=[{x:0,y:0,color:3}];s.x=4;
  r.act('drop');
  assert.equal(s.lines,1);
  assert.equal(s.result,'won');
  assert.equal(s.cleared,s.stage.goal);
  assert.equal(r.act('drop'),false);
});
test('swap is limited and ice builds up on later levels',()=>{
  const r=fixed(1);
  assert.equal(r.s.board.flat().filter(Boolean).length,7);
  assert.ok(r.act('swap')); assert.ok(r.act('swap'));
  assert.equal(r.act('swap'),false);
  assert.equal(fixed(2).s.board.flat().filter(Boolean).length,21);
});
test('blast, bolt and freeze activate when the marked crate lands',()=>{
  for(const power of ['blast','bolt','freeze']){
    const r=fixed(0),s=r.s;
    s.board[15][4]=s.board[14][4]=s.board[13][3]=s.board[13][5]=1;
    s.cells=[{x:0,y:0,color:1,power}];s.x=4;
    r.act('drop');
    assert.equal(s.cleared,{blast:4,bolt:3,freeze:0}[power]);
    if(power==='freeze'){
      assert.equal(s.slow,12);
      wait(r,1);assert.equal(s.y,0);
    }
  }
});
test('guard warnings allow a counter and missed guards queue steel until lock',()=>{
  const r=fixed(2),s=r.s;
  wait(r,6.2);
  assert.ok(r.act('guard0'));
  assert.equal(s.pressure,5);
  s.guards[0].active=true;s.guards[0].wait=.01;
  r.tick(.02);
  assert.equal(s.junk,3);
  r.act('drop');
  assert.equal(s.board.at(-1).filter(v=>v===9).length,3);
});
test('steam removes cargo, cancels sabotage and does not spend the falling piece',()=>{
  const r=fixed(2),s=r.s;
  s.junk=3;s.guards[0].active=true;
  assert.ok(!r.act('steam'));
  s.pressure=100;
  const cells=s.cells;
  assert.ok(r.act('steam'));
  assert.equal(s.cleared,21);
  assert.equal(s.pressure,0);
  assert.equal(s.junk,0);
  assert.equal(s.guards[0].active,false);
  assert.equal(s.cells,cells);
});
test('final signal stops play until the player pulls',()=>{
  const r=fixed(2),s=r.s;
  s.cleared=s.stage.goal-5;s.route=s.stage.ends.length-1;s.pressure=100;
  r.act('steam');
  assert.equal(s.signal,true);
  assert.ok(!r.act('drop'));
  assert.equal(s.result,'');
  assert.ok(r.act('steam'));
  assert.equal(s.result,'won');
});
test('single rows crack armor, multi-clears destroy it',()=>{
  for(const count of [1,2]){
    const r=fixed(0),s=r.s;
    s.cells=[];
    for(let y=0;y<count;y++){
      s.board[15-y].fill(1);
      s.board[15-y][0]=9;
      s.board[15-y][4]=0;
      s.cells.push({x:0,y,color:3});
    }
    s.x=4;r.act('drop');
    assert.equal(s.cleared,count===1?8:18);
    assert.equal(s.board[15][0],count===1?10:0);
  }
});
test('all levels overflow without input',()=>{
  for(const level of stages.keys()){
    const r=fixed(level);wait(r,300);assert.equal(r.s.result,'lost');
  }
});

// Choose a low, even landing with few holes. Use only legal controls to play it.
function choose(r){
  const s=r.s;
  let best=Infinity,plan;
  for(let turns=0;turns<4;turns++){
    for(let x=0;x<=W-width(s.cells);x++){
      let y=s.y;
      const fits=y=>s.cells.every(p=>y+p.y<H && !s.board[y+p.y][x+p.x]);
      if(!fits(y))continue;
      while(fits(y+1))y++;
      const grid=s.board.map(row=>row.slice());
      for(const p of s.cells)grid[y+p.y][x+p.x]=1;
      const rows=grid.filter(row=>!row.every(Boolean));
      let last=0,cost=0;
      for(let i=0;i<W;i++){
        const top=rows.findIndex(row=>row[i]);
        const height=top===-1?0:rows.length-top;
        cost+=height+height*height*.12+(i?Math.abs(height-last)*.7:0);
        if(height)cost+=rows.slice(top).filter(row=>!row[i]).length*8;
        last=height;
      }
      if(cost<best){best=cost;plan={x,turns};}
    }
    r.act('rotate');
  }
  return plan;
}
test('a paced player can dispatch all trains using ordinary placements',t=>{
  let total=0;
  for(const level of stages.keys()){
    let seed=391;
    const r=createRun(level,()=>{},()=>((seed=seed*16807%2147483647)/2147483647)),s=r.s;
    while(!s.result && s.loads<150){
      if(s.signal){r.act("steam");break;}
      if(s.delay>.42)wait(r,s.delay+.02);
      for(const i of [0,1])r.act("guard"+i);
      if(s.pressure===100 && !s.delay)r.act("steam");
      wait(r,.42);
      if(s.result || s.signal)continue;
      const plan=choose(r);
      for(let i=0;i<plan.turns;i++)r.act('rotate');
      for(let i=0;i<W && s.x!==plan.x;i++)r.act(s.x<plan.x?'right':'left');
      wait(r,2.58);
      if(!s.delay)r.act('drop');
    }
    t.diagnostic(s.stage.title+' '+s.loads+' loads, '+s.seconds.toFixed(1)+' seconds');
    total+=s.seconds;
    assert.equal(s.result,'won');
  }
  // Compare play time per crate against the original 579-crate campaign.
  const normalized=total*579/stages.reduce((sum,stage)=>sum+stage.goal,0);
  assert.ok(normalized>=420 && normalized<=600);
});
test('a large cascade carries through two dispatches without another drop',()=>{
  const r=fixed(0),s=r.s;
  s.cleared=26;
  for(let y=12;y<16;y++)s.board[y].fill(1);
  s.cells=[{x:0,y:0,color:1,power:'blast'}];
  s.x=0;
  r.act('drop');
  assert.equal(s.route,1);
  assert.equal(r.act('drop'),false);
  wait(r,2.3);
  assert.equal(s.route,2);
  assert.ok(s.transit>0);
});
test('falling columns can complete a second row after the first clear',()=>{
  const r=fixed(0),s=r.s;
  s.board[15].fill(1);s.board[15][0]=0;
  for(let x=0;x<W;x++)s.board[x%2?13:14][x]=1;
  s.x=0;s.cells=[{x:0,y:0,color:2}];
  s.board[14][0]=s.board[13][0]=0;
  s.cells.push({x:0,y:1,color:2});
  r.act('drop');
  assert.equal(s.lines,2);
  assert.equal(s.cleared,18);
  assert.equal(s.board.flat().filter(Boolean).length,0);
});
test('each campaign attempt restores the earned quiz rewards',()=>{
  for(const level of stages.keys()){
    for(const bonus of [0,1,2,3]){
      const {s}=createRun(level,()=>{},Math.random,bonus);
      assert.equal(s.swaps,3-level+(bonus?2:0));
      assert.equal(s.pressure,[0,0,50,100][bonus]);
    }
  }
});


test('bone is earned on landing, persists through a checkpoint and clears two rows once',()=>{
  const r=fixed(0),s=r.s;
  assert.equal(r.act('mac'),false);
  s.cells=[{x:0,y:0,color:2,power:'bone'}];
  r.act('drop');wait(r,.3);
  const post=r.snapshot();
  s.bone=false;r.restore(post);
  for(let y=H-3;y<H;y++)s.board[y][0]=9;
  assert.equal(r.act('mac'),true);
  assert.equal(s.board.flat().filter(Boolean).length,1);
  wait(r,.6);assert.equal(r.act('mac'),false);
});
test('Mack stops only the first unattended guard',()=>{
  const r=fixed(2),s=r.s;
  for(const expected of [0,3]){
    s.guards[0].wait=.01;r.tick(.02);
    assert.equal(s.guards[0].active,true);
    s.guards[0].wait=.01;r.tick(.02);
    assert.equal(s.junk,expected);assert.equal(s.macSave,false);
  }
});
test('a power clears one end of a pallet and loosens only its connected cargo',()=>{
  const r=fixed(0),s=r.s;
  s.board[H-3][0]=s.board[H-2][0]=s.board[H-1][0]=11;
  s.board[H-4][W-1]=11;s.bone=true;r.act('mac');
  assert.equal(s.board[H-1][0],10);assert.equal(s.board[H-1][W-1],11);
});
