"""Sculpts the rider and writes assets/rider.glb (rigged, skinned, textured).
   pip install numpy scipy scikit-image fast-simplification opencv-python-headless
Units: 3 = 1 metre. Standing A-pose, +y up, facing -z, +x is the rider's right."""
import json, os, pickle, struct, sys
os.environ.setdefault('OMP_NUM_THREADS', '1')
from multiprocessing import Pool
import cv2
import fast_simplification
import numpy as np
from scipy.interpolate import RBFInterpolator
from skimage import measure

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/rider.glb'
A = lambda *v: np.array(v, float)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
# The character sheet: face from the front and side, jeans from the front and back.
REF = lin(cv2.imread(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rider-ref.png'))[..., ::-1] / 255.)
def look(img, x, y):  # samples a picture at pixel positions
    n = len(x); pad = -n % 1024; m = [np.pad(np.asarray(a, 'f4'), (0, pad)).reshape(-1, 1024) for a in (x, y)]
    return cv2.remap(img.astype('f4'), m[0], m[1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 3)[:n].clip(0)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ------------------------------------------------------------ skeleton
ARM = A(np.sin(.72), -np.cos(.72), 0)
J = {'pelvis': A(0, 2.85, 0), 'neck': A(0, 4.47, 0), 'head': A(0, 4.84, -.08)}
for s, k in ((1, 'R'), (-1, 'L')):
    m = A(s, 1, 1)
    J['shoulder' + k] = A(.46 * s, 4.15, 0)
    J['elbow' + k] = J['shoulder' + k] + ARM * m * .98
    J['hand' + k] = J['elbow' + k] + ARM * m * .95
    J['hip' + k], J['knee' + k], J['ankle' + k] = A(.22 * s, 2.85, 0), A(.22 * s, 1.55, 0), A(.22 * s, .3, 0)
BONES = [('torso', 'pelvis', None), ('head', 'head', 'torso')]
for k in 'RL':
    BONES += [('upperArm' + k, 'shoulder' + k, 'torso'), ('foreArm' + k, 'elbow' + k, 'upperArm' + k), ('hand' + k, 'hand' + k, 'foreArm' + k),
              ('thigh' + k, 'hip' + k, 'torso'), ('shin' + k, 'knee' + k, 'thigh' + k), ('foot' + k, 'ankle' + k, 'shin' + k)]
INDEX = {b[0]: i for i, b in enumerate(BONES)}
def basis(name):
    """Bone axes: y points back up the limb, x along the hinge."""
    m = np.eye(4)
    side = 1 if name.endswith('R') else -1
    d = ARM * A(side, 1, 1)
    if 'Arm' in name:
        y = -d; x = np.cross(d, A(0, 0, -1))
    elif name.startswith('hand'):
        y = -d; x = A(0, 0, side)
    else:
        y = A(0, 1, 0); x = A(1, 0, 0)
    m[:3, 0], m[:3, 1], m[:3, 2] = x, y, np.cross(x, y)
    m[:3, 3] = J[dict((b[0], b[1]) for b in BONES)[name]]
    return m
WORLD = {b[0]: basis(b[0]) for b in BONES}

# ------------------------------------------------------------ distance functions on (N, 3) points
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ball(p, c, r): return np.linalg.norm(p - A(*c), axis=1) - r
def egg(p, c, r):
    r = A(*r); q = (p - A(*c)) / r; n = np.linalg.norm(q, axis=1); g = np.linalg.norm(q / r, axis=1)
    return n * (n - 1) / np.maximum(g, 1e-9)
def stick(p, a, b, ra, rb=None):
    a, b = A(*a), A(*b); rb = ra if rb is None else rb; d = b - a
    t = np.clip((p - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def along(p, a, b): d = b - a; t = (p - a) @ d / (d @ d); return t, np.linalg.norm(p - a - np.clip(t, 0, 1)[:, None] * d, axis=1)
def path(p, pts, rs, k): 
    out = None
    for i in range(len(pts) - 1):
        d = stick(p, pts[i], pts[i + 1], rs[i], rs[i + 1]); out = d if out is None else smin(out, d, k)
    return out
def boxy(p, c, h, r): q = np.abs(p - A(*c)) - (A(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def noise(p, f, seed=0):
    rng = np.random.default_rng(seed); out = 0
    for i in range(6):
        d = rng.normal(size=3); d /= np.linalg.norm(d); out = out + np.sin(p @ d * f * rng.uniform(.6, 1.5) + rng.uniform(0, 6))
    return out / 6
def fold(p, direction, f, seed):  # long soft creases running across `direction`
    w = p @ A(*direction) * f + noise(p, 2.4, seed) * 2.6
    return np.maximum(0, np.sin(w)) ** 2.2

# ------------------------------------------------------------ head, in centimetres: x right, y up, f forward
CM = .034
def to_head(p): q = (p - J['head']) / CM; return np.stack([np.abs(q[:, 0]), q[:, 1], -q[:, 2]], 1)
def head(p):
    q = to_head(p)
    d = smin(egg(q, (0, 3.0, -1.4), (7.0, 7.9, 9.2)), egg(q, (0, -1.5, 2.2), (6.0, 7.4, 6.2)), 2.4)
    d = smin(d, stick(q, (4.3, -4.1, .2), (1.2, -7.3, 6.0), 1.4, 1.7), 2.2)
    d = smin(d, egg(q, (0, -7.5, 7.0), (2.1, 1.45, 1.5)), 1.4)
    d = smin(d, ball(q, (4.1, -1.5, 5.0), 1.75), 2.4)                       # cheeks
    d = smin(d, path(q, [(5.1, 1.9, 5.4), (3.1, 2.5, 7.3), (0, 2.2, 7.9)], [.75, .85, .8], .6), 1.4)
    d = smax(d, -egg(q, (3.1, .5, 9.5), (2.0, 1.25, 2.0)), 1.1)             # sockets
    d = smin(d, egg(q, (3.1, .45, 6.3), (1.75, 1.2, 1.32)), .35)            # closed over: the eyes are painted on
    d = smin(d, path(q, [(0, 1.5, 7.7), (0, -.4, 8.7), (0, -1.85, 9.75)], [.6, .68, .9], .5), .9)   # nose
    d = smin(d, egg(q, (1.15, -2.2, 8.6), (.82, .72, 1.05)), .55)
    d = smax(d, -egg(q, (.62, -2.95, 9.1), (.34, .4, .6)), .22)
    d = smin(d, egg(q, (0, -4.7, 6.2), (3.1, 2.3, 2.9)), 1.6)
    d = smin(d, path(q, [(2.2, -4.8, 7.9), (.85, -4.25, 9.15), (0, -4.42, 9.35)], [.26, .5, .5], .3), .42)    # lips
    d = smin(d, path(q, [(2.1, -4.95, 7.9), (.95, -5.42, 8.95), (0, -5.5, 9.1)], [.26, .58, .64], .3), .42)
    d = smax(d, -path(q, [(2.4, -4.85, 8.3), (.9, -4.82, 9.85), (0, -4.88, 10.05)], [.07, .11, .11], .1), .2)
    e = (q - A(6.9, -1.2, -2.2)) @ A([1, 0, .34], [0, 1, .14], [-.34, -.14, 1]).T
    ear = egg(e, (0, 0, 0), (.72, 2.75, 1.65)); ear = smax(ear, -egg(e, (.85, .25, .25), (.75, 1.85, 1.0)), .3)
    d = smin(d, ear, .5)
    d = smin(d, stick(q, (0, -6, -2.4), (0, -18, -3.9), 4.6, 5.2), 1.8)
    d = smin(d, stick(q, (5.0, -4.6, -2.5), (1.4, -14.8, 1.2), .5), 2.2)        # neck muscle
    return d * CM
def hairline(q):  # > 0 where hair grows
    x, y, f = q.T
    front = 6.0 - .3 * np.maximum(0, x - 4.4) ** 1.5
    temple = np.where(f > 1, np.maximum(front - np.maximum(0, 7.5 - f) * .2, 1.6 + (f - 1) * .75), 1.6)
    return y - (-5.2 + (temple + 5.2) * smooth(-4.4, -2.4, f))

# The face in the picture: landmarks on the sculpt (centimetres) and where they are on the sheet (pixels).
def face_front():
    img = REF[:220, :210].copy(); y, x = np.mgrid[0:220, 0:210]
    # Locks of hair over the forehead's corners are cut away and filled from the skin around them.
    dx = np.abs(x - 106.4); brow = (y > 92 + .5 * np.maximum(0, dx - 28)) & (y < 107) & (dx < 40)
    dark = ((img.sum(2) < .05) & (y < 107) & ~brow) | (y < 76) | ((dx > 41) & (y < 109))
    hole = cv2.dilate(dark.astype('u1'), np.ones((5, 5))) * ~brow
    return lin(cv2.inpaint((srgb(img) * 255).clip(0, 255).astype('u1'), hole, 5, cv2.INPAINT_TELEA) / 255.)
SIDE = [((10.6, -1.9), (29.5, 143)), ((8.7, 2.4), (39, 109)), ((7.9, .4), (54, 121)), ((8.0, -4.85), (45, 166)), ((8.6, -7.6), (43, 190)), ((.2, -5.6), (112, 172)), ((-1.7, -1.0), (117, 133)), ((-2.4, 1.5), (122, 113)),
        ((-1.3, -3.7), (112, 150)), ((-4, -.3), (134, 124)), ((3, -11.5), (78, 208)), ((-6.5, -8.5), (139, 174)), ((3.2, 2.8), (90, 104)), ((9.4, -3.6), (33, 157)), ((9.7, -5.5), (35, 171))]
def skin_color(p, n):
    q = to_head(p); x, y, f = q.T; sx = np.sign(p[:, 0])
    base = A(.074, .0265, .0125) * (1 + .06 * noise(p, 30, 3))[:, None]
    front = look(face_front(), 106.4 - sx * np.minimum(x, 5.5 - 1.1 * smooth(2.5, 3.4, y)) * 7.45, 113.7 - (y - .45) * 7.45)
    warp = RBFInterpolator(A(*[a for a, _ in SIDE]), A(*[b for _, b in SIDE]), kernel='thin_plate_spline', smoothing=1)
    spot = warp(np.stack([f, y], 1)); side = look(REF[:220, 210:420], spot[:, 0], spot[:, 1])
    stud = np.exp(-(((f + 1.3) ** 2 + (y + 3.7) ** 2) / 1.2)); side = side * (1 - np.minimum(1, stud * 1.6))[:, None] + base * np.minimum(1, stud * 1.6)[:, None]
    ws = np.clip(np.maximum(smooth(.62, .9, np.abs(n[:, 0])) * smooth(6.6, 4.6, f), smooth(5.4, 6.2, x)), 0, 1) * smooth(3.2, 1.8, y)
    ok = smooth(-6.3, -5.0, f) * smooth(-9.4, -8.0, y)   # beyond this the picture shows hair and hood
    side = side * ok[:, None] + base * (1 - ok)[:, None]
    face = smooth(-11.8, -10.2, y) * smooth(-2, 1, f); front = front * face[:, None] + base * (1 - face)[:, None]
    c = (front * (1 - ws)[:, None] + side * ws[:, None]) * 2.1
    hair = smooth(-.3, .8, hairline(q)) * (x < 7.3); return c * (1 - hair[:, None]) + A(.009, .008, .008) * hair[:, None]

# ------------------------------------------------------------ hands: a fist closed round a grip, in hand-bone space
def hand(p, k):
    m = WORLD['hand' + k]; q = (p - m[:3, 3]) @ m[:3, :3]
    if k == 'L': q = q * A(-1, 1, 1)
    d = path(q, [(.0, .34, -.045), (.0, .2, -.06)], [.082, .09], .05)
    d = smin(d, boxy(q, (0, .07, -.105), (.13, .13, .05), .045), .06)
    d = smin(d, egg(q, (-.075, .1, -.02), (.05, .11, .06)), .05)
    for i, x in enumerate((-.1, -.034, .032, .094)):
        s = (1, 1.04, 1, .86)[i]; r = (.041, .042, .04, .035)[i]
        f = path(q, [(x, -.05, -.125), (x * .98, -.155 * s, -.06), (x * .96, -.135 * s, .07), (x * .94, -.03, .115)], [r * 1.08, r, r * .95, r * .86], .012)
        d = smin(d, f, .016)
    d = smin(d, path(q, [(-.1, .13, -.02), (-.15, .01, .07), (-.09, -.085, .135)], [.05, .044, .036], .02), .02)
    return d
def hand_color(p, n, k):
    m = WORLD['hand' + k]; q = (p - m[:3, 3]) @ m[:3, :3]
    palm = smooth(-.02, .06, q[:, 2]) * smooth(-.2, -.02, q[:, 1])
    knuckle = np.exp(-((q[:, 1] + .05) ** 2 + (q[:, 2] + .16) ** 2) / .0018) + np.exp(-((q[:, 1] + .19) ** 2 + (q[:, 2] + .06) ** 2) / .0016)
    c = np.tile(A(.180, .074, .038), (len(p), 1)) * (1 + .08 * noise(p, 60, 2))[:, None]
    c *= 1 - .32 * np.clip(knuckle, 0, 1)[:, None]
    return c * (1 - palm[:, None] * .6) + A(.30, .150, .098) * palm[:, None] * .6

# ------------------------------------------------------------ hoodie
YS = [2.52, 2.62, 2.78, 3.1, 3.5, 3.9, 4.12, 4.28, 4.42, 4.6]
WS = [.485, .49, .535, .52, .51, .535, .56, .48, .32, .24]
DS = [.375, .38, .42, .395, .37, .37, .36, .32, .275, .235]
def core(p):
    x, y, z = p.T; w, d_ = np.interp(y, YS, WS), np.interp(y, YS, DS); r = np.sqrt((x / w) ** 2 + (z / d_) ** 2) + 1e-9
    return (r - 1) * np.sqrt(x * x + z * z) / r
def tee(p):  # the white shirt inside, showing at the neck and under the hem
    x, y, z = p.T; d = core(p) + .035
    neck = smax(smax(d, 3.72 - y, .02), y - 4.35 + .17 * smooth(-.05, -.32, z), .03); neck = smax(neck, z + .02, .02)
    neck = smax(neck, -stick(p, (0, 4.1, -.06), (0, 5.2, -.06), .185), .02)
    neck -= .010 * np.exp(-((y - (4.31 - .17 * smooth(-.05, -.32, z)) + .045) / .03) ** 2)
    hem = smax(smax(core(p) - .016 - .010 * noise(p, 9, 21), 2.475 - y, .02), y - 2.57, .02)
    return np.minimum(neck, hem)
def hoodie(p, detail=True):
    x, y, z = p.T; ax = np.abs(x)
    w, d_ = np.interp(y, YS, WS), np.interp(y, YS, DS)
    r = np.sqrt((x / w) ** 2 + (z / d_) ** 2) + 1e-9
    d = (r - 1) * np.sqrt(x * x + z * z) / r
    d = smax(smax(d, 2.53 - y, .03), y - 4.46, .05)
    q = np.stack([ax, y, z], 1); s, e, h = J['shoulderR'], J['elbowR'], J['handR']
    end = e + (h - e) * .76
    arm = path(q, [s - A(.1, 0, 0), s + ARM * .3, e, e + (h - e) * .6, end], [.25, .25, .205, .20, .175], .08)
    d = smin(d, arm, .16)
    a = np.arctan2(z, x)
    if detail:
        t1, r1 = along(q, s, e); t2, r2 = along(q, e, h)
        on1 = smooth(.45, .3, r1) * smooth(.0, .3, t1); body = smooth(.36, .62, r1) * smooth(4.3, 4.0, y)
        sleeve = q @ ARM
        near = np.exp(-((t2 - .02) / .2) ** 2) * (r2 < .4); low = smooth(.42, .7, t2) * smooth(.8, .74, t2) * (r2 < .4)
        d -= .034 * fold(p, (ARM[0], ARM[1], .25), 17, 1) * near + .036 * fold(p, (ARM[0], ARM[1], .1), 24, 2) * low
        d -= .020 * fold(p, (.5, -.8, .3), 9, 3) * on1
        sag = np.exp(-((y - 2.86) / .17) ** 2)
        d -= body * (.032 * fold(p, (.12, 1, .1), 12, 4) * sag + .020 * fold(q, (.75, .62, .2), 8, 5) * smooth(2.8, 3.2, y))
        d -= .012 * noise(p, 7, 6) * body
        # raised seams and the front pocket
        front = z < 0
        pocket = np.maximum(ax - (.40 - .17 * smooth(2.98, 3.30, y)), np.maximum(2.80 - y, y - 3.30))
        d -= .012 * smooth(.012, -.012, pocket) * front - .010 * np.exp(-((pocket + .035) / .007) ** 2) * front
    # ribbed hem and cuffs
    hem = smooth(2.735, 2.70, y) * (ax < .75); d += hem * .012 + (hem * .005 * np.sin(a * 40) if detail else 0)
    cuff = arm_cuff(q)
    around = np.arctan2(z, (q - e) @ np.cross(ARM, A(0, 0, 1)))
    d += cuff * .036 + (cuff * .005 * np.sin(around * 18) if detail else 0)
    # hood lying on the shoulders
    ring = []
    for i in range(12):
        t = (.17 + .83 * i / 11) * np.pi; back = (1 - np.cos(t)) / 2     # from beside the throat round to behind
        ring.append((A(.05 + .28 * np.sin(t) ** .8, 4.25 + .16 * back + .08 * np.sin(t), -.27 + .55 * back), .05 + .075 * back))
    lapel = [(A(.03, 3.93, -np.interp(3.93, YS, DS) + .012), .028), (A(.10, 4.09, -np.interp(4.09, YS, DS) + .008), .038)]
    ring = lapel + ring
    hood = path(q, [c for c, _ in ring], [r for _, r in ring], .03)
    pouch = smin(egg(p, (0, 4.24, .36), (.37, .27, .19)), egg(p, (0, 4.02, .37), (.15, .20, .13)), .12); hood = smin(hood, pouch, .10)
    if detail: hood -= .022 * fold(p, (.0, 1, .5), 15, 7) * smooth(.1, .3, z)
    crease = np.exp(-(ax / .022) ** 2) * (z > .3) * .012
    gap = np.maximum(np.maximum(ax - .012 - (y - 3.92) * .40, z + .05), -(core(p) + .10)); d = smax(d, -gap, .015)   # unzipped at the neck
    d = smin(d, hood + crease, .03)
    d = smax(d, -stick(p, (0, 4.22, -.03), (0, 5.2, -.03), .20, .32), .03)
    return smax(d, -stick(q, end - ARM * .02, h + ARM * .3, .105), .015)
def arm_cuff(q): t, r = along(q, J['elbowR'], J['handR']); return smooth(.625, .645, t) * (r < .35)
def hoodie_color(p, n):
    x, y, z = p.T; q = np.stack([np.abs(x), y, z], 1)
    c = np.tile(A(.0165, .0165, .0175), (len(p), 1)) * (1 + .12 * noise(p, 50, 8))[:, None]
    rib = np.maximum(smooth(2.735, 2.70, y) * (np.abs(x) < .7), arm_cuff(q))
    return c * (1 - .3 * rib[:, None])

# ------------------------------------------------------------ stacked jeans
def roll(p, y0, size, wide, tilt, turn, part):  # one slumped fold round a leg
    a = np.arctan2(p[:, 2], p[:, 0] - .25); c = np.cos(a - turn)
    return size * np.exp(-((p[:, 1] - y0 - tilt * c) / wide) ** 2) * (1 - part + part * (.5 + .5 * np.cos(a * 1 - turn * 1.7)))
def trousers(p):
    x, y, z = p.T; ax = np.abs(x); q = np.stack([ax, y, z], 1); h, k, a = J['hipR'], J['kneeR'], J['ankleR']
    d = egg(p, (0, 2.78, .02), (.44, .34, .34))
    leg = path(q, [h + A(.02, -.1, .01), A(.245, 2.1, 0), k + A(.03, 0, -.01), A(.25, .95, .02), A(.24, .34, .055)], [.262, .262, .235, .228, .232], .08)
    d = smin(d, leg, .10); d = smin(d, egg(p, (0, 2.42, 0), (.13, .2, .19)), .10)
    d = smax(d, .245 + .05 * smooth(0, -.2, z) - y, .02); d = smax(d, y - 2.98, .02)
    for s in (1, -1):   # each leg slumps its own way
        m = x * s > 0; w = np.stack([ax[m], y[m], z[m]], 1); t = np.zeros(m.sum())
        for i, (y0, size, wide, tilt, turn, part) in enumerate([(.44, .050, .052, .04, 1.2, .5), (.57, .056, .050, -.05, 4.0, .6), (.70, .062, .056, .05, 2.4, .6), (.84, .058, .058, -.06, .4, .7), (.98, .044, .056, .07, 5.2, .8), (1.13, .034, .06, -.08, 3.2, .9), (1.5, .026, .06, .09, 4.6, 1), (1.62, .022, .05, -.07, 1.6, 1)]):
            t += roll(w, y0 + .025 * s * (-1) ** i, size * 1.2, wide, tilt, turn + (1 - s) * .8, part)
        d[m] -= t - .035 * smooth(1.3, .9, w[:, 1]) * smooth(.3, .45, w[:, 1])
    d -= .018 * fold(q, (.55, .8, .2), 8, 13) * smooth(1.6, 2.1, y) * smooth(2.8, 2.4, y) + .008 * noise(p, 8, 14)
    d -= .010 * smooth(.375, .36, y + .05 * smooth(0, .2, z))   # turned hem
    d += .008 * np.exp(-(z / .008) ** 2) * (ax > .3) * (y < 2.6)
    return smax(d, -stick(q, (a[0] + .02, .15, .055), (a[0] + .02, .38, .055), .155), .02)
# Leg outlines on the sheet: [row, left edge, right edge] of the leg on the picture's left, then the other.
EDGE = {'front': (156, [(590, 155, 256, 256, 356), (640, 149, 256, 256, 361), (690, 141, 255, 257, 368), (720, 139, 251, 261, 369), (760, 135, 243, 266, 372), (840, 131, 232, 278, 374), (920, 128, 226, 281, 377), (1000, 126, 226, 276, 386), (1040, 118, 230, 281, 392), (1080, 114, 224, 285, 392), (1120, 122, 221, 284, 386), (1158, 126, 208, 298, 380)]),
        'back': (150, [(590, 920, 1019, 1019, 1118), (640, 917, 1019, 1019, 1119), (690, 913, 1019, 1020, 1125), (760, 908, 1019, 1023, 1132), (840, 903, 1008, 1032, 1135), (920, 901, 1000, 1039, 1139), (1000, 890, 999, 1036, 1144), (1040, 886, 993, 1036, 1150), (1080, 884, 992, 1056, 1150), (1120, 885, 986, 1057, 1149), (1158, 890, 978, 1059, 1140)])}
def jeans_place(p, face, inner, outer):
    """Where a point lies on the sheet, as pixels in rider-ref.png."""
    left, rows = EDGE[face]; rows = A(*rows); x, y, z = p.T; ax = np.abs(x)
    py = 1156 - (y - .27) * 209
    on_left = (x > 0) if face == 'front' else (x < 0)
    e = [np.interp(py, rows[:, 0], rows[:, i]) for i in range(1, 5)]
    i_, o_ = np.where(on_left, e[1], e[2]), np.where(on_left, e[0], e[3])
    arc = lambda t: np.arcsin(np.clip(t, -1, 1)) * 2 / np.pi   # even round the leg, so the sides don't smear
    t = (arc((ax - inner) / (outer - inner) * 2 - 1) + 1) / 2; whole = arc(ax / outer)
    up = smooth(2.2, 2.5, y); t = t * (1 - up) + whole * up
    t = .03 + .94 * t
    px = i_ + (o_ - i_) * t
    return np.stack([px - 100 + 420 if face == 'front' else px - 868 + 732, py - 588], 1)

# ------------------------------------------------------------ trainers
def shoe_space(p): return np.stack([np.abs(p[:, 0]) - .235, p[:, 1], -p[:, 2]], 1)  # f forward
def outline(q, grow=0):
    f = q[:, 2]; w = np.interp(f, [-.34, -.27, -.1, .1, .28, .42, .54, .62, .665], [.05, .112, .125, .13, .155, .158, .135, .085, .01]) + grow
    return np.abs(q[:, 0] - .012 * np.sin(f * 4)) - w
def sole(p):
    q = shoe_space(p); f, y = q[:, 2], q[:, 1]; lift = .02 * smooth(.45, .66, f)
    d = smax(outline(q, .012), np.maximum(np.abs(f - .16) - .515, np.maximum(lift - y, y - .125 - lift * .6)), .02)
    return d + .005 * np.exp(-((y - .042 - lift) / .006) ** 2) + .003 * np.exp(-((y - .105 - lift * .7) / .004) ** 2)
def sole_color(p, n):
    q = shoe_space(p); lift = .02 * smooth(.45, .66, q[:, 2]); k = smooth(.046, .038, q[:, 1] - lift)[:, None]
    return A(.70, .70, .69) * (1 - k) + A(.018, .018, .019) * k
def panels(q):
    """Signed regions of the upper: toe guard, eyestay, stripe, heel. Negative is inside."""
    x, y, f = q.T; ax = np.abs(x)
    guard = np.maximum(y - (.195 - .05 * smooth(.50, .30, f) + .012 * smooth(.09, 0, ax)), .30 - f)
    stay = np.maximum(np.abs(f - (.335 - (y - .1) * 1.05)) - .062, .055 - ax); stay = np.maximum(stay, f - .46)
    heel = np.maximum(f - (-.115 + .25 * (y - .2)), -1)
    stripe = np.maximum(np.abs(y - (.165 + .20 * (.16 - f) * .75)) - .018 - .075 * np.clip(.16 - f, 0, .3) * .45, np.maximum(f - .185, -.16 - f))   # a plain tapered bar
    return guard, stay, heel, stripe
def upper(p):
    q = shoe_space(p); x, y, f = q.T
    d = egg(q, (.004, .10, .36), (.148, .150, .285)); d = smin(d, egg(q, (0, .15, .06), (.128, .24, .33)), .09)
    d = smin(d, stick(q, (0, .18, -.13), (0, .48, -.07), .118, .112), .08)
    d = smax(d, outline(q, .004), .03); d = smax(d, .08 - y, .01); d = smax(d, y - .52, .03)
    d = smin(d, egg(q, (0, .335, .13), (.072, .085, .05)), .03)                       # tongue
    for g, h in zip(panels(q), (.004, .004, .004, .003)): d -= h * smooth(.004, -.004, g)
    return smax(d, -stick(q, (0, .40, -.09), (0, .7, -.07), .08), .02)
def laces(p):
    q = shoe_space(p); d = np.full(len(p), 1.)
    for i in range(6):
        t = i / 5; f = .13 + .205 * t; y = .06 + .335
        for _ in range(12): y -= upper(A([.235, y, -f]))[0] * .8
        d = np.minimum(d, path(q, [(-.082, y - .028, f + .012), (0, y + .012, f), (.082, y - .028, f + .012)], [.0135, .015, .0135], .01))
    return d
def upper_color(p, n):
    q = shoe_space(p); x, y, f = q.T; edge = .0022
    guard, stay, heel, stripe = panels(q); white, black = A(.72, .72, .715), A(.017, .017, .018)
    ink = np.maximum.reduce([smooth(edge, -edge, g) for g in (guard, stay, heel, stripe)])
    collar = np.maximum(smooth(.365, .375, y) * (f < .06), 0); ink = np.maximum(ink, collar)
    c = white * (1 - ink[:, None]) + black * ink[:, None]
    seam = np.minimum.reduce([np.abs(g - .006) for g in (guard, stay, heel, stripe)]); c = c * (1 - .35 * np.exp(-(seam / .0025) ** 2))[:, None]
    hole = np.exp(-((np.minimum.reduce([np.hypot(f - a, np.abs(x) - b) for a in (.41, .445, .48) for b in (.0, .03, .055)])) / .005) ** 2) * (y > .17); return c * (1 - .5 * hole)[:, None]

# ------------------------------------------------------------ meshing
def surface(f, lo, hi, step, faces):
    # Only blocks near the skin are worked out in full.
    B = 6; lo, hi = A(*lo), A(*hi); nb = np.ceil((hi - lo) / step / B).astype(int); n = nb * B + 1
    c = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3); mid = f(lo + (c + .5) * B * step)
    v = np.repeat(np.repeat(np.repeat(mid.reshape(nb), B, 0), B, 1), B, 2); v = np.pad(v, ((0, 1),) * 3, mode='edge')
    near = c[np.abs(mid) < B * step * .87 * 1.5 + .05]; cell = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    want = np.zeros(n, bool)
    for o in cell: k = near * B + o; want[k[:, 0], k[:, 1], k[:, 2]] = True
    at = np.argwhere(want); v[want] = np.concatenate([f(lo + a * step) for a in np.array_split(at, max(1, len(at) // 100000))])
    vert, tri, _, _ = measure.marching_cubes(v, 0, spacing=(step,) * 3)
    vert = vert + lo
    if len(tri) > faces: vert, tri = fast_simplification.simplify(vert.astype('f4'), tri.astype('i4'), target_reduction=1 - faces / len(tri), agg=4)
    vert, tri = np.asarray(vert, float), np.asarray(tri, int)
    e = step * .6
    def grad(p): return np.stack([f(p + d) - f(p - d) for d in np.eye(3) * e], 1)
    nor = grad(vert); nor /= np.linalg.norm(nor, axis=1)[:, None] + 1e-9
    a, b, c = vert[tri[:, 0]], vert[tri[:, 1]], vert[tri[:, 2]]
    if np.mean(np.sum(np.cross(b - a, c - a) * nor[tri[:, 0]], 1)) < 0: tri = tri[:, ::-1]
    return vert, tri, nor
def shade(f, p, n, reach):  # ambient light reaching a point, 0..1
    out = np.zeros(len(p))
    for i, w in ((1, .4), (2, .3), (4, .3)): out += w * np.clip(f(p + n * reach * i) / (reach * i), 0, 1)
    return .35 + .65 * out
def wrap_uv(p, axis_u, tile, centre):
    a = np.arctan2(p[:, 2] - centre[1], p[:, 0] - centre[0]) / (2 * np.pi) + .5
    return np.stack([a * tile[0], p[:, 1] * tile[1]], 1)
def split_seam(mesh, period):
    v, t, n, c, uv, w = mesh; t = t.copy(); u = uv[t][:, :, 0]; bad = np.nonzero(u.max(1) - u.min(1) > period / 2)[0]
    extra = {}; add = []
    for i in bad:
        for k in range(3):
            a = t[i, k]
            if uv[a, 0] < period / 2:
                if a not in extra: extra[a] = len(v) + len(add); add.append(a)
                t[i, k] = extra[a]
    if add:
        s = np.array(add); nu = uv[s].copy(); nu[:, 0] += period
        v, n, c, w = [np.concatenate([q, q[s]]) for q in (v, n, c, w)]; uv = np.concatenate([uv, nu])
    return v, t, n, c, uv, w

# ------------------------------------------------------------ skin weights
def weights(p, kind):
    W = np.zeros((len(p), len(BONES)))
    if kind in WORLD: W[:, INDEX[kind]] = 1; return W
    x, y, z = p.T
    if kind == 'head':
        t = smooth(-.55, -.28, y - J['head'][1]); W[:, INDEX['head']] = t; W[:, 0] = 1 - t; return W
    if kind == 'foot':
        for k, m in (('R', x > 0), ('L', x <= 0)): W[m, INDEX['foot' + k]] = 1
        return W
    for k, m in (('R', x > 0), ('L', x <= 0)):
        q = p[m] * A(1 if k == 'R' else -1, 1, 1)
        if kind == 'top':
            t, r = along(q, J['shoulderR'], J['elbowR']); s = (q - J['shoulderR']) @ ARM
            up = smooth(-.12, .30, s) * smooth(.46, .27, np.minimum(r, along(q, J['elbowR'], J['handR'])[1]))
            t2 = (q - J['elbowR']) @ ARM; fore = smooth(-.17, .17, t2) * up
            lap = smooth(2.95, 2.5, q[:, 1]) * .38 * (1 - up) * smooth(.05, -.25, q[:, 2]); share = smooth(-.12, .12, q[:, 0])
            W[m, INDEX['thigh' + k]] = lap * share; W[m, INDEX['thigh' + ('L' if k == 'R' else 'R')]] = lap * (1 - share)
            W[m, 0] = 1 - up - lap; W[m, INDEX['upperArm' + k]] = up - fore; W[m, INDEX['foreArm' + k]] = fore
        else:
            leg = smooth(2.95, 2.45, q[:, 1]); shin = smooth(1.75, 1.35, q[:, 1]) * leg
            share = smooth(-.10, .10, q[:, 0])   # the crotch follows both legs
            other = 'L' if k == 'R' else 'R'
            W[m, 0] = 1 - leg; W[m, INDEX['thigh' + k]] = (leg - shin) * share; W[m, INDEX['thigh' + other]] = (leg - shin) * (1 - share); W[m, INDEX['shin' + k]] = shin
    return W

def flat(v, c): return np.tile(A(*c), (len(v), 1))
def none(v): return np.zeros((len(v), 2))
def outward(vs, ts, ns):
    a, b, d = vs[ts[:, 0]], vs[ts[:, 1]], vs[ts[:, 2]]
    return ts[:, ::-1] if np.mean(np.sum(np.cross(b - a, d - a) * ns[ts[:, 0]], 1)) < 0 else ts
def ball_uv(p, c): d = p - c; r = np.linalg.norm(d, axis=1); return np.stack([np.arctan2(d[:, 0], -d[:, 2]) / (2 * np.pi) + .5, .5 - np.arcsin(np.clip(d[:, 1] / r, -1, 1)) / np.pi], 1)
def bake(f, c, color, w, h, reach):
    """Paints a texture by looking out from c at the sculpt."""
    def rays(w, h):
        u_, v_ = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); lon, lat = (u_.ravel() - .5) * 2 * np.pi, (.5 - v_.ravel()) * np.pi
        return np.stack([np.sin(lon) * np.cos(lat), np.sin(lat), -np.cos(lon) * np.cos(lat)], 1)
    ray = rays(w // 4, h // 4); far = np.full(len(ray), reach)   # find the skin roughly, then refine
    for _ in range(34): far -= np.clip(f(c + ray * far[:, None]), -.02, .05) * .8
    far = cv2.resize(far.reshape(h // 4, w // 4), (w, h), interpolation=cv2.INTER_LINEAR).ravel(); ray = rays(w, h)
    for _ in range(3): far -= np.clip(f(c + ray * far[:, None]), -.02, .05) * .8
    p = c + ray * far[:, None]; n = np.stack([f(p + d) - f(p - d) for d in np.eye(3) * .006], 1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    return (np.clip(srgb(color(p, n)), 0, 1) * 255).astype('u1').reshape(h, w, 3)

def make_head():
    c0 = J['head'] + A(0, -.02, .03); v, t, n = surface(head, (-.34, 4.16, -.46), (.34, 5.28, .40), .009, 11500)
    ao = shade(head, v, n, .02) * .3 + .7
    img = bake(head, c0, skin_color, 1536, 1024, .62)
    soft = cv2.GaussianBlur(img.astype('f4'), (0, 0), 2.2); img = np.clip(img + (img - soft) * .7, 0, 255).astype('u1')
    return [('head', 'skin', split_seam((v, t, n, np.repeat(ao[:, None], 3, 1), ball_uv(v, c0), weights(v, 'head')), 1))], {'skin': img}
def make_hair():  # thick, springy twists, longest on top, falling a little over the forehead
    rng = np.random.default_rng(7); vs, ts, ns, cs = [], [], [], []; count = 430
    for i in range(count):
        yy = 1 - (i + .5) / count * 1.62; a = i * 2.39996; s_ = np.sqrt(max(0, 1 - yy * yy)); d = A(np.cos(a) * s_, yy, np.sin(a) * s_)
        root = J['head'] + A(0, 3.0, 1.4) * CM + d * A(6.9, 7.8, 9.1) * CM; q = to_head(root[None])
        if hairline(q)[0] < .35: continue
        x_, y_, f_ = q[0]
        out = d + rng.normal(size=3) * .26; out[1] += .28 * max(0, yy) + (-.25 if yy < 0 else 0); out /= np.linalg.norm(out)
        low = smooth(5.5, -4, y_); length = rng.uniform(.125, .185) * (1 - .35 * low)
        if f_ > 5.5 and y_ < 8: length *= .85; out = out * .8 + A(0, -.15, -.35)
        fall = A(0, -.30 - .35 * low, 0) + d * A(.1, 0, .1); kink = rng.normal(size=3) * .30
        side = np.cross(out, A(.3, .1, .9)); side /= np.linalg.norm(side); up = np.cross(out, side); rings, sides, base = 6, 6, len(vs); fat = rng.uniform(.032, .041); ph = rng.uniform(0, 6)
        for r_ in range(rings):
            t_ = r_ / (rings - 1); c = root - out * .012 + (out * t_ + fall * t_ * t_ + kink * np.sin(t_ * 3.1) * .45) * length
            rad = fat * (.88 + .15 * np.sin(t_ * 14 + ph)) * (0.72 if r_ == rings - 1 else .85 if r_ == 0 else 1)
            for k in range(sides):
                b = k / sides * 2 * np.pi + t_ * 1.6; nn = side * np.cos(b) + up * np.sin(b); lump = 1 + .10 * np.sin(b * 2 + r_ * 2.1 + ph)
                vs.append(c + nn * rad * lump + (out * .006 if r_ == rings - 1 else 0)); m = nn + out * (1.4 if r_ == rings - 1 else .25 * np.cos(t_ * 14 + ph)); ns.append(m / np.linalg.norm(m)); cs.append(A(.0135, .0125, .0125) * (.25 + 1.0 * t_) * rng.uniform(.8, 1.2))
                if r_ < rings - 1: o = base + r_ * sides; j = (k + 1) % sides; ts += [[o + k, o + j, o + sides + k], [o + j, o + sides + j, o + sides + k]]
        o = base + (rings - 1) * sides; ts += [[o, o + k, o + k + 1] for k in range(1, sides - 1)]
    vs, ts, ns, cs = map(np.array, (vs, ts, ns, cs)); return [('hair', 'hair', (vs, outward(vs, ts, ns), ns, cs, none(vs), weights(vs, 'head')))], {}
def make_hands():
    out = []
    for k in 'RL':
        f = lambda p: hand(p, k); c = J['hand' + k]; v, t, n = surface(f, c - .42, c + .42, .009, 2600)
        out.append(('hand' + k, 'hands', (v, t, n, hand_color(v, n, k) * shade(f, v, n, .015)[:, None], none(v), weights(v, 'hand' + k))))
    return out, {}
def make_hoodie():
    v, t, n = surface(hoodie, (-2.0, 2.46, -.66), (2.0, 4.8, .70), .0145, 19000)
    a = np.arctan2(v[:, 2], v[:, 0]) / (2 * np.pi) + .5; q = v.copy(); q[:, 0] = np.abs(q[:, 0]); w = weights(v, 'top'); isarm = w[:, INDEX['upperArmR']] + w[:, INDEX['upperArmL']] + w[:, INDEX['foreArmR']] + w[:, INDEX['foreArmL']] > .5
    ring = np.arctan2(v[:, 2], (q - J['elbowR']) @ np.cross(ARM, A(0, 0, 1))) / (2 * np.pi) + .5
    uv = np.where(isarm[:, None], np.stack([ring * 7, q @ ARM * 1.9], 1), np.stack([a * 7, v[:, 1] * 1.9], 1))
    return [('hoodie', 'fleece', split_seam((v, t, n, hoodie_color(v, n) * shade(hoodie, v, n, .035)[:, None], uv, w), 7))], {}
def make_tee():
    v, t, n = surface(tee, (-.62, 2.38, -.55), (.62, 4.5, .55), .013, 3600)
    return [('tee', 'cotton', (v, t, n, flat(v, (.62, .62, .61)) * shade(lambda p: np.minimum(tee(p), hoodie(p, False)), v, n, .03)[:, None], none(v), weights(v, 'top')))], {}
def make_jeans():
    v, t, n = surface(trousers, (-.75, .2, -.5), (.75, 3.04, .5), .0135, 14500)
    ax, y = np.abs(v[:, 0]), v[:, 1]; rows = np.arange(.2, 3.04, .06); inner, outer = [], []
    for r_ in rows:
        m = np.abs(y - r_) < .05; inner.append(np.quantile(ax[m], .01) if m.any() and r_ < 2.3 else 0); outer.append(np.quantile(ax[m], .995) if m.any() else .4)
    inner, outer = np.interp(y, rows, inner), np.interp(y, rows, outer)
    size = A(1040, 584); uv = {f: jeans_place(v, f, inner, outer) / size for f in EDGE}
    ahead = n[t].mean(1)[:, 2] < 0; V_, T_, N_, UV_ = [], [], [], []; base = 0
    for face, m in (('front', ahead), ('back', ~ahead)):
        used, idx = np.unique(t[m], return_inverse=True); V_.append(v[used]); N_.append(n[used]); UV_.append(uv[face][used]); T_.append(idx.reshape(-1, 3) + base); base += len(used)
    v, t, n, uv = np.concatenate(V_), np.concatenate(T_), np.concatenate(N_), np.concatenate(UV_)
    ao = .45 + .55 * shade(trousers, v, n, .035)
    raw = (srgb(REF[:, 420:]) * 255).astype('u1'); white = cv2.dilate((raw.min(2) > 72).astype('u1'), np.ones((7, 7)))   # shirt and shoes
    white[545:] |= np.uint8(raw[545:].min(2) > 38); img = lin(cv2.inpaint(raw, white, 4, cv2.INPAINT_TELEA) / 255.)
    img = img * .35 + img.mean(2, keepdims=True) * .65; img = cv2.resize(img.astype('f4'), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC).clip(0); soft = cv2.GaussianBlur(img, (0, 0), 2)
    img = (img + (img - soft) * .6).clip(0) * 2.3; uv = (uv - A(420 / 1040, 0)) * A(1040 / 620, 1)
    return [('jeans', 'denim', (v, t, n, np.repeat(ao[:, None], 3, 1), uv, weights(v, 'legs')))], {'denim': (np.clip(srgb(img), 0, 1) * 255).astype('u1')}
def make_shoes():
    out = []; v, t, n = surface(sole, (-.45, -.03, -.72), (.45, .2, .40), .010, 4200)
    out.append(('soles', 'rubber', (v, t, n, sole_color(v, n) * shade(sole, v, n, .012)[:, None], none(v), weights(v, 'foot'))))
    v, t, n = surface(upper, (-.45, .06, -.72), (.45, .56, .36), .0105, 6500); c = A(0, .17, .12)
    uv = ball_uv(shoe_space(v) * A(1, 1, -1), c * A(1, 1, -1))
    left = v[:, 0] < 0; parts_ = []
    f = lambda p: upper(p + A(.235, 0, 0)); img = bake(f, c * A(1, 1, -1), lambda p, n_: upper_color(p + A(.235, 0, 0), n_), 1024, 512, .75)
    out.append(('uppers', 'leather', split_seam((v, t, n, np.repeat((.5 + .5 * shade(upper, v, n, .015))[:, None], 3, 1), uv, weights(v, 'foot')), 1)))
    v, t, n = surface(laces, (-.40, .12, -.42), (.40, .46, -.04), .0085, 3400)
    out.append(('laces', 'cotton', (v, t, n, flat(v, (.70, .70, .69)) * shade(lambda p: np.minimum(laces(p), upper(p)), v, n, .012)[:, None], none(v), weights(v, 'foot'))))
    return out, {'shoe': img}
def rest(x, y, f=hoodie, lift=0):  # the point on the cloth's front at x, y
    p = A([x, y, -.62])
    for _ in range(60): p[:, 2] += f(p)[:1] * .7
    return p[0] - A(0, 0, lift)
def make_trim():
    out = []
    # Drawstrings
    pts = [rest(.175 + .012 * min(i, 3), 4.17 - i * .082, lift=.010) for i in range(7)]
    def strings(p): q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); return np.minimum(path(q, pts, [.0115] * 7, .01), stick(q, pts[-1], pts[-1] - A(0, .06, 0), .0155))
    v, t, n = surface(strings, (-.27, 3.52, -.64), (.27, 4.25, -.2), .0065, 1500); out.append(('strings', 'cord', (v, t, n, flat(v, (.02, .02, .021)), none(v), weights(v, 'top'))))
    # Zip: a tape of teeth, a stop and a pull
    ys = np.linspace(2.56, 3.935, 230); vs, cs, ts, ns = [], [], [], []
    zs = np.array([rest(0, y)[2] for y in ys[::6]]); zs = np.interp(ys, ys[::6], zs)
    for i, y in enumerate(ys):
        for x, lift in ((-.017, .001), (-.006, .009), (.006, .009), (.017, .001)):
            vs.append((x, y, zs[i] - lift)); ns.append((x * 25, 0, -1)); cs.append(A(.50, .50, .52) * (1 if i % 2 else .22))
        if i: o = i * 4; ts += [q for k in range(3) for q in ([o - 4 + k, o - 3 + k, o + k], [o - 3 + k, o + 1 + k, o + k])]
    vs, ts, ns, cs = np.array(vs), np.array(ts), np.array(ns), np.array(cs); ns = ns / np.linalg.norm(ns, axis=1)[:, None]; out.append(('zip', 'metal', (vs, outward(vs, ts, ns), ns, cs, none(vs), weights(vs, 'top'))))
    z = zs[-1]; pull = lambda p: np.minimum(boxy(p, (0, 3.93, z - .014), (.022, .028, .012), .006), smax(boxy(p, (0, 3.855, z - .018), (.014, .05, .005), .004), -boxy(p, (0, 3.835, z - .018), (.006, .018, .02), .003), .002))
    v, t, n = surface(pull, (-.03, 3.79, z - .04), (.03, 3.97, z + .01), .0035, 500); out.append(('pull', 'metal', (v, t, n, flat(v, (.62, .62, .64)), none(v), weights(v, 'top'))))
    # Stud earrings
    vs, ts, ns, cs = [], [], [], []
    for s in (1, -1):
        c = J['head'] + A(8.6 * s, -3.55, 1.3) * CM
        for _ in range(60): c = c - A(s, 0, 0) * head(c[None])[0] * .7
        c = c + A(s, 0, 0) * .010
        for ring_r, h, count in ((0, .016, 1), (.013, .014, 8), (.021, .004, 8), (.018, -.012, 8)): 
            for k in range(count): a = k / count * 2 * np.pi; vs.append(c + A(s * h, np.sin(a) * ring_r, np.cos(a) * ring_r)); m = A(s * (1 if h > .005 else .2), np.sin(a) * (ring_r > 0) * .8, np.cos(a) * (ring_r > 0) * .8); ns.append(m / np.linalg.norm(m)); cs.append(A(.95, .97, 1.) * (1 if k % 2 else .55))
        o = len(vs) - 25; tri = [[o, o + 1 + k, o + 1 + (k + 1) % 8] for k in range(8)]
        for r_ in (1, 9): tri += [q for k in range(8) for q in ([o + r_ + k, o + r_ + 8 + k, o + r_ + (k + 1) % 8], [o + r_ + (k + 1) % 8, o + r_ + 8 + k, o + r_ + 8 + (k + 1) % 8])]
        tri = np.array(tri); ts.append(outward(np.array(vs), tri, np.array(ns)))
    vs, ns, cs = map(np.array, (vs, ns, cs)); out.append(('studs', 'metal', (vs, np.concatenate(ts), ns, cs, none(vs), weights(vs, 'head'))))
    # Chest mark, laid onto the sculpted cloth
    gx, gy = 14, 9; g = np.array([rest(-.27 + x, 3.80 + y) for y in np.linspace(-.062, .062, gy) for x in np.linspace(.105, -.105, gx)])
    nor = np.stack([hoodie(g + d) - hoodie(g - d) for d in np.eye(3) * .01], 1); nor /= np.linalg.norm(nor, axis=1)[:, None]; g = g + nor * .004
    ts = np.array([q for j in range(gy - 1) for i in range(gx - 1) for q in ([j * gx + i, j * gx + i + 1, (j + 1) * gx + i], [j * gx + i + 1, (j + 1) * gx + i + 1, (j + 1) * gx + i])])
    uv = np.array([[i / (gx - 1), 1 - j / (gy - 1)] for j in range(gy) for i in range(gx)])
    out.append(('print', 'print', (g, outward(g, ts, nor), nor, np.ones((len(g), 3)), uv, weights(g, 'top'))))
    mask = np.zeros((302, 512), 'u1')
    cv2.circle(mask, (110, 150), 82, 255, 20, cv2.LINE_AA); cv2.circle(mask, (110, 150), 16, 255, -1, cv2.LINE_AA)
    for i in range(8): a = i / 8 * 2 * np.pi; cv2.line(mask, (110, 150), (int(110 + np.cos(a) * 76), int(150 + np.sin(a) * 76)), 255, 7, cv2.LINE_AA)
    for text, y, size in (('ONE', 138, 2.9), ('WHEEL', 226, 2.9)): cv2.putText(mask, text, (214, y), cv2.FONT_HERSHEY_DUPLEX, size, 255, 13, cv2.LINE_AA)
    slant = cv2.warpAffine(mask, np.float32([[1, -.18, 24], [0, 1, 0]]), (512, 302)); art = np.zeros((302, 512, 4), 'u1'); art[..., :3] = 238; art[..., 3] = slant
    return out, {'art': art}

MAKERS = dict(head=make_head, hair=make_hair, hands=make_hands, hoodie=make_hoodie, tee=make_tee, jeans=make_jeans, shoes=make_shoes, trim=make_trim)
def build(name):
    import time; t0 = time.time(); out = MAKERS[name](); print(f'{name}: {time.time() - t0:.0f}s', flush=True); return out
if __name__ == '__main__':
    # ONLY=head,hair CACHE=file rebuilds just those parts and takes the rest from the last run.
    only, cache = os.environ.get('ONLY'), os.environ.get('CACHE'); done = pickle.load(open(cache, 'rb')) if only and cache else {}
    names = only.split(',') if only else ['hoodie', 'head', 'trim', 'jeans', 'shoes', 'hands', 'tee', 'hair']
    with Pool(4) as pool: done.update(zip(names, pool.map(build, names, chunksize=1)))
    if cache: pickle.dump(done, open(cache, 'wb'))
    made = [done[k] for k in MAKERS if k in done]
    parts = [p for ps, _ in made for p in ps]; paint = {k: v for _, im in made for k, v in im.items()}
    for name, _, mesh in parts: print(name, len(mesh[0]), 'vertices', len(mesh[1]), 'triangles')

# ------------------------------------------------------------ cloth weave normal maps
def weave(kind):
    n = 256; y, x = np.mgrid[0:n, 0:n]; rng = np.random.default_rng(1)
    if kind == 'fleece': h = np.sin(x / n * 2 * np.pi * 32) * .5 + np.sin(y / n * 2 * np.pi * 48 + np.sin(x / n * 2 * np.pi * 32) * 1.2) * .5
    else: h = np.sin((x + y) / n * 2 * np.pi * 36) * .8
    fuzz = rng.normal(size=(n, n)); fuzz = np.fft.ifft2(np.fft.fft2(fuzz) * np.exp(-(np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2) * 60)).real; h = h + fuzz / fuzz.std() * .55
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .32, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .32; l = np.sqrt(gx ** 2 + gy ** 2 + 1)
    return ((np.stack([-gx / l, gy / l, 1 / l], -1) * .5 + .5) * 255).astype('u1')

# ------------------------------------------------------------ write the GLB
blob = bytearray(); views, accessors, images = [], [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def access(a, comp, kind, target=None, norm=False, bounds=False):
    i = {'bufferView': view(a.tobytes(), target), 'componentType': comp, 'count': len(a), 'type': kind}
    if norm: i['normalized'] = True
    if bounds: i['min'], i['max'] = a.min(0).tolist(), a.max(0).tolist()
    accessors.append(i); return len(accessors) - 1
def image(a, png=False):
    a = a[..., [2, 1, 0, 3]] if a.shape[2] == 4 else a[..., ::-1]
    ok, data = cv2.imencode('.png' if png else '.jpg', a, [] if png else [1, 88]); images.append({'bufferView': view(data.tobytes()), 'mimeType': 'image/png' if png else 'image/jpeg'}); return len(images) - 1
blank = np.full((8, 8, 3), 128, 'u1')
tex = [image(paint.get('skin', blank)), image(weave('fleece')), image(weave('canvas')), image(paint.get('art', np.zeros((8, 8, 4), 'u1')), True), image(paint.get('denim', blank)), image(paint.get('shoe', blank))]
def mat(name, rough, metal=0, **k): pbr = {'roughnessFactor': rough, 'metallicFactor': metal, **k.pop('pbr', {})}; return {'name': name, 'pbrMetallicRoughness': pbr, **k}
materials = [mat('skin', .64, pbr={'baseColorTexture': {'index': 0}}), mat('hands', .55), mat('hair', .92),
             mat('fleece', .95, normalTexture={'index': 1, 'scale': .55}), mat('cotton', .9), mat('rubber', .6), mat('cord', .85), mat('metal', .25, .9),
             mat('denim', .9, pbr={'baseColorTexture': {'index': 4}}, normalTexture={'index': 2, 'scale': .45, 'extensions': {'KHR_texture_transform': {'scale': [14, 14]}}}),
             mat('leather', .42, pbr={'baseColorTexture': {'index': 5}}), mat('print', .7, pbr={'baseColorTexture': {'index': 3}}, alphaMode='BLEND')]
where = {m['name']: i for i, m in enumerate(materials)}
nodes, joints = [], []
for name, _, parent in BONES:
    local = WORLD[name] if parent is None else np.linalg.inv(WORLD[parent]) @ WORLD[name]
    joints.append(len(nodes)); nodes.append({'name': name, 'matrix': local.T.ravel().round(6).tolist()})
for i, (name, _, parent) in enumerate(BONES):
    if parent: nodes[INDEX[parent]].setdefault('children', []).append(i)
ibm = access(np.stack([np.linalg.inv(WORLD[b[0]]).T for b in BONES]).astype('f4').reshape(-1, 16), 5126, 'MAT4')
meshes = []
for name, material, (v, t, n, c, uv, w) in parts:
    top = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, top, 1); ww = ww / ww.sum(1)[:, None]
    ints = np.floor(ww * 255 + .5).astype(int); ints[:, 0] += 255 - ints.sum(1); top = np.where(ints > 0, top, 0)
    prim = {'attributes': {'POSITION': access(v.astype('f4'), 5126, 'VEC3', 34962, bounds=True), 'NORMAL': access(n.astype('f4'), 5126, 'VEC3', 34962),
            'COLOR_0': access(np.concatenate([np.clip(c, 0, 1) * 65535, np.full((len(c), 1), 65535)], 1).astype('u2'), 5123, 'VEC4', 34962, norm=True),
            'JOINTS_0': access(top.astype('u1'), 5121, 'VEC4', 34962), 'WEIGHTS_0': access(ints.astype('u1'), 5121, 'VEC4', 34962, norm=True)},
            'indices': access(t.astype('u4').ravel() if len(v) > 65535 else t.astype('u2').ravel(), 5125 if len(v) > 65535 else 5123, 'SCALAR', 34963), 'material': where[material]}
    if material in ('skin', 'fleece', 'denim', 'leather', 'print'): prim['attributes']['TEXCOORD_0'] = access(uv.astype('f4'), 5126, 'VEC2', 34962)
    meshes.append({'name': name, 'primitives': [prim]}); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'skin': 0})
root = len(nodes); nodes.append({'name': 'rider', 'children': [0] + list(range(len(BONES), root)), 'scale': [1, 1, 1]})
gltf = {'extensionsUsed': ['KHR_texture_transform'], 'asset': {'version': '2.0', 'generator': 'make-rider.py'}, 'scene': 0, 'scenes': [{'nodes': [root]}], 'nodes': nodes, 'meshes': meshes, 'materials': materials,
        'skins': [{'joints': joints, 'inverseBindMatrices': ibm, 'skeleton': 0}], 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'textures': [{'source': i, 'sampler': 0} for i in tex],
        'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
while len(blob) % 4: blob.append(0)
gltf['buffers'][0]['byteLength'] = len(blob); js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print(OUT, (28 + len(js) + len(blob)) // 1024, 'KB', sum(len(p[2][1]) for p in parts), 'triangles')
