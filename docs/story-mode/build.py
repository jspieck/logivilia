# Builds index.html from page.src.html: replaces {{name}} with the inlined avatar SVG from frontend/src/assets.
import re, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
here = pathlib.Path(__file__).parent
src = (here / 'page.src.html').read_text(encoding='utf-8')
def avatar(m):
    t = (root / 'frontend/src/assets' / f'{m.group(1)}.svg').read_text(encoding='utf-8')
    t = re.sub(r'<\?xml.*?\?>|<!--.*?-->|<metadata.*?</metadata>|<sodipodi:namedview[^>]*/>', '', t, flags=re.S)
    t = re.sub(r'\s(id|sodipodi:[\w-]+|inkscape:[\w-]+)="[^"]*"', '', t)
    return t.replace('<svg', '<svg aria-hidden="true"', 1).strip()
(here / 'index.html').write_text(re.sub(r'\{\{(\w+)\}\}', avatar, src), encoding='utf-8')
