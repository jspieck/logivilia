# What everybody wears at one in the morning. Run by build_zug.py after the
# figures are cut and before their heads get joints. Head things need a name
# that HEAD in build_gleis.py knows (Hut, Schmuck, Haube ...), so they tilt along.
# Two clues are sewn in: Serena's stage dress shows under her dressing gown, and
# Martin and Mary wear each other's belts.
OFF = {
    'ignaz': ('Mantel', 'Karo', 'Knopf', 'Cape', 'Arm', 'Hose', 'Schuh'),
    'martin': ('Jacke', 'Hemd', 'Krawatte', 'Revers', 'Aermel', 'Bein', 'Schuh', 'Manschette'),
    'mary': ('Mantel', 'Falte', 'Guertel', 'Knopf', 'Pelz', 'Aermel', 'Handschuh', 'Hut', 'Stiefel'),
    'serena': ('Zugarm', 'Zughandschuh', 'Boa', 'Arm', 'Handschuh', 'Federschmuck', 'Stirnband', 'Schmuckstein'),
    'edgar': ('Frack', 'Weste', 'Revers', 'Uhrkette', 'Halstuch', 'Nadel', 'Hosenbein', 'Aermel', 'Manschette', 'Kragen'),
    'adele': ('Kleid', 'Schuerze', 'Schleife', 'Kragen', 'Manschette', 'Aermel', 'Schuh'),
}
for o in list(bpy.data.objects):
    t = o.get('hotspot')
    if t in OFF and (o.name if t == 'ignaz' else o.name[len(t) + 1:]).startswith(OFF[t]):
        bpy.data.objects.remove(o)
use('Nachtwaesche')
plum, plum2 = paper('#6a3550', 1.15), paper('#4b2338', 1.15)
tan, tan2 = paper('#7d5b3d', 1.1), paper('#5e422b', 1.1)
flannel, stripe = paper('#e6dfcd'), paper('#5f7f96', 1.05)

def stripes(p, left, right, n, layer, mat, w=6, t0=0, t1=1):
    """stripes between two edges (cubic curves), following the body"""
    for i in range(1, n):
        q = i / n
        pts = []
        for k in range(11):
            t = t0 + (t1 - t0) * k / 10
            a, b = bez(left, t), bez(right, t)
            pts.append((a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q))
        p('Streifen Stoff' if p is not PUT.get('martin') else 'Stoffstreifen', strip(pts, w), layer, mat)

def bow(p, x, y, layer, mat, s=1.0, drop=90):
    p('Schlaufe', f'M {x},{y} C {x - 20 * s},{y - 26 * s} {x - 52 * s},{y - 22 * s} {x - 48 * s},{y + 2 * s} C {x - 46 * s},{y + 20 * s} {x - 18 * s},{y + 14 * s} {x},{y} Z', layer, mat)
    p('Schlaufe', f'M {x},{y} C {x + 20 * s},{y - 26 * s} {x + 48 * s},{y - 20 * s} {x + 44 * s},{y + 4 * s} C {x + 42 * s},{y + 20 * s} {x + 18 * s},{y + 14 * s} {x},{y} Z', layer, mat)
    p('Bandende', strip([(x - 2, y), (x - 12 * s, y + drop * .5), (x - 20 * s, y + drop)], 13 * s), layer - .2, mat)
    p('Bandende', strip([(x + 2, y), (x + 8 * s, y + drop * .4), (x + 6 * s, y + drop * .8)], 13 * s), layer - .2, mat)
    p('Knoten', ell(x, y, 10 * s, 10 * s), layer + .4, mat)

if 'ignaz' in PUT:   # flannel pyjamas, and the cap all the same
    p = PUT['ignaz']
    for dx, ly in ((0, 1.6), (88, 2.0)):
        p('Schlafanzugbein', f'M {190 + dx},770 L {288 + dx},770 L {280 + dx},866 L {204 + dx},866 Z', ly, flannel)
        for q in (18, 40, 62):
            p('Beinstreifen', strip([(200 + dx + q, 772), (204 + dx + q * .9, 864)], 6), ly + .35, stripe)
        p('Pantoffel', f'M {190 + dx},890 C {184 + dx},858 {222 + dx},850 {252 + dx},860 C {284 + dx},868 {298 + dx},876 {297 + dx},890 Z', ly + .4, paper('#7a2f2c', 1.1), .10)
        p('Pantoffelrand', f'M {190 + dx},880 L {297 + dx},880 L {297 + dx},890 L {190 + dx},890 Z', ly + .9, paper('#d8c39a'), .11)
    p('Schlafanzug', 'M 214,398 C 172,500 160,660 168,792 C 230,808 316,808 376,792 C 412,710 424,560 322,398 Z', 2.4, flannel)
    stripes(p, [(214, 398), (172, 500), (160, 660), (168, 792)], [(322, 398), (424, 560), (412, 710), (376, 792)], 8, 2.9, stripe, 8)
    p('Knopfleiste', strip([bez([(306, 420), (384, 560), (378, 700), (352, 796)], q / 12) for q in range(13)], 4), 3.1, stripe)
    for x_, y_ in ((350, 540), (362, 610), (362, 680), (354, 748)):
        p('Hemdknopf', ell(x_ - 14, y_, 8, 8), 3.5, paper('#f6efdd'))
    p('Tasche', 'M 232,660 L 300,664 L 296,728 L 234,724 Z', 3.2, flannel)
    p('Taschenrand', 'M 232,660 L 300,664 L 299,674 L 232,670 Z', 3.6, stripe)
    p('Aermel', 'M 224,440 C 190,500 200,590 250,612 C 300,630 350,612 384,596 L 372,552 C 340,566 304,574 284,558 C 270,540 280,500 290,462 Z', 5.0, flannel)
    for a_ in ([(238, 446), (206, 520), (226, 598), (372, 588)], [(254, 446), (224, 520), (246, 580), (370, 574)], [(270, 450), (244, 520), (262, 566), (368, 562)]):
        p('Aermelstreifen', strip([bez(a_, q / 12) for q in range(13)], 5), 5.3, stripe)
    p('Aermelsaum', 'M 384,598 L 371,550 L 360,554 L 372,602 Z', 5.6, stripe)

if 'martin' in PUT:  # pyjamas, brown dressing gown, somebody else's belt
    p = PUT['martin']
    for dx, ly in ((0, 0), (72, .5)):
        p('Schlafhose', f'M {224 + dx},700 L {302 + dx},700 L {296 + dx},1010 L {234 + dx},1010 Z', ly, flannel)
        for q in (16, 36, 56):
            p('Beinnaht', strip([(228 + dx + q, 702), (236 + dx + q * .8, 1008)], 5), ly + .35, stripe)
        p('Pantoffel', f'M {190 + dx},1043 C {186 + dx},1016 {222 + dx},1002 {262 + dx},1004 L {300 + dx},1006 L {300 + dx},1043 Z', ly + .5, tan2, .07)
    p('Bademantel', 'M 262,300 C 214,360 198,500 204,640 C 200,740 196,800 194,858 C 262,878 340,878 404,860 C 402,760 396,690 390,620 C 398,500 384,370 336,300 Z', 2.2, tan)
    p('Schlafhemd', 'M 262,300 C 240,330 226,372 218,430 L 238,470 C 248,400 262,340 284,304 Z', 2.6, flannel)
    for q in (0, 14):
        p('Hemdnaht', strip([(262 + q, 312), (236 + q, 372), (225 + q, 440)], 4), 2.95, stripe)
    p('Schalkragen', 'M 286,296 C 262,340 244,400 226,520 L 206,600 L 214,480 L 236,470 C 250,400 262,350 274,300 Z', 3.0, tan2)
    p('Schalkragen', 'M 312,296 C 280,330 262,400 240,560 L 216,604 L 232,500 C 246,410 262,340 286,298 Z', 3.3, tan2)
    p('Guertel', 'M 203,604 C 260,622 330,622 390,604 L 391,628 C 330,646 260,646 203,628 Z', 3.6, plum)
    bow(p, 228, 620, 4.0, plum, .8, 110)
    p('Bademantelsaum', 'M 195,842 C 262,862 340,862 403,844 L 404,860 C 340,878 262,878 194,858 Z', 2.6, tan2)
    p('Aermel', 'M 300,338 C 350,366 352,492 302,526 C 262,546 214,552 180,550 L 176,504 C 220,506 254,494 262,472 C 268,430 260,360 300,338 Z', 4.6, tan)
    p('Umschlag', 'M 180,552 L 176,502 L 200,503 L 204,551 Z', 5, tan2)

if 'mary' in PUT:    # plum silk, a sleeping mask, somebody else's belt
    p = PUT['mary']
    for dx, ly in ((0, 0), (72, .5)):
        p('Pantoffel', f'M {282 + dx},890 L {282 + dx},864 C {256 + dx},862 {226 + dx},868 {204 + dx},880 C {198 + dx},884 {198 + dx},890 {202 + dx},890 Z', ly, paper('#d9b8a6'), .06)
        p('Bommel', ell(222 + dx, 869, 9, 9), ly + 2.4, paper('#efe0d2'))
    p('Nachthemd', 'M 214,760 C 200,800 192,830 190,862 C 250,872 340,872 396,860 L 380,760 Z', 1.0, paper('#efe0d2'))
    p('Morgenmantel', 'M 236,404 C 200,470 210,560 226,600 C 192,690 182,770 180,832 C 250,850 340,850 410,832 C 404,760 386,680 352,600 C 368,540 372,470 338,404 Z', 1.4, plum)
    p('Mantelfalte', strip([(262, 610), (248, 700), (242, 838)], 6), 1.8, plum2)
    p('Mantelfalte', strip([(318, 610), (338, 700), (348, 838)], 6), 1.8, plum2)
    p('Schalkragen', 'M 232,398 C 260,424 316,426 344,398 L 352,436 C 320,470 280,500 236,586 L 216,560 C 226,510 232,460 224,430 Z', 2.8, paper('#d9b8a6'))
    p('Guertel', 'M 222,584 C 260,598 316,598 354,584 L 356,610 C 316,624 260,624 222,610 Z', 3, tan)
    bow(p, 236, 598, 3.4, tan, .85, 120)
    p('Aermel', 'M 318,436 C 366,476 366,590 318,660 L 262,636 C 296,586 300,520 292,470 Z', 3.8, plum)
    p('Umschlag', 'M 258,630 L 322,656 L 312,682 L 248,654 Z', 4.2, paper('#d9b8a6'))
    p('Fluegelhand', 'M 262,650 L 302,668 C 296,696 270,708 246,700 C 250,684 252,664 262,650 Z', 4, paper('#efece4'))
    p('Hut Schlafmaske', 'M 214,100 C 232,72 268,68 290,82 C 298,94 292,108 276,110 C 262,106 252,104 240,108 C 226,114 214,112 214,100 Z', 4.8, paper('#d9b8a6'))
    p('Hut Maskenrand', strip([(218, 100), (236, 82), (262, 76), (286, 86)], 4), 5.2, plum)
    p('Hut Maskenband', strip([(286, 92), (312, 100), (338, 122)], 8), 4.7, plum)

if 'serena' in PUT:  # fast asleep, she says. In sequins and full make-up
    p = PUT['serena']
    lila, lila2 = paper('#a18bb0', 1.05), paper('#7f6a8f', 1.05)
    p('Morgenmantel', 'M 214,296 C 176,350 176,460 200,540 C 176,630 160,720 154,792 C 230,812 350,812 424,790 C 402,700 376,620 346,540 C 366,460 372,350 330,290 Z', 4.0, lila)
    p('Mantelfalte', strip([(262, 560), (246, 660), (238, 800)], 6), 4.3, lila2)
    p('Mantelfalte', strip([(312, 560), (338, 680), (352, 798)], 6), 4.3, lila2)
    p('Schalkragen', 'M 204,300 C 236,338 304,336 336,290 L 350,330 C 320,380 270,420 214,530 L 194,500 C 200,440 200,380 188,340 Z', 4.6, lila2)
    p('Guertel', 'M 197,530 C 240,546 310,546 350,528 L 353,554 C 310,572 240,572 197,556 Z', 4.8, lila2)
    bow(p, 216, 544, 5.2, lila2, .85, 110)
    p('Aermel', 'M 306,372 C 352,404 350,510 304,540 C 268,556 226,546 200,524 L 218,480 C 240,494 262,494 274,476 C 284,450 278,398 306,372 Z', 5.6, lila)
    p('Umschlag', 'M 198,526 L 216,478 L 230,486 L 212,536 Z', 6, lila2)
    p('Fluegelhand', 'M 208,524 C 190,520 176,508 174,494 C 190,486 206,486 218,494 Z', 5.5, paper('#8f6544', 1.05))
    for k, (x_, y_, r_) in enumerate(((236, 82, 17), (274, 78, 19), (312, 96, 18), (336, 130, 16))):
        p('Schmuck Wickler', ell(x_, y_, r_, r_), 4.6 + .3 * (k % 2), paper('#d98a97'))
        p('Schmuck Wickler innen', ell(x_, y_, r_ * .5, r_ * .5), 5 + .3 * (k % 2), paper('#8f6544', .8))

if 'edgar' in PUT:   # not a crease in it
    p = PUT['edgar']
    silk, silk2, gold = paper('#6f2a31', 1.1, .5), paper('#461a20', 1.1, .5), paper('#d6a547', 1.05, .4)
    p('Schwanzfedern', 'M 330,640 C 372,700 400,750 412,800 C 384,806 350,790 330,760 Z', 1.0, paper('#6f7c86', 1.05))
    p('Morgenrock', 'M 246,362 C 196,394 170,490 182,590 C 178,660 172,720 170,772 C 230,790 320,790 384,770 C 372,690 362,620 352,560 C 356,480 330,398 296,366 Z', 2, silk)
    p('Rockfalte', strip([(300, 600), (322, 690), (330, 782)], 5), 2.4, silk2)
    p('Rockfalte', strip([(236, 610), (228, 700), (222, 784)], 5), 2.4, silk2)
    p('Schalkragen', 'M 224,372 C 252,356 290,358 304,376 C 290,420 250,470 206,590 L 184,580 C 184,520 196,440 222,396 Z', 3.2, silk2)
    for k in range(6):   # quilting
        a_ = bez([(292, 376), (268, 430), (228, 490), (196, 580)], k / 6 + .06)
        p('Steppnaht', strip([(a_[0] - 34 + k * 3, a_[1] - 12), (a_[0] - 2, a_[1] + 14)], 3), 3.6, gold)
    p('Seidenschal', 'M 220,376 C 234,364 254,366 264,380 C 256,412 238,434 216,448 C 206,428 208,394 220,376 Z', 4, paper('#e9e6dc'))
    p('Kordelguertel', 'M 181,582 C 230,598 300,598 354,574 L 356,590 C 300,614 230,614 181,598 Z', 3.8, gold)
    for x_, l_ in ((206, 120), (222, 96)):
        p('Kordelende', strip([(x_ + 4, 594), (x_, 594 + l_)], 7), 4.2, gold)
        p('Troddel', f'M {x_ - 9},{590 + l_} L {x_ + 9},{590 + l_} L {x_ + 13},{622 + l_} L {x_ - 13},{622 + l_} Z', 4.6, gold)
    p('Knoten', ell(214, 594, 13, 11), 4.8, gold)
    p('Rocksaum', 'M 171,756 C 230,774 320,774 382,755 L 384,770 C 320,790 230,790 170,772 Z', 2.6, silk2)
    p('Aermel', 'M 300,410 C 350,440 348,546 288,580 C 252,598 212,590 182,568 L 200,520 C 224,538 252,532 262,506 C 270,470 268,426 300,410 Z', 5, silk)
    p('Umschlag', 'M 180,570 L 199,518 L 222,528 L 204,580 Z', 5.4, silk2)
    p('Brusttuch', 'M 276,470 L 306,462 L 300,440 L 290,452 L 280,440 Z', 4.4, paper('#e9e6dc'))

if 'adele' in PUT:   # nightshirt and a shawl she knitted herself
    p = PUT['adele']
    lin_, wool, wool2 = paper('#ddd5c2'), paper('#8c4a34', 1.1), paper('#c98a4a', 1.05)
    for dx, ly in ((0, 0), (72, .5)):
        p('Holzschuh', f'M {270 + dx},890 L {270 + dx},862 C {240 + dx},852 {200 + dx},862 {186 + dx},878 L {190 + dx},890 Z', ly + .3, paper('#a5793f'), .07)
    p('Nachthemd', 'M 236,372 C 194,430 176,560 164,812 C 240,830 340,830 420,812 C 416,640 402,450 350,372 Z', 1.4, lin_)
    for x0_, x1_ in ((232, 218), (284, 288), (330, 356)):
        p('Hemdfalte', strip([(x0_, 600), (x1_, 818)], 5), 1.8, paper('#b9ae97'))
    pts_ = [(164 + 256 * k / 16, 812 + 18 * math.sin(math.pi * k / 16) + (12 if k % 2 else 0)) for k in range(17)]
    p('Rueschensaum', poly([(166, 796), (420, 796)] + pts_[::-1]), 2.0, paper('#efe9dc'))
    p('Schultertuch', 'M 226,370 C 262,350 330,350 360,374 C 398,430 412,500 420,600 C 380,580 340,570 300,574 C 260,560 214,560 190,566 C 184,500 196,430 226,370 Z', 2.6, wool)
    for t_ in (.25, .5, .75):
        p('Tuchstreifen', strip([bez([(226 - 34 * t_, 370 + 190 * t_), (270, 380 + 180 * t_), (330, 376 + 190 * t_), (362 + 50 * t_, 374 + 210 * t_)], q / 12) for q in range(13)], 8), 3.0, wool2)
    for k in range(13):
        a_ = bez([(192, 566), (260, 556), (330, 566), (418, 600)], k / 12)
        p('Franse', strip([a_, (a_[0] - 2, a_[1] + 30)], 5), 2.5, wool2)
    p('Aermel', 'M 316,440 C 352,474 344,550 292,566 C 250,572 212,560 184,546 L 192,506 C 222,518 256,516 270,500 C 284,482 286,450 316,440 Z', 5.0, lin_)
