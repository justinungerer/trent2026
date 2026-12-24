"""Render the illustrated victory film over a single uninterrupted master."""
from pathlib import Path
import subprocess as sp
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

root = Path(__file__).resolve().parents[2]
art = root/'assets/legend'
# Offsets refer to the unextended homecoming. Each new line lasts six seconds.
reels = {
    18*24: [
        ('lights',.5,.36,1.02,'One by one, the lights came back.'),
    ],
    41*24: [
        ('trench', .5,.36,1.02, 'In a trench, his old shipmates heard bells.'),
        ('trench', .68,.51,1.28, 'For a few minutes, the trench smelled of cinnamon.'),
    ],
    55*24: [
        ('letter', .5,.34,1.02, 'Her father read the little tag aloud.'),
    ],
    92*24+12: [
        ('medals', .48,.4,1.01, 'Santa knelt beside Trent and lowered his voice.'),
        ('medals', .89,.08,1.53, '“Do you know when I first heard your name?”'),
        ('rescue', .5,.19,1.0, '“A soldier wrote to me about a boy who turned back.”'),
        ('rink', .5,.146,1.0, '“I’d seen you stay on the ice long after practice.”'),
        ('helmet', .5,.24,1.03, '“Tonight you showed that same determination.”'),
        ('promise', .5,.39,1.0, '“And when you could have run, you waited for Mack.”'),
        ('medals', .1,.05,1.35, '“He always waited for you, too.”'),
        ('medals', .1,.54,1.48, '“For courage and loyalty. Thank you, Trent.”'),
        ('medals', .55,.84,1.26, 'Santa slipped the second star over Mack’s head.'),
    ],
    105*24: [
        ('keepsakes', .99,.97,1.65, 'Santa opened the Book of Christmas Heroes.'),
        ('keepsakes', .05,.31,1.55, 'He wrote two names in gold. Trent and Mack.'),
        ('walk', .5,.47,1.01, 'Two sets of tracks led home.'),
    ],
    2939: [
        ('peace', .5,.42,1.01, 'Dear Trent,'),
        ('peace', .46,.34,1.16, 'I made this adventure for you.'),
        ('keepsakes', .2,.35,1.03, 'I already knew what kind of hero you’d be.'),
        ('peace', .5,.4,1.06, 'I see it in your courage, your determination,\nand the way you love Mack.'),
        ('peace', .5,.4,1.02, 'Merry Christmas, Trent.\nWith love, Uncle Justin'),
    ]
}
FPS=24
TOTAL=2963+144*sum(map(len,reels.values()))
SIZE=(1280,720)

def caption(text):
    layer=Image.new('RGBA',SIZE)
    draw=ImageDraw.Draw(layer)
    for row in range(438,720):
        draw.line((0,row,1280,row),fill=(3,8,16,int(242*min(1,(row-438)/185))))
    italic=text.startswith('“') or '\n' in text or text=='Dear Trent,'
    for size in (46,42,39,36,34):
        font=ImageFont.truetype('C:/Windows/Fonts/georgia'+('i' if italic else '')+'.ttf',size)
        if draw.multiline_textbbox((0,0),text,font=font)[2]<1200:break
    assert draw.multiline_textbbox((0,0),text,font=font)[2]<1200,text
    draw.multiline_text((640,622),text,font=font,anchor='mm',align='center',spacing=10,
                        fill='#ffedc7',stroke_width=2,stroke_fill='#09111d')
    return layer

def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)

def frames(shots,previous,following):
    # Dissolve at the picture level without shortening a single caption.
    for j,(name,x,y,z,text) in enumerate(shots):
        image=Image.open(art/(name+'.webp')).convert('RGB')
        overlay=caption(text)
        last=j==len(shots)-1
        end=last and following is None
        length=168 if end else 144
        for k in range(length):
            u=smooth(k/(length-1))
            w=min(image.width,image.height*16/9)/(z+.072*(1-u if j%2 else u))
            h=w*9/16
            a,b=(image.width-w)*x,(image.height-h)*y
            shot=image.resize(SIZE,Image.Resampling.BICUBIC,box=(a,b,a+w,b+h))
            if name=='lights':
                shot=ImageEnhance.Brightness(shot).enhance(.52+.55*u)
            shot.paste(overlay,(0,0),overlay)
            if k<14:shot=Image.blend(previous,shot,smooth((k+1)/14))
            if last and not end and k>=130:shot=Image.blend(shot,following,smooth((k-130)/14))
            if end and k>=length-24:shot=Image.blend(shot,Image.new('RGB',SIZE),smooth((k-length+25)/24))
            yield shot.tobytes()
        previous=shot

def build(source,dest):
    # A single continuous score runs underneath the entire edit, including the dedication.
    args=['ffmpeg','-nostdin','-v','error','-y']
    score=root/'assets/audio/homecoming.m4a'
    with sp.Popen(args+['-i',source,'-an','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=sp.PIPE) as src, sp.Popen(args+['-f','rawvideo','-s','1280x720','-r','24','-pix_fmt','rgb24','-i','-','-i',score,'-c:v','libx264','-preset','veryfast','-threads','7','-crf','18','-pix_fmt','yuv420p','-g','48','-c:a','copy','-movflags','+faststart',dest],stdin=sp.PIPE) as writer:
        with src.stdout,writer.stdin:
            previous=None
            for i in range(2963):
                data=src.stdout.read(1280*720*3)
                assert len(data)==1280*720*3
                if i in reels:
                    following=Image.frombytes('RGB',SIZE,data) if i!=2939 else None
                    for picture in frames(reels[i],Image.frombytes('RGB',SIZE,previous),following):
                        writer.stdin.write(picture)
                # Replace the old end fade with one that follows the signed card.
                if i<2939:writer.stdin.write(data)
                previous=data
        assert writer.wait()==src.wait()==0

if __name__=='__main__':
    build(sys.argv[1],sys.argv[2])
