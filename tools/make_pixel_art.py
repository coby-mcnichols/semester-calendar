"""Build the Day 6 colour-by-number grid: Parky & Habbi in Santa hats.

Run from the project folder:  python tools/make_pixel_art.py
Writes advent/pixel-data.js (the grid + palette) and .tmp/pixel-preview.png.
"""
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
COLS, ROWS = 44, 30

# key, name, rgb  (keys are what is printed in each box)
PALETTE = [
    ("1", "White", (255, 255, 255)),
    ("2", "Black", (24, 18, 16)),
    ("3", "Dark Brown", (66, 50, 45)),
    ("4", "Brown", (128, 92, 66)),
    ("5", "Tan", (196, 158, 118)),
    ("6", "Green", (122, 150, 48)),
    ("7", "Pink", (232, 150, 150)),
    ("8", "Red", (206, 40, 46)),
    ("9", "Snow", (236, 236, 244)),
]
RGB = {k: c for k, _, c in PALETTE}


def santa_hat(draw, cx, top, w, h, tilt):
    """A floppy hat: red cone leaning by `tilt`, white fur band, pompom."""
    band_h = h * 0.26
    base_y = top + h
    tip = (cx + tilt, top)
    draw.polygon([(cx - w / 2, base_y - band_h / 2), (cx + w / 2, base_y - band_h / 2), tip], fill=(206, 40, 46, 255))
    draw.rounded_rectangle([cx - w / 2 - 12, base_y - band_h, cx + w / 2 + 12, base_y], radius=band_h / 2, fill=(236, 236, 244, 255))
    r = w * 0.15
    draw.ellipse([tip[0] - r, tip[1] - r, tip[0] + r, tip[1] + r], fill=(236, 236, 244, 255))


def compose():
    parky = Image.open(ROOT / "assets/parky-neutral.png").convert("RGBA")
    habbi = Image.open(ROOT / "assets/habbi-neutral.png").convert("RGBA").transpose(Image.FLIP_LEFT_RIGHT)
    W, H = 840, 572
    img = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    top = H - 392 - 10
    img.alpha_composite(parky, (20, top))
    img.alpha_composite(habbi, (W - 384 - 20, top + 19))
    d = ImageDraw.Draw(img)
    hx = W - 384 - 20
    # Stylised eyes + nose so they survive the shrink to a few boxes each.
    for ex, ey in ((20 + 215, top + 160), (20 + 310, top + 130), (hx + 384 - 210, top + 19 + 165), (hx + 384 - 305, top + 19 + 135)):
        d.ellipse([ex - 30, ey - 30, ex + 30, ey + 30], fill=(122, 150, 48, 255))
        d.ellipse([ex - 12, ey - 12, ex + 12, ey + 12], fill=(66, 50, 45, 255))
    for nx, ny in ((20 + 265, top + 158), (hx + 384 - 265, top + 19 + 160)):
        d.ellipse([nx - 13, ny - 10, nx + 13, ny + 10], fill=(232, 150, 150, 255))
    # hats sit on the crown of each head, between the ears
    santa_hat(d, 20 + 245, top - 75, 150, 140, 80)
    santa_hat(d, hx + 384 - 245, top + 19 - 75, 150, 140, -80)
    return img


def nearest(c):
    r, g, b = c[:3]
    if len(c) == 4 and c[3] < 110:
        return "1"
    best, bd = None, 1e18
    for k, _, (pr, pg, pb) in PALETTE:
        if k == "2":  # black is only for outlines
            continue
        # weighted RGB distance (cheap perceptual-ish)
        dd = 2 * (r - pr) ** 2 + 4 * (g - pg) ** 2 + 3 * (b - pb) ** 2
        if dd < bd:
            best, bd = k, dd
    return best


def grid_from(img):
    W, H = img.size
    cw, ch = W / COLS, H / ROWS
    px = img.load()
    grid = []
    for y in range(ROWS):
        row = []
        for x in range(COLS):
            votes = Counter()
            for sy in range(int(y * ch), int((y + 1) * ch)):
                for sx in range(int(x * cw), int((x + 1) * cw)):
                    votes[nearest(px[sx, sy])] += 1
            # small features (eyes, nose, hat) win if they cover a decent part of the cell
            for k in ("6", "7", "9", "8"):
                if votes[k] >= 0.25 * sum(votes.values()) and votes.most_common(1)[0][0] != "1":
                    row.append(k)
                    break
            else:
                row.append(votes.most_common(1)[0][0])
        grid.append(row)
    # outline: any non-white cell touching white (4-neighbour) becomes black
    out = [r[:] for r in grid]
    for y in range(ROWS):
        for x in range(COLS):
            if grid[y][x] == "1":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if not (0 <= nx < COLS and 0 <= ny < ROWS) or grid[ny][nx] == "1":
                    out[y][x] = "2"
                    break
    # pompoms on the hat tips (too small to survive the shrink on their own)
    pom = ((2, 17), (2, 18), (3, 17), (3, 18), (3, 25), (3, 26), (4, 25), (4, 26))
    for (y, x) in pom:
        out[y][x] = "9"
    for (y, x) in pom:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            if out[y + dy][x + dx] == "1":
                out[y + dy][x + dx] = "2"
    # Habbi's pupils: the dark centre of each green eye cluster
    for x0, x1 in ((22, 30), (30, 38)):
        cells = [(y, x) for y in range(ROWS) for x in range(x0, x1) if out[y][x] == "6"]
        if cells:
            cy = round(sum(c[0] for c in cells) / len(cells))
            cx = round(sum(c[1] for c in cells) / len(cells))
            out[cy][cx] = "3"
    # Habbi's belly: one of his painted stripes shrinks to a brown line across the tan; keep it tan
    for x in (27, 28, 29):
        if out[22][x] == "4":
            out[22][x] = "5"
    # Parky (the left cat) is a black cat: her browns become black
    for y in range(ROWS):
        for x in range(22):
            if out[y][x] in ("3", "4"):
                out[y][x] = "2"
    return out


def main():
    img = compose()
    grid = grid_from(img)
    (ROOT / ".tmp").mkdir(exist_ok=True)
    img.convert("RGB").save(ROOT / ".tmp/pixel-source.png")
    prev = Image.new("RGB", (COLS, ROWS))
    for y, row in enumerate(grid):
        for x, k in enumerate(row):
            prev.putpixel((x, y), RGB[k])
    prev.resize((COLS * 16, ROWS * 16), Image.NEAREST).save(ROOT / ".tmp/pixel-preview.png")
    used = {k for row in grid for k in row}
    pal = [{"key": k, "name": n, "hex": "#%02x%02x%02x" % c} for k, n, c in PALETTE if k in used]
    rows = ",\n    ".join('"' + "".join(r) + '"' for r in grid)
    js = (
        "/* Generated by tools/make_pixel_art.py — do not edit by hand. */\n"
        "window.PIXEL_ART = {\n"
        f"  cols: {COLS}, rows: {ROWS},\n"
        f"  palette: {pal!r},\n".replace("'", '"')
        + f"  grid: [\n    {rows}\n  ]\n}};\n"
    )
    (ROOT / "advent").mkdir(exist_ok=True)
    (ROOT / "advent/pixel-data.js").write_text(js, encoding="utf-8")
    print("used colours:", sorted(used))


if __name__ == "__main__":
    main()
