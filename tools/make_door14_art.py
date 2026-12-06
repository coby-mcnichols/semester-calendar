"""Make door 14's pictures from the ones in assets/advent/door14/src.

Cut off the paper background:
    cold.png     her waiting in the cold, arms crossed (23.png)
    shock.png    her hands over her face (22.png)
    powerbank.png (30.webp, already see-through, just cropped)
Traced by hand:
    him.png      him on his own, cut out of the holding-hands picture (27.webp)
    keys.png     the keys (28.png)
Room (31.webp with books, 32.webp with the box instead):
    plant.png    the big plant, cut off the wall so it can be nudged
    room-books.webp, room-box.webp   the room with the plant painted out (wall and floor put back)
Used whole (re-saved): panic1-3, suitcase, suitcase-open, gate, together, lid (18.png)

Run from the project root:
    python tools/make_door14_art.py
"""
import sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
SRC = ROOT / 'assets/advent/door14/src'
OUT = ROOT / 'assets/advent/door14'


def flood_cut(im, is_bg, keep_biggest=True):
    """Take away the background reachable from the edges (is_bg says what counts as background)."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    bg = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or bg[y][x]:
            continue
        if px[x, y][3] > 0 and not is_bg(px[x, y]):
            continue
        bg[y][x] = True
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    keep = Image.new('L', (w, h), 0)
    kp = keep.load()
    if keep_biggest:
        seen = [[False] * w for _ in range(h)]
        best = []
        for y0 in range(h):
            for x0 in range(w):
                if bg[y0][x0] or seen[y0][x0]:
                    continue
                part, q = [], deque([(x0, y0)])
                seen[y0][x0] = True
                while q:
                    x, y = q.popleft()
                    part.append((x, y))
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx] and not seen[ny][nx]:
                            seen[ny][nx] = True
                            q.append((nx, ny))
                if len(part) > len(best):
                    best = part
        for x, y in best:
            kp[x, y] = 255
    else:
        for y in range(h):
            for x in range(w):
                if not bg[y][x]:
                    kp[x, y] = 255
    keep = keep.filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(keep)
    global LAST_BOX
    LAST_BOX = im.getbbox()
    return im.crop(LAST_BOX)


LAST_BOX = None


def paper(thresh):
    return lambda p: min(p[:3]) >= thresh


def cut_poly(src, poly, scale=1.0):
    im = Image.open(SRC / src).convert('RGBA')
    poly = [(x / scale, y / scale) for x, y in poly]
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    im.putalpha(mask.filter(ImageFilter.GaussianBlur(0.8)))
    return im.crop(mask.getbbox())


KEYS = [(35, 148), (55, 138), (80, 128), (100, 110), (125, 95), (150, 92), (170, 75), (200, 63), (232, 60),
        (250, 72), (252, 95), (238, 110), (205, 117), (178, 118), (160, 125), (140, 138), (115, 150), (90, 158),
        (65, 168), (45, 168)]

from door14_traces import TRACES   # noqa: E402  (the hand-traced outlines)


def cut_shape(src, add, sub):
    """Keep only what is inside the hand-traced outline (minus its holes). Where the trace runs just
    inside her drawn ink line, the ink line itself is kept: only dark ink pixels within 2px outside the
    trace are let back in, never the background."""
    im = Image.open(SRC / src).convert('RGBA')
    mask = Image.new('L', im.size, 0)
    d = ImageDraw.Draw(mask)
    for poly in add:
        d.polygon(poly, fill=255)
    for poly in sub:
        d.polygon(poly, fill=0)
    ring = mask.filter(ImageFilter.MaxFilter(5))
    mp, rp, px = mask.load(), ring.load(), im.load()
    for y in range(im.height):
        for x in range(im.width):
            if rp[x, y] and not mp[x, y]:
                r, g, b, a = px[x, y]
                if r * .3 + g * .59 + b * .11 < 100:
                    mp[x, y] = 255
    im.putalpha(mask.filter(ImageFilter.GaussianBlur(0.5)))
    return im.crop(mask.getbbox())


# The holding-hands picture has a hanging plant's leaves over her head, neck and hair. Take them out:
# leaf pixels (green, plus the ink lines round them) are filled from the nearest of her own colours
# (hair, skin, dress), and her hair's right-hand edge that the leaves hid gets its ink line back.
LEAF_AREAS = [[(640, 200), (800, 200), (800, 300), (700, 300), (640, 260)],
              [(680, 300), (880, 300), (880, 640), (740, 640), (680, 420)],
              [(590, 340), (760, 340), (760, 420), (590, 420)]]
HAIR, SKIN = (174, 127, 93), (231, 177, 136)
NECK_LEAF = [(586, 379), (600, 377), (625, 378), (645, 374), (660, 364), (672, 350), (690, 340), (715, 333),
             (745, 330), (765, 333), (765, 360), (745, 372), (720, 383), (700, 390), (675, 394), (650, 398),
             (625, 400), (600, 401), (588, 398), (582, 390)]
SKIN_AREAS = [[(600, 376), (645, 374), (660, 366), (674, 352), (684, 372), (692, 402), (600, 404)],   # her neck
              [(740, 458), (752, 448), (764, 450), (776, 460), (786, 476), (796, 520), (804, 560), (810, 600), (740, 600)]]  # her arm
INK_LINES = [[(642, 374), (658, 366), (672, 352)],                 # the bottom of her jaw, under the leaf
             [(674, 352), (682, 368), (688, 384), (693, 400)],     # where her neck meets her hair
             [(600, 378), (599, 390), (598, 402)],                 # the other side of her neck
             [(740, 458), (752, 448), (764, 450), (776, 460), (786, 476), (794, 500)]]  # her hair over her shoulder
CHIN_BITS = [(640, 373), (655, 360), (668, 349), (676, 351), (664, 368), (646, 378)]   # leaf bits under her chin
TOP_HAIR = [(660, 232), (700, 232), (708, 245), (700, 262), (668, 262)]   # a leaf tip on top of her head
FLAT_HAIR = [(700, 228), (714, 248), (724, 275), (730, 305), (736, 335), (742, 362), (752, 385), (764, 398),
             (745, 398), (725, 380), (710, 350), (700, 315), (696, 280), (694, 245)]
HAIR_EDGE = [(700, 228), (714, 248), (724, 275), (730, 305), (736, 335), (742, 362), (752, 385), (764, 398),
             (782, 402), (796, 412), (804, 428), (806, 450), (806, 500), (812, 525), (818, 545), (821, 565), (817, 590), (808, 598)]


def clean_pair():
    im = Image.open(SRC / '27.webp').convert('RGB')
    px = im.load()
    lum = lambda c: c[0] * .3 + c[1] * .59 + c[2] * .11

    def poly_mask(polys):
        m = Image.new('L', im.size, 0)
        for poly in polys:
            ImageDraw.Draw(m).polygon(poly, fill=255)
        return m.load()
    hole = set()
    # the leaves on the right: every green pixel there, plus the ink lines round them
    right = poly_mask([LEAF_AREAS[1], LEAF_AREAS[0]])
    green = Image.new('L', im.size, 0)
    gp = green.load()
    for y in range(195, 645):
        for x in range(585, 885):
            if right[x, y]:
                r, g, b = px[x, y]
                if g >= r - 2 and g > b + 12:
                    gp[x, y] = 255
    near = green.filter(ImageFilter.MaxFilter(11)).load()
    for y in range(195, 645):
        for x in range(585, 885):
            if gp[x, y] or (near[x, y] and lum(px[x, y]) < 125):
                hole.add((x, y))
    # the leaf across her neck and the hair under the leaves by her head: traced by hand, taken whole
    by_hand = poly_mask([NECK_LEAF, FLAT_HAIR, TOP_HAIR, CHIN_BITS])
    for y in range(195, 645):
        for x in range(585, 885):
            if by_hand[x, y]:
                hole.add((x, y))
    # filled flat in her own colours: skin on her neck and arm, hair everywhere else
    skin = poly_mask(SKIN_AREAS)
    before = im.copy()
    for (x, y) in hole:
        px[x, y] = SKIN if skin[x, y] else HAIR
    soft = Image.new('L', im.size, 0)
    sp_ = soft.load()
    for (x, y) in hole:
        sp_[x, y] = 255
    im = Image.composite(im, before, soft.filter(ImageFilter.GaussianBlur(1.2)))
    d = ImageDraw.Draw(im)
    for line in INK_LINES:
        d.line(line, fill=(52, 40, 34), width=3, joint='curve')
    d.line(HAIR_EDGE, fill=(52, 40, 34), width=5, joint='curve')
    im.save(SRC / '27-clean.png')
    print('27-clean.png: leaves taken out,', len(hole), 'pixels filled')


SMALL_BOX = (520, 636, 642, 764)    # the little plant on the round table


def small_plant():
    a = Image.open(SRC / '31.webp').convert('RGB')
    x0, y0, x1, y1 = SMALL_BOX
    wall = a.getpixel((500, 640))
    table = a.getpixel((540, 770))

    def near(p, c, d):
        return sum(abs(p[i] - c[i]) for i in range(3)) < d
    plant = flood_cut(a.crop(SMALL_BOX), lambda p: near(p, wall, 34) or near(p, table, 50))
    al = plant.getchannel('A')
    ty = 746 - y0 - LAST_BOX[1]
    d = ImageDraw.Draw(al)
    d.rectangle((0, ty, 556 - x0 - LAST_BOX[0], plant.height), fill=0)
    d.rectangle((604 - x0 - LAST_BOX[0], ty, plant.width, plant.height), fill=0)
    plant.putalpha(al)
    plant.save(OUT / 'plant-small.png')
    print('plant-small.png at', (x0 + LAST_BOX[0], y0 + LAST_BOX[1]), plant.size)
    # and paint it out of both room pictures: wall above the table, table top round the pot
    for out in ('room-books.webp', 'room-box.webp'):
        im = Image.open(OUT / out).convert('RGB')
        strip = im.crop((642, y0 - 4, 664, 745))
        for x in range(x0 - 2, x1 + 2, 22):
            im.paste(strip, (x, y0 - 4))
        col = im.crop((542, 742, 552, 768))
        for x in range(552, 610, 10):
            im.paste(col, (x, 742))
        im.save(OUT / out, quality=90)


PLANT_BOX = (1180, 415, 1510, 850)   # around the big plant in the room pictures
FLOOR_Y = 783                         # where the wall meets the floor


def room_parts():
    a = Image.open(SRC / '31.webp').convert('RGB')
    x0, y0, x1, y1 = PLANT_BOX
    crop = a.crop(PLANT_BOX)
    wall = a.getpixel((1150, 600))
    floor = a.getpixel((1150, 860))

    def near(p, c, d):
        return sum(abs(p[i] - c[i]) for i in range(3)) < d
    plant = flood_cut(crop, lambda p: near(p, wall, 34) or (near(p, floor, 40)))
    # the pot stands on the floor: below the floor line keep only the pot itself
    a = plant.getchannel('A')
    fy = FLOOR_Y - y0 - LAST_BOX[1] - 9
    d = ImageDraw.Draw(a)
    d.rectangle((0, fy, 1301 - x0 - LAST_BOX[0], plant.height), fill=0)
    d.rectangle((1411 - x0 - LAST_BOX[0], fy, plant.width, plant.height), fill=0)
    plant.putalpha(a)
    plant.save(OUT / 'plant.png')
    print('plant.png at', (x0 + LAST_BOX[0], y0 + LAST_BOX[1]), plant.size)
    for name, out in (('31.webp', 'room-books.webp'), ('32.webp', 'room-box.webp')):
        im = Image.open(SRC / name).convert('RGB')
        # wall and floor: the clean strip right of the plant (plain wall, flat floorboards), tiled across
        strip = im.crop((1512, y0 - 10, 1600, y1 + 30))
        for x in range(x0 + 8, x1, 80):
            im.paste(strip, (x, y0 - 10))
        im.save(OUT / out, quality=90)
        print(out, im.size)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    flood_cut(Image.open(SRC / '23.png'), paper(222)).save(OUT / 'cold.png')
    flood_cut(Image.open(SRC / '22.png'), paper(222)).save(OUT / 'shock.png')
    pb = Image.open(SRC / '30.webp').convert('RGBA')
    pb = pb.crop(pb.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    pb.thumbnail((420, 420))
    pb.save(OUT / 'powerbank.png')
    cut_poly('28.png', KEYS).save(OUT / 'keys.png')
    room_parts()
    clean_pair()
    for out, (src, shape) in TRACES.items():
        cut_shape(src, shape['add'], shape.get('sub', [])).save(OUT / out)
        print(out)
    small_plant()
    # the box lid: drop the dark strip along the top
    Image.open(SRC / '18.png').convert('RGB').crop((0, 42, 669, 636)).save(OUT / 'lid.png')
    print('done')
