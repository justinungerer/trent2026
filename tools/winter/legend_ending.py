"""Extend the Mack-corrected homecoming without replacing its greeting or score."""
from pathlib import Path
import subprocess as sp
import sys, tempfile, wave
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from score import R, voice

root = Path(__file__).resolve().parents[2]
art = root/'assets/legend'
# Source frame, then six-second shots. Focus values are proportional to the available pan.
reels = {
    18*24: [
        ('lights',.5,.36,1.02,'Across the world, the lights came back.'),
    ],
    55*24: [
        ('letter', .5,.34,1.02, 'Inside the paper she found a note.'),
    ],
    93*24: [
        ('trench', .5,.36,1.02, 'Far away, the men of Boat Twelve heard bells.'),
        ('trench', .68,.51,1.28, 'For a few minutes, the trench smelled of cinnamon.'),
        ('medals', .48,.4,1.01, 'Then Santa knelt in the snow in front of Trent.'),
        ('medals', .89,.08,1.53, '“Trent, I know what courage costs.”'),
        ('rescue', .5,.19,1.0, '“I saw you turn back on that beach.”'),
        ('rink', .5,.19,1.0, '“And that determination. You stayed on the ice'),
        ('helmet', .5,.24,1.03, 'until the keeper shut off the floodlights.”'),
        ('promise', .5,.39,1.0, '“And your loyalty, Trent. You always waited for Mack.”'),
        ('medals', .1,.05,1.35, '“He always waited for you.”'),
        ('medals', .12,.46,1.42, '“Your name is on this gold star. Thank you, Trent.”'),
        ('medals', .55,.84,1.26, 'Santa fastened a second gold medal to Mack’s collar.'),
    ],
    105*24: [
        ('keepsakes', .99,.97,1.65, 'Santa opened the Book of Christmas Heroes.'),
        ('keepsakes', .05,.31,1.55, 'He wrote two names in gold. Trent and Mack.'),
        ('walk', .5,.47,1.01, 'Two sets of tracks led home.'),
    ],
    2963: [
        ('peace', .5,.42,1.01, 'For Trent'),
        ('peace', .46,.34,1.16, 'I made this adventure for you.'),
        ('keepsakes', .2,.35,1.03, 'The best parts of this hero came from you.'),
        ('peace', .5,.4,1.06, 'Your courage. Your determination. The way you love Mack.'),
        ('peace', .5,.4,1.02, 'Merry Christmas, Trent.\nWith love, Uncle Justin'),
    ]
}
def score(length):
    mix = np.zeros((length*R,2))
    def place(at,kind,n,v):
        start=round(at*R)
        if start>=len(mix):return
        clip=voice(kind,n)[:len(mix)-start]
        mix[start:start+len(clip)]+=clip[:,None]*v
    for bar in range(length//6):
        base=[38,35,31,33,38,35,31,33][bar%8] if bar!=length//6-1 else 38
        for i,n in enumerate((0,7,12,15 if base==35 else 16)):
            place(bar*6+i*.08,'bow',base+n,.136 if i==0 else .084)
        for i,n in enumerate((0,3 if base==35 else 4,7,12,7,4)):
            place(bar*6+i*.82,'bell',base+24+n,.062)
    mix[-R*2:]*=np.linspace(1,0,2*R)[:,None]
    return np.tanh(mix*1.28)

def frames(shots):
    for j,(name,x,y,z,text) in enumerate(shots):
        image=Image.open(art/(name+'.webp')).convert('RGB')
        overlay=Image.new('RGBA',(1280,720))
        d=ImageDraw.Draw(overlay)
        for row in range(438,720):
            d.line((0,row,1280,row),fill=(3,8,16,int(242*min(1,(row-438)/185))))
        for size in (46,42,39,36,34):
            f=ImageFont.truetype('C:/Windows/Fonts/georgia'+('i' if text[0]=='“' or '\n' in text else '')+'.ttf',size)
            if d.multiline_textbbox((0,0),text,font=f)[2]<1200:break
        assert d.multiline_textbbox((0,0),text,font=f)[2]<1200,text
        d.multiline_text((640,622),text,font=f,anchor='mm',align='center',spacing=10,fill='#ffedc7',stroke_width=2,stroke_fill='#09111d')
        for k in range(144):
            u=(k/143)**2*(3-2*k/143)
            w=min(image.width,image.height*16/9)/(z+.072*(1-u if j%2 else u))
            h=w*9/16
            a,b=(image.width-w)*x,(image.height-h)*y
            shot=image.resize((1280,720),Image.Resampling.BICUBIC,box=(a,b,a+w,b+h))
            if name=='lights':
                from PIL import ImageEnhance
                shot=ImageEnhance.Brightness(shot).enhance(.18+.9*u)
            shot.paste(overlay,(0,0),overlay)
            fade=min(1,k/9,(143-k)/(28 if j==len(shots)-1 else 9))
            if fade<1:shot=Image.blend(Image.new('RGB',shot.size,(2,5,10)),shot,fade)
            yield shot.tobytes()

def build(source,dest):
    args=['ffmpeg','-nostdin','-v','error','-y']
    pcm=sp.check_output(args+['-i',source,'-vn','-ar',str(R),'-ac','2','-f','f32le','-'])
    samples=np.frombuffer(pcm,'<f4').reshape(-1,2)
    with tempfile.TemporaryDirectory() as folder:
        audio=Path(folder)/'score.wav'
        with wave.open(str(audio),'wb') as out:
            out.setparams((2,2,R,0,'NONE','none'))
            prev=0
            for frame,shots in reels.items():
                segment=samples[prev*1000:frame*1000].copy()
                segment[:12000]*=np.linspace(0,1,12000)[:,None]
                segment[-12000:]*=np.linspace(1,0,12000)[:,None]
                for part in (segment,score(6*len(shots))):
                    out.writeframes((part.clip(-1,1)*32760).astype('<i2').tobytes())
                prev=frame
        with sp.Popen(args+['-i',source,'-an','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=sp.PIPE) as src, sp.Popen(args+['-f','rawvideo','-s','1280x720','-r','24','-pix_fmt','rgb24','-i','-','-i',audio,'-c:v','libx264','-preset','veryfast','-threads','7','-crf','17','-pix_fmt','yuv420p','-g','48','-c:a','aac','-ar','48000','-b:a','160k','-movflags','+faststart',dest],stdin=sp.PIPE) as writer:
            with src.stdout,writer.stdin:
                for i in range(1,2964):
                    data=src.stdout.read(1280*720*3)
                    assert len(data)==1280*720*3
                    writer.stdin.write(data)
                    if i in reels:
                        for picture in frames(reels[i]):writer.stdin.write(picture)
            assert writer.wait()==src.wait()==0

if __name__=='__main__':
    build(sys.argv[1],sys.argv[2])
