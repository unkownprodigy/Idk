"""Sculpts the rider and writes assets/rider.glb (rigged, skinned, textured).
   pip install numpy scipy scikit-image fast-simplification opencv-python-headless
Units: 3 = 1 metre. Standing A-pose, +y up, facing -z, +x is the rider's right."""
import json, os, pickle, struct, sys
os.environ.setdefault('OMP_NUM_THREADS', '1')
from multiprocessing import Pool
import cv2
import fast_simplification
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
from skimage import measure

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/rider.glb'
A = lambda *v: np.array(v, float)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
# The character sheet: face from the front and side, jeans from the front and back.
REF = lin(cv2.imread(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rider-ref.png'))[..., ::-1] / 255.)
# The clothes, front and back: hoodie 440 rows from sheet row 200, jeans 600 rows from row 575, each 400 wide.
CLOTH = lin(cv2.imread(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rider-body.png'))[..., ::-1] / 255.)
PX = 226.   # sheet pixels per unit; the floor is row 1212, the body's middle is column 256 in front and 1021 behind
def on_sheet(p, back): return np.where(back, 200 + p[:, 0] * PX, 200 - p[:, 0] * PX), 1212 - p[:, 1] * PX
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
# The clothes are modelled standing as on the sheet, so each bone also has its place in that pose.
PJ = dict(J)
for s, k in ((1, 'R'), (-1, 'L')):
    m = A(s, 1, 1)
    PJ['shoulder' + k], PJ['elbow' + k], PJ['hand' + k] = A(.47, 4.09, .02) * m, A(.606, 3.34, .07) * m, A(.664, 2.62, -.10) * m
    PJ['hip' + k], PJ['knee' + k], PJ['ankle' + k] = A(.25, 2.85, 0) * m, A(.335, 1.55, .05) * m, A(.40, .3, .13) * m
BIND = {}
for name, at, _ in BONES:
    b, k = WORLD[name].copy(), name[-1]; b[:3, 3] = PJ[at]
    nxt = {'upperArm': 'elbow', 'foreArm': 'hand', 'thigh': 'knee', 'shin': 'ankle'}.get(name[:-1])
    if nxt or name.startswith('hand'):
        a, c = (PJ[at], PJ[nxt + k]) if nxt else (PJ['elbow' + k], PJ['hand' + k]); d = a - c; y = d / np.linalg.norm(d)
        z = np.cross(b[:3, 0], y); z /= np.linalg.norm(z); b[:3, 0], b[:3, 1], b[:3, 2] = np.cross(y, z), y, z
        if nxt: b[:3, 1] *= np.linalg.norm(d) / np.linalg.norm(J[at] - J[nxt + k])   # sheet limbs differ a little in length
    BIND[name] = b
def carry(v, n, name):  # moves a part sculpted on the straight skeleton onto the sheet's pose
    m = BIND[name] @ np.linalg.inv(WORLD[name]); return v @ m[:3, :3].T + m[:3, 3], n @ m[:3, :3].T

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
    out = lin(cv2.inpaint((srgb(img) * 255).clip(0, 255).astype('u1'), hole, 5, cv2.INPAINT_TELEA) / 255.); m = cv2.GaussianBlur(hole.astype('f4'), (0, 0), 4)[..., None]
    return out * (1 - m) + cv2.GaussianBlur(out.astype('f4'), (0, 0), 9) * m   # and softened, so no edge shows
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

# ------------------------------------------------------------ hands: a fist closed round a grip, and an open one, in hand-bone space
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
def open_hand(p, k):  # fingers out, a little apart and a little bent
    m = WORLD['hand' + k]; q = (p - m[:3, 3]) @ m[:3, :3]
    if k == 'L': q = q * A(-1, 1, 1)
    d = path(q, [(.0, .34, -.045), (.0, .2, -.055)], [.082, .088], .05)
    d = smin(d, boxy(q, (0, .065, -.05), (.122, .145, .046), .042), .06)
    d = smin(d, egg(q, (-.07, .12, .0), (.06, .11, .055)), .05)
    for i, x in enumerate((-.1, -.034, .032, .094)):
        s = (.93, 1.03, .96, .78)[i]; r = (.04, .041, .039, .034)[i]; w = (1.42, 1.1, 1.2, 1.5)[i]
        f = path(q, [(x, -.05, -.055), (x * (1 + w) / 2, -.05 - .15 * s, -.05), (x * w * .97, -.05 - .265 * s, -.02), (x * w, -.05 - .345 * s, .025)], [r * 1.05, r, r * .92, r * .8], .012)
        d = smin(d, f, .022)
    d = smin(d, path(q, [(-.085, .15, .0), (-.175, .05, .025), (-.215, -.06, .04)], [.054, .044, .035], .02), .035)
    return d
def hand_color(p, n, k, flat=False):
    m = WORLD['hand' + k]; q = (p - m[:3, 3]) @ m[:3, :3]
    if flat:  # the palm is the side that faces +z, and it creases over the knuckles
        palm = smooth(.25, .7, n @ m[:3, 2]) * smooth(.3, .16, q[:, 1]); knuckle = np.exp(-((q[:, 1] + .05) ** 2 + (q[:, 2] + .1) ** 2) / .0014) + .7 * np.exp(-((q[:, 1] + .2) ** 2 + (q[:, 2] + .09) ** 2) / .0009)
    else:
        palm = smooth(-.02, .06, q[:, 2]) * smooth(-.2, -.02, q[:, 1])
        knuckle = np.exp(-((q[:, 1] + .05) ** 2 + (q[:, 2] + .16) ** 2) / .0018) + np.exp(-((q[:, 1] + .19) ** 2 + (q[:, 2] + .06) ** 2) / .0016)
    c = np.tile(A(.180, .074, .038), (len(p), 1)) * (1 + .08 * noise(p, 60, 2))[:, None]
    c *= 1 - .32 * np.clip(knuckle, 0, 1)[:, None]
    return c * (1 - palm[:, None] * .6) + A(.30, .150, .098) * palm[:, None] * .6

# ------------------------------------------------------------ hoodie
def relief(img, wide):  # the folds in a photo as heights
    g = np.log(img.mean(2) + .0015).astype('f4'); return cv2.GaussianBlur(g, (0, 0), 2.2) - cv2.GaussianBlur(g, (0, 0), wide)
FOLDS = {'top': (relief(CLOTH[:440, :400], 16), relief(CLOTH[:440, 400:800], 16), 200), 'legs': (relief(CLOTH[:, 800:1200], 13), relief(CLOTH[:, 1200:1600], 13), 575)}
def folds(p, kind, middle, amount):
    f, b, row = FOLDS[kind]; out = np.zeros(len(p)); w = smooth(-.03, .03, p[:, 2] - middle)
    for img, back, k in ((f, False, 1 - w), (b, True, w)):
        x, y = on_sheet(p, back); n = len(p); pad = -n % 1024; m = [np.pad(a.astype('f4'), (0, pad)).reshape(-1, 1024) for a in (x, y - row)]
        out += k * cv2.remap(img, m[0], m[1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(-1)[:n]
    return amount * np.tanh(out * 1.6)
# The torso's outline: height, half width, front, back
TORSO = A((2.60, .425, -.325, .275), (2.72, .435, -.335, .285), (2.90, .445, -.345, .30), (3.0, .475, -.375, .34), (3.3, .465, -.335, .35), (3.59, .45, -.32, .31), (3.89, .455, -.285, .29), (4.04, .47, -.26, .285), (4.155, .46, -.25, .275), (4.26, .385, -.235, .255), (4.345, .30, -.222, .23), (4.6, .26, -.20, .2))
def loft(x, z, half, front, back, power=2.35):
    c = (front + back) / 2; d_ = (back - front) / 2; q = np.sqrt(x * x + (z - c) ** 2) + 1e-9
    k = (np.abs(x / half) ** power + np.abs((z - c) / d_) ** power) ** (1 / power) + 1e-9; return (k - 1) * q / k
def core(p):
    x, y, z = p.T; return loft(x, z, *[np.interp(y, TORSO[:, 0], TORSO[:, i]) for i in (1, 2, 3)])
SLEEVE = [((.42, 4.05, .02), .185), ((.545, 3.89, .05), .163), ((.59, 3.59, .065), .165), ((.608, 3.32, .065), .168), ((.634, 3.02, .02), .150), ((.655, 2.80, -.045), .138)]
def tee(p):  # the white shirt inside, showing at the neck and under the hem
    x, y, z = p.T; d = core(p); line = 4.345 - .04 * smooth(.05, -.2, z) + .35 * x * x
    neck = smax(smax(d + .045, 3.8 - y, .02), y - line, .03); neck = smax(neck, z - .02, .02)
    neck = smax(neck, -stick(p, (0, 4.1, .0), (0, 5.2, -.03), .168), .02); neck -= .009 * np.exp(-((y - line + .045) / .03) ** 2)
    return np.minimum(neck, smax(smax(d + .006 + .05 * smooth(2.700, 2.735, y) - .005 * noise(p, 9, 21), 2.655 - y, .012), y - 2.80, .02))
def hoodie(p, detail=True):
    x, y, z = p.T; ax = np.abs(x); q = np.stack([ax, y, z], 1)
    d = smax(smax(core(p), 2.715 - y, .02), y - 4.42, .04)
    if detail:
        d -= (.2 + .8 * smooth(.05, .20, np.abs(z))) * folds(p, 'top', 0, .030) * smooth(2.74, 2.90, y)
        a = np.arctan2(z, x); d -= .004 * np.sin(a * 52) * smooth(2.90, 2.87, y) * (ax < .52) * (y > 2.6)
        d += .010 * np.exp(-((y - 2.895) / .012) ** 2) * (ax < .5)
    # Hood, lying open round the neck
    ring = [((.030, 4.00, -.275), .030), ((.085, 4.12, -.272), .042), ((.165, 4.245, -.235), .066), ((.285, 4.325, -.12), .090), ((.345, 4.345, .06), .100), ((.29, 4.355, .24), .108), ((.13, 4.365, .33), .112), ((0, 4.365, .345), .112)]
    hood = path(q, [c for c, _ in ring], [w for _, w in ring], .03)
    pouch = smin(egg(p, (0, 4.20, .27), (.42, .27, .165)), egg(p, (0, 4.02, .29), (.20, .20, .115)), .16)
    lip = .010 * np.exp(-((y - 4.33 + .25 * smooth(.1, -.3, z)) / .03) ** 2)
    gap = np.maximum(np.maximum(ax - .012 - (y - 4.02) * .50, z + .03), -(core(p) + .10)); d = smax(d, -gap, .015)   # unzipped at the neck
    d = smin(d, smin(hood, pouch, .05) + lip, .028)
    return smax(d, -stick(p, (0, 4.24, -.02), (0, 5.2, -.02), .185, .33), .03)
def sleeves(p):
    x, y, z = p.T; q = np.stack([np.abs(x), y, z], 1); d = path(q, [c for c, _ in SLEEVE], [w for _, w in SLEEVE], .10)
    d -= (.25 + .75 * smooth(.02, .10, np.abs(z - .04))) * folds(p, 'top', .04, .034) * smooth(2.72, 2.85, y) * smooth(4.0, 3.8, y)
    cuff = stick(q, (.655, 2.82, -.05), PJ['handR'], .108, .098); a = np.arctan2(z + .08, q[:, 0] - .66)
    d = smin(d, smax(cuff - .003 * np.sin(a * 26), 2.60 - y, .015), .02)
    return smax(d, -stick(q, PJ['handR'] + A(0, .10, .02), PJ['handR'] - A(0, .2, 0), .078), .015)
def hoodie_color(p, n): return np.ones((len(p), 3))

# ------------------------------------------------------------ stacked jeans
# Leg outlines on the sheet: row, outer, inner (rider's right), inner, outer (left); then the side view's front and back.
LEG = A((560, 157, 256, 256, 354), (590, 155, 256, 256, 356), (640, 149, 256, 256, 361), (690, 141, 255, 257, 368), (720, 139, 251, 261, 369), (760, 135, 243, 266, 372), (840, 131, 232, 278, 374), (920, 128, 226, 281, 377), (1000, 126, 226, 276, 386), (1040, 118, 230, 281, 392), (1080, 114, 224, 285, 392), (1120, 122, 221, 284, 386), (1160, 124, 210, 296, 381))
DEEP = A((560, 572, 696), (640, 574, 692), (720, 578, 688), (800, 586, 696), (880, 594, 708), (950, 604, 712), (1000, 608, 718), (1050, 606, 723), (1090, 606, 722), (1160, 616, 718))
def trousers(p):
    x, y, z = p.T; row = 1212 - y * PX; q = np.stack([np.abs(x), y, z], 1); col = lambda i: np.interp(row, LEG[:, 0], LEG[:, i])
    front, back = [(np.interp(row, DEEP[:, 0], DEEP[:, i]) - 637) / PX for i in (1, 2)]; d = None
    for a, b, s in ((1, 2, 1), (3, 4, -1)):
        lo, hi = (256 - col(b)) / PX, (256 - col(a)) / PX; e = loft(x - (lo + hi) / 2, z, (hi - lo) / 2 + .004, front, back, 2.2)
        d = e if d is None else smin(d, e, .05)
    hips = smax(loft(x, z, np.maximum((col(4) - col(1)) / 2 / PX, .2), front, back, 2.3), 2.36 - y, .10); d = smin(d, hips, .05)
    d = smax(smax(d, y - 2.99, .02), .245 + .05 * smooth(.05, .3, z) - y, .015)
    side = smooth(.10, .62, np.abs(z - (front + back) / 2) / ((back - front) / 2))   # folds fade round the sides, where the photos end
    d -= folds(p, 'legs', (front + back) / 2, .034) * smooth(2.78, 2.62, y) * (.15 + .85 * side) + .012 * noise(p * A(1, 2.2, 1), 5, 31) * (1 - side) * smooth(2.7, 2.4, y)
    d += .085 * smooth(2.64, 2.78, y)   # tucked under the hoodie
    return smax(d, -stick(q, (.425, .12, .09), (.42, .42, .10), .155), .02)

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
    if kind == 'face':  # the neck stays in his collar, and everything from the jaw up turns with the head
        h = y - J['head'][1]; t = np.maximum(smooth(-.46, -.16, h), smooth(-.14, -.21, z) * smooth(-.40, -.33, h)); W[:, INDEX['head']] = t; W[:, 0] = 1 - t; return W
    if kind == 'foot':
        for k, m in (('R', x > 0), ('L', x <= 0)): W[m, INDEX['foot' + k]] = 1
        return W
    for k, m in (('R', x > 0), ('L', x <= 0)):
        q = p[m] * A(1 if k == 'R' else -1, 1, 1); other = 'L' if k == 'R' else 'R'; share = smooth(-.10, .10, q[:, 0])
        if kind != 'legs':
            arm = PJ['elbowR'] - PJ['shoulderR']; arm = arm / np.linalg.norm(arm); fore = PJ['handR'] - PJ['elbowR']; fore = fore / np.linalg.norm(fore)
            up = smooth(-.16, .22, (q - PJ['shoulderR']) @ A(.75, -.66, 0))      # the shoulder turns with the arm, the ribs stay
            if kind == 'top': up = up * smooth(3.72, 3.98, q[:, 1]) * smooth(.30, .47, q[:, 0])
            low = smooth(-.16, .16, (q - PJ['elbowR']) @ (arm + fore) / 2) * up
            lap = smooth(3.0, 2.68, q[:, 1]) * .42 * (1 - up) * smooth(.08, -.25, q[:, 2])
            W[m, INDEX['thigh' + k]] = lap * share; W[m, INDEX['thigh' + other]] = lap * (1 - share)
            W[m, 0] = 1 - up - lap; W[m, INDEX['upperArm' + k]] = up - low; W[m, INDEX['foreArm' + k]] = low
        else:
            leg = smooth(2.95, 2.45, q[:, 1]); shin = smooth(1.77, 1.33, q[:, 1]) * leg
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
    return [('head', 'skin', split_seam((v, t, n, np.repeat(ao[:, None], 3, 1), ball_uv(v, c0), weights(v, 'face')), 1))], {'skin': img}
def make_hair():  # thick, springy twists melted into one soft mass, longest on top, falling a little over the forehead
    rng = np.random.default_rng(7); pts, rad = [], []; count = 640
    for i in range(count):
        yy = 1 - (i + .5) / count * 1.62; a = i * 2.39996; s_ = np.sqrt(max(0, 1 - yy * yy)); d = A(np.cos(a) * s_, yy, np.sin(a) * s_)
        root = J['head'] + A(0, 3.0, 1.4) * CM + d * A(6.9, 7.8, 9.1) * CM; q = to_head(root[None])
        if hairline(q)[0] < .35: continue
        _, y_, f_ = q[0]; out = d + rng.normal(size=3) * .30; out[1] += .28 * max(0, yy) + (-.25 if yy < 0 else 0); out /= np.linalg.norm(out)
        low = smooth(5.5, -4, y_); length = rng.uniform(.115, .18) * (1 - .35 * low)
        if f_ > 5.5 and y_ < 8: length *= .85; out = out * .8 + A(0, -.15, -.35)
        fall = A(0, -.30 - .35 * low, 0) + d * A(.1, 0, .1); kink = rng.normal(size=3) * .34; fat = rng.uniform(.0195, .0265); ph = rng.uniform(0, 6)
        for t in np.linspace(0, 1, 12): pts.append(root - out * .012 + (out * t + fall * t * t + kink * np.sin(t * 3.1) * .45) * length); rad.append(fat * (1 + .17 * np.sin(t * 17 + ph)) * (1 - .18 * t))
    pts, rad = np.array(pts), np.array(rad); tree = cKDTree(pts)
    def hair(p):
        dist, i = tree.query(p, k=10, workers=1); e = dist - rad[i]; k = .0055; m = e.min(1); return m - k * np.log(np.exp(-(e - m[:, None]) / k).sum(1)) + .0035 * noise(p, 75, 4)
    v, t, n = surface(hair, (-.52, 4.5, -.62), (.52, 5.5, .50), .0085, 36000)
    q = (v - J['head'] - A(0, 3.0, 1.4) * CM) / (A(6.9, 7.8, 9.1) * CM); depth = smooth(1.0, 1.55, np.linalg.norm(q, axis=1)); ao = shade(hair, v, n, .014) * (.30 + .70 * depth)
    return [('hair', 'hair', (v, t, n, A(.0175, .0160, .0158) * ao[:, None] * (1 + .25 * noise(v, 60, 9))[:, None], none(v), weights(v, 'head')))], {}
def make_hands():
    out = []
    for kind, shape, room in (('hand', hand, .42), ('open', open_hand, .47)):
        for k in 'RL':
            f = lambda p: shape(p, k); c = J['hand' + k]; v, t, n = surface(f, c - room, c + room, .009, 2600)
            col = hand_color(v, n, k, kind == 'open') * shade(f, v, n, .015)[:, None]; v, n = carry(v, n, 'hand' + k)
            out.append((kind + k, 'hands', (v, t, n, col, none(v), weights(v, 'hand' + k))))
    return out, {}
def photo_wrap(name, material, v, t, n, ao, kind):
    """Splits a garment down its sides and lays the front and back photos on it."""
    row, height = (200, 440) if kind != 'legs' else (575, 600); back = n[t].mean(1)[:, 2] > 0; out = [[], [], [], [], []]; base = 0
    for b in (False, True):
        used, idx = np.unique(t[back == b], return_inverse=True); x, y = on_sheet(v[used], np.full(len(used), b)); uv = np.stack([(x.clip(2, 398) + 400 * b) / 800, (y - row).clip(2, height - 3) / height], 1)
        for l, a in zip(out, (v[used], idx.reshape(-1, 3) + base, n[used], ao[used], uv)): l.append(a)
        base += len(used)
    v, t, n, ao, uv = map(np.concatenate, out); return (name, material, (v, t, n, np.repeat(ao[:, None], 3, 1), uv, weights(v, kind)))
def print_map(kind, gain, grey):
    img = CLOTH[:440, :800] if kind == 'top' else CLOTH[:, 800:]; img = cv2.resize(img.astype('f4'), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC).clip(0); soft = cv2.GaussianBlur(img, (0, 0), 2)
    img = (img + (img - soft) * .6).clip(0); img = img * (1 - grey) + img.mean(2, keepdims=True) * grey; return (np.clip(srgb(img * gain), 0, 1) * 255).astype('u1')
def make_hoodie():
    v, t, n = surface(hoodie, (-.62, 2.6, -.55), (.62, 4.6, .60), .0115, 17000)
    both = lambda p: np.minimum(hoodie(p, False), sleeves(p)); made = [photo_wrap('hoodie', 'fleece', v, t, n, .4 + .6 * shade(both, v, n, .035), 'top')]
    v, t, n = surface(sleeves, (-.92, 2.5, -.40), (.92, 4.4, .42), .0115, 13000)
    return made + [photo_wrap('sleeves', 'fleece', v, t, n, .4 + .6 * shade(sleeves, v, n, .03), 'sleeve')], {'hoodie': print_map('top', 2.6, .5)}
def make_tee():
    v, t, n = surface(tee, (-.62, 2.6, -.5), (.62, 4.5, .5), .012, 4500)
    return [('tee', 'cotton', (v, t, n, flat(v, (.62, .62, .61)) * shade(lambda p: np.minimum(tee(p), hoodie(p, False)), v, n, .03)[:, None], none(v), weights(v, 'top')))], {}
def make_jeans():
    v, t, n = surface(trousers, (-.75, .15, -.45), (.75, 3.06, .55), .0125, 20000)
    return [photo_wrap('jeans', 'denim', v, t, n, .5 + .5 * shade(trousers, v, n, .035), 'legs')], {'denim': print_map('legs', 2.4, .6)}
def make_shoes():
    out = []; v, t, n = surface(sole, (-.45, -.03, -.72), (.45, .2, .40), .010, 4200)
    out.append(('soles', 'rubber', (v, t, n, sole_color(v, n) * shade(sole, v, n, .012)[:, None], none(v), weights(v, 'foot'))))
    v, t, n = surface(upper, (-.45, .06, -.72), (.45, .56, .36), .0105, 6500); c = A(0, .17, .12)
    uv = ball_uv(shoe_space(v) * A(1, 1, -1), c * A(1, 1, -1))
    left = v[:, 0] < 0; parts_ = []
    f = lambda p: upper(p + A(.235, 0, 0)); img = bake(f, c * A(1, 1, -1), lambda p, n_: upper_color(p + A(.235, 0, 0), n_), 2048, 1024, .75)
    out.append(('uppers', 'leather', split_seam((v, t, n, np.repeat((.5 + .5 * shade(upper, v, n, .015))[:, None], 3, 1), uv, weights(v, 'foot')), 1)))
    v, t, n = surface(laces, (-.40, .12, -.42), (.40, .46, -.04), .0085, 3400)
    out.append(('laces', 'cotton', (v, t, n, flat(v, (.70, .70, .69)) * shade(lambda p: np.minimum(laces(p), upper(p)), v, n, .012)[:, None], none(v), weights(v, 'foot'))))
    moved = []
    for name, m, (v, t, n, c_, uv_, w) in out:
        for k, side in (('R', v[:, 0] > 0), ('L', v[:, 0] <= 0)): v[side], n[side] = carry(v[side], n[side], 'foot' + k)
        moved.append((name, m, (v, t, n, c_, uv_, w)))
    return moved, {'shoe': img}
def rest(x, y, f=hoodie, lift=0):  # the point on the cloth's front at x, y
    p = A([x, y, -.62])
    for _ in range(60): p[:, 2] += f(p)[:1] * .7
    return p[0] - A(0, 0, lift)
def make_trim():
    out = []
    # Drawstrings
    pts = [rest(.205 + .004 * min(i, 3), 4.20 - i * .086, lift=.010) for i in range(7)]
    def strings(p): q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); return np.minimum(path(q, pts, [.0115] * 7, .01), stick(q, pts[-1], pts[-1] - A(0, .06, 0), .0155))
    v, t, n = surface(strings, (-.27, 3.55, -.60), (.27, 4.28, -.1), .0065, 1500); out.append(('strings', 'cord', (v, t, n, flat(v, (.02, .02, .021)), none(v), weights(v, 'top'))))
    # Zip: a tape of teeth, a stop and a pull
    ys = np.linspace(2.735, 4.02, 215); vs, cs, ts, ns = [], [], [], []
    zs = np.array([rest(0, y)[2] for y in ys[::6]]); zs = np.interp(ys, ys[::6], zs)
    for i, y in enumerate(ys):
        for x, lift in ((-.017, .001), (-.006, .009), (.006, .009), (.017, .001)):
            vs.append((x, y, zs[i] - lift)); ns.append((x * 25, 0, -1)); cs.append(A(.50, .50, .52) * (1 if i % 2 else .22))
        if i: o = i * 4; ts += [q for k in range(3) for q in ([o - 4 + k, o - 3 + k, o + k], [o - 3 + k, o + 1 + k, o + k])]
    vs, ts, ns, cs = np.array(vs), np.array(ts), np.array(ns), np.array(cs); ns = ns / np.linalg.norm(ns, axis=1)[:, None]; out.append(('zip', 'metal', (vs, outward(vs, ts, ns), ns, cs, none(vs), weights(vs, 'top'))))
    z = zs[-1]; pull = lambda p: np.minimum(boxy(p, (0, 4.01, z - .014), (.022, .028, .012), .006), smax(boxy(p, (0, 3.935, z - .018), (.014, .05, .005), .004), -boxy(p, (0, 3.915, z - .018), (.006, .018, .02), .003), .002))
    v, t, n = surface(pull, (-.03, 3.87, z - .04), (.03, 4.05, z + .01), .0035, 500); out.append(('pull', 'metal', (v, t, n, flat(v, (.62, .62, .64)), none(v), weights(v, 'top'))))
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
    gx, gy = 14, 9; g = np.array([rest(-.275 + x, 3.90 + y) for y in np.linspace(-.062, .062, gy) for x in np.linspace(.105, -.105, gx)])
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
tex = [image(paint.get('skin', blank)), image(weave('fleece')), image(weave('canvas')), image(paint.get('art', np.zeros((8, 8, 4), 'u1')), True), image(paint.get('denim', blank)), image(paint.get('shoe', blank)), image(paint.get('hoodie', blank))]
def mat(name, rough, metal=0, **k): pbr = {'roughnessFactor': rough, 'metallicFactor': metal, **k.pop('pbr', {})}; return {'name': name, 'pbrMetallicRoughness': pbr, **k}
materials = [mat('skin', .64, pbr={'baseColorTexture': {'index': 0}}), mat('hands', .55), mat('hair', .92),
             mat('fleece', .95, pbr={'baseColorTexture': {'index': 6}}, normalTexture={'index': 1, 'scale': .5, 'extensions': {'KHR_texture_transform': {'scale': [14, 8]}}}), mat('cotton', .9), mat('rubber', .6), mat('cord', .85), mat('metal', .25, .9),
             mat('denim', .9, pbr={'baseColorTexture': {'index': 4}}, normalTexture={'index': 2, 'scale': .4, 'extensions': {'KHR_texture_transform': {'scale': [14, 10]}}}),
             mat('leather', .42, pbr={'baseColorTexture': {'index': 5}}), mat('print', .7, pbr={'baseColorTexture': {'index': 3}}, alphaMode='BLEND')]
where = {m['name']: i for i, m in enumerate(materials)}
nodes, joints = [], []
for name, _, parent in BONES:
    local = WORLD[name] if parent is None else np.linalg.inv(WORLD[parent]) @ WORLD[name]
    joints.append(len(nodes)); nodes.append({'name': name, 'matrix': local.T.ravel().round(6).tolist()})
for i, (name, _, parent) in enumerate(BONES):
    if parent: nodes[INDEX[parent]].setdefault('children', []).append(i)
ibm = access(np.stack([np.linalg.inv(BIND[b[0]]).T for b in BONES]).astype('f4').reshape(-1, 16), 5126, 'MAT4')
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
