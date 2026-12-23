/* Run from the repository root with Playwright Chromium and ffmpeg installed. */
const {chromium}=require('@playwright/test');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {readFileSync}=require('node:fs');
(async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage();
  await page.evaluate(async sources=>{
   const [trent,pair,gate,run,dog]=await Promise.all(sources.map(async src=>{
    const img=new Image();img.src=src;await img.decode();return img;
   }));
   const canvas=document.createElement('canvas'),w=canvas.width=1600,h=canvas.height=738;
   const c=canvas.getContext('2d');
   c.imageSmoothingQuality='high';
   const shade=c.createRadialGradient(800,345,190,800,345,920);
   shade.addColorStop(0,'transparent');shade.addColorStop(1,'#010812d9');
   function crop(img,x,y,width){
    const sw=img.width*width,sh=sw*h/w;
    c.drawImage(img,img.width*x-sw/2,img.height*y-sh/2,sw,sh,0,0,w,h);
   }
   function stride(img,i,x,y,height){
    const sw=img.width/4,sh=img.height/2,width=sw/sh*height;
    c.save();c.translate(x,y);c.scale(-1,1);
    c.fillStyle='#10131fa1';c.filter='blur(10px)';c.beginPath();
    c.ellipse(0,0,width*.39,14,0,0,7);c.fill();c.filter='none';
    c.drawImage(img,sw*(i%4),sh*Math.floor(i/4),sw,sh,-width/2,-height*.96,width,height);
    c.restore();
   }
   window.frame=n=>{
    const t=n/24;c.fillStyle='#0a1524';c.fillRect(0,0,w,h);
    if(t<1.6)crop(trent,.496,.216,.89-t*.091);
    else if(t<2.75)crop(pair,.673,.426,.63-(t-1.6)*.09);
    else{
     const close=t>4.9,u=close?t-4.9:t-2.75;
     crop(gate,close ? .61-u*.115 : .57-u*.057,close ? .66 : .52,close ? .46 : .68);
     const x=close?1310-u*655:1810-u*556;
     const f=Math.floor(t*10)%4;
     stride(run,2+f,x,close?759:600,close?752:393);
     stride(dog,4+Math.floor(t*13)%4,x-355,close?680:653,close?366:215);
     for(let j=0;j<44;j++){
      const a=(t*3+j*.173)%1;
      c.fillStyle='rgba(223,239,255,'+(.52*(1-a))+')';
      c.beginPath();c.arc(x-310+280*a, (close?676:650)-Math.sin(a*Math.PI)*(j%8)*9,2+j%5,0,7);c.fill();
     }
    }
    c.fillStyle='#08203a33';c.fillRect(0,0,w,h);
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    for(let i=1;i<310;i++){
     const d=i%7+1,x=((i*937+t*d*(t<2.75?18:75))%1700)-50,y=(i*719+t*d*23)%760;
     c.fillStyle='rgba(234,244,255,'+(.18+d*.055)+')';
     c.beginPath();c.arc(x,y,d*.49,0,7);c.fill();
    }
    if(t<.24||t>6.25){c.fillStyle='rgba(0,0,0,'+Math.max(1-t/.24,(t-6.25)*4)+')';c.fillRect(0,0,w,h);}
    return canvas.toDataURL('image/jpeg',.95).split(',')[1];
   };
  },['assets/story-film-art/camp-3','assets/story-film-art/yard-5','holding-camp/art/painted-yard-exit',
     'chimney-road/art/painted-trent-roof-hd','chapter-2/art/painted-mac-stride'].map(path=>'data:image/webp;base64,'+readFileSync(path+'.webp').toString('base64')));
  const encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','holding-camp/art/reinforcements.mp4'],{stdio:['pipe','inherit','inherit']});
  for(let n=0;n<156;n++){
   const jpg=await page.evaluate(n=>window.frame(n),n);
   if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain');
  }
  encoder.stdin.end();
  if((await once(encoder,'exit'))[0])throw Error('Encoding failed');
 } finally {await browser.close();}
})();
