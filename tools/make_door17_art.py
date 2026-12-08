"""Make door 17's sprites from her sheets in assets/advent/door17/src (already see-through).

1  plate, robot vacuums, spray bottles, drop, splash, cucumbers, vacuum cleaner
2  the rug room (copied as the background)
4  the advent wreath lighting up, nine steps
3  laser pointer (row 1) and the jingle bell
5  Parky (black), 6 Habbi (tabby), 7 Cougar (Siamese): three rows each
8  trowel and paw (her card and progress bar are not used)

Frames that touch on the sheet are split at the emptiest column near where an even split
would fall, and each cut keeps only what is not poking in from the neighbouring frame.

Run from the project root:
    python tools/make_door17_art.py
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door17/src'
OUT = ROOT / 'assets/advent/door17'

# fixed boxes (x0, y0, x1, y1)
BOXES = {
    1: {
        'plate': (35, 51, 273, 200),
        'robot-1': (315, 71, 551, 202), 'robot-2': (623, 74, 848, 197),
        'robot-zoom-1': (892, 79, 1184, 201), 'robot-zoom-2': (1213, 75, 1516, 196),
        'spray-1': (113, 250, 221, 443), 'spray-2': (401, 250, 521, 441),
        'spray-shoot-1': (734, 245, 986, 445), 'spray-shoot-2': (1091, 231, 1450, 443),
        'drop': (48, 532, 134, 645), 'splash': (174, 496, 360, 659),
        'double-1': (411, 477, 566, 660), 'double-2': (658, 477, 812, 657),
        'double-shoot-1': (896, 476, 1144, 651), 'double-shoot-2': (1209, 479, 1516, 649),
        'vacuum': (757, 678, 911, 964), 'vacuum-on-1': (1011, 683, 1187, 967),
        'vacuum-on-2': (1273, 686, 1479, 967),
        'cucumber-1': (35, 781, 258, 899), 'cucumber-2': (292, 790, 497, 895),
        'cucumber-3': (542, 804, 720, 897),
    },
    3: {
        'laser': (14, 40, 371, 215), 'laser-ready': (393, 0, 713, 215),
        'laser-short': (765, 40, 1258, 215), 'laser-shoot': (1316, 40, 1976, 215),
        'bell': (1518, 240, 1920, 615),
    },
    4: {
        'wreath-1': (50, 0, 422, 320), 'wreath-2': (454, 0, 835, 320), 'wreath-3': (863, 0, 1236, 320),
        'wreath-4': (1262, 0, 1627, 320), 'wreath-5': (1635, 0, 1988, 320),
        'wreath-6': (55, 320, 438, 667), 'wreath-7': (466, 320, 840, 667),
        'wreath-8': (870, 320, 1249, 667), 'wreath-9': (1285, 320, 1670, 667),
    },
    8: {'trowel': (514, 100, 833, 640), 'paw': (1714, 100, 1990, 640)},
}

# cat sheets: rows (y0, y1, frame count)
CAT_ROWS = [(0, 262, 8), (262, 520, 8), (520, 793, 10)]
CATS = {5: 'parky', 6: 'habbi', 7: 'cougar'}
# row, frame -> name
CAT_FRAMES = {
    (0, i): 'walk-%d' % (i + 1) for i in range(8)
}
CAT_FRAMES.update({
    (1, 0): 'stand', (1, 1): 'crouch', (1, 2): 'loaf-1', (1, 3): 'loaf-2', (1, 4): 'sad',
    (1, 5): 'wet', (1, 6): 'soaked-1', (1, 7): 'soaked-2',
    (2, 0): 'alert', (2, 1): 'puff', (2, 2): 'jump-1', (2, 3): 'jump-2', (2, 4): 'stand-2',
    (2, 5): 'run-1', (2, 6): 'run-2', (2, 7): 'run-3', (2, 8): 'run-4', (2, 9): 'run-5',
})


# Cougar's sheet has frames drawn over each other (walk 7/8, the puff and jumps), so her rows 1
# and 3 are cut by hand and the overlapping frames are left out.
CAT_OVERRIDE = {
    ('cougar', 0): [(0, 310, 'walk-1'), (315, 585, 'walk-2'), (585, 830, 'walk-3'),
                    (830, 1078, 'walk-4'), (1078, 1330, 'walk-5'), (1330, 1585, 'walk-6')],
    ('cougar', 2): [(0, 205, 'alert'), (725, 915, 'stand-2'), (915, 1140, 'run-1'),
                    (1140, 1355, 'run-2'), (1355, 1580, 'run-3'), (1580, 1790, 'run-4'),
                    (1790, 1984, 'run-5')],
}


def alpha(im):
    return np.array(im)[:, :, 3] > 40


def trim(im, keep_main=True):
    """Crop to content; drop bits that poke in from a neighbouring frame at the left/right edge."""
    a = alpha(im)
    if keep_main:
        lab, k = ndimage.label(ndimage.binary_dilation(a, iterations=3))
        if k > 1:
            sizes = ndimage.sum(a, lab, range(1, k + 1))
            main = int(np.argmax(sizes)) + 1
            keep = np.zeros_like(a)
            w = a.shape[1]
            for i, sl in enumerate(ndimage.find_objects(lab), start=1):
                touches = sl[1].start <= 1 or sl[1].stop >= w - 1
                if i == main or not touches:
                    keep |= lab == i
            arr = np.array(im)
            arr[:, :, 3] = np.where(keep, arr[:, :, 3], 0)
            im = Image.fromarray(arr)
            a = alpha(im)
    ys, xs = np.nonzero(a)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def split_row(a, n):
    """Cut a row band into n frames: real gaps first, then the emptiest column near even splits."""
    col = a.sum(0)
    occupied = np.nonzero(col)[0]
    x0, x1 = occupied.min(), occupied.max() + 1
    # segments separated by empty columns
    segs, s = [], None
    for x in range(x0, x1 + 1):
        v = x < x1 and col[x] > 0
        if v and s is None:
            s = x
        elif not v and s is not None:
            if x - s > 8:
                segs.append([s, x])
            s = None
    avg = (x1 - x0) / n
    cuts = []
    for s, e in segs:
        k = max(1, round((e - s) / avg))
        cuts.append(s)
        for j in range(1, k):
            guess = s + (e - s) * j // k
            lo, hi = guess - 45, guess + 45
            cuts.append(lo + int(np.argmin(col[lo:hi])))
    cuts.append(x1)
    frames = [(cuts[i], cuts[i + 1]) for i in range(len(cuts) - 1)]
    assert len(frames) == n, (len(frames), n)
    return frames


def main():
    OUT.mkdir(exist_ok=True)
    made = []
    for sheet, boxes in BOXES.items():
        im = Image.open(SRC / ('%d.webp' % sheet)).convert('RGBA')
        for name, box in boxes.items():
            trim(im.crop(box)).save(OUT / (name + '.png'))
            made.append(name)
    for sheet, cat in CATS.items():
        im = Image.open(SRC / ('%d.webp' % sheet)).convert('RGBA')
        a = alpha(im)
        for r, (y0, y1, n) in enumerate(CAT_ROWS):
            if (cat, r) in CAT_OVERRIDE:
                cells = [(x0, x1, nm) for x0, x1, nm in CAT_OVERRIDE[(cat, r)]]
            else:
                cells = [(x0, x1, CAT_FRAMES[(r, f)]) for f, (x0, x1) in enumerate(split_row(a[y0:y1], n))]
            for fx0, fx1, frame in cells:
                name = cat + '-' + frame
                trim(im.crop((fx0, y0, fx1, y1))).save(OUT / (name + '.png'))
                made.append(name)
    bg = Image.open(SRC / '2.webp').convert('RGB')
    bg.save(OUT / 'room.jpg', quality=88)
    print(len(made), 'sprites + room.jpg')


if __name__ == '__main__':
    main()
