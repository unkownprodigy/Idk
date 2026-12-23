"""Sculpts the rider and writes assets/rider.glb (rigged, skinned, textured).
   pip install numpy scipy scikit-image fast-simplification opencv-python-headless
Units: 3 = 1 metre. Standing A-pose, +y up, facing -z, +x is the rider's right."""
import json, struct, sys
import cv2
import fast_simplification
import numpy as np
from skimage import measure

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/rider.glb'
A = lambda *v: np.array(v, float)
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
CM = .0305
def to_head(p): q = (p - J['head']) / CM; return np.stack([np.abs(q[:, 0]), q[:, 1], -q[:, 2]], 1)
def head(p):
    q = to_head(p)
    d = smin(egg(q, (0, 3.1, -1.2), (7.3, 8.3, 9.2)), egg(q, (0, -2.6, 2.3), (6.1, 8.2, 6.0)), 2.5)
    d = smin(d, stick(q, (5.0, -5.6, .2), (1.2, -9.3, 6.0), 1.55, 1.75), 2.2)
    d = smin(d, egg(q, (0, -9.2, 6.9), (2.0, 1.5, 1.5)), 1.4)
    d = smin(d, ball(q, (4.55, -1.5, 5.1), 1.7), 2.4)                       # cheekbones
    d = smin(d, path(q, [(5.3, 2.0, 5.2), (3.2, 2.75, 7.2), (0, 2.3, 7.7)], [.8, .95, .8], .6), 1.3)
    d = smax(d, -egg(q, (3.15, .55, 9.3), (2.1, 1.35, 2.1)), 1.1)            # sockets
    eye = (3.1, .45, 6.35)
    lid = ball(q, eye, 1.42)
    x = (q[:, 0] - 3.1) / 1.5
    open_ = np.maximum(np.maximum(q[:, 1] - (.40 + .27 * (1 - x * x) + .05 * x), (.40 - .33 * (1 - x * x)) - q[:, 1]), 6.4 - q[:, 2])
    lid = smax(lid, -open_, .12)
    d = smin(d, lid, .45)
    d = np.maximum(d, -np.maximum(ball(q, eye, 1.27), open_ - .1))
    d = smin(d, path(q, [(0, 1.7, 7.5), (0, -.6, 8.7), (0, -2.9, 9.8)], [.65, .72, .95], .5), .9)   # nose
    d = smin(d, egg(q, (1.45, -3.35, 8.35), (.98, .85, 1.15)), .55)
    d = smax(d, -egg(q, (.82, -4.15, 8.9), (.42, .5, .72)), .22)
    d = smin(d, egg(q, (0, -6.1, 5.9), (3.3, 2.4, 2.7)), 1.6)
    d = smin(d, path(q, [(2.75, -6.35, 7.35), (1.0, -5.62, 8.75), (0, -5.85, 8.95)], [.26, .5, .5], .3), .42)    # lips
    d = smin(d, path(q, [(2.55, -6.5, 7.4), (1.1, -7.02, 8.65), (0, -7.12, 8.85)], [.26, .6, .66], .3), .42)
    d = smax(d, -path(q, [(2.95, -6.4, 7.9), (1.1, -6.3, 9.45), (0, -6.42, 9.7)], [.07, .12, .12], .1), .22)
    ear = egg(q @ A([1, 0, .28], [0, 1, .12], [-.28, -.12, 1]).T, (6.75, -.4, -2.2), (.72, 2.9, 1.7))
    ear = smax(ear, -egg(q, (8.1, -.1, -.1), (.95, 1.75, 1.0)), .35)
    d = smin(d, ear, .5)
    d = smin(d, stick(q, (0, -7, -2.4), (0, -20, -4.2), 5.0, 5.9), 1.8)
    d = smin(d, stick(q, (5.4, -5, -2.5), (1.4, -16.5, 1.6), .9), 1.8)        # neck muscle
    return d * CM
def hairline(q):  # > 0 where hair grows
    front = 6.9 - .55 * np.maximum(0, np.abs(q[:, 0]) - 4.2) ** 1.5 * .55
    f = q[:, 2]; temple = np.maximum(front - np.maximum(0, 8.3 - f) * .25, 1.5 + (f - 1) * .9)
    nape = -3.4 - .55 * np.minimum(0, f + 1)
    side = q[:, 1] - (nape + (temple - nape) * smooth(-1.6, 2.6, f))
    return side
def skin_color(p, n):
    q = to_head(p); x, y, f = q.T
    base = A(.205, .108, .068)  # linear light
    c = np.tile(base, (len(p), 1)) * (1 + .10 * noise(p, 30, 3) + .05 * noise(p, 110, 4))[:, None]
    warm = np.exp(-((x - 4.2) ** 2 + (y + 2.2) ** 2) / 7) * (f > 2) + np.exp(-((x) ** 2 + (y + 3) ** 2) / 3) * (f > 7)
    c *= 1 + warm[:, None] * A(.14, .02, .0)
    socket = np.exp(-((x - 3.1) ** 2 / 4.2 + (y - .3) ** 2 / 2)) * (f > 4); c *= 1 - .3 * socket[:, None]
    lips = (f > 6.6) * np.exp(-np.maximum(0, np.abs(y + 6.42) - .72 + (x / 2.9) ** 2 * .7) * 7) * smooth(3.0, 2.4, x)
    c = c * (1 - lips[:, None]) + lips[:, None] * np.where(y[:, None] < -6.4, A(.27, .115, .098), A(.15, .07, .058))
    seam = np.exp(-((y + 6.36 + .02 * x) / .1) ** 2) * (x < 2.9) * (f > 7); c *= 1 - .7 * seam[:, None]
    brow = np.exp(-((y - (2.75 - .11 * (x - 3.3) ** 2 + .12 * x)) / .42) ** 2) * smooth(1.0, 1.6, x) * smooth(5.7, 4.8, x) * (f > 3)
    beard = smooth(-6.6, -8.6, y - .16 * np.maximum(0, x - 3) * 2.2) * smooth(-13, -11, y) * (f > -.5) * .62
    beard = np.maximum(beard, np.exp(-((y + 4.85) / .5) ** 2) * (x < 3) * (f > 6) * .6)
    beard = np.maximum(beard, smooth(5.2, 6.2, x) * smooth(3.2, .6, f) * smooth(-.2, .8, f) * smooth(-9.5, -8, y) * smooth(4, 2, y) * .6)
    fade = smooth(-.3, 1.2, hairline(q)) * smooth(-3.0, 3.6, y + .2 * np.minimum(f, 0)) * .52 + smooth(-.1, .5, hairline(q)) * .42
    fade *= x < 7.6
    grain = .78 + .22 * noise(p, 400, 9)
    dark = np.clip(np.maximum.reduce([brow * .92, beard * grain, fade]), 0, .95)
    return c * (1 - dark[:, None]) + A(.012, .009, .008) * dark[:, None]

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
    c = np.tile(A(.195, .102, .064), (len(p), 1)) * (1 + .08 * noise(p, 60, 2))[:, None]
    c *= 1 - .32 * np.clip(knuckle, 0, 1)[:, None]
    return c * (1 - palm[:, None] * .6) + A(.40, .235, .165) * palm[:, None] * .6

# ------------------------------------------------------------ hoodie
YS = [2.46, 2.57, 2.76, 3.1, 3.5, 3.9, 4.12, 4.28, 4.42, 4.6]
WS = [.565, .575, .59, .56, .535, .555, .575, .50, .33, .25]
DS = [.42, .43, .45, .425, .385, .385, .375, .33, .28, .24]
def hoodie(p, detail=True):
    x, y, z = p.T; ax = np.abs(x)
    w, d_ = np.interp(y, YS, WS), np.interp(y, YS, DS)
    r = np.sqrt((x / w) ** 2 + (z / d_) ** 2) + 1e-9
    d = (r - 1) * np.sqrt(x * x + z * z) / r
    d = smax(smax(d, 2.47 - y, .03), y - 4.46, .05)
    q = np.stack([ax, y, z], 1); s, e, h = J['shoulderR'], J['elbowR'], J['handR']
    end = e + (h - e) * .76
    arm = path(q, [s - A(.1, 0, 0), s + ARM * .3, e, e + (h - e) * .6, end], [.27, .275, .225, .215, .19], .08)
    d = smin(d, arm, .16)
    a = np.arctan2(z, x)
    if detail:
        t1, r1 = along(q, s, e); t2, r2 = along(q, e, h)
        on1 = smooth(.45, .3, r1) * smooth(.0, .3, t1); body = smooth(.36, .62, r1) * smooth(4.3, 4.0, y)
        sleeve = q @ ARM
        near = np.exp(-((t2 - .02) / .2) ** 2) * (r2 < .4); low = smooth(.42, .7, t2) * smooth(.8, .74, t2) * (r2 < .4)
        d -= .034 * fold(p, (ARM[0], ARM[1], .25), 17, 1) * near + .036 * fold(p, (ARM[0], ARM[1], .1), 24, 2) * low
        d -= .020 * fold(p, (.5, -.8, .3), 9, 3) * on1
        sag = np.exp(-((y - 2.80) / .17) ** 2)
        d -= body * (.032 * fold(p, (.12, 1, .1), 12, 4) * sag + .020 * fold(q, (.75, .62, .2), 8, 5) * smooth(2.8, 3.2, y))
        d -= .012 * noise(p, 7, 6) * body
        # raised seams and the front pocket
        front = z < 0
        pocket = np.maximum(ax - (.40 - .16 * smooth(2.95, 3.28, y)), np.maximum(2.76 - y, y - 3.28))
        d -= .020 * smooth(.012, -.012, pocket) * front - .008 * np.exp(-((pocket + .035) / .007) ** 2) * front
    # ribbed hem and cuffs
    hem = smooth(2.66, 2.63, y) * (ax < .75); d += hem * .012 + (hem * .006 * np.sin(a * 40) if detail else 0)
    cuff = arm_cuff(q)
    around = np.arctan2(z, (q - e) @ np.cross(ARM, A(0, 0, 1)))
    d += cuff * .036 + (cuff * .005 * np.sin(around * 18) if detail else 0)
    # hood lying on the shoulders
    ring = []
    for i in range(13):
        t = i / 12 * np.pi; back = (1 - np.cos(t)) / 2     # 0 at the throat, pi behind
        ring.append((A(.02 + .30 * np.sin(t), 4.26 + .19 * back + .06 * np.sin(t), -.275 + .56 * back), 0.055 + .062 * back))
    hood = path(q, [c for c, _ in ring], [r for _, r in ring], .03)
    pouch = egg(p, (0, 4.27, .37), (.36, .30, .17)); hood = smin(hood, pouch, .10)
    if detail: hood -= .022 * fold(p, (.0, 1, .5), 15, 7) * smooth(.1, .3, z)
    crease = np.exp(-(ax / .022) ** 2) * (z > .3) * .012
    d = smin(d, hood + crease, .035)
    d = smax(d, -stick(p, (0, 4.26, -.02), (0, 5.2, -.02), .20, .30), .03)
    return smax(d, -stick(q, end - ARM * .02, h + ARM * .3, .105), .015)
def arm_cuff(q): t, r = along(q, J['elbowR'], J['handR']); return smooth(.625, .645, t) * (r < .35)
def hoodie_color(p, n):
    x, y, z = p.T; q = np.stack([np.abs(x), y, z], 1)
    c = np.tile(A(.030, .031, .034), (len(p), 1)) * (1 + .12 * noise(p, 50, 8))[:, None]
    rib = np.maximum(smooth(2.66, 2.635, y) * (np.abs(x) < .7), arm_cuff(q))
    return c * (1 - .3 * rib[:, None])

# ------------------------------------------------------------ cargo trousers
def trousers(p):
    x, y, z = p.T; ax = np.abs(x); q = np.stack([ax, y, z], 1); h, k, a = J['hipR'], J['kneeR'], J['ankleR']
    d = egg(p, (0, 2.78, .02), (.44, .34, .34))
    leg = path(q, [h + A(.02, -.1, .01), A(.255, 2.1, 0), k + A(.03, 0, -.01), A(.25, .95, .02), A(.235, .42, .02)], [.262, .272, .245, .225, .215], .08)
    d = smin(d, leg, .10); d = smin(d, egg(p, (0, 2.42, 0), (.13, .2, .19)), .10)
    d = smax(d, .30 - y, .02)
    d = smax(d, y - 2.98, .02)
    lower = smooth(1.15, .6, y)
    d -= .040 * fold(p, (.16, 1, .22), 27, 11) * lower + .026 * fold(p, (.3, .9, .3), 12, 12) * np.exp(-((y - 1.6) / .22) ** 2)
    d -= .022 * fold(q, (.55, .8, .2), 8, 13) * smooth(1.6, 2.1, y) * smooth(2.8, 2.4, y) + .010 * noise(p, 8, 14)
    # side pocket with a flap, and the outer seam
    out = boxy(q, (.525, 1.88, .03), (.045, .22, .19), .025); flap = boxy(q, (.53, 2.06, .03), (.055, .06, .2), .02)
    d = smin(d, out, .05); d = smin(d, flap, .012)
    d += .010 * np.exp(-(z / .008) ** 2) * (ax > .3) * (y < 1.6)
    return smax(d, -stick(q, (a[0] + .02, .2, .02), (a[0] + .02, .42, .02), .165), .02)
def trouser_color(p, n):
    c = np.tile(A(.118, .106, .074), (len(p), 1)) * (1 + .12 * noise(p, 40, 15) + .10 * noise(p, 5, 16))[:, None]
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    return c * (1 - .35 * (np.abs(boxy(q, (.53, 2.06, .03), (.055, .06, .2), .02)) > .5)[:, None] * 0)

# ------------------------------------------------------------ trainers
def shoe_space(p): return np.stack([np.abs(p[:, 0]) - .235, p[:, 1], -p[:, 2]], 1)  # f forward
def outline(q, grow=0):
    f = q[:, 2]; w = np.interp(f, [-.32, -.24, 0, .25, .42, .56, .66], [.06, .125, .13, .165, .165, .12, .02]) + grow
    return np.abs(q[:, 0] - .015 * np.sin(f * 4)) - w
def sole(p):
    q = shoe_space(p); f, y = q[:, 2], q[:, 1]
    top = .115 + .035 * smooth(.35, .62, f) + .02 * smooth(0, -.25, f)
    d = smax(outline(q, .006), np.maximum(np.abs(f - .15) - .475, np.maximum(-y, y - top)), .03)
    return d + .007 * (np.sin(f * 60) > .2) * (y > .03) * (y < .085)
def upper(p):
    q = shoe_space(p); f, y = q[:, 2], q[:, 1]
    d = egg(q, (.005, .12, .36), (.15, .135, .29)); d = smin(d, egg(q, (0, .16, .05), (.135, .24, .32)), .08)
    d = smin(d, stick(q, (0, .18, -.12), (0, .42, -.08), .15, .145), .08)
    d = smax(d, .07 - y, .01); d = smax(d, y - .47, .03)
    d = smin(d, egg(q, (0, .40, .12), (.075, .13, .05)), .03)                       # tongue
    swoop = np.abs(y - (.17 + .10 * smooth(.3, -.2, f))) - .02; d -= .010 * smooth(.006, -.006, swoop) * (f < .3)
    d -= .008 * smooth(.014, -.004, y - .15) * (f > .2)
    d -= .010 * smooth(-.13, -.15, f)
    for i in range(5):
        t = i / 4; d = np.minimum(d, stick(q, (-.075, .275 + .12 * (1 - t), .15 + .17 * t), (.075, .275 + .12 * (1 - t), .15 + .17 * t), .013))
    return smax(d, -stick(q, (0, .38, -.08), (0, .7, -.08), .105), .02)
def upper_color(p, n):
    q = shoe_space(p); f, y = q[:, 2], q[:, 1]
    c = np.tile(A(.74, .73, .70), (len(p), 1))
    red = np.maximum.reduce([smooth(-.125, -.145, f), ((np.abs(y - (.17 + .10 * smooth(.3, -.2, f))) < .021) & (f < .3) & (np.abs(q[:, 0]) > .05)) * 1.])
    c = c * (1 - red[:, None]) + A(.42, .018, .022) * red[:, None]
    guard = smooth(.158, .146, y) * (f > .2); c = c * (1 - guard[:, None]) + A(.10, .10, .105) * guard[:, None]
    collar = smooth(.40, .43, y); return c * (1 - collar[:, None]) + A(.03, .03, .033) * collar[:, None]

# ------------------------------------------------------------ meshing
def surface(f, lo, hi, step, faces):
    lo, hi = A(*lo), A(*hi); n = np.ceil((hi - lo) / step).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * step for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    v = np.concatenate([f(c) for c in np.array_split(g, max(1, len(g) // 200000))]).reshape(n)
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

parts = []   # name, material, mesh
def add(name, material, mesh): parts.append((name, material, mesh)); print(name, len(mesh[0]), 'vertices', len(mesh[1]), 'triangles')
mirror = lambda f: f

# Head: colour goes in a texture, painted by projecting onto the sculpt.
c0 = J['head'] + A(0, -.02, .03)
v, t, n = surface(head, (-.32, 4.2, -.42), (.32, 5.24, .36), .0085, 12500)
def head_uv(p): d = p - c0; r = np.linalg.norm(d, axis=1); return np.stack([np.arctan2(d[:, 0], -d[:, 2]) / (2 * np.pi) + .5, .5 - np.arcsin(np.clip(d[:, 1] / r, -1, 1)) / np.pi], 1)
uv = head_uv(v); ao = shade(head, v, n, .02)
add('head', 'skin', split_seam((v, t, n, np.repeat(ao[:, None], 3, 1), uv, weights(v, 'head')), 1))
H, WI = 1024, 1536
u_, v_ = np.meshgrid((np.arange(WI) + .5) / WI, (np.arange(H) + .5) / H); lon, lat = (u_.ravel() - .5) * 2 * np.pi, (.5 - v_.ravel()) * np.pi
ray = np.stack([np.sin(lon) * np.cos(lat), np.sin(lat), -np.cos(lon) * np.cos(lat)], 1); far = np.full(len(ray), .62)
for _ in range(34): far -= np.clip(head(c0 + ray * far[:, None]), -.02, .05) * .8
spots = c0 + ray * far[:, None]
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
skin_map = (np.clip(srgb(skin_color(spots, None)), 0, 1) * 255).astype('u1').reshape(H, WI, 3)

# Eyes
def globe(c, r, face, mat, name):
    s, k = 24, 26; vs = []; cs = []
    for i in range(k + 1):
        for j in range(s):
            a, b = i / k * np.pi, j / s * 2 * np.pi; d = A(np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), -np.cos(a)); vs.append(d)
            ang = np.degrees(a); cs.append(A(.004, .004, .004) if ang < 12 else A(.032, .014, .007) if ang < 28 else A(.012, .006, .004) if ang < 33 else A(.50, .44, .39))
    vs = np.array(vs); tr = [[i * s + j, i * s + (j + 1) % s, (i + 1) * s + j] for i in range(k) for j in range(s)] + [[i * s + (j + 1) % s, (i + 1) * s + (j + 1) % s, (i + 1) * s + j] for i in range(k) for j in range(s)]
    tr = np.array(tr)[:, ::-1]; p = c + vs * r
    a, b, d = p[tr[:, 0]], p[tr[:, 1]], p[tr[:, 2]]
    if np.mean(np.sum(np.cross(b - a, d - a) * vs[tr[:, 0]], 1)) < 0: tr = tr[:, ::-1]
    add(name, mat, (p, tr, vs, np.array(cs), np.zeros((len(p), 2)), weights(p, 'head')))
for s in (1, -1): globe(J['head'] + A(3.1 * s, .45, -6.35) * CM, 1.25 * CM, 0, 'eye', 'eye')

# Hair: short twists on top of a fade
rng = np.random.default_rng(4); vs, ts, ns, cs = [], [], [], []
for i in range(620):
    yy = 1 - (i + .5) / 620 * 1.05; a = i * 2.39996; d = A(np.cos(a) * np.sqrt(max(0, 1 - yy * yy)), yy, np.sin(a) * np.sqrt(max(0, 1 - yy * yy)))
    root = J['head'] + A(0, 3.1, 1.2) * CM + d * A(7.2, 8.2, 9.1) * CM; q = to_head(root[None])
    if hairline(q)[0] < .5 or q[0, 1] < 5.7 - .10 * max(0, -q[0, 2]): continue
    out = d + rng.normal(size=3) * .30; out[1] += .55; out /= np.linalg.norm(out)
    droop = A(rng.normal() * .3, -.55, -.35 if d[2] < 0 else .35); length = rng.uniform(.075, .11) * (.42 + .58 * smooth(5.8, 9.5, q[0, 1])); base = len(vs)
    side = np.cross(out, A(.3, .1, .9)); side /= np.linalg.norm(side); up = np.cross(out, side); rings = 5; sides = 5
    for r_ in range(rings):
        t_ = r_ / (rings - 1); c = root - out * .008 + (out * t_ + droop * t_ * t_ * .5) * length; rad = .0165 * (1 + .14 * np.sin(t_ * 19)) * (.35 if r_ == rings - 1 else 1)
        for s_ in range(sides):
            b = s_ / sides * 2 * np.pi + t_ * 2; nn = side * np.cos(b) + up * np.sin(b); vs.append(c + nn * rad); ns.append(nn); cs.append(A(.020, .015, .013) * (.35 + .8 * t_))
            if r_ < rings - 1: o = base + r_ * sides; k_ = (s_ + 1) % sides; ts += [[o + s_, o + k_, o + sides + s_], [o + k_, o + sides + k_, o + sides + s_]]
vs, ts, ns, cs = map(np.array, (vs, ts, ns, cs)); a, b, d = vs[ts[:, 0]], vs[ts[:, 1]], vs[ts[:, 2]]
if np.mean(np.sum(np.cross(b - a, d - a) * ns[ts[:, 0]], 1)) < 0: ts = ts[:, ::-1]
add('hair', 'hair', (vs, ts, ns, cs, np.zeros((len(vs), 2)), weights(vs, 'head')))

for k in 'RL':
    c = J['hand' + k]; v, t, n = surface(lambda p: hand(p, k), c - .42, c + .42, .009, 2600)
    col = hand_color(v, n, k) * shade(lambda p: hand(p, k), v, n, .015)[:, None]
    add('hand' + k, 'hands', (v, t, n, col, np.zeros((len(v), 2)), weights(v, 'hand' + k)))

v, t, n = surface(hoodie, (-2.0, 2.40, -.66), (2.0, 4.8, .70), .0145, 18000)
tile = (7, 1.9); a = np.arctan2(v[:, 2], v[:, 0]) / (2 * np.pi) + .5
q = v * A(1, 1, 1); s = np.sign(v[:, 0]); q[:, 0] = np.abs(q[:, 0]); isarm = weights(v, 'top')[:, 0] < .5
along_arm = q @ ARM; ring = np.arctan2(v[:, 2], (q - J['elbowR']) @ np.cross(ARM, A(0, 0, 1))) / (2 * np.pi) + .5
uv = np.where(isarm[:, None], np.stack([ring * 7, along_arm * 1.9], 1), np.stack([a * 7, v[:, 1] * 1.9], 1))
add('hoodie', 'fleece', split_seam((v, t, n, hoodie_color(v, n) * shade(hoodie, v, n, .035)[:, None], uv, weights(v, 'top')), 7))

v, t, n = surface(trousers, (-.75, .26, -.5), (.75, 3.04, .5), .0145, 12500)
q = v.copy(); q[:, 0] = np.abs(q[:, 0]) - .24; uv = np.stack([(np.arctan2(q[:, 2], q[:, 0]) / (2 * np.pi) + .5) * 6, v[:, 1] * 2.4], 1)
add('trousers', 'canvas', split_seam((v, t, n, trouser_color(v, n) * np.maximum(.62, shade(trousers, v, n, .035))[:, None], uv, weights(v, 'legs')), 6))

v, t, n = surface(sole, (-.45, -.03, -.68), (.45, .2, .36), .011, 3600)
add('soles', 'rubber', (v, t, n, np.tile(A(.70, .69, .65), (len(v), 1)) * shade(sole, v, n, .012)[:, None], np.zeros((len(v), 2)), weights(v, 'foot')))
v, t, n = surface(upper, (-.45, .04, -.68), (.45, .56, .36), .0105, 6500)
add('uppers', 'leather', (v, t, n, upper_color(v, n) * shade(upper, v, n, .015)[:, None], np.zeros((len(v), 2)), weights(v, 'foot')))

# Drawstrings and a gold chain
def strings(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); pts = []
    for i in range(7):
        y = 4.22 - i * .085; x = .085 + .012 * i; z = -.6
        for _ in range(60): z += hoodie(np.array([[x, y, z]]))[0] * .7
        pts.append((x, y, z - .012))
    strings.pts = pts
    return np.minimum(path(q, pts, [.0125] * 7, .01), stick(q, pts[-1], A(*pts[-1]) - A(0, .06, 0), .017))
v, t, n = surface(strings, (-.25, 3.56, -.64), (.25, 4.32, -.2), .0065, 1600)
add('strings', 'cord', (v, t, n, np.tile(A(.66, .65, .62), (len(v), 1)), np.zeros((len(v), 2)), weights(v, 'torso')))
vs, ts, ns = [], [], []
for i in range(54):   # links hang from under the hood
    a = (i / 53 - .5) * 2.5; c = A(np.sin(a) * .25, 4.36 - .36 * max(0, np.cos(a)) ** .8, 0); c[2] = -np.cos(a) * .7
    direction = A(-c[0], 0, -c[2]); direction /= np.linalg.norm(direction)
    for _ in range(80): c = c + direction * hoodie(c[None])[0] * .6
    c -= direction * .012; tangent = A(np.cos(a), .1, np.sin(a)); tangent /= np.linalg.norm(tangent); up = np.cross(direction, tangent); base = len(vs)
    for r_ in range(7):
        for s_ in range(4):
            b, e = r_ / 7 * 2 * np.pi, s_ / 4 * 2 * np.pi; rim = tangent * np.cos(b) * .023 + (up if i % 2 else (up * .75 + direction * .5)) * np.sin(b) * .015
            nn = rim / np.linalg.norm(rim) * np.cos(e) + direction * np.sin(e); vs.append(c + rim + nn * .0062); ns.append(nn); o = base
            ts += [[o + r_ * 4 + s_, o + r_ * 4 + (s_ + 1) % 4, o + (r_ + 1) % 7 * 4 + s_], [o + r_ * 4 + (s_ + 1) % 4, o + (r_ + 1) % 7 * 4 + (s_ + 1) % 4, o + (r_ + 1) % 7 * 4 + s_]]
vs, ts, ns = map(np.array, (vs, ts, ns)); a, b, d = vs[ts[:, 0]], vs[ts[:, 1]], vs[ts[:, 2]]
if np.mean(np.sum(np.cross(b - a, d - a) * ns[ts[:, 0]], 1)) < 0: ts = ts[:, ::-1]
add('chain', 'gold', (vs, ts, ns, np.tile(A(.83, .53, .16), (len(vs), 1)), np.zeros((len(vs), 2)), weights(vs, 'torso')))

# Back print, laid onto the sculpted cloth
gx, gy = 28, 22; xs = np.linspace(-.36, .36, gx); ys = np.linspace(3.28, 3.92, gy); g = np.array([[x, y, .75] for y in ys for x in xs])
for _ in range(60): g[:, 2] -= np.clip(hoodie(g), -.02, .06) * .7
nor = np.stack([hoodie(g + d) - hoodie(g - d) for d in np.eye(3) * .01], 1); nor /= np.linalg.norm(nor, axis=1)[:, None]; g = g + nor * .004
ts = np.array([q for j in range(gy - 1) for i in range(gx - 1) for q in ([j * gx + i, j * gx + i + 1, (j + 1) * gx + i], [j * gx + i + 1, (j + 1) * gx + i + 1, (j + 1) * gx + i])])
uv = np.array([[i / (gx - 1), 1 - j / (gy - 1)] for j in range(gy) for i in range(gx)])
add('print', 'print', (g, ts, nor, np.repeat(shade(hoodie, g, nor, .035)[:, None], 3, 1), uv, weights(g, 'top')))
art = np.zeros((512, 576, 4), 'u1'); art[..., :3] = (236, 232, 224)
mask = np.zeros((1024, 1152), 'u1')
def words(text, y, size, thick):
    (w, h), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_DUPLEX, size, thick); cv2.putText(mask, text, ((1152 - w) // 2, y), cv2.FONT_HERSHEY_DUPLEX, size, 255, thick, cv2.LINE_AA)
words('ONE WHEEL', 230, 5.4, 26); words('HIGHWAY CLUB', 985, 3.2, 14)
cv2.circle(mask, (576, 580), 260, 255, 34, cv2.LINE_AA); cv2.circle(mask, (576, 580), 52, 255, -1, cv2.LINE_AA); cv2.circle(mask, (576, 580), 200, 255, 8, cv2.LINE_AA)
for i in range(12): a = i / 12 * 2 * np.pi; cv2.line(mask, (int(576 + np.cos(a) * 50), int(580 + np.sin(a) * 50)), (int(576 + np.cos(a + .25) * 200), int(580 + np.sin(a + .25) * 200)), 255, 9, cv2.LINE_AA)
wear = .82 + .18 * np.clip(cv2.GaussianBlur(np.random.default_rng(2).normal(size=(512, 576)), (0, 0), 1.2) * 2 + .5, 0, 1); art[..., 3] = (cv2.resize(mask, (576, 512), interpolation=3) * wear).astype('u1')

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
tex = [image(skin_map), image(weave('fleece')), image(weave('canvas')), image(art, True)]
def mat(name, rough, metal=0, **k): pbr = {'roughnessFactor': rough, 'metallicFactor': metal, **k.pop('pbr', {})}; return {'name': name, 'pbrMetallicRoughness': pbr, **k}
materials = [mat('skin', .52, pbr={'baseColorTexture': {'index': 0}}), mat('hands', .55), mat('eye', .06), mat('hair', .8),
             mat('fleece', .95, normalTexture={'index': 1, 'scale': .55}), mat('canvas', .88, normalTexture={'index': 2, 'scale': .5}), mat('rubber', .6), mat('leather', .42), mat('cord', .85), mat('gold', .22, 1),
             mat('print', .7, pbr={'baseColorTexture': {'index': 3}}, alphaMode='BLEND')]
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
    if material in ('skin', 'fleece', 'canvas', 'print'): prim['attributes']['TEXCOORD_0'] = access(uv.astype('f4'), 5126, 'VEC2', 34962)
    meshes.append({'name': name, 'primitives': [prim]}); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'skin': 0})
root = len(nodes); nodes.append({'name': 'rider', 'children': [0] + list(range(len(BONES), root)), 'scale': [1, 1, 1]})
gltf = {'asset': {'version': '2.0', 'generator': 'make-rider.py'}, 'scene': 0, 'scenes': [{'nodes': [root]}], 'nodes': nodes, 'meshes': meshes, 'materials': materials,
        'skins': [{'joints': joints, 'inverseBindMatrices': ibm, 'skeleton': 0}], 'images': images, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'textures': [{'source': i, 'sampler': 0} for i in tex],
        'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
while len(blob) % 4: blob.append(0)
gltf['buffers'][0]['byteLength'] = len(blob); js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print(OUT, (28 + len(js) + len(blob)) // 1024, 'KB', sum(len(p[2][1]) for p in parts), 'triangles')
