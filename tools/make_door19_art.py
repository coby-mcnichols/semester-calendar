"""Cut door 19's sprites (the race) out of her sheets in assets/advent/door19/src/.

Her sheets, by file number:
   1 the cockpit (steering, damage, smoke)      2 the cars from behind, the spin, debris
   3 ground tiles (oil, ice)                    4 track props, angled (not used: 6 is the same, flat)
   5 Christmas decorations                      6 track props: tyres, barriers, stands, marshals, gantries
   7 the sky, mountains, hills, trees, walls    8 smoke, dust, sparks, debris, explosions
   9 flags and the start lights                10 the HUD
  11 Coby and Melka the drivers                12 the podium
  13 Coby and Melka the cheerleaders           14 top-down road tiles (not used)
  15 the pit crew                              16 the pit stop (a gif)

Each animation becomes one horizontal strip, every frame in a cell of the same size, so the
frames stay lined up (anchored at the bottom middle, or the middle, of the cell).
Writes:
    assets/advent/door19/<name>.webp     the strips
    advent/day19-race-atlas.js           window.D19_ATLAS = {name: {w, h, n, a: anchor b|c}}
    a contact sheet, to check the cuts by eye: pass a path as the first argument

Frames are cut four ways:
    box    one box; only the blobs whose middle is inside it are kept
    boxes  a list of those
    split  a band holding n things side by side: cut at the n-1 widest empty gaps
    grid   a box cut into n equal columns
The HUD pieces have her sample numbers (237, 1/8, 01:24.653 ...) painted out, so the game
can write the real ones in, and the dial needles taken off (the game draws its own).

Run from the project root:
    python tools/make_door19_art.py [contact.png]
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door19/src'
OUT = ROOT / 'assets/advent/door19'
ATLAS = ROOT / 'advent/day19-race-atlas.js'

B, C = 'b', 'c'
SHEETS = {}


def sheet(n):
    if n not in SHEETS:
        p = SRC / (f'{n}.gif' if n == 16 else f'{n}.webp')
        SHEETS[n] = np.array(Image.open(p).convert('RGBA'))
    return SHEETS[n]


def trim(a):
    m = a[..., 3] > 24
    if not m.any():
        return a[:1, :1]
    ys, xs = np.nonzero(m)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def box(n, b, keep_all=False):
    """The picture in box b on sheet n: blobs whose middle is in the box (so a neighbour's
    elbow poking in is left behind, and a bit of this one poking out is kept)."""
    a = sheet(n)
    H, W = a.shape[:2]
    x0, y0, x1, y1 = b
    if keep_all:
        return trim(a[y0:y1, x0:x1].copy())
    m = 40
    X0, Y0, X1, Y1 = max(0, x0 - m), max(0, y0 - m), min(W, x1 + m), min(H, y1 + m)
    sub = a[Y0:Y1, X0:X1].copy()
    lab, k = ndimage.label(ndimage.binary_dilation(sub[..., 3] > 24, iterations=2))
    keep = np.zeros(lab.shape, bool)
    for i, cm in enumerate(ndimage.center_of_mass(np.ones(lab.shape), lab, range(1, k + 1)), 1):
        cy, cx = cm[0] + Y0, cm[1] + X0
        if x0 <= cx < x1 and y0 <= cy < y1:
            keep |= lab == i
    sub[~keep, 3] = 0
    return trim(sub)


def split(n, band, count):
    """A band with `count` things side by side: cut at the count-1 widest empty gaps."""
    a = sheet(n)
    x0, y0, x1, y1 = band
    sub = a[y0:y1, x0:x1]
    on = (sub[..., 3] > 24).sum(0) > 0
    runs, s = [], None
    for i, v in enumerate(on):
        if not v and s is None:
            s = i
        if v and s is not None:
            runs.append((i - s, s, i)); s = None
    first = int(np.argmax(on)); last = len(on) - int(np.argmax(on[::-1]))
    runs = [r for r in runs if r[1] > first and r[2] < last]
    cuts = sorted([r for r in sorted(runs, reverse=True)[:count - 1]], key=lambda r: r[1])
    edges = [first] + [(r[1] + r[2]) // 2 for r in cuts] + [last]
    return [trim(sub[:, edges[i]:edges[i + 1]].copy()) for i in range(len(edges) - 1)]


def grid(n, b, count):
    x0, y0, x1, y1 = b
    w = (x1 - x0) / count
    return [box(n, (int(x0 + i * w), y0, int(x0 + (i + 1) * w), y1), keep_all=True) for i in range(count)]


def vcut(n, band, count, speck=0.01):
    """A band with `count` frames that touch or overlap: find each frame's middle (a 1-D
    k-means over where the ink is), then cut at the emptiest column between two middles,
    and drop the little specks of the neighbour that the cut leaves at the edges."""
    a = sheet(n)
    x0, y0, x1, y1 = band
    sub = a[y0:y1, x0:x1]
    mass = (sub[..., 3] > 24).sum(0).astype(float)
    xs = np.arange(len(mass))
    on = np.nonzero(mass)[0]
    c = np.linspace(on[0], on[-1], count)
    for _ in range(60):
        lab = np.argmin(np.abs(xs[:, None] - c[None, :]), 1)
        for k in range(count):
            m = mass[lab == k]
            if m.sum():
                c[k] = (xs[lab == k] * m).sum() / m.sum()
    c.sort()
    edges = [int(on[0])]
    for k in range(count - 1):
        lo = int(c[k] + (c[k + 1] - c[k]) * 0.25); hi = int(c[k] + (c[k + 1] - c[k]) * 0.75)
        edges.append(lo + int(np.argmin(mass[lo:hi + 1])))
    edges.append(int(on[-1]) + 1)
    return [clean(trim(sub[:, edges[i]:edges[i + 1]].copy()), speck) for i in range(count)]


def cuts(n, ys, edges):
    """Hard cuts between the given x edges, for pictures that touch."""
    return [box(n, (edges[i], ys[0], edges[i + 1], ys[1]), keep_all=True) for i in range(len(edges) - 1)]


def blobs(n, band, minarea=1500, dil=3):
    """The things in a band, left to right: each big blob is one, and each small blob (a
    spark, a pompom string, a speck of debris) joins the big blob nearest it."""
    a = sheet(n)
    x0, y0, x1, y1 = band
    sub = a[y0:y1, x0:x1]
    lab, k = ndimage.label(ndimage.binary_dilation(sub[..., 3] > 24, iterations=dil))
    lab[sub[..., 3] <= 24] = 0
    objs = ndimage.find_objects(lab)
    areas = ndimage.sum(np.ones(lab.shape), lab, range(1, k + 1))
    big = [i for i in range(k) if areas[i] >= minarea and objs[i] is not None]
    owner = {}
    for i in range(k):
        if objs[i] is None:
            continue
        if i in big:
            owner[i] = i
            continue
        sy, sx = objs[i]
        cx, cy = (sx.start + sx.stop) / 2, (sy.start + sy.stop) / 2
        def dist(j):
            ty, tx = objs[j]
            dx = max(tx.start - cx, 0, cx - tx.stop)
            dy = max(ty.start - cy, 0, cy - ty.stop)
            return dx * dx + dy * dy
        owner[i] = min(big, key=dist)
    out = []
    for j in sorted(big, key=lambda j: objs[j][1].start):
        f = sub.copy()
        mine = np.isin(lab, [i + 1 for i, o in owner.items() if o == j])
        f[~mine, 3] = 0
        out.append(trim(f))
    return out


# ---------------- the HUD: paint out her sample numbers, take the needles off ----------------
def paint(a, rects, at):
    """Fill each rect (sheet coords, made relative by `at`) with the colour found at its own
    top-left inside corner, i.e. the panel's colour there."""
    ox, oy = at
    for x0, y0, x1, y1, sx, sy in rects:
        col = a[sy - oy, sx - ox].copy()
        a[y0 - oy:y1 - oy, x0 - ox:x1 - ox, :3] = col[:3]
    return a


def unneedle(a, at, centre, r):
    """Take the red needle and its hub off a dial: red pixels near the middle become the face."""
    ox, oy = at
    cx, cy = centre[0] - ox, centre[1] - oy
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    near = (xx - cx) ** 2 + (yy - cy) ** 2 < r * r
    R, G, Bc = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    red = (R > 120) & (R > G + 50) & (R > Bc + 50)
    face = a[cy + 40, cx - 60].copy()
    sel = near & red
    sel = ndimage.binary_dilation(sel, iterations=3) & near & (a[..., 3] > 0)
    # keep the white tick marks and numbers that the dilation reached
    white = (R > 180) & (G > 180) & (Bc > 180)
    sel &= ~white
    a[sel, :3] = face[:3]
    return a


def hud(name, b, fix):
    a = sheet(10)[b[1]:b[3], b[0]:b[2]].copy()
    return trim(fix(a, (b[0], b[1])))


HUD = {
    'hud-speedo': ((16, 11, 413, 369), lambda a, at: paint(unneedle(a, at, (215, 206), 130),
                                                          [(140, 300, 292, 352, 138, 330)], at)),
    'hud-rpm': ((419, 22, 769, 341), lambda a, at: unneedle(a, at, (593, 199), 125)),
    'hud-gear': ((780, 94, 934, 314), lambda a, at: paint(a, [(806, 168, 908, 292, 806, 170)], at)),
    'hud-pos': ((949, 20, 1222, 186), lambda a, at: paint(a, [(966, 84, 1204, 170, 966, 86)], at)),
    'hud-lap': ((1240, 20, 1511, 186), lambda a, at: paint(a, [(1256, 84, 1496, 170, 1256, 86)], at)),
    'hud-timer': ((990, 196, 1511, 360), lambda a, at: paint(a, [(1110, 212, 1494, 274, 1110, 214),
                                                                 (1212, 284, 1494, 342, 1204, 300)], at)),
    'hud-bars': ((945, 537, 1191, 753), lambda a, at: paint(a, [(1030, 560, 1172, 600, 1031, 561),
                                                                (1030, 625, 1172, 667, 1031, 626),
                                                                (1030, 690, 1172, 732, 1031, 691)], at)),
    'hud-boost': ((29, 384, 733, 505), lambda a, at: paint(a, [(120, 448, 700, 488, 121, 449)], at)),
}

# ---------------- everything else: name -> (frames, anchor) ----------------
def red_blue(i, top):
    x0, y0, x1, y1 = [[21, 24, 211, 240], [237, 27, 431, 240], [450, 28, 660, 240], [690, 27, 892, 240],
                      [913, 27, 1084, 240], [1111, 3, 1307, 240], [1318, 12, 1523, 240]][i]
    return box(2, (x0, 0, x1, 130) if top else (x0, 130, x1, 245))


CAR_ROWS = {'teal': 1, 'orange': 2, 'pink': 3, 'green': 4}
S2 = {
    1: [[21, 262, 211, 359], [237, 265, 431, 360], [451, 267, 660, 360], [690, 266, 892, 360], [913, 265, 1084, 358], [1111, 248, 1306, 359], [1318, 253, 1523, 358]],
    2: [[21, 382, 211, 478], [237, 386, 431, 478], [450, 388, 660, 478], [690, 386, 892, 478], [912, 386, 1084, 477], [1111, 370, 1306, 478], [1318, 374, 1523, 478]],
    3: [[21, 500, 211, 596], [237, 504, 431, 597], [450, 505, 660, 597], [690, 504, 892, 597], [913, 504, 1084, 595], [1111, 490, 1306, 597], [1318, 493, 1523, 596]],
    4: [[21, 619, 211, 715], [237, 624, 431, 716], [450, 625, 660, 716], [690, 624, 892, 716], [913, 624, 1084, 715], [1111, 608, 1307, 716], [1318, 608, 1523, 715]],
}


def boxes(n, bs):
    return [box(n, b) for b in bs]


def specs():
    S = {}
    # cockpit (1): straight x4, left x3, right x3, damage x4, smoke/sparks/boom/debris x4
    c1 = [[[10, 49, 376, 191], [394, 49, 760, 191], [778, 49, 1144, 191], [1162, 49, 1529, 191]],
          [[10, 252, 376, 393], [394, 252, 760, 393], [778, 252, 1144, 393], [1162, 252, 1529, 393]],
          [[10, 455, 376, 594], [394, 455, 760, 594], [778, 455, 1144, 594], [1162, 455, 1529, 594]],
          [[0, 600, 386, 820], [386, 600, 768, 820], [768, 600, 1150, 820], [1150, 600, 1536, 820]],
          [[0, 825, 389, 1024], [389, 825, 768, 1024], [768, 825, 1150, 1024], [1150, 825, 1536, 1024]]]
    S['cock'] = (boxes(1, c1[0]), B)
    S['cock-left'] = (boxes(1, c1[1][1:]), B)
    S['cock-right'] = (boxes(1, c1[2][1:]), B)
    S['cock-dmg'] = ([box(1, b, keep_all=True) for b in c1[3]], B)
    S['cock-fx'] = ([box(1, b, keep_all=True) for b in c1[4]], B)
    # cars (2): straight, turning x2, straight-alt, braking, smoking, wrecked
    S['car-red'] = ([red_blue(i, True) for i in range(7)], B)
    S['car-blue'] = ([red_blue(i, False) for i in range(7)], B)
    for k, r in CAR_ROWS.items():
        S['car-' + k] = (boxes(2, S2[r]), B)
    S['spin'] = (boxes(2, [[26, 763, 182, 845], [210, 764, 369, 844], [385, 759, 555, 850], [568, 754, 769, 855],
                           [780, 757, 973, 861], [990, 759, 1164, 860], [1177, 762, 1351, 855], [1364, 778, 1526, 860]]), B)
    S['puff'] = (vcut(2, (55, 890, 412, 1003), 3), B)
    S['bits'] = (boxes(2, [[590, 926, 706, 994], [716, 938, 790, 988], [828, 929, 911, 988], [969, 945, 1095, 994],
                           [1155, 923, 1228, 1000], [1274, 946, 1400, 994], [1417, 924, 1496, 1002]]), C)
    # ground (3): oil x2, ice x2
    S['oil'] = ([unasphalt(f) for f in boxes(3, [[652, 820, 857, 980], [873, 821, 1086, 980]])], C)
    S['ice'] = ([oval(f) for f in boxes(3, [[1104, 821, 1301, 979], [1316, 821, 1516, 980]])], C)
    # Christmas (5)
    S['xtree'] = (boxes(5, [[64, 37, 255, 255], [268, 36, 454, 255], [470, 35, 651, 254], [668, 35, 857, 255],
                            [871, 10, 1076, 255], [1095, 95, 1205, 250], [1218, 85, 1339, 252], [1348, 81, 1507, 252]]), B)
    S['wreath'] = (split(5, (25, 282, 1517, 425), 8), B)
    S['gift'] = (split(5, (25, 428, 1517, 582), 9), B)
    S['banner'] = (split(5, (25, 584, 1517, 699), 4), B)
    S['lights'] = (boxes(5, [[21, 715, 373, 818], [396, 715, 755, 818], [779, 715, 1136, 816], [1158, 715, 1522, 816]]), B)
    S['glow'] = (boxes(5, [[51, 831, 211, 1009], [252, 833, 444, 1009], [495, 843, 650, 1009], [688, 843, 830, 1009],
                           [860, 827, 1038, 1009], [1077, 827, 1231, 1009], [1265, 862, 1491, 1009]]), B)
    # track props (6)
    S['prop'] = (boxes(6, [[15, 26, 248, 135], [265, 26, 490, 135], [508, 38, 703, 134], [721, 38, 926, 132],
                           [942, 38, 1221, 134], [1240, 38, 1520, 138],
                           [13, 166, 236, 325], [486, 166, 701, 325], [719, 166, 930, 325], [951, 210, 1119, 322],
                           [1134, 186, 1284, 321], [1298, 212, 1385, 318], [1392, 239, 1461, 317]]), B)
    S['chevron'] = (boxes(6, [[30, 358, 226, 483], [275, 358, 478, 481], [525, 365, 672, 481], [718, 361, 850, 481]]), B)
    S['stand'] = (boxes(6, [[15, 504, 359, 687], [387, 535, 719, 687], [737, 504, 931, 689], [960, 515, 1149, 690]]), B)
    S['marshal'] = (boxes(6, [[1176, 572, 1274, 689], [1296, 575, 1396, 688], [1416, 572, 1518, 689]]), B)
    S['pitbox'] = (boxes(6, [[13, 712, 476, 854], [492, 703, 677, 856], [697, 728, 989, 856], [1005, 729, 1294, 856]]), B)
    S['post'] = (boxes(6, [[18, 889, 72, 1007], [115, 889, 201, 1007], [238, 886, 312, 1007], [359, 888, 441, 1007],
                           [784, 884, 899, 1007], [923, 901, 1072, 1006], [1103, 885, 1288, 1006], [1310, 894, 1522, 1006]]), B)
    # scenery (7): sky, clouds, mountains, far mountains, hills, tree line; then trackside bits
    S['sky'] = ([box(7, (8, 90, 1493, 160), keep_all=True)], B)
    S['clouds'] = ([box(7, (8, 169, 1493, 233), keep_all=True)], B)
    S['mount'] = ([box(7, (8, 233, 1493, 324), keep_all=True)], B)
    S['mount2'] = ([box(7, (8, 335, 1493, 388), keep_all=True)], B)
    S['hills'] = ([box(7, (8, 395, 1493, 451), keep_all=True)], B)
    S['treeline'] = ([box(7, (8, 462, 1493, 517), keep_all=True)], B)
    S['scenery'] = (cuts(7, (518, 593), [8, 97, 220, 330, 468, 603, 770, 845, 935, 1180, 1493]), B)
    S['side'] = (boxes(7, [[9, 608, 220, 672], [233, 614, 441, 672], [462, 614, 628, 672], [646, 608, 751, 672],
                           [758, 612, 844, 672], [863, 610, 1038, 672], [1059, 611, 1084, 672], [1238, 615, 1491, 672]]), B)
    S['wall'] = (boxes(7, [[8, 693, 409, 742], [422, 693, 793, 742]]), B)
    # effects (8): nine frames each
    for k, band in {'smoke': (0, 10, 1500, 182), 'dust': (0, 188, 1500, 336), 'sparks': (0, 342, 1500, 476),
                    'debris': (0, 480, 1500, 618), 'boom': (0, 620, 1500, 808), 'skid': (0, 838, 1500, 948)}.items():
        S['fx-' + k] = (vcut(8, band, 9, 0.03 if k in ('smoke', 'dust') else 0.01), C)
    # flags (9): three waving frames each
    S['flag-green'] = (blobs(9, (36, 20, 455, 171)), B)
    S['flag-yellow'] = (boxes(9, [[477, 25, 610, 169], [617, 30, 741, 169], [747, 30, 877, 167]]), B)
    S['flag-chequer'] = (vcut(9, (26, 190, 452, 342), 3), B)
    S['flag-white'] = (blobs(9, (902, 192, 1308, 342)), B)
    S['flag-blue'] = (boxes(9, [[1330, 27, 1463, 169], [1472, 30, 1598, 169], [1606, 30, 1738, 168]]), B)
    S['gantry'] = (boxes(9, [[14, 548, 304, 663], [318, 549, 601, 661], [613, 549, 881, 659], [896, 548, 1167, 659],
                             [1181, 548, 1463, 660], [1477, 548, 1754, 659], [353, 711, 663, 842], [688, 711, 1018, 842]]), B)
    S['finish'] = (boxes(9, [[1052, 720, 1319, 844]]), B)
    S['sign-pit'] = (boxes(9, [[1545, 730, 1748, 827]]), C)
    # HUD (10), the bits that need no painting
    S['hud-icons'] = (boxes(10, [[770, 394, 1005, 496], [1046, 394, 1293, 496], [1361, 378, 1501, 507]]), C)
    S['hud-banner'] = (boxes(10, [[716, 797, 972, 874], [985, 797, 1240, 874], [1249, 797, 1520, 874]]), C)
    S['hud-trophy'] = (boxes(10, [[501, 765, 688, 900]]), C)
    S['hud-lights'] = (boxes(10, [[19, 924, 259, 1005], [270, 924, 508, 1005], [520, 924, 758, 1005],
                                  [769, 924, 1004, 1005], [1017, 924, 1252, 1005], [1264, 924, 1515, 1005]]), C)
    S['hud-flags'] = (boxes(10, [[17, 774, 234, 891]]), C)
    # drivers (11): front, side, back, other side, front, cheer x2, happy, arms crossed, sad, facepalm, shout;
    # then helmet under arm, helmet up, helmet going on, helmet on, champagne, trophy x2, flag
    S['coby'] = (boxes(11, [[28, 70, 125, 257], [146, 72, 237, 256], [257, 72, 342, 256], [363, 72, 453, 256],
                            [481, 72, 574, 256]]) + vcut(11, (585, 22, 834, 258), 2, 0.06)
                 + boxes(11, [[837, 73, 949, 256], [990, 75, 1081, 252], [1105, 42, 1199, 254], [1228, 78, 1340, 254],
                              [1352, 35, 1499, 255]]) + blobs(11, (10, 276, 1530, 494), 4000, 4), B)
    S['melka'] = (boxes(11, [[25, 560, 119, 751], [131, 565, 239, 751], [259, 565, 343, 749], [365, 565, 477, 748],
                             [502, 562, 594, 748]]) + vcut(11, (602, 518, 852, 750), 2, 0.06)
                  + boxes(11, [[859, 561, 975, 747], [1018, 562, 1110, 747], [1132, 532, 1226, 749], [1255, 562, 1353, 747],
                               [1374, 525, 1519, 748]]) + cuts(11, (765, 998), [12, 160, 318, 452, 585, 858, 1068, 1257, 1528]), B)
    # podium (12)
    S['podium'] = (boxes(12, [[22, 146, 231, 210], [278, 125, 486, 210], [536, 108, 745, 210], [793, 51, 1002, 210],
                              [1051, 20, 1261, 210], [1288, 10, 1532, 221]]), B)
    S['racer-blue'] = (boxes(12, [[531, 292, 599, 403], [624, 291, 701, 403], [708, 291, 800, 403], [817, 266, 885, 403], [902, 252, 1006, 403]]), B)
    S['racer-yellow'] = (boxes(12, [[1045, 292, 1111, 403], [1137, 291, 1214, 403], [1221, 291, 1312, 403], [1329, 266, 1397, 403], [1415, 253, 1518, 403]]), B)
    S['confetti'] = (boxes(12, [[1069, 891, 1197, 997], [1221, 895, 1360, 1006], [1378, 897, 1517, 1004]]), C)
    # cheerleaders (13): front, side, back, other side, front, cheer, cheer, hop, jump;
    # then run x4, kick, sign down, sign up, hug
    S['cheer-coby'] = (cuts(13, (10, 194), [20, 125, 205, 300, 405, 530, 680, 795, 930, 1110])
                       + cuts(13, (196, 368), [15, 130, 245, 375, 485, 650, 790, 980, 1110]), B)
    S['cheer-melka'] = (cuts(13, (378, 562), [15, 120, 208, 300, 420, 530, 680, 800, 935, 1110])
                        + cuts(13, (564, 744), [15, 140, 252, 370, 485, 650, 790, 975, 1110]), B)
    # pit crew (15)
    S['crew-m'] = (blobs(15, (14, 50, 903, 150)), B)       # idle x3, thumbs, point, wave, clipboard, point, thumbs, wave
    S['crew-work'] = (blobs(15, (14, 152, 903, 252)), B)    # run x3, tyre x3, jack, wheel gun, tape
    S['crew-f'] = (blobs(15, (14, 255, 903, 370)), B)
    S['crew-face-m'] = (blobs(15, (14, 785, 760, 892)), B)  # plain, plain, cheer, laugh, alarm, sweat, facepalm, thumbs
    S['crew-face-f'] = (cuts(15, (896, 1006), [14, 102, 192, 288, 390, 480, 572, 666, 760]), B)
    S['crew-signs'] = (cuts(15, (592, 721), [16, 106, 196, 286, 368]) + boxes(15, [[379, 592, 444, 721], [465, 592, 543, 721], [560, 592, 627, 721], [640, 592, 709, 721], [724, 592, 793, 721]]), B)   # PIT, ->, >>, go, X, LAP, P1, IN, OUT
    S['crew-tools'] = (blobs(15, (14, 432, 880, 526)), B)
    S['crew-fx'] = (boxes(15, [[822, 592, 902, 690], [903, 592, 980, 690], [982, 612, 1064, 690], [1066, 608, 1166, 690], [1174, 612, 1270, 690], [1282, 604, 1373, 692], [1385, 606, 1447, 678], [1458, 610, 1530, 686]]), C)
    S['pit-wall'] = (boxes(15, [[942, 52, 1343, 335], [1354, 98, 1531, 330]]), B)
    S['pit-box'] = (boxes(15, [[897, 435, 1105, 524]]), C)
    S['pit-lane'] = (blobs(15, (781, 795, 1528, 856)), C)
    # the pit stop gif (16)
    g = Image.open(SRC / '16.gif')
    frames = []
    for i in range(g.n_frames):
        g.seek(i)
        frames.append(np.array(g.convert('RGBA')))
    S['pitstop'] = (frames, C)
    return S


NO_CLEAN = {'fx-smoke', 'fx-dust', 'fx-sparks', 'fx-debris', 'fx-boom', 'fx-skid', 'confetti', 'puff', 'bits',
            'crew-fx', 'pitstop', 'sky', 'clouds', 'mount', 'mount2', 'hills', 'treeline'}


def clean(f, speck=0.06):
    """Drop slivers of the neighbouring picture: small blobs touching the left or right edge."""
    m = f[..., 3] > 24
    lab, k = ndimage.label(ndimage.binary_dilation(m, iterations=2))
    if k < 2:
        return f
    lab[~m] = 0
    areas = ndimage.sum(np.ones(lab.shape), lab, range(1, k + 1))
    big = areas.max()
    f = f.copy()
    for i, (sl, ar) in enumerate(zip(ndimage.find_objects(lab), areas), 1):
        if sl is None or ar >= big * speck:
            continue
        if sl[1].start <= 1 or sl[1].stop >= f.shape[1] - 1:
            f[lab == i, 3] = 0
    return trim(f)


def anchor_of(f, anchor, whole):
    """The point frames are lined up on: the middle and the bottom of the main body (its
    biggest blob), so a pompom or a puff of smoke off to one side doesn't make it jump."""
    m = f[..., 3] > 24
    if whole:
        ys, xs = np.nonzero(m)
        return int(np.median(xs)), (int(ys.max()) if anchor == B else int(np.median(ys)))
    lab, k = ndimage.label(ndimage.binary_dilation(m, iterations=2))
    lab[~m] = 0
    if k == 0:
        return f.shape[1] // 2, f.shape[0] // 2
    areas = ndimage.sum(np.ones(lab.shape), lab, range(1, k + 1))
    ys, xs = np.nonzero(lab == int(np.argmax(areas)) + 1)
    return int(np.median(xs)), (int(ys.max()) + 1 if anchor == B else int(np.median(ys)))


def strip(frames, anchor, name=''):
    if len(frames) > 1 and name not in NO_CLEAN:
        frames = [clean(f) for f in frames]
    whole = name in NO_CLEAN
    anc = [anchor_of(f, anchor, whole) for f in frames]
    half = max(max(ax, f.shape[1] - ax) for f, (ax, ay) in zip(frames, anc))
    up = max(ay for ax, ay in anc)
    down = max(f.shape[0] - ay for f, (ax, ay) in zip(frames, anc))
    if anchor == C:
        up = down = max(up, down)
    w, h = 2 * half, up + down
    out = np.zeros((h, w * len(frames), 4), np.uint8)
    for i, (f, (ax, ay)) in enumerate(zip(frames, anc)):
        fh, fw = f.shape[:2]
        x, y = i * w + half - ax, up - ay
        out[y:y + fh, x:x + fw] = np.maximum(out[y:y + fh, x:x + fw], f)
    return out, w, h, (down if anchor == B else 0)


def unasphalt(f):
    """The oil puddle without the square of road it was drawn on."""
    f = f.copy()
    r, g, b = [f[..., i].astype(int) for i in range(3)]
    keep = (np.maximum(np.maximum(r, g), b) < 70) | (b - r > 22)
    h, w = keep.shape
    mh, mw = int(h * 0.09), int(w * 0.09)        # the tile's dashed edge
    keep[:mh] = keep[-mh:] = False
    keep[:, :mw] = keep[:, -mw:] = False
    keep = ndimage.binary_opening(keep, iterations=1)
    keep = ndimage.binary_dilation(keep, iterations=1)
    f[..., 3] = np.where(keep, f[..., 3], 0)
    return trim(f)


def oval(f):
    """The ice tile, made into a soft-edged patch."""
    f = f.copy()
    h, w = f.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    d = ((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2
    a = np.clip((1 - d) / 0.25, 0, 1)
    f[..., 3] = (f[..., 3] * a).astype(np.uint8)
    return f


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    S = specs()
    for k, (b, fix) in HUD.items():
        S[k] = ([hud(k, b, fix)], C)
    atlas, sheets = {}, []
    for name, (frames, anchor) in S.items():
        a, w, h, by = strip(frames, anchor, name)
        Image.fromarray(a).save(OUT / f'{name}.webp', quality=90, alpha_quality=100, method=4)
        atlas[name] = {'w': int(w), 'h': int(h), 'n': len(frames), 'a': anchor}
        if by:
            atlas[name]['by'] = int(by)
        sheets.append((name, a, w))
    ATLAS.write_text('/* made by tools/make_door19_art.py: each sprite strip\'s frame size and count */\n'
                     'window.D19_ATLAS = ' + json.dumps(atlas, separators=(',', ':')) + ';\n')
    print(len(atlas), 'strips')
    if len(sys.argv) > 1:
        # contact sheet: each strip scaled to 70px high, frame edges marked
        rows, W = [], 1800
        for name, a, w in sheets:
            im = Image.fromarray(a)
            s = 70 / im.height
            im = im.resize((max(1, int(im.width * s)), 70))
            rows.append((name, im, w * s))
        H = sum(80 for _ in rows)
        cs = Image.new('RGBA', (W, H), (70, 90, 110, 255))
        d = ImageDraw.Draw(cs)
        y = 0
        for name, im, fw in rows:
            cs.alpha_composite(im.crop((0, 0, min(im.width, W - 150), 70)), (150, y + 5))
            d.text((4, y + 30), name, fill=(255, 255, 0))
            x = 150
            while x < min(W, 150 + im.width):
                d.line([(x, y + 5), (x, y + 75)], fill=(255, 0, 255))
                x += fw
            y += 80
        cs.convert('RGB').save(sys.argv[1])


if __name__ == '__main__':
    main()
