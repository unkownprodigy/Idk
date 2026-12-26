# Packs the rider's recorded moves (Import/rider.glb) and the bikes' hinges into Private/Shapes.inl, so that nothing has to be loaded. python3 poses.py
import json, math, os, struct
here = os.path.dirname(os.path.abspath(__file__)); I = here + '/../Plugins/Rearbound/Import/'
b = open(I + 'rider.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]
def read(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    f = struct.unpack_from('<%df' % (a['count'] * k), B, o); return [f[j:j + k] for j in range(0, len(f), k)]
def mul(a, b): x, y, z, w = a; X, Y, Z, W = b; return (w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W, w*W - x*X - y*Y - z*Z)
names = ['torso', 'head'] + [p + s for s in 'RL' for p in ('upperArm', 'foreArm', 'hand', 'thigh', 'shin', 'foot')]
node = {x['name']: i for i, x in enumerate(J['nodes']) if 'mesh' not in x and x.get('name')}
rest = {k: (J['nodes'][node[k]].get('translation', [0, 0, 0]), J['nodes'][node[k]].get('rotation', [0, 0, 0, 1])) for k in names}
out = ['// Made by unreal/tools/poses.py from what the web game\'s rider does. Do not edit.', 'constexpr int BoneCount = %d, PoseRate = 15;' % len(names),
       'const char* const BoneNames[] = { %s };' % ', '.join('"%s"' % k for k in names),
       'const double RestAt[][3] = { %s };' % ', '.join('{ %s }' % ', '.join('%.5f' % v for v in rest[k][0]) for k in names)]
data, clips = [], []
for a in J['animations']:
    ch = {(c['target']['node'], c['target']['path']): read(a['samplers'][c['sampler']]['output']) for c in a['channels']}
    count = len(ch[(node['torso'], 'translation')]); frames = range(0, count, 2); clips.append((a['name'], len(data) // (7 * len(names)), len(frames)))
    for f in frames:
        for k in names:
            t = ch[(node[k], 'translation')][f]; q = ch[(node[k], 'rotation')][f]; x, y, z, w = rest[k][1]; d = mul(q, (-x, -y, -z, w)); l = math.hypot(*d)
            data += [round(v * 8000) for v in t] + [round(v / l * 32000) for v in d]
assert max(map(abs, data)) < 32768
out += ['struct ClipSpan { const char* name; int first, count; };', 'const ClipSpan Clips[] = { %s };' % ', '.join('{ "%s", %d, %d }' % c for c in clips), 'const short PoseData[] = {'] + [','.join(map(str, data[i:i + 98])) + ',' for i in range(0, len(data), 98)] + ['};']
H = json.load(open(I + 'bikes.json'))['hinges']; out += ['struct Hinges { double rear[3], fender[3], turn[3], front[3], grip[3], rake; }; // where each part turns, metres from the rear axle\'s place', 'const Hinges BikeHinges[] = {']
for k in ('varg', 'surron'):
    h = H[k]; q = h['turn']['turn']; assert abs(q[1]) < 1e-6 and abs(q[2]) < 1e-6, k
    out.append('\t{ %s, %.6f },' % (', '.join('{ %s }' % ', '.join('%.6f' % v for v in h[p]['at']) for p in ('rear', 'fender', 'turn', 'front', 'grip')), 2 * math.atan2(q[0], q[3])))
out.append('};')
p = here + '/../Plugins/Rearbound/Source/Rearbound/Private/Shapes.inl'; open(p, 'w').write('\n'.join(out) + '\n'); print(len(clips), 'moves,', len(data) // 7 // len(names), 'poses,', os.path.getsize(p) // 1024, 'KB')
