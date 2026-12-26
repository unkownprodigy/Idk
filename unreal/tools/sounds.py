# Cuts the web game's recordings into the pieces Unreal needs: loops at their exact length, and every take by itself. python3 sounds.py (needs ffmpeg)
import os, subprocess
here = os.path.dirname(os.path.abspath(__file__)); IN = here + '/../../assets/sound/'; OUT = here + '/../Plugins/Rearbound/Import/Sounds/'; os.makedirs(OUT, exist_ok=True)
LOOPS = {'motor-low': 3.555125, 'motor-high': 3.555125, 'road': 4, 'wind': 6, 'skid': 2.4, 'scrape': 1.9, 'palm': 2.4, 'city': 16, 'sea': 16}
SHOTS = {'crash': (3, 2.2), 'thump': (3, .7), 'tap': (5, .4), 'whoosh': (3, .85), 'pass': (4, 1.2), 'boost': (1, 1.55), 'horn': (3, 1.1), 'cash': (2, 1.3), 'bell': (1, 1.2)}
cut = lambda name, start, long, out: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', IN + name + '.mp3', '-ss', str(start), '-t', str(long), '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '5', OUT + out + '.ogg'], check=True)
for n, long in LOOPS.items(): cut(n, .1, long, n)
for n, (takes, step) in SHOTS.items():
    for i in range(takes): cut(n, i * step, step, f'{n}_{i}')
cut('phonk', .1, 84.3956, 'phonk')
print(len(os.listdir(OUT)), 'sounds', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) // 1024, 'KB')
