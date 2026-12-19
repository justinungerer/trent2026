"""Prepare mobile encodes in a separate directory. Keep the master for difficult scenes."""
import sys, subprocess, re, shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
base=Path(__file__).resolve().parents[2]/'assets'
out=Path(sys.argv[1]).resolve()
assert not out.is_relative_to(base)
def encode(file):
    dest=out/file.relative_to(base)
    dest.parent.mkdir(exist_ok=True,parents=True)
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-hwaccel','cuda','-hwaccel_output_format','cuda',
        '-i',str(file),'-c:v','h264_nvenc','-preset','p5','-rc','vbr','-b:v','1100k','-maxrate','1750k',
        '-bufsize','2800k','-cq','23','-rc-lookahead','12','-g','48','-c:a','copy','-movflags','+faststart',str(dest)],check=True)
    log=subprocess.run(['ffmpeg','-nostdin','-nostats','-threads','2','-i',str(file),'-threads','2','-i',str(dest),
        '-filter_complex_threads','2','-lavfi','ssim','-an','-f','null','-'],capture_output=True,check=True).stderr
    quality=float(re.search(rb'All:([\d.]+)',log)[1])
    if quality<.985 or dest.stat().st_size>file.stat().st_size*.9:shutil.copyfile(file,dest)
    print(file.stem,quality,dest.stat().st_size,flush=True)
with ThreadPoolExecutor(2) as pool:
    films=sorted(base.glob('*-video/*.mp4'))
    if sys.argv[2:]:
        films=[f for f in films if f.stem in sys.argv[2:]]
        assert {f.stem for f in films}==set(sys.argv[2:])
    list(pool.map(encode,films))
