"""Door 7 reward book: lift the drawings and notes off her sketchbook spread, leaving blank paper.
The door then reveals the original sketch through the player's scribbles.
Run from the repo root: python tools/make_door7_book_art.py"""
from PIL import Image, ImageFilter, ImageChops, ImageDraw

SRC = 'assets/advent/door7-book/sketchbook.webp'
OUT = 'assets/advent/door7-book/blank.webp'
B = 6  # block size for the paper estimate

im = Image.open(SRC).convert('RGB')
W, H = im.size
lum = im.convert('L')

# Where to clean: the two page interiors and the spine, minus the gold clips.
area = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(area)
d.rectangle([168, 64, 1427, 950], fill=255)
d.rectangle([130, 445, 225, 595], fill=0)
d.rectangle([1355, 470, 1465, 625], fill=0)


def paper_estimate(paper):
    """Smooth paper colour from the pixels marked paper, holes filled by diffusion."""
    gw, gh = (W + B - 1) // B, (H + B - 1) // B
    px, pm = im.load(), paper.load()
    val = [[None] * gw for _ in range(gh)]
    for gy in range(gh):
        for gx in range(gw):
            s = [0, 0, 0]; n = 0
            for y in range(gy * B, min(H, gy * B + B)):
                for x in range(gx * B, min(W, gx * B + B)):
                    if pm[x, y]:
                        r, g, b = px[x, y]; s[0] += r; s[1] += g; s[2] += b; n += 1
            if n >= B * B * 3 // 4:
                val[gy][gx] = (s[0] / n, s[1] / n, s[2] / n)
    holes = True
    while holes:
        holes = False
        nxt = [row[:] for row in val]
        for gy in range(gh):
            for gx in range(gw):
                if val[gy][gx] is None:
                    nb = [val[y][x] for y, x in ((gy-1, gx), (gy+1, gx), (gy, gx-1), (gy, gx+1),
                          (gy-1, gx-1), (gy-1, gx+1), (gy+1, gx-1), (gy+1, gx+1))
                          if 0 <= y < gh and 0 <= x < gw and val[y][x] is not None]
                    if nb:
                        nxt[gy][gx] = tuple(sum(c[i] for c in nb) / len(nb) for i in range(3))
                    else:
                        holes = True
        val = nxt
    for _ in range(2):  # soften
        nxt = [row[:] for row in val]
        for gy in range(gh):
            for gx in range(gw):
                nb = [val[y][x] for y in range(gy-1, gy+2) for x in range(gx-1, gx+2) if 0 <= y < gh and 0 <= x < gw]
                nxt[gy][gx] = tuple(sum(c[i] for c in nb) / len(nb) for i in range(3))
        val = nxt
    small = Image.new('RGB', (gw, gh))
    small.putdata([tuple(round(c) for c in v) for row in val for v in row])
    return small.resize((gw * B, gh * B), Image.BILINEAR).crop((0, 0, W, H))


P = paper_estimate(lum.point(lambda v: 255 if v > 236 else 0))
# anything noticeably darker than the local paper is ink; grow it a little
diff = ImageChops.subtract(P.convert('L'), lum)
ink = diff.point(lambda v: 255 if v > 3 else 0).filter(ImageFilter.MaxFilter(7))
P = paper_estimate(ImageChops.invert(ink))

# the faintest grain, matched to the real paper so the cleaned patches don't show
grain = Image.effect_noise((W, H), 8).point(lambda v: 128 + round((v - 128) * 0.12))
P = ImageChops.add(P, Image.merge('RGB', (grain,) * 3), scale=1, offset=-128)

fill = ImageChops.multiply(ink, area).filter(ImageFilter.GaussianBlur(1.2))
Image.composite(P, im, fill).save(OUT, quality=92)
print('wrote', OUT)
