# Builds the "Golem" for World Rise with Blender: a STONE GORILLA (version 2: finer, with colour texture and a "fur" of stone shards).
#   blender -b -P tools/blender/build_golem.py -- <out.glb> [preview.png] [angle]
# The game keeps the golem animation (pose(), arms and legs with two joints, three blows ...) and only swaps the figure. The parts are built in the
# size and place the game uses them (units = game units, the golem is about 0.5 high). Blender: the golem looks to -Y, Z is up.
#   Torso (empty) with Torso_stone / Torso_dark / Torso_lava, Pelvis_dark, Head (empty) with Head_stone / Head_dark / EyeL / EyeR / Mouth_lava,
#   Shoulder_stone + Shoulder_dark (one shoulder, the game mirrors it), and four unit parts that the game stretches between the joints:
#   LimbUp, LimbLow (length 1 along Z = the game's Y, width 1), Fist, Foot (1 x 1 x 1).
# Texture: every stone part carries VERTEX COLOURS (stone grain, dark crevices, green moss on the upward-facing places). Fur: rows of flat stone shards on back, shoulders, arms, legs and head.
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

def mat(name, color, rough=0.9, emit=None, emit_strength=0.0, vcol=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    if vcol:      # the colour comes from the vertex colours (also in the preview)
        an = nt.nodes.new('ShaderNodeAttribute'); an.attribute_name = 'Col'
        nt.links.new(an.outputs['Color'], b.inputs['Base Color'])
    if emit is not None:
        for k in ('Emission Color', 'Emission'):
            if k in b.inputs: b.inputs[k].default_value = (*emit, 1); break
        if 'Emission Strength' in b.inputs: b.inputs['Emission Strength'].default_value = emit_strength
    return m

M_STONE = mat('Stone', (1, 1, 1), 0.92, vcol=True)
M_DARK = mat('DarkStone', (1, 1, 1), 0.92, vcol=True)
M_LAVA = mat('Lava', (1.0, 0.45, 0.1), 0.4, (1.0, 0.42, 0.05), 3.0)

# colours (linear): stone, dark stone, moss
C_STONE = (0.26, 0.205, 0.16); C_DARK = (0.09, 0.07, 0.055); C_MOSS = (0.09, 0.17, 0.035)

def link(o):
    coll.objects.link(o); return o

def setparent(o, p):
    o.parent = p; o.matrix_parent_inverse = p.matrix_world.inverted()

def empty(name, loc):
    e = link(bpy.data.objects.new(name, None)); e.location = loc; e.empty_display_type = 'PLAIN_AXES'; bpy.context.view_layer.update(); return e

def noise(p, seed):
    x, y, z = p
    return (math.sin(x * 37.1 + seed) * math.sin(y * 29.3 + seed * 1.7) + math.sin(z * 41.7 + seed * 0.6) * math.sin(x * 23.9 + y * 17.3 + seed)) * 0.5

def noise2(p, seed, f=1.0):
    x, y, z = p[0] * f, p[1] * f, p[2] * f
    return 0.5 * (math.sin(x * 61.3 + seed) + math.sin(y * 53.1 + seed * 2.3) * math.cos(z * 47.7 - seed) + math.sin((x + y + z) * 31.9 + seed * 0.7)) / 1.5

def make(name, bm, loc, material, flat=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc
    o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth = not flat
    return o

def blob(name, loc, radii, material, sub=2, rough=0.0, seed=0, shaper=None, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        p = Vector(v.co)
        if shaper: p = Vector(shaper(p))
        n = p.normalized() if p.length > 1e-6 else p
        p = p + n * rough * (noise(p, seed) + 0.5 * noise(p * 2.3, seed + 5))
        v.co = Vector((p.x * radii[0], p.y * radii[1], p.z * radii[2]))
    bm.normal_update()
    o = make(name, bm, loc, material); o.rotation_euler = Euler(rot)
    return o

def join(objs, name):
    base = objs[0]
    with bpy.context.temp_override(active_object=base, selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    base.name = name; return base

def paint(o, base, moss=0.0, seed=0, var=0.3):
    """vertex colours: stone grain, dark crevices and green moss on the upward-facing places"""
    me = o.data
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    for i, v in enumerate(me.vertices):
        p = (v.co.x, v.co.y, v.co.z); n = v.normal
        g = 1.0 + var * noise2(p, seed, 1.0)
        g *= 1.0 + 0.16 * noise2(p, seed + 9, 4.5)
        cr = max(0.0, noise2(p, seed + 3, 2.0) - 0.28) * 2.0
        c = [base[0] * g, base[1] * g, base[2] * g]
        c = [c[k] * (1 - 0.55 * min(1, cr)) for k in range(3)]
        if moss > 0:
            up = max(0.0, min(1.0, (n.z - 0.15) / 0.5)); mm = moss * up * max(0.0, min(1.0, 0.55 + noise2(p, seed + 7, 2.6) * 1.1))
            c = [c[k] * (1 - mm) + C_MOSS[k] * (0.8 + 0.4 * noise2(p, seed + 4, 5.0)) * mm for k in range(3)]
        ca.data[i].color = (max(0, c[0]), max(0, c[1]), max(0, c[2]), 1.0)
    me.color_attributes.active_color = ca

def shard_into(bm, origin, direction, length, width, bend=0.25):
    """a flat pointed stone shard (like a lock of fur) at origin, pointing along direction"""
    d = Vector(direction).normalized(); up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    s = d.cross(up).normalized(); t = d.cross(s).normalized()
    o = Vector(origin); w = width
    b = [o + s * w + t * w * 0.35, o - s * w + t * w * 0.35, o - s * w - t * w * 0.35, o + s * w - t * w * 0.35]
    tip = o + d * length + (Vector((0, 0, -1)) * length * bend)
    vs = [bm.verts.new(p) for p in b] + [bm.verts.new(tip)]
    bm.faces.new((vs[0], vs[1], vs[2], vs[3]))
    for i in range(4): bm.faces.new((vs[i], vs[(i + 1) % 4], vs[4]))

def fur_on(obj, name, material, pick, direction_fn, length, width, prob, seed):
    """shards on the vertices of obj that pick(v) selects"""
    rnd = random.Random(seed); bm = bmesh.new()
    for v in obj.data.vertices:
        if not pick(v): continue
        if rnd.random() > prob: continue
        d = direction_fn(v, rnd); L = length * (0.7 + 0.6 * rnd.random()); w = width * (0.8 + 0.5 * rnd.random())
        shard_into(bm, Vector(v.co) - Vector(v.normal) * 0.002, d, L, w)
    bm.normal_update()
    return make(name, bm, (0, 0, 0), material)

# ================================================================ TORSO (origin = the middle of the torso, body-local (0, 0.1, 0)); facing -Y
def torso_shape(p):
    x, y, z = p.x, p.y, p.z
    up = (z + 1) * 0.5
    wid = 0.72 + 0.5 * up ** 1.3
    dep = 0.8 + 0.25 * up
    y2 = y * dep
    if y > 0: y2 += 0.18 * up * y * 1.4
    if y < 0: y2 -= 0.12 * up * abs(y)
    pec = 0.1 * math.exp(-((abs(x) - 0.45) ** 2) / 0.08) * max(0, -y) * up
    return (x * wid, y2 - pec, z)
tor = empty('Torso', (0, 0, 0))
tp = [blob('torso_core', (0, 0, 0), (0.15, 0.105, 0.125), M_STONE, sub=4, rough=0.09, seed=1, shaper=torso_shape)]
for r_, row in enumerate((-0.085, -0.045, -0.005)):      # stone slabs on the belly (abs)
    for sx in (-1, 1):
        tp.append(blob('ab%d%d' % (r_, sx), (sx * 0.026, -0.092 + r_ * 0.002, row), (0.024, 0.014, 0.016), M_STONE, sub=2, rough=0.05, seed=70 + r_ + sx))
for sx in (-1, 1):      # the muscles of the neck
    tp.append(blob('nk%d' % sx, (sx * 0.05, -0.02, 0.112), (0.045, 0.045, 0.028), M_STONE, sub=2, rough=0.06, seed=77 + sx))
t_core = tp[0]
t_st = join(tp, 'Torso_stone'); paint(t_st, C_STONE, moss=0.8, seed=1)
t_fur = fur_on(t_st, 'tf', M_DARK, lambda v: (v.co.y > 0.015 or v.co.z > 0.07) and v.co.z > -0.09, lambda v, r: Vector((v.normal.x * 0.6, v.normal.y * 0.7 + 0.2, v.normal.z * 0.4 - 0.55)), 0.036, 0.0085, 0.55, 5)
plates = []
for i in range(6):      # the ridge of big plates along the spine
    zz = -0.07 + i * 0.03; s = 0.024 - abs(i - 2.5) * 0.002
    plates.append(blob('pl%d' % i, (0, 0.098 + 0.012 * (i > 1), zz), (s * 1.3, s * 1.1, s * 1.1), M_DARK, sub=1, rough=0.15, seed=i + 3))
t_dk = join(plates + [t_fur], 'Torso_dark'); paint(t_dk, C_DARK, moss=0.3, seed=2, var=0.25)
ck = []
for (cx, cz, ln, rz) in ((0.0, 0.04, 0.085, 0.5), (0.03, 0.0, 0.05, -0.8), (-0.04, 0.075, 0.045, 1.1), (-0.05, -0.03, 0.04, 0.3), (0.055, 0.06, 0.035, -0.4)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * ln, v.co.y * 0.011, v.co.z * 0.007))
    o = make('ck', bm, (cx, -0.106, cz), M_LAVA); o.rotation_euler = Euler((0, rz, 0)); ck.append(o)
t_lv = join(ck, 'Torso_lava')
for o in (t_st, t_dk, t_lv): setparent(o, tor)

# ================================================================ PELVIS
pel = blob('Pelvis_dark', (0, 0, 0), (0.085, 0.055, 0.04), M_DARK, sub=3, rough=0.08, seed=9); paint(pel, C_DARK, seed=9)

# ================================================================ HEAD (origin = the middle of the skull)
head = empty('Head', (0, 0, 0))
def skull_shape(p):
    x, y, z = p.x, p.y, p.z
    if z < -0.2: x *= 0.82 + 0.15 * (z + 1)
    return (x, y, z)
h_st = [blob('skull', (0, 0.005, 0.01), (0.062, 0.062, 0.058), M_STONE, sub=3, rough=0.06, seed=2, shaper=skull_shape),
        blob('muzzle', (0, -0.052, -0.014), (0.043, 0.035, 0.03), M_STONE, sub=3, rough=0.05, seed=3),
        blob('brow', (0, -0.04, 0.026), (0.064, 0.026, 0.014), M_STONE, sub=3, rough=0.05, seed=4),
        blob('crest', (0, 0.012, 0.058), (0.012, 0.04, 0.013), M_STONE, sub=2, rough=0.05, seed=5)]
for s in (-1, 1):
    h_st.append(blob('cheek%d' % s, (s * 0.056, -0.022, -0.016), (0.02, 0.028, 0.03), M_STONE, sub=2, rough=0.04, seed=6 + s))
    h_st.append(blob('nose%d' % s, (s * 0.017, -0.082, 0.002), (0.013, 0.012, 0.011), M_STONE, sub=2, rough=0.03, seed=14 + s))
head_st = join(h_st, 'Head_stone'); paint(head_st, C_STONE, moss=0.55, seed=3, var=0.22)
h_fur = fur_on(head_st, 'hf', M_DARK, lambda v: (v.co.z > 0.045 and v.co.y > -0.03) or (v.co.z < -0.03 and v.co.y < -0.02 and abs(v.co.x) < 0.045), lambda v, r: Vector((v.normal.x * 0.5, v.normal.y * 0.5 + 0.2, v.normal.z * 0.5 - 0.35)), 0.022, 0.006, 0.5, 21)
h_dk = [blob('jaw', (0, -0.04, -0.047), (0.046, 0.035, 0.014), M_DARK, sub=3, rough=0.04, seed=12), h_fur]
for s in (-1, 1):
    h_dk.append(blob('ear%d' % s, (s * 0.066, 0.016, 0.0), (0.011, 0.014, 0.02), M_DARK, sub=2, rough=0.03, seed=8 + s))
    h_dk.append(blob('nostril%d' % s, (s * 0.014, -0.0905, -0.006), (0.0085, 0.006, 0.0075), M_DARK, sub=1, rough=0.0, seed=1))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0095, radius2=0.0, depth=0.034)
    h_dk.append(make('fang%d' % s, bm, (s * 0.028, -0.072, -0.031), M_DARK))
    for k in range(3):      # the teeth in a row
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.005, radius2=0.0, depth=0.014)
        h_dk.append(make('tooth', bm, (s * (0.006 + 0.008 * k), -0.082, -0.036), M_DARK))
head_dk = join(h_dk, 'Head_dark'); paint(head_dk, C_DARK, seed=4, var=0.2)
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts: v.co = Vector((v.co.x * 0.05, v.co.y * 0.008, v.co.z * 0.007))
mouth = make('Mouth_lava', bm, (0, -0.0765, -0.0395), M_LAVA)
eyes = [blob(nm, (s * 0.027, -0.058, 0.013), (0.0135, 0.0135, 0.0135), M_LAVA, sub=2, rough=0.0, seed=0) for s, nm in ((-1, 'EyeL'), (1, 'EyeR'))]
for o in [head_st, head_dk, mouth] + eyes: setparent(o, head)

# ================================================================ SHOULDER (one boulder, the game mirrors it)
def shoulder_shape(p):
    return (p.x, p.y * 0.95, p.z * (1.0 if p.z < 0 else 1.15))
sh_st = blob('Shoulder_stone', (0, 0, 0), (0.062, 0.058, 0.056), M_STONE, sub=4, rough=0.11, seed=15, shaper=shoulder_shape); paint(sh_st, C_STONE, moss=0.85, seed=15)
spk = [blob('spk%d' % i, (0.014 * (i - 1.5), 0.004 * (i % 2), 0.052), (0.011, 0.011, 0.022), M_DARK, sub=1, rough=0.0, seed=i) for i in range(4)]
sfur = fur_on(sh_st, 'sf', M_DARK, lambda v: v.co.z > 0.01, lambda v, r: Vector((v.normal.x * 0.7, v.normal.y * 0.5, v.normal.z * 0.4 - 0.5)), 0.03, 0.008, 0.5, 31)
sh_dk = join(spk + [sfur], 'Shoulder_dark'); paint(sh_dk, C_DARK, seed=16, var=0.25)

# ================================================================ unit parts
def limb_mesh(name, profile, seed, material, ring_shards, shard_len):
    """a ten-sided stone log along Z (-0.5 .. +0.5; Z becomes the game's Y): the shoulder / hip end at -Z, the elbow / knee end at +Z; with rows of shards ("fur")"""
    bm = bmesh.new(); N = 10; M = 9
    rings = []
    for j in range(M + 1):
        t = j / M; z = -0.5 + t; r = profile(t)
        ring = []
        for i in range(N):
            a = i / N * 2 * math.pi + 0.2 * (j % 2)
            k = 1 + 0.12 * noise((math.cos(a), t * 3, math.sin(a)), seed) + 0.05 * noise((math.cos(a) * 2, t * 7, math.sin(a) * 2), seed + 4)
            ring.append(bm.verts.new((math.cos(a) * r * k, math.sin(a) * r * k, z)))
        rings.append(ring)
    for j in range(M):
        for i in range(N):
            bm.faces.new((rings[j][i], rings[j][(i + 1) % N], rings[j + 1][(i + 1) % N], rings[j + 1][i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    rnd = random.Random(seed)
    for t in ring_shards:
        r = profile(t) * 0.96
        for i in range(9):
            a = i / 9 * 2 * math.pi + rnd.random() * 0.5
            o = Vector((math.cos(a) * r, math.sin(a) * r, -0.5 + t)); dr = Vector((math.cos(a), math.sin(a), 0))
            shard_into(bm, o, dr * 0.5 + Vector((0, 0, 0.8)), shard_len * (0.8 + 0.5 * rnd.random()), 0.055 * (0.8 + 0.5 * rnd.random()), 0.15)
    bm.normal_update()
    return make(name, bm, (0, 0, 0), material)
lu = limb_mesh('LimbUp', lambda s: 0.5 + 0.12 * math.sin(math.pi * min(1, s * 1.15)) - 0.1 * s, 21, M_STONE, (0.15, 0.3, 0.45, 0.6, 0.75), 0.2)
elbow = blob('elbow', (0, 0, 0.5), (0.56, 0.56, 0.3), M_STONE, sub=2, rough=0.07, seed=24)      # the knob of the elbow / knee
limb_up = join([lu, elbow], 'LimbUp'); paint(limb_up, C_STONE, moss=0.7, seed=21)
limb_low = limb_mesh('LimbLow', lambda s: 0.45 + 0.15 * math.exp(-((s - 0.28) ** 2) / 0.05) - 0.12 * s, 22, M_DARK, (0.2, 0.4, 0.6), 0.17); paint(limb_low, C_DARK, moss=0.2, seed=22, var=0.25)

def fist_shape(p):
    return (p.x, p.y, p.z * (1.0 if p.z < 0 else 0.7))
fp = [blob('fist_core', (0, 0.05, 0.0), (0.48, 0.4, 0.4), M_STONE, sub=3, rough=0.08, seed=31, shaper=fist_shape)]
for i in range(4):      # four fingers, each in two knuckles, curled over the palm
    fp.append(blob('f%da' % i, (-0.3 + i * 0.2, -0.36, 0.12 - 0.02 * abs(i - 1.5)), (0.115, 0.13, 0.13), M_STONE, sub=2, rough=0.04, seed=40 + i))
    fp.append(blob('f%db' % i, (-0.3 + i * 0.2, -0.45, -0.06 - 0.02 * abs(i - 1.5)), (0.1, 0.1, 0.12), M_STONE, sub=2, rough=0.04, seed=50 + i))
fp.append(blob('thumb', (0.5, -0.2, -0.05), (0.12, 0.2, 0.12), M_STONE, sub=2, rough=0.04, seed=58, rot=(0, 0, 0.4)))
fist = join(fp, 'Fist'); paint(fist, C_STONE, moss=0.4, seed=31)
op = [blob('foot_core', (0, 0.1, 0.0), (0.46, 0.48, 0.3), M_DARK, sub=3, rough=0.07, seed=51)]
for i in range(3):
    op.append(blob('toe%d' % i, (-0.28 + i * 0.28, -0.46, -0.02), (0.15, 0.15, 0.2), M_DARK, sub=2, rough=0.04, seed=60 + i))
op.append(blob('heel', (0, 0.5, 0.0), (0.3, 0.2, 0.22), M_DARK, sub=2, rough=0.04, seed=66))
foot = join(op, 'Foot'); paint(foot, C_DARK, moss=0.3, seed=51, var=0.25)

parts = [tor, pel, head, sh_st, sh_dk, limb_up, limb_low, fist, foot]
bpy.context.view_layer.update()

if PREVIEW:
    def place_limb(src, A, B, thick, name):
        A, B = Vector(A), Vector(B); d = B - A
        m = src.copy(); m.data = src.data.copy(); m.name = name; link(m)
        m.location = (A + B) / 2; m.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        m.scale = (thick, thick, d.length); return m
    def dup(o, loc, scale=(1, 1, 1), rot=(0, 0, 0)):
        m = o.copy(); m.data = o.data.copy() if o.type == 'MESH' else None; link(m); m.location = loc; m.scale = scale; m.rotation_euler = rot
        for c in o.children:
            cm = c.copy(); cm.data = c.data.copy(); link(cm); cm.parent = m; cm.matrix_parent_inverse = c.matrix_parent_inverse.copy(); cm.location = c.location
        return m
    body_z = 0.17
    dup(tor, (0, 0, body_z + 0.1)); dup(pel, (0, 0, 0.175)); dup(head, (0, -0.012, body_z + 0.245), (1.15, 1.15, 1.15))
    for s in (-1, 1):
        S = (s * 0.14, 0, body_z + 0.175); E = (s * 0.215, -0.03, 0.2); H = (s * 0.215, -0.075, 0.075)
        dup(sh_st, S, (1.12 * s, 1.12, 1.12)); dup(sh_dk, S, (1.12 * s, 1.12, 1.12))
        place_limb(limb_up, S, E, 0.118, 'ua%d' % s); place_limb(limb_low, E, H, 0.1, 'la%d' % s)
        dup(fist, H, (0.15, 0.135, 0.14))
        Hp = (s * 0.065, 0, 0.17); K = (s * 0.075, -0.05, 0.09); Fp = (s * 0.065, -0.012, 0.02)
        place_limb(limb_up, Hp, K, 0.12, 'ul%d' % s); place_limb(limb_low, K, Fp, 0.1, 'll%d' % s)
        dup(foot, (s * 0.065, -0.03, 0.02), (0.115, 0.17, 0.06))
    for o in parts: o.location = (9, 9, 9)
    bpy.ops.object.camera_add(location=(0, 0, 0)); cam = bpy.context.object; scene.camera = cam
    a = ANGLE; cam.location = (math.sin(a) * 1.15, -math.cos(a) * 1.15, 0.3)
    cam.rotation_euler = (Vector((0, 0, 0.26)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 50
    def light(name, kind, loc, energy, color):
        ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color; ld.size = 1.5
        lo = bpy.data.objects.new(name, ld); lo.location = loc; coll.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 0.25)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', 'AREA', (-1.2, -1.6, 1.6), 90, (1, 0.93, 0.85)); light('rim', 'AREA', (1.4, 1.0, 1.0), 60, (0.5, 0.6, 1.0)); light('fill', 'AREA', (1.0, -1.3, 0.2), 40, (1, 0.7, 0.5))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.03, 0.04, 0.1, 1); scene.world = w
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 48; scene.cycles.use_denoising = False; scene.cycles.device = 'CPU'
    scene.render.resolution_x = 700; scene.render.resolution_y = 800; scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
else:
    kw = dict(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, use_selection=False, export_cameras=False, export_lights=False)
    try: bpy.ops.export_scene.gltf(export_vertex_color='ACTIVE', **kw)
    except TypeError: bpy.ops.export_scene.gltf(**kw)
    print('exported', OUT)
