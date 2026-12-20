'use strict';

(function () {
  const params=new URLSearchParams(location.search);
  const runId=params.get('runId');
  const campaign=window.parent!==window && !!runId;
  const sequence=Number(params.get('sequence'));
  const levelIndex=sequence>=1 && sequence<=3 && Number.isInteger(sequence)
    ? sequence-1 : params.get('stage')==='clear-the-points'?0:params.get('stage')==='send-the-rescue-train'?2:1;
  const bonus=window.TrentMissionBonus || 0;
  const {W,H,stages,createRun,width}=window.Freight;
  const byId=id=>document.getElementById(id);
  const canvas=byId('map');
  let c=canvas.getContext('2d');
  const layers=new Map();
  let flourish,gesture,phaseTime=0,revision=0,visualY=0,spin=0;
  const startSheet=byId('start-sheet');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art=['scene','inspection-yard','train','painted-trent-switch-atlas','lever'].map(name=>{
    const img=new Image();
    img.onload=()=>revision++;
    img.src='../switch-tower/art/'+name+'.webp';
    return img;
  });
  const cargoArt=new Image();
  cargoArt.onload=()=>revision++;
  cargoArt.src='art/special-freight.webp';
  const cargoFrames=['blast','freeze','bolt','coal','fire','flare','gear','bone','pallet'];
  function paintFreight(name,x,y,d){
    const frame=cargoFrames.indexOf(name);
    if(frame<0||!cargoArt.naturalWidth)return false;
    const s=cargoArt.naturalWidth/3;
    c.drawImage(cargoArt,frame%3*s+2,Math.floor(frame/3)*s+2,s-4,s-4,x,y,d,d);
    return true;
  }
  const palette=['','#ee7252','#ffbd4c','#67c8bb','#81a3ff','#d68ce9','#9ed364','#f58eaa','#bcdeed','#8492a8','#cbb3a3','#bb5833'];

  const names={bone:'Mack ready',mac:'Mack!',blast:'Blast',freeze:'Frost',bolt:'Bolt',coal:'Coal +30',fire:'Thaw',flare:'Flare',gear:'Swap +1',steam:'Steam'};
  const keys=Array.from(document.querySelectorAll('.controls button'),button=>button.id);
  const ox=14,oy=119,size=31;
  let run,mode,frame,last,held,repeat,lever,trent,pull,departure,notice,ttl,sparks;
  const sound=name=>window.TrentSfx?.play(name);
  function say(copy){
    notice=copy; ttl=1.5;
    byId('status').textContent=copy;
  }
  let dog;
  function effect(key,event){
    if(key==='chase'){
      dog.chase=run.s.seconds+1.6;dog.side=event;dog.used=true;
      sound('bark');say('Mack saved it!');return;
    }
    if(key==='lever'){Front.sound('ratchet',.55);dog.tug=0.72;sound('lever');return;}
    if(key==='split'){say('Split load!');sound('knock');return;}
    if(key==='dispatch' || key==='phase'){
      lever=keys.indexOf('steam');pull=0;phaseTime=key==='phase'?1.25:0;
      sound('whistle');return;
    }
    if(key==='signal'){sound('bell');say('Pull now!');return;}
    if(key==='warning'){sound('whistle');say('Tap guard!');return;}
    if(key==='sabotage'){window.Field?.hit('Sabotage');sound('knock');say('Steel +3');return;}
    if(key==='repel'){sound('block');say('Safe +75');return;}
    if(key==='save'){sound('rail');say('Saved!');return;}
    if(key==='rise'){say('Steel added');sound('rail');return;}
    if(key!=='lock'){sound(key==='rotate'?'lever':'knock');return;}
    const count=event.removed.length;
    if(event.lines>=2||event.chain){dog.jump=run.s.seconds+1.4;sound('bark');}
    // Check after the whole tick, including any rows added by sabotage.
    if(!reduced && (event.power || count))flourish={...event,age:0};
    sound(event.power==='steam'?'rail':event.power==='blast'?'blast':event.power==='bolt'?'zap':count?'bell':event.power?'whiz':'block');
    if(count || event.power) say(event.chain?'Chain ×'+(event.chain+1):(names[event.power]|| (event.lines>1?'Multi':'Clear'))+(count?' +'+count:''));
    if(!reduced) for(const p of event.removed){
      for(let i=0;i<4;i++) sparks.push({x:ox+(p.x+.5)*size,y:oy+(p.y+.5)*size,
        vx:Math.random()*180-90,vy:Math.random()*-140,color:p.color,life:.43+p.wave*.13});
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
    guardA:'switch-tower/art/painted-saboteur-atlas',
    guardB:'switch-tower/art/painted-rescue-saboteur',
    signal:'switch-tower/art/painted-signal',
    firs:'white-rail/art/painted-rail-firs',
    house:'white-rail/art/painted-rail-signal-house',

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
    if(paintFreight(power,x-r,y-r,r*2))return;
    c.save();c.translate(x,y);c.scale(r/12,r/12);
    if(power==='bone'){
      c.rotate(-.65);c.fillStyle='#ffe8b9';c.fillRect(-8,-2,16,4);
      for(const x of [-7,7])for(const y of [-2,2]){c.beginPath();c.arc(x,y,3,0,7);c.fill();}
      c.restore();return;
    }
    const tint={blast:'#fa6938',freeze:'#4fcaff',bolt:'#f1b333',coal:'#e2c795',fire:'#fd8444',flare:'#ff8584',gear:'#98f3bd'}[power];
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
    }else if(power!=='bolt'){
      label({fire:'♨',coal:'◆',flare:'↔',gear:'⚙'}[power],0,6,16,tint);
    }else c.fill(new Path2D('M1 -9 L-6 2 H-1 L-3 9 L6 -2 H1 L5 -9Z'));
    c.restore();
  }
  function tile(x,y,d,color,power){
    if((power||color===11)&&paintFreight(power||'pallet',x+.5,y+.5,d-1))return;
    c.drawImage(face(color),x,y,d,d);
    if(color===11){
      box(x,y+d*.29,d,d*.41,'#432217');box(x,y+d*.34,d,d*.29,'#eaba63');
      c.strokeStyle='#683e21';c.lineWidth=2;c.beginPath();c.moveTo(x+d*.27,y+d*.34);c.lineTo(x+d*.54,y+d*.61);c.stroke();
    }
    if(color===9){
      for(const k of [.22,.7])box(x+d*k,y+1,3,d-2,'#1c2b40');
    }
    if(color===10){
      c.beginPath();c.moveTo(x+d*.6,y);c.lineTo(x+d*.3,y+d*.5);
      c.lineTo(x+d*.6,y+d*.6);c.lineTo(x+d*.42,y+d);
      c.lineWidth=2;c.strokeStyle='#273745';c.stroke();
    }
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
    const load=Math.min(1,run.s.cleared/run.s.stage.goal);
    if(!reduced)for(let i=0;i<5;i++){
      const age=(time*(.52+load*.56)+i/5)%1;
      const d=110+age*(206+load*120);
      c.globalAlpha=Math.sin(age*Math.PI)*(.46+load*.4);
      paint('steam',620-d*.67-age*132,122-age*245,d,d*.45);
    }
    if(!reduced && load>.6){
      const pressure=(load-.6)/.4;
      for(let j=0;j<3;j++){
        const age=(time*1.9+j/3)%1;
        c.globalAlpha=Math.sin(age*Math.PI)*pressure*.75;
        paint('steam',572+age*130,364-age*94,95+age*140,56+age*53);
      }
    }
    c.restore();
  }
  function stationDog(s,t){
    const now=s.seconds, busy=s.guards.some(g=>g.active);
    let x=dog.x??265,y=778,flip=x>trent,pose=0;
    if(dog.tug>0){
      // Match the mouth to a rope on the emergency lever, including on a dispatch.
      const k=reduced?1:Math.min(1,(.72-dog.tug)*2.6);
      const arm=.16-.82*k;
      const knobX=46+66*keys.indexOf("steam")+61*Math.sin(arm),knobY=774-61*Math.cos(arm);
      x=knobX-44-18*k;y=775;pose=8;flip=false;
      c.strokeStyle='#ffda86';c.lineWidth=4;c.beginPath();c.moveTo(x+26,y-21);c.lineTo(knobX,knobY);c.stroke();
    }else if(s.transit||departure){
      const progress=s.transit?1-s.transit/2.2:departure;
      const sprint=Math.sin(progress*Math.PI);
      x+=sprint*(383-x);flip=progress>.5;
      pose=13+Math.floor(t*12)%4;y=778-95*Math.min(1,sprint*3);
      if(dog.jump>now){pose=7;y-=Math.abs(Math.sin((dog.jump-now)*5))*35;}
    }else if(dog.chase>now){
      const p=(dog.chase-now)/1.6;
      x=201+(dog.side?1:-1)*172*Math.sin(p*Math.PI);
      flip=(p>.5)!==!!dog.side;pose=13+Math.floor(t*12)%4;y=683;
    }else if(dog.jump>now){
      pose=7;y-=Math.abs(Math.sin((dog.jump-now)*5))*45;
    }else if(dog.high||busy)pose=17+Math.floor(t*6)%2;
    else if(s.bone)pose=6;
 else if(Math.abs((trent>228?95:265)-x)>1){pose=13+Math.floor(t*12)%4;flip=trent>228;}
    if(!pose && !reduced){
      // Wake for a charged switch, then settle back beside Trent.
      pose=s.pressure===100?6:t%13>11?3:t%13>9?1:0;
    }
    Winter.mac(c,pose,x,y,60,flip);
    if(s.bone&&!s.signal){
      panel(312,578,101,46,'#6f4928','#2d1b0b','#ffd676');
      label('MACK',362,596,14,'#ffe8aa');label('Clear 2 rows',362,614,12);
    }
  }
  function switches(){
    const wood=sprites.chest;
    box(0,686,420,94,'#352931');
    for(let i=0;i<6;i++)paint('chest',.08*wood.naturalWidth,.12*wood.naturalHeight,
      wood.naturalWidth*.84,wood.naturalHeight*.88,70*i,686,70,94);
    box(0,686,420,94,'#170e0b80');
    for(let i=0;i<6;i++){
      const x=46+i*66;
      panel(x-28,700,56,77,'#171a1e','#35251c',lever===i?'#ffd17c':'#886d51');
      if(i===lever || keys[i]==='steam' && (run.s.signal || run.s.pressure===100))glow(x,739,48,'#ffb43866');
      if(art[4].naturalWidth){
        c.save(); c.translate(x,774);
        c.rotate(i===keys.indexOf("steam") && dog.tug>0 ? .16-.82*(reduced?1:Math.min(1,(.72-dog.tug)*2.6)):i===lever ? .16-.48*Math.min(1,Math.max(0,(pull-.19)*5)) : .16);
        c.drawImage(art[4],0,0,340,663,-16,-67,35,70);
        label({left:'‹',rotate:'↻',right:'›',swap:'⇄',drop:'↓',steam:'S'}[keys[i]],6,-12,13,'#412311');
        c.restore();
      }
      box(x-25,773,50,4,lever===i?'#ffca75':'#68798b');
    }
    const walking=Math.abs(trent-(46+lever*66-26))>2;
    const pose=reduced?0:walking?1+Math.floor(pull*20)%3:pull<.59?4+Math.floor(Math.max(0,pull-.19)*10):0;
    c.save();
    c.translate(trent,780);
    if(walking && trent>46+lever*66-26)c.scale(-1,1);
    if(art[3].naturalWidth)c.drawImage(art[3],pose%4*384,Math.floor(pose/4)*480,384,480,-38,-104,85,106);
    Front.coat(c,0,0,98,run.s.seconds,5,1,walking);
    if(!reduced)Front.fragments(c,0,-86,66,run.s.seconds%13-10);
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
  function clearEffects(){
    if(!flourish)return;
    const {age,power,special,removed}=flourish;
    c.save();
    c.beginPath();c.rect(ox,oy,W*size,H*size);c.clip();
    for(const block of removed){
      const f=(age-block.wave*.13)/.22;
      if(f>=0 && f<1){
        c.globalAlpha=(1-f)*.85;
        box(ox+size*block.x,oy+size*block.y,size,size,block.color===8?'#ccfaff':'#ffe696');
      }
    }
    c.globalAlpha=Math.max(0,1-age*1.65);
    if(power==='steam'){
      for(let i=0;i<9;i++){
        const x=ox+i*size;
        paint('steam',x-75,oy+H*size-56-age*(120+i%3*45),167,75);
      }
    }else if(special){
      const x=ox+(special.x+.5)*size,y=oy+(special.y+.5)*size;
      if(power==='bolt'){
        c.beginPath();c.moveTo(x,oy);
        for(let i=0;i<=32;i++)c.lineTo(x+Math.sin(i*11+age*12)*10,oy+i*size/2);
        c.shadowBlur=15;c.shadowColor='#61daff';c.strokeStyle='#edffff';c.lineWidth=3;c.stroke();
      }
      if(power==='flare')box(ox,y-5,size*W,10,'#ffb471');
      if(power==='blast' || power==='fire'){
        glow(x,y,60+age*100,'#ffbd4b');
        paint('steam',x-72,y-40-age*80,144,83);
      }
    }
    c.restore();
  }
  function lamps(s){
    const count=s.stage.ends.length;
    const step=178/count;
    for(let i=0;i<count;i++){
      const x=49+(i+.5)*step;
      const lit=i<s.route || s.signal || s.result==='won';
      const color=lit?'#71f6a9':i===s.route?'#ffc965':'#53637a';
      if(lit || i===s.route)glow(x,86,13,color+'66');
      c.beginPath();c.arc(x,86,6,0,Math.PI*2);
      c.fillStyle=color;c.fill();c.lineWidth=2;c.strokeStyle='#554631';c.stroke();
      box(x-2,82,3,2,'#fff9');
    }
    const progress=Math.min(1,s.cleared/s.stage.goal);
    panel(15,96,214,4,'#061825','#0c2a40','#9b7740',2);
    box(15,96,214*progress,4,'#71e4bd');
  }
  function instruments(s,t){
    const gold='#ffce83',mint='#87ebd2';
    panel(307,116,110,464,'#1b3447fa','#071726f5','#e6b26d');
    label('NEXT',362,138,14,gold);
    panel(312,146,100,101,'#081623','#162b3e','#745d42',4);
    for(const [cells,d,y] of [[s.next,22,152],[s.after,16,208]]){
      for(const p of cells)tile(362-width(cells)*d/2+p.x*d,y+p.y*d,d,p.color,p.power);
    }
    label('SCORE',362,268,13,gold);
    label(s.score,362,290,19);
    label('STEAM',362,319,14,gold);
    c.save();c.translate(362,372);
    const hot=s.pressure>=100 || s.signal;
    if(hot)glow(0,0,55,'#ffb22e88');
    for(const [radius,color] of [[44,'#795630'],[41,'#f5cf82'],[37,'#102336']]){
      c.fillStyle=color;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fill();
    }
    for(let i=0;i<=10;i++){
      c.save();c.rotate((i-5)*.43);
      box(-1.5,-34,3,7,i>=8?'#ff674c':'#e8cf97');c.restore();
    }
    c.save();c.rotate((s.pressure/10-5)*.43);
    box(-1.6,-27,3.2,31,'#ff986b');c.restore();
    label(s.signal?'GO':s.pressure+'%',0,20,14,mint);
    c.restore();
    panel(313,423,98,40,hot?'#bd7735':'#1b3c50','#0c2332',hot?gold:'#54727d');
    label(s.signal?'PULL':hot?'RELEASE':'Charging',362,448,15,hot?'#fff3ce':mint);
    const power=s.cells.find(p=>p.power)?.power;
    if(power && !s.delay){
      medallion(power,362,490,16);
      label(names[power],362,523,15,gold);
    } else {
      label('ROWS  '+s.lines,362,490,15,gold);
      label(clock(s.seconds),362,518,16);
    }
    const alert=s.guards.some(g=>g.active);
    label(alert?'Tap guard!':ttl>0?notice:s.junk?'Steel +'+s.junk:s.slow?'Slow '+Math.ceil(s.slow)+'s':s.combo>1?'Combo ×'+s.combo:'',362,554,15,alert?'#ffad80':gold);
  }
  function guardX(i,g){
    const k=reduced?1:Math.min(1,(g.duration-g.wait)/(g.duration*.74));
    return i?371-57*k:30+63*k;
  }
  function threats(s,t){
    s.guards.forEach((g,i)=>{
      if(!g.active)return;
      const x=guardX(i,g),atlas=i?sprites.guardB:sprites.guardA;
      const w=atlas.naturalWidth/2,h=atlas.naturalHeight/2;
      const frame=g.wait<1?3:reduced?0:[0,1,0,2][Math.floor(t*9)%4];
      glow(x,641,60,'#ff4612e0');
      c.save();c.translate(x,684);if(!i)c.scale(-1,1);
      if(w)c.drawImage(atlas,frame%2*w,Math.floor(frame/2)*h,w,h,-46,-91,92,99);
      c.restore();
      const cx=Math.max(42,Math.min(378,x));
      panel(cx-38,565,76,32,'#ad392a','#501516','#ffd183');
      label('TAP  '+Math.ceil(g.wait),cx,586,15);
      box(cx-34,592,68*g.wait/g.duration,3,'#ffc757');
    });
  }
  function announcement(s){
    const route=s.stage.routes[s.route];
    const danger=s.board.slice(0,3).some(r=>r.some(Boolean));
    if(danger && !s.signal){
      c.strokeStyle='#ff7055';c.lineWidth=3;c.strokeRect(13,118,281,498);
    }
    if(!s.signal && !s.transit && !phaseTime && !s.result)return;
    const rescue=s.level===2;
    if(s.result==='lost')return;
    const headline=s.signal?'Line to Buddy clear':s.result==='won'?'Train away!':
      rescue?(s.route===1?'Spur open':'Track set'):'Train '+s.route+' away';
    panel(25,290,258,111,'#19394afa','#071929f7','#ffcc74',10);
    label(headline,154,329,22,'#ffda8c');
    label(s.signal?'Pull the brass lever':s.result==='won'?'Signals green':route,154,360,18);
    label(s.signal?'▼  PULL  ▼':s.result==='won'?'':(s.stage.ends[s.route]-s.cleared)+' crates to clear',154,386,15,'#93e6c5');
  }
  function render(){
    const s=run.s,t=reduced?0:s.seconds+departure*1.85;
    c.setTransform(canvas.width/420,0,0,canvas.height/780,0,0);
    c.imageSmoothingQuality='high';
    layer('station',s.level,()=>{
      box(0,0,420,780,'#142639');
      const scene=art[s.level===0?1:0];
      if(scene.naturalWidth)c.drawImage(scene,[-520,-42,-800][s.level],0,1300,730);
      box(0,0,420,780,['#071c3640','#1029484a','#04122882'][s.level]);
      if(s.level===0)paint('firs',-40,341,420,250);
      if(s.level===1)paint('house',26,285,233,229);
      if(s.level===2){
        box(0,0,420,690,'#00143855');
        paint('signal',297,434,117,211);
      }
      panel(4,4,412,97,'#172d40eb','#081521ed','#9c764c',10);
      paint('lamp',9,12,34,74);
      glow(26,54,38,'#ffac3655');
      paint('bridge',-10,636,445,101);
    });
    // Keep the landscape behind the wagon glass and outside the instrument panel.
    c.save();c.beginPath();c.rect(0,105,301,512);c.clip();
    Front.drift(c,0,300,395,160,t,0,.61);
    c.translate(0,92);Front.aurora(c,304,232,t,.66);
    c.restore();
    glow(26,54,27,'rgba(255,194,79,'+(.34+.11*Math.sin(t*4))+')');
    if(mode==='play')Front.radio(5,s.seconds);
    const raid=t%13;
    if(raid>10 && !reduced){
      if(raid<10.1 && !s.raidSound){Front.sound('blast',.7);s.raidSound=true;}
      c.translate(Math.sin(raid*60)*Math.max(0,11-raid)*3,0);
      Front.fire(c,364,603,87,t);
    }else s.raidSound=false;
    const count=s.stage.ends.length;
    label('0'+(s.level+1)+'   /   '+(s.level===2?'PHASE':'ROUTE')+' '+(s.route+1)+' OF '+count,49,22,13,'#ffd88c','left');
    label(s.stage.routes[s.route],48,46,innerWidth<=350?17:20,'#fff5da','left');
    label(Math.min(s.cleared,s.stage.ends[s.route])+' / '+s.stage.ends[s.route]+' cleared',49,67,16,'#c5eddf','left');
    lamps(s);
    const progress=1-s.transit/2.2;
    const shift=reduced?0:s.transit?(progress<.5?470*(progress*2)**2:-470*((1-progress)*2)**2):departure*departure*470;
    if(departure && s.level===2){
      const collapse=Math.max(0,(departure-.45)/.55);
      Front.prop(c,3,129,594+collapse*54,314,-collapse*.16);
      Front.fire(c,105,481+collapse*58,132,t);
      c.save();c.globalAlpha=.62;
      for(let n=0;n<5;n++){
        const wind=collapse*(n-2);
        Winter.effect(c,0,3,24+n*57+wind*9,624+Math.cos(n*3)*17,68+collapse*(29+n*7));
      }
      c.restore();
      Front.fragments(c,135,402,136,collapse,true);
      if(departure>.52&&!s.collapseSound){
        Front.sound('steel-grind',.92);s.collapseSound=true;
      }
    }
    // The infirmary siding stays in the station when the train departs.
    paint('bridge',252,604,182,46);
    Aftermath.stain(c,346,612,31);
    Aftermath.prop(c,1,375,614,69);
    Aftermath.prop(c,0,324,619,47);
    c.save();c.translate(shift,0);
    layer('wagon',s.version,()=>{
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
    if(!s.result && !s.delay && !s.signal){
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
    clearEffects();
    for(const p of sparks){
      if(p.life>.43)continue;
      c.save();c.translate(p.x,p.y);c.rotate(10*p.life);c.globalAlpha=Math.min(1,p.life*4);
      c.drawImage(face(p.color),-5,-5,10,10);c.restore();
    }

    Winter.contact(c,212,683,210,16,.82);
    engine(shift,t);
    // The locomotive headlamp catches snow and damp steel under the wheels.
    c.save();c.translate(390,679);c.scale(1,.12);
    Front.light(c,0,0,104,.74,'255,199,94');
    c.restore();
    if(!reduced){
      const vent=t%5;
      if(vent<1.65)Front.air(c,0,349-vent*58,671-vent*12,95+vent*78,68,.77*Math.sin(Math.PI*vent/1.65));
    }
    if(s.level===2){
      panel(322,628,35,23,'#af3329','#67221f','#ffdd96',3);
      label('★',339,646,18,'#ffdf8a');
    }
    c.restore();
    if(!departure)instruments(s,t);

    if(!reduced)for(let i=0;i<62;i++){
      const x=(i*113+t*14)%420,y=(i*73+t*(22+i%16))%696;
      if(y<100 || (x>305 && y<569))continue;
      c.beginPath();c.arc(x,y,.5+i%3*.42,0,Math.PI*2);c.fillStyle='#fff9';c.fill();
    }
    if(raid>10&&!reduced){
      Front.fragments(c,325,569,96,raid-10);Front.light(c,345,602,320,Math.max(0,11-raid));
    }
    Front.ash(c,420,780,t,.4);
    switches();threats(s,t);stationDog(s,t);announcement(s);
    const steam=byId('steam');
    const caption=s.signal?'PULL':s.pressure===100?'Steam':s.pressure+'%';
    if(steam.textContent!==caption)steam.textContent=caption;
    steam.disabled=!s.signal && s.pressure<100;
    steam.classList.toggle('ready',!steam.disabled);
    const swap='Swap '+s.swaps;
    if(byId('swap').textContent!==swap)byId('swap').textContent=swap;
    byId('swap').disabled=!s.swaps;
  }
  function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
  function action(key){
    if(mode!=='play' || !run.act(key)) return;
    if(run.s.transit || phaseTime || key==='mac')return;
    // Trent stays at his switch while Mack works the lever.
    if(key.startsWith('guard')){lever=key==='guard0'?0:5;pull=0;return;}
    Front.sound('ratchet',.48);
    lever=keys.indexOf(key);pull=0;
    spin=key==='rotate' && !reduced ? 1 : 0;
    byId('swap').textContent='Swap '+run.s.swaps;
    byId('swap').disabled=!run.s.swaps;
  }
  let freightPost;
  function animate(now){
    if(mode!=='play')return;
    const dt=window.Field?.tick(now,true,false,render)?0:Math.min(.06,(now-last)/1000);last=now;
    if(!dt){frame=requestAnimationFrame(animate);return;}
    if(flourish && (flourish.age+=dt)>.7)flourish=null;
    phaseTime=Math.max(0,phaseTime-dt);ttl-=dt;pull+=dt;
    dog.tug=Math.max(0,(dog.tug||0)-dt);
    const step=(trent>228?95:265)-dog.x;
    dog.x+=reduced?step:Math.sign(step)*Math.min(Math.abs(step),440*dt);
    const dx=20+lever*66-trent;
    trent+=reduced?dx:Math.sign(dx)*Math.min(Math.abs(dx),1750*dt);
    for(const p of sparks){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=400*dt;}
    sparks=sparks.filter(p=>p.life>0);
    if(held && (repeat-=dt)<=0){action(held);repeat=.095;}
    run.tick(dt);
    const high=run.s.board.slice(0,4).some(row=>row.some(Boolean));
    if(high&&!dog.high)sound('bark');
    dog.high=high;
    if(!run.s.result && run.s.route>0 && (!freightPost||freightPost.route<run.s.route)){
      // Save on departure, after the clearing piece has fully settled.
      freightPost=run.snapshot();
      window.Field?.checkpoint(run.s.route===run.s.stage.ends.length-1?'Checkpoint • Crane loads from alternate sides':'Route '+(run.s.route+1)+' saved');
    }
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
    window.Field?.tick(now,false,false);
    if(won && campaign){
      window.Field?.score(s.score);
      window.parent.postMessage({type:'rescue-junction:complete',runId},location.origin);
      return;
    }
    byId('result-title').textContent=won?(['Shunting siding clear','Seven trains away','Next stop, Buddy’s depot!'][s.level]):(window.Field?.retriesLeft===0?'Game over':'Wagon full');
    byId('result-copy').textContent=s.cleared+' crates · '+s.score+' points · '+clock(s.seconds)+
      (won && s.level<2?' — '+stages[s.level+1].tip:'');
    byId('next').hidden=!won || s.level===2;
    byId('lose-sheet').hidden=false;
    byId('result-title').focus();
  }
  function resume(){
    if(document.hidden || window.TrentOrientation.blocked(false))return;
    byId('pause-sheet').hidden=true;
    mode='play';last=performance.now();frame=requestAnimationFrame(animate);canvas.focus();
  }
  function begin(level,restore=false){
    if(!window.Field?.begin(restore && run.s.result!=='won' && !!freightPost))freightPost=null;
    cancelAnimationFrame(frame);
    flourish=gesture=null;
    revision++;visualY=spin=phaseTime=0;
    const spent=!!(freightPost&&dog?.used);
    dog={used:spent,x:265};
    run=createRun(level,effect,Math.random,bonus);
    if(freightPost)run.restore(freightPost);
    if(spent)run.s.macSave=false;
    lever=1;trent=86;pull=1;departure=ttl=0;sparks=[];held=null;
    startSheet.hidden=byId('lose-sheet').hidden=true;
    byId('yard-ui').hidden=false;
    byId('swap').disabled=!run.s.swaps;
    byId('swap').textContent='Swap '+run.s.swaps;
    if(campaign) window.parent.postMessage({type:'rescue-junction:ready',runId},location.origin);
    sound('whistle');render();resume();
  }
  function pause(){
    if(mode!=='play')return;
    window.Field?.tick(performance.now(),false,true);
 mode='paused';held=gesture=null;cancelAnimationFrame(frame);
    byId('pause-sheet').hidden=false;byId('resume').focus();
  }
  if(campaign){
    byId('level-choice').hidden=true;
    byId('level').selectedIndex=levelIndex;
    byId('chapter-label').textContent='Chapter 5 · Level '+(levelIndex+1)+' · Midnight Freight';
    byId('start-sheet').querySelector('h1').textContent=['Clear the Points','The Switch Tower','Send the Rescue Train'][levelIndex];
  }
  byId('level').onchange=()=>{
    const reward=['',' Two extra swaps.',' Two extra swaps and 50% steam.',' Two extra swaps and full steam.'][bonus];
    byId('tip').textContent=stages[byId('level').selectedIndex].tip+reward;
  };
  byId('level').onchange();
  byId('start').onclick=()=>begin(campaign?levelIndex:byId('level').selectedIndex);
  byId('next').onclick=()=>begin(run.s.level+1);
  byId('retry').onclick=()=>begin(run.s.level,true);
  byId('restart').onclick=()=>begin(run.s.level);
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
    if(run.s.bone&&x>=307&&y>=576&&y<=625){action('mac');return;}
    for(const [i,g] of run.s.guards.entries()){
      if(g.active && y>=555 && y<=690 && Math.abs(x-guardX(i,g))<50){action('guard'+i);return;}
    }
    if(run.s.signal && x>=25 && x<=283 && y>=290 && y<=401){
      action('steam');return;
    }
    if(x>=ox && x<=ox+size*W && y>=oy && y<=oy+size*H && !run.s.delay && !run.s.signal){
      canvas.setPointerCapture(e.pointerId);
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,scale,steps:0,loads:run.s.loads};
    }
    if(x>=305 && x<420 && y>=320 && y<465)action('steam');
    if(x>=0 && x<420 && y>=690 && y<=780)action(keys[Math.max(0,Math.min(5,Math.round((x-46)/66)))]);
  };
  canvas.onpointermove=e=>{
    if(!gesture || gesture.id!==e.pointerId || gesture.loads!==run.s.loads)return;
    const steps=Math.trunc((e.clientX-gesture.x)/(size*gesture.scale));
    while(gesture.steps!==steps){
      const dir=Math.sign(steps-gesture.steps);
      action(dir<0?'left':'right');
      gesture.steps+=dir;
    }
  };
  canvas.onpointercancel=()=>{gesture=null;};
  canvas.onpointerup=e=>{
    if(!gesture || gesture.id!==e.pointerId)return;
    const g=gesture;gesture=null;
    if(g.loads!==run.s.loads)return;
    const dy=(e.clientY-g.y)/g.scale;
    if(dy>60)action('drop');
    else if(!g.steps && Math.abs(dy)<18 && Math.abs(e.clientX-g.x)<18*g.scale)action('rotate');
  };
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape'){if(mode==='play')pause();else if(mode==='paused')resume();return;}
    const key={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'drop',Space:'drop',KeyM:'mac',KeyS:'swap',KeyE:'steam',KeyQ:'guard0',KeyW:'guard1'}[e.code];
    if(mode==='play' && key){e.preventDefault();if(!e.repeat || ['left','right'].includes(key))action(key);}
  });
  byId('pause').addEventListener('click', pause);
  byId('resume').addEventListener('click', resume);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.TrentOrientation.subscribe(() => {
    if (window.TrentOrientation.blocked(false)) pause();
  });
  function syncSafeArea() {
    const scale=Math.min(window.Field?.density ?? 3, Math.max(2,Math.min(3,Math.ceil(Math.min(innerWidth/420,innerHeight/780)*devicePixelRatio))));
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
  // WebKit can report the enclosing page's new insets after the iframe resizes.
  const host = window.frameElement?.parentElement;
  if (host) {
    const observer = new MutationObserver(syncSafeArea);
    const viewport = window.parent.visualViewport;
    observer.observe(host, {attributes:true, attributeFilter:['style','class']});
    viewport?.addEventListener('resize', syncSafeArea);
    window.addEventListener('pagehide', () => {
      observer.disconnect();
      viewport?.removeEventListener('resize', syncSafeArea);
    }, {once:true});
  }
  syncSafeArea();
  canvas.tabIndex = 0;
  startSheet.hidden = false;
})();
