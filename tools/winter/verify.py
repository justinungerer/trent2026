"""Audit all campaign movie files against the production timeline."""
import json,subprocess,sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[2]
assets=root/'assets'
data=json.loads((root/'film-captions.js').read_text(encoding='utf-8-sig').split('window.TrentFilmCaptions = ')[1].strip().rstrip(';'))
delivery=Path(sys.argv[1]) if len(sys.argv)>1 else assets
movies=[*delivery.glob('*-video/*.mp4'),*assets.glob('*.mp4')]
cues=list((assets/'bridge-audio').glob('*.m4a'))
assert {p.stem for p in movies}==set(data)|{'ending'}
assert len(movies)==47 and len(cues)==33
movies.append(root/'chimney-road/art/last-roof.mp4')
landscape={'ending':246*24+83,'last-roof':62*24}
for name,film in data.items():
    starts=[shot[0] for shot in film['shots']]+[film['frameCount']]
    assert starts[0]==0 and all(a<b for a,b in zip(starts,starts[1:])),name
    for shot in film['shots']:
        if name!='opening':
            assert (root/shot[2]).is_file(),(name,shot[2])

# The original seven-second cuts now include short memory shots.
import re
timings={}
for chapter in (Path(__file__).parent/'bridges.txt').read_text(encoding='utf8').strip().split('\n\n'):
    index=0
    pending=0
    for line in chapter.splitlines():
        if line.startswith('+'):
            pending+=float(line.split()[0])
            continue
        if index in (0,3,6):
            plate=int(re.match(r'\d+',line).group())
            key=Path((Path(__file__).parent/'plates.txt').read_text().splitlines()[plate]).stem
            timings[key]=0
        timings[key]+=7+pending
        pending=0
        index+=1

def check(file):
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(file)]))['streams']
    if file.suffix=='.m4a':
        sec=timings[file.stem]
    else:
        v=streams[0]
        frames=landscape[file.stem] if file.stem in landscape else data[file.stem]['frameCount']
        assert v['codec_name']=='h264' and int(v['nb_frames'])==frames and v['r_frame_rate']=='24/1',file
        assert (v['width'],v['height'])==((1280,720) if file.stem in landscape else (720,1280)),file
        sec=frames/24
    audio=streams[-1]
    assert audio['codec_name']=='aac' and abs(float(audio['duration'])-sec)<.05,(file,audio)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(check,movies+cues))
print('48 H.264 films and 33 interlude effects tracks verified.')
