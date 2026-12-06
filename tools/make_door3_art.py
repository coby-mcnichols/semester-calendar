"""Cut door 3's sprites (decorate the tree) out of the three sheets Melka supplied.

usage: python tools/make_door3_art.py <folder with 1.webp 2.webp 3.webp>

1.webp  first ornament sheet (5 x 3)
2.webp  second ornament sheet (Zion, Prague, Texas and Cincinnati Zoo come from here)
3.webp  trees, star, angel, two light strings, four tinsel colours
Writes everything to assets/advent/door3/.
"""
import os
import sys

from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'advent', 'door3')
os.makedirs(OUT, exist_ok=True)


def biggest_blob(a):
    """Clear every opaque island in alpha mask `a` except the largest one."""
    w, h = a.size
    px = a.load()
    seen, blobs = set(), []
    for y in range(h):
        for x in range(w):
            if px[x, y] and (x, y) not in seen:
                blob, stack = [], [(x, y)]
                seen.add((x, y))
                while stack:
                    p = stack.pop()
                    blob.append(p)
                    for q in ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)):
                        if 0 <= q[0] < w and 0 <= q[1] < h and q not in seen and px[q]:
                            seen.add(q)
                            stack.append(q)
                blobs.append(blob)
    blobs.sort(key=len)
    for blob in blobs[:-1]:
        for p in blob:
            px[p] = 0
    return a


def cut(sheet, box, name, max_w=None, one_piece=False):
    im = Image.open(os.path.join(SRC, sheet)).convert('RGBA').crop(box)
    # the sheets have a faint near-transparent haze; drop it so edges stay crisp
    a = im.getchannel('A').point(lambda v: 0 if v < 50 else min(255, int(v * 1.08)))
    if one_piece:
        a = biggest_blob(a)
    im.putalpha(a)
    im = im.crop(im.getbbox())
    if max_w and im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.png'))
    print('wrote', name, im.size)


# ---------- ornaments: (sheet, box, file name) ----------
ORN = [
    ('1.webp', (60, 16, 312, 320), 'dublin'),
    ('1.webp', (360, 16, 612, 320), 'krakow'),
    ('1.webp', (648, 16, 900, 328), 'vienna'),
    ('1.webp', (952, 16, 1196, 320), 'atlanta'),
    ('1.webp', (1244, 16, 1492, 320), 'st-louis'),
    ('2.webp', (68, 344, 316, 640), 'zion'),
    ('1.webp', (368, 348, 612, 652), 'las-vegas'),
    ('2.webp', (644, 344, 896, 640), 'prague'),
    ('1.webp', (948, 348, 1196, 652), 'london'),
    ('1.webp', (1244, 348, 1492, 660), 'ljubljana'),
    ('1.webp', (60, 672, 308, 980), 'graz'),
    ('1.webp', (352, 672, 600, 980), 'salzburg'),
    ('1.webp', (648, 672, 896, 980), 'frankfurt'),
    ('1.webp', (940, 672, 1184, 980), 'budapest'),
    ('2.webp', (1032, 656, 1252, 948), 'texas'),
    ('2.webp', (800, 664, 1020, 948), 'ohio'),
]
for sheet, box, name in ORN:
    cut(sheet, box, 'orn-' + name, max_w=200)

# ---------- tree things ----------
cut('3.webp', (24, 28, 368, 528), 'tree-green')
cut('3.webp', (380, 28, 740, 528), 'tree-snowy')
cut('3.webp', (744, 156, 900, 316), 'star')
cut('3.webp', (932, 124, 1124, 348), 'angel')
cut('3.webp', (1160, 144, 1516, 272), 'lights-warm')
cut('3.webp', (1160, 300, 1516, 428), 'lights-multi')

# tinsel: one straight swatch (for the picker) and the twisty hooked piece per colour
TINSEL = [('red', 60, 388), ('gold', 460, 770), ('silver', 828, 1124), ('frost', 1192, 1490)]
for name, x0, x1 in TINSEL:
    cut('3.webp', (x0, 570, x1, 705), 'tinsel-' + name + '-swatch', one_piece=True)
    cut('3.webp', (x0, 820, x1, 1004), 'tinsel-' + name, one_piece=True)


# ---------- the ornament box: drawn here as 48x40 pixel art, scaled up 6x ----------
def ornament_box():
    from PIL import ImageDraw
    im = Image.new('RGBA', (48, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    INK, CARD, CARD_D, CARD_L, INSIDE = '#3b2412', '#c0844a', '#9a6332', '#dca068', '#5a3a20'
    # flaps, folded open
    d.polygon([(4, 14), (0, 6), (14, 6), (16, 14)], fill=CARD_L, outline=INK)
    d.polygon([(32, 14), (34, 6), (47, 6), (44, 14)], fill=CARD_L, outline=INK)
    # the opening and the baubles peeking out
    d.rectangle([4, 11, 44, 16], fill=INSIDE, outline=INK)
    for cx, col in ((12, '#c8443a'), (20, '#e8b04a'), (28, '#3f8a4a'), (36, '#4a78c8')):
        d.ellipse([cx - 4, 6, cx + 4, 14], fill=col, outline=INK)
        d.point((cx - 2, 8), fill='#ffffff')
        d.rectangle([cx - 1, 4, cx + 1, 6], fill='#e8b04a', outline=INK)
    # front face
    d.rectangle([4, 15, 44, 38], fill=CARD, outline=INK)
    d.rectangle([5, 16, 43, 17], fill=CARD_D)
    # red ribbon and a little label
    d.rectangle([21, 15, 27, 38], fill='#c8443a', outline=INK)
    d.rectangle([22, 16, 23, 37], fill='#e0675c')
    d.rectangle([9, 22, 18, 30], fill='#f4ecd8', outline=INK)
    d.line([(11, 25), (16, 25)], fill='#9a6332')
    d.line([(11, 27), (15, 27)], fill='#9a6332')
    im = im.resize((48 * 6, 40 * 6), Image.NEAREST)
    im.save(os.path.join(OUT, 'box.png'))
    print('wrote box', im.size)


ornament_box()
