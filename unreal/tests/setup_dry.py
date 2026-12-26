# Runs the editor script against a stand-in for Unreal: every line of it, every material and mesh in the lists, but none of Unreal's own rules. python3 setup_dry.py
import json, os, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__)); P = here + '/../Plugins/Rearbound/'; sys.dont_write_bytecode = True; sys.path.insert(0, P + 'Content/Python')
from types import ModuleType
told = {n: json.load(open(P + 'Import/%s.json' % n)) for n in ('world', 'bikes', 'rider', 'gear')}; made, codes, placed, heads = {}, [], [], {}
class Any:
    def __init__(self, *a, **k): self.__dict__['p'] = dict(k); self.a = a
    def __getattr__(self, n):
        if n.startswith('__'): raise AttributeError(n)
        return self.p[n] if n in self.p else Any()
    def __call__(self, *a, **k): return Any(*a)
    def __add__(self, o): return self
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def __iter__(self): return iter(())
    def set_editor_property(self, n, v): self.p[n] = v; (codes.append(v) if n == 'code' else heads.__setitem__(self.p['code'], [i.p['input_name'] for i in v]) if n == 'inputs' else None)
    def get_editor_property(self, n): return self.p.get(n, Any())
class StaticMesh(Any):
    def get_name(self): return self.p['name']
    def set_material(self, i, m): self.p.setdefault('worn', {})[i] = m
    def get_bounding_box(self):
        b = told['bikes']['meshes'].get(self.p['name']); lo, hi = b['min'], b['max']; return Any(min=Any(x=lo[0] * 100, y=lo[2] * 100, z=lo[1] * 100), max=Any(x=hi[0] * 100, y=hi[2] * 100, z=hi[1] * 100))
class SkeletalMesh(Any): pass
class Texture2D(Any): pass
class SoundWave(Any): pass
class Actor(Any):
    def get_component_by_class(self, c): part = self.p.setdefault('part', Any()); part.p['get_owner'] = lambda: self; return part
    def get_path_name(self): return str(id(self))
slot = lambda n: Any(imported_material_slot_name=n, material_slot_name=n)
def bring(file, folder):
    f = os.path.basename(file); assert os.path.exists(P + 'Import/' + file), file
    if f == 'rider.glb': new = [SkeletalMesh(materials=[slot(m) for m in told['rider']['materials']])]
    elif f.endswith('.glb'): new = [StaticMesh(name=n, static_materials=[slot(m) for m in d['materials']]) for t in told.values() for n, d in t['meshes'].items() if d['file'] + '.glb' == f]
    else: new = [SoundWave() if f.endswith('.ogg') else Texture2D()]
    made[folder] = new; return new
class Library(Any):
    def connect_material_expressions(self, a, out, b, pin):
        names = [i.p['input_name'] for i in b.p.get('inputs', [])]; assert not names or pin in names, (pin, names); b.p.setdefault('fed', set()).add(pin); return True
    def connect_material_property(self, *a): return True
class U(ModuleType):
    def __getattr__(self, n):
        if n.startswith('__'): raise AttributeError(n)
        v = type(n, (Any,), {}) if n.startswith('MaterialExpression') or n[0].isupper() and not n.endswith(('Library', 'Helpers', 'Paths')) else Any(); setattr(self, n, v); return v
u = U('unreal'); sys.modules['unreal'] = u; tmp = tempfile.mkdtemp()
u.StaticMesh, u.SkeletalMesh, u.Texture2D, u.SoundWave = StaticMesh, SkeletalMesh, Texture2D, SoundWave; u.MaterialEditingLibrary = Library(); u.log = print; u.log_warning = lambda s: print('warning:', s)
u.MaterialEditingLibrary.p['create_material_expression'] = lambda m, k, x, y: k()
u.Paths = Any(convert_relative_path_to_full=lambda p: p, project_config_dir=lambda: tmp)
for e in 'MaterialProperty TextureCompressionSettings BlendMode MaterialSamplerType CustomMaterialOutputType MaterialShadingModel TranslucencyLightingMode ComponentMobility DynamicGlobalIlluminationMethod ReflectionMethod LightUnits MultiBlockType ToolMenuStringCommandType'.split(): setattr(u, e, Any())
class Spawner(Any):
    def make(self, thing, at, turn): a = Actor(thing=thing); placed.append(a); return a
    spawn_actor_from_class = spawn_actor_from_object = make
    def get_all_level_actors(self): return list(placed)
spawner = Spawner(); u.get_editor_subsystem = lambda c: spawner if c.__name__ == 'EditorActorSubsystem' else Any(); u.RearboundGameMode = Any()
open(tmp + '/DefaultEngine.ini', 'w').write('[/Script/Engine.RendererSettings]\nr.ReflectionMethod=1\n\n[/Script/EngineSettings.GameMapsSettings]\nGameDefaultMap=/Engine/Maps/Templates/OpenWorld\n')
import rearbound_setup as r
r.assets = Any(does_directory_exist=lambda f: False); r.bring = bring
for time in r.TIMES:
    del placed[:]; codes.clear(); print(time, r.run(time), len(placed), 'things in the level,', len(codes), 'pieces of HLSL')
    lamps = [a for a in placed if 'StreetLight' in a.p.get('tags', [])]; assert len(lamps) > 30 and all('Rearbound' in a.p.get('tags', []) for a in placed), len(lamps)
for c in set(codes): assert c.count('(') == c.count(')') and c.count('{') == c.count('}'), c
ini = open(tmp + '/DefaultEngine.ini').read(); print(ini); assert ini.count('GameDefaultMap') == 1 and os.path.exists(tmp + '/DefaultEngine.before-rearbound.ini')
if len(sys.argv) > 1: json.dump(heads, open(sys.argv[1], 'w'))
