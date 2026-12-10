"""Cut door 22's pictures (The Feast of the Winter Star) from Melka's sheets in
assets/advent/door22/src.

    python tools/make_door22_art.py

Her sheets have see-through backgrounds. Coby and Melka come from sheet-coby and
sheet-melka (loose boxes, trimmed to what's drawn). The fourteen villagers come from
sheet-villagers and their faces from sheet-faces: both are grids, and each picture is
whatever is drawn whose middle falls in that grid cell, so a neighbour's elbow never comes
along. Parky, Habbi, the gifts and the hearts come from the earlier sheets. The town maps
and the rooms are copied as they are.
Side-on poses all face right; the game mirrors them for left.
"""
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door22/src'
OUT = ROOT / 'assets/advent/door22'

WALK = 0.32      # Coby and Melka walking
BIG = 0.7        # Melka at the feast
GIFT = 0.8

# Villagers, left to right on both grid sheets (the faces sheet has Melka first).
VILLAGERS = ['walter', 'rosie', 'bruno', 'edith', 'lottie', 'hank', 'ada', 'felix',
             'nina', 'tom', 'agnes', 'hale', 'pete', 'gus']
FACES = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6']   # plain, wondering, happy, smiling, excited, blushing, hearts

# name: (sheet, (left, top, right, bottom), scale)
PICS = {
    'melka-down': ('melka', (30, 15, 265, 415), WALK), 'melka-down-1': ('melka', (270, 15, 505, 415), WALK),
    'melka-up': ('melka', (550, 15, 772, 415), WALK), 'melka-up-1': ('melka', (778, 15, 1000, 415), WALK),
    'melka-side': ('melka', (1035, 15, 1270, 415), WALK), 'melka-side-1': ('melka', (1290, 15, 1525, 415), WALK),
    'melka-side-2': ('melka', (1540, 15, 1774, 415), WALK),
    'melka-sit': ('melka', (20, 450, 410, 860), BIG), 'melka-shy': ('melka', (425, 445, 790, 860), BIG),
    'melka-cry': ('melka', (805, 450, 1190, 860), BIG), 'kiss': ('melka', (1215, 445, 1690, 860), BIG),
    # Habbi is the tabby, Parky the black one (her first people sheet, not the festive one)
    'habbi': ('people', (795, 60, 975, 258), WALK), 'habbi-face': ('people', (1145, 715, 1420, 887), BIG),
    'parky': ('people', (1222, 60, 1381, 258), WALK), 'parky-face': ('people', (1430, 715, 1774, 887), BIG),
    'kitten': ('town', (686, 438, 840, 612), GIFT), 'puppy': ('town', (840, 436, 1000, 612), GIFT),
    'keys': ('town', (1012, 455, 1135, 614), GIFT), 'present': ('town', (1150, 462, 1300, 614), GIFT),
    'heart-empty': ('town', (1315, 480, 1420, 582), 0.5), 'heart-full': ('town', (1420, 480, 1528, 582), 0.5),
}
SCENES = ['town-south', 'town-north', 'room-house', 'room-bakery', 'room-petshop', 'room-locksmith',
          'room-church', 'room-library', 'room-feast']


def trim(im):
    """Drop specks (bits of the next picture caught in the box), then trim to what's left."""
    a = np.array(im)
    lab, n = ndimage.label(a[..., 3] > 24)
    if n:
        sizes = ndimage.sum(np.ones(lab.shape), lab, range(1, n + 1))
        for i, s in enumerate(sizes, 1):
            if s < 120:
                a[lab == i, 3] = 0
    im = Image.fromarray(a)
    box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    return im.crop(box)


def refine(profile, edges, reach):
    """Move each inner edge to the emptiest line within reach of it, so a cut falls in the
    gap between two pictures rather than through one of them."""
    out = [edges[0]]
    for e in edges[1:-1]:
        lo, hi = max(0, int(e - reach)), min(len(profile), int(e + reach))
        out.append(lo + int(np.argmin(profile[lo:hi])))
    return out + [edges[-1]]


def grid(sheet, y0, y1, xs, reach_y=0):
    """The pictures in one row of a grid sheet, cut at the gaps nearest the given column
    edges (xs). With reach_y, the top and bottom of each cell also move to the nearest gap."""
    a = np.array(sheet)
    H = a.shape[0]
    band = a[y0:y1, :, 3] > 24
    xs = refine(band.sum(0), [int(x) for x in xs], 30)
    out = []
    for c in range(len(xs) - 1):
        top, bot = y0, y1
        if reach_y:
            col = a[:, xs[c]:xs[c + 1], 3] > 24
            prof = col.sum(1)
            if y0 > 0:
                lo = max(0, y0 - reach_y)
                top = lo + int(np.argmin(prof[lo:y0 + reach_y]))
            if y1 < H:
                bot = y1 - reach_y + int(np.argmin(prof[y1 - reach_y:min(H, y1 + reach_y)]))
        cell = a[top:bot, xs[c]:xs[c + 1]].copy()
        out.append(trim(keep_main(cell)))
    return out


def keep_main(b):
    """Keep the picture itself: the biggest blob, plus anything sizeable that sits over it
    (a hat, a ? or ! mark). Slivers of the neighbour along the cell edge go."""
    solid = b[..., 3] > 24
    lab, n = ndimage.label(ndimage.binary_dilation(solid, iterations=1))
    lab[~solid] = 0
    if n < 2:
        return Image.fromarray(b)
    objs = ndimage.find_objects(lab)
    sizes = [(lab[o] == i + 1).sum() if o else 0 for i, o in enumerate(objs)]
    big = int(np.argmax(sizes))
    x0, x1 = objs[big][1].start, objs[big][1].stop
    for i, o in enumerate(objs):
        if o is None or i == big:
            continue
        w = o[1].stop - o[1].start
        near = o[1].stop > x0 - 40 and o[1].start < x1 + 40
        if sizes[i] < 0.04 * sizes[big] or w < 10 or not near:
            b[lab == i + 1, 3] = 0
    return Image.fromarray(b)


def save(pic, name, scale=1.0):
    w, h = pic.size
    if scale != 1.0:
        pic = pic.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    pic.save(OUT / (name + '.png'), optimize=True)
    return pic.size


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    sheets = {n: Image.open(SRC / f'sheet-{n}.webp').convert('RGBA')
              for n in ['town', 'melka', 'people', 'villagers', 'faces', 'villagers-walk', 'coby3', 'coby3-side', 'coby-faces']}
    for name, (sheet, box, scale) in PICS.items():
        print(f'{name:18s}', save(trim(sheets[sheet].crop(box)), name, scale))

    # villagers: front, back, side (one each), kept at half size
    cols = [i * 1774 / 14 for i in range(15)]
    for pose, (y0, y1) in {'down': (0, 220), 'up': (220, 433), 'side': (433, 603)}.items():
        for vid, pic in zip(VILLAGERS, grid(sheets['villagers'], y0, y1, cols)):
            print(f'{vid}-{pose:12s}', save(pic, f'{vid}-{pose}', 0.5))

    # faces: 14 columns, 7 rows. The last column is Pete in the top row, Gus below.
    starts = [28, 164, 309, 452, 593, 736, 876, 1015, 1156, 1287, 1440, 1565, 1717, 1861]
    fx = [s - 14 for s in starts] + [2000]
    who = ['melka'] + VILLAGERS[:12] + ['pete']
    rh = 667 / 7
    for r, f in enumerate(FACES):
        for c, pic in enumerate(grid(sheets['faces'], round(r * rh), round((r + 1) * rh), fx, 18)):
            name = who[c] if not (c == 13 and r > 0) else 'gus'
            a = np.array(pic)
            empty = np.nonzero((a[:24, :, 3] > 24).sum(1) <= 2)[0]   # a clear row near the top:
            if len(empty):                                      # what's above it is the face above
                a = a[empty[-1]:]
            lab, n = ndimage.label(a[..., 3] > 24)              # and thin bits along the very top
            objs = ndimage.find_objects(lab)
            if objs:
                big = max(range(len(objs)), key=lambda i: (lab[objs[i]] == i + 1).sum())
                top = objs[big][0].start
                for i, sl in enumerate(objs, 1):
                    if sl[0].stop <= top + 4:     # wholly above the face: not part of it
                        a[sl][lab[sl] == i, 3] = 0
            cnt = (a[:12, :, 3] > 24).sum(1)                   # a full-width strip along the top,
            if len(cnt) and cnt[0] > 0.6 * a.shape[1]:            # sitting right on the head
                drop = [r for r in range(len(cnt)) if cnt[r] < 0.4 * cnt[0]]
                if drop:
                    a = a[drop[0]:]
            pic = trim(Image.fromarray(a))
            save(pic, f'face-{name}-{f}')
    print('faces done')

    # Coby walking: eight frames per row (the first is him standing). Front and back come from
    # sheet-coby3, the side views from sheet-coby3-side, each with and without the present.
    walk_rows = {
        'coby3': ([265, 395, 525, 655, 785, 915, 1050, 1180, 1320],
                  {'down': (0, 144), 'up': (144, 284), 'gift-down': (550, 685), 'gift-up': (685, 810)}),
        'coby3-side': ([300, 470, 640, 810, 975, 1140, 1310, 1475, 1650],
                       {'right': (0, 167), 'left': (167, 333), 'gift-right': (333, 500), 'gift-left': (500, 667)}),
    }
    for sheet, (xs, rows) in walk_rows.items():
        for pose, (y0, y1) in rows.items():
            for i, p in enumerate(grid(sheets[sheet], y0, y1, xs)):
                save(p, f'coby-{pose}-{i}', 100 / p.height)
    print('coby walk done')

    # Coby's faces: a 4 x 4 grid. The blushing ones (row 3, last three) are left out:
    # only Melka blushes.
    moods = [['smile', 'look', 'talk', 'laugh'], ['explain', 'surprised', 'shocked', 'unsure'],
             ['thinking', None, None, None], ['worried', 'sad', 'cry', 'cross']]
    for r, (y0, y1) in enumerate([(0, 309), (309, 607), (607, 900), (900, 1199)]):
        for c, p in enumerate(grid(sheets['coby-faces'], y0, y1, [0, 340, 660, 988, 1312], 20)):
            if moods[r][c]:
                save(p, 'face-coby-' + moods[r][c], 0.42)

    # villagers' second side step, made as tall as their first one
    for vid, p in zip(VILLAGERS, grid(sheets['villagers-walk'], 220, 450, [i * 2000 / 14 for i in range(15)])):
        h = Image.open(OUT / f'{vid}-side.png').height
        save(p, f'{vid}-side-1', h / p.height)
    print('walk steps done')

    for s in SCENES:
        shutil.copy(SRC / (s + '.webp'), OUT / (s + '.webp'))
    print('scenes copied')
