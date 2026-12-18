'use strict';
(function(root){
  const W=9,H=16;
  const stages=[
    {title:'Parcel Local',goal:144,speed:.54,tip:'Start with an empty wagon. Complete rows to unload nine crates at a time.'},
    {title:'Frost Freight',goal:189,speed:.38,tip:'Three rows of ice are already aboard. Fill the gaps or blast them clear.'},
    {title:'Rescue Express',goal:243,speed:.28,tip:'Clear the line to Buddy. A new row rises every 14 loads. Watch the countdown.'}
  ];
  const shapes=['111/010','11/11','100/111','011/110','1111','11/10','111','001/111','110/011','11'];
  const width=cells=>1+Math.max(...cells.map(p=>p.x));
  const row=()=>Array(W).fill(0);
  function createRun(level,notify=()=>{},random=Math.random){
    const stage=stages[level];
    const s={level,stage,board:Array.from({length:H},row),result:'',seconds:0,cleared:0,loads:0,
      slow:0,lines:0,score:0,combo:0,swaps:3-level,delay:0};
    let bag=[],gravity=0,ground=0,serial=0;
    function piece(){
      if(!bag.length) bag=shapes.map((_,i)=>i);
      const type=bag.splice(Math.floor(random()*bag.length),1)[0],cells=[];
      shapes[type].split('/').forEach((line,y)=>[...line].forEach((bit,x)=>{
        if(bit==='1') cells.push({x,y,color:type%7+1});
      }));
      if(++serial%5===0) cells[0].power=['blast','freeze','bolt'][(serial/5-1)%3];
      return cells;
    }
    function fits(cells,x,y){
      return cells.every(p=>x+p.x>=0 && x+p.x<W && y+p.y>=0 && y+p.y<H && !s.board[y+p.y][x+p.x]);
    }
    function spawn(){
      s.cells=s.next;
      s.next=piece();
      s.x=Math.floor((W-width(s.cells))/2);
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
    // Count a crate once even if a special hits a completed row.
    function lock(){
      s.loads++;
      let special,lines=0;
      const removed=[];
      for(const p of s.cells){
        const x=s.x+p.x,y=s.y+p.y;
        s.board[y][x]=p.color;
        if(p.power) special={x,y,power:p.power};
      }
      if(special?.power==='freeze') s.slow=12;
      if(special && special.power!=='freeze'){
        s.board.forEach((r,y)=>{
          const full=r.every(Boolean);
          if(full) lines++;
          r.forEach((color,x)=>{
            if(color && (full || (special.power==='bolt' ? special.x===x :
              Math.abs(x-special.x)<=1 && Math.abs(y-special.y)<=1))){
              removed.push({x,y,color});
              r[x]=0;
            }
          });
        });
        for(let x=0;x<W;x++){
          const column=s.board.map(r=>r[x]).filter(Boolean);
          for(let y=H-1;y>=0;y--) s.board[y][x]=column.pop()||0;
        }
      }
      s.board=s.board.filter((r,y)=>{
        if(!r.every(Boolean)) return true;
        lines++;
        r.forEach((color,x)=>removed.push({x,y,color}));
        return false;
      });
      while(s.board.length<H) s.board.unshift(row());
      s.lines+=lines;
      s.cleared+=removed.length;
      s.combo=removed.length?s.combo+1:0;
      s.score+=removed.length*10*Math.max(1,lines)+Math.max(0,s.combo-1)*50;
      notify('lock',{removed,power:special?.power,lines});
      s.delay=removed.length ? .38 : .16;
      if(s.cleared>=stage.goal){ s.result='won'; return; }
      if(level===2 && s.loads%14===0){ raise(); notify('rise'); }
      if(!s.result) spawn();
    }
    function act(key){
      if(s.result || s.delay>0) return false;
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
      s.seconds+=dt;
      s.slow=Math.max(0,s.slow-dt);
      if(s.delay>0){ s.delay=Math.max(0,s.delay-dt); return; }
      if(!fits(s.cells,s.x,s.y+1)){
        ground+=dt;
        if(ground>=.42) lock();
      } else {
        gravity+=dt;
        if(gravity>=stage.speed*(s.slow?2:1)){ gravity=0; s.y++; }
      }
    }
    if(level===1) for(let i=0;i<3;i++) raise();
    s.next=piece();
    spawn();
    return {s,act,tick,landing};
  }
  root.Freight={W,H,stages,createRun,width};
})(typeof module==='object'?module.exports:window);