"""Conform freshly rendered cast and night masters before publishing the campaign."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'assets'
# Cut on Buddy's radio going silent. Give the warning a destination, then
# return to Trent's hockey instincts, the skis and Mack. Omit the second title.
CUTS = [('opening',0,2856),('night',1081,1496),('opening',2856,3312)]
CAST_END = 2064

def conform(data):
    # Match the original plates and diptych sides in the illustrated fallback.
    import ast
    script=(ROOT/'tools/render_winter_opening.py').read_text(encoding='utf-8-sig')
    cuts=next(node.value.elts for node in ast.parse(script).body if isinstance(node,ast.Assign) and getattr(node.targets[0],'id','')=='cuts')
    plates=(Path(__file__).parent/'plates.txt').read_text().splitlines()
    def still(key):
        if isinstance(key,int):
            return [plates[key], 'w' if key in (75,78,84,5,175) else 'd']
        if key.startswith('opening-'):
            return ['assets/story-film-art/'+key+'.webp','w']
        return ['assets/opening-film-art/'+key.rstrip('01')+'.webp','w' if key.endswith('1') else 'd']
    opening_art={c.elts[0].value*24:still(c.elts[1].value) for c in cuts[:-1]}
    cast=data['cast']
    cast.update(frameCount=CAST_END,videoVersion='legend-1',
                shots=[s for s in cast['shots'] if s[0]<CAST_END])
    frames=0
    shots=[]
    for name,start,end in CUTS:
        for frame,line,*art in data[name]['shots']:
            if start<=frame<end:
                if not art:
                    art=opening_art[frame]
                shots.append([frames+frame-start,line,*art])
        frames+=end-start
    data['night']=dict(frameCount=frames,videoVersion='night-letter-1',shots=shots)

def edit(inputs,cuts,destination):
    args=['ffmpeg','-loglevel','error','-y']
    graph=[]
    for i,(name,start,end) in enumerate(cuts):
        args+=['-ss',str(start/24),'-i',str(inputs[name])]
        seconds=(end-start)/24
        fade=.65 if i==len(cuts)-1 else .18
        graph.append(f'[{i}:v]trim=end_frame={end-start},setpts=PTS-STARTPTS,fade=in:d=0.12,fade=out:st={seconds-fade}:d={fade}[v{i}]')
        graph.append(f'[{i}:a]atrim=end_sample={(end-start)*2000},asetpts=PTS-STARTPTS,afade=in:d=0.24,afade=out:st={seconds-.45}:d=0.45[a{i}]')
    graph.append(''.join(f'[v{i}][a{i}]' for i in range(len(cuts)))+f'concat=n={len(cuts)}:v=1:a=1[v][a]')
    out=destination.with_suffix('.cut.mp4')
    subprocess.run(args+['-filter_complex',';'.join(graph),'-map','[v]','-map','[a]','-c:v','libx264','-threads','6','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out)],check=True)
    out.replace(destination)

if __name__=='__main__':
    films={'opening':ASSETS/'opening.mp4','cast':ASSETS/'cast.mp4','night':ASSETS/'intro-video/night.mp4'}
    for name,frames in [('cast',CAST_END),('night',1597)]:
        assert int(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',str(films[name])]))==frames,'Use the uncut winter masters'
    edit(films,CUTS,films['night'])
    # Cast now ends with Santa’s narration. No convoy footage to trim.
