"""Make door 21's sprites (the Pokémon battle) from her sheets in assets/advent/door21/src.

Sheets 1-4 are her battle UI: name tags and health bars (1), text boxes and cursors (2),
the battle background and platforms (3), and the pop-up banners and buttons (4).
They already have see-through backgrounds, so each sprite is cut out by a box and its faint
compression haze is cleaned (alpha under 40 goes, the rest is made solid).

The two name tags have a health bar painted in; that is covered with the tag's own cream
so the game can lay its real health bar on top.

Sheet 9 is the two of us as small walking sprites (front, back, side), sheets 10 and 11 are the
trainer poses (flipped so each faces the other side of the field), and 12 is the forest map the walk
happens on. The creatures are cut by tools/make_door21_creatures.py.

Run from the project root:
    python tools/make_door21_art.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door21/src'
OUT = ROOT / 'assets/advent/door21'

# name: (sheet, (x0, y0, x1, y1))
SPRITES = {
    # 1: name tags, health bars, type pills
    'tag-foe':     (1, (67, 41, 762, 288)),
    'tag-mine':    (1, (754, 41, 1499, 351)),
    'bar-empty':   (1, (26, 391, 326, 460)),
    'bar-green':   (1, (1226, 391, 1514, 460)),
    'bar-yellow':  (1, (1226, 477, 1514, 546)),
    'bar-red':     (1, (1226, 563, 1514, 632)),
    'heart':       (1, (43, 865, 156, 967)),
    'heart-broken': (1, (170, 865, 288, 974)),
    'pill-purple': (1, (563, 877, 741, 961)),
    'pill-blue':   (1, (755, 877, 934, 961)),
    'pill-yellow': (1, (945, 876, 1124, 961)),
    'pill-orange': (1, (1132, 876, 1304, 961)),
    'pill-sky':    (1, (1311, 877, 1494, 961)),
    # 2: text boxes and cursors
    'box-text':    (2, (34, 82, 1186, 372)),
    'box-menu':    (2, (1213, 82, 1740, 372)),
    'cursor':      (2, (106, 718, 188, 832)),
    'pick-red':    (2, (311, 724, 729, 835)),
    'pick-grey':   (2, (794, 724, 1214, 837)),
    'more':        (2, (1311, 732, 1424, 815)),
    'back':        (2, (1518, 710, 1667, 844)),
    # 3: platforms (the background itself is saved as a webp below)
    'ground-foe':  (3, (1160, 159, 1738, 335)),
    'ground-mine': (3, (1125, 382, 1767, 585)),
    'shadow':      (3, (1298, 656, 1600, 721)),
    # 4: pop-ups, banners, buttons
    'pop-crit':    (4, (24, 7, 400, 211)),
    'pop-super':   (4, (430, 48, 782, 211)),
    'pop-weak':    (4, (797, 48, 1162, 209)),
    'pop-miss':    (4, (1172, 54, 1513, 208)),
    'icon-dizzy':  (4, (1247, 398, 1363, 515)),
    'victory':     (4, (88, 544, 716, 697)),
    'defeat':      (4, (818, 544, 1451, 697)),
    'btn-continue': (4, (97, 886, 526, 1012)),
    'btn-retry':   (4, (568, 886, 966, 1012)),
    'btn-menu':    (4, (1012, 886, 1451, 1012)),
    # 9: the small walking sprites; the side views face right
    'melka-front': (9, (214, 76, 489, 456)),
    'melka-back':  (9, (636, 75, 900, 457)),
    'melka-side':  (9, (1050, 76, 1308, 474)),
    'coby-front':  (9, (237, 570, 470, 971)),
    'coby-back':   (9, (662, 570, 876, 969)),
    'coby-side':   (9, (1078, 570, 1309, 967)),
    # 10, 11: the trainers
    'melka-trainer': (10, (340, 11, 930, 1326)),
    'coby-trainer':  (11, (147, 9, 946, 1514)),
}
# flipped left to right: Melka walks in from the right, and the trainers face each other
FLIP = {'melka-trainer', 'coby-trainer'}


# boxes (in the cut sprite) where a health bar is painted, covered with the tag's cream
BAR_PATCH = {
    'tag-foe': (106, 122, 604, 188),
    'tag-mine': (184, 122, 694, 188),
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
        if name in FLIP:
            sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
        if name in BAR_PATCH:
            x0, y0, x1, y1 = BAR_PATCH[name]
            fill = sp.getpixel((x0 - 4, y0 - 20))
            ImageDraw.Draw(sp).rectangle((x0, y0, x1, y1), fill=fill)
        sp.save(OUT / f'{name}.png', optimize=True)
        print(f'{name:13} {sp.size}')

    # the health bars are layered (full colour, then the empty bar over its drained part),
    # so all four are made exactly the same size
    size = Image.open(OUT / 'bar-empty.png').size
    for c in ('green', 'yellow', 'red'):
        p = OUT / f'bar-{c}.png'
        Image.open(p).resize(size, Image.NEAREST).save(p, optimize=True)

    bg = clean(Image.open(SRC / '3.webp').convert('RGBA').crop((14, 143, 1112, 748)))
    bg.crop(bg.getbbox()).convert('RGB').save(OUT / 'field.webp', quality=92)
    print('field')
    Image.open(SRC / '12.webp').convert('RGB').save(OUT / 'forest.webp', quality=92)
    print('forest')


if __name__ == '__main__':
    main()
