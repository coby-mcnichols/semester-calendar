"""Make door 24's sprites (Wigilia remix) from her sheets in assets/advent/door24/src.

Most sheets already have see-through backgrounds. Each row band of a sheet is split into sprites
by finding the blobs in it; small blobs (sparkles, sweat drops, music notes) are joined to the
nearest big one. Each sprite is trimmed, its faint haze cleaned, and saved as a webp.

Backgrounds are copied as they are, except the dinner table: its front candle sits where Coby
eats, so the eating scene uses a copy with that candle covered by the table runner.

Run from the project root:
    python tools/make_door24_art.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door24/src'
OUT = ROOT / 'assets/advent/door24'

# sheet: [(y0, y1, [names left to right]), ...]
SHEETS = {
    'coby-spin': [(0, 667, ['coby-hold', 'coby-hold-yay', 'coby-hold-yay2',
                            'coby-whistle', 'coby-whistle2', 'coby-caught'])],
    'mania-spin': [(0, 290, ['mania-fly-left-bad', 'mania-fly-2', 'mania-fly-3', 'mania-fly-4',
                             'mania-fly-5', 'mania-fly-6', 'mania-fly-right']),
                   (290, 667, ['mania-up', 'mania-yay', 'mania-cry'])],
    'melka-peek': [(0, 667, ['melka-peek1', 'melka-peek2', 'melka-peek3',
                             'melka-yay', 'melka-smile', 'melka-angry'])],
    'coby-eat': [(0, 667, ['eat-idle', 'eat-open', 'eat-bite', 'eat-chew', 'eat-chew2',
                           'eat-yuck', 'eat-full', 'eat-happy'])],
    # the plates touch, so these are cut straight down where they touch (CUTS below)
    'dishes': [(92, 290, ['barszcz-1', 'barszcz-2', 'barszcz-3', 'ryba-1', 'ryba-2', 'ryba-3']),
               (290, 497, ['pierogi-1', 'pierogi-2', 'pierogi-3', 'makowiec-1', 'makowiec-2', 'makowiec-3']),
               (497, 707, ['rolada-1', 'rolada-2', 'rolada-3', 'bigos-1', 'bigos-2', 'bigos-3']),
               (707, 941, ['jelly-1', 'jelly-2', 'jelly-3'])],
    'hand-poof-gifts': [(0, 360, ['hand', 'hand-throw', 'poof', 'poof2']),
                        (360, 667, ['gift-1', 'gift-2', 'gift-3', 'gift-4', 'gift-5',
                                    'gift-6', 'gift-7', 'gift-8', 'gift-9'])],
    'gift-cats': [(0, 311, ['wrap-1', 'wrap-2', 'wrap-3', 'wrap-4', 'wrap-5', 'wrap-6']),
                  (311, 667, ['cats-1', 'cats-2', 'cats-3'])],
    'hearts': [(0, 667, ['heart-full', 'heart-half', 'heart-empty'])],
    'wafer-coby': [(0, 667, ['w-coby-idle', 'w-coby-talk', 'w-coby-eat', 'w-coby-yay', 'w-coby-sad'])],
    'wafer-dad': [(0, 667, ['w-dad-idle', 'w-dad-talk', 'w-dad-eat', 'w-dad-yay', 'w-dad-sad'])],
    'wafer-tosia-melka': [(0, 287, ['w-tosia-idle', 'w-tosia-talk', 'w-tosia-eat', 'w-tosia-yay', 'w-tosia-sad']),
                          (287, 667, ['w-melka-idle', 'w-melka-talk', 'w-melka-eat', 'w-melka-yay', 'w-melka-sad'])],
    'wafer-mom-mania-michal-nofork': [
        (0, 292, ['w-mom-idle', 'w-mom-talk', 'w-mom-eat', 'w-mom-yay', 'w-mom-sad']),
        (292, 470, ['w-mania-idle', 'w-mania-talk', 'w-mania-eat', 'w-mania-yay', 'w-mania-sad']),
        (470, 668, ['w-michal-idle', 'w-michal-talk', 'w-michal-eat', 'w-michal-yay', 'w-michal-sad'])],
    # the family cheering at the end: standing, then jumping (motion lines under their feet)
    'family-jump': [(0, 323, ['stand-dad', 'stand-mom', 'stand-mania', 'stand-michal', 'stand-tosia', 'stand-melka']),
                    (323, 667, ['jump-dad', 'jump-mom', 'jump-mania', 'jump-michal', 'jump-tosia', 'jump-melka'])],
    # the old fork sheets: Michał's legs, and Mom for the size difference
    'wafer-michal': [(0, 668, ['old-michal-idle', 'old-michal-talk', 'old-michal-eat',
                               'old-michal-yay', 'old-michal-sad'])],
    'wafer-mom': [(0, 668, ['old-mom-idle', 'old-mom-talk', 'old-mom-eat', 'old-mom-yay', 'old-mom-sad'])],
}
# Sheets whose poses must keep the sheet's full height: Melka's peeks are cut off at different
# heights, and placing them by their bottoms would move her head.
KEEP_HEIGHT = {'melka-peek'}
# (sheet, band top): x where neighbouring sprites touch, measured on the sheet
CUTS = {
    ('coby-eat', 0): [290, 540, 800, 1047, 1295, 1538, 1772],
    ('hand-poof-gifts', 360): [243, 456, 665, 875, 1096, 1315, 1532, 1753],
    ('dishes', 92): [301, 548, 820, 1114, 1374],
    ('dishes', 290): [298, 547, 820, 1115, 1376],
    ('dishes', 497): [293, 547, 830, 1118, 1383],
    ('dishes', 707): [699, 984],
}
BACKGROUNDS = ['bg-living', 'bg-kitchen', 'bg-table-happy', 'bg-table-neutral', 'bg-table-away', 'bg-floor']


def blobs(alpha, big=15000):
    """Boxes of the sprites in one band: big blobs, with small ones joined to the nearest."""
    lab, n = ndimage.label(ndimage.binary_dilation(alpha, iterations=4))
    parts = []
    for sl in ndimage.find_objects(lab):
        y, x = sl
        parts.append([x.start, y.start, x.stop, y.stop])
    area = lambda b: (b[2] - b[0]) * (b[3] - b[1])
    bigs = [b for b in parts if area(b) >= big]
    # big blobs that overlap side to side are one sprite (an arm drawn apart from a body)
    bigs.sort()
    merged = []
    for b in bigs:
        if merged and b[0] < merged[-1][2] - 10:
            m = merged[-1]
            merged[-1] = [min(m[0], b[0]), min(m[1], b[1]), max(m[2], b[2]), max(m[3], b[3])]
        else:
            merged.append(list(b))
    for s in parts:
        if area(s) >= big:
            continue
        cx = (s[0] + s[2]) / 2
        near = min(merged, key=lambda m: 0 if m[0] <= cx <= m[2] else min(abs(cx - m[0]), abs(cx - m[2])))
        near[:] = [min(near[0], s[0]), min(near[1], s[1]), max(near[2], s[2]), max(near[3], s[3])]
    return merged


def clean(im):
    a = np.array(im)
    alpha = a[:, :, 3]
    alpha[alpha < 40] = 0
    alpha[alpha >= 40] = 255
    # specks of compression dirt (a few pixels each) would stretch the box below the feet
    lab, n = ndimage.label(alpha > 0)
    if n > 1:
        sizes = ndimage.sum(alpha > 0, lab, range(1, n + 1))
        alpha[np.isin(lab, 1 + np.nonzero(sizes < 40)[0])] = 0
    a[:, :, 3] = alpha
    return Image.fromarray(a)


def cut():
    sprites = {}
    for sheet, bands in SHEETS.items():
        im = Image.open(SRC / f'{sheet}.webp').convert('RGBA')
        A = np.array(im)[:, :, 3] > 60
        for y0, y1, names in bands:
            band = A[y0:y1]
            if (sheet, y0) in CUTS:
                # Sprites that touch: each blob goes to the slot its middle is in, so a puff or a
                # sparkle that pokes past the line stays with its own sprite. Only blobs that are
                # really two sprites joined (wider than a slot) are cut straight down the line.
                xs = [0] + CUTS[(sheet, y0)] + [band.shape[1]]
                arr = np.array(im)[y0:y1]
                # blobs are found on solid paint only: faint edge haze joins neighbours up.
                # The haze itself goes with the slot its column is in.
                lab, n = ndimage.label(arr[:, :, 3] > 100)
                cols = np.searchsorted(xs, np.arange(lab.shape[1]), side='right') - 1
                owner = np.broadcast_to(cols, lab.shape).copy()
                for li, sl in enumerate(ndimage.find_objects(lab), 1):
                    m = lab[sl] == li
                    x0b, x1b = sl[1].start, sl[1].stop
                    k = int(np.searchsorted(xs, (x0b + x1b) / 2, side='right') - 1)
                    if x1b - x0b > 1.3 * (xs[k + 1] - xs[k]):
                        owner[sl][m] = np.broadcast_to(cols[sl[1]], m.shape)[m]
                    else:
                        owner[sl][m] = k
                for k, name in enumerate(names):
                    a2 = arr.copy()
                    a2[owner != k, 3] = 0
                    spr = clean(Image.fromarray(a2))
                    sprites[name] = spr.crop(spr.getbbox())
                continue
            boxes = blobs(band)
            while len(boxes) < len(names):  # sprites drawn touching: split the widest at its thinnest column
                boxes.sort(key=lambda b: b[2] - b[0])
                x0, by0, x1, by1 = boxes.pop()
                cols = band[by0:by1, x0:x1].sum(0)
                k = len(names) - len(boxes)
                lo, hi = int((x1 - x0) / k * 0.6), int((x1 - x0) / k * 1.4)
                xs = x0 + lo + int(np.argmin(cols[lo:hi]))
                boxes += [[x0, by0, xs, by1], [xs, by0, x1, by1]]
                boxes.sort()
            if len(boxes) != len(names):
                raise SystemExit(f'{sheet} band {y0}-{y1}: found {len(boxes)} sprites, expected {len(names)}: {boxes}')
            # each blob goes to the sprite its middle is in; a blob shared by two sprites is cut by column
            lab, n = ndimage.label(ndimage.binary_dilation(band, iterations=4))
            owner = np.full(band.shape, -1)
            xx = np.arange(band.shape[1])
            for li, sl in enumerate(ndimage.find_objects(lab), 1):
                ys, xsl = sl
                cx = (xsl.start + xsl.stop) / 2
                inside = [k for k, b in enumerate(boxes) if b[0] <= xsl.start and xsl.stop <= b[2]]
                m = lab[sl] == li
                if inside:
                    owner[sl][m] = inside[0]
                else:  # spans boxes: by column
                    cols = np.full(xsl.stop - xsl.start, -1)
                    for k, b in enumerate(boxes):
                        cols[(xx[xsl] >= b[0]) & (xx[xsl] < b[2])] = k
                    if (cols < 0).any():  # a stray bit outside all boxes: the nearest box
                        k = min(range(len(boxes)), key=lambda k: min(abs(cx - boxes[k][0]), abs(cx - boxes[k][2])))
                        cols[cols < 0] = k
                    owner[sl][m] = np.broadcast_to(cols, m.shape)[m]
            arr = np.array(im)[y0:y1]
            for k, (name, (x0, by0, x1, by1)) in enumerate(zip(names, boxes)):
                a = arr.copy()
                a[owner != k, 3] = 0
                spr = clean(Image.fromarray(a))
                bb = spr.getbbox()
                if sheet in KEEP_HEIGHT:  # trim the sides only, so the poses stay lined up top to bottom
                    bb = (bb[0], 0, bb[2], spr.height)
                sprites[name] = spr.crop(bb)
    return sprites


def head_top(im):
    """First row with paint in the left 60% (the head; sparkles and lines sit top right)."""
    a = np.array(im)[:, : int(im.width * 0.6), 3] > 0
    return int(np.argmax(a.any(1)))


def fix(s):
    s['w-dad-eat'] = dad_with_wafer(s['w-dad-eat'])

    # Mania's first spin frame faces the wrong way: use the last one flipped
    s['mania-fly-left'] = ImageOps.mirror(s['mania-fly-right'])
    del s['mania-fly-left-bad']

    # Michał's fork-free row is cut off at the hips: give each pose the legs from the old sheet.
    # The new row is drawn smaller; the scale comes from Mom, who is on both sheets.
    f = s['w-mom-idle'].height / s.pop('old-mom-idle').height
    for k in [k for k in s if k.startswith('old-mom-')]:
        del s[k]
    for pose in ['idle', 'talk', 'eat', 'yay', 'sad']:
        top, old = s[f'w-michal-{pose}'], s.pop(f'old-michal-{pose}')
        old = old.resize((round(old.width * f), round(old.height * f)), Image.LANCZOS)
        dy = head_top(top) - head_top(old)
        # The new picture stops at his hands. Swap to the old one at the sweater's hem, above the
        # hands, so the hands and legs both come from the old pose. Line up the backs there.
        seam = top.height - 45
        lt = int(np.argmax(np.array(top)[seam - 4, :, 3] > 0))
        lo = int(np.argmax(np.array(old)[seam - 4 - dy, :, 3] > 0))
        dx = lt - lo
        W = max(top.width, old.width + dx) - min(0, dx)
        H = max(top.height, old.height + dy) - min(0, dy)
        ox, oy = -min(0, dx), -min(0, dy)
        canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        legs = np.array(old)
        legs[: seam - dy, :, 3] = 0
        upper = np.array(top)
        upper[seam:, :, 3] = 0
        canvas.alpha_composite(Image.fromarray(upper), (ox, oy))
        canvas.alpha_composite(Image.fromarray(legs), (ox + dx, oy + dy))
        s[f'w-michal-{pose}'] = canvas.crop(canvas.getbbox())
    return s


# The middle table candle, as its own sprite: Coby eats at the far end, and this candle is nearer
# to us than his plate, so it is drawn again on top of the plate. Box in her table picture (pixels).
CANDLE_BOX = (735, 447, 935, 592)


def middle_candle():
    """Cut the middle candle and its wreath out of the table: every pixel in the box that is not
    the plain runner, joined to the candle, with its holes filled (the cream candle body)."""
    im = Image.open(SRC / 'bg-table-neutral.webp').convert('RGB')
    x0, y0, x1, y1 = CANDLE_BOX
    a = np.array(im.crop(CANDLE_BOX)).astype(int)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    runner = (r > 235) & (g > 190) & (g < 232) & (b > 140) & (b < 192)   # the pale peach cloth
    stripe = (r > 160) & (g < 80) & (b < 80)
    lab, n = ndimage.label(~runner & ~stripe)
    h, w = r.shape
    seed = lab[int(h * 0.55), w // 2]
    mask = lab == seed
    # the berries are red like the stripes: take red bits that touch the wreath
    mask |= stripe & ndimage.binary_dilation(mask, iterations=3)
    mask = ndimage.binary_fill_holes(ndimage.binary_closing(mask, iterations=2))
    # above the flame tip is the far candle's wreath, below the wreath is the front flame: drop both
    yy, xx = np.mgrid[:h, :w]
    mid = np.abs(xx - w / 2 + 2) < 9
    mask &= ~((yy < 43) & ~mid)
    mask &= ~((yy < 11) & mid)
    mask &= ~((yy > 122) & mid)
    lab2, n2 = ndimage.label(mask)
    mask = lab2 == lab2[int(h * 0.55), w // 2]
    out = np.dstack([a.astype(np.uint8), (mask * 255).astype(np.uint8)])
    return Image.fromarray(out, 'RGBA')


INK = (24, 16, 14, 255)
WAFER = (250, 243, 222, 255)
EMBOSS = (222, 208, 172, 255)
YELLOW = (250, 208, 40, 255)


def wafer(w=300, h=200, line=12):
    """The Christmas wafer: a thin cream rectangle with a pressed border and a star."""
    from PIL import ImageDraw
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((line // 2, line // 2, w - line // 2, h - line // 2), radius=18, fill=WAFER,
                        outline=INK, width=line)
    m = line + 16
    d.rounded_rectangle((m, m, w - m, h - m), radius=10, outline=EMBOSS, width=5)
    cx, cy, r = w / 2, h / 2, min(w, h) * 0.24
    import math
    pts = []
    for k in range(10):
        rr = r if k % 2 == 0 else r * 0.45
        a = -math.pi / 2 + k * math.pi / 5
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, outline=EMBOSS, width=5)
    return im


def wafer_snap(w=300, h=200, line=12):
    """The wafer broken in two along a zigzag, the halves pulled apart, with yellow snap marks."""
    from PIL import ImageDraw
    whole = wafer(w, h, line)
    # zigzag down the middle
    zz = [(w / 2 + (14 if k % 2 else -14), k * h / 6) for k in range(7)]
    left_poly = [(0, 0)] + zz + [(0, h)]
    right_poly = [(w, 0)] + zz + [(w, h)]
    gap, lift = 36, 10
    out = Image.new('RGBA', (w + gap + 140, h + 60), (0, 0, 0, 0))
    for poly, dx, dy in [(left_poly, 70, 30 + lift), (right_poly, 70 + gap, 30 - lift)]:
        mask = Image.new('L', (w, h), 0)
        ImageDraw.Draw(mask).polygon(poly, fill=255)
        half = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        half.paste(whole, (0, 0), mask)
        ImageDraw.Draw(half).line(zz, fill=INK, width=line)
        half.putalpha(Image.fromarray(np.minimum(np.array(half)[:, :, 3], np.array(mask))))
        out.alpha_composite(half, (dx, dy))
    # snap marks: three short yellow wedges on each side above the break, outlined like hers
    import math
    d = ImageDraw.Draw(out)
    cx, cy = 70 + w / 2 + gap / 2, 26
    for side in (-1, 1):
        for ang in (35, 60, 85):  # degrees from straight up, outwards
            a = math.radians(ang) * side
            ux, uy = math.sin(a), -math.cos(a)
            px, py = -uy, ux
            r0, r1, w0, w1 = 22, 62, 5, 11
            poly = [(cx + ux * r0 + px * w0, cy + 60 + uy * r0 + py * w0),
                    (cx + ux * r1 + px * w1, cy + 60 + uy * r1 + py * w1),
                    (cx + ux * r1 - px * w1, cy + 60 + uy * r1 - py * w1),
                    (cx + ux * r0 - px * w0, cy + 60 + uy * r0 - py * w0)]
            d.polygon(poly, fill=YELLOW, outline=INK, width=5)
    return out.crop(out.getbbox())


def dad_with_wafer(dad_eat):
    """Dad's eating pose was drawn with a fork above his hand (about x 180-222, y 188-228):
    cover it with a piece of wafer held in that hand."""
    piece = wafer(70, 50, line=6)
    W = max(dad_eat.width, 236)
    out = Image.new('RGBA', (W, dad_eat.height), (0, 0, 0, 0))
    out.alpha_composite(dad_eat)
    out.alpha_composite(piece, (166, 182))
    return out


def long_arm(hand, extra=1100):
    """Coby's arm for the presents: her hand sprite turned level, with the sleeve made longer
    (one column of it repeated), so the arm can reach in from beyond the bottom-right corner."""
    level = hand.rotate(10.5, resample=Image.BICUBIC, expand=True)   # her sleeve slopes ~10 degrees
    level = level.crop(level.getbbox())
    a = np.array(level)
    xc = int(level.width * 0.22)            # a column in the thick part of the sleeve
    out = np.zeros((a.shape[0], a.shape[1] + extra, 4), np.uint8)
    out[:, :xc] = a[:, :xc]
    out[:, xc:xc + extra] = a[:, xc:xc + 1]
    out[:, xc + extra:] = a[:, xc:]
    return Image.fromarray(out)


def plain_floor():
    """The sorting floor without the name plates, for unwrapping: two clean plank rows, repeated."""
    im = Image.open(SRC / 'bg-floor.webp').convert('RGB')
    # three plank rows clear of every name plate, stacked in turn so the joins don't line up
    rows = [im.crop((0, y0, im.width, y1)) for y0, y1 in [(222, 320), (520, 620), (620, 720)]]
    out = Image.new('RGB', im.size)
    y, k = 0, 0
    while y < im.height:
        out.paste(rows[k % 3], (0, y))
        y += rows[k % 3].height
        k += 1
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    s = fix(cut())
    for name, im in s.items():
        im.save(OUT / f'{name}.webp', quality=90, method=4)
    for name in BACKGROUNDS:
        Image.open(SRC / f'{name}.webp').convert('RGB').save(OUT / f'{name}.webp', quality=88, method=4)
    middle_candle().save(OUT / 'table-candle.webp', quality=92)
    plain_floor().save(OUT / 'bg-floor-plain.webp', quality=88, method=4)
    wafer().save(OUT / 'wafer.webp', quality=92)
    wafer_snap().save(OUT / 'wafer-snap.webp', quality=92)
    print(len(s), 'sprites,', len(BACKGROUNDS) + 1, 'backgrounds, wafer')


if __name__ == '__main__':
    main()
