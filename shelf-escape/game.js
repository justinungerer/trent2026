'use strict';
const $=id=>document.getElementById(id);
const canvas=$('world'),g=canvas.getContext('2d'),H=540;
const DESIGN_VIEW_WIDTH=960;
let W=DESIGN_VIEW_WIDTH;
function cameraTarget(){
 return clamp(player.x-W*.32,-W*.24,worldEnd-W);
}
const params=new URLSearchParams(location.search);
const cell=params.get('stage')==='out-of-the-cell';
const dispatch=params.get('stage')==='the-last-dispatch';
const alternate=cell||dispatch;
const routeEnd=cell?6340:dispatch?8030:14100;
const worldEnd=alternate?routeEnd+250:14300;
const dispatchDropX=7590;
const exitX=cell?185:dispatch?dispatchDropX-3*DESIGN_VIEW_WIDTH:routeEnd;
const secretPackageX=2450;
const exitKeyX=dispatch?7290:routeEnd-195;
const dispatchBellX=1880;
const lowShotY=420,highShotY=334;
const playerSpeed=285;
const hitInvincibility=3,hitPoseTime=.35;
const chargerSpeed=140,chargerSight=480,chargerReach=32;
const dispatchBays=[
 {pages:[600,1430],diverterX:1650,ledgerX:1040,latchX:2250},
 {pages:[2800,3290],diverterX:3720,ledgerX:2990,latchX:4550},
 {pages:[5100,5630],diverterX:5980,ledgerX:5330,latchX:6880}
];
const dispatchRadioX=7440;
const dispatchAerials=[7700,6600];
const depotAerials=[9700];
let packageFound=false,packageHintRevealed=false,dispatchDelivered=false,exitKeyFound=false;
const maxAmmo=25;
const startingAmmo=params.get('weapon')==='locked'?0:params.get('charges')==='2'?6:12;
const damage=params.get('ribbon')==='plain'?1:2;
const reload=params.get('reload')==='slow'?.57:.27;
const art=Object.fromEntries(['elf-idle','elf-walk','elf-fire','elf-hurt','elf-die','guard-idle','guard-walk','guard-attack','guard-hurt'].map(name=>{const img=new Image();img.src='./art/animated/'+name+'.png';return [name,img]}));
const props=Object.fromEntries(['alarm-bell','depot-key','ammo-box','wood-crate','order-page','rail-switch','cipher-book','generator','signal-fuse','gift-parcel','radio-aerial','field-radio','padlock','mail-hatch','depot-wall','guard-types','painted-runner-atlas','buddy-painted-atlas','alternate-objectives','buddy-duck-atlas','sorting-shutters','painted-shelf-reactions','depot-window','depot-winch','depot-pipes','sorting-rack','sorting-conveyor','allied-drop-box','dispatch-exit-door','dispatch-exit-sign','captured-sentry'].map(name=>{const img=new Image();img.src='./art/props/'+name+'.webp';return [name,img]}));
const heart=new Image();
heart.src='../chapter-2/art/painted-heart.webp';
const steam=new Image();
steam.src='../switch-tower/art/painted-engine-steam.webp';
const stageScenery=new Image();
stageScenery.src=cell?'./art/intake-rooms.webp':dispatch?'./art/sorting-annex-aligned.webp':'./art/freight-depot-continuous.webp';
const rifleRate=1.25;
const firingRate=rifleRate*(dispatch?2:1);
const rifleFirstAimScale=.5625,rifleWindupScale=.75,rifleIntervalScale=2;
const alertedFire=3.5/1.3/firingRate*rifleIntervalScale,calmFire=5/1.3/firingRate*rifleIntervalScale;
const hurdles=(cell?[1350,3280,4880]:dispatch?[890,1940,2860,3500,4780,5850,7090]:[1180,3920,5880,8360]).map(x=>({x,half:24,clear:52}));
const bellY=188;
const guardSpriteHeight=154;
const wrapDuration=.7;
const ammoDropTime=.28;
const keys=new Set(),sticks={move:{id:null,x:0,y:0}};
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const snow=Array.from({length:80},(_,i)=>({x:(i*197.37)%W,y:(i*113.91)%H,size:0.6+i%3*.45,speed:14+i%4*11,depth:i%2?.28:.65}));
const endWall=worldEnd-36, crates=alternate?[405,890,1510,2150,2670,3050,3850,4450,5050,5750,6150].filter(x=>x<routeEnd&&(!cell||x!==2150&&Math.abs(x-secretPackageX)>75)):[420,1000,1600,2300,3000,3500,4200,5000,5750,6300,7000,7800,8500,9200,9800,10400,11200,12200,13200,13800];
const lowCover=[...crates.map(x=>({x,half:35})),...hurdles];
/* Spaced ammo boxes, then half of them. Keep a box ahead of each hurdle when it fits. */
const supplies=(()=>{
 const spaced=Array.from({length:Math.floor((routeEnd-450)/500)+1},(_,index)=>{
  let x=300+index*500;
  while(crates.some(box=>Math.abs(box-x)<72)||hurdles.some(box=>Math.abs(box.x-x)<72))x+=84;
  return x;
 }).filter(x=>x<routeEnd-60)
  .filter((_,index,original)=>index%3===0&&index/3<Math.round(original.length/3));
 const keep=Math.round(spaced.length/2);
 if(keep<=0)return [];
 if(keep>=spaced.length)return spaced;
 const anchors=[];
 for(const hurdle of hurdles){
  let prior;
  for(const x of spaced)if(x<hurdle.x&&hurdle.x-x<=1000)prior=x;
  if(prior!==undefined&&!anchors.includes(prior))anchors.push(prior);
 }
 const chosen=[];
 if(spaced.length)chosen.push(spaced[0]);
 if(keep>1&&spaced.length>1)chosen.push(spaced[spaced.length-1]);
 for(const x of anchors)if(!chosen.includes(x))chosen.push(x);
 while(chosen.length<keep){
  let best,bestDist=-1;
  for(const x of spaced){
   if(chosen.includes(x))continue;
   const dist=Math.min(...chosen.map(c=>Math.abs(c-x)));
   if(dist>bestDist){bestDist=dist;best=x;}
  }
  if(best===undefined)break;
  chosen.push(best);
 }
 const pinned=new Set([spaced[0],keep>1?spaced[spaced.length-1]:spaced[0]]);
 while(chosen.length>keep){
  let dropAt=chosen.findIndex(x=>!pinned.has(x)&&!anchors.includes(x));
  if(dropAt<0)dropAt=chosen.findIndex(x=>!pinned.has(x));
  if(dropAt<0)break;
  chosen.splice(dropAt,1);
 }
 chosen.sort((a,b)=>a-b);
 return chosen;
})();
const guardDropAmmo=2;
const lifePickups=[1810,4680,7420,11920].filter(x=>x<routeEnd).map(x=>({x,found:false}));
let state='intro',player,guards,shots,guardShots,particles,wraps,ammoDrops,relays,documents,gates,locks,terminal,elapsed,camera,ammo,shotsUsed,nextShot,transmit,finished,session,collectedSupplies=new Set(),alarmNotice,fireQueued=false,spaceWasDown=false,jumpQueued=false,pendingFire=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const addAmmo=amount=>{ammo=Math.min(maxAmmo,ammo+amount);};
const origin=params.get('parentOrigin');
if(parent!==window&&origin){try{const u=new URL(origin);if(u.origin===origin&&(u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))){
 window.addEventListener('message',e=>{if(e.source===parent&&e.origin===origin&&e.data?.type==='trent:init'&&e.data.version===1&&typeof e.data.runId==='string')session={origin,runId:e.data.runId}});
 parent.postMessage({type:'trent:ready',version:1,mission:'shelf-escape'},origin);
}}catch{}}
function clearInput(){
 keys.clear();fireQueued=false;spaceWasDown=false;jumpQueued=false;pendingFire=null;
 Object.assign(sticks.move,{id:null,x:0,y:0});$('move').querySelector('span').style.transform='';
}
const movePad=$('move'),moveStick=sticks.move;
function movePointer(e){
 if(moveStick.id!==e.pointerId)return;
 const r=movePad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 const scale=Math.max(r.width*.36,Math.hypot(x,y));
 moveStick.x=x/scale;moveStick.y=y/scale;
 const travel=r.width*.28;
 movePad.querySelector('span').style.transform=`translate(${moveStick.x*travel}px,${moveStick.y*travel}px)`;
}
movePad.addEventListener('pointerdown',e=>{
 if(state!=='playing'||moveStick.id!==null)return;
 moveStick.id=e.pointerId;movePad.setPointerCapture(e.pointerId);movePointer(e);
});
movePad.addEventListener('pointermove',movePointer);
for(const type of ['pointerup','pointercancel','lostpointercapture'])movePad.addEventListener(type,e=>{
 if(moveStick.id!==e.pointerId)return;
 Object.assign(moveStick,{id:null,x:0,y:0});movePad.querySelector('span').style.transform='';
});
function queueFire(){if(state==='playing'&&ammo>0&&elapsed>=nextShot)fireQueued=true;}
$('fire').addEventListener('pointerdown',e=>{
 if(state!=='playing'||pendingFire!==null||ammo<=0||elapsed<nextShot)return;
 pendingFire=e.pointerId;$('fire').setPointerCapture(e.pointerId);
});
$('fire').addEventListener('pointerup',e=>{
 if(pendingFire!==e.pointerId)return;
 pendingFire=null;queueFire();
});
for(const type of ['pointercancel','lostpointercapture'])$('fire').addEventListener(type,e=>{
 if(pendingFire===e.pointerId)pendingFire=null;
});
$('fire').addEventListener('click',e=>{if(e.detail===0)queueFire();});
function queueJump(){if(state==='playing'&&player.y<=0)jumpQueued=true;}
$('jump').addEventListener('pointerdown',queueJump);
$('jump').addEventListener('click',e=>{if(e.detail===0)queueJump();});
function clearRiflePosition(x){
 const clear=position=>!lowCover.some(box=>Math.abs(position-box.x)<box.half+24);
 if(clear(x))return x;
 for(let offset=8;offset<=128;offset+=8){
  if(x-offset>=35&&clear(x-offset))return x-offset;
  if(x+offset<=worldEnd-30&&clear(x+offset))return x+offset;
 }
 return x;
}
function reset(){
 shelfPost=0;drops=[];
 exitKeyFound=false;
 packageHintRevealed=false;
 dispatchDelivered=false;
 player={x:100,y:0,vy:0,hp:3,shield:0,face:1,fire:0,dying:0,moving:false,duckPose:0};
 const baseline=cell?3:dispatch?4:16;
 guards=Array.from({length:Math.ceil(baseline*1.5)},(_,index)=>{
  const laneX=450+index*(routeEnd-1050)/(Math.ceil(baseline*1.5)-1);
  const x=index%2?laneX:clearRiflePosition(laneX);
  return {x,home:x,hp:index%2?1:2,kind:index%2?'charger':'rifleman',dir:index%2?1:-1,stun:0,attack:0,cooldown:(1.8+index%3*.4)*(index%2?1:rifleFirstAimScale/firingRate)};
 });
 shots=[];guardShots=[];particles=[];wraps=[];ammoDrops=[];
 documents=[{x:1600,name:'transport orders',found:false,pages:[{x:1350,found:false},{x:2250,found:false}]},{x:4300,name:'switchyard key',found:false,routes:[3150,4850],route:0},{x:7000,name:'radio cipher',found:false,power:[7700,6600],step:0}];
 relays=[950,3500,6200].map(x=>({x,progress:0,done:false}));gates=[2600,5400,8100];locks=[10650,12650].map(x=>({x,done:false}));terminal={x:9000};elapsed=0;camera=cameraTarget();ammo=startingAmmo;shotsUsed=0;nextShot=0;transmit=0;finished=false;collectedSupplies=new Set();alarmNotice=0;for(const life of lifePickups)life.found=false;clearInput();
 if(alternate){
  packageFound=false;
  documents=[{found:true,pages:[]},{found:true,routes:[]},{found:true,power:[]}];
  relays=[];gates=[];locks=[];terminal={x:-1000};
 }
 if(dispatch){
  documents=dispatchBays.map(({pages,diverterX,ledgerX})=>({
   pages:pages.map(x=>({x,found:false})),diverterX,ledgerX,diverted:false,alarmCleared:false,stamped:false
  }));
  locks=dispatchBays.map(bay=>({x:bay.latchX,done:false}));
  terminal={x:dispatchRadioX};
 }
 updateHud();
}
function overlay(mode,title,brief,label){
 state=mode;clearInput();$('title').textContent=title;
 if(Array.isArray(brief))$('brief').innerHTML='<ul class="game-steps">'+brief.map(line=>'<li>'+line+'</li>').join('')+'</ul>';
 else $('brief').textContent=brief;
 $('equipment').textContent=`${startingAmmo} shots · ${reload===.27?'fast':'slow'} reload · ${damage===2?'enchanted':'plain'} ribbon`;
 $('action').textContent=label;$('sheet').hidden=false;
 const restart=$('restart-sequence');if(restart)restart.hidden=mode!=='paused'&&mode!=='lost';
 const gear=$('equipment');if(gear)gear.hidden=mode==='lost';
}
window.addEventListener('trent:retry-level',()=>{if(state==='paused'){reset();start();}});
function start(){if(state==='intro'||state==='lost'||state==='won')reset();state='playing';$('sheet').hidden=true;clearInput()}
$('action').onclick=()=>{if(state==='won'&&session){if(!finished){finished=true;parent.postMessage({type:'trent:complete',version:1,mission:'shelf-escape',runId:session.runId,seconds:Math.round(elapsed),chargesUsed:shotsUsed},session.origin)}}else start()};
function pause(){if(state==='playing')overlay('paused','HOLD POSITION','Buddy calls this a tactical pause. The depot can wait.','Resume mission')}
$('pause').onclick=pause;
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if([' ','arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(key)){if(state==='playing')e.preventDefault();keys.add(key)}if(key==='escape'&&!e.repeat){if(state==='paused')start();else pause()}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function burst(x,y,color,n=12){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=30+Math.random()*110;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.35+Math.random()*.35,color})}}
function lockReady(index){return dispatch?documents[index].stamped:transmit===4}
function exitTarget(title,hint){
 return exitKeyFound?{x:exitX,title,hint}:{x:exitKeyX,title:'Find the exit key',hint:'EXIT KEY'};
}
function dispatchTarget(){
 const bay=locks.findIndex(lock=>!lock.done);
 if(bay<0){
  if(transmit<dispatchAerials.length)return {
   x:dispatchAerials[transmit],title:'Connect the radio aerial',hint:`AERIAL ${transmit+1}/${dispatchAerials.length}`
  };
  if(transmit<4)return {x:terminal.x,title:'Radio the recovered camp route',hint:'FIELD RADIO'};
  if(!dispatchDelivered)return {x:dispatchDropX,title:'Leave the messages in the Allied drop box',hint:'DROP BOX'};
  return exitTarget('Return left to the lit exit','EXIT');
 }
 const doc=documents[bay];
 const page=doc.pages.find(item=>!item.found);
 if(page)return {x:page.x,title:'Collect the route papers',hint:'ROUTE PAPERS'};
 if(!doc.diverted)return {x:doc.diverterX,title:'Set the mail diverter',hint:'MAIL DIVERTER'};
 if(!doc.alarmCleared)return {x:dispatchBellX,title:'Return to the first alarm bell and jump to silence it',hint:'ALARM RELAY'};
 if(!doc.stamped)return {x:doc.ledgerX,title:'Return to the ledger to stamp the route papers',hint:'ROUTE LEDGER'};
 return {x:locks[bay].x-120,title:'Shoot the shutter latch',hint:'SHUTTER LATCH',action:'shoot'};
}
function missionTarget(){
 if(dispatch)return dispatchTarget();
 if(cell){
  if(!packageFound)return packageHintRevealed
   ?{x:secretPackageX,title:'Go back for the secret package',hint:'SECRET PACKAGE'}
   :{x:secretPackageX,title:'The secret package is hidden in the workshop',hideMarker:true};
  return exitKeyFound?exitTarget('Return to the exit at the start','EXIT')
   :{x:exitKeyX,title:'Find the exit key at the far end',hint:'EXIT KEY'};
 }
 const count=relays.filter(r=>r.done).length,doc=documents[count];
 if(count===0&&!doc.found){const page=doc.pages.find(p=>!p.found);return {x:page.x,title:'Collect the transport orders',hint:`ORDER PAGES ${doc.pages.filter(p=>p.found).length}/${doc.pages.length}`}}
 if(count===1&&doc.found&&doc.route<doc.routes.length)return {x:doc.routes[doc.route],title:'Set the rail switches',hint:`SWITCH ${doc.route+1}/${doc.routes.length}`};
 if(count===2&&doc.found&&doc.step<doc.power.length)return {x:doc.power[doc.step],title:doc.step?'Install the signal fuse':'Start the generator',hint:doc.step?'SIGNAL FUSE':'GENERATOR'};
 if(count<3)return doc.found?{x:relays[count].x,title:'Jump to the alarm relay',hint:'ALARM RELAY'}:{x:doc.x,title:`Find the ${doc.name}`,hint:doc.name.toUpperCase()};
 if(transmit<depotAerials.length)return {x:depotAerials[transmit],title:'Connect the radio aerial',hint:'AERIAL'};
 if(transmit<4)return {x:terminal.x,title:'Send the transport orders',hint:'RADIO'};
 const lock=locks.find(l=>!l.done);if(lock)return {x:lock.x-120,title:'Free the mail train',hint:`SHOOT LOCK ${locks.filter(l=>l.done).length+1}/${locks.length}`,action:'shoot'};
 return exitTarget('Reach the mail hatch','MAIL HATCH');
}
function setHudText(id,text){
 const element=$(id);
 if(element.textContent!==text)element.textContent=text;
}
function updateHud(){
 const count=relays.filter(r=>r.done).length,target=missionTarget();
 const progress=dispatch?(dispatchDelivered?(exitKeyFound?'Messages delivered · Exit unlocked':'Messages delivered · Find the exit key')
  :`Sorting bays ${locks.filter(lock=>lock.done).length} / ${dispatchBays.length} · Papers ${documents.reduce((total,doc)=>total+doc.pages.filter(page=>page.found).length,0)} / 6`)
  :cell?(exitKeyFound?'Exit unlocked':packageFound?'Secret package recovered':'Find the secret package')
  :alarmNotice>0?'ALARM · REINFORCEMENT INBOUND':count<3?`${['Freight yard','Switchyard','Signal yard'][count]} · ${count} / 3 relays`:transmit<depotAerials.length?'Find the radio aerial' :transmit<4?'Return to the radio':locks.some(l=>!l.done)?`${locks.filter(l=>l.done).length} / ${locks.length} locks`:exitKeyFound?'Exit is open':'Find the exit key';
 setHudText('objective',target.title);
 setHudText('progress',progress);
 setHudText('health','♥'.repeat(player.hp)+'♡'.repeat(3-player.hp));
 setHudText('ammo',ammo+' SHOTS');
 const hint=$('hint');
 if(hint.hidden!==Boolean(target.hideMarker))hint.hidden=Boolean(target.hideMarker);
 if(!hint.hidden){
  const arrow=target.x<player.x?'‹':'›';
  if(hint.textContent!==`${arrow} ${target.hint} ${arrow}`){
   hint.innerHTML=`${arrow} ${target.hint} <span>${arrow}</span>`;
  }
 }
}
function tryEscape(title,copy){
 if(!exitKeyFound&&Math.abs(player.x-exitKeyX)<32){
  exitKeyFound=true;
  if(window.TrentSfx)window.TrentSfx.play('foley-metal-a');
  interact(exitKeyX,376,'#f9d487',18);
 }
 const reachedExit=alternate?Math.abs(player.x-exitX)<32:player.x>=exitX-4;
 if(!exitKeyFound||!reachedExit)return false;
 if(window.TrentSfx)window.TrentSfx.play('foley-metal-b');
 overlay('won',title,copy,session?'Continue the story':'Play again');
 return true;
}
function updateDispatch(){
 const bay=locks.findIndex(lock=>!lock.done);
 if(bay>=0){
  const doc=documents[bay];
  for(const page of doc.pages){
   if(page.found||Math.abs(player.x-page.x)>=35)continue;
   page.found=true;
   if(window.TrentSfx)window.TrentSfx.play('paper');
   interact(page.x,360,'#f9d487',16);
  }
  if(!doc.pages.every(page=>page.found))return false;
  if(!doc.diverted&&Math.abs(player.x-doc.diverterX)<30){
   doc.diverted=true;
   interact(doc.diverterX,350,'#8feafa',12);
  }
  if(doc.diverted&&!doc.alarmCleared&&Math.abs(player.x-dispatchBellX)<34&&player.y>=108){
   doc.alarmCleared=true;
   doc.bellTouchedAt=elapsed;
   if(window.TrentSfx)window.TrentSfx.play('bell');
   interact(dispatchBellX,bellY,'#8feafa',24);
  }
  if(doc.alarmCleared&&!doc.stamped&&Math.abs(player.x-doc.ledgerX)<30){
   doc.stamped=true;
   interact(doc.ledgerX,356,'#f9d487',18);
  }
  return false;
 }
 if(transmit<dispatchAerials.length){
  const x=dispatchAerials[transmit];
  if(Math.abs(player.x-x)<30){
   transmit++;
   interact(x,324,'#8feafa',18);
  }
  return false;
 }
 if(transmit<4&&Math.abs(player.x-terminal.x)<28){
  transmit=4;
  if(window.TrentSfx)window.TrentSfx.play('depot-radio');
  interact(terminal.x,350,'#8feafa',20);
 }
 if(transmit<4)return false;
 if(!dispatchDelivered){
  if(Math.abs(player.x-dispatchDropX)<32){
   dispatchDelivered=true;
   if(window.TrentSfx)window.TrentSfx.play('paper');
   interact(dispatchDropX,374,'#f9d487',18);
  }
  return false;
 }
 return tryEscape('DISPATCH DELIVERED','Buddy got the messages to the Allies and escaped through the passage.');
}
const toyEngine=new Image();
toyEngine.src='../switch-tower/art/painted-train-atlas.webp';
let shelfPost=0, drops=[];
function toyX(x){return x+Math.sin(elapsed*1.9)*135}
function toyAction(dt){
 for(let i=0;i<hurdles.length;i++){
  const x=hurdles[i].x;
  const foot=x-98;
  if(Math.abs(player.x-foot)<24 && player.y<=1 && player.vy<=0 && jumpQueued){
   player.vy=965;player.y=2;player.spin=elapsed+.76;
   window.TrentSfx?.play('bell',.48);
  }
  if(!drops[i] && Math.abs(player.x-x)<260)drops[i]={at:elapsed,x:x+85};
  const drop=drops[i];
  if(!drop)continue;
  const age=elapsed-drop.at;
  if(age>1.52&&!drop.done){
   drop.done=true;
   burst(drop.x,421,'#ebbe78',12);
   window.TrentSfx?.play('foley-metal-a');
   if(Math.abs(player.x-drop.x)<41&&player.y<74){
    player.spin=elapsed+.4;window.Field?.note('Buried in ribbons!',650);
   }
  }
  if(i%2 && Math.abs(player.x-toyX(x+320))<47&&player.y<48&&!drop.claimed){
   drop.claimed=true;ammo+=2;window.TrentSfx?.play('bell');window.Field?.note('Toy train • +2 rounds');
  }
 }
 if(player.x>routeEnd*.51&&!shelfPost&&player.y===0){
  shelfPost=player.x;window.Field?.checkpoint('Depot checkpoint');
 }
}
function drawToys(){
 for(let i=0;i<hurdles.length;i++){
  const x=hurdles[i].x;
  if(x<camera-530||x>camera+W+128)continue;
  const foot=x-98;
  g.save();g.strokeStyle='#ffd57c';g.lineWidth=4;
  g.beginPath();for(let j=0;j<=8;j++)g.lineTo(foot+(j%2?13:-13),444-j*3);g.stroke();
  g.fillStyle='#b13b29';g.fillRect(foot-23,415,46,8);
  if(Math.abs(player.x-foot)<62)drawLocationSign(foot,360,'JUMP');
  const d=drops[i],t=d?elapsed-d.at:0;
  if(t<1.55){
   const shake=reduceMotion.matches?0:Math.sin(t*40)*t*5;
   const fall=Math.max(0,t-.82)**2*550;
   g.translate(x+85+shake,127+fall);
   g.rotate(t*.26+fall*.004);
   painted('sorting-rack',0,0,152,89);
   painted('gift-parcel',12,-58+fall*.33,55,46);
  }
  g.restore();
  if(i%2&&toyEngine.naturalWidth){
   const n=Math.floor(elapsed*7)%4,w=toyEngine.naturalWidth/2,h=toyEngine.naturalHeight/2;
   g.save();g.translate(toyX(x+320),446);g.scale(Math.cos(elapsed*1.9)<0?-1:1,1);
   g.drawImage(toyEngine,n%2*w,Math.floor(n/2)*h,w,h,-56,-70,112,70);g.restore();
  }
 }
}
function update(dt){
 elapsed+=dt;alarmNotice=Math.max(0,alarmNotice-dt);player.shield=Math.max(0,player.shield-dt);player.fire=Math.max(0,player.fire-dt);
 if(player.dying){
  player.dying+=dt;
  if(player.dying>.8&&shelfPost>0){
   Object.assign(player,{x:shelfPost,y:0,hp:3,dying:0,shield:3,vy:0});camera=cameraTarget();guardShots=[];
   shelfPost=-1;window.Field?.note('Buddy is back • One more chance');return;
  }
  if(player.dying>.8){
   updateHud();
   overlay('lost','Game over',window.TrentGameOver('shelf',cell?0:dispatch?2:1),'Restart level');
  }
  return;
 }
 const stickDown=sticks.move.y>.5&&Math.abs(sticks.move.x)<.35;
 const axis=(stickDown?0:sticks.move.x)+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
 player.moving=Math.abs(axis)>.1;
 if(Math.abs(axis)>.1){const before=player.x;let next=clamp(player.x+clamp(axis,-1,1)*playerSpeed*dt,35,endWall-16);for(let i=0;i<gates.length;i++)if(!relays[i].done&&before<gates[i]&&next>=gates[i]-20)next=gates[i]-20;for(let i=0;i<locks.length;i++){const barrier=locks[i].x+270;if(!locks[i].done&&before<barrier&&next>=barrier-20)next=barrier-20}for(const box of hurdles){const left=box.x-box.half-16,right=box.x+box.half+16;if(player.y<box.clear&&next>left&&next<right)next=before<box.x?Math.min(next,left):Math.max(next,right)}player.x=next;player.face=Math.sign(axis)}
 toyAction(dt);
 const airborne=player.y>0;
 const up=jumpQueued||keys.has('w')||keys.has('arrowup');jumpQueued=false;if(player.y<=0){if(up)player.vy=760}else player.vy-=2300*dt;player.y+=player.vy*dt;if(player.y<=0){
  if(airborne&&player.vy<-140){
   if(window.TrentSfx)window.TrentSfx.play('corridor-step');
   player.landedAt=elapsed;
   burst(player.x,443,'#b8a797',5);
  }
  player.y=0;player.vy=0;
 }
 for(const box of hurdles){const reach=box.half+16;if(player.y<box.clear&&Math.abs(player.x-box.x)<reach)player.x=player.x<box.x?box.x-reach:box.x+reach}
 const down=stickDown||keys.has('s')||keys.has('arrowdown');
 player.ducking=down&&player.y<=0;
 player.duckPose=clamp(player.duckPose+dt*(player.ducking?1:-1),0,.18);
 player.hidden=player.ducking&&!player.moving&&!keys.has(' ')&&pendingFire===null&&!fireQueued
  &&crates.some(x=>Math.abs(player.x-x)<35);
 const count=relays.filter(r=>r.done).length;
 if(dispatch){
  if(updateDispatch())return;
 }else if(cell){
  if(!packageFound&&player.x>=exitKeyX-32)packageHintRevealed=true;
  if(!packageFound&&Math.abs(player.x-secretPackageX)<36&&player.y>48){
   packageFound=true;transmit=4;burst(secretPackageX,350,'#f9d487',18);
  }
  if(packageFound&&tryEscape('WORKSHOP ESCAPED','Buddy made it back to the exit with the secret package.'))return;
 }else if(count<3){const doc=documents[count],r=relays[count];
  if(count===0){for(const p of doc.pages)if(!p.found&&Math.abs(player.x-p.x)<35){p.found=true;interact(p.x,360,'#f9d487',16)}if(!doc.found&&doc.pages.every(p=>p.found)){doc.found=true;raiseAlarm(0,1190)}}
  else if(!doc.found&&Math.abs(player.x-doc.x)<35){doc.found=true;interact(doc.x,360,'#f9d487',25);raiseAlarm(count,count===1?3800:6700)}
  else if(count===1&&doc.found&&doc.route<doc.routes.length&&Math.abs(player.x-doc.routes[doc.route])<30){interact(player.x,350,'#8feafa',12);doc.route++}
  else if(count===2&&doc.found&&doc.step<doc.power.length&&Math.abs(player.x-doc.power[doc.step])<30){interact(player.x,350,'#8feafa',12);doc.step++}
  const ready=doc.found&&(count!==1||doc.route===doc.routes.length)&&(count!==2||doc.step===doc.power.length);
  if(ready&&!r.done&&Math.abs(player.x-r.x)<34&&player.y>=108){r.done=true;r.openedAt=elapsed;r.progress=1.2;if(window.TrentSfx){window.TrentSfx.play('bell');window.TrentSfx.play('depot-shutter');}interact(r.x,bellY,'#8feafa',24)}}
 if(!alternate&&count===3&&transmit<depotAerials.length&&Math.abs(player.x-depotAerials[transmit])<28){interact(player.x,350,'#8feafa',12);transmit++}
 if(!alternate&&count===3&&transmit===depotAerials.length&&Math.abs(player.x-terminal.x)<28){transmit=4;if(window.TrentSfx)window.TrentSfx.play('depot-radio');interact(player.x,350,'#8feafa',20)}
 if(!alternate&&count===3&&transmit===4&&locks.every(l=>l.done)
  &&tryEscape('MESSAGE RECEIVED','Buddy slips out with Santa’s orders and a stolen stapler. Command calls that a successful extraction.'))return;
 supplies.forEach((x,index)=>{
  if(collectedSupplies.has(index)||Math.abs(player.x-x)>=36)return;
  collectedSupplies.add(index);
  if(window.TrentSfx)window.TrentSfx.play('foley-metal-a');
  addAmmo(2);
  if(player.hp<3)player.hp++;
  interact(x,390,'#c7e9ae',8);
 });
 for(const life of lifePickups)if(!life.found&&Math.abs(player.x-life.x)<36&&player.y<55){
  life.found=true;
  if(player.hp<3)player.hp++;
  else addAmmo(2);
  interact(life.x,418,'#ffc7b2',14);
 }
 const spaceDown=keys.has(' '),wantsShot=fireQueued||(spaceDown&&!spaceWasDown);spaceWasDown=spaceDown;fireQueued=false;
 if(wantsShot&&elapsed>=nextShot&&ammo>0){
  const y=394-player.y;
  shots.push({x:player.x+player.face*24,y,vx:player.face*560});
  if(window.TrentSfx)window.TrentSfx.play('whiz');
  ammo--;shotsUsed++;nextShot=elapsed+reload;player.fire=.35;
  burst(player.x+player.face*25,y,'#ffd895',5);
 }
 for(const shot of shots){
  shot.x+=shot.vx*dt;
  for(const guard of guards)if(guard.hp>0&&Math.abs(shot.x-guard.x)<23&&shot.y>340&&shot.y<450){guard.hp-=damage;guard.stun=.35;guard.attack=0;guard.windup=0;shot.y=-100;if(guard.hp<=0){wraps.push({guard,x:guard.x,age:0,facing:guardFacing(guard)});ammoDrops.push({x:guard.x,age:0,rounds:guardDropAmmo});}burst(guard.x,380,guard.hp<=0?'#f8cb7b':'#9aeaf0',guard.hp<=0?24:7);break}
  const lock=locks.find((lock,index)=>lockReady(index)&&!lock.done&&Math.abs(shot.x-lock.x)<23&&shot.y>365&&shot.y<425);if(lock){lock.done=true;lock.openedAt=elapsed;if(window.TrentSfx)window.TrentSfx.play('depot-shutter');shot.y=-100;interact(lock.x,394,'#ffd895',20)}
 }
 shots=shots.filter(s=>s.y>0&&s.y<H&&s.x>0&&s.x<worldEnd);
 for(const guard of guards){
  if(guard.hp<=0)continue;guard.stun=Math.max(0,guard.stun-dt);guard.attack=Math.max(0,(guard.attack||0)-dt);
  guard.cooldown=Math.max(0,(guard.cooldown||0)-dt);
  if(guard.kind==='charger'){
   const distance=player.x-guard.x,reach=Math.abs(distance);
   if(!player.hidden&&reach<chargerSight)guard.chasing=true;
   if(guard.chasing){
    guard.commit=(guard.commit||0)-dt;
    if(guard.commit<=0){
     if(player.hidden||reach>=chargerSight){
      guard.chasing=false;
      guard.straight=false;
     }else{
      // Far off, close the gap. Up close, alternate a charge with a run past Buddy.
      guard.commit=.7;
      guard.straight=reach>150?true:!guard.straight;
      guard.runTo=guard.straight?player.x:player.x+(Math.sign(distance)||guard.dir)*130;
     }
    }
   }
   if(guard.chasing){
    const gap=(guard.runTo??player.x)-guard.x;
    guard.dir=Math.sign(gap)||guard.dir;
    const travel=guard.straight?Math.max(0,reach-chargerReach):Math.abs(gap);
    guard.moving=travel>.01;
    if(guard.moving)guard.x+=guard.dir*Math.min(travel,chargerSpeed*dt);
    if(reach<50&&guard.cooldown<=0){
     guard.attack=.48;guard.cooldown=1.4;
     if(player.y<10)hurtBuddy();
    }
   }else{
    const patrolStart=Math.max(35,guard.home-90),patrolEnd=Math.min(worldEnd-30,guard.home+90);
    if(guard.x<=patrolStart)guard.dir=1;
    else if(guard.x>=patrolEnd)guard.dir=-1;
    guard.moving=!guard.stun;
    if(guard.moving)guard.x=clamp(guard.x+guard.dir*chargerSpeed*dt,patrolStart,patrolEnd);
   }
   continue;
  }
  guard.moving=false;
  const distance=Math.abs(player.x-guard.x),sector=guard.home<2600?0:guard.home<5400?1:guard.home<8100?2:3;
  const alerted=alternate||sector===3||!relays[sector].done;
  const inRange=distance<(alerted?440:275);
  const aimTime=(alerted?.8:1.2)*rifleWindupScale/rifleRate;
  if(guard.windup>0){
   guard.windup=Math.max(0,guard.windup-dt);
   if(guard.windup===0&&!player.hidden){
    fireGuardShot(guard);
    // Reload only after firing. The next windup accounts for the rest of the shot interval.
    guard.cooldown=Math.max(0,(alerted?alertedFire:calmFire)*2/3-aimTime);
   }
  }
  if(!guard.stun&&!guard.windup&&guard.cooldown<=0&&!player.hidden&&inRange)guard.windup=guard.hasFired?aimTime:aimTime*rifleFirstAimScale/rifleWindupScale;
 }
 if(player.y<65&&player.shield<=0&&guards.some(guard=>guard.hp>0&&Math.abs(guard.x-player.x)<22)){
  hurtBuddy();
  if(player.dying)return;
 }
 ammoDrops=ammoDrops.filter(drop=>{
  drop.age+=dt;
  if(drop.picked||drop.age<ammoDropTime||player.y>36||Math.abs(player.x-drop.x)>=28){
   return !drop.picked;
  }
  drop.picked=true;
  addAmmo(drop.rounds||guardDropAmmo);
  burst(drop.x,418,'#c7e9ae',8);
  return false;
 });
 updateGuardShots(dt);
 for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);
 camera+=(cameraTarget()-camera)*Math.min(1,dt*4);
 updateDefeatedGuards(dt);
 updateHud();
}
function fireGuardShot(guard){
 guard.hasFired=true;
 if(window.TrentSfx)window.TrentSfx.play('rifle');
 guard.attack=.48;
 const facing=guardFacing(guard),y=guard.shotInCycle?highShotY:lowShotY;
 guard.shotFacing=facing;
 guard.shotHeight=y;
 guard.shotInCycle=((guard.shotInCycle||0)+1)%3;
 guardShots.push({x:guard.x,y,vx:facing*340});
 burst(guard.x,y,'#ffd895',4);
}
function updateGuardShots(dt){
 const top=(player.ducking?406:330)-player.y,bottom=430-player.y;
 for(const bullet of guardShots){
  const old=bullet.x;
  bullet.x+=bullet.vx*dt;
  const start=Math.min(old,bullet.x),end=Math.max(old,bullet.x);
  const buddyHit=player.shield<=0&&bullet.y>=top&&bullet.y<bottom&&player.x>=start&&player.x<=end;
  let impactX;
  let nearest=buddyHit?Math.abs(player.x-old):Infinity;
  const checkCover=(left,right)=>{
   if(end<left||start>right)return;
   const x=clamp(old,left,right),distance=Math.abs(x-old);
   if(distance>nearest)return;
   impactX=x;
   nearest=distance;
  };
  if(bullet.y===lowShotY){
   for(const box of lowCover)checkCover(box.x-box.half,box.x+box.half);
  }
  for(const [index,x] of gates.entries()){
   if(!relays[index].done)checkCover(x-7,x+7);
  }
  for(const lock of locks){
   if(!lock.done)checkCover(lock.x+263,lock.x+277);
  }
  if(impactX!==undefined){
   bullet.dead=true;
   burst(impactX,bullet.y,'#f4d18e',3);
  }else if(buddyHit){bullet.dead=true;hurtBuddy();}
 }
 guardShots=guardShots.filter(bullet=>!bullet.dead&&bullet.x>0&&bullet.x<worldEnd);
}
function hurtBuddy(){
 if(player.shield>0||player.dying)return;
 if(window.TrentSfx)window.TrentSfx.play('body');
 window.Field?.hit();player.hp--;player.shield=hitInvincibility;
 burst(player.x,400-player.y,'#f7c37a',12);
 if(player.hp<=0){player.dying=.001;clearInput();}
}
function raiseAlarm(sector,x){if(relays[sector].done)return;if(!(sector%2))x=clearRiflePosition(x);guards.push({x,home:x,hp:2,kind:sector%2?'charger':'rifleman',dir:1,stun:0,attack:0,cooldown:sector%2?1.2:1.2*rifleFirstAimScale});alarmNotice=3}
function updateDefeatedGuards(dt){
 const offscreen=x=>x<camera-90||x>camera+W+90;
 wraps=wraps.filter(wrap=>{
  wrap.age+=dt;
  const guard=wrap.guard;
  if((!dispatch&&wrap.age<wrapDuration)||!offscreen(wrap.x)||!offscreen(guard.home))return true;
  Object.assign(guard,{x:guard.home,hp:guard.kind==='charger'?1:2,stun:0,attack:0,
   windup:0,moving:false,chasing:false,hasFired:false,cooldown:calmFire/rifleIntervalScale*(guard.kind==='charger'?1:rifleFirstAimScale)});
  return false;
 });
}
function interact(x,y,color,n=12){burst(x,y,color,n)}
function painted(name,x,y,w,h){const img=props[name];if(!img.complete||!img.naturalWidth)return false;g.drawImage(img,x-w/2,y-h/2,w,h);return true}
function glow(x,y,r,color){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,color);gr.addColorStop(1,'#0000');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
function paintedFrame(name,frame,columns,rows,x,y,w,h){
 const image=props[name];
 if(!image.complete||!image.naturalWidth)return false;
 const sw=image.naturalWidth/columns,sh=image.naturalHeight/rows;
 g.drawImage(image,frame%columns*sw,Math.floor(frame/columns)*sh,sw,sh,x-w/2,y-h/2,w,h);
 return true;
}
function pickupGlow(x,y,r,color='#ffd274'){
 const pulse=reduceMotion.matches?.26:.26+.08*Math.sin(elapsed*2);
 g.save();
 g.globalAlpha=pulse;
 glow(x,y,r,color);
 g.restore();
}
function guardFacing(guard){return Math.sign(player.x-guard.x)||guard.dir}
function drawPaintedGuard(guard,motion,facing,fold=0){
 const image=props['guard-types'];
 if(!image.complete||!image.naturalWidth)return false;
 const sw=image.naturalWidth/2,sh=image.naturalHeight/2;
 const charging=guard.kind==='charger';
 const running=charging&&guard.moving&&!guard.stun&&!fold&&!reduceMotion.matches;
 const frame=charging?1:(guard.windup||guard.attack?2:0);
 g.save();
 g.translate(guard.x,445);
 if(!charging&&guard.attack>.39&&!reduceMotion.matches){
  g.translate(-facing*5*(guard.attack-.39)/.09,0);
 }
 g.rotate(facing*fold*.95);
 const scale=1-fold*.48;
 g.scale(facing>0?-scale:scale,scale);
 g.globalAlpha=fold?1-fold:1;
 const runFrame=Math.floor(motion*12+guard.home/36)%6;
 const riflePose=!charging&&!fold&&!guard.stun&&(guard.attack>.39||guard.windup||guard.attack)
  ? guard.attack>.39?2:(guard.attack?guard.shotHeight===highShotY:guard.shotInCycle)?1:0 : -1;
 const paintedReaction=riflePose>=0&&paintedFrame('painted-shelf-reactions',riflePose,3,2,0,-guardSpriteHeight/2,guardSpriteHeight,guardSpriteHeight);
 if(!paintedReaction&&(!running||!paintedFrame('painted-runner-atlas',runFrame,3,2,0,-guardSpriteHeight/2,guardSpriteHeight,guardSpriteHeight))){
  const fallback=running&&Math.floor(motion*10)%2?3:frame;
  g.drawImage(image,fallback%2*sw,Math.floor(fallback/2)*sh,sw,sh,-117,-152.5,234,guardSpriteHeight);
 }
 g.restore();
 return true;
}
function sprite(name,x,y,frame,flip=false,scale=1){const img=art[name];if(!img.complete||!img.naturalWidth)return;const count=img.naturalWidth/192,width=name.startsWith('elf-')?123:192;g.save();g.translate(x,y);if(flip)g.scale(-1,1);g.drawImage(img,(Math.floor(frame)%count)*192,0,width,160,-96*scale,-155*scale,width*scale,160*scale);g.restore()}
function buddyOpacity(){
 if(player.dying||player.shield<=0)return 1;
 if(reduceMotion.matches)return .72;
 return Math.floor((hitInvincibility-player.shield)*8)%2===0?.35:1;
}
function drawBuddy(motion){
 const timeSinceHit=hitInvincibility-player.shield;
 const hurt=timeSinceHit<hitPoseTime;
 let frame=0;
 if(player.dying)frame=player.dying<.3?6:7;
 else if(hurt)frame=5;
 else if(player.fire)frame=4;
 else if(player.y>0)frame=3;
 else if(player.moving&&!reduceMotion.matches)frame=[1,0,2,0][Math.floor(motion*12)%4];
 g.save();
 const bob=reduceMotion.matches?0:player.moving&&player.y===0?Math.sin(motion*24)*1.5:0;
 const recoil=player.fire&&!reduceMotion.matches?Math.min(5,player.fire*16):0;
 g.translate(player.x-player.face*recoil,445-player.y+bob);
 g.scale(player.face,1);
 const crouching=!player.dying&&player.y===0&&(player.ducking||player.duckPose>0);
 const duckFrame=reduceMotion.matches?2:Math.min(2,Math.floor(player.duckPose/.06));
 const reaction=player.dying||crouching?-1:hurt?5:player.fire>.24?3:elapsed-player.landedAt<.14?4:-1;
 const painted=(reaction>=0&&paintedFrame('painted-shelf-reactions',reaction,3,2,0,-72,149,149))
  ||(crouching&&paintedFrame('buddy-duck-atlas',duckFrame,3,1,0,-72,149,149))
  ||paintedFrame('buddy-painted-atlas',crouching?7:frame,4,2,0,-72,149,149);
 g.restore();
 if(painted)return;
 const pose=player.dying?'die':hurt?'hurt':player.fire?'fire':player.moving?'walk':'idle';
 const poseFrame=player.dying?Math.min(4,player.dying*6):pose==='hurt'?timeSinceHit*14:pose==='fire'?(.35-player.fire)*14:motion*(pose==='walk'?9:5);
 sprite('elf-'+pose,player.x,445-player.y,poseFrame,player.face<0,.85);
 launcher();
}
function launcher(){
 if(player.dying)return;
 g.save();g.translate(player.x+player.face*13,397-player.y);g.scale(player.face,1);g.lineWidth=3;g.strokeStyle='#553e33';
 g.fillStyle='#885c3c';g.fillRect(-6,4,9,16);g.strokeRect(-6,4,9,16);
 g.fillStyle='#d9ad55';g.fillRect(-10,-8,40,17);g.strokeRect(-10,-8,40,17);
 g.fillStyle='#ba5950';g.fillRect(22,-6,12,13);g.strokeRect(22,-6,12,13);
 g.fillStyle='#e7d08b';g.beginPath();g.arc(5,-9,9,0,7);g.fill();g.stroke();g.strokeStyle='#b35c51';g.lineWidth=3;g.beginPath();g.moveTo(-2,-9);g.lineTo(12,-9);g.stroke();g.restore();
}
function building(x,y,w,h,roof){
 g.fillStyle='#192e43';g.strokeStyle='#102333';g.lineWidth=5;g.fillRect(x,y,w,h);g.strokeRect(x,y,w,h);
 g.fillStyle=roof;g.beginPath();g.moveTo(x-12,y);g.lineTo(x+w/2,y-54);g.lineTo(x+w+12,y);g.closePath();g.fill();g.stroke();
 g.strokeStyle='#d9eced';g.lineWidth=7;g.beginPath();g.moveTo(x-5,y-3);g.lineTo(x+w/2,y-51);g.lineTo(x+w+5,y-3);g.stroke();
 for(let a=x+23;a<x+w-12;a+=46){g.fillStyle='#f3c76e';g.fillRect(a,y+27,24,35);g.strokeStyle='#855e45';g.lineWidth=3;g.strokeRect(a,y+27,24,35);g.beginPath();g.moveTo(a+12,y+27);g.lineTo(a+12,y+62);g.moveTo(a,y+44);g.lineTo(a+24,y+44);g.stroke()}
}
function drawContinuousScenery(){
 const width=H*stageScenery.naturalWidth/stageScenery.naturalHeight;
 // Mirrored neighbors share the same wall and ground edges across the scroll.
 for(let tile=Math.floor(camera/width);tile*width<camera+W;tile++){
  const mirrored=Math.abs(tile%2)===1;
  g.save();
  g.translate(tile*width-camera+(mirrored?width:0),0);
  if(mirrored)g.scale(-1,1);
  g.drawImage(stageScenery,0,0,width,H);
  g.restore();
 }
}
function scenery(){
 if(stageScenery.complete&&stageScenery.naturalWidth){
  drawContinuousScenery();
  return;
 }
 const sky=g.createLinearGradient(0,0,0,360);sky.addColorStop(0,'#1b385c');sky.addColorStop(1,'#7896a4');g.fillStyle=sky;g.fillRect(0,0,W,H);
 g.fillStyle='#f8e6ab';g.beginPath();g.arc(758,72,29,0,7);g.fill();
 g.fillStyle='#314d62';g.beginPath();g.moveTo(0,275);for(let x=0;x<=W+100;x+=120)g.lineTo(x,215+Math.sin((x+camera*.08)/170)*34);g.lineTo(W,390);g.lineTo(0,390);g.fill();
 const shift=(camera*.28)%330;for(let i=-1;i<5;i++)building(i*330-shift,191+(i%2)*18,280,198,i%2?'#844c4a':'#5f4b52');
 g.save();g.translate(-camera*.62,0);
 for(let x=70;x<worldEnd*.62+1000;x+=630){if(x<camera*.62-550||x>camera*.62+W+100)continue;
  g.fillStyle='#234d55';g.strokeStyle='#132b35';g.lineWidth=5;g.fillRect(x,260,430,105);g.strokeRect(x,260,430,105);
  g.fillStyle='#42747a';g.fillRect(x+12,270,406,18);for(let j=0;j<5;j++){g.fillStyle='#f3cb7c';g.fillRect(x+26+j*76,300,48,31);g.strokeRect(x+26+j*76,300,48,31)}
  g.fillStyle='#284851';g.fillRect(x-70,292,70,72);g.strokeRect(x-70,292,70,72);g.fillStyle='#406b6d';g.fillRect(x-82,307,45,57);g.strokeRect(x-82,307,45,57);g.fillStyle='#284851';g.fillRect(x-65,268,17,28);g.fillStyle='#dcebea';g.fillRect(x-70,264,27,5);g.fillStyle='#f7d58d';g.beginPath();g.arc(x-77,320,8,0,7);g.fill();
  g.fillStyle='#1b2b36';for(let j=0;j<4;j++){g.beginPath();g.arc(x+55+j*105,370,15,0,7);g.fill();g.fillStyle='#90aeb0';g.beginPath();g.arc(x+55+j*105,370,6,0,7);g.fill();g.fillStyle='#1b2b36'}
  g.fillStyle='#e7f2ef';g.fillRect(x+8,254,414,8);
 }
 g.restore();
 g.fillStyle='#dcebea';g.fillRect(0,373,W,13);
}

function depotLight(x,y,rx,ry,color){
 g.save();g.translate(x,y);g.scale(rx,ry);
 const gradient=g.createRadialGradient(0,0,0,0,0,1);
 gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
 g.fillStyle=gradient;g.fillRect(-1,-1,2,2);g.restore();
}
function scuffDepotPanel(x,y,w,h){
 if(!stageScenery.complete||!stageScenery.naturalWidth)return;
 g.save();
 g.globalCompositeOperation='soft-light';
 g.globalAlpha=.55;
 g.drawImage(stageScenery,stageScenery.naturalWidth*.15,stageScenery.naturalHeight*.18,
  stageScenery.naturalWidth*.36,stageScenery.naturalHeight*.32,x,y,w,h);
 g.restore();
}
function drawIntakeDepth(x,motion){
 const workshop=x>1550;
 g.save();g.translate(x,0);
 if(workshop){
  const rack=g.createLinearGradient(0,135,0,239);
  rack.addColorStop(0,'#504135');rack.addColorStop(.8,'#5c4735');rack.addColorStop(1,'#392c24');
  g.fillStyle=rack;g.fillRect(-96,135,191,97);
  scuffDepotPanel(-96,135,191,97);
  g.fillStyle='#a3825385';g.fillRect(-96,135,191,4);g.fillRect(-96,229,191,6);
  for(let tool=0;tool<5;tool++){
   const position=-73+tool*33;
   g.strokeStyle='#292c2e';g.lineWidth=4;
   g.beginPath();
   g.moveTo(position,148);g.lineTo(position+4,188+tool%2*22);
   g.moveTo(position-7,151);g.lineTo(position+7,150);
   g.stroke();
   g.fillStyle='#a58a5b';g.fillRect(position-3,179+tool%2*22,8,19);
   g.fillStyle='#ccb88e';g.fillRect(position-3,179+tool%2*22,2,17);
  }
  // Small thread spools and rolled blankets are scenery up on the back shelf.
  for(let spool=0;spool<3;spool++){
   const position=-61+spool*20;
   g.fillStyle=spool%2?'#897b61':'#625e58';g.fillRect(position,213,11,15);
   g.fillStyle='#bba47b';g.fillRect(position-2,211,15,3);g.fillRect(position-2,227,15,3);
  }
  g.fillStyle='#8b8274';g.fillRect(18,208,63,18);
  g.fillStyle='#aaa08d';g.fillRect(24,202,53,9);
  scuffDepotPanel(-73,148,155,81);
 }else{
  const shift=Math.sin(motion*.32)*9;
  g.fillStyle='rgba(42,39,38,.15)';
  for(let bar=0;bar<5;bar++){
   const px=-100+bar*39+shift;
   g.beginPath();g.moveTo(px,196);g.lineTo(px+11,196);
   g.lineTo(px+130,355);g.lineTo(px+113,355);g.closePath();g.fill();
  }
 }
 g.restore();
 const swing=Math.sin(motion*1.25+x*.009)*.15;
 g.save();g.translate(x+102,44);g.rotate(swing);
 g.strokeStyle='#4d473d';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(0,63);g.stroke();
 depotLight(0,78,55,40,'rgba(213,175,113,.32)');
 g.fillStyle='#5c5141';g.beginPath();g.ellipse(0,63,22,7,0,Math.PI,0);g.fill();
 g.restore();
}
function drawOperationalBay(tile,width,motion){
 const origin=tile*width;
 const sector=origin<2600?0:origin<5400?1:2;
 const anchor=[.068,.358,.913][sector];
 const x=origin+(tile%2?1-anchor:anchor)*width;
 if(sector===0){
  painted('depot-window',x,201,65,109);
 }else if(sector===1){
  const swing=reduceMotion.matches?0:Math.sin(motion*1.5+x*.003)*.03;
  g.save();g.translate(x,160);g.rotate(swing);
  painted('depot-winch',0,24,148,117);
  g.restore();
 }else{
  painted('depot-pipes',x,281,89,89);
  depotLight(x+25,269,22,19,transmit>=4?'rgba(113,180,144,.42)':'rgba(192,143,80,.32)');
 }
 const alarm=relays[sector];
 depotLight(x,214,133,104,alarm?.done?'rgba(195,198,181,.17)':'rgba(147,68,55,.23)');
}
function drawSortingDepth(x,motion){
 painted('sorting-rack',x-74,300,249,197);
 painted('sorting-conveyor',x+58,344,286,93);
 if(!reduceMotion.matches)for(let slip=0;slip<3;slip++){
  const travel=(motion*.22+slip*.33)%1;
  painted('order-page',x-54+travel*224,300+Math.sin(travel*Math.PI)*3,19,15);
 }
}
function drawDepotDepth(){
 const motion=reduceMotion.matches?0:elapsed;
 g.save();g.translate(-camera,0);
 if(alternate){
  const spacing=cell?710:880;
  for(let tile=Math.max(0,Math.floor((camera-230)/spacing));tile*spacing<camera+W+220;tile++){
   const x=tile*spacing+320;
   if(cell)drawIntakeDepth(x,motion);
   else drawSortingDepth(x,motion);
  }
 }else if(stageScenery.complete&&stageScenery.naturalWidth){
  const width=H*stageScenery.naturalWidth/stageScenery.naturalHeight;
  for(let tile=Math.floor(camera/width);tile*width<camera+W;tile++)drawOperationalBay(tile,width,motion);
 }
 if(dispatch){
  for(const shutter of locks){
   if(shutter.x<camera-180||shutter.x>camera+W+180)continue;
   const opening=shutter.done?(reduceMotion.matches?1:clamp((elapsed-shutter.openedAt)/.48,0,1)):0;
   depotLight(shutter.x,274,130,119,opening>0?`rgba(236,200,143,${opening*.36})`:'rgba(83,54,43,.20)');
  }
  depotLight(dispatchDropX,277,112,108,'rgba(213,165,101,.25)');
  if(exitX>=camera-110&&exitX<=camera+W+110)drawDispatchExit(motion);
 }
 g.restore();
}
function drawDispatchExit(motion){
 const lit=exitKeyFound?.72:.36;
 const flicker=reduceMotion.matches?0:.12*Math.sin(motion*5.4)+.05*Math.sin(motion*14);
 depotLight(exitX,316,77,114,'rgba(18,15,13,.64)');
 painted('dispatch-exit-door',exitX,301,103,191);
 depotLight(exitX,207,53,31,`rgba(161,205,137,${lit+flicker})`);
 const sign=props['dispatch-exit-sign'];
 if(sign.complete&&sign.naturalWidth){
  g.save();
  g.globalAlpha=.88+flicker*.6;
  painted('dispatch-exit-sign',exitX,202,68,25);
  g.restore();
 }
}
function drawDispatchObjectives(){
 for(const doc of documents){
  for(const page of doc.pages){
   if(page.found||page.x<camera-60||page.x>camera+W+60)continue;
   pickupGlow(page.x,370,52);
   if(!paintedFrame('alternate-objectives',1,2,2,page.x,370,58,55))painted('order-page',page.x,370,46,48);
  }
  if(!doc.diverted)pickupGlow(doc.diverterX,409,44);
  painted('rail-switch',doc.diverterX,411,40,70);
  const ledgerReady=doc.alarmCleared&&!doc.stamped;
  if(ledgerReady)pickupGlow(doc.ledgerX,358,48);
  painted('cipher-book',doc.ledgerX,358,48,52);
 }
 if(locks.every(lock=>lock.done)){
  for(const [index,x] of dispatchAerials.entries()){
   if(transmit===index)pickupGlow(x,395,48);
   painted('radio-aerial',x,393,43,104);
  }
 }
}
function drawBell({x,done,openedAt}){
 g.strokeStyle=done?'#5d6e66':'#5c4034';
 g.lineWidth=5;
 g.beginPath();g.moveTo(x+16,bellY+28);g.lineTo(x+16,404);g.stroke();
 glow(x,bellY,58,done?'#86d2a433':'#ff6a5588');
 const swing=reduceMotion.matches?0:clamp(1-(elapsed-openedAt)/.8,0,1)||0;
 g.save();
 g.translate(x,bellY-30);
 g.rotate(Math.sin(swing*18)*swing*.24);
 if(!painted('alarm-bell',0,30,64,86)){
  g.fillStyle=done?'#8d7848':'#e2b44a';
  g.beginPath();g.moveTo(-20,24);g.lineTo(20,24);g.lineTo(14,46);g.lineTo(-14,46);g.closePath();g.fill();
  g.fillStyle='#c4322c';g.beginPath();g.arc(0,56,5,0,7);g.fill();
 }
 g.restore();
}
function drawShutter(x,done,openedAt){
 if(!paintedFrame('sorting-shutters',done?1:0,2,1,x,340,142,210))return false;
 if(!done||reduceMotion.matches||openedAt===undefined)return true;
 const lift=clamp((elapsed-openedAt)/.38,0,1);
 if(lift>=1)return true;
 const img=props['sorting-shutters'];
 const aperture={x:.24,y:.29,w:.52,h:.67};
 const width=142*aperture.w,height=210*aperture.h;
 const left=x-71+142*aperture.x,top=235+210*aperture.y;
 g.save();
 g.beginPath();
 g.rect(left,top,width,height);
 g.clip();
 g.drawImage(img,img.naturalWidth*.5*aperture.x,img.naturalHeight*aperture.y,
  img.naturalWidth*.5*aperture.w,img.naturalHeight*aperture.h,
  left,top-height*lift,width,height);
 g.restore();
 return true;
}

function drawLocationSign(x,y,text){
 g.save();
 g.font='bold 20px system-ui';
 g.textAlign='center';
 g.textBaseline='middle';
 const width=g.measureText(text).width+24;
 g.fillStyle='#17201d';
 g.fillRect(x-width/2,y-15,width,30);
 g.strokeStyle='#e1c189';
 g.lineWidth=2;
 g.strokeRect(x-width/2,y-15,width,30);
 g.fillStyle='#fff4d8';
 g.fillText(text,x,y);
 g.restore();
}
function render(){
 scenery();
 drawDepotDepth();
 const sceneryReady=stageScenery.complete&&stageScenery.naturalWidth;
 const motion=reduceMotion.matches?0:elapsed;
 for(const flake of snow){
  const x=((flake.x-camera*flake.depth+Math.sin(motion*.7+flake.y)*6)%W+W)%W;
  const y=(flake.y+motion*flake.speed)%H;
  g.fillStyle=flake.depth>.5?'#d9f4f4aa':'#d7e9ef66';
  g.beginPath();g.ellipse(x,y,flake.size,flake.size*1.5,.15,0,Math.PI*2);g.fill();
 }
 if(!alternate&&!reduceMotion.matches&&steam.complete&&steam.naturalWidth){
  const width=630,shift=camera%width;
  for(let i=-1;i<Math.ceil(W/width)+1;i++){
   const base=i*width-shift+14;
   for(let j=0;j<3;j++){
    const phase=(elapsed*.19+j/3+i*.12+10)%1;
    const size=36+phase*55;
    g.globalAlpha=Math.sin(phase*Math.PI)*.28;
    g.drawImage(steam,base+Math.sin(phase*4+i)*12,255-phase*100,size,size*.47);
   }
  }
  g.globalAlpha=1;
 }
 g.save();g.translate(-camera,0);
 if(!sceneryReady){
  g.fillStyle='#769598';g.fillRect(0,386,worldEnd,154);g.fillStyle='#b8d2cf';g.fillRect(0,386,worldEnd,13);g.strokeStyle='#506e73';g.lineWidth=4;
  for(let x=0;x<worldEnd;x+=86){if(x<camera-100||x>camera+W)continue;g.beginPath();g.moveTo(x,454);g.lineTo(x+76,454);g.stroke()}g.fillStyle='#4b686e';g.fillRect(0,471,worldEnd,7);g.fillRect(0,509,worldEnd,7);
 }
 if(!sceneryReady){
 for(let x=160;x<worldEnd;x+=470){if(x<camera-500||x>camera+W+50)continue;
  g.fillStyle='#5e4140';g.fillRect(x,170,11,214);g.fillStyle='#a7754a';g.fillRect(x-19,185,49,12);g.fillStyle='#f7d58d';g.fillRect(x-10,197,30,30);glow(x+5,213,50,'#f9d77544');
  g.strokeStyle='#d7e9e1';g.lineWidth=3;g.beginPath();g.moveTo(x+4,170);g.quadraticCurveTo(x+235,220,x+474,170);g.stroke();
  for(let j=1;j<10;j++){const px=x+j*47,py=170+Math.sin(j*Math.PI/10)*23;g.fillStyle=(j+Math.floor(motion*2))%3?'#f2c56f':'#e86f72';g.beginPath();g.arc(px,py+5,4,0,7);g.fill()}
 }
 for(let x=190;x<worldEnd;x+=760){if(x<camera-150||x>camera+W)continue;g.fillStyle='#694b3c';g.fillRect(x,330,125,55);g.fillStyle='#916548';g.fillRect(x+5,335,115,46);g.strokeStyle='#49392f';g.strokeRect(x,330,125,55);g.fillStyle='#d7bd86';g.fillRect(x+38,335,10,46);g.fillRect(x+85,335,10,46);g.fillStyle='#f1d8a2';g.font='bold 11px system-ui';g.fillText('NORTH DEPOT',x+20,362)}
 }
 const dispatchBell=dispatch?documents.find(doc=>doc.bellTouchedAt!==undefined&&elapsed-doc.bellTouchedAt<.8):null;
 const visibleRelays=dispatch?[{x:dispatchBellX,done:missionTarget().hint!=='ALARM RELAY',openedAt:dispatchBell?.bellTouchedAt}]:relays;
 for(const relay of visibleRelays)drawBell(relay);
 if(!alternate){
 for(const p of documents[0].pages)if(!p.found){pickupGlow(p.x,352,47);if(!paintedFrame('alternate-objectives',1,2,2,p.x,352,58,55)&&!painted('order-page',p.x,352,40,46)){g.fillStyle='#f4e2b8';g.fillRect(p.x-14,336,28,32);g.fillStyle='#c4453a';g.beginPath();g.arc(p.x,352,6,0,7);g.fill()}}
 if(!documents[1].found){pickupGlow(documents[1].x,358,48);if(!painted('depot-key',documents[1].x,358,28,48)){g.strokeStyle='#e2b44a';g.fillStyle='#e2b44a';g.lineWidth=4;g.beginPath();g.arc(documents[1].x,342,8,0,7);g.stroke();g.fillRect(documents[1].x-2,348,4,22);g.fillRect(documents[1].x-2,364,8,3);g.fillRect(documents[1].x-2,370,6,3)}}
 if(!documents[2].found){pickupGlow(documents[2].x,356,48);if(!painted('cipher-book',documents[2].x,356,40,46)){g.fillStyle='#2f6a52';g.fillRect(documents[2].x-16,338,32,38);g.fillStyle='#d7b15a';g.fillRect(documents[2].x+6,346,8,16)}}
 for(let i=0;i<documents[1].routes.length;i++){const x=documents[1].routes[i];if(!painted('rail-switch',x,411,40,70)){g.fillStyle='#5c534c';g.fillRect(x-12,368,24,8);g.fillRect(x-2,332,5,38);g.fillStyle=i<documents[1].route?'#5eac80':'#d23b32';g.beginPath();g.arc(x,328,6,0,7);g.fill()}}
 for(let i=0;i<documents[2].power.length;i++){const x=documents[2].power[i];if(i){if(documents[2].found&&documents[2].step===i)pickupGlow(x,360,45);if(!painted('signal-fuse',x,360,52,18)){g.fillStyle='#d7b15a';g.fillRect(x-22,354,10,12);g.fillRect(x+12,354,10,12);g.fillStyle='#d5e7ef';g.fillRect(x-12,356,24,8);g.fillStyle='#f0b14a';g.fillRect(x-8,359,16,2)}}else if(!painted('generator',x,414,64,62)){g.fillStyle='#5f6b3e';g.fillRect(x-22,336,44,40);g.fillStyle='#e2b44a';g.beginPath();g.arc(x,328,7,0,7);g.fill();g.strokeStyle='#2c2a28';g.lineWidth=3;g.beginPath();g.arc(x+16,354,7,0,7);g.stroke()}}
 }
 if(dispatch)drawDispatchObjectives();
 const marker=missionTarget();
 if(marker.hint==='EXIT KEY'){
  pickupGlow(exitKeyX,373,53);
  painted('depot-key',exitKeyX,373,34,56);
 }if(!marker.hideMarker&&marker.x!==terminal.x&&marker.x!==14100&&!(dispatch&&marker.x===exitX)){const markerX=marker.action==='shoot'?locks.find(l=>!l.done).x:marker.x;const markerTop=marker.hint==='ALARM RELAY'?bellY-58:marker.hint==='SECRET PACKAGE'?258:marker.hint==='EXIT'?270:305;glow(markerX,markerTop,50,'#ffe29166');g.fillStyle='#ff3030';g.beginPath();g.moveTo(markerX,markerTop+29);g.lineTo(markerX-20,markerTop-7);g.lineTo(markerX+20,markerTop-7);g.closePath();g.fill()}
 for(const [supplyIndex,x] of supplies.entries()){if(collectedSupplies.has(supplyIndex))continue;pickupGlow(x,418,38,'#c7e9ae');if(!painted('ammo-box',x,418,62,46)){g.fillStyle='#6d5a32';g.fillRect(x-24,404,48,30);g.strokeStyle='#d7b15a';g.lineWidth=2;g.strokeRect(x-24,404,48,30);g.strokeStyle='#c4453a';g.beginPath();g.moveTo(x-14,412);g.quadraticCurveTo(x,424,x+14,412);g.stroke()}}
 for(const life of lifePickups)if(!life.found){
  pickupGlow(life.x,418,39,'#ffc2bc');
  if(heart.complete&&heart.naturalWidth)g.drawImage(heart,life.x-19,399,38,38);
 }
 for(const box of hurdles){if(!painted('wood-crate',box.x,445-box.clear/2,box.half*2+22,box.clear+10)){g.fillStyle='#8c5c3b';g.fillRect(box.x-box.half,445-box.clear,box.half*2,box.clear);g.strokeStyle='#3d2a22';g.strokeRect(box.x-box.half,445-box.clear,box.half*2,box.clear)}}
 for(let i=0;i<gates.length;i++){
  const x=gates[i],done=relays[i].done;
  if(drawShutter(x,done,relays[i].openedAt))continue;
  g.fillStyle=done?'#5c8b74':'#9a4a4b';g.fillRect(x-7,250,14,done?140:195);g.fillStyle=done?'#97e4a4':'#f6b36a';g.beginPath();g.arc(x,249,10,0,7);g.fill();if(!done){g.strokeStyle='#e9aa81';g.lineWidth=5;g.beginPath();g.moveTo(x-60,370);g.lineTo(x+60,370);g.stroke()}
 }
 glow(terminal.x,415,62,transmit===4?'#87eadbaa':'#87eadb55');painted('field-radio',terminal.x,416,82,57);
 if(!alternate&&relays.every(r=>r.done)&&transmit<depotAerials.length){for(let i=0;i<depotAerials.length;i++){const x=depotAerials[i],active=transmit===i;if(active)glow(x,330,48,'#ffe29188');if(!painted('radio-aerial',x,393,43,104)){g.strokeStyle=active?'#ffe291':'#8aa9a5';g.lineWidth=4;g.beginPath();g.moveTo(x,360);g.lineTo(x,286);g.moveTo(x-12,304);g.lineTo(x+12,304);g.moveTo(x-9,292);g.lineTo(x+9,292);g.stroke()}}}
 if(cell&&!packageFound&&!paintedFrame('alternate-objectives',0,2,2,secretPackageX,305,58,55)){
  painted('gift-parcel',secretPackageX,305,46,48);
 }
 if(dispatch){
  if(!dispatchDelivered&&transmit===4)pickupGlow(dispatchDropX,385,65);
  painted('allied-drop-box',dispatchDropX,383,68,78);
  drawLocationSign(dispatchDropX,327,'ALLIED DROP');
 }
 if(cell){
  if(exitKeyFound)pickupGlow(exitX,393,74);
  if(!paintedFrame('alternate-objectives',2,2,2,exitX,376,142,138))painted('mail-hatch',exitX,376,78,138);
  drawLocationSign(exitX,240,'EXIT');
 }
 for(const {x,done,openedAt} of locks){
  if(!done&&!painted('padlock',x,392,30,40)){
   g.fillStyle='#e2b44a';g.fillRect(x-10,386,20,22);g.strokeStyle='#e2b44a';g.lineWidth=4;
   g.beginPath();g.arc(x,384,8,Math.PI,0);g.stroke();
  }
  const barrier=x+270;
  if(!cell&&drawShutter(barrier,done,openedAt))continue;
  g.fillStyle=done?'#5c8b74':'#9a4a4b';g.fillRect(barrier-7,250,14,done?140:195);
  g.fillStyle=done?'#97e4a4':'#f6b36a';g.beginPath();g.arc(barrier,249,10,0,7);g.fill();
 }
 if(!alternate&&!paintedFrame('alternate-objectives',3,2,2,14108,398,82,94)&&!painted('mail-hatch',14108,318,58,84)){g.fillStyle=transmit>=4&&locks.every(l=>l.done)?'#2f6a52':'#243e40';g.beginPath();g.arc(14108,300,26,Math.PI,0);g.fill();g.fillRect(14082,300,52,64)}
 for(const guard of guards){
  if(guard.hp<=0)continue;
  g.fillStyle='#071a1a77';g.beginPath();g.ellipse(guard.x,447,32,8,0,0,7);g.fill();
  const facing=guardFacing(guard);
  if(!drawPaintedGuard(guard,motion,facing)){
   const anim=guard.stun?'hurt':guard.attack?'attack':guard.moving?'walk':'idle';
   const frame=guard.stun?(.35-guard.stun)*25:guard.attack?(.48-guard.attack)*20:motion*(guard.moving?9:5);
   sprite('guard-'+anim,guard.x,445,frame,facing<0,.82);
  }
  if(guard.attack>.39&&guard.shotHeight){
   const flashX=guard.x+guard.shotFacing*22;
   glow(flashX,guard.shotHeight,21,'#ffd887dd');
   g.fillStyle='#fff1bf';g.beginPath();g.ellipse(flashX,guard.shotHeight,7,3,0,0,7);g.fill();
  }
  if(guard.windup>0){g.fillStyle='#ffe18b';g.font='bold 20px system-ui';g.fillText(guard.shotInCycle?'DUCK':'!',guard.x-4,318)}
 }
 for(const wrap of wraps){
  const progress=reduceMotion.matches?1:Math.min(1,wrap.age/wrapDuration);
  if(progress<.8)drawPaintedGuard(wrap.guard,motion,wrap.facing,progress/.8);
  const scale=clamp((progress-.45)/.55,0,1);
  if(scale>0){
   const length=guardSpriteHeight*scale;
   const height=length/3;
   painted('captured-sentry',wrap.x,445-height/2,length,height);
  }
 }
 for(const drop of ammoDrops){
  if(drop.picked)continue;
  const fall=Math.min(1,drop.age/ammoDropTime);
  const y=382+36*fall*fall;
  pickupGlow(drop.x,y,31,'#c7e9ae');
  if(!painted('ammo-box',drop.x,y,40,34)){
   g.fillStyle='#6d5a32';g.fillRect(drop.x-16,y-12,32,24);
  }
 }
 g.fillStyle='#071a1a88';g.beginPath();g.ellipse(player.x,447,Math.max(14,33-player.y*.1),8,0,0,7);g.fill();
 drawToys();
 g.save();g.globalAlpha=buddyOpacity();
 if(player.spin>elapsed&&!reduceMotion.matches){
  g.translate(player.x,397-player.y);g.rotate((1-(player.spin-elapsed)/.76)*Math.PI*2*player.face);g.translate(-player.x,player.y-397);
 }
 drawBuddy(motion);g.restore();
 for(const x of crates){if(!painted('wood-crate',x,424,74,50)){g.fillStyle='#8c5c3b';g.strokeStyle='#533c34';g.lineWidth=4;g.fillRect(x-35,406,70,42);g.strokeRect(x-35,406,70,42);g.beginPath();g.moveTo(x-30,410);g.lineTo(x+30,444);g.moveTo(x+30,410);g.lineTo(x-30,444);g.stroke()}}
 if(!dispatch&&endWall-camera<W+50)painted('depot-wall',endWall-30,273,186,346);
 if(player.hidden){g.fillStyle='#e8f7e9';g.font='bold 12px system-ui';g.fillText('HIDDEN',player.x-25,330)}
 for(const s of shots){glow(s.x,s.y,18,'#8cf8ff88');g.fillStyle='#d8ffff';g.beginPath();g.arc(s.x,s.y,4,0,7);g.fill()}
 for(const s of guardShots){g.fillStyle='#ffd38a';g.beginPath();g.ellipse(s.x,s.y,s.y===highShotY?8:6,3,0,0,7);g.fill()}
 for(const p of particles){g.globalAlpha=clamp(p.life*2,0,1);g.fillStyle=p.color;g.fillRect(p.x,p.y,4,4)}g.globalAlpha=1;
 g.restore();
 const vignette=g.createRadialGradient(W/2,H/2,180,W/2,H/2,600);vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#06101caa');g.fillStyle=vignette;g.fillRect(0,0,W,H);
}
function resize(){
 const rect=canvas.getBoundingClientRect();
 if(!rect.width||!rect.height)return;
 // H is a game coordinate, not the height of the screen. Avoid rendering
 // pixels that will only be downsampled on short landscape displays.
 const density=Math.min(window.Field?.density ?? Infinity, window.devicePixelRatio||1,Math.max(1, Math.sqrt(1000000/(rect.width*rect.height))));
 const ratio=Math.min(density*rect.height/H,2);
 W=H*rect.width/rect.height;
 if(player)camera=cameraTarget();
 canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
 g.setTransform(ratio,0,0,ratio,0,0);
}
window.addEventListener('resize',resize);
resize();
const missionSteps=cell?[
 'Find the secret package hidden in the workshop. Jump to collect it.',
 'Find the key at the far end, then return to the door marked EXIT.'
]:dispatch?[
 'In each bay, collect two papers and set the diverter. Return to the first bell and jump to silence it.',
 'Stamp the papers at the ledger and shoot the shutter latch.',
 'Connect both aerials and use the radio. Leave the messages in the Allied drop box.',
 'Pick up the key just left of the drop box, then go back three sections to the lit exit.'
]:[
 'Collect the orders, key, and cipher. Jump into the alarm bells to open the yards.',
 'Connect the aerial, use the radio, and shoot both train locks.',
 'Find the exit key and reach the hatch.'
];
reset();
overlay('intro',cell?'Out of the Cell':dispatch?'The Last Dispatch':'Operation Ribbonfall',[
 ...missionSteps,
 'Move with the stick. Tap Jump to clear crates. Tap Fire to shoot straight ahead.',
 'Pull down when you see DUCK. Ammo boxes and defeated guards give two shots.'
],'Begin escape');
let last=0;
function frame(now){
 let remaining=last?clamp((now-last)/1000,0,.25):0;
 last=now;
 const blocked=window.TrentGameOrientation?.blocked();
 if(window.Field?.tick(now, state==='playing', state==='paused'))remaining=0;
 if(!blocked){
  while(state==='playing'&&remaining>0){
   const dt=Math.min(remaining,1/60);
   update(dt);
   remaining-=dt;
  }
  render();
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
