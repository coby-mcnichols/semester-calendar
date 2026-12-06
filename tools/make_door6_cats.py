"""Door 6's focus reveal: the painted Parky & Habbi, laid out exactly like the
colour-by-pixel picture (tools/make_pixel_art.py compose()), wearing standing
Santa hats in the same places as the pixel hats, plus closed-eye frames.

Writes assets/advent/door6/{parky,parky-blink,habbi,habbi-blink}.png, each the
full 840x572 picture on a transparent background so they stack in the frame.
Run from the project root:  python tools/make_door6_cats.py
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/advent/door6'
W, H = 840, 572
SS = 3                     # supersampling for the hand-drawn hat
INK = (58, 30, 26, 255)    # the sprites' dark red-brown outline
RED, RED_LT, RED_DK = (196, 38, 42), (226, 74, 64), (142, 24, 32)
FUR, FUR_SH = (246, 238, 240), (214, 196, 204)

TOP = H - 392 - 10
# name: (flip, paste x, paste y, eyes [(x, y, r)] in the unflipped sprite, hat centre x, hat top y, tilt)
CATS = {
    'parky': (False, 20, TOP, [(215, 163, 34), (312, 130, 32)], 20 + 245, TOP - 75, 80),
    'habbi': (True, W - 384 - 20, TOP + 19, [(212, 163, 33), (305, 135, 32)], W - 20 - 245, TOP + 19 - 75, -80),
}
# The pixel picture's pompoms (rows 2-4) sit higher than compose()'s hat tips, so the
# painted hats stand taller: tip y here, the brim stays where the pixel brim is.
TIP_Y = {'parky': 57, 'habbi': 76
}


def fluff(draw_mask, cx, cy, rx, ry, rnd, n, rmin, rmax):
    """Scatter overlapping circles over an ellipse: a fluffy blob."""
    for _ in range(n):
        a = rnd.random() * math.tau
        d = math.sqrt(rnd.random())
        r = rnd.uniform(rmin, rmax)
        x, y = cx + math.cos(a) * d * rx, cy + math.sin(a) * d * ry
        draw_mask.ellipse([x - r, y - r, x + r, y + r], fill=255)


def fur_piece(size, shape_fn, seed, shade_dy):
    """A fluffy white piece: outlined blob, soft shading toward the bottom, tufts."""
    rnd = random.Random(seed)
    mask = Image.new('L', size, 0)
    shape_fn(ImageDraw.Draw(mask), rnd)
    out = Image.new('RGBA', size, (0, 0, 0, 0))
    edge = mask.filter(ImageFilter.MaxFilter(3 * SS + (1 - (3 * SS) % 2)))
    out.paste(INK, (0, 0), edge)
    # shading: the mask pushed up, so its lower rim shows darker
    body = Image.new('RGBA', size, FUR_SH + (255,))
    out.paste(body, (0, 0), mask)
    lit = Image.new('L', size, 0)
    lit.paste(mask, (0, -shade_dy))
    lit = Image.composite(lit, Image.new('L', size, 0), mask).filter(ImageFilter.GaussianBlur(3 * SS))
    out.paste(Image.new('RGBA', size, FUR + (255,)), (0, 0), lit)
    # little tufts
    d = ImageDraw.Draw(out)
    bb = mask.getbbox()
    for _ in range(int((bb[2] - bb[0]) * (bb[3] - bb[1]) / (60 * SS * SS))):
        x, y = rnd.uniform(bb[0], bb[2]), rnd.uniform(bb[1], bb[3])
        if mask.getpixel((int(x), int(y))) < 255 or mask.getpixel((int(x), int(min(y + 5 * SS, size[1] - 1)))) < 255:
            continue
        a = rnd.uniform(-0.6, 0.6) + math.pi / 2
        L = rnd.uniform(3, 7) * SS
        col = (226, 210, 218, 255) if rnd.random() < 0.6 else (255, 252, 252, 255)
        d.line([x, y, x + math.cos(a) * L * 0.4, y + math.sin(a) * L], fill=col, width=SS)
    return out


def standing_hat(cx, top, w, h, tilt, seed, tip_y):
    """A Santa hat that stands up: a curving red cone, fur band and pompom.
    Same geometry as make_pixel_art.santa_hat so it lands on the pixel hat."""
    rnd = random.Random(seed)
    img = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    S = lambda *p: [v * SS for v in p]
    band_h = h * 0.26
    base_y = top + h
    tip = (cx + tilt, tip_y)
    l, r = (cx - w / 2, base_y - band_h / 2), (cx + w / 2, base_y - band_h / 2)

    # cone: each side bows outward a little, so it reads as soft cloth
    def side(a, b, bow, n=24):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        nx, ny = -(b[1] - a[1]), b[0] - a[0]
        k = bow / math.hypot(nx, ny)
        c = (mx + nx * k, my + ny * k)
        return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
                 (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in (i / n for i in range(n + 1))]
    poly = side(l, tip, 14) + side(tip, r, 10)[1:] + [(r[0], r[1] + 10), (l[0], l[1] + 10)]
    poly = [(x * SS, y * SS) for x, y in poly]
    cone = Image.new('L', img.size, 0)
    ImageDraw.Draw(cone).polygon(poly, fill=255)
    img.paste(INK, (0, 0), cone.filter(ImageFilter.MaxFilter(3 * SS + (1 - (3 * SS) % 2))))
    img.paste(RED + (255,), (0, 0), cone)
    # light down the leading edge, shadow on the far side
    lean = 1 if tilt > 0 else -1
    shade = Image.new('L', img.size, 0)
    sd = ImageDraw.Draw(shade)
    far = side((cx - lean * w * 0.05, base_y), tip, -lean * 40)
    near = l if lean > 0 else r
    sd.polygon([(x * SS, y * SS) for x, y in [near] + far[::-1]], fill=255)
    shade = Image.composite(shade.filter(ImageFilter.GaussianBlur(9 * SS)), Image.new('L', img.size, 0), cone)
    img.paste(RED_LT + (255,), (0, 0), shade.point(lambda v: v * 0.7))
    dark = Image.new('L', img.size, 0)
    ImageDraw.Draw(dark).polygon(poly[len(poly) // 2 - 2:], fill=255)
    dark = Image.composite(dark.filter(ImageFilter.GaussianBlur(12 * SS)), Image.new('L', img.size, 0), cone)
    img.paste(RED_DK + (255,), (0, 0), dark.point(lambda v: v * 0.55))
    # velvet strokes
    d = ImageDraw.Draw(img)
    bb = cone.getbbox()
    for _ in range(200):
        x, y = rnd.uniform(bb[0], bb[2]), rnd.uniform(bb[1], bb[3])
        if cone.getpixel((int(x), int(y))) < 255:
            continue
        a = math.atan2(base_y - tip_y, -tilt) + rnd.uniform(-0.15, 0.15)
        L = rnd.uniform(4, 10) * SS
        col = (160, 26, 34, 150) if rnd.random() < 0.55 else (222, 80, 70, 70)
        d.line([x, y, x - math.cos(a) * L, y - math.sin(a) * L], fill=col, width=SS)

    # fur band, a little wider than the cone
    bx0, bx1 = cx - w / 2 - 14, cx + w / 2 + 14
    by0, by1 = base_y - band_h - 4, base_y + 4

    def band_shape(dm, rnd):
        steps = 22
        for i in range(steps + 1):
            x = bx0 + 12 + (bx1 - bx0 - 24) * i / steps
            for yy in (by0 + 13, (by0 + by1) / 2, by1 - 13):
                rr = rnd.uniform(12, 16)
                y = yy + rnd.uniform(-2, 2)
                dm.ellipse(S(x - rr, y - rr, x + rr, y + rr), fill=255)
    img.alpha_composite(fur_piece(img.size, band_shape, seed + 1, 6 * SS))

    # pompom on the tip
    def pom_shape(dm, rnd):
        fluff(dm, tip[0] * SS, tip[1] * SS, 13 * SS, 13 * SS, rnd, 26, 9 * SS, 13 * SS)
    img.alpha_composite(fur_piece(img.size, pom_shape, seed + 2, 5 * SS))
    return img.resize((W, H), Image.LANCZOS)


def closed_eyes(sprite, eyes):
    """Paint fur over each eye and draw a sleepy closed-eye curve."""
    out = sprite.copy()
    px = sprite.load()
    for (ex, ey, r) in eyes:
        # fur colour: median of a ring just outside the eye
        ring = []
        for k in range(72):
            a = k / 72 * math.tau
            for rr in (r + 8, r + 12):
                x, y = int(ex + math.cos(a) * rr), int(ey + math.sin(a) * rr)
                p = px[x, y]
                if p[3] > 200:
                    ring.append(p[:3])
        ring.sort(key=sum)
        fur = ring[len(ring) // 2]
        shade = lambda f, a=255: tuple(max(0, min(255, int(c * f + (12 if f > 1 else 0)))) for c in fur) + (a,)
        lid = Image.new('L', sprite.size, 0)
        ImageDraw.Draw(lid).ellipse([ex - r - 3, ey - r - 3, ex + r + 3, ey + r + 3], fill=255)
        out.paste(fur + (255,), (0, 0), lid.filter(ImageFilter.GaussianBlur(3)))
        # the lid is a touch darker up top, like it's rounding over the eyeball
        top = Image.new('L', sprite.size, 0)
        ImageDraw.Draw(top).ellipse([ex - r, ey - r, ex + r, ey + r * 0.1], fill=110)
        out.paste(shade(0.8), (0, 0), top.filter(ImageFilter.GaussianBlur(8)))
        # the closed eye: a soft highlight under a smile-shaped lash line
        big = Image.new('RGBA', (sprite.width * SS, sprite.height * SS), (0, 0, 0, 0))
        bd = ImageDraw.Draw(big)
        box = lambda dy: [(ex - r * 0.82) * SS, (ey - r * 0.75 + dy) * SS, (ex + r * 0.82) * SS, (ey + r * 0.35 + dy) * SS]
        bd.arc(box(4), 20, 160, fill=shade(1.5, 140), width=4 * SS)
        bd.arc(box(0), 15, 165, fill=shade(0.25), width=6 * SS)
        out.alpha_composite(big.resize(sprite.size, Image.LANCZOS))
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (flip, ox, oy, eyes, hcx, htop, tilt) in CATS.items():
        sprite = Image.open(ROOT / f'assets/{name}-neutral.png').convert('RGBA')
        hat = standing_hat(hcx, htop, 150, 140, tilt, len(name) * 11, TIP_Y[name])
        for suffix, img in (('', sprite), ('-blink', closed_eyes(sprite, eyes))):
            if flip:
                img = img.transpose(Image.FLIP_LEFT_RIGHT)
            layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            layer.alpha_composite(img, (ox, oy))
            layer.alpha_composite(hat)
            layer.save(OUT / f'{name}{suffix}.png', optimize=True)
            print('wrote', name + suffix)


if __name__ == '__main__':
    main()
