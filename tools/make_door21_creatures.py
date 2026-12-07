"""Cut door 21's creatures from her sheets in assets/advent/door21/src.

Sheet 6: Coby's team from behind (top row) and fainted, lying down (bottom row). Its background is a
painted checkerboard, so it is taken away by flooding in from the sheet's edges over light grey and
white pixels; her dark outlines stop the flood.

Sheet 8: Melka's team (top row) and fainted (bottom row), turned to face Coby's creature, tilted, on
black. Black is also the outline colour, with a grey haze between, so these are cut from the inside
out: find the creature's coloured inside, then keep only her dark pixels in a thin band around it as
the outline; the haze beyond the band goes. Each creature has its own settings (Gup's haze is purple,
Habbi's outline is dark brown). Then each is turned upright.

Every creature is flipped left to right, as she asked. Each is cut by a box picked by hand.

Run from the project root:
    python tools/make_door21_creatures.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door21/src'
OUT = ROOT / 'assets/advent/door21'

# Coby's: name -> box on sheet 6, picked by hand with a few pixels of room
COBY = {
    'dragapult-back':   (80, 138, 368, 437),
    'metagross-back':   (421, 190, 769, 430),
    'salamence-back':   (809, 121, 1149, 441),
    'cougar-back':      (1227, 138, 1472, 449),
    'dragapult-down':   (35, 640, 397, 830),
    'metagross-down':   (421, 653, 805, 844),
    'salamence-down':   (803, 631, 1191, 830),
    'cougar-down':      (1203, 665, 1522, 838),
}

# Melka's: name -> (box on sheet 8, settings)
# settings: what counts as inside (bright enough, or colourful enough and not too dark),
# the outline band's width, how dark an outline pixel is, and the turn to stand it upright
PLAIN = dict(bright=150, sat=40, satv=95, band=9, dark=45)
GUP = dict(bright=170, sat=60, satv=140, band=9, dark=70)
HABBI = dict(bright=150, sat=30, satv=80, band=10, dark=80)
TURN = -14
MELKA = {
    'gup':              ((87, 370, 345, 593), GUP),
    'cubone':           ((433, 345, 675, 594), PLAIN),
    'cinnamoroll':      ((782, 355, 1114, 579), PLAIN),
    'habbi':            ((1212, 317, 1442, 579), HABBI),
    'gup-puddle':       ((55, 694, 340, 878), GUP),
    'cubone-down':      ((444, 682, 743, 869), PLAIN),
    'cinnamoroll-down': ((812, 681, 1137, 872), PLAIN),
    'habbi-down':       ((1218, 685, 1506, 872), HABBI),
}


def biggest(mask, at_least=0):
    """Only the large pieces of a mask (or just the largest, with at_least=0)."""
    lab, n = ndimage.label(mask)
    if not n:
        return mask
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    keep = [i + 1 for i, z in enumerate(sizes) if z > at_least] if at_least else [int(np.argmax(sizes)) + 1]
    return np.isin(lab, keep)


def checker_mask(sheet):
    """True where sheet 6's painted checkerboard is."""
    a = np.asarray(sheet.convert('RGB')).astype(int)
    lo, hi = a.min(2), a.max(2)
    light = (lo > 185) & (hi - lo < 25)
    lab, _ = ndimage.label(light)
    edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    return np.isin(lab, list(edge))


def inside_out(a, bright, sat, satv, band, dark):
    """Cut one creature off sheet 8's black: its inside plus a band of her dark outline pixels."""
    v = a.max(2)
    s = v - a.min(2)
    inside = (v >= bright) | ((s >= sat) & (v >= satv))
    inside = biggest(ndimage.binary_opening(inside, iterations=1), at_least=300)
    inside = ndimage.binary_fill_holes(ndimage.binary_closing(inside, iterations=3))
    ring = ndimage.binary_dilation(inside, iterations=band) & ~inside
    keep = ndimage.binary_fill_holes(biggest(ndimage.binary_fill_holes(inside | (ring & (v < dark)))))
    rgb = a.copy()
    line = ring & keep
    rgb[line] = np.minimum(rgb[line], 22)   # the haze-tinted outline back to near-black
    return Image.fromarray(np.dstack([rgb, np.where(keep, 255, 0)]).astype(np.uint8), 'RGBA')


def save(name, sp):
    sp = sp.crop(sp.getbbox()).transpose(Image.FLIP_LEFT_RIGHT)
    sp.save(OUT / f'{name}.png', optimize=True)
    print(f'{name:17} {sp.size}')


def main():
    six = Image.open(SRC / '6.webp').convert('RGBA')
    arr = np.asarray(six).copy()
    arr[..., 3] = np.where(checker_mask(six), 0, 255)
    six = Image.fromarray(arr)
    for name, box in COBY.items():
        save(name, six.crop(box))

    eight = np.asarray(Image.open(SRC / '8.webp').convert('RGB')).astype(int)
    for name, ((x0, y0, x1, y1), opts) in MELKA.items():
        sp = inside_out(eight[y0:y1, x0:x1], **opts)
        save(name, sp.rotate(TURN, resample=Image.NEAREST, expand=True))


if __name__ == '__main__':
    main()
