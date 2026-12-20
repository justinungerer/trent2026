'use strict';

// World coordinates are at the actors' feet. Each furnishing has a shallow
// collision footprint even when the painting rises well above the walk band.
function createCellBlock(ctx, top, bottom, width) {
  const atlas = new Image();
  atlas.src = 'art/cell-block.webp';
  const wings=new Image();
  wings.src='art/camp-wings.webp';
  const panels = [[2070,3800,0,278],[3700,5270,418,675],[6600,8520,834,1095]];
  function backdrop(cam,time,glow) {
    if(!wings.naturalWidth)return;
    for(const panel of panels){
      const [start,end,sy,seam]=panel,w=end-start;
      if(end<cam || start>cam+width)continue;
      if(!panel.paint){
        const layer=panel.paint=document.createElement('canvas');
        layer.width=w;layer.height=592;
        const g=layer.getContext('2d');
        // Keep the base floor texture in the foreground and feather the reflected light.
        g.drawImage(wings,0,sy,1254,seam-sy,0,-46,w,top+46);
        g.drawImage(wings,0,seam,1254,sy+414-seam,0,top,w,268);
        const fade=g.createLinearGradient(0,top,0,455);
        fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
        g.globalCompositeOperation='destination-in';
        g.fillStyle=fade;g.fillRect(0,0,w,592);
        const edges=g.createLinearGradient(0,0,w,0);
        edges.addColorStop(0,'transparent');edges.addColorStop(.09,'black');
        edges.addColorStop(.91,'black');edges.addColorStop(1,'transparent');
        g.fillStyle=edges;g.fillRect(0,0,w,592);
      }
      ctx.drawImage(panel.paint,start-cam,0);
      if(sy===834)for(const fire of [.38,.66]){
        glow(start-cam+w*fire,top,137,133,'rgba(255,112,17,'+(.22+.055*Math.cos(time*12+fire*8))+')');
      }
    }
  }
  const frames = [
    [0,5,405,408],[410,7,425,406],[866,5,388,408],
    [0,440,398,370],[405,448,436,364],[852,460,402,353],
    [0,840,398,400],[404,901,449,320],[916,830,330,417]
  ];
  const rooms = [[0,'Cell row'],[2200,'Laundry'],[3800,'Mess hall'],[5100,'Intake'],
    [6750,'Boiler room'],[8400,'Lockup'],[9930,'Warden’s post']];
  const room = x => rooms.filter(r=>x>=r[0]).pop()[1];
  const blocks=[], props=[];
  // Rows of fixtures form contiguous barriers, with space to turn between rows.
  function row(x,y,size,...types) {
    const w=size/2+8;
    const last=y+76*(types.length-1);
    blocks.push({l:x-w,r:x+w,t:y-45,b:last+45});
    // Leave the aisle legible between the near and far fixtures.
    const span=last-y;
    props.push({frame:types[0],x:x-12,y:y+25,size:size*.84});
    props.push({frame:types[types.length-1],x:x+12,y:last+32,size});
    if(span>100)props.push({frame:types[1],x,y:y+108,size:Math.min(116,size*.8)});
  }
  row(690,213,164,3,7,5);
  row(1070,470,146,6,5);
  row(1710,346,151,3,7);
  row(2070,205,134,6,6,6);
  row(2810,390,148,5,5,5);
  row(3200,212,149,5,7);
  row(4000,206,210,7,5,7);
  row(4450,432,200,7,5,7);
  row(5260,380,175,4,6);
  row(6450,205,177,4,5,6);
  row(6900,470,129,6,8);
  row(7780,214,128,6,5,8);
  row(8160,397,152,8,5,5);
  row(8750,220,144,6,5);
  row(9190,366,151,3,5);
  row(10040,206,178,6,5,4);
  row(10410,473,167,4,6);

  function at(x,y) {
    return blocks.find(o=>x>o.l && x<o.r && y>o.t && y<o.b);
  }
  function clear(a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    for(const o of blocks) {
      if(Math.max(a.x,b.x)<=o.l || Math.min(a.x,b.x)>=o.r ||
         Math.max(a.y,b.y)<=o.t || Math.min(a.y,b.y)>=o.b) continue;
      const x1=dx?(o.l-a.x)/dx:-Infinity,x2=dx?(o.r-a.x)/dx:Infinity;
      const y1=dy?(o.t-a.y)/dy:-Infinity,y2=dy?(o.b-a.y)/dy:Infinity;
      if(Math.max(0,Math.min(x1,x2),Math.min(y1,y2)) <
         Math.min(1,Math.max(x1,x2),Math.max(y1,y2))) return false;
    }
    return true;
  }
  function unstick(p) {
    const o=at(p.x,p.y);
    if(!o)return;
    const choices=[{x:o.l-1,y:p.y},{x:o.r+1,y:p.y}];
    if(o.t-1>=top+16) choices.push({x:p.x,y:o.t-1});
    if(o.b+1<=bottom-8) choices.push({x:p.x,y:o.b+1});
    const cost=q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y);
    Object.assign(p,choices.sort((a,b)=>cost(a)-cost(b))[0]);
  }

  // A shared shortest-path tree lets each guard flank a different side of cover.
  const corners=[];
  for(const o of blocks)for(const x of [o.l-6,o.r+6])for(const y of [o.t-6,o.b+6]){
    if(y>=top+16 && y<=bottom-8) corners.push({x,y});
  }
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  for(const p of corners) p.edges=corners.filter(q=>q!==p && clear(p,q));
  let target;
  function chase(e,hero) {
    if(clear(e,hero))return hero;
    if(!target || distance(target,hero)>5) {
      target={x:hero.x,y:hero.y};
      const pending=corners.slice();
      for(const p of pending)p.cost=clear(p,target)?distance(p,target):Infinity;
      while(pending.length) {
        pending.sort((a,b)=>b.cost-a.cost);
        const p=pending.pop();
        for(const q of p.edges)q.cost=Math.min(q.cost,p.cost+distance(p,q));
      }
    }
    let best=null,cost=Infinity;
    for(const p of corners) {
      const d=distance(e,p);
      if(d>2 && d+p.cost<cost && clear(e,p)){cost=d+p.cost;best=p;}
    }
    return best || hero;
  }

  function paint(i,x,y,w,h,flip=false) {
    if(!atlas.naturalWidth)return;
    const [sx,sy,sw,sh]=frames[i];
    ctx.save();
    ctx.translate(x,y);
    if(flip) ctx.scale(-1,1);
    ctx.drawImage(atlas,sx,sy,sw,sh,-w/2,-h,w,h);
    ctx.restore();
  }
  const poses=[];
  function rear(cam,time,glow,playing) {
    for(const [i,world] of [835,1510,2530,3720,4870,6100,6980,8440,9600,10660].entries()){
      const x=world-cam;
      if(x < -170 || x>width+170)continue;
      const phase=(time+i*1.37)%(3.65+i%3*.59);
      const pose=!time?2:phase<.53?0:phase<.72?1:2;
      if(playing && pose===1 && poses[i]===0 && x>0 && x<width)
        window.TrentSfx?.play('camp-hit',.22,(x/width-.5)*1.4);
      poses[i]=pose;
      ctx.save();
      ctx.fillStyle='#070c13a6';
      ctx.fillRect(x-106,top-170,212,170);
      glow(x,top-83,149,118,'rgba(255,166,71,.29)');
      Winter.contact(ctx,x,top,155,16,.77);
      paint(pose,x,top-3,144,144,i%2===1);
      ctx.globalAlpha=.52;
      paint(6,x,top+3,230,181);
      ctx.restore();
    }
  }
  function desk(x,y) {
    if(!atlas.naturalWidth)return false;
    Winter.contact(ctx,x,y+30,135,20,.84);
    paint(4,x,y+33,194,147);
    return true;
  }
  function draw(prop,x,hero,enemies,shadow,glow,time) {
    const w=prop.size,h=w*(prop.frame===7 ? .57 : prop.frame===8 ? 1.11 : .79);
    const obscured=p=>Math.abs(p.x-prop.x)<w*.55+38 && p.y<prop.y && p.y>prop.y-h-55;
    ctx.save();
    shadow(x,prop.y-5,w*.53,false);
    // Keep both legs and wheels planted on the reflective stone.
    for(const side of [-1,1]) Winter.contact(ctx,x+side*w*.39,prop.y-4,w*.17,7,.72);
    if(obscured(hero)||enemies.some(e=>e.hp>0 && obscured(e)))ctx.globalAlpha=.38;
    if(prop.frame===8 || prop.frame===4)glow(x,prop.y-49,125,97,'rgba(249,135,44,.26)');
    paint(prop.frame,x,prop.y,w,h);
    if(prop.frame===8)glow(x-13,prop.y-h*.43,37,39,'rgba(255,144,33,'+(.3+.1*Math.sin(time*12))+')');
    ctx.restore();
  }
  return {desk,backdrop,at,room,clear,unstick,chase,rear,draw,props};
}
