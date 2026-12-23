"""Render clean plates and a frame-locked score with ModernGL, Pillow, NumPy and FFmpeg."""
from pathlib import Path
from PIL import Image, ImageFont, ImageDraw
import json, subprocess, sys, time, tempfile, os
import shutil
import moderngl as gl
import numpy as np
from score import score

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
W,H=720,1280
PLATES=(HERE/'plates.txt').read_text().splitlines()
DUR=json.loads((HERE/'durations.json').read_text())
CHAPTERS='prologue night frost rail yard tower shelf wire camp wrap chimney cast'.split()
def scripts():
    for section in (HERE/'cuts.txt').read_text(encoding='utf-8-sig').strip().split('\n\n'):
        header,*lines=section.splitlines()
        name,chapter,act=header.split()
        shots=[]
        total=DUR[name]
        weights=[]
        for line in lines:
            cue,text=line.split(' ',1)
            shot,_,effect=cue.partition('/')
            weights.append(max(4.2,min(7.2,len(text.split())*.43+1.6)))
            shots.append((int(shot[:-1]),shot[-1],effect,text))
        starts=[round(total*sum(weights[:i])/sum(weights)) for i in range(len(lines))]
        yield name,CHAPTERS.index(chapter),int(act),[(a,*s) for a,s in zip(starts,shots)]+[(total,)]
def caption(line, billing=False):
    im=Image.new('RGBA',(W,H))
    d=ImageDraw.Draw(im)
    if billing:
        name,line=line.split('. ',1)
        title=ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf',60)
        d.text((360,883),name,anchor='mm',font=title,fill='#ffe1a2',stroke_width=2,stroke_fill='#160f0b')
        d.line((210,938,510,938),fill='#daaa65',width=2)
    for size in (43,41,39,37,35):
        font=ImageFont.truetype(os.environ.get('WINTER_FONT','C:/Windows/Fonts/georgia'+('i' if line.startswith('“') else '')+'.ttf'),size)
        lines=['']
        for word in line.split():
            if font.getlength((lines[-1]+' '+word).strip())>610:lines.append(word)
            else:lines[-1]=(lines[-1]+' '+word).strip()
        if len(lines)<=4:break
    assert len(lines)<=4 and all(font.getlength(s)<650 for s in lines),line
    for j,row in enumerate(lines):
        d.text((360,(1056 if billing else 1032)+(j-(len(lines)-1)/2)*size*1.31),row,font=font,anchor='mm',fill='#fff3dd',stroke_width=2,stroke_fill='#0b111c')
    return im

def setup():
    global ctx,screen,program,quad,cloud
    ctx=gl.create_standalone_context()
    print(ctx.info['GL_RENDERER'],flush=True)
    screen=ctx.simple_framebuffer((W,H),components=4)
    screen.use()
    program=ctx.program(vertex_shader="""#version 330
    out vec2 uv;
    void main(){
        uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
        gl_Position=vec4(uv*2.-1.,0.,1.);
    }""",fragment_shader=(HERE/'film.frag').read_text(encoding='utf-8-sig'))
    quad=ctx.vertex_array(program,[])
    rng=np.random.default_rng(25)
    fog=np.zeros((512,512))
    for side in (5,12,25,60,144):
        a=rng.uniform(0,255,(side,side)).astype('uint8')
        fog+=np.array(Image.fromarray(np.tile(a,(3,3))).resize((1536,1536),Image.Resampling.BICUBIC))[512:1024,512:1024]*.2
    cloud=ctx.texture((512,512),1,fog.astype('uint8').tobytes())
    cloud.use(2)
    for i,n in enumerate(['plate','words','haze']):program[n].value=i

def frames(shots,chapter,act,still=False):
    for idx,(start,ref,kind,fx,line) in enumerate(shots[:-1]):
        count=shots[idx+1][0]-start
        img=Image.open(ROOT/PLATES[ref]).convert('RGB')
        if ref in (180,286,287,288):
            edge=img.width//2
            img=img.crop((edge+3,0,img.width,img.height) if kind in ('w','b') else (0,0,edge-3,img.height))
        aspect=img.width/img.height*H/W
        pic=ctx.texture(img.size,3,img.tobytes())
        pic.build_mipmaps()
        words=ctx.texture((W,H),4,caption(line, chapter==CHAPTERS.index('cast') and line.startswith(('Trent Ungerer.', 'Mack.', 'Buddy.', 'Rudolph.', 'Santa Claus.'))).tobytes())
        pic.use(0)
        words.use(1)
        program['cutaway'].value=4 if fx=='convoy' else 0
        if fx=='convoy':
            portrait=Image.open(HERE/'last-roof-portrait.png').convert('RGB')
            archive=ctx.texture(portrait.size,3,portrait.tobytes())
            archive.build_mipmaps()
            archive.use(4)
            program['archive'].value=4
        program['cockpit'].value={'arm':1,'throttle':2}.get(fx,0)
        seed=idx+chapter*7+act*3
        deep=ref in [s[1] for s in shots[:idx]]
        x,y=FOCUS.get(ref,(.5,.37))
        far=1.31 if deep else 1.015
        close=1.58 if deep else 1.16+.045*(seed%4)
        # When Mack reacts, cut in from the pair to his eyeline.
        if ref==49 and chapter==CHAPTERS.index('cast'):
            x,y,close=.94,.55,1.12
        elif ref==288 and kind=='w' and act==3:
            x,y,far,close=.95,.57,1.62,1.84
        elif ref==287 and chapter==2 and act==3:
            x,y,far,close=.76,.68,1.51,1.82
        elif ref==287 and chapter==1 and act==2:
            x,y,far,close=.83,.82,1.38,1.85
        program['lens'].value=min(1,1/aspect),min(1,aspect),x,y
        z=(close,far) if seed%3==1 or kind=='b' else (far,close)
        program['cues'].value=*z,'dwsrebl'.index(kind),(-1 if seed%2 else 1)
        for j in ([count//2] if still else range(count)):
            t=start+j
            fade=min(1,t/15,(shots[-1][0]-t)/19)
            cap=min(1,j/9,(count-j)/8)
            program['clockData'].value=t/24,j/24,(count-j)/24,j/(count-1)
            program['mixData'].value=fade,.79 if chapter==9 else .33 if kind in 'de' else .04,cap,seed*.147
            quad.render(vertices=3)
            yield screen.read(components=4)
        if fx=='convoy': archive.release()
        words.release()
        pic.release()

FOCUS={287:(.49,.55),286:(.82,.45),50:(.86,.02),64:(.68,.01),72:(.74,.01),117:(.34,.02),
 16:(.48,.23),84:(.56,.14),89:(.54,.19),
 1:(.51,.38),2:(.42,.54),3:(.55,.55),6:(.64,.32),11:(.48,.54),20:(.57,.39),23:(.53,.42),
 35:(.52,.32),48:(.44,.65),49:(.59,.46),51:(.67,.59),57:(.56,.51),61:(.62,.45),62:(.35,.4),
 74:(.54,.59),86:(.49,.46),90:(.46,.66),94:(.41,.66),101:(.62,.47),108:(.07,.01),114:(.37,.01),
 119:(.5,.67),123:(.68,.58),136:(.45,.47),151:(.97,.24),160:(.22,.01),164:(.65,.42),175:(.55,.45),
 180:(.79,.43),186:(.75,.39),223:(.42,.5),228:(.47,.65),238:(.66,.49),241:(.47,.51),269:(.5,.55)}
def render(name,chapter,act,shots):
    dest=ROOT/'assets'/('' if name=='cast' else 'intro-video' if not act else 'level-video')/(name+'.mp4')
    start=time.time()
    with tempfile.TemporaryDirectory(dir=ROOT.parent) as folder:
        audio=Path(folder)/'take.wav'
        target=audio.with_suffix('.mp4')
        if name=='cast':
            # Include the track for standalone viewers. In game the live track
            # runs at its original tempo straight through the production reel.
            song=ROOT/'assets/audio/christmas-metal/playlist-songs/01-jingle-bells.mp3'
            duration=shots[-1][0]/24
            subprocess.run(['ffmpeg','-v','error','-i',str(song),'-t',str(duration),
                '-af',f'afade=t=out:st={duration-1.5}:d=1.5',str(audio)],check=True)
        else:
            score(audio,shots,chapter,act)
        encoder=['-c:v','h264_nvenc','-preset','p4','-rc','vbr','-cq','21','-b:v','0'] if not os.getenv('WINTER_CPU') else ['-c:v','libx264','-preset','veryfast','-crf','22','-threads','7']
        # One generation from the painted plates for mobile delivery.
        mobile = os.getenv('WINTER_MOBILE') and not os.getenv('WINTER_CPU') and name!='cast'
        if mobile:
            encoder=['-c:v','h264_nvenc','-preset','p4','-rc','vbr','-cq','21','-b:v','1350k']
        args=['ffmpeg','-nostdin','-v','error','-f','rawvideo','-pixel_format','rgba','-video_size','720x1280','-framerate','24','-i','pipe:0','-i',str(audio),*encoder,'-maxrate','1850k' if mobile else '3200k','-bufsize','3100k' if mobile else '5400k','-g','48','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-ar','48000','-movflags','+faststart',str(target)]
        with subprocess.Popen(args,stdin=subprocess.PIPE) as proc:
            with proc.stdin:
                for data in frames(shots,chapter,act):proc.stdin.write(data)
            if proc.wait():raise RuntimeError(name)
        shutil.copyfile(target,dest)
    print(name,round(time.time()-start,1),dest.stat().st_size,flush=True)
def refresh_level_audio(name, chapter, act, shots):
    dest=ROOT/'assets'/'level-video'/(name+'.mp4')
    with tempfile.TemporaryDirectory(dir=ROOT.parent) as folder:
        audio=Path(folder)/'effects.wav'
        target=audio.with_suffix('.mp4')
        score(audio,shots,chapter,act)
        subprocess.run(['ffmpeg','-nostdin','-v','error','-i',str(dest),'-i',str(audio),
            '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','128k',
            '-ar','48000','-movflags','+faststart',str(target)],check=True)
        shutil.copyfile(target,dest)
    print(name,flush=True)

if __name__=='__main__':
    if 'level-audio' in sys.argv:
        for movie in scripts():
            if movie[2]:refresh_level_audio(*movie)
    else:
        setup()
        for movie in scripts():
            if movie[0] in sys.argv or 'all' in sys.argv:render(*movie)
