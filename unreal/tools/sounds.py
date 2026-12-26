# Cuts the web game's recordings into the pieces Unreal needs: loops at their exact length, and every take by itself. python3 sounds.py (needs ffmpeg)
import os, subprocess
here = os.path.dirname(os.path.abspath(__file__)); IN = here + '/../../assets/sound/'; OUT = here + '/../Plugins/Rearbound/Import/Sounds/'; os.makedirs(OUT, exist_ok=True)
LOOPS = {'motor-low': 3.555125, 'motor-high': 3.555125, 'road': 4, 'wind': 6, 'skid': 2.4, 'scrape': 1.9, 'palm': 2.4, 'city': 16, 'sea': 16}
SHOTS = {'crash': (3, 2.2), 'thump': (3, .7), 'tap': (5, .4), 'whoosh': (3, .85), 'pass': (4, 1.2), 'boost': (1, 1.55), 'horn': (3, 1.1), 'cash': (2, 1.3), 'bell': (1, 1.2), 'cheer': (5, 2.5), 'woo': (3, 1.05)}
cut = lambda name, start, long, out: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', IN + name + '.mp3', '-ss', str(start), '-t', str(long), '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '5', OUT + out + '.ogg'], check=True)
for n, long in LOOPS.items(): cut(n, .1, long, n)
for n, (takes, step) in SHOTS.items():
    for i in range(takes): cut(n, i * step, step, f'{n}_{i}')
for song, long in {'phonk': 84.3956, 'sunset': 80.84213, 'trap': 93.91306}.items(): cut(song, .1, long, song)
made = lambda out, long, graph: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-filter_complex', graph + ',aresample=44100[o]', '-map', '[o]', '-t', str(long), '-c:a', 'libvorbis', '-q:a', '5', OUT + out + '.ogg'], check=True)
# Made from nothing: a siren whose pitch is back where it began after 4 s, thunder that rolls away, and rain that fades into its own beginning.
SWEEP = '900*t-450/(2*PI*0.5)*(cos(2*PI*0.5*t)-1)*0.5'
made('siren', 4, f"aevalsrc='0.3*tanh(2.2*sin(2*PI*({SWEEP})))+0.1*sin(4*PI*({SWEEP}))':s=44100:d=4,lowpass=f=3200,highpass=f=300")
for i, (seed, low) in enumerate(((3, 180), (11, 120), (29, 260))):
    made(f'thunder_{i}', 5, f"anoisesrc=c=brown:r=44100:d=5:s={seed}:a=1,lowpass=f={low * 3},volume='(exp(-t*1.1)+0.5*exp(-abs(t-{0.7 + i * .4})*3)+0.3*exp(-abs(t-{1.9 + i * .3})*2))*min(1,t*{30 if i == 2 else 6})*(1-t/5)*2.6':eval=frame,alimiter=limit=0.9")
made('rain', 8, "anoisesrc=c=pink:r=44100:d=9:s=5:a=0.5,highpass=f=500,lowpass=f=9000,asplit[a][b];[a]atrim=1:9,asetpts=PTS-STARTPTS[a1];[b]atrim=0:1,asetpts=PTS-STARTPTS,afade=t=in:d=1:curve=qsin,adelay=7000:all=1[b1];[a1]afade=t=out:st=7:d=1:curve=qsin[a2];[a2][b1]amix=inputs=2:normalize=0:duration=longest")
print(len(os.listdir(OUT)), 'sounds', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) // 1024, 'KB')
