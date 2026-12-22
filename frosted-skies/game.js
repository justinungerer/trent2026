'use strict';
const canvas = document.querySelector('canvas');
const g = canvas.getContext('2d');
const W = 480, H = 760;
const MAX_HULL = 3 + (window.TrentMissionBonus || 0);
const params = new URLSearchParams(location.search);
const stage = params.get('stage');
const sequence = Number(params.get('sequence') || '0');
const LOADOUT_KEY = 'trent-frost-loadout-';
const scouts = stage === 'the-scout-screen';
const workshop = stage === 'workshop-approach';
const intercept = scouts || workshop;
const SCOUT_SECONDS = 14.25;
const SCOUT_HP = 96;
// Leave space only for the sleigh itself in every stage.
const FLIGHT_TOP = 45;
const FLIGHT_BOTTOM = H - 45;
const WORKSHOP_HULL = 3;
const OBJECTIVE_WAVES = scouts ? [1, 1, 1, 1, 1, 1, 1, 1] : [1, 2, 3, 4, 5, 5, 2, 5];
const OBJECTIVE_START = 14;
const OBJECTIVE_SPACING = 17;
const OBJECTIVE_LANES = [112, W - 112, W / 2];
const ui = Object.fromEntries(['score','hull','workshop-status','workshop-hull','phase','pause','sheet','title','brief','action','stack','weapon','guard'].map(id => [id, document.getElementById(id)]));
const workshopAlert = document.getElementById('workshop-alert');
const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
const colors = { red: '#e34751', gold: '#ffce71', ice: '#81f4ff', blue: '#4b899d', dark: '#203349', mint: '#b9ffe4' };
const CRAFT = {
  drone:  { hp: 4, speed: 92, size: 54, reload: 1.75, score: 180, hx: 23, hy: 16, touch: 26 },
  skiff:  { hp: 2, speed: 168, size: 38, reload: 0.88, score: 160, hx: 16, hy: 13, touch: 18 },
  hauler: { hp: 8, speed: 50, size: 76, reload: 2.05, score: 340, hx: 34, hy: 22, touch: 34 },
  bomber: { hp: 160, speed: 92, size: 104, score: 340, hx: 48, hy: 32 },
  wisp:   { hp: 2, speed: 146, size: 32, reload: 0.64, score: 150, hx: 14, hy: 14, touch: 17 },
  boss:   { hp: 70, speed: 74, size: 125, reload: 0.78, score: 2500, hx: 48, hy: 34, touch: 32 },
  flagship: { hp: 1400, speed: 60, size: 196, reload: scouts ? 1.12 : 1, score: 5000, hx: 78, hy: 49, touch: 51 }
};
const WEAPONS = {
  volley: { label: 'V-SHOT', mark: 'V', color: '#5fffc4', rate: .16 },
  flame: { label: 'FLAME', mark: 'F', color: '#ff7a3c', rate: 0.18 },
  missile: { label: 'MISSILE', mark: 'M', color: colors.gold, rate: 1.2 },
  laser: { label: 'LASER', mark: 'L', color: '#e7fdff', rate: 0.11 },
  homing: { label: 'HOMING', mark: 'H', color: '#ff868c', rate: 0.68 }
};
const ENEMY_FIRE_SCALE = 0.75 * 0.85 ** 2; // Two successive 15% reductions across all three flights.
// Workshop Approach (level 2) still fills the sky. Half the shots on that level only.
// Frosted Skies (level 3) keeps the same plane density as level 2, with 20% fewer shots.
const STAGE_FIRE_SCALE = ENEMY_FIRE_SCALE * (workshop ? 0.5 : !intercept ? 0.8 : 1);
const SHIELD_TIME = 7;
const KILLS_PER_DROP = 9;
// Workshop Approach and Frosted Skies both drop hearts a quarter more often.
const HEALTH_DROP_RATIO = .25 * (workshop || !intercept ? 1.25 : 1);
const MISSILE_BLAST_TIME = .42;
const LASER_LENGTH = 22;
const FLAGSHIP_PODS = ['flame', 'missile', 'laser', 'homing'];
const PODS = ['volley', ...FLAGSHIP_PODS];
// Angles are measured from forward (negative canvas Y).
const V_SPEED = 1040;
const V_ANGLE = 20 * Math.PI / 180;
const V_X = V_SPEED * Math.sin(V_ANGLE);
const V_Y = -V_SPEED * Math.cos(V_ANGLE);
const FLAME_REACH = 0.6 * H;
const FLAME_HALF = 46;
// Freeze the entry loadout for this flight. Checkpoint snapshots override it only
// when continuing, and a fresh retry never inherits pickups from a failed run.
function readCarriedLoadout() {
  if (sequence !== 2 && sequence !== 3) return ['laser'];
  try {
    const list = JSON.parse(params.get('loadout') || localStorage.getItem(LOADOUT_KEY + (sequence - 1)));
    if (Array.isArray(list) && list[0] === 'laser') {
      return ['laser', ...list.slice(1, 5).filter(name => Object.hasOwn(WEAPONS, name))];
    }
  } catch {}
  return ['laser'];
}
const startingStack = readCarriedLoadout();
function loadArt(name) {
  const image = new Image();
  image.src = './art/' + name + '.webp';
  return image;
}
const art = Object.fromEntries(['valley', 'sleigh', 'drone', 'boss', 'skiff', 'hauler', 'wisp']
  .map(name => [name, loadArt(name === 'valley' && scouts ? 'scout-valley' : name === 'valley' && workshop ? 'workshop-roofs' : name)]));
const weaponPod = loadArt('painted-pod');
const missileExplosion = loadArt('painted-missile-explosion');
if (workshop) art.bomber = loadArt('painted-formation-bomber');
const healthHeart = new Image();
healthHeart.src = '../chapter-2/art/painted-heart.webp';
const finalBossArt = intercept ? loadArt(scouts ? 'scout-command-aircraft' : 'workshop-siege-bomber') : null;
const terrainTiles = new Map();
function backgroundTile(image) {
  if (terrainTiles.has(image)) return terrainTiles.get(image);
  const tile = document.createElement('canvas');
  // Keep the terrain cache at device resolution without changing scroll distances.
  const density=Math.min(2,Math.max(1,Math.ceil(canvas.width/W)));
  tile.width = W*density;
  tile.logicalHeight = Math.ceil(W * image.naturalHeight / image.naturalWidth) + 100;
  tile.height = tile.logicalHeight*density;
  const context = tile.getContext('2d');
  context.scale(density,density);
  context.drawImage(image, 0, 0, W, tile.logicalHeight);
  context.globalCompositeOperation = 'destination-in';
  const edge = context.createLinearGradient(0, 0, 0, 100);
  edge.addColorStop(0, 'transparent');
  edge.addColorStop(1, '#fff');
  context.fillStyle = edge;
  context.fillRect(0, 0, W, tile.height);
  terrainTiles.set(image, tile);
  return tile;
}
function resizeCanvas() {
  // Size the buffer to the visible flight area, excluding the instruments.
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.Field?.density ?? 2, 2, (window.devicePixelRatio || 1) * Math.max(rect.width / W, rect.height / H)) || 1;
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const ready = image => !!image && image.complete && image.naturalWidth > 0;
function ship(kind, x, y, width, bank) {
  const sprite = art[kind];
  if (!ready(sprite)) return;
  const height = width * sprite.naturalHeight / sprite.naturalWidth;
  g.save();
  g.translate(x, y);
  g.rotate(bank);
  g.scale(1 - Math.abs(bank) * .22, 1);
  g.drawImage(sprite, -width / 2, -height / 2, width, height);
  g.restore();
}
function craftSprite(kind, x, y, width, bank) {
  if (kind === 'bomber') {
    ship(kind, x, y, width, 0);
    if (!ready(art.bomber)) return;
    g.save();
    for (const side of [-1, 1]) {
      const hubX = x + side * width * .162;
      const hubY = y + width * .134;
      const spin = reduceMotion.matches ? 0 : Math.sin(time * 43 + side) * .4;
      g.fillStyle = '#d8e7ef64';
      g.beginPath();
      g.ellipse(hubX, hubY, width * .093, width * (.014 + Math.abs(spin) * .056), spin, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f8dfad';
      g.globalAlpha = .27 + Math.abs(spin) * .7;
      g.fillRect(hubX - 1, hubY - width * .15, 2, 4);
      g.globalAlpha = 1;
    }
    g.restore();
    return;
  }
  if (kind === 'flagship' && ready(finalBossArt)) {
    g.save();
    g.translate(x, y);
    g.rotate(bank);
    g.drawImage(finalBossArt, -width / 2, -width * .34, width, width * .68);
    g.restore();
    return;
  }
  ship(kind === 'flagship' ? 'boss' : kind, x, y, width, bank);
  if (kind === 'flagship') {
    g.fillStyle = '#ffc681';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + side * width * .33, y + width * .12, 7, 10, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}
const largeCraft = kind => kind === 'boss' || kind === 'flagship';
const keys = new Set();
let state = 'intro', player, enemies, shots, bolts, sparks, parcels, time, score, wave, aim, drag, wraps, recoil, shake, kills;
let nextWave, objectiveWave, workshopHull, aimReleased;
let workshopAlertUntil;
let finalSpawned, clearAt;
let regularSpawnCount, eliteWarningUntil, minisAlive, finaleAt, shieldDrops;
let workshopDenseFlights;
let miniQueue;
// Level 2 used to reach the flagship about 100s in. Stretch that flight by a quarter.
// Level 3 used to reach it about 81s in, then a quarter for each elite, then another 30%.
const CROSSING_SECONDS = 2 * OBJECTIVE_SPACING;
const workshopFinale = 100 * 1.25;
const valleyFinale = 81 * (1 + 0.25 * 2) * 1.3;
const stageTitle = scouts ? 'The Scout Screen' : 'Workshop Approach';
const stageBrief = scouts
  ? 'Stop six scouts and two reinforcements. Destroy the command plane. Each escape costs the workshop one hit.'
  : 'Stop six waves plus two reserve waves. Each missed wave costs one hit. Beat the commander, then shoot the siege bomber’s wings to cut its volleys. It fires every second.';
const stars = Array.from({ length: 95 }, (_, i) => ({ x: (i * 179.31) % W, y: (i * 117.69) % H, s: 1 + i % 3 }));
const pulse = document.createElement('button');
pulse.textContent='Pulse ×1';
pulse.title='Clear regular aircraft and their fire once per level. Bosses are immune.';
pulse.style.cssText='position:absolute;right:12px;bottom:max(28px,env(safe-area-inset-bottom));padding:10px 14px;min-height:48px;background:#173649e6;border:2px solid #ffdc98;color:#ffdc98;border-radius:24px';
canvas.after(pulse);
let pulseAt, wreckage, passId, exposure, cloudCover, scanned, debris;
function cloudPosition(t){return {x:W/2+130*Math.sin(t*.82),y:515+88*Math.sin(t*1.17)}}
let bridgePassed=-1;
  function bend(y){return 64*Math.sin((y-time*225)*.008);}
  function bridge(){
    const span=Math.floor(time%12/6),y=(time%6-1)*225;
    return {y,x:W/2+bend(y),id:passId*2+span};
  }
  function overpass(){
    const b=bridge(),a=Winter.image('frosted-skies/art/viaduct.webp');
    if(b.y<-80||b.y>H+80||!a.naturalWidth)return;
    g.save();g.translate(b.x,b.y);
    g.shadowColor='#020913';g.shadowBlur=14;g.shadowOffsetY=10;
    g.drawImage(a,-372,-128,744,256);g.shadowOffsetY=0;
    for(const x of [-73,73]){
      g.fillStyle='#fff5cc';g.shadowColor='#ffae39';g.shadowBlur=10;
      g.fillRect(x-3,-28,6,50);
      polygon('#ffce79',[[x-8,31],[x+8,31],[x,40]]);
    }
    g.restore();
  }
function lampAt(y,side){
 const pivot=side<0?0:W;
 return pivot+(240+Math.cos(time*1.3)*190-pivot)*(1-y/H);
}
function flyPass(dt){
 const id=Math.floor(time/12);
 if(id!==passId){
  passId=id;exposure=0;
  if(id%3)window.Field?.note(id%3===1?'Cloud cover · Hide from enemy fire':'Fly between the bridge lights for a shield',1650);
 }
 cloudCover=scanned=false;
 if(id%3===1){
  const c=cloudPosition(time);
  cloudCover=Math.hypot((player.x-c.x)/98,(player.y-c.y)/65)<1;
 }else if(id%3===2){
      const b=bridge();
      if(b.y>=player.y&&bridgePassed!==b.id){
        bridgePassed=b.id;
        if(Math.abs(player.x-b.x)<73){
          player.shield=Math.max(player.shield,2);score+=100;
          window.Field?.note('Under the bridge  +100  •  Shield',1100);
        }else exposure=.85;
      }
  scanned=[-1,1].some(side=>Math.abs(player.x-lampAt(player.y,side))<16+60*(1-player.y/H));
  exposure=clamp(exposure+(scanned?dt:-dt*1.6),0,.85);
 }
}
function shedPart(enemy,side){
 if(reduceMotion.matches)return;
 debris.push({kind:enemy.kind,x:enemy.x,y:enemy.y,side,at:time});
 if(debris.length>24)debris.shift();
}
function drawBreakup(){
 if(reduceMotion.matches)return;
 for(const part of debris){
  const t=time-part.at;
  if(t>1.35)continue;
  const w=CRAFT[part.kind].size,side=part.side;
  const x=part.x+side*(w*.34+t*96),y=part.y-52*t+195*t*t;
  g.save();g.globalAlpha=Math.min(1,(1.35-t)*2);
  g.translate(x,y);g.rotate(side*t*6);g.scale(1-t*.32,1-t*.32);
  g.beginPath();g.rect(-w*.14,-w*.35,w*.3,w*.7);g.clip();
  craftSprite(part.kind,-w*.35*side,0,w,0);g.restore();
 }
 for(const w of wreckage){
  const t=time-w.at;if(t<.66||t>1.1)continue;
  const f=(t-.66)/.44,big=largeCraft(w.kind)?1.6:1;
  const x=w.x+w.dir*40,y=w.y+69;
  if(ready(missileExplosion)){
        const cell=missileExplosion.naturalWidth/2,frame=Math.min(3,Math.floor(f*4)),size=130*big;
        g.save();g.globalAlpha=Math.min(1,(1-f)*3);
        g.drawImage(missileExplosion,frame%2*cell,Math.floor(frame/2)*cell,cell,cell,x-size/2,y-size/2,size,size);
        g.restore();
      }
      haze(x,y,54*big*f+10,32*big*f+10,'rgba(255,95,19,'+(1-f)+')');
  haze(x,y,32*big*(1-f),24*big*(1-f),'rgba(255,233,138,'+(1-f)+')');
 }
}
function discharge(){
  if(state!=='playing'||pulse.disabled)return;
  pulse.disabled=true;
  if(flightPost)flightPost.spent=true;
  pulse.textContent='Spent';
  pulse.style.opacity='.55';
  pulseAt=time;
  bolts=bolts.filter(b=>b.boss);
  for(const e of enemies)if(!largeCraft(e.kind)&&e.hp>0&&exposed(e)) harm(e,e.hp,e.x,e.y);
  window.TrentSfx?.play('blast');
}
pulse.onclick=discharge;
window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat)discharge()});
let flightPost;
  function reset() {
    const restore=window.Field?.begin(state==='lost' && !!flightPost) && flightPost;
    if(!restore)flightPost=null;
  wreckage=[];debris=[];bridgePassed=-1;passId=0;exposure=0;cloudCover=scanned=false;pulseAt=-10;pulse.disabled=false;pulse.style.opacity='1';pulse.textContent='Pulse ×1';
  nextWave = 1.35;
  objectiveWave = 0;
  workshopHull = WORKSHOP_HULL;
  workshopAlertUntil = 0;
  finalSpawned = false;
  regularSpawnCount = 0;
  workshopDenseFlights = 0;
  eliteWarningUntil = 0;
  clearAt = null;
  minisAlive = 0;
  finaleAt = (intercept ? workshopFinale : valleyFinale) + CROSSING_SECONDS;
  miniQueue = scouts ? [] : workshop ? [finaleAt * .75] : [finaleAt * .5, finaleAt * .75];
  aimReleased = false;
  player = {
    x: W / 2, y: 625, hull: MAX_HULL, bank: 0, shield: 0, guard: 0,
    stack: startingStack.slice(), cool: startingStack.map(() => 0)
  };
  shieldDrops = (scouts ? [5, 25, 50] : [5, finaleAt * 0.28, finaleAt * 0.62]).map((at, index) => ({
    at, x: index % 2 ? 340 : 140, sent: false
  }));
  shieldDrops.push({at:finaleAt-15,x:W/2,sent:false});
  enemies = []; shots = []; bolts = []; sparks = []; parcels = [];
  wraps = []; recoil = 0; shake = 0; time = 0; score = 0; wave = 0; aim = null; drag = null; kills = 0;
  if(restore){
      ({time,score,wave,kills,objectiveWave,regularSpawnCount,workshopDenseFlights,workshopHull}=restore);
      if(restore.spent){
        pulse.disabled=true;pulse.style.opacity='.55';pulse.textContent='Spent';
      }
      player.stack=restore.stack.slice();
      player.cool=player.stack.map(()=>0);
      player.shield=3;
      miniQueue=restore.queue.slice();
      enemies=structuredClone(restore.missionEnemies);
      minisAlive=enemies.filter(e=>e.kind==='boss').length;
      ui.phase.textContent=restore.phase;
      shieldDrops.forEach(d=>d.sent=d.at<time);
      nextWave=time+2;
      window.Field?.note('Back at the flight checkpoint');
    }
    ui.score.textContent=String(score).padStart(6,'0');
  paintHull();
  paintWorkshop();
  ui.phase.textContent = scouts || workshop ? stageTitle : 'THE FROZEN VALLEY';
  paintStack();
  paintGuard();
}
if (intercept) {
  ui.title.textContent = stageTitle;
  ui.brief.textContent = stageBrief;
}
function paintStack() {
  ui.weapon.textContent = ['NOSE LASER', ...player.stack.slice(1).map(name => WEAPONS[name].label)].join(' + ');
  ui.stack.replaceChildren(...player.stack.slice(1).map(name => {
    const spec = WEAPONS[name];
    const slot = document.createElement('span');
    slot.textContent = spec.mark;
    slot.title = spec.label;
    slot.style.color = spec.color;
    return slot;
  }));
}
function paintGuard() {
  if (!ui.guard) return;
  const left = Math.ceil(player.guard);
  const label = left > 0 ? 'SHIELD ' + left : '';
  if (ui.guard.hidden !== (left <= 0)) ui.guard.hidden = left <= 0;
  if (ui.guard.textContent !== label) ui.guard.textContent = label;
}
function overlay(next, title, brief, label) {
  state = next; drag = null; aim = null; keys.clear();
  ui.title.textContent = title;
  ui.brief.textContent = brief;
  ui.action.textContent = label;
  const restart = document.getElementById('restart-sequence');
  if (restart) restart.hidden = next !== 'paused' && next !== 'lost';
  const steps = ui.brief.parentElement;
  if (steps) {
    Array.prototype.forEach.call(steps.children, function (item) {
      if (item !== ui.brief) item.hidden = next === 'lost';
    });
  }
  ui.sheet.hidden = false;
}
window.addEventListener('trent:retry-level',()=>{if(state==='paused'){reset();ui.action.click();}});
ui.action.onclick = () => {
  if (state === 'cleared' && params.has('runId') && window.parent !== window) {
    finishFlight();
    return;
  }
  if (state !== 'paused') reset();
  state = 'playing';
  ui.sheet.hidden = true;
};
function pause() {
  if (state === 'playing') overlay('paused', 'HOLD POSITION', 'The CIA says this is an excellent time to check whether the fruitcake has stopped glowing.', 'Resume flight');
}
ui.pause.onclick = pause;
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k) && state === 'playing') {
    e.preventDefault();
    keys.add(k);
  }
  if (k === 'escape' && !e.repeat) {
    if (state === 'paused') ui.action.click();
    else pause();
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { drag = null; aim = null; keys.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
function pointer(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function beginSteer(id, point) {
  if (state !== 'playing' || drag || window.TrentGameOrientation?.blocked()) return false;
  const p = pointer(point);
  drag = { id, dx: player.x - p.x, dy: player.y - p.y };
  aimReleased = false;
  return true;
}
function steer(id, point) {
  if (drag?.id !== id) return;
  const p = pointer(point);
  aim = { x: clamp(p.x + drag.dx, 25, W - 25), y: clamp(p.y + drag.dy, FLIGHT_TOP, FLIGHT_BOTTOM) };
}
function endSteer(id, canceled) {
  if (drag?.id !== id) return;
  drag = null;
  if (canceled) aim = null;
  else aimReleased = true;
}
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || !beginSteer(e.pointerId, e)) return;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') steer(e.pointerId, e);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, e => {
    if (e.pointerType !== 'touch') endSteer(e.pointerId, event !== 'pointerup');
  });
}
// Explicit touch handling keeps steering inside an iOS campaign iframe.
for (const event of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
  canvas.addEventListener(event, e => {
    for (let index = 0; index < e.changedTouches.length; index++) {
      const touch = e.changedTouches[index];
      const id = 'touch-' + touch.identifier;
      if (event === 'touchstart') beginSteer(id, touch);
      else if (event === 'touchmove') steer(id, touch);
      else {
        if (event === 'touchend') steer(id, touch);
        endSteer(id, event === 'touchcancel');
      }
    }
    if (state === 'playing' && e.cancelable) e.preventDefault();
  }, { passive: false });
}
window.TrentOrientation.subscribe(() => {
  if (window.TrentGameOrientation?.blocked()) {
    drag = null;
    aim = null;
  }
});
function burst(x, y, color, n = 14, spread = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 35 + Math.random() * 160;
    sparks.push({ x, y, vx: Math.cos(a) * v * spread, vy: Math.sin(a) * v * spread, life: .35 + Math.random() * .35, color });
  }
}
function stackShift(index) {
  if (index === 0) return 0;
  const side = index % 2 ? -1 : 1;
  return side * (28 + Math.floor((index - 1) / 2) * 24);
}
function inFlame(px, py, ox, oy) {
  const dy = oy - py;
  if (dy < 0 || dy > FLAME_REACH) return false;
  return Math.abs(px - ox) <= FLAME_HALF * (dy / FLAME_REACH);
}
function enemyInFlame(enemy, ox, oy) {
  const spec = CRAFT[enemy.kind];
  return [
    [enemy.x, enemy.y],
    [enemy.x - spec.hx, enemy.y],
    [enemy.x + spec.hx, enemy.y],
    [enemy.x, enemy.y - spec.hy],
    [enemy.x, enemy.y + spec.hy]
  ].some(([x, y]) => inFlame(x, y, ox, oy));
}
function flameOrigin(index) {
  return { x: player.x + stackShift(index), y: player.y - 28 };
}
function workshopFullCount(added) {
  return Math.min(8, 6 + Math.floor(added / 2));
}
function thinDenseFlight(full) {
  // Extra guns stack a second row. Those tighter flights average exactly
  // 20% fewer planes. The leftover fraction is paid out as a whole plane.
  const scaled = full * 0.8;
  const index = workshopDenseFlights++;
  return Math.floor(scaled * (index + 1)) - Math.floor(scaled * index);
}
function skyPressure() {
  const added = Math.max(0, player.stack.length - 1);
  // More guns cut the sky down. The next flight is already arriving, so it never goes clear.
  if (scouts) return { count: added >= 4 ? 5 : 4, interval: 2.19 - added * 0.07, armed: false };
  // Level 2 and level 3 share the same flight size and spacing.
  return { count: workshopFullCount(added), interval: Math.max(1.25, 1.65 - added * 0.05), armed: false };
}
function workshopArmed() {
  return !!(workshop && skyPressure().armed);
}
function spawn() {
  const next = wave++;
  const pressure = skyPressure();
  const armed = pressure.armed;
  const fill = true;
  let count = (workshop || !intercept) && pressure.count > 6
    ? thinDenseFlight(pressure.count)
    : pressure.count;
  // Nazi elite fights keep half as many other planes in the sky.
  if (fightingElite()) count = Math.max(1, Math.ceil(count / 2));
  const pool = ['drone', 'skiff'];
  if (next >= 1) pool.push('hauler');
  if (next >= 3) pool.push('wisp');
  const cols = Math.min(6, count);
  const span = (W - 80) / Math.max(1, cols - 1);
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 40 + col * span;
    const kind = pool[(i + next) % pool.length];
    const spec = CRAFT[kind];
    regularSpawnCount++;
    const strafe = regularSpawnCount % 5 === 0;
    if (!strafe || fill) enemies.push({
      x, y: -52 - row * 58 - (col % 3) * 14,
      base: x, age: 0,
      fire: spec.reload * (0.4 + (i % 4) * 0.18),
      hp: spec.hp, kind, mode: (next + i) % 3, side: (i + next) % 2 ? 1 : -1,
      crossing: time >= finaleAt-CROSSING_SECONDS && !finalSpawned, armedExtra: armed && i >= 6, born: time
    });
    if (strafe) {
      const direction = (i + next) % 2 ? 1 : -1;
      enemies.push({
        kind, hp: spec.hp,
        x: direction > 0 ? -68 - i * 35 : W + 68 + i * 35,
        y: H * (.1 + Math.random() * .2), direction, age: 0, fire: .45 + i * .2, passes: 0,
        armedExtra: armed, born: time
      });
    }
  }
}
function spawnObjectiveWave() {
  const x = OBJECTIVE_LANES[objectiveWave % OBJECTIVE_LANES.length];
  const kind = scouts ? 'drone' : 'bomber';
  const hp = scouts ? SCOUT_HP : CRAFT.bomber.hp;
  const count = OBJECTIVE_WAVES[objectiveWave++];
  const formation = { hitWorkshop: false };
  for (let i = 0; i < count; i++) {
    enemies.push({ kind, x, y: -50 - i * 84, base: x, side: x > W / 2 ? -1 : 1,
      age: 0, hp, maxHp: hp, objective: true, formation });
  }
  ui.phase.textContent = `${scouts ? 'SCOUT' : 'BOMBER WAVE'} ${objectiveWave}/${OBJECTIVE_WAVES.length}`;
}
function thinObjectiveSky() {
  if (!enemies.some(enemy => enemy.objective && enemy.hp > 0 && !enemy.escaped)) return;
  // Keep two regular flight slots empty for the duration of the objective.
  const gone = enemies.filter(enemy => enemy.withdrawn && enemy.y < H + 40).length;
  const regulars = regularSky().filter(enemy => !enemy.direction)
    .sort((a, b) => Number(exposed(b)) - Number(exposed(a)));
  for (const enemy of regulars.slice(0, Math.max(0, 2 - gone))) {
    enemy.withdrawn = { x: enemy.x, y: enemy.y, at: time };
  }
}
function spawnBoss(kind) {
  if (kind === 'flagship') {
    finalSpawned = true;
    bolts = [];
    nextWave = Infinity;
    eliteWarningUntil = time + 2;
  }
  if (kind === 'boss') {
    eliteWarningUntil = time + 2;
    easeEliteSky();
  }
  const flagshipHp = intercept ? CRAFT.flagship.hp / 2 : CRAFT.flagship.hp;
  const hp = kind === 'flagship' ? flagshipHp : flagshipHp * 0.25;
  enemies.push({ engines:kind==="flagship"&&!scouts?[hp*.13,hp*.13]:null, kind, x: W / 2, y: -110, age: 0, fire: kind === "flagship" && !scouts ? CRAFT.flagship.reload : 2.5, hp, maxHp: hp, mode: 0, weaponDrops: 0 });
  ui.phase.textContent = kind === 'flagship' ? (scouts ? 'FINAL RECON COMMAND AIRCRAFT' : workshop ? 'FINAL WORKSHOP SIEGE BOMBER' : 'FINAL FLAGSHIP') :
    scouts ? 'SCOUT COMMANDER' : workshop ? 'WORKSHOP COMMANDER' : 'CONVOY SIGNAL JAMMER';
}
function shoot(enemy) {
  const aim = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  const bolt = (ang, speed, ox = 0, oy = 10) => {
    bolts.push({ boss:largeCraft(enemy.kind), x: enemy.x + ox, y: enemy.y + oy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed });
  };
  const wingsLost = enemy.engines?.filter(hp => hp <= 0).length || 0;
  enemy.fire = CRAFT[enemy.kind].reload;
  if (enemy.kind === 'boss') {
    if (workshop && enemy.mode++ % 2 === 0) {
      for (const port of [-38, 0, 38]) bolt(Math.PI / 2, 235, port);
    } else {
      for (const offset of (scouts ? [-.28, 0, .28] : [-.46, -.23, 0, .23, .46])) bolt(aim + offset, 195);
    }
  } else if (enemy.kind === 'flagship') {
    const pattern = enemy.mode++ % 3;
    if (scouts) {
      for (const offset of (pattern === 0 ? [-.6, -.3, 0, .3, .6] : [-.2, 0, .2])) bolt(aim + offset, pattern === 0 ? 185 : 270);
      if (pattern === 2) for (const port of [-65, 65]) bolt(Math.PI / 2, 310, port);
      return;
    }
    if (workshop && pattern === 1) {
      // A broken wing loses its outer gun. The inner guns fire from the fuselage.
      for (const side of [-1, 1]) {
        const broken = enemy.engines[side < 0 ? 0 : 1] <= 0;
        for (const port of (broken ? [18, 38] : [26, 52, 78])) bolt(Math.PI / 2, 260, side * port, 26);
      }
      bolt(Math.PI / 2, 260, 0, 26);
      return;
    }
    if (pattern === 0) {
      let spread = [-.62, -.41, -.20, 0, .20, .41, .62];
      if (!workshop && wingsLost === 1) {
        spread = enemy.engines[0] <= 0 ? spread.slice(0, 5) : spread.slice(2);
      } else if (!workshop && wingsLost === 2) {
        spread = [-.30, -.10, .10, .30];
      }
      for (const offset of spread) bolt(aim + offset, 206);
    } else if (pattern === 1) {
      for (const port of [-59, -31, 31, 59]) {
        if (Math.abs(port) === 59 && enemy.engines[port < 0 ? 0 : 1] <= 0) continue;
        bolt(Math.PI / 2, 305, port, 26);
      }
    } else if (!workshop && wingsLost === 2) {
      for (const offset of [-.16, 0, .16]) bolt(aim + offset, 258, 0, 14);
    } else {
      for (const side of [-1, 1]) {
        const broken = enemy.engines[side < 0 ? 0 : 1] <= 0;
        const port = side * (broken ? 32 : 64);
        const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x - port);
        for (const offset of (broken ? [-.1, .1] : [-.16, 0, .16])) bolt(angle + offset, 258, port, 14);
      }
    }
  } else if (enemy.kind === 'skiff') {
    const px = Math.cos(aim + Math.PI / 2) * 8;
    const py = Math.sin(aim + Math.PI / 2) * 8;
    bolt(aim, 248, px, 8 + py);
    bolt(aim, 248, -px, 8 - py);
  } else if (enemy.kind === 'hauler') {
    for (const offset of [-.7, 0, .7]) bolt(aim + offset, 158);
  } else if (enemy.kind === 'wisp') {
    bolt(Math.PI / 2, 268, 0, 12);
  } else {
    bolt(aim, 205);
  }
}
function fly(enemy, dt) {
  const spec = CRAFT[enemy.kind];
  enemy.age += dt;
  if (enemy.direction) {
    enemy.x += enemy.direction * 152 * dt;
    if (enemy.direction > 0 ? enemy.x > W + 65 : enemy.x < -65) {
      enemy.passes++;
      enemy.direction *= -1;
      enemy.x = enemy.direction > 0 ? -65 : W + 65;
      enemy.y += H * .1;
      if (enemy.y > H * .9) enemy.y = H * .1;
    }
    return;
  }
  if (enemy.objective) {
    if (enemy.kind === 'bomber') {
      enemy.y += spec.speed * dt;
      if (enemy.y >= H) missObjective(enemy);
      return;
    }
    enemy.x = clamp(enemy.base + Math.sin(enemy.age * 1.4) * 86 * enemy.side, 37, W - 37);
    if (enemy.age < SCOUT_SECONDS - 2) enemy.y = Math.min(225, enemy.y + 75 * dt);
    else enemy.y -= 168 * dt;
    if (enemy.age >= SCOUT_SECONDS) missObjective(enemy);
    return;
  }
  if (largeCraft(enemy.kind)) {
    const final = enemy.kind === 'flagship';
    enemy.y = Math.min(final ? 162 : 144, enemy.y + spec.speed * dt);
    enemy.x = 240 + Math.sin(enemy.age * (final ? .86 : 1.1)) * (final ? 87 : 113);
    return;
  }
  let speed = spec.speed, amp = 40, freq = 1.4;
  if (enemy.kind === 'drone') {
    speed = enemy.mode === 2 ? spec.speed * 1.28 : spec.speed;
    amp = enemy.mode === 1 ? 64 : 38;
    freq = enemy.mode === 0 ? 2 : 1.1;
  } else if (enemy.kind === 'skiff') {
    amp = 54; freq = 3.3;
  } else if (enemy.kind === 'hauler') {
    amp = 78; freq = 0.62;
  } else if (enemy.kind === 'wisp') {
    amp = 76; freq = 4.5;
  }
  enemy.y += speed * dt;
  if (enemy.crossing) {
    // Opposing flights trade sides in a fan, then peel back out.
    const sweep = (1-Math.cos(enemy.age*(scouts ? .85 : workshop ? 1 : 1.18)))*.5;
    enemy.x = clamp(enemy.base + (W-2*enemy.base)*sweep + enemy.side*38,22,W-22);
  } else enemy.x = clamp(enemy.base + Math.sin(enemy.age * freq) * enemy.side * amp, 22, W - 22);
}
function paintHull() {
  Aftermath.badge(ui.hull,1-player.hull/MAX_HULL);
  ui.hull.textContent = '◆'.repeat(player.hull) + '◇'.repeat(MAX_HULL - player.hull);
}
function paintWorkshop() {
  ui['workshop-status'].hidden = !intercept;
  ui['workshop-hull'].textContent = '◆'.repeat(workshopHull) + '◇'.repeat(WORKSHOP_HULL - workshopHull);
  ui['workshop-hull'].setAttribute('aria-label', `${workshopHull} of ${WORKSHOP_HULL} workshop hit points`);
}
function missObjective(enemy) {
  enemy.escaped = true;
  if (enemy.formation.hitWorkshop) return;
  enemy.formation.hitWorkshop = true;
  const message = enemy.kind === 'bomber' ? 'The workshop was bombed' : 'The scout exposed the workshop';
  workshopHull--;
      window.Field?.hit('Workshop hit');
  paintWorkshop();
  workshopAlert.textContent = message;
  workshopAlertUntil = performance.now() + 3000;
  ui.phase.textContent = 'WORKSHOP HIT';
  if (window.TrentSfx) window.TrentSfx.play('blast');
  if (workshopHull === 0) gameOver('workshop');
}
function fightingElite() {
  return enemies.some(enemy => enemy.kind === 'boss' && enemy.hp > 0 && !enemy.escaped);
}
function regularSky() {
  return enemies.filter(enemy => enemy.hp > 0 && !enemy.escaped && !enemy.withdrawn && !enemy.objective && !largeCraft(enemy.kind));
}
function easeEliteSky() {
  // Keep half the regular craft while a Nazi elite is in the fight.
  const regulars = regularSky();
  regulars.sort((a, b) => (b.born || 0) - (a.born || 0));
  const keep = Math.ceil(regulars.length / 2);
  for (const enemy of regulars.slice(keep)) enemy.escaped = true;
}
function easeWorkshop() {
  nextWave = Math.max(nextWave, time + 6);
  for (const enemy of enemies) if (enemy.armedExtra) enemy.escaped = true;
  const regulars = regularSky();
  regulars.sort((a, b) => (b.born || 0) - (a.born || 0));
  for (const enemy of regulars.slice(6)) enemy.escaped = true;
}
function hit() {
  if (player.shield > 0 || player.guard > 0) return;
  shake = .28;
  window.Field?.hit('Hull −1');
  player.hull--;
  Front.sound('glass-crack',.64);
  player.shield = 2;
  const wasArmed = workshopArmed();
  if (player.stack.length > 1) {
    player.stack = [player.stack[0]];
    player.cool = [player.cool[0] || 0];
    paintStack();
  }
  if (wasArmed && !workshopArmed()) easeWorkshop();
  burst(player.x, player.y, colors.gold, 23);
  if (window.TrentSfx) window.TrentSfx.play('body');
  paintHull();
  if (!player.hull) gameOver();
}
function gameOver(reason) {
  overlay('lost', window.Field?.failureTitle || 'Game over', window.TrentGameOver('frost', scouts ? 0 : workshop ? 1 : 2, reason), 'Restart level');
}
function grant(pod) {
  if (pod.kind === 'health') {
    player.hull = Math.min(MAX_HULL, player.hull + 1);
    paintHull();
    if (window.TrentSfx) window.TrentSfx.play('life');
    burst(pod.x, pod.y, colors.mint, 16);
    return;
  }
  if (pod.kind === 'shield') {
    player.guard = Math.max(player.guard, SHIELD_TIME);
    paintGuard();
    if (window.TrentSfx) window.TrentSfx.play('block');
    burst(pod.x, pod.y, colors.ice, 18);
    return;
  }
  const kind = pod.kind;
  if (player.stack.length >= 5) {
    player.stack.splice(1, 1);
    player.cool.splice(1, 1);
  }
  player.stack.push(kind);
  player.cool.push(0);
  burst(pod.x, pod.y, WEAPONS[kind].color, 16);
  paintStack();
}
function rollHealthDrop(x, y, chance) {
  if (Math.random() < chance) parcels.push({ x: clamp(x, 18, W - 18), y, kind: 'health' });
}
function fell(enemy) {
  for(const side of [-1,1])if(!enemy.engines||enemy.engines[side===1?1:0]>0)shedPart(enemy,side);
  wreckage.push({kind:enemy.kind,x:enemy.x,y:enemy.y,at:time,dir:enemy.x<W/2?-1:1});
  if(wreckage.length>12)wreckage.shift();
  const boss = largeCraft(enemy.kind);
  wraps.push({ x: enemy.x, y: enemy.y, age: 0, kind: enemy.kind });
  score += CRAFT[enemy.kind].score;
  burst(enemy.x, enemy.y, colors.gold, boss ? 60 : 22);
  if (!boss) {
    const dropsWeapon = ++kills % KILLS_PER_DROP === 0;
    if (dropsWeapon) parcels.push({ x: enemy.x, y: enemy.y, kind: PODS[((kills / KILLS_PER_DROP) - 1) % PODS.length] });
    const healthX = enemy.x + (enemy.x > W / 2 ? -38 : 38);
    rollHealthDrop(dropsWeapon || enemy.objective ? healthX : enemy.x, enemy.y, HEALTH_DROP_RATIO / KILLS_PER_DROP);
  }
  if (enemy.objective) {
    // Award the objective weapon once per formation, when its last bomber falls.
    if (scouts || !enemies.some(other => other.objective && other.hp > 0 && !other.escaped)) {
      parcels.push({ x: enemy.x, y: enemy.y, kind: scouts ? 'laser' : 'homing' });
    }
    rollHealthDrop(enemy.x, enemy.y + 44, HEALTH_DROP_RATIO);
    ui.phase.textContent = scouts ? 'SCOUT DOWN' : 'BOMBER DOWN';
  }
  if (enemy.kind === 'boss') {
    minisAlive = Math.max(0, minisAlive - 1);
    ui.phase.textContent = 'ELITE DOWN';
  }
  if (enemy.kind === 'flagship') {
    clearAt = time + 2;
    player.shield = 3;
    bolts = [];
    ui.phase.textContent = 'FINAL BOSS DOWN · AIRSPACE CLEAR';
  }
  ui.score.textContent = String(score).padStart(6, '0');
}
function clearFlight(result) {
  const campaign = params.has('runId') && window.parent !== window;
  if (campaign && (sequence === 1 || sequence === 2)) {
    try { localStorage.setItem(LOADOUT_KEY + sequence, JSON.stringify(player.stack)); } catch {}
  }
  overlay('cleared', 'LEVEL CLEARED', result + ' Final score: ' + score + '.', campaign ? 'Continue' : 'Fly again');
}
function finishFlight() {
  if (state !== 'cleared') return;
  state = 'won';
    window.Field?.score(score);
  ui.action.disabled = true;
  const skyDetail = { score, hull: player.hull, loadout: player.stack.slice() };
  window.dispatchEvent(new CustomEvent('frosted-skies:complete', { detail: skyDetail }));
  if (window.parent !== window) {
    const skyRelay = { type: 'frosted-skies:complete', detail: skyDetail };
    const skyRun = params.get('runId');
    if (skyRun) skyRelay.runId = skyRun;
    window.parent.postMessage(skyRelay, (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '*');
  }
}
function exposed(enemy) {
  if (enemy.withdrawn || enemy.escaped) return false;
  const spec = CRAFT[enemy.kind];
  const left = enemy.x - spec.hx;
  const right = enemy.x + spec.hx;
  const top = enemy.y - spec.hy;
  const bottom = enemy.y + spec.hy;
  const seenW = Math.min(right, W) - Math.max(left, 0);
  const seenH = Math.min(bottom, H) - Math.max(top, 0);
  if (seenW <= 0 || seenH <= 0) return false;
  return seenW * seenH >= (right - left) * (bottom - top) * 0.05;
}
function harm(enemy, dmg, x, y) {
  if (enemy.hp <= 0 || !exposed(enemy)) return;
  if(enemy.engines && Math.abs(x-enemy.x)>CRAFT.flagship.hx*.32){
    const side=x<enemy.x?0:1;
    if(enemy.engines[side]>0 && (enemy.engines[side]-=dmg)<=0){
      shedPart(enemy,side?1:-1);burst(x,y,colors.gold,22);
      window.Field?.note((side?'Right':'Left')+' engine disabled');
      window.TrentSfx?.play('blast');
    }
  }
  enemy.hp -= dmg;
  if(largeCraft(enemy.kind)&&enemy.maxHp){
    const lost=Math.floor(6*(1-enemy.hp/enemy.maxHp));
    if(lost>(enemy.panelsLost||0)){
      enemy.panelsLost=lost;
      enemy.panelTime=time;
    }
  }
  if (enemy.kind === 'flagship') {
    const quartersLost = Math.min(4, Math.floor((enemy.maxHp - Math.max(0, enemy.hp)) / (enemy.maxHp / 4)));
    while (enemy.weaponDrops < quartersLost) {
      parcels.push({
        x: enemy.x + (enemy.weaponDrops % 2 ? 18 : -18),
        y: enemy.y + CRAFT.flagship.hy + 14,
        kind: FLAGSHIP_PODS[enemy.weaponDrops % FLAGSHIP_PODS.length]
      });
      rollHealthDrop(enemy.x, enemy.y + CRAFT.flagship.hy + 58, HEALTH_DROP_RATIO);
      enemy.weaponDrops++;
    }
  }
  enemy.impact = .12;
  burst(x, y, colors.ice, 4);
  if (enemy.hp <= 0) fell(enemy);
}
function explodeMissile(shot, target, { x, y }) {
  const radius = CRAFT[target?.kind || 'hauler'].size / 2;
  sparks.push({ x, y, vx: 0, vy: 0, color: colors.gold, life: MISSILE_BLAST_TIME, ring: radius });
  burst(x, y, '#ff9750', 16, .5);
  if (window.TrentSfx) window.TrentSfx.play('blast');
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || enemy.escaped) continue;
    const { hx, hy } = CRAFT[enemy.kind];
    const dx = Math.max(0, Math.abs(enemy.x - x) - hx);
    const dy = Math.max(0, Math.abs(enemy.y - y) - hy);
    if (Math.hypot(dx, dy) <= radius) harm(enemy, shot.dmg, enemy.x, enemy.y);
  }
}
function segmentHit(shot, enemy, pad = 0) {
  const spec = CRAFT[enemy.kind];
  if (shot.primary) {
    const tailY = Math.min(shot.muzzleY, shot.py + shot.length);
    if (Math.abs(shot.x - enemy.x) > spec.hx || shot.y > enemy.y + spec.hy || tailY < enemy.y - spec.hy) return null;
    return { x: shot.x, y: clamp(enemy.y, shot.y, tailY) };
  }
  const dist = Math.hypot(shot.x - shot.px, shot.y - shot.py);
  const steps = Math.max(1, Math.ceil(dist / 8));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = shot.px + (shot.x - shot.px) * t;
    const y = shot.py + (shot.y - shot.py) * t;
    if (Math.abs(x - enemy.x) <= spec.hx + pad && Math.abs(y - enemy.y) <= spec.hy + pad) return { x, y };
  }
  return null;
}
function guideMissile(shot, dt) {
  let target = null;
  let best = Infinity;
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || !exposed(enemy)) continue;
    const d = Math.hypot(enemy.x - shot.x, enemy.y - shot.y);
    if (d < best) { best = d; target = enemy; }
  }
  const speed = shot.speed;
  const aimX = target ? target.x : shot.x;
  const aimY = target ? target.y : shot.y - 240;
  const ang = Math.atan2(aimY - shot.y, aimX - shot.x);
  const k = Math.min(1, dt * 18);
  shot.vx += (Math.cos(ang) * speed - shot.vx) * k;
  shot.vy += (Math.sin(ang) * speed - shot.vy) * k;
}
function scorch(index) {
  const origin = flameOrigin(index);
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || !exposed(enemy) || !enemyInFlame(enemy, origin.x, origin.y)) continue;
    harm(enemy, 1, enemy.x, enemy.y);
    if (state !== 'playing') return;
  }
}
function fireSlot(index) {
  const kind = player.stack[index];
  const x = player.x + stackShift(index);
  if (kind === 'volley') {
    for (const side of [-1, 1]) {
      shots.push({ kind, x, y: player.y - 24, muzzleX: x, vx: side * V_X, vy: V_Y,
        dmg: 2, pierce: true, hit: [] });
    }
    window.TrentSfx?.play('laser', .75);
  } else if (kind === 'missile') {
    shots.push({ kind, x, y: player.y - 18, vx: 0, vy: -440, dmg: 1, life: 2.4 });
    if (window.TrentSfx) window.TrentSfx.play('whistle');
  } else if (kind === 'laser') {
    if (index === 0) {
      const muzzleY = player.y - 49;
      // Combine both old two-damage nose bolts into a single pulse at the same cadence.
      shots.push({ kind, x: player.x, y: muzzleY, muzzleY, vx: 0, vy: -1280,
        dmg: 4, length: LASER_LENGTH * 3, primary: true, pierce: true, hit: [] });
      if (window.TrentSfx) window.TrentSfx.play('nose-laser');
    } else {
      for (const offset of [-6, 6]) {
        shots.push({ kind, x: x + offset, y: player.y - 30, vx: 0, vy: -1280,
          dmg: 1, length: LASER_LENGTH, pierce: true, hit: [] });
      }
      if (window.TrentSfx) window.TrentSfx.play('laser');
    }
  } else if (kind === 'homing') {
    shots.push({ kind, x, y: player.y - 24, vx: 0, vy: -300, dmg: 3, speed: 520, life: 3.1 });
    if (window.TrentSfx) window.TrentSfx.play('whistle');
  }
  recoil = Math.max(recoil, kind === 'homing' ? .16 : .1);
}
function armWeapons(dt) {
  for (let index = 0; index < player.stack.length; index++) {
    player.cool[index] -= dt;
    if (player.cool[index] > 0) continue;
    player.cool[index] = WEAPONS[player.stack[index]].rate;
    if (player.stack[index] === 'flame') {
      scorch(index);
      if (window.TrentSfx) window.TrentSfx.play('flame');
    } else fireSlot(index);
    if (state !== 'playing') return;
  }
}
function update(dt) {
  time += dt;
  const crossingAt = finaleAt - CROSSING_SECONDS;
  const crossing = time >= crossingAt;
  if (!finalSpawned && (flightPost ? crossing && !flightPost.crossing : time >= crossingAt * .45)) {
    // Never drop an unfinished wave or commander on retry. Clone the group
    // together so bombers still share one workshop hit per formation.
    const active = enemies.filter(e => (e.objective || e.kind==='boss') && e.hp>0 && !e.escaped);
    flightPost = {
      crossing, workshopHull, spent:pulse.disabled, time, score, wave, kills, objectiveWave,
      regularSpawnCount, workshopDenseFlights, queue:miniQueue.slice(), stack:player.stack.slice(),
      phase:ui.phase.textContent, missionEnemies:structuredClone(active)
    };
    window.Field?.checkpoint(crossing ? 'Checkpoint • Crossfire — watch both flanks' : 'Flight checkpoint');
  }
    if (clearAt !== null && time >= clearAt) {
    clearFlight('Final aircraft destroyed. Flight objectives complete.');
    return;
  }
  recoil = Math.max(0, recoil - dt);
  shake = Math.max(0, shake - dt);
  for (const w of wraps) w.age += dt;
  wraps = wraps.filter(w => w.age < .8);
  player.shield = Math.max(0, player.shield - dt);
  player.guard = Math.max(0, player.guard - dt);
  paintGuard();
  for (const drop of shieldDrops) {
    if (drop.sent || time < drop.at) continue;
    drop.sent = true;
    parcels.push({ x: drop.x, y: -24, kind: 'shield' });
  }
  const down = (...names) => names.some(k => keys.has(k));
  const x0 = player.x;
  if (aim) {
    player.x += (aim.x - player.x) * Math.min(dt * 23, 1);
    player.y += (aim.y - player.y) * Math.min(dt * 23, 1);
    if (aimReleased && Math.hypot(aim.x - player.x, aim.y - player.y) < 1) aim = null;
  } else {
    player.x += ((down('d', 'arrowright') ? 1 : 0) - (down('a', 'arrowleft') ? 1 : 0)) * 350 * dt;
    player.y += ((down('s', 'arrowdown') ? 1 : 0) - (down('w', 'arrowup') ? 1 : 0)) * 300 * dt;
  }
  player.x = clamp(player.x, 25, W - 25);
  player.y = clamp(player.y, FLIGHT_TOP, FLIGHT_BOTTOM);
  flyPass(dt);
  player.bank += (clamp((player.x - x0) * .12, -.65, .65) - player.bank) * Math.min(dt * 13, 1);
  armWeapons(dt);
  if (state !== 'playing') return;
  if (!finalSpawned && time >= nextWave) {
    spawn();
    nextWave = time + skyPressure().interval;
  }
  if (intercept && objectiveWave < OBJECTIVE_WAVES.length &&
      time >= OBJECTIVE_START + objectiveWave * OBJECTIVE_SPACING) {
    spawnObjectiveWave();
  }
  if (miniQueue.length && time >= miniQueue[0]) {
    miniQueue.shift();
    minisAlive++;
    spawnBoss('boss');
  }
  if (!finalSpawned && time >= finaleAt && minisAlive === 0 && !miniQueue.length) {
    spawnBoss('flagship');
  }
  thinObjectiveSky();
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    enemy.impact = Math.max(0, (enemy.impact || 0) - dt);
    fly(enemy, dt);
    if (state !== 'playing') return;
    if (enemy.objective || enemy.withdrawn) continue;
    const inRange = !enemy.escaped && enemy.x >= 0 && enemy.x <= W && enemy.y > 15 && enemy.y < 440;
    if (enemy.kind === 'flagship' && !scouts) {
      // Start the one-second clock in firing range and carry fractional frames forward.
      if (!inRange) continue;
      enemy.fire -= dt;
      if (enemy.fire <= 1e-9) {
        const remainder = enemy.fire;
        shoot(enemy);
        enemy.fire += remainder;
      }
    } else {
      const tracking=largeCraft(enemy.kind)?1:cloudCover?.18:1+exposure*.92;
      enemy.fire -= dt * STAGE_FIRE_SCALE * tracking;
      if (inRange && enemy.fire <= 0) shoot(enemy);
    }
  }
  for (const shot of shots) {
    shot.px = shot.x;
    shot.py = shot.y;
    if (shot.kind === 'missile' || shot.kind === 'homing') {
      if (shot.kind === 'homing') guideMissile(shot, dt);
      shot.life -= dt;
      if (shot.life <= 0) shot.dead = true;
    }
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (shot.dead) continue;
    let missileImpact = null;
    for (const enemy of enemies) {
      if (enemy.hp <= 0 || enemy.escaped || !exposed(enemy)) continue;
      const hitAt = segmentHit(shot, enemy, shot.kind === 'missile' || shot.kind === 'homing' ? 6 : 0);
      if (!hitAt) continue;
      if (shot.kind === 'missile') {
        if (!missileImpact || hitAt.y > missileImpact.hitAt.y) missileImpact = { enemy, hitAt };
        continue;
      }
      if (shot.pierce) {
        if (shot.hit.includes(enemy)) continue;
        shot.hit.push(enemy);
        harm(enemy, shot.dmg, hitAt.x, hitAt.y);
        if (state !== 'playing') break;
        continue;
      }
      shot.dead = true;
      harm(enemy, shot.dmg, hitAt.x, hitAt.y);
      break;
    }
    if (missileImpact || (shot.kind === 'missile' && shot.y <= 0)) {
      shot.dead = true;
      explodeMissile(shot, missileImpact?.enemy, missileImpact?.hitAt || { x: shot.x, y: 0 });
    }
    if (state !== 'playing') break;
  }
  if (state !== 'playing') return;
  for (const b of bolts) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.hypot(b.x - player.x, b.y - player.y) < 16) {
      b.y = 900;
      hit();
      if (state !== 'playing') return;
    }
  }
  for (const enemy of enemies) {
    if (enemy.hp > 0 && !enemy.escaped && !enemy.objective && !enemy.withdrawn &&
        Math.hypot(enemy.x - player.x, enemy.y - player.y) < CRAFT[enemy.kind].touch) {
      hit();
      if (state !== 'playing') return;
    }
  }
  for (const pod of parcels) {
    pod.y += 108 * dt;
    if (Math.hypot(pod.x - player.x, pod.y - player.y) < 30) {
      grant(pod);
      pod.y = 900;
    }
  }
  enemies = enemies.filter(e => e.hp > 0 && !e.escaped && e.y < H + 40);
  shots = shots.filter(s => !s.dead && s.y > -80 && s.y < H + 60 && s.x > -50 && s.x < W + 50);
  bolts = bolts.filter(b => b.y > -30 && b.y < H + 20 && b.x > -30 && b.x < W + 30);
  parcels = parcels.filter(p => p.y < H + 25);
  for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  sparks = sparks.filter(p => p.life > 0);
}
function polygon(color, points) {
  g.fillStyle = color;
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.fill();
}
function drawPod(pod) {
  if (pod.kind === 'shield') {
    g.save();
    g.translate(pod.x, pod.y);
    g.fillStyle = '#143e55cc';
    g.strokeStyle = colors.ice;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -16);
    g.lineTo(14, -7);
    g.lineTo(11, 8);
    g.lineTo(0, 17);
    g.lineTo(-11, 8);
    g.lineTo(-14, -7);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#e7fdff';
    g.font = '800 13px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('7', 0, 1);
    g.restore();
    return;
  }
  if (pod.kind === 'health') {
    if (ready(healthHeart)) {
      g.drawImage(healthHeart, pod.x - 18, pod.y - 17, 36, 34);
    } else {
      g.save();
      g.fillStyle = colors.red;
      g.font = '800 30px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♥', pod.x, pod.y);
      g.restore();
    }
    return;
  }
  const spec = WEAPONS[pod.kind];
  const look = spec.color;
  const mark = spec.mark;
  g.save();
  g.translate(pod.x, pod.y);
  if (ready(weaponPod)) {
    g.drawImage(weaponPod, -16, -21, 32, 42);
    g.font = '800 14px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeStyle = '#101520';
    g.lineWidth = 3;
    g.strokeText(mark, 0, 0);
    g.fillStyle = look;
    g.fillText(mark, 0, 0);
    g.restore();
    return;
  }
  g.fillStyle = '#f7fbff';
  g.beginPath();
  g.roundRect(-12, -16, 24, 32, 9);
  g.fill();
  g.fillStyle = look;
  g.beginPath();
  g.roundRect(-9, -13, 18, 26, 7);
  g.fill();
  g.fillStyle = '#102033';
  g.fillRect(-12, -2, 24, 4);
  g.font = '800 11px system-ui';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(mark, 0, -7);
  g.restore();
}
function drawTerrain(image, scroll) {
  if (!ready(image)) return;
  const tile = backgroundTile(image);
  const stride = tile.logicalHeight - 100;
  for (let y = scroll % stride - stride; y < H; y += stride) {
    g.drawImage(tile, 0, y,W,tile.logicalHeight);
  }
}

function haze(x, y, width, height, color) {
  g.save();
  g.translate(x, y);
  g.scale(width, height);
  const veil = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  veil.addColorStop(0, color);
  veil.addColorStop(1, 'rgba(100,120,144,0)');
  g.fillStyle = veil;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

const outerRoofs = [
  [[.060,.635],[.396,.635],[.410,.686],[.050,.688]],
  [[.634,.576],[.899,.576],[.924,.648],[.761,.651],[.710,.626],[.623,.648]]
];

function drawFlightScenery(scroll) {
  const drift = reduceMotion.matches ? 0 : time;
  const source = art.valley;
  if (!ready(source)) return;
  const stride = backgroundTile(source).logicalHeight - 100;
  if (scouts) {
    for (let i = 0; i < 3; i++) {
      const y = (scroll * .48 + i * H / 3) % H;
      const x = i % 2 ? W * .76 : W * .23;
      const sweep = Math.sin(drift * .65 + i) * 115;
      g.fillStyle = 'rgba(174,199,218,.13)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + sweep - 32, y - 115);
      g.lineTo(x + sweep + 32, y - 115);
      g.closePath();
      g.fill();
      haze(x + sweep, y - 113, 36, 24, 'rgba(173,200,220,.16)');
    }
    haze(190, 100, 220, 108, 'rgba(168,193,219,.32)');
    haze(439, 180, 170, 105, 'rgba(157,182,205,.34)');
    return;
  }
  if (workshop) {
    const approach = clamp(time / 85, 0, 1);
    const paintedHeight = stride + 100;
    for (let repeat = -1; repeat <= 1; repeat++) {
      const y = scroll % stride + repeat * stride;
      // Grade the actual painted roofs and chimney positions in the scrolling tile.
      g.save();
      g.translate(0, y);
      g.fillStyle = `rgba(155,81,73,${.38 - approach * .14})`;
      for (const roof of outerRoofs) {
        g.beginPath();
        roof.forEach(([x, top], index) => index ? g.lineTo(x * W, top * paintedHeight) : g.moveTo(x * W, top * paintedHeight));
        g.closePath();
        g.fill();
      }
      g.strokeStyle = '#496a7d70';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(W * .83, paintedHeight * .90);
      g.quadraticCurveTo(W * .86, paintedHeight * .93, W * 1.05, paintedHeight * .94);
      g.stroke();
      g.restore();
      for (const [chimney, [roofX, top]] of [[.30,.122],[.14,.45],[.77,.557]].entries()) {
        const roofY = y + paintedHeight * top;
        if (roofY < -50 || roofY > H + 125) continue;
        const wind = 23 + 7 * Math.sin(drift * .73 + chimney);
        haze(roofX * W + wind, roofY - 15, 39, 22, 'rgba(161,170,177,.26)');
      }
    }
    haze(215 + Math.sin(drift * .37) * 138, (scroll * .23) % H, 285, 122, 'rgba(23,32,52,.31)');
  } else {
    haze(83, 245 + Math.sin(drift * .4) * 23, 126, 180, 'rgba(119,142,168,.48)');
    haze(W, 135, 163, 190, 'rgba(56,74,103,.49)');
    haze(240, 36, 295, 157, 'rgba(33,46,72,.38)');
  }
}

// Build small alpha masks once, using the same painted silhouettes as the aircraft.
const planeShadows=new Map();
function groundShadow(kind,x,y,width,bank){
  const src=art[kind];
  if(!ready(src))return;
  let mask=planeShadows.get(kind);
  if(!mask){
    mask=document.createElement('canvas');
    mask.width=144;mask.height=Math.round(144*src.naturalHeight/src.naturalWidth);
    const ink=mask.getContext('2d');
    ink.drawImage(src,0,0,mask.width,mask.height);
    ink.globalCompositeOperation='source-in';
    ink.fillStyle='#101b2c';ink.fillRect(0,0,mask.width,mask.height);
    planeShadows.set(kind,mask);
  }
  const w=width*.79,h=w*mask.height/mask.width;
  g.save();g.globalAlpha=.29;
  g.translate(x+24+x*.035,y+36);g.rotate(bank);
  g.drawImage(mask,-w/2,-h/2,w,h);g.restore();
}

function render() {
  const eliteAlert = document.getElementById('elite-alert');
  const hideElite = state !== 'playing' || time >= eliteWarningUntil;
  const hideWorkshop = state !== 'playing' || performance.now() >= workshopAlertUntil;
  if (eliteAlert.hidden !== hideElite) eliteAlert.hidden = hideElite;
  if (workshopAlert.hidden !== hideWorkshop) workshopAlert.hidden = hideWorkshop;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#11243d');
  sky.addColorStop(.55, '#28637d');
  sky.addColorStop(1, '#101f37');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const scroll = time * 115;
  drawTerrain(art.valley, scroll);
  // Clouds over the valley cast soft shadows below the flight lane.
  const breeze=reduceMotion.matches?0:time;
  for(let i=0;i<4;i++){
    const y=((breeze*146+i*(H+260)/4)%(H+260))-130;
    const x=W*((i%2?.95:.05)+.09*Math.sin(breeze*.43+i));
    haze(x+34,y+42,W*.39,76,'rgba(15,32,61,.34)');
    Front.air(g,1,x,y,W*.84,W*.54,.61);
  }
  groundShadow('sleigh',player.x,player.y,62,player.bank*.52);
  for(const e of enemies){
    if(e.hp>0 && !e.withdrawn && !e.escaped && e.y>0)
      groundShadow(e.kind,e.x,e.y,CRAFT[e.kind].size,Math.cos(e.age*(largeCraft(e.kind)?1.1:2))*.13);
  }
  drawFlightScenery(scroll);
  if(state==='playing')Front.radio(2,time);
  // Anchor the wrecks to the painted valley, including across a tile wrap.
  const terrainStride=ready(art.valley)?backgroundTile(art.valley).logicalHeight-100:H;
  for(let i=0;i<5;i++){
    const start=(scroll+(i+.18)*terrainStride/5)%terrainStride,x=i%2?W*.86:W*.14;
    for(let y=start;y<H+148;y+=terrainStride){
      g.save();g.globalAlpha=.78;
      haze(x,y-6,96,23,'rgba(20,36,56,.68)');
      if(i===2){
        const convoy=Winter.image('chapter-2/art/cover.webp');
        const road=g.createLinearGradient(0,0,184,0);
        road.addColorStop(0,'#716a61bc');road.addColorStop(.61,'#635549a6');road.addColorStop(1,'#66544b00');
        g.strokeStyle=road;g.lineWidth=16;g.beginPath();
        g.moveTo(-5,y+10);g.lineTo(184,y-24);g.stroke();
        if(convoy.naturalWidth)for(let j=0;j<3;j++){
          g.drawImage(convoy,0,0,1254,577,x-46+j*36,y-16-j*6,32,15);
        }
      }else if(i%3===0){
        Front.prop(g,3,x,y,89);
        Front.fire(g,x,y-32,44,time);
      }else{
        haze(x,y-2,66,36,'rgba(26,70,89,.78)');
        Front.prop(g,14,x,y,82);
        haze(x,y+1,63,13,'rgba(187,211,226,.6)');
      }
      g.restore();
    }
  }
  const pass=Math.floor(time/12)%3;
  if(pass===1)for(let i=0;i<9;i++)haze((i*113)%W,(scroll*1.7+i*73)%960-100,126,66,'rgba(244,249,255,.45)');
  if(pass===1){
    const c=cloudPosition(time);
    Front.air(g,1,c.x,c.y,245,162,.76);
    for(let j=0;j<8;j++)haze(c.x+Math.cos(j*2.4)*65,c.y+Math.sin(j*2.4)*34,70,49,'rgba(205,238,255,.46)');
    g.save();g.strokeStyle=cloudCover?'#afffea':'#f5fdffac';g.lineWidth=2;g.setLineDash([6,7]);
    g.beginPath();g.ellipse(c.x,c.y,98,65,0,0,7);g.stroke();g.restore();
  }
  if(pass===2)for(const side of [-1,1]){
    const ridge=side<0?0:W;
    const beam=240+Math.cos(time*1.3)*190;
    polygon(scanned?'rgba(255,128,64,.31)':'rgba(255,231,161,.22)',[[ridge-16,H],[beam-76,0],[beam+76,0],[ridge+16,H]]);
  }
  const fog = g.createLinearGradient(0, 0, W, H);
  fog.addColorStop(0, '#06132780');
  fog.addColorStop(.46, '#3faec91a');
  fog.addColorStop(1, '#060d20aa');
  g.fillStyle = fog;
  g.fillRect(0, 0, W, H);
  for(const w of wreckage){
    const age=time-w.at;
    if(age>.7||reduceMotion.matches)continue;
    const x=w.x+w.dir*(age*60+Math.sin(age*10)*22),y=w.y+155*age*age;
    // Short-lived reflected fire on the valley, below aircraft and bullets.
    Front.light(g,x+22,y+42,104+age*130,.48*(1-age/.7)**2,'255,165,78');
    Front.fire(g,x,y,28+age*16,time);
    g.save();g.globalAlpha=1-age/1.1;
    const size=CRAFT[w.kind].size*(1-age*.66);
      g.save();g.translate(x,y);g.rotate(age*w.dir*8);
      g.beginPath();g.rect(-size*.2,-size*.6,size*.4,size*1.2);g.clip();
      craftSprite(w.kind,0,0,size,0);g.restore();
    for(let k=1;k<5;k++)haze(x+k*w.dir*age*25,y-k*5,10+k,7,'rgba(36,31,34,.6)');
    if(age<.67)haze(x,y,12,8,'rgba(255,162,44,.87)');
    g.restore();
  }
  drawBreakup();
  if(time-pulseAt<.68){
    g.strokeStyle='rgba(160,244,255,'+(1-(time-pulseAt)/.68)+')';g.lineWidth=12;
    g.beginPath();g.arc(player.x,player.y,(time-pulseAt)*1300,0,Math.PI*2);g.stroke();
  }
  for (const st of stars) {
    if (reduceMotion.matches && st.s > 1) continue;
    const y = (st.y + scroll * (.6 + st.s * .32)) % H;
    const x = st.x + Math.sin(y * .012 + st.x) * 13;
    g.fillStyle = 'rgba(220,248,255,' + (.12 + st.s * .12) + ')';
    g.beginPath();
    g.ellipse(x, y, st.s * .56, st.s * 1.24, .3, 0, Math.PI * 2);
    g.fill();
  }
  g.save();
  if (shake > 0 && !reduceMotion.matches) g.translate(Math.sin(time * 115) * shake * 16, Math.cos(time * 120) * shake * 12);
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || enemy.escaped) continue;
    const spec = CRAFT[enemy.kind];
    const bank = Math.cos(enemy.age * (largeCraft(enemy.kind) ? 1.1 : 2)) * .13;
    if (enemy.withdrawn) {
      const exit = enemy.withdrawn;
      const age = time - exit.at;
      if (!reduceMotion.matches && age < .48 && exit.y > 0) {
        const side = exit.x < W / 2 ? -1 : 1;
        g.save();
        g.globalAlpha = 1 - age / .48;
        craftSprite(enemy.kind, exit.x + age * side * 245, exit.y - age * 60, spec.size, side * .44);
        g.restore();
      }
      continue;
    }
    const damaged=enemy.engines?.some(hp=>hp<=0);
      if(damaged){
        const left=enemy.engines[0]<=0?.22:.6,right=enemy.engines[1]<=0?.22:.6;
        g.save();g.translate(enemy.x,enemy.y);g.rotate(bank);
        g.beginPath();g.rect(-spec.size*left,-spec.size*.6,spec.size*(left+right),spec.size*1.2);g.clip();
        craftSprite(enemy.kind,0,0,spec.size,0);
        g.restore();
      }else craftSprite(enemy.kind, enemy.x, enemy.y, spec.size, bank);
    if(enemy.engines)enemy.engines.forEach((hp,i)=>{
      const x=enemy.x+(i?1:-1)*spec.hx*.64;
      if(hp>0){
        g.strokeStyle='#ffde80';g.lineWidth=2;g.beginPath();g.arc(x,enemy.y,13,0,Math.PI*2);g.stroke();
      }else haze(x,enemy.y-8,18,25,'rgba(15,19,24,.96)');
    });
    if(enemy.hp<(enemy.maxHp||spec.hp)*.42)for(let k=1;k<=4;k++)
      haze(enemy.x+Math.sin(time*6-k)*6,enemy.y-k*10,6+k*2,10,'rgba(34,29,31,.65)');
    if(largeCraft(enemy.kind)&&enemy.hp<(enemy.maxHp||spec.hp)*.834){
      const loss=1-enemy.hp/(enemy.maxHp||spec.hp);
      for(let j=0;j<Math.floor(loss*6);j++){
        const x=enemy.x+Math.sin(j*4)*spec.size*.17,y=enemy.y+(j-2)*spec.size*.064;
        g.fillStyle='#231d19';g.fillRect(x-7,y-6,14,12);
        g.fillStyle='#8e8371';for(let k=-1;k<=1;k++)g.fillRect(x-5,y+k*3,10,1);
        const age=time-enemy.panelTime;
        if(j===enemy.panelsLost-1 && age<.78 && !reduceMotion.matches){
          const side=j%2?1:-1;
          g.save();g.translate(x+side*age*137,y+212*age*age);
          g.rotate(side*age*11);g.globalAlpha*=1-age/.78;
          g.fillStyle='#393d3e';g.fillRect(-9,-8,18,16);
          g.strokeStyle='#cbc2a3';g.strokeRect(-8,-7,16,14);
          g.restore();
        }
        if(loss>.5)Front.fire(g,x,y,16+loss*14,time);
      }
    }
    if (enemy.objective) {
      g.save();
      g.fillStyle = '#ff626d';
      g.strokeStyle = '#24101a';
      g.lineWidth = 3;
      g.font = 'bold 12px system-ui';
      g.textAlign = 'center';
      const label = enemy.kind === 'bomber' ? 'BOMBERS' : 'SCOUT · ' + Math.ceil(Math.max(0, SCOUT_SECONDS - enemy.age)) + 's';
      g.strokeText(label, enemy.x, enemy.y - spec.hy - 15);
      g.fillText(label, enemy.x, enemy.y - spec.hy - 15);
      g.restore();
    }
    if (enemy.impact > 0) {
      g.globalAlpha = enemy.impact * 4;
      g.strokeStyle = '#fff1b1';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(enemy.x, enemy.y, 10 + (.12 - enemy.impact) * 140, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    if (spec.hp > 1) {
      const bw = largeCraft(enemy.kind) ? spec.size * .8 : Math.max(28, spec.hx * 1.4);
      const by = enemy.y - (largeCraft(enemy.kind) ? spec.hy + 15 : spec.hy + 8);
      g.fillStyle = '#061629';
      g.fillRect(enemy.x - bw / 2, by, bw, 4);
      g.fillStyle = colors.gold;
      const maxHp = enemy.maxHp || spec.hp;
      g.fillRect(enemy.x - bw / 2, by, bw * clamp(enemy.hp, 0, maxHp) / maxHp, 4);
    }
  }
  for (const s of shots) {
    if (s.kind === 'missile' || s.kind === 'homing') {
      g.save();
      g.translate(s.x, s.y);
      g.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
      const missile=Winter.image('chimney-road/art/painted-bomb.webp');
      if(ready(missile)){
        g.save();g.rotate(Math.PI);g.shadowColor=WEAPONS[s.kind].color;g.shadowBlur=5;
        g.drawImage(missile,-8,-10,16,24);g.restore();
      }else polygon(WEAPONS[s.kind].color, [[0, -12], [5, 7], [0, 3], [-5, 7]]);
      g.fillStyle = '#fff4c0';
      g.fillRect(-1.5, 3, 3, 6);
      g.restore();
    } else if (s.kind === 'volley') {
      // Use the bolt's own heading and muzzle so steering cannot bend the trails.
      const span = Math.min(56 / V_SPEED, Math.abs(s.x - s.muzzleX) / V_X);
      const tx = s.x - s.vx * span, ty = s.y - s.vy * span;
      g.save();
      const trail = g.createLinearGradient(tx, ty, s.x, s.y);
      trail.addColorStop(0, '#10efa000');
      trail.addColorStop(.7, WEAPONS.volley.color);
      trail.addColorStop(1, '#f6ffec');
      g.strokeStyle = trail;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(s.x, s.y);
      g.globalAlpha = .36; g.lineWidth = 10; g.stroke();
      g.globalAlpha = 1; g.lineWidth = 4; g.stroke();
      g.restore();
    } else if (s.kind === 'laser') {
      const tail = s.primary ? Math.min(s.muzzleY, s.y + s.length) : s.y + s.length;
      g.strokeStyle = s.primary ? '#ff304c' : colors.ice;
      g.globalAlpha = .45;
      g.lineWidth = s.primary ? 11 : 7;
      g.beginPath();
      g.moveTo(s.x, tail);
      g.lineTo(s.x, s.y);
      g.stroke();
      g.globalAlpha = 1;
      g.strokeStyle = s.primary ? '#ff99a0' : '#f4ffff';
      g.lineWidth = s.primary ? 4 : 3;
      g.beginPath();
      g.moveTo(s.x, tail);
      g.lineTo(s.x, s.y);
      g.stroke();

    }
  }
  for (const b of bolts) {
    g.fillStyle = '#ffad52';
    g.beginPath();
    g.arc(b.x, b.y, 5, 0, 7);
    g.fill();
    g.fillStyle = '#fff4c0';
    g.fillRect(b.x - 1, b.y - 2, 2, 4);
  }
  for (const pod of parcels) drawPod(pod);
  const { x, y, bank, shield, guard } = player;
  player.stack.forEach((kind, index) => {
    if (kind !== 'flame') return;
    const origin = flameOrigin(index);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let ember = 0; ember < 64; ember++) {
      const travel = (ember / 64 + (reduceMotion.matches ? 0 : time * 1.65)) % 1;
      const spread = Math.sin(ember * 12.9898);
      const curl = Math.sin(travel * 17 + ember * 2.4 + (reduceMotion.matches ? 0 : time * 12));
      const radius = (4 + (1 - travel) * 12) * (.65 + Math.abs(spread) * .35);
      const px = origin.x + spread * FLAME_HALF * travel * .78 + curl * 7 * travel;
      const py = origin.y - travel * FLAME_REACH;
      g.globalAlpha = (1 - travel) * .8;
      const fire = g.createRadialGradient(px, py, 0, px, py, radius);
      fire.addColorStop(0, travel < .35 ? '#ffffdc' : '#ffd057');
      fire.addColorStop(.35, '#ff9c20');
      fire.addColorStop(.72, '#ff3b0d');
      fire.addColorStop(1, '#ed250000');
      g.fillStyle = fire;
      g.beginPath();
      g.ellipse(px, py, radius, radius * 1.6, curl * .15, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  });
  const flicker = guard <= 0 && shield > 0 && !reduceMotion.matches && Math.floor(shield * 11) % 2 !== 0;
  if (!flicker) {
    for (const dx of [-16, 16]) {
      const flame = g.createLinearGradient(0, y + 38, 0, y + 72);
      const wear=1-player.hull/MAX_HULL;
      const damaged=wear>0 && (dx<0 || wear>=.5);
      if(damaged){
        const tick=reduceMotion.matches?0:time;
        for(let j=0;j<7;j++){
          const t=(tick*1.7+j/7)%1;
          Winter.contact(g,x+dx-bank*t*28+Math.sin(t*7+dx)*4,y+41+t*79,
            6+t*18,12+t*21,(1-t)*(.23+wear*.54));
        }
        g.save();
        g.globalAlpha=.65+.3*Math.cos(tick*26+dx);
      }
      flame.addColorStop(0, damaged?'#ffcd83':'#d5fdff');
      flame.addColorStop(.38, '#6ad7ff');
      flame.addColorStop(1, '#49abff00');
      polygon(flame, [[x + dx - 5, y + 39], [x + dx + 5, y + 39], [x + dx - bank * 15, y + 70 + Math.sin(time * 45) * 8]]);
      if(damaged)g.restore();
    }
    ship('sleigh', x, y + recoil * 30, 62, bank * .52);
    if (cloudCover || scanned) {
      const labelX = clamp(x, 50, W - 50);
      const labelY = y < 80 ? y + 62 : y - 72;
      g.save();
      g.textAlign = 'center';
      g.font = 'bold 14px system-ui';
      g.fillStyle = '#071a2de3';
      g.fillRect(labelX - 45, labelY, 90, 22);
      g.fillStyle = cloudCover ? '#86ffe9' : '#ffab7e';
      g.fillText(cloudCover ? 'HIDDEN' : 'SPOTTED', labelX, labelY + 16);
      g.restore();
    }
    if (guard > 0) {
      g.save();
      g.globalAlpha = .45 + (reduceMotion.matches ? 0 : .2 * Math.sin(time * 8));
      g.strokeStyle = colors.ice;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(x, y, 40, 54, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    } else if (shield > 0 && reduceMotion.matches) {
      g.strokeStyle = '#ffe3a6';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, 33, 46, 0, 0, Math.PI * 2);
      g.stroke();
    }
    if (recoil > .045) player.stack.forEach((kind, index) => {
      if (kind === 'flame' || index === 0) return;
      const dx = stackShift(index);
      const flare = g.createRadialGradient(x + dx, y - 23, 0, x + dx, y - 23, 15);
      flare.addColorStop(0, '#fff');
      flare.addColorStop(.25, kind === 'volley' ? WEAPONS.volley.color : '#84ffff');
      flare.addColorStop(1, '#42e3ff00');
      g.fillStyle = flare;
      g.fillRect(x + dx - 15, y - 38, 30, 30);
    });
  }
    if(passId%3===2)overpass();
  for (const w of wraps) {
    const t = w.age / .8;
    const spec = CRAFT[w.kind] || CRAFT.drone;
    if (t < .42) {
      const span = (spec.size * .48) * (1 - t);
      if(reduceMotion.matches)craftSprite(w.kind, w.x, w.y, span * 2, 0);
      g.strokeStyle = '#ffd788';
      g.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(w.x, w.y + (i - 1) * 7, span, 8 + i * 2, t * 2 + i * .35, 0, Math.PI * (.5 + t * 3.5));
        g.stroke();
      }
      continue;
    }
    const size = w.kind === 'boss' ? 49 : 23;
    g.save();
    g.translate(w.x, w.y + w.age * 39);
    g.rotate(t * .75);
    g.globalAlpha = 1 - t;
    g.fillStyle = '#cc294e';
    g.beginPath();
    g.roundRect(-size * .5, -size * .44, size, size * .88, 5);
    g.fill();
    g.strokeStyle = '#ffe193';
    g.lineWidth = size * .15;
    g.beginPath();
    g.moveTo(-size * .5, 0);
    g.lineTo(size * .5, 0);
    g.moveTo(0, -size * .44);
    g.lineTo(0, size * .44);
    g.stroke();
    g.lineWidth = 2;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * size * .16, -size * .14, size * .19, size * .085, side * .4, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }
  for (const p of sparks) {
    g.globalAlpha = clamp(p.life * 2, 0, 1);
    if (p.ring && ready(missileExplosion)) {
      const progress = 1 - p.life / MISSILE_BLAST_TIME;
      const frame = Math.min(3, Math.floor(4 * progress));
      const cell = missileExplosion.naturalWidth / 2;
      const radius = p.ring * (.8 + .2 * progress);
      g.globalAlpha = Math.min(1, (1 - progress) * 4);
      g.drawImage(missileExplosion, (frame % 2) * cell, Math.floor(frame / 2) * cell, cell, cell,
        p.x - radius, p.y - radius, radius * 2, radius * 2);
    } else if (p.ring) {
      g.strokeStyle = p.color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(p.x, p.y, p.ring * (1 - .55 * p.life / MISSILE_BLAST_TIME), 0, Math.PI * 2);
      g.stroke();
    } else {
      g.fillStyle = p.color;
      g.fillRect(p.x, p.y, 3, 3);
    }
  }
  g.globalAlpha = 1;
  g.restore();
  for(let i=0;i<MAX_HULL-player.hull;i++){
    const x=i%2?W-17:16,y=H*(.26+i*.21);
    g.save();g.translate(x,y);g.fillStyle='#101522cd';g.strokeStyle='#dcf7ffab';
    g.beginPath();g.arc(0,0,6,0,7);g.fill();g.stroke();
    for(let j=0;j<9;j++){
      g.rotate(.698);g.beginPath();g.moveTo(6,0);g.lineTo(14,3);g.lineTo(19+j%3*10,-3);g.stroke();
    }
    g.restore();
  }
}
reset();
let last = 0;
function frame(now) {
  const dt = window.Field?.tick(now, state==='playing', state==='paused') ? 0 : last ? Math.min((now - last) / 1000, .033) : 0;
  last = now;
  if (dt>0 && state === 'playing' && !window.TrentGameOrientation?.blocked()) update(dt);
  else if (state === 'won') { for (const w of wraps) w.age = Math.min(.8, w.age + dt); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
