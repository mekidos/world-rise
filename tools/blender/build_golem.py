# Builds the new "Golem" for World Rise with Blender: a STONE GORILLA.
#   blender -b -P tools/blender/build_golem.py -- <out.glb> [preview.png] [angle]
# The game keeps the old golem animation (pose(), arms and legs with two joints, three blows ...) and only swaps the figure. The parts are built in the
# size and place the game uses them (units = game units, the golem is about 0.5 high). Blender: the golem looks to -Y, Z is up.
#   Torso (empty) with Torso_stone / Torso_dark / Torso_lava, Pelvis_dark, Head (empty) with Head_stone / Head_dark / EyeL / EyeR / Mouth_lava,
#   Shoulder_stone (one shoulder boulder, the game mirrors it), and four unit parts that the game stretches between the joints:
#   LimbUp, LimbLow (length 1 along Y, width 1), Fist, Foot (1 x 1 x 1).
import bpy, bmesh, math, sys, random
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'golem.glb'
PREVIEW = argv[1] if len(argv) > 1 else None
ANGLE = float(argv[2]) if len(argv) > 2 else 0.0
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection

def mat(name, color, rough=0.85, emit=None, emit_strength=0.0, metallic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metallic
    if emit is not None:
        for k in ('Emission Color', 'Emission'):
            if k in b.inputs: b.inputs[k].default_value = (*emit, 1); break
        if 'Emission Strength' in b.inputs: b.inputs['Emission Strength'].default_value = emit_strength
    return m

M_STONE = mat("Stone", (0.36, 0.32, 0.28), 0.92)
M_DARK = mat("DarkStone", (0.18, 0.155, 0.13), 0.92)
M_LAVA = mat('Lava', (1.0, 0.45, 0.1), 0.4, (1.0, 0.42, 0.05), 3.0)

def link(o):
    coll.objects.link(o); return o

def setparent(o, p):
    o.parent = p; o.matrix_parent_inverse = p.matrix_world.inverted()

def empty(name, loc):
    e = link(bpy.data.objects.new(name, None)); e.location = loc; e.empty_display_type = 'PLAIN_AXES'; bpy.context.view_layer.update(); return e

def noise(p, seed):
    # a cheap, repeatable "rock" noise (sum of sines)
    x, y, z = p
    return (math.sin(x * 37.1 + seed) * math.sin(y * 29.3 + seed * 1.7) + math.sin(z * 41.7 + seed * 0.6) * math.sin(x * 23.9 + y * 17.3 + seed)) * 0.5

def make(name, bm, loc, material, flat=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc
    o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth = not flat
    return o

def blob(name, loc, radii, material, sub=2, rough=0.0, seed=0, shaper=None, rot=(0, 0, 0)):
    """a faceted rock: an icosphere that is shaped, stretched to the radii and roughened"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        p = Vector(v.co)
        if shaper: p = Vector(shaper(p))
        n = p.normalized() if p.length > 1e-6 else p
        p = p + n * rough * noise(p, seed)
        v.co = Vector((p.x * radii[0], p.y * radii[1], p.z * radii[2]))
    bm.normal_update()
    o = make(name, bm, loc, material)
    o.rotation_euler = Euler(rot)
    return o

def join(objs, name):
    base = objs[0]
    with bpy.context.temp_override(active_object=base, selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    base.name = name; return base

def apply_loc(o):
    # the vertices keep their world place, the object origin goes to (0,0,0) of its parent frame
    pass

# ================================================================ TORSO (origin = the middle of the torso, body-local (0, 0.1, 0))
# gorilla: a huge barrel chest with broad shoulders, a hump of the back, a short waist. Facing -Y.
def torso_shape(p):
    x, y, z = p.x, p.y, p.z
    up = (z + 1) * 0.5                                   # 0 at the waist, 1 at the shoulders
    wid = 0.72 + 0.5 * up ** 1.3                         # broad at the top
    dep = 0.8 + 0.25 * up
    y2 = y * dep
    if y > 0: y2 += 0.18 * up * y * 1.4                  # the hump at the back (shoulder blades)
    if y < 0: y2 -= 0.12 * up * abs(y)                   # the chest sticks out at the top
    pec = 0.1 * math.exp(-((abs(x) - 0.45) ** 2) / 0.08) * max(0, -y) * up   # two big chest muscles
    return (x * wid, y2 - pec, z)
tor = empty('Torso', (0, 0, 0))
t_st = blob('Torso_stone', (0, 0, 0), (0.15, 0.105, 0.125), M_STONE, sub=3, rough=0.1, seed=1, shaper=torso_shape)
# plates of stone on the back and a ridge: dark, jagged
plates = []
for i in range(6):
    zz = -0.07 + i * 0.03; s = 0.022 - abs(i - 2.5) * 0.002
    plates.append(blob('pl%d' % i, (0, 0.09 + 0.01 * (i > 1), zz), (s * 1.3, s, s * 1.1), M_DARK, sub=1, rough=0.15, seed=i + 3))
t_dk = join(plates, 'Torso_dark')
# glowing cracks in the chest
ck = []
for (cx, cz, ln, rz) in ((0.0, 0.04, 0.085, 0.5), (0.03, 0.0, 0.05, -0.8), (-0.04, 0.075, 0.045, 1.1)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * ln, v.co.y * 0.012, v.co.z * 0.009))
    o = make('ck', bm, (cx, -0.104, cz), M_LAVA, flat=True); o.rotation_euler = Euler((0, rz, 0)); ck.append(o)
t_lv = join(ck, 'Torso_lava')
for o in (t_st, t_dk, t_lv): setparent(o, tor)

# ================================================================ PELVIS (dark): the hips under the body
pel = blob('Pelvis_dark', (0, 0, 0), (0.085, 0.055, 0.04), M_DARK, sub=2, rough=0.08, seed=9)

# ================================================================ HEAD (origin = the middle of the skull, head-local)
head = empty('Head', (0, 0, 0))
def skull_shape(p):
    x, y, z = p.x, p.y, p.z
    if z < -0.2: x *= 0.82 + 0.15 * (z + 1)              # narrower below
    if y < 0: y *= 1.0
    return (x, y, z)
h_st = []
h_st.append(blob('skull', (0, 0.005, 0.01), (0.062, 0.062, 0.058), M_STONE, sub=2, rough=0.06, seed=2, shaper=skull_shape))
h_st.append(blob('muzzle', (0, -0.052, -0.014), (0.043, 0.035, 0.03), M_STONE, sub=2, rough=0.05, seed=3))
h_st.append(blob('brow', (0, -0.04, 0.026), (0.064, 0.026, 0.014), M_STONE, sub=2, rough=0.05, seed=4))      # the heavy brow ridge over the eyes
h_st.append(blob('crest', (0, 0.012, 0.058), (0.012, 0.04, 0.013), M_STONE, sub=2, rough=0.05, seed=5))     # the crest on the top of the skull
for s in (-1, 1):
    h_st.append(blob('cheek%d' % s, (s * 0.056, -0.022, -0.016), (0.02, 0.028, 0.03), M_STONE, sub=1, rough=0.04, seed=6 + s))
    h_st.append(blob('ear%d' % s, (s * 0.066, 0.016, 0.0), (0.011, 0.014, 0.02), M_DARK, sub=1, rough=0.03, seed=8 + s))
head_st = join(h_st, 'Head_stone')
# the lower jaw (dark) with two fangs, the nostrils
h_dk = [blob('jaw', (0, -0.04, -0.047), (0.046, 0.035, 0.014), M_DARK, sub=2, rough=0.04, seed=12)]
for s in (-1, 1):
    h_dk.append(blob('nostril%d' % s, (s * 0.014, -0.085, -0.006), (0.0085, 0.006, 0.0075), M_DARK, sub=1, rough=0.0, seed=1))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.0085, radius2=0.0, depth=0.03)
    o = make('fang%d' % s, bm, (s * 0.028, -0.072, -0.031), M_DARK); o.rotation_euler = Euler((0, 0, 0)); h_dk.append(o)
head_dk = join(h_dk, 'Head_dark')
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co = Vector((v.co.x * 0.05, v.co.y * 0.008, v.co.z * 0.007))
mouth = make('Mouth_lava', bm, (0, -0.074, -0.04), M_LAVA)
eyes = []
for s, nm in ((-1, 'EyeL'), (1, 'EyeR')):
    e = blob(nm, (s * 0.027, -0.058, 0.013), (0.0135, 0.0135, 0.0135), M_LAVA, sub=2, rough=0.0, seed=0)
    eyes.append(e)
for o in [head_st, head_dk, mouth] + eyes: setparent(o, head)

# ================================================================ SHOULDER boulder
def shoulder_shape(p):
    return (p.x, p.y * 0.95, p.z * (1.0 if p.z < 0 else 1.15))
sh = blob('Shoulder_stone', (0, 0, 0), (0.062, 0.058, 0.056), M_STONE, sub=2, rough=0.12, seed=15, shaper=shoulder_shape)
spk = [blob('spk%d' % i, (0.012 * (i - 1), 0.0, 0.05), (0.011, 0.011, 0.02), M_DARK, sub=1, rough=0.0, seed=i) for i in range(3)]
sh_dk = join(spk, 'Shoulder_dark')

# ================================================================ unit parts: LimbUp, LimbLow (length 1 along Y, width 1), Fist, Foot (1 x 1 x 1)
def limb_mesh(name, profile, seed, material):
    """an eight-sided stone log along Z (-0.5 .. +0.5; Z becomes the game's Y): the shoulder / hip end at -Z, the elbow / knee end at +Z; profile(s) = radius, s = 0 at the shoulder end"""
    bm = bmesh.new(); N = 8; M = 7
    rings = []
    for j in range(M + 1):
        t = j / M; z = -0.5 + t; r = profile(t)
        ring = []
        for i in range(N):
            a = i / N * 2 * math.pi + 0.2 * (j % 2)
            k = 1 + 0.11 * noise((math.cos(a), t * 3, math.sin(a)), seed)
            ring.append(bm.verts.new((math.cos(a) * r * k, math.sin(a) * r * k, z)))
        rings.append(ring)
    for j in range(M):
        for i in range(N):
            bm.faces.new((rings[j][i], rings[j][(i + 1) % N], rings[j + 1][(i + 1) % N], rings[j + 1][i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bm.normal_update()
    return make(name, bm, (0, 0, 0), material)
limb_up = limb_mesh('LimbUp', lambda s: 0.5 + 0.12 * math.sin(math.pi * min(1, s * 1.15)) - 0.1 * s, 21, M_STONE)      # s = 0 at the shoulder: the biceps bulge
limb_low = limb_mesh('LimbLow', lambda s: 0.45 + 0.15 * math.exp(-((s - 0.28) ** 2) / 0.05) - 0.12 * s, 22, M_DARK)      # the forearm: strong near the elbow, thinner at the wrist

def fist_shape(p):
    return (p.x, p.y, p.z * (1.0 if p.z < 0 else 0.7))
fist_parts = [blob('fist_core', (0, 0.02, 0.0), (0.48, 0.45, 0.42), M_STONE, sub=2, rough=0.08, seed=31, shaper=fist_shape)]
for i in range(4):      # four knuckles on the front (-Y)
    fist_parts.append(blob('kn%d' % i, (-0.3 + i * 0.2, -0.42, 0.14), (0.12, 0.11, 0.12), M_STONE, sub=1, rough=0.04, seed=40 + i))
fist = join(fist_parts, 'Fist')
foot_parts = [blob('foot_core', (0, 0.1, 0.0), (0.46, 0.48, 0.3), M_DARK, sub=2, rough=0.07, seed=51)]
for i in range(3):      # toes
    foot_parts.append(blob('toe%d' % i, (-0.28 + i * 0.28, -0.46, -0.02), (0.15, 0.15, 0.2), M_DARK, sub=1, rough=0.04, seed=60 + i))
foot = join(foot_parts, 'Foot')

# only the parts are exported; the preview assembles a posed gorilla of them
parts = [tor, pel, head, sh, sh_dk, limb_up, limb_low, fist, foot]
bpy.context.view_layer.update()

if PREVIEW:
    def place_limb(src, A, B, thick, name):
        A, B = Vector(A), Vector(B); d = B - A
        m = src.copy(); m.data = src.data.copy(); m.name = name; link(m)
        m.location = (A + B) / 2; m.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()      # +Z of the part points from the shoulder to the elbow
        m.scale = (thick, thick, d.length); return m
    def dup(o, loc, scale=(1, 1, 1), rot=(0, 0, 0)):
        m = o.copy(); m.data = o.data.copy() if o.type == 'MESH' else None; link(m); m.location = loc; m.scale = scale; m.rotation_euler = rot
        for c in o.children:
            cm = c.copy(); cm.data = c.data.copy(); link(cm); cm.parent = m; cm.matrix_parent_inverse = c.matrix_parent_inverse.copy(); cm.location = c.location
        return m
    body_z = 0.17
    dup(tor, (0, 0, body_z + 0.1)); dup(pel, (0, 0, 0.175)); dup(head, (0, -0.012, body_z + 0.245 + 0.0))
    for s in (-1, 1):
        S = (s * 0.14, 0, body_z + 0.175); E = (s * 0.215, -0.03, 0.2); H = (s * 0.215, -0.075, 0.075)
        dup(sh, S); dup(sh_dk, S)
        place_limb(limb_up, S, E, 0.12, 'ua%d' % s); place_limb(limb_low, E, H, 0.1, 'la%d' % s)
        dup(fist, H, (0.13, 0.13, 0.12))
        Hp = (s * 0.065, 0, 0.17); K = (s * 0.075, -0.05, 0.09); Fp = (s * 0.065, -0.012, 0.02)
        place_limb(limb_up, Hp, K, 0.12, 'ul%d' % s); place_limb(limb_low, K, Fp, 0.1, 'll%d' % s)
        dup(foot, (s * 0.065, -0.03, 0.02), (0.11, 0.16, 0.05))
    for o in parts:      # the unit parts themselves out of the picture
        o.location = (9, 9, 9)
        for c in o.children: pass
    bpy.ops.object.camera_add(location=(0, 0, 0)); cam = bpy.context.object; scene.camera = cam
    a = ANGLE; cam.location = (math.sin(a) * 1.15, -math.cos(a) * 1.15, 0.3)
    cam.rotation_euler = (Vector((0, 0, 0.26)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 50
    def light(name, kind, loc, energy, color):
        ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color; ld.size = 1.5
        lo = bpy.data.objects.new(name, ld); lo.location = loc; coll.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 0.25)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light("key", "AREA", (-1.2, -1.6, 1.6), 70, (1, 0.93, 0.85)); light('rim', 'AREA', (1.4, 1.0, 1.0), 60, (0.5, 0.6, 1.0)); light('fill', 'AREA', (1.0, -1.3, 0.2), 50, (1, 0.7, 0.5))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.03, 0.04, 0.1, 1); scene.world = w
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 40; scene.cycles.use_denoising = False; scene.cycles.device = 'CPU'
    scene.render.resolution_x = 700; scene.render.resolution_y = 800; scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
else:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, use_selection=False, export_cameras=False, export_lights=False)
    print('exported', OUT)
