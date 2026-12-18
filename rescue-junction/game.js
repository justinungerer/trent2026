'use strict';

(function () {
  const runId = new URLSearchParams(location.search).get('runId');
  try {
    if (!runId || window.parent === window || !window.parent.TrentCampaign?.canOpenRescueJunction(window, runId)) return;
  } catch (error) {
    return;
  }

  const {W,H,stages,createRun,width}=window.Freight;
  const byId=id=>document.getElementById(id);
  const canvas=byId('map'), c=canvas.getContext('2d');
  const startSheet=byId('start-sheet');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art=['scene','inspection-yard','train','painted-trent-switch-atlas','lever'].map(name=>{
    const img=new Image();
    img.src='../switch-tower/art/'+name+'.webp';
    return img;
  });
  const palette=['','#ee7252','#ffbd4c','#67c8bb','#81a3ff','#d68ce9','#9ed364','#f58eaa','#bcdeed'];
  const icons={blast:'✹',freeze:'❄',bolt:'ϟ'};
  const names={blast:'Blast',freeze:'Frost',bolt:'Bolt'};
  const keys=['left','rotate','right','swap','drop'];
  const ox=14,oy=119,size=31;
  let run,mode,frame,last,held,repeat,lever,trent,pull,departure,notice,ttl,sparks;
  const sound=name=>window.TrentSfx?.play(name);
  function say(copy){
    notice=copy; ttl=1.5;
    byId('status').textContent=copy;
  }
  function effect(key,event){
    if(key==='rise'){say('Ice rising!');sound('rail');return;}
    if(key!=='lock'){sound(key==='rotate'?'lever':'knock');return;}
    const count=event.removed.length;
    sound(count?'bell':event.power?'whiz':'block');
    if(count || event.power) say((names[event.power]|| (event.lines>1?'Multi':'Clear'))+(count?' +'+count:''));
    if(!reduced) for(const p of event.removed){
      for(let i=0;i<4;i++) sparks.push({x:ox+(p.x+.5)*size,y:oy+(p.y+.5)*size,
        vx:Math.random()*180-90,vy:Math.random()*-140,color:palette[p.color],life:.43});
    }
  }
  function box(x,y,w,h,color){
    c.fillStyle=color; c.fillRect(x,y,w,h);
  }
  function label(str,x,y,font=16,color='#fff4d9',align='center'){
    c.font='bold '+font+'px system-ui';c.fillStyle=color;c.textAlign=align;c.fillText(str,x,y);
  }
  function tile(x,y,d,color,power){
    box(x+1,y+1,d-2,d-2,palette[color]);
    box(x+2,y+2,d-4,3,'#ffffff80');
    box(x+2,y+d-5,d-4,4,'#0d13264d');
    box(x+d-5,y+4,4,d-9,'#17223533');
    if(power){
      box(x+3,y+3,d-6,d-6,'#142536');
      label(icons[power],x+d/2,y+d*.74,d*.69,'#ffdf82');
    } else {
      box(x+d*.44,y+4,d*.12,d-8,'#ffffff35');
      box(x+3,y+d*.42,d-6,d*.13,'#ffffff35');
    }
  }
  function switches(){
    box(0,690,420,90,'#352931');
    box(0,690,420,5,'#bf8851');
    for(let i=0;i<5;i++){
      const x=55+i*79;
      box(x-29,704,58,72,'#101e2c');
      if(art[4].naturalWidth){
        c.save(); c.translate(x,774);
        c.rotate(i===lever ? .16-.48*Math.min(1,Math.max(0,(pull-.19)*5)) : .16);
        c.drawImage(art[4],0,0,340,663,-16,-67,35,70);c.restore();
      }
      box(x-25,773,50,4,lever===i?'#ffca75':'#68798b');
    }
    const walking=Math.abs(trent-(55+lever*79-26))>2;
    const pose=reduced?0:walking?1+Math.floor(pull*20)%3:pull<.59?4+Math.floor(Math.max(0,pull-.19)*10):0;
    if(art[3].naturalWidth)c.drawImage(art[3],pose%4*384,Math.floor(pose/4)*480,384,480,trent-38,678,82,103);
  }
  function render(){
    const s=run.s;
    c.setTransform(2,0,0,2,0,0);
    box(0,0,420,780,'#142639');
    const scene=art[s.level===1?1:0];
    if(scene.naturalWidth)c.drawImage(scene,-410,0,1300,730);
    box(0,0,420,780,'#08162966');
    box(0,0,420,107,'#091829ef');
    label('CHAPTER X    /    TRAIN 0'+(s.level+1),14,22,13,'#ffcd7d','left');
    label(s.stage.title,13,54,27,'#fff3da','left');
    label(s.cleared+' / '+s.stage.goal+' crates cleared',14,79,16,'#aedfdc','left');
    box(14,89,274,7,'#3a5364');
    box(14,89,274*Math.min(1,s.cleared/s.stage.goal),7,'#71e4bd');
    const shift=departure*departure*470;
    if(!reduced){
      const t=s.seconds+departure*1.85;
      for(let i=0;i<9;i++){
        const f=(i/9+t*.85)%1;
        c.beginPath();c.arc(391+shift-f*52,618-f*62,4+f*10,0,Math.PI*2);
        c.fillStyle='rgba(240,250,255,'+(.45*(1-f))+')';c.fill();
      }
    }
    c.save();c.translate(shift,0);
    box(8,113,291,508,'#bc8753');
    box(11,116,285,502,'#071529');
    s.board.forEach((r,j)=>r.forEach((color,i)=>{
      const x=ox+i*size,y=oy+j*size;
      if(color) tile(x,y,size,color);
      else box(x+1,y+1,size-2,size-2,j<2?'#302532':'#13283c');
    }));
    if(!s.result && !s.delay){
      const bottom=run.landing();
      c.strokeStyle='#ddffec';c.lineWidth=2;c.setLineDash([4,3]);
      for(const p of s.cells)c.strokeRect(ox+(s.x+p.x)*size+2,oy+(bottom+p.y)*size+2,size-4,size-4);
      c.setLineDash([]);
      for(const p of s.cells)tile(ox+(s.x+p.x)*size,oy+(s.y+p.y)*size,size,p.color,p.power);
    }
    for(const p of sparks)box(p.x,p.y,6,6,p.color);
    box(9,622,289,43,'#553931');
    for(let i=0;i<8;i++){
      box(12+i*36,625,33,36,'#966045');
      box(12+i*36,626,33,3,'#edb973');
    }
    box(0,664,320,7,'#1b1d28');
    for(const x of [39,68,225,254]){
      c.beginPath();c.arc(x,674,13,0,Math.PI*2);c.fillStyle='#101a26';c.fill();
      c.strokeStyle='#be9774';c.stroke();
      box(x-4,670,8,8,'#be9774');
    }
    if(art[2].naturalWidth)c.drawImage(art[2],286,606,137,84);
    c.restore();
    box(0,686,420,4,'#f2d298');
    box(305,119,110,475,'#0b1d30ed');
    const gold='#ffce83',mint='#87ebd2';
    label('NEXT',360,146,15,gold);
    for(const p of s.next)tile(360-width(s.next)*12+p.x*24,163+p.y*24,24,p.color,p.power);
    label('SCORE',360,248,13,gold);
    label(s.score,360,274,21);
    label('ROWS',360,309,13,gold);
    label(s.lines,360,333,20);
    label('SPECIALS',360,372,13,gold);
    ['✹ Blast','❄ Slow','ϟ Column'].forEach((v,i)=>label(v,360,402+i*29,16));
    if(s.level===2)label('Ice in '+(14-s.loads%14),360,504,17,s.loads%14>=11?'#ff9577':mint);
    if(s.slow)label('❄ '+Math.ceil(s.slow)+'s',360,531,17,mint);
    label(s.result==='won'?'All clear!':ttl>0?notice:clock(s.seconds),360,571,16,gold);
    switches();
  }
  function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
  function action(key){
    if(mode!=='play' || !run.act(key)) return;
    lever=keys.indexOf(key);pull=0;
    byId('swap').textContent='Swap '+run.s.swaps;
    byId('swap').disabled=!run.s.swaps;
  }
  function animate(now){
    if(mode!=='play')return;
    const dt=Math.min(.06,(now-last)/1000);last=now;
    ttl-=dt;pull+=dt;
    const dx=29+lever*79-trent;
    trent+=reduced?dx:Math.sign(dx)*Math.min(Math.abs(dx),1750*dt);
    for(const p of sparks){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=400*dt;}
    sparks=sparks.filter(p=>p.life>0);
    if(held && (repeat-=dt)<=0){action(held);repeat=.095;}
    run.tick(dt);
    const s=run.s, won=s.result==='won';
    if(won){
      if(!departure)sound('whistle');
      departure=reduced?1:Math.min(1,departure+dt/1.85);
    }
    render();
    if(!s.result || (won && departure<1)){frame=requestAnimationFrame(animate);return;}
    mode='result';held=null;
    byId('result-title').textContent=won?(s.level===2?'All trains away!':s.stage.title+' departed'):'Wagon full';
    byId('result-copy').textContent=s.cleared+' crates · '+s.score+' points · '+clock(s.seconds)+
      (won && s.level<2?' — '+stages[s.level+1].tip:'');
    byId('next').hidden=!won || s.level===2;
    byId('result-sheet').hidden=false;
    byId('result-title').focus();
  }
  function resume(){
    if(document.hidden || window.TrentOrientation.blocked(false))return;
    byId('pause-sheet').hidden=true;
    mode='play';last=performance.now();frame=requestAnimationFrame(animate);canvas.focus();
  }
  function begin(level){
    cancelAnimationFrame(frame);
    run=createRun(level,effect);
    lever=1;trent=108;pull=1;departure=ttl=0;sparks=[];held=null;
    startSheet.hidden=byId('result-sheet').hidden=true;
    byId('yard-ui').hidden=false;
    byId('swap').disabled=false;
    byId('swap').textContent='Swap '+run.s.swaps;
    window.parent.postMessage({type:'rescue-junction:ready',runId},location.origin);
    sound('whistle');render();resume();
  }
  function pause(){
    if(mode!=='play')return;
    mode='paused';held=null;cancelAnimationFrame(frame);
    byId('pause-sheet').hidden=false;byId('resume').focus();
  }
  byId('level').onchange=()=>{byId('tip').textContent=stages[byId('level').selectedIndex].tip;};
  byId('level').onchange();
  byId('start').onclick=()=>begin(byId('level').selectedIndex);
  byId('next').onclick=()=>begin(run.s.level+1);
  byId('retry').onclick=byId('restart').onclick=()=>begin(run.s.level);
  for(const key of keys){
    const el=byId(key);
    el.onpointerdown=e=>{
      el.setPointerCapture(e.pointerId);
      action(key);
      if(key==='left'||key==='right'){held=key;repeat=.25;}
    };
    el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{if(held===key)held=null;};
    el.onclick=e=>{if(!e.detail)action(key);};
  }
  canvas.onpointerdown=e=>{
    const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/420,r.height/780);
    const x=(e.clientX-r.left-r.width/2)/scale+210,y=(e.clientY-r.top-r.height/2)/scale+390;
    if(x>=0 && x<420 && y>=690 && y<=780) action(keys[Math.max(0,Math.min(4,Math.round((x-55)/79)))]);
  };
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape'){if(mode==='play')pause();else if(mode==='paused')resume();return;}
    const key={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'drop',Space:'drop',KeyS:'swap'}[e.code];
    if(mode==='play' && key){e.preventDefault();if(!e.repeat || ['left','right'].includes(key))action(key);}
  });
  byId('pause').addEventListener('click', pause);
  byId('resume').addEventListener('click', resume);
  byId('done').addEventListener('click', () => {
    window.parent.postMessage({ type: 'rescue-junction:complete', runId }, location.origin);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.TrentOrientation.subscribe(() => {
    if (window.TrentOrientation.blocked(false)) pause();
  });
  function syncSafeArea() {
    const root = document.documentElement.style;
    const parent = window.frameElement?.parentElement;
    if (!parent) return;
    const style = window.parent.getComputedStyle(parent);
    for (const side of ['top', 'right', 'bottom', 'left']) {
      const name = '--yard-safe-' + side;
      const value = style.getPropertyValue(name).trim();
      if (root.getPropertyValue(name) !== value) root.setProperty(name, value);
    }
  }

  window.addEventListener('resize', syncSafeArea);
  syncSafeArea();
  canvas.tabIndex = 0;
  byId('locked').hidden = true;
  startSheet.hidden = false;
})();
