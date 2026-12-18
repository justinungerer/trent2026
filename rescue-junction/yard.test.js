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
  s.cleared=s.stage.goal-W;
  s.board[H-1].fill(1);
  s.board[H-1][4]=0;
  s.cells=[{x:0,y:0,color:3}];s.x=4;
  r.act('drop');
  assert.equal(s.lines,1);
  assert.equal(s.result,'won');
  assert.equal(s.cleared,s.stage.goal);
  assert.equal(r.act('drop'),false);
});
test('swap is limited and three preloaded rows appear only on train two',()=>{
  const r=fixed(1);
  assert.equal(r.s.board.flat().filter(Boolean).length,21);
  assert.ok(r.act('swap')); assert.ok(r.act('swap'));
  assert.equal(r.act('swap'),false);
  assert.equal(fixed(2).s.board.flat().filter(Boolean).length,0);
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
test('rescue train raises a row and ends if pushed through the roof',()=>{
  const r=fixed(2),s=r.s;
  s.loads=13;r.act('drop');
  assert.equal(s.board[15].filter(Boolean).length,7);
  wait(r,.5);
  s.loads=27;s.board[0][0]=1;r.act('drop');
  assert.equal(s.result,'lost');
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
      wait(r,.42);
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
  assert.ok(total>=420 && total<=600);
});