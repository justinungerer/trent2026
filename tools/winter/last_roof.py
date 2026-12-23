"""Render the 62-second landscape encounter film from the campaign paintings."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import render as r
from score import R, voice, sound

# Time, painting, focus, opening and closing zoom, atmosphere, subtitle
shots = [
    (0, 27, .5, .49, 1.02, 1.25, 'w', 'The convoy stopped. The bells fell silent.'),
    (3, 108, .5, .51, 1.33, 1.08, 'e', '“There you are, old man.”', 'Hitler'),
    (6, 1, .51, .31, 1.03, 1.38, 'l', '“I kept your cell.”', 'Hitler'),
    (9, 9, .5, .40, 1.14, 1.03, 'w', 'Trent stepped between them.'),
    (12, 40, .51, .25, 1.06, 1.25, 's', '“Buddy. Get him to the sleigh.”', 'Trent'),
    (15, 7, .5, .47, 1.25, 1.02, 'w', '“Trent, the roof is giving way!”', 'Buddy'),
    (18, 113, .55, .5, 1.10, 1.31, 'w', 'Mack held the left. Trent cut off the angle.'),
    (21, 111, .49, .29, 1.03, 1.24, 'e', '“I’ll burn every house beneath your feet.”', 'Hitler'),
    (24.5, 182, .54, .77, 1.04, 1.18, 'e', '“Step aside. Give me Santa.”', 'Hitler'),
    (27.5, 41, .49, .245, 1.09, 1.53, 'd', '“You have to get through me if you want Santa.”', 'Trent'),
    (32, 183, .5,.4,1.12,1.02,'d','At his feet, the reports. Fleet lost. Prison taken.'),
    (36, 108,.5,.4,1.12,1.27,'e','“One man did what an army couldn’t.”','Hitler'),
    (40, 111,.5,.5,1.04,1.17,'e','“Santa dies here. Christmas dies with him.”','Hitler'),
    (44, 311,.5,.38,1.02,1.14,'w','Trent lifted off his battered helmet.'),
    (48, 292,.5,.136,1.04,1.16,'s','Back on the ice. One faceoff. One opening.'),
    (52, 311,.5,.44,1.21,1.43,'d','“You should have left Christmas alone.”','Trent'),
    (57, None, .5, .43, 1.23, 1.01, 'w', 'THE LAST ROOF'),
]
duration = 62

def mix(path):
    track = np.zeros((R*duration, 2))
    def add(t, samples, volume, pan=0):
        start = round(t*R)
        data = samples[:len(track)-start]
        track[start:start+len(data)] += data[:, None]*volume*np.array([1-pan,1+pan])
    for i,t in enumerate(range(0,duration,4)):
        add(t, sound('foley-wind-b' if i%2 else 'foley-wind-a'), .18, (-1)**i*.26)
        for n,amp in [(26,.23),(33,.105),(39 if i<5 else 38,.066)]:
            add(t, voice('bow', n), amp)
    for t,n in [(0,86),(.19,93),(.47,86),(.64,93),(1,74)]:
        add(t,voice('bell',n),.08)
    add(3.95,voice('rise',0),.088)
    add(6,sound('foley-metal-b'),.48)
    add(6,voice('bell',38),.22)
    for t in [6,9,12,15,16.5,18,19,20,21,24.5,25.5,26.25,27,32]:
        add(t,voice('drum',0),.43)
        add(t+.15,voice('drum',0),.16)
    for i,t in enumerate([3,4.45,9.5,10.55,11.5]):
        add(t,sound('snow-step-a' if i%2 else 'snow-step-b'),.38,.35-i*.14)
    add(18.1,sound('mac-growl'),.33,-.55)
    add(18.7,sound('foley-metal-a'),.24)
    add(19.0,voice('rise',0),.08)
    add(21,sound('blast'),.27,-.22)
    add(24.5,sound('snow-step-b'),.41)
    add(26,sound('snow-step-a'),.47)
    track[int(R*27.5):R*32] *= np.linspace(1,0,R*9//2)[:,None]**5
    add(30,voice('rise',0),.115)
    add(32,sound('foley-impact-b'),.45)
    add(32,voice('bell',50),.18)
    add(3.2,sound('mac-growl'),.12,-.5)
    add(21.35,sound('mac-growl'),.21,-.5)
    add(32,sound('foley-paper-b'),.31)
    add(36.2,sound('mac-growl'),.24,-.5)
    add(40,voice('drum',0),.55)
    add(44,sound('foley-metal-b'),.32)
    add(48,voice('bell',76),.18)
    # Strip away the score. Wind, a low growl and two rasps of breath.
    track[52*R:57*R] *= np.linspace(1,0,5*R)[:,None]**5
    track[57*R:] = 0
    add(56.2,sound('foley-wind-a'),.18)
    add(58.6,sound('mac-growl'),.35,-.4)
    noise=np.random.default_rng(1944).normal(size=R)
    breath=np.convolve(noise,np.hanning(24)/12,mode='same')*np.sin(np.linspace(0,np.pi,R))**2
    for t in (57.1,60.1): add(t,breath,.18)
    track[-R:] *= np.linspace(1,0,R)[:,None]
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,R,0,'NONE',''))
        f.writeframes((np.tanh(track*1.3)*30500).astype('<i2').tobytes())

def frames(preview=False):
    r.W,r.H = 1280,720
    r.setup()
    prog = r.program
    prog['widescreen'].value = True
    # Photomontage: the burning skyline seen through the bars of Santa's cell.
    town = Image.open(r.ROOT/r.PLATES[111]).convert('RGB')
    skyline = r.ctx.texture(town.size,3,town.tobytes())
    skyline.build_mipmaps()
    skyline.use(3)
    prog['skyline'].value = 3
    source = Image.open(Path(__file__).with_name('last-roof-portrait.png')).convert('RGB')
    portrait = r.ctx.texture(source.size,3,source.tobytes())
    portrait.build_mipmaps()
    portrait.use(4)
    prog['archive'].value = 4
    for i,(start,ref,x,y,z0,z1,kind,line,*speaker) in enumerate(shots):
        prog['cutaway'].value = {3:1,21:2,24.5:3,36:1,40:2}.get(start,0)
        prog['throughBars'].value = ref == 182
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
        if speaker:
            name = speaker[0]
            label = ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf',30)
            tint = '#ff9076' if name == 'Hitler' else '#ffda94'
            pen.text((640,550),' '.join(name.upper()),font=label,anchor='mm',
                     fill=tint,stroke_width=2,stroke_fill='#080b12')
        assert face.getlength(line)<1160, line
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
            if end in (6,21,32): fade *= min(1,(count-j-1)/12)
            prog['clockData'].value = t,j/24,(count-j)/24,j/(count-1)
            prog['mixData'].value = fade,-.1 if title else .04,min(1,j/8,(count-j)/8),i*.24
            r.quad.render(vertices=3)
            yield r.screen.read(components=4)
        picture.release()
        words.release()
    portrait.release()
    skyline.release()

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
