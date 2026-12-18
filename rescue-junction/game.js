'use strict';

(function () {
  const runId = new URLSearchParams(location.search).get('runId');
  try {
    if (!runId || window.parent === window || !window.parent.TrentCampaign?.canOpenRescueJunction(window, runId)) return;
  } catch (error) {
    return;
  }

  const { stages, createRun, reach } = window.Rush;
  const byId = id => document.getElementById(id);
  const canvas = byId('map'), c = canvas.getContext('2d');
  const startSheet = byId('start-sheet');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art = ['inspection-yard','scene','scene','train','painted-saboteur-atlas','painted-rescue-saboteur','painted-trent-switch-atlas','lever'].map(name => {
    const image = new Image();
    image.src = '../switch-tower/art/' + name + '.webp';
    return image;
  });
  const y = lane => 117 + lane * 68;
  const nose = 207;
  let trentX, pullTime, particles, departure, crossing, run, mode, last, frameId, flash, burst, message, messageTime;
  function text(id, value) {
    if (byId(id).textContent !== value) byId(id).textContent = value;
  }
  function effect(sound, copy) {
    window.TrentSfx?.play(sound);
    if (sound === 'lever') pullTime = 0;
    if (sound === 'whistle' && copy) pullTime = .18;
    if (sound === 'lever') crossing = { from: run.s.position, at: run.s.distance };
    if (['knock','life','block','whiz'].includes(sound) && !reduced) {
      const gate = run.s.gates[run.s.index];
      const x = sound==='whiz' ? nose+Math.min(reach,gate.at-run.s.distance)*(190+run.s.level*28) : nose;
      for(let i=0;i<22;i++) particles.push({x, y:y(run.s.position)-25,
        dx:Math.random()*350-240, dy:-Math.random()*250, life:.3+Math.random()*.35,
        color:sound==='whiz'?'#b4f6ff':sound==='knock'?'#ff7135':'#ffe285'});
    }
    if (sound === 'knock') flash = .38;
    if (sound === 'whiz') burst = .42;
    if (copy) { message = copy; messageTime = .85; }
  }
  function rect(color,x,top,w,h) {
    c.fillStyle = color;
    c.fillRect(x,top,w,h);
  }
  function dot(color,x,top,r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x,top,r,0,Math.PI*2);
    c.fill();
  }
  function badge(label,color,x,top) {
    c.font = 'bold 18px system-ui';
    c.textAlign = 'center';
    const w = c.measureText(label).width + 18;
    rect('#061827',x-w/2,top-20,w,27);
    c.fillStyle = color;
    c.fillText(label,x,top);
  }
  function drawSwitch(s,speed) {
    if (!crossing) return;
    const x = nose - (s.distance-crossing.at)*speed;
    if (x < -90) return;
    const a = y(crossing.from), b = y(s.lane);
    c.save();
    for (const offset of [-10,8]) {
      c.beginPath();
      c.moveTo(x-130,a+offset);
      c.bezierCurveTo(x-48,a+offset,x-48,b+offset,x+44,b+offset);
      c.strokeStyle='#11283a';
      c.lineWidth=10;
      c.stroke();
      c.strokeStyle='#9affd4';
      c.lineWidth=4;
      c.stroke();
    }
    c.restore();
  }
  const leverX = lane => 354 + 110*lane;
  function drawTower(s) {
    rect('#081524',0,287,900,103);
    rect('#895533',0,288,900,7);
    rect('#ffcf86',0,288,900,2);
    for(let x=0;x<900;x+=54) {
      rect('#31282a',x,296,52,94);
      rect('#493534',x,297,3,92);
      dot('#957456',x+10,305,2);
    }
    rect('#0e2030',293,365,314,25);
    for(let lane=0;lane<3;lane++) {
      const x=leverX(lane), active=s.lane===lane;
      const color=active?'#78ffbd':'#ffe1a4';
      dot(active?'#58ffc52e':'#06142188',x,331,32);
      if(art[7].naturalWidth) {
        const flip=active ? Math.min(1,Math.max(0,(pullTime-.22)/.19)) : 0;
        c.save();
        c.translate(x,362);
        c.rotate(.18 - (reduced && active ? .42 : flip*.42));
        c.drawImage(art[7],0,0,340,663,-18,-77,40,81);
        c.restore();
      }
      rect(color,x-38,365,76,3);
      c.font='bold 15px system-ui';
      c.textAlign='center';
      c.fillStyle=color;
      c.fillText(['UP','MID','LOW'][lane],x,384);
    }
    const walking=Math.abs(trentX-(leverX(s.lane)-31))>1;
    const pose=walking ? [1,2,3,2][Math.floor(pullTime*22)%4] :
      pullTime<.62 ? (reduced ? 6 : 4+Math.floor(Math.max(0,pullTime-.18)/.11)) : 0;
    if(art[6].naturalWidth) {
      c.save();
      c.translate(trentX,365);
      if(walking && trentX>leverX(s.lane)) c.scale(-1,1);
      c.drawImage(art[6],pose%4*384,Math.floor(pose/4)*480,384,480,-42,-112,92,115);
      c.restore();
    }
  }
  function drawExpress(gate,x,passed=false) {
    const base=y(gate.blocked);
    if(!passed) rect('#ff303041',nose,base-15,Math.max(0,x-nose),30);
    if (art[3].naturalWidth) {
      c.save();
      c.translate(x,base);
      c.scale(-1,1);
      c.drawImage(art[3],-134,-65,139,74);
      c.restore();
    }
    dot('#ff612855',x,base-33,22);
    dot('#fff2a1',x,base-33,8);
    if(passed) return;
    badge('DODGE','#ff8b76',x+80,base-20);
    for(let lane=0;lane<3;lane++) if(lane!==gate.blocked) {
      if(lane===gate.lane) {
        dot('#ffc45255',x,y(lane)-16,26);
        dot('#482d14',x,y(lane)-16,20);
        c.fillStyle='#ffda54';
        c.font='bold 32px system-ui';
        c.textAlign='center';
        c.fillText('★',x,y(lane)-5);
      } else badge('❯❯','#68ffb3',x,y(lane)-7);
    }
  }
  function drawGate(gate,x,current) {
    c.save();
    if(gate.express) {
      drawExpress(gate,x);
      c.restore();
      return;
    }
    c.globalAlpha = current ? 1 : .66;
    for (let lane=0; lane<3; lane++) {
      const base = y(lane);
      if (gate.lane !== lane) {
        for (const offset of [-22,16]) rect('#452b30',x+offset,base-36,7,44);
        rect('#721a24',x-32,base-31,64,22);
        rect('#ed4743',x-32,base-29,64,16);
        c.save();
        c.translate(x,base-29);
        c.transform(1,0,-.5,1,0,0);
        for (let j=-22;j<30;j+=18) rect('#fff1cf',j,0,8,16);
        c.restore();
        dot('#ff474744',x,base-42,14);
        dot('#ff6256',x,base-42,7);
        dot('#fff8ce',x,base-42,3);
      } else {
        rect('#44ffac44',x-53,base-12,106,25);
        const kind = gate.cleared ? '' : gate.kind;
        if (kind === 'Guard') {
          const img = art[4 + Number(run.s.level===2 && gate.lane===2)];
          const inRange = gate.at-run.s.distance<=reach;
          const pose = reduced ? 0 : inRange ? 3 : [0,1,0,2][Math.floor(run.s.distance*9)%4];
          const w=img.naturalWidth/2, h=img.naturalHeight/2;
          if (w && art[5].naturalWidth && gate.double && !gate.hits) c.drawImage(art[5],0,0,art[5].naturalWidth/2,art[5].naturalHeight/2,x+12,base-64,65,72);
          if (w) c.drawImage(img,pose%2*w,Math.floor(pose/2)*h,w,h,x-34,base-67,68,76);
        } else if (kind === 'Departure') {
          rect('#111e2a',x-6,base-63,12,63);
          dot('#071b2c',x,base-51,18);
          dot('#ffbf44',x,base-51,11);
        } else if (kind === 'Ice') {
          for (let j=-1;j<=1;j++) {
            const h = j ? 34 : 48;
            rect('#5cc7f4',x+j*17-9,base-h,18,h+6);
            rect('#eaffff',x+j*17-9,base-h,18,6);
            rect('#bcf5ff',x+j*17-8,base-h,5,h);
          }
        }
        badge(!kind ? '❯❯' : kind === 'Departure' ? 'PULL' : gate.double && !gate.hits ? 'STEAM ×2' : 'STEAM',kind ? '#ffd16d' : '#68ffb3',x,base-7);
      }
    }
    c.restore();
  }
  function render() {
    const s = run.s, speed = 190 + s.level*28;
    const gate = s.gates[s.index];
    const ready = gate && gate.kind && !gate.cleared && gate.at-s.distance <= reach;
    c.setTransform(canvas.width/900,0,0,canvas.height/390,0,0);
    rect('#1b3549',0,0,900,390);
    if (art[s.level].naturalWidth) c.drawImage(art[s.level],0,0,900,420);
    rect('#081c34aa',0,86,900,304);
    for (let i=0;i<3;i++) {
      const base = y(i);
      rect('#07121eaa',0,base-15,900,30);
      for (let x=-(s.distance*speed%30);x<900;x+=30) rect('#7b645a',x,base-17,10,34);
      for (const d of [-10,8]) {
        rect('#26334a',0,base+d,900,6);
        rect(i===s.lane?'#79ffcb':'#b0c3d0',0,base+d,900,3);
      }
    }
    if (!reduced && s.pace>1.25 && !s.slow) {
      for(let i=0;i<23;i++) {
        const x=900-(i*97+s.distance*1100)%1050;
        rect('#cafaff77',x,84+(i*43)%193,55+i%5*14,1.5);
      }
    }
    drawSwitch(s,speed);
    rect('#ffc44e26',nose,80,reach*speed,226);
    rect('#ffcf68',nose+reach*speed,80,3,226);
    const previous=s.gates[s.index-1];
    if(previous?.express) {
      const tail=nose+(previous.at-s.distance)*speed*1.42;
      if(tail>-160) drawExpress(previous,tail,true);
    }
    for (let i=s.index;i<s.gates.length;i++) {
      const x = nose+(s.gates[i].at-s.distance)*speed*(s.gates[i].express?1.42:1);
      if (x>960) continue;
      drawGate(s.gates[i],x,i===s.index);
    }
    c.save();
    c.translate(880 * departure * departure,0);
    const base = y(s.position);
    if(s.shield) {
      c.strokeStyle='#75faff';
      c.lineWidth=4;
      c.beginPath();
      c.ellipse(140,base-32,80,46,0,0,2*Math.PI);
      c.stroke();
    }
    if (art[3].naturalWidth) c.drawImage(art[3],nose-123,base-64,127,76);
    if (s.level===2) badge('★','#ffca75',116,base-20);
    if (!reduced) {
      for(let i=0;i<10;i++) {
        const t=(i/10+s.distance*1.3)%1;
        dot('rgba(238,248,255,'+(.6-t*.6)+')',180-t*133,base-65-t*32,5+t*12);
      }
    }
    c.restore();
    if (!reduced) {
      for(let i=0;i<92;i++) dot('#ffffff99',(i*177+900-(s.distance*85)%900)%900,(i*53+s.distance*43)%390,1+i%2);
    }
    if (burst>0) for(let i=0;i<18;i++) dot('rgba(206,245,255,'+burst+')',nose+i*14,base-23+Math.sin(i)*13,8+i*.9);
    for(const p of particles) rect(p.color,p.x,p.y,5,4);
    drawTower(s);
    if (flash>0) rect('rgba(218,45,32,'+flash+')',0,0,900,390);
    rect('#0c1928',0,0,900,5);
    rect('#ffc967',0,0,900*s.distance/s.gates.at(-1).at,5);
    text('level-number','CHAPTER X  /  0'+(s.level+1)+'   •   '+s.score+' PTS');
    text('yard-title','♥'.repeat(s.lives)+'   '+s.index+' / '+s.gates.length+'   ×'+s.combo);
    text('objective',stages[s.level].title+' · ★'+s.stars);
    const pull = gate?.kind==='Departure';
    text('steam',pull?'Pull':'Steam');
    badge(s.slow?'BRAKE':Math.round(80*s.pace)+' MPH',s.pace>1.25?'#ff986f':'#ffda87',681,38);
    byId('steam').dataset.ready = String(!!ready && gate.lane===s.lane);
    byId('steam').disabled = s.cooldown>0;
    byId('brake').disabled = !s.brakes || s.slow>0;
    text('brake',s.slow ? s.slow.toFixed(1)+'s' : 'Brake '+s.brakes);
    if (!gate) return;
    const target = ['▲ Upper','◆ Middle','▼ Lower'][gate.lane];
    text('status',messageTime>0 ? message : target);
    text('nearby',gate.kind && !gate.cleared ? (ready && s.lane===gate.lane ? (pull?'PULL NOW':'STEAM NOW') : target+' · '+gate.kind) : gate.express ? 'Dodge · ★ bonus' : s.slow ? 'Braking' : 'Follow green');
  }
  function frame(now) {
    if (mode!=='play') return;
    const dt = Math.min(.05,(now-last)/1000);
    last = now;
    flash-=dt; burst-=dt; messageTime-=dt;
    pullTime+=dt;
    const dx=leverX(run.s.lane)-31-trentX;
    trentX+=reduced ? dx : Math.sign(dx)*Math.min(Math.abs(dx),dt*1350);
    for(const p of particles) {
      p.x+=p.dx*dt; p.y+=p.dy*dt; p.dy+=600*dt; p.life-=dt;
    }
    particles=particles.filter(p=>p.life>0);
    run.tick(dt);
    const next=run.s.gates[run.s.index];
    if(next && run.s.index%6===5 && !next.surge) {
      next.surge=true;
      effect('rail','Speed burst!');
    }
    if(next?.express && !next.warned && next.at-run.s.distance<1.75) {
      next.warned=true;
      effect('whistle','Oncoming train!');
    }
    const s = run.s;
    if (s.result==='won' && !reduced) {
      if (!departure) effect('rail');
      departure = Math.min(1, departure + dt / 1.25);
    }
    render();
    if (departure && departure<1) {
      text('status',s.level===2 ? 'To Buddy’s depot!' : 'Line clear!');
      text('nearby','');
      frameId=requestAnimationFrame(frame);
      return;
    }
    if (!s.result) { frameId=requestAnimationFrame(frame); return; }
    mode='result';
    const won=s.result==='won';
    text('result-title',won ? ['Points clear','Main line open','Next stop, Buddy’s depot!'][s.level] : 'Train stopped');
    text('result-copy', (won ? '' : s.lives ? 'Switch to the middle and hit Pull in the gold zone. ' : 'Three impacts stopped the train. ') +
      s.score+' points · Best streak '+s.best+' · ★ '+s.stars);
    byId('next').hidden=!won || s.level===2;
    byId('result-sheet').hidden=false;
    byId('result-title').focus();
    if (won) effect('whistle');
  }
  function resume() {
    if (document.hidden || window.TrentOrientation.blocked(true)) return;
    byId('pause-sheet').hidden=true;
    mode='play';
    last=performance.now();
    frameId=requestAnimationFrame(frame);
    canvas.focus();
  }
  function begin(level) {
    cancelAnimationFrame(frameId);
    run=createRun(level,effect);
    trentX=leverX(1)-31;
    particles=[];
    pullTime=1;
    departure=0;
    crossing=null;
    flash=burst=messageTime=0;
    startSheet.hidden=byId('result-sheet').hidden=true;
    byId('yard-ui').hidden=false;
    window.parent.postMessage({ type:'rescue-junction:ready',runId },location.origin);
    effect('whistle');
    render();
    resume();
  }
  function pause() {
    if (mode!=='play') return;
    mode='paused';
    cancelAnimationFrame(frameId);
    byId('pause-sheet').hidden=false;
    byId('resume').focus();
  }
  byId('start').onclick=()=>begin(byId('level').selectedIndex);
  byId('next').onclick=()=>begin(run.s.level+1);
  byId('retry').onclick=byId('restart').onclick=()=>begin(run.s.level);
  const actions = {
    up:()=>run.switchTo(run.s.lane-1), down:()=>run.switchTo(run.s.lane+1),
    steam:()=>run.steam(), brake:()=>run.brake()
  };
  for (const id of Object.keys(actions)) byId(id).onclick=()=>{ if(mode==='play') actions[id](); };
  canvas.onpointerdown=e=>{
    if(mode!=='play') return;
    const row=e.clientY*390/innerHeight;
    const lane=row>=287 ? (e.clientX*900/innerWidth-leverX(0))/110 : (row-y(0))/68;
    run.switchTo(Math.max(0,Math.min(2,Math.round(lane))));
  };
  document.addEventListener('keydown',e=>{
    if (e.repeat) return;
    if (e.code==='Escape') {
      if(mode==='play') pause();
      else if(mode==='paused') resume();
    }
    const id={ArrowUp:'up',ArrowDown:'down',Space:'steam',KeyB:'brake'}[e.code];
    if (mode==='play' && id) { e.preventDefault(); actions[id](); }
  });
  byId('pause').addEventListener('click', pause);
  byId('resume').addEventListener('click', resume);
  byId('done').addEventListener('click', () => {
    window.parent.postMessage({ type: 'rescue-junction:complete', runId }, location.origin);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.TrentOrientation.subscribe(() => {
    if (window.TrentOrientation.blocked(true)) pause();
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
