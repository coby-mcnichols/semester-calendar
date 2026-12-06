"""Put the Santa hat on Parky's and Habbi's sprites for door 2.

Writes assets/advent/xmas/<cat>-<pose>.png. Every output has the same canvas
(the sprite plus PAD pixels of headroom for the hat), so poses swap cleanly.
Run from the project root:  python tools/make_xmas_sprites.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
HAT = Image.open(ROOT / 'assets/advent/santa-hat.png').convert('RGBA')
OUT = ROOT / 'assets/advent/xmas'
CANVAS = (440, 520)   # every pose is pasted bottom-centred on this
# Where the middle of the brim sits on the hat image (fractions of its size).
BRIM = (0.36, 0.62)

# pose: (head centre x, head top y) in the original sprite's pixels, hat width, tilt degrees
# Both hats are mirrored (pompom at the back of the head, away from the face), so tilts lean left.
POSES = {
    'parky-neutral': (285, 90, 225, -10),
    'parky-open':    (285, 90, 225, -10),
    'parky-tilt':    (265, 96, 225, -8),
    'habbi-neutral': (245, 66, 210, -10),
    'habbi-open':    (240, 68, 210, -10),
    'habbi-excited': (228, 68, 210, -8),
    'habbi-tilt':    (243, 68, 210, -12),
    'habbi-run1':    (275, 74, 195, -4),
    'habbi-run2':    (280, 48, 195, -4),   # head sits higher in this frame; keeps the hat still on it
}


def hat(width, tilt, mirror=False):
    h = HAT.resize((width, round(width * HAT.height / HAT.width)), Image.LANCZOS)
    bx, by = BRIM[0] * h.width, BRIM[1] * h.height
    if mirror:
        h = h.transpose(Image.FLIP_LEFT_RIGHT)
        bx = h.width - bx
    r = h.rotate(tilt, resample=Image.BICUBIC, expand=True)
    # where the brim point ended up after rotating about the centre
    import math
    a = math.radians(-tilt)
    cx, cy = h.width / 2, h.height / 2
    dx, dy = bx - cx, by - cy
    rx = dx * math.cos(a) - dy * math.sin(a) + r.width / 2
    ry = dx * math.sin(a) + dy * math.cos(a) + r.height / 2
    return r, rx, ry


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (hx, hy, w, tilt) in POSES.items():
        sprite = Image.open(ROOT / f'assets/{name}.png').convert('RGBA')
        canvas = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
        ox = (CANVAS[0] - sprite.width) // 2
        oy = CANVAS[1] - sprite.height
        canvas.alpha_composite(sprite, (ox, oy))
        r, rx, ry = hat(w, tilt, mirror=True)
        canvas.alpha_composite(r, (round(ox + hx - rx), round(oy + hy - ry)))
        canvas.save(OUT / f'{name}.png', optimize=True)
        print('wrote', name)


if __name__ == '__main__':
    main()
