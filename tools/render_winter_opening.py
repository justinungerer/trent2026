"""Render the portrait opening timeline against the 72-second score."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random, subprocess, sys
from tempfile import TemporaryDirectory
from cut_story_films import ROOT, read_films
from pathlib import Path
from functools import lru_cache
from math import sin,cos,exp

W,H=720,1280
size=W,H
opening = read_films()['opening']
captions = [(frame / 24, line) for frame, line in zip(opening['captionFrames'], opening['lines'])]
assets = ROOT / 'assets'
plates={}
for name in ('storm','bear','resolve'):
    a=Image.open(assets/'opening-film-art'/(name+'.webp')).convert('RGB')
    for i in range(2):
        plates[name+str(i)]=a.crop((i*a.width//2+3,0,(i+1)*a.width//2-3,a.height))
for name in ('capture','gate','orders','radio','opening-1','opening-2','opening-3'):
    plates[name]=Image.open(assets/('story-film-art' if '-' in name else 'opening-film-art')/(name+'.webp')).convert('RGB')
def s(t):
    x=min(1,max(0,t))
    return x*x*(3-2*x)
def paste(im,layer,x,y,a=1):
    if a<=0:return
    mask=layer.getchannel('A')
    if a<1:mask=mask.point(lambda p:p*a)
    im.paste(layer,(int(x),int(y)),mask)
def font(n,style=''):
    return ImageFont.truetype('C:/Windows/Fonts/georgia'+style+'.ttf',n)
@lru_cache(None)
def halo(r,tint):
    g=Image.new('RGBA',(r*2,r*2))
    d=ImageDraw.Draw(g)
    for k in range(r,0,-1):
        d.ellipse((r-k,r-k,r+k,r+k),tint+(int(245*(1-k/r)**3),))
    return g
rng=random.Random(25)
snow=[(rng.random()*W,rng.random()*H,rng.random(),rng.random()*8) for i in range(245)]
def flakes(im,t,storm):
    d=ImageDraw.Draw(im,'RGBA')
    for x,y,k,phase in snow:
        v=65+225*k*k
        x=(x-((v*storm+26)*t+22*sin(phase+t*1.9)))%W
        y=(y+t*v+10*cos(phase+t))%H
        l=v/48
        d.line((x,y,x-l*storm,y+l),(218,236,255,int(64+124*k)),1+int(3*k**3))
@lru_cache(None)
def words(label,n,style,color):
    im=Image.new('RGBA',(W,170))
    d=ImageDraw.Draw(im)
    f=font(n,style)
    assert d.textlength(label,font=f)<W-52,label
    d.text((360,88),label,font=f,anchor='mm',fill='#040910',stroke_width=6)
    im=im.filter(ImageFilter.GaussianBlur(5))
    d=ImageDraw.Draw(im)
    d.text((360,85),label,font=f,anchor='mm',fill=color,stroke_width=1,stroke_fill='#151520')
    return im
@lru_cache(None)
def caption(text):
    layer=Image.new('RGBA',(W,465))
    d=ImageDraw.Draw(layer)
    for y in range(465):
        d.line((0,y,W,y),(2,7,16,int(228*s(y/296))))
    style='i' if text.startswith('“') else ''
    lines=['']
    for w in text.split():
        test=(lines[-1]+' '+w).strip()
        if font(43,style).getlength(test)>610:lines.append(w)
        else:lines[-1]=test
    for j,l in enumerate(lines):
        paste(layer,words(l,43,style,'#fff4df'),0,209+57*(j-(len(lines)-1)/2))
    return layer
# Scene, start and end magnification, focal point, incoming dissolve
cuts=[(0,'storm0',1,1.19,.48,.5,0),(5,'bear0',1.13,1,.58,.48,.6),(10,'orders',1,1.24,.43,.55,0),
 (14,'storm1',1.24,1,.38,.43,0),(17,'opening-2',1.03,1.28,.48,.37,0),
 (22,'bear1',1,1.25,.45,.7,.18),(27,'capture',1.23,1,.52,.33,.42),
 (31,'gate',1.34,1,.6,.61,0),(34,'opening-3',1.06,1.51,.49,.36,.67),
 (42,'radio',1,1.17,.46,.4,0),(48,'resolve0',1,1.14,.51,.37,.34),
 (53,'opening-1',1.2,1,.47,.48,.15),(58,'resolve1',1.26,1,.51,.22,.4),(66,'resolve1',1,1.06,.5,.24,0),(72,None)]
black=Image.new('RGB',size,(2,5,11))
def stage(i,t):
    start,key,z0,z1,cx,cy,transition=cuts[i]
    u=max(0,t-start)
    p=s(u/(cuts[i+1][0]-start))
    a=plates[key]
    z=z0+(z1-z0)*p
    w=min(a.width,a.height*W/H)/z
    h=w*H/W
    x=(a.width-w)*cx
    y=(a.height-h)*cy
    if i in (3,4,7):
        x+=min(x,a.width-w-x,16)*sin(27*u)*exp(-u*2)
        y+=min(y,a.height-h-y,22)*cos(36*u)*exp(-u*2)
    im=a.transform(size,Image.Transform.EXTENT,(x,y,x+w,y+h),Image.Resampling.BILINEAR)
    def point(rx,ry):return ((a.width*rx-x)*W/w,(a.height*ry-y)*H/h)
    def light(rx,ry,r,strength,c=(255,175,65)):
        X,Y=point(rx,ry)
        paste(im,halo(r,c),X-r,Y-r,strength)
    fire=.49+.08*sin(9*t)+.07*sin(14*t)+.1*sin(4*t)
    if i==0:light(.52,.72,170,fire)
    if i==1:light(.971,.451,320,fire)
    if i==2:light(.74,.12,270,fire*.7)
    if i==3:
        for pos in [.28,.38]:light(pos,.405,345,.48+.5*exp(-u*2),(255,252,243))
        im=Image.blend(im,Image.new('RGB',size,'#c5d2e7'),.58*exp(-u*7))
    if i in (4,6,7,8):
        d=ImageDraw.Draw(im,'RGBA')
        d.rectangle((0,0,W,H),fill=(4,14,34,48))
        # Moving searchlight passing the gate, then the slats in Santa's cell
        if i in (6,8):
            band=Image.new('RGBA',(180,320))
            bd=ImageDraw.Draw(band)
            X=-150+460*p
            bd.polygon([(X,0),(X+35,0),(X+8,320),(X-89,320)],fill=(199,218,255,56 if i==6 else 35))
            paste(im,band.filter(ImageFilter.GaussianBlur(7)).resize(size),0,0)
    if i==9:light(.89,.144,210,fire)
    if i==10:light(.12,.14,245,fire)
    if i>=12:light(.399,.59,285,fire)
    if i in (0,3,4,5,6,12,13):flakes(im,t,{3:2.7,5:.25,6:.4,12:1.35,13:1.35}.get(i,1))
    if i>=12:
        im=Image.blend(im,black,.88*s((t-65.2)/1.65))
    return im
def render(t):
    i=max(j for j,a in enumerate(cuts) if a[0]<=t)
    im=stage(i,t)
    left=cuts[i+1][0]-t
    if i<13 and left<cuts[i+1][-1]:
        im=Image.blend(im,stage(i+1,t),s(1-left/cuts[i+1][-1]))
    if t>=66:
        flakes(im,t,.24)
        for delay,text,n,style,y,col in [(0,'TRENT',133,'b',492,'#ffe1a1'),(.61,'Saves',65,'i',622,'#ffefcf'),(1.1,'CHRISTMAS',79,'b',725,'#ffe1a1')]:
            p=s((t-66-delay)*1.7)
            paste(im,words(text,n,style,col),0,y-85+20*(1-p),p)
    elif t<5:
        paste(im,words('D E C E M B E R   1 9 4 4',39,'','#fff0c9'),0,991,s((t-.7)*2)*s((4.5-t)*2))
    else:
        for (begin,label),(end,_) in zip(captions,captions[1:]):
            if begin<=t<end and label:
                paste(im,caption(label),0,H-465,s((t-begin)*3.1)*s((end-t)*3.6))
    if t<1 or t>70.7:im=Image.blend(black,im,s(min(t,(72-t)/1.3)))
    return im
if len(sys.argv) != 2:
    sys.exit('Usage: render_winter_opening.py OUTPUT.mp4 or --preview')
if sys.argv[1] == '--preview':
    sheet=Image.new('RGB',(900,1280))
    for j,(t,_) in enumerate(captions):
        sheet.paste(render(t+1.7).resize((180,320)),(j%5*180,j//5*320))
    sheet.save('preview.jpg',quality=95)
else:
    with TemporaryDirectory() as scratch:
        score = str(Path(scratch) / 'score.wav')
        subprocess.run([sys.executable, str(ROOT / 'tools/winter_score.py'), score], check=True)
        cmd=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','24','-i','-', '-i',score,'-c:v','libx264','-crf','19','-preset','veryfast','-threads','5','-pix_fmt','yuv420p','-maxrate','2900k','-bufsize','4800k','-c:a','aac','-b:a','160k','-ar','48000','-movflags','+faststart',sys.argv[1]]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for j in range(1728):
                if j%240==0:print(j/24,flush=True)
                proc.stdin.write(render(j/24).tobytes())
        sys.exit(proc.returncode)
