const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),hook=String.raw`
// Exercise ordinary impacts and exhausted retries without a random rescue.
mackRoll=()=>1;
window.testExpansion=()=>{
 beginRun();hurt=999;
 if(!crateBox().w||!snowballs()[0]?.r||!lanternBob().r||!ICE_PATCHES.length||!WIND_ZONES.length||!smokeList().length||
   !ROOF_BLOCKS.length||!SEARCHLIGHTS.length||!PLATFORMS.some(roof=>roof.cap)||!PLATFORMS.some(roof=>!roof.permanent))
  throw Error('Missing rooftop obstacle family');
 for(const zone of [...ICE_PATCHES,...WIND_ZONES])
   if(zone.x<zone.roof.x||zone.x+zone.w>zone.roof.x+zone.roof.w)throw Error('Terrain obstacle overhang');
 const count=eaves?4:flags?6:8;
 const oldWidth=eaves?5940:flags?8934:13500;
 const oldObstacles=eaves?32:flags?40:79;
 const obstacles=ROOF_BLOCKS.length+ICE_PATCHES.length+WIND_ZONES.length+LANTERNS.length+
   SNOW_ROUTES.length+SEARCHLIGHTS.length+smokeStacks.length+3; // crate and both icicles
 const originalWidth=oldWidth+count*820;
 const relayHazards=ROOF_BLOCKS.filter(b=>PLATFORMS[b.roof].relay).length+
   [...ICE_PATCHES,...WIND_ZONES].filter(zone=>zone.roof.relay).length+
   LANTERNS.filter(r=>r.relay).length+SNOW_ROUTES.filter(pair=>pair.from.relay).length;
 const addedLights=SEARCHLIGHTS.filter(l=>l.x>bellLanding.x+bellLanding.w).length;
 const originalObstacles=obstacles-relayHazards-addedLights;
 // The Eaves redistributes its terrain across the full platform list.
 // Pin both sections to the extended map's counts.
 if(eaves ? (originalObstacles!==48 || relayHazards!==5 || addedLights!==1)
          : escapeMode ? (LANTERNS.length!==14 || LANTERNS.some(r=>r.crossing) || obstacles!==117)
          : Math.abs(originalObstacles/originalWidth/(oldObstacles/oldWidth)-1)>.03)
   throw Error('Obstacle density changed '+JSON.stringify({obstacles,originalObstacles,originalWidth,relayHazards,addedLights}));
 if(crossings.sections.length!==count||crossings.width!==count*820)throw Error('Missing crossing');
 if(PLATFORMS.filter(r=>r.relay&&r.name.startsWith('Bell relay')).length!==count ||
    WORLD_W!==bellLanding.x+bellLanding.w+count/2*575+72+PLATFORMS[GOAL].w+24 ||
    relayHazards<count/2)throw Error('Incomplete bell tower extension');
 if(eaves)return {stage,width:WORLD_W};
 const scale=flags?2:4;
 if(WORLD_BOTTOM-WORLD_TOP!==1740*scale)throw Error('Wrong vertical size');
 for(const roof of expansion.authored)if(Math.abs(roof.y-roof.routeShift-(300+(roof.authoredY-300)*scale))>.01)throw Error('Roof not vertically repositioned');
 for(const item of objectives)if(!PLATFORMS.some(r=>Math.abs(r.y-item.y)<1&&item.x>=r.x&&item.x<=r.x+r.w))throw Error('Marker not on roof');
 if(flags&&(!crateBox().w||!snowballs()[0]?.r||smokeList().length!==2||!lanternBob().r))throw Error('Level 2 missing obstacle families');
 const smoke=smokeList(),icicles=[firstIcicle(),secondIcicle()];
 if(smoke.length!==2||Math.abs(smoke[0].x-smoke[1].x)<400)throw Error('Smoke stacks are too close together');
 if(smoke.some(stack=>icicles.some(ice=>Math.abs(stack.x-ice.x)<80)))throw Error('A smoke stack overlaps an icicle');
 for(const stack of smoke){
  if(!PLATFORMS.some(roof=>roof.y===stack.y&&stack.x-20>=roof.x&&stack.x+20<=roof.x+roof.w))
   throw Error('A smoke stack does not fit on its roof');
 }
 if(escapeMode){
  const a=smokeStacks[0].roof;
  a.destroyed=true;
  const remaining=smokeList();
  a.destroyed=false;
  if(remaining.length!==1||remaining[0].x!==smoke[1].x)throw Error('Bombing one stack removed both');
 }
 if(flags&&(PLATFORMS.filter(r=>!r.crossing&&!r.relay&&!r.goal).length!==expansion.authored.length+2||PLATFORMS.some(roof=>roof.permanent&&!roof.relay&&roof.w<250)))throw Error('Level 2 still contains narrow generated roofs');
 if(flags){
  for(const item of objectives){
   const blocked=PLATFORMS.some(r=>{
    if(!r.cap)return false;
    const x=capX(r);
    return item.x>x-10&&item.x<x+52&&item.y<=r.y+8&&item.y>r.y-r.chimneyHeight-8;
   });
   if(blocked)throw Error('A chimney blocks a flag');
  }
  const coach=PLATFORMS.find(r=>r.name==='Onward Coach house');
  const capTop=coach.y-coach.chimneyHeight;
  const above=PLATFORMS.filter(r=>r!==coach&&r.y<capTop&&r.x<capX(coach)+42&&r.x+r.w>capX(coach)).sort((a,b)=>b.y-a.y)[0];
  const gap=capTop-above.y;
  if(gap<70||gap>140)throw Error('Chimney step under the gutter is '+gap);
 }
 if(escapeMode){
  if(PLATFORMS.some(roof=>roof.permanent&&!roof.relay&&roof.w<230))throw Error('Level 3 still contains narrow permanent platforms');
  if(PLATFORMS.filter(roof=>!roof.permanent).length<8)throw Error('Level 3 needs bombable roof sections');
  const holes=PLATFORMS.filter(r=>!r.permanent);
  if(holes.filter(r=>r.crossing).length!==4)throw Error('Missing bombable crossing spans');
  for(const roof of holes){
   body.x=roof.x+roof.w/2;body.y=roof.y;stood=PLATFORMS.indexOf(roof);
   played=bombNext;updateBombing(0);
   if(!fallingBomb)throw Error('Bomb did not target roof');
   played=fallingBomb.due;updateBombing(0);
   if(!roof.destroyed)throw Error('Weak roof did not collapse');
  }
  if(PLATFORMS.some(r=>r.permanent&&r.destroyed))throw Error('Bomb destroyed permanent route');
  const windLantern=[];
  for(const roof of LANTERNS)if(WIND_ZONES.some(z=>z.roof===roof)&&!windLantern.includes(roof))windLantern.push(roof);
  if(windLantern.length!==1)throw Error('Wind and a lantern share '+windLantern.length+' roofs');
  const iceLanterns=LANTERNS.filter(r=>ICE_PATCHES.some(p=>p.roof===r)&&!WIND_ZONES.some(z=>z.roof===r));
  if(iceLanterns.length<6)throw Error('Lanterns were not moved over ice');
  for(const point of expansion.route)if(point.roof.destroyed)throw Error('Route broken after every weak roof destroyed');
 }
 return {stage:stage||'escape',width:WORLD_W,height:WORLD_BOTTOM-WORLD_TOP,platforms:PLATFORMS.length,route:expansion.route.length};
};
window.testAirRaid=()=>{
 if(!escapeMode)return;
 beginRun();
 const stack=PLATFORMS.find(r=>r.cap);
 body.x=capX(stack)+21;body.y=stack.y-stack.chimneyHeight;body.ground=true;
 hurt=0;played=16;rooftopAction(0);
 if(raid)throw Error('Targeted chimney');
 raid={x:body.x,y:body.y-40,start:played-2.3};
 rooftopAction(0);hitRoofHazard('smoke');
 if(state!=='play'||falls||!chimneyUnderfoot())throw Error('Chimney impact caused a fall');
 beginRun();played=16;hurt=0;rooftopAction(0);
 if(!raid||!openAir(raid.x,raid.y))throw Error('Raid outside open air');
 body.x=raid.x;body.y=raid.y+40;body.ground=false;
 played+=2.3;rooftopAction(0);
 if(state!=='falling'||falls!==1)throw Error('Missed airborne hit');
 return true;
};
window.testTierAndTracer=()=>{
 beginRun();
 const terraces=PLATFORMS.filter(r=>r.name==='Upper terrace'||r.name==='Lower terrace');
 if(eaves?terraces.length<5||!terraces.some(r=>r.cap):terraces.length!==0)throw Error('Unexpected terrace and chimney layout');
 for(const a of PLATFORMS)for(const b of PLATFORMS)
   if(a!==b&&Math.abs(a.y-b.y)<.001&&Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.001)
     throw Error('Overlapping roof surfaces '+a.name+' / '+b.name);
 {
   const gap=PLATFORMS.find(r=>r.section&&!r.permanent&&r.w>72&&PLATFORMS.some(other=>other.permanentRoute&&other.y===r.y&&Math.abs(other.x-r.x-r.w)<.001));
   if(!gap)throw Error('No hole between surviving roof sections');
   body.x=gap.x+gap.w/2;body.y=gap.y;body.vx=body.vy=0;body.ground=true;
   stood=PLATFORMS.indexOf(gap);played=bombNext;updateBombing(0);
   if(!fallingBomb||fallingBomb.roof!==gap)throw Error('Bomb did not target one section');
   played=fallingBomb.due;updateBombing(0);
   for(let i=0;i<5;i++)update(.02);
   if(!gap.destroyed||body.y<=gap.y||falls)throw Error('Bomb hole did not allow Trent to fall through');
 }
 return {terraces:terraces.length,bombHole:true};
};
window.testSearchlightContact=()=>{
 beginRun();
 if(document.getElementById('gunfire-warning'))throw Error('Gunfire warning is still on the page');
 hurt=999;bombNext=Infinity;fallingBomb=null;
 const before=falls;
 for(let i=0;i<40;i++)update(.05);
 if(falls!==before)throw Error('A searchlight caused a fall');
 const light=SEARCHLIGHTS[0];played=(8-light.phase%8)%8;
 if(!searchlightState(light).active)throw Error('Searchlight did not start its sweep');
 played+=3;
 for(let i=0;i<50;i++){if(searchlightState(light).active)throw Error('Searchlight break shorter than five seconds');played+=.0999;}
 return {noGunfire:true,fiveSecondBreak:true};
};
window.testSidePaths=()=>{
 if(!escapeMode)return;
 beginRun();hurt=999;bombNext=nextRaid=Infinity;
 // Take the side paths with no grabs or double jumps, even after all bomb gaps open.
 for(const roof of PLATFORMS)if(!roof.permanent)roof.destroyed=true;
 for(const c of crossings.sections){
  const start=c.up?c.base:c.crest;
  placeOn(PLATFORMS.indexOf(start),999);
  body.x=c.up?c.x+48:start.x+start.w-36;
  const path=c.up?[...c.sidePath,c.step,c.crest].filter(Boolean):[...c.sidePath,c.base];
  for(const [i,r] of path.entries()){
   let aim=r.x+r.w*(c.lateTurn && i===1 ? .83:.57);
   if(!c.up)aim=c.x+[737,792][i];
   else if(r===c.turn)aim=c.x+(c.lateTurn?445:350);
   else if(r===c.crest)aim=c.x+(c.step?540:447);
   if(c.up)requestJump();
   let landed=false;
   for(let n=0;n<115;n++){
    const dx=aim-body.x-body.vx*.085;
    held.left=dx < -6;held.right=dx > 6;
    update(1/60);
    if(body.ground && PLATFORMS[stood]===r){landed=true;break;}
   }
   if(!landed)throw Error(c.base.name+' step '+i+' failed on '+PLATFORMS[stood].name+' at '+(body.x-c.x)+','+(c.base.y-body.y));
  }
 }
 return true;
};
window.testCrossings=()=>{
 beginRun();hurt=999;bombNext=nextRaid=Infinity;
 let climbs=0, drops=0;
 for(const c of crossings.sections){
  const dir=c.up?1:-1;
  const index=r=>PLATFORMS.indexOf(r);
  function reach(target,satisfied,action){
   for(let n=0;n<240;n++){
    if(satisfied())return;
    held.left=held.right=held.climb=held.down=false;
    action(n);
    update(1/60);
    if(state!=='play')break;
   }
   throw Error(c.base.name+' failed '+target+' at '+Math.round(body.x)+','+Math.round(body.y)+' stood '+stood+' climbing '+body.climbing);
  }
  function aim(x){
   const dx=x-body.x-body.vx*.085;
   held.left=dx < -6; held.right=dx > 6;
  }
  function climb(r){
   reach('climb',()=>chimneyUnderfoot()===r,()=>{
    held.climb=true;
    if(!body.climbing)aim(capX(r)+21);
   });
   climbs++;
  }
  function jump(r,offset){
   reach('jump to '+index(r),()=>body.ground&&stood===index(r),n=>{
    if(!n)requestJump();
    aim(r.x+(dir>0?offset:r.w-offset));
   });
  }
  placeOn(index(c.base),999);
  climb(c.base);jump(c.turn,c.lateTurn?46:c.turn.w-52);
  climb(c.turn);jump(c.step||c.crest,c.lateTurn?c.step.w-46:48);
  if(c.step)jump(c.crest,46);
  // Walk off each lip, steering back onto the next ledge if needed.
  const path=[c.crest,c.step,c.turn,c.base].filter(Boolean);
  for(let i=1;i<path.length;i++){
   const from=path[i-1],to=path[i];
   reach('drop to '+index(to),()=>body.ground&&stood===index(to),()=>{
    if(chimneyUnderfoot()===from||body.climbing){held.down=true;return;}
    const side=from===(c.lateTurn?c.step:c.turn)?dir:-dir;
    const edge=side>0?from.x+from.w:from.x;
    aim(edge+side*(side===dir?22:c.lateTurn&&from===c.turn?66:48));
   });
   drops++;
  }
 }
 return {climbs,drops};
};
window.testRoutePhysics=()=>{
 // Find a route leg by leg so the player must be able to leave each pickup.
 // Isolate geometry from timed damage and remove every bombable section.
 beginRun();
 PLATFORMS.forEach(r=>{if(!r.permanent)r.destroyed=true});
 bombNext=nextRaid=Infinity;
 const permanent=PLATFORMS.map((r,i)=>({r,i})).filter(p=>p.r.permanent);
 let trials=0;
 function path(start,destination){
  const reached=new Set([start]),queue=[start],steps={[start]:[]};
  for(let q=0;q<queue.length;q++){
   const source=PLATFORMS[queue[q]];
   const candidates=permanent.filter(({i,r})=>!reached.has(i)&&
    r.y-source.y>=-190-(source.cap?source.chimneyHeight:0)&&r.y-source.y<=900&&
    Math.max(source.x-(r.x+r.w),r.x-(source.x+source.w),0)<270)
    .sort((a,b)=>Math.abs(a.r.y-source.y)+Math.abs(a.r.x-source.x)-Math.abs(b.r.y-source.y)-Math.abs(b.r.x-source.x)).slice(0,24);
   for(const {r:target} of candidates){
    for(const variant of [0,1]){
     trials++;state='play';falls=0;placeOn(queue[q],999);fallingBomb=null;
     const center=target.x+target.w/2;
     const downOverlap=target.y>source.y&&target.x<source.x+source.w&&target.x+target.w>source.x;
     const outward=variant||target.x+target.w>source.x+source.w?1:-1;
     const useStack=source.cap&&target.y-source.y < -190;
     body.x=downOverlap?(outward>0?source.x+source.w-18:source.x+18):clamp(center,source.x+18,source.x+source.w-18);
     if(useStack)body.x=capX(source)+21;
     body.y=source.y;body.ground=true;
     held.left=held.right=held.climb=false;
     if(!downOverlap&&!useStack)requestJump();
     let second=false,departed=false,capJump=false;
     for(let tick=0;tick<440;tick++){
      let aim=center;
      if(downOverlap&&body.y<source.y+18)aim=outward>0?source.x+source.w+30:source.x-30;
      const dx=aim-body.x-body.vx*.1;held.left=dx<-10;held.right=dx>10;
      if(!downOverlap&&!second&&!body.ground&&!body.climbing&&body.vy>-70){requestJump();second=true;}
      held.climb=(useStack&&!capJump)||body.climbing||(!escapeMode&&!!nearChimney());
      if(body.ground&&!capJump&&(escapeMode?chimneyUnderfoot():body.y<source.y-10)){
       held.climb=false;requestJump();second=false;capJump=true;
      }
      played+=.01;update(.01);
      if(!body.ground||stood!==queue[q])departed=true;
      if(departed&&body.ground&&stood!==queue[q]&&PLATFORMS[stood].permanent){
       if(!reached.has(stood)){
        reached.add(stood);queue.push(stood);steps[stood]=steps[queue[q]].concat(stood);
       }
       if(reached.has(destination))return steps[destination];
       break;
      }
      if(falls)break;
     }
    }
   }
  }
  throw Error('No permanent route from '+start+' to '+destination+' after '+trials+' trials');
 }
 const stops=objectives.map(o=>PLATFORMS.findIndex(r=>r.y===o.y&&o.x>=r.x&&o.x<=r.x+r.w));
 const route=[0];
 for(const stop of [...stops,PLATFORMS.indexOf(bellLanding)])route.push(...path(route[route.length-1],stop));
 const added=path(route[route.length-1],GOAL);
 if(!added.includes(GOAL))throw Error('No permanent route over the new relay roofs');
 let ascent=0,descent=0;
 for(let i=1;i<route.length;i++){
  const dy=PLATFORMS[route[i]].y-PLATFORMS[route[i-1]].y;
  ascent+=Math.max(0,-dy);descent+=Math.max(0,dy);
 }
 // Same search on the prior maps. Measure changes in roof elevation, not jump arcs.
 const [oldUp,oldDown]=eaves?[1719,1658]:flags?[1916,1794]:[2120,1960];
 if([ascent/oldUp,descent/oldDown].some(r=>r<1.9||r>2.1))
  throw Error('Expected roughly twice the vertical travel, got '+JSON.stringify({ascent,descent,route}));
 return {trials,ascent,descent};
};
window.testIncomingBoxingDamage=()=>{
 if(!escapeMode)return;
 const results=[];
 const combinations=[
  {attack:'left',loss:1},
  {attack:'right',loss:1},
  {attack:'straight',loss:1},
  {attack:'upper',loss:2},
  {attack:'left',dodge:1,loss:0},
  {attack:'right',dodge:-1,loss:0},
  {attack:'left',dodge:-1,loss:1},
  {attack:'upper',dodge:1,loss:0},
  {attack:'straight',block:true,loss:0},
  {attack:'right',block:true,loss:0},
  {attack:'upper',block:true,stamina:0,loss:0},
  {attack:'upper',dodge:1,stamina:0,loss:0}
 ];
 for(const sample of combinations){
  beginRun();body.x=GUARD_X;body.y=PLATFORMS[GOAL].y;checkBoarding();finishEncounter();fight.begin();
  const bout=fight.state();
  bout.phase='tell';bout.attack=sample.attack;bout.timer=.12;
  if(sample.stamina===0)bout.stamina=0;
  if(sample.dodge)fight.dodge(sample.dodge);
  if(sample.block)bout.block=true;
  for(let i=0;i<8;i++)fight.update(.02);
  if(bout.max-bout.hp!==sample.loss)throw Error('Unexpected damage for '+JSON.stringify(sample));
  const badge=document.getElementById('box-player-hit');
  if(sample.loss&&(badge.hidden||badge.textContent!=='−'+sample.loss+' HP'))throw Error('Player damage feedback was not shown');
  if(!sample.loss&&!badge.hidden)throw Error('Damage feedback shown for a successful defense');
  const expectedBlur=sample.loss ? {straight:1,left:2,right:2,upper:3}[sample.attack] : 0;
  if(bout.hitVisionDuration!==expectedBlur)throw Error('Incorrect blur duration for '+JSON.stringify(sample));
  render(0);
  if(Boolean(canvas.style.filter)!==Boolean(expectedBlur))throw Error('Blur rendered without a hit or missing after impact');
  if(expectedBlur){
   bout.phase='stun';bout.timer=5;
   fight.update(bout.hitVision-.05);
   render(0);
   if(!canvas.style.filter)throw Error('Blur ended early');
   fight.update(.06);
   render(0);
   if(canvas.style.filter)throw Error('Blur persisted after the hit effect ended');
  }
  results.push(sample);
 }
 return {attackAndDefenseCases:results.length};
};
window.testBoxing=()=>{
 if(!escapeMode)return;
 beginRun();body.x=GUARD_X;body.y=PLATFORMS[GOAL].y;checkBoarding();
 if(!finalFightOnly){
   if(state!=='encounter'||encounter.hidden)throw Error('Missing encounter film');
   skipFilm.click();
 }else if(!encounter.hidden)throw Error('Practice should skip the encounter film');
 if(state!=='boxing'||fight.state().mode!=='intro')throw Error('Guard contact did not start boxing intro');
 fight.begin();let bout=fight.state(),guardHp=bout.enemy;
 const tap=(button)=>document.getElementById(button).click();
 const step=(ticks)=>{for(let i=0;i<ticks;i++)fight.update(.02);};
 const heldGuard=()=>{bout.phase='guard';bout.timer=8;};
 heldGuard();
 tap('box-uppercut');step(12);
 if(bout.punch||bout.stars||bout.enemy!==guardHp)throw Error('Uppercut available before three clean hits');
 tap('box-punch-left');step(16);
 if(bout.enemy!==guardHp||!bout.cue.startsWith('He dodged'))throw Error('First covered punch was not dodged');
 tap('box-punch-left');step(16);
 if(bout.enemy!==guardHp||!bout.cue.startsWith('He dodged'))throw Error('Second covered punch was not dodged');
 tap('box-punch-right');step(19);
 if(bout.enemy!==guardHp-6||bout.punchStreak!==1)throw Error('Open right punch did not deal double damage');
 tap('box-punch-left');step(16);
 if(bout.punchStreak||bout.stars)throw Error('A missed punch did not reset the streak');
 tap('box-punch-right');step(19);
 bout.phase='tell';bout.attack='left';bout.timer=.02;step(2);
 if(bout.punchStreak||bout.stars||bout.hp!==bout.max-1)throw Error('An incoming hit did not reset the streak');
 heldGuard();
 tap('box-punch-right');step(19);
 const adaptedHp=bout.enemy;
 tap('box-punch-right');step(19);
 if(bout.enemy!==adaptedHp||bout.punchStreak||bout.sameSideHits!==3)throw Error('Fourth hit on a repeated side was not dodged');
 for(let hit=1;hit<=3;hit++){
  const rightOpen=document.getElementById('box-punch-right').classList.contains('open-side');
  tap(rightOpen?'box-punch-right':'box-punch-left');step(19);
  if(bout.stars!==Number(hit===3)||bout.punchStreak!==hit%3)throw Error('Uppercut charge did not match consecutive hit count '+hit);
 }
 const chargedHp=bout.enemy;
 tap('box-uppercut');step(12);
 if(bout.enemy!==chargedHp-18||bout.phase!=='stun'||bout.stars!==0||bout.timer!==3||bout.punchStreak)throw Error('Uppercut did not deal triple damage and stun');
 const trentHealth=bout.hp;
 step(12);
 for(let hit=1;hit<=4;hit++) { tap('box-punch-left');step(16); }
 if(bout.enemy!==chargedHp-34||bout.hp!==trentHealth||bout.phase!=='stun')throw Error('Repeated punches must land during the stun');
 while(bout.timer>.04)step(1);
 if(bout.phase!=='stun')throw Error('Stun ended before three seconds');
 step(3);
 if(bout.phase!=='guard'||bout.stunCooldown<2.95||bout.stunCooldown>3)throw Error('A three-second cooldown must start on waking');
 tap('box-punch-left');step(16);
 if(bout.enemy!==chargedHp-34||!bout.cue.startsWith('He dodged'))throw Error('Boss did not resume repeat-side dodges on waking');
 tap('box-punch-right');step(19);
 if(bout.enemy!==chargedHp-40||bout.lastImpact!=='right')throw Error('Adaptive guard did not leave the opposite side open');
 heldGuard();
 bout.stars=1;
 tap('box-uppercut');step(12);
 if(bout.enemy!==chargedHp-58||bout.phase==='stun'||bout.stunCooldown<=0)throw Error('Uppercut re-stunned the boss during cooldown');
 while(bout.stunCooldown>0)step(1);
 bout.stars=1;
 tap('box-uppercut');step(12);
 if(bout.phase!=='stun'||bout.timer!==3)throw Error('Uppercut did not stun after cooldown expired');
 let ticks=0,leftHits=0,rightHits=0,upperHits=0,previousHp=bout.enemy;
 while(fight.state().mode==='fight'&&ticks++<30000){
  bout=fight.state();
  if(bout.phase==='tell'&&bout.dodgeCool<=0&&bout.timer<.27)fight.dodge(bout.attack==='left'?1:-1);
  const dodgingTight=bout.phase==='tell'&&bout.timer<.46;
  if(!bout.punch&&bout.stamina>=17&&!dodgingTight){
   if(bout.stars&&bout.phase!=='stun'&&bout.dodgeTime===0)tap('box-uppercut');
   else if(bout.phase!=='tell'||bout.dodgeTime===0) {
    const rightOpen=document.getElementById('box-punch-right').classList.contains('open-side');
    tap(rightOpen?'box-punch-right':'box-punch-left');
   }
  }
  fight.update(.02);
  if(bout.enemy<previousHp){
   if(bout.lastImpact==='left')leftHits++;
   if(bout.lastImpact==='right')rightHits++;
   if(bout.lastImpact==='upper')upperHits++;
   previousHp=bout.enemy;
  }
 }
 if(bout.stains.length<upperHits || bout.stains[0].t>10 || bout.stains.length<33)throw Error('Ring stains did not survive all rounds');
 if(!leftHits||!rightHits||!upperHits)throw Error('Missing a successful hit type');
 const seconds=fight.state().time;
 if(fight.state().enemy!==0||seconds<80||seconds>190)throw Error('Bout balance or counters failed '+JSON.stringify({seconds,mode:fight.state().mode,hp:fight.state().hp,enemy:fight.state().enemy}));
 // Let the knockout and slow-motion replay finish before checking the handoff.
 for(let frame=0;frame<260&&state!=='win';frame++)fight.update(1/60);
 if(state!=='win'||!bossBeaten)throw Error('Defeating the guard did not win');
 beginRun();body.x=GUARD_X;body.y=PLATFORMS[GOAL].y;checkBoarding();finishEncounter();fight.begin();
 for(let i=0;i<10000&&fight.state().mode==='fight';i++)fight.update(.02);
 if(fight.state().mode!=='lost')throw Error('Cannot lose boss fight');
 fight.begin();if(fight.state().stains.length||fight.state().mat)throw Error('Ring was not cleaned on retry');
 if(fight.state().enemy!==guardHp||fight.state().hp!==fight.state().max||fight.state().time!==0||fight.state().stars||fight.state().punchStreak)throw Error('Retry is not a fresh continuous bout');
 document.getElementById('box-pause').click();const time=fight.state().time;fight.update(5);
 if(fight.state().time!==time)throw Error('Boxing pause failed');fight.begin();
 return {seconds,leftHits,rightHits,upperHits,continuous:true,fullRetry:true};
};
window.previewExpansion=()=>{
 beginRun();if(escapeMode){body.x=GUARD_X-190;body.y=PLATFORMS[GOAL].y;stood=GOAL;}
 else if(flags){body.x=objectives[0].x-200;body.y=objectives[0].y+200;}
 camSnap=true;render(.02);renderHud();
};
window.testTouchStep=(reset)=>{
 if(reset)beginRun();
 else for(let i=0;i<40;i++)update(.01);
 return body.x;
};
window.testTerrainHazards=()=>{
 const sample=(zone,time)=>{
  beginRun();hurt=999;bombNext=Infinity;
  body.x=zone.x+zone.w/2;body.y=zone.y;body.vx=body.vy=0;body.ground=true;
  stood=PLATFORMS.indexOf(zone.roof);visualTime=time;held.right=true;update(.04);
  return body.vx;
 };
 const ice=sample(ICE_PATCHES[0],0);
 const clear=sample(WIND_ZONES[0],0);
 const gust=sample(WIND_ZONES[0],3);
 if(!(ice>0&&ice<clear&&gust<0))throw Error('Terrain did not affect movement '+[ice,clear,gust]);
 return {ice,clear,gust};
};
window.testWideRoofStart=()=>{
 if(eaves)return;
 beginRun();held.right=true;
 for(let i=0;i<90;i++){played+=.01;update(.01);}
 held.right=false;
 if(body.x<290||stood!==0||falls)throw Error('Trent cannot walk across the starting roof '+body.x);
 return {x:Math.round(body.x),clear:true};
};
window.testLanternGuide=()=>{
 beginRun();
 const label=ctx.fillText.bind(ctx),rotate=ctx.rotate.bind(ctx);
 let shown,angle,labelX;
 ctx.fillText=(text,...args)=>{if(text==='LANTERN'){shown=true;labelX=args[0];}return label(text,...args);};
 ctx.rotate=value=>{angle=value;return rotate(value);};
 const sample=()=>{shown=false;angle=0;drawObjectiveGuides();return {shown,angle};};
 try{
  if(!eaves){if(sample().shown)throw Error('Lantern guide appeared on another level');return;}
  if(!sample().shown||labelX!==VIEW_W/2)throw Error('Lantern guide missing from the middle at start');
  body.x=SLEIGH_X;body.y=PLATFORMS[GOAL].y;
  checkBoarding();if(state!=='boarding')throw Error('Missing lantern did not block takeoff');
  document.getElementById('close-boarding').click();
  if(body.x!==SLEIGH_X)throw Error('Lantern guide moved the player');
  camX=body.x-310;camY=body.y-230;
  const distant=sample();
  if(!distant.shown||Math.cos(distant.angle)>=0)throw Error('Lantern guide did not point back across the roofs');
  const lantern=objectives[0];
  camX=lantern.x-VIEW_W/2;camY=lantern.y-VIEW_H/2-100;
  const nearby=sample();
  if(!nearby.shown||Math.sin(nearby.angle)<.99)throw Error('Lantern guide did not point down to the visible lantern');
  body.x=lantern.x;body.y=lantern.y;body.ground=true;stood=lantern.roof;
  update(0);
  if(!lantern.taken||sample().shown)throw Error('Lantern guide did not clear after pickup');
  body.x=SLEIGH_X;body.y=PLATFORMS[GOAL].y;checkBoarding();
  if(state!=='win')throw Error('Lantern did not unlock takeoff');
  beginRun();
  if(lantern.taken||!sample().shown||labelX!==VIEW_W/2)throw Error('Retry did not restore the centered lantern guide');
  return true;
 }finally{ctx.fillText=label;ctx.rotate=rotate;}
};
window.testFlagGuides=()=>{
 if(!flags)return;
 beginRun();
 resize();
 const draw=ctx.fillText.bind(ctx);
 let labels=[];
 ctx.fillText=(label,x,y)=>{if(label.startsWith('FLAG'))labels.push([label,x,y]);return draw(label,x,y);};
 try{
  drawObjectiveGuides();
  if(labels.length!==3||labels[0][0]!=='FLAG 1'||labels[1][0]!=='FLAG 2'||labels[2][0]!=='FLAG 3'||labels[0][1]+labels[1][1]+labels[2][1]!==VIEW_W*1.5||labels.some(label=>label[2]!==VIEW_H-26))
   throw Error('Flag guides did not appear at the bottom center at start');
  const bounds=canvas.getBoundingClientRect();
  const controlBounds=['left','right','climb','down','jump'].map(id=>document.getElementById(id).getBoundingClientRect());
  for(const [,x,y] of labels){
   const left=bounds.left+view.ox+(x-57)*view.s;
   const right=bounds.left+view.ox+(x+57)*view.s;
   const top=bounds.top+view.oy+(y-50)*view.s;
   const bottom=bounds.top+view.oy+(y+14)*view.s;
   if(bottom>bounds.bottom||controlBounds.some(rect=>left<rect.right&&right>rect.left&&top<rect.bottom&&bottom>rect.top))
    throw Error('Flag guide overlap or clipping: '+JSON.stringify({left,right,top,bottom,bounds,controlBounds}));
  }
  const flag=objectives[0];body.x=flag.x;body.y=flag.y;body.ground=true;update(0);
  labels=[];drawObjectiveGuides();
  if(labels.length!==2||labels[0][0]!=='FLAG 2'||labels[1][0]!=='FLAG 3'||labels[0][1]+labels[1][1]!==VIEW_W||labels.some(label=>label[2]!==VIEW_H-26))throw Error('Flag guides did not update after pickup');
  return true;
 }finally{ctx.fillText=draw;}
};
window.testFallProtection=()=>{
 beginRun();
 const finishImpact=()=>{
  if(state!=='falling'||!loseSheet.hidden)throw Error('A fall skipped the street impact');
  updateFall(FALL_IMPACT+.05);
  if(state!=='falling'||fallScene.time<FALL_IMPACT)throw Error('No street impact before resolution');
  updateFall(FALL_DURATION-FALL_IMPACT);
 };
 body.y=WORLD_BOTTOM;body.ground=false;update(0);
 finishImpact();
 if(falls!==1||hurt!==3)throw Error('A missed roof did not activate three seconds of protection');
 bombNext=Infinity;fallingBomb=null;
 for(let i=0;i<59;i++)update(0.05);
 const standInSnow=()=>{
  const ball=snowballs()[0];
  if(!(ball.r>0))throw Error('Snowball is not available');
  body.x=ball.x;body.y=ball.roofY-8;body.vx=body.vy=0;body.ground=true;
  update(0.02);
 };
 standInSnow();
 if(!(hurt>0&&hurt<0.06)||falls!==1)throw Error('A hazard landed before three seconds elapsed');
 const home=PLATFORMS[0];
 body.x=home.x+Math.min(40,home.w/2);body.y=home.y;body.vx=body.vy=0;body.ground=true;
 update(hurt+0.01);
 if(falls!==1||hurt!==0)throw Error('Protection did not expire clear of the snowball');
 standInSnow();
 finishImpact();
 if(falls!==2||hurt!==3)throw Error('A hit after three seconds did not fall and renew protection');
 body.y=WORLD_BOTTOM;body.ground=false;update(0);
 finishImpact();
 if(state!=='play'||falls!==3||hurt!==3)throw Error('Missing third roof retry');
 body.y=WORLD_BOTTOM;body.ground=false;update(0);
 finishImpact();
 if(state!=='lost')throw Error('Fourth fall did not open the game over screen');
 document.getElementById('retry-lose').click();
 if(state!=='play'||falls!==0||hurt!==3)throw Error('Game over did not grant protection on restart');
 return true;
};
window.testAutomaticGrab=()=>{
 for(const side of [-1,1]){
  beginRun();
  const roof=PLATFORMS.find(r=>r.cap&&r.w>180);
  const x=capX(roof);
  body.x=x+(side<0?-20:62);
  body.y=roof.y-65;
  body.ground=false;body.vy=0;
  held.right=side<0;held.left=side>0;
  for(let n=0;n<12&&!body.climbing;n++)update(1/60);
  if(!body.climbing||climbRoof!==roof)throw Error('No automatic chimney grab from side '+side);
  held.left=held.right=false;
  const height=body.y;
  update(.1);
  if(!body.climbing||body.y!==height)throw Error('Trent did not stay on the chimney');
  held.climb=true;update(.1);held.climb=false;
  if(body.y>=height)throw Error('Up did not climb after a grab');
  held.down=true;update(.15);held.down=false;
  if(body.y<=height)throw Error('Down did not descend after a grab');
 }
 return true;
};
window.testLanternDescent=()=>{
 if(!eaves)return;
 beginRun();
 const route=[PLATFORMS[2],...lanternDescent];
 const lantern=objectives[0];
 if(lantern.roof!==PLATFORMS.indexOf(route[3])||lantern.y!==route[3].y||
   route.some((roof,i)=>i>0&&roof.y-route[i-1].y!==82))
  throw Error('Lantern is not three tiers below the coach house');
 bombNext=Infinity;
 function walk(right){
  held.right=right;
  held.left=!right;
 }
 function reach(roof){
  const target=PLATFORMS.indexOf(roof);
  for(let n=0;n<120;n++){
   update(1/60);
   if(state!=='play'||falls)break;
   if(stood===target&&body.ground&&Math.abs(body.y-slopeTop(roof,body.x))<2)return;
  }
  throw Error('Could not reach '+roof.name+' at '+Math.round(body.x)+','+Math.round(body.y));
 }
 placeOn(2);
 body.x=route[0].x+route[0].w-26;
 for(let tier=1;tier<=3;tier++){
  walk(tier%2===1);
  reach(route[tier]);
 }
 for(let n=0;n<60&&!lantern.taken;n++)update(1/60);
 if(!lantern.taken)throw Error('Lantern could not be collected on the bottom tier');
 for(let tier=3;tier>=1;tier--){
  const right=tier%2===0;
  const roof=route[tier];
  const edge=right?roof.x+roof.w-25:roof.x+25;
  walk(right);
  for(let n=0;n<90&&(right?body.x<edge:body.x>edge);n++)update(1/60);
  if(!body.ground||body.y!==roof.y)throw Error('Lantern return lost its takeoff roof');
  requestJump();
  reach(route[tier-1]);
 }
 return {tiers:3,returned:lantern.taken};
};
window.testDownLook=()=>{
 beginRun();
 for(let i=0;i<20;i++) render(0.05);
 const y=body.y, before=camY;
 held.down=true; body.climbing=false;
 for(let i=0;i<40;i++){ update(0.05); render(0.05); }
 if(Math.abs(body.y-y)>2) throw Error('Looking down moved Trent');
 if(camY<before+120) throw Error('Looking down did not scroll the view');
 held.down=false;
 for(let i=0;i<50;i++){ update(0.05); render(0.05); }
 if(Math.abs(camY-before)>45) throw Error('The view stayed dropped after releasing down');
 if(!document.getElementById('down')) throw Error('Down control missing');
 const button=document.getElementById('left').getBoundingClientRect();
 if(button.width>60||button.height>60) throw Error('Move buttons are still too large');
 const cluster=document.querySelector('.move').getBoundingClientRect();
 if(cluster.width>130||cluster.height>190) throw Error('Move controls are still spread out');
 const caps=PLATFORMS.filter(r=>r.cap);
 if(caps.some(r=>{const x=capX(r); return x<r.x-1||x+42>r.x+r.w+1;})) throw Error('A chimney sits off its roof');
 const mids=caps.filter(r=>{const x=capX(r); return x>r.x+70&&x+42<r.x+r.w-70;});
 if(mids.length<4) throw Error('Expected chimneys in the middle of roofs');
 return {mids:mids.length};
};
window.testClimbDown=()=>{
 beginRun();
 const roof=PLATFORMS.find(r=>r.cap&&r.w>180);
 body.x=capX(roof)+21; body.y=roof.y; body.ground=true; body.vx=body.vy=0;
 stood=PLATFORMS.indexOf(roof);
 held.left=held.right=held.down=false; held.climb=true;
 for(let i=0;i<16;i++){ update(0.05); render(0.05); }
 const climbed=body.y;
 if(climbed>roof.y-20) throw Error('Up did not climb the chimney');
 held.climb=false; held.down=true;
 for(let i=0;i<16;i++){ update(0.05); render(0.05); }
 if(body.y<climbed+20) throw Error('Down did not climb down the chimney');
 held.down=false;
 return {climbed:Math.round(roof.y-climbed), dropped:Math.round(body.y-climbed)};
};
window.boxAssetsReady=()=>!fight||fight.ready();window.previewBoss=()=>{beginRun();state="boxing";fight.start();fight.begin();render(.02)};window.refreshPreview=()=>render(.02);
window.testFinalApproach=()=>{
 if(!escapeMode)return true;
 beginRun();
 const roof=PLATFORMS[GOAL];
 if(roof.w!==1260||GUARD_X-roof.x!==780||SLEIGH_X-roof.x!==880)
  throw Error('The extra roof length must be before the guard and sleigh');
 if(!roof.permanent||roof.cap||ROOF_BLOCKS.some(block=>block.roof===GOAL)||
   ICE_PATCHES.some(patch=>patch.roof===roof)||WIND_ZONES.some(zone=>zone.roof===roof)||
   LANTERNS.includes(roof)||SNOW_ROUTES.some(route=>route.from===roof||route.to===roof))
  throw Error('The final roof should be clear of hazards');
 placeOn(GOAL);
 body.x=roof.x+20;
 hurt=0;
 held.right=true;
 let visible=0;
 for(let frame=0;frame<300&&state==='play';frame++){
  played+=1/60;
  update(1/60);
  followCamera(1/60);
  if(GUARD_X-camX>0&&GUARD_X-camX<VIEW_W)visible++;
  if(falls||!body.ground)throw Error('The approach interrupted the run');
 }
 if(state!=='encounter'||visible<90)throw Error('The guard must be visible before the fight begins');
 return {roofWidth:roof.w,visibleSeconds:visible/60};
};
`;
(async()=>{const browser=await webkit.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await page.route('http://localhost/**',route=>{
  const pathname=new URL(route.request().url()).pathname,file=path.join(root,pathname.endsWith('/')?pathname+'index.html':pathname);
  if(pathname.endsWith('/chimney-road/game.js'))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(file,'utf8').replace(/\}\)\(\);\s*$/,hook+'})();')});
  if(/\.(mp3|wav)$/.test(pathname))return route.fulfill({status:204});
  return fs.existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404});
 });
 for(const stage of ['the-eaves','above-the-lanterns','']){
  await page.setViewportSize({width:390,height:844});
  await page.goto('http://localhost/chimney-road/?stage='+stage);
  await page.locator('#start').click();
  await page.setViewportSize({width:844,height:390});
  await page.locator('#start-sheet').waitFor({state:'hidden'});
  if(stage==='above-the-lanterns'){
   const start=await page.evaluate(()=>testTouchStep(true));
   await page.locator('#left').tap();
   const left=await page.evaluate(()=>testTouchStep());
   await page.locator('#right').tap();
   const right=await page.evaluate(()=>testTouchStep());
   assert.ok(left<start-10&&right>left+5,'quick on-screen taps must move Trent in either direction');
  }
  console.log('DOWN LOOK',await page.evaluate(()=>testDownLook()));
  console.log('CLIMB DOWN',await page.evaluate(()=>testClimbDown()));
  console.log('LANTERN GUIDE',await page.evaluate(()=>testLanternGuide()));
  console.log('FLAG GUIDES',await page.evaluate(()=>testFlagGuides()));
  console.log('FALL PROTECTION',await page.evaluate(()=>testFallProtection()));
  console.log('AUTO GRAB',await page.evaluate(()=>testAutomaticGrab()));
  console.log('LANTERN DESCENT',await page.evaluate(()=>testLanternDescent()));
  console.log('MAP',await page.evaluate(()=>testExpansion()));
  console.log('AIR RAID',await page.evaluate(()=>testAirRaid()));
  console.log('TIERS',await page.evaluate(()=>testTierAndTracer()));
  console.log('CONTACT',await page.evaluate(()=>testSearchlightContact()));
  console.log('TERRAIN',await page.evaluate(()=>testTerrainHazards()));
  console.log('STARTING ROOF',await page.evaluate(()=>testWideRoofStart()));
  if(!stage)assert.equal(await page.evaluate(()=>testSidePaths()),true);
  console.log('CROSSINGS',await page.evaluate(()=>testCrossings()));
  console.log('ROUTE',await page.evaluate(()=>testRoutePhysics()));
  console.log('FINAL APPROACH',await page.evaluate(()=>testFinalApproach()));
  console.log('INCOMING',await page.evaluate(()=>testIncomingBoxingDamage()));
  console.log('BOSS',await page.evaluate(()=>testBoxing()));
 }
 await page.setViewportSize({width:320,height:568});
 await page.goto('http://localhost/chimney-road/?stage=above-the-lanterns&sequence=1');
 await page.locator('#start').click();
 await page.setViewportSize({width:568,height:320});
 await page.locator('#start-sheet').waitFor({state:'hidden'});
 assert.equal(await page.evaluate(()=>testFlagGuides()),true);
 assert.equal(await page.evaluate(()=>testFallProtection()),true);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
