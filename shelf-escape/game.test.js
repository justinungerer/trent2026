'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const fieldKit=fs.readFileSync(path.join(__dirname,'../field-kit.js'),'utf8');
const source=fs.readFileSync(path.join(__dirname,'game.js'),'utf8');
const gameOver=fs.readFileSync(path.join(__dirname,'../game-over.js'),'utf8');

function game(query=''){
 const listeners={};
 const element=()=>({style:{},textContent:'',innerHTML:'',hidden:false,handlers:{},addEventListener(type,fn){this.handlers[type]=fn},querySelector(){return {style:{}}},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}});
 const elements={};for(const id of ['world','move','fire','jump','title','brief','equipment','action','sheet','pause','objective','progress','health','ammo','hint'])elements[id]=element();
 elements.world.getContext=()=>({setTransform(){}});
 const host={messages:[],postMessage(message,origin){this.messages.push({message,origin})}};
 const sandbox={Aftermath:{badge(){}},document:{getElementById:id=>elements[id],addEventListener(){},hidden:false},location:{search:query},parent:host,
  addEventListener:(type,fn)=>{listeners[type]=fn},URL,URLSearchParams,Math,Set,Image:class {},matchMedia:()=>({matches:false}),requestAnimationFrame(){}};
 sandbox.window=sandbox;
 Object.assign(sandbox.document,{createElement:()=>({...element(),dataset:{},setAttribute(){}}),head:{append(){}},body:{append(){}},documentElement:{dataset:{game:'shelf-escape'}}});
 Object.assign(sandbox,{Event,dispatchEvent(){},setTimeout(){},clearTimeout(){},TrentOrientation:{gameUsesLandscape:()=>true,blocked:()=>false}});
 vm.createContext(sandbox);vm.runInContext(fieldKit,sandbox);vm.runInContext(gameOver,sandbox);vm.runInContext(source,sandbox);
 return {sandbox,host,listeners,elements,run:code=>vm.runInContext(code,sandbox)};
}

test('all reachable quiz loadouts complete through the actual mission update loop',()=>{
 for(const [charges,reload,ribbon] of [['2','slow','plain'],['4','fast','enchanted'],['2','fast','enchanted'],['4','slow','enchanted'],['4','fast','plain'],['2','slow','enchanted'],['2','fast','plain'],['4','slow','plain']]){
  const {run}=game(`?charges=${charges}&reload=${reload}&ribbon=${ribbon}`);
  const result=run(`start();let steps=0;while(state==='playing'&&steps++<30000){
   keys.clear();const count=relays.filter(r=>r.done).length;
   const target=missionTarget().x;
   let goal=target;
   if(ammo===0&&startingAmmo){const box=supplies.filter((x,index)=>!collectedSupplies.has(index)&&(x<=player.x||!roomEdges.some((end,i)=>!doorReady(i)&&player.x<=end-20&&x>end-20))).sort((a,b)=>Math.abs(a-player.x)-Math.abs(b-player.x))[0];if(box!==undefined)goal=box}
   if(player.x<goal-3)keys.add('d');else if(player.x>goal+3)keys.add('a');
   const dir=goal>=player.x?1:-1;
   const hurdle=hurdles.find(o=>Math.sign(o.x-player.x)===dir&&Math.abs(o.x-player.x)<86&&player.y<o.clear);
   const alarm=missionTarget().hint==='ALARM RELAY'&&goal===target&&Math.abs(player.x-target)<48&&player.y<112;
   const threat=guards.some(g=>g.hp>0&&Math.abs(g.x-player.x)<200)||guardShots.some(s=>Math.abs(s.x-player.x)<180);
   if(hurdle||alarm||(threat&&player.y<12))keys.add('w');
   const enemy=guards.filter(x=>x.hp>0&&Math.abs(x.x-player.x)<340).sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
   if((enemy||(missionTarget().action==='shoot'&&Math.abs(player.x-target)<10))&&!shots.length&&elapsed>=nextShot&&player.y<8)keys.add(' ');update(.02);
  } JSON.stringify({state,x:player.x,hp:player.hp,elapsed,documents:documents.filter(d=>d.found).length,relays:relays.filter(r=>r.done).length,transmit,locks:locks.filter(l=>l.done).length,pages:documents[0].pages.length,switches:documents[1].route,aerials:depotAerials.length,ammo,startingAmmo,damage,reload})`);
  const value=JSON.parse(result);
  assert.equal(value.state,'won',`${charges} ${reload} ${ribbon} ${result}`);
  assert.equal(value.documents,3);assert.equal(value.relays,3);assert.equal(value.transmit,4);assert.equal(value.locks,2);
  assert.equal(value.pages,2);assert.equal(value.switches,2);assert.equal(value.aerials,1);
  assert.equal(value.startingAmmo,charges==='2'?6:12);
  assert.equal(value.damage,ribbon==='plain'?1:2);
  assert.equal(value.reload,reload==='slow'?.57:.27);
 }
});

test('Level 3 names each destination and returns to the spawn door after delivery',()=>{
 const {run}=game('?stage=the-last-dispatch&charges=2&reload=slow&ribbon=plain');
 const result=JSON.parse(run(`start();update(0);
  const exitLocked=player.x===exitX&&state==='playing';
  const firstLock=locks[0];
  shots=[{x:firstLock.x,y:394,vx:0,vy:0}];update(0);
  const earlyShotIgnored=!firstLock.done;
  shots=[];
  let steps=0;
  const route=new Map(),bellVisits=new Map();
  while(state==='playing'&&steps++<20000){
   keys.clear();
   const target=missionTarget(),dir=target.x>=player.x?1:-1;
   if(!passage){
    const room=roomAt(target.x);
    if(!$('objective').textContent.endsWith(roomNames[roomKinds[room]]))throw Error('Missing room for '+target.title);
    for(let j=roomAt(player.x);j<room;j++)if(!doorReady(j))throw Error('Blocked route to '+target.title);
   }
   if(target.hint==='ROUTE LEDGER'||target.hint.startsWith('AERIAL')) {
    if(!route.has(target.x))route.set(target.x,dir);
   }
   if(target.hint==='ALARM RELAY'){
    const bay=locks.findIndex(lock=>!lock.done);
    if(!bellVisits.has(bay))bellVisits.set(bay,[target.x,dir]);
   }
   if(Math.abs(target.x-player.x)>3)keys.add(dir===1?'d':'a');
   const hurdle=hurdles.find(o=>Math.sign(o.x-player.x)===dir&&Math.abs(o.x-player.x)<86&&player.y<o.clear);
   const bell=target.hint==='ALARM RELAY'&&Math.abs(player.x-target.x)<36;
   const enemy=guards.filter(g=>g.hp>0&&Math.abs(g.x-player.x)<300)
    .sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
   const chargerClose=enemy?.kind==='charger'&&Math.abs(enemy.x-player.x)<100;
   const incoming=shot=>Math.sign(shot.vx)===Math.sign(player.x-shot.x);
   const highShot=guardShots.some(shot=>shot.y===highShotY&&incoming(shot)&&Math.abs(shot.x-player.x)<90);
   const lowShot=guardShots.some(shot=>shot.y===lowShotY&&incoming(shot)&&Math.abs(shot.x-player.x)<145);
   if(highShot&&player.y===0&&!bell){
    keys.clear();
    keys.add('s');
   }else if(hurdle||bell||(((chargerClose&&elapsed<nextShot)||lowShot)&&player.y<12&&Math.abs(target.x-player.x)>12)){
    keys.add('w');
   }
   const targetX=enemy?.x??(target.action==='shoot'&&Math.abs(target.x-player.x)<10?locks.find(lock=>!lock.done).x:null);
   if(targetX!==null&&!highShot&&!shots.length&&elapsed>=nextShot&&player.y<8){
    const face=Math.sign(targetX-player.x)||player.face;
    const movementFacing=keys.has('a')?-1:keys.has('d')?1:player.face;
    if(movementFacing!==face){
     keys.delete('a');keys.delete('d');
     keys.add(face<0?'a':'d');
    }
    keys.add(' ');
   }
   update(.02);
  }
  JSON.stringify({exitLocked,earlyShotIgnored,state,papers:documents.flatMap(doc=>doc.pages).filter(page=>page.found).length,
   diverters:documents.filter(doc=>doc.diverted).length,alarms:documents.filter(doc=>doc.alarmCleared).length,
   ledgers:documents.filter(doc=>doc.stamped).length,latches:locks.filter(lock=>lock.done).length,
   transmit,dispatchDelivered,x:player.x,exitX,bellVisits:[...bellVisits.values()],route:[...route]})`));
 const {x,exitX,bellVisits,route,...completed}=result;
 assert.ok(Math.abs(x-exitX)<32,JSON.stringify(result));
 assert.deepEqual(completed,{exitLocked:true,earlyShotIgnored:true,state:'won',papers:6,diverters:3,alarms:3,ledgers:3,latches:3,transmit:4,dispatchDelivered:true});
 assert.deepEqual(bellVisits,[[1880,-1],[1880,-1],[1880,-1]]);
 assert.deepEqual(route,[[3050,1],[5380,1],[4710,1],[7700,1],[6600,-1]]);
});

test('local handshake checks parent origin and source, then reports completion once',()=>{
 const origin='http://127.0.0.1:18764', {host,listeners,run}=game(`?parentOrigin=${encodeURIComponent(origin)}`);
 assert.equal(host.messages[0].message.type,'trent:ready');
 const init={type:'trent:init',version:1,runId:'current'};
 listeners.message({source:{},origin,data:init});
 listeners.message({source:host,origin:'http://evil.example',data:init});
 assert.equal(run('session ?? null'),null);
 listeners.message({source:host,origin,data:init});
 run(`start();overlay('won','won','won','continue');$('action').onclick();$('action').onclick()`);
 assert.equal(host.messages.length,2);
 assert.equal(host.messages[1].message.runId,'current');
 assert.equal(host.messages[1].message.type,'trent:complete');
 const remote=game('?parentOrigin=http%3A%2F%2Fexample.com');
 assert.equal(remote.host.messages.length,0);
});

test('failure retry resets the earned loadout and pause clears input',()=>{
 const {run}=game('?charges=2&ribbon=plain');
 const result=JSON.parse(run(`start();keys.add('d');pause();const paused=state==='paused'&&keys.size===0;
 start();let steps=0;while(state==='playing'&&steps++<2000){keys.add('d');update(.02)}
 const failed=state;start();JSON.stringify({paused,failed,ammo,hp:player.hp,x:player.x})`));
 assert.deepEqual(result,{paused:true,failed:'lost',ammo:6,hp:3,x:100});
});

test('crate concealment prevents ranged targeting until Buddy moves or fires',()=>{
 const {run}=game();
 const result=JSON.parse(run(`start();player.x=420;guards=[{x:540,home:540,hp:2,kind:'rifleman',dir:1,stun:0,attack:0,cooldown:0}];
 keys.add('s');update(.02);const hidden=player.hidden&&!guards[0].windup&&player.hp===3;
 keys.add(' ');update(.02);const exposed=!player.hidden&&guards[0].windup>0;
 keys.delete(' ');keys.add('d');update(.02);
 JSON.stringify({hidden,exposed,moving:!player.hidden})`));
 assert.deepEqual(result,{hidden:true,exposed:true,moving:true});
});

test('both guard types inflict one contact hit and drop two rounds per defeat in every level',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  for(const kind of ['rifleman','charger']){
   const {run}=game('?ribbon=plain&stage='+stage);
   const result=JSON.parse(run(`start();
    const guard={x:650,home:650,hp:2,kind:'${kind}',dir:-1,stun:1,attack:0,cooldown:10};
    guards=[guard];player.x=650;player.y=110;update(0);
    const jumped=player.hp===3;
    player.y=0;update(.02);update(.02);
    const contact=player.hp===2&&player.shield>0;
    player.x=500;ammo=0;
    shots=[{x:650,y:400,vx:0,vy:0}];update(.02);
    const nonfatal=guard.hp===1&&ammoDrops.length===0;
    shots=[{x:650,y:400,vx:0,vy:0}];update(.02);
    const defeated=guard.hp===0&&ammoDrops.length===1;
    player.x=650;
    update(.3);update(.02);
    const collected=ammo===2&&ammoDrops.length===0&&player.hp===2;
    JSON.stringify({jumped,contact,nonfatal,defeated,collected})`));
   assert.deepEqual(result,{jumped:true,contact:true,nonfatal:true,defeated:true,collected:true},stage+' '+kind);
  }
 }
});

test('shots and guard hits drive real animation state timers',()=>{
 const {run}=game('?ribbon=plain');
 const result=JSON.parse(run(`start();guards=[{x:160,home:160,hp:2,dir:-1,stun:0,attack:0,cooldown:2}];
 keys.add(' ');update(.02);const firing=player.fire>0;
 update(.05);const guardHurt=guards[0].stun>0;
 player.x=100;guards[0].x=240;player.shield=0;guards[0].stun=0;guards[0].cooldown=0;keys.clear();update(.02);for(let n=0;n<25;n++)update(.02);
 JSON.stringify({firing,guardHurt,guardAttack:guards[0].attack>0,guardProjectile:guardShots.length>0})`));
 assert.deepEqual(result,{firing:true,guardHurt:true,guardAttack:true,guardProjectile:true});
});

test('dispatch shortcut follows the bell and ledger without skipping the delivery',()=>{
 const {run}=game('?stage=the-last-dispatch');
 const result=JSON.parse(run(`start();guards=[];locks[0].done=true;
  const doc=documents[1];
  doc.pages.forEach(page=>page.found=true);doc.diverted=true;
  player.x=6310;
  takeShortcut();for(let i=0;i<64;i++)update(.02);
  const atBell=roomAt(player.x)===0&&missionTarget().hint==='ALARM RELAY';
  player.x=dispatchBellX;player.y=115;update(.01);
  player.x=2070;takeShortcut();for(let i=0;i<64;i++)update(.02);
  const atLedger=roomAt(player.x)===2&&missionTarget().hint==='ROUTE LEDGER';
  locks.forEach(lock=>lock.done=true);transmit=4;
  JSON.stringify({atBell,atLedger,noBypass:!serviceDoor()&&missionTarget().hint==='DROP BOX'})`));
 assert.deepEqual(result,{atBell:true,atLedger:true,noBypass:true});
});

test('Level 2 names the destination and opens each required crossing before sending Buddy there',()=>{
 const {run}=game();
 const route=JSON.parse(run(`start();guards=[];
 const route=[];
 for(let i=0;i<17;i++){
  const target=missionTarget(),room=roomAt(target.x);
  updateHud();
  const name=roomNames[roomKinds[room]];
  if(!$('objective').textContent.endsWith(name))throw Error('Missing room for '+target.title);
  for(let j=roomAt(player.x);j<room;j++)if(!doorReady(j))throw Error('Locked out of '+name);
  route.push(name);
  player.x=target.x;player.y=target.hint==='ALARM RELAY'?120:0;player.vy=0;
  guards=[];
  if(target.action==='shoot')shots.push({x:target.x+120,y:394,vx:0});
  update(.02);
  if(state==='won')break;
 }
 JSON.stringify({route,state})`));
 assert.deepEqual(route,{state:'won',route:[
  'Records','Rail yard','Records','Rail yard','Records','Rail yard','Rail yard',
  'Boilers','Rail yard','Boilers','Wireless','Boilers','Wireless','Wireless',
  'Mail room','Wireless','Mail room'
 ]});
});

test('depot doors require their objectives and ammo boxes add two rounds once',()=>{
 const {run}=game('?charges=2');
 const result=JSON.parse(run(`start();guards=[];player.x=2579;keys.add('d');update(.02);
 const closed=player.x===2580;
 relays[0].done=true;update(.02);const open=!!passage;
  keys.clear();
  for(let n=0;n<70;n++)update(.02);
  if(passage||roomAt(player.x)!==1)throw Error('Buddy did not finish walking into the switchyard');
 player.x=300;keys.clear();ammo=0;shotsUsed=19;player.hp=1;update(.02);
 const first={ammo,hp:player.hp,used:shotsUsed};player.x=350;update(.02);player.x=300;ammo=0;player.hp=1;update(.02);
 JSON.stringify({closed,open,first,second:{ammo,hp:player.hp,used:shotsUsed}})`));
 assert.deepEqual(result,{closed:true,open:true,first:{ammo:2,hp:2,used:19},second:{ammo:0,hp:1,used:19}});
});

test('a locked starting weapon can collect a two-shot ammo box once',()=>{
 const {run}=game('?weapon=locked&stage=out-of-the-cell');
 const result=JSON.parse(run(`start();guards=[];player.x=supplies[0];update(0);
 const first=ammo;player.x+=80;update(0);player.x=supplies[0];update(0);
 const second=ammo;overlay('lost','lost','lost','retry');start();
 const restored=collectedSupplies.size===0&&ammo===0;
 JSON.stringify({first,second,restored})`));
 assert.deepEqual(result,{first:2,second:2,restored:true});
});

test('boxes stop low rifle shots and the down stick evades high shots',()=>{
 const {run}=game();
 const result=JSON.parse(run(`start();guards=[];player.x=480;
 const rifle={x:350,dir:1};
 fireGuardShot(rifle);fireGuardShot(rifle);
 const heights=guardShots.map(shot=>shot.y);
 update(.4);
 const highCrossedBox=player.hp===2&&guardShots.length===0;
 player.shield=0;sticks.move.x=.16;sticks.move.y=.9;
 guardShots=[{x:350,y:highShotY,vx:340}];update(.4);
 const ducked=player.ducking&&player.x===480&&player.hp===2;
 player.x=650;
 guardShots=[{x:550,y:lowShotY,vx:340}];update(.4);
 const lowHitWhileDucking=player.hp===1;
 JSON.stringify({heights,highCrossedBox,ducked,lowHitWhileDucking})`));
 assert.deepEqual(result,{heights:[420,334],highCrossedBox:true,ducked:true,lowHitWhileDucking:true});
});

test('low obstacles stop low shots while doorways isolate rooms even after unlocking',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const result=JSON.parse(run(`start();
   const obstacle=cell?hurdles[0].x:roomEdges[0];
   const moved=[];
   for(const kind of ['rifleman','charger']){
    const guard={x:obstacle-30,home:obstacle-30,hp:2,kind,dir:1,cooldown:60};
    guards=[guard];player.x=obstacle+280;
    for(let tick=0;tick<60;tick++)update(.02);
    moved.push(guard.x!==obstacle-30);
   }
   const hit=(y,dir)=>{
    guardShots=[{x:obstacle-60*dir,y,vx:340*dir}];
    player.x=obstacle+60*dir;player.shield=0;player.hp=3;
    updateGuardShots(.4);
    return player.hp===2;
   };
   const lowBlocked=!hit(lowShotY,1)&&!hit(lowShotY,-1);
   const highBlocked=!hit(highShotY,1)&&!hit(highShotY,-1);
   if(dispatch)locks[0].done=true;
   else if(!cell)relays[0].done=true;
   const openHighHits=hit(highShotY,1);
   JSON.stringify({moved,lowBlocked,highBlocked,openHighHits})`));
  const cellStage=stage==='out-of-the-cell';
  assert.deepEqual(result,{moved:[false,cellStage],lowBlocked:true,highBlocked:!cellStage,openHighHits:cellStage},stage);
 }
});

test('the exit key is the final pickup and is required in every level',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const result=JSON.parse(run(`start();guards=[];
   player.x=exitKeyX;update(0);
   const earlyKeyIgnored=!exitKeyFound;
   if(cell){collectedSupplies.add(0);fuseFound=powerRestored=packageFound=true;}
   else{transmit=4;relays.forEach(relay=>relay.done=true);locks.forEach(lock=>lock.done=true);}
   const waitsForDrop=dispatch?missionTarget().hint==='DROP BOX':true;
   if(dispatch){
    player.x=exitKeyX;update(0);
    if(exitKeyFound)throw Error('The key unlocked before the dispatch was delivered.');
    player.x=dispatchDropX;update(0);
    if(!dispatchDelivered||state!=='playing'||!(exitX<exitKeyX&&exitKeyX<dispatchDropX&&exitX===startX)){
     throw Error('The drop box must unlock the key before the return to the starting door.');
    }
   }
   player.x=exitX;update(0);
   const locked=state==='playing'&&missionTarget().hint==='EXIT KEY';
   player.x=exitKeyX;update(0);
   const collected=exitKeyFound&&missionTarget().x===exitX;
   if(dispatch){player.x=dispatchDropX;update(0);}
   const stillPlaying=state==='playing';
   player.x=exitX;update(0);
   JSON.stringify({earlyKeyIgnored,waitsForDrop,locked,collected,stillPlaying,state})`));
  assert.deepEqual(result,{earlyKeyIgnored:true,waitsForDrop:true,locked:true,collected:true,stillPlaying:true,state:'won'},stage);
 }
});

test('Level 1 names ordinary destinations but never points to the secret package',()=>{
 const {run}=game('?stage=out-of-the-cell');
 const result=JSON.parse(run(`start();guards=[];
  const visit=x=>{player.x=x;update(0);};
  const route=[];
  for(const x of [supplies[0],cellFuseX,cellGeneratorX]){
   route.push($('objective').textContent);
   visit(x);
  }
  visit(routeEnd);
  const hidden=missionTarget().hideMarker&&missionTarget().x===undefined&&$('hint').hidden
    &&$('objective').textContent==='Find the secret package';
  const clear=!crates.some(x=>Math.abs(x-secretPackageX)<70);
  visit(secretPackageX);
  const needsJump=!packageFound;
  player.y=60;update(0);
  route.push($('objective').textContent);
  visit(exitKeyX);
  route.push($('objective').textContent);
  reset();
  JSON.stringify({route,hidden,clear,needsJump,reset:!packageFound&&!powerRestored&&!fuseFound&&!collectedSupplies.size})`));
 assert.deepEqual(result,{route:['Recover the ribbon kit · Intake','Pick up the fuse · Boilers',
  'Start the generator · Toy shop','Find the exit key · Rail yard','Return to the exit · Intake'],
  hidden:true,clear:true,needsJump:true,reset:true});
});

test('collecting the order pages triggers one alarm reinforcement',()=>{
 const {run}=game();
 const result=JSON.parse(run(`start();guards=[];documents[0].pages[0].found=true;
 player.x=documents[0].pages.at(-1).x;update(.02);update(.02);
 JSON.stringify({found:documents[0].found,reinforcements:guards.length,notice:alarmNotice>0})`));
 assert.deepEqual(result,{found:true,reinforcements:1,notice:true});
});

test('completion reports total fired shots after resupply, not net magazine use',()=>{
 const origin='http://127.0.0.1:18764', {host,listeners,run}=game(`?charges=2&parentOrigin=${encodeURIComponent(origin)}`);
 listeners.message({source:host,origin,data:{type:'trent:init',version:1,runId:'refill'}});
 run(`start();shotsUsed=19;ammo=12;overlay('won','won','won','continue');$('action').onclick()`);
 assert.equal(host.messages[1].message.chargesUsed,19);
});

test('empty taps and cancelled touches cannot prevent hiding or fire after resupply',()=>{
 for(const end of ['pointerup','pointercancel','lostpointercapture']){
  const {run,elements}=game('?charges=2');
  run(`start();guards=[];ammo=0;player.x=420;keys.add('s')`);
  const event={pointerId:1,clientX:50,clientY:50};
  elements.fire.handlers.pointerdown(event);elements.fire.handlers[end](event);
  const result=JSON.parse(run(`update(.02);const hidden=player.hidden;player.x=300;keys.clear();update(.02);JSON.stringify({hidden,ammo,shotsUsed,queued:fireQueued})`));
  assert.deepEqual(result,{hidden:true,ammo:2,shotsUsed:0,queued:false},end);
 }
});

test('a short valid tap fires once, while cancellation and cooldown taps do not queue later shots',()=>{
 const {run,elements}=game();
 const event={pointerId:1,clientX:50,clientY:50};
 run('start();guards=[]');
 elements.fire.handlers.pointerdown(event);elements.fire.handlers.pointerup(event);
 assert.equal(run('update(.02);shotsUsed'),1);
 elements.fire.handlers.pointerdown(event);elements.fire.handlers.pointerup(event);
 assert.equal(run('update(.4);shotsUsed'),1);
 elements.fire.handlers.pointerdown(event);elements.fire.handlers.pointercancel(event);
 assert.equal(run('update(.02);shotsUsed'),1);
});

test('ribbon shots follow Buddy’s facing at a constant height with no automatic aim',()=>{
 const {run}=game();
 const result=JSON.parse(run(`start();
  guards=[{x:180,home:180,hp:2,dir:-1,cooldown:10}];
  player.face=-1;queueFire();update(.02);
  const behind=[player.face,shots[0].vx,shots[0].y];
  guards=[];shots=[];nextShot=0;
  sticks.move.x=.6;sticks.move.y=-.8;queueFire();update(.02);
  const diagonal=[player.face,shots[0].vx,shots[0].y];
  shots=[];nextShot=0;
  sticks.move.x=0;sticks.move.y=1;queueFire();update(.02);
  const duck=[player.face,shots[0].vx,shots[0].y,player.ducking];
  update(.1);
  JSON.stringify({behind,diagonal,duck,stillHorizontal:shots[0].y===394})`));
 assert.deepEqual(result,{behind:[-1,-560,394],diagonal:[1,560,394],duck:[1,560,394,true],stillHorizontal:true});
});

test('alarm bells need a jump and boxes block the ground',()=>{
 const {run}=game();
 const result=JSON.parse(run(`start();guards=[{x:500,home:500,hp:2,dir:-1,stun:0,attack:0,cooldown:0}];player.x=400;player.y=0;update(.02);const cooldown=guards[0].cooldown;
  guards=[];documents[0].found=true;documents[0].pages.forEach(p=>p.found=true);
  player.x=relays[0].x;player.y=0;player.vy=0;update(.02);const grounded=!relays[0].done;
  player.vy=760;for(let n=0;n<40;n++)update(.02);const jumped=relays[0].done;
  player.y=0;player.vy=0;player.x=hurdles[0].x-90;keys.add('d');for(let n=0;n<40;n++)update(.02);
  const blocked=player.x<hurdles[0].x-hurdles[0].half;
  keys.clear();player.y=90;player.vy=0;player.x=hurdles[0].x;keys.add('d');update(.02);
  const cleared=player.x>hurdles[0].x;
  JSON.stringify({grounded,jumped,blocked,cleared,cooldown,alertedFire,calmFire})`));
 assert.equal(result.grounded,true);
 assert.equal(result.jumped,true);
 assert.equal(result.blocked,true);
 assert.equal(result.cleared,true);
 assert.equal(result.cooldown,0);
 assert.ok(Math.abs(result.alertedFire-3.5/1.3/1.25*2)<1e-12);
 assert.ok(Math.abs(result.calmFire-5/1.3/1.25*2)<1e-12);
});

test('rifle guards shoot sooner and then at half their previous rate in every level',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const shots=JSON.parse(run(`start();player.x=400;player.shield=60;
   guards=[{x:500,home:500,hp:2,kind:'rifleman',dir:-1,stun:0,attack:0,cooldown:0}];
   const fired=[];
   const shoot=fireGuardShot;
   fireGuardShot=guard=>{shoot(guard);fired.push({time:elapsed,height:guardShots.at(-1).y});};
   for(let tick=0;tick<1200&&fired.length<4;tick++)update(.01);
   JSON.stringify(fired)`));
  assert.deepEqual(shots.map(shot=>shot.height),[420,334,334,420],stage);
  assert.ok(Math.abs(shots[0].time-.37)<.02, JSON.stringify({stage,firstShot:shots[0].time}));
  const lowGap=shots[3].time-shots[0].time;
  const previousLowGap=stage==='the-last-dispatch'?3.5/1.3:2*3.5/1.3;
  assert.ok(Math.abs(lowGap-previousLowGap/1.25*2)<.04,JSON.stringify({stage,lowGap,previousLowGap}));
 }
});

test('rifles reacquire after an interrupted shot and chargers hold a committed run',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const result=JSON.parse(run(`start();player.x=405;
   const rifle={x:800,home:800,hp:2,kind:'rifleman',dir:-1,cooldown:0};
   guards=[rifle];update(.01);
   const aimed=rifle.windup>0;
   sticks.move.y=1;for(let n=0;n<51;n++)update(.01);
   const canceled=guardShots.length===0&&rifle.cooldown===0;
   sticks.move.y=0;update(.01);
   const reacquired=rifle.windup>0;
   for(let n=0;n<50;n++)update(.01);
   const fired=guardShots.length===1&&rifle.cooldown>0;
   player.x=130;
   const charger={x:1110,home:1000,hp:1,kind:'charger',dir:1,cooldown:0};
   guards=[charger];const path=[];
   for(let n=0;n<6;n++){update(.01);path.push(charger.x);}
   const patrol=path[0]===1090&&path.slice(1).every((x,i)=>x<path[i]);
   player.x=1350;
   const before=charger.x;update(.1);
   const chase=charger.chasing&&charger.x-before===14;
   player.x=300;update(.1);
   const holdsRun=charger.chasing&&charger.x-before===28;
   JSON.stringify({aimed,canceled,reacquired,fired,patrol,chase,holdsRun})`));
  assert.deepEqual(result,{aimed:true,canceled:true,reacquired:true,fired:true,patrol:true,chase:true,holdsRun:true},stage);
 }
});

test('rifles spawn clear of cover and chargers run past after reaching melee range',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const result=JSON.parse(run(`start();
   const riflesClear=guards.filter(g=>g.kind==='rifleman').every(g=>lowCover.every(box=>Math.abs(g.x-box.x)>box.half));
   const rifle={x:800,home:800,hp:2,kind:'rifleman',dir:-1,cooldown:0};
   guards=[rifle];player.x=450;update(.01);
   player.x=300;for(let n=0;n<40;n++)update(.01);
   const committedShot=rifle.hasFired;
   const charger={x:630,home:630,hp:1,kind:'charger',dir:-1,cooldown:0};
   guards=[charger];player.x=500;
   for(let n=0;n<70;n++)update(.01);
   const reach=Math.abs(charger.x-player.x-32)<.02&&charger.straight;
   for(let n=0;n<40;n++)update(.01);
   const ranPast=charger.x<player.x&&!charger.straight;
   JSON.stringify({riflesClear,committedShot,reach,ranPast})`));
  assert.deepEqual(result,{riflesClear:true,committedShot:true,reach:true,ranPast:true},stage);
 }
});

test('defeated guards return only when their defeat and patrol positions leave the view',()=>{
 for(const stage of ['', 'out-of-the-cell', 'the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const result=JSON.parse(run(`start();W=960;
   const guard={x:500,home:950,hp:1,dir:-1,kind:'charger',stun:0,attack:0,cooldown:1};
   guards=[guard];shots=[{x:500,y:400,vx:0,vy:0}];update(.02);
   const defeated=guard.hp<=0&&wraps.length===1;
   player.x=supplies[0];update(.02);
   for(let tick=0;tick<125;tick++)update(.02);
   const afterPickup=guard.hp<=0&&wraps.length===1&&collectedSupplies.has(0);
   camera=630;updateDefeatedGuards(0);
   const stillInView=guard.hp<=0&&wraps.length===1;
   if(dispatch)wraps[0].age=0;
   camera=1100;updateDefeatedGuards(0);
   const respawned=guard.hp===1&&guard.x===guard.home&&wraps.length===0;
   JSON.stringify({defeated,afterPickup,stillInView,respawned})`));
  assert.deepEqual(result,{defeated:true,afterPickup:true,stillInView:true,respawned:true},stage);
 }
});

test('low frame rates advance real time in small steps and bound long stalls',()=>{
 const {run}=game();
 const result=JSON.parse(run(`start();guards=[];render=()=>{};keys.add('d');last=0;
 frame(1000);frame(1050);const at20={elapsed,x:player.x};
 frame(1150);const at10={elapsed,x:player.x};
 frame(2150);JSON.stringify({at20,at10,stalled:{elapsed,x:player.x}})`));
 assert.ok(Math.abs(result.at20.elapsed-.05)<1e-9);
 assert.ok(Math.abs(result.at20.x-114.25)<1e-9);
 assert.ok(Math.abs(result.at10.elapsed-.15)<1e-9);
 assert.ok(Math.abs(result.at10.x-142.75)<1e-9);
 assert.ok(Math.abs(result.stalled.elapsed-.4)<1e-9);
 assert.ok(Math.abs(result.stalled.x-214)<1e-9);
});

test('Buddy walks through both sides of every doorway, preserving the mission',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  const crossings=run(`start(); powerRestored=true; guards=[]; relays.forEach(r=>r.done=true);locks.forEach(l=>l.done=true);
    let crossings=0;
    for(const direction of [1,-1]){
     for(const edge of direction>0?roomEdges:[...roomEdges].reverse()){
      player.x=edge-direction*21;
      const room=roomAt(player.x);
      keys.add(direction>0?'d':'a');update(.02);keys.clear();
      if(!passage||roomAt(player.x)!==room)throw Error('Expected walk into door at '+edge);
      for(let n=0;n<62;n++)update(.02);
      if(passage||roomAt(player.x)!==room+direction)throw Error('Incorrect room after '+edge);
      crossings++;
     }
    }
    crossings`);
  assert.equal(crossings,stage?8:12);
 }
});
test('hearts refill only the room Buddy re-enters, once per visit on all three levels',()=>{
 for(const stage of ['out-of-the-cell','','the-last-dispatch']){
  const {run}=game('?stage='+stage);
  run(`start();guards=[];player.shield=100;
   const first=lifePickups[0],other=lifePickups[1];
   other.found=true;
   const travel=to=>{
    enterDoor(player.x,to,Math.sign(to-player.x));
    while(passage)update(.02);
   };
   for(let visit=0;visit<3;visit++){
    player.x=first.x;player.hp=1;
    update(.02);update(.02);
    if(!first.found||player.hp!==2)throw Error('Expected one heart on visit '+visit);
    travel(roomEdges[0]+68);
    if(!first.found)throw Error('Heart returned before re-entry');
    other.found=true;
    travel(roomEdges[0]-68);
    if(first.found||!other.found)throw Error('Wrong room refreshed');
   }`);
 }
});
test('return passage is an optional route back to intake after the key',()=>{
 const {run}=game('?stage=out-of-the-cell');
 assert.equal(run(`start();guards=[];player.x=5760;takeShortcut();!!passage`),false);
 assert.equal(run(`exitKeyFound=packageFound=true;takeShortcut();for(let n=0;n<64;n++)update(.02);
  roomAt(player.x)===0 && exitKeyFound && packageFound && !passage`),true);
});

test('Out of the Cell can be completed on foot using the intake shortcut',()=>{
 const {run}=game('?stage=out-of-the-cell&charges=4&ribbon=enchanted');
 const journey=JSON.parse(run(`start();let steps=0,usedPassage=false;
 while(state==='playing' && steps++<8000){
  keys.clear();sticks.move.y=0;
  const d=serviceDoor();
  const destination=d && roomAt(player.x)===3?d.x:missionTarget().x??secretPackageX;
  const dir=Math.sign(destination-player.x);
  if(d && roomAt(player.x)===3 && Math.abs(player.x-d.x)<32){
   sticks.move.y=-1;usedPassage=true;
  }else if(dir)keys.add(dir>0?'d':'a');
  if(hurdles.some(h=>Math.abs(h.x-player.x)<85 && Math.sign(h.x-player.x)===dir)
    ||(!packageFound&&Math.abs(player.x-secretPackageX)<80))keys.add('w');
  if(guards.some(g=>g.hp>0&&Math.sign(g.x-player.x)===dir&&Math.abs(g.x-player.x)<320)
     && !shots.length && elapsed>=nextShot&&player.y<8)keys.add(' ');
  update(.02);
 }
 JSON.stringify({state,packageFound,exitKeyFound,usedPassage})`));
 assert.deepEqual(journey,{state:'won',packageFound:true,exitKeyFound:true,usedPassage:true});
});


test('depot returns to the same checkpoint three times and resets on a fresh run',()=>{
 const {run}=game();
 run('start();shelfPost=player.x;Field.checkpoint()');
 for(const left of [2,1,0]){
  run('player.x+=100;player.dying=.81;update(.01)');
  assert.equal(run('state==="playing" && player.x===shelfPost'),true);
  assert.equal(run('Field.retriesLeft'),left);
 }
 run('player.dying=.81;update(.01)');
 assert.equal(run('state'),'lost');
 run('start()');
 assert.equal(run('Field.retriesLeft'),3);
 assert.equal(run('shelfPost'),0);
});
