"""Re-cut the middle of the two-minute victory master. Input is the pre-winter ending."""
import sys, subprocess, math, wave, random, shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image,ImageFont,ImageDraw
from score import voice, sound, R
import numpy as np
root=Path(__file__).resolve().parents[2]
source=Path(sys.argv[1])
out=Path(sys.argv[2])
assert source.resolve()!=out.resolve()
size=1280,720
# Three additional seconds at the campaign's 1.15x playback speed.
hold=round(3*24*1.15)
survivor=Image.open(root/'assets/last-light.webp').convert('RGB')
home=Image.open(root/'assets/home-fire.webp').convert('RGB').resize(size,Image.Resampling.LANCZOS)
bear=Image.open(root/'assets/opening-film-art/bear.webp').convert('RGB')
bear=bear.crop((bear.width//2+3,0,bear.width,bear.height))
letter=Image.open(root/'assets/story-film-art/opening-3.webp').convert('RGB')
window=Image.open(root/'assets/chapter-scenes/chimney-09.webp').convert('RGB')
def smooth(p):
    p=max(0,min(1,p))
    return p*p*(3-2*p)
def crop(im,y,z):
    w=im.width/z
    h=w*9/16
    x=(im.width-w)/2
    y=(im.height-h)*y
    return im.resize(size,Image.Resampling.BICUBIC,box=(x,y,x+w,y+h))
def card(msg):
    im=Image.new('RGBA',size)
    d=ImageDraw.Draw(im)
    for y in range(448,720):
        d.line((0,y,1280,y),(3,8,17,round(255*smooth((y-448)/161))))
    f=ImageFont.truetype('C:/Windows/Fonts/georgia'+('i' if msg.startswith('“') else '')+'.ttf',39)
    assert f.getlength(msg)<1200
    d.text((640,643),msg,anchor='mm',fill='#ffefd4',stroke_width=2,stroke_fill='#080e16',font=f)
    return im
cards=[(23,27.5,'Mack had found the bear. Trent had sewn its ear back on.'),
 (27.5,32,'On the flight home, Santa read him the letter.'),
 (32,36.5,'“Please bring Dad home for Christmas.”'),
 (36.5,41,'In his reply, her father named his boat. Twelve.'),
 (41,46.5,'“I’m on the train. I’ll be home by morning. Love, Dad.”'),
 (46.5,51,'Trent’s warning had saved that boat at Normandy.'),
 (51,55,'At dawn, her father knocked three times.')]
boat_path=(root/'tools/winter/plates.txt').read_text().splitlines()[61]
boat=Image.open(root/boat_path).convert('RGB')
opening=card('His hands still shook after the fight.')
# Replace the two older dog captions baked into the victory master.
reunion=card('Mack heard it first. Someone was calling Trent’s name.')
cheer=card('“And one for Mack!”')
left_wing=card('“Good night, left wing.”')
layers=[card(msg) for _,_,msg in cards]
rng=random.Random(1944)
snow=[(rng.random()*1280,rng.random()*720,rng.uniform(.3,1)) for _ in range(200)]
def insert(t,im):
    i=next(i for i,(s,e,_) in enumerate(cards) if s<=t<e)
    a,b,_=cards[i]
    u=smooth((t-a)/(b-a))
    if i==0:
        im=crop(bear,.82+.08*u,1+.13*u)
        d=ImageDraw.Draw(im,'RGBA')
        for x,y,k in snow:
            x=(x-t*k*80)%1280;y=(y+t*k*112)%720
            d.ellipse((x,y,x+4*k,y+4*k),(228,239,255,round(160*k)))
    elif i==1:im=crop(letter,.28+.045*u,1.13-.12*u)
    elif i==2:im=crop(window,.07+.075*u,1.3+.16*u)
    elif i==3:im=crop(boat,.28+.08*u,1.02+.13*u)
    if i < 4:
        # Bring the memory in from darkness, then let the street lights return.
        strength=.82*smooth(min(t-a,b-t)/.32)+.18
        im=Image.blend(Image.new('RGB',size,(3,8,16)),im,strength)
    layer=layers[i]
    im.paste(layer,(0,0),layer)
    return im
with TemporaryDirectory() as tmp:
    extra=Path(tmp)/'bells.wav'
    audio=np.zeros(R*120+round(R*hold/24))
    for t,n in [(23,74),(24.5,69),(27.5,77),(30,76),(32,74),(36.5,69),(41,74),(43,77),(46.5,81),(48.5,77),(50,74)]:
        v=voice('bell',n)
        audio[int(t*R):int(t*R)+len(v)]+=.095*v
    for t,s in [(36.7,'foley-paper-b'),(52.2,'knock'),(52.6,'knock'),(53.1,'knock')]:
        v=sound(s)
        audio[int(t*R):int(t*R)+len(v)]+=.21*v
    with wave.open(str(extra),'wb') as f:
        f.setparams((1,2,R,0,'NONE','none'))
        f.writeframes((audio*32000).astype('<i2').tobytes())
    target=Path(tmp)/'victory.mp4'
    cmd=['ffmpeg','-v','error','-nostdin']
    writer=subprocess.Popen(cmd+['-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r','24','-i','-','-i',str(source),'-i',str(extra),
        '-filter_complex',"[1:a]volume='if(between(t,22,55),0.38,1)':eval=frame[m];[m][2:a]amix=inputs=2:normalize=0,alimiter=limit=0.95:level=0[a]",
        '-map','0:v','-map','[a]','-c:v','libx264','-threads','9','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',str(target)],stdin=subprocess.PIPE)
    reader=subprocess.Popen(cmd+['-i',str(source),'-an','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
    with writer.stdin, reader.stdout:
        for frame in range(2880):
            raw=reader.stdout.read(1280*720*3)
            if frame<96:
                im=crop(survivor,.23,1.09-.08*smooth(frame/96))
                im.paste(opening,(0,0),opening)
                if frame>=84:
                    im=Image.blend(im,Image.frombytes('RGB',size,raw),smooth((frame-84)/12))
                raw=im.tobytes()
            if 23*24<=frame<55*24:
                raw=insert(frame/24,Image.frombytes('RGB',size,raw)).tobytes()
            if 55*24<=frame<1500 or 93*24<=frame<100*24:
                shot=Image.frombytes('RGB',size,raw)
                label=reunion if frame<1500 else cheer
                shot.paste(label,(0,0),label)
                raw=shot.tobytes()
            if frame>=114*24+hold:
                still=Image.blend(Image.frombytes('RGB',size,raw),home,smooth((frame-114*24-hold)/24))
                if frame>=115*24+hold:
                    still.paste(left_wing,(0,0),left_wing)
                raw=Image.blend(still,Image.new('RGB',size),smooth((frame-119*24-hold)/24)).tobytes()
            writer.stdin.write(raw)
        # Continue the fireside still after the master ends, then fade as before.
        for frame in range(2880,2880+hold):
            writer.stdin.write(Image.blend(still,Image.new('RGB',size),smooth((frame-119*24-hold)/24)).tobytes())
    assert reader.wait()==writer.wait()==0
    shutil.copyfile(target,out)
