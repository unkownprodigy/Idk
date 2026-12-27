# Records everybody in js/folk.js with the Kokoro speech model (Apache 2.0): one MP3 each, and js/when.js, which says where every line is.
#   pip install kokoro-onnx soundfile;  python3 tools/voices.py model.onnx <folder with the speakers' .bin files> [part/of]
# With part/of (0/3, 1/3, 2/3) several of these can share the work. Run it with "when" as the last word to write when.js afterwards.
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ONLY = os.environ.get('ONLY') # one person's id, to record just that one again
OUT = os.path.join(ROOT, 'assets', 'voices')
os.makedirs(OUT, exist_ok=True)
model, speakers, part = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '0/1'
folk = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{EVERYONE}} from '{ROOT}/js/folk.js';console.log(JSON.stringify(EVERYONE))"]))
RATE, REST = 24000, 0.25
notes = os.path.join(tempfile.gettempdir(), 'rearbound-voices')
os.makedirs(notes, exist_ok=True)
if part == 'when':
    when = {p['id']: json.load(open(os.path.join(notes, p['id'] + '.json'))) for p in folk}
    open(os.path.join(ROOT, 'js', 'when.js'), 'w').write('// Written by tools/voices.py: where each line starts in its file, and how long it is, in seconds.\nexport default ' + json.dumps(when, separators=(',', ':')) + ';\n')
    sys.exit()
from kokoro_onnx import Kokoro
load = lambda n: np.fromfile(os.path.join(speakers, n + '.bin'), dtype=np.float32).reshape(-1, 1, 256)
names = sorted({s.split(':')[0] for p in folk for s in p['voice'].split(',')})
np.savez(os.path.join(notes, f'speakers{part[0]}.npz'), **{n: load(n) for n in names})
k = Kokoro(model, os.path.join(notes, f'speakers{part[0]}.npz'))
i, n = map(int, part.split('/'))
for p in [p for p in folk if p['id'] == ONLY] if ONLY else folk[i::n]:
    mix = sum(load(s.split(':')[0]) * float((s.split(':') + ['1'])[1]) for s in p['voice'].split(','))
    english = 'en-gb' if p['voice'][0] == 'b' else 'en-us'
    track, at, lines = [np.zeros(int(RATE * 0.1), np.float32)], 0.1, {}
    for key, text in p['lines'].items():
        a, _ = k.create(text, voice=mix, speed=p['speed'], lang=english)
        loud = np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)) or 1
        a = np.clip(a * 0.13 / loud, -0.97, 0.97)
        lines[key] = [round(at, 2), round(len(a) / RATE, 2)]
        track += [a, np.zeros(int(RATE * REST), np.float32)]
        at += len(a) / RATE + REST
    wav = os.path.join(notes, p['id'] + '.wav')
    sf.write(wav, np.concatenate(track), RATE)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-b:a', '32k', '-map_metadata', '-1', os.path.join(OUT, p['id'] + '.mp3')], check=True)
    json.dump(lines, open(os.path.join(notes, p['id'] + '.json'), 'w'))
    print(p['id'], round(at, 1), flush=True)
