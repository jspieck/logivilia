# Cuts the heads out of the rendered poses:  python spielbar/frames.py RENDER_DIR
# (or  frames.py RENDER_DIR name name ...  for some pictures only)
# RENDER_DIR holds one folder per picture, made with build_gleis.py --anim ...
# Writes bilder/<name>.webp (picture), bilder/<name>-<figur>.webp (strip of
# poses with soft edges) and bilder/bilder.json (where each head belongs).
import json, os, sys
from PIL import Image, ImageFilter
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bilder')
os.makedirs(out, exist_ok=True)
POSES = ['half', 'open', 'blink', 'tilt', 'tilt_half', 'tilt_open']
info = json.load(open(f'{out}/bilder.json'))['bilder'] if os.path.exists(f'{out}/bilder.json') else {}
names = sys.argv[2:] or ['s1a', 's1b', 's2', 's3', 's4', 's5', 's6', 'ende']
for name in names:
    d = os.path.join(src, name)
    Image.open(os.path.join(d, 'gleis-nebel.png')).convert('RGB').save(f'{out}/{name}.webp', quality=86, method=6)
    info[name] = {}
    if not os.path.exists(f'{d}/anim.json'):
        continue
    poses = [Image.open(f'{d}/pose_{p}.png').convert('RGB') for p in POSES]
    for tag, (x, y, w, h) in json.load(open(f'{d}/anim.json'))['frames'].items():
        mask = Image.new('L', (w, h), 0)
        l, t = 0 if x == 0 else 5, 0 if y == 0 else 5
        mask.paste(255, (l, t, w - 5, h - 5))
        mask = mask.filter(ImageFilter.GaussianBlur(2))
        strip = Image.new('RGBA', (w * len(POSES), h))
        for i, p in enumerate(poses):
            c = p.crop((x, y, x + w, y + h)); c.putalpha(mask); strip.paste(c, (i * w, 0))
        strip.save(f'{out}/{name}-{tag}.webp', quality=86, method=6)
        info[name][tag] = [x, y, w, h]
# the board alone, to flip from "stuck" to "22:10" in scene 2
if 's3' in names:
    Image.open(f'{src}/s3/gleis-nebel.png').convert('RGB').crop((570, 55, 1080, 212)).save(f'{out}/tafel.webp', quality=88)
json.dump(dict(poses=POSES, bilder=info), open(f'{out}/bilder.json', 'w'))
print(sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out)) // 1024, 'KB')
