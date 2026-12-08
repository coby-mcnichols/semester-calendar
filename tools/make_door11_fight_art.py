"""Cut door 11's pictures (the forgotten fight) from Melka's sheets in assets/advent/door11-fight/src.

    python tools/make_door11_fight_art.py

melka.webp   her battle sheet (see-through background). Each pose is found in a loose box below,
             cleaned of label text and bits of the neighbours, and put in a cell of the same size
             with her feet at the same spot, so the frames line up when they play.
bubbles.png  the speech-bubble sheet: the wide one with its tail on the left, pink made see-through.
battle-bg.png the battle background: one seamless square of the grid, to tile.
game-over.png used as it is.
Bullets (crescent, sparkle, vein, "!") are cut from effects drawn on her own poses.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door11-fight/src'
OUT = ROOT / 'assets/advent/door11-fight'

CELL_W, CELL_H = 280, 186         # every full-body pose sits in this, feet at FOOT
FOOT = (140, 182)

# name: [(left, top, right, bottom), ...] loose boxes for each frame
BODY = {
    'idle': [(14, 30, 128, 202), (136, 30, 236, 202), (238, 30, 342, 202), (344, 30, 448, 202)],
    'cast': [(8, 232, 124, 393), (136, 232, 256, 393), (256, 232, 378, 393), (380, 232, 524, 393)],
    'slash': [(530, 232, 664, 393), (674, 232, 818, 393), (818, 232, 994, 393), (978, 232, 1112, 393)],
    'hurt': [(6, 428, 112, 580), (112, 428, 224, 580)],
    'weak': [(232, 440, 330, 578), (330, 440, 462, 578)],
    'surprised': [(470, 422, 616, 580)],
    'angry': [(628, 424, 764, 580)],
    'special': [(4, 606, 130, 750), (134, 606, 256, 750), (256, 606, 432, 750), (432, 606, 548, 750)],
}
FACES = {
    'talk': [(470, 34, 584, 172), (584, 34, 692, 172), (692, 34, 802, 172),
             (802, 34, 908, 172), (908, 34, 1012, 172), (1012, 34, 1122, 172)],
    'face': [(564, 612, 662, 742), (662, 612, 756, 742), (756, 612, 850, 742),
             (850, 612, 944, 742), (944, 612, 1036, 742), (1036, 612, 1125, 742)],
}
# bullets, cut from the effects drawn on her poses: name -> box (only the effect inside it)
BITS = {
    'crescent': (912, 236, 1000, 340),
    'sparkle': (484, 248, 522, 302),
    'vein': (734, 428, 760, 458),
    'bang': (570, 422, 592, 466),
}


def keep_main(a, min_px=60, keep_all_big=True):
    """Keep the pieces of drawing big enough to matter; drop specks and slivers of the neighbours."""
    lab, n = ndimage.label(a[..., 3] > 24)
    if n == 0:
        return a
    sizes = ndimage.sum(np.ones(lab.shape), lab, range(1, n + 1))
    big = max(sizes)
    keep = np.zeros(lab.shape, bool)
    for i, s in enumerate(sizes, 1):
        if s >= min_px and (keep_all_big or s == big):
            keep |= lab == i
    out = a.copy()
    out[~keep] = 0
    return out


def touching_edge_cleanup(a, box_w):
    """Drop pieces that touch the left/right edge of the box and are mostly outside the body:
    those are the neighbouring frame poking in."""
    lab, n = ndimage.label(a[..., 3] > 24)
    sl = ndimage.find_objects(lab)
    out = a.copy()
    for i, s in enumerate(sl, 1):
        w = s[1].stop - s[1].start
        if (s[1].start <= 2 or s[1].stop >= box_w - 2) and w < box_w * 0.25:
            out[lab == i] = 0
    return out


def bbox(a):
    ys, xs = np.nonzero(a[..., 3] > 24)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def body_frames(sheet):
    for name, boxes in BODY.items():
        for k, b in enumerate(boxes, 1):
            a = np.array(sheet.crop(b))
            a = touching_edge_cleanup(a, b[2] - b[0])
            a = keep_main(a)
            x0, y0, x1, y1 = bbox(a)
            # the feet: the middle of what's drawn in the lowest 14 rows
            low = a[max(y0, y1 - 14):y1, :, 3] > 24
            fx = int(np.nonzero(low.any(axis=0))[0].mean())
            cell = Image.new('RGBA', (CELL_W, CELL_H))
            cell.alpha_composite(Image.fromarray(a), (FOOT[0] - fx, FOOT[1] - y1))
            cell.save(OUT / f'm-{name}-{k}.png')


def face_frames(sheet):
    for name, boxes in FACES.items():
        for k, b in enumerate(boxes, 1):
            a = keep_main(touching_edge_cleanup(np.array(sheet.crop(b)), b[2] - b[0]), keep_all_big=False)
            x0, y0, x1, y1 = bbox(a)
            cell = Image.new('RGBA', (120, 140))
            cx = (x0 + x1) // 2
            cell.alpha_composite(Image.fromarray(a), (60 - cx, 140 - y1))
            cell.save(OUT / f'{name}-{k}.png')


def bits(sheet):
    for name, b in BITS.items():
        a = keep_main(np.array(sheet.crop(b)), min_px=8, keep_all_big=False)   # just the effect
        x0, y0, x1, y1 = bbox(a)
        Image.fromarray(a).crop((x0, y0, x1, y1)).save(OUT / f'bit-{name}.png')


def bubble():
    im = Image.open(SRC / 'bubbles.png').convert('RGBA')
    a = np.array(im.crop((20, 450, 258, 556)))
    rgb = a[..., :3].astype(int)
    # the sheet's pink and purple are background
    pink = (rgb[..., 0] > 200) & (rgb[..., 1] < 140) & (rgb[..., 2] > 200)
    purple = (abs(rgb[..., 0] - 150) < 30) & (rgb[..., 1] < 80) & (abs(rgb[..., 2] - 150) < 30)
    a[pink | purple] = 0
    x0, y0, x1, y1 = bbox(a)
    Image.fromarray(a).crop((x0, y0, x1, y1)).save(OUT / 'bubble.png')


def background():
    im = Image.open(SRC / 'battle-bg.png').convert('RGBA')
    # one repeat of the grid: green lines at x 212 and 415, y 148 and 266 on the sheet
    im.crop((212, 148, 415, 266)).convert('RGB').save(OUT / 'bg-tile.png')


def game_over():
    Image.open(SRC / 'game-over.png').convert('RGBA').save(OUT / 'game-over.png')


if __name__ == '__main__':
    sheet = Image.open(SRC / 'melka.webp').convert('RGBA')
    body_frames(sheet)
    face_frames(sheet)
    bits(sheet)
    bubble()
    # (the battle background was cut too, but she wants it plain black)
    game_over()
    print('done:', len(list(OUT.glob('*.png'))), 'pictures')
