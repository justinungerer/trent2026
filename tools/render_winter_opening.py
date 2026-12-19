"""Render the portrait opening timeline against the 144-second score."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import json, random, subprocess, sys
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
for name in ('storm','bear','resolve','watch','letter'):
    a=Image.open(assets/'opening-film-art'/(name+'.webp')).convert('RGB')
    for i in range(2):
        plates[name+str(i)]=a.crop((i*a.width//2+3,0,(i+1)*a.width//2-3,a.height))
for name in ('capture','gate','orders','opening-2','opening-3'):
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
# Start, plate, initial and final zoom, crop anchors and dissolve.
cuts=[
    (0, 145, 1.16, 1, 0.5, 0.55, 0),
    (4, "letter0", 1.02, 1.18, 0.36, 0.5, 0.45),
    (9, "letter0", 1.68, 1.95, 0.98, 0.43, 0),
    (14, "bear0", 1.18, 1, 0.5, 0.61, 0.6),
    (20, "orders", 1, 1.28, 0.56, 0.57, 0),
    (25, "storm0", 1, 1.21, 0.44, 0.65, 0),
    (29, "letter1", 1.04, 1.19, 0.55, 0.31, 0),
    (32, "storm1", 1.32, 1, 0.38, 0.43, 0),
    (35, "opening-2", 1.04, 1.22, 0.46, 0.3, 0),
    (40, "bear1", 1, 1.32, 0.45, 0.84, 0.23),
    (44, 75, 1.24, 1, 0.24, 0.5, 0.45),
    (49, "watch0", 1, 1.13, 0.83, 0.51, 0),
    (56, "watch0", 1.64, 1.91, 1, 0.65, 0),
    (61, 119, 1.15, 1, 0.6, 0.46, 0.32),
    (65, 175, 1.02, 1.19, 0.41, 0.37, 0),
    (71, 78, 1, 1.2, 0.31, 0.37, 0),
    (75, 145, 1, 1.23, 0.69, 0.5, 0.28),
    (80, "watch1", 1.22, 1, 0.44, 0.37, 0),
    (84, "capture", 1.03, 1.21, 0.52, 0.35, 0),
    (88, "gate", 1.31, 1, 0.62, 0.62, 0),
    (91, "opening-3", 1.05, 1.28, 0.49, 0.36, 0.52),
    (95, 123, 1, 1.18, 0.52, 0.53, 0),
    (101, "resolve0", 1, 1.16, 0.45, 0.3, 0.28),
    (106, 120, 1.04, 1.25, 0.4, 0.32, 0),
    (110, 67, 1.18, 1, 0.4, 0.47, 0),
    (113, 16, 1.05, 1.26, 0.42, 0.3, 0.26),
    (116, 82, 1.27, 1, 0.51, 0.58, 0),
    (119, 89, 1, 1.16, 0.52, 0.33, 0.34),
    (124, 84, 1.18, 1, 0.55, 0.43, 0),
    (129, 5, 1.04, 1.16, 0.69, 0.32, 0),
    (132, "resolve1", 1.3, 1, 0.54, 0.19, 0.38),
    (138, "resolve1", 1, 1.08, 0.52, 0.24, 0),
    (opening['filmSeconds'],None)
]
end_time=cuts[-1][0]
title_time=cuts[-2][0]
assert [c[0] for c in cuts[:-1]] == [at for at,_ in captions]
manifest=(ROOT/'film-captions.js').read_text(encoding='utf-8-sig').split('window.TrentFilmCaptions = ',1)[1]
published=json.loads(manifest.strip().rstrip(';'))['opening']
assert published['frameCount']==end_time*24
assert published['shots']==[[frame,text] for frame,text in zip(opening['captionFrames'],opening['lines'])]
paths=(ROOT/'tools/winter/plates.txt').read_text(encoding='utf8').splitlines()
for _,key,*_ in cuts[:-1]:
    if isinstance(key,int) and key not in plates:
        plates[key]=Image.open(ROOT/paths[key]).convert('RGB')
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
    if key in ('storm1','opening-2','gate',67):
        x+=min(x,a.width-w-x,16)*sin(27*u)*exp(-u*2)
        y+=min(y,a.height-h-y,22)*cos(36*u)*exp(-u*2)
    im=a.transform(size,Image.Transform.EXTENT,(x,y,x+w,y+h),Image.Resampling.BILINEAR)
    def point(rx,ry):return ((a.width*rx-x)*W/w,(a.height*ry-y)*H/h)
    def light(rx,ry,r,strength,c=(255,175,65)):
        X,Y=point(rx,ry)
        paste(im,halo(r,c),X-r,Y-r,strength)
    fire=.49+.08*sin(9*t)+.07*sin(14*t)+.1*sin(4*t)
    lamps={'bear0':(.97,.45),'letter0':(.91,.452),'orders':(.74,.12),
           'watch0':(.84,.39),123:(.64,.64),'resolve0':(.12,.14),
           82:(.82,.19),89:(.1,.2),'resolve1':(.399,.59)}
    if key in lamps:light(*lamps[key],270,fire*.73)
    if key=='letter1':
        for rx in (.847,.915):light(rx,.27,380,.26+.68*p,(210,233,255))
    if key=='storm1':
        for rx in (.28,.38):light(rx,.405,345,.48+.5*exp(-u*2),(255,252,243))
        im=Image.blend(im,Image.new('RGB',size,'#c5d2e7'),.58*exp(-u*7))
    if key in ('opening-2','capture','gate','opening-3',67,145,75):
        ImageDraw.Draw(im,'RGBA').rectangle((0,0,W,H),fill=(4,14,34,42))
    if key in ('capture','opening-3','watch1',67):
        band=Image.new('RGBA',(180,320))
        bd=ImageDraw.Draw(band)
        X=-150+460*p
        bd.polygon([(X,0),(X+35,0),(X+8,320),(X-89,320)],fill=(199,218,255,52))
        paste(im,band.filter(ImageFilter.GaussianBlur(7)).resize(size),0,0)
    if key=='watch1':light(.15,.34,265,.3+.6*sin(p*3.14),(250,240,204))
    if key in (82,123):
        light(.34,.57,182,.38+.2*sin(t*33))
    if key in ('watch0','letter0','bear0',145,'orders',89):
        # Motes in the lamp beam.
        dust=ImageDraw.Draw(im,'RGBA')
        for dx,dy,k,phase in snow[:68]:
            xx=(dx+t*8*k+sin(phase+t)*6)%W
            yy=(dy+t*16*k)%H
            dust.ellipse((xx,yy,xx+1+k,yy+1+k),(255,207,135,int(94*k)))
    if key in ('storm0','storm1','opening-2','bear1','capture','resolve1',75,78,84,5,175):
        flakes(im,t,{'storm1':2.7,'bear1':.25,'capture':.4,'resolve1':1.35,78:2.6}.get(key,1))
    if key=='resolve1':
        im=Image.blend(im,black,.88*s((t-title_time+.8)/1.65))
    return im
def render(t):
    i=max(j for j,a in enumerate(cuts) if a[0]<=t)
    im=stage(i,t)
    left=cuts[i+1][0]-t
    if i<len(cuts)-2 and left<cuts[i+1][-1]:
        im=Image.blend(im,stage(i+1,t),s(1-left/cuts[i+1][-1]))
    if t>=title_time:
        flakes(im,t,.24)
        for delay,text,n,style,y,col in [(0,'TRENT',133,'b',492,'#ffe1a1'),(.61,'Saves',65,'i',622,'#ffefcf'),(1.1,'CHRISTMAS',79,'b',725,'#ffe1a1')]:
            p=s((t-title_time-delay)*1.7)
            paste(im,words(text,n,style,col),0,y-85+20*(1-p),p)
    elif i==0:
        paste(im,words('D E C E M B E R   1 9 4 4',39,'','#fff0c9'),0,991,s((t-.7)*2)*s((3.8-t)*2))
    else:
        for (begin,label),(end,_) in zip(captions,captions[1:]):
            if begin<=t<end and label:
                paste(im,caption(label),0,H-465,s((t-begin)*3.1)*s((end-t)*3.6))
    if t<1 or t>end_time-1.3:im=Image.blend(black,im,s(min(t,(end_time-t)/1.3)))
    return im
if len(sys.argv) != 2:
    sys.exit('Usage: render_winter_opening.py OUTPUT.mp4 or --preview')
if sys.argv[1] == '--preview':
    sheet=Image.new('RGB',(1080,((len(captions)+5)//6)*320))
    for j,(t,_) in enumerate(captions):
        sheet.paste(render(t+1.7).resize((180,320)),(j%6*180,j//6*320))
    sheet.save('preview.jpg',quality=95)
else:
    with TemporaryDirectory() as scratch:
        score = str(Path(scratch) / 'score.wav')
        subprocess.run([sys.executable, str(ROOT / 'tools/winter_score.py'), score], check=True)
        cmd=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','24','-i','-', '-i',score,'-c:v','libx264','-crf','19','-preset','veryfast','-threads','5','-pix_fmt','yuv420p','-maxrate','2900k','-bufsize','4800k','-c:a','aac','-b:a','160k','-ar','48000','-movflags','+faststart',sys.argv[1]]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for j in range(end_time*24):
                if j%240==0:print(j/24,flush=True)
                proc.stdin.write(render(j/24).tobytes())
        sys.exit(proc.returncode)
