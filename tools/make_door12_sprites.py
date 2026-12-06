"""Cut the door-12 couple sprite sheet into separate pieces.

The sheet has four poses side by side: both quiet, both talking, her waving,
and the kiss. The first two are split down the line between them, so her mouth
and his mouth can open and close on their own:

    her-closed.png  her-open.png  him-closed.png  him-open.png

All four are on the same canvas, so stacking any 'her' over any 'him' puts
them back exactly where they stood. The kiss becomes kiss.png.

It also cuts the proposal picture off its black background (propose.png) and
splits the sheet of three bouquets (bouquet1-3.png) when those are given.

Run from the project root:
    python tools/make_door12_sprites.py couple-sheet.webp [proposal.webp bouquets.webp]
"""
import sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/advent/door12'

W, H = 411, 617
# top-left of each pose on the sheet (the talking pose lines up with the quiet one)
QUIET = (8, 236)
TALK = (393, 236)
KISS = (1176, 236, 1536, 865)

# The line between them, in canvas pixels, top to bottom: everything left of it
# is her (she stands in front), everything right of it is him.
SEAM = [
    (180, 0), (180, 30), (181, 60), (187, 85), (196, 105), (199, 130), (200, 160),
    (207, 195), (216, 230), (218, 265), (218, 310), (212, 330), (206, 350),
    (202, 380), (197, 410), (194, 455), (192, 530), (195, 570), (197, H),
]


def her_mask():
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon([(0, 0)] + SEAM + [(0, H)], fill=255)
    return m


def largest_blob(img):
    """Clear everything but the biggest connected shape (edges of the next pose)."""
    a = img.getchannel('A').load()
    w, h = img.size
    seen = bytearray(w * h)
    best = []
    for sy in range(h):
        for sx in range(w):
            if a[sx, sy] <= 8 or seen[sy * w + sx]:
                continue
            seen[sy * w + sx] = 1
            q, blob = deque([(sx, sy)]), []
            while q:
                x, y = q.popleft()
                blob.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and a[nx, ny] > 8:
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            if len(blob) > len(best):
                best = blob
    keep = Image.new('L', img.size, 0)
    k = keep.load()
    for x, y in best:
        k[x, y] = 255
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    return Image.composite(img, out, keep)


def split(sheet, origin, tag):
    frame = largest_blob(sheet.crop((origin[0], origin[1], origin[0] + W, origin[1] + H)))
    left = her_mask()
    blank = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    her = Image.composite(frame, blank, left)
    him = Image.composite(blank, frame, left)
    her.save(OUT / f'her-{tag}.png', optimize=True)
    him.save(OUT / f'him-{tag}.png', optimize=True)


# the four little doodle hearts on the proposal picture, whose insides are black too
HEARTS = [(88, 232, 148, 290), (582, 226, 652, 292), (598, 382, 648, 432), (1056, 556, 1128, 628)]


def proposal(path):
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    px = im.load()
    dark = lambda x, y: max(px[x, y][:3]) <= 30
    seen = bytearray(w * h)
    q = deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    while q:   # flood the black background in from the edges
        x, y = q.popleft()
        if seen[y * w + x] or not dark(x, y):
            continue
        seen[y * w + x] = 1
        px[x, y] = (0, 0, 0, 0)
        q.extend((nx, ny) for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= nx < w and 0 <= ny < h)
    for x0, y0, x1, y1 in HEARTS:
        for y in range(y0, y1):
            for x in range(x0, x1):
                if dark(x, y):
                    px[x, y] = (0, 0, 0, 0)
    im.crop(im.getbbox()).save(OUT / 'propose.png', optimize=True)


def bouquets(path):
    sheet = Image.open(path).convert('RGBA')
    solid = sheet.getchannel('A').point(lambda v: 255 if v > 40 else 0)
    for i, (x0, x1) in enumerate([(0, 525), (525, 1030), (1030, sheet.width)]):
        box = solid.crop((x0, 0, x1, sheet.height)).getbbox()
        b = sheet.crop((x0, 0, x1, sheet.height)).crop(box)
        b.putalpha(b.getchannel('A').point(lambda v: 0 if v < 12 else v))
        b.save(OUT / f'bouquet{i + 1}.png', optimize=True)


def main():
    sheet = Image.open(sys.argv[1]).convert('RGBA')
    OUT.mkdir(parents=True, exist_ok=True)
    split(sheet, QUIET, 'closed')
    split(sheet, TALK, 'open')
    kiss = largest_blob(sheet.crop(KISS))
    kiss.crop(kiss.getbbox()).save(OUT / 'kiss.png', optimize=True)
    if len(sys.argv) > 3:
        proposal(sys.argv[2])
        bouquets(sys.argv[3])
    print('wrote', OUT)


if __name__ == '__main__':
    main()
