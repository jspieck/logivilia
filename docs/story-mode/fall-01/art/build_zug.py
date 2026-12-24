# Case 1, the rooms on the night train. Figures, paper, camera and the talking
# heads come from build_gleis.py; this file only builds rooms and says who stands where.
#
#   blender -b --factory-startup -P build_zug.py -- --look nebel --raum speise --out DIR [--anim a,b] [--scale 60] [--samples 32]
#
# --raum: speise (dinner) | pause (dinner, stage empty) | gang (Oskar knocks) | gangalle (everybody up)
#         abteil (compartment 4) | fund (loot on the tray) | verhoer (same, other passengers)
#         chapter 2: schilder (name plates) | fuenf (compartment 5) | gepaeck (luggage car) | gangfalk (Edgar in the
#         corridor, plates put right) | gestaendnis (Serena confesses) | gangrichtig (corridor, plates put right)
#         chapter 3: drei, zwei (compartments 3 and 2) | aussage (Martin and Mary at a table)
import os, sys
HERE_ = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(HERE_, 'build_gleis.py'), encoding='utf8').read()
def part(a, b):
    i = SRC.index(a) if a else 0
    return SRC[i:SRC.index(b, i)] if b else SRC[i:]
def run(code, swaps=()):
    for x, y in swaps:
        assert x in code, x
        code = code.replace(x, y)
    exec(compile(code, 'build_gleis.py (Teil)', 'exec'), globals())

run(part('', '# -------------------------------------------------------------------- backdrop'),
    [("args = ap.parse_args(", "ap.add_argument('--raum', required=True)\nargs = ap.parse_args(")])
R = args.raum
SPEISE, GANG, FUND = R in ('speise', 'pause'), R.startswith('gang') or R == 'schilder', R in ('fund', 'verhoer')
ABTEIL, NACHTS = R in ('abteil', 'fuenf', 'drei', 'zwei'), R in ('gestaendnis', 'aussage')

# who: u, depth, faces right?, lifted by (negative = sits behind a table)
STAGE = {
    'speise': dict(martin=(.075, 10.2, 1, -.02), ignaz=(.300, 10.15, 1, -.12), priscilla=(.470, 10.2, 0, -.08), serena=(.672, 10.9, 0, .22), adele=(.565, 9.2, 1, 0), edgar=(.842, 10.2, 0, -.24), mary=(.966, 10.2, 0, -.16)),
    'gang': dict(ignaz=(.335, 9.5, 1, 0), oskar=(.700, 9.5, 0, 0)),
    'gangalle': dict(martin=(.060, 9.9, 1, 0), mary=(.170, 9.7, 0, 0), ignaz=(.335, 9.5, 1, 0), oskar=(.475, 9.6, 0, 0), serena=(.610, 9.6, 0, 0), adele=(.735, 9.8, 0, 0), edgar=(.880, 9.6, 0, 0)),
    'abteil': dict(ignaz=(.305, 6.45, 1, 0)),
    'schilder': dict(ignaz=(.345, 8.0, 1, 0), oskar=(.945, 8.2, 0, 0)),
    'gangfalk': dict(ignaz=(.300, 9.5, 1, 0), oskar=(.500, 9.6, 1, 0), edgar=(.800, 9.7, 0, 0)),
    'gangrichtig': dict(ignaz=(.335, 9.5, 1, 0), oskar=(.700, 9.5, 0, 0)),
    'fuenf': dict(ignaz=(.440, 6.35, 1, 0), serena=(.665, 6.25, 0, 0), adele=(.885, 6.2, 0, 0)),
    'drei': dict(ignaz=(.425, 6.35, 1, 0), martin=(.680, 6.25, 0, 0)),
    'zwei': dict(ignaz=(.530, 6.3, 1, 0), mary=(.755, 6.2, 0, 0), martin=(.915, 6.3, 0, 0)),
    'gepaeck': dict(ignaz=(.365, 8.6, 1, 0), oskar=(.535, 8.7, 0, 0)),
    'gestaendnis': dict(martin=(.060, 9.7, 1, 0), mary=(.165, 9.6, 1, 0), ignaz=(.300, 10.15, 1, -.12), serena=(.472, 10.2, 0, -.06), adele=(.640, 9.6, 0, 0), oskar=(.755, 9.6, 0, 0), edgar=(.895, 9.6, 0, 0)),
    'aussage': dict(martin=(.295, 10.15, 1, -.20), mary=(.478, 10.2, 0, -.16), ignaz=(.115, 9.5, 1, 0), adele=(.760, 10.3, 0, 0)),
    'fund': dict(ignaz=(.170, 6.6, 1, .52), martin=(.575, 6.7, 0, .58), mary=(.800, 6.7, 0, .50)),
    'verhoer': dict(ignaz=(.170, 6.6, 1, .52), adele=(.420, 6.9, 0, .52), serena=(.625, 6.7, 0, .64), edgar=(.850, 6.7, 0, .34)),
}
STAGE['pause'] = {k: v for k, v in STAGE['speise'].items() if k not in ('serena',)}
STAGE['pause']['adele'] = (.585, 9.2, 0, 0)
WHO = STAGE[R]
args.cast = ','.join(k for k in WHO if k != 'ignaz')
BD, HIDE = 10.45, []
IU, ID_, _, IDZ = WHO['ignaz']
RECTS = {'ignaz': [IU * 100, 0, 0, 0]}
floor_d = lambda v: ID_

# ------------------------------------------------------------------- figures
F = part('def figure(', "if 'ohneignaz' in CAST:")
i_ = F.index('# Ignaz: a hedgehog in profile')
run(F[:i_])
figure0 = figure
def figure(tag, u, d, height, y0, y1, cx, flip=False):
    u, d, right, dz = WHO[tag]
    if tag == 'martin' and not SPEISE:   # stands: same body, longer legs
        height, y1 = 1.60, 1043
    if tag == 'oskar':                   # stands
        height, y1 = 1.42, 1069
    put0 = figure0(tag, u, d, height, y0, y1, cx, bool(right))
    def put(name, path, layer, mat, thick=.016):
        o = put0(name, path, layer, mat, thick)
        o.location.z += dz
        return o
    put.world = lambda x, y: (put0.world(x, y)[0], put0.world(x, y)[1] + dz)
    put.turn = put0.turn
    PUT[tag] = put
    return put
F = F[i_:]
a_, b_ = F.index('    # newspaper on the wet seat'), F.index("if 'mary' in CAST:")
F = F[:a_] + '\n' + F[b_:]
a_, b_ = F.index('    # luggage labels blown'), F.index("if 'adele' in CAST:")
F = F[:a_] + '\n' + F[b_:]
i_ = F.index('# ------------------------------------------------------------- paper joints')
swaps = [('892 * S)', '892 * S + IDZ)'), ('at[1] - y_ * S)', 'at[1] - y_ * S)')]
if not SPEISE:  # Martin's straight legs instead of the seated ones
    a_, b_ = F.index("    for dx, ly in ((-34, 0), (0, 1.6)):"), F.index("    p('Jacke', 'M 262,300")
    F = F[:a_] + """    for dx, ly in ((0, 0), (72, .5)):
        p('Bein', f'M {224 + dx},610 L {300 + dx},610 L {290 + dx},1016 L {240 + dx},1016 Z', ly, trou)
        p('Schuh', f'M {292 + dx},1043 L {290 + dx},1006 L {244 + dx},1006 C {236 + dx},1020 {204 + dx},1026 {190 + dx},1043 Z', ly + .4, shoe, .07)
""" + F[b_:]
a_, b_ = F.index("    p('Bein hinten', 'M 226,650"), F.index("    p('Jacke', 'M 268,396")
F = F[:a_] + """    for dx, ly in ((0, 0), (84, .5)):
        p('Bein', f'M {218 + dx},670 L {306 + dx},670 L {296 + dx},1040 L {236 + dx},1040 Z', ly, uni2)
        p('Schuh', f'M {300 + dx},1069 L {297 + dx},1030 L {240 + dx},1030 C {230 + dx},1046 {196 + dx},1050 {182 + dx},1069 Z', ly + .4, paper('#17120f', rough=.35, bump=.1), .07)
""" + F[b_:]
i_ = F.index('# ------------------------------------------------------------- paper joints')
run(F[:i_], swaps)

# things nobody carries indoors
GONE = ['mary Schachtel', 'mary Schnur', 'martin Streichholz', 'martin Zuendkopf', 'priscilla Papier', 'priscilla Blatt', 'priscilla Bluete',
        'edgar Regenschirm', 'edgar Schirm', 'edgar Griff', 'edgar Stock']
if not SPEISE:
    GONE += ['adele Tablett', 'adele Kanne', 'adele Tuelle', 'adele Henkel', 'adele Tasse', 'edgar Melone', 'edgar Hutband', 'edgar Krempe']
for o in list(bpy.data.objects):
    if o.name.startswith(tuple(GONE)):
        bpy.data.objects.remove(o)
if not SPEISE:   # one in the morning
    exec(compile(open(os.path.join(HERE_, 'nachtwaesche.py'), encoding='utf8').read(), 'nachtwaesche.py', 'exec'), globals())
run(F[i_:].split("if 'ohneignaz' in CAST:")[0])

# --------------------------------------------------------------------- rooms
wood, wood2, dark = paper('#6b4432', 1.1), paper('#4d2f24', 1.1), paper('#2a1b17', 1.2)
green, red, brass = paper('#2f4d4a', 1.1), paper('#7a2f2c', 1.1), amber
linen, linen2 = paper('#ece3d0'), paper('#cfc4ac')
night, snow = paper('#24404c', glow=.35), paper('#e9efe2', glow=.55)

def window(u0, u1, z0, z1, y, cords=True, curtain=red, loose=False):
    a, b = (u0, u1)
    box('Fensterrahmen', a - .08, b + .08, y - .06, y, z0 - .08, z1 + .08, wood2)
    box('Nacht', a, b, y - .075, y - .06, z0, z1, night, 0)
    rnd = random.Random(int(a * 100))
    for q in range(46):
        r = rnd.uniform(.008, .022)
        cut('Flocke', ell(rnd.uniform(a + .03, b - .03), rnd.uniform(z0 + .05, z1 - .03), r, r), y - .08, snow, svg=False, thick=.003)
    pts = [(a + (b - a) * k / 14, z0 + .10 + .05 * math.sin(k * .8 + a) + .10 * (k / 14)) for k in range(15)]
    cut('Schneewehe', poly([(a, z0), *pts, (b, z0)]), y - .085, snow, svg=False, thick=.01)
    box('Sprosse', (a + b) / 2 - .015, (a + b) / 2 + .015, y - .10, y - .085, z0, z1, wood2, 0)
    w = (b - a) * .20
    for sg, e in ((1, a - .05), (-1, b + .05)):
        zt, zm = z1 + .10, z0 + (z1 - z0) * .32
        if loose and sg > 0:   # its cord is missing: hangs straight down
            for k in range(4):
                a_, b_ = e + sg * w * .5 * k, e + sg * w * .5 * (k + 1)
                cut('Vorhang', f'M {a_:.3f},{zt} L {b_:.3f},{zt} C {b_ + .02:.3f},{zm + .2} {b_ - .02:.3f},{zm} {b_ + .01:.3f},{z0 - .16} L {a_ + .01:.3f},{z0 - .16} C {a_ - .02:.3f},{zm} {a_ + .02:.3f},{zm + .2} {a_:.3f},{zt} Z', y - .12 - (.014 if k % 2 else 0), curtain, svg=False)
            continue
        for k in range(3):   # gathered folds, tied at zm
            t0, t1 = k / 3, (k + 1) / 3
            cut('Vorhang', f'M {e + sg * w * 1.5 * t0:.3f},{zt} L {e + sg * w * 1.5 * t1:.3f},{zt} C {e + sg * w * 1.4 * t1:.3f},{zt - .35} {e + sg * w * .75 * t1:.3f},{zm + .2} {e + sg * w * .6 * t1:.3f},{zm} L {e + sg * w * .95 * t1:.3f},{z0 - .12} L {e + sg * w * .95 * t0:.3f},{z0 - .12} L {e + sg * w * .6 * t0:.3f},{zm} C {e + sg * w * .75 * t0:.3f},{zm + .2} {e + sg * w * 1.4 * t0:.3f},{zt - .35} {e + sg * w * 1.5 * t0:.3f},{zt} Z', y - .12 - (.012 if k == 1 else 0), curtain, svg=False)
        if cords:
            box('Kordel', min(e - sg * .02, e + sg * w * .66), max(e - sg * .02, e + sg * w * .66), y - .16, y - .14, zm - .018, zm + .018, brass, .006, tag='kordel')
            cyl('Quaste', (e + sg * w * .5, y - .15, zm), (e + sg * w * .5, y - .15, zm - .15), .010, .026, brass, n=12, tag='kordel')
    cyl('Stange', (a - .16, y - .13, z1 + .12), (b + .16, y - .13, z1 + .12), .016, .016, brass, n=12)

def wall_lamp(x, y, z, power=16):
    box('Wandarm', x - .03, x + .03, y - .10, y, z - .07, z + .05, brass)
    cut('Lampenschirm', poly([(x - .07, z + .21), (x + .07, z + .21), (x + .13, z + .03), (x - .13, z + .03)]), y - .13, paper('#ffcf86', glow=1.7), svg=False)
    light('POINT', 'Wandlicht', (x, y - .28, z + .05), P['lamp'], power, shadow_soft_size=.12)

def car(D, H, x0, x1, sill=.95):
    """back wall, floor, ceiling of a carriage; the wall stands at depth D"""
    box('Wand', x0, x1, D, D + .1, 0, H, paper('#5f7069', 1.0))
    box('Brustung', x0, x1, D - .03, D, 0, sill, wood)
    box('Leiste', x0, x1, D - .06, D, sill, sill + .06, wood2)
    box('Deckenleiste', x0, x1, D - .10, D, H - .16, H, wood2)
    box('Boden', x0, x1, 3, D, -.06, 0, paper('#4a3a33', 1.1))
    box('Decke', x0, x1, 5.6, D, H, H + .05, paper('#b79a78', .8))
    for q in range(5):
        d = 6 + q * (D - 6) / 5
        box('Spant', x0, x1, d, d + .10, H - .05, H, wood2)

def vase(x, y, z, k=1.0, wilt=False):
    cut('Vase', poly([(x - .035 * k, z), (x + .035 * k, z), (x + .055 * k, z + .13 * k), (x - .055 * k, z + .13 * k)]), y, paper('#8fb0ae'), svg=False, thick=.06)
    bouquet(x, y, z + .2 * k, k)
def bouquet(x, y, z, k):
    leaf, pk = paper('#4f7350', 1.1), [paper('#e58aa6'), paper('#f0b3c3'), paper('#d86f90')]
    for q in range(6):
        a = math.radians(20 + q * 28)
        ex, ez = x + .17 * k * math.cos(a), z + .13 * k * math.sin(a)
        cut('Blatt', poly([(x - .012, z - .08 * k), (ex, ez), (x + .012, z - .08 * k)]), y - .02, leaf, svg=False)
    for j, (fx, fz, r) in enumerate(((-.12, .02, .048), (-.05, .09, .052), (.045, .08, .046), (-.055, -.01, .046), (.03, .005, .052), (.115, .015, .040))):
        fx, fz, r = x + fx * k, z + fz * k, r * k
        cut('Bluete', poly([(fx + r * (1 + .16 * math.cos(6 * t)) * math.cos(t), fz + r * (1 + .16 * math.cos(6 * t)) * math.sin(t)) for t in [2 * math.pi * i / 36 for i in range(36)]]), y - .05 - .015 * (j > 2), pk[j % 3], svg=False, tag='blumen')
        cut('Bluetenmitte', ell(fx, fz, r * .3, r * .3), y - .075 - .015 * (j > 2), paper('#f4d9a0'), svg=False)

def dining(D, night_only=False):
    car(D, 2.75, -6, 6)
    w = W(D)
    for u in (.105, .385, .665, .945):
        x = X(u, D)
        window(x - .62, x + .62, 1.16, 2.18, D - .05)
    for u in (.245, .525, .805):
        wall_lamp(X(u, D), D - .03, 1.72, 9 if night_only else 14)

if SPEISE or NACHTS:
    use('Speisewagen')
    D = 11.7
    dining(D, NACHTS)
    box('Laeufer', -5, 5, 8.0, 9.9, 0, .008, red, 0)
    def table(u, d, cups):
        c = X(u, d)
        a, b = c - .40, c + .40
        box('Tischplatte', a, b, d - .32, d + .32, .70, .73, linen, .004)
        n = 7
        pts = [(a - .015, .73)] + [(a - .015 + (b - a + .03) * k / (n * 2), .30 - .035 * (k % 2)) for k in range(n * 2 + 1)] + [(b + .015, .73)]
        cut('Tischtuch', poly(pts), d - .335, linen, svg=False)
        cut('Tuchkante', poly([(p[0], p[1] + (.05 if 0 < i < len(pts) - 1 else -.36)) for i, p in enumerate(pts)][1:-1] + [(p[0], p[1]) for p in pts[1:-1]][::-1]), d - .345, red, svg=False, thick=.006)
        box('Tischfuss', c - .05, c + .05, d - .05, d + .05, 0, .70, dark)
        box('Fussplatte', c - .22, c + .22, d - .14, d + .14, 0, .04, dark)
        # small lamp
        cyl('Lampenfuss', (c, d + .14, .73), (c, d + .14, .93), .035, .012, brass, n=20)
        cyl('Tischlampe', (c, d + .14, .92), (c, d + .14, 1.07), .115, .065, paper('#ffcf86', glow=1.8), n=30)
        light('POINT', 'Tischlicht', (c, d - .12, 1.12), P['lamp'], 7, shadow_soft_size=.1)
        for sg in cups:
            x = c + sg * .24
            cyl('Teller', (x, d - .10, .732), (x, d - .10, .745), .07, .10, linen2, n=30)
            cyl('Glas', (x - sg * .11, d + .02, .732), (x - sg * .11, d + .02, .84), .022, .032, paper('#a9c9cf', rough=.1), n=20)
    table(.385, 9.9, () if NACHTS else (-1, 1))
    if SPEISE:
        table(.185, 9.9, (-1,)); table(.764, 9.9, (1,)); table(.898, 9.9, (1,))
        vase(X(.385, 9.9) + .02, 9.70, .73, .95)
    def seat(u, d, w_=.62):   # upholstered bench back behind whoever sits there
        c = X(u, d)
        box('Lehne', c - w_ / 2, c + w_ / 2, d + .22, d + .34, .0, 1.02, green, .04)
        box('Lehnenholz', c - w_ / 2 - .03, c + w_ / 2 + .03, d + .20, d + .36, 1.02, 1.08, wood2, .02)
        box('Sitz', c - w_ / 2, c + w_ / 2, d - .16, d + .26, .30, .46, green, .04)
    for u in (.285, .485) if NACHTS else (.070, .285, .485, .857, .975):
        seat(u, 10.45)
        if u > .1:   # the end of the bench hides the legs of whoever sits there in profile
            c = X(u, 9.95)
            box('Sitzwange', c - .33, c + .33, 9.93, 9.98, 0, .50, green, .03)
            box('Sitzwangenholz', c - .35, c + .35, 9.92, 9.99, .50, .54, wood2, .012)
            box('Sockelholz', c - .33, c + .33, 9.92, 9.99, 0, .07, wood2, .006)
    # little stage with a curtain between two windows
    sx = X(.672, 10.9)
    box('Podest', sx - .62, sx + .62, 10.55, 11.35, 0, .20, wood2)
    box('Podestkante', sx - .64, sx + .64, 10.53, 10.56, .15, .21, brass)
    for q in range(9):
        a = sx - .62 + q * 1.24 / 9
        cut('Buehnenvorhang', poly([(a, .2), (a + .15, .2), (a + .15, 2.45), (a, 2.45)]), 11.42 - .02 * (q % 2), red if q % 2 else paper('#8c3a35', 1.1), svg=False)
    pts = [(sx - .70 + 1.40 * k / 24, 2.33 - .09 * abs(math.sin(math.pi * k / 6))) for k in range(25)]
    cut('Schabracke', poly([(sx - .70, 2.52)] + pts + [(sx + .70, 2.52)]), 11.36, paper('#5f2422', 1.1), svg=False)
    if R == 'pause':  # a small sign says why nobody sings
        box('Staender', sx - .012, sx + .012, 10.86, 10.88, .2, .95, brass, 0)
        box('Schild', sx - .27, sx + .27, 10.82, 10.85, .92, 1.22, cream)
        text('Pause', sx, 10.81, 1.07, .16, metal)
    if not NACHTS:
        light('AREA', 'Buehnenlicht', (sx - .8, 8.4, 2.6), '#ffd9a8', 34, (sx, 10.9, 1.1), size=.4)

elif GANG:
    use('Gang')
    SCHILDER, RICHTIG = R == 'schilder', R in ('gangfalk', 'gangrichtig')
    D = 9.2 if SCHILDER else 10.9
    car(D, 2.62, -6, 6, .86)
    L0_, L1_ = (7.2, 8.85) if SCHILDER else (8.6, 10.3)
    box('Laeufer', -5, 5, L0_, L1_, 0, .008, red, 0)
    for z in (L0_ + .12, L1_ - .18):
        box('Laeuferkante', -5, 5, z, z + .05, .008, .010, amber, 0)
    names = {2: 'Mary', 3: 'Martin', 4: 'Serena' if RICHTIG else 'Priscilla', 5: 'Priscilla' if RICHTIG else 'Serena', 6: 'Edgar Falk'}
    doors = (3, 4, 5) if SCHILDER else (3, 4, 5, 6) if R == 'gangfalk' else (2, 3, 4, 5)
    if SCHILDER:   # a heavy suitcase was dragged from 5 to 4
        for dz_ in (0, .13):
            box('Schleifspur', X(.50, 8.6), X(.80, 8.6), 8.44 + dz_, 8.475 + dz_, .008, .0095, paper('#c99a78'), 0, tag='spur')
    if R == 'gangrichtig':   # Oskar's folding seat
        x = X(.50, D)
        box('Klappsitz', x - .20, x + .20, D - .40, D - .05, .44, .49, green, .015)
        box('Klapplehne', x - .20, x + .20, D - .07, D - .04, .50, .82, green, .015)
        box('Klappstuetze', x - .02, x + .02, D - .30, D - .05, .30, .44, brass, .005)
    for i, n in enumerate(doors):
        x = X(.20 + i * .30 if SCHILDER else .125 + i * .25, D)
        box(f'Tuerrahmen', x - .50, x + .50, D - .10, D, 0, 2.12, wood2)
        opened = n == 4 and R == 'gangalle' or n == 6
        if opened:   # slid aside, dark behind
            box('Dunkel', x - .42, x + .42, D - .115, D - .10, 0, 2.04, paper('#0d1316'), 0, tag='tuer4')
            box('Tuer offen', x + .20, x + .46, D - .14, D - .115, .02, 2.03, wood, tag='tuer4')
        else:
            t = 'tuer%d' % n
            box('Tuer', x - .42, x + .42, D - .13, D - .10, .02, 2.04, wood, tag=t)
            for z0, z1 in ((.14, .78),):
                box('Fuellung', x - .31, x + .31, D - .145, D - .13, z0, z1, paper('#5b382b', 1.1), .012)
            box('Milchglasrahmen', x - .29, x + .29, D - .145, D - .13, .98, 1.86, wood2)
            box('Milchglas', x - .25, x + .25, D - .155, D - .14, 1.02, 1.82, paper('#c9b88f', glow=.32) if n != 4 else paper('#4c5a5c', glow=.12), 0)
            for q in range(5):   # etched diamonds
                zq = 1.10 + q * .16
                cut('Schliff', poly([(x, zq - .045), (x + .04, zq), (x, zq + .045), (x - .04, zq)]), D - .160, paper('#e6dcc0', glow=.3) if n != 4 else paper('#66777a', glow=.1), svg=False, thick=.003)
            cyl('Klinke', (x + .355, D - .20, 1.00), (x + .355, D - .13, 1.00), .018, .018, brass, n=12)
            cyl('Klinke', (x + .365, D - .20, 1.00), (x + .255, D - .20, 1.00), .014, .014, brass, n=12)
        box('Namensschild', x - .40, x + .40, D - .13, D - .10, 2.17, 2.37, brass, .008, tag='schild%d' % n)
        box('Papierschild', x - .20, x + .36, D - .14, D - .13, 2.195, 2.345, cream, 0)
        text(names[n], x + .08, D - .148, 2.27, .115, metal)
        text(str(n), x - .30, D - .140, 2.27, .15, paper('#22262b'))
        for sx_ in (-.37, .37):   # screws; those of 4 and 5 are scratched bright
            cut('Schraube', ell(x + sx_, 2.345, .011, .011), D - .136, dark, svg=False, thick=.006)
            if n in (4, 5) and not RICHTIG:
                box('Kratzer', x + sx_ - .035, x + sx_ + .02, D - .1345, D - .133, 2.31, 2.316, paper('#fff2c4', glow=.2), 0)
        if i < len(doors) - 1:
            wall_lamp(x + (X(.65, D) if SCHILDER else X(.625, D)), D - .03, 1.62, 13)
    cyl('Handlauf', (-6, D - .16, .98), (-6 + .01, D - .16, .98), .02, .02, brass)

elif ABTEIL:
    use('Abteil')
    D = 7.25
    car(D, 2.55, -2.35, 2.35, .92)
    for sg in (-1, 1):   # side walls, seen at an angle
        box('Seitenwand', *sorted((sg * 2.12, sg * 2.35)), 5.4, D, 0, 2.55, paper('#5f7069', .9))
        box('Seitenbrustung', *sorted((sg * 2.09, sg * 2.13)), 5.4, D, 0, .92, wood)
        box('Schnittkante', *sorted((sg * 2.05, sg * 3.6)), 5.3, 5.42, -.1, 4, paper('#1c2a30', 1.0))
    box('Schnitt oben', -3.6, 3.6, 5.3, 5.42, 2.47, 4, paper('#1c2a30', 1.0))
    window(.05, 1.25, 1.20, 2.10, D - .05, loose=R == 'drei')
    wall_lamp(-.42, D - .03, 1.62, 13)
    # berth with somebody under a blanket: only the ears and a hoof show
    a, b, y0, y1 = -.62, 1.95, 6.35, 7.10
    box('Bettkasten', a, b, y0, y1, .06, .40, wood2, .02)
    box('Schublade', a + .2, a + 1.0, y0 - .015, y0, .12, .34, wood, .01)
    box('Knauf', a + .57, a + .63, y0 - .04, y0 - .015, .21, .25, brass, .01)
    box('Matratze', a + .02, b - .02, y0 + .01, y1, .40, .55, linen2, .04, tag='bett')
    cut('Kissen', 'M 0,0 C -10,-60 30,-84 90,-78 C 150,-90 200,-70 196,-20 C 200,10 180,14 100,12 C 40,16 6,14 0,0 Z', y0 + .16, linen, at=(1.38, .57), s=.0028, thick=.05)
    if R == 'abteil':
        cut('Beutel', 'M 0,0 C -20,-34 14,-58 52,-50 C 92,-60 132,-40 120,-6 C 116,8 8,10 0,0 Z', y0 - .02, paper('#6d5a3a', 1.1), at=(a + .08, .47), s=.0036, thick=.03, tag='beutel')
        cut('Beutelfalte', strip([(20, -36), (34, -18), (28, -4)], 4), y0 - .045, paper('#4c3d26', 1.1), at=(a + .08, .47), s=.0036)
        cut('Matratzenbeule', poly([(a + .04, .55), (a + .16, .62), (a + .34, .67), (a + .52, .63), (a + .70, .55)]), y0 + .02, linen2, svg=False, thick=.05)
        fur, fur2, pale = paper('#8f6a4c', 1.05), paper('#664632', 1.05), paper('#eaddc8')
        cut('Ohr', 'M 0,0 C 10,-44 48,-66 84,-60 C 84,-26 54,6 14,14 Z', y0 + .12, fur, at=(1.60, .80), s=.0030, tag='priscilla_decke')
        cut('Ohr innen', 'M 16,-2 C 24,-32 48,-50 72,-50 C 68,-26 48,-4 22,6 Z', y0 + .10, pale, at=(1.60, .80), s=.0030)
        cut('Decke', 'M -10,0 C -6,-60 40,-84 110,-86 C 190,-96 250,-124 330,-128 C 420,-132 470,-150 540,-148 C 610,-146 640,-110 642,-60 C 646,-20 640,0 640,0 L 636,70 C 560,52 500,82 430,66 C 340,50 280,84 190,66 C 120,54 50,78 -8,62 Z', y0 - .06, green, at=(-.02, .60), s=.00262, thick=.05, tag='priscilla_decke')
        for q, (px, py) in enumerate((((150, -90), (170, 58)), ((320, -126), (300, 58)), ((500, -146), (520, 56)))):
            cut('Deckenfalte', strip([px, ((px[0] + py[0]) / 2 + 14, (px[1] + py[1]) / 2), py], 5), y0 - .09, paper('#22403d', 1.1), at=(-.02, .60), s=.00262)
        cut('Mantelzipfel', 'M 0,0 L 120,-6 L 134,96 C 90,110 40,108 -8,98 Z', y0 - .10, paper('#5f6b4e', 1.1), at=(.98, .60), s=.0026, tag='mantel')
        cut('Flicken', poly([(38, 26), (92, 22), (96, 70), (42, 74)]), y0 - .12, paper('#8a5a4a'), at=(.98, .60), s=.0026)
        for k in range(4):
            cut('Stich', poly([(46 + k * 13, 20), (49 + k * 13, 20), (49 + k * 13, 32), (46 + k * 13, 32)]), y0 - .13, paper('#e8dcc0'), at=(.98, .60), s=.0026)
    else:   # made bed, blanket tucked in
        cut('Decke', 'M -10,2 C 60,-14 200,-22 330,-20 C 430,-22 500,-20 540,-12 L 548,60 C 440,74 320,58 210,70 C 120,76 50,62 -12,72 Z', y0 - .06, {'fuenf': green, 'drei': paper('#4a5570', 1.1), 'zwei': paper('#6a3550', 1.1)}[R], at=(-.02, .60), s=.00262, thick=.05, tag='bettdecke')
        cut('Deckenkante', 'M 470,-19 C 500,-20 525,-18 540,-12 L 548,60 C 520,64 495,66 474,66 Z', y0 - .10, linen, at=(-.02, .60), s=.00262)
    # wash stand with the flowers in a dry basin
    wx = -1.74
    box('Waschtisch', wx - .30, wx + .30, 6.72, 7.18, 0, .80, wood2, .015)
    box('Waschtischtuer', wx - .22, wx + .22, 6.70, 6.72, .10, .70, wood, .012)
    box('Waschplatte', wx - .34, wx + .34, 6.68, 7.19, .80, .84, linen, .008)
    if R != 'zwei':
        cyl('Becken', (wx, 6.92, .84), (wx, 6.92, .95), .13, .23, linen, n=40)
        cyl('Hahn', (wx, 7.16, .84), (wx, 7.16, 1.10), .015, .015, brass, n=12)
        cyl('Hahn', (wx, 7.16, 1.09), (wx, 7.02, 1.09), .015, .015, brass, n=12)
    if R == 'abteil':
        bouquet(wx - .02, 6.86, 1.02, 1.05)
    cut('Spiegelrahmen', ell(wx, 1.66, .27, .35), 7.19, brass, svg=False)
    cut('Spiegel', ell(wx, 1.66, .235, .315), 7.17, paper('#9fb8ba', rough=.12), svg=False, thick=.01)
    if R == 'abteil':
        # her suitcase, standing at the foot of the berth
        ka, kb, kd = -.80, -.24, 6.15
        leather, strap = paper(P['case'], 1.05), paper('#4a2c1c', 1.2)
        box('Koffer', ka, kb, kd, kd + .22, .02, .46, leather, .025, tag='koffer')
        for x in (ka + .10, kb - .15):
            box('Riemen', x, x + .05, kd - .012, kd + .23, .01, .468, strap, .004)
        box('Schloss', (ka + kb) / 2 - .04, (ka + kb) / 2 + .04, kd - .02, kd, .30, .37, brass, .006)
        cyl('Koffergriff', ((ka + kb) / 2 - .08, kd + .1, .51), ((ka + kb) / 2 + .08, kd + .1, .51), .014, .014, strap, n=12)
        cut('Anhaenger', 'M 0,0 L 60,-18 L 150,-18 L 138,-2 L 156,10 L 142,24 L 152,42 L 60,42 L 0,24 Z', kd - .03, cream, at=(kb - .20, .40), s=.0011, thick=.006)
        text('P', kb - .20 + .10, kd - .038, .387, .06, metal)
    def shelf(x):   # small folding table on the wall
        box('Klapptisch', x - .24, x + .24, 6.72, 7.16, .76, .79, wood, .008)
        cyl('Tischstuetze', (x, 7.16, .45), (x, 6.86, .76), .016, .016, brass, n=12)
    if R == 'fuenf':
        shelf(-1.13)
        cyl('Teering', (-1.24, 6.84, .791), (-1.24, 6.84, .794), .062, .062, paper('#c9a25a'), n=40, tag='teering')
        cyl('Teering innen', (-1.24, 6.84, .792), (-1.24, 6.84, .7955), .050, .050, wood, n=40)
        for k in range(3):   # autograph cards, violet ink
            box('Autogramm', -1.12 + k * .012, -1.00 + k * .012, 6.76 + k * .02, 6.84 + k * .02, .79 + k * .003, .793 + k * .003, linen, 0)
        cyl('Tintenfass', (-.96, 7.0, .79), (-.96, 7.0, .85), .035, .028, paper('#4b2a78', rough=.2), n=24)
        cyl('Feder', (-.96, 7.0, .85), (-.90, 7.02, 1.02), .006, .012, paper('#d9ccea'), n=8)
        cut('Handtuch', 'M 0,0 C -14,-30 10,-52 44,-50 C 70,-70 110,-60 124,-40 C 160,-36 164,-6 150,4 C 100,10 40,10 0,0 Z', y0 - .08, linen, at=(.17, .03), s=.0026, thick=.05, tag='handtuch')
        cut('Handtuchstreifen', strip([(36, -48), (48, -24), (42, 4)], 7), y0 - .115, paper('#6f8f9c'), at=(.17, .03), s=.0026)
        for k in range(16):   # her boa over the mirror
            t = k / 15
            cut('Boa', ell(wx - .30 + .60 * t, 1.42 - .30 * math.sin(math.pi * t), .052, .052), 7.10 - .012 * (k % 2), paper('#a83a3a' if k % 2 else '#c4524a', 1.1), svg=False)
    if R == 'drei':
        shelf(-1.13)
        # ash tray with a burnt letter, doctor's bag
        cyl('Aschenbecher', (-1.13, 6.84, .79), (-1.13, 6.84, .825), .10, .13, paper('#7c8f94', rough=.2), n=40, tag='asche')
        for k, (px, pz, a_) in enumerate(((-.05, .835, .3), (.02, .85, -.2), (.07, .835, .5), (-.01, .87, .1))):
            q_ = [(-.05, -.022), (.04, -.03), (.055, .012), (.0, .034), (-.045, .02)]
            cut('Brandpapier', poly([(-1.13 + px + u_ * math.cos(a_) - v_ * math.sin(a_), pz + u_ * math.sin(a_) + v_ * math.cos(a_)) for u_, v_ in q_]), 6.76 - .012 * k, paper('#2a211d') if k % 2 else paper('#d8c69c'), svg=False, thick=.004, tag='asche')
        bag = paper('#2b2523', 1.2, .5)
        cut('Arzttasche', 'M 0,0 L 0,-70 C 10,-104 30,-112 60,-114 L 120,-114 C 150,-112 170,-104 180,-70 L 180,0 Z', 6.45, bag, at=(-2.0, .02), s=.0029, thick=.16)
        cut('Taschenbuegel', strip([(62, -112), (66, -142), (114, -142), (118, -112)], 8), 6.42, bag, at=(-2.0, .02), s=.0029)
        box('Taschenschloss', -1.78, -1.70, 6.43, 6.45, .28, .33, brass, .004)
        # second pillow, something golden under it
        cut('Kissen zwei', 'M 0,0 C -10,-60 30,-84 90,-78 C 150,-90 200,-70 196,-20 C 200,10 180,14 100,12 C 40,16 6,14 0,0 Z', y0 + .06, linen2, at=(1.18, .64), s=.0027, thick=.05, tag='kissen2')
        cut('Kette', strip([(0, 0), (6, 10), (4, 22), (12, 30)], 3), y0 - .13, paper('#f0c35a', rough=.2, glow=.1), at=(1.30, .67), s=.0026, thick=.006, tag='anhaenger')
        cut('Anhaenger', ell(16, 42, 14, 17), y0 - .14, paper('#f0c35a', rough=.2, glow=.12), at=(1.30, .67), s=.0026, thick=.012, tag='anhaenger')
    if R == 'zwei':
        shelf(-.98)
        # her folding travel mirror; the window shows in it
        for a_, b_ in ((-1.27, -1.13), (-1.11, -.85), (-.83, -.69)):
            box('Spiegelfluegel', a_ - .015, b_ + .015, 6.84, 6.87, .80, 1.42, brass, .008, tag='spiegel')
            box('Spiegelglas', a_, b_, 6.83, 6.84, .83, 1.39, night, 0, tag='spiegel')
            cut('Spiegelschnee', poly([(a_, .83), (a_, .96), ((a_ + b_) / 2, 1.0), (b_, .95), (b_, .83)]), 6.825, snow, svg=False, thick=.003)
        for k, (px, pz) in enumerate(((-1.21, 1.2), (-1.03, 1.28), (-.93, 1.12), (-1.06, 1.08), (-.77, 1.25), (-.75, 1.06), (-.90, 1.31), (-1.18, 1.06))):
            cut('Spiegelflocke', ell(px, pz, .011, .011), 6.82, snow, svg=False, thick=.003)
        box('Spiegelsprosse', -.99, -.97, 6.815, 6.825, .83, 1.39, wood2, 0)
        # two glasses, one with lipstick
        for gx, lip in ((-.13, 1), (.10, 0)):
            cyl('Stiel', (wx + gx, 6.76, .84), (wx + gx, 6.76, .95), .008, .008, paper('#a9c9cf', rough=.1), n=12, tag='glaeser')
            cyl('Glasfuss', (wx + gx, 6.76, .84), (wx + gx, 6.76, .85), .045, .045, paper('#a9c9cf', rough=.1), n=30, tag='glaeser')
            cyl('Kelch', (wx + gx, 6.76, .95), (wx + gx, 6.76, 1.09), .022, .052, paper('#bcd6da', rough=.1), n=30, tag='glaeser')
            cyl('Wein', (wx + gx, 6.76, .952), (wx + gx, 6.76, 1.0), .0235, .037, paper('#7a2338', rough=.2), n=30)
            if lip:
                cut('Lippenstift', ell(wx + gx, 1.075, .020, .011), 6.70, paper('#b5382d'), svg=False, thick=.003, tag='glaeser')
        # cuff link in the folds of the blanket
        cut('Manschettenknopf', ell(0, 0, .042, .042), y0 - .12, paper('#f0c35a', rough=.2, glow=.1), at=(-.47, .50), svg=False, thick=.012, tag='knopf')
        text('M', -.47, y0 - .135, .50, .052, metal)

elif R == 'gepaeck':
    use('Gepaeckwagen')
    D = 10.0
    car(D, 2.62, -6, 6, .0)
    for q in range(26):   # boards instead of panelling
        box('Bretterwand', -5.2 + q * .4, -4.81 + q * .4, D - .05, D, 0, 2.46, wood if q % 2 else paper('#62402f', 1.1), .01)
    for z in (.55, 1.95):
        box('Querbalken', -5.2, 5.2, D - .10, D - .05, z, z + .10, wood2)
    flour, sack = paper('#f3ecdc', 1.0, .95), paper('#c4ab7f', 1.15)
    # stove with a glowing door
    sx = X(.085, 9.4)
    iron = paper('#23262a', 1.2, .5)
    box('Ofen', sx - .30, sx + .30, 9.15, 9.65, .12, .95, iron, .03)
    box('Ofenplatte', sx - .35, sx + .35, 9.10, 9.70, .95, 1.0, iron, .01)
    for a_ in (-.24, .24):
        box('Ofenfuss', sx + a_ - .03, sx + a_ + .03, 9.2, 9.28, 0, .12, iron)
    box('Ofentuer', sx - .17, sx + .17, 9.13, 9.15, .32, .66, paper('#3a3d40', 1.1), .01)
    for k in range(4):
        box('Glut', sx - .12, sx + .12, 9.12, 9.13, .37 + k * .07, .40 + k * .07, paper('#ff8a2c', glow=3), 0)
    cyl('Ofenrohr', (sx, 9.45, 1.0), (sx, 9.45, 2.62), .075, .075, iron, n=30)
    light('POINT', 'Ofenglut', (sx + .1, 8.85, .5), '#ff8a2c', 16, shadow_soft_size=.15)
    # chest with a bowl of dough under a cloth
    cx = X(.235, 9.4)
    box('Kiste', cx - .38, cx + .38, 9.2, 9.7, 0, .62, wood, .01)
    for z in (.2, .4):
        box('Kistenfuge', cx - .38, cx + .38, 9.19, 9.2, z, z + .012, dark, 0)
    cyl('Schuessel', (cx, 9.4, .62), (cx, 9.4, .84), .17, .27, linen2, n=50, tag='teig')
    cut('Teigtuch', 'M -112,4 C -84,-44 -40,-62 0,-62 C 40,-62 84,-44 112,4 L 104,40 L 74,20 L 40,46 L 6,22 L -34,44 L -70,20 L -102,38 Z', 9.10, linen, at=(cx, .85), s=.0027, tag='teig')
    for k in range(5):
        cut('Tuchkaro', strip([(-80 + k * 40, -34 + abs(k - 2) * 8), (-84 + k * 42, 18)], 4), 9.075, red, at=(cx, .85), s=.0027)
    # burst flour sack, flour on the floor and a track through it
    fx = X(.69, 9.3)
    sa = (fx - .16, .02)
    cut('Mehlsack', 'M -4,0 C -16,-40 -12,-110 0,-140 C 8,-160 40,-166 56,-172 L 86,-172 C 104,-166 134,-160 142,-140 C 154,-110 158,-40 148,0 Z', 9.35, sack, at=sa, s=.0040, thick=.22)
    cut('Sackhals', 'M 58,-168 C 60,-184 46,-196 40,-208 L 54,-203 L 64,-211 L 74,-204 L 86,-211 L 94,-203 L 106,-207 C 98,-196 84,-184 86,-168 Z', 9.33, sack, at=sa, s=.0040, thick=.10)
    cut('Sackschnur', 'M 55,-184 L 89,-184 L 90,-174 L 54,-174 Z', 9.21, red, at=sa, s=.0040, thick=.03)
    text('MEHL', fx - .16 + 72 * .004, 9.225, .02 + 116 * .004, .17, dark)
    cut('Riss', 'M 60,-74 L 92,-88 L 90,-44 L 108,-8 L 52,0 L 64,-38 Z', 9.20, paper('#fffaf0', 1, glow=.12), at=sa, s=.0040)
    cut('Mehlhaufen', 'M 10,4 C 40,-10 60,-30 84,-32 C 112,-28 140,-8 172,4 Z', 9.10, flour, at=(fx - .16, .01), s=.0040, thick=.10)
    mesh_pts = [(fx + .02 + 1.25 * math.cos(t) * (1 + .10 * math.sin(5 * t)), 8.55 + .85 * math.sin(t) * (1 + .12 * math.cos(4 * t))) for t in [2 * math.pi * k / 60 for k in range(60)]]
    def flat(name, pts, z, mat, tag=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata([(px, py, z) for px, py in pts], [], [list(range(len(pts)))])
        me.materials.append(mat)
        return add(name, me, tag)
    flat('Mehl', mesh_pts, .006, flour, 'mehl')
    print_ = paper('#5d4436', 1.1)
    for k in range(7):   # sole and heel, one foot after the other
        px, py = fx - .95 + k * .32, 8.42 + (.20 if k % 2 else -.10)
        flat('Abdruck', [(px + .095 * math.cos(t) + .045, py + .060 * math.sin(t)) for t in [2 * math.pi * j / 24 for j in range(24)]], .009, print_, 'abdruck')
        flat('Absatz', [(px - .095 + .026 * math.cos(t), py + .034 * math.sin(t)) for t in [2 * math.pi * j / 16 for j in range(16)]], .009, print_, 'abdruck')
    # Serena's wardrobe trunk, open
    tx = X(.885, 9.4)
    hide, edge = paper('#7a2f45', 1.1), paper('#d6b06a')
    for a_, b_, name in ((tx - .60, tx - .03, 'links'), (tx + .03, tx + .60, 'rechts')):
        box('Schrankkoffer ' + name, a_, b_, 9.35, 9.75, .06, 1.55, hide, .02, tag='trunk')
        box('Kofferfutter ' + name, a_ + .05, b_ - .05, 9.33, 9.35, .12, 1.49, paper('#e0c9a4'), 0, tag='trunk')
        for z in (.06, 1.49):
            box('Kofferkante', a_ - .01, b_ + .01, 9.32, 9.76, z, z + .06, edge, .006)
        for x in (a_ + .06, b_ - .06):
            cyl('Rolle', (x, 9.5, .03), (x, 9.58, .03), .03, .03, dark, n=16)
    cyl('Kleiderstange', (tx - .54, 9.30, 1.34), (tx - .09, 9.30, 1.34), .012, .012, brass, n=12)
    for k in range(3):
        hx = tx - .45 + k * .13
        cut('Buegel', strip([(hx, 1.35), (hx, 1.29), (hx - .10, 1.20), (hx + .10, 1.20), (hx, 1.29)], .012), 9.27 - .01 * k, paper('#a5793f'), svg=False)
    for k in range(3):
        box('Kofferlade', tx + .09, tx + .54, 9.30, 9.33, .62 + k * .28, .86 + k * .28, paper('#8c3a52', 1.1), .01)
        box('Ladenknauf', tx + .29, tx + .34, 9.28, 9.30, .72 + k * .28, .76 + k * .28, brass, .005)
    box('Kofferboden', tx + .08, tx + .55, 9.29, 9.33, .13, .56, green, .008, tag='boden')   # the false bottom
    box('Messingriegel', tx + .20, tx + .43, 9.27, 9.29, .33, .37, brass, .004, tag='boden')
    # other people's luggage on a shelf
    sh0, sh1 = X(.36, 9.7), X(.60, 9.7)
    box('Regal', sh0, sh1, 9.45, 9.95, 1.62, 1.67, wood2)
    for a_, b_, h_, col in ((.05, .62, .36, '#5d6b4a'), (.68, 1.10, .28, '#8a5a3a'), (1.14, 1.60, .42, '#3f4d5e')):
        box('Fremder Koffer', sh0 + a_, sh0 + b_, 9.50, 9.85, 1.67, 1.67 + h_, paper(col, 1.1), .03)
        box('Kofferriemen', sh0 + a_ + .10, sh0 + a_ + .14, 9.49, 9.86, 1.67, 1.675 + h_, dark, .004)
    wall_lamp(X(.31, D), D - .08, 1.75, 20); wall_lamp(X(.68, D), D - .08, 1.75, 20)

else:
    use('Speisewagen bei Nacht')
    D = 9.6
    dining(D, True)
    # evidence tray: green felt in a wooden frame, tilted towards us
    d = 4.0
    x0, x1, z0, z1 = X(.115, d), X(.885, d), Z(.80, d), Z(.475, d)
    box('Tablettrahmen', x0 - .05, x1 + .05, d, d + .05, z0 - .05, z1 + .05, wood2, .012)
    box('Filz', x0, x1, d - .012, d, z0, z1, green, 0)
    box('Tisch', -2.4, 2.4, d - .5, d + .6, z0 - .16, z0 - .05, linen, .01)
    y = d - .03
    zc = (z0 + z1) / 2
    silver, sil2, leather = paper('#c9d2d2', rough=.25), paper('#8d9a9c', rough=.3), paper('#5d3423', 1.15)
    xs = [x0 + (x1 - x0) * t for t in (.085, .235, .395, .585, .755, .915)]
    # 1 pocket watch, closed lid down, chain
    cx = xs[0]
    cyl('Uhr', (cx, y, zc - .02), (cx, y - .03, zc - .02), .095, .095, amber, n=60, tag='uhr')
    cut('Zifferblatt', ell(cx, zc - .02, .078, .078), y - .038, cream, svg=False, thick=.004)
    for q in range(12):
        a = q * math.pi / 6
        cut('Strich', strip([(cx + .060 * math.cos(a), zc - .02 + .060 * math.sin(a)), (cx + .072 * math.cos(a), zc - .02 + .072 * math.sin(a))], .005), y - .043, metal, svg=False, thick=.002)
    for ln, a, w_ in ((.042, 306, .009), (.062, 342, .006)):
        a = math.radians(a)
        cut('Zeiger', strip([(cx, zc - .02), (cx + ln * math.cos(a), zc - .02 + ln * math.sin(a))], w_), y - .048, metal, svg=False, thick=.003)
    cut('Nabe', ell(cx, zc - .02, .010, .010), y - .052, metal, svg=False, thick=.004)
    cut('Krone', ell(cx, zc + .095, .022, .022) + ' ' + ell(cx, zc + .095, .013, .013), y - .02, amber, svg=False)
    # 2 wedding ring
    cx = xs[1]
    cut('Ring', ell(cx, zc - .01, .052, .052) + ' ' + ell(cx, zc - .01, .038, .038), y, paper('#f0c35a', rough=.2, glow=.08), svg=False, thick=.03, tag='ring')
    # 3 powder compact with a sliding pattern
    cx = xs[2]
    cyl('Puderdose', (cx, y, zc - .01), (cx, y - .035, zc - .01), .105, .105, silver, n=60, tag='dose')
    for r in range(3):
        for c in range(3):
            if (r, c) != (2, 2):
                box('Schiebestein', cx - .066 + c * .046, cx - .024 + c * .046, y - .045, y - .035, zc + .034 - r * .046, zc + .076 - r * .046, paper('#6a3550', 1.2) if (r + c) % 2 else paper('#d9b8a6'), .003)
    # 4 leather letter case, worn monogram
    cx = xs[3]
    box('Briefmappe', cx - .145, cx + .145, y - .03, y, zc - .115, zc + .105, leather, .012, tag='mappe')
    box('Mappenlasche', cx - .145, cx + .145, y - .036, y - .03, zc + .01, zc + .105, paper('#70412c', 1.15), .006)
    for k in range(4):
        box('Zahlenrad', cx - .05 + k * .026, cx - .029 + k * .026, y - .05, y - .036, zc - .012, zc + .03, brass, .003)
    # 5 notebook in a silver case, locked
    cx = xs[4]
    box('Silberetui', cx - .078, cx + .078, y - .034, y, zc - .115, zc + .105, silver, .01, tag='etui')
    cut('Gravur', poly([(cx + .058 * math.sin(t), zc - .005 + .085 * math.cos(t)) for t in [2 * math.pi * k / 4 for k in range(4)]]) + ' ' + poly([(cx + .050 * math.sin(t), zc - .005 + .074 * math.cos(t)) for t in [2 * math.pi * k / 4 for k in range(4)]]), y - .038, sil2, svg=False, thick=.004)
    box('Etuischloss', cx + .050, cx + .088, y - .046, y - .03, zc - .03, zc + .015, amber, .004)
    # 6 six spoons
    cx = xs[5]
    for k in range(6):
        a = math.radians(-20 + k * 8)
        f = lambda px, pz: (cx - .02 + px * math.cos(a) + pz * math.sin(a), zc - .13 - px * math.sin(a) + pz * math.cos(a))
        cut('Loeffel', poly([f(-.006, 0), f(.006, 0), f(.004, .17), f(-.004, .17)]), y - .004 * k, silver, svg=False, thick=.006, tag='loeffel')
        cut('Loeffel', poly([f(.022 * math.cos(t), .20 + .036 * math.sin(t)) for t in [2 * math.pi * j / 24 for j in range(24)]]), y - .004 * k - .002, sil2 if k % 2 else silver, svg=False, thick=.007, tag='loeffel')
    light('AREA', 'Tablettlicht', (-.3, 2.4, 2.6), '#ffd9a8', 20, (0, d, zc), size=.5)

# ------------------------------------------------------------------ light, render
use('Licht')
near = ABTEIL or FUND
cam.data.dof.focus_distance = 6.4 if ABTEIL else 5.2 if FUND else 8.7 if R in ('schilder', 'gepaeck') else 10.0
cam.data.dof.aperture_fstop = 9 if FUND else 4
if near:
    light('AREA', 'Buehnenlicht', (.5, 3.7, 2.55) if FUND else (-1.9, 4.7, 2.42), '#ffd9a8', 58 if FUND else 60, (.3, 6.6, .9), size=.5)
    light('AREA', 'Mondlicht', (1.9, 4.6, 2.42), P['key'], 40, (-.5, 6.8, .8), size=1.4)
else:
    light('AREA', 'Buehnenlicht', (-2.4, 5.2, 2.5), '#ffd9a8', 105, (-1.0, 10.2, .9), size=.8)
    light('AREA', 'Buehnenlicht 2', (2.6, 5.2, 2.5), '#ffd9a8', 105, (1.4, 10.2, .9), size=.8)
    light('AREA', 'Mondlicht', (0, 3.5, 3.4), P['key'], 110, (0, 10.5, .6), size=2.5)
if FUND:   # or the lamps mirror in everybody's pupils
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.data.type == 'AREA':
            o.visible_glossy = False
P['fill'] *= .9
run(part("w = bpy.data.worlds.new('Welt')", None))
