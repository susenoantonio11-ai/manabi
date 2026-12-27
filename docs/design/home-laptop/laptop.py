# Laptop beranda, rancangan sendiri tanpa merek, dirender Blender Cycles (pip install bpy).
# Pakai: python laptop.py besar.png 1800 40 layar.jpg 22   lalu   python laptop.py kecil.png 1200 40 layar.jpg 10   lalu   python potong.py
# layar.jpg = satu gambar videonya, hanya untuk pantulan cahaya di badan laptop.
import bpy, bmesh, math, sys, json
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
out, W, S, IMG = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def lin(h): return tuple(((c/12.92) if c <= .04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2], 16)/255 for i in (0, 2, 4))) + (1,)
def mat(n, col, metal=0, rough=.5, **k):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m
ALU = mat('alu', 'd3d8e2', 1, .36); DARK = mat('dark', '0b0d12', 0, .5); KEY = mat('key', '14171f', 0, .42); WELL = mat('well', '4d5463', 1, .45)
GLASS = mat('glass', '040507', 0, .06); PAD = mat('pad', 'b4bccb', 1, .42); LEG = mat('leg', 'dfe5f2', 0, .5, Emission_Color=(1, 1, 1, 1), Emission_Strength=.35)
def slab(w, d, h, r, m, at=(0, 0, 0), bev=.012, parent=None, seg=14):
    bm = bmesh.new(); vs = []
    for cx, cy, a0 in ((w/2-r, d/2-r, 0), (-w/2+r, d/2-r, 90), (-w/2+r, -d/2+r, 180), (w/2-r, -d/2+r, 270)):
        for i in range(seg+1):
            a = math.radians(a0+90*i/seg); vs.append(bm.verts.new((cx+r*math.cos(a), cy+r*math.sin(a), 0)))
    f = bm.faces.new(vs); g = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[e for e in g['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('s', me); sc.collection.objects.link(o)
    me.materials.append(m); o.location = at
    for p in me.polygons: p.use_smooth = True
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50); b.harden_normals = True
    if parent: o.parent = parent
    return o
T = .078
slab(3, 1.98, T, .11, ALU, (0, -.99, .03), .016)
for x in (-1.25, 1.25):
    for y in (-.2, -1.8): slab(.16, .1, .031, .045, DARK, (x, y, 0), 0)
Z = .03+T
# papan ketik: cekungan gelap dan tombol
kw, kd = 2.62, 1.02; ky = -.72
slab(kw+.05, kd+.05, .002, .05, WELL, (0, ky, Z), 0); slab(kw+.02, kd+.02, .0025, .04, DARK, (0, ky, Z), 0)
rows = [[1.3]+[1]*12+[1.3], [1]*13+[1.6], [1.6]+[1]*13, [1.85]+[1]*11+[1.75], [2.35]+[1]*10+[2.25], [1, 1, 1, 1.3, 5.2, 1.3, 1, 1, 1, 1]]
LET = ['', '`1234567890-=', ' QWERTYUIOP[]\\', ' ASDFGHJKL;\'', ' ZXCVBNM,./', '']
gap = .026; y = ky+kd/2
for r, row in enumerate(rows):
    h = .112 if r == 0 else (kd-.112-gap*7)/5; y -= gap*(.5 if r == 0 else 1); u = (kw-gap*(len(row)+1))/sum(row); x = -kw/2+gap
    for i, k in enumerate(row):
        slab(u*k, h, .017, .018, KEY, (x+u*k/2, y-h/2, Z+.002), .004, seg=4)
        ch = LET[r][i] if i < len(LET[r]) else ' '
        if ch != ' ':
            tc = bpy.data.curves.new('t', 'FONT'); tc.body = ch; tc.size = .062; tc.align_x = tc.align_y = 'CENTER'; tc.materials.append(LEG)
            to = bpy.data.objects.new('t', tc); sc.collection.objects.link(to); to.location = (x+u*k/2, y-h/2, Z+.0194)
        x += u*k+gap
    y -= h
slab(1.16, .6, .0012, .035, DARK, (0, -1.6, Z-.0002), 0); slab(1.15, .59, .0022, .032, PAD, (0, -1.6, Z), 0)
slab(.42, .05, .02, .02, DARK, (0, -1.985, Z-.012), 0)
for i, (yy, ln) in enumerate(((-.3, .13), (-.52, .13), (-.76, .07))):
    o = slab(ln, .036, .012, .0179, DARK, (-1.4935, yy, .03+T/2), 0); o.rotation_euler = (math.pi/2, 0, -math.pi/2)
# layar
LW, SW = 3, 2.89; SH = SW*9/16; B = .055; LH = SH+B+.125; TILT = 14
piv = bpy.data.objects.new('piv', None); sc.collection.objects.link(piv); piv.location = (0, -.03, Z+.012); piv.rotation_euler = (math.radians(90-TILT), 0, 0)
slab(LW, LH, .045, .11, ALU, (0, LH/2, -.045), .014, piv)
slab(LW-.03, LH-.03, .004, .098, GLASS, (0, LH/2, 0), .001, piv)
hg = slab(2.3, .07, .07, .034, DARK, (0, .0, -.055), 0, piv)
me = bpy.data.meshes.new('scr'); yb = .125
me.from_pydata([(-SW/2, yb, .0052), (SW/2, yb, .0052), (SW/2, yb+SH, .0052), (-SW/2, yb+SH, .0052)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
scr = bpy.data.objects.new('scr', me); sc.collection.objects.link(scr); scr.parent = piv
m = bpy.data.materials.new('scr'); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
e = n.nodes.new('ShaderNodeEmission'); t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(IMG); o = n.nodes.new('ShaderNodeOutputMaterial')
n.links.new(t.outputs[0], e.inputs[0]); n.links.new(e.outputs[0], o.inputs[0]); e.inputs[1].default_value = 1; me.materials.append(m)
# lantai penangkap bayangan, cahaya, kamera
bpy.ops.mesh.primitive_plane_add(size=40); fl = bpy.context.object; fl.data.materials.append(mat('floor', 'ffd45e', 0, .9)); fl.is_shadow_catcher = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .95, .86, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
def area(at, to, sx, sy, p, c=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = p; l.color = c; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o)
    o.location = at; o.rotation_euler = (Vector(to)-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
area((-3.5, -2.5, 5.5), (0, -.8, 0), 3, 3, 330); area((4.5, 1.5, 4), (0, -.6, .5), 1.2, 4, 170, (1, .97, .92)); area((-5, -1, 1.2), (0, -1, .3), .6, 3, 45, (.86, .92, 1))
cam = bpy.data.cameras.new('c'); cam.lens = 104; c = bpy.data.objects.new('c', cam); sc.collection.objects.link(c); sc.camera = c
AZ, EL, D = math.radians(float(sys.argv[5])), math.radians(9.5), 13
tgt = Vector((.08, -.62, .78)); c.location = tgt+Vector((-math.sin(AZ)*math.cos(EL), -math.cos(AZ)*math.cos(EL), math.sin(EL)))*D
c.rotation_euler = (tgt-c.location).to_track_quat('-Z', 'Y').to_euler()
r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = S; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; r.film_transparent = True
r.resolution_x = W; r.resolution_y = int(W*.66); r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; r.filepath = out
bpy.context.view_layer.update()
q = [world_to_camera_view(sc, c, scr.matrix_world @ v.co) for v in me.vertices]
# Letak layar dilihat dari kamera (y ke bawah), untuk transform CSS: pojok kiri atas, arah kanan, arah bawah
inv = c.matrix_world.normalized().inverted(); v = [inv @ (scr.matrix_world @ x.co) for x in me.vertices]; flip = lambda a: [a.x, -a.y, a.z]
pose = {'f': cam.lens/36*W, 'sw': SW, 'tl': flip(v[3]), 'u': flip((v[2]-v[3]).normalized()), 'v': flip((v[0]-v[3]).normalized())}
json.dump({'w': W, 'h': r.resolution_y, 'pose': pose, 'corners_bl_br_tr_tl': [[p.x*W, (1-p.y)*r.resolution_y] for p in q]}, open(out[:-4]+'.json', 'w'))
if S: bpy.ops.render.render(write_still=True)  # 0 sampel = hanya menghitung letak layar
