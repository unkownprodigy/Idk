"""Builds Rearbound in this project: brings in the shapes, pictures and sounds, makes the materials, and lays out and lights the highway.

From the Rearbound menu, or in the Output Log's Python box:   import rearbound_setup; rearbound_setup.run('sunset')
The other times are 'day', 'rain' and 'night': how it looks in the editor. While playing, the game moves the sun, the haze, the wet and the lamps itself. It can be run again at any time: what has been brought in once is kept, the materials and the level are made afresh.
"""
import json
import math
import os
import random

import unreal

HERE = os.path.dirname(os.path.abspath(__file__))
IMPORT = os.path.normpath(os.path.join(HERE, '..', '..', 'Import'))
ROOT = '/Rearbound'
MAP = ROOT + '/Maps/Highway'
# height, bearing: where the sun or the moon stands. fog: how thick. cloud: whether there are any. wet: puddles. dark: how much the lamps matter.
TIMES = {
    'sunset': dict(height=9, bearing=17, sun=9.0, warm=(1.0, 0.72, 0.48), fog=0.012, haze=(0.9, 0.5, 0.3), wet=0.0, dark=0.45, lamps=700, bias=0.35, sat=1.08),
    'day': dict(height=48, bearing=54, sun=10.0, warm=(1.0, 0.97, 0.92), fog=0.004, haze=(0.55, 0.7, 0.9), wet=0.0, dark=0.0, lamps=0, bias=0.2, sat=1.03),
    'rain': dict(height=13, bearing=14, sun=5.0, warm=(1.0, 0.78, 0.58), fog=0.03, haze=(0.6, 0.5, 0.45), wet=1.0, dark=0.6, lamps=1100, bias=0.0, sat=1.0),
    'night': dict(height=20, bearing=0, sun=0.35, warm=(0.72, 0.82, 1.0), fog=0.02, haze=(0.10, 0.13, 0.2), wet=0.7, dark=1.0, lamps=1700, bias=-1.2, sat=0.92),
}
UNIT = 100 / 3.0  # the game's unit in centimetres
HALF, RADIUS = 1500.0, 300.0
ARC = math.pi * RADIUS
TOTAL = 4 * HALF + 2 * ARC
TUNNEL = (3320, 3800)

warnings = []
edit = unreal.MaterialEditingLibrary
assets = unreal.EditorAssetLibrary


def warn(text):
    warnings.append(text)
    unreal.log_warning('Rearbound: ' + text)


def put(thing, **values):
    """Sets properties; one that this version of Unreal calls something else is a warning and not the end."""
    for name, value in values.items():
        try:
            thing.set_editor_property(name, value)
        except Exception as error:
            warn('%s has no %s (%s)' % (type(thing).__name__, name, str(error)[:120]))


# ---------------------------------------------------------------- bringing things in
def bring(file, folder):
    task = unreal.AssetImportTask()
    put(task, filename=os.path.join(IMPORT, file), destination_path=folder, automated=True, save=True, replace_existing=True)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return inside(folder)


def inside(folder):
    if not assets.does_directory_exist(folder):
        return []
    return [a for a in (assets.load_asset(p) for p in assets.list_assets(folder, recursive=True)) if a]


def once(file, folder, kind):
    """What is in the folder already, or else what the file brings."""
    have = [a for a in inside(folder) if isinstance(a, kind)]
    return have or [a for a in bring(file, folder) if isinstance(a, kind)]


def textures(names):
    out = {}
    for name in sorted(names):
        clean = name.rsplit('.', 1)[0].replace('-', '_')
        found = once('Textures/' + name, ROOT + '/Textures/' + clean, unreal.Texture2D)
        if not found:
            warn('no picture ' + name)
            continue
        out[name] = found[0]
        if clean.endswith('_n'):
            put(found[0], srgb=False, compression_settings=unreal.TextureCompressionSettings.TC_NORMALMAP, flip_green_channel=True)
        elif clean.startswith('panes'):
            put(found[0], srgb=False, compression_settings=unreal.TextureCompressionSettings.TC_MASKS)
        assets.save_loaded_asset(found[0])
    return out


def sounds():
    out = {}
    for file in sorted(os.listdir(os.path.join(IMPORT, 'Sounds'))):
        name = file.rsplit('.', 1)[0]
        found = once('Sounds/' + file, ROOT + '/Sounds/' + name.replace('-', '_'), unreal.SoundWave)
        if not found:
            warn('no sound ' + name)
            continue
        put(found[0], looping='_' not in name)
        assets.save_loaded_asset(found[0])
        out[name] = found[0]
    return out


def meshes(manifest):
    """{ the name it has in the manifest: the static mesh }"""
    out, wanted = {}, manifest['meshes']
    for file in sorted({m['file'] for m in wanted.values()}):
        found = {a.get_name(): a for a in once(file + '.glb', ROOT + '/Meshes/' + file, unreal.StaticMesh)}
        for name in (n for n, m in wanted.items() if m['file'] == file):
            hit = found.get(name) or next((a for n, a in found.items() if n.lower() == name.lower()), None) or next((a for n, a in found.items() if n.startswith(name) or n.endswith(name)), None)
            if hit:
                out[name] = hit
            else:
                warn('%s.glb brought no mesh called %s' % (file, name))
    return out


def same_way_up(mesh, told):
    """The game's code counts on the importer putting x, y, z at X, Z, Y in centimetres. Stops with the numbers if it did not."""
    box = mesh.get_bounding_box()
    got = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]
    lo, hi = told['min'], told['max']
    want = [v * 100 for v in (lo[0], lo[2], lo[1], hi[0], hi[2], hi[1])]
    if max(abs(a - b) for a, b in zip(got, want)) > 3:
        raise RuntimeError('Rearbound: the importer turned or scaled the shapes another way. Bounds %s, expected %s. Send me these two lists and I can correct it.' % ([round(v, 1) for v in got], [round(v, 1) for v in want]))


# ---------------------------------------------------------------- materials
PLACE = '''
float2 q = P.xy * 0.03; float cz = clamp(q.y, -1500.0, 1500.0); float2 o = float2(q.x, q.y - cz); float off = length(o) - 300.0;
float along = q.y < -1500.0 ? 3000.0 + atan2(-1500.0 - q.y, q.x) * 300.0 : q.y > 1500.0 ? 6942.478 + atan2(q.y - 1500.0, -q.x) * 300.0 : q.x > 0.0 ? 1500.0 - q.y : 5442.478 + q.y;
'''  # where a point is on the highway: `off` units out from its middle, `along` units round it. The same sums as rb::placeAt.
NOISE = '''
#define RB_HASH(p) frac(sin(dot(p, float2(12.9898, 78.233))) * 43758.5453)
#define RB_EASE(f) ((f) * (f) * (3.0 - 2.0 * (f)))
#define RB_VALUE(p) lerp(lerp(RB_HASH(floor(p)), RB_HASH(floor(p) + float2(1, 0)), RB_EASE(frac((p).x))), lerp(RB_HASH(floor(p) + float2(0, 1)), RB_HASH(floor(p) + float2(1, 1)), RB_EASE(frac((p).x))), RB_EASE(frac((p).y)))
#define RB_CLOUD(p) (RB_VALUE((p)) * 0.55 + RB_VALUE((p) * 2.1 + 7.3) * 0.28 + RB_VALUE((p) * 4.3 + 1.9) * 0.17)
#define RB_BAND(x, at, wide, soft) (1.0 - smoothstep((wide) - (soft), (wide) + (soft), abs((x) - (at))))
'''
PUDDLE = 'float stand = Wet * smoothstep(0.52, 0.66, RB_CLOUD(P.xy * 0.0021));'
ROAD = NOISE + PLACE + '''
float soft = max(Depth * 0.00004, 0.02), aw = clamp(soft * max(1.0, Depth / 150.0), 0.05, 4.0); // how wide a dot on the screen is out there
float grain = Near.r * 3.2, patchy = smoothstep(0.12, 0.36, Broad.r);
float3 c = Near * (0.56 + 0.42 * patchy);
float lane = abs(abs(off) - 14.0) - 7.0;
c *= 1.0 - 0.24 * RB_BAND(abs(lane), 2.6, 0.9, 0.8);                 // wheel tracks, polished dark
c *= 1.0 - 0.16 * RB_BAND(lane, 0.0, 0.7, 0.7);                      // oil down the middle
c *= 1.0 - 0.35 * smoothstep(27.5, 33.0, abs(off));                 // dirt towards the edge
c *= 1.0 - 0.4 * RB_BAND(fmod(off + 70.4, 14.0), 7.0, 0.05, soft);   // the seams between two passes of the paver
float snake = RB_CLOUD(float2(off * 0.35, along * 0.05) + 3.0); c *= 1.0 - 0.3 * smoothstep(0.5, 0.62, RB_CLOUD(float2(off, along) * 0.03)) * (1.0 - smoothstep(0.0, 0.008 + soft * 0.2, abs(snake - 0.52))); // tar in the cracks
float step_ = fmod(along, 36.0), dash = smoothstep(12.0 - aw, 12.0 + aw, step_) * (1.0 - smoothstep(24.0 - aw, 24.0 + aw, step_));
float white = RB_BAND(abs(off), 26.1, 0.24, soft) + RB_BAND(abs(off), 14.0, 0.22, soft) * dash, yellow = RB_BAND(abs(off), 0.55, 0.2, soft);
if (q.y < -399.0 && q.y > -1440.0) { // crossings, where the city's streets come out to it
  float m = q.y + 533.5; m -= 193.0 * floor(m / 193.0); float z = abs(m - 96.5), open_ = smoothstep(28.0, 29.0, z);
  yellow *= open_; white = white * open_ + step(abs(off), 27.0) * (RB_BAND(z, 22.5, 3.6, aw) * RB_BAND(frac((off + 1.5) / 3.0) * 3.0, 1.5, 0.72, soft) + RB_BAND(z, 28.6, 0.6, aw) * 0.9);
}
float paint = saturate(white + yellow) * (smoothstep(0.16, 0.3, Near.r + Broad.r * 0.5) * 0.6 + 0.34);
c = lerp(c, (yellow > white ? float3(0.6, 0.33, 0.05) : float3(0.62, 0.6, 0.55)) * (0.75 + grain * 0.08), paint);
''' + PUDDLE
WETTING = 'c *= lerp(1.0, lerp(0.6, 0.35, stand), Wet);'
GROUND = NOISE + PLACE + '''
float big = RB_CLOUD(P.xy * 0.00022) + RB_CLOUD(P.yx * 0.0007) - 1.0;
float3 g = Near * lerp(float3(0.62, 0.62, 0.42), float3(0.34, 0.5, 0.24), smoothstep(-0.18, 0.12, big));
float edge = smoothstep(39.0, 33.5, abs(off)); g = lerp(g, Near * float3(0.4, 0.35, 0.29), edge);
float worn = smoothstep(0.25, 0.75, Dirt + (Near.g - 0.35) * 0.9) * step(0.02, Dirt); g = lerp(g, (Near * 0.45 + float3(0.13, 0.1, 0.07)) * float3(1.0, 0.8, 0.6), worn);
float3 c = g * (0.62 + 0.7 * RB_CLOUD(P.xy * 0.004)) * lerp(0.8, 1.15, Broad.g * 2.0);
''' + PUDDLE.replace('0.0021', '0.0012')
SEA = '''
float2 p = P.xy * 0.01; float t = T; float2 n = 0;
float2 way[6] = { float2(1, 0.2), float2(0.8, 0.6), float2(0.95, -0.35), float2(-0.3, 0.95), float2(0.5, -0.85), float2(0.7, 0.72) };
for (int i = 0; i < 6; i++) { float k = 0.35 * pow(1.75, float(i)), a = 0.16 / pow(1.45, float(i)), s = sqrt(9.8 * k); n += normalize(way[i]) * a * cos(dot(normalize(way[i]), p) * k - t * s); }
n *= 1.0 / (1.0 + Far * 0.00012); return normalize(float3(-n, 1.0));
'''
# Behind each window is a room: follow the eye to the wall, floor or ceiling it meets.
FRONT = '''
float3 n = normalize(Nor), across = float3(n.y, -n.x, 0.0), ray = -Cam;
float2 cell = float2(UV.x * Size.x, -UV.y * Size.y), pane = floor(cell), in_ = frac(cell); float wall = floor(dot(P.xy, n.xy) * 0.01 + 0.0777); // the odd bit keeps a wall that stands on a whole metre from flickering
float3 dice = frac(sin(float3(dot(pane + wall, float2(12.9898, 78.233)), dot(pane - wall, float2(39.346, 11.135)), dot(pane, float2(73.156, 52.235)) + wall)) * 43758.5453);
float near_ = 1.0 - smoothstep(0.06, 0.3, Depth * 0.000012 / (min(Size.z, Size.w) * max(abs(dot(Cam, n)), 0.08)));
float3 d = float3(dot(ray, across) / Size.z, ray.z / Size.w, max(-dot(ray, n), 0.04) / 4.6), p = float3(in_, 0.0), t = (step(0.0, d) - p) / (d + 1e-5);
float far_ = min(t.x, min(t.y, t.z)); float3 h = p + d * far_;
float3 paint = lerp(float3(0.62, 0.55, 0.46), float3(0.42, 0.5, 0.54), dice.y) * (0.7 + 0.5 * dice.x), room = paint;
if (far_ == t.y) room = d.y > 0.0 ? (float3)(0.7 + 5.0 * step(length((h.xz - float2(0.5, 0.45)) * float2(1.0, 1.3)), 0.13)) : float3(0.24, 0.17, 0.12);
else if (far_ == t.z) { room *= 1.0 - 0.55 * step(abs(h.x - 0.3 - 0.4 * dice.z), 0.13) * step(h.y, 0.62); room = lerp(room, float3(0.75, 0.6, 0.4) * (dice.zxy * 0.7 + 0.3), step(abs(h.x - 0.72 + 0.4 * dice.x), 0.1) * step(abs(h.y - 0.6), 0.12)); }
room *= 0.35 + 0.65 * exp(-h.z * 1.1);
float blind = step(dice.x, 0.42) * step(1.0 - dice.z * 0.75, p.y); room = lerp(room, float3(0.7, 0.66, 0.58) * (0.55 + 0.45 * step(0.35, frac(p.y * 26.0))), blind * (0.5 + 0.5 * step(0.5, dice.y)));
float curtain = step(0.7, dice.y) * (smoothstep(0.26, 0.2, p.x) + smoothstep(0.74, 0.8, p.x)); room = lerp(room, lerp(float3(0.6, 0.52, 0.44), float3(0.5, 0.2, 0.16), step(0.93, dice.y)), saturate(curtain));
float on = step(dice.z, 0.12 + 0.36 * Dark) * (0.35 + 0.65 * dice.x); float3 glow = lerp(float3(1.0, 0.55, 0.24), float3(1.0, 0.8, 0.55), dice.y);
return Pane * glow * on * lerp(0.5, 1.0, near_) * lerp((float3)(0.45), room * 1.6, near_) * Dark * Rooms + Pane * near_ * room * 0.04 * (1.0 - Dark);
'''


class Maker:
    """One material and its nodes."""

    def __init__(self, name, two=False, cut=0):
        path = ROOT + '/Materials/' + name
        if assets.does_asset_exist(path):
            self.m = assets.load_asset(path)
            edit.delete_all_material_expressions(self.m)
        else:
            self.m = unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, ROOT + '/Materials', unreal.Material, unreal.MaterialFactoryNew())
        self.y = -600
        if two or cut:
            put(self.m, two_sided=True)
        if cut:
            put(self.m, blend_mode=unreal.BlendMode.BLEND_MASKED, opacity_mask_clip_value=cut)

    def node(self, kind, **values):
        self.y += 90
        n = edit.create_material_expression(self.m, kind, -900 + self.y % 500, self.y)
        put(n, **values)
        return n

    def scalar(self, name, value):
        return self.node(unreal.MaterialExpressionScalarParameter, parameter_name=name, default_value=value)

    def weather(self, name, time):
        """'Wet', 'Dark' or 'Rain', nought to one."""
        if not weather:
            return self.scalar(name, TIMES[time].get(name.lower(), 0.0))
        return self.node(unreal.MaterialExpressionCollectionParameter, collection=weather, parameter_name=name)

    def colour(self, name, rgb):
        return self.node(unreal.MaterialExpressionVectorParameter, parameter_name=name, default_value=unreal.LinearColor(rgb[0], rgb[1], rgb[2], rgb[3] if len(rgb) > 3 else 1))

    def join(self, a, b, pin='', out=''):
        if not edit.connect_material_expressions(a, out, b, pin):
            warn('%s: could not join %s to %s' % (self.m.get_name(), type(a).__name__, pin or type(b).__name__))

    def give(self, a, prop, out=''):
        if not edit.connect_material_property(a, out, getattr(unreal.MaterialProperty, prop)):
            warn('%s: could not join %s' % (self.m.get_name(), prop))

    def code(self, text, inputs, size=3):
        """A piece of HLSL. inputs: { name: node or (node, its pin) }"""
        kind = {1: 'CMOT_FLOAT1', 2: 'CMOT_FLOAT2', 3: 'CMOT_FLOAT3', 4: 'CMOT_FLOAT4'}[size]
        pins = []
        for name in inputs:
            pin = unreal.CustomInput()
            pin.set_editor_property('input_name', name)
            pins.append(pin)
        n = self.node(unreal.MaterialExpressionCustom, code=text, output_type=getattr(unreal.CustomMaterialOutputType, kind), inputs=pins)
        for name, source in inputs.items():
            source, out = source if isinstance(source, tuple) else (source, '')
            self.join(source, n, name, out)
        return n

    def place(self):
        """Where the point is, in centimetres, as plain floats."""
        where = self.node(unreal.MaterialExpressionWorldPosition)
        if not hasattr(unreal, 'MaterialExpressionTruncateLWC'):
            return where
        plain = self.node(unreal.MaterialExpressionTruncateLWC)
        self.join(where, plain)
        return plain

    def picture(self, texture, uv=None, normal=False, mask=False):
        kind = unreal.MaterialSamplerType
        n = self.node(unreal.MaterialExpressionTextureSample, texture=texture, sampler_type=kind.SAMPLERTYPE_NORMAL if normal else kind.SAMPLERTYPE_MASKS if mask else kind.SAMPLERTYPE_COLOR)
        if uv:
            self.join(uv, n, 'UVs')
        return n

    def done(self, **use):
        put(self.m, used_with_nanite=True, **use)
        edit.recompile_material(self.m)
        assets.save_loaded_asset(self.m)
        return self.m


weather = None  # the parameter collection, once it is there


def make_weather(time):
    """One small asset that every material reads and the game writes to while playing. It is kept once made: the materials know its numbers by their ids."""
    global weather
    path = ROOT + '/Materials/Weather'
    weather = assets.load_asset(path) if assets.does_asset_exist(path) else None
    if weather:
        return weather
    try:
        fresh = unreal.AssetToolsHelpers.get_asset_tools().create_asset('Weather', ROOT + '/Materials', unreal.MaterialParameterCollection, unreal.MaterialParameterCollectionFactoryNew())
        numbers = []
        for name, value in (('Wet', TIMES[time]['wet']), ('Dark', TIMES[time]['dark']), ('Rain', 0.0)):
            number = unreal.CollectionScalarParameter()
            number.set_editor_property('parameter_name', name)
            number.set_editor_property('default_value', value)
            numbers.append(number)
        fresh.set_editor_property('scalar_parameters', numbers)
        assets.save_loaded_asset(fresh)
        weather = fresh
    except Exception as error:
        warn('no weather in the materials: they keep the look of "%s" (%s)' % (time, str(error)[:120]))
    return weather


def linear(hex_):
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in (int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)))


def laid(k, metres, sides=False):
    """Texture coordinates laid on from the world, so many metres to a tile. sides: from three sides, for boulders and kerbs."""
    if not sides:
        return k.code('return P.xy / (100.0 * Tile);', {'P': k.place(), 'Tile': k.scalar('Tile', metres)}, 2)
    return k.code('float3 n = abs(Nor); return (n.z > 0.5 ? P.xy : n.x > n.y ? P.yz : P.xz) / (100.0 * Tile);', {'P': k.place(), 'Nor': k.node(unreal.MaterialExpressionVertexNormalWS), 'Tile': k.scalar('Tile', metres)}, 2)


RINGS = '''
float2 g = P.xy * 0.028, r = 0;
for (int i = 0; i < 2; i++) {
  float2 at = g * (1.0 + i * 0.63) + i * 17.3, cell = floor(at), dice = frac(sin(float2(dot(cell, float2(12.9898, 78.233)), dot(cell, float2(39.346, 11.135)))) * 43758.5453), to = frac(at) - 0.3 - 0.4 * dice;
  float t = frac(T * 1.3 + dice.x * 7.0 + dice.y), far_ = length(to), x = far_ - t * 0.42; r += to / max(far_, 0.02) * sin(x * 55.0) * exp(-abs(x) * 26.0) * (1.0 - t);
}
return r * Rain * Smooth * 0.55 / (1.0 + Depth * 0.0012);
'''


def flat_normal(k, texture, uv, strength, rain):
    """A normal map for something level, turned into the world's directions by hand, so that the mesh's own coordinates do not matter."""
    put(k.m, tangent_space_normal=False)
    return k.code('return normalize(Nor + float3(Tex.xy * Much * (1.0 - Smooth) + Rings, 0.0));', {'Rings': k.code(RINGS, rain, 2), 'Nor': k.node(unreal.MaterialExpressionVertexNormalWS), 'Tex': k.picture(texture, uv, normal=True), 'Much': k.scalar('Bumps', strength), 'Smooth': k.wet}, 3)


WIND = '''
float high = saturate(P.z * 0.0011), gust = 0.6 + 0.4 * sin(T * 0.37 + P.x * 0.0004) + Rain * 0.9;
return float3(sin(T * 1.3 + P.x * 0.002 + P.y * 0.003), cos(T * 1.1 + P.y * 0.0025), sin(T * 3.7 + P.x * 0.02 + P.y * 0.017) * 0.6) * gust * (2.0 + 16.0 * high * high);
'''


def effects(time):
    """What sparks, smoke, rain, tyre marks, coins and the lights to ride through are made of. The game gives each spark and puff its own colour."""
    out, unlit = {}, unreal.MaterialShadingModel.MSM_UNLIT

    def maker(name, blend, **more):
        k = Maker(name, two=True)
        put(k.m, blend_mode=getattr(unreal.BlendMode, blend), **more)
        return k

    def own(k, count):  # each one's own numbers, carried from its corners to its dots
        nodes = [k.node(unreal.MaterialExpressionPerInstanceCustomData, data_index=i, const_default_value=1.0) for i in range(count)]
        carry = k.node(unreal.MaterialExpressionVertexInterpolator)
        k.join(k.code('return float4(A, B, C1, D);', dict(zip(('A', 'B', 'C1', 'D'), nodes)), 4) if count == 4 else nodes[0], carry)
        return carry
    many = dict(used_with_instanced_static_meshes=True)

    k = maker('fx_streak', 'BLEND_ADDITIVE', shading_model=unlit)
    k.give(k.code('return Own.rgb * Own.a * Glow;', {'Own': own(k, 4), 'Glow': k.scalar('Glow', 45.0)}), 'MP_EMISSIVE_COLOR')
    out['fx_streak'] = k.done(**many)

    k = maker('fx_puff', 'BLEND_TRANSLUCENT', translucency_lighting_mode=unreal.TranslucencyLightingMode.TLM_VOLUMETRIC_NON_DIRECTIONAL)
    mine = own(k, 4)
    k.give(k.code('return Own.rgb;', {'Own': mine}), 'MP_BASE_COLOR')
    fade = k.node(unreal.MaterialExpressionDepthFade, fade_distance_default=45.0)
    k.join(k.code(NOISE + 'float2 p = UV - 0.5; float torn = RB_CLOUD(UV * 4.0 + P.xy * 0.004); return saturate(Own.a * smoothstep(0.5, 0.1, length(p) + (torn - 0.5) * 0.35) * (0.55 + 0.7 * torn));', {'UV': k.node(unreal.MaterialExpressionTextureCoordinate), 'P': k.place(), 'Own': mine}, 1), fade, 'Opacity')
    k.give(fade, 'MP_OPACITY')
    out['fx_puff'] = k.done(**many)

    k = maker('fx_rain', 'BLEND_TRANSLUCENT', translucency_lighting_mode=unreal.TranslucencyLightingMode.TLM_VOLUMETRIC_NON_DIRECTIONAL)
    k.give(k.colour('Color', (0.75, 0.8, 0.86)), 'MP_BASE_COLOR')
    k.give(k.scalar('Opacity', 0.22), 'MP_OPACITY')
    out['fx_rain'] = k.done(**many)

    k = maker('fx_mark', 'BLEND_TRANSLUCENT', translucency_lighting_mode=unreal.TranslucencyLightingMode.TLM_SURFACE)
    k.give(k.colour('Color', (0.006, 0.006, 0.007)), 'MP_BASE_COLOR')
    k.give(k.scalar('Roughness', 0.6), 'MP_ROUGHNESS')
    k.give(k.code('return saturate(Own * smoothstep(0.5, 0.36, abs(UV.x - 0.5)) * (0.75 + 0.25 * step(0.35, frac(UV.y * 9.0))));', {'Own': own(k, 1), 'UV': k.node(unreal.MaterialExpressionTextureCoordinate)}, 1), 'MP_OPACITY')
    out['fx_mark'] = k.done(**many)

    k = Maker('fx_coin')
    gold = k.colour('Color', (1.0, 0.62, 0.16))
    k.give(gold, 'MP_BASE_COLOR')
    k.give(k.scalar('Metallic', 1.0), 'MP_METALLIC')
    k.give(k.scalar('Roughness', 0.22), 'MP_ROUGHNESS')
    k.give(k.code('return C * (0.25 + 0.9 * Dark);', {'C': gold, 'Dark': k.weather('Dark', time)}), 'MP_EMISSIVE_COLOR')
    out['fx_coin'] = k.done(**many)

    k = Maker('fx_none', cut=0.5)  # not there
    k.give(k.scalar('Seen', 0.0), 'MP_OPACITY_MASK')
    out['fx_none'] = k.done(used_with_skeletal_mesh=True)

    k = maker('fx_beam', 'BLEND_ADDITIVE', shading_model=unlit)
    k.give(k.code('float up = saturate(P.z * 0.001); return C * Glow * (pow(1.0 - up, 3.0) + 2.5 * exp(-up * 40.0)) * (0.8 + 0.2 * sin(P.z * 0.03 - T * 6.0));', {'C': k.colour('Light', (0.3, 0.75, 1.0)), 'Glow': k.scalar('Glow', 2.2), 'P': k.place(), 'T': k.node(unreal.MaterialExpressionTime)}), 'MP_EMISSIVE_COLOR')
    out['fx_beam'] = k.done()
    return out


TONED = '''
float3 c = Tex * Tint; float2 q = UV * float2(1536.0, 1024.0); q.x = abs(q.x - 768.0);
float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, 1e-4);
float face = smoothstep(200.0, 185.0, q.x) * smoothstep(370.0, 385.0, q.y);
float eye = (1.0 - smoothstep(0.3, 0.5, sat)) * smoothstep(0.05, 0.1, hi) * step(q.y, 690.0);
float eyes = smoothstep(1.0, 0.75, length((q - float2(84.0, 472.0)) / float2(46.0, 26.0))) * smoothstep(0.1, 0.03, hi);
float crown = max(step(q.y, 315.0), step(312.0, q.x) * step(q.y, 400.0));
float temple = smoothstep(236.0, 262.0, q.x - 10.0 * sin(q.y * 0.05)) * smoothstep(432.0, 398.0, q.y) * step(q.x, 330.0);
float hair = max((1.0 - face) * smoothstep(0.62, 0.4, sat) * smoothstep(0.09, 0.03, hi) * step(q.y, 735.0), crown * smoothstep(0.17, 0.06, hi)); hair = max(max(hair, temple), step(312.0, q.x) * step(q.y, 740.0) * smoothstep(0.055, 0.02, hi));
float3 fresh = Tone * pow(max(c, (float3)(1e-4)) / float3(0.2, 0.08, 0.038), (float3)(Soft));
float jaw = smoothstep(0.0, 60.0, q.y - 560.0 + max(0.0, q.x - 150.0) * 0.55 - 40.0 * smoothstep(110.0, 60.0, q.x)) * smoothstep(335.0, 290.0, q.x) * smoothstep(830.0, 770.0, q.y + q.x * 0.12);
float lips = smoothstep(0.95, 1.25, length((q - float2(0.0, 640.0)) / float2(66.0, 33.0))), chin = smoothstep(105.0, 75.0, q.x) * smoothstep(585.0, 600.0, q.y);
float grow = lips * jaw * (Beard > 1.5 ? 1.0 : chin) * step(0.5, Beard), grit = frac(sin(dot(floor(q * 0.9), float2(12.99, 78.23))) * 43758.5);
fresh = lerp(fresh, Grown * (0.8 + grit * 0.9) + fresh * 0.06, grow * (0.8 + 0.2 * grit));
return lerp(lerp(fresh, Scalp, hair), c, max(eye, eyes));
'''  # his face, with another skin, hairline and beard: eyes and lips stay. The picture is 1536 by 1024.


def make(name, spec, tex, time):
    kind = spec['kind']
    k = Maker(name, spec.get('two'), spec.get('cut'))
    base, picture = linear(spec['color']), tex.get(spec.get('map'))
    if kind in ('road', 'grass'):
        text = ROAD if kind == 'road' else GROUND
        fine, broad = laid(k, 3.7 if kind == 'road' else 5.7), laid(k, 75 if kind == 'road' else 44)
        pins = {'P': k.place(), 'Near': k.picture(picture, fine), 'Broad': k.picture(picture, broad), 'Wet': k.weather('Wet', time), 'Depth': k.node(unreal.MaterialExpressionPixelDepth)}
        if kind == 'grass':
            pins['Dirt'] = (k.node(unreal.MaterialExpressionVertexColor), 'R')
        k.give(k.code(text + WETTING + ' return c;', pins), 'MP_BASE_COLOR')
        smooth = 'lerp(0.86 - 0.16 * (1.0 - smoothstep(0.02, 0.12, c.r)), 0.6, paint)' if kind == 'road' else '0.96'
        k.give(k.code(text + ' return lerp(%s, lerp(0.34, 0.035, stand), Wet);' % smooth, pins, 1), 'MP_ROUGHNESS')
        k.wet = k.code(NOISE + PUDDLE.replace('0.0021', '0.0021' if kind == 'road' else '0.0012') + ' return saturate(Wet * 0.55 + stand);', {'P': pins['P'], 'Wet': pins['Wet']}, 1)
        if tex.get(spec.get('normal')):
            k.give(flat_normal(k, tex[spec['normal']], fine, 1.1 if kind == 'road' else 1.6, {'P': pins['P'], 'T': k.node(unreal.MaterialExpressionTime), 'Rain': k.weather('Rain', time), 'Smooth': k.wet, 'Depth': pins['Depth']}), 'MP_NORMAL')
        return k.done()
    if kind == 'water':
        far = k.node(unreal.MaterialExpressionPixelDepth)
        put(k.m, tangent_space_normal=False)
        k.give(k.colour('Color', (0.006, 0.035, 0.045)), 'MP_BASE_COLOR')
        k.give(k.scalar('Roughness', 0.07), 'MP_ROUGHNESS')
        k.give(k.code(SEA, {'P': k.place(), 'T': k.node(unreal.MaterialExpressionTime), 'Far': far}), 'MP_NORMAL')
        return k.done()
    if kind == 'facade':
        cols, rows = spec['cells']
        look = int(name.rsplit('_', 1)[1])
        size = k.colour('Cells', (cols, rows, [3.5, 3.5, 2.2, 2, 3, 3, 3.5, 3.5][look], [3.5, 3.5, 3.5, 3.5, 3, 3, 3.5, 3.5][look]))
        size4 = k.code('return float4(A, B);', {'A': size, 'B': (size, 'A')}, 4)
        uv, pane = k.node(unreal.MaterialExpressionTextureCoordinate), k.picture(tex[spec['mask']], mask=True)
        glass = (pane, 'R')
        tint = k.node(unreal.MaterialExpressionVertexColor)
        k.give(k.code('float3 w = Tex * pow(max(Tint, 0.0001), Gamma) * lerp(1.0, 0.72, Wet); return lerp(w, w * 0.08, Pane);', {'Tex': k.picture(picture), 'Tint': tint, 'Gamma': k.scalar('VertexGamma', 2.2), 'Pane': glass, 'Wet': k.weather('Wet', time)}), 'MP_BASE_COLOR')
        k.give(k.code('return lerp(0.88, 0.05, Pane);', {'Pane': glass}, 1), 'MP_ROUGHNESS')
        k.give(k.code('return Pane * 0.35;', {'Pane': glass}, 1), 'MP_METALLIC')
        k.give(k.code(FRONT, {'UV': uv, 'P': k.place(), 'Nor': k.node(unreal.MaterialExpressionVertexNormalWS), 'Cam': k.node(unreal.MaterialExpressionCameraVectorWS), 'Size': size4, 'Pane': glass, 'Dark': k.weather('Dark', time), 'Rooms': k.scalar('Rooms', 3.0), 'Depth': k.node(unreal.MaterialExpressionPixelDepth)}), 'MP_EMISSIVE_COLOR')
        return k.done()

    # Everything else: a colour, times the colours painted on its corners, times a picture.
    pins, text = {'Color': k.colour('Color', base)}, 'float3 c = Color;'
    if spec.get('vc'):
        pins.update(Tint=k.node(unreal.MaterialExpressionVertexColor), Gamma=k.scalar('VertexGamma', 2.2))
        text += ' c *= pow(max(Tint, 0.0001), Gamma);'
    sample, uv = None, None
    if picture:
        if spec.get('world'):
            uv = laid(k, spec['world'], sides=True)
        elif kind == 'rider' and spec.get('tile', [1, 1]) != [1, 1]:
            uv = k.node(unreal.MaterialExpressionTextureCoordinate, u_tiling=spec['tile'][0], v_tiling=spec['tile'][1])
        sample = k.picture(picture, uv)
        pins['Tex'] = sample
        text += ' c *= Tex;'
    outside = kind == 'plain' and '_bike_' not in name and not spec.get('cut') and not spec.get('bike')
    if outside:
        pins['Wet'] = k.weather('Wet', time)
        text += ' c *= lerp(1.0, 0.68, Wet);'
    plain = {'RB_rider_hoodie': 0.0115, 'RB_rider_sleeves': 0.0115, 'RB_rider_jeans': 0.0145, 'RB_rider_uppers': 0.35, 'RB_rider_handR': 0.095, 'RB_rider_handL': 0.095}.get(name)
    if 'RB_rider_hand' in name:
        pins.update(Tone=k.colour('Tone', (0.2, 0.08, 0.038)), Soft=k.scalar('Soft', 1.0))
        text += ' c = Tone * pow(max(c, (float3)(1e-4)) / float3(0.2, 0.08, 0.038), (float3)(Soft));'
    if plain:  # dyed, a > 0: its folds stay, its own colour goes. The number is how bright its picture is
        dye = k.colour('Dye', (1, 1, 1, 0))
        pins.update(Dye=dye, Much=(dye, 'A'))
        text += ' c = lerp(c, Dye * clamp(dot(%s, float3(0.3, 0.6, 0.1)) / %s, 0.15, 1.7), Much);' % ('Color * Tint%s' % (' * Tex' if picture else ''), plain)
    text += ' return c;'
    if name == 'RB_rider_head':
        text = TONED
        pins = {'Tex': sample, 'Tint': pins['Tint'], 'UV': k.node(unreal.MaterialExpressionTextureCoordinate), 'Tone': k.colour('Tone', (0.2, 0.08, 0.038)), 'Grown': k.colour('Grown', (0.0086, 0.0091, 0.0103)), 'Scalp': k.colour('Scalp', (0.0086, 0.0091, 0.0103)), 'Soft': k.scalar('Soft', 1.0), 'Beard': k.scalar('Beard', 0.0)}
    colour = k.code(text, pins)
    k.give(colour, 'MP_BASE_COLOR')
    if sample and spec.get('cut'):
        k.give(sample, 'MP_OPACITY_MASK', 'A')
        put(k.m, shading_model=unreal.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
        k.give(k.code('return C * float3(0.75, 0.8, 0.4);', {'C': colour}), 'MP_SUBSURFACE_COLOR')
        k.give(k.code(WIND, {'P': k.place(), 'T': k.node(unreal.MaterialExpressionTime), 'Rain': k.weather('Rain', time)}), 'MP_WORLD_POSITION_OFFSET')
    if name == 'RB_rider_print':  # letters on his chest, not a white patch
        put(k.m, blend_mode=unreal.BlendMode.BLEND_MASKED, opacity_mask_clip_value=0.4)
        k.give(sample, 'MP_OPACITY_MASK', 'A')
    rough = spec.get('rough', 0.8)
    dry = k.scalar('Roughness', rough)
    k.give(k.code('return Dry * lerp(1.0, 0.55, Wet);', {'Dry': dry, 'Wet': pins['Wet']}, 1) if outside and rough > 0.4 else dry, 'MP_ROUGHNESS')
    k.give(k.scalar('Metallic', min(1, spec.get('metal', 0))), 'MP_METALLIC')
    if kind in ('glow', 'lamp'):
        # Lamps the game switches are what `Glow` says; the rest come up as it gets dark.
        always, night = {5: (0.7, 0), 6: (0.9, 0), 1: (1, 0), 4: (1, 11), 7: (0, 0), 8: (0, 0), 2: (0, 0), 3: (0, 0)}.get(spec.get('lamp', 0), (1.2, 6))
        lit = {1: (1, 0.012, 0.012), 5: (1, 0.012, 0.012), 7: (1, 0.01, 0.01), 8: (0.01, 0.06, 1), 6: (1, 0.38, 0.03), 4: (1, 0.94, 0.85)}.get(spec.get('lamp', 0))
        source = k.colour('Light', lit) if lit else colour
        k.give(k.code('return C * (Glow + Night * Dark);', {'C': source, 'Glow': k.scalar('Glow', always), 'Night': k.scalar('Night', night), 'Dark': k.weather('Dark', time)}), 'MP_EMISSIVE_COLOR')
    if tex.get(spec.get('normal')):
        nuv = k.node(unreal.MaterialExpressionTextureCoordinate, u_tiling=spec['normalTile'][0], v_tiling=spec['normalTile'][1]) if kind == 'rider' and spec.get('normalTile') else uv
        if not spec.get('world'):
            k.give(k.picture(tex[spec['normal']], nuv, normal=True), 'MP_NORMAL')
    if kind == 'car_body' or spec.get('bike') or name == 'RB_gear_coat':
        put(k.m, shading_model=unreal.MaterialShadingModel.MSM_CLEAR_COAT)  # lacquer over the paint
    return k.done(**({'used_with_skeletal_mesh': True} if kind == 'rider' else {}))


def wear(mesh, made, told):
    """Puts our materials on a mesh, by the names its slots came with."""
    names = told['materials']
    slots = mesh.get_editor_property('static_materials')
    for i, slot in enumerate(slots):
        called = [str(slot.get_editor_property(p)) for p in ('imported_material_slot_name', 'material_slot_name')]
        name = next((c for c in called if c in made), None) or (names[i] if len(names) == len(slots) else None)
        if name in made:
            mesh.set_material(i, made[name])
        else:
            warn('%s: no material for slot %s' % (mesh.get_name(), called))


def finish(mesh, solid):
    tool = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    try:
        build = tool.get_lod_build_settings(mesh, 0)
        put(build, use_full_precision_u_vs=True, recompute_normals=False)
        tool.set_lod_build_settings(mesh, 0, build)
    except Exception as error:
        warn('%s keeps its rough texture coordinates (%s)' % (mesh.get_name(), str(error)[:100]))
    try:
        nanite = mesh.get_editor_property('nanite_settings')
        nanite.set_editor_property('enabled', solid)
        tool.set_nanite_settings(mesh, nanite, True)
    except Exception as error:
        warn('%s goes without Nanite (%s)' % (mesh.get_name(), str(error)[:100]))
    assets.save_loaded_asset(mesh)


# ---------------------------------------------------------------- the level
def spot(d, x=0.0, y=0.0):
    """A place on the highway in Unreal's space, and which way it goes there (degrees). The same sums as rb::placeAt."""
    d %= TOTAL
    if d < 2 * HALF:
        px, pz, a = RADIUS, HALF - d, 0.0
    elif d < 2 * HALF + ARC:
        a = (d - 2 * HALF) / RADIUS
        px, pz = RADIUS * math.cos(a), -HALF - RADIUS * math.sin(a)
    elif d < 4 * HALF + ARC:
        px, pz, a = -RADIUS, -HALF + d - 2 * HALF - ARC, math.pi
    else:
        a = math.pi + (d - 4 * HALF - ARC) / RADIUS
        px, pz = RADIUS * math.cos(a), HALF - RADIUS * math.sin(a)
    return unreal.Vector((px + x * math.cos(a)) * UNIT, (pz - x * math.sin(a)) * UNIT, y * UNIT), -90 - math.degrees(a)


def stand(thing, where=None, name=None, turn=None):
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    spawn = actors.spawn_actor_from_class if isinstance(thing, type) else actors.spawn_actor_from_object
    actor = spawn(thing, where or unreal.Vector(0, 0, 0), turn or unreal.Rotator(0, 0, 0))
    if name:
        actor.set_actor_label(name)
    return actor


def light_up(time):
    t = TIMES[time]
    h, b = math.radians(t['height']), math.radians(t['bearing'])
    way = unreal.Vector(-math.sin(b) * math.cos(h), math.cos(b) * math.cos(h), -math.sin(h))
    sun = stand(unreal.DirectionalLight, unreal.Vector(0, 0, 5000), 'Sun', unreal.MathLibrary.make_rot_from_x(way))
    lamp = sun.get_component_by_class(unreal.DirectionalLightComponent)
    lamp.set_mobility(unreal.ComponentMobility.MOVABLE)
    put(lamp, intensity=t['sun'], light_color=unreal.Color(r=int(t['warm'][0] * 255), g=int(t['warm'][1] * 255), b=int(t['warm'][2] * 255), a=255), atmosphere_sun_light=True, light_source_angle=0.6, cast_cloud_shadows=time == 'day', volumetric_scattering_intensity=1.6)
    stand(unreal.SkyAtmosphere, name='Sky')
    sky = stand(unreal.SkyLight, name='SkyLight').get_component_by_class(unreal.SkyLightComponent)
    sky.set_mobility(unreal.ComponentMobility.MOVABLE)
    put(sky, real_time_capture=True, intensity=1.0 if time != 'night' else 2.5)
    stand(unreal.VolumetricCloud, name='Clouds')
    fog = stand(unreal.ExponentialHeightFog, unreal.Vector(0, 0, -200), 'Haze').get_component_by_class(unreal.ExponentialHeightFogComponent)
    put(fog, fog_density=t['fog'], fog_height_falloff=0.08, enable_volumetric_fog=True, volumetric_fog_scattering_distribution=0.55, volumetric_fog_extinction_scale=0.8, volumetric_fog_distance=12000.0, directional_inscattering_exponent=8.0)
    lens = stand(unreal.PostProcessVolume, name='Look')
    put(lens, unbound=True)
    s = lens.get_editor_property('settings')
    look = dict(dynamic_global_illumination_method=unreal.DynamicGlobalIlluminationMethod.LUMEN, reflection_method=unreal.ReflectionMethod.LUMEN, lumen_scene_lighting_quality=1.5, lumen_final_gather_quality=1.5, lumen_reflection_quality=1.5,
                auto_exposure_bias=t['bias'], auto_exposure_speed_up=4.0, auto_exposure_speed_down=2.0, bloom_intensity=0.55, bloom_threshold=-1.0, motion_blur_amount=0.35, motion_blur_max=4.0, vignette_intensity=0.32, scene_fringe_intensity=0.12,
                film_grain_intensity=0.12, lens_flare_intensity=0.25, ambient_occlusion_intensity=0.6, color_saturation=unreal.Vector4(t['sat'], t['sat'], t['sat'], 1), color_contrast=unreal.Vector4(1.06, 1.06, 1.06, 1))
    for name, value in look.items():
        put(s, **{'override_' + name: True, name: value})
    lens.set_editor_property('settings', s)
    # The street lights: real ones, casting shadows, which is what MegaLights is for. The game turns the tagged ones up as it gets dark.
    lit = []
    every = TOTAL / round(TOTAL / 190)
    for i in range(round(TOTAL / 190)):
        d = 60 + i * every
        if TUNNEL[0] - 20 < d < TUNNEL[1] + 20:
            continue
        at, _ = spot(d, 25.9, 25.6)
        c = stand(unreal.SpotLight, at, 'Lamp %d' % i, unreal.Rotator(roll=0, pitch=-90, yaw=0)).get_component_by_class(unreal.SpotLightComponent)
        c.set_mobility(unreal.ComponentMobility.MOVABLE)
        put(c, intensity_units=unreal.LightUnits.CANDELAS, intensity=float(t['lamps']), attenuation_radius=3400.0, inner_cone_angle=30.0, outer_cone_angle=72.0, source_radius=18.0, use_temperature=True, temperature=3400.0, volumetric_scattering_intensity=2.0)
        lit.append(c.get_owner())
    for i in range(12):  # inside the tunnel
        at, _ = spot(TUNNEL[0] + 20 + i * 40, 0, 24)
        c = stand(unreal.PointLight, at, 'Tunnel %d' % i).get_component_by_class(unreal.PointLightComponent)
        c.set_mobility(unreal.ComponentMobility.MOVABLE)
        put(c, intensity_units=unreal.LightUnits.CANDELAS, intensity=260.0, attenuation_radius=2600.0, source_length=300.0, use_temperature=True, temperature=3400.0)
    return lit


SETTINGS = {  # what this look needs from the project
    'r.DynamicGlobalIlluminationMethod': '1', 'r.ReflectionMethod': '1', 'r.Shadow.Virtual.Enable': '1', 'r.GenerateMeshDistanceFields': 'True', 'r.AntiAliasingMethod': '4', 'r.Nanite.ProjectEnabled': 'True', 'r.MegaLights.EnableForProject': '1',
}


def project():
    """Adds to Config/DefaultEngine.ini what is not there yet. The file as it was stays beside it as DefaultEngine.before-rearbound.ini."""
    path = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_config_dir()), 'DefaultEngine.ini')
    raw = open(path, 'rb').read() if os.path.exists(path) else b''
    text = raw.decode('utf-16' if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else 'utf-8-sig')
    lines = text.splitlines()

    def add(section, key, value, change):
        head = '[%s]' % section
        if head not in lines:
            lines.extend(['', head])
        start = lines.index(head) + 1
        end = next((i for i in range(start, len(lines)) if lines[i].startswith('[')), len(lines))
        at = next((i for i in range(start, end) if lines[i].split('=')[0].strip() == key), None)
        if at is None:
            lines.insert(start, key + '=' + value)
        elif change and lines[at] != key + '=' + value:
            lines[at] = key + '=' + value
        else:
            return False
        return True

    done = [key for key, value in SETTINGS.items() if add('/Script/Engine.RendererSettings', key, value, False)]
    done += [key for key in ('EditorStartupMap', 'GameDefaultMap') if add('/Script/EngineSettings.GameMapsSettings', key, MAP + '.Highway', True)]
    if not done:
        return []
    keep = path.replace('.ini', '.before-rearbound.ini')
    if raw and not os.path.exists(keep):
        with open(keep, 'wb') as f:
            f.write(raw)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines) + '\n')
    return done


# ---------------------------------------------------------------- all of it
def run(time='sunset'):
    del warnings[:]
    if not hasattr(unreal, 'RearboundStage'):
        raise RuntimeError('Rearbound: its C++ is not built yet. Close the editor, build the project, open it again (unreal/README.md, step 3).')
    told = {n: json.load(open(os.path.join(IMPORT, n + '.json'))) for n in ('world', 'bikes', 'rider', 'gear')}
    for m in told['bikes']['materials']:
        told['bikes']['materials'][m]['bike'] = m.startswith('RB_plain') and told['bikes']['materials'][m]['rough'] < 0.5 and not told['bikes']['materials'][m].get('metal')
    with unreal.ScopedSlowTask(8, 'Building Rearbound') as slow:
        slow.make_dialog(False)
        slow.enter_progress_frame(1, 'Bikes and cars')
        have = {n: meshes(told[n]) for n in ('bikes', 'gear')}
        if 'varg_body' not in have['bikes']:
            raise RuntimeError('Rearbound: the bike did not come in. Look for red lines about varg.glb in the Output Log.')
        same_way_up(have['bikes']['varg_body'], told['bikes']['meshes']['varg_body'])
        slow.enter_progress_frame(2, 'The world')
        have['world'] = meshes(told['world'])
        slow.enter_progress_frame(1, 'The rider')
        people = once('rider.glb', ROOT + '/Rider', unreal.SkeletalMesh)
        if len(people) != 1:
            warn('expected one rider and got %d' % len(people))
        slow.enter_progress_frame(1, 'Pictures and sounds')
        wanted = {m[p] for t in told.values() for m in t['materials'].values() for p in ('map', 'normal', 'mask') if m.get(p)}
        tex, noise = textures(wanted), sounds()
        slow.enter_progress_frame(1, 'Materials')
        make_weather(time)
        made, special = {}, effects(time)
        for n in told:  # the bikes and the world both number theirs from nought
            made[n] = {m: make(m if n != 'bikes' else m.replace('RB_', 'RB_bike_', 1) if 'car_' not in m else m, s, tex, time) for m, s in told[n]['materials'].items()}
        for n in have:
            for name, mesh in have[n].items():
                wear(mesh, made[n], told[n]['meshes'][name])
                cut = any(told[n]['materials'][m].get('cut') for m in told[n]['meshes'][name]['materials'])
                finish(mesh, solid='_road_' not in name and 'water' not in name and not cut)
        for person in people[:1]:
            slots = person.get_editor_property('materials')
            for slot in slots:
                called = [str(slot.get_editor_property(p)) for p in ('imported_material_slot_name', 'material_slot_name')]
                name = next((c for c in called if c in made['rider']), None)
                if name:
                    slot.set_editor_property('material_interface', made['rider'][name])
                else:
                    warn('the rider: no material for slot %s' % called)
            person.set_editor_property('materials', slots)
            assets.save_loaded_asset(person)
        slow.enter_progress_frame(1, 'The level')
        level = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
        if assets.does_asset_exist(MAP):
            level.load_level(MAP)
            actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
            for actor in actors.get_all_level_actors():
                if actor.actor_has_tag('Rearbound'):  # only what this script put there
                    actors.destroy_actor(actor)
        elif not level.new_level(MAP):
            raise RuntimeError('Rearbound: could not make the map ' + MAP)
        before = {a.get_path_name() for a in unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors()}
        for name, mesh in have['world'].items():
            stand(mesh, name=name)
        street = {a.get_path_name() for a in light_up(time)}
        at, yaw = spot(700, 7, 4)
        stand(unreal.PlayerStart, at, 'Start', unreal.Rotator(roll=0, pitch=0, yaw=yaw))
        stage = stand(unreal.RearboundStage, name='Rearbound')
        for name, mesh in [*have['bikes'].items(), *have['gear'].items()]:
            stage.add_mesh(name, mesh)
        for name, sound in noise.items():
            stage.add_sound(name, sound)
        for shape in ('Cube', 'Plane', 'Cylinder'):  # Unreal's own, a metre each way
            stage.add_mesh('shape_' + shape.lower(), assets.load_asset('/Engine/BasicShapes/' + shape))
        for name, material in special.items():
            stage.add_material(name, material)
        put(stage, street_light=1700.0, **({'rider': people[0]} if people else {}), **({'weather': weather} if weather else {}))
        for actor in unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors():
            if actor.get_path_name() not in before:
                put(actor, tags=['Rearbound'] + (['StreetLight'] if actor.get_path_name() in street else []))
        world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
        put(world.get_world_settings(), default_game_mode=unreal.RearboundGameMode.static_class())
        level.save_current_level()
        slow.enter_progress_frame(1, 'Project settings')
        changed = project()
    unreal.log('Rearbound: ready (%s). %d things to look at above. %s' % (time, len(warnings), 'Settings added to DefaultEngine.ini: %s. Restart the editor once for them.' % ', '.join(changed) if changed else 'Press Play.'))
    return warnings
