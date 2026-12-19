"""Render the 28-second landscape encounter film from the campaign paintings."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import render as r
from score import R, voice, sound

# Time, painting, focus, opening and closing zoom, atmosphere, subtitle
shots = [
    (0, 27, .5, .49, 1.02, 1.25, 'w', 'The sleigh bells fell silent.'),
    (3, 108, .5, .51, 1.33, 1.08, 'e', 'A voice came out of the dark.'),
    (6, 1, .51, .31, 1.03, 1.38, 'l', '“I kept your cell, old man.”'),
    (9, 9, .5, .40, 1.14, 1.03, 'w', 'Trent felt Santa flinch.'),
    (12, 40, .51, .25, 1.06, 1.25, 's', '“Buddy. Get him to the sleigh.”'),
    (15, 7, .5, .47, 1.25, 1.02, 'w', '“What do I tell the children?”'),
    (18, 113, .55, .5, 1.10, 1.31, 'w', 'Trent lowered the lantern.'),
    (20.5, 41, .49, .245, 1.13, 1.53, 'd', '“Tell them Santa’s on his way.”'),
    (24, None, .5, .43, 1.23, 1.01, 'w', 'THE LAST ROOF'),
]
duration = 28

def mix(path):
    track = np.zeros((R*duration, 2))
    def add(t, samples, volume, pan=0):
        start = round(t*R)
        data = samples[:len(track)-start]
        track[start:start+len(data)] += data[:, None]*volume*np.array([1-pan,1+pan])
    for i,t in enumerate([0,4,8,12,16,20,24]):
        add(t, sound('foley-wind-b' if i%2 else 'foley-wind-a'), .18, (-1)**i*.26)
        for n,amp in [(26,.23),(33,.105),(39 if i<5 else 38,.066)]:
            add(t, voice('bow', n), amp)
    for t,n in [(0,86),(.19,93),(.47,86),(.64,93),(1,74)]:
        add(t,voice('bell',n),.08)
    add(3.95,voice('rise',0),.088)
    add(6,sound('foley-metal-b'),.48)
    add(6,voice('bell',38),.22)
    for t in [6,9,12,15,16.5,18,19,20,24]:
        add(t,voice('drum',0),.43)
        add(t+.15,voice('drum',0),.16)
    for i,t in enumerate([3,4.45,9.5,10.55,11.5]):
        add(t,sound('snow-step-a' if i%2 else 'snow-step-b'),.38,.35-i*.14)
    add(18.7,sound('foley-metal-a'),.24)
    track[int(R*20.5):R*24] *= np.linspace(1,0,R*7//2)[:,None]**5
    add(22,voice('rise',0),.115)
    add(24,sound('foley-impact-b'),.45)
    add(24,voice('bell',50),.18)
    track[-R:] *= np.linspace(1,0,R)[:,None]
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,R,0,'NONE',''))
        f.writeframes((np.tanh(track*1.3)*30500).astype('<i2').tobytes())

def frames(preview=False):
    r.W,r.H = 1280,720
    r.setup()
    prog = r.program
    prog['widescreen'].value = True
    for i,(start,ref,x,y,z0,z1,kind,line) in enumerate(shots):
        title = ref is None
        path = 'chimney-road/art/boxing-rooftop.webp' if title else r.PLATES[ref]
        image = Image.open(r.ROOT/path).convert('RGB')
        picture = r.ctx.texture(image.size,3,image.tobytes())
        picture.build_mipmaps()
        picture.use(0)
        text = Image.new('RGBA',(r.W,r.H))
        pen = ImageDraw.Draw(text)
        font = 'georgiab' if title else 'georgiai' if line.startswith('“') else 'georgia'
        face = ImageFont.truetype('C:/Windows/Fonts/'+font+'.ttf',82 if title else 48)
        if title:
            for top in [284,438]:
                pen.line((264,top,1016,top),fill='#aa7743',width=3)
        pen.text((640,360 if title else 610),line,font=face,anchor='mm',fill='#ffdfaa' if title else '#fff0da',stroke_width=2,stroke_fill='#080b12')
        words = r.ctx.texture(text.size,4,text.tobytes())
        words.use(1)
        ratio = image.width/image.height*r.H/r.W
        prog['lens'].value = min(1,1/ratio),min(1,ratio),x,y
        prog['cues'].value = z0,z1,'dwsrebl'.index(kind),(-1)**i
        end = shots[i+1][0] if not title else duration
        count = round((end-start)*24)
        for j in ([count//2] if preview else range(count)):
            t = start+j/24
            fade = min(1,t*2,(duration-t)*1.5)
            if i in (1,7): fade *= min(1,(count-j-1)/12)
            prog['clockData'].value = t,j/24,(count-j)/24,j/(count-1)
            prog['mixData'].value = fade,-.1 if title else .04,min(1,j/8,(count-j)/8),i*.24
            r.quad.render(vertices=3)
            yield r.screen.read(components=4)
        picture.release()
        words.release()

if __name__ == '__main__':
    with TemporaryDirectory() as temp:
        audio = Path(temp)/'last-roof.wav'
        mix(audio)
        target = r.ROOT/'chimney-road/art/last-roof.mp4'
        args = ['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1280x720','-r','24','-i','pipe:0','-i',str(audio),
                '-c:v','libx264','-preset','veryfast','-crf','21','-maxrate','2700k','-bufsize','4800k','-pix_fmt','yuv420p','-g','48',
                '-c:a','aac','-ar','48000','-b:a','160k','-movflags','+faststart',str(target)]
        with subprocess.Popen(args,stdin=subprocess.PIPE) as proc:
            with proc.stdin:
                for frame in frames():
                    proc.stdin.write(frame)
            if proc.wait(): raise RuntimeError('Encoding failed')
