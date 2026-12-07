"""Cut door 18's sprites (the visa boss rush) out of her sheets in assets/advent/door18-boss/src/.

Each animation becomes one horizontal strip, every frame in a cell of the same size, so the
frames stay lined up (anchored at the bottom middle, or the middle, of the cell).
Writes:
    assets/advent/door18-boss/<name>.webp     the strips
    advent/day18-boss-atlas.js                 window.D18_ATLAS = {name: {w, h, n, a: anchor b|c}}
    (scratchpad) contact sheet, to check the cuts by eye: pass a path as the first argument

A box keeps only the blobs that sit mostly inside it, so bits of neighbouring frames are
dropped; the dark name labels on her sheets are dropped too.
'split' boxes are a row of small things: each blob, left to right, is one frame.

Run from the project root:
    python tools/make_door18_boss_art.py [contact.png]
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/advent/door18-boss/src'
OUT = ROOT / 'assets/advent/door18-boss'
ATLAS = ROOT / 'advent/day18-boss-atlas.js'

B = 'b'   # anchor: bottom middle
C = 'c'   # anchor: middle

# name: (sheet, anchor, boxes)  or  (sheet, anchor, 'split', box[, count])
SPRITES = {
    # ---- Coby ----
    'coby-idle':   ('coby', B, [(15, 10, 164, 205), (352, 16, 495, 205), (191, 16, 333, 205)]),
    'coby-oh':     ('coby', B, [(512, 10, 665, 202)]),
    'coby-run':    ('coby', B, [(830, 28, 982, 201), (1000, 28, 1149, 198), (1156, 19, 1316, 201), (1327, 19, 1479, 199)]),
    'coby-jump':   ('coby', B, [(138, 226, 280, 389), (293, 225, 431, 368), (435, 246, 576, 375)]),
    'coby-shoot':  ('coby', B, [(725, 266, 866, 404)]),
    'coby-up':     ('coby', B, [(926, 257, 1050, 402)]),
    'coby-down':   ('coby', B, [(1088, 253, 1200, 413)]),
    'coby-duck':   ('coby', B, [(15, 282, 134, 405)]),
    'coby-crawl':  ('coby', B, [(1294, 271, 1444, 391)]),
    'coby-dash':   ('coby', B, [(8, 431, 218, 559), (226, 450, 450, 559)]),
    'coby-hurt':   ('coby', B, [(474, 431, 629, 568), (650, 422, 813, 572)]),
    'coby-dizzy':  ('coby', B, [(824, 425, 958, 575)]),
    'coby-ghost':  ('coby', C, [(1001, 412, 1115, 540)]),
    'coby-dead':   ('coby', B, [(1053, 500, 1230, 582)]),
    'coby-special': ('coby', B, [(1232, 408, 1494, 584)]),
    'coby-yay':    ('coby', B, [(6, 564, 157, 747)]),
    'coby-cocoa':  ('coby', B, [(174, 591, 331, 747)]),
    'heart-s':     ('coby', C, [(353, 652, 415, 688)]),
    'heart':       ('coby', C, [(430, 643, 517, 695)]),
    'heart-m':     ('coby', C, [(538, 635, 644, 699)]),
    'heart-big':   ('coby', C, [(655, 625, 790, 707)]),
    'heart-super': ('coby', C, [(796, 590, 975, 742)]),
    'heart-pop':   ('coby', C, [(980, 600, 1100, 715), (1110, 625, 1214, 712), (1215, 615, 1328, 714), (1337, 599, 1486, 727)]),

    # ---- Anti-Parky (faces right) ----
    'parky-idle':  ('parky', C, [(18, 11, 189, 141), (415, 9, 600, 141), (622, 8, 817, 141), (216, 9, 395, 143)]),
    'parky-mad':   ('parky', C, [(828, 9, 1028, 140), (1256, 9, 1459, 140), (1035, 8, 1237, 140)]),
    'parky-fly':   ('parky', C, [(206, 163, 377, 297), (396, 161, 569, 299), (579, 161, 745, 291)]),
    'parky-move':  ('parky', C, [(758, 160, 920, 295), (943, 158, 1110, 287)]),
    'parky-rise':  ('parky', C, [(1120, 152, 1290, 304)]),
    'parky-dive':  ('parky', C, [(1313, 163, 1473, 320)]),
    'parky-yell':  ('parky', C, [(7, 312, 188, 457)]),
    'parky-bomb':  ('parky', C, [(197, 303, 373, 461), (383, 306, 538, 487), (552, 305, 718, 501)]),
    'parky-dash':  ('parky', C, [(914, 309, 1152, 473), (1170, 334, 1448, 479)]),
    'parky-hurt':  ('parky', C, [(0, 480, 146, 593), (147, 480, 297, 598), (309, 483, 470, 599)]),
    'parky-fall':  ('parky', C, [(667, 495, 838, 599), (837, 481, 1001, 599), (1015, 500, 1158, 600)]),
    'parky-angel': ('parky', C, [(1355, 483, 1497, 612)]),
    'bomb':        ('parky', C, [(403, 633, 455, 708)]),
    'boom':        ('parky', C, 'split', (458, 615, 765, 710)),
    'poof':        ('parky', C, [(767, 612, 860, 706)]),
    'prop':        ('parky', C, [(878, 633, 995, 678)]),

    # ---- Anti-Habbi (faces right) ----
    'habbi-idle':  ('habbi', C, [(7, 32, 126, 137), (133, 32, 247, 138), (249, 33, 355, 136), (361, 33, 466, 134)]),
    'habbi-mad':   ('habbi', C, [(745, 34, 853, 140), (858, 31, 968, 138), (973, 31, 1086, 137)]),
    'habbi-grin':  ('habbi', C, [(1135, 34, 1243, 140), (1254, 32, 1362, 138), (1373, 32, 1483, 140)]),
    'habbi-fly':   ('habbi', C, [(774, 180, 931, 264), (958, 178, 1106, 257), (1130, 177, 1279, 255), (1307, 177, 1463, 254)]),
    'habbi-stretch': ('habbi', C, [(12, 460, 162, 532), (164, 463, 299, 522), (312, 453, 454, 517)]),
    'habbi-windup': ('habbi', C, [(485, 462, 601, 529), (613, 462, 731, 530), (735, 461, 846, 532), (856, 443, 965, 534)]),
    'habbi-dash':  ('habbi', C, [(989, 462, 1139, 528), (1144, 463, 1256, 526), (1259, 461, 1376, 526), (1383, 464, 1498, 521)]),
    'habbi-skid':  ('habbi', C, [(461, 566, 588, 632), (601, 556, 710, 632), (717, 555, 835, 633), (850, 558, 953, 635)]),
    'habbi-dive':  ('habbi', C, [(998, 562, 1128, 626), (1129, 554, 1231, 629), (1249, 557, 1344, 634), (1353, 567, 1491, 644)]),
    'habbi-hurt':  ('habbi', C, [(4, 676, 97, 748), (97, 673, 179, 748)]),
    'habbi-dead':  ('habbi', C, [(537, 682, 627, 743), (630, 690, 727, 744), (731, 666, 831, 745)]),

    # ---- Anti-Cougar (faces right; never the big round cute eyes) ----
    'cougar-idle': ('cougar', C, [(32, 23, 166, 119), (196, 23, 327, 119)]),
    'cougar-sweet': ('cougar', C, [(353, 23, 484, 119), (508, 23, 636, 119)]),
    'cougar-grin': ('cougar', C, [(1161, 23, 1295, 119), (1322, 23, 1452, 119)]),
    'cougar-fly':  ('cougar', C, [(667, 139, 804, 236), (830, 139, 972, 237), (999, 140, 1141, 237), (1173, 139, 1312, 237)]),
    'cougar-hop':  ('cougar', C, [(346, 253, 457, 350), (493, 252, 606, 354), (906, 255, 1020, 352), (1053, 259, 1161, 359)]),
    'cougar-fade': ('cougar', C, [(500, 377, 615, 452), (633, 375, 740, 453)]),
    'cougar-show': ('cougar', C, [(923, 376, 1039, 452), (1062, 376, 1172, 453)]),
    'cougar-alert': ('cougar', C, [(28, 465, 151, 548), (314, 459, 465, 549)]),
    'cougar-pounce': ('cougar', C, [(632, 462, 811, 540), (847, 473, 1033, 542)]),
    'paw':         ('cougar', C, [(1098, 486, 1185, 531)]),
    'cougar-hurt': ('cougar', C, [(28, 561, 144, 644), (191, 562, 303, 645)]),
    'cougar-fall': ('cougar', C, [(340, 561, 444, 634), (485, 567, 592, 641), (632, 568, 737, 639)]),
    'cougar-angel': ('cougar', C, [(1348, 544, 1464, 650)]),

    # ---- the three forms (the boss you shoot) ----
    'f1-idle':   ('forms', B, [(99, 30, 212, 146)]),
    'f1-angry':  ('forms', B, [(212, 30, 326, 146)]),
    'f1-laugh':  ('forms', B, [(324, 30, 425, 146)]),
    'f1-hurt':   ('forms', B, [(425, 30, 529, 146)]),
    'f1-windup': ('forms', B, [(536, 30, 648, 147)]),
    'f1-stamp':  ('forms', B, [(643, 29, 773, 147)]),
    'f1-enter':  ('forms', B, [(764, 26, 905, 146)]),
    'f1-twist':  ('forms', B, [(898, 24, 988, 146)]),
    'f2-idle':   ('forms', B, [(98, 182, 212, 286)]),
    'f2-angry':  ('forms', B, [(212, 182, 321, 286)]),
    'f2-glitch': ('forms', B, [(318, 182, 425, 286)]),
    'f2-hurt':   ('forms', B, [(425, 182, 532, 286)]),
    'f2-windup': ('forms', B, [(532, 182, 634, 286)]),
    'f2-type':   ('forms', B, [(634, 182, 760, 286)]),
    'f2-enter':  ('forms', B, [(760, 182, 905, 286)]),
    'f2-twist':  ('forms', B, [(905, 192, 985, 286)]),
    'f3-idle':   ('forms', B, [(91, 317, 205, 428)]),
    'f3-angry':  ('forms', B, [(205, 317, 310, 428)]),
    'f3-laugh':  ('forms', B, [(310, 317, 415, 428)]),
    'f3-hurt':   ('forms', B, [(415, 317, 527, 428)]),
    'f3-windup': ('forms', B, [(527, 317, 634, 428)]),
    'f3-tornado': ('forms', B, [(634, 317, 770, 428)]),
    'f3-enter':  ('forms', B, [(770, 317, 886, 428)]),
    'f3-final':  ('forms', B, [(886, 317, 1004, 428)]),
    # their attacks
    'paper':     ('forms', C, 'split', (5, 495, 157, 533), 4),
    'paperspin': ('forms', C, 'split', (165, 493, 267, 533), 2),
    'clip':      ('forms', C, 'split', (270, 495, 390, 533), 3),
    'stack':     ('forms', B, 'split', (400, 486, 548, 535), 4),
    'money':     ('forms', C, 'split', (555, 495, 692, 533), 4),
    'stamp':     ('forms', B, 'split', (705, 495, 832, 536), 3),
    'rejected':  ('forms', C, [(885, 488, 997, 537)]),
    'ink':       ('forms', C, [(1008, 486, 1095, 537)]),
    'spinner':   ('forms', C, 'split', (12, 564, 142, 606), 4),
    'cursor':    ('forms', C, 'split', (168, 566, 297, 606), 4),
    'error':     ('forms', C, [(430, 564, 522, 606)]),
    'field':     ('forms', C, 'split', (535, 566, 680, 606), 3),
    'keyboard':  ('forms', C, 'split', (680, 567, 862, 606), 3),
    'dollar':    ('forms', C, 'split', (16, 628, 142, 684), 3),
    'bank':      ('forms', C, 'split', (140, 628, 306, 688), 4),
    'calc':      ('forms', C, 'split', (308, 628, 452, 688), 3),
    'tornado':   ('forms', B, 'split', (462, 626, 642, 692), 4),
    'bigstamp':  ('forms', B, 'split', (645, 628, 832, 692), 3),
    'cloudpuff': ('forms', B, 'split', (8, 698, 202, 748), 3),
    'confetti':  ('forms', C, [(950, 698, 1106, 748)]),
    'coins':     ('forms', C, [(612, 698, 762, 748)]),

    # ---- the big faces behind (dodge phases) ----
    'face1':     ('paperman2', B, [(7, 3, 376, 208), (391, 3, 760, 207), (775, 4, 1143, 207), (1160, 4, 1527, 207)]),
    'face1-talk': ('paperman2', B, [(9, 227, 372, 462), (394, 227, 757, 462), (775, 230, 1131, 482)]),
    'face1-spit': ('paperman2', B, [(1149, 228, 1530, 492)]),
        'face1-dead': ('faces', B, [(277, 150, 450, 252)]),
    'hand1-open':  ('paperman2', C, [(22, 485, 289, 662)]),
    'hand1-fist':  ('paperman2', C, [(615, 511, 796, 661)]),
    'hand1-point': ('paperman2', C, [(1026, 534, 1260, 657)]),
    'hand1-grab':  ('paperman2', C, [(24, 683, 281, 862)]),
    'hand1-slam':  ('paperman2', B, [(618, 691, 1040, 868)]),
    'face2':     ('computer', B, [(19, 9, 391, 261), (408, 11, 767, 260), (779, 9, 1135, 259)]),
    'face2-glitch': ('computer', B, [(1147, 9, 1518, 261)]),
    'face2-laugh': ('computer', B, [(20, 299, 315, 501), (329, 296, 624, 500), (628, 291, 915, 517)]),
    'face2-spit': ('computer', B, [(944, 288, 1350, 517)]),
    'face2-error': ('faces', B, [(585, 267, 757, 389)]),
    'face2-dead': ('faces', B, [(15, 393, 276, 483)]),
    'glitch':    ('computer', C, [(1373, 356, 1512, 410), (1432, 445, 1494, 489)]),
    'hand2-open':  ('computer', C, [(5, 534, 295, 749)]),
    'hand2-fist':  ('computer', C, [(306, 567, 521, 719)]),
    'hand2-point': ('computer', C, [(549, 564, 828, 714)]),
    'hand2-grab':  ('computer', C, [(841, 549, 1108, 719)]),
    'hand2-slam':  ('computer', B, [(1120, 560, 1527, 738)]),
    'face3':     ('faces', B, [(3, 495, 195, 625)]),
    'face3-laugh': ('faces', B, [(200, 495, 368, 626)]),
    'face3-throw': ('faces', B, [(364, 470, 560, 625), (560, 470, 744, 625)]),
    'face3-open': ('faces', B, [(738, 499, 922, 623), (922, 500, 1120, 628)]),
    'face3-dead': ('faces', B, [(210, 637, 420, 741)]),
    'bag':       ('faces', C, [(798, 651, 874, 719)]),
    'coin':      ('faces', C, [(735, 668, 790, 716)]),
    'calc2':     ('faces', C, [(882, 657, 953, 722)]),

    # ---- defeats: shocked ... boom, then the APPROVED stamp ----
    'd1':        ('dead-i129f', B, [(22, 25, 290, 258), (302, 33, 589, 258), (602, 35, 858, 258), (869, 28, 1124, 258),
                                    (1133, 33, 1397, 255), (1407, 25, 1677, 258), (1685, 16, 1989, 256)]),
    'd1-end':    ('dead-i129f', B, [(14, 347, 286, 565), (299, 394, 566, 575), (578, 405, 818, 572), (827, 392, 1110, 576)]),
    'd1-ok':     ('dead-i129f', B, [(1095, 322, 1362, 576), (1369, 357, 1679, 578), (1687, 351, 1989, 574)]),
    'd2':        ('dead-ds160', B, [(50, 92, 300, 311), (323, 114, 566, 311), (583, 116, 820, 310), (841, 113, 1086, 311),
                                    (1109, 113, 1355, 323), (1379, 92, 1645, 311), (1669, 91, 1933, 317), (20, 410, 218, 561)]),
    'd2-end':    ('dead-ds160', B, [(229, 408, 362, 560), (373, 413, 521, 562), (540, 447, 658, 553), (672, 417, 842, 561)]),
    'd2-ok':     ('dead-ds160', B, [(1382, 387, 1562, 562), (1569, 393, 1783, 564), (1794, 390, 1974, 562)]),
    'd3':        ('dead-i134', B, [(22, 63, 246, 302), (249, 85, 488, 302), (492, 82, 717, 301), (727, 75, 960, 302),
                                   (960, 74, 1191, 301), (1196, 63, 1455, 300), (1457, 63, 1713, 301), (1726, 63, 1979, 301)]),
    'd3-end':    ('dead-i134', B, [(22, 390, 242, 594), (258, 422, 476, 596), (492, 431, 612, 597), (680, 463, 890, 598)]),
    'd3-ok':     ('dead-i134', B, [(881, 356, 1114, 599), (1126, 389, 1391, 600), (1681, 389, 1986, 606)]),

    # ---- the world ----
    'moon':      ('sky', C, [(1223, 14, 1361, 152)]),
    'star':      ('sky', C, 'split', (1232, 160, 1492, 218), 5),
    'village':   ('sky', B, [(9, 217, 701, 328)]),
    'castle':    ('sky', B, [(715, 212, 987, 316)]),
    'mountain':  ('sky', B, [(998, 205, 1242, 315), (1242, 235, 1372, 315), (1377, 268, 1488, 315)]),
    'tree':      ('sky', B, [(13, 327, 142, 482), (151, 337, 259, 467), (272, 357, 354, 467)]),
    'lamp':      ('sky', B, [(695, 341, 772, 469), (794, 340, 871, 469)]),
    'chimney':   ('sky', B, [(1018, 360, 1090, 461), (1116, 344, 1196, 461), (1216, 333, 1305, 461), (1317, 334, 1400, 460)]),
    'gift':      ('sky', B, [(1102, 479, 1172, 549), (1205, 478, 1278, 548), (1305, 472, 1379, 543)]),
    'garland':   ('sky', C, [(401, 480, 591, 541)]),
    'cloud-ice': ('sky', B, [(12, 558, 342, 709), (363, 560, 557, 649), (570, 572, 680, 639), (698, 569, 796, 641)]),
    'cloud':     ('sky', B, [(818, 564, 935, 636), (960, 552, 1143, 645), (1164, 569, 1311, 644), (1336, 561, 1488, 660)]),
    'flake':     ('sky', C, [(465, 665, 526, 733), (559, 656, 637, 741), (684, 663, 748, 733)]),
    'shooting':  ('sky', C, [(789, 663, 917, 728), (952, 663, 1062, 729), (1089, 663, 1203, 721)]),
    'plane':     ('plane', C, [(579, 4, 1302, 131), (580, 133, 1312, 256), (580, 258, 1326, 383), (581, 385, 1325, 510), (581, 515, 1302, 647)]),
    'bubble':    ('bubble', C, [(39, 219, 253, 433), (765, 178, 986, 432), (996, 216, 1257, 429)]),
    'bubble-pop': ('bubble', C, [(1266, 186, 1525, 440), (1528, 186, 1760, 425), (1788, 225, 1952, 405)]),

    # ---- Melka, for the ending (faces right) ----
    'melka-idle': ('melka', B, [(18, 11, 182, 220), (209, 15, 364, 220), (389, 16, 541, 220), (565, 13, 716, 222)]),
    'melka-walk': ('melka', B, [(740, 16, 892, 222), (921, 16, 1076, 224), (1096, 16, 1251, 224), (1272, 11, 1435, 224)]),
    'melka-love': ('melka', B, [(24, 758, 181, 970), (220, 758, 380, 970), (418, 763, 570, 972), (593, 754, 785, 974),
                                (787, 755, 968, 974), (989, 744, 1218, 987), (1220, 734, 1475, 987)]),

    # ---- the screens ----
    'ui-title':   ('ui', C, [(13, 9, 559, 268)]),
    'ui-start':   ('ui', C, [(563, 19, 848, 204), (848, 19, 1132, 204)]),
    'ui-heart':   ('ui', C, [(1168, 56, 1245, 125), (1171, 145, 1240, 211)]),
    'ui-phase':   ('ui', C, [(565, 251, 853, 395), (879, 251, 1181, 393), (1208, 250, 1522, 394)]),
    'ui-pause':   ('ui', C, [(8, 432, 197, 664)]),
    'ui-paused':  ('ui', C, [(199, 405, 504, 694)]),
    'ui-resume':  ('ui', C, [(524, 439, 764, 514)]),
    'ui-restart': ('ui', C, [(528, 525, 762, 598)]),
    'ui-exit':    ('ui', C, [(530, 612, 762, 687)]),
    'ui-info':    ('ui', C, [(794, 411, 1185, 714)]),
    'ui-count':   ('ui', C, [(5, 702, 153, 842), (173, 703, 319, 842), (336, 704, 482, 843)]),
    'ui-victory': ('ui', C, [(14, 845, 381, 1006)]),
    'ui-defeat':  ('ui', C, [(391, 852, 721, 1003)]),
    'ui-xmas':    ('ui', C, [(727, 829, 1171, 1012)]),
    'fx-ready':   ('effects', C, [(22, 202, 264, 316)]),
    'fx-fight':   ('effects', C, [(277, 205, 522, 323)]),
    'fx-ko':      ('effects', C, [(545, 209, 826, 310)]),
    'fx-bar':     ('effects', C, [(46, 412, 449, 457)]),
    'fx-special': ('effects', C, [(495, 456, 653, 521), (659, 454, 817, 524), (825, 412, 981, 560)]),
    'warn':       ('telegraph', C, [(320, 664, 416, 748), (532, 660, 656, 752)]),
    'bang':       ('telegraph', C, [(33, 663, 136, 762), (152, 658, 266, 765)]),
    'target':     ('telegraph', C, [(36, 498, 127, 590), (241, 498, 334, 590)]),
    'shadow':     ('telegraph', C, [(828, 524, 1048, 569)]),
}

# the I-129F / DS-160 / I-134 phase scrolls say "PHASE 1/5"; there are only three phases,
# so the "/5" is covered with the parchment beside it (see fix_phase).
PHASE_FIX = True

sheets = {}
sizes = {}
labels = {}


def sheet(name):
    if name not in sheets:
        im = Image.open(SRC / (name + '.webp')).convert('RGBA')
        a = np.array(im)[:, :, 3] > 50
        lab, _ = ndimage.label(a, structure=np.ones((3, 3)))
        sheets[name] = (im, np.array(im), a, lab)
        sizes[name] = np.bincount(lab.ravel())
    return sheets[name]


def is_label(rgb, mask, w, h):
    """The dark brown name tags on her sheets: short, wide, mostly very dark, with cream letters."""
    if h > 62 or w < 2.2 * h:
        return False
    px = rgb[mask].astype(int)
    s = px[:, :3].sum(1)
    dark = px[s < 200]
    brown = len(dark) and dark[:, 0].mean() > dark[:, 2].mean() + 8
    return (s < 200).mean() > 0.45 and (s > 560).mean() > 0.08 and brown


def cut(sheet_name, box):
    im, arr, a, lab = sheet(sheet_name)
    x0, y0, x1, y1 = box
    sub = lab[y0:y1, x0:x1]
    keep = np.zeros_like(sub, dtype=bool)
    for idx in np.unique(sub):
        if idx == 0:
            continue
        inside = (sub == idx)
        n_in = inside.sum()
        total = sizes[sheet_name][idx]
        if n_in / total < 0.5 and n_in < 1500:   # mostly someone else's, unless a big piece of it is here
            continue
        ys, xs = np.nonzero(inside)
        if is_label(arr[y0:y1, x0:x1], inside, np.ptp(xs) + 1, np.ptp(ys) + 1):
            continue
        keep |= inside
    piece = arr[y0:y1, x0:x1].copy()
    # soft edge: the faint pixels right next to what we keep
    near = ndimage.binary_dilation(keep, iterations=2)
    piece[..., 3] = np.where(near, piece[..., 3], 0)
    ys, xs = np.nonzero(piece[..., 3] > 0)
    if not len(xs):
        raise SystemExit(f'{sheet_name} {box}: nothing kept')
    piece = piece[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return Image.fromarray(piece)


def split(sheet_name, box, count=None):
    im, arr, a, lab = sheet(sheet_name)
    x0, y0, x1, y1 = box
    sub = a[y0:y1, x0:x1]
    grown = ndimage.binary_dilation(sub, iterations=3)
    l2, n = ndimage.label(grown)
    parts = []
    for i, sl in enumerate(ndimage.find_objects(l2)):
        m = (l2[sl] == i + 1) & sub[sl]
        if m.sum() < 60:
            continue
        ys, xs = np.nonzero(m)
        bw, bh = np.ptp(xs) + 1, np.ptp(ys) + 1
        if is_label(arr[y0:y1, x0:x1][sl], m, bw, bh):
            continue
        parts.append((sl[1].start, sl, m))
    if count:                              # only the biggest few: stray bits are dropped
        parts = sorted(parts, key=lambda p: -p[2].sum())[:count]
    parts.sort(key=lambda p: p[0])
    frames = []
    for _, sl, m in parts:
        piece = arr[y0:y1, x0:x1][sl].copy()
        near = ndimage.binary_dilation(m, iterations=2)
        piece[..., 3] = np.where(near, piece[..., 3], 0)
        frames.append(Image.fromarray(piece))
    return frames


def strip(frames, anchor):
    w = max(f.size[0] for f in frames)
    h = max(f.size[1] for f in frames)
    out = Image.new('RGBA', (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        fx = i * w + (w - f.size[0]) // 2
        fy = h - f.size[1] if anchor == B else (h - f.size[1]) // 2
        out.alpha_composite(f, (fx, fy))
    return out, w, h


def fix_phase(frames):
    """Cover the "/5" of "PHASE n/5" with the parchment next to it, row by row.
    Where the "/5" sits in each scroll (x from, x to), measured from her sheet."""
    spots = [(222, 254), (238, 268), (247, 281)]
    fixed = []
    for f, (xa, xb) in zip(frames, spots):
        arr = np.array(f)
        for y in range(60, 102):
            side = arr[y, xb + 1:xb + 9, :3].astype(int)
            side = side[side.sum(1) > 450]          # parchment only, no ink
            if len(side):
                arr[y, xa:xb + 1, :3] = np.median(side, 0).astype(np.uint8)
        fixed.append(Image.fromarray(arr))
    return fixed


def main():
    # ONLY=name,name redoes just those strips and keeps the rest of the atlas as it is
    import os
    only = [n for n in os.environ.get('ONLY', '').split(',') if n]
    atlas = {}
    if only and ATLAS.exists():
        atlas = json.loads(ATLAS.read_text().split('=', 1)[1].strip().rstrip(';'))
    contact = []
    for name, spec in SPRITES.items():
        if only and name not in only:
            continue
        sh, anchor = spec[0], spec[1]
        if spec[2] == 'split':
            frames = split(sh, spec[3], spec[4] if len(spec) > 4 else None)
        else:
            frames = [cut(sh, b) for b in spec[2]]
        if name == 'ui-phase' and PHASE_FIX:
            frames = fix_phase(frames)
        if not frames:
            raise SystemExit(name + ': no frames found')
        img, w, h = strip(frames, anchor)
        # webp keeps it small; Coby and his hearts are pixel art, so those are saved lossless
        if name.startswith(('coby', 'heart')):
            img.save(OUT / (name + '.webp'), lossless=True, method=6)
        else:
            img.save(OUT / (name + '.webp'), quality=88, method=6)
        atlas[name] = {'w': w, 'h': h, 'n': len(frames), 'a': anchor}
        contact.append((name, img))
    ATLAS.write_text('/* made by tools/make_door18_boss_art.py: each sprite strip\'s frame size and count */\n'
                     'window.D18_ATLAS = ' + json.dumps(atlas, separators=(',', ':')) + ';\n')
    print(len(atlas), 'strips')
    if len(sys.argv) > 1:
        W = 2400
        rows, x, y, rh = [], 0, 0, 0
        for name, img in contact:
            s = min(1, 560 / img.size[0], 200 / img.size[1])
            im2 = img.resize((max(1, int(img.size[0] * s)), max(1, int(img.size[1] * s))))
            if x + im2.size[0] + 10 > W:
                x, y, rh = 0, y + rh + 26, 0
            rows.append((name, im2, x, y))
            x += max(im2.size[0], 110) + 12
            rh = max(rh, im2.size[1])
        sheet_img = Image.new('RGBA', (W, y + rh + 30), (70, 120, 70, 255))
        d = ImageDraw.Draw(sheet_img)
        for name, im2, x, y in rows:
            sheet_img.alpha_composite(im2, (x, y + 16))
            d.text((x, y), name, fill=(255, 255, 0))
            n = atlas[name]['n']
            fw = im2.size[0] / n
            for i in range(1, n):
                d.line([(x + fw * i, y + 16), (x + fw * i, y + 16 + im2.size[1])], fill=(255, 0, 0))
        sheet_img.convert('RGB').save(sys.argv[1], quality=85)


if __name__ == '__main__':
    main()
