# Case 1, scene "Gleis 1" as a paper theatre, built from scratch in Blender.
#
#   blender -b --factory-startup -P build_gleis.py -- --look indigo --out DIR [--scale 50] [--samples 64] [--blend FILE]
#
# The camera looks straight ahead (+Y) with lens shift, so a place in the
# picture (u, v from 0 to 1, origin top left) and a depth d give an exact
# position: X(u, d), Z(v, d). Hotspots come from case.json; objects tagged with
# a hotspot id are projected back and written to <look>.hotspots.json.
import argparse, json, math, os, random, re, sys
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('--look', default='indigo')
ap.add_argument('--out', required=True)
ap.add_argument('--scale', type=int, default=50)
ap.add_argument('--samples', type=int, default=64)
ap.add_argument('--blend')
ap.add_argument('--anim', default='', help='figures to render talking/blinking frames for, e.g. ignaz,edgar')
ap.add_argument('--region', default='', help='render only u0,v0,u1,v1 (0..1), for close-ups')
ap.add_argument('--board', default='', help='second line of the board once repaired, e.g. "AB 22:10"; empty = stuck')
ap.add_argument('--cast', default='priscilla,edgar', help='who stands on the platform besides Ignaz')
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
args.out = os.path.abspath(args.out)  # Blender resolves relative paths differently

HERE = os.path.dirname(os.path.abspath(__file__))
CASE = os.path.join(HERE, '..', '..', '..', '..', 'backend', 'story', 's1-01-zug', 'case.json')
RECTS = {h['id']: h['rect'] for s in json.load(open(CASE, encoding='utf8'))['scenes'] if s['id'] == 'gleis' for h in s['hotspots']}
RECTS['treppe'] = [79, 78, 14, 20]  # new place for the night-train case; case.json still has the old one
random.seed(7)

LOOKS = {
    # Logivilia navy and amber, the friendliest night
    'indigo': dict(sky='#1c1f5c', hill1='#2b2f78', hill2='#20235f', house='#181a4a', wall='#39407f', wains='#2a2e68', trim='#8088c4',
                   floor='#6a6fa8', floor2='#5d629b', loco='#2d6470', wagon='#a2433a', band='#ecd9b0', metal='#23254f', canopy='#262664',
                   wood='#9a6238', case='#a5622c', accent='#f2b544', moon='#f6ecd0', key='#8fa4ff', key_w=700, lamp='#ffb557', lamp_w=1100, fill=0.32, exposure=0.55),
    # Bare cardboard, colour only on what matters
    'karton': dict(sky='#6b5a48', hill1='#8f7759', hill2='#7b654b', house='#5b4a39', wall='#c09a6c', wains='#a07c53', trim='#e6cda3',
                   floor='#cfae80', floor2='#c3a173', loco='#7d6a55', wagon='#b0472f', band='#f0dfbd', metal='#4a3c30', canopy='#5a4635',
                   wood='#8a5c36', case='#b0472f', accent='#f2b544', moon='#f7ecd4', key='#ffe2bd', key_w=520, lamp='#ffc27a', lamp_w=800, fill=0.28, exposure=0.1),
    # Fog and hard light, the most criminal one
    'nebel': dict(sky='#3f5a61', hill1='#4a676d', hill2='#36505a', house='#263b44', wall='#38505a', wains='#263a43', trim='#7f9a9c',
                  floor='#71898c', floor2='#637b7f', loco='#22333b', wagon='#6d3a36', band='#c9c7ae', metal='#17242b', canopy='#17252d',
                  wood='#6b5140', case='#b4672c', accent='#f0b03f', moon='#e9efe2', key='#a8d4d8', key_w=520, lamp='#ffa946', lamp_w=1500, fill=0.22, exposure=0.5),
}
P = LOOKS[args.look]

# ---------------------------------------------------------------- scene, camera
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
LENS_W, ASPECT, HOR, CAM_H = 0.72, 0.625, 0.38, 1.71
W = lambda d: LENS_W * d
X = lambda u, d: (u - 0.5) * W(d)
Z = lambda v, d: CAM_H + (HOR - v) * W(d) * ASPECT

cam = bpy.data.objects.new('Kamera', bpy.data.cameras.new('Kamera'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.location = (0, 0, CAM_H)
cam.rotation_euler = (math.pi / 2, 0, 0)
cam.data.sensor_width, cam.data.lens = 36, 50
cam.data.shift_y = -(0.5 - HOR) * ASPECT
cam.data.dof.use_dof = True
cam.data.dof.focus_distance = 10.8
cam.data.dof.aperture_fstop = 2.4

group = None
def use(name):
    global group
    group = bpy.data.collections.new(name)
    sc.collection.children.link(group)

def add(name, data, tag=None):
    o = bpy.data.objects.new(name, data)
    group.objects.link(o)
    if tag:
        o['hotspot'] = tag
    return o

# ------------------------------------------------------------------- materials
def lin(hexcol, k=1.0):
    c = [int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(min(1, k * (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4)) for x in c) + (1,)

mats = {}
def paper(col, k=1.0, rough=0.9, glow=0.0, bump=0.5):
    key = (col, round(k, 2), rough, glow)
    if key in mats:
        return mats[key]
    m = bpy.data.materials.new(f'Papier {col} {k:.2f}')
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    co = nt.nodes.new('ShaderNodeTexCoord')
    big, fine = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value, fine.inputs['Scale'].default_value = 3, 70
    fine.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .3, .7
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = lin(col, k * .84), lin(col, k * 1.12)
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = bump, .012
    for n in (big, fine):
        nt.links.new(co.outputs['Object'], n.inputs['Vector'])
    nt.links.new(big.outputs[0], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(fine.outputs[0], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rough
    if glow:
        b.inputs['Emission Color'].default_value = lin(col)
        b.inputs['Emission Strength'].default_value = glow
    mats[key] = m
    return m

def beam_material():
    m = bpy.data.materials.new('Lichtkegel')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, mix = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeMixShader')
    tr, em = nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeEmission')
    co, sep, mr = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMapRange')
    em.inputs['Color'].default_value = lin(P['lamp'])
    em.inputs['Strength'].default_value = 0.8
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.0, 0.10
    nt.links.new(co.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m

# ---------------------------------------------------------------------- shapes
def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=.012, tag=None):
    vs = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    me = bpy.data.meshes.new(name)
    me.from_pydata([Vector(v) - c for v in vs], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    me.materials.append(mat)
    o = add(name, me, tag)
    o.location = c
    if bevel:
        b = o.modifiers.new('Kante', 'BEVEL')
        b.width, b.segments = bevel, 2
    return o

def cyl(name, p0, p1, r0, r1, mat, tag=None, n=40, caps=True, smooth=True):
    p0, p1 = Vector(p0), Vector(p1)
    q = (p1 - p0).to_track_quat('Z', 'Y')
    L = (p1 - p0).length
    vs = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in ((r0, 0), (r1, L)) for i in range(n)]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if caps:
        fs += [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    me.materials.append(mat)
    for i, f in enumerate(me.polygons):
        f.use_smooth = smooth and i < n
    o = add(name, me, tag)
    o.location, o.rotation_mode, o.rotation_quaternion = p0, 'QUATERNION', q
    return o

def parse(d):
    """SVG path with absolute M L C Z -> list of [(handle_in, point, handle_out)]."""
    out, cur = [], None
    for cmd, body in re.findall(r'([MLCZ])([^MLCZ]*)', d):
        n = [float(v) for v in re.findall(r'-?\d+\.?\d*', body)]
        pts = list(zip(n[::2], n[1::2]))
        if cmd == 'M':
            cur = [[pts[0]] * 3]
            out.append(cur)
            pts = pts[1:]
            cmd = 'L'
        if cmd == 'L':
            for p in pts:
                cur.append([p] * 3)
        elif cmd == 'C':
            for a, b, p in zip(pts[::3], pts[1::3], pts[2::3]):
                cur[-1] = [cur[-1][0], cur[-1][1], a]
                cur.append([b, p, p])
        elif cmd == 'Z' and len(cur) > 1 and math.dist(cur[0][1], cur[-1][1]) < .01:
            last = cur.pop()
            cur[0] = [last[0], cur[0][1], cur[0][2]]
    return out

def cut(name, d, y, mat, at=(0, 0), s=1.0, thick=.02, tag=None, svg=True):
    """Cut-out sheet standing upright at depth y. SVG units, y pointing down."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.fill_mode, cu.resolution_u = '2D', 'BOTH', 10
    cu.extrude, cu.bevel_depth = thick / 2, min(.004, thick / 5)
    f = (lambda p: (at[0] + p[0] * s, at[1] - p[1] * s, 0)) if svg else (lambda p: (at[0] + p[0] * s, at[1] + p[1] * s, 0))
    for sp in parse(d):
        b = cu.splines.new('BEZIER')
        b.bezier_points.add(len(sp) - 1)
        b.use_cyclic_u = True
        for bp, (h1, p, h2) in zip(b.bezier_points, sp):
            bp.handle_left_type = bp.handle_right_type = 'FREE'
            bp.handle_left, bp.co, bp.handle_right = f(h1), f(p), f(h2)
    cu.materials.append(mat)
    o = add(name, cu, tag)
    o.location = (0, y, 0)
    o.rotation_euler = (math.pi / 2, 0, 0)
    return o

def poly(pts):
    return 'M ' + ' L '.join(f'{x:.4f},{y:.4f}' for x, y in pts) + ' Z'

def ell(cx, cy, rx, ry):
    k = .5523
    return (f'M {cx - rx:.4f},{cy:.4f} C {cx - rx:.4f},{cy - k * ry:.4f} {cx - k * rx:.4f},{cy - ry:.4f} {cx:.4f},{cy - ry:.4f} '
            f'C {cx + k * rx:.4f},{cy - ry:.4f} {cx + rx:.4f},{cy - k * ry:.4f} {cx + rx:.4f},{cy:.4f} '
            f'C {cx + rx:.4f},{cy + k * ry:.4f} {cx + k * rx:.4f},{cy + ry:.4f} {cx:.4f},{cy + ry:.4f} '
            f'C {cx - k * rx:.4f},{cy + ry:.4f} {cx - rx:.4f},{cy + k * ry:.4f} {cx - rx:.4f},{cy:.4f} Z')

def arch(x0, x1, z0, z1):
    r = (x1 - x0) / 2
    return poly([(x0, z0), (x1, z0)] + [((x0 + x1) / 2 + r * math.cos(a), z1 - r * .7 + r * .7 * math.sin(a)) for a in [math.pi * i / 16 for i in range(17)]])

try:
    FONT = bpy.data.fonts.load('C:/Windows/Fonts/georgiab.ttf')
except RuntimeError:
    FONT = None

try:
    BOARD = bpy.data.fonts.load('C:/Windows/Fonts/arialbd.ttf')
except RuntimeError:
    BOARD = None

def text(s, x, y, z, size, mat, rot=0, tag=None, font=None):
    cu = bpy.data.curves.new(s, 'FONT')
    cu.body, cu.size, cu.extrude = s, size, .006
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    if font or FONT:
        cu.font = font or FONT
    cu.materials.append(mat)
    o = add('Text ' + s, cu, tag)
    o.location, o.rotation_euler = (x, y, z), (math.pi / 2, rot, 0)
    return o

def light(kind, name, loc, col, power, target=None, **kw):
    l = bpy.data.lights.new(name, kind)
    l.color, l.energy = lin(col)[:3], power
    for k, v in kw.items():
        setattr(l, k, v)
    o = add(name, l)
    o.location = loc
    if target:
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o

cream, metal, amber = paper('#f1e3c8'), paper(P['metal']), paper(P['accent'])
window_glow = paper('#ffc76b', glow=1.5)

# -------------------------------------------------------------------- backdrop
use('Hintergrund')
box('Himmel', -16, 16, 30, 30.1, -4, 14, paper(P['sky'], glow=.8), 0)
def hills(name, d, base, amp, seed, mat):
    rnd = random.Random(seed)
    a, b = rnd.random() * 6, rnd.random() * 6
    pts = [(x / 4, base + amp * (math.sin(x / 9 + a) + .5 * math.sin(x / 4 + b))) for x in range(-50, 51)]
    cut(name, poly([(-12.5, -5)] + pts + [(12.5, -5)]), d, mat, svg=False, thick=.06)
hills('Huegel hinten', 27, 3.2, .55, 3, paper(P['hill1'], glow=.75))
hills('Huegel vorn', 24, 2.0, .4, 5, paper(P['hill2'], glow=.55))
mx, mz = X(.90, 26), Z(.115, 26)
cut('Mond', ell(mx, mz, .8, .8), 26, paper(P['moon'], glow=1.1), svg=False)
cyl('Mondfaden', (mx, 26, mz + .8), (mx, 26, 14), .012, .012, cream)
for i in range(16):  # stars
    u, v = .605 + i * .0245 + random.uniform(-.006, .006), (.075, .15, .105, .19, .06)[i % 5] + random.uniform(-.012, .012)
    if abs(u - .9) < .065 or abs(u - .79) < .025:
        continue
    sx, sz, r = X(u, 28), Z(v, 28), random.uniform(.06, .13)
    cut(f'Stern {i}', poly([(sx + (r if k % 2 == 0 else r * .4) * math.sin(k * math.pi / 5), sz + (r if k % 2 == 0 else r * .4) * math.cos(k * math.pi / 5)) for k in range(10)]), 28, paper(P['moon'], glow=.9), svg=False)
def house(u, w, h, roof, d, wall, timber, lit):
    x0 = X(u, d)
    fm, tm = paper(wall, glow=.30), paper(timber, glow=.12)
    cut('Haus', poly([(x0, -4), (x0 + w, -4), (x0 + w, h), (x0 + w / 2, h + roof), (x0, h)]), d, fm, svg=False, thick=.12)
    # roof: two boards overlapping the gable, plus a chimney behind
    for sgn in (-1, 1):
        cx, e = x0 + w / 2, .16
        ax, az = cx + sgn * (w / 2 + e), h - e * roof / (w / 2)
        cut('Dach', poly([(cx, h + roof + .02), (cx, h + roof + .17), (ax, az + .13), (ax, az - .02)]), d - .12, tm, svg=False, thick=.2)
    box('Kamin', x0 + w * .70, x0 + w * .70 + .16, d + .1, d + .3, h, h + roof * .95, tm)
    F = d - .09
    def beam(xa, za, xb, zb, t=.03):
        L = math.hypot(xb - xa, zb - za); nx, nz = -(zb - za) / L * t, (xb - xa) / L * t
        cut('Balken', poly([(xa + nx, za + nz), (xb + nx, zb + nz), (xb - nx, zb - nz), (xa - nx, za - nz)]), F, tm, svg=False)
    fl = .95
    for lv in range(3):
        beam(x0, h - lv * fl, x0 + w, h - lv * fl)
    for bx in (x0 + .03, x0 + w / 2, x0 + w - .03):
        beam(bx, h - 2 * fl, bx, h)
    ww, wh = w * .25, .46
    spots = [(x0 + w * q - ww / 2, h - lv * fl - .22 - wh, (lv * 2 + k) in lit) for lv in range(2) for k, q in enumerate((.27, .73))]
    spots.append((x0 + w / 2 - ww * .4, h + .12, 9 in lit))
    for wx, wz, on in spots:
        a = ww if wz < h else ww * .8
        hh = wh if wz < h else wh * .7
        box('Hausfensterrahmen', wx - .035, wx + a + .035, F - .06, F, wz - .035, wz + hh + .035, tm, .004)
        box('Hausfenster', wx, wx + a, F - .08, F - .06, wz, wz + hh, paper('#f5b04e', glow=.9) if on else paper(P['sky'], .45, glow=.1), 0)
        box('Hauskreuz', wx + a / 2 - .012, wx + a / 2 + .012, F - .1, F - .08, wz, wz + hh, tm, 0)
        box('Hauskreuz', wx, wx + a, F - .1, F - .08, wz + hh * .55, wz + hh * .55 + .024, tm, 0)
tim = P['house']
house(.594, 1.05, 2.45, .72, 21.4, P['trim'], tim, (1, 2))
house(.668, 1.10, 2.95, .80, 21.9, P['hill1'], tim, (0, 9))
house(.845, 1.15, 2.75, .75, 21.7, P['trim'], tim, (1,))
house(.925, 1.20, 2.35, .72, 21.3, P['hill1'], tim, (0, 1))
lx, lz = X(.79, 23.4), 4.5
cut('Leuchtturm', poly([(lx - .34, 0), (lx + .34, 0), (lx + .2, lz), (lx - .2, lz)]), 23.4, paper(P['band'], .75, glow=.25), svg=False)
box('Leuchtfeuer', lx - .17, lx + .17, 23.3, 23.5, lz, lz + .36, paper('#ffd98a', glow=5))
cut('Leuchtturmdach', poly([(lx - .28, lz + .36), (lx + .28, lz + .36), (lx, lz + .75)]), 23.3, paper(P['wagon']), svg=False)

# ------------------------------------------------------------- station building
use('Bahnhof')
WD, WE = 18, X(.585, 18)
box('Wand', -8, WE, WD, WD + .3, 0, 7, paper(P['wall']))
box('Sockel', -8, WE + .06, WD - .12, WD, 0, 1.15, paper(P['wains']))
for i in range(28):
    x = -8 + i * .36
    if x < WE:
        box(f'Leiste {i}', x, x + .035, WD - .15, WD - .11, .1, 1.08, paper(P['wall'], .9), .004)
box('Kante', -8, WE + .1, WD - .2, WD, 1.15, 1.25, paper(P['trim']))
box('Pfeiler', WE - .3, WE + .08, WD - .2, WD, 0, 7, paper(P['trim'], .8))
for u0, u1 in ((.222, .292), (.415, .485)):
    a, b = X(u0, WD), X(u1, WD)
    cut('Fensterrahmen', arch(a - .1, b + .1, 1.5, 3.2), WD - .08, paper(P['trim']), svg=False, thick=.08)
    cut('Fensterlicht', arch(a, b, 1.6, 3.1), WD - .14, paper('#e79b45', glow=.55), svg=False)
    m = (a + b) / 2
    box('Sprosse', m - .025, m + .025, WD - .2, WD - .15, 1.6, 3.08, paper(P['trim']))
    box('Sprosse', a, b, WD - .2, WD - .15, 2.35, 2.41, paper(P['trim']))
x, y, w, h = [v / 100 for v in RECTS['tuer']]
a, b, top = X(x + .008, WD), X(x + w, WD), Z(y, WD)
box('Tuerrahmen', a - .15, b, WD - .16, WD, 0, top, paper(P['trim']), tag='tuer')
box('Tuerlicht', a, b - .14, WD - .2, WD - .15, .02, top - .14, paper('#ffb550', glow=1.6), tag='tuer')
box('Tuerfluegel', a - .02, a + .30, WD - .62, WD - .56, .02, top - .16, paper(P['wood'], 1.2, glow=.35), tag='tuer')
sm = X(.052, WD)
box('Schild Wartesaal', sm - .62, sm + .62, WD - .3, WD - .22, top + .1, top + .46, paper(P['canopy']))
text('Wartesaal', sm, WD - .32, top + .27, .215, cream)
cyl('Tuerklinke', (a + .24, WD - .66, 1.0), (a + .24, WD - .62, 1.0), .035, .035, amber, n=16)
x, y, w, h = [v / 100 for v in RECTS['zugbuch']]
kd = WD - .5
a, b, z0, z1 = X(x, kd), X(x + w, kd), Z(y + h, kd), Z(y, kd)
box('Zugbuch Kasten', a, b, kd, WD, z0, z1 - .16, paper(P['wagon']), .03, tag='zugbuch')
cut('Zugbuch Dach', poly([(a - .06, z1 - .16), (b + .06, z1 - .16), ((a + b) / 2, z1 + .02)]), kd + .2, paper(P['wagon'], .75), svg=False, thick=.5, tag='zugbuch')
box('Zugbuch Schlitz', a + .16, b - .16, kd - .02, kd, z1 - .36, z1 - .30, metal, 0)
box('Zugbuch Schild', a + .07, b - .07, kd - .025, kd, z0 + .14, z0 + .42, cream)
text('Fundsachen', (a + b) / 2, kd - .035, z0 + .28, .118, metal)

# -------------------------------------------------------------- platform, track
use('Bahnsteig')
EDGE, TX = 12.1, X(.585, 12.1)
sx0, sy0, sw, sh = [v / 100 for v in RECTS['treppe']]
floor_d = lambda v: CAM_H / ((v - HOR) * W(1) * ASPECT)
S0, S1 = floor_d(sy0 + sh - .015), floor_d(sy0 + .055)
SX0, SX1 = X(sx0 - .005, S0), X(sx0 + sw + .022, S0)
def tiles(x0, x1, y0, y1, t=.92):
    nx, ny = max(1, round((x1 - x0) / t)), max(1, round((y1 - y0) / t))
    dx, dy = (x1 - x0) / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            box('Platte', x0 + i * dx + .012, x0 + (i + 1) * dx - .012, y0 + j * dy + .012, y0 + (j + 1) * dy - .012, -.12, random.uniform(-.006, .006),
                paper(P['floor'] if (i + j) % 2 else P['floor2'], random.choice((.9, 1, 1.08)), .75), .015)
tiles(-7.5, SX0, 4.2, EDGE)
tiles(SX1, 5.5, 4.2, EDGE)
tiles(SX0, SX1, 4.2, S0)
tiles(SX0, SX1, S1, EDGE)
tiles(-7.5, TX, EDGE, WD)
box('Unterbau', -8, TX, EDGE, WD, -1.2, -.13, metal)
box('Bahnsteigkante', TX, 6, EDGE - .3, EDGE, -.1, .03, paper(P['accent'], .85), .01)
box('Gleisbett', TX, 14, EDGE, 20, -.9, -.5, paper(P['hill2']))
for d in (12.75, 13.9):
    box('Schiene', TX + .1, 12, d, d + .08, -.5, -.28, paper('#9a9aa8', rough=.4))
# stairs: entered from the far side, going down towards the viewer
STEPS, RISE = 9, .155
RUN = (S1 - S0) / STEPS
wallm = paper(P['wains'], 1.25)
box('Schacht links', SX0 - .04, SX0, S0, S1, -2, -.02, wallm, 0)
box('Schacht rechts', SX1, SX1 + .04, S0, S1, -2, -.02, wallm, 0)
for i in range(STEPS):
    y1 = S1 - i * RUN
    box(f'Stufe {i}', SX0, SX1, y1 - RUN, y1, -2, -RISE * (i + 1), paper(P['trim'], 1.1 - .06 * i), .01, tag='treppe')
    box(f'Stufenkante {i}', SX0 + .02, SX1 - .02, y1 - RUN - .004, y1 - RUN + .03, -RISE * (i + 1) + .001, -RISE * (i + 1) + .008, paper(P['accent'], .8), 0)
RZ = .70
rail = paper(P['accent'])
RL, RR, RF = SX0 - .07, SX1 + .07, S0 - .07
def fence(p, q, n):
    for i in range(n + 1):
        x_, y_ = p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n
        cyl('Gelaender', (x_, y_, 0), (x_, y_, RZ), .012, .012, metal, n=12)
    for z_, r_, m_ in ((RZ, .024, rail), (.10, .012, metal)):
        cyl('Handlauf', (p[0], p[1], z_), (q[0], q[1], z_), r_, r_, m_, n=16)
fence((RL, S1), (RL, RF), 5)
fence((RR, S1), (RR, RF), 5)
fence((RL, RF), (RR, RF), 5)
# sign on the railing, and the wall below the platform edge at the top step
box('Schacht hinten', SX0, SX1, S1, S1 + .03, -2, -.06, wallm, 0)
smid = (RL + RR) / 2
box('Schild Vorplatz', smid - .36, smid + .36, RF - .035, RF - .015, .40, .60, cream, .006)
text('Vorplatz', smid, RF - .045, .50, .135, metal)
for q in (-.30, .30):
    cyl('Schildschraube', (smid + q, RF - .042, .57), (smid + q, RF - .034, .57), .008, .008, metal, n=10)

def puddle(u, v, rx, ry, seed):
    d = floor_d(v)
    rnd = random.Random(seed)
    pts = [(X(u, d) + rx * r * math.cos(a), d + ry * r * math.sin(a)) for a, r in ((2 * math.pi * i / 22, rnd.uniform(.82, 1.12)) for i in range(22))]
    me = bpy.data.meshes.new('Pfuetze')
    me.from_pydata([(px, py, .012) for px, py in pts], [], [tuple(range(22))])
    me.materials.append(paper(P['sky'], 1.2, rough=.05, bump=.02))
    add('Pfuetze', me)
puddle(.13, .80, .62, .42, 1); puddle(.27, .87, .5, .3, 2); puddle(.60, .89, .62, .34, 3); puddle(.055, .70, .5, .4, 4)

# ----------------------------------------------------------------------- train
use('Zug')
TD = 12.45
u0, v0 = RECTS['zug'][0] / 100, RECTS['zug'][1] / 100
L0, TOP = X(u0, TD), Z(v0, TD)
loco, dark = paper(P['loco']), paper(P['loco'], .6)
BY = TD + .62  # centre line
RAIL = -.28
cyl('Kessel', (L0 + .22, BY, 1.12), (L0 + 1.25, BY, 1.12), .50, .50, loco, tag='zug')
cyl('Rauchkammer', (L0 + .06, BY, 1.12), (L0 + .34, BY, 1.12), .52, .52, metal, tag='zug')
cyl('Rauchkammertuer', (L0 + .02, BY, 1.12), (L0 + .06, BY, 1.12), .40, .44, dark)
for bx_ in (.36, .72, 1.10):
    cyl('Kesselband', (L0 + bx_, BY, 1.12), (L0 + bx_ + .045, BY, 1.12), .512, .512, paper(P['accent']))
cyl('Schornstein', (L0 + .34, BY, 1.58), (L0 + .34, BY, 2.2), .11, .14, metal, tag='zug')
cyl('Schornsteinkranz', (L0 + .34, BY, 2.2), (L0 + .34, BY, 2.31), .20, .175, paper(P['accent']))
cyl('Dampfdom', (L0 + .74, BY, 1.55), (L0 + .74, BY, 1.86), .17, .14, paper(P['accent']))
cyl('Sicherheitsventil', (L0 + 1.0, BY, 1.58), (L0 + 1.0, BY, 1.78), .05, .035, paper(P['accent']), n=20)
cyl('Handstange', (L0 + .30, TD + .14, 1.36), (L0 + 1.2, TD + .14, 1.36), .012, .012, paper('#b9bfc0', rough=.3), n=12)
for q in (L0 + .40, L0 + 1.12):
    cyl('Handstangenhalter', (q, TD + .14, 1.36), (q, TD + .24, 1.36), .010, .010, metal, n=10)
box('Laternenhalter', L0 + .05, L0 + .09, BY - .03, BY + .03, 1.60, 1.70, metal, .004)
cyl('Laterne Lok', (L0 + .0, BY, 1.76), (L0 + .14, BY, 1.76), .085, .085, cream)
box('Laufblech', L0 + .0, L0 + 2.2, TD + .04, TD + 1.2, .56, .62, metal)
box('Rahmen', L0 + .08, L0 + 2.16, TD + .16, TD + 1.08, .22, .56, metal)
box('Pufferbohle', L0 - .03, L0 + .05, TD + .04, TD + 1.2, .34, .62, paper(P['wagon']))
box('Fuehrerhaus', L0 + 1.2, L0 + 1.9, TD + .02, TD + 1.2, .62, 2.12, loco, .03, tag='zug')
box('Fuehrerhaus Fensterrahmen', L0 + 1.34, L0 + 1.76, TD - .005, TD + .02, 1.34, 1.88, paper(P['accent']), .008)
box('Fuehrerhaus Fenster', L0 + 1.38, L0 + 1.72, TD - .015, TD, 1.38, 1.84, paper(P['sky'], .5, rough=.15, bump=.03))
box('Fuehrerhaus Dach', L0 + 1.12, L0 + 2.0, TD - .06, TD + 1.28, 2.12, 2.2, metal, .03)
box('Kohlenkasten', L0 + 1.9, L0 + 2.16, TD + .04, TD + 1.18, .62, 1.22, loco, .02, tag='zug')
for i in range(9):
    cx, r_ = L0 + 1.94 + .022 * i, random.uniform(.05, .08)
    box('Kohle', cx - r_, cx + r_, TD + .1 + .1 * (i % 4), TD + .2 + .1 * (i % 4), 1.18, 1.24 + r_, paper('#1a1a1c', 1, .5), .02).rotation_euler = (.3 * i, .5 * i, .2)

def ring_mesh(name, cx, cy, cz, R, t, mat):
    bpy.ops.mesh.primitive_torus_add(major_radius=R - t, minor_radius=t, major_segments=56, minor_segments=10, location=(cx, cy, cz), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    o.name = name
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    for c in list(o.users_collection):
        c.objects.unlink(o)
    group.objects.link(o)
def wheel(cx, y, R, spokes, mat):
    cz = RAIL + R
    ring_mesh('Radreifen', cx, y, cz, R, .032, paper('#8b9094', rough=.35))
    ring_mesh('Radkranz', cx, y - .005, cz, R - .045, .030, mat)
    for k in range(spokes):
        q = 2 * math.pi * (k + .5) / spokes
        cyl('Speiche', (cx, y, cz), (cx + (R - .09) * math.cos(q), y, cz + (R - .09) * math.sin(q)), .020, .014, mat, n=10)
    cyl('Nabe', (cx, y - .05, cz), (cx, y + .05, cz), .07, .07, mat, n=24)
    return cz

# Running gear of a real outside-cylinder engine: the piston moves the
# crosshead along two straight guide bars, the main rod turns that into the
# circle of the crank pin, the coupling rod joins two cranks at the same angle.
red, steel = paper(P['wagon'], 1.25), paper('#c4cac9', rough=.28, bump=.08)
WY = TD + .02
D1, D2, CRANK, ANG, ROD = L0 + 1.02, L0 + 1.80, .14, math.radians(42), .44
wheel(L0 + .30, WY, .21, 8, red)
AX = wheel(D1, WY, .38, 12, red)
wheel(D2, WY, .38, 12, red)
for q, R in ((L0 + .30, .21), (D1, .38), (D2, .38)):
    cyl('Achse', (q, WY, RAIL + R), (q, WY + 1.15, RAIL + R), .035, .035, metal, n=16)
    cyl('Rad fern', (q, WY + 1.12, RAIL + R), (q, WY + 1.17, RAIL + R), R, R, metal)
pins = [(d + CRANK * math.cos(ANG), AX + CRANK * math.sin(ANG)) for d in (D1, D2)]
CZ = AX + .02                       # cylinder axis
xh = pins[0][0] - math.sqrt(ROD ** 2 - (pins[0][1] - CZ) ** 2)  # crosshead
YC, YM = WY - .10, WY - .15         # planes of coupling rod and main rod
def bar(name, p, q, y, w, t=.03):
    L = math.dist(p, q); nx, nz = -(q[1] - p[1]) / L, (q[0] - p[0]) / L
    e = [(p[0] + nx * w, p[1] + nz * w), (q[0] + nx * w, q[1] + nz * w), (q[0] - nx * w, q[1] - nz * w), (p[0] - nx * w, p[1] - nz * w)]
    cut(name, poly(e), y, steel, svg=False, thick=t)
    for c in (p, q):
        cyl(name + ' Auge', (c[0], y - t / 2 - .003, c[1]), (c[0], y + t / 2 + .003, c[1]), w * 1.75, w * 1.75, steel, n=24)
for (px_, pz_), d in zip(pins, (D1, D2)):
    # crank boss and, on the other side of the axle, its counterweight
    bar('Kurbel', (d, AX), (px_, pz_), WY - .06, .034)
    g = [(d + r_ * math.cos(ANG + math.pi + a_), AX + r_ * math.sin(ANG + math.pi + a_)) for r_, sg in ((.315, 1), (.20, -1)) for a_ in [sg * (-.62 + 1.24 * k / 10) for k in range(11)]]
    cut('Gegengewicht', poly(g), WY - .035, red, svg=False, thick=.03)
    cyl('Kurbelzapfen', (px_, YM - .03, pz_), (px_, WY - .04, pz_), .022, .022, metal, n=16)
bar('Kuppelstange', pins[0], pins[1], YC, .021)
bar('Treibstange', (xh, CZ), pins[0], YM, .022)
cyl('Zylinder', (L0 + .09, YM, CZ), (L0 + .37, YM, CZ), .115, .115, loco)
for q in (L0 + .07, L0 + .36):
    cyl('Zylinderdeckel', (q, YM, CZ), (q + .025, YM, CZ), .128, .128, metal)
box('Schieberkasten', L0 + .11, L0 + .35, YM - .08, WY + .1, CZ + .10, CZ + .22, loco, .01)
cyl('Kolbenstange', (L0 + .37, YM, CZ), (xh, YM, CZ), .014, .014, steel, n=12)
for sg in (-1, 1):
    box('Gleitbahn', L0 + .38, L0 + .80, YM - .02, YM + .02, CZ + sg * .055 - .009, CZ + sg * .055 + .009, steel, .002)
box('Gleitbahnhalter', L0 + .79, L0 + .815, YM - .02, WY + .2, CZ - .07, CZ + .30, metal, .003)
box('Kreuzkopf', xh - .038, xh + .038, YM - .028, YM + .028, CZ - .045, CZ + .045, amber, .006)
lo, hi = D1 - CRANK - math.sqrt(ROD ** 2 - CZ ** 2 + 2 * CZ * AX - AX ** 2), D1 + CRANK - math.sqrt(ROD ** 2 - (CZ - AX) ** 2)
print('MECH rod', round(math.dist((xh, CZ), pins[0]), 4), 'soll', ROD, '| coupling', round(math.dist(*pins), 4), 'soll', round(D2 - D1, 4),
      '| crosshead travel', round(lo - L0, 3), round(hi - L0, 3), 'guide .38-.80 | wheel gap', round(D2 - D1 - .76, 3))

# sleeping car: door with steps at the end, curtains, lit windows
C0, C1 = L0 + 2.36, 7.2
wag = paper(P['wagon'])
box('Wagen', C0, C1, TD + .02, TD + 1.25, .3, 2.2, wag, .03, tag='zug')
box('Wagen Band', C0 + .56, C1, TD, TD + .02, 1.16, 1.98, paper(P['band']), .005)
for z_ in (.50, 1.10):
    box('Wagen Zierleiste', C0 + .56, C1, TD - .005, TD + .02, z_, z_ + .035, paper(P['accent']), .004)
cut('Wagendach', poly([(C0 - .06, 2.2), (C1, 2.2), (C1, TOP), (C0 + .16, TOP), (C0 - .06, 2.32)]), TD + .62, metal, svg=False, thick=1.4, tag='zug')
box('Wagentuer', C0 + .08, C0 + .50, TD - .01, TD + .03, .34, 2.06, paper(P['wagon'], .72), .012, tag='zug')
box('Wagentuer Fenster', C0 + .17, C0 + .41, TD - .02, TD, 1.28, 1.88, paper('#e79b45', glow=.55), .006)
cyl('Tuergriff', (C0 + .43, TD - .05, 1.0), (C0 + .43, TD - .05, 1.16), .012, .012, amber, n=12)
for q in (C0 + .04, C0 + .535):
    cyl('Haltestange', (q, TD - .05, .75), (q, TD - .05, 1.55), .012, .012, amber, n=12)
for i in range(2):
    box('Trittstufe', C0 + .06, C0 + .52, TD - .20 + .09 * i, TD - .02, .08 + .13 * i, .11 + .13 * i, metal, .006)
for i in range(5):
    a = C0 + .70 + i * .66
    box('Wagenfenster', a, a + .46, TD - .02, TD, 1.26, 1.88, paper('#e79b45', glow=.6), .01)
    for q0, q1 in ((a, a + .11), (a + .35, a + .46)):
        box('Vorhang', q0, q1, TD - .035, TD - .02, 1.27, 1.87, paper(P['wagon'], 1.15), .006)
text('2', C0 + .80, TD - .01, .80, .26, cream)
box('Langtraeger', C0 + .02, C1, TD + .03, TD + .10, .16, .30, metal)
for q in (C0 + .08, C0 + .48):
    box('Trittstufe Halter', q, q + .02, TD - .06, TD - .03, .06, .30, metal, .003)
for q in (C0 + .75, C0 + 1.35):
    wheel(q, WY, .24, 8, paper(P['metal'], 1.6))
box('Drehgestell', C0 + .5, C0 + 1.6, WY - .06, WY - .02, RAIL + .28, RAIL + .38, metal)
# buffers of both vehicles at the same height; the engine that brought the
# train in is uncoupled, its hook and hose hang down
BH = .46
for y_ in (TD + .2, TD + 1.02):
    for q0, q1 in ((L0 + 2.16, L0 + 2.23), (C0, C0 - .07), (L0 - .03, L0 - .09)):
        cyl('Pufferstange', (q0, y_, BH), (q1, y_, BH), .03, .03, metal, n=16)
        cyl('Pufferteller', (q1, y_, BH), (q1 + (.015 if q1 > q0 else -.015), y_, BH), .085, .085, steel, n=28)
cyl('Schlauch', (L0 + 2.17, TD + .42, .5), (L0 + 2.24, TD + .40, .12), .018, .018, metal, n=12)
bx = TX + .12
bx = L0 - .105 - .12
for y_ in (TD + .12, TD + .94):
    box('Prellbock Pfosten', bx - .10, bx, y_, y_ + .16, -.5, .62, paper(P['wood']))
box('Prellbock Balken', bx, bx + .12, TD - .02, TD + 1.24, .34, .58, paper(P['wagon']))

# ------------------------------------------------------------- platform objects
use('Requisiten')
wood = paper(P['wood'])
BD = 10.45
a, b = X(.095, BD), X(.255, BD)
a0_b = a
for i in range(3):
    box('Bank Sitz', a, b, BD + i * .13, BD + .11 + i * .13, .40, .44, paper(P['wood'], 1.05, .35))
for i in range(2):
    box('Bank Lehne', a, b, BD + .42, BD + .46, .56 + i * .16, .68 + i * .16, paper(P['wood'], 1.05, .35))
for lx in (a + .08, b - .12):
    box('Bank Bein', lx, lx + .05, BD + .02, BD + .07, 0, .4, metal)
    box('Bank Stuetze', lx, lx + .05, BD + .40, BD + .45, 0, .86, metal)
# The bench is soaked: water lies on the seat, runs over the edge and drips into a puddle.
water = paper('#8ccbe0', 1.1, rough=.08, bump=.02)
rnd = random.Random(5)
bl = b - a
def runs(q0, q1, z1, drops):  # a sheet of water over the edge of the seat, with runs of different length
    pts, n = [(a + q0, z1), (a + q1, z1)], 60
    for i in range(n + 1):
        q = q1 - (q1 - q0) * i / n
        z = z1 - .03 - sum(l * math.exp(-((q - m) / .026) ** 2) for m, l in drops)
        pts.append((a + q, z))
    cut('Wasser Rand', poly(pts), BD - .018, water, svg=False, thick=.016)
    box('Wasserfilm', a + q0, a + q1, BD - .01, BD + .36, .441, .449, water, .003)
def tear(x, z, r):
    pts = [(x + r * math.sin(t) * math.sin(t / 2) ** 1.4, z + r * 1.45 * math.cos(t)) for t in [2 * math.pi * k / 40 for k in range(40)]]
    cut('Tropfen', poly([(px if t <= 20 else 2 * x - pts[40 - t][0], pz) for t, (px, pz) in enumerate(pts)]), BD - .02, water, svg=False, thick=.014)
runs(.10, .62, .452, [(.17, .07), (.30, .13), (.43, .06), (.54, .10)])
runs(.76, bl - .07, .452, [(.83, .11), (.95, .05), (1.06, .09)])
for q, z in ((.30, .20), (.54, .25), (.83, .17), (1.06, .27), (.30, .09)):
    if q < bl - .05:
        tear(a + q, z, .026)
for k, (rx, ry, mat) in enumerate(((.60, .20, water), (.30, .10, paper('#d5eef5', rough=.1, bump=.02)), (.27, .088, water))):  # puddle with a ring
    pts = [((a + b) / 2 + .02 + rx * r * math.cos(t), BD + .12 + ry * r * math.sin(t)) for t, r in ((2 * math.pi * i / 36, 1 + (.07 * math.sin(3 * 2 * math.pi * i / 36 + 1) if not k else 0)) for i in range(36))]
    me = bpy.data.meshes.new('Pfuetze Bank')
    me.from_pydata([(px, py, .012 + .003 * k) for px, py in pts], [], [tuple(range(36))])
    me.materials.append(mat)
    add('Pfuetze Bank', me)
# departure board with jumbled flaps
x, y, w, h = [v / 100 for v in RECTS['tafel']]
AD = 13
a, b, z0, z1 = X(x, AD), X(x + w, AD), Z(y + h, AD), Z(y, AD)
box('Tafel', a, b, AD, AD + .22, z0, z1, metal, .03, tag='tafel')
rows = ['WEIDENAU', args.board.ljust(8)[:8] if args.board else 'AB  -:--']
rh, cols = (z1 - z0 - .16) / 2, 8
cw = (b - a - .16) / cols
for r, row in enumerate(rows):
    for c, ch in enumerate(row):
        cx, cz = a + .08 + cw * (c + .5), z1 - .08 - rh * (r + .5)
        rot = .13 if (r, c) == (0, 6) and not args.board else 0  # one flap hangs off its hinge
        fl = box('Klappe', cx - cw * .44, cx + cw * .44, AD - .03, AD, cz - rh * .43, cz + rh * .43, paper(P['wains'], 1.1), .008)
        fl.rotation_euler[1] = rot
        box('Klappenspalt', cx - cw * .44, cx + cw * .44, AD - .056, AD - .05, cz - .003, cz + .003, metal, 0).rotation_euler[1] = rot
        if ch != ' ':
            text(ch, cx, AD - .045, cz, rh * .98, paper(P['accent'], glow=.5) if r else paper('#f1e3c8', glow=.35), rot, font=BOARD)
for cx in (a + .3, b - .3):
    cyl('Aufhaengung', (cx, AD + .1, z1), (cx, AD + .1, 8), .02, .02, metal)

# lamps: the first one stands behind the suitcase and lights it
def lamp(px, d, hx, hz, power, cone, size):
    top = hz + .34
    cyl('Laternenfuss', (px, d, 0), (px, d, .22), .11, .06, metal)
    cyl('Laternenmast', (px, d, 0), (px, d, top), .032, .026, metal)
    cyl('Laternenarm', (px, d, top - .02), (hx, d - .3, top - .02), .02, .02, metal)
    cyl('Laternenhaken', (hx, d - .3, top), (hx, d - .3, hz + .1), .012, .012, metal)
    cyl('Laternenschirm', (hx, d - .3, hz - .04), (hx, d - .3, hz + .14), .25, .06, metal, caps=False)
    cyl('Birne', (hx, d - .3, hz - .05), (hx, d - .3, hz + .05), .06, .06, paper('#ffe0a0', glow=9))
    light('SPOT', 'Laternenlicht', (hx, d - .3, hz - .08), P['lamp'], power, (hx + .02, d - .95, 0), spot_size=size, spot_blend=.45, shadow_soft_size=.05)
    if cone:
        c = cyl('Lichtkegel', (hx, d - .62, .02), (hx, d - .3, hz - .05), 1.05, .2, beam_material(), caps=False)
        c.visible_shadow = c.visible_diffuse = c.visible_glossy = False
KD = 10.95
kx = X((RECTS['koffer'][0] + RECTS['koffer'][2] / 2) / 100, KD)
lamp(X(.395, 12.2), 12.2, kx, Z(.255, 11.9), P['lamp_w'], True, 1.15)
lamp(X(.215, 15), 15, X(.175, 14.7), Z(.21, 14.7), P['lamp_w'] * .6, False, 1.7)

# suitcase
use('Koffer')
x, y, w, h = [v / 100 for v in RECTS['koffer']]
a, b, top = X(x + .006, KD), X(x + w - .006, KD), Z(y, KD)
bt = top - .11
cm, strap = paper(P['case'], 1.1, .6), paper('#5a3318')
box('Koffer', a, b, KD, KD + .30, .02, bt, cm, .035, tag='koffer')
box('Koffer Naht', a - .004, b + .004, KD - .004, KD + .304, bt - .17, bt - .155, strap, 0)
for s in (a + .17, b - .23):
    box('Riemen', s, s + .06, KD - .012, KD + .312, .01, bt + .012, strap, .006)
    box('Schnalle', s - .01, s + .07, KD - .026, KD - .012, bt - .27, bt - .19, amber, .006)
for cx0 in (a - .008, b - .092):
    for cz0 in (.012, bt - .092):
        box('Ecke', cx0, cx0 + .1, KD - .012, KD + .05, cz0, cz0 + .1, strap, .012)
m = (a + b) / 2
for s in (m - .13, m + .10):
    box('Griffhalter', s, s + .03, KD + .13, KD + .17, bt, bt + .085, strap)
box('Griff', m - .13, m + .13, KD + .125, KD + .175, bt + .08, top, strap, .015, tag='koffer')
box('Zahlenschloss', m - .075, m + .075, KD - .03, KD, bt - .22, bt - .12, amber, .008)
for i in range(3):
    box('Zahlenrad', m - .055 + i * .04, m - .025 + i * .04, KD - .038, KD - .03, bt - .20, bt - .14, cream, .004)
tag_d = 'M 0,0 L 60,-18 L 150,-18 L 138,-2 L 156,10 L 142,24 L 152,42 L 60,42 L 0,24 Z'
t = cut('Anhaenger', tag_d, KD - .035, cream, at=(m + .10, bt - .02), s=.0021, thick=.008)
text('P', m + .10 + .195, KD - .046, bt - .046, .115, metal)
petal = [paper('#e79ab0'), paper('#f3c3cf')]
for i in range(14):
    if i < 6:
        px, py, pz = random.uniform(a + .06, m - .15), random.uniform(KD + .04, KD + .26), bt + .012
    else:
        px, py, pz = random.uniform(a - .12, b + .05), random.uniform(KD - .62, KD - .12), .022
    r = random.uniform(.045, .06) if i < 6 else random.uniform(.034, .046)
    me = bpy.data.meshes.new('Bluetenblatt')
    me.from_pydata([(0, 0, 0)] + [(r * (1 + .35 * math.cos(q)) * math.cos(q), r * .72 * math.sin(q), .012 * abs(math.sin(q))) for q in [2 * math.pi * k / 14 for k in range(14)]], [], [(0, k + 1, (k + 1) % 14 + 1) for k in range(14)])
    me.materials.append(petal[i % 2])
    o = add('Bluetenblatt', me)
    o.location, o.rotation_euler = (px, py, pz), (random.uniform(-.2, .2), random.uniform(-.2, .2), random.uniform(0, 6))

def figure(tag, u, d, height, y0, y1, cx, flip=False):
    # all figures are drawn looking left; flip turns them round. Returns a cutter for SVG shapes: y0..y1 is the figure's height in SVG units
    k = height / (y1 - y0)
    org = (X(PLACE.get(tag, u), d) - cx * k, y1 * k)
    def put(name, path, layer, mat, thick=.016):
        if flip:
            path = re.sub(r'(-?[\d.]+),(-?[\d.]+)', lambda m: f'{2 * cx - float(m[1]):.4f},{m[2]}', path)
        return cut(f'{tag} {name}', path, d - layer * .016, mat, org, k, thick, tag=tag)
    put.world = lambda x_, y_: (org[0] + ((2 * cx - x_) if flip else x_) * k, org[1] - y_ * k)
    put.turn = -1 if flip else 1
    PUT[tag] = put
    return put
# --cast name,name@0.45,...  (@ moves a figure to another place in the picture)
PUT = {}
CAST = [c.split('@')[0] for c in args.cast.split(',') if c]
PLACE = {c.split('@')[0]: float(c.split('@')[1]) for c in args.cast.split(',') if '@' in c}
def strip(pts, w):  # a thin band along a line of points
    a_, b_ = [], []
    for i, (px_, py_) in enumerate(pts):
        q0, q1 = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        L = math.dist(q0, q1) or 1
        nx, nz = -(q1[1] - q0[1]) / L * w / 2, (q1[0] - q0[0]) / L * w / 2
        a_.append((px_ + nx, py_ + nz)); b_.append((px_ - nx, py_ - nz))
    return poly(a_ + b_[::-1])
def bez(p, t):
    c = ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3)
    return tuple(sum(c[i] * p[i][j] for i in range(4)) for j in (0, 1))

# Ignaz: a hedgehog in profile, looking at the suitcase. Quills are layered
# zigzag sheets (rough edges, light tips), the face is one pale sheet in front.
use('Ignaz')
x, y, w, h = [v / 100 for v in RECTS['ignaz']]
ID = floor_d(y + h)
S = .00196
at = (X(x + w / 2, ID) - 262 * S, 892 * S)
def ig(name, d, layer, mat, thick=.016):
    return cut(name, d, ID - layer * .02, mat, at, S, thick, tag='ignaz')
ig.world, ig.turn = (lambda x_, y_: (at[0] + x_ * S, at[1] - y_ * S)), 1
PUT['ignaz'] = ig
def quills(name, cx, cy, rx, ry, a0, a1, n, depth, layer, mat, seed, sweep=9):
    # angles in degrees, 0 = right, -90 = up; tips lean backwards
    rnd = random.Random(seed)
    pts = []
    for i in range(n + 1):
        q = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((cx + (rx - depth) * math.cos(q), cy + (ry - depth) * math.sin(q)))
        if i < n:
            q = math.radians(a0 + (a1 - a0) * (i + .5) / n + sweep * (1 if a1 > a0 else -1))
            k = rnd.uniform(-9, 9)
            pts.append((cx + (rx + k) * math.cos(q), cy + (ry + k) * math.sin(q)))
    ig(name, poly(pts + [(cx, cy)]), layer, mat)
q1, q2, q3, tip = paper('#3b2617', 1.2), paper('#5f3f25', 1.1), paper('#86603a', 1.05), paper('#d9bd8c')
skin, coat = paper('#e6c79a'), paper('#66717d', 1.05)
navy, navy2 = paper('#2a3a63', 1.1), paper('#223050', 1.1)
coat2, black = paper('#434c57', 1.05), paper('#15110f', rough=.35, bump=.1)
# back: quills break out through the coat
quills('Ruecken 1', 205, 575, 172, 225, -118, -262, 17, 46, 0, q1, 1)
quills('Ruecken 2', 212, 575, 148, 200, -118, -258, 15, 40, .8, q2, 2)
quills('Ruecken 3', 220, 575, 122, 174, -118, -254, 13, 36, 1.6, q3, 3)
# legs and coat, a little belly
ig('Hose', 'M 196,790 L 366,790 L 362,872 L 292,872 L 284,830 L 274,872 L 200,872 Z', 1.6, paper('#2b2622', 1.3))
ig('Schuh hinten', 'M 196,890 C 190,856 230,848 256,858 C 286,866 300,876 298,890 Z', 2, black, .12)
ig('Schuh vorn', 'M 288,890 C 282,856 322,848 348,858 C 382,866 398,876 396,890 Z', 2.4, black, .12)
ig('Mantel', 'M 214,398 C 172,500 160,680 166,822 L 372,822 C 412,730 424,560 322,398 Z', 2.4, coat)
Lb, Rb = [(214, 398), (172, 500), (160, 680), (166, 822)], [(322, 398), (424, 560), (412, 730), (372, 822)]
for t_ in (.2, .4, .6, .8):
    ig('Karo laengs', strip([(a_[0] + (b_[0] - a_[0]) * t_, a_[1] + (b_[1] - a_[1]) * t_) for a_, b_ in [(bez(Lb, q / 12), bez(Rb, q / 12)) for q in range(13)]], 4), 2.7, coat2, .008)
for q in (.42, .56, .70, .84):
    a_, b_ = bez(Lb, q), bez(Rb, q)
    ig('Karo quer', strip([(a_[0] + 2, a_[1]), ((a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2 + 6), (b_[0] - 2, b_[1])], 4), 2.9, coat2, .008)
ig('Mantelkante', strip([bez([(306, 420), (380, 560), (372, 730), (344, 822)], q / 12) for q in range(13)], 5), 3.1, q1)
for bx, bz in ((352, 596), (358, 664), (352, 732)):
    ig('Knopf', ell(bx - 14, bz, 9, 9), 3.6, q1)
ig('Cape', 'M 216,396 C 176,450 160,510 160,566 C 220,590 300,592 372,560 C 372,500 352,440 322,398 Z', 3.8, coat)
ig('Capesaum', 'M 160,552 C 220,578 300,580 372,547 L 372,560 C 300,592 220,590 160,566 Z', 4.1, coat2)
# head: three rows of quills, then the pale face with the long snout
quills('Kopfstacheln 1', 236, 288, 218, 204, -52, -252, 25, 52, 3, q1, 4)
quills('Kopfstacheln 1b', 236, 290, 200, 186, -54, -250, 23, 44, 3.6, tip, 5)
quills('Kopfstacheln 2', 238, 292, 186, 172, -54, -250, 22, 42, 4.2, q2, 6)
quills('Kopfstacheln 3', 242, 296, 154, 142, -56, -248, 19, 38, 5, q3, 7)
ig('Gesicht', 'M 262,196 C 322,194 356,232 382,276 C 412,302 452,312 470,324 C 482,336 476,352 458,358 C 420,372 392,392 356,408 C 304,428 238,412 214,366 C 188,308 204,212 262,196 Z', 6, skin)
ig('Maske', 'M 300,214 C 340,222 362,252 384,282 C 414,306 448,314 468,326 C 440,336 400,334 366,328 C 322,320 296,290 292,250 Z', 6.6, paper('#b98d5c'))
ig('Ohr', 'M 214,284 C 196,252 208,222 236,220 C 262,222 270,250 258,282 C 246,294 226,296 214,284 Z', 7, skin)
ig('Ohr innen', 'M 224,276 C 212,254 220,236 237,235 C 252,238 256,256 248,275 C 242,282 230,283 224,276 Z', 7.6, paper('#8a5a3e'))
ig('Auge', ell(346, 286, 16, 18), 7.4, black)
ig('Augenglanz', ell(351, 279, 5, 5), 8, paper('#ffffff', glow=.6))
ig('Braue', 'M 322,258 C 336,246 354,248 366,258 L 363,265 C 352,257 338,256 326,266 Z', 7.6, q1)
ig('Nase', ell(474, 326, 21, 19), 7.6, black)
ig('Nasenglanz', ell(480, 319, 5, 4), 8.2, paper('#ffffff', glow=.3))
ig('Mund', 'M 446,362 C 420,378 398,382 376,376 L 377,370 C 398,375 418,371 442,357 Z', 7.2, q1)
# cap, pushed back a little between the quills
ig('Muetze', 'M 176,196 C 150,132 214,96 292,104 C 366,110 384,156 362,202 C 300,184 236,184 176,196 Z', 7.4, navy)
ig('Muetzenband', 'M 178,184 C 236,170 304,170 364,190 L 360,218 C 304,198 236,198 184,212 Z', 8, navy2)
ig('Schirm', 'M 288,198 C 330,196 376,208 408,238 C 380,238 330,226 290,222 Z', 8.6, black)
ig('Dienstmarke', poly([(292 + (21 if k % 2 == 0 else 9.5) * math.sin(k * math.pi / 5), 146 - (21 if k % 2 == 0 else 9.5) * math.cos(k * math.pi / 5)) for k in range(10)]), 8.2, amber)
# arm holding the notebook
ig('Schal', 'M 220,396 C 262,424 316,422 350,402 L 356,436 C 310,456 254,452 212,428 Z', 5.4, paper('#b98a3a'))
ig('Notizbuch', 'M 372,520 L 446,500 L 462,584 L 388,604 Z', 4.4, cream)
for k in range(4):
    ig('Notizzeile', f'M {386 + k * 3},{534 + k * 15} L {438 + k * 3},{520 + k * 15} L {439 + k * 3},{524 + k * 15} L {387 + k * 3},{538 + k * 15} Z', 5, metal)
ig('Arm', 'M 224,450 C 190,500 200,590 250,612 C 300,630 350,612 384,596 L 372,552 C 340,566 304,574 284,558 C 270,540 280,500 286,470 Z', 5.4, coat2)
ig('Pfote', 'M 366,552 C 384,534 414,546 414,570 C 412,596 384,606 372,596 Z', 6, skin)
ig('Bleistift', 'M 404,560 L 440,478 L 449,482 L 414,565 Z', 6.4, amber)

if 'priscilla' in CAST:  # roe deer, thin, in a coat that was made for someone bigger
    use('Priscilla')
    p = figure('priscilla', .592, 10.35, 1.60, -12, 890, 270)
    fur, fur2, pale = paper('#8f6a4c', 1.05), paper('#664632', 1.05), paper('#eaddc8')
    hoof = paper('#1d1614', rough=.4, bump=.1)
    cloth, cloth2 = paper('#5f6b4e', 1.1), paper('#4a543d', 1.1)
    for lx_, ly in ((246, 0), (322, .6)):
        p('Bein', f'M {lx_ - 15},770 L {lx_ + 17},770 L {lx_ + 11},862 L {lx_ - 11},862 Z', ly, fur2)
        p('Huf', f'M {lx_ - 13},856 L {lx_ + 12},856 L {lx_ + 15},890 L {lx_ - 24},890 Z', ly + .4, hoof, .07)
    p('Mantel', 'M 238,366 C 200,430 172,600 160,796 C 240,812 340,812 418,796 C 414,640 392,460 350,366 Z', 1.2, cloth)
    p('Mantelkante', 'M 232,392 C 214,520 204,660 202,803 L 214,804 C 218,660 228,520 246,392 Z', 1.8, cloth2)
    p('Saum', 'M 161,780 C 240,796 340,796 417,780 L 418,796 C 340,812 240,812 160,796 Z', 1.8, cloth2)
    stitch = paper('#e8dcc0')
    for (qx, qy, w_, h_, rot, col) in ((318, 664, 62, 58, .12, '#8a5a4a'), (246, 716, 46, 48, -.10, '#a08a55'), (372, 560, 38, 46, .06, '#6d7f8c')):
        c_, s_ = math.cos(rot), math.sin(rot)
        P_ = lambda a_, b_: (qx + a_ * c_ - b_ * s_, qy + a_ * s_ + b_ * c_)
        p('Flicken', poly([P_(-w_ / 2, -h_ / 2), P_(w_ / 2, -h_ / 2), P_(w_ / 2, h_ / 2), P_(-w_ / 2, h_ / 2)]), 1.8, paper(col))
        for k in range(5):
            t_ = -.4 + .2 * k
            for sg in (-1, 1):
                p('Stich', poly([P_(w_ * t_ - 2, sg * h_ / 2 - 7), P_(w_ * t_ + 2, sg * h_ / 2 - 7), P_(w_ * t_ + 2, sg * h_ / 2 + 7), P_(w_ * t_ - 2, sg * h_ / 2 + 7)]), 2.3, stitch)
    for ky, col in ((470, '#d9b56a'), (556, '#d9b56a'), (642, '#8c3f35')):
        p('Knopf', ell(230 - (ky - 470) * .055, ky, 9, 9), 2.2, paper(col))
    p('Hals', 'M 246,226 C 262,300 250,350 240,404 L 350,404 C 352,330 350,250 330,186 Z', 2.4, fur)
    p('Kehle', 'M 250,240 C 264,300 256,350 246,396 L 278,396 C 288,340 286,290 276,246 Z', 2.8, pale)
    p('Schal', 'M 226,366 C 262,340 330,340 364,366 C 372,392 366,410 350,416 C 312,430 270,430 236,414 C 220,404 218,382 226,366 Z', 3.4, paper('#b98a86'))
    p('Schalende', 'M 330,404 L 366,400 L 384,520 L 346,526 Z', 3.2, paper('#a67873'))
    # deer: big spoon-shaped ears held apart, blunt dark muzzle with a white
    # chin, large dark eye low on the side of the head
    p('Ohr hinten', 'M 304,150 C 330,106 380,78 436,84 C 436,128 392,176 330,184 Z', 2.8, fur2)
    p('Ohr hinten innen', 'M 326,150 C 346,120 384,102 420,100 C 414,130 380,160 340,168 Z', 3.2, pale)
    p('Kopf', 'M 304,122 C 272,100 236,106 214,132 C 196,154 168,176 140,190 C 122,200 116,222 128,238 C 142,252 176,254 206,258 C 250,272 320,262 334,206 C 342,166 330,138 304,122 Z', 3.8, fur)
    p('Stirn', 'M 304,122 C 272,100 236,106 214,132 C 200,150 184,164 164,178 C 200,172 226,150 252,138 C 272,130 296,134 316,140 Z', 4.2, fur2)
    p('Wange', 'M 128,238 C 142,252 176,254 206,258 C 236,266 270,266 296,252 C 262,250 232,240 196,234 C 172,230 148,230 128,238 Z', 4.2, pale)
    p('Schnauzenband', 'M 150,185 C 160,198 164,214 160,232 C 148,232 138,234 128,238 C 116,222 122,200 140,190 Z', 4.3, fur2)
    p('Ohr vorn', 'M 252,122 C 212,78 206,24 226,-12 C 268,4 298,58 292,122 Z', 4.4, fur)
    p('Ohr vorn innen', 'M 256,110 C 228,74 220,36 232,8 C 260,26 280,66 278,110 Z', 4.8, pale)
    p('Nase', 'M 118,214 C 118,200 130,192 144,194 C 152,204 148,218 136,226 C 124,226 118,222 118,214 Z', 4.7, hoof)
    p('Maul', 'M 130,236 C 150,234 172,236 190,232 L 191,235 C 172,240 150,239 131,240 Z', 4.9, fur2)
    p('Augenring', 'M 204,186 C 206,164 226,154 246,160 C 264,166 268,186 258,200 C 242,214 212,208 204,186 Z', 4.6, pale)
    p('Auge', ell(235, 183, 21, 20), 5, paper('#120d0b', rough=.3, bump=.1))
    p('Augenglanz', ell(228, 175, 6, 6), 5.4, paper('#ffffff', glow=.6))
    p('Augenglanz klein', ell(242, 190, 3, 3), 5.4, paper('#ffffff', glow=.4))
    p('Wimpern', 'M 250,168 L 272,156 L 256,173 L 276,168 L 258,180 Z', 5.4, hoof)
    # bouquet in the crook of her arm
    leaf, pk = paper('#4f7350', 1.1), [paper('#e58aa6'), paper('#f0b3c3'), paper('#d86f90')]
    p('Papier', 'M 224,604 L 116,466 L 246,448 Z', 3.4, cream)
    for q in range(6):
        a_ = math.radians(-160 + q * 24)
        ex, ey = 178 + 92 * math.cos(a_), 462 + 74 * math.sin(a_)
        p('Blatt', f'M 178,470 C {178 + 40 * math.cos(a_ - .5):.0f},{470 + 40 * math.sin(a_ - .5):.0f} {ex:.0f},{ey:.0f} {ex:.0f},{ey:.0f} C {ex:.0f},{ey:.0f} {178 + 40 * math.cos(a_ + .5):.0f},{470 + 40 * math.sin(a_ + .5):.0f} 178,470 Z', 3.7, leaf)
    for k, (fx, fy, fr_) in enumerate(((128, 452, 25), (172, 424, 27), (218, 432, 24), (152, 474, 24), (198, 466, 27), (236, 462, 19))):
        p('Bluete', poly([(fx + fr_ * (1 + .16 * math.cos(6 * t_)) * math.cos(t_), fy + fr_ * (1 + .16 * math.cos(6 * t_)) * math.sin(t_)) for t_ in [2 * math.pi * j / 36 for j in range(36)]]), 4.2 + .4 * (k > 2), pk[k % 3])
        p('Bluetenmitte', ell(fx, fy, fr_ * .3, fr_ * .3), 5 + .4 * (k > 2), paper('#f4d9a0'))
    p('Aermel', 'M 318,428 C 378,452 392,560 330,606 C 292,630 244,622 208,592 L 226,546 C 256,566 286,560 296,534 C 304,500 292,460 318,428 Z', 5.4, cloth)
    p('Aermelsaum', 'M 208,592 L 226,546 L 240,554 L 224,603 Z', 5.8, cloth2)
    p('Hand', 'M 214,590 C 194,584 178,566 184,552 C 198,540 218,546 228,552 Z', 5.2, fur)

if 'edgar' in CAST:  # grey heron: tall, immaculate, very patient
    use('Edgar')
    p = figure('edgar', .788, 9.75, 1.98, 26, 890, 268)
    gr, pale, blk = paper('#8d9aa3', 1.05), paper('#e9e6dc'), paper('#191b21', 1.1)
    suit, suit2, vest = paper('#33363f', 1.15), paper('#24262e', 1.15), paper('#7c2f35', 1.1)
    shank, bill = paper('#8a7a4d'), paper('#d2a146')
    for lx_, ly in ((250, 0), (292, .6)):
        p('Bein', f'M {lx_ - 7},640 L {lx_ + 7},640 L {lx_ + 5},752 L {lx_ + 9},764 L {lx_ + 4},778 L {lx_ + 5},880 L {lx_ - 5},880 L {lx_ - 6},778 L {lx_ - 9},764 L {lx_ - 6},752 Z', ly, shank)
        p('Fuss', f'M {lx_ + 6},872 L {lx_ + 34},886 L {lx_ + 32},890 L {lx_ - 62},890 L {lx_ - 60},885 L {lx_ - 30},882 L {lx_ - 6},872 Z', ly + .4, shank, .09)
        p('Hosenbein', f'M {lx_ - 20},620 L {lx_ + 24},620 L {lx_ + 15},728 L {lx_ - 13},728 Z', ly + .4, suit2)
    p('Frackschoss', 'M 300,560 C 340,640 372,716 408,786 C 380,792 348,782 330,764 C 306,716 286,660 270,620 Z', 1.4, suit2)
    p('Frack', 'M 246,362 C 196,394 170,490 180,590 C 188,640 220,664 268,664 C 300,664 322,684 344,742 C 366,752 390,752 396,750 C 370,664 374,560 350,462 C 336,400 296,358 246,362 Z', 2, suit)
    p('Weste', 'M 222,384 C 184,430 170,520 182,602 C 190,634 212,648 232,644 C 214,560 216,450 252,380 Z', 2.5, vest)
    p('Revers', 'M 252,372 C 226,420 214,480 220,540 L 244,500 L 236,486 L 262,470 C 262,430 268,400 280,378 Z', 3, suit2)
    for ky in (470, 516, 562, 606):
        p('Westenknopf', ell(196 + (ky - 516) ** 2 * .0006, ky, 6, 6), 3, amber)
    p('Uhrkette', 'M 200,540 C 212,566 226,566 238,548 L 241,551 C 228,574 210,574 197,543 Z', 3.2, amber)
    p('Hals', 'M 224,396 C 210,334 262,304 268,254 C 270,216 244,196 238,166 L 304,150 C 334,200 330,262 306,304 C 288,338 292,366 296,398 Z', 2.6, gr)
    p('Halsfront', 'M 224,396 C 210,334 262,304 268,254 C 270,216 244,196 238,166 L 262,160 C 268,192 292,216 290,256 C 286,308 240,338 250,398 Z', 3, pale)
    for nx_, ny_ in ((280, 230), (283, 252), (279, 274), (270, 294), (258, 314), (246, 334)):
        p('Halsstrich', ell(nx_ - 3, ny_, 3, 9), 3.4, blk)
    p('Kragen', 'M 218,364 C 246,346 280,346 304,364 L 300,398 C 274,384 244,384 224,398 Z', 3.6, pale)
    p('Halstuch', 'M 220,376 C 234,366 250,370 258,382 C 252,410 238,430 222,440 C 210,424 208,394 220,376 Z', 4, vest)
    p('Nadel', ell(231, 398, 6, 6), 4.4, amber)
    p('Schnabel oben', 'M 214,116 C 160,126 90,142 34,158 C 90,156 160,152 212,146 Z', 3.6, bill)
    p('Schnabel unten', 'M 212,146 C 160,152 90,156 34,158 C 90,164 160,168 216,162 Z', 3.4, paper('#a87c34'))
    p('Kopf', 'M 320,140 C 316,106 278,90 242,98 C 220,103 206,116 202,134 C 206,154 226,172 254,178 C 292,184 322,168 320,140 Z', 3.8, pale)
    p('Scheitel', 'M 218,112 C 244,92 300,92 322,124 C 352,146 392,154 430,184 C 384,178 338,166 306,146 C 282,128 250,120 218,122 Z', 4.2, blk)
    p('Schmuckfeder', 'M 306,140 C 340,160 372,178 400,212 C 362,194 326,174 300,150 Z', 4, blk)
    p('Auge', ell(236, 134, 11, 11), 4.6, paper('#e6b93f', glow=.15))
    p('Pupille', ell(234, 134, 5.5, 5.5), 5, paper('#0c0c0e', rough=.3, bump=.1))
    p('Augenglanz', ell(232, 131, 2, 2), 5.4, paper('#ffffff', glow=.6))
    p('Melone', 'M 226,100 C 216,54 246,28 280,30 C 316,34 336,72 326,116 C 296,98 256,94 226,100 Z', 5, suit)
    p('Hutband', 'M 224,86 C 258,80 300,84 329,102 L 326,117 C 296,98 256,94 226,101 Z', 5.4, vest)
    p('Krempe', 'M 190,104 C 230,88 308,92 352,128 C 354,136 346,138 338,132 C 300,106 236,102 196,114 C 188,116 184,108 190,104 Z', 5.8, suit2)
    p('Schirm', 'M 150,574 C 142,640 138,720 143,800 L 149,884 L 155,800 C 164,720 166,640 160,574 Z', 4.4, blk)
    p('Schirmspitze', 'M 146,850 L 153,850 L 151,890 L 148,890 Z', 4.8, amber)
    p('Schirmband', 'M 141,690 L 163,690 L 163,702 L 141,702 Z', 4.8, vest)
    p('Schirmstock', 'M 151,580 L 151,536 C 151,508 190,508 190,536 L 183,538 C 183,518 158,518 158,538 L 158,580 Z', 4.6, paper(P['wood']))
    p('Aermel', 'M 300,414 C 346,440 344,540 288,574 C 252,592 212,584 184,562 L 198,526 C 224,542 252,536 262,510 C 270,472 270,428 300,414 Z', 5, suit)
    p('Manschette', 'M 184,562 L 198,526 L 208,531 L 195,570 Z', 5.4, pale)
    p('Fluegelhand', 'M 196,566 C 176,566 154,560 142,548 C 156,548 160,544 150,536 C 166,538 170,534 164,524 C 182,526 198,532 204,536 Z', 5.2, gr)

if 'martin' in CAST:  # badger, a surgeon with nervous hands, sits on a newspaper
    use('Martin')
    p = figure('martin', .150, BD - .03, 1.34, 100, 890, 230, flip=True)
    white, blk, grey = paper('#ece5d6'), paper('#1e1d20', 1.1), paper('#77746f')
    suit, suit2, trou = paper('#6b4f3c', 1.1), paper('#523b2c', 1.1), paper('#3a332f', 1.15)
    shoe = paper('#17120f', rough=.35, bump=.1)
    for dx, ly in ((-34, 0), (0, 1.6)):
        p('Schienbein', f'M {118 + dx},604 L {176 + dx},634 L {166 + dx},862 L {128 + dx},862 Z', ly, trou)
        p('Schuh', f'M {172 + dx},890 L {170 + dx},850 L {126 + dx},850 C {118 + dx},864 {84 + dx},870 {70 + dx},890 Z', ly + .4, shoe, .07)
        p('Schenkel', f'M 330,556 C 270,550 {184 + dx},556 {138 + dx},574 C {112 + dx},590 {112 + dx},632 {130 + dx},648 L 330,650 C 366,640 366,566 330,556 Z', ly + .2, trou)
    p('Jacke', 'M 262,300 C 214,360 200,500 212,628 C 260,648 330,652 378,640 C 396,500 384,370 336,300 Z', 2.2, suit)
    p('Hemd', 'M 262,300 C 240,330 226,372 218,420 L 236,440 C 248,390 262,340 284,304 Z', 2.6, white)
    p('Krawatte', 'M 244,336 L 256,342 C 244,372 236,410 234,452 L 222,460 L 216,440 C 220,400 230,364 244,336 Z', 3, paper('#41586b'))
    p('Revers', 'M 284,298 C 262,340 246,392 236,470 L 262,440 L 256,424 L 284,410 C 288,370 296,334 310,304 Z', 3, suit2)
    p('Hals', 'M 246,250 C 250,290 248,310 256,330 L 340,322 C 346,290 346,250 340,216 Z', 2.4, grey)
    p('Kopf', 'M 332,150 C 300,106 240,106 206,140 C 178,168 130,196 92,222 C 80,234 84,252 100,258 C 140,268 180,272 214,276 C 262,288 332,272 344,220 C 350,190 344,166 332,150 Z', 3.6, white)
    p('Streifen', 'M 340,164 C 304,126 250,136 216,166 C 184,192 140,212 102,226 C 106,238 130,240 152,238 C 192,234 228,226 260,218 C 294,210 322,208 347,206 C 348,190 346,176 340,164 Z', 4, blk)
    p('Kinn', 'M 100,258 C 140,268 180,272 214,276 C 250,284 300,280 326,254 C 280,262 220,258 180,254 C 150,250 120,250 100,258 Z', 4, grey)
    p('Ohr', ell(322, 146, 25, 25), 4.4, blk)
    p('Ohrspitze', 'M 300,134 C 304,118 340,118 345,136 C 334,128 312,126 300,134 Z', 4.8, white)
    p('Nase', ell(92, 233, 17, 13), 4.6, shoe)
    p('Maul', 'M 104,254 C 130,254 156,252 178,244 L 180,248 C 158,258 130,260 106,258 Z', 4.6, blk)
    p('Auge', ell(222, 188, 12, 12), 4.8, paper('#0b0a0a', rough=.3, bump=.1))
    p('Augenglanz', ell(217, 183, 4, 4), 5.2, paper('#ffffff', glow=.6))
    p('Brille', ell(222, 189, 29, 29) + ' ' + ell(222, 189, 24, 24), 5, amber)
    p('Buegel', strip([(250, 184), (280, 172), (310, 164)], 5), 5, amber)
    p('Aermel', 'M 300,338 C 350,366 352,492 302,526 C 262,546 214,552 180,550 L 176,510 C 220,512 254,498 262,476 C 268,430 260,360 300,338 Z', 4.6, suit)
    p('Manschette', 'M 180,551 L 176,509 L 188,509 L 192,551 Z', 5, white)
    p('Pfote', 'M 180,546 C 158,552 138,544 132,528 C 142,514 162,508 178,514 Z', 4.8, blk)
    p('Streichholz', strip([(140, 528), (112, 566)], 5), 5.2, cream)
    p('Zuendkopf', ell(110, 569, 6, 6), 5.4, paper('#b5382d'))
    # newspaper on the wet seat, with the wrong sum laid out in matches
    use('Zeitung')
    na, nb = X(.105, BD), X(.243, BD)
    box('Zeitung', na, nb, BD - .015, BD + .34, .447, .456, paper('#cfcabb'), .002)
    for q in range(7):
        box('Zeitungszeile', nb - .40, nb - .02, BD + .015 + q * .045, BD + .022 + q * .045, .456, .4575, paper('#6e6b66'), 0)
    def stick(x0, y0, x1, y1):
        a_, b_ = (nb - .37 + x0 * .075, BD + .05 + y0 * .11, .463), (nb - .37 + x1 * .075, BD + .05 + y1 * .11, .463)
        cyl('Holz', a_, b_, .005, .005, paper('#ead9ae'), n=8)
        cyl('Kopf', tuple(a_[i] + (b_[i] - a_[i]) * .92 for i in range(3)), b_, .0085, .0085, paper('#b5382d'), n=8)
    for g in ((.2, 0, .2, 1), (.2, 1, .2, 2), (.7, 1, 1.5, 1), (1.1, .6, 1.1, 1.4), (2, 0, 2, 1), (2, 1, 2, 2), (2.5, .8, 3.2, .8), (2.5, 1.3, 3.2, 1.3),
              (3.7, 0, 4.4, 0), (3.7, 1, 4.4, 1), (3.7, 2, 4.4, 2), (4.45, 0, 4.45, 1), (4.45, 1, 4.45, 2)):
        stick(*g)

if 'mary' in CAST:  # swan, a judge's wife, looks pointedly the other way
    use('Mary')
    p = figure('mary', .052, 10.75, 1.80, 12, 890, 290)
    wh, wh2, blk = paper('#efece4'), paper('#cfd0cd'), paper('#17171a', rough=.5)
    plum, plum2 = paper('#6a3550', 1.15), paper('#4b2338', 1.15)
    for dx, ly in ((0, 0), (72, .5)):
        p('Stiefel', f'M {282 + dx},830 L {284 + dx},890 L {200 + dx},890 C {200 + dx},876 {224 + dx},868 {244 + dx},862 L {244 + dx},830 Z', ly, blk, .06)
    p('Buerzel', 'M 384,716 C 426,716 462,722 490,700 C 486,752 446,790 396,796 Z', .8, wh)
    p('Mantel', 'M 236,420 C 204,470 212,560 226,600 C 190,690 176,780 172,846 C 250,862 340,862 412,846 C 408,770 386,680 352,600 C 368,540 368,470 340,420 Z', 1.4, plum)
    p('Falte', strip([(262, 610), (246, 700), (240, 852)], 6), 1.8, plum2)
    p('Falte', strip([(318, 610), (338, 700), (348, 852)], 6), 1.8, plum2)
    p('Guertel', 'M 222,584 C 260,598 316,598 354,584 L 356,612 C 316,626 260,626 222,612 Z', 2, plum2)
    for ky in (470, 508, 546):
        p('Knopf', ell(238, ky, 7, 7), 2, amber)
    p('Hals', 'M 246,410 C 232,344 290,302 300,240 C 306,190 290,156 262,142 L 272,94 C 332,96 358,160 347,236 C 338,300 314,344 326,410 Z', 2.2, wh)
    p('Halsschatten', 'M 326,410 C 314,344 338,300 347,236 C 354,186 344,140 318,114 C 338,170 332,220 322,256 C 306,310 294,350 304,410 Z', 2.6, wh2)
    p('Kopf', 'M 314,106 C 292,78 248,78 224,102 C 206,118 194,130 180,142 C 192,158 222,162 250,160 C 286,160 326,148 314,106 Z', 3, wh)
    p('Schnabel', 'M 216,110 C 188,124 152,144 128,160 C 138,172 176,168 216,154 Z', 3.4, paper('#d8752e'))
    p('Schnabelspalt', strip([(134, 163), (170, 158), (212, 146)], 3), 3.8, blk)
    p('Zuegel', 'M 246,112 C 226,102 208,108 200,120 C 212,130 214,146 208,156 C 224,154 238,136 250,124 Z', 3.8, blk)
    p('Hoecker', ell(208, 113, 13, 11), 4, blk)
    p('Auge', ell(256, 120, 9, 9), 4, blk)
    p('Lid', 'M 244,118 C 250,108 264,108 272,118 L 270,121 C 262,114 252,114 246,121 Z', 4.4, plum2)
    p('Augenglanz', ell(253, 119, 2.6, 2.6), 4.4, paper('#ffffff', glow=.6))
    p('Hut', 'M 244,90 C 240,56 280,42 314,56 C 338,66 342,94 332,112 C 306,92 272,84 244,90 Z', 4.6, plum)
    p('Hutband', 'M 244,90 C 272,84 306,92 332,112 L 335,99 C 308,79 272,71 243,78 Z', 5, amber)
    p('Hutfeder', 'M 312,72 C 342,26 392,8 436,22 C 404,32 368,58 336,92 Z', 5, wh2)
    fur = [(290 + 82 * (1 + .10 * (i % 2)) * math.cos(t_), 408 + 44 * (1 + .16 * (i % 2)) * math.sin(t_)) for i, t_ in enumerate([2 * math.pi * k / 44 for k in range(44)])]
    p('Pelzkragen', poly(fur), 3.2, paper('#8b8580', 1.1))
    p('Aermel', 'M 318,436 C 366,476 362,590 312,650 L 276,632 C 300,586 300,520 292,470 Z', 3.8, plum)
    p('Pelzmanschette', 'M 270,628 L 318,652 L 310,674 L 262,650 Z', 4.2, paper('#8b8580', 1.1))
    p('Handschuh', ell(280, 668, 18, 16), 4, blk)
    p('Schnur', strip([(280, 672), (222, 734)], 5), 4.2, amber)
    p('Schnur', strip([(280, 672), (342, 734)], 5), 4.2, amber)
    p('Schachtel', 'M 204,742 L 360,742 L 360,838 C 320,854 244,854 204,838 Z', 4.4, paper('#d9b8a6'), .05)
    for q in range(5):
        p('Schachtelstreifen', f'M {222 + q * 28},744 L {232 + q * 28},744 L {232 + q * 28},848 L {222 + q * 28},848 Z', 6.2, plum)
    p('Schachteldeckel', 'M 194,732 C 236,718 328,718 370,732 L 370,758 C 328,772 236,772 194,758 Z', 6.8, paper('#efe0d2'), .03)

if 'serena' in CAST:  # nightingale: a plain brown bird in a dress that is anything but
    use('Serena')
    p = figure('serena', .685, 9.95, 1.46, 26, 890, 270)
    br, br2, pale = paper('#8f6544', 1.05), paper('#a4552f', 1.05), paper('#e3d0b2')
    dress, dress2, gl = paper('#1f7d74', 1.1, .45), paper('#155a55', 1.1, .45), paper('#17171c', 1.1, .5)
    gold, silver = paper('#f0c35a', rough=.15, glow=.12, bump=.05), paper('#bfeee2', rough=.12, glow=.08, bump=.05)
    for dx, ly in ((0, 0), (58, .5)):
        p('Schuh', f'M {292 + dx},890 L {288 + dx},852 L {262 + dx},852 C {256 + dx},872 {226 + dx},878 {212 + dx},890 L {262 + dx},890 L {276 + dx},872 L {284 + dx},890 Z', ly, gold, .05)
    p('Schwanz', 'M 346,596 C 412,652 462,740 486,838 C 444,820 396,776 360,704 Z', .8, br2)
    p('Schwanzfeder', strip([(356, 616), (412, 700), (470, 822)], 5), 1.2, paper('#7c3d22'))
    p('Zugarm', 'M 322,366 C 372,398 420,470 446,548 L 416,560 C 384,500 344,452 300,420 Z', 1.2, br)
    p('Zughandschuh', 'M 376,440 C 408,470 436,518 450,556 C 446,574 424,578 414,562 C 398,524 374,488 350,464 Z', 1.6, gl)
    p('Ruecken', 'M 306,190 C 352,246 368,318 356,392 L 296,392 C 310,330 302,250 286,204 Z', 1.8, br)
    p('Brust', 'M 240,200 C 194,246 176,310 188,372 L 330,372 C 344,310 336,250 310,196 Z', 2.2, pale)
    p('Kleid', 'M 188,340 C 178,420 204,500 214,540 C 186,640 168,760 148,868 C 230,884 340,884 422,868 C 402,760 372,640 340,540 C 356,470 362,410 352,340 C 300,364 236,364 188,340 Z', 2.6, dress)
    p('Kleidfalte', strip([(250, 548), (226, 700), (212, 872)], 6), 3, dress2)
    p('Kleidfalte', strip([(300, 548), (330, 700), (352, 872)], 6), 3, dress2)
    rnd = random.Random(21)
    for q in range(120):
        yy = rnd.uniform(366, 856)
        a_, b_ = (188 + (yy - 340) * .13, 352 - (yy - 340) * .06) if yy < 540 else (214 - (yy - 540) * .195, 340 + (yy - 540) * .245)
        p('Paillette', ell(rnd.uniform(a_ + 12, b_ - 12), yy, 5.5, 5.5), 3.4, gold if q % 3 else silver, .006)
    p('Kopf', 'M 332,150 C 328,96 276,70 232,86 C 196,98 180,130 184,162 C 190,202 230,224 276,218 C 318,212 336,188 332,150 Z', 3, br)
    p('Kehle', 'M 184,160 C 188,204 230,226 276,218 C 268,192 226,172 184,160 Z', 3.4, pale)
    p('Schnabel oben', 'M 194,126 C 168,130 138,136 112,146 C 140,152 168,153 192,152 Z', 3.2, paper('#5b4633'))
    p('Schnabel unten', 'M 190,156 C 170,160 148,168 134,178 C 156,182 178,178 196,170 Z', 3.2, paper('#75593e'))
    p('Augenring', ell(232, 140, 25, 25), 3.6, pale)
    p('Auge', ell(231, 141, 19, 19), 4, paper('#0f0b0a', rough=.3, bump=.1))
    p('Augenglanz', ell(225, 133, 6, 6), 4.4, paper('#ffffff', glow=.6))
    p('Lidschatten', 'M 204,132 C 212,106 248,104 262,128 C 246,116 222,116 204,132 Z', 4.4, dress)
    p('Wimpern', 'M 252,118 L 276,102 L 260,124 L 282,116 L 262,132 Z', 4.6, gl)
    p('Stirnband', 'M 208,98 C 240,98 292,106 330,130 L 333,148 C 290,122 238,114 198,114 Z', 4.2, gold)
    p('Federschmuck', 'M 288,112 C 300,56 350,26 396,30 C 390,72 348,112 304,124 Z', 4.6, silver)
    p('Schmuckstein', ell(294, 116, 11, 11), 5, paper('#b5382d', rough=.2))
    red = [paper('#a83a3a', 1.1), paper('#c4524a', 1.1)]
    boa = [bez([(196, 320), (220, 392), (320, 396), (356, 316)], q / 9) for q in range(10)] + [(364 + 4 * math.sin(q), 340 + q * 25) for q in range(9)]
    for q, (bx_, by_) in enumerate(boa):
        p('Boa', poly([(bx_ + 27 * (1 + .18 * (j % 2)) * math.cos(t_), by_ + 27 * (1 + .18 * (j % 2)) * math.sin(t_)) for j, t_ in enumerate([2 * math.pi * k / 22 + q for k in range(22)])]), 3.8 + .5 * (q % 2), red[q % 2])
    p('Arm', 'M 306,392 C 346,420 340,500 300,520 C 262,534 230,520 210,498 L 226,474 C 246,490 266,490 276,478 C 286,452 282,412 306,392 Z', 5, br)
    p('Handschuh', 'M 324,470 C 326,500 316,514 300,520 C 262,534 220,520 200,492 C 204,474 218,468 230,476 C 248,490 268,490 278,474 Z', 5.4, gl)

if 'trunk' in CAST:  # huge wardrobe trunk on castors; one hand is enough to pull it
    use('Schrankkoffer')
    kd, h0 = 10.0, .10
    a, b = X(PLACE.get('trunk', .738), kd), X(PLACE.get('trunk', .738), kd) + .74
    tk, edge = paper('#35506a', 1.15), paper('#5a3318', 1.2)
    box('Schrankkoffer', a, b, kd, kd + .52, h0, h0 + 1.22, tk, .025, tag='trunk')
    m = (a + b) / 2
    for x0_, x1_ in ((a - .008, a + .05), (b - .05, b + .008), (m - .02, m + .02)):
        box('Kofferleiste', x0_, x1_, kd - .012, kd + .53, h0 - .006, h0 + 1.226, edge, .006)
    for z_ in (.02, .40, .82, 1.16):
        box('Kofferleiste quer', a - .008, b + .008, kd - .014, kd + .53, h0 + z_, h0 + z_ + .045, edge, .006)
    for x_ in (a - .012, b - .078):
        for z_ in (h0 - .008, h0 + 1.14):
            box('Messingecke', x_, x_ + .09, kd - .022, kd + .06, z_, z_ + .09, amber, .01)
    box('Kofferschloss', m - .05, m + .05, kd - .03, kd - .01, h0 + .60, h0 + .72, amber, .008)
    for q, (x_, z_, col) in enumerate(((a + .20, .66, '#c9a86a'), (b - .19, .30, '#b7584a'), (b - .18, 1.02, '#7fa39a'))):
        cut('Aufkleber', ell(x_, h0 + z_, .085, .062), kd - .012, paper(col), svg=False, thick=.004)
        cut('Aufkleber innen', ell(x_, h0 + z_, .062, .042), kd - .016, cream, svg=False, thick=.004)
    for x_ in (a + .09, b - .09):
        for y_ in (kd + .05, kd + .45):
            cyl('Rolle', (x_, y_ - .02, .045), (x_, y_ + .02, .045), .045, .045, metal, n=20)
            box('Rollenhalter', x_ - .02, x_ + .02, y_ - .03, y_ + .03, .06, h0, metal, 0)
    hx_ = X(PLACE.get('serena', .685), 9.95) + (432 - 270) * 1.46 / 864
    hz_ = (890 - 560) * 1.46 / 864
    cyl('Zuggriff', (hx_, kd - .02, hz_), (a + .02, kd - .02, hz_ + .10), .014, .014, strap, n=12)

if 'oskar' in CAST:  # mole, conductor, on one knee among his labels
    use('Oskar')
    p = figure('oskar', .105, 7.75, 1.12, 222, 890, 300, flip=True)
    fur, fur2, pink = paper('#4a474d', 1.1), paper('#35333a', 1.1), paper('#d99a8c')
    uni, uni2, red = paper('#2f4a52', 1.15), paper('#213740', 1.15), paper('#a3392f', 1.1)
    p('Bein hinten', 'M 226,650 C 196,716 188,800 198,866 C 210,884 250,890 292,884 L 300,890 L 470,890 C 486,866 474,846 440,840 L 376,830 C 398,780 398,720 382,664 Z', .6, uni2)
    p('Schuh', 'M 432,890 L 430,842 C 462,828 502,838 512,866 L 512,890 Z', 1, paper('#17120f', rough=.35, bump=.1), .08)
    p('Jacke', 'M 268,396 C 218,440 200,560 212,684 C 262,708 340,712 394,694 C 410,590 396,460 344,392 Z', 1.6, uni)
    p('Jackensaum', 'M 212,672 C 262,696 340,700 395,682 L 394,694 C 340,712 262,708 212,684 Z', 2, amber)
    for ky in (470, 528, 586, 644):
        p('Knopf', ell(226 + (ky - 470) * .01, ky, 8, 8), 2, amber)
    p('Riemen', strip([(352, 410), (300, 540), (236, 672)], 12), 2.2, paper('#5a3318', 1.2))
    p('Tasche', 'M 330,620 L 404,620 L 408,700 L 326,700 Z', 2.4, paper('#5a3318', 1.2), .05)
    p('Kragen', 'M 252,392 C 280,412 324,410 352,388 L 358,414 C 326,436 276,438 246,418 Z', 2.6, uni2)
    p('Kopf', 'M 332,300 C 306,262 246,258 214,290 C 186,312 140,334 104,350 C 92,360 96,378 112,382 C 160,394 214,402 256,408 C 312,412 346,374 342,336 C 341,320 338,310 332,300 Z', 3, fur)
    p('Schnauze', 'M 146,331 C 116,342 88,350 80,362 C 80,378 98,386 124,386 C 140,374 148,352 146,331 Z', 3.4, pink)
    p('Nasenloch', ell(90, 362, 5, 4), 3.8, fur2)
    for q in (-1, 0, 1):
        p('Schnurrhaar', strip([(138, 366), (112, 384 + q * 9 + 6), (92, 398 + q * 13)], 1.8), 3.8, cream, .004)
    p('Maul', strip([(120, 384), (160, 388), (196, 380)], 3.5), 3.6, fur2)
    p('Brillenglas', ell(216, 326, 33, 33), 3.8, paper('#a9c9cf', rough=.08, glow=.12, bump=.02))
    p('Auge', ell(212, 328, 5, 5), 4.2, paper('#0b0a0a', rough=.3, bump=.1))
    p('Brille', ell(216, 326, 37, 37) + ' ' + ell(216, 326, 30, 30), 4.4, amber)
    p('Buegel', strip([(252, 322), (290, 316), (326, 318)], 5), 4.4, amber)
    p('Muetze', 'M 214,286 C 204,238 244,218 290,226 C 336,234 348,272 340,306 C 300,286 256,280 214,286 Z', 4.8, red)
    p('Muetzenband', 'M 212,276 C 256,268 302,274 341,294 L 340,308 C 300,288 256,282 214,290 Z', 5.2, uni2)
    p('Muetzenzeichen', ell(240, 256, 10, 10), 5.2, amber)
    p('Schirm', 'M 246,282 C 210,280 178,290 162,304 C 190,310 224,304 250,298 Z', 5.6, paper('#15110f', rough=.35, bump=.1))
    p('Zettel', 'M 98,402 L 162,396 L 168,462 L 104,468 Z', 4, cream)
    for q in range(3):
        p('Zettelschrift', strip([(110, 418 + q * 15), (152, 414 + q * 15)], 4), 4.3, paper('#5d6d78'))
    p('Aermel', 'M 326,428 C 366,470 340,574 272,576 C 224,570 182,512 164,462 L 200,438 C 220,476 248,508 270,502 C 286,482 284,432 326,428 Z', 4.4, uni)
    p('Manschette', 'M 164,464 L 200,438 L 207,450 L 171,477 Z', 4.8, amber)
    p('Grabhand', 'M 166,466 C 148,460 138,444 142,424 L 150,434 L 152,412 L 164,428 L 170,408 L 180,428 L 192,416 L 194,434 L 202,442 Z', 4.7, pink)
    # luggage labels blown across the platform
    use('Gepaeckzettel')
    for u_, v_, rot in ((.215, .945, .5), (.265, .805, -.6), (.315, .955, .2), (.375, .845, 1.1), (.425, .925, -.3)):
        d_ = floor_d(v_)
        lb = box('Zettel', X(u_, d_) - .09, X(u_, d_) + .09, d_ - .055, d_ + .055, .016, .021, cream, .002)
        lb.rotation_euler[2] = rot
        for q in (-.02, .012):
            w_ = box('Zettelschrift', X(u_, d_) - .055, X(u_, d_) + .05, d_ + q - .006, d_ + q + .006, .021, .0225, paper('#5d6d78'), 0)
            c_ = Vector((0, q, 0)); c_.rotate(lb.rotation_euler)
            w_.location.x, w_.location.y = X(u_, d_) + c_.x, d_ + c_.y
            w_.rotation_euler[2] = rot

if 'adele' in CAST:  # goose, serves the tea, seen by nobody
    use('Adele')
    p = figure('adele', .455, 10.2, 1.56, 98, 890, 280, flip=True)
    gs, gs2, wh = paper('#a89c8b', 1.05), paper('#82766a', 1.05), paper('#efe9dc')
    drs, drs2, org = paper('#2d333c', 1.15), paper('#1f242c', 1.15), paper('#d9843a')
    for dx, ly in ((0, 0), (72, .5)):
        p('Bein', f'M {236 + dx},812 L {256 + dx},812 L {254 + dx},872 L {238 + dx},872 Z', ly, org)
        p('Schuh', f'M {266 + dx},890 L {264 + dx},862 L {232 + dx},862 C {226 + dx},874 {198 + dx},878 {190 + dx},890 Z', ly + .3, drs2, .07)
    p('Buerzel', 'M 396,690 C 432,690 462,694 482,676 C 480,722 446,756 404,762 Z', .6, gs)
    p('Schleife', 'M 366,560 C 400,520 446,526 442,556 C 446,592 404,600 366,574 Z', 1, wh)
    p('Schleifenband', 'M 372,566 L 392,564 L 424,680 L 398,684 Z', .9, wh)
    p('Kleid', 'M 236,372 C 194,430 174,560 160,828 C 240,844 344,844 426,828 C 422,640 402,450 350,372 Z', 1.4, drs)
    p('Hals', 'M 232,392 C 232,316 262,270 256,216 L 328,196 C 348,260 344,322 354,392 Z', 1.8, gs)
    for q in range(5):
        p('Halsfeder', strip([(262 + q * 4, 262 + q * 22), (290 + q * 4, 272 + q * 22), (322 + q * 4, 258 + q * 22)], 4), 2.2, gs2)
    p('Kopf', 'M 332,180 C 324,140 282,124 244,134 C 214,142 198,164 200,186 C 206,210 240,224 276,222 C 314,220 338,206 332,180 Z', 2.4, gs)
    p('Schnabel', 'M 210,160 C 182,168 148,182 132,196 C 140,210 172,214 212,208 Z', 2.8, org)
    p('Schnabelspalt', strip([(138, 201), (170, 200), (208, 190), (218, 182)], 3.5), 3.2, paper('#8e4d1c'))
    p('Augenring', ell(250, 172, 14, 14), 2.8, org)
    p('Auge', ell(249, 172, 10, 10), 3.2, paper('#0f0b0a', rough=.3, bump=.1))
    p('Augenglanz', ell(246, 168, 3.4, 3.4), 3.6, paper('#ffffff', glow=.6))
    p('Haube', 'M 246,136 C 250,104 300,96 328,122 C 346,140 348,164 338,182 C 320,154 286,138 246,136 Z', 3.2, wh)
    for q in range(7):
        hx_, hz_ = bez([(244, 134), (284, 134), (324, 154), (340, 184)], q / 6)
        p('Haubenspitze', ell(hx_, hz_, 9, 9), 3.6, cream)
    p('Schuerze', 'M 222,424 C 192,540 178,680 172,806 C 214,816 262,816 304,806 C 312,680 306,540 290,424 Z', 1.9, wh)
    p('Schuerzensaum', 'M 173,790 C 214,800 262,800 305,790 L 304,806 C 262,816 214,816 172,806 Z', 2.2, paper('#d5cdbc'))
    p('Schuerzenband', 'M 196,556 C 250,572 320,572 382,556 L 383,576 C 320,592 250,592 193,576 Z', 2.4, wh)
    p('Kragen', 'M 226,378 C 262,356 330,356 360,380 L 352,410 C 312,390 268,390 236,408 Z', 2.6, wh)
    p('Tablett', 'M 34,500 L 222,500 L 214,513 L 42,513 Z', 3.2, paper('#b9a06a', rough=.35), .24)
    p('Kanne', 'M 134,460 C 134,436 190,436 190,460 C 194,484 182,499 162,499 C 142,499 130,484 134,460 Z', 4.4, wh, .05)
    p('Kannendeckel', 'M 140,444 C 146,428 178,428 184,444 Z', 4.6, paper('#7a9a98'), .04)
    p('Kannenknauf', ell(162, 428, 6, 6), 4.6, amber)
    p('Tuelle', 'M 138,482 C 120,480 116,462 108,450 L 120,447 C 126,456 130,462 138,464 Z', 4.4, wh)
    p('Henkel', ell(196, 468, 16, 18) + ' ' + ell(196, 468, 9, 11), 4.2, wh)
    for cx_ in (62, 92):
        p('Tasse', f'M {cx_ - 14},474 L {cx_ + 14},474 C {cx_ + 14},490 {cx_ + 8},499 {cx_},499 C {cx_ - 8},499 {cx_ - 14},490 {cx_ - 14},474 Z', 4.8, wh, .035)
        p('Tassenrand', strip([(cx_ - 14, 477), (cx_ + 14, 477)], 5), 6.2, paper('#7a9a98'))
    p('Aermel', 'M 326,418 C 372,458 354,556 292,566 C 250,570 212,558 184,546 L 192,508 C 222,520 256,518 270,502 C 286,480 286,430 326,418 Z', 5.4, drs)
    p('Manschette', 'M 184,546 L 192,508 L 206,513 L 199,552 Z', 5.8, wh)
    p('Fluegelhand', 'M 192,544 C 172,546 152,536 144,518 C 162,512 184,508 196,514 Z', 5.6, gs)

# ------------------------------------------------------------- paper joints
# Every figure gets a hinged lower jaw, an eyelid and a head that tilts on the
# neck, like a jointed paper puppet. hinge -> tip is the closed mouth line,
# chin the rest of the jaw's outline, angles in degrees (half, open).
JOINTS = {
    'ignaz': dict(hinge=(374, 375), tip=(450, 358), chin=[(444, 372), (412, 389), (374, 400)], col=('#e6c79a', 1), ang=(11, 21), layer=7.3, eye=(346, 286, 19, 21), lid='#b98d5c', lidlayer=8.1, neck=(268, 410)),
    'priscilla': dict(hinge=(194, 233), tip=(130, 239), chin=[(136, 249), (168, 256), (206, 260)], col=('#eaddc8', 1), ang=(9, 18), layer=5, eye=(235, 183, 24, 23), lid='#664632', lidlayer=5.6, neck=(300, 250)),
    'edgar': dict(hinge=(216, 147), tip=(36, 158), chin=[(70, 163), (150, 167), (218, 163)], col=('#a87c34', 1), ang=(4, 8), layer=3.7, eye=(236, 134, 13, 13), lid='#8d9aa3', lidlayer=5.5, neck=(270, 172)),
    'martin': dict(hinge=(186, 244), tip=(102, 256), chin=[(108, 265), (150, 272), (198, 277)], col=('#77746f', 1), ang=(8, 15), layer=4.7, eye=(222, 188, 15, 15), lid='#77746f', lidlayer=5.3, neck=(290, 270)),
    'mary': dict(hinge=(214, 147), tip=(130, 163), chin=[(142, 169), (180, 168), (217, 156)], col=('#c4642a', 1), ang=(7, 13), layer=4.1, eye=(256, 120, 11, 11), lid='#4b2338', lidlayer=4.6, neck=(286, 150)),
    'serena': dict(hinge=(196, 153), tip=(114, 147), chin=[(132, 158), (168, 165), (200, 169)], col=('#75593e', 1), ang=(11, 21), layer=3.5, eye=(231, 141, 22, 22), lid='#1f7d74', lidlayer=4.7, neck=(276, 214)),
    'oskar': dict(hinge=(204, 380), tip=(118, 386), chin=[(126, 396), (164, 402), (212, 408)], col=('#4a474d', 1.1), ang=(8, 15), layer=3.7, eye=(212, 328, 8, 8), lid='#a9c9cf', lidlayer=4.3, neck=(306, 396)),
    'adele': dict(hinge=(216, 185), tip=(134, 200), chin=[(146, 208), (180, 212), (214, 209)], col=('#c5712c', 1), ang=(8, 15), layer=3.3, eye=(249, 172, 14, 14), lid='#82766a', lidlayer=3.8, neck=(292, 214)),
}
HEAD = ('Kopf', 'Gesicht', 'Maske', 'Ohr', 'Auge', 'Braue', 'Nase', 'Mund', 'Muetze', 'Dienstmarke', 'Schnabel', 'Scheitel', 'Schmuck', 'Pupille', 'Melone',
        'Hut', 'Krempe', 'Stirn', 'Wange', 'Schnauze', 'Maul', 'Wimpern', 'Streifen', 'Kinn', 'Brille', 'Buegel', 'Zuegel', 'Hoecker', 'Lid', 'Federschmuck',
        'Schnurrhaar', 'Haube', 'Gelenk')
MOUTH, LID, TILT = {}, {}, {}
inside, tongue, line = paper('#3a1512', 1), paper('#a8524c', 1), paper('#1d1512', 1)
for tag, j in JOINTS.items():
    if tag not in PUT or 'ohneignaz' in CAST and tag == 'ignaz':
        continue
    p = PUT[tag]
    h, t = j['hinge'], j['tip']
    sg = 1 if t[0] > h[0] else -1
    use('Gelenke ' + tag)
    if tag == 'ignaz':  # the hinged jaw brings its own mouth line
        for o in [o for o in bpy.data.objects if o.name.startswith('Mund')]:
            bpy.data.objects.remove(o)
    def turn(q, a_):
        a_ = math.radians(a_ * sg)
        dx, dy = q[0] - h[0], q[1] - h[1]
        return (h[0] + dx * math.cos(a_) - dy * math.sin(a_), h[1] + dx * math.sin(a_) + dy * math.cos(a_))
    if tag == 'edgar':  # his old lower beak would show behind the moving one
        for o in [o for o in bpy.data.objects if o.name.startswith('edgar Schnabel unten')]:
            bpy.data.objects.remove(o)
    if tag == 'serena':
        for o in [o for o in bpy.data.objects if o.name.startswith('serena Schnabel unten')]:
            bpy.data.objects.remove(o)
    for state, a_ in (('zu', 0), ('half', j['ang'][0]), ('open', j['ang'][1])):
        parts = [p('Gelenk Kiefer', poly([turn(q, a_) for q in [h, t] + j['chin']]), j['layer'] + .35, paper(*j['col']), .008)]
        if a_:
            parts.append(p('Gelenk Rachen', poly([h, t, turn(t, a_)]), j['layer'] + .1, inside, .004))
            m_ = [(h[0] + (t[0] - h[0]) * q, h[1] + (t[1] - h[1]) * q) for q in (.1, .5, .72)]
            parts.append(p('Gelenk Zunge', poly([turn(m_[0], a_)] + [turn((q[0], q[1] - 5), a_ * .93) for q in m_[1:]] + [turn(m_[2], a_)]), j['layer'] + .2, tongue, .004))
        else:
            parts.append(p('Gelenk Mundlinie', strip([h, ((h[0] + t[0]) / 2, (h[1] + t[1]) / 2 + 1), t], 2.6), j['layer'] + .6, line, .003))
        MOUTH.setdefault(tag, {})[state] = parts
    ex, ey, rx, ry = j['eye']
    LID[tag] = [p('Gelenk Lid', ell(ex, ey, rx, ry), j['lidlayer'] + 1.4, paper(j['lid']), .006),
                p('Gelenk Lidstrich', strip([(ex + rx * math.cos(q), ey + ry * (.15 + .45 * math.sin(q))) for q in [math.pi * k / 8 for k in range(9)]], 4), j['lidlayer'] + 1.8, line, .003)]
    wx, wz = p.world(*j['neck'])
    e = bpy.data.objects.new('Hals ' + tag, None)
    group.objects.link(e)
    e.location = (wx, 0, wz)
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        n_ = o.name[len(tag) + 1:] if o.name.startswith(tag + ' ') else o.name if tag == 'ignaz' and o.get('hotspot') == 'ignaz' else ''
        if n_.startswith(HEAD) or (n_.startswith('Schirm') and tag in ('ignaz', 'oskar') and not n_.startswith('Schirms')) or (tag == 'serena' and n_.startswith('Kehle')):
            if n_.startswith('Halstuch'):
                continue
            o.parent = e
            o.matrix_parent_inverse = e.matrix_world.inverted()
    TILT[tag] = e
def pose(tag, mouth='zu', lid=False, tilt=0):
    for state, parts in MOUTH[tag].items():
        for o in parts:
            o.hide_render = state != mouth
    for o in LID[tag]:
        o.hide_render = not lid
    TILT[tag].rotation_euler[1] = math.radians(tilt) * PUT[tag].turn * (-1 if JOINTS[tag]['tip'][0] < JOINTS[tag]['hinge'][0] else 1)
for tag in MOUTH:
    pose(tag)

if 'ohneignaz' in CAST:
    for o in list(bpy.data.collections['Ignaz'].objects):
        bpy.data.objects.remove(o)
if 'ohnewagen' in CAST:  # the train has left, the old engine stays behind
    for o in list(bpy.data.collections['Zug'].objects):
        if o.name.startswith(('Wagen', 'Langtraeger')) or o.location.x > C0 - .12:
            bpy.data.objects.remove(o)
if 'letztesblatt' in CAST:
    bl = sorted([o for o in bpy.data.collections['Koffer'].objects if o.name.startswith('Bluetenblatt') and o.location.z < .1], key=lambda o: o.location.x)
    for o in list(bpy.data.collections['Koffer'].objects):
        if o != bl[len(bl) // 2]:
            bpy.data.objects.remove(o)
    bl[len(bl) // 2].scale = (1.6, 1.6, 1.6)
    bl[len(bl) // 2].location.z -= .012
if 'ohnekoffer' in CAST:  # luggage is loaded; only the petals on the ground stay
    for o in list(bpy.data.collections['Koffer'].objects):
        if not (o.name.startswith('Bluetenblatt') and o.location.z < .1):
            bpy.data.objects.remove(o)

# canopy edge in front, frames the stage
use('Buehnenrahmen')
FD = 8
fr = [(-3.4, 6)]
n = 26
zf = Z(.022, FD)
for i in range(n):
    x0f, wf = -3.4 + 6.8 * i / n, 6.8 / n
    fr += [(x0f + wf * k / 8, zf - .075 * math.sin(math.pi * k / 8)) for k in range(9)]
fr += [(3.4, 6)]
cut('Vordach', poly(fr), FD, paper(P['canopy'], 1.5, glow=.25), svg=False, thick=.05)

# ------------------------------------------------------------------ light, render
use('Licht')
light('AREA', 'Mondlicht', (-5, 3, 8), P['key'], P['key_w'], (0, 12, .5), size=3)
light('AREA', 'Gegenlicht', (6, 19, 7), P['key'], P['key_w'] * 1.1, (1, 12, .5), size=2.5)
light('AREA', 'Tuerschein', (X(.045, WD), WD - .5, 1.4), '#ffb550', 60, (X(.10, 12), 12, 0), size=1.1)
light('AREA', 'Treppenlicht', ((SX0 + SX1) / 2, S0 + .25, -.35), P['lamp'], 26, ((SX0 + SX1) / 2, S1, -.4), size=.5)
light('AREA', 'Buehnenlicht', (-1.6, 5.2, 3.6), '#ffd9a8', 95, (-.5, 11, .7), size=.7)
light('AREA', 'Banklicht', (-3.6, 6.6, 3.2), '#ffd9a8', 75, (-3.2, 10.7, .9), size=.7)
light('AREA', 'Treppenplatzlicht', (.9, 5.6, 3.0), '#ffd9a8', 45, (1.5, 9.9, .8), size=.7)
light('AREA', 'Zuglicht', (2.2, 6.5, 3.4), '#ffd9a8', 70, (3.2, 12.4, 1), size=.7)
light('AREA', 'Radlicht', (L0 + .9, 10.7, .9), '#ffd9a8', 14, (L0 + 1.2, TD, .1), size=.5)
light('POINT', 'Lokschein', (L0 + .1, 10.6, 2.4), P['lamp'], 28, shadow_soft_size=.5)

w = bpy.data.worlds.new('Welt')
sc.world = w
w.use_nodes = True
bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None)
if bg is None:
    bg = w.node_tree.nodes.new('ShaderNodeBackground')
    o = w.node_tree.nodes.new('ShaderNodeOutputWorld')
    w.node_tree.links.new(bg.outputs[0], o.inputs[0])
bg.inputs[0].default_value, bg.inputs[1].default_value = lin(P['key']), P['fill']

sc.render.engine = 'CYCLES'
dev = 'CPU'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'HIP'
    prefs.get_devices()
    gpus = [d for d in prefs.devices if d.type == 'HIP']
    for d in prefs.devices:
        d.use = d.type == 'HIP'
    if gpus:
        sc.cycles.device, dev = 'GPU', gpus[0].name
except Exception as e:
    print('GPU unavailable:', e)
print('DEVICE', dev)
sc.cycles.samples, sc.cycles.use_denoising = args.samples, True
sc.cycles.max_bounces, sc.cycles.transparent_max_bounces = 6, 8
sc.view_settings.view_transform = 'AgX'
try:
    sc.view_settings.look = 'AgX - Medium High Contrast'
except TypeError:
    pass
sc.view_settings.exposure = P['exposure']
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1200, args.scale
sc.render.image_settings.file_format = 'PNG'
os.makedirs(args.out, exist_ok=True)
sc.render.filepath = os.path.join(args.out, f'gleis-{args.look}.png')

bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
found = {}
for o in bpy.data.objects:
    if 'hotspot' in o:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        for c in me.vertices:
            p = world_to_camera_view(sc, cam, e.matrix_world @ c.co)
            r = found.setdefault(o['hotspot'], [999, 999, -999, -999])
            u, v = p.x * 100, (1 - p.y) * 100
            r[0], r[1], r[2], r[3] = min(r[0], u), min(r[1], v), max(r[2], u), max(r[3], v)
result = {}
for k, r in found.items():
    r = [max(0, r[0]), max(0, r[1]), min(100, r[2]), min(100, r[3])]
    result[k] = dict(rendered=[round(r[0], 1), round(r[1], 1), round(r[2] - r[0], 1), round(r[3] - r[1], 1)], case=RECTS.get(k))
    print('HOTSPOT', k, result[k])
print('MISSING', sorted(set(RECTS) - set(found)))
json.dump(result, open(os.path.join(args.out, f'gleis-{args.look}.hotspots.json'), 'w'), indent=1)
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
def region(u0, v0, u1, v1):
    sc.render.use_border = sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x = u0, u1
    sc.render.border_min_y, sc.render.border_max_y = 1 - v1, 1 - v0
if args.region:
    region(*[float(q) for q in args.region.split(',')])
sc.render.use_persistent_data = bool(args.anim)
bpy.ops.render.render(write_still=True)
if args.anim:
    # one picture per pose with all heads moving at once (every render has a
    # fixed overhead); the player's build step cuts the heads out
    RX, RY = 1920 * args.scale // 100, 1200 * args.scale // 100
    tags = [t for t in args.anim.split(',') if t in TILT]
    frames = {}
    for tag in tags:
        box_ = [9e9, 9e9, -9e9, -9e9]
        for tl in (0, 2.6):
            pose(tag, 'open', True, tl)
            bpy.context.view_layer.update()
            dg = bpy.context.evaluated_depsgraph_get()
            for o in TILT[tag].children:
                e = o.evaluated_get(dg)
                for c in e.to_mesh().vertices:
                    q = world_to_camera_view(sc, cam, e.matrix_world @ c.co)
                    box_ = [min(box_[0], q.x * RX), min(box_[1], (1 - q.y) * RY), max(box_[2], q.x * RX), max(box_[3], (1 - q.y) * RY)]
        x0, y0 = max(0, int(box_[0]) - 14), max(0, int(box_[1]) - 14)
        frames[tag] = [x0, y0, min(RX, int(box_[2]) + 15) - x0, min(RY, int(box_[3]) + 15) - y0]
    states = dict(half=('half', False, 0), open=('open', False, 0), blink=('zu', True, 0), tilt=('zu', False, 2.6), tilt_half=('half', False, 2.6), tilt_open=('open', False, 2.6))
    for name, st in states.items():
        for tag in tags:
            pose(tag, *st)
        sc.render.filepath = os.path.join(args.out, f'pose_{name}.png')
        bpy.ops.render.render(write_still=True)
    json.dump(dict(size=[RX, RY], frames=frames), open(os.path.join(args.out, 'anim.json'), 'w'))
