"""Publish the 33 illustrated interludes and their short music cues."""
from render import CHAPTERS, ROOT, HERE, PLATES
from score import score
from pathlib import Path
import subprocess,re,tempfile

out=ROOT/'assets/bridge-audio'
out.mkdir(exist_ok=True)
path=ROOT/'chapter-scenes.js'
js=re.sub(r'weather: "[a-z]", ', '', path.read_text(encoding='utf8'))
for chapter,part in enumerate((HERE/'bridges.txt').read_text(encoding='utf-8-sig').strip().split('\n\n')):
    group=[]
    for ix,line in enumerate(part.splitlines()):
        cue,text=line.split(' ',1)
        tag,_,effect=cue.partition('/')
        ref,kind=int(tag[:-1]),tag[-1]
        name=Path(PLATES[ref]).name
        assert name==f'{CHAPTERS[chapter]}-{ix+1:02}.webp'
        group.append((len(group)*168,ref,kind,effect,text))
        js,count=re.subn('(art: "'+re.escape(name)+'", line: ")[^"]*(".*?direction: )',lambda m:m[1]+text+m[2].replace('direction: ',f'weather: "{kind}", direction: '),js)
        assert count==1
        if ix in (1,3,8):
            with tempfile.TemporaryDirectory() as tmp:
                audio=Path(tmp)/'cue.wav'
                score(audio,[*group,(len(group)*168,)],chapter,[1,3,8].index(ix)+1)
                subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(audio),'-ar','48000','-b:a','112k','-movflags','+faststart',str(out/(Path(PLATES[group[0][1]]).stem+'.m4a'))],check=True)
            group=[]
    assert ix==8
assert chapter==10
path.write_text(js,encoding='utf8')
