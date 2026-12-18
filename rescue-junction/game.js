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
  const canvas=byId('map');
  let c=canvas.getContext('2d');
  const layers=new Map();
  let revision=0,visualY=0,spin=0;
  const startSheet=byId('start-sheet');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art=['scene','inspection-yard','train','painted-trent-switch-atlas','lever'].map(name=>{
    const img=new Image();
    img.onload=()=>revision++;
    img.src='../switch-tower/art/'+name+'.webp';
    return img;
  });
  const palette=['','#ee7252','#ffbd4c','#67c8bb','#81a3ff','#d68ce9','#9ed364','#f58eaa','#bcdeed'];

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
        vx:Math.random()*180-90,vy:Math.random()*-140,color:p.color,life:.43});
    }
  }
  function box(x,y,w,h,color){
    c.fillStyle=color; c.fillRect(x,y,w,h);
  }
  function label(str,x,y,font=16,color='#fff4d9',align='center'){
    c.font='bold '+font+'px Arial, sans-serif';c.fillStyle=color;c.textAlign=align;c.fillText(str,x,y);
  }
  // Paint each cargo face once at four times its logical size.
  const sprites={};
  const freightArt={
    wagon:'white-rail/art/painted-rail-freight-wagon',
    lamp:'white-rail/art/painted-spur-lantern',
    chest:'chimney-road/art/painted-roof-crate',
    parcel:'shelf-escape/art/props/wood-crate',
    frame:'switch-tower/art/board',
    engine:'switch-tower/art/painted-train-atlas',
    steam:'switch-tower/art/painted-engine-steam',
    driver:'switch-tower/art/painted-drive-wheel',
    wheel:'switch-tower/art/painted-tender-wheel',
    rod:'switch-tower/art/painted-coupling-rod',
    bridge:'switch-tower/art/painted-yard-trestle',

  };
  const faces=[];
  for(const [key,path] of Object.entries(freightArt)){
    const img=sprites[key]=new Image();
    img.onload=()=>{faces.length=0;revision++;};
    img.src='../'+path+'.webp';
  }
  function paint(key,...args){
    const img=sprites[key];
    if(img.naturalWidth)c.drawImage(img,...args);
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'#ffb33200');
    box(x-r,y-r,r*2,r*2,g);
  }
  function panel(x,y,w,h,a,b,edge='#c39459',radius=7){
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,a);g.addColorStop(1,b);
    c.beginPath();c.roundRect(x,y,w,h,radius);
    c.fillStyle=g;c.fill();c.strokeStyle=edge;c.lineWidth=1.4;c.stroke();
  }
  function face(color){
    if(faces[color])return faces[color];
    const f=document.createElement('canvas');
    f.width=f.height=128;
    const ctx=f.getContext('2d');
    ctx.beginPath();ctx.roundRect(2,2,124,124,12);ctx.clip();
    ctx.fillStyle=palette[color];ctx.fillRect(0,0,128,128);
    const img=color===8?sprites.chest:sprites.parcel;
    if(img.naturalWidth){
      const w=img.naturalWidth,h=img.naturalHeight;
      ctx.globalCompositeOperation='luminosity';
      ctx.globalAlpha=color===8 ? .58 : .42;
      if(color===8)ctx.drawImage(img,.08*w,.08*h,.84*w,.91*h,0,0,128,128);
      else ctx.drawImage(img,.035*w,.24*h,.59*w,.66*h,0,0,128,128);
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    const glaze=ctx.createLinearGradient(0,0,25,125);
    glaze.addColorStop(0,'#fffbd18a');glaze.addColorStop(.35,'#fffce700');glaze.addColorStop(1,'#10132a50');
    ctx.fillStyle=glaze;ctx.fillRect(0,0,128,128);
    ctx.strokeStyle='#fff7cb99';ctx.lineWidth=4;ctx.strokeRect(6,6,116,116);
    if(color!==8){
      ctx.fillStyle='#fff1b779';
      ctx.fillRect(88,6,10,116);ctx.fillRect(6,27,116,9);
    }
    return faces[color]=f;
  }
  function medallion(power,x,y,r){
    c.save();c.translate(x,y);c.scale(r/12,r/12);
    const tint={blast:'#fa6938',freeze:'#4fcaff',bolt:'#f1b333'}[power];
    c.beginPath();c.arc(0,0,11,0,Math.PI*2);
    c.fillStyle='#092037';c.fill();c.strokeStyle=tint;c.lineWidth=2;c.stroke();
    c.fillStyle=tint;c.strokeStyle=tint;c.lineWidth=1.6;
    if(power==='freeze'){
      for(let i=0;i<6;i++){
        c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,-8);
        c.moveTo(-2.6,-5);c.lineTo(0,-3);c.lineTo(2.6,-5);c.stroke();
      }
    }else if(power==='blast'){
      c.beginPath();
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,d=i%2?4:9;
        c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
      }
      c.fill();
    }else c.fill(new Path2D('M1 -9 L-6 2 H-1 L-3 9 L6 -2 H1 L5 -9Z'));
    c.restore();
  }
  function tile(x,y,d,color,power){
    c.drawImage(face(color),x,y,d,d);
    if(power)medallion(power,x+d/2,y+d/2,d*.44);
  }
  function engine(shift,time){
    if(!sprites.engine.naturalWidth){
      if(art[2].naturalWidth)c.drawImage(art[2],274,594,148,93);
      return;
    }
    c.save();c.translate(258,584);c.scale(.222,.222);
    const img=sprites.engine,w=img.naturalWidth/2,h=img.naturalHeight/2;
    const f=reduced?0:Math.floor(shift/18)%4;
    const gear=['driver','wheel','rod'].every(k=>sprites[k].naturalWidth);
    c.save();
    if(gear){
      c.beginPath();c.rect(0,0,w,h);c.rect(258,334,348,116);c.rect(41,389,166,59);c.clip('evenodd');
    }
    c.drawImage(img,f%2*w,Math.floor(f/2)*h,w,h,0,0,w,h);c.restore();
    if(gear){
      const angle=shift/13;
      for(const x of [78,172,312,431,552]){
        const big=x>200,d=big?120:65;
        c.save();c.translate(x,big?390:417);c.rotate(angle*(big?1:1.85));
        paint(big?'driver':'wheel',-d/2,-d/2,d,d);c.restore();
      }
      for(const x of [312,431])paint('rod',x-10+17*Math.cos(angle),379+17*Math.sin(angle),140,22);
    }
    glow(676,257,116,'#ffe297bb');
    if(!reduced)for(let i=0;i<5;i++){
      const age=(time*.62+i/5)%1;
      const d=110+age*270;
      c.globalAlpha=Math.sin(age*Math.PI)*.7;
      paint('steam',620-d*.67-age*132,122-age*245,d,d*.45);
    }
    c.restore();
  }
  function switches(){
    const wood=sprites.chest;
    box(0,686,420,94,'#352931');
    for(let i=0;i<5;i++)paint('chest',.08*wood.naturalWidth,.12*wood.naturalHeight,
      wood.naturalWidth*.84,wood.naturalHeight*.88,84*i,686,84,94);
    box(0,686,420,94,'#170e0b80');
    for(let i=0;i<5;i++){
      const x=55+i*79;
      panel(x-28,700,56,77,'#171a1e','#35251c',lever===i?'#ffd17c':'#886d51');
      if(i===lever)glow(x,739,48,'#ffb43866');
      if(art[4].naturalWidth){
        c.save(); c.translate(x,774);
        c.rotate(i===lever ? .16-.48*Math.min(1,Math.max(0,(pull-.19)*5)) : .16);
        c.drawImage(art[4],0,0,340,663,-16,-67,35,70);
        label(['‹','↻','›','⇄','↓'][i],6,-12,13,'#412311');
        c.restore();
      }
      box(x-25,773,50,4,lever===i?'#ffca75':'#68798b');
    }
    const walking=Math.abs(trent-(55+lever*79-26))>2;
    const pose=reduced?0:walking?1+Math.floor(pull*20)%3:pull<.59?4+Math.floor(Math.max(0,pull-.19)*10):0;
    c.save();
    c.translate(trent,780);
    if(walking && trent>55+lever*79-26)c.scale(-1,1);
    if(art[3].naturalWidth)c.drawImage(art[3],pose%4*384,Math.floor(pose/4)*480,384,480,-38,-104,85,106);
    c.restore();
  }
  // Reuse painted surfaces while the train, snow, lever and falling load animate.
  function layer(name,key,draw){
    let entry=layers.get(name);
    if(!entry){
      entry={image:document.createElement('canvas')};
      layers.set(name,entry);
    }
    const image=entry.image;
    if(entry.key!==key || entry.revision!==revision || image.width!==canvas.width){
      if(image.width!==canvas.width){image.width=canvas.width;image.height=canvas.height;}
      const main=c;
      c=image.getContext('2d');
      c.setTransform(image.width/420,0,0,image.height/780,0,0);
      c.clearRect(0,0,420,780);
      c.imageSmoothingQuality='high';
      try{draw();}finally{c=main;}
      entry.key=key;entry.revision=revision;
    }
    c.drawImage(image,0,0,420,780);
  }
  function render(){
    const s=run.s,t=reduced?0:s.seconds+departure*1.85;
    c.setTransform(canvas.width/420,0,0,canvas.height/780,0,0);
    c.imageSmoothingQuality='high';
    layer('station',s.level,()=>{
      box(0,0,420,780,'#142639');
      const scene=art[s.level===1?1:0];
      if(scene.naturalWidth)c.drawImage(scene,[-42,-568,-800][s.level],0,1300,730);
      box(0,0,420,780,['#071c3640','#1029484a','#04122882'][s.level]);
      panel(4,4,412,97,'#172d40eb','#081521ed','#9c764c',10);
      paint('lamp',9,12,34,74);
      glow(26,54,38,'#ffac3655');
      paint('bridge',-10,636,445,101);
    });
    glow(26,54,27,'rgba(255,194,79,'+(.34+.11*Math.sin(t*4))+')');
    label('CHAPTER X   /   TRAIN 0'+(s.level+1),49,26,13,'#ffd88c','left');
    label(s.stage.title,48,54,innerWidth<=350 ? 21 : 24,'#fff5da','left');
    label(s.cleared+' / '+s.stage.goal+' crates cleared',49,77,16,'#c5eddf','left');
    panel(15,86,235,7,'#050e1b','#142739','#886a43',3);
    if(s.cleared)box(16,87,233*Math.min(1,s.cleared/s.stage.goal),5,'#6be6bd');
    const shift=departure*departure*470;
    c.save();c.translate(shift,0);
    layer('wagon',s.loads,()=>{
      panel(5,110,297,515,'#c99451','#553524','#f0d29b');
      for(const x of [6,294])for(let j=0;j<8;j++)paint('chest',sprites.chest.naturalWidth*.11,sprites.chest.naturalHeight*.3,
        sprites.chest.naturalWidth*.08,sprites.chest.naturalHeight*.59,x,117+j*62,8,63);
      c.clearRect(13,118,281,498);
      panel(13,118,281,498,'#10243da6','#091829be','#291f1a',2);
      const cap=sprites.frame;
      paint('frame',0,0,cap.naturalWidth,cap.naturalHeight*.13,3,101,301,19);
      s.board.forEach((r,j)=>r.forEach((color,i)=>{
        const x=ox+i*size,y=oy+j*size;
        if(color)tile(x,y,size,color);
        else box(x+.5,y+.5,size-1,size-1,j<2?'#2b1c2c99':'#0b233875');
      }));
      paint('wagon',-2,611,284,79);
    });
    if(!s.result && !s.delay){
      const bottom=run.landing();
      c.strokeStyle='#dcffef';c.lineWidth=1.6;c.setLineDash([4,3]);
      for(const p of s.cells){
        const x=ox+(s.x+p.x)*size,y=oy+(bottom+p.y)*size;
        box(x+2,y+2,size-4,size-4,'#a2ffe522');
        c.strokeRect(x+2,y+2,size-4,size-4);
      }
      c.setLineDash([]);
      c.save();
      if(spin>0){
        c.beginPath();c.rect(ox,oy,W*size,H*size);c.clip();
        const cx=ox+(s.x+width(s.cells)/2)*size;
        const cy=oy+(visualY+(1+Math.max(...s.cells.map(p=>p.y)))/2)*size;
        c.translate(cx,cy);c.rotate(-Math.PI*.5*spin*spin);c.translate(-cx,-cy);
      }
      for(const p of s.cells)tile(ox+(s.x+p.x)*size,oy+(visualY+p.y)*size,size,p.color,p.power);
      c.restore();
    }
    for(const p of sparks){
      c.save();c.translate(p.x,p.y);c.rotate(10*p.life);c.globalAlpha=Math.min(1,p.life*4);
      c.drawImage(face(p.color),-5,-5,10,10);c.restore();
    }

    engine(shift,t);
    c.restore();
    panel(308,119,107,451,'#142d3ef5','#081622f5','#e6b26d');
    const gold='#ffcf85',mint='#87ebd2';
    label('NEXT',361,144,15,gold);
    panel(312,155,99,68,'#081623','#162b3e','#745d42',4);
    for(const p of s.next)tile(361-width(s.next)*11+p.x*22,166+p.y*22,22,p.color,p.power);
    label('SCORE',361,248,13,gold);
    label(s.score,361,274,21);
    label('ROWS',361,301,13,gold);
    label(s.lines,361,325,20);
    box(321,340,81,1,'#a0825a');
    label('SPECIALS',361,365,13,gold);
    ['blast','freeze','bolt'].forEach((power,i)=>{
      medallion(power,327,390+i*32,11);
      label(['Blast','Slow','Column'][i],344,395+i*32,15,'#fff6dc','left');
    });
    if(s.level===2)label('Ice in '+(14-s.loads%14),361,493,17,s.loads%14>=11?'#ff9577':mint);
    if(s.slow)label('Slow '+Math.ceil(s.slow)+'s',361,520,16,mint);
    label(s.result==='won'?'All clear!':ttl>0?notice:clock(s.seconds),361,551,16,gold);
    if(!reduced)for(let i=0;i<62;i++){
      const x=(i*113+t*14)%420,y=(i*73+t*(22+i%16))%696;
      if(y<100 || (x>305 && y<569))continue;
      c.beginPath();c.arc(x,y,.5+i%3*.42,0,Math.PI*2);c.fillStyle='#fff9';c.fill();
    }
    switches();
  }
  function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
  function action(key){
    if(mode!=='play' || !run.act(key)) return;
    lever=keys.indexOf(key);pull=0;
    spin=key==='rotate' && !reduced ? 1 : 0;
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
    spin=Math.max(0,spin-dt*7);
    visualY=reduced || run.s.delay ? run.s.y : Math.min(run.s.y,visualY+dt*9);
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
    revision++;visualY=spin=0;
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
    const scale=Math.max(2,Math.min(4,Math.ceil(Math.min(innerWidth/420,innerHeight/780)*devicePixelRatio)));
    if(canvas.width!==420*scale){ canvas.width=420*scale; canvas.height=780*scale; }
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
