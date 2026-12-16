"""Make door 16's sprites (the rope-cutting cat game) from her sheets in assets/advent/door16-rope/src.

1 Habbi (tabby), 2 Parker (black), 3 churu, biscuits, hair ties, hearts, crumbs
4 yarn, suction cups, bubbles, squeaky mouse, scratching post, cat beds
5 stockings, roomba, laser pointer, Christmas lights, cucumber, spray bottle, rival paw
7 the five room strips (no longer used: replaced by 10 and 11), 8 the buttons, portraits and panels, 9 bubble pop, cushion, puffs
10, 11 her square room pictures, six on each sheet: the backgrounds
(sheet 6 is a second take of 4/5 and is not used)

Each sprite is a box on its sheet. In 'c' mode only the shapes whose middle lies in the box are kept,
so a neighbour poking in is left out; in 'b' mode the box is cut as it is (for soft glows).
Writes one PNG per sprite to assets/advent/door16-rope/ and advent/day16-rope-atlas.js with each
sprite's size and, for the cats, where the body's bottom-left (tail and feet) sits.

Run from the project root:
    python tools/make_door16_rope_art.py
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door16-rope/src'
OUT = ROOT / 'assets/advent/door16-rope'

SHEETS = {
    1: {  # Habbi
        'habbi-wag-1': (15, 5, 200, 232), 'habbi-wag-2': (203, 5, 395, 232), 'habbi-wag-3': (397, 5, 590, 232),
        'habbi-look-r': (655, 5, 835, 232), 'habbi-look-l': (852, 5, 1028, 232),
        'habbi-look-c': (1045, 5, 1218, 232), 'habbi-look-up': (1238, 5, 1410, 232),
        'habbi-stretch-1': (20, 258, 228, 492), 'habbi-stretch-2': (228, 258, 462, 492),
        'habbi-stretch-3': (462, 258, 718, 492), 'habbi-open-1': (780, 258, 1000, 492),
        'habbi-open-2': (1022, 258, 1235, 492), 'habbi-open-wide': (1262, 258, 1456, 492),
        'habbi-lick': (15, 520, 185, 750), 'habbi-chew-1': (185, 520, 355, 750),
        'habbi-chew-2': (355, 520, 512, 750), 'habbi-chew-3': (512, 520, 668, 750),
        'habbi-chew-4': (668, 520, 828, 750), 'habbi-crouch': (830, 560, 1032, 750),
        'habbi-jump-1': (1020, 505, 1185, 750), 'habbi-jump-2': (1185, 500, 1338, 750),
        'habbi-alert': (1338, 520, 1522, 750),
        'habbi-huh-1': (5, 785, 182, 1015), 'habbi-huh-2': (185, 785, 360, 1015),
        'habbi-worried': (362, 785, 552, 1015), 'habbi-flop': (552, 860, 765, 1015),
        'habbi-teary': (770, 785, 930, 1015), 'habbi-cry-1': (932, 785, 1108, 1015),
        'habbi-cry-2': (1110, 785, 1308, 1015), 'habbi-cry-3': (1310, 785, 1528, 1015),
    },
    2: {  # Parker
        'parker-grump-1': (95, 0, 390, 210), 'parker-grump-2': (443, 0, 740, 210),
        'parker-look-r': (780, 0, 1060, 210), 'parker-look-up': (1105, 0, 1390, 210),
        'parker-open-1': (150, 205, 458, 418), 'parker-open-2': (588, 205, 890, 418),
        'parker-open-wide': (1015, 205, 1390, 418),
        'parker-chew-1': (72, 418, 372, 608), 'parker-chew-2': (424, 418, 730, 608),
        'parker-lick-1': (775, 418, 1078, 608), 'parker-lick-2': (1127, 418, 1430, 608),
        'parker-happy-1': (37, 610, 348, 808), 'parker-happy-2': (376, 610, 686, 808),
        'parker-angry-1': (741, 610, 1058, 808), 'parker-angry-2': (1108, 610, 1430, 808),
        'parker-sad': (40, 810, 345, 1022), 'parker-wow': (415, 810, 728, 1022),
        'parker-cheer-1': (772, 810, 1105, 1022), 'parker-cheer-2': (1145, 800, 1495, 1022),
    },
    3: {
        'churu-1': (10, 35, 370, 230), 'churu-2': (370, 35, 668, 215), 'churu-3': (665, 38, 972, 228),
        'churu-empty': (975, 65, 1222, 207), 'glob-1': (1240, 105, 1330, 200), 'glob-2': (1330, 105, 1438, 200),
        'glob-3': (1440, 72, 1594, 202), 'splat': (1598, 38, 1760, 205),
        'fish': (3, 290, 238, 430), 'biscuit-cat': (633, 262, 818, 435), 'biscuit-heart': (1390, 268, 1582, 442),
        'biscuit-star': (1585, 250, 1770, 440),
        'tie-pink': (8, 492, 200, 665), 'tie-purple': (200, 492, 388, 665), 'tie-blue': (390, 492, 570, 668),
        'tie-green': (575, 492, 750, 668), 'tie-bow': (752, 488, 945, 668), 'tie-holly': (948, 480, 1140, 668),
        'crumbs-1': (660, 740, 860, 850), 'crumbs-2': (875, 715, 1050, 845), 'crumbs-3': (1090, 755, 1260, 845),
        'tube-cap': (1298, 765, 1430, 850), 'tube-splat': (1440, 725, 1745, 850),
    },
    4: {
        'yarn-ball': (10, 8, 262, 182), 'rope-cup': (380, 5, 455, 172), 'rope-snap': (1115, 5, 1305, 175),
        'cup': (48, 190, 182, 308), 'cup-rope': (230, 186, 362, 318), 'cup-glow': (1038, 180, 1215, 318),
        'cup-pop': (1280, 190, 1462, 300),
        'mouse-1': (8, 478, 212, 598), 'mouse-2': (248, 478, 442, 598), 'mouse-3': (474, 478, 697, 598),
        'mouse-4': (713, 478, 980, 598), 'mouse-5': (983, 478, 1265, 598), 'mouse-6': (1265, 478, 1495, 598),
        'post': (229, 600, 365, 820),
    },
    5: {
        'stocking-1': (25, 12, 193, 220), 'stocking-2': (213, 12, 380, 220),
        'stocking-swirl-1': (442, 8, 622, 215), 'stocking-swirl-2': (640, 8, 805, 215),
        'stocking-swirl-3': (840, 8, 1003, 215),
        'roomba-1': (18, 237, 228, 360), 'roomba-2': (258, 235, 458, 357), 'roomba-3': (482, 235, 724, 360),
        'roomba-4': (1007, 228, 1273, 350),
        'laser-off': (12, 382, 217, 472), 'laser-on': (236, 382, 458, 483), 'laser-gear': (1275, 353, 1532, 505),
        'lights-off': (12, 520, 258, 640), 'lights-glow': (298, 515, 552, 637),
        'lights-spark-1': (586, 497, 866, 653), 'lights-spark-2': (893, 497, 1170, 648),
        'cucumber-1': (16, 676, 185, 800), 'cucumber-2': (210, 677, 358, 796), 'cucumber-3': (393, 678, 530, 800),
        'spray-1': (720, 658, 830, 812), 'spray-2': (892, 655, 1065, 812), 'spray-3': (1072, 647, 1285, 812),
        'spray-4': (1308, 635, 1530, 812),
        'paw-1': (14, 828, 232, 978), 'paw-2': (248, 828, 426, 982), 'paw-3': (450, 828, 695, 975),
        'paw-4': (727, 828, 975, 978), 'paw-5': (1018, 815, 1242, 992), 'paw-grab': (1255, 812, 1520, 1015),
    },
    8: {
        'tile-parker': (15, 25, 258, 255), 'tile-parker-on': (275, 5, 515, 258),
        'tile-habbi': (530, 25, 760, 255), 'tile-habbi-on': (768, 5, 1022, 268),
        'badge-parker': (1032, 5, 1268, 262), 'badge-habbi': (1277, 5, 1512, 262),
        'ui-tie-pink': (30, 265, 170, 395), 'ui-tie-purple': (180, 265, 322, 395),
        'ui-tie-blue': (330, 265, 470, 395), 'ui-slot': (500, 290, 610, 393),
        'btn-play': (25, 415, 215, 528), 'btn-pause': (220, 415, 378, 528), 'btn-restart': (385, 415, 540, 528),
        'btn-home': (545, 415, 698, 528), 'btn-continue': (1128, 415, 1515, 528),
        'tutorial': (905, 535, 1528, 715),
    },
    9: {
        'bubble': (38, 40, 342, 335), 'bubble-wob-1': (372, 40, 685, 325), 'bubble-wob-2': (715, 20, 1012, 330),
        'bubble-crack': (1033, 38, 1325, 322), 'bubble-pop': (1333, 14, 1648, 335),
        'bubble-drops': (1650, 10, 1990, 335),
        'cushion': (72, 378, 560, 648), 'cushion-squish': (597, 380, 1057, 640),
        'puff-1': (1093, 412, 1387, 607), 'puff-2': (1460, 365, 1918, 645),
    },
}
# soft glows and whole panels: cut the box as it is
BOX_MODE = {'btn-continue', 'tutorial', 'cup-glow', 'stocking-swirl-1', 'stocking-swirl-2',
            'stocking-swirl-3', 'lights-glow', 'lights-spark-1', 'lights-spark-2', 'ui-tie-pink',
            'ui-tie-purple', 'ui-tie-blue'}
# whole panels on sheet 8, kept with their own boxes
PANELS = {'panel-win': (5, 710, 655, 1022), 'panel-lose': (658, 735, 1185, 1022)}
# her square rooms, 3 across and 2 down on sheets 10 and 11 (inset past the rounded corners)
ROOMS = {
    10: (['bg-box', 'bg-hearth', 'bg-cattree', 'bg-undertree', 'bg-counter', 'bg-snowyard'],
         [(6, 509), (516, 1020), (1027, 1530)], [(7, 509), (515, 1018)]),
    11: (['bg-lounge', 'bg-xmasroom', 'bg-kitchen', 'bg-summer', 'bg-workshop', 'bg-snowyard-2'],
         [(6, 511), (515, 1023), (1029, 1531)], [(5, 507), (513, 1017)]),
}
INSET = 10


def trim(img):
    a = np.array(img)[:, :, 3]
    ys, xs = np.nonzero(a > 6)
    if not len(xs):
        return img, (0, 0)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)), (xs.min(), ys.min())


def cut(sheet, name, box, labels, centres, sizes):
    x0, y0, x1, y1 = box
    if name in BOX_MODE:
        img, (ox, oy) = trim(sheet.crop(box))
        return img, None
    keep = [i + 1 for i, (cy, cx) in enumerate(centres) if x0 <= cx < x1 and y0 <= cy < y1 and sizes[i] > 12]
    mask = np.isin(labels, keep)
    # grow the mask a little so the soft edge around each shape comes along
    grown = ndimage.binary_dilation(mask, iterations=3)
    arr = np.array(sheet).copy()
    arr[:, :, 3] = np.where(grown, arr[:, :, 3], 0)
    ys, xs = np.nonzero(grown & (arr[:, :, 3] > 6))
    bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    img = Image.fromarray(arr).crop((bx0, by0, bx1, by1))
    # the biggest shape is the body: its bottom-left is the anchor for the cats
    big = keep[int(np.argmax([sizes[i - 1] for i in keep]))]
    bys, bxs = np.nonzero(labels == big)
    body = (int(bxs.min() - bx0), int(bys.max() + 1 - by0), int(bxs.max() + 1 - bx0), int(bys.min() - by0))
    return img, body


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    atlas = {}
    for n, boxes in SHEETS.items():
        sheet = Image.open(SRC / f'{n}.webp').convert('RGBA')
        a = np.array(sheet)[:, :, 3] > 40
        labels, k = ndimage.label(a)
        idx = range(1, k + 1)
        centres = ndimage.center_of_mass(a, labels, idx)
        sizes = ndimage.sum(a, labels, idx)
        for name, box in boxes.items():
            img, body = cut(sheet, name, box, labels, centres, sizes)
            img.save(OUT / f'{name}.png', optimize=True)
            atlas[name] = {'w': img.width, 'h': img.height}
            if name.startswith(('habbi-', 'parker-')) and body:
                atlas[name]['ax'], atlas[name]['ay'] = body[0], body[1]
    ui = Image.open(SRC / '8.webp').convert('RGBA')
    for name, box in PANELS.items():
        img, _ = trim(ui.crop(box))
        img.save(OUT / f'{name}.png', optimize=True)
        atlas[name] = {'w': img.width, 'h': img.height}
    for n, (names, cols, rows) in ROOMS.items():
        sheet = Image.open(SRC / f'{n}.webp').convert('RGB')
        k = 0
        for y0, y1 in rows:
            for x0, x1 in cols:
                img = sheet.crop((x0 + INSET, y0 + INSET, x1 - INSET, y1 - INSET))
                img.save(OUT / f'{names[k]}.jpg', quality=92)
                atlas[names[k]] = {'w': img.width, 'h': img.height}
                k += 1
    js = ('/* made by tools/make_door16_rope_art.py: each sprite\'s size; for the cats, ax/ay is where the '
          'body\'s bottom-left sits */\nwindow.D16_ATLAS = ' + json.dumps(atlas, separators=(',', ':')) + ';\n')
    (ROOT / 'advent/day16-rope-atlas.js').write_text(js, encoding='utf-8')
    print(len(atlas), 'sprites')


if __name__ == '__main__':
    main()
