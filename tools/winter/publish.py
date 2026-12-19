"""Keep runtime fallback text, shot timings and MP4 revisions in lockstep."""
from render import scripts, ROOT, PLATES
import json

path=ROOT/'film-captions.js'
intro=path.read_text(encoding='utf-8-sig').split('window.TrentFilmCaptions = ',1)[1]
data={'opening':json.loads(intro.strip().rstrip(';'))['opening']}
# Keep the opening's independent version and cues from the opening edit.
# Shared portrait plates revised for the blond Trent continuity pass.
portraits={2,12,24,26,28,37,39,40,41,42,43,50,51,54,64,72,95,100,102,103,108,112,113,114,115,116,117,128,129,147,148,151,154,156,159,160,162,163,164,172,179,185,212,221,267}
for name,chapter,act,shots in scripts():
    data[name]=dict(frameCount=shots[-1][0],videoVersion='night-trent-1' if chapter==1 else 'level-effects-1' if act else 'winter-cut-1',shots=[[frame,text,PLATES[ref],kind] for frame,ref,kind,fx,text in shots[:-1]])
    if any(s[1] in portraits for s in shots[:-1]):
        data[name]['videoVersion']='blond-trent-2'
    if name in ('above-the-lanterns', 'road-to-the-sleigh'):
        data[name]['videoVersion']='rooftop-vigil-1'
    if name=='camp': data[name]['videoVersion']='cell-2'
assert len(data)==46
path.write_text("'use strict';\n\n// Film cues at 24 fps. Rebuild with tools/winter/publish.py.\nwindow.TrentFilmCaptions = {\n"+
    ',\n'.join('  '+json.dumps(name)+': {\n    "frameCount": '+str(d['frameCount'])+',\n    "videoVersion": "'+d['videoVersion']+'",\n    "shots": [\n'+
    ',\n'.join('      '+json.dumps(s,ensure_ascii=False) for s in d['shots'])+'\n    ]\n  }' for name,d in data.items())+'\n};\n',encoding='utf-8')
