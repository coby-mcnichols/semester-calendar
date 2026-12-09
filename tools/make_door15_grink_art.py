"""Make door 15's (Christmas spirit outbreak) pictures from her art in assets/advent/door15-grink/src.

    python tools/make_door15_grink_art.py

world-map.webp  the satellite map: trimmed top and bottom and saved as map.jpg.
sprites.webp    planes (2x2) and boats (2x2) on a dark red sheet. Each is cut along its own
                black outline: the near-black ink is found, and everything it closes in is kept.
                Nothing outside the ink survives, so no red slivers.
kiss.webp       Coby and Melka under the mistletoe, five frames, already see-through.
news.webp       three breaking-news pictures stacked in red frames: each kept whole, frame and all.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door15-grink/src'
OUT = ROOT / 'assets/advent/door15-grink'

# loose boxes around each vehicle on sprites.webp (left, top, right, bottom)
VEHICLES = {
    'plane-1': (832, 118, 988, 228), 'plane-2': (992, 118, 1142, 228),
    'plane-3': (832, 232, 988, 335), 'plane-4': (992, 232, 1142, 335),
    'boat-1': (1204, 112, 1342, 228), 'boat-2': (1350, 112, 1488, 228),
    'boat-3': (1204, 232, 1342, 338), 'boat-4': (1350, 232, 1488, 338),
}
KISS_N = 5


def cut_by_ink(rgb):
    """Keep what the black outline closes in, plus the outline itself."""
    rgb = rgb.astype(int)
    # the sheet's dark red has red well above green; the ink is grey-black
    ink = (rgb.max(axis=2) < 95) & (rgb[..., 0] - rgb[..., 1] < 28)
    # the sheet: dark red, its cell lines a duller red; both have red well above green.
    # The ink and the half-ink edge pixels next to it are greyer, and the drawings inside
    # are bright. Clear the sheet from the box's edges inwards: it stops at the ink.
    bg_like = (rgb.max(axis=2) < 116) & (rgb[..., 0] - rgb[..., 1] >= 28) & ~ink
    lab, n = ndimage.label(bg_like)
    edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    edge.discard(0)
    body = ~np.isin(lab, list(edge))
    body = ndimage.binary_opening(body, iterations=1)
    lab, n = ndimage.label(body)
    sizes = ndimage.sum(np.ones(lab.shape), lab, range(1, n + 1))
    return lab == int(np.argmax(sizes)) + 1


def trim(a):
    ys, xs = np.nonzero(a[..., 3] > 24)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def vehicles():
    sheet = np.array(Image.open(SRC / 'sprites.webp').convert('RGB'))
    for name, (x0, y0, x1, y1) in VEHICLES.items():
        rgb = sheet[y0:y1, x0:x1]
        body = cut_by_ink(rgb)
        a = np.dstack([rgb, np.where(body, 255, 0)]).astype(np.uint8)
        Image.fromarray(trim(a)).save(OUT / (name + '.png'))


def kiss():
    im = np.array(Image.open(SRC / 'kiss.webp').convert('RGBA'))
    on = im[..., 3] > 24
    col = on.any(axis=0)
    # frames are separated by empty columns
    segs, s = [], None
    for x in range(im.shape[1] + 1):
        v = x < im.shape[1] and col[x]
        if v and s is None:
            s = x
        elif not v and s is not None:
            if x - s > 40:
                segs.append((s, x))
            s = None
    assert len(segs) == KISS_N, segs
    # every frame in a cell of the same size, base at the bottom, centred
    frames = []
    for s, e in segs:
        a = im[:, s:e].copy()
        a[a[..., 3] <= 24] = 0
        frames.append(trim(a))
    w = max(f.shape[1] for f in frames)
    h = max(f.shape[0] for f in frames)
    for i, f in enumerate(frames, 1):
        cell = Image.new('RGBA', (w, h))
        cell.alpha_composite(Image.fromarray(f), ((w - f.shape[1]) // 2, h - f.shape[0]))
        cell.save(OUT / ('kiss-%d.png' % i))


# the three news pictures on news.webp, top to bottom (top, bottom), frame included
NEWS = {'news-gorillas': (0, 227), 'news-kaaba': (238, 462), 'news-china': (475, 695)}


def news():
    im = Image.open(SRC / 'news.webp').convert('RGB')
    for name, (y0, y1) in NEWS.items():
        im.crop((0, y0, im.width, min(im.height, y1))).save(OUT / (name + '.jpg'), quality=90)


def world():
    im = Image.open(SRC / 'world-map.webp').convert('RGB')
    # drop the open ocean at the top and Antarctica at the bottom; shape kept as drawn
    im = im.crop((0, 260, 2000, 1720)).resize((1600, 1168), Image.LANCZOS)
    im.save(OUT / 'map.jpg', quality=86)


def main():
    OUT.mkdir(exist_ok=True)
    vehicles()
    kiss()
    news()
    world()
    print('done')


if __name__ == '__main__':
    main()
