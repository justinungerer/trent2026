'use strict';
// One art sheet shared across the campaign. Times are supplied by the level clock.
window.Front=(()=>{
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const art=new Image();art.src='../assets/war-scenes.webp';
 const sat=n=>Math.max(0,Math.min(1,n));
 const sound=(key,v=.58,pan=0)=>window.TrentSfx?.play(key,v,pan);
 function prop(c,id,x,y,w,angle=0){
  if(!art.naturalWidth||w<=0)return;
  const a=art.naturalWidth/4,b=art.naturalHeight/4;
  c.save();c.translate(x,y);c.rotate(still.matches?0:angle);
  c.drawImage(art,id%4*a+2,Math.floor(id/4)*b+2,a-4,b-4,-w/2,-w*.95,w,w);c.restore();
 }
 function light(c,x,y,r,p,color='255,140,46'){
  if(r<=0||p<=0)return;
  c.save();c.globalCompositeOperation='screen';c.globalAlpha*=sat(p);
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+color+',.95)');g.addColorStop(.34,'rgba('+color+',.41)');g.addColorStop(1,'rgba('+color+',0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
 }
 function fire(c,x,y,w,t){
  const clock=still.matches?0:t;
  c.save();c.globalAlpha*=.61;
  for(let i=0;i<5;i++){
   const u=(clock*.42+i*.2)%1;
   c.save();c.globalAlpha*=.7*(1-u);
   Winter.effect(c,0,3,x+u*w*.57,y-u*w*1.25,w*(.58+u*.6));
   c.restore();
  }
  c.restore();light(c,x,y,w*1.65,.55+.15*Math.sin(clock*13));
  Winter.effect(c,0,1+Math.floor(clock*9)%2,x,y+w*.18,w);
 }
 function fragments(c,x,y,w,t,brick=false){
  if(t<0||t>1.3||still.matches)return;
  c.save();c.globalAlpha*=sat((1.3-t)*3);
  for(let i=0;i<18;i++){
   const dx=Math.sin(i*13.6)*w*(.45+i*.05),dy=-w*(.46+(i*13%17)*.07);
   c.save();c.translate(x+dx*t,y+dy*t+w*2.1*t*t);c.rotate(i+t*dx*.1);
   if(brick&&art.naturalWidth){
     // Broken timbers from the painted station facade.
     const u=art.naturalWidth/4,v=art.naturalHeight/4;
     c.beginPath();c.moveTo(0,0);c.lineTo(.12*w,.009*w);c.lineTo(.08*w,.047*w);
     c.lineTo(.014*w,.038*w);c.closePath();c.clip();
     c.drawImage(art,(3.23+(i%5)*.092)*u,(.54+i%3*.055)*v,.096*u,.047*v,0,0,w*.12,w*.05);
   }else{
     c.fillStyle='#ffbf55';c.fillRect(0,0,w*.065,w*.014);
   }
   c.restore();
  }
  c.restore();light(c,x,y,w*3,1-t*2);
 }
 function ash(c,w,h,t,amount=1){
  if(still.matches)return;
  c.save();
  for(let i=0;i<28*amount;i++){
   const x=((i*.618+t*(.025+i%4*.013))%1)*w,y=((i*.371+t*(.055+i%5*.012))%1)*h;
   c.fillStyle=i%5?'#29212785':'#ffb350bc';c.fillRect(x,y,1+i%3,1+i%2);
  }
  const pass=t%22;
  if(pass>15 && pass<17 && w>h){
    c.save();c.globalAlpha=.64;
    Winter.effect(c,2,Math.floor(pass*10)%4,(pass-15)*w*.68-w*.18,h*(.38+.12*Math.cos(pass*3)),h*.23);
    c.restore();
  }
  // Near flakes drift faster, along the edges of the lens.
  for(let i=0;i<4;i++){
   const a=t*.25+i*.73;
   c.fillStyle='#f0decc35';c.beginPath();c.arc((i%2?.93:.06)*w+Math.sin(a*3)*w*.05,a%1*h,3+i,0,7);c.fill();
  }
  c.restore();
 }
 // Paint only behind active objects. Use the supplied scene clock so pausing
 // or repainting never advances the simulation or consumes its random numbers.
 const weather=new Image(), wisps=[];
 function air(c,id,x,y,w,h,alpha){
  if(alpha<=0)return;
  if(!weather.src){
   weather.decoding='async';
   weather.src='../assets/winter-air.webp';
  }
  if(!weather.complete || !weather.naturalWidth)return;
  let tile=wisps[id];
  if(!tile){
   tile=document.createElement('canvas');
   tile.width=tile.height=512;
   const g=tile.getContext('2d'), size=weather.naturalWidth/2;
   g.drawImage(weather,id%2*size,Math.floor(id/2)*size,size,size,0,0,512,512);
   // Feather the atlas boundaries before stretching mist across a landscape.
   const fade=g.createRadialGradient(256,256,140,256,256,256);
   fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
   g.globalCompositeOperation='destination-in';
   g.fillStyle=fade;g.fillRect(0,0,512,512);
   wisps[id]=tile;
  }
  c.save();c.globalAlpha*=sat(alpha);
  // Fog and spindrift only occupy the central strip. Skip the transparent rows.
  const inset=id===0?90:id===2?52:0;
  const height=h*(512-2*inset)/512;
  c.drawImage(tile,0,inset,512,512-2*inset,x-w/2,y-height/2,w,height);c.restore();
 }
 function drift(c,id,w,y,h,t,offset=0,alpha=.4){
  const shift=(still.matches?0:t*.036)-offset/w;
  for(let i=0;i<3;i++){
   const phase=shift+i*.56+.19;
   const x=(phase-1.68*Math.floor(phase/1.68)-.34)*w;
   const lift=(i-1)*.15+.055*Math.sin(phase*5);
   if(x>-.345*w && x<1.345*w)air(c,id,x,y+h*lift,w*.69,h*(1+i*.13),alpha);
  }
 }
 let curtain;
 function aurora(c,w,h,t,strength){
  if(!curtain){
   curtain=document.createElement('canvas');
   curtain.width=640;curtain.height=180;
   const g=curtain.getContext('2d');
   for(let x=0;x<640;x++){
    const y=92+30*Math.sin(x*.012)+10*Math.sin(x*.034)+4*Math.sin(x*.079);
    const band=g.createLinearGradient(0,y-112,0,y+33);
    band.addColorStop(0,'#536ad000');band.addColorStop(.36,'#8a75ff42');
    band.addColorStop(.65,'#2bcbbe99');band.addColorStop(.75,'#69ffd8bc');
    band.addColorStop(1,'#249bc100');
    g.globalAlpha=.68+.15*Math.sin(x*.17)+.08*Math.sin(x*1.31)+.08*Math.cos(x*.44);
    g.fillStyle=band;g.fillRect(x,0,1,180);
   }
  }
  const clock=still.matches?0:t;
  c.save();
  c.globalAlpha*=strength*(.89+.11*Math.sin(clock*.39));
  c.drawImage(curtain,w*(-.15+.14*Math.sin(clock*.073)),h*(-.09+.05*Math.cos(clock*.28)),w*1.3,h);
  c.restore();
 }
 // Shaft of light from a window or overhead fixture. The dust stays inside it.
 function shaft(c,x,y,dx,h,r,t,cool=false){
  const clock=still.matches?0:t;
  const rgb=cool?'167,213,255':'255,193,107';
  c.save();c.translate(x,y);c.transform(1,0,dx/h,1,0,0);
  const beam=c.createLinearGradient(0,0,0,h);
  beam.addColorStop(0,'rgba('+rgb+',.16)');
  beam.addColorStop(.57,'rgba('+rgb+',.075)');
  beam.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=beam;
  for(let i=0;i<4;i++){
   const a=r*(.23*i+.3);
   c.globalAlpha=i===0?.46:.2;
   c.beginPath();c.moveTo(-a*.24,0);c.lineTo(a*.24,0);c.lineTo(a,h);c.lineTo(-a,h);c.fill();
  }
  c.fillStyle=cool?'#dcf5ff':'#ffe7ac';
  for(let i=0;i<16;i++){
   const u=(clock*(.038+.009*(i%4))+i*.618)%1;
   c.globalAlpha=.62*Math.sin(u*Math.PI);
   const px=Math.sin(4.73*i+clock*.34)*r*(.14+u*.54);
   c.fillRect(px,u*h,h*.005,h*.005);
  }
  c.restore();
 }
 function coat(c,x,y,h,t,chapter,face=1,effort=false,cold=true){
  const wear=chapter/10,frost=sat(t/65)*.72;
  c.save();c.translate(x,y);c.scale(h*face,h);
  const alpha=c.globalAlpha;
  c.globalAlpha*=.35+.6*wear;
  Aftermath.wound(c,-.035,-.604,.038+.059*wear,wear);
  for(let i=0;i<chapter;i++){
   const a=Math.sin(9*i)*.062,b=-.31-i*.036;
   c.fillStyle=i%2?'#301913b0':'#271b16dd';c.fillRect(a,b,.04,.013);
   c.fillStyle='#ceac839c';c.fillRect(a,b+.013,.026,.006);
  }
  c.globalAlpha=cold?alpha*frost:0;c.fillStyle='#dbe7ed';
  for(let i=0;i<24;i++)c.fillRect(Math.sin(i*8)*.083*(i%2?1:1.6),(i%2?-.931:-.747)+Math.cos(i)*.018,.018,.012);
  c.restore();
  if(cold)Winter.vapor(c,x+face*h*.087,y-h*.81,t*(effort?1.9:1),h/107,face);
 }
 // Each interception belongs to its current mission. No extra HUD time.
 const sequence=Math.max(0,Math.min(2,(Number(new URLSearchParams(location.search).get('sequence'))||1)-1));
 const intercepts=[
   ['Cover the landing craft!', 'Riflemen on the ridge!', 'Hold the breach!'],
   ['A skier slipped the cordon.', 'He got past the relay patrol.', 'Stop that skier at the runway!'],
   ['The skier is airborne!', 'Our scouts lost him in the valley.', 'Ungerer is still flying!'],
   ['Watch the sidings for a handcar.', 'Ungerer is on the rails.', 'He made it through the tunnel!'],
   ['Look for a man and a bulldog.', 'Ungerer has reached the freight gate.', 'Lock the stable. He wants the reindeer.'],
   ['Secure the switch house.', 'Ungerer controls the points!', 'Stop his train!'],
   ['An elf is loose in the depot.', 'Search the records room.', 'Find the elf before he transmits!'],
   ['Ungerer is inside the perimeter.', 'Check the security doors.', 'Guard the prisoner wing!'],
   ['Santa is out of his cell!', 'Send the reserve to the gate.', 'Stop him in the yard!'],
   ['The workshop is running again.', 'Ungerer is on the wrapping line.', 'Keep that sleigh grounded!'],
   ['Ungerer is on the roofs.', 'He is crossing above the patrols.', 'All reserves to the last roof!']
 ];
 let lastCall=-1, transmission;
 function radio(ch,t){
  if(t<1){
    lastCall=-1;
    transmission?.remove();
    transmission=null;
  }
  if(t<=8 || t>=12 || lastCall===ch)return;
  const msg=intercepts[ch][sequence];
  {
   lastCall=ch;sound('depot-radio',.45);const line=transmission=document.createElement('div');
   line.textContent='RADIO   /   '+msg;
   line.style.cssText='position:fixed;pointer-events:none;z-index:9;left:50%;transform:translateX(-50%);padding:5px 8px;background:#101921df;color:#ffe3b1;border-left:2px solid #e5a151;font:600 clamp(11px,1.55vw,14px) Georgia;text-align:center;width:max-content;max-width:49vw;bottom:6%';
   if(ch===7)line.style.cssText+=';bottom:24%;max-width:45vw';
   if(ch===5){
     // Keep the message in the clear strip below the levers on short phones too.
     const controls=document.querySelector('.controls').getBoundingClientRect();
     line.style.cssText+=';padding:2px 6px;line-height:14px;max-width:92vw;bottom:'+(innerHeight-controls.top+2)+'px';
   }
   if(ch===1||ch===2)line.style.cssText+=';bottom:18%;max-width:75vw';
   document.body.appendChild(line);setTimeout(()=>line.remove(),3000);
  }
 }
 function cut(c,w,h,t,title){
  if(t<0||t>=1||still.matches)return;
  c.save();c.globalAlpha=sat(Math.min(t,1-t)*7);
  c.fillStyle='#05070a';c.fillRect(0,0,w,h*.11);c.fillRect(0,h*.85,w,h*.15);
  c.fillStyle='#ffe9be';c.textAlign='center';c.font='bold '+Math.max(13,h*.05)+'px Georgia';
  c.fillText(title,w*.5,h*.944,w*.86);c.restore();
 }
 return {air,drift,aurora,shaft,prop,light,fire,fragments,ash,coat,radio,sound,cut,still};
})();
