"""Build door 9's art (the snowman story) from the two sheets Melka supplied.

usage: python tools/make_door9_art.py <folder with cats-snow.webp and snowman.webp>

cats-snow.webp: five snow-covered cats (Parky smirk, Parky shout, Habbi wave,
Habbi look-up, Parky smirk 2). snowman.webp: full snowman, headless snowman, snowball.

Every cat pose (the plain ones from assets/ and the snowy ones) is pasted
bottom-centred on the same CANVAS, so poses swap cleanly in place.
Writes everything to assets/advent/door9/.
"""
import os
import sys
from collections import deque

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'advent', 'door9')
os.makedirs(OUT, exist_ok=True)
CANVAS = (440, 520)
# The snowy cats are drawn bigger than the plain ones; this shrinks them to match.
SNOW_SCALE = 0.80


def blobs(im, min_px=20000, rows=True):
    """Split a sheet on transparency. Small specks join the big blob they sit inside."""
    a = im.getchannel('A').load()
    w, h = im.size
    label = {}
    comps = []
    for y in range(h):
        for x in range(w):
            if a[x, y] > 8 and (x, y) not in label:
                idx = len(comps)
                q = deque([(x, y)])
                label[(x, y)] = idx
                pts = []
                while q:
                    cx, cy = q.popleft()
                    pts.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in label and a[nx, ny] > 8:
                            label[(nx, ny)] = idx
                            q.append((nx, ny))
                comps.append(pts)
    big = [c for c in comps if len(c) >= min_px]
    boxes = [(min(p[0] for p in c), min(p[1] for p in c), max(p[0] for p in c) + 1, max(p[1] for p in c) + 1)
             for c in big]
    members = [list(c) for c in big]
    for c in comps:
        if len(c) >= min_px:
            continue
        mx = sum(p[0] for p in c) / len(c)
        my = sum(p[1] for p in c) / len(c)
        for i, (x0, y0, x1, y1) in enumerate(boxes):
            if x0 <= mx < x1 and y0 <= my < y1:
                members[i].extend(c)
                break
    src = im.load()
    out = []
    for pts in members:
        x0 = min(p[0] for p in pts); y0 = min(p[1] for p in pts)
        x1 = max(p[0] for p in pts) + 1; y1 = max(p[1] for p in pts) + 1
        piece = Image.new('RGBA', (x1 - x0, y1 - y0), (0, 0, 0, 0))
        pp = piece.load()
        for x, y in pts:
            pp[x - x0, y - y0] = src[x, y]
        out.append(((x0, y0), piece))
    # reading order: top row first, then left to right
    out.sort(key=lambda o: (rows and o[0][1] > im.height * 0.4, o[0][0]))
    return [p for _, p in out]


def on_canvas(sprite):
    c = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
    c.alpha_composite(sprite, ((CANVAS[0] - sprite.width) // 2, CANVAS[1] - sprite.height))
    return c


def save(im, name):
    im.save(os.path.join(OUT, name + '.png'), optimize=True)
    print('wrote', name, im.size)


def snowy_habbi_talking():
    """Snowy Habbi has no open mouth, so borrow the one from plain habbi-open."""
    src = Image.open(os.path.join(OUT, 'habbi-open.png')).convert('RGBA')
    dst = Image.open(os.path.join(OUT, 'habbi-snow-look.png')).convert('RGBA')
    patch = src.crop((255, 307, 335, 367))          # the mouth, on the 440x520 canvas
    patch = patch.resize((round(patch.width * 1.07), round(patch.height * 1.07)), Image.LANCZOS)
    mask = Image.new('L', patch.size, 0)
    ImageDraw.Draw(mask).ellipse((6, 6, patch.width - 6, patch.height - 6), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(5))
    dst.paste(patch, (round(320 - patch.width / 2), round(316 - patch.height / 2)), mask)
    save(dst, 'habbi-snow-open')


def main():
    cats = blobs(Image.open(os.path.join(SRC, 'cats-snow.webp')).convert('RGBA'))
    names = ['parky-snow-smirk', 'parky-snow-shout', 'habbi-snow-wave', 'habbi-snow-look', 'parky-snow-smirk2']
    assert len(cats) == 5, len(cats)
    for name, im in zip(names, cats):
        im = im.resize((round(im.width * SNOW_SCALE), round(im.height * SNOW_SCALE)), Image.LANCZOS)
        save(on_canvas(im), name)

    for name in ['parky-neutral', 'parky-open', 'parky-angry', 'parky-angry-open', 'parky-tilt',
                 'habbi-neutral', 'habbi-open', 'habbi-excited', 'habbi-shock', 'habbi-tilt',
                 'habbi-run1', 'habbi-run2', 'habbi-reach']:
        save(on_canvas(Image.open(os.path.join(ROOT, 'assets', name + '.png')).convert('RGBA')), name)

    snow = blobs(Image.open(os.path.join(SRC, 'snowman.webp')).convert('RGBA'), min_px=10000, rows=False)
    assert len(snow) == 3, len(snow)
    for name, im in zip(['snowman', 'snowman-headless', 'snowball'], snow):
        save(im, name)

    snowy_habbi_talking()


if __name__ == '__main__':
    main()
