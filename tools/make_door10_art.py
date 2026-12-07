"""Make door 10's sprites (Habbi snake) from her sheets in assets/advent/door10/src.

Sheets 1, 2 and 4 already have see-through backgrounds, so each sprite is only cut out by a box
and its faint compression haze is cleaned (alpha under 40 goes, the rest is made solid).
Sheet 3 is two scenes side by side; it is split in half.
The two score panels have "0000" painted in; that is covered with the panel's own brown
so the game can write the real number on top.

Run from the project root:
    python tools/make_door10_art.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door10/src'
OUT = ROOT / 'assets/advent/door10'

# name: (sheet, (x0, y0, x1, y1))
SPRITES = {
    # 1: Habbi in pieces
    'head-up':     (1, (24, 56, 292, 296)),     # face looking at us
    'head-right':  (1, (308, 56, 576, 296)),
    'head-down':   (1, (616, 52, 868, 328)),    # seen from above, face first
    'head-left':   (1, (908, 56, 1172, 292)),
    'sleep':       (1, (1188, 30, 1520, 316)),
    'body-h':      (1, (24, 412, 260, 548)),
    'body-v':      (1, (296, 352, 432, 608)),
    'corner-a':    (1, (484, 352, 692, 572)),
    'corner-b':    (1, (720, 376, 944, 580)),
    'corner-c':    (1, (976, 372, 1200, 580)),
    'corner-d':    (1, (1224, 352, 1436, 572)),
    'tail-a':      (1, (44, 668, 204, 896)),
    'tail-b':      (1, (236, 720, 444, 888)),
    'tail-c':      (1, (488, 692, 632, 912)),
    'tail-d':      (1, (668, 720, 876, 888)),
    'happy':       (1, (924, 600, 1504, 992)),
    # 2: treats and buttons
    'treat-paw':   (2, (44, 148, 220, 304)),
    'treat-man':   (2, (228, 128, 404, 320)),
    'treat-cane':  (2, (412, 128, 556, 324)),
    'treat-flake': (2, (576, 132, 748, 320)),
    'treat-fish':  (2, (756, 172, 936, 292)),
    'treat-pud':   (2, (948, 136, 1120, 316)),
    'treat-gift':  (2, (1132, 132, 1304, 320)),
    'treat-star':  (2, (1316, 124, 1492, 324)),
    'score':       (2, (216, 464, 600, 644)),
    'best':        (2, (656, 476, 1128, 648)),
    'heart':       (2, (1160, 504, 1300, 628)),
    'btn-start':   (2, (200, 652, 552, 788)),
    'btn-pause':   (2, (580, 652, 932, 788)),
    'btn-restart': (2, (952, 652, 1336, 788)),
    'garland':     (2, (20, 804, 1512, 988)),
    # 4: long Habbi, Parky, the two of us
    'long':        (4, (64, 16, 1476, 240)),
    'sit':         (4, (328, 240, 690, 556)),
    'parky':       (4, (824, 288, 1208, 548)),
    'melka-habbi': (4, (204, 576, 688, 1012)),
    'coby-parky':  (4, (824, 556, 1300, 1012)),
}

# boxes (in the cut sprite) where "0000" sits, covered with the panel's brown
NUMBER_PATCH = {
    'score': (190, 70, 350, 120),
    'best': (212, 66, 432, 138),
}


def clean(sp):
    a = sp.getchannel('A').point(lambda v: 0 if v < 40 else 255)
    sp.putalpha(a)
    return sp


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sheets = {}
    for name, (sheet, box) in SPRITES.items():
        if sheet not in sheets:
            sheets[sheet] = Image.open(SRC / f'{sheet}.webp').convert('RGBA')
        sp = clean(sheets[sheet].crop(box))
        sp = sp.crop(sp.getbbox())
        if name in NUMBER_PATCH:
            x0, y0, x1, y1 = NUMBER_PATCH[name]
            fill = sp.getpixel((x0 - 6, (y0 + y1) // 2))
            ImageDraw.Draw(sp).rectangle((x0, y0, x1, y1), fill=fill)
        sp.save(OUT / f'{name}.png', optimize=True)
        print(f'{name:12} {sp.size}')

    # the middle of each straight body piece, with its round ends cut off, so pieces join up
    h = Image.open(OUT / 'body-h.png'); w0 = (h.width - h.height) // 2
    h.crop((w0, 0, w0 + h.height, h.height)).save(OUT / 'mid-h.png', optimize=True)
    v = Image.open(OUT / 'body-v.png'); h0 = (v.height - v.width) // 2
    v.crop((0, h0, v.width, h0 + v.width)).save(OUT / 'mid-v.png', optimize=True)

    room = Image.open(SRC / '3.webp').convert('RGB')
    w, h = room.size
    room.crop((0, 0, 873, h)).save(OUT / 'room.webp', quality=90)
    room.crop((905, 0, w, h)).save(OUT / 'cuddle.webp', quality=90)
    print('room, cuddle')


if __name__ == '__main__':
    main()
