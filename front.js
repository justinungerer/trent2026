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
 return {prop,light,fire,fragments,ash,coat,radio,sound,cut,still};
})();
