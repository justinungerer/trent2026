'use strict';
// Coordinates for marks are local to the caller's world, never screen snapshots.
window.Aftermath = (() => {
  const load = path => { const im = new Image(); im.src = '../'+path; return im; };
  const atlas = load('assets/aftermath.webp');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0,Math.min(1,n));
  const dot = (c,x,y,w,h,a,col) => {
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill();
  };
  function prop(c,id,x,bottom,w,angle=0){
    if(!atlas.naturalWidth || w<=0)return;
    const u=atlas.naturalWidth/3,v=atlas.naturalHeight/3;
    c.save();c.translate(x,bottom);c.rotate(angle);
    c.drawImage(atlas,id%3*u,Math.floor(id/3)*v,u,v,-w/2,-w*(id===1?.66:1),w,w);
    c.restore();
    return true;
  }
  function stain(c,x,y,r,age=5,water=false){
    if(age<0||r<=0)return;
    const soak=still.matches?1:clamp(age/(water?6:3));
    c.save();c.translate(x,y);
    c.scale(r*(.54+soak*.46),r*(water?.4:.21)*(.62+soak*.38));
    c.globalAlpha*=water?.53:.88;
    const ink=c.createRadialGradient(0,0,.08,0,0,1.15);
    ink.addColorStop(0,'#4e0811');ink.addColorStop(.55,'#821829c7');ink.addColorStop(1,'#91122300');
    c.fillStyle=ink;c.fillRect(-1.2,-1.2,2.4,2.4);
    for(let i=0;i<18;i++){
      const a=i*2.4,d=.13+i*.059;
      dot(c,Math.cos(a)*d,Math.sin(a)*d+(water&&!still.matches?.13*Math.sin(age*2+i):0),
        .22-i*.011,.18-i*.008,a,water?'#9614264a':'#580d19b0');
    }
    c.restore();
  }
  function footprint(c,x,y,angle,size,side){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);c.translate(0,side*5);
    dot(c,3,0,5,3,0,'#760e1fc9');
    dot(c,-5,0,2,2.6,0,'#540917bc');
    c.restore();
  }
  function spray(c,x,y,side,seconds,size=1,upper=false){
    if(seconds<0||seconds>.48||still.matches)return;
    c.save();c.translate(x,y);c.scale(size*(side||1),size);
    c.globalAlpha*=clamp((.48-seconds)*6);
    for(let i=0;i<19;i++){
      const vx=upper?Math.sin(i*7)*135:45+i*13,vy=upper?-180-i*10:-70+Math.sin(i*4)*152;
      const t=seconds;
      dot(c,vx*t,vy*t+490*t*t,2+i%5,1+i%3*.45,Math.atan2(vy+980*t,vx),i%3?'#8d0f1d':'#c43732');
    }
    c.restore();
  }
  function wound(c,x,y,size,severity=1){
    if(severity<=0)return;
    c.save();c.translate(x,y);c.scale(size,size);
    for(let i=0;i<Math.ceil(10*severity);i++)
      dot(c,Math.sin(i*5)*.34,Math.cos(i*7)*.26,.23,.10,i,i%3?'#570d18bf':'#a71a21db');
    c.restore();
  }
  function faceDamage(c,x,y,w,h,loss){
    if(loss<=0)return;
    c.save();c.translate(x,y);c.scale(w,h);
    if(loss>.22)dot(c,.68,.42,.139,.084,.19,'#46122999');
    if(loss>.46)dot(c,.34,.42,.135,.075,-.1,'#290f23ad');
    dot(c,.47,.72,.09,.022,-.12,'#7e1022');
    if(loss>.25)dot(c,.54,.64,.017,.079,-.08,'#84131a');
    if(loss>.6)dot(c,.42,.79,.015,.08,.09,'#690b19');
    if(loss>.75)wound(c,.72,.56,.2);
    c.restore();
  }
  const portraits={};
  function portrait(c,x,y,r,loss,who='trent'){
    const santa=who==='santa', buddy=who==='buddy';
    const pic=portraits[who] ||= load('assets/story-film-art/'+(santa?'camp-2':buddy?'cast-3':'wire-3')+'.webp');
    if(!pic.naturalWidth)return;
    c.save();c.translate(x,y);c.beginPath();c.arc(0,0,r,0,Math.PI*2);
    c.lineWidth=3;c.strokeStyle=loss>.65?'#cd5945':'#d7b57a';c.stroke();c.clip();
    const w=pic.naturalWidth,h=pic.naturalHeight;
    c.drawImage(pic,w*.16,h*(santa?.16:buddy?.07:.098),w*.68,w*.68,-r,-r,r*2,r*2);
    faceDamage(c,-r,-r,2*r,2*r,loss);
    c.restore();
  }
  function badge(node,loss,who){
    if(!node)return;
    let el=node.parentElement.querySelector('.damage-face');
    if(!el){
      el=document.createElement('img');el.alt='';el.className='damage-face';
      el.style.cssText='position:static;float:left;display:block;width:clamp(24px,4vw,38px);height:auto;aspect-ratio:1;margin-right:5px;background:none;pointer-events:none';
      el.setAttribute('aria-hidden','true');node.parentElement.prepend(el);
    }
    if(el.dataset.loss===String(loss))return;
    el.dataset.loss=loss;
    const buffer=document.createElement('canvas');buffer.width=buffer.height=112;const c=buffer.getContext('2d');portrait(c,56,56,52,loss,who);
    const pic=portraits[who||'trent'];
    if(pic.naturalWidth){el.src=buffer.toDataURL();el.dataset.loss=loss;}
    else pic.onload=()=>{delete el.dataset.loss;badge(node,loss,who);};
  }
  return {prop,stain,footprint,spray,wound,faceDamage,portrait,badge};
})();
