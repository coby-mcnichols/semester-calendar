"""Make door 16's pictures from the ones in assets/advent/door16/src.

From the kitchen counter (1.png):
    kitchen.png    the counter with the teapot, cup and milk lifted off, the gaps filled in,
                   the orange box turned into sugar (white, with a sugar cube on the front),
                   the black-tea box at the back turned into hot cocoa (its leaf swapped for a little mug of cocoa)
    front.png      the boxes in front of the carton's hidden bottom, to lay over it at rest
    teapot.png     the glass teapot; teapot-liquid.png and teapot-surface.png mask the water in it
    cup.png        the cup on its saucer
    milk.png       the milk carton (its bottom, hidden behind the boxes, carried on down)
    bit-*.png      a pinch of catnip and of flowers, to float in the teapot
Spoons (the game's pointer is drawn on each one and stays: it becomes the pointer while you carry it):
    spoon-coffee.png  4.png
    spoon-cocoa.png   4.png, made the cocoa colour
    spoon-catnip.png  3.png
    spoon-sugar.png   5.png, the orange made white
    spoon-flower.png  4.png, its scoop filled from the flower box
Used whole:
    table.webp     the two cups on the table (12.webp), for the end

Run from the project root:
    python tools/make_door16_art.py
"""
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door16/src'
OUT = ROOT / 'assets/advent/door16'
W, H = 852, 628             # the kitchen, with the window frame strip on the right cut off
FRAME_L = 6                 # ...and the dark frame line on the left painted over

LIGHT_WALL = (184, 157, 134)
MAUVE_WALL = (159, 138, 129)
FRONT_BOX = (585, 195, 752, 320)       # where front.png sits in the kitchen
# the boxes in front of the carton's bottom, traced along the top edges of their rims
# (black-tea/cocoa box, sugar box, catnip box)
FRONT_POLY = [(585, 206), (641, 239), (641, 267), (650, 275), (656, 279), (662, 284), (667, 287),
              (670, 283), (676, 276), (694, 273), (712, 270), (730, 265), (748, 262), (752, 262), (752, 320), (585, 320)]


def lum(c):
    return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255


def flood(im, box, seeds, passable):
    """Pixels inside box reachable from seeds through passable ones."""
    px = im.load()
    x0, y0, x1, y1 = box
    seen = set()
    q = deque(s for s in seeds if passable(px[s[0], s[1]]))
    seen.update(q)
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if x0 <= nx < x1 and y0 <= ny < y1 and (nx, ny) not in seen and passable(px[nx, ny]):
                seen.add((nx, ny))
                q.append((nx, ny))
    return seen


def border(box):
    x0, y0, x1, y1 = box
    return [(x, y0) for x in range(x0, x1)] + [(x, y1 - 1) for x in range(x0, x1)] + \
           [(x0, y) for y in range(y0, y1)] + [(x1 - 1, y) for y in range(y0, y1)]


def object_mask(im, box, extra_seeds=(), thresh=0.33, keep=None):
    """The thing inside box: everything the background can't reach without crossing an outline."""
    bg = flood(im, box, border(box) + list(extra_seeds), lambda c: lum(c) > thresh)
    m = Image.new('L', im.size, 0)
    mp = m.load()
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x, y) not in bg:
                mp[x, y] = 255
    if keep:
        k = Image.new('L', im.size, 0)
        ImageDraw.Draw(k).polygon(keep, fill=255)
        m = Image.composite(m, Image.new('L', im.size, 0), k)
    # outlines are drawn soft; take in the pale fringe just outside them too
    return m.filter(ImageFilter.MaxFilter(3))


def fill_hole(im, hole, zones):
    """Fill hole pixels by copying from outside the hole along a direction. The walls and counter
    are flat colours with straight edges, so copying along an edge keeps the edge straight.
    zones: list of (test(x, y), direction, accept(colour)); the first zone whose test passes is used,
    and the nearest pixel along its direction (either way) that is outside the hole, in the same zone
    and accepted is copied. If none is found, the zone's fallback colour is used.
    A zone with no direction is filled flat with its fallback."""
    px = im.load()
    hp = hole.load()
    w, h = im.size
    out = im.copy()
    op = out.load()
    for y in range(h):
        for x in range(w):
            if not hp[x, y]:
                continue
            test, dirn, accept, fallback = next(z for z in zones if z[0](x, y))
            if dirn is None:
                op[x, y] = fallback
                continue
            dx, dy = dirn
            best = None
            for sgn in (1, -1):
                for k in range(1, 900):
                    sx, sy = round(x + sgn * dx * k), round(y + sgn * dy * k)
                    if not (0 <= sx < w and 0 <= sy < h) or (best and k >= best[0]):
                        break
                    if hp[sx, sy] == 0 and test(sx, sy) and accept(px[sx, sy]):
                        best = (k, px[sx, sy])
                        break
            op[x, y] = best[1] if best else fallback
    return out


def is_wall(c):
    r, g, b = c
    return 150 <= r <= 192 and 125 <= g <= 162 and 118 <= b <= 145


def near(c, ref, tol):
    return all(abs(a - b) <= tol for a, b in zip(c, ref))


def cut(im, mask, name):
    sp = im.convert('RGBA')
    a = mask.filter(ImageFilter.GaussianBlur(0.5))
    sp.putalpha(a)
    bb = mask.getbbox()
    sp = sp.crop(bb)
    sp.save(OUT / name)
    print(name, bb, sp.size)
    return bb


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
            c = (round(r + (nr - r) * m), round(g + (ng - g) * m), round(b + (nb - b) * m))
            px[x, y] = c + tuple(px[x, y][3:])


def to_sugar(r, g, b):
    """Orange powder -> white sugar, keeping its light and shade."""
    l = lum((r, g, b))
    if l < 0.3 or abs(r - b) < 18:   # outlines and the silver spoon stay
        return (r, g, b)
    v = 196 + (l - 0.45) * 160
    v = max(170, min(250, v))
    return (v, v - 2, v - 8)


def line_side(p, q):
    """> 0 below the line p-q (larger y), < 0 above it."""
    (x1, y1), (x2, y2) = p, q
    return lambda x, y: (y - y1) - (y2 - y1) / (x2 - x1) * (x - x1)


def kitchen():
    src = Image.open(SRC / '1.png').convert('RGB').crop((0, 0, W, H))
    # the dark frame line down the left edge: carry the wall/counter in from the right
    px = src.load()
    for y in range(H):
        for x in range(FRAME_L):
            px[x, y] = px[FRAME_L + 2, y]

    # ---- the three things that lift off ----
    pot = object_mask(src, (150, 172, 480, 428),
                      extra_seeds=[(195, 300), (200, 345), (388, 275), (388, 298), (390, 302), (392, 306), (395, 310)],
                      keep=[(300, 176), (326, 176), (392, 212), (396, 248), (430, 250), (466, 242), (482, 252),
                            (470, 263), (440, 280), (434, 300), (433, 340), (418, 380), (402, 400), (372, 424),
                            (258, 426), (222, 406), (212, 382), (184, 362), (163, 322), (164, 278), (184, 260),
                            (226, 260), (238, 244), (236, 204), (278, 188)])
    # the counter's back edge shows through the handle and between spout and pot: not part of the pot
    pm, spx = pot.load(), src.load()
    for y in range(314, 331):
        for x in range(181, 217):
            pm[x, y] = 0
    for y in range(280, 313):
        for x in range(380, 406):
            if near(spx[x, y], (189, 134, 112), 30):
                pm[x, y] = 0
    cup = object_mask(src, (360, 405, 575, 566))
    # the carton: everything inside its outline that's above the boxes in front of it
    carton_shape = [(588, 66), (620, 50), (622, 38), (712, 37), (712, 52), (744, 80), (746, 238),
                    (735, 270), (676, 274), (676, 262), (640, 264), (640, 232), (588, 208)]
    carton = Image.new('L', src.size, 0)
    ImageDraw.Draw(carton).polygon(carton_shape, fill=255)
    in_front = Image.new('L', src.size, 0)
    d = ImageDraw.Draw(in_front)
    d.polygon(FRONT_POLY, fill=255)
    carton = Image.composite(Image.new('L', src.size, 0), carton, in_front)
    wall = flood(src, (580, 30, 752, 300), border((580, 30, 752, 300)), lambda c: is_wall(c) or lum(c) > 0.6 and c[0] > c[2] + 30)
    wl = carton.load()
    for p in wall:
        wl[p] = 0

    # ---- fill the gaps they leave ----
    hole = Image.new('L', src.size, 0)
    for m, grow in ((pot, 5), (cup, 9), (carton_full(carton), 5)):
        hole = Image.composite(Image.new('L', src.size, 255), hole, m.filter(ImageFilter.MaxFilter(grow)))
    shadow = cup.filter(ImageFilter.MaxFilter(9)).transform(src.size, Image.AFFINE, (1, 0, -6, 0, 1, -8))
    hole = Image.composite(Image.new('L', src.size, 255), hole, shadow)
    # everything under the carton's foot, down to the box rims (the rims themselves are kept)
    ImageDraw.Draw(hole).polygon([(586, 200), (748, 200), (748, 300), (586, 300)], fill=255)
    hole = Image.composite(Image.new('L', src.size, 0), hole, in_front)
    # slivers of blue carton still peeking out between the boxes
    hp, sp_ = hole.load(), src.load()
    for y in range(200, 300):
        for x in range(585, 750):
            r, g, b = sp_[x, y]
            if b > r + 10:
                for dx in (-2, -1, 0, 1, 2):
                    for dy in (-2, -1, 0, 1, 2):
                        hp[x + dx, y + dy] = 255

    back_edge = line_side((0, 343), (852, 228))      # where the counter meets the wall
    counter = (189, 134, 112)
    zones = [
        (lambda x, y: back_edge(x, y) < -3 and x > 575, None, None, MAUVE_WALL),           # wall behind the carton
        (lambda x, y: back_edge(x, y) < -3, (-2.1, 1), is_wall, LIGHT_WALL),               # wall
        (lambda x, y: abs(back_edge(x, y)) <= 3, (1, -0.135),                              # the edge line
         lambda c: lum(c) < 0.62 and c[2] < c[0], counter),
        (lambda x, y: back_edge(x, y) > 3, None, None, counter),                          # counter
    ]
    plate = fill_hole(src, hole, zones)

    # ---- orange box -> sugar; the box at the back (black tea) -> hot cocoa ----
    sugar = flood(plate, (540, 262, 664, 312), [(600, 290)], lambda c: lum(c) > 0.3 and c[0] - c[2] > 90 and c[1] > 140)
    sm = Image.new('L', src.size, 0)
    for p in sugar:
        sm.putpixel(p, 255)
    sm = sm.filter(ImageFilter.MaxFilter(3))
    recolor(plate, sm, to_sugar)
    sugar_grain(plate, sm)
    sugar_cube(plate)
    cocoa_box(plate, src)
    cocoa_logo(plate)
    sweep_leaves(plate, back_edge, counter)

    pot_bb = cut(src, pot, 'teapot.png')
    cut(src, cup, 'cup.png')
    milk_bb = cut(extend_carton(src, carton), carton_full(carton), 'milk.png')

    # the water inside the teapot, as two see-through masks the same size as teapot.png:
    # the body of the water, and its top surface (seen from a little above, so it gets a lighter colour)
    for name, seeds in (('teapot-liquid.png', [(300, 380)]), ('teapot-surface.png', [(310, 292), (310, 318)])):
        water = flood(src, pot_bb, seeds, lambda c: lum(c) > 0.5)
        wm = Image.new('L', src.size, 0)
        for p in water:
            wm.putpixel(p, 255)
        wm = wm.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.6)).crop(pot_bb)
        out = Image.new('RGBA', wm.size, (255, 255, 255, 0))
        out.putalpha(wm)
        out.save(OUT / name)
        print(name, wm.size, wm.getbbox())

    plate.save(OUT / 'kitchen.png')
    print('kitchen.png', plate.size)

    # a pinch of the leafy ones, to float in the teapot
    for name, (cx, cy) in {'catnip': (740, 290), 'flower': (755, 398)}.items():
        r = 13
        piece = plate.crop((cx - r, cy - r, cx + r, cy + r)).convert('RGBA')
        a = Image.new('L', piece.size, 0)
        ImageDraw.Draw(a).ellipse((2, 2, 2 * r - 2, 2 * r - 2), fill=255)
        piece.putalpha(a.filter(ImageFilter.GaussianBlur(1.5)))
        piece.save(OUT / ('bit-' + name + '.png'))

    # the boxes standing in front of the carton's bottom, laid over the carton when it's put back
    front = Image.new('L', src.size, 0)
    ImageDraw.Draw(front).polygon(FRONT_POLY, fill=255)
    fr = plate.convert('RGBA')
    fr.putalpha(front)
    fr.crop(FRONT_BOX).save(OUT / 'front.png')
    print('front.png', FRONT_BOX)
    return pot_bb, milk_bb


def sugar_cube(im):
    """Paint the orange slice off the front of the sugar box and put a little sugar cube there,
    in the same brown line as the rest of the drawing. Drawn 4x big and shrunk, with rounded
    corners and a slight lean, so it's soft like the rest of the picture rather than ruler-straight."""
    d = ImageDraw.Draw(im)
    face = (228, 205, 177)
    # the orange slice sits on the box's left face; cover it with the face colour
    d.polygon([(549, 301), (586, 320), (586, 347), (560, 347), (549, 340)], fill=face)
    S, ox, oy = 4, 550, 309                             # the cube's little canvas, in kitchen pixels
    big = Image.new('RGBA', (34 * S, 36 * S), (0, 0, 0, 0))
    g = ImageDraw.Draw(big)
    P = lambda pts: [(x * S, y * S) for x, y in pts]
    top = P([(4, 9.5), (17, 4), (30, 9), (17.5, 14.5)])
    left = P([(4, 9.5), (17.5, 14.5), (17, 31), (4.5, 25.5)])
    right = P([(17.5, 14.5), (30, 9), (29.5, 25), (17, 31)])
    g.polygon(top, fill=(251, 249, 244, 255))
    g.polygon(left, fill=(236, 231, 222, 255))
    g.polygon(right, fill=(219, 212, 202, 255))
    ink = (72, 56, 50, 255)
    w = round(1.6 * S)
    for poly in (top, left, right):
        g.line(poly + [poly[0]], fill=ink, width=w, joint='curve')
        for x, y in poly:                               # round every corner
            g.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=ink)
    for x, y in ((9, 16), (12, 22), (8, 21), (22, 18), (25, 22), (21, 25), (14, 8), (21, 8.5)):
        g.ellipse(((x - .7) * S, (y - .7) * S, (x + .7) * S, (y + .7) * S), fill=(196, 188, 178, 255))
    small = big.resize((34, 36), Image.LANCZOS)
    out = im.convert('RGBA')
    out.alpha_composite(small, (ox, oy))
    im.paste(out.convert('RGB'))


def cocoa_logo(im):
    """A little mug of cocoa with steam on the cocoa box's side, drawn like the sugar cube:
    4x big, soft round lines in the picture's brown ink, then shrunk and leant with the box face."""
    S = 4
    big = Image.new('RGBA', (30 * S, 40 * S), (0, 0, 0, 0))
    g = ImageDraw.Draw(big)
    ink = (72, 56, 50, 255)
    w = round(1.6 * S)
    P = lambda x, y: (x * S, y * S)
    # steam: two soft wavy lines
    for x0 in (10, 16):
        pts = [P(x0 + 1.6 * ((i % 2) * 2 - 1) * (i > 0 and i < 4), 4 + i * 2.4) for i in range(5)]
        g.line(pts, fill=ink, width=round(1.2 * S), joint='curve')
        for pt in (pts[0], pts[-1]):
            r = 0.6 * S
            g.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=ink)
    # handle
    g.ellipse((*P(17.5, 19), *P(26, 28)), outline=ink, width=w)
    # body
    g.rounded_rectangle((*P(4, 16), *P(21, 34)), radius=3.2 * S, fill=(246, 238, 226, 255), outline=ink, width=w)
    # the cocoa at the top, and a little heart
    g.ellipse((*P(5, 14), *P(20, 19)), fill=(126, 78, 50, 255), outline=ink, width=w)
    hx, hy = 12.5, 26
    g.ellipse((*P(hx - 2.6, hy - 2.2), *P(hx + 0.2, hy + 0.6)), fill=(200, 120, 110, 255))
    g.ellipse((*P(hx - 0.2, hy - 2.2), *P(hx + 2.6, hy + 0.6)), fill=(200, 120, 110, 255))
    g.polygon([P(hx - 2.5, hy - 0.4), P(hx + 2.5, hy - 0.4), P(hx, hy + 2.6)], fill=(200, 120, 110, 255))
    small = big.resize((30, 40), Image.LANCZOS)
    # lean it like the box face: its top edge slopes down to the right
    small = small.transform(small.size, Image.AFFINE, (1, 0, 0, -0.18, 1, 3), Image.BICUBIC)
    out = im.convert('RGBA')
    out.alpha_composite(small, (503, 248))
    im.paste(out.convert('RGB'))


def sugar_grain(im, mask):
    """Give the white sugar a little grain and a soft shade towards the back, so it isn't a flat slab."""
    import random
    rnd = random.Random(5)
    px, mp = im.load(), mask.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if mp[x, y] < 200:
                continue
            r, g, b = px[x, y]
            if lum((r, g, b)) < 0.6:
                continue
            k = rnd.random()
            if k < 0.05:
                d = -22
            elif k < 0.09:
                d = 6
            else:
                d = 0
            d -= max(0, (300 - y)) * 0.4               # a touch darker towards the back wall of the box
            px[x, y] = tuple(max(0, min(255, round(v + d))) for v in (r, g, b))


def to_cocoa(r, g, b):
    """Coffee grounds -> a warmer, lighter cocoa powder."""
    return (min(255, r * 1.38 + 6), min(255, g * 1.22 + 2), min(255, b * 1.15))


def cocoa_box(im, src):
    """The box at the back held black-tea leaves: fill it with cocoa (the coffee box's grounds, made
    warmer and lighter), and take the leaf off its side."""
    px, sp = im.load(), src.load()
    inside = [(505, 221), (520, 215), (578, 210), (631, 241), (549, 255), (504, 230)]
    region = Image.new('L', im.size, 0)
    ImageDraw.Draw(region).polygon(inside, fill=255)
    # the leaves themselves (dark red, and their darker shading), filled in solid
    m = Image.new('L', im.size, 0)
    rp, mp = region.load(), m.load()
    for y in range(200, 262):
        for x in range(495, 645):
            c = px[x, y]
            if rp[x, y] and (lum(c) < 0.55 or c[0] > c[1] + 25):
                mp[x, y] = 255
    m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    m = Image.composite(m, Image.new('L', im.size, 0), region)
    mp = m.load()
    grounds = src.crop((652, 338, 690, 352))
    gp, gw, gh = grounds.load(), grounds.size[0], grounds.size[1]
    for y in range(200, 262):
        for x in range(495, 645):
            c = px[x, y]
            leafy = c[0] > c[1] + 25 and lum(c) < 0.5 and c[0] < 175      # stray leaves over the rim
            if mp[x, y]:
                u, v = (x - 505) % (2 * gw), (y - 210) % (2 * gh)
                u = u if u < gw else 2 * gw - 1 - u
                v = v if v < gh else 2 * gh - 1 - v
                px[x, y] = tuple(round(t) for t in to_cocoa(*gp[u, v]))
            elif leafy:
                px[x, y] = tuple(round(t) for t in to_cocoa(*sp[670, 345]))
    d = ImageDraw.Draw(im)
    d.polygon([(501, 250), (533, 250), (533, 293), (512, 286), (501, 281)], fill=sp[536, 262])
    for y in range(240, 256):                          # the leaf's tip, just under the rim
        for x in range(512, 538):
            if y > 229 + (x - 494) * 0.5 + 3 and lum(px[x, y]) < 0.6:
                px[x, y] = sp[536, 262]



def sweep_leaves(im, back_edge, counter):
    """The black-tea leaves spilled on the counter beside the (now cocoa) box: wipe them away."""
    px = im.load()
    m = Image.new('L', im.size, 0)
    mp = m.load()
    for y in range(268, 345):
        for x in range(415, 537):
            if back_edge(x, y) <= 4:                       # keep the line where the counter meets the wall
                continue
            if x >= 484 and y <= 284 + (x - 488) * 0.44:   # the box itself, its bottom edge included
                continue
            c = px[x, y]
            if c[0] < 200 and not near(c, counter, 12):    # anything not plain counter, bar the orange peel
                mp[x, y] = 255
    m = m.filter(ImageFilter.MaxFilter(3))
    mp = m.load()
    for y in range(268, 345):
        for x in range(415, 537):
            if mp[x, y] and back_edge(x, y) > 3 and not (x >= 484 and y <= 284 + (x - 488) * 0.44):
                px[x, y] = counter
    # leaves tucked right against the box's bottom edge: only the red ones, so the edge line stays
    for y in range(270, 300):
        for x in range(484, 537):
            c = px[x, y]
            if 279 + (x - 488) * 0.44 < y <= 286 + (x - 488) * 0.44 and c[0] > c[1] + 22 and c[0] < 170:
                px[x, y] = counter
    for y in range(281, 294):                          # and the outline of the last one, by the box's corner
        for x in range(490, 511):
            if (x < 499 or y > 284 + (x - 500) * 0.73) and not near(px[x, y], counter, 12):
                px[x, y] = counter


def extend_carton(src, carton):
    """The carton's bottom is behind two boxes: carry each column's last visible colour down."""
    im = src.copy()
    px, mp = im.load(), carton.load()
    for x in range(586, 748):
        ys = [y for y in range(30, 300) if mp[x, y]]
        if not ys:
            continue
        last = max(ys)
        c = px[x, max(ys[0], last - 4)]
        for y in range(last + 1, 286):
            px[x, y] = c
    d = ImageDraw.Draw(im)
    d.line([(589, 206), (589, 268), (650, 288), (744, 266)], fill=(48, 42, 44), width=3)
    return im


def carton_full(carton):
    """The visible carton, plus its hidden bottom carried on down."""
    m = carton.copy()
    low = Image.new('L', m.size, 0)
    ImageDraw.Draw(low).polygon([(588, 200), (588, 268), (650, 289), (746, 267), (746, 230)], fill=255)
    return Image.composite(Image.new('L', m.size, 255), m, Image.composite(low, Image.new('L', m.size, 0), carton_shape_mask(m.size)))


def carton_shape_mask(size):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon([(588, 66), (620, 50), (622, 38), (712, 37), (712, 52), (744, 80), (746, 267),
                               (650, 290), (588, 269)], fill=255)
    return m


def is_backdrop(c):
    """The wall behind the spoons: on or near the line from the light wall to the mauve one."""
    best = 1e9
    for t in range(0, 11):
        ref = [LIGHT_WALL[i] + (MAUVE_WALL[i] - LIGHT_WALL[i]) * t / 10 for i in range(3)]
        best = min(best, sum((c[i] - ref[i]) ** 2 for i in range(3)))
    return best < 22 ** 2


def spoon_mask(im, box):
    bg = flood(im, box, border(box), is_backdrop)
    m = Image.new('L', im.size, 0)
    mp = m.load()
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (x, y) not in bg:
                mp[x, y] = 255
    return m


def spoon(src, name, box, fn=None, fill=None):
    """fill: a picture to pour into the scoop instead of what's on it (pinched from a box)."""
    im = Image.open(SRC / src).convert('RGB')
    m = spoon_mask(im, box)
    sp = im.convert('RGBA')
    if fn:
        recolor(sp, m, fn)
    if fill:
        px, mp, fp = sp.load(), m.load(), fill.load()
        fw, fh = fill.size
        scoop = [(x, y) for y in range(box[1], box[3]) for x in range(box[0], box[2])
                 if mp[x, y] and 0.21 < lum(px[x, y]) < 0.5 and px[x, y][0] - px[x, y][2] > 22]
        x0 = min(x for x, y in scoop)
        y0 = min(y for x, y in scoop)
        for x, y in scoop:
            u, v = (x - x0) % (2 * fw), (y - y0) % (2 * fh)   # mirrored tiling, so no seams
            u = u if u < fw else 2 * fw - 1 - u
            v = v if v < fh else 2 * fh - 1 - v
            px[x, y] = fp[u, v][:3] + (255,)
    sp.putalpha(m.filter(ImageFilter.GaussianBlur(0.6)))
    bb = m.getbbox()
    sp = sp.crop(bb)
    sp.save(OUT / ('spoon-' + name + '.png'))
    print('spoon-' + name, bb, sp.size)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    kitchen()
    plate = Image.open(OUT / 'kitchen.png').convert('RGB')
    spoon('4.png', 'coffee', (0, 0, 228, 167))
    spoon('4.png', 'cocoa', (0, 0, 228, 167),
          fn=lambda r, g, b: (r, g, b) if abs(r - b) < 18 or lum((r, g, b)) < 0.17 else to_cocoa(r, g, b))
    spoon('4.png', 'flower', (0, 0, 228, 167), fill=plate.crop((708, 384, 800, 410)))
    spoon('3.png', 'catnip', (0, 0, 238, 157))
    spoon('5.png', 'sugar', (0, 0, 224, 123), fn=to_sugar)
    Image.open(SRC / '12.webp').convert('RGB').save(OUT / 'table.webp', quality=88)
    print('table.webp')
