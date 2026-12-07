"""Make door 20's sprites from her sheets in assets/advent/door20/src (all on black).

Each sprite is cut from its sheet by a box, the black around it is made see-through
(only the black that touches the edge of the box, so dark bits inside stay), and a thin
dark rim is put back around it so it keeps its outline when it stands in front of something.

Run from the project root:
    python tools/make_door20_art.py
"""
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door20/src'
OUT = ROOT / 'assets/advent/door20'

# name: (sheet, (x0, y0, x1, y1))
SPRITES = {
    # 1: the title screen
    'title':        (1, (18, 0, 1472, 142)),
    'divider':      (1, (30, 144, 1452, 258)),
    # 2: the two of us, the cat, food, the horse
    'melka':        (2, (98, 26, 290, 398)),
    'melka-angry':  (2, (374, 30, 594, 398)),
    'melka-scared': (2, (650, 30, 902, 398)),
    'melka-cocoa':  (2, (962, 30, 1158, 398)),
    'coby':         (2, (1246, 26, 1442, 398)),
    'coby-sad':     (2, (1538, 50, 1686, 398)),
    'cat':          (2, (46, 534, 226, 750)),
    'coby-pet':     (2, (282, 482, 618, 746)),
    'melka-pet':    (2, (642, 506, 938, 750)),
    'pretzel':      (2, (978, 558, 1170, 726)),
    'beer':         (2, (1234, 530, 1406, 722)),
    'horse':        (2, (1446, 430, 1834, 758)),
    # 3: Hans's stall, us together, the ornament, the tree, money
    'stall-hans':   (3, (30, 2, 510, 434)),
    'walk':         (3, (558, 62, 898, 430)),
    'hug':          (3, (966, 34, 1210, 426)),
    'ornament':     (3, (1286, 122, 1482, 382)),
    'tree':         (3, (1522, 10, 1826, 442)),
    'coin':         (3, (382, 542, 590, 742)),
    'ornament-broken': (3, (662, 522, 978, 770)),
    'wallet':       (3, (1114, 498, 1402, 746)),
    # 4: Hans at his till
    'hans':         (4, (56, 308, 388, 888)),
    # 5: the other stalls, a snowball, snowmen
    'snowball':     (5, (126, 226, 254, 350)),
    'stall-ginger': (5, (342, 10, 766, 422)),
    'stall-drinks': (5, (838, 46, 1254, 422)),
    'stall-toys':   (5, (1322, 2, 1766, 422)),
    'snowman-hat':  (5, (314, 442, 650, 818)),
    'snowman-scarf': (5, (774, 470, 1082, 810)),
    'snowman-beanie': (5, (1230, 482, 1534, 818)),
    # 6: the band
    'band-trumpet': (6, (178, 22, 430, 414)),
    'band-violin':  (6, (420, 14, 698, 414)),
    'band-tuba':    (6, (700, 14, 930, 414)),
    'band-beer':    (6, (958, 30, 1210, 414)),
    'band-accordion': (6, (1226, 22, 1486, 414)),
    'band-drum':    (6, (1514, 22, 1726, 414)),
    'dance-1':      (6, (522, 430, 714, 814)),
    'dance-2':      (6, (778, 438, 1034, 814)),
    'dance-3':      (6, (1042, 438, 1294, 814)),
    # 7: the mistletoe kiss, four frames
    'kiss-1':       (7, (34, 0, 338, 542)),
    'kiss-2':       (7, (378, 0, 674, 542)),
    'kiss-3':       (7, (726, 0, 994, 542)),
    'kiss-4':       (7, (1074, 0, 1334, 542)),
    # 8: snow and reindeer
    'drift-1':      (8, (14, 34, 642, 202)),
    'drift-2':      (8, (642, 46, 1338, 198)),
    'drift-3':      (8, (1338, 38, 1982, 194)),
    'reindeer':     (8, (326, 214, 670, 626)),
    'reindeer-walk': (8, (766, 214, 1146, 626)),
    'reindeer-rest': (8, (1246, 294, 1606, 626)),
}

DARK = 26          # the sheets' black is 0..~20; outlines are darker browns but sit inside the sprite
RIM = 2            # px of dark rim put back round the cut-out
RIM_COLOUR = (22, 10, 4)


def cut(im):
    """Make the black touching the edge see-through; returns RGBA."""
    im = im.convert('RGB')
    w, h = im.size
    px = im.load()
    bg = set()
    q = deque()
    for x in range(w):
        q.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        q.extend([(0, y), (w - 1, y)])
    q = deque(p for p in q if max(px[p]) < DARK)
    bg.update(q)
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in bg and max(px[nx, ny]) < DARK:
                bg.add((nx, ny))
                q.append((nx, ny))
    alpha = Image.new('L', (w, h), 255)
    a = alpha.load()
    for p in bg:
        a[p] = 0
    # a thin dark rim round what's left
    rim = alpha.filter(ImageFilter.MaxFilter(RIM * 2 + 1))
    out = Image.new('RGBA', (w, h), RIM_COLOUR + (0,))
    out.putalpha(rim)
    body = im.convert('RGBA')
    body.putalpha(alpha)
    out.alpha_composite(body)
    return out


def main():
    sheets = {}
    for name, (sheet, box) in SPRITES.items():
        if sheet not in sheets:
            sheets[sheet] = Image.open(SRC / f'{sheet}.webp')
        sp = cut(sheets[sheet].crop(box))
        bb = sp.getbbox()
        if name.startswith('kiss-') or name.startswith('dance-'):
            # frames of one movement keep their full height so their feet line up
            bb = (bb[0], 0, bb[2], sp.height)
        sp = sp.crop(bb)
        sp.save(OUT / f'{name}.png', optimize=True)
        print(f'{name:16} {sp.size}')


if __name__ == '__main__':
    main()
