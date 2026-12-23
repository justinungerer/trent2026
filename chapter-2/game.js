'use strict';
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d',{alpha:false});
const pad=document.getElementById('pad');
const knob=document.getElementById('knob');
const ui=Object.fromEntries(['status','panel','title','copy','start','pause','send-mac'].map(id=>[id,document.getElementById(id)]));
const macButton=ui['send-mac'];
const MAC_CHASE_SECONDS=5;
const GUARD_CHASE_SECONDS=5;
const MAX_CHASERS=5;
const LEVEL_SCALE=1.5;
const MAC_SPEED=205*LEVEL_SCALE;
const FLEE_RANGE=145*LEVEL_SCALE;
const GUARD_RADIUS=12*LEVEL_SCALE;
const stage=new URLSearchParams(location.search).get('stage');
const freight=stage==='freight-gate';
const stable=stage==='the-stable-escape';
const MAC_USES=(stable?4:2)+(window.TrentMissionBonus || 0);
document.getElementById('mac-starting-uses').textContent=MAC_USES;
const yardSize={w:1080,h:720};
const YARD_ZOOM=1.65;
const world={w:yardSize.w*2.5,h:yardSize.h*2};
const [southwest,northwest,southeast,northeast]=[
 {x:0,y:yardSize.h},{x:0,y:0},{x:yardSize.w,y:yardSize.h},{x:yardSize.w,y:0}
];
const yardSections=[southwest,northwest,southeast,northeast];
const inSection=(point,section)=>({...point,x:point.x+section.x,y:point.y+section.y});
const inEachSection=items=>yardSections.flatMap(section=>items.map(item=>inSection(item,section)));
const routeInSection=(route,section)=>route.map(([x,y])=>[x+section.x,y+section.y]);
// Keep the exit and its label clear of the controls over the northeast corner.
const depot=inSection(stable?{x:742,y:602}:{x:820,y:94},northeast);
const shelves=inEachSection(freight?[
 {x:185,y:486,w:250,h:68},{x:528,y:468,w:261,h:72},
 {x:343,y:225,w:170,h:72},{x:699,y:267,w:250,h:70}
]:stable?[
 {x:235,y:443,w:240,h:76},{x:538,y:486,w:225,h:70},
 {x:321,y:260,w:310,h:67},{x:772,y:247,w:174,h:75}
]:[
 {x:215,y:497,w:185,h:64},{x:450,y:465,w:180,h:64},{x:759,y:518,w:155,h:64},
 {x:129,y:267,w:215,h:64},{x:451,y:233,w:161,h:64},{x:725,y:266,w:190,h:64}
]);
const spawn=inSection({x:95,y:613},southwest);
const localCaches=freight?[{x:472,y:581},{x:818,y:201},{x:850,y:480}]
 :stable?[{x:194,y:149},{x:695,y:192},{x:100,y:330},{x:920,y:430},{x:760,y:140},{x:390,y:610},{x:500,y:390}]
 :[{x:145,y:142},{x:534,y:359},{x:942,y:598},{x:100,y:390},{x:868,y:160}];
const cacheSections=freight?[northwest,southeast,northeast]
 :stable?[northwest,southeast,southwest,northeast,northwest,southeast,northeast]
 :[southwest,northwest,southeast,southwest,northeast];
const caches=localCaches.map((point,index)=>inSection(point,cacheSections[index]));
const hearts=[
 inSection({x:150,y:564},southwest),
 inSection({x:560,y:370},northwest),
 inSection({x:935,y:510},northeast)
];
const macBones=[
 inSection({x:680,y:650},southwest),
 inSection({x:300,y:125},northwest),
 inSection({x:760,y:398},southeast)
];
const localPatrols=freight?[
 [[115,508],[115,367],[455,367],[455,508]],
 [[520,580],[968,580],[968,388],[520,388]],
 [[195,180],[910,180],[910,95],[195,95]],
 [[550,236],[550,412],[647,412],[647,236]]
]:stable?[
 [[104,509],[104,240],[290,240],[290,416]],
 [[370,192],[950,192],[950,98],[370,98]],
 [[503,388],[913,388],[913,584],[503,584]],
 [[339,585],[931,585],[931,644],[339,644]],
 [[144,110],[306,110],[306,230],[144,230]],
 [[656,230],[656,435],[778,435],[778,361]],
 [[116,400],[209,400],[209,543],[116,543]],
 [[866,357],[1008,357],[1008,494],[866,494]]
]:[
 [[108,150],[108,450],[380,450],[380,150]],
 [[660,140],[660,400],[1000,400],[1000,140]],
 [[415,610],[960,610],[960,370],[672,370],[672,610]],
 [[480,120],[760,120],[760,180],[480,180]],
 [[400,390],[680,390]],
 [[220,590],[740,590]]
];
const stablePatrolOmissions=[
 [0,6], // Southwest
 [1,4], // Northwest
 [3,5], // Southeast
 [7]    // Northeast
];
let patrols=yardSections.flatMap((section,sectionIndex)=>{
 const omitted=stablePatrolOmissions[sectionIndex];
 return localPatrols.filter((_,index)=>!stable||!omitted.includes(index)).map(route=>routeInSection(route,section));
});
// Levels 2 and 3 keep three quarters of the inspectors. Level 1 stays full.
if(!freight)patrols=patrols.filter((_,index)=>index%4!==3);
const mines=inEachSection([
 {x:500,y:430},{x:590,y:120},{x:900,y:470},
 {x:210,y:210},{x:680,y:430},{x:150,y:360}
]);
// Leave room to approach the cage door from the south.
if(stable)mines.find(m=>m.x===210&&m.y===210).x=285;
// A narrow customs apron east of the old depot. Staggered cover leaves two
// diagonal paths between the sweeping beams and a clear approach at the gate.
const apron = yardSize.w*2;
depot.x=apron+455;
for(let i=0;i<6;i++){
 const y=150+i*215;
 mines.push({x:apron+(i%2?165:365),y});
 shelves.push({x:apron+(i%2?280:85),y:y-55,w:116,h:48});
}
hearts.push({x:apron+80,y:465});
macBones.push({x:apron+430,y:810});
const patrolCount=Math.round(patrols.length/4);
for(let i=0;i<patrolCount;i++){
 const y=200+1100*i/patrolCount;
 patrols.push([[apron+40,y],[apron+490,y+120],[apron+230,y+60]]);
}
const smokingMineCount=Math.round(mines.length*.20);
const localBeams=[
 {route:[[220,200],[480,200],[480,360],[220,360]],r:58,speed:64},
 {route:[[700,180],[990,180],[990,360],[700,360]],r:58,speed:58},
 {route:[[280,600],[860,600]],r:52,speed:90}
];
let beams=yardSections.flatMap(section=>localBeams.map(beam=>({
 ...beam,route:routeInSection(beam.route,section)
})));
// Levels 2 and 3 keep half the searchlights. Their routes stretch farther at the
// same speed so they still sweep the gaps the removed lights left behind.
if(!freight){
 beams=beams.filter((_,index)=>index%2===0).map(beam=>{
  const xs=beam.route.map(point=>point[0]);
  const ys=beam.route.map(point=>point[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2;
  const cy=(Math.min(...ys)+Math.max(...ys))/2;
  const grow=Math.SQRT2;
  return {
   ...beam,
   route:beam.route.map(([x,y])=>[
    Math.max(0,Math.min(world.w,cx+(x-cx)*grow)),
    Math.max(0,Math.min(world.h,cy+(y-cy)*grow))
   ])
  };
 });
}
const extraCover=freight?[
 {x:24,y:24,w:150,h:52},{x:24,y:250,w:70,h:90},
 {x:800,y:620,w:150,h:55},{x:990,y:210,w:60,h:110}
]:stable?[
 {x:24,y:24,w:90,h:55},{x:980,y:20,w:70,h:55},
 {x:400,y:24,w:180,h:50},{x:20,y:650,w:90,h:48}
]:[
 {x:24,y:28,w:150,h:58},{x:430,y:40,w:160,h:52},
 {x:24,y:500,w:80,h:70},{x:470,y:640,w:150,h:52},
 {x:990,y:450,w:70,h:80}
];
shelves.push(...inEachSection(extraCover));
if(stable)shelves.push({cage:true,x:caches[0].x-50,y:caches[0].y-108,w:100,h:90});
for(let i=0,n=Math.round(beams.length/4);i<n;i++){
 const y=70+i*1300/n;
 beams.push({route:[[apron+40,y],[apron+485,y+275],[apron+485,y],[apron+40,y+275]],r:56,speed:82});
}
const scalePoint=p=>{p.x*=LEVEL_SCALE;p.y*=LEVEL_SCALE;return p;};
yardSize.w*=LEVEL_SCALE;yardSize.h*=LEVEL_SCALE;
world.w*=LEVEL_SCALE;world.h*=LEVEL_SCALE;
scalePoint(depot);scalePoint(spawn);
shelves.forEach(s=>{s.x*=LEVEL_SCALE;s.y*=LEVEL_SCALE;s.w*=LEVEL_SCALE;s.h*=LEVEL_SCALE;});
mines.forEach(scalePoint);
caches.forEach(scalePoint);
hearts.forEach(scalePoint);
macBones.forEach(scalePoint);
patrols.forEach(route=>route.forEach(p=>{p[0]*=LEVEL_SCALE;p[1]*=LEVEL_SCALE;}));
beams.forEach(beam=>{
 beam.route.forEach(p=>{p[0]*=LEVEL_SCALE;p[1]*=LEVEL_SCALE;});
 beam.r*=LEVEL_SCALE;beam.speed*=LEVEL_SCALE;
});
const trentSpeed=178*LEVEL_SCALE;
const guardPace=freight?.9:stable?1.15:1;
const guardSpeedRatio=0.75*guardPace;
const sightRange=200*LEVEL_SCALE;
const sightHalf=0.85*0.75;
const sightDot=Math.cos(sightHalf);
const lampOffset=21*LEVEL_SCALE;
const mineReach=26*LEVEL_SCALE;
const mineStunSeconds=2;
// Leave time to escape a pileup even when a mine stuns Trent on contact.
const hitProtectionSeconds=3;
const macRadius=11*LEVEL_SCALE;
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const keys=new Set(), camera={x:0,y:0};
const art=Object.fromEntries(['yard','elf','guard','shelf','mail','painted-mail-hatch',
 'painted-heart','painted-mac','painted-mac-bone','painted-shock',
 'painted-trent-stride','painted-guard-stride','painted-mac-stride','painted-mac-sortie','painted-guard-reactions'].concat(stable?['rudolph','painted-stable-gate']:[]).map(name=>{
 const image=new Image();
 const file=name==='yard'?(stable?'stable-yard':freight?'inspection-yard':name):name;
 image.src='./art/'+file+'.webp';return [name,image];
}));
function prop(name,path){
 art[name]=new Image();
 art[name].src='../'+path+'.webp';
}
if(freight)prop('intel','listening-wire/art/painted-map');
if(stable){
 prop('key','shelf-escape/art/props/depot-key');
 prop('parcel','wrapping-line/art/parcel');
 prop('locked','listening-wire/art/rudolph-cell-closed');
 prop('open','listening-wire/art/rudolph-cell-open');
}
art.snowDetail=new Image();art.snowDetail.src='art/painted-yard-snow.webp';
art.cover=new Image();art.cover.src='art/cover.webp';
art.duty=new Image();art.duty.src='art/mac-duty.webp';
art.wagon=new Image();
art.wagon.src='../white-rail/art/painted-rail-freight-wagon.webp';
art.mine=new Image();
art.mine.src='../prologue/art/mine.webp';
if(!stable){
 art.tarp=new Image();art.tarp.src='../switch-tower/art/painted-inspection-tarp.webp';
}
if(freight){
art.weighedCrate=new Image();
 art.weighedCrate.src='../white-rail/art/painted-crate.webp';
}
const clamp=(n,low,high)=>Math.max(low,Math.min(high,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const radius=14*LEVEL_SCALE;
// Index static obstacles with a margin for the largest collision probe.
const cellSize=160, columns=Math.ceil(world.w/cellSize)+1;
const cells=Array.from({length:columns*(Math.ceil(world.h/cellSize)+1)},()=>[]);
for(const s of shelves){
 s.right=s.x+s.w;s.bottom=s.y+s.h;
 const margin=32*LEVEL_SCALE;
 for(let y=Math.max(0,Math.floor((s.y-margin)/cellSize));y<=Math.floor((s.bottom+margin)/cellSize);y++){
  for(let x=Math.max(0,Math.floor((s.x-margin)/cellSize));x<=Math.floor((s.right+margin)/cellSize);x++)
   cells[y*columns+x].push(s);
 }
}
const trunks=inEachSection([{x:252,y:614},{x:620,y:158},{x:924,y:401}]).map(scalePoint)
 .filter(c=>!blocked(c.x,c.y,32*LEVEL_SCALE)&&![...mines,...caches,...macBones,...hearts,depot].some(o=>Math.hypot(c.x-o.x,c.y-o.y)<60*LEVEL_SCALE));
function drawTransport(x,y,flip){
 if(!art.cover.naturalWidth)return;
 ctx.save();ctx.translate(x,y);ctx.scale(flip?-LEVEL_SCALE:LEVEL_SCALE,LEVEL_SCALE);
 ctx.fillStyle='#08142677';ctx.beginPath();ctx.ellipse(0,9,94,15,0,0,7);ctx.fill();
 ctx.drawImage(art.cover,0,0,1254,577,-98,-80,196,91);
 ctx.restore();
}
function drawTrunk(c,front){
 if(!art.cover.naturalWidth)return;
 ctx.save();ctx.translate(c.x,c.y);ctx.scale(LEVEL_SCALE,LEVEL_SCALE);
 if(!front)Winter.contact(ctx,1,10,38,10,.7);
 if(front){ctx.beginPath();ctx.rect(-32,-18,64,35);ctx.clip();}
 ctx.drawImage(art.cover,295,584,675,670,-31,-50,62,62);
 ctx.restore();
}
let mode='intro',run,stick,last=0;
let escapeTime=0;
const exitNotice=document.getElementById('exit-notice');
const goal=freight?'Collect all three pieces of Intel and reach the freight office.'
 :stable?'Collect the key and five parcels. Walk to Rudolph’s cage in the northwest to unlock it. When the alarm sounds, run east to the service gate. Mack will hold off guards.'
 :'Find Buddy’s five dispatches';
if(freight||stable){
 ui.title.textContent=freight?'Freight Gate':'The Stable Escape';
 ui.copy.textContent=goal;
}
function placeKnob(x,y){knob.style.transform='translate(calc(-50% + '+x+'px), calc(-50% + '+y+'px))';}
function releaseStick(){stick=null;placeKnob(0,0);}
let yardPost;
function reset(notice){
 if(!window.Field?.begin(mode==='lost' && !!yardPost))yardPost=null;
 keys.clear();releaseStick();
 run={player:{...spawn,dirX:1,dirY:0,hull:3,shield:0,stunnedUntil:0,moving:false,stride:0},
  mines:mines.map((mine,index)=>({...mine,spent:false,
   smoking:Math.floor((index+1)*smokingMineCount/mines.length)>Math.floor(index*smokingMineCount/mines.length)})),
  guards:patrols.map((route,slot)=>{
   const angle=Math.atan2(route[1][1]-route[0][1],route[1][0]-route[0][0]);
   return {x:route[0][0],y:route[0][1],route,slot,index:1,angle,chase:false,chaseUntil:0,chaseCool:false,moving:false,stride:0};
  }),
  lights:beams.map(beam=>({route:beam.route,r:beam.r,speed:beam.speed,x:beam.route[0][0],y:beam.route[0][1],index:1})),
  hearts:hearts.map(p=>({...p,taken:false})),
  bones:macBones.map(p=>({...p,taken:false})),
  mail:caches.map(p=>({...p,taken:false})),prints:[],count:0,macUses:MAC_USES,mac:null,time:0,inSpotlight:false,flash:notice?0.45:0,
  notice:notice||(stable?'Find the southeast key and five parcels.':goal),noticeUntil:notice?3.5:5,exitNoticeUntil:0};
 run.pup={x:run.player.x,y:run.player.y,angle:0,stride:0,marks:[],idle:0,alert:0,dig:0,save:true,nextRush:0};
 if(yardPost){
  Object.assign(run.player,{x:yardPost.x,y:yardPost.y,shield:3});
  run.mail.forEach((m,i)=>m.taken=yardPost.mail[i]);
  run.count=yardPost.count;Object.assign(run.pup,{x:yardPost.x,y:yardPost.y,save:yardPost.save});
  run.notice='Back at the supply checkpoint';
 }
 for(const dx of [-48,48]){
  const spot={x:run.player.x+dx*LEVEL_SCALE,y:run.player.y};
  if(clearPath(run.player,spot,macRadius)){Object.assign(run.pup,spot);break;}
 }
 camera.x=run.player.x;camera.y=run.player.y;sync();
}
function sync(){
 updateStatus();
 const macAction=run.mac?.returning?'MACK RETURNING':run.mac?'MACK CHASING':'SEND MACK';
 macButton.textContent=run.rescue?'MACK · GUARDING':macAction+' · '+run.macUses;
 macButton.disabled=!!run.rescue||!!run.delivered||mode!=='play'||run.macUses===0||Boolean(run.mac);
}
function updateStatus(){
 Aftermath.badge(ui.status,1-run.player.hull/3);
 const status='♥'.repeat(run.player.hull)+'♡'.repeat(3-run.player.hull)+' · '+run.count+'/'+caches.length;
 const target=run.rescue?depot:stable&&run.count===caches.length-1?run.mail[0]:null;
 let cue='';
 if(target&&!run.delivered){
  const p=run.player,angle=Math.atan2(target.y-p.y,target.x-p.x);
  cue=(run.rescue?' · GATE ':' · CAGE ')+'→↘↓↙←↖↑↗'[(Math.round(angle*4/Math.PI)+8)%8];
 }
 if(ui.status.textContent!==status+cue)ui.status.textContent=status+cue;
}
function announce(message){run.notice=message;run.noticeUntil=run.time+3.5;}
function show(next,title,copy,label){
 mode=next;keys.clear();releaseStick();
 ui.title.textContent=title;ui.copy.textContent=copy;ui.start.textContent=label;ui.panel.hidden=false;sync();
 const steps=ui.copy.parentElement;
 if(steps)Array.prototype.forEach.call(steps.children,item=>{if(item!==ui.copy)item.hidden=true;});
 const restart=document.getElementById('restart-sequence');
 if(restart)restart.hidden=next!=='paused'&&next!=='lost';
}
function pause(){if(mode==='play')show('paused','Hold the mail','Trent stops to check whether the stamps have diplomatic immunity.','Resume');}
window.addEventListener('trent:retry-level',()=>{if(mode==='paused'){reset();ui.start.click();}});
ui.start.onclick=()=>{if(mode!=='paused')reset();mode='play';ui.panel.hidden=true;document.getElementById('help').hidden=true;sync();};
ui.pause.onclick=pause;
function blocked(x,y,r){
 if(x<r||y<r||x>world.w-r||y>world.h-r)return true;
 const nearby=cells[Math.floor(y/cellSize)*columns+Math.floor(x/cellSize)];
 for(const s of nearby){
  const dx=x-clamp(x,s.x,s.right),dy=y-clamp(y,s.y,s.bottom);
  if(dx*dx+dy*dy<r*r)return true;
 }
 return false;
}
function lineBlocked(a,b){
 const steps=12;
 for(let i=1;i<steps;i++){
  const t=i/steps,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
  const nearby=cells[Math.floor(y/cellSize)*columns+Math.floor(x/cellSize)]||shelves;
  for(const s of nearby)if(x>=s.x&&x<=s.right&&y>=s.y&&y<=s.bottom)return true;
 }
 return false;
}
function lampPoint(guard){
 return {x:guard.x+Math.cos(guard.angle)*lampOffset,y:guard.y+Math.sin(guard.angle)*lampOffset};
}
function sees(guard,target){
 // A conservative separation bound skips distant sight tests until either
 // actor could actually be in range. No delay on a turn or sudden movement.
 const range=sightRange+lampOffset;
 if(guard.far && Math.abs(guard.x-guard.farX)+Math.abs(guard.y-guard.farY)
    +Math.abs(target.x-guard.tx)+Math.abs(target.y-guard.ty)<guard.far)return false;
 const gap=Math.hypot(target.x-guard.x,target.y-guard.y)-range;
 guard.far=0;
 if(gap>0){
  guard.far=gap;guard.farX=guard.x;guard.farY=guard.y;
  guard.tx=target.x;guard.ty=target.y;
  return false;
 }
 const origin=lampPoint(guard);
 const dx=target.x-origin.x,dy=target.y-origin.y,dist=Math.hypot(dx,dy);
 if(dist>sightRange||dist<1)return false;
 const facing=(Math.cos(guard.angle)*dx+Math.sin(guard.angle)*dy)/dist;
 return facing>=sightDot&&!lineBlocked(origin,target);
}
function walk(actor,dx,dy,r){
 if(!blocked(actor.x+dx,actor.y,r))actor.x+=dx;
 if(!blocked(actor.x,actor.y+dy,r))actor.y+=dy;
}
function along(actor,speed,dt,r){
 const d=distance(actor,actor.aim);
 if(d<=5)return false;
 const step=Math.min(d,speed*dt);
 actor.angle=Math.atan2(actor.aim.y-actor.y,actor.aim.x-actor.x);
 walk(actor,Math.cos(actor.angle)*step,Math.sin(actor.angle)*step,r);
 return true;
}
function glide(actor,speed,dt){
 const d=distance(actor,actor.aim);
 if(d<=4)return false;
 const step=Math.min(d,speed*dt);
 actor.x+=(actor.aim.x-actor.x)/d*step;
 actor.y+=(actor.aim.y-actor.y)/d*step;
 return true;
}
function steer(actor,heading,speed,dt,bodyRadius){
 const step=speed*dt;
 for(const offset of [0,.55,-.55,1.05,-1.05,1.55,-1.55,2.1,-2.1]){
  const angle=heading+offset,dx=Math.cos(angle),dy=Math.sin(angle);
  if(blocked(actor.x+dx*Math.max(step,13*LEVEL_SCALE),actor.y+dy*Math.max(step,13*LEVEL_SCALE),bodyRadius))continue;
  actor.angle=angle;
  walk(actor,dx*step,dy*step,bodyRadius);
  return;
 }
}
function sendMac(){
 if(mode!=='play'||run.rescue||run.delivered||!run.macUses||run.mac)return;
 const p=run.player;
 const target=nearestGuard(p);
 if(!target)return;
 run.mac={x:run.pup.x,y:run.pup.y,angle:Math.atan2(target.y-p.y,target.x-p.x),
  chaseUntil:run.time+MAC_CHASE_SECONDS,target,waypoint:null,pathDue:0,retreat:null,
  returning:false,scared:false,moving:false,stride:0,launchedAt:run.time,cornerUntil:0};
 run.macUses--;
 announce('Mack is after the guards.');if(window.TrentSfx)window.TrentSfx.play('bark');
 sync();
}
macButton.addEventListener('pointerdown',event=>{
 if(event.button!==0)return;
 event.preventDefault();
 sendMac();
});
macButton.addEventListener('click',event=>{
 if(event.detail===0)sendMac();
});

function nearestGuard(actor){
 return run.guards.reduce((nearest,guard)=>!nearest||distance(actor,guard)<distance(actor,nearest)?guard:nearest,null);
}

// Intersect expanded shelf rectangles first, then check the original
// sample positions inside each interval for exact rounded corner clearance.
function clearPath(a,b,r){
 if(b.x<r||b.y<r||b.x>world.w-r||b.y>world.h-r)return false;
 const dx=b.x-a.x,dy=b.y-a.y;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/(8*LEVEL_SCALE)));
 const ix=dx?steps/dx:0,iy=dy?steps/dy:0;
 const left=Math.min(a.x,b.x)-r,right=Math.max(a.x,b.x)+r;
 const top=Math.min(a.y,b.y)-r,bottom=Math.max(a.y,b.y)+r;
 for(const s of shelves){
  if(s.x>=right||s.right<=left||s.y>=bottom||s.bottom<=top)continue;
  const x0=dx?((dx>0?s.x-r:s.right+r)-a.x)*ix:0;
  const x1=dx?((dx>0?s.right+r:s.x-r)-a.x)*ix:steps;
  const y0=dy?((dy>0?s.y-r:s.bottom+r)-a.y)*iy:0;
  const y1=dy?((dy>0?s.bottom+r:s.y-r)-a.y)*iy:steps;
  const end=Math.min(steps,x1,y1);
  for(let i=Math.max(1,Math.ceil(x0),Math.ceil(y0));i<=end;i++){
   const x=a.x+dx*(i/steps),y=a.y+dy*(i/steps);
   const cx=x-clamp(x,s.x,s.right),cy=y-clamp(y,s.y,s.bottom);
   if(cx*cx+cy*cy<r*r)return false;
  }
 }
 return true;
}

// Separate visibility graphs for guards and the narrower companion routes.
function navigation(r){
 const pad=r+4*LEVEL_SCALE;
 const nodes=shelves.flatMap(({x,y,right,bottom})=>[
  {x:x-pad,y:y-pad},{x:right+pad,y:y-pad},
  {x:x-pad,y:bottom+pad},{x:right+pad,y:bottom+pad}
 ]).filter(p=>!blocked(p.x,p.y,r));
 const links=nodes.map(()=>[]);
 const costs=new Float64Array(nodes.length),visited=new Uint8Array(nodes.length);
 let built=0,tx,ty;
 function build(limit){
  while(built<nodes.length && limit-->0){
   const i=built++;
   for(let j=0;j<i;j++){
    if(!clearPath(nodes[i],nodes[j],r))continue;
    const d=distance(nodes[i],nodes[j]);
    links[i].push(j,d);links[j].push(i,d);
   }
  }
  return built===nodes.length;
 }
 // A single reverse search serves everyone pursuing the same destination.
 function route(target){
  if(target.x===tx&&target.y===ty)return costs;
  build(Infinity);
  tx=target.x;ty=target.y;
  visited.fill(0);
  for(let i=0;i<nodes.length;i++)
   costs[i]=clearPath(nodes[i],target,r)?distance(nodes[i],target):Infinity;
  for(;;){
   let best=Infinity,k=-1;
   for(let i=0;i<nodes.length;i++)if(!visited[i]&&costs[i]<best){best=costs[i];k=i;}
   if(k<0)return costs;
   visited[k]=1;
   const edges=links[k];
   for(let i=0;i<edges.length;i+=2){
    const j=edges[i];
    if(best+edges[i+1]<costs[j])costs[j]=best+edges[i+1];
   }
  }
 }
 return {nodes,build,route};
}
const guardMap=navigation(GUARD_RADIUS),companionMap=navigation(macRadius);
requestAnimationFrame(function prepareRoutes(){
 if(!guardMap.build(24)||!companionMap.build(24))requestAnimationFrame(prepareRoutes);
});
function nextWaypoint(actor,target,r){
 const map=r===GUARD_RADIUS?guardMap:companionMap;
 const costs=map.route(target);
 let best=Infinity,hop=target;
 for(let i=0;i<map.nodes.length;i++){
  const node=map.nodes[i],d=distance(actor,node)+costs[i];
  if(d<best&&clearPath(actor,node,r)){hop=node;best=d;}
 }
 return hop;
}
function retreatPoint(guard,player){
 const away=Math.atan2(guard.y-player.y,guard.x-player.x);
 const choices=guard.route.map(([x,y])=>({x,y}));
 for(const angle of [away,away+.8,away-.8,away+1.6,away-1.6]){
  choices.push({x:clamp(guard.x+Math.cos(angle)*380*LEVEL_SCALE,24*LEVEL_SCALE,world.w-24*LEVEL_SCALE),
   y:clamp(guard.y+Math.sin(angle)*380*LEVEL_SCALE,24*LEVEL_SCALE,world.h-24*LEVEL_SCALE)});
 }
 return choices.filter(point=>!blocked(point.x,point.y,GUARD_RADIUS))
  .sort((a,b)=>distance(b,player)-distance(a,player))[0];
}

function moveAlongPath(actor,target,speed,dt,bodyRadius,stopDistance=3){
 stopDistance*=LEVEL_SCALE;
 let clear=clearPath(actor,target,bodyRadius);
 if(clear)actor.waypoint=null;
 else {
  const fresh=!actor.waypoint;
  const reached=!fresh&&distance(actor,actor.waypoint)<6*LEVEL_SCALE;
  // A stationary destination needs no new search while the same corner
  // is still reachable. Never defer a direct chase or the next corner.
  const changed=actor.goalX!==target.x||actor.goalY!==target.y;
  if(!fresh&&!reached)clear=clearPath(actor,actor.waypoint,bodyRadius);
  if(fresh||reached||(run.time>=actor.pathDue&&(changed||!clear))){
   actor.waypoint=nextWaypoint(actor,target,bodyRadius);
   clear=actor.waypoint!==target;
   actor.goalX=target.x;actor.goalY=target.y;
   // Spread the first periodic refresh over three frames after an alarm.
   actor.pathDue=run.time+.25-(fresh&&actor.slot!=null?(actor.slot%3)/60:0);
  }
 }
 const aim=actor.waypoint||target;
 const gap=distance(actor,aim);
 if(gap<=(actor.waypoint?3*LEVEL_SCALE:stopDistance))return;
 const heading=Math.atan2(aim.y-actor.y,aim.x-actor.x);
 if(!clear){
  steer(actor,heading,speed,dt,bodyRadius);
  return;
 }
 const step=Math.min(speed*dt,gap);
 actor.angle=heading;
 walk(actor,Math.cos(heading)*step,Math.sin(heading)*step,bodyRadius);
}

function companion(dt){
 const m=run.pup,p=run.player,u=LEVEL_SCALE,t=run.time;
 p.snow=p.moving?0:Math.min(1,(p.snow||0)+dt*.14);
 m.marks=m.marks.filter(a=>a.until>t);
 if(run.mac){
   leavePaws(m,run.mac,t,u);
   m.x=run.mac.x;m.y=run.mac.y;m.idle=0;return;
 }
 if(run.rescue){
  escort(dt);
  return;
 }
 let unseen,nearest=Infinity;
 for(const g of run.guards){
  if(g.x>=camera.x&&g.x<=camera.x+camera.w&&g.y>=camera.y&&g.y<=camera.y+camera.h)continue;
  const d=distance(g,p);
  if(d<nearest){nearest=d;unseen=g;}
 }
 if(unseen && distance(unseen,p)<310*u && t>m.alert && distance(unseen,p)<(unseen.lastRange??Infinity)){
  const threat=unseen;
  m.alert=t+6;window.TrentSfx?.play('mac-growl',.9,Math.sign(threat.x-p.x)*.8);
   window.Field?.note('Mack growls · Guard '+(threat.x<p.x?'left':'right'),1000);
 }
 if(unseen)unseen.lastRange=distance(unseen,p);
 const lead=run.mail.filter((o,i)=>!o.taken&&(!stable||i!==0||run.count===caches.length-1)&&distance(o,p)<182*u&&!lineBlocked(p,o)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
 const rush=m.rush>t;
 const truck=run.trucks?.find(v=>v.parked&&Math.abs(m.x-v.x)<117*u&&Math.abs(m.y-v.y)<45*u);
 if(truck&&!rush&&!m.dig&&t>(m.nextDuck||0)){
  const exit={x:truck.x+(m.x<truck.x?121:-121)*u,y:truck.y-5*u};
  if(clearPath(m,exit,macRadius)){
   m.nextDuck=t+5;m.duck=t+1.55;m.exit=exit;
  }
 }
 if(m.duck>t&&distance(m,m.exit)<14*u&&!m.emerged){
   m.emerged=true;m.duck=t+.43;
 }
 if(!(m.duck>t))m.emerged=false;
 const target=rush?m.target:m.duck>t?m.exit:m.cheer>t?p:lead&&!p.moving?lead:p;
 const before={x:m.x,y:m.y};
 if(!m.dig && distance(m,target)>(target===m.exit?10:target===p?(m.cheer>t?25:52):25)*u){
   moveAlongPath(m,target,MAC_SPEED*1.22,dt,macRadius,target===m.exit?8:target===p&&!(m.cheer>t)?40:16);
 }
 const travel=distance(m,before);
 m.stride+=travel;m.idle=travel>.1||p.moving?0:m.idle+dt;
 if(travel>.1&&m.stride>(m.printAt||0)){
   m.printAt=m.stride+13*u;
   m.marks.push({x:m.x,y:m.y+u*(m.marks.length%2?3:-3),angle:m.angle,until:t+8});
 }
 m.pose=travel>.1?13+Math.floor(m.stride/(10*u))%4:9;
 if(rush){
   const a=m.target;
   steer(a,Math.atan2(a.y-p.y,a.x-p.x),110*u,dt,GUARD_RADIUS);
   m.pose=17+Math.floor(t*6)%2;
 }else if(lead&&travel<.1){
   m.pose=1;m.angle=Math.atan2(lead.y-m.y,lead.x-m.x);
   if(m.scent!==lead){m.scent=lead;announce('Mack has the scent!');}
 }else if(m.idle>2)m.pose=[3,4,5,0][Math.floor((m.idle-2)/2)%4];
 if(m.dig&&(rush||p.moving||travel>.1)){m.dig=0;m.nextDig=t+5;}
 if(m.dig){
  m.pose=2;
   if(t>m.dig){
     m.dig=0;
     const heart=p.hull<3;
   const spot={x:m.x,y:m.y,taken:false,dug:t};
     (heart?run.hearts:run.bones).push(spot);
     m.find=spot;
     announce(heart?'Mack dug up a heart!':'Mack dug up a bone!');
     window.TrentSfx?.play('knock');
   }
 }else if(!rush&&m.idle>.6&&t>8&&t>(m.nextDig||0)&&!lead){
   m.dig=t+1.2;m.nextDig=t+46;
 }
 if(m.find&&!m.find.taken&&t-m.find.dug<1.1)m.pose=6;
 if(m.cheer>t){m.pose=7;m.angle=p.x<m.x?Math.PI:0;}
}
// Keep the sortie and escape trails with the existing world-space pawprints.
function leavePaws(m,dog,t,u){
 const prev=m.marks.at(-1);
 if(prev && distance(prev,dog)<13*u)return;
 const angle=dog.angle,side=m.marks.length%2?1:-1;
 m.marks.push({x:dog.x-Math.sin(angle)*side*3*u,y:dog.y+Math.cos(angle)*side*3*u,angle,until:t+9});
}
function drawCompanion(){
 const m=run.pup,u=LEVEL_SCALE,t=run.time;
 ctx.save();
 for(const mark of m.marks){
  ctx.globalAlpha=Math.min(1,(mark.until-t)/2);
  Winter.paw(ctx,mark.x,mark.y,4*u,mark.angle+Math.PI/2);
 }
 ctx.restore();
 if(run.mac||mode==='escape')return;
 const celebrating=run.rescue && t-run.rescue.freed<.85 && !(m.rush>t);
 const cheer=m.cheer>t || celebrating;
 const jump=cheer&&!reducedMotion.matches?Math.abs(Math.sin((celebrating?t-run.rescue.freed:m.cheer-t)*Math.PI/.8))*23*u:0;
 if(m.dig&&!reducedMotion.matches){
  Winter.effect(ctx,3,Math.floor(t*10)%4,m.x-Math.cos(m.angle)*26*u,m.y+10*u,45*u);
  ctx.fillStyle='#dacbb9';
  for(let i=0;i<9;i++){
   const s=(t*2+i/9)%1;
   ctx.beginPath();ctx.arc(m.x-Math.cos(m.angle)*(12+39*s)*u,m.y+(7-46*s*(1-s))*u,2*u*(1-s),0,7);ctx.fill();
  }
 }
 const worried=run.player.hull===1;
 const watch=!run.rescue&&!m.dig&&m.idle>.7&&m.pose!==1&&m.pose!==6&&!cheer&&!(m.rush>t);
 const look=watch&&(worried || m.idle%6<2.2);
 const affection=watch&&!worried&&!reducedMotion.matches&&m.idle>4&&Math.abs(m.x-run.player.x)<100*u;
 const pose=celebrating?7:affection?(m.idle%9<1.4?4:m.idle%9<3?6:3):look?(worried&&m.idle%2<.7?17:3):m.pose??9;
 const flip=look||affection?run.player.x<m.x:Math.cos(m.angle)<0;
 const lift=!reducedMotion.matches&&(pose===2||pose===3||pose===5)?Math.sin(t*23)*2*u:0;
 Winter.mac(ctx,pose,m.x,m.y+10*u-jump+lift,58*u,flip);
 if(worried&&watch)Winter.vapor(ctx,m.x+(flip?-1:1)*20*u,m.y-22*u,t*2.5,.66*u,flip?-1:1);
 if(pose===1){
   const a=m.angle;
   ctx.save();ctx.translate(m.x+Math.cos(a)*42*u,m.y+Math.sin(a)*42*u);ctx.rotate(a);
   ctx.fillStyle='#ffdc80';ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-7,-7);ctx.lineTo(-3,0);ctx.lineTo(-7,7);ctx.fill();ctx.restore();
 }
}
function updateMac(player,dt){
 const mac=run.mac;
 if(!mac)return;
 const target=mac.target;
 if(!mac.returning&&run.time+1e-9>=mac.chaseUntil){
  mac.returning=true;
      mac.fetchUntil=run.time+1.3;
      if(mac.scared)mac.pickup=run.mail.find((m,i)=>!m.taken&&(!stable||i>1)&&distance(m,mac)<155*LEVEL_SCALE&&!lineBlocked(m,mac));
  mac.waypoint=null;
  target.waypoint=null;
  announce('Mack is coming back.');
  sync();
 }
 if(mac.scared&&!mac.returning&&!mac.tugged&&distance(mac,target)<39*LEVEL_SCALE){
  mac.tugged=true;mac.tugUntil=run.time+1.15;
 }
 if(run.time<mac.tugUntil){mac.moving=false;return;}
 if(run.time<mac.barkUntil&&!mac.returning){mac.moving=false;return;}
 const before={x:mac.x,y:mac.y};
 const previousHeading=mac.angle;
 if(mac.pickup){
      if(distance(mac,mac.pickup)<20*LEVEL_SCALE&&!mac.pickup.taken)mac.parcel=mac.pickup;
      if(mac.parcel||mac.pickup.taken||run.time>=mac.fetchUntil){mac.pickup=null;mac.waypoint=null;}
    }
    moveAlongPath(mac,mac.pickup||(mac.returning?player:target),MAC_SPEED,dt,macRadius,mac.returning?12:30);
 if(Math.cos(mac.angle-previousHeading)<.76)mac.cornerUntil=run.time+.16;
 const traveled=distance(mac,before);
 mac.moving=traveled>.01;
 const previousStep=Math.floor(mac.stride/(38*LEVEL_SCALE));
 mac.stride+=traveled;
 if(window.TrentSfx&&distance(mac,player)<160*LEVEL_SCALE&&Math.floor(mac.stride/(38*LEVEL_SCALE))>previousStep){
  window.TrentSfx.play('snow-step');
 }
 if(mac.pickup)return;
    if(mac.returning){
  const returnDistance=distance(mac,player);
  if(!mac.returnCuePlayed&&returnDistance<=90*LEVEL_SCALE){
   mac.returnCuePlayed=true;
   if(window.TrentSfx)window.TrentSfx.play('mac-return',.85);
  }
  if(returnDistance>18*LEVEL_SCALE)return;
  if(mac.parcel&&!mac.parcel.taken){mac.parcel.x=player.x;mac.parcel.y=player.y;announce('Mack brought back a parcel');}
  run.mac=null;
  if(!mac.scared){
   run.macUses++;
   announce('Mack couldn’t reach the guard. Attack returned.');
  }
  sync();
  return;
 }
 if(!mac.scared&&distance(target,mac)<FLEE_RANGE&&!lineBlocked(target,mac)){
  mac.scared=true;mac.barkUntil=run.time+.38;
  mac.holdUntil=run.time+1.32;
  window.TrentSfx?.play('bark');
  for(const g of run.guards)if(g!==target&&distance(g,mac)<215*LEVEL_SCALE)g.distracted=run.time+2;
    target.spotlightChase=false;
  mac.retreat=retreatPoint(target,player);
  target.waypoint=null;
  announce('Mack chased off the nearest guard.');
 }
}
const movement=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
window.addEventListener('keydown',event=>{
 const key=event.key.toLowerCase();
 if(key==='escape'&&!event.repeat){if(mode==='paused')ui.start.click();else pause();return;}
 if(mode!=='play')return;
 if(movement.includes(key)){event.preventDefault();keys.add(key);}
 if(event.code==='Space'&&!event.repeat){event.preventDefault();sendMac();}
});
window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
function readStick(event){
 const rect=pad.getBoundingClientRect();
 const max=Math.max(16,(rect.width-knob.offsetWidth)/2-2);
 let x=event.clientX-(rect.left+rect.width/2),y=event.clientY-(rect.top+rect.height/2);
 const mag=Math.hypot(x,y)||1;
 const clipped=Math.min(mag,max);
 placeKnob(x/mag*clipped,y/mag*clipped);
 stick.dx=x/mag*Math.min(1,mag/max);
 stick.dy=y/mag*Math.min(1,mag/max);
}
pad.addEventListener('pointerdown',event=>{
 if(mode!=='play'||stick)return;
 event.preventDefault();
 stick={id:event.pointerId,dx:0,dy:0};
 pad.setPointerCapture(event.pointerId);
 readStick(event);
});
pad.addEventListener('pointermove',event=>{
 if(stick?.id!==event.pointerId)return;
 readStick(event);
});
for(const name of ['pointerup','pointercancel','lostpointercapture']){
 pad.addEventListener(name,event=>{if(stick?.id===event.pointerId)releaseStick();});
}
const rescueShot=stable?Winter.image('assets/cut-chain.webp'):null;
function freeRudolph(){
 run.cutTime=reducedMotion.matches?0:1.85;
 run.fightMarks=[];
 if(run.cutTime)Front.sound('steel-grind',.65);
 const door=run.mail[0],m=run.pup;
 run.rescue={x:door.x,y:door.y-4*LEVEL_SCALE,angle:0,freed:run.time};
 run.mac=null;
 Object.assign(m,{rush:0,nextRush:0,dig:0,duck:0,cheer:0,waypoint:null});
 for(const g of run.guards){
  g.spotlightChase=g.chase=g.fleeing=false;
  g.suspicion=0;
 }
 summonPursuit();
 if(!run.cutTime)window.TrentSfx?.play('stable-alarm',1.45);
 announce('Alarm! Run east to the service gate. Mack has your back!');
}
function summonPursuit(){
 const limit=Math.min(MAX_CHASERS,Math.ceil(run.guards.length/4));
 const nearest=run.guards.slice().sort((a,b)=>distance(a,run.player)-distance(b,run.player));
 run.pursuit=new Set(nearest.slice(0,limit));
 run.nextPursuit=run.time+1;
}
function escort(dt){
 const m=run.pup,p=run.player,r=run.rescue,u=LEVEL_SCALE,t=run.time;
 if(!r.greeted){
   r.greeted=true;
   window.TrentSfx?.play('bark',.48);
 }
 if(t>=run.nextPursuit)summonPursuit();
 const before={x:r.x,y:r.y};
 moveAlongPath(r,p,trentSpeed*1.22,dt,macRadius,63);
 r.moving=distance(before,r)>.1;
 if(t>=m.nextRush&&!p.hidden&&distance(m,p)<95*u){
  const threat=[...run.pursuit].find(g=>!(g.distracted>t)&&distance(g,p)<122*u&&clearPath(m,g,macRadius));
  if(threat){
   m.target=threat;m.rush=t+.85;m.nextRush=t+1.65;
  }
 }
 const attack=m.rush>t&&distance(m.target,p)<132*u&&distance(m,p)<128*u;
 const target=attack?m.target:p;
 const start={x:m.x,y:m.y};
 moveAlongPath(m,target,MAC_SPEED*1.65,dt,macRadius,attack?18:38);
 const travel=distance(start,m);
 if(travel>.1)leavePaws(m,m,t,u);
 m.stride+=travel;
 m.pose=travel>.1?13+Math.floor(m.stride/(10*u))%4:9;
 if(attack&&distance(m,target)<34*u&&!lineBlocked(m,target)){
  if(!(target.distracted>t)){
   target.distracted=t+2.6;
   target.maul=t;target.side=target.x>m.x?1:-1;
   run.fightMarks.push({x:target.x,y:target.y,t});
   if(run.fightMarks.length>40)run.fightMarks.shift();
   Front.sound('camp-hit',1.5);
   window.TrentSfx?.play('bark');
  }
  m.pose=17+Math.floor(t*6)%2;
  steer(target,Math.atan2(target.y-p.y,target.x-p.x),90*u,dt,GUARD_RADIUS);
 }
}
function patrol(guard,dt){
 const [x,y]=guard.route[guard.index];
 guard.patrolAim??={};
 guard.patrolAim.x=x;guard.patrolAim.y=y;
 guard.aim=guard.patrolAim;
 if(!along(guard,69*LEVEL_SCALE*guardPace,dt,GUARD_RADIUS))guard.index=(guard.index+1)%guard.route.length;
}
function alertGuards(){
 const activeMac=run.mac;
 const available=run.guards.filter(guard=>!(activeMac?.scared&&!activeMac.returning&&guard===activeMac.target));
 // A new alarm replaces the previous detail instead of stacking two waves.
 for(const guard of run.guards)guard.spotlightChase=guard.chase=false;
 const quota=Math.min(MAX_CHASERS,Math.round(run.guards.length/2));
 for(let index=0;index<quota&&index<available.length;index++){
  const next=index+Math.floor(Math.random()*(available.length-index));
  [available[index],available[next]]=[available[next],available[index]];
  const guard=available[index];
  guard.spotlightChase=true;
  guard.chaseCool=false;
  guard.chaseUntil=run.time+GUARD_CHASE_SECONDS;
  guard.waypoint=null;
 }
 announce('Spotlight! Guards in pursuit!');
}
function update(dt){
   if(run.cutTime>0){
     const before=run.cutTime;run.cutTime=Math.max(0,before-dt);
     if(before>.97 && run.cutTime<=.97)Front.sound('foley-metal-b',1);
     if(!run.cutTime)window.TrentSfx?.play('stable-alarm',1.45);
     return;
   }
 run.time+=dt;
 if(run.delivered){
  const p=run.player,m=run.pup,t=run.time-run.delivered;
  const side=m.x<p.x?-1:1;
  const approach=Math.min(1,dt*17);
  m.x+=(p.x+side*18*LEVEL_SCALE-m.x)*approach;
  m.y+=(p.y-m.y)*approach;
  m.angle=side<0?0:Math.PI;m.pose=7;
  if(t>=1.1){
   if(stable){mode='escape';escapeTime=0;sync();}
   else finishDelivery();
  }
  return;
 }
 if(run.flash>0)run.flash=Math.max(0,run.flash-dt);
 const p=run.player;
 const held=(a,b)=>Number(keys.has(a)||keys.has(b));
 let dx=held('d','arrowright')-held('a','arrowleft'),dy=held('s','arrowdown')-held('w','arrowup');
 if(stick){
  dx=Math.hypot(stick.dx,stick.dy)>0.2?stick.dx:0;
  dy=Math.hypot(stick.dx,stick.dy)>0.2?stick.dy:0;
 }
 const magnitude=Math.hypot(dx,dy);
 p.moving=magnitude>0&&p.stunnedUntil<=run.time;
 if(p.moving){
  const before={x:p.x,y:p.y};
  p.dirX=dx/magnitude;p.dirY=dy/magnitude;
  walk(p,p.dirX*trentSpeed*dt,p.dirY*trentSpeed*dt,radius);
  const traveled=distance(before,p);
  p.moving=traveled>.01;
  p.stride+=traveled;
  if(Math.floor(p.stride/(16*LEVEL_SCALE))!==Math.floor((p.stride-traveled)/(16*LEVEL_SCALE))){
   const side=Math.floor(p.stride/(16*LEVEL_SCALE))%2?1:-1;
   run.prints.push({x:p.x-p.dirY*side*5*LEVEL_SCALE,y:p.y+p.dirX*side*5*LEVEL_SCALE,angle:Math.atan2(p.dirY,p.dirX),until:run.time+11});
  }
 }
 const mine=p.stunnedUntil<=run.time&&run.mines.find(item=>!item.spent&&distance(p,item)<mineReach);
 if(mine){
  mine.spent=true;mine.hitAt=run.time;
  p.stunnedUntil=run.time+mineStunSeconds;
  p.moving=false;
  keys.clear();
  releaseStick();
  run.flash=.16;
  announce('Mine shock. Stunned for two seconds.');
  if(window.TrentSfx){
   window.TrentSfx.play('foley-metal-a',.7);
   window.TrentSfx.play('zap');
  }
 }
 run.prints=run.prints.filter(print=>print.until>run.time);
 if(stable&&run.count>=caches.length-1)updateStatus();
 updateMac(p,dt);companion(dt);
 const u=LEVEL_SCALE;
 run.wagon??={y:yardSize.h};
 run.wagon.x=(run.time*112*u)%(world.w+220*u)-110*u;
 const wagon=run.wagon;
 const near=Math.abs(wagon.x-p.x)<90*u && Math.abs(wagon.y-p.y)<46*u;
 const crate=shelves.find(s=>!s.cage&&p.x>s.x-8*u && p.x<s.x+s.w+8*u && p.y>s.y+s.h && p.y<s.y+s.h+40*u);
 // Each lorry waits in the loading bay before continuing along the same lane.
 const length=world.w+210*u,cycle=length/(94*u)+5;
 run.trucks??=[{},{}];
 for(let k=0;k<2;k++){
  const t=(run.time+k*cycle*.49)%cycle,stop=6.5;
  const x=(t-clamp(t-stop,0,5))*94*u-105*u;
  const truck=run.trucks[k];
  truck.x=k?world.w-x:x;truck.y=yardSize.h*k+405*u;truck.parked=t>=stop&&t<stop+5;
 }
 const truck=run.trucks.find(v=>Math.abs(p.x-v.x)<86*u&&p.y<v.y&&v.y-p.y<54*u);
 const chest=!p.moving&&trunks.find(c=>distance(p,c)<25*u);
 if(chest!==p.chest){
  p.chest=chest;p.enterAt=run.time;
  if(chest){announce('Inside the crate · Move to climb out');window.TrentSfx?.play('knock');}
 }
 const hiding=!!(chest||truck||(!p.moving&&crate)||near);
 if(truck&&!p.hidden)announce('Hidden behind the supply truck');
 if(hiding&&!truck&&!chest&&!p.hidden)announce(near?'Freight wagon • Moving cover':'Hidden behind supplies');
 p.hidden=hiding;
 let inSpotlight=false;
 for(const light of run.lights){
  const [x,y]=light.route[light.index];
  light.aim??={};light.aim.x=x;light.aim.y=y;
  if(!glide(light,light.speed,dt))light.index=(light.index+1)%light.route.length;
  if(distance(light,p)<light.r)inSpotlight=true;
 }
 const enteredSpotlight=inSpotlight&&!run.inSpotlight;
 run.inSpotlight=inSpotlight;
 if(enteredSpotlight&&!p.hidden&&!run.rescue)alertGuards();
 // Reserve places before checking individual sight lines, independent of
 // where the spotlight guards happen to be in the patrol array.
 let places=MAX_CHASERS;
 for(const g of run.guards)if((g.spotlightChase||g.chase)&&run.time<g.chaseUntil)places--;
 let spotted=false;
 for(const guard of run.guards){
  const beforeX=guard.x,beforeY=guard.y;
  const mac=run.mac;
  guard.fleeing=Boolean(mac&&guard===mac.target&&mac.scared&&!mac.returning);
  if(guard.fleeing){
   guard.spotlightChase=guard.chase=false;
   if(run.time<mac.tugUntil||(!mac.tugged&&run.time<mac.holdUntil)){guard.moving=false;continue;}
   if(mac.retreat&&distance(guard,mac.retreat)>9*LEVEL_SCALE){
    moveAlongPath(guard,mac.retreat,155*LEVEL_SCALE*guardPace,dt,GUARD_RADIUS,9);
   }else{
    steer(guard,Math.atan2(guard.y-p.y,guard.x-p.x),155*LEVEL_SCALE*guardPace,dt,GUARD_RADIUS);
   }
  }else if(p.hidden||run.time<(guard.distracted||0)){
   guard.chase=guard.spotlightChase=false;guard.suspicion=0;
   if(mac)guard.angle=Math.atan2(mac.y-guard.y,mac.x-guard.x);
  }else if(run.rescue&&run.pursuit.has(guard)){
   guard.chase=true;
   moveAlongPath(guard,p,trentSpeed*guardSpeedRatio,dt,GUARD_RADIUS);
  }else if(guard.spotlightChase){
   guard.chase=true;
   if(run.time<guard.chaseUntil){
    moveAlongPath(guard,p,trentSpeed*guardSpeedRatio,dt,GUARD_RADIUS);
    if(distance(guard,p)<29*LEVEL_SCALE)guard.spotlightChase=false;
   }else{
    guard.spotlightChase=false;
    guard.chase=false;
    guard.chaseCool=true;
   }
  }else if(!run.rescue&&(guard.chase||places>0)&&sees(guard,p)){
   guard.suspicion=Math.min(1,(guard.suspicion||0)+dt*1.35);
   if(guard.suspicion<1 && !guard.chase){guard.moving=false;continue;}
   if(!guard.chase&&!guard.chaseCool){
    spotted=true;
    places--;
    guard.chase=true;
    guard.chaseUntil=run.time+GUARD_CHASE_SECONDS;
   }
   if(guard.chase&&run.time<guard.chaseUntil){
    guard.aim=p;
    along(guard,trentSpeed*guardSpeedRatio,dt,12*LEVEL_SCALE);
   }else{
    if(guard.chase)guard.chaseCool=true;
    guard.chase=false;
    patrol(guard,dt);
   }
  }else{
   guard.chase=false;
   guard.chaseCool=false;guard.suspicion=0;
   patrol(guard,dt);
  }
  const traveled=Math.hypot(guard.x-beforeX,guard.y-beforeY);
  guard.moving=traveled>.01;
  guard.stride+=traveled;
  if(!p.hidden&&!guard.fleeing&&!(guard.distracted>run.time)&&distance(guard,p)<29*LEVEL_SCALE&&p.shield<=run.time){
   if(p.hull===1&&run.pup.save){
    run.pup.save=false;if(yardPost)yardPost.save=false;
    guard.distracted=run.time+4;p.shield=run.time+3;
    run.pup.rush=run.time+1.35;run.pup.target=guard;
    window.TrentSfx?.play('bark');announce('Mack saved you! Get clear.');continue;
   }
   window.Field?.hit('Caught · −1 heart');p.hull--;p.shield=run.time+hitProtectionSeconds;announce('Inspector citation!');if(window.TrentSfx)window.TrentSfx.play('body');sync();
   if(!p.hull){
    const farewell=window.TrentGameOver('yard',freight?0:stable?2:1);
    show('lost',window.Field?.failureTitle || 'Game over',farewell,'Restart level');return;
   }
  }
 }
 if(spotted||(enteredSpotlight&&!run.rescue)){
  if(window.TrentSfx)window.TrentSfx.play('whistle');
  if(!enteredSpotlight)announce('An inspector spotted you');
 }
 for(const item of run.hearts){
  if(!item.taken&&(!item.dug||run.time-item.dug>.55)&&p.hull<3&&distance(p,item)<25*LEVEL_SCALE){item.taken=true;p.hull++;announce('Heart recovered');if(window.TrentSfx)window.TrentSfx.play('life');sync();}
 }
 for(const bone of run.bones){
  if(bone.taken||(bone.dug&&run.time-bone.dug<.55)||distance(p,bone)>=25*LEVEL_SCALE)continue;
  bone.taken=true;
  run.macUses++;
  announce('Dog bone found · +1 Mack attack');if(window.TrentSfx)window.TrentSfx.play('knock');
  sync();
 }
 for(const item of run.mail){
  if(run.mac?.parcel===item)continue;
  const cage=stable&&item===run.mail[0];
  if(cage&&run.count<caches.length-1){
   if(distance(p,item)<45*LEVEL_SCALE&&run.time>run.noticeUntil)
    announce(run.mail[1].taken?'Bring all five parcels to free Rudolph.':'Find the key in the southeast and collect five parcels.');
   continue;
  }
  if(!item.taken&&distance(p,item)<(cage?44:30)*LEVEL_SCALE){
   item.taken=true;run.count++;run.pup.cheer=run.time+.8;
   if(run.count===Math.ceil(caches.length/2) || run.count===caches.length-Number(stable)){
    yardPost={save:run.pup.save,x:p.x,y:p.y,mail:run.mail.map(m=>m.taken),count:run.count};
    window.Field?.checkpoint(run.count===caches.length-Number(stable)?(stable?'Checkpoint • Free Rudolph, then cross the eastern lights':'Checkpoint • Cross the eastern searchlights'):'Supply checkpoint');
   }
   if(run.count===caches.length){
    if(cage)freeRudolph();
    else{
     run.exitNoticeUntil=performance.now()+1500;
     run.noticeUntil=0;
    }
   }else if(stable){
    const left=run.mail.slice(2).filter(o=>!o.taken).length;
    announce(run.count===caches.length-1?'Unlock Rudolph’s cage in the northwest!':
     !left?'Find the key in the southeast.':(item===run.mail[1]?'Key found · ':'')+left+' parcel'+(left===1?'':'s')+' left');
   }else announce((freight?'Intel collected':'Dispatch found')+' · '+run.count+'/'+caches.length);
   if(!cage)window.TrentSfx?.play(stable&&item===run.mail[1]?'foley-metal-b':'paper');
   sync();
  }
 }
 if(distance(p,depot)<40*LEVEL_SCALE&&run.count===caches.length){
  if(window.TrentSfx)window.TrentSfx.play('foley-metal-b');
  run.delivered=run.time;run.pup.cheer=run.time+1.1;
  run.mac=null;p.moving=false;p.shield=0;p.chest=null;run.noticeUntil=0;run.exitNoticeUntil=0;keys.clear();releaseStick();sync();
 }
}
function finishDelivery(){
  show('won',stable?'Rudolph is free':freight?'Freight office reached':'Signed, sealed, escaped',
   stable?'Rudolph clears the service gate.':freight?'The route through the inspection yard is clear.'
    :'Buddy’s dispatches identify the depot entrance. The last one says: “If captured, tell them I’m a decorative pepper mill.”','Explore again');
  const p=run.player;
  const deliveryDetail={postcards:run.count,hull:p.hull,seconds:Math.round(run.time)};
  window.dispatchEvent(new CustomEvent('special-delivery:complete',{detail:deliveryDetail}));
  if(window.parent!==window){
    const deliveryRelay={type:'special-delivery:complete',detail:deliveryDetail};
    try{const deliveryRun=new URLSearchParams(location.search).get('runId');if(deliveryRun)deliveryRelay.runId=deliveryRun;}catch(ignore){}
    window.parent.postMessage(deliveryRelay,(location.protocol==='http:'||location.protocol==='https:')?location.origin:'*');
  }
}
function sprite(name,x,y,w,h,flip=false){
 const image=art[name];
 if(!image.complete||!image.naturalWidth)return false;
 w*=LEVEL_SCALE;h*=LEVEL_SCALE;
 ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore();return true;
}
function paintedGait(name,actor,baseline,height,flip,running,strideLength){
 const image=art[name];
 if(!image.complete||!image.naturalWidth)return false;
 height*=LEVEL_SCALE;strideLength*=LEVEL_SCALE;
 const moving=actor.moving&&!reducedMotion.matches;
 const phase=moving?Math.floor(actor.stride*4/strideLength)%4:0;
 const row=running&&moving?1:0;
 const frameW=image.naturalWidth/4,frameH=image.naturalHeight/2;
 const width=height*frameW/frameH;
 ctx.save();ctx.translate(actor.x,baseline);if(flip)ctx.scale(-1,1);
 ctx.drawImage(image,phase*frameW,row*frameH,frameW,frameH,
  -width/2,-height*.94,width,height);
 ctx.restore();
 return true;
}
function paintedReaction(name,frame,actor,baseline,height,flip){
 const image=art[name];
 if(frame<0||!image.complete||!image.naturalWidth||reducedMotion.matches)return false;
 const cellW=image.naturalWidth/2,cellH=image.naturalHeight/2;
 height*=LEVEL_SCALE;
 const width=height*cellW/cellH;
 ctx.save();
 ctx.translate(actor.x,baseline);
 if(flip)ctx.scale(-1,1);
 ctx.drawImage(image,frame%2*cellW,Math.floor(frame/2)*cellH,cellW,cellH,
  -width/2,-height*.96,width,height);
 ctx.restore();
 return true;
}

function macReaction(mac){
 if(mac.returning){
  if(distance(mac,run.player)<38*LEVEL_SCALE)return 3;
  return Math.floor(mac.stride/(16*LEVEL_SCALE))%2===0?2:-1;
 }
 if(run.time-mac.launchedAt<.16)return 0;
 return run.time<mac.cornerUntil?1:-1;
}

function guardReaction(guard){
 if(guard.distracted>run.time && !guard.fleeing)return Math.floor((guard.distracted-run.time)*3)%2;
 if(guard.suspicion>.5&&!guard.chase&&!guard.fleeing)return 1;
 if(guard.fleeing)return 2+Math.floor(guard.stride/(28*LEVEL_SCALE))%2;
 if(guard.chase&&guard.chaseUntil-run.time>GUARD_CHASE_SECONDS-.22)return 1;
 if(!guard.chase&&!guard.moving)return 0;
 return -1;
}

function glow(x,y,size,color){
 const r=size*LEVEL_SCALE;
 if(x+r<camera.x||x-r>camera.x+camera.w||y+r<camera.y||y-r>camera.y+camera.h)return;
 paintGlow(ctx,x,y,size,color);
}
function paintGlow(ctx,x,y,size,color){
 const r=size*LEVEL_SCALE;
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function label(text,x,y){
 if(x<camera.x-240||x>camera.x+camera.w+240||y<camera.y-36||y>camera.y+camera.h+36)return;
 ctx.font='bold '+(13*LEVEL_SCALE)+'px system-ui';ctx.textAlign='center';ctx.lineWidth=4*LEVEL_SCALE;ctx.strokeStyle='#151c2c';ctx.strokeText(text,x,y);
 ctx.fillStyle='#ffe8bf';ctx.fillText(text,x,y);
}
// Ray/box intersections locate the first blocked sample directly. Keep
// the same 24 depth steps and 19 rays as the painted flashlight outline.
function visionReach(origin,angle){
 const dx=Math.cos(angle),dy=Math.sin(angle),step=sightRange/24;
 const x=origin.x,y=origin.y;
 const reach=Math.min(sightRange,dx?(dx>0?world.w-x:-x)/dx:Infinity,
                    dy?(dy>0?world.h-y:-y)/dy:Infinity);
 let count=Math.max(0,Math.floor(reach/step));
 for(const s of shelves){
  if(!dx&&(x<s.x||x>s.right)||!dy&&(y<s.y||y>s.bottom))continue;
  const nearX=dx?((dx>0?s.x:s.right)-x)/dx:-Infinity;
  const farX=dx?((dx>0?s.right:s.x)-x)/dx:Infinity;
  const nearY=dy?((dy>0?s.y:s.bottom)-y)/dy:-Infinity;
  const farY=dy?((dy>0?s.bottom:s.y)-y)/dy:Infinity;
  const first=Math.max(1,Math.ceil(Math.max(nearX,nearY)/step));
  if(first<=count&&first*step<=Math.min(farX,farY))count=first-1;
 }
 return step*count;
}
function drawVision(guard){
 const origin=lampPoint(guard),slices=18;
 // Cache by exact pose so moving guards never display stale cones.
 if(!guard.cone||guard.cx!==guard.x||guard.cy!==guard.y||guard.ca!==guard.angle){
  guard.cx=guard.x;guard.cy=guard.y;guard.ca=guard.angle;
  const cone=guard.cone=new Path2D();
  cone.moveTo(origin.x,origin.y);
  for(let i=0;i<=slices;i++){
   const angle=guard.angle-sightHalf+(sightHalf*2)*i/slices;
   const dist=visionReach(origin,angle);
   cone.lineTo(origin.x+Math.cos(angle)*dist,origin.y+Math.sin(angle)*dist);
  }
  cone.closePath();
 }
 const beam=ctx.createRadialGradient(origin.x,origin.y,10*LEVEL_SCALE,origin.x,origin.y,sightRange);
 if(guard.chase){
  beam.addColorStop(0,'rgba(255,110,40,0.62)');
  beam.addColorStop(1,'rgba(255,70,20,0.08)');
 }else{
  beam.addColorStop(0,'rgba(255,214,90,0.58)');
  beam.addColorStop(1,'rgba(255,190,60,0.1)');
 }
 ctx.fillStyle=beam;
 ctx.fill(guard.cone);
 ctx.strokeStyle=guard.chase?'rgba(255,150,70,0.95)':'rgba(255,226,130,0.9)';
 ctx.lineWidth=2*LEVEL_SCALE;
 ctx.stroke(guard.cone);
 ctx.save();
 ctx.translate(origin.x,origin.y);
 ctx.rotate(guard.angle);
 ctx.scale(LEVEL_SCALE,LEVEL_SCALE);
 ctx.fillStyle='#3e3b33';
 ctx.fillRect(-7,-3,12,6);
 ctx.fillStyle='#fff0aa';
 ctx.fillRect(3,-2,3,4);
 ctx.restore();
}
function drawMine(mine){
 Winter.contact(ctx,mine.x,mine.y+9*LEVEL_SCALE,22*LEVEL_SCALE,5*LEVEL_SCALE,.61);
 if(sprite('mine',mine.x,mine.y,36,25))return;
 ctx.fillStyle='#24180f';ctx.beginPath();ctx.arc(mine.x,mine.y,11*LEVEL_SCALE,0,7);ctx.fill();
 ctx.strokeStyle='#efbd52';ctx.lineWidth=2*LEVEL_SCALE;ctx.beginPath();ctx.arc(mine.x,mine.y,11*LEVEL_SCALE,0,7);ctx.stroke();
 ctx.strokeStyle='#f3d48a';ctx.lineWidth=1.5*LEVEL_SCALE;
 ctx.beginPath();ctx.moveTo(mine.x,mine.y-7*LEVEL_SCALE);ctx.lineTo(mine.x,mine.y+7*LEVEL_SCALE);ctx.moveTo(mine.x-7*LEVEL_SCALE,mine.y);ctx.lineTo(mine.x+7*LEVEL_SCALE,mine.y);ctx.stroke();
}
function drawMineSmoke(mine){
 const time=reducedMotion.matches?0:run.time;
 for(let puff=0;puff<3;puff++){
  const drift=(time*.42+puff/3+mine.x*.013)%1;
  glow(mine.x+(5+drift*28)*LEVEL_SCALE,mine.y-(8+drift*36)*LEVEL_SCALE,10+drift*13,
   'rgba(210,218,216,'+Math.sin(drift*Math.PI)*.47+')');
 }
}
const snow=Array.from({length:60},(_,i)=>[i*137.7%world.w,i*97.3%world.h,1+i%3]);
const yardEdges=freight?[.22,.77,.2,.73]:stable?[.18,.85,.25,.76]:[.08,.92,.15,.83];
function drawYard(ctx,clearance){
 const yard=art.yard;
 if(!yard.complete||!yard.naturalWidth){
  ctx.fillStyle='#465365';ctx.fillRect(0,0,world.w,world.h);
  return;
 }
 // Keep the perimeter artwork around the expanded yard, with clear crossings between sections.
 const [left,right,top,bottom]=yardEdges;
 const columns=[0,left,right,1],rows=[0,top,bottom,1];
 // Extend only the decorative fence beyond the playable perimeter.
 const x=[-clearance,left*yardSize.w,world.w-(1-right)*yardSize.w,world.w+clearance];
 const y=[0,top*yardSize.h,world.h-(1-bottom)*yardSize.h,world.h];
 for(let row=0;row<3;row++){
  for(let col=0;col<3;col++){
   ctx.drawImage(yard,columns[col]*yard.naturalWidth,rows[row]*yard.naturalHeight,
    (columns[col+1]-columns[col])*yard.naturalWidth,(rows[row+1]-rows[row])*yard.naturalHeight,
    x[col],y[row],x[col+1]-x[col]+.8,y[row+1]-y[row]+.8);
  }
 }
}

// The snow grain spans all nine background slices.
function snowDetail(ctx,view){
 const texture=art.snowDetail;
 if(!texture.naturalWidth)return;
 const size=600,firstX=Math.floor(view.x/size),firstY=Math.floor(view.y/size);
 ctx.save();
 ctx.globalCompositeOperation='soft-light';
 ctx.globalAlpha=.74;
 for(let i=firstX;i*size<view.x+view.w;i++)for(let j=firstY;j*size<view.y+view.h;j++){
  ctx.save();ctx.translate((i+.5)*size,(j+.5)*size);ctx.scale(i%2?-1:1,j%2?-1:1);
  ctx.drawImage(texture,-size/2,-size/2,size+.5,size+.5);
  ctx.restore();
 }
 ctx.restore();
}

// Cache only static paint, at the actual canvas pixel density. A bounded
// tile pool keeps the soft-light snow blend out of the frame loop without
// backing the entire yard with a screen-sized multiplier on mobile.
const groundTiles=new Map(),tileSize=384;
let groundZoom,groundClearance;
function drawGround(zoom,clearance,offsetX,offsetY){
 if(!art.yard.naturalWidth||!art.snowDetail.naturalWidth){
  drawYard(ctx,clearance);snowDetail(ctx,camera);drawGroundDetails(ctx);return;
 }
 if(groundZoom!==zoom||groundClearance!==clearance){
  groundTiles.clear();groundZoom=zoom;groundClearance=clearance;
 }
 const x=Math.round((camera.x-offsetX)*zoom),y=Math.round((camera.y-offsetY)*zoom);
 const limit=Math.max(24,(2+Math.ceil(canvas.width/tileSize))*(2+Math.ceil(canvas.height/tileSize)));
 ctx.save();ctx.resetTransform();
 for(let j=Math.floor(y/tileSize)*tileSize;j<y+canvas.height;j+=tileSize){
  for(let i=Math.floor(x/tileSize)*tileSize;i<x+canvas.width;i+=tileSize){
   const key=i+j*65536;
   let tile=groundTiles.get(key);
   if(tile)groundTiles.delete(key);
   else {
    if(groundTiles.size>=limit){
     const oldest=groundTiles.keys().next().value;
     tile=groundTiles.get(oldest);groundTiles.delete(oldest);
    }else{
     tile=document.createElement('canvas');
     tile.width=tile.height=tileSize;
    }
    const layer=tile.getContext('2d');
    layer.resetTransform();layer.fillStyle='#101624';layer.fillRect(0,0,tileSize,tileSize);
    layer.setTransform(zoom,0,0,zoom,-i,-j);
    drawYard(layer,clearance);
    snowDetail(layer,{x:i/zoom,y:j/zoom,w:tileSize/zoom,h:tileSize/zoom});
    drawGroundDetails(layer);
   }
   groundTiles.set(key,tile);
   ctx.drawImage(tile,i-x,j-y);
  }
 }
 ctx.restore();
}

function yardPath(ctx,points,width,color){
 ctx.lineWidth=width*LEVEL_SCALE;
 ctx.lineCap='round';
 ctx.lineJoin='round';
 ctx.strokeStyle=color;
 ctx.beginPath();
 ctx.moveTo(...points[0]);
 for(let i=1;i<points.length-1;i++){
  const [x,y]=points[i], [nextX,nextY]=points[i+1];
  ctx.quadraticCurveTo(x,y,(x+nextX)*.5,(y+nextY)*.5);
 }
 ctx.lineTo(...points.at(-1));
 ctx.stroke();
}
function drawGroundDetails(ctx){
 const west=yardSize.w,north=yardSize.h;
 ctx.save();
 if(freight){
  for(let side=0;side<2;side++){
   const x=side?world.w*.91:world.w*.09;
   const tint=side?'rgba(213,177,130,.11)':'rgba(127,157,180,.18)';
   paintGlow(ctx,x,world.h*.41,520,tint);
   paintGlow(ctx,x,world.h*.71,380,tint);
  }
  yardPath(ctx,[[west*.06,north*.97],[world.w*.88,north*.97]],38,'rgba(76,86,96,.14)');
 }else if(!stable){
  const lane=[[spawn.x,spawn.y-72*LEVEL_SCALE],[west*.56,north*1.68],
   [west*.91,north*1.24],[west*1.13,north*.89],[west*1.52,north*.46],[depot.x,depot.y]];
  yardPath(ctx,lane,74,'rgba(166,148,124,.06)');
  yardPath(ctx,lane,58,'rgba(166,148,124,.08)');
  yardPath(ctx,lane,38,'rgba(100,96,93,.09)');
  yardPath(ctx,lane,13,'rgba(242,222,192,.09)');
 }else{
  const stall=caches[0];
  const track=[[stall.x,stall.y],[stall.x+160*LEVEL_SCALE,stall.y+55*LEVEL_SCALE],
   [west*.93,north*.54],[depot.x-145*LEVEL_SCALE,depot.y-44*LEVEL_SCALE],[depot.x,depot.y]];
  yardPath(ctx,track,53,'rgba(123,91,52,.20)');
  yardPath(ctx,track,14,'rgba(216,178,111,.19)');
  ctx.strokeStyle='rgba(134,100,57,.34)';
  ctx.lineWidth=1.45*LEVEL_SCALE;
  ctx.beginPath();
  for(const [x,y] of track){
   for(let straw=0;straw<14;straw++){
    const dx=(straw*73%47-23)*LEVEL_SCALE;
    const dy=(straw*43%41-20)*LEVEL_SCALE;
    ctx.moveTo(x+dx,y+dy);
    ctx.lineTo(x+dx+8*LEVEL_SCALE,y+dy-5*LEVEL_SCALE);
   }
  }
  ctx.stroke();
  paintGlow(ctx,depot.x+38*LEVEL_SCALE,depot.y,167,'rgba(196,222,238,.25)');
 }
 ctx.restore();
}

function drawYardAtmosphere(){
 const time=reducedMotion.matches?0:run.time;
 const west=yardSize.w;
 const north=yardSize.h;
 ctx.save();
 if(freight){
  const approach=clamp(1-distance(run.player,depot)/(yardSize.w*.70),0,1);
  glow(depot.x-98*LEVEL_SCALE,depot.y+68*LEVEL_SCALE,164,
   'rgba(218,170,105,'+(.12+approach*.19)+')');
  for(let i=0;i<3;i++){
   const x=(.32+i*.62)*west+Math.sin(time*.39+i)*53*LEVEL_SCALE;
   glow(x,north*(.79+i*.14),205,'rgba(49,69,87,.13)');
  }
 }else if(!stable){
  glow(depot.x-29*LEVEL_SCALE,depot.y-25*LEVEL_SCALE,99,
   run.count===caches.length?'rgba(246,191,119,.56)':'rgba(185,167,133,.28)');
  for(let wagon=0;wagon<3;wagon++){
   const drift=(time*.28+wagon/3)%1;
   const x=west*(.23+wagon*.61)+drift*140*LEVEL_SCALE;
   glow(x,north*.115-drift*23*LEVEL_SCALE,30+drift*39,
    'rgba(230,235,236,'+Math.sin(drift*Math.PI)*.34+')');
  }
 }else{
  const stall=caches[0];
  if(mode!=='won'&&(mode!=='escape'||escapeTime<.38)){
   const x=stall.x+12*LEVEL_SCALE,y=stall.y-23*LEVEL_SCALE;
   glow(x,y,38,'rgba(170,70,61,.28)');
   ctx.fillStyle='rgba(59,56,54,.26)';
   for(let slat=-2;slat<=2;slat++){
    ctx.fillRect(x+slat*9*LEVEL_SCALE,y-13*LEVEL_SCALE,3*LEVEL_SCALE,23*LEVEL_SCALE);
   }
  }
  for(let gust=0;gust<4;gust++){
   const drift=(time*.34+gust*.25)%1;
   glow(depot.x+(drift*182-104)*LEVEL_SCALE,depot.y+(gust*20-30)*LEVEL_SCALE,27,
    'rgba(232,243,249,'+Math.sin(drift*Math.PI)*.32+')');
  }
 }
 ctx.restore();
}

function drawInspectionCover(s,index){
 const x=s.x+s.w*.5,y=s.y+s.h*.44;
 if(freight){
  ctx.save();
  ctx.translate(x,y);
  if(art.tarp.naturalWidth){
    ctx.drawImage(art.tarp,-s.w*.48,-s.h*.44,s.w*.96,s.h*.75);
    ctx.shadowColor='#140f0b';ctx.shadowBlur=3;
   }else{
   ctx.fillStyle=index%2?'#63554b':'#7b7364';
  ctx.fillRect(-s.w*.40,-s.h*.26,s.w*.8,s.h*.34);
  ctx.fillStyle='#c9c2ac';
  ctx.fillRect(-s.w*.36,-s.h*.29,s.w*.72,s.h*.085);
   }
  ctx.font=`bold ${Math.min(15*LEVEL_SCALE,s.h*.19)}px monospace`;
  ctx.textAlign='left';
  ctx.fillStyle='#e0d1ad';
  ctx.fillText(String(10+index%8),-s.w*.31,0);
  ctx.restore();
  if(index%2===0) sprite('weighedCrate',x+s.w*.25,y-s.h*.06,Math.min(39,s.w/LEVEL_SCALE*.26),s.h/LEVEL_SCALE*.60);
 }else if(!stable && index%3===1 && art.tarp.naturalWidth){
  const flutter=reducedMotion.matches?0:Math.sin(run.time*3.7+index)*s.h*.035;
  ctx.drawImage(art.tarp,x-s.w*.47,y-s.h*.4,s.w*.94,s.h*.73+flutter);
 }
}

const visibleGuards=[];
function render(){
 const width=canvas.width,height=canvas.height;
 // The yard is LEVEL_SCALE times bigger. Pull the camera back by the same
 // amount so Trent stays the size he was before the yard grew. The title
 // sits on the field, and the Chapter button no longer reserves a bar, so
 // the camera ignores that title and button. Counting them would zoom in.
 const zoom=YARD_ZOOM*Math.max(Math.min(width/370,playHeight/460),playHeight/yardSize.h,width/yardSize.w)/LEVEL_SCALE;
 const vw=width/zoom,vh=height/zoom;
 const mac=run.mac;
 camera.w=vw;camera.h=vh;
 const focusX=run.player.x+(mac?clamp((mac.x-run.player.x)*.5,-vw*.26,vw*.26):0);
 const focusY=run.player.y+(mac?clamp((mac.y-run.player.y)*.5,-vh*.19,vh*.19):0);
 // Allow the camera to look past the perimeter near the thumb controls.
 const clearance=Math.min(vw*.38,thumbClearance/zoom);
 camera.x=clamp(focusX-vw/2,-clearance,world.w-vw+clearance);
 camera.y=clamp(focusY-vh/2,0,Math.max(0,world.h-vh));
 const offsetX=Math.max(0,(vw-world.w)/2),offsetY=Math.max(0,(vh-world.h)/2);
 if(!art.yard.naturalWidth||!art.snowDetail.naturalWidth){
  ctx.resetTransform();ctx.fillStyle='#101624';ctx.fillRect(0,0,width,height);
 }
 ctx.setTransform(zoom,0,0,zoom,(offsetX-camera.x)*zoom,(offsetY-camera.y)*zoom);
 drawGround(zoom,clearance,offsetX,offsetY);
 drawYardAtmosphere();
 ctx.save();ctx.translate(camera.x,camera.y);
 Front.drift(ctx,2,vw,vh*.77,vh*.21,run.time,camera.x*.7,.43);
 Front.drift(ctx,0,vw,vh*.18,vh*.35,run.time*.67,camera.x*.35,.32);
 ctx.restore();
 if(!run.rescue){
   // Patrols cross behind the shelves and stay in the yard as the camera pans.
   const u=LEVEL_SCALE, march=reducedMotion.matches?124:run.time*29;
   ctx.save();ctx.globalAlpha=.76;
   for(let y=130*u;y<world.h;y+=510*u){
     if(y<camera.y||y>camera.y+vh+70*u)continue;
     const x=(march*u+y*.47)%(world.w+140*u)-70*u;
     Front.prop(ctx,5,x,y,66*u,reducedMotion.matches?0:Math.sin(run.time*6)*.022);
   }
   ctx.restore();
 }
 for(const [index,s] of shelves.entries()){
  if(s.cage)continue;
  if(s.x+s.w<camera.x||s.y+s.h<camera.y||s.x>camera.x+vw||s.y>camera.y+vh)continue;
  Winter.contact(ctx,s.x+s.w*.53,s.y+s.h*.92,s.w*.67,s.h*.29,.54);
  Winter.contact(ctx,s.x+s.w*.5,s.y+s.h*.82,s.w*.55,s.h*.11,.79);
  if(!sprite('shelf',s.x+s.w/2,s.y+s.h/2,s.w/LEVEL_SCALE,s.h/LEVEL_SCALE)){ctx.fillStyle='#774b34';ctx.fillRect(s.x,s.y,s.w,s.h);}
  drawInspectionCover(s,index);
 }
 for(const mine of run.mines){
  if(mine.spent&&run.time-mine.hitAt<.56)Winter.effect(ctx,0,(run.time-mine.hitAt)*7,mine.x,mine.y+18,112*LEVEL_SCALE);
  if(mine.spent||mine.x<camera.x-92||mine.x>camera.x+vw+92||mine.y<camera.y-92||mine.y>camera.y+vh+92)continue;
  if(mine.smoking)drawMineSmoke(mine);
  drawMine(mine);
 }
 for(const light of run.lights){
  const reach=light.r+2*LEVEL_SCALE;
  if(light.x+reach<camera.x||light.x-reach>camera.x+vw||light.y+reach<camera.y||light.y-reach>camera.y+vh)continue;
  glow(light.x,light.y,light.r/LEVEL_SCALE,'#fff1b8aa');
  ctx.strokeStyle='#fff6c888';ctx.lineWidth=2*LEVEL_SCALE;ctx.beginPath();ctx.arc(light.x,light.y,light.r,0,7);ctx.stroke();
 }
 const exitReady=run.count===caches.length;
 const exitLabel=stable?'SERVICE GATE':freight?'FREIGHT OFFICE':'MAIL HATCH';
 glow(depot.x,depot.y,52,exitReady?'#72f7c8aa':'#cf903f84');
 if(stable&&mode==='escape'){
  const opening=reducedMotion.matches?1:Math.min(1,escapeTime/.35);
  ctx.save();
  ctx.translate(depot.x-30*LEVEL_SCALE,depot.y);
  ctx.scale(1-opening*.85,1);
  sprite('painted-stable-gate',30*LEVEL_SCALE,0,65,55);
  ctx.restore();
 }else if(!sprite(stable?'painted-stable-gate':'painted-mail-hatch',depot.x,depot.y,65,55)){ctx.fillStyle=exitReady?'#3c806b':'#5b4e44';ctx.fillRect(depot.x-24*LEVEL_SCALE,depot.y-18*LEVEL_SCALE,48*LEVEL_SCALE,36*LEVEL_SCALE);}
 if(!run.delivered)label(exitLabel+(exitReady?(stable&&mode!=='escape'?' · READY':' OPEN'):' · LOCKED'),depot.x,depot.y-24*LEVEL_SCALE);
 for(const item of run.hearts){
  if(item.taken||item.x<camera.x-60||item.x>camera.x+vw+60||item.y<camera.y-60||item.y>camera.y+vh+60)continue;
  Winter.contact(ctx,item.x,item.y+18*LEVEL_SCALE,19*LEVEL_SCALE,5*LEVEL_SCALE,.51);
  if(sprite('painted-heart',item.x,item.y,37,34))continue;
  ctx.save();ctx.translate(item.x,item.y);ctx.scale(LEVEL_SCALE,LEVEL_SCALE);
  ctx.fillStyle='#f06471';ctx.strokeStyle='#761e3c';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,10);ctx.bezierCurveTo(-26,-9,-8,-20,0,-9);
  ctx.bezierCurveTo(8,-20,26,-9,0,10);ctx.fill();ctx.stroke();ctx.restore();
 }
 for(const bone of run.bones){
  if(bone.taken||bone.x<camera.x-60||bone.x>camera.x+vw+60||bone.y<camera.y-60||bone.y>camera.y+vh+60)continue;
  glow(bone.x,bone.y,32,'#ffd39488');
  if(!sprite('painted-mac-bone',bone.x,bone.y,45,23))label('BONE',bone.x,bone.y);
 }
 for(const item of run.mail){
  if(stable&&item===run.mail[0]){
   const u=LEVEL_SCALE,x=item.x,y=item.y;
   const ready=run.count===caches.length-1;
   glow(x,y,64,ready?'#ffdb71cc':'#142437cc');
   ctx.save();
   ctx.beginPath();
   ctx.arc(x,y-56*u,53*u,Math.PI,2*Math.PI);
   ctx.lineTo(x+53*u,y);ctx.lineTo(x-53*u,y);ctx.clip();
   sprite(item.taken?'open':'locked',x,y-55*u,146,110);
   if(!item.taken){
     const friend=distance(run.player,item)<128*u;
     const threat=run.guards.some(guard=>distance(guard,item)<142*u);
     const t=reducedMotion.matches?0:run.time;
     const flinch=threat?Math.sin(t*11):0;
     const nod=friend?Math.abs(Math.sin(t*4))*6:0;
     const lean=friend?clamp((run.player.x-x)/u,-9,9):flinch*3;
     const face=run.player.x<x?-1:1;
     if(friend && sprite('rudolph',x+lean*u,y-(49+nod)*u,83,68,face<0)){
       const nose=x+(lean+face*31)*u;
       Front.light(ctx,nose,y-(55+nod)*u,26*u,.57+.17*Math.sin(t*4),'255,60,25');
       Winter.vapor(ctx,nose,y-(55+nod)*u,t*1.8,u,face);
     }else{
       Front.prop(ctx,9,x+lean*u,y-9*u,95*u,flinch*.038);
       if(threat)Winter.vapor(ctx,x+(lean-33)*u,y-36*u,t*2.3,.74*u,-1);
     }
     Front.prop(ctx,15,x+24*u,y-5*u,34*u);
     ctx.strokeStyle='#452012';ctx.lineWidth=1.6*u;
     for(let j=0;j<4;j++){
       ctx.beginPath();ctx.moveTo(x+(-38+j*4)*u,y-14*u);
       ctx.lineTo(x+(-44+j*4)*u,y-4*u);ctx.stroke();
     }
     for(let i=-2;i<=2;i++){ctx.fillStyle='#19161bc9';ctx.fillRect(x+(i*20-1)*u,y-94*u,3*u,83*u);}
   }
   ctx.restore();
   if(!item.taken)label(ready?'UNLOCK CAGE':'RUDOLPH · LOCKED',x,y-6*u);
   continue;
  }
  if(item.taken||run.mac?.parcel===item&&run.mac.returning)continue;
  const key=stable&&item===run.mail[1];
  const lift=reducedMotion.matches?0:Math.sin(run.time*5+item.x)*2*LEVEL_SCALE;
  glow(item.x,item.y,41,key?'#ffcf60cc':'#69fbd18a');
  const kind=freight?'intel':key?'key':stable?'parcel':'mail';
  sprite(kind,item.x,item.y+lift,key?35:44,key?43:stable?39:32);
  label(freight?'INTEL':key?'GATE KEY':stable?'SUPPLY PARCEL':'DISPATCH',item.x,item.y-34*LEVEL_SCALE);
 }
 if(run.mac){
  const mac=run.mac;
  const flip=Math.cos(mac.angle)<0;
  Winter.contact(ctx,mac.x,mac.y+7*LEVEL_SCALE,26*LEVEL_SCALE,8*LEVEL_SCALE,.61);
  const bark=run.time<mac.barkUntil;
  const fetch=mac.returning&&mac.parcel&&!mac.parcel.taken;
  const duty=bark||fetch?(fetch?2:0)+Math.floor(run.time*(bark?7:10))%2:-1;
  if(mac.tugUntil>run.time)Winter.mac(ctx,8,mac.x,mac.y+10*LEVEL_SCALE,65*LEVEL_SCALE,flip);
  else if(!paintedReaction('duty',duty,mac,mac.y+10*LEVEL_SCALE,60,flip)
   &&!paintedReaction('painted-mac-sortie',macReaction(mac),mac,mac.y+8*LEVEL_SCALE,52,flip)
   &&!paintedGait('painted-mac-stride',mac,mac.y+8*LEVEL_SCALE,52,flip,!mac.returning,mac.returning?46:64)
   &&!sprite('painted-mac',mac.x,mac.y-13*LEVEL_SCALE,76,51,flip))label('MACK',mac.x,mac.y);
 }
 for(const print of run.prints){
  ctx.fillStyle='rgba(35,48,71,'+Math.min(.28,(print.until-run.time)*.12)+')';
  ctx.beginPath();ctx.ellipse(print.x,print.y,5*LEVEL_SCALE,2.8*LEVEL_SCALE,print.angle,0,7);ctx.fill();
 }
 visibleGuards.length=0;
 for(const g of run.guards){
  const pad=sightRange+lampOffset+2*LEVEL_SCALE;
  if(g.x>=camera.x-pad&&g.x<=camera.x+vw+pad&&g.y>=camera.y-pad&&g.y<=camera.y+vh+pad)
   visibleGuards.push(g);
 }
 for(const mark of run.fightMarks||[])Aftermath.stain(ctx,mark.x,mark.y+6*LEVEL_SCALE,49*LEVEL_SCALE,run.time-mark.t);
 for(const g of visibleGuards)if(!g.fleeing&&!(g.distracted>run.time))drawVision(g);
 for(const g of visibleGuards){
  // A beam can enter the viewport before its owner does.
  const margin=92*LEVEL_SCALE;
  if(g.x<camera.x-margin||g.x>camera.x+vw+margin||g.y<camera.y-margin||g.y>camera.y+vh+margin)continue;
  Winter.contact(ctx,g.x,g.y+10*LEVEL_SCALE,20*LEVEL_SCALE,7*LEVEL_SCALE,.64);
  if(g.suspicion>0 && g.suspicion<1)label('?',g.x,g.y-58*LEVEL_SCALE);
  if(!g.fleeing && !(g.distracted>run.time)){
    const facing=Math.cos(g.angle)<0?-1:1;
    Winter.vapor(ctx,g.x+facing*8*LEVEL_SCALE,g.y-36*LEVEL_SCALE,run.time+g.x*.001,.62*LEVEL_SCALE,facing);
  }
  const lamp=lampPoint(g);
  const beam=g.chase?'#ff8a3d99':'#ffc16b80';
  const flip=Math.cos(g.angle)<0;
  const age=run.time-g.maul;
  ctx.save();
  if(age<2.6&&!reducedMotion.matches){
    const down=Math.max(0,Math.min(1,(age-.12)*3.7,(2.55-age)*2.3));
    ctx.translate(g.x,g.y);ctx.rotate(g.side*down*1.48);ctx.translate(-g.x,-g.y);
  }else glow(lamp.x,lamp.y,16,beam);
  if(!paintedReaction('painted-guard-reactions',guardReaction(g),g,g.y+10*LEVEL_SCALE,59,flip)
   &&!paintedGait('painted-guard-stride',g,g.y+10*LEVEL_SCALE,59,flip,g.chase||g.fleeing,g.chase||g.fleeing?56:37)){
   sprite('guard',g.x,g.y-11*LEVEL_SCALE,49,55,flip);
  }
  if(age>=0)Aftermath.wound(ctx,g.x,g.y-22*LEVEL_SCALE,15*LEVEL_SCALE);
  ctx.restore();
 }
 const p=run.player;
 if(mode==='escape'){
  const phase=escapeTime/2;
  Winter.mac(ctx,13+Math.floor(escapeTime*11)%4,depot.x+(-146+phase*153)*LEVEL_SCALE,depot.y+34*LEVEL_SCALE,62*LEVEL_SCALE);
  sprite('rudolph',depot.x-98*LEVEL_SCALE+phase*150*LEVEL_SCALE,depot.y-4*LEVEL_SCALE-Math.abs(Math.sin(escapeTime*12))*8*LEVEL_SCALE,100,67);
 }
 for(const g of visibleGuards)if(g.maul!=null){
   const age=run.time-g.maul,u=LEVEL_SCALE;

   Aftermath.spray(ctx,g.x,g.y-24*u,g.side,age,1.15*u);
   Aftermath.spray(ctx,g.x,g.y-19*u,-g.side,age-.16,.74*u);
   if(age<.72){
     const p=reducedMotion.matches?0:Math.sin(age*4.36);
     Winter.mac(ctx,p>.4?17+Math.floor(age*10)%2:8,g.x+g.side*(p*32-21)*u,g.y-(4+p*10)*u,49*u,g.side<0);
   }
 }
 if(!run.delivered&&!(run.pup.target?.maul!=null&&run.time-run.pup.target.maul<.72))drawCompanion();
 if(run.wagon)sprite('wagon',run.wagon.x,run.wagon.y,186,91);
 if(p.hidden&&!p.chest)label('COVER',p.x,p.y-95*LEVEL_SCALE);
 if(run.rescue&&mode!=='escape'){
  const r=run.rescue;
  const hop=r.moving&&!reducedMotion.matches?Math.abs(Math.sin(run.time*11))*5:0;
  sprite('rudolph',r.x,r.y-hop*LEVEL_SCALE,86,68,Math.cos(r.angle)<0);
 }
 if(run.trucks)run.trucks.forEach((v,k)=>{if(p.y>=v.y&&!(run.pup.duck>run.time))drawTransport(v.x,v.y,k===1);});
    for(const c of trunks)drawTrunk(c,false);
 if(p.chest){
  ctx.save();const t=reducedMotion.matches?1:Math.min(1,(run.time-p.enterAt)*4);
  ctx.translate((p.chest.x-p.x)*t,(p.chest.y-p.y+38*LEVEL_SCALE)*t);
  ctx.globalAlpha=1-t;
 }
 const stunned=p.stunnedUntil>run.time;
 if(stunned||p.shield<=run.time||reducedMotion.matches||Math.floor(run.time*12)%2===0){
  Winter.contact(ctx,p.x,p.y+10*LEVEL_SCALE,23*LEVEL_SCALE,8*LEVEL_SCALE,.62);
  const flip=p.dirX<0;
  if(stunned){
   if(!sprite('painted-shock',p.x,p.y-18*LEVEL_SCALE,59,68,flip))sprite('elf',p.x,p.y-14*LEVEL_SCALE,68,45,flip);
  }else if(!paintedGait('painted-trent-stride',p,p.y+10*LEVEL_SCALE,59,flip,false,48)){
   sprite('elf',p.x,p.y-14*LEVEL_SCALE,68,45,flip);
  }
  if(reducedMotion.matches&&p.shield>run.time){
   ctx.strokeStyle='#ffce8b';ctx.lineWidth=2*LEVEL_SCALE;ctx.beginPath();ctx.ellipse(p.x,p.y+10*LEVEL_SCALE,20*LEVEL_SCALE,9*LEVEL_SCALE,0,0,7);ctx.stroke();
  }
 }
 if(run.delivered)drawCompanion();
 if(p.chest){ctx.restore();drawTrunk(p.chest,true);label('HIDDEN',p.chest.x,p.chest.y-55*LEVEL_SCALE);}
 if(run.trucks)run.trucks.forEach((v,k)=>{if(p.y<v.y||run.pup.duck>run.time)drawTransport(v.x,v.y,k===1);});
 for(const [x0,y0,r] of snow){
  if(reducedMotion.matches&&r>1)continue;
  const x=(x0+run.time*r*15)%world.w,y=(y0+run.time*r*24)%world.h;
  ctx.fillStyle='rgba(235,246,255,'+(.14+r*.13)+')';ctx.beginPath();ctx.arc(x,y,r*.65,0,7);ctx.fill();
 }
 ctx.save();ctx.translate(camera.x,camera.y);
 Winter.weather(ctx,camera.w,camera.h,run.time);ctx.restore();
 if(!p.chest&&p.snow>.2){
  ctx.fillStyle='#ecf7ff';ctx.beginPath();ctx.ellipse(p.x,p.y-66,11*p.snow,3*p.snow,0,0,7);ctx.fill();
 }
 if(!p.chest)Front.coat(ctx,p.x,p.y+10*LEVEL_SCALE,57*LEVEL_SCALE,run.time,4,p.dirX<0?-1:1,p.moving);
 if(mode==='play')Front.radio(4,run.time);
 if(run.rescue){
   // Relay the alarm from the cage to the gate, one rack at a time.
   const age=run.time-run.rescue.freed;
   for(const rack of shelves){
     const x=rack.x+rack.w*.5,y=rack.y;
     if(x<camera.x-120||x>camera.x+vw+120||y<camera.y-120||y>camera.y+vh+120)continue;
     const delay=distance({x,y},run.mail[0])/(470*LEVEL_SCALE);
     if(age<delay)continue;
     const intensity=reducedMotion.matches?.5:.38+.28*Math.cos((age-delay)*5);
     Front.light(ctx,x,y,78*LEVEL_SCALE,intensity,'255,33,10');
     ctx.fillStyle='#ffac75';ctx.beginPath();ctx.arc(x,y,3*LEVEL_SCALE,0,7);ctx.fill();
   }
   ctx.save();ctx.translate(camera.x,camera.y);
   ctx.fillStyle='#120d2475';ctx.fillRect(0,0,camera.w,camera.h);
   Front.light(ctx,camera.w*(reducedMotion.matches?.5:.5+.48*Math.sin(run.time*4)),camera.h*.25,camera.w*.74,.66,'255,28,12');
   ctx.restore();
 }
 if(run.flash>0){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='rgba(255,244,214,'+(run.flash*0.5)+')';
  ctx.fillRect(0,0,width,height);
 }
 if(!run.cutTime&&run.noticeUntil>run.time){
  const css=canvas.getBoundingClientRect();
  const headerBottom=document.querySelector('header').getBoundingClientRect().bottom-css.top;
  const dpr=width/Math.max(css.width,1);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.font='bold '+(15*dpr)+'px system-ui';
  ctx.textAlign='center';
  ctx.textBaseline='top';
  ctx.lineWidth=4*dpr;
  ctx.strokeStyle='#151c2c';
  ctx.fillStyle='#ffe8bf';
  const center=(width-menuWidth)/2;
  const maxW=Math.max(40,2*center-28*dpr);
  const words=run.notice.split(' ');
  const lines=[];
  let line='';
  for(const word of words){
   const next=line?line+' '+word:word;
   if(line&&ctx.measureText(next).width>maxW){lines.push(line);line=word;}
   else line=next;
  }
  if(line)lines.push(line);
  let textY=stable&&distance(p,run.mail[0])<180*LEVEL_SCALE?height*.565:headerBottom*dpr+8*dpr;
  for(const text of lines){
   ctx.strokeText(text,center,textY);
   ctx.fillText(text,center,textY);
   textY+=20*dpr;
  }
 }
}
let playHeight=1,thumbClearance=0,menuWidth=0;
function resize(){
 const b=canvas.getBoundingClientRect(),dpr=Math.min(window.Field?.density ?? Infinity, devicePixelRatio||1,2);
 canvas.width=Math.max(1,Math.round(b.width*dpr));canvas.height=Math.max(1,Math.round(b.height*dpr));
 const bar=document.querySelector('header');
 const barPx=bar?bar.getBoundingClientRect().height:0;
 const scale=canvas.height/Math.max(1,b.height);
 thumbClearance=(Math.max(document.getElementById('pad').getBoundingClientRect().right,
  b.right-document.getElementById('send-mac').getBoundingClientRect().left)+26)*scale;
 menuWidth=0;
 let chrome=0;
 try {
  const frame=window.frameElement;
  const menu=frame&&frame.ownerDocument.getElementById('mission-menu');
  if(menu&&!menu.hidden){
   const bounds=menu.getBoundingClientRect();
   chrome=bounds.height;
   menuWidth=Math.max(0,b.right-bounds.left)*scale;
  }
 } catch(error) {}
 playHeight=Math.max(1,canvas.height-Math.round((barPx+chrome)*scale));
}
window.addEventListener('resize',resize);
function frame(now){
 const dt=window.Field?.tick(now, mode==='play'||mode==='escape', mode==='paused',render) ? 0 : last?Math.min((now-last)/1000,.04):0;last=now;
 if(window.Field?.frozen){requestAnimationFrame(frame);return;}
 if(mode==='play'&&!window.TrentGameOrientation?.blocked()){
   update(dt);
 }
 if(mode==='escape'&&!window.TrentGameOrientation?.blocked()){
  const hoofBefore=Math.floor(escapeTime*6);
  const previousEscapeTime=escapeTime;
  escapeTime+=dt;
  if(window.TrentSfx&&previousEscapeTime<.38&&escapeTime>=.38)window.TrentSfx.play('rudolph-snort',.8);
  if(window.TrentSfx&&Math.floor(escapeTime*6)>hoofBefore)window.TrentSfx.play('snow-step');
  if(escapeTime>=2)finishDelivery();
 }
 exitNotice.hidden=mode!=='play'||now>=run.exitNoticeUntil;
 render();
 document.body.classList.toggle('cutscene',mode==='play'&&run.cutTime>0&&!!rescueShot?.naturalWidth);
 if(mode==='play'&&run.cutTime>0 && rescueShot?.naturalWidth){
   const {width,height}=canvas;
   const age=1.85-run.cutTime,k=Math.min(width/rescueShot.naturalWidth,height/rescueShot.naturalHeight)*(1+age*.024);
   const w=rescueShot.naturalWidth*k,h=rescueShot.naturalHeight*k;
   ctx.save();ctx.setTransform(1,0,0,1,0,0);
   ctx.globalAlpha=Math.min(1,age*8,run.cutTime*5);
   ctx.fillStyle='#06090c';ctx.fillRect(0,0,width,height);
   ctx.drawImage(rescueShot,(width-w)/2,0,w,h);
   Front.fragments(ctx,width*.5+w*.13,h*.68,width*.12,age-.88);
   ctx.fillStyle='#05070ac9';ctx.fillRect(0,height*.86,width,height*.14);
   ctx.fillStyle='#ffe9be';ctx.textAlign='center';ctx.font='bold '+height*.05+'px Georgia';
   ctx.textBaseline='middle';ctx.fillText('Hold still, boy.',width*.5,height*.93);
   ctx.restore();
 }
 requestAnimationFrame(frame);
}
reset();resize();requestAnimationFrame(frame);
