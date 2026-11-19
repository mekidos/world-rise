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
M_SHINE = mat('Shine', (1, 1, 1), 0.1, 0, (1, 1, 1), 3.0)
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

# ---------------------------------------------------------------- v2: the head with a HUGE mouth, five big eyes spread over the head, tentacles that reach down and curl round the globe
HEAD_C = Vector((0.0, 0.0, 0.0)); HEAD_R = Vector((1.55, 1.1, 1.2))
CUTY = -0.66
body = uvsphere('Body', (0.15, 0.95, 0.25), (1.5, 1.3, 1.25), M_BODY, 64, 40)
noise_displace(body, 0.08, 0.9)
me = bpy.data.meshes.new('Head'); bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=72, v_segments=44, radius=1.0)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y * HEAD_R.y < CUTY], context='VERTS')
bm.to_mesh(me); bm.free()
head = link(bpy.data.objects.new('Head', me)); head.location = HEAD_C; head.scale = HEAD_R; finish(head, M_BODY)
noise_displace(head, 0.05, 0.7, 1)
# the cut ring of the head: where the lips sit
k = math.sqrt(1 - (CUTY / HEAD_R.y) ** 2)
RX = HEAD_R.x * k * 0.99; RZ = HEAD_R.z * k * 0.99; MY = CUTY - 0.02; ZC = 0.0
# throat: a dark funnel going back into the head
throat_me = bpy.data.meshes.new('Throat'); bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=48, radius1=0.35, radius2=1.0, depth=1.5)
bm.to_mesh(throat_me); bm.free()
throat = link(bpy.data.objects.new('Throat', throat_me)); throat.location = (0, MY + 0.55, 0); throat.rotation_euler = (math.pi / 2, 0, 0)
throat.scale = (RX * 0.98, RZ * 0.98, 1.0)       # (the cone's own X / Y become the width / height of the opening)
finish(throat, M_THROAT)

def arc(a0, a1, n=48, grow=1.0, thick=0.2):
    pts = []; rad = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        pts.append((math.cos(a) * RX * grow, MY - 0.03 * math.sin(a) ** 2, math.sin(a) * RZ * grow))
        t = i / n; rad.append(thick * (0.8 + 0.2 * math.sin(math.pi * t)))
    return pts, rad
up_pts, up_r = arc(-0.05 * math.pi, 1.05 * math.pi)
upper = tube('UpperLip', up_pts, up_r, M_LIP, 6)
jaw = empty('Jaw', (0, MY + 0.8, -0.05))
lo_pts, lo_r = arc(1.05 * math.pi, 1.95 * math.pi)
lower = tube('LowerLip', lo_pts, lo_r, M_LIP, 6, parent=jaw)

# ---------------------------------------------------------------- many big teeth
def tooth_row(prefix, a0, a1, n, upper_row, parent=None):
    out = []
    for i in range(n):
        t = i / (n - 1); a = a0 + (a1 - a0) * t
        fang = (i in (2, n - 3)) if upper_row else (i in (1, n - 2, n // 2))
        L = (1.0 if fang else 0.5 + 0.22 * math.sin(t * math.pi)) * (0.85 + 0.3 * random.random()); r = (0.16 if fang else 0.11) * (0.9 + 0.2 * random.random())
        px = math.cos(a) * (RX - 0.16); pz = math.sin(a) * (RZ - 0.16); py = MY + 0.05
        inward = (Vector((0, MY + 0.2, 0)) - Vector((px, py, pz))).normalized()
        dirv = (inward * 0.5 + Vector((0, 0.15, -1.0 if upper_row else 1.0))).normalized()
        base = Vector((px, py, pz)); out.append(cone(prefix + str(i), base, base + dirv * L, r, M_TOOTH))
    row = join(out, prefix + 's')
    if parent: setparent(row, parent)
    return row
tooth_row('TopTooth', 0.08 * math.pi, 0.92 * math.pi, 13, True)
tooth_row('LowTooth', 1.08 * math.pi, 1.92 * math.pi, 12, False, jaw)

# ---------------------------------------------------------------- tongue (big, hanging out over the lower lip)
tp = []; tr = []
for i in range(34):
    t = i / 33
    tp.append((0.08 * math.sin(t * 5), MY + 0.9 - 1.9 * t, -0.35 - 0.25 * t - 0.45 * t ** 3))
    tr.append(0.5 * (0.9 + 0.1 * math.sin(t * 3)) * (1 - 0.4 * t ** 3))
tongue = tube('Tongue', tp, tr, M_TONGUE, 6, parent=jaw, origin=tp[0])
tongue.scale = (1.15, 1.0, 0.55)

# ---------------------------------------------------------------- five big eyes, well apart, on stalks over the mouth
eyes = []
for i in range(5):
    u = (i - 2) / 2.0
    d = Vector((u * 1.05, -0.55, 0.95 - 0.35 * u * u)).normalized()
    kk = 1.0 / math.sqrt((d.x / HEAD_R.x) ** 2 + (d.y / HEAD_R.y) ** 2 + (d.z / HEAD_R.z) ** 2)
    pos = HEAD_C + Vector((d.x * kk, d.y * kk, d.z * kk)) + Vector((0, -0.05, 0.1))
    fwd = Vector((u * 0.35, -1.0, 0.25)).normalized()          # the eyes look forward, a little outwards
    re = 0.30 - 0.06 * abs(u) ** 1.2
    e = empty('Eye_%d' % i, pos)
    uvsphere('Stalk%d' % i, pos - fwd * 0.02, (re * 1.16,) * 3, M_STALK, 28, 16, e)
    uvsphere('Ball%d' % i, pos + fwd * (re * 0.3), (re,) * 3, M_IRIS, 32, 20, e)
    pup = uvsphere('Pupil%d' % i, pos + fwd * (re * 1.27), (re * 0.17, re * 0.05, re * 0.72), M_PUPIL, 16, 10, e)
    pup.rotation_euler = fwd.to_track_quat('Y', 'Z').to_euler()
    uvsphere('Shine%d' % i, pos + fwd * (re * 1.0) + Vector((-re * 0.35, 0, re * 0.4)), (re * 0.13,) * 3, M_SHINE, 12, 8, e)
    eyes.append(e)

# ---------------------------------------------------------------- tentacles: down and round the globe (the globe is BELOW the monster; the camera looks from the front, -Y)
def tentacle(idx, root, side, K, L, thick, fwd_amt):
    N = 72; pts = []; rad = []; tang = []
    out = Vector((side, 0, 0)); down = Vector((0, 0, -1)); fwd = Vector((0, -1, 0))
    pos = Vector(root); ds = L / N
    for i in range(N + 1):
        s = i / N; th = 0.5 + K * (s ** 1.6)
        tg = (out * math.cos(th) + down * math.sin(th) + fwd * fwd_amt * (1 - s * 0.4)).normalized()
        nrm = (out * (-math.sin(th)) + down * math.cos(th)).normalized()     # the inner side of the bend
        pts.append(pos.copy()); rad.append(thick * ((1 - s) ** 0.8 * 0.97 + 0.03)); tang.append((tg, nrm))
        pos = pos + tg * ds
    t = tube('Tent_%d' % idx, pts, rad, M_TENT, 5, origin=root)
    extra = []; j = 4
    while j < N - 3:
        s = j / N; p = pts[j]; n = tang[j][1] * 0.8 + fwd * 0.5; n = n.normalized(); r = rad[j]
        if r > 0.04:
            for (cr1, cr2, dep, off, m_) in ((0.78, 0.62, 0.42, 0.92, M_SUCK), (0.42, 0.3, 0.14, 1.14, M_BODY)):
                me2 = bpy.data.meshes.new('s'); bm = bmesh.new()
                bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=r * cr1, radius2=r * cr2, depth=r * dep)
                bm.to_mesh(me2); bm.free()
                so = link(bpy.data.objects.new('S', me2)); so.location = p + n * (r * off)
                so.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); finish(so, m_); extra.append(so)
        j += 3 if s < 0.6 else 2
    join([t] + extra, 'Tent_%d' % idx)
    return t
specs = [  # root, side, total curl, length, thickness, forward share
    ((1.3, 0.1, -0.35), 1, 3.6, 5.2, 0.42, 0.45), ((-1.3, 0.1, -0.35), -1, 3.6, 5.2, 0.42, 0.45),
    ((1.0, 0.8, -0.7), 1, 3.9, 4.6, 0.36, 0.7), ((-1.0, 0.8, -0.7), -1, 3.9, 4.6, 0.36, 0.7),
    ((0.55, 1.3, -0.5), 1, 3.3, 4.2, 0.32, 0.9), ((-0.55, 1.3, -0.5), -1, 3.3, 4.2, 0.32, 0.9)]
for i, sp in enumerate(specs):
    tentacle(i, *sp)

jaw.rotation_euler = (0.38, 0, 0)      # the mouth is open in the finished pose (the game moves the jaw)
mc = empty('MouthCenter', (0, MY, 0))

# ---------------------------------------------------------------- export / preview
bpy.context.view_layer.update()
if PREVIEW:
    bpy.ops.object.camera_add(location=(0, 0, 0)); cam = bpy.context.object; scene.camera = cam
    a = ANGLE; cam.location = (math.sin(a) * 11.0, -math.cos(a) * 11.0, 1.4)
    direction = Vector((0, 0, -1.2)) - cam.location; cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 40
    def light(name, kind, loc, energy, color):
        ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = color; ld.size = 5
        lo = bpy.data.objects.new(name, ld); lo.location = loc; coll.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', 'AREA', (-5, -8, 7), 900, (1, 0.9, 0.85)); light('rim', 'AREA', (7, 4, 4), 900, (0.4, 0.5, 1.0)); light('fill', 'AREA', (4, -6, -2), 300, (1, 0.4, 0.7))
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.03, 0.09, 1); scene.world = w
    # a stand-in for the globe, to judge the grip of the tentacles
    gl = uvsphere('Globe', (0, -0.6, -4.3), (2.8, 2.8, 2.8), mat('g', (0.1, 0.3, 0.6), 0.5), 48, 24)
    scene.render.engine = 'CYCLES'; scene.cycles.samples = 40; scene.cycles.use_denoising = False; scene.cycles.device = 'CPU'
    scene.render.resolution_x = 700; scene.render.resolution_y = 900; scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
else:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, use_selection=False, export_cameras=False, export_lights=False)
    print('exported', OUT)
