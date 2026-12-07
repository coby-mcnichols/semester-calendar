"""Cut door 8's checkpoint game pictures out of her sheets in assets/advent/door8-checkpoint/src.

Her sheets already have see-through backgrounds, so each picture is just cut from its box
(any slivers of the neighbouring picture dropped). Nothing is redrawn.

    2.webp   desk (cropped to the desk area)        3.webp  booth window       4.webp  checkpoint outside
    5.webp   the big booth, for the ending
    6.webp   everyone's faces, four each (waiting, talking, questioned, holding papers)
    7.webp   stamps, stamp marks, bell, rulebook, present, open present, coal, walking shadows
    8.webp   speech bubble, Inspect button, the plaque for the money
    9.webp   the four pictures of the two of them for the ending
    10.webp  closed passports (green, blue, red)
    11-13    the open passports
    14.webp  Josef's vendor permit, the rulebook, the right/wrong cards

Four papers have no picture of their own yet, so they are pieced together from Josef's permit,
with the photo swapped for the one in that person's passport and the writing retyped:
Elisabeth's and Hans's vendor permits, Emil's elf ID and Karl's police ID.

Run from the project root:
    python tools/make_door8_checkpoint_art.py
"""
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door8-checkpoint/src'
OUT = ROOT / 'assets/advent/door8-checkpoint'
FONTS = Path('C:/Windows/Fonts')


def sheet(n):
    im = Image.open(SRC / f'{n}.webp').convert('RGBA')
    # the see-through parts carry a little noise; make them properly clear
    a = im.getchannel('A').point(lambda v: 0 if v < 28 else (255 if v > 228 else v))
    im.putalpha(a)
    return im


def pieces(im, thresh=40):
    """Connected blobs of a picture: list of (count, set of pixels)."""
    a = im.getchannel('A').load()
    w, h = im.size
    seen = bytearray(w * h)
    out = []
    for y in range(h):
        for x in range(w):
            if a[x, y] > thresh and not seen[y * w + x]:
                q = deque([(x, y)])
                seen[y * w + x] = 1
                blob = []
                while q:
                    cx, cy = q.popleft()
                    blob.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and a[nx, ny] > thresh:
                            seen[ny * w + nx] = 1
                            q.append((nx, ny))
                out.append(blob)
    return out


def cut(im, box, keep=0.08, tight=True):
    """The picture in box, without slivers of its neighbours (blobs much smaller than the main one)."""
    c = im.crop(box)
    blobs = pieces(c)
    if not blobs:
        return c
    big = max(len(b) for b in blobs)
    m = Image.new('L', c.size, 0)
    mp = m.load()
    for b in blobs:
        if len(b) >= big * keep:
            for x, y in b:
                mp[x, y] = 255
    # keep the soft edge pixels next to what we keep
    from PIL import ImageFilter
    m = m.filter(ImageFilter.MaxFilter(3))
    a = Image.composite(c.getchannel('A'), Image.new('L', c.size, 0), m)
    c.putalpha(a)
    if tight:
        bb = a.getbbox()
        if bb:
            c = c.crop(bb)
    return c


def save(im, name):
    im.save(OUT / name, optimize=True)


def split_cols(im, band, start, end, n):
    """Find n-1 split columns between start and end in the row band: the emptiest column near each even split."""
    a = im.getchannel('A').load()
    y0, y1 = band
    cuts = [start]
    step = (end - start) / n
    for i in range(1, n):
        guess = int(start + step * i)
        best = min(range(guess - 22, guess + 23), key=lambda x: sum(1 for y in range(y0, y1) if a[x, y] > 40))
        cuts.append(best)
    cuts.append(end)
    return cuts


def faces():
    im = sheet(6)
    # (panel x range, rows top to bottom with names)
    panels = [((4, 676), ['santa', 'elf', 'granny', 'hans']),
              ((700, 1392), ['krampus', 'snowman', 'josef', 'greta']),
              ((1408, 2000), ['melka', 'coby', 'karl', 'lukas'])]
    rows = [(0, 181), (181, 356), (356, 509), (509, 667)]
    for (x0, x1), names in panels:
        for (y0, y1), name in zip(rows, names):
            cols = split_cols(im, (y0 + 20, y1 - 4), x0, x1, 4)
            frames = [cut(im, (cols[i], y0, cols[i + 1], y1), keep=0.25, tight=False) for i in range(4)]
            # same size for all four, lined up on the bottom middle, so poses swap without jumping
            bbs = [f.getchannel('A').getbbox() for f in frames]
            w = max(b[2] - b[0] for b in bbs)
            h = max(b[3] for b in bbs) - min(b[1] for b in bbs)
            top = min(b[1] for b in bbs)
            for i, (f, b) in enumerate(zip(frames, bbs)):
                c = Image.new('RGBA', (w, h), (0, 0, 0, 0))
                body = f.crop((b[0], top, b[2], top + h))
                # line up on the middle of the face/body (the main blob), not the hand holding papers
                cx = (b[0] + b[2]) // 2 if i < 3 else None
                c.alpha_composite(body, ((w - body.width) // 2, 0))
                frames[i] = c
            # the fourth pose has a hand sticking out; line its body up with the first pose instead
            for i, f in enumerate(frames):
                save(f, f'face-{name}-{i}.png')
            print(name, frames[0].size)


def things():
    im7 = sheet(7)
    boxes = {
        'stamp-green': (36, 28, 222, 200), 'stamp-red': (224, 28, 404, 200),
        'mark-approved': (408, 104, 610, 194), 'mark-denied': (614, 100, 822, 194),
        'bell': (30, 225, 178, 360), 'rulebook-shut': (112, 530, 336, 692),
        'gift': (868, 84, 1060, 284), 'gift-open': (1224, 84, 1396, 284), 'coal': (1280, 340, 1416, 486),
    }
    for k, b in boxes.items():
        save(cut(im7, b), k + '.png')
    # walking shadows: 3 standing, 3 walking left, 3 walking right (same size each set)
    sets = {'stand': [(150, 690, 272, 880), (304, 690, 418, 880), (444, 690, 572, 880)],
            'left': [(740, 680, 870, 880), (884, 680, 992, 880), (1000, 680, 1132, 880)],
            'right': [(1240, 680, 1370, 880), (1380, 680, 1490, 880), (1496, 680, 1630, 880)]}
    for k, bs in sets.items():
        fr = [cut(im7, b, tight=False) for b in bs]
        bbs = [f.getchannel('A').getbbox() for f in fr]
        w = max(b[2] - b[0] for b in bbs)
        top = min(b[1] for b in bbs)
        bot = max(b[3] for b in bbs)
        for i, (f, b) in enumerate(zip(fr, bbs)):
            c = Image.new('RGBA', (w, bot - top), (0, 0, 0, 0))
            body = f.crop((b[0], top, b[2], bot))
            c.alpha_composite(body, ((w - body.width) // 2, 0))
            save(c, f'walk-{k}-{i}.png')

    im8 = sheet(8)
    for k, b in {'bubble': (28, 16, 960, 225), 'btn-inspect': (510, 228, 962, 354),
                 'plaque': (1240, 480, 1768, 648)}.items():
        save(cut(im8, b), k + '.png')

    im5 = sheet(5)
    save(cut(im5, (8, 8, 464, 412)), 'booth.png')

    im9 = sheet(9)
    for k, b in {'hug': (300, 0, 1000, 322), 'kiss': (1000, 0, 1700, 322),
                 'money': (300, 322, 1000, 667), 'cocoa': (1000, 322, 1700, 667)}.items():
        save(cut(im9, b, keep=0.02), 'us-' + k + '.png')

    im10 = sheet(10)
    for k, b in {'green': (316, 84, 708, 572), 'blue': (804, 84, 1196, 572), 'red': (1292, 84, 1684, 572)}.items():
        save(cut(im10, b), 'shut-' + k + '.png')

    im14 = sheet(14)
    save(cut(im14, (0, 6, 712, 520), keep=0.3), 'permit-josef.png')
    save(cut(im14, (712, 6, 1536, 572), keep=0.3), 'rulebook.png')
    save(cut(im14, (806, 716, 1156, 938), keep=0.3), 'result-right.png')
    save(cut(im14, (1156, 716, 1510, 938), keep=0.3), 'result-wrong.png')

    # backgrounds: the outside and the booth window as they are, the desk cropped to its wood
    Image.open(SRC / '4.webp').convert('RGB').save(OUT / 'outside.webp', quality=92)
    Image.open(SRC / '3.webp').convert('RGB').save(OUT / 'window.webp', quality=92)
    Image.open(SRC / '2.webp').convert('RGB').crop(DESK_CROP).save(OUT / 'desk.webp', quality=92)


# the desk picture is cropped to the stage's desk shape (960 x 900)
DESK_CROP = (130, 0, 130 + 1003, 941)

# where things sit in a passport strip, from its top-left (see PASSPORT_FIELDS in the game)
PASSPORTS = {
    11: [('santa', (16, 4, 984, 326)), ('elf', (1016, 4, 1984, 326)),
         ('granny', (16, 334, 984, 656)), ('hans', (1016, 334, 1984, 656))],
    12: [('snowman', (16, 0, 984, 326)), ('krampus', (1016, 0, 1984, 326)),
         ('josef', (16, 330, 984, 658)), ('greta', (1016, 330, 1984, 658))],
    13: [('karl', (512, 0, 1480, 326)), ('lukas', (512, 330, 1480, 658))],
}
PASS_PHOTO = (270, 48, 456, 266)   # inside the photo frame, in a strip cut to 968 x 322 from its box


def passports():
    strips = {}
    for n, items in PASSPORTS.items():
        im = sheet(n)
        for name, box in items:
            c = cut(im, box, keep=0.3)
            save(c, f'open-{name}.png')
            strips[name] = c
            print('passport', name, c.size)
    return strips


# Josef's permit, in its own cut-out's pixels (cut from sheet 14 at (0, 6, ...); offsets measured after the cut)
def permits(strips):
    base = Image.open(OUT / 'permit-josef.png').convert('RGBA')
    ox, oy = PERMIT_OFF
    bold = ImageFont.truetype(str(FONTS / 'BOOKOSB.TTF'), 27)
    reg = ImageFont.truetype(str(FONTS / 'BOOKOS.TTF'), 24)
    head = ImageFont.truetype(str(FONTS / 'BOOKOSB.TTF'), 44)
    sub = ImageFont.truetype(str(FONTS / 'BOOKOS.TTF'), 24)
    ink = (34, 28, 26, 255)
    px = base.load()
    cream = px[300 - ox, 228 - oy]
    blue = px[150 - ox, 120 - oy]

    def make(file, who, values, header=None, idlabel=None, recolor=None):
        im = base.copy()
        d = ImageDraw.Draw(im)
        # photo: the one from their passport, fitted into the permit's frame
        pp = strips[who].crop(PASS_PHOTO)
        x0, y0, x1, y1 = PERMIT_PHOTO
        im.paste(pp.resize((x1 - x0, y1 - y0), Image.NEAREST), (x0 - ox, y0 - oy))
        # values, retyped on each line
        for (yv, text) in zip(PERMIT_ROWS, values):
            vx = PERMIT_VALUE_X if text is not values[4] else PERMIT_NO_X
            d.rectangle((vx - ox - 4, yv - oy - 3, 560 - ox, yv - oy + 28), fill=cream)
            d.text((vx - ox, yv - oy - 1), text, font=bold, fill=ink)
        if idlabel:
            d.rectangle((262 - ox, PERMIT_ROWS[4] - oy - 3, 560 - ox, PERMIT_ROWS[4] - oy + 28), fill=cream)
            d.text((265 - ox, PERMIT_ROWS[4] - oy + 1), idlabel, font=reg, fill=ink)
            w = d.textlength(idlabel, font=reg)
            d.text((265 - ox + w + 14, PERMIT_ROWS[4] - oy - 1), values[4], font=bold, fill=ink)
        if header:
            title, subtitle = header
            d.rectangle((196 - ox, 62 - oy, 542 - ox, 109 - oy), fill=blue)
            d.rectangle((186 - ox, 110 - oy, 566 - ox, 147 - oy), fill=blue)
            cx = 368 - ox
            size = 44
            while ImageFont.truetype(str(FONTS / 'BOOKOSB.TTF'), size).getlength(title) > 330:
                size -= 1
            d.text((cx, 87 - oy), title, font=ImageFont.truetype(str(FONTS / 'BOOKOSB.TTF'), size), fill=cream, anchor='mm')
            d.text((cx, 131 - oy), subtitle, font=sub, fill=cream, anchor='mm')
        if recolor:
            # the blue frame turned another colour (only bluish pixels change)
            r = im.load()
            for y in range(im.height):
                for x in range(im.width):
                    p = r[x, y]
                    if p[3] and p[2] > p[0] + 14 and p[2] > p[1]:
                        lum = (p[0] + p[1] + p[2]) / 3 / 110
                        r[x, y] = tuple(min(255, int(c * lum)) for c in recolor) + (p[3],)
        if header:
            # their papers don't carry the market stall stamp: the passport's snowflake postmark instead
            d.ellipse(STALL_STAMP_OFF(ox, oy), fill=cream)
            mark = strips[who].crop(PASS_MARK)
            mark = mark.resize((mark.width * 3 // 2, mark.height * 3 // 2), Image.NEAREST)
            sx0, sy0, sx1, sy1 = STALL_STAMP_OFF(ox, oy)
            im.alpha_composite(mark, ((sx0 + sx1 - mark.width) // 2, (sy0 + sy1 - mark.height) // 2))
        save(im, file)

    make('permit-granny.png', 'granny', ['Elisabeth Krämer', 'F', 'Baker', '06 Dec 2026', 'VM-2217'])
    make('permit-hans.png', 'hans', ['Honest Müller', 'M', 'Beer Vendor', '06 Dec 2026', 'VM-5190'])
    make('id-elf.png', 'elf', ['Emil Tannwald', 'M', 'Elf Assistant', '24 Dec 2028', 'EW-0712'],
         header=('Elf Identification', 'North Pole Workshop'), idlabel='ID No.:', recolor=(58, 92, 56))
    make('id-karl.png', 'karl', ['Karl Webber', 'M', 'Police Officer', '31 Dec 2028', 'PO-3381'],
         header=('Police Identification', 'Market Constabulary'), idlabel='Badge No.:')


PERMIT_OFF = (0, 6)        # where permit-josef.png's corner is on sheet 14 (set after cutting)
PERMIT_PHOTO = (47, 178, 244, 406)
PERMIT_ROWS = [184, 226, 268, 309, 352]
PERMIT_VALUE_X = 360
PERMIT_NO_X = 400
PASS_MARK = (622, 210, 700, 290)   # the round snowflake postmark in a passport strip


def STALL_STAMP_OFF(ox, oy):
    return (517 - ox, 347 - oy, 680 - ox, 503 - oy)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    faces()
    things()
    # where the permit landed after trimming
    im14 = sheet(14).crop((0, 6, 712, 520))
    bb = im14.getchannel('A').getbbox()
    PERMIT_OFF = (bb[0], 6 + bb[1])
    strips = passports()
    permits(strips)
    print('done')
