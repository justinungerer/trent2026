'use strict';
(function(root){
  const W=9,H=16;
  const stages=[
    {title:'Clear the Points',ends:[27,63,99,144,180],speed:.55,
      routes:['East line','West line','Frozen points','Main junction','Shunting siding'],
      tip:'Dispatch four trains, then clear the shunting siding. Break ice with two clears.'},
    {title:'The Switch Tower',ends:[27,54,81,108,144,174,210,246],speed:.43,
      routes:['Freight','Coal run','Steel cargo','Ice freight','Express','Guard patrol','Depot line','Rotary crane'],
      tip:'Dispatch seven trains, then clear the rotary crane. Clear ice and steel twice. Tap guards to stop sabotage. Mack catches one you miss.'},
    {title:'Rescue Express',ends:[72,162,225,288],speed:.36,
      routes:['Service spur','Departure track','Rescue line','Crosswind spur'],
      tip:'Clear all four routes. Tap guards on both sides. At the last signal, tap Pull to send the train to Buddy.'}
  ];
  for(const stage of stages)stage.goal=stage.ends.at(-1);
  const powers=[
    ['blast','freeze','coal','bolt'],
    ['coal','blast','fire','gear','bolt','flare','freeze'],
    ['fire','coal','bolt','flare','blast','gear','freeze']
  ];
  const shapes=['111/010','11/11','100/111','011/110','1111','11/10','111','001/111','110/011','11'];
  const width=cells=>1+Math.max(...cells.map(p=>p.x));
  const row=()=>Array(W).fill(0);
  function createRun(level,notify=()=>{},random=Math.random,bonus=0){
    const stage=stages[level];
    const s={level,stage,board:Array.from({length:H},row),result:'',seconds:0,cleared:0,loads:0,
      bone:false,macSave:true,route:0,version:0,pressure:[0,0,50,100][bonus],transit:0,signal:false,junk:0,
      guards:[{wait:6,active:false},{wait:5,active:false}],
      slow:0,lines:0,score:0,combo:0,swaps:3-level+(bonus?2:0),delay:0};
    let bag=[],gravity=0,ground=0,serial=0;
    function piece(){
      if(!bag.length) bag=shapes.map((_,i)=>i);
      const type=bag.splice(Math.floor(random()*bag.length),1)[0],cells=[];
      shapes[type].split('/').forEach((line,y)=>[...line].forEach((bit,x)=>{
        if(bit==='1') cells.push({x,y,color:type%7+1});
      }));
      serial++;
      const pool=powers[level];
      const cadence=level===2 && s.route>=2?3:level===0?5:4;
      if(serial%cadence===0)cells[0].power=pool[(Math.floor(serial/cadence)-1)%pool.length];
      if(level===1 && s.route===1 && serial%3===0)cells[0].power='coal';
      if((level===1 && s.route===2) || (level===2 && s.route===1)){
        if(serial%2===0)cells.at(-1).color=9;
      }else if((level===0 && s.route===2 || level===1 && s.route===3 || level===2) && serial%2===0){
        cells.at(-1).color=8;
      }
      if(serial%13===6)cells[0].power='bone';
    if(level && serial%(level===1?19:14)===10){
      // A double-width pallet. The bracing splits into ordinary cargo after one hit.
      return Array.from({length:8},(_,i)=>({x:i%4,y:i>>2,color:11}));
    }
    return cells;
    }
    function fits(cells,x,y){
      return cells.every(p=>x+p.x>=0 && x+p.x<W && y+p.y>=0 && y+p.y<H && !s.board[y+p.y][x+p.x]);
    }
    function spawn(){
      s.cells=s.next;
      s.next=s.after;
      s.after=piece();
      s.x=Math.floor((W-width(s.cells))/2);
      if(s.route===stage.ends.length-1){
        // The crane loads from alternating ends. Fall back to the middle on a high stack.
        const edge=s.loads%2?0:W-width(s.cells);
        if(fits(s.cells,edge,0))s.x=edge;
      }
      s.y=gravity=ground=0;
      if(!fits(s.cells,s.x,0)) s.result='lost';
    }
    function raise(){
      if(s.board[0].some(Boolean)){ s.result='lost'; return; }
      s.board.shift();
      const hole=Math.floor(random()*(W-1));
      s.board.push(row().map((_,x)=>x===hole || x===hole+1?0:8));
    }
    function landing(){
      let y=s.y;
      while(fits(s.cells,s.x,y+1)) y++;
      return y;
    }
    function settle(){
      for(let x=0;x<W;x++){
        const stack=s.board.map(r=>r[x]).filter(Boolean);
        for(let y=H-1;y>=0;y--) s.board[y][x]=stack.pop()||0;
      }
    }
    function warnGuards(dt){
      if(!level || (level===1 && s.route<3)) return;
      const count=level===2 && s.route>0 ? 2 : 1;
      for(let i=0;i<count;i++){
        const guard=s.guards[i];
        guard.wait-=dt;
        if(guard.wait>0) continue;
        if(!guard.active){
          guard.active=true;
          guard.wait=level===1?5:s.route===2?3.1:4;
          guard.duration=guard.wait;guard.warned=true;
          notify('warning',i);
        }else{
          guard.active=false;
          guard.wait=11-level*2;
          if(s.macSave && guard.warned){
          s.macSave=false;notify('chase',i);continue;
        }
        s.junk=Math.min(6,s.junk+3);
          notify('sabotage');
        }
      }
    }
    function repel(i){
      const g=s.guards[i];
      if(!g.active || s.result || s.signal) return false;
      g.active=false;g.warned=false;
      g.wait=level===1?13:9-s.route;
      s.score+=75;
      s.pressure=Math.min(100,s.pressure+5);
      notify('repel',i);
      return true;
    }
    function advance(){
      if(s.cleared<stage.ends[s.route])return;
      const last=s.route===stage.ends.length-1;
      if(level===2){
        if(last){
          s.signal=true;
          s.guards.forEach(g=>g.active=false);
          notify('signal');
          return;
        }
        s.route++;
        s.delay=1.25;
        notify('phase');
      }else if(last){
        s.result='won';
      }else{
        s.route++;
        s.transit=2.2;
        s.delay=2.2;
        notify('dispatch');
      }
    }
    // Ice and steel crack on a single line. Explosions and multiple lines
    // bypass that armor. Recheck after each collapse for chain reactions.
    function resolve(special){
      const power=special?.power, steam=power==='steam';
      const removed=[], waves=[];
      let lines=0;
      if(power==='bone')s.bone=true;
      if(power==='freeze')s.slow=12;
      if(power==='gear')s.swaps++;
      if(power==='coal')s.pressure+=30;
      if(steam){
        s.pressure=0;
        s.junk=0;
        for(const g of s.guards){g.active=false;g.wait=12;}
      }
      let first=true;
      while(true){
        const full=s.board.map(r=>r.every(Boolean));
        const n=full.filter(Boolean).length;
        const before=removed.length;
        const split=[];
        if(n)lines+=n;
        s.board.forEach((r,y)=>r.forEach((color,x)=>{
          if(!color)return;
          const hit=first && special && (
            (power==='mac'&&y>=H-2) ||
            (steam && (y>=H-(level===2?3:2) || (level===2 && color===8))) ||
            (power==='blast' && Math.abs(x-special.x)<=1 && Math.abs(y-special.y)<=1) ||
            (power==='bolt' && x===special.x) ||
            (power==='flare' && y===special.y) ||
            (power==='fire' && (color===8 || (x===special.x && y>=special.y)))
          );
          if(!full[y] && !hit)return;
          if(color===11)split.push([x,y]);
        if(!hit && n===1 && (color===8 || color===9)){r[x]=10;return;}
          removed.push({x,y,color,wave:waves.length});
          r[x]=0;
        }));
        // Break only the contiguous frame struck by this wave.
        if(split.length){
          for(const [x,y] of split){
            for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
              if(s.board[v]?.[u]!==11)continue;
              s.board[v][u]=10;split.push([u,v]);
            }
          }
          notify('split');
        }
        if(removed.length===before && !n)break;
        waves.push(removed.length-before);
        settle();
        first=false;
      }
      s.lines+=lines;
      s.cleared+=removed.length;
      s.combo=removed.length?s.combo+1:0;
      const chain=Math.max(0,waves.length-1);
      s.score+=removed.length*10*Math.max(1,lines)+Math.max(0,s.combo-1)*50+chain*100;
      s.pressure=Math.min(100,s.pressure+(steam?0:[0,10,25,45,75][Math.min(4,lines)]+chain*12+Math.floor(removed.length/3)));
      s.delay=removed.length ? .38+.13*chain : .16;
      s.version++;
      notify('lock',{removed,power,lines,chain,special});
      advance();
    }
    function lock(){
      s.loads++;
      let special;
      for(const p of s.cells){
        const x=s.x+p.x,y=s.y+p.y;
        s.board[y][x]=p.color;
        if(p.power)special={x,y,power:p.power};
      }
      resolve(special);
      if(s.result || s.signal)return;
      if(s.junk){
        // The sabotage penalty lands only between pieces, never on a falling load.
        if(s.board[0].some(Boolean)){s.result='lost';return;}
        s.board.shift();
        const first=Math.floor(random()*W);
        s.board.push(row().map((_,i)=>(i+W-first)%W<s.junk?9:0));
        s.junk=0;
        notify('rise');
      }
      spawn();
      if(s.result==='lost' && s.pressure===100){
        s.result='';
        resolve({power:'steam'});
        if(!s.signal && !s.result && !fits(s.cells,s.x,0))s.result='lost';
        notify('save');
      }
    }
    function act(key){
      if(s.result)return false;
      if(key==='guard0'||key==='guard1')return repel(Number(key.at(-1)));
      if(s.signal){
        if(key!=='steam')return false;
        s.signal=false;
        s.result='won';
        notify('pull');
        return true;
      }
      if(s.delay>0)return false;
      if(key==='mac'){
        if(!s.bone)return false;
        s.bone=false;resolve({power:'mac'});notify('lever');return true;
      }
      if(key==='steam'){
        if(s.pressure<100)return false;
        resolve({power:'steam'});
        return true;
      }
      if(key==='drop'){ s.y=landing(); lock(); return true; }
      if(key==='swap'){
        const x=Math.min(s.x,W-width(s.next));
        if(!s.swaps || !fits(s.next,x,s.y)) return false;
        [s.cells,s.next]=[s.next,s.cells];
        s.x=x;
        s.swaps--;
      } else if(key==='rotate'){
        const maxY=Math.max(...s.cells.map(p=>p.y));
        const rotated=s.cells.map(p=>({...p,x:maxY-p.y,y:p.x}));
        const kick=[[0,0],[-1,0],[1,0],[-2,0],[2,0],[-3,0],[0,-1],[0,-2],[0,-3]]
          .find(([dx,dy])=>fits(rotated,s.x+dx,s.y+dy));
        if(!kick) return false;
        s.x+=kick[0]; s.y+=kick[1]; s.cells=rotated;
      } else {
        const dx=key==='left'?-1:key==='right'?1:0;
        if(!dx || !fits(s.cells,s.x+dx,s.y)) return false;
        s.x+=dx;
      }
      notify(key);
      return true;
    }
    function tick(dt){
      if(s.result) return;
      if(s.signal)return;
      s.seconds+=dt;
      s.transit=Math.max(0,s.transit-dt);
      s.slow=Math.max(0,s.slow-dt);
      if(s.delay>0){
        s.delay=Math.max(0,s.delay-dt);
        // A large cascade can pay for two routes. Show each departure in order.
        if(!s.delay && s.cleared>=stage.ends[s.route])advance();
        return;
      }
      warnGuards(dt);
      if(!fits(s.cells,s.x,s.y+1)){
        ground+=dt;
        if(ground>=.42) lock();
      } else {
        gravity+=dt;
        if(gravity>=stage.speed*(1-.18*s.cleared/stage.goal)*(level===1 && s.route===4 ? .77 : 1)*(s.slow?2:1)){ gravity=0; s.y++; }
      }
    }
    for(let i=0;i<[0,1,3][level];i++)raise();
    s.next=piece();
    s.after=piece();
    spawn();
    function snapshot(){
    return {route:s.route,state:JSON.stringify({s,bag,gravity,ground,serial})};
  }
  function restore(post){
    const saved=JSON.parse(post.state);
    Object.assign(s,saved.s,{stage});
    ({bag,gravity,ground,serial}=saved);
  }
  return {s,act,tick,landing,snapshot,restore};
  }
  root.Freight={W,H,stages,createRun,width};
})(typeof module==='object'?module.exports:window);