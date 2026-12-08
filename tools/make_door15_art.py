"""Cut door 15's sheets (assets/advent/door15/src) into one picture per piece.

Each sheet already has a see-through background. A piece is a blob of solid pixels;
the little loose bits (sweat drops, the "!" lines, the puff of steam) join the nearest
big blob. Pieces come out left to right as <sheet>-1.png, <sheet>-2.png ...

Run from the project root:
    python tools/make_door15_art.py
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door15/src'
OUT = ROOT / 'assets/advent/door15'
SHEETS = {'hats': 5, 'canes': 10, 'hairties': 10, 'gingerbread': 5, 'bowls': 3, 'churu': 8, 'ornaments': 7}
MAX_H = 360          # pieces are scaled down to at most this tall
PAD = 6


def cut(name, count):
    path = next((p for p in SRC.glob(name + '.*')), None)
    if path is None:
        print('missing', name)
        return
    im = Image.open(path).convert('RGBA')
    a = np.array(im)[:, :, 3]
    lab, n = ndimage.label(a > 40, structure=np.ones((3, 3)))
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    boxes = ndimage.find_objects(lab)
    big = sorted(np.argsort(sizes)[::-1][:count], key=lambda i: boxes[i][1].start)
    if len(big) < count or sizes[big].min() < 2000:
        raise SystemExit(f'{name}: expected {count} pieces, sizes {sorted(sizes)[-count-2:]}')
    # every blob goes to the big one whose box centre is nearest
    owner = {}
    centres = [((boxes[i][1].start + boxes[i][1].stop) / 2, (boxes[i][0].start + boxes[i][0].stop) / 2) for i in big]
    for i in range(n):
        cx = (boxes[i][1].start + boxes[i][1].stop) / 2
        cy = (boxes[i][0].start + boxes[i][0].stop) / 2
        owner[i] = min(range(count), key=lambda k: (centres[k][0] - cx) ** 2 + (centres[k][1] - cy) ** 2)
    rgba = np.array(im)
    # one scale for the whole sheet, so pieces keep their sizes relative to each other
    tallest = max(boxes[i][0].stop - boxes[i][0].start for i in big)
    scale = min(1, MAX_H / tallest)
    for k in range(count):
        mask = np.isin(lab, [i + 1 for i in range(n) if owner[i] == k])
        # keep the soft anti-aliased edge around each piece
        mask = ndimage.binary_dilation(mask, iterations=3) & (a > 0)
        ys, xs = np.nonzero(mask)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        piece = rgba[y0:y1, x0:x1].copy()
        piece[:, :, 3] = np.where(mask[y0:y1, x0:x1], piece[:, :, 3], 0)
        out = Image.fromarray(piece)
        out = out.resize((max(1, round(out.width * scale)), max(1, round(out.height * scale))), Image.LANCZOS)
        canvas = Image.new('RGBA', (out.width + PAD * 2, out.height + PAD * 2))
        canvas.paste(out, (PAD, PAD))
        canvas.save(OUT / f'{name}-{k + 1}.png', optimize=True)
    print(name, count, 'pieces, scale', round(scale, 3))


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, count in SHEETS.items():
        cut(name, count)
