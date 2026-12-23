"""Publish the 33 illustrated interludes and their sound effects."""
from render import CHAPTERS, ROOT, HERE, PLATES
from score import score
from pathlib import Path
import json, re, subprocess, tempfile

out = ROOT / 'assets/bridge-audio'
out.mkdir(exist_ok=True)
path = ROOT / 'chapter-scenes.js'
# The original commissions have their art briefs in the scene manifest.
briefs = dict(re.findall(r'art: "([^"]+)".*?direction: "([^"]+)"', path.read_text(encoding='utf8')))
js = ["'use strict';", "", "// Published by tools/winter/interludes.py. Keep the original art directions.",
      "window.TrentChapterScenes = {"]
parts = (HERE / 'bridges.txt').read_text(encoding='utf-8-sig').strip().split('\n\n')
assert len(parts) == 11
quote = lambda text: json.dumps(text, ensure_ascii=False)
for chapter, part in enumerate(parts):
    lines, extra = [], {}
    for line in part.splitlines():
        if line.startswith('+'):
            seconds, cue = line[1:].split(' ', 1)
            extra.setdefault(len(lines), []).append((round(float(seconds)*24), cue))
        else:
            lines.append(line)
    assert len(lines) == 12
    js.append(f'  "{CHAPTERS[chapter]}": {{')
    for act, (key, start, end) in enumerate([('afterFirst', 0, 3), ('afterSecond', 3, 6), ('chapterEnd', 6, 12)], 1):
        group = []
        js.append(f'    {key}: [')
        sequence = [shot for i in range(start,end) for shot in [*extra.get(i,[]),(168,lines[i])]]
        frame = 0
        for ix, (frames, line) in enumerate(sequence):
            cue, body = line.split(' ', 1)
            tag, _, effect = cue.partition('/')
            text, _, brief = body.partition(' | ')
            ref, kind = int(tag[:-1]), tag[-1]
            asset = Path(PLATES[ref])
            assert (ROOT / asset).is_file()
            name = asset.relative_to('assets/chapter-scenes').as_posix() if asset.parent.name == 'chapter-scenes' else asset.as_posix()
            direction = brief or briefs[name]
            group.append((frame, ref, kind, effect, text))
            frame += frames
            timing = f', frames: {frames}' if frames != 168 else ''
            js.append(f'      {{ art: {quote(name)}, line: {quote(text)}, weather: "{kind}", direction: {quote(direction)}{timing} }}'
                      + (',' if ix+1 < len(sequence) else ''))
        js.append('    ]' + (',' if act < 3 else ''))
        with tempfile.TemporaryDirectory() as tmp:
            audio = Path(tmp) / 'cue.wav'
            score(audio, [*group, (frame,)], chapter, act)
            target = out / (Path(PLATES[int(lines[start].split()[0].split('/')[0][:-1])]).stem + '.m4a')
            subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(audio),'-ar','48000',
                            '-b:a','112k','-movflags','+faststart',str(target)],check=True)
    js.append('  }' + (',' if chapter+1 < len(parts) else ''))
path.write_bytes(('\n'.join(js)+'\n};\n').encode('utf8'))
