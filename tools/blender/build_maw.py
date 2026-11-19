# Builds the new "Schlund" (maw) monster for World Rise with Blender:
#   blender -b -P tools/blender/build_maw.py -- <out.glb> [preview.png] [angle]
# Looks like the reference picture: a big glossy crimson body, a huge toothy mouth with lips and a long tongue, a row of golden eyes on top
# and eight curled tentacles with suckers. Parts that the game animates have their own names:
#   Jaw (lower lip, lower teeth, tongue: hinge at the back of the mouth), Eye_0..Eye_6, Tent_0..Tent_7, MouthCenter.
import bpy, bmesh, math, sys, random
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'maw.glb'
PREVIEW = argv[1] if len(argv) > 1 else None
ANGLE = float(argv[2]) if len(argv) > 2 else 0.0
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.35, coat=0.0, emit=None, emit_strength=0.0, metallic=0.0, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    for k in ('Coat Weight', 'Clearcoat'):
        if k in b.inputs: b.inputs[k].default_value = coat; break
    for k in ('Coat Roughness', 'Clearcoat Roughness'):
        if k in b.inputs: b.inputs[k].default_value = 0.08; break
    if emit is not None:
        for k in ('Emission Color', 'Emission'):
            if k in b.inputs: b.inputs[k].default_value = (*emit, 1); break
        if 'Emission Strength' in b.inputs: b.inputs['Emission Strength'].default_value = emit_strength
    m.use_backface_culling = False
    return m

M_BODY = mat('Flesh', (0.34, 0.008, 0.07), 0.3, 0.7)
M_LIP = mat('Lip', (0.55, 0.008, 0.06), 0.2, 0.9)
M_THROAT = mat('Throat', (0.12, 0.0, 0.03), 0.5, 0.0, (0.25, 0.0, 0.06), 0.35)
M_TOOTH = mat('Tooth', (0.96, 0.88, 0.70), 0.32, 0.4)
M_TONGUE = mat('Tongue', (0.8, 0.22, 0.36), 0.4, 0.4)
M_STALK = mat('EyeStalk', (0.30, 0.01, 0.07), 0.3, 0.8)
M_IRIS = mat('Iris', (0.95, 0.28, 0.0), 0.15, 1.0, (1.0, 0.25, 0.0), 0.9)
M_PUPIL = mat('Pupil', (0.0, 0.0, 0.0), 0.2)
M_TENT = mat('Tentacle', (0.38, 0.012, 0.09), 0.28, 0.8)
M_SUCK = mat('Sucker', (0.85, 0.38, 0.5), 0.3, 0.4)

# ---------------------------------------------------------------- helpers
def link(o):
    coll.objects.link(o); return o

def finish(o, material, smooth=True):
    if material is not None:
        o.data.materials.clear(); o.data.materials.append(material)
    if smooth:
        try: o.data.shade_smooth()
        except Exception:
            for p in o.data.polygons: p.use_smooth = True
    return o

def uvsphere(name, loc, radii, material, seg=48, ring=24, parent=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1.0)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.scale = radii
    finish(o, material)
    if parent: setparent(o, parent)
    return o

def setparent(o, p):
    o.parent = p; o.matrix_parent_inverse = p.matrix_world.inverted()

def empty(name, loc, parent=None):
    e = link(bpy.data.objects.new(name, None)); e.location = loc; e.empty_display_type = 'PLAIN_AXES'
    bpy.context.view_layer.update()
    if parent: setparent(e, parent)
    return e

def cone(name, base, tip, r, material, parent=None, verts=14):
    base = Vector(base); tip = Vector(tip); d = tip - base; L = d.length
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=0.0, depth=L)
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = (base + tip) / 2
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    finish(o, material)
    if parent: setparent(o, parent)
    return o

def tube(name, pts, radii, material, bevel_res=4, parent=None, origin=None):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True; cu.resolution_u = 3
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    org = Vector(origin) if origin is not None else Vector((0, 0, 0))
    for i, (p, r) in enumerate(zip(pts, radii)):
        q = Vector(p) - org; sp.points[i].co = (q.x, q.y, q.z, 1.0); sp.points[i].radius = r
    co = bpy.data.objects.new(name + '_curve', cu); link(co); co.location = org
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(co.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(co); bpy.data.curves.remove(cu)
    o = link(bpy.data.objects.new(name, me)); o.location = org
    finish(o, material)
    if parent: setparent(o, parent)
    return o

def join(objs, name):
    # many small objects become one mesh (fewer draw calls, and the game breaks it into fewer pieces)
    base = objs[0]
    with bpy.context.temp_override(active_object=base, selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    base.name = name; return base

def noise_displace(o, strength, size, subdiv=2):
    if subdiv:
        s = o.modifiers.new('sub', 'SUBSURF'); s.levels = subdiv; s.render_levels = subdiv
    tex = bpy.data.textures.new(o.name + '_n', 'CLOUDS'); tex.noise_scale = size
    d = o.modifiers.new('disp', 'DISPLACE'); d.texture = tex; d.strength = strength; d.mid_level = 0.5

# ---------------------------------------------------------------- the body and the head
ZC = 0.95                      # height of the mouth centre
HEAD_C = Vector((0.0, -0.05, ZC)); HEAD_R = Vector((1.0, 0.82, 0.84))
body = uvsphere('Body', (0.62, 0.75, ZC + 0.22), (1.12, 1.0, 1.0), M_BODY, 64, 40)
noise_displace(body, 0.07, 0.9)
# the head: an ellipsoid whose front is cut away (the mouth opening)
me = bpy.data.meshes.new('Head'); bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1.0)
bm.verts.ensure_lookup_table()
cut = [v for v in bm.verts if v.co.y * HEAD_R.y + HEAD_C.y < -0.52]
bmesh.ops.delete(bm, geom=cut, context='VERTS')
bm.to_mesh(me); bm.free()
head = link(bpy.data.objects.new('Head', me)); head.location = HEAD_C; head.scale = HEAD_R; finish(head, M_BODY)
noise_displace(head, 0.05, 0.7, 1)
# throat: a dark funnel going back into the head
throat_me = bpy.data.meshes.new('Throat'); bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=40, radius1=0.22, radius2=0.7, depth=1.0)
bm.to_mesh(throat_me); bm.free()
throat = link(bpy.data.objects.new('Throat', throat_me)); throat.location = (0, -0.05, ZC); throat.rotation_euler = (math.pi / 2, 0, 0)
throat.scale = (1.0, 1.0, 1.0)
finish(throat, M_THROAT)
# the cone runs along Z: after turning it by 90 degrees about X its wide end (+Z) points to -Y: the opening

# ---------------------------------------------------------------- lips (arcs of a thick tube)
MY = -0.56; RX = 0.80; RZ = 0.64
def arc(a0, a1, n=40, grow=1.0):
    pts = []; rad = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        pts.append((math.cos(a) * RX * grow, MY - 0.02 * math.sin(a) ** 2, ZC + math.sin(a) * RZ * grow))
        t = i / n; rad.append(0.13 * (0.78 + 0.22 * math.sin(math.pi * t)))
    return pts, rad
up_pts, up_r = arc(-0.04 * math.pi, 1.04 * math.pi)
upper = tube('UpperLip', up_pts, up_r, M_LIP, 5)
jaw = empty('Jaw', (0, MY + 0.55, ZC - 0.08))
lo_pts, lo_r = arc(1.04 * math.pi, 1.96 * math.pi)
lower = tube('LowerLip', lo_pts, lo_r, M_LIP, 5, parent=jaw)

# ---------------------------------------------------------------- teeth
def tooth_row(prefix, a0, a1, n, upper_row, parent=None):
    out = []
    for i in range(n):
        t = i / (n - 1); a = a0 + (a1 - a0) * t
        big = (i in (2, n - 3)) if upper_row else (i in (1, n - 2))
        L = (0.62 if big else 0.32) * (0.8 + 0.4 * random.random()); r = (0.1 if big else 0.07) * (0.85 + 0.3 * random.random())
        px = math.cos(a) * (RX - 0.1); pz = ZC + math.sin(a) * (RZ - 0.1); py = MY + 0.02
        centre = Vector((0, MY + 0.05, ZC)); inward = (centre - Vector((px, py, pz))).normalized()
        dirv = (inward * 0.55 + Vector((0, 0.12, -0.9 if upper_row else 0.9))).normalized()
        base = Vector((px, py, pz)); tip = base + dirv * L
        out.append(cone(prefix + str(i), base, tip, r, M_TOOTH))
    row = join(out, prefix + 's')
    if parent: setparent(row, parent)
    return row
tooth_row('TopTooth', 0.12 * math.pi, 0.88 * math.pi, 9, True)
tooth_row('LowTooth', 1.14 * math.pi, 1.86 * math.pi, 8, False, jaw)

# ---------------------------------------------------------------- tongue
tp = []; tr = []
for i in range(32):
    t = i / 31
    tp.append((0.05 * math.sin(t * 6) + 0.10 * t, MY + 0.55 - 1.25 * t, ZC - 0.30 - 0.22 * t - 0.28 * math.sin(t * math.pi) * 0.3 - 0.35 * t ** 3))
    tr.append(0.30 * (0.9 + 0.1 * math.sin(t * 3)) * (1 - 0.45 * t ** 3))
tongue = tube('Tongue', tp, tr, M_TONGUE, 6, parent=jaw, origin=tp[0])
tongue.scale = (1.2, 1.0, 0.6)


# ---------------------------------------------------------------- eyes
eyes = []
for i in range(7):
    u = (i - 3) / 3.0
    d = Vector((u * 0.9, -0.85 + 0.15 * abs(u), 0.62 - 0.22 * u * u)).normalized()
    k = 1.0 / math.sqrt((d.x / HEAD_R.x) ** 2 + (d.y / HEAD_R.y) ** 2 + (d.z / HEAD_R.z) ** 2)
    pos = HEAD_C + Vector((d.x * k, d.y * k, d.z * k)) + Vector((0, -0.02, 0.02))
    nrm = Vector((d.x / HEAD_R.x ** 2, d.y / HEAD_R.y ** 2, d.z / HEAD_R.z ** 2)).normalized()
    re = 0.20 - 0.045 * abs(u) ** 1.3
    e = empty('Eye_%d' % i, pos)
    st = uvsphere('Stalk%d' % i, pos + nrm * (-0.03), (re * 1.22,) * 3, M_STALK, 24, 14, e)
    ball = uvsphere('Ball%d' % i, pos + nrm * (re * 0.35), (re,) * 3, M_IRIS, 28, 18, e)
    pup = uvsphere('Pupil%d' % i, pos + nrm * (re * 1.30), (re * 0.14, re * 0.05, re * 0.6), M_PUPIL, 16, 10, e)
    pup.rotation_euler = nrm.to_track_quat('Y', 'Z').to_euler()
    eyes.append(e)

# ---------------------------------------------------------------- tentacles
def tentacle(idx, phi, K, L, scale_r, flip=1):
    u = Vector((math.cos(phi), math.sin(phi), 0)); v = Vector((0, 0, 1))
    root = Vector((math.cos(phi) * 0.95 * 1.1 + 0.55, math.sin(phi) * 0.95 + 0.75, 0.55)) if abs(math.sin(phi)) < 0.99 else Vector((0.55, 0.75, 0.55))
    root = Vector((0.5 + math.cos(phi) * 1.0, 0.5 + math.sin(phi) * 0.85, 0.5))
    N = 64; pts = []; rad = []; tang = []
    pos = root.copy(); th = -0.85
    ds = L / N
    for i in range(N + 1):
        s = i / N
        th = -0.85 + K * (s ** 1.9)
        pts.append(pos.copy()); rad.append(scale_r * ((1 - s) ** 0.85 * 0.97 + 0.03))
        tg = u * math.cos(th) + v * math.sin(th) * flip
        tang.append((tg, u * (-math.sin(th)) + v * math.cos(th) * flip))
        pos = pos + tg * ds
    rad = [x * 1.22 for x in rad]
    t = tube('Tent_%d' % idx, pts, rad, M_TENT, 4, origin=root)
    # suckers on the inner side of the curl
    extra = []
    j = 5
    while j < N - 4:
        s = j / N; p = pts[j]; n = tang[j][1] * (1 if flip > 0 else 1); r = rad[j]
        if r > 0.03:
            me = bpy.data.meshes.new('suck'); bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=r * 0.78, radius2=r * 0.62, depth=r * 0.42)
            bm.to_mesh(me); bm.free()
            so = link(bpy.data.objects.new('Suck_%d_%d' % (idx, j), me)); so.location = p + n * (r * 0.92)
            so.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); finish(so, M_SUCK)
            # inner dark dimple
            me2 = bpy.data.meshes.new('dimple'); bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=r * 0.42, radius2=r * 0.3, depth=r * 0.14)
            bm.to_mesh(me2); bm.free()
            do = link(bpy.data.objects.new('Dim_%d_%d' % (idx, j), me2)); do.location = p + n * (r * 1.14)
            do.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); finish(do, M_BODY)
            bpy.context.view_layer.update()
            extra += [so, do]
        j += 3 if s < 0.6 else 2
    join([t] + extra, 'Tent_%d' % idx)
    return t

specs = [  # direction angle (0 = right), total curl, length, thickness, curl side
    (0.15, 5.6, 4.6, 0.30, 1), (0.85, 5.0, 4.0, 0.27, 1), (2.3, 5.0, 4.0, 0.27, 1), (3.0, 5.6, 4.6, 0.30, 1),
    (-0.45, 5.2, 4.0, 0.26, 1), (-2.7, 5.2, 4.0, 0.26, 1), (-1.25, 4.4, 3.4, 0.24, 1), (-1.9, 4.4, 3.4, 0.24, 1)]
for i, sp in enumerate(specs):
    tentacle(i, *sp)

jaw.rotation_euler = (0.32, 0, 0)      # the mouth is open in the finished pose (the game moves the jaw)
mc = empty('MouthCenter', (0, MY, ZC))

# ---------------------------------------------------------------- export / preview
bpy.context.view_layer.update()
if PREVIEW:
    bpy.ops.object.camera_add(location=(0, 0, 0)); cam = bpy.context.object; scene.camera = cam
    a = ANGLE; cam.location = (math.sin(a) * 7.0, -math.cos(a) * 7.0, ZC + 1.2)
    direction = Vector((0.3, 0.2, ZC)) - cam.location; cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 42
    def light(name, kind, loc, energy, color):
        ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color
        lo = bpy.data.objects.new(name, ld); lo.location = loc; coll.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', 'AREA', (-4, -6, 6), 500, (1, 0.9, 0.85)); light('rim', 'AREA', (6, 3, 3), 700, (0.4, 0.5, 1.0)); light('fill', 'AREA', (3, -5, 1), 150, (1, 0.4, 0.7))
    for l in bpy.data.lights: l.size = 4
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.03, 0.09, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0; scene.world = w
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 40; scene.cycles.use_denoising = False; scene.cycles.device = 'CPU'
    scene.render.resolution_x = 900; scene.render.resolution_y = 600; scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
else:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, use_selection=False, export_cameras=False, export_lights=False)
    print('exported', OUT)
