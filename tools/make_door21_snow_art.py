"""Cut door 21's pictures (Snowed In) from Melka's sheets in assets/advent/door21-snow/src.

    python tools/make_door21_snow_art.py

people.webp, things.webp and tiles-white.webp have see-through backgrounds: each picture is
found inside a box drawn round it by hand below, then trimmed to what's drawn.
frame-magenta.webp is the garden round the board: its magenta middle is made see-through,
and the size of that hole is printed (the game puts its grid there).
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door21-snow/src'
OUT = ROOT / 'assets/advent/door21-snow'
SCALE = 0.6        # her sheets are big; the board never shows them this large

# name: (left, top, right, bottom) on the sheet, a loose box; the picture is trimmed inside it.
PEOPLE = {
    'coby-down': (300, 0, 500, 228), 'coby-up': (560, 0, 740, 228),
    'coby-left': (795, 0, 975, 228),   # her 4th standing pose faces left too: right is a mirror

    'coby-down-1': (40, 228, 215, 458), 'coby-down-2': (220, 228, 400, 458),
    'coby-up-1': (415, 228, 585, 458), 'coby-up-2': (590, 228, 760, 458),
    'coby-left-1': (775, 228, 945, 458), 'coby-left-2': (946, 228, 1120, 458),
    'coby-right-1': (1150, 228, 1320, 458), 'coby-right-2': (1330, 228, 1500, 458),
    'coby-down-hit': (270, 458, 720, 705), 'coby-cheer': (750, 458, 1150, 705),
    'melka-snowed': (190, 705, 590, 1024), 'melka-wave': (595, 705, 900, 1024),
    'melka-happy': (935, 705, 1250, 1024),
}
THINGS = {
    'kiss-1': (0, 0, 325, 375), 'kiss-2': (325, 0, 625, 375), 'kiss-3': (625, 0, 920, 375),
    'kiss-4': (920, 0, 1215, 375), 'kiss-5': (1215, 0, 1536, 375),
    'ball-1': (0, 375, 236, 625), 'ball-2': (236, 375, 455, 625), 'ball-3': (455, 375, 696, 625),
    'burst-1': (696, 375, 1005, 625), 'burst-2': (1005, 375, 1280, 625),
    'burst-3': (1280, 375, 1536, 625),
    'cocoa': (20, 625, 225, 850), 'mittens': (225, 625, 432, 850),
    'boots': (432, 625, 640, 850), 'clock': (640, 625, 820, 850),
    'heart-dim': (870, 625, 1050, 850), 'heart-warm': (1050, 625, 1255, 850),
    'heart-hot': (1255, 625, 1536, 850),
    'life-full': (570, 850, 765, 1024), 'life-empty': (765, 850, 960, 1024),
}
TILES = {
    'hedge-1': (20, 5, 240, 230), 'hedge-2': (240, 5, 450, 230),
    'pile-1': (450, 25, 672, 225), 'pile-2': (672, 25, 890, 225), 'pile-3': (890, 25, 1090, 225),
    'ice-1': (1090, 20, 1305, 225), 'ice-2': (1305, 20, 1520, 225),
    'floor-1': (55, 370, 305, 618), 'floor-2': (55, 622, 305, 870),
}
# Tiles fill a grid square, so they're all scaled by how big a hedge is (HEDGE px = 1 square).
TILE_PX = 128
HEDGE = 211


def trim(im):
    """Drop specks (bits of the next picture caught in the box), then trim to what's left."""
    a = np.array(im)
    lab, n = ndimage.label(a[..., 3] > 24)
    if n:
        sizes = ndimage.sum(np.ones(lab.shape), lab, range(1, n + 1))
        for i, s in enumerate(sizes, 1):
            if s < 80:
                a[lab == i, 3] = 0
    im = Image.fromarray(a)
    box = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    return im.crop(box)


def cut(sheet, boxes, scale):
    im = Image.open(SRC / sheet).convert('RGBA')
    for name, box in boxes.items():
        pic = trim(im.crop(box))
        w, h = pic.size
        pic = pic.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
        pic.save(OUT / (name + '.png'), optimize=True)
        print(f'{name:14s} {pic.size}')


def frame():
    a = np.array(Image.open(SRC / 'frame-magenta.webp').convert('RGBA')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    hole = (r > 150) & (b > 150) & (g < 110)
    a[..., 3] = np.where(hole, 0, 255)
    # the hole: rows and columns that are mostly magenta
    rows = np.where(hole.mean(1) > 0.5)[0]
    cols = np.where(hole.mean(0) > 0.5)[0]
    Image.fromarray(a.astype(np.uint8)).save(OUT / 'frame.webp', quality=90)
    print('frame hole x', cols.min(), '-', cols.max() + 1, ' y', rows.min(), '-', rows.max() + 1)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    cut('people.webp', PEOPLE, SCALE)
    cut('things.webp', THINGS, SCALE)
    cut('tiles-white.webp', TILES, TILE_PX / HEDGE)
    Image.open(OUT / 'coby-left.png').transpose(Image.FLIP_LEFT_RIGHT).save(OUT / 'coby-right.png')
    frame()
