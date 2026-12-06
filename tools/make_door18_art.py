"""Build door 18's art (the Stardew fishing door) from the pictures Melka supplied.

usage (door 1 now; the art folder keeps its door18 name): python tools/make_door18_art.py <folder with 1.png ... 11.png>

1 Melka portrait (used as is), 2 cranberry sauce, 3 Parky, 4 Habbi, 6 broken glasses,
7 carp, 8 christmas hat, 9 river, 10 letter, 11 sweater + car.
Writes everything to assets/advent/door18/.
"""
import os
import sys
from collections import deque

from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'advent', 'door18')
os.makedirs(OUT, exist_ok=True)


def src(name):
    return Image.open(os.path.join(SRC, name))


def save(im, name):
    im.save(os.path.join(OUT, name))
    print('wrote', name, im.size)


def trim(im):
    return im.crop(im.getbbox())


def key_out(im, tol=24):
    """Make the background transparent by flood-filling from the corners."""
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    seen = set()
    q = deque([(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])
    bg = px[0, 0]
    while q:
        x, y = q.popleft()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        p = px[x, y]
        if p[3] and max(abs(p[i] - bg[i]) for i in range(3)) > tol:
            continue
        px[x, y] = (0, 0, 0, 0)
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return im


# ---------- portraits: Melka as she is; the cats cropped to a bust to match ----------
save(key_out(src('1.png'), tol=8), 'melka.png')


def bust(im):
    """Head and shoulders in a square, cut off at the bottom like Melka's portrait."""
    im = trim(im.convert('RGBA'))
    w = im.width
    top = im.crop((0, 0, w, int(w * 0.85)))
    sq = Image.new('RGBA', (w, w), (0, 0, 0, 0))
    sq.paste(top, (0, w - top.height))
    return sq


# ---------- cats and items ----------
save(bust(src('3.png')), 'parky.png')
save(bust(src('4.png')), 'habbi.png')
save(trim(src('2.png').convert('RGBA')), 'cranberry.png')
save(trim(src('6.png').convert('RGBA')), 'broken-glasses.png')
save(trim(src('7.png').convert('RGBA')), 'carp.png')
save(trim(key_out(src('8.png'))), 'hat.png')
both = src('11.png').convert('RGBA')
save(trim(both.crop((0, 0, both.width // 2, both.height))), 'sweater.png')
save(trim(both.crop((both.width // 2, 0, both.width, both.height))), 'car.png')

# Unbroken glasses, drawn by hand on a 16x9 grid.
G = [
    'O..............O',
    '.O............O.',
    '..OOOO....OOOO..',
    '.OCWCCO..OCWCCO.',
    '.OCCWCOOOOCCWCO.',
    '.OCCCCO..OCCCCO.',
    '.OCCCCO..OCCCCO.',
    '..OOOO....OOOO..',
]
COL = {'O': (40, 22, 38, 255), 'C': (64, 200, 230, 255), 'W': (225, 250, 255, 255)}
gl = Image.new('RGBA', (16, len(G)), (0, 0, 0, 0))
for y, row in enumerate(G):
    for x, c in enumerate(row):
        if c in COL:
            gl.putpixel((x, y), COL[c])
save(gl.resize((16 * 20, len(G) * 20), Image.NEAREST), 'glasses.png')

# ---------- river: paint out the farmer and the floating heart ----------
riv = src('9.webp').convert('RGB')
out = riv.copy()
out.paste(riv.crop((580, 300, 630, 340)), (580, 238))          # heart -> water
blk = riv.crop((683, 288, 697, 336))                            # plain dirt
for y in range(258, 340, 48):
    for x in range(694, 742, 14):
        out.paste(blk, (x, y))
out.paste(riv.crop((634, 232, 694, 258)), (694, 232))          # head -> water
out.save(os.path.join(OUT, 'river.webp'), quality=92)
print('wrote river.webp', out.size)

save(src('10.png').convert('RGB'), 'letter.png')

# ---------- Coby: the farmer from Melka's dock screenshot (13.webp) ----------
# The screenshot is about 3.2 screen pixels per game pixel; sample each game pixel's middle,
# lift him off the dock, keep his rod, cut the ponytail and make the pants green.
shot = src('13.webp').convert('RGB')
S_, PX, PY = 3.2, 246.8, 159.8
raw = Image.new('RGBA', (34, 31))
for j in range(31):
    for i in range(34):
        cx, cy = PX + i * S_ + S_ / 2, PY + j * S_ + S_ / 2
        acc = [0, 0, 0]
        for dx in (-0.6, 0, 0.6):
            for dy in (-0.6, 0, 0.6):
                p = shot.getpixel((int(cx + dx), int(cy + dy)))
                acc = [a + b for a, b in zip(acc, p)]
        raw.putpixel((i, j), tuple(a // 9 for a in acc) + (255,))

# the dock behind him: flood in from the edges over wood-coloured pixels
X0, X1, Y0, Y1 = 17, 34, 1, 31
wood, q = set(), deque()
for x in range(X0, X1):
    q.extend([(x, Y0), (x, Y1 - 1)])
for y in range(Y0, Y1):
    q.append((X1 - 1, y))
q.extend((X0, y) for y in range(Y0, 8))
q.extend((X0, y) for y in range(19, Y1))
while q:
    x, y = q.popleft()
    if (x, y) in wood or not (X0 <= x < X1 and Y0 <= y < Y1):
        continue
    r, g, b, _ = raw.getpixel((x, y))
    if r + g + b < 125 or b > r * 0.6 or g < r * 0.45:
        continue
    wood.add((x, y))
    q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])

coby = Image.new('RGBA', (33, 30), (0, 0, 0, 0))
for y in range(Y0, Y1):
    for x in range(X0, X1):
        if (x, y) not in wood:
            coby.putpixel((x - 1, y - 1), raw.getpixel((x, y)))
# the rod, out over the water: everything that isn't water blue or dock brown
for y in range(8, 20):
    for x in range(1, 20):
        r, g, b, _ = raw.getpixel((x, y))
        if b < r + 40 and not r > b + 25 and not (x >= 17 and coby.getpixel((x - 1, y - 1))[3]):
            coby.putpixel((x - 1, y - 1), (r, g, b, 255))
# and any dock wood left at the edge of the pier, beside his hands
for y in range(30):
    for x in range(19):
        r, g, b, a = coby.getpixel((x, y))
        if a and r > b + 25 and not (x >= 17 and r > 200):
            coby.putpixel((x, y), (0, 0, 0, 0))
# short hair: no ponytail hanging down his back
for y in range(12, 16):
    for x in range(30, 33):
        coby.putpixel((x, y), (0, 0, 0, 0))
coby.putpixel((29, 12), (0x2e, 0x12, 0x01, 255))
# green pants
for y in range(20, 30):
    for x in range(33):
        r, g, b, a = coby.getpixel((x, y))
        if a and b > g * 1.6 and r > g * 1.4:
            m = max(r, b)
            coby.putpixel((x, y), (int(m * 0.32), int(m * 0.78), int(m * 0.30), 255))
save(coby, 'coby.png')
