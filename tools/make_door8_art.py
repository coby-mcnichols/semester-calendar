"""Make door 8's pictures from the ones in assets/advent/door8/src.

Cut off white backgrounds:
    walk.png       the girl walking (20.webp), feathers taken away
    fly.png        the girl flying left (8.png)
Cropped from the sheet (19.webp, already see-through):
    door.png, door-open.png, car.png, trumpet.png
    car-0.png ... car-9.png   the car split into ten build pieces
Traced around her by hand (the backgrounds behind these are too busy to cut by colour):
    umbrella.png   crying under the umbrella (10.webp)
    look.png       looking round (11.png), cut off where the stone in front starts
    bang.png       banging with both fists (12.png)
    sob.png        sobbing (18.png)
    couple.png     the two of them hugging (23.webp)
Recoloured:
    memory.png     the torn hug picture (1.png): soft ash-blonde hair, his skin lighter, no body hair
Used whole:
    room.webp      the sitting room with them on the couch (3.webp)
    sitting.webp   the same sitting room without the couch (4.webp, right-hand part, widened)
    glide.png      her gliding down (9.webp), holding the trumpet instead of the violin, green cut off

Run from the project root:
    python tools/make_door8_art.py
"""
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door8/src'
OUT = ROOT / 'assets/advent/door8'


def cut_white(im, out, thresh=232, erase=(), is_bg=None):
    """Take away the white (or, with is_bg, whatever that says) reachable from the edges,
    and keep only the biggest piece left."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    bg = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or bg[y][x]:
            continue
        r, g, b, a = px[x, y]
        if a > 0 and not (is_bg(r, g, b) if is_bg else min(r, g, b) >= thresh):
            continue
        bg[y][x] = True
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    seen = [[False] * w for _ in range(h)]
    best = []
    for y0 in range(h):
        for x0 in range(w):
            if bg[y0][x0] or seen[y0][x0]:
                continue
            part, q = [], deque([(x0, y0)])
            seen[y0][x0] = True
            while q:
                x, y = q.popleft()
                part.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        q.append((nx, ny))
            if len(part) > len(best):
                best = part
    keep = Image.new('L', (w, h), 0)
    kp = keep.load()
    for x, y in best:
        kp[x, y] = 255
    keep = keep.filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(keep)
    im = im.crop(im.getbbox())
    for poly in erase:
        a = im.getchannel('A')
        ImageDraw.Draw(a).polygon(poly, fill=0)
        im.putalpha(a)
    im.save(OUT / out)
    print(out, im.size)


def cut_poly(src, out, poly):
    """Keep only what is inside a hand-traced outline."""
    im = Image.open(SRC / src).convert('RGBA')
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    im.putalpha(mask.filter(ImageFilter.GaussianBlur(0.8)))
    im = im.crop(mask.getbbox())
    im.save(OUT / out)
    print(out, im.size)


# Outlines traced round her, in each picture's own pixels.
TRACE = {
    'umbrella.png': ('10.webp', [(138, 205), (165, 150), (215, 100), (270, 70), (320, 62), (380, 75), (440, 115), (485, 170), (506, 235),
                                 (506, 288), (470, 282), (420, 270), (372, 262), (352, 300), (358, 340), (352, 368), (340, 362), (345, 420),
                                 (365, 500), (385, 580), (400, 655), (195, 655), (200, 560), (212, 460), (222, 390), (200, 350), (185, 320),
                                 (186, 270), (198, 230), (205, 200), (175, 200)]),
    'look.png': ('11.png', [(72, 150), (92, 95), (135, 45), (195, 15), (255, 22), (305, 55), (342, 105), (357, 155), (330, 170), (290, 180),
                            (285, 215), (287, 245), (270, 258), (250, 262), (252, 330), (256, 400), (262, 472), (108, 472), (122, 420),
                            (138, 350), (146, 300), (140, 262), (128, 240), (104, 228), (96, 190), (98, 160)]),
    'bang.png': ('12.png', [(110, 152), (118, 138), (130, 121), (140, 132), (143, 145), (138, 158), (133, 170), (131, 200), (131, 216),
                            (140, 222), (150, 228), (150, 205), (158, 175), (170, 150), (185, 131), (200, 125), (215, 128), (226, 140),
                            (234, 162), (240, 188), (250, 190), (286, 190), (282, 168), (271, 142), (263, 128), (254, 118), (253, 104),
                            (262, 98), (275, 98), (280, 108), (278, 120), (285, 145), (294, 170), (301, 195), (300, 208), (290, 215),
                            (280, 238), (256, 252), (247, 270), (246, 300), (262, 350), (280, 392), (300, 445), (318, 505), (300, 512), (272, 512), (272, 560),
                            (250, 560), (250, 512), (190, 512), (182, 560), (162, 560), (162, 512), (144, 508), (154, 430), (166, 350),
                            (177, 296), (160, 262), (130, 250), (119, 244), (114, 225), (114, 195), (116, 172)]),
    'couple.png': ('23.webp', [(405, 85), (470, 75), (515, 92), (532, 130), (520, 190), (512, 236), (560, 250), (590, 282), (608, 320),
                               (612, 380), (630, 450), (645, 520), (650, 600), (642, 660), (628, 700), (620, 730), (640, 800),
                               (660, 900), (672, 1000), (684, 1100), (690, 1160), (650, 1185), (606, 1192), (612, 1250), (626, 1330),
                               (640, 1400), (648, 1450), (620, 1472), (540, 1476), (472, 1476), (470, 1400), (468, 1300), (462, 1200),
                               (448, 1188), (430, 1200), (425, 1300), (432, 1350), (452, 1400), (452, 1458), (442, 1492), (380, 1497),
                               (300, 1492), (272, 1472), (270, 1400), (270, 1300), (274, 1100), (274, 900), (276, 750), (270, 690),
                               (260, 600), (252, 500), (248, 420), (258, 340), (266, 300), (300, 270), (330, 250), (322, 200),
                               (326, 140), (352, 108)]),
    'sob.png': ('18.png', [(140, 56), (165, 52), (185, 66), (200, 90), (208, 120), (212, 146), (248, 116), (257, 109), (263, 115),
                           (228, 160), (240, 178), (240, 205), (228, 238), (205, 258), (187, 275), (186, 340), (185, 420), (186, 505),
                           (98, 505), (98, 420), (100, 330), (102, 290), (100, 282), (84, 266), (62, 252), (50, 228), (44, 190), (50, 160), (70, 120),
                           (95, 80), (118, 62)]),
}


def recolor(im, mask, fn):
    px, mp = im.load(), mask.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            m = mp[x, y] / 255
            if m <= 0:
                continue
            r, g, b = px[x, y][:3]
            nr, ng, nb = fn(r, g, b)
            px[x, y] = (round(r + (nr - r) * m), round(g + (ng - g) * m), round(b + (nb - b) * m))


def lum(r, g, b):
    return (r * 0.3 + g * 0.59 + b * 0.11) / 255


def memory():
    im = Image.open(SRC / '1.png').convert('RGB')
    w, h = im.size
    # her hair: a soft, greyed ash blonde, so it sits in the same washed-out pencil look
    hair = Image.new('L', (w, h), 0)
    ImageDraw.Draw(hair).polygon([(146, 150), (152, 118), (178, 100), (216, 96), (250, 102), (276, 120), (290, 160),
                                  (300, 230), (298, 290), (284, 322), (254, 334), (232, 320), (214, 298), (202, 268),
                                  (192, 238), (184, 210), (170, 192), (150, 186)], fill=255)
    hair = hair.filter(ImageFilter.GaussianBlur(2.5))

    def blonde(r, g, b):
        l = lum(r, g, b)
        if l > 0.82:
            return (r, g, b)
        t = min(1, max(0, (l - 0.18) / 0.55))
        dark, light = (126, 106, 80), (230, 212, 176)
        c = [dark[i] + (light[i] - dark[i]) * t for i in range(3)]
        return tuple(c[i] * 0.85 + (r, g, b)[i] * 0.15 for i in range(3))
    recolor(im, hair, blonde)

    # his body hair: smooth it away on the chest, shoulder and both forearms
    fur = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(fur)
    d.polygon([(312, 262), (362, 258), (402, 286), (424, 340), (428, 430), (414, 476), (372, 486), (336, 470), (318, 428),
               (306, 372), (304, 316)], fill=255)
    d.polygon([(150, 440), (300, 448), (372, 460), (418, 470), (424, 515), (372, 518), (300, 508), (160, 498)], fill=255)
    fur = fur.filter(ImageFilter.GaussianBlur(3))
    smooth = im.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.4))
    im = Image.composite(smooth, im, fur)

    # all of his skin: lighter and warmer (face, neck, chest and arms)
    body = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(body)
    d.polygon([(296, 84), (386, 84), (398, 150), (388, 218), (346, 248), (310, 238), (298, 180)], fill=255)
    d.polygon([(232, 248), (330, 250), (404, 268), (434, 330), (436, 562), (296, 562), (264, 480), (236, 330)], fill=255)
    d.polygon([(140, 432), (300, 440), (422, 462), (428, 520), (300, 512), (150, 500)], fill=255)
    body = body.filter(ImageFilter.GaussianBlur(3))
    body = Image.composite(Image.new('L', (w, h), 0), body, hair)

    def pale(r, g, b):
        l = lum(r, g, b)
        if l < 0.3 or l > 0.95:   # pencil lines and the paper stay
            return (r, g, b)
        t = min(1, (l - 0.3) / 0.35) * 0.9
        skin = (242, 226, 211)
        return tuple((r, g, b)[i] + (skin[i] - (r, g, b)[i]) * t for i in range(3))
    recolor(im, body, pale)
    im = im.crop((62, 62, 440, 572))
    im.save(OUT / 'memory.png')
    print('memory.png', im.size)


# The car's ten build pieces: every pixel goes to the nearest of ten points, one in the middle
# of each real part, so the pieces are chunks of the car rather than a grid.
CAR_PARTS = [('rear wing', 515, 60), ('airbox', 355, 70), ('halo', 335, 140), ('back left wheel', 130, 205),
             ('back right wheel', 580, 195), ('sidepod', 470, 185), ('nose', 235, 225), ('front wheel', 370, 280),
             ('front wing left', 65, 262), ('front wing', 225, 318)]


def car_pieces():
    car = Image.open(OUT / 'car.png').convert('RGBA')
    w, h = car.size
    cp = car.load()
    layers = [Image.new('RGBA', (w, h), (0, 0, 0, 0)) for _ in CAR_PARTS]
    lps = [l.load() for l in layers]
    for y in range(h):
        for x in range(w):
            px = cp[x, y]
            if px[3] == 0:
                continue
            k = min(range(len(CAR_PARTS)), key=lambda i: (x - CAR_PARTS[i][1]) ** 2 + (y - CAR_PARTS[i][2]) ** 2)
            lps[k][x, y] = px
    boxes = []
    for i, l in enumerate(layers):
        b = l.getbbox()
        l.crop(b).save(OUT / f'car-{i}.png')
        boxes.append(list(b))
    print('car pieces', w, h, boxes)


if __name__ == '__main__':
    # walking, with both legs showing (20.webp); the feathers are separate, so they drop away
    cut_white(Image.open(SRC / '20.webp'), 'walk.png', erase=[[(0, 838), (190, 846), (214, 866), (230, 880), (246, 896), (0, 896)]])
    # the phone (22.png, already see-through)
    ph = Image.open(SRC / '22.png').convert('RGBA')
    ph = ph.crop(ph.getchannel('A').point(lambda v: 0 if v < 12 else v).getbbox())
    ph.save(OUT / 'phone.png')
    print('phone.png', ph.size)
    # her crying alone on the couch (21.webp), used whole
    Image.open(SRC / '21.webp').convert('RGB').save(OUT / 'couch.webp', quality=90)
    cut_white(Image.open(SRC / '8.png'), 'fly.png')
    # the sheet already has a see-through background: just crop each thing out
    sheet = Image.open(SRC / '19.webp').convert('RGBA')
    for box, name in (((110, 25, 535, 735), 'door.png'), ((595, 25, 1025, 735), 'door-open.png'),
                      ((1100, 35, 1765, 420), 'car.png'), ((1120, 440, 1800, 710), 'trumpet.png')):
        part = sheet.crop(box)
        a = part.getchannel('A').point(lambda v: 0 if v < 12 else v)
        part.putalpha(a)
        part = part.crop(a.getbbox())
        part.save(OUT / name)
        print(name, part.size)
    car_pieces()
    for out, (src, poly) in TRACE.items():
        cut_poly(src, out, poly)
    memory()
    Image.open(SRC / '3.webp').convert('RGB').save(OUT / 'room.webp', quality=90)
    # the sitting room without the couch: the right-hand part of 4.webp, widened to fill the stage by
    # stretching its plain left edge (wall and floorboards) out to the left
    part = Image.open(SRC / '4.webp').convert('RGB').crop((478, 0, 981, 823))
    part = part.resize((round(part.width * 900 / part.height), 900), Image.LANCZOS)
    room = Image.new('RGB', (1600, 900))
    edge = part.crop((8, 0, 9, 900)).resize((1600 - part.width + 8, 900))
    room.paste(edge, (0, 0))
    room.paste(part.crop((8, 0, part.width, 900)), (1600 - part.width + 8, 0))
    room.save(OUT / 'sitting.webp', quality=90)
    # gliding down (9.webp), with the violin swapped for the trumpet: the violin's shape is
    # filled with her dress colour, then the trumpet is laid along it
    glide = Image.open(SRC / '9.webp').convert('RGBA')
    violin = Image.new('L', glide.size, 0)
    ImageDraw.Draw(violin).polygon([(296, 318), (322, 310), (352, 344), (402, 354), (472, 370), (502, 400), (496, 432),
                                    (468, 434), (418, 414), (368, 406), (344, 386), (298, 336)], fill=255)
    violin = violin.filter(ImageFilter.GaussianBlur(1.5))
    glide = Image.composite(Image.new('RGBA', glide.size, (236, 203, 184, 255)), glide, violin)
    tr = Image.open(OUT / 'trumpet.png').convert('RGBA')
    tr = tr.resize((270, round(270 * tr.height / tr.width)), Image.LANCZOS).rotate(-30, expand=True, resample=Image.BICUBIC)
    glide.alpha_composite(tr, (402 - tr.width // 2, 374 - tr.height // 2))
    # and cut off the green, so she can drift down through the sky
    cut_white(glide, 'glide.png', is_bg=lambda r, g, b: g >= r + 4 and g > b + 18)
    print('done')
