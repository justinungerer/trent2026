'use strict';
// World-space effects. The host supplies its own clock, so pause also freezes scenery.
window.Winter = (()=>{
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const images=new Map();
  function image(file){
    if(!images.has(file)){
      const img=new Image();img.src='../'+file;images.set(file,img);
    }
    return images.get(file);
  }
  // Decode shared art before short-lived effects need their first frame.
  for(const link of document.querySelectorAll('link[rel="preload"][as="image"]')){
    const src=link.getAttribute('href');
    if(src.startsWith('../assets/winter-')||src.endsWith('/painted-bomb.webp')){
      image(src.slice(3)).decode?.().catch(()=>{});
    }
  }
  function mac(g,pose,x,y,size,flip=false){
    const gait=pose>=9 && pose<17, bark=pose>=17;
    const a=image('chapter-2/art/'+(gait?'painted-mac-stride':bark?'mac-duty':'mac-life')+'.webp');
    if(!a.naturalWidth)return;
    const cols=gait?4:bark?2:3, rows=gait||bark?2:3;
    const f=pose-(gait?9:bark?17:0),w=a.naturalWidth/cols,h=a.naturalHeight/rows;
    if(pose<9){
      const [sx,sy,sw,sh]=[[10,105,390,237],[414,42,387,300],[829,60,412,309],[6,425,378,325],[394,435,423,305],[823,405,423,338],[12,761,365,478],[383,766,433,385],[780,878,473,289]][pose];
      const scale=size/Math.max(sw,sh*.88);
      g.save();g.translate(x,y);if(flip)g.scale(-1,1);
      g.drawImage(a,sx,sy,sw,sh,-sw*scale/2,-sh*scale,sw*scale,sh*scale);
      g.restore();return;
    }
    const height=size*h/w;
    g.save();g.translate(x,y);if(flip)g.scale(-1,1);
    g.drawImage(a,(f%cols)*w,Math.floor(f/cols)*h,w,h,-size/2,-height*.94,size,height);
    g.restore();
  }
  function paw(g,x,y,r,angle){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r);
    g.fillStyle='#24324490';
    g.beginPath();g.ellipse(0,.15,.57,.43,0,0,7);g.fill();
    for(let j=-1.5;j<=1.5;j++){
      g.beginPath();g.ellipse(j*.42,-.72+Math.abs(j)*.21,.17,.25,j*.21,0,7);g.fill();
    }
    g.restore();
  }
  function vapor(g,x,y,t,size=1,wind=1){
    if(still.matches)return;
    const phase=(t%3)/3;
    if(phase>.46)return;
    g.save();g.translate(x,y);g.scale(size*wind,size);
    for(let i=0;i<5;i++){
      const age=phase*2.2-i*.055;
      if(age<=0)continue;
      g.fillStyle='rgba(226,241,251,'+(.17*(1-age))+')';
      g.beginPath();g.ellipse(22*age,-13*age+Math.sin(age*6+i)*2,3+7*age,2+4*age,0,0,7);g.fill();
    }
    g.restore();
  }
  // Hand-trimmed bounds keep neighboring poses out of filtered samples.
  const rows=[
    [[2,2,305,295],[316,2,305,295],[630,2,305,295],[944,2,305,295]],
    [[2,310,310,306],[315,310,310,306],[628,310,310,306],[941,310,310,306]],
    [[2,631,296,300],[302,631,315,300],[639,631,296,300],[947,631,296,300]],
    [[4,956,284,295],[304,956,308,295],[630,948,308,303],[945,942,306,309]]
  ];
  function effect(g,row,frame,x,y,width,flip=false){
    const atlas=image('assets/winter-effects.webp');
    if(!atlas.naturalWidth)return false;
    const [u,v,w,h]=rows[row][still.matches?[1,0,1,1][row]:Math.min(3,Math.max(0,Math.floor(frame)))];
    const height=width*h/w;
    g.save();g.translate(x,y);if(flip)g.scale(-1,1);
    g.drawImage(atlas,u,v,w,h,-width/2,-height,width,height);g.restore();
    return true;
  }
  function birds(g,x,y,age,scale=1){
    if(age<0||age>4||still.matches)return;
    g.save();g.translate(x,y);g.scale(scale,scale);
    for(let i=0;i<7;i++){
      const t=age-i*.07;if(t<0)continue;
      const a=t*(52+i*14)*(i%3?-1:1),b=-t*(70+i*9)+i*2;
      effect(g,2,(Math.floor(t*12)+i)%4,a,b+17,30+i%3*5,a<0);
    }g.restore();
  }
  function weather(g,w,h,t){
    if(still.matches)return;
    const front=(1-Math.cos(t*.13))*.5;
    g.save();g.fillStyle='rgba(180,206,236,'+.075*front+')';g.fillRect(0,0,w,h);
    const wind=12+105*front;
    for(let i=0;i<16+54*front;i++){
      const d=.6+i%7*.17;
      const x=((i*163.3-t*wind*d)%(w+50)+w+50)%(w+50)-25;
      const y=(i*49+t*49*d)%(h+15);
      g.fillStyle=i%6?'#e2f1ff99':'#eef8ff44';
      g.beginPath();g.ellipse(x,y,d*(i%6?1:3.3),d*1.6,.2+front,0,7);g.fill();
    }g.restore();
  }
  function soldier(g,pose,x,y,height,flip=false){
    const a=image('assets/winter-guests.webp');
    if(!a.naturalWidth)return;
    const [u,v,w,h]=[[5,46,283,126],[288,1,187,178],[62,183,104,291],[298,188,121,284]][pose];
    const k=a.naturalWidth/480,H=height*[.49,.73,1,1][pose],W=H*w/h;
    g.save();g.translate(x,y);if(flip)g.scale(-1,1);
    g.drawImage(a,u*k,v*k,w*k,h*k,-W/2,-H,W,H);g.restore();
  }
  const propRects={
    mast:[83,2,277,614],grenade:[478,38,332,550],barrel:[850,34,396,570],
    bin:[0,696,483,458],plank:[554,610,170,633],reel:[813,695,435,488]
  };
  function prop(g,key,x,y,w,h){
    const atlas=image('assets/winter-props.webp');
    if(!atlas.naturalWidth)return false;
    g.drawImage(atlas,...propRects[key],x,y,w,h);
    return true;
  }
  // Stamp one soft contact shadow at the foot of an actor or prop. Build the
  // falloff once instead of running a blur per sprite on mobile canvases.
  let shade;
  function contact(g,x,y,rx,ry,opacity=.65){
    if(!(rx>0 && ry>0))return;
    if(!shade){
      shade=document.createElement('canvas');
      shade.width=192;shade.height=72;
      const ink=shade.getContext('2d');
      ink.scale(96,36);
      const fade=ink.createRadialGradient(1,1,0,1,1,1);
      fade.addColorStop(0,'#060b12');
      fade.addColorStop(.36,'#080f1bcc');
      fade.addColorStop(.7,'#09111e55');
      fade.addColorStop(1,'#10182400');
      ink.fillStyle=fade;ink.fillRect(0,0,2,2);
    }
    const alpha=g.globalAlpha;
    g.globalAlpha=alpha*opacity;
    g.drawImage(shade,x-rx,y-ry,rx*2,ry*2);
    g.globalAlpha=alpha;
  }
  return {contact,prop,effect,soldier,image,mac,paw,vapor,birds,weather};
})();
