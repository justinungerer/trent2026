"""Keep runtime fallback text, shot timings and MP4 revisions in lockstep."""
from render import scripts, ROOT, PLATES
import json

path=ROOT/'film-captions.js'
intro=path.read_text(encoding='utf-8-sig').split('window.TrentFilmCaptions = ',1)[1]
data={'opening':json.loads(intro.strip().rstrip(';'))['opening']}
# Keep the opening's independent version and cues from the opening edit.
for name,chapter,act,shots in scripts():
    data[name]=dict(frameCount=shots[-1][0],videoVersion={'cast':'cast-convoy-1','frost':'frost-ignition-1','packing-line':'packing-250-1', **dict.fromkeys(('the-scout-screen','workshop-approach','siding-signals','send-the-rescue-train','sort-the-first-crates','load-the-sleigh'),'extended-2')}.get(name,'boat-twelve-1'),
        shots=[[frame,text,PLATES[ref],kind] for frame,ref,kind,fx,text in shots[:-1]])
from chapter_one_cut import conform
conform(data)
assert len(data)==46
path.write_text("'use strict';\n\n// Film cues at 24 fps. Rebuild with tools/winter/publish.py.\nwindow.TrentFilmCaptions = {\n"+
    ',\n'.join('  '+json.dumps(name)+': {\n    "frameCount": '+str(d['frameCount'])+',\n    "videoVersion": "'+d['videoVersion']+'",\n    "shots": [\n'+
    ',\n'.join('      '+json.dumps(s,ensure_ascii=False) for s in d['shots'])+'\n    ]\n  }' for name,d in data.items())+'\n};\n',encoding='utf-8')
