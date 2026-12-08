/* Day 23: Catch Coby! A side-scrolling Christmas platformer.
   Coby is carrying presents through town and hasn't noticed anyone. Pick Toffee, Zetka,
   Mainia or Tosia and run after him: jump the gaps, the ice and the rolling snowballs,
   stomp the critters, collect baubles, and catch him in the town square at the end.

   Her art is used straight from her sheets in assets/advent/door23/src (they are already
   see-through), so there is no art script: every frame is a box on its sheet, listed below.
     1 Toffee · 2 Zetka · 3 Mainia · 4 Tosia · 5 Coby · 6 the town · 7 the sky
     8 buildings, ground and platforms · 9 critters · 10 snowball, bauble, heart, present

   The characters:  Toffee is fast but clumsy (he slides, and trips when running flat out),
   Zetka is slow and easy (critters can't hurt her), Mainia is the basic one, Tosia is fast.
   The present works like a star: 5 seconds of holographic, can't-be-hurt.

   Code map:  frames · CFG & characters · the level · page & screens · input · physics ·
   critters & snowballs · Coby · drawing · loop.

   Testing: ?peek&d23=end starts near the town square, d23=mid at the checkpoint tree,
   d23=god means nothing hurts, d23=debug puts window.__d23() on the page. */
Advent.day(23, {
  title: 'Day 23 · Catch Coby!',
  wide: true,
  mount(root, A) {
    const SRC = 'assets/advent/door23/src/';
    const V = '?v=3';
    const Q = (new URLSearchParams(location.search).get('d23') || '').split(',');
    const GOD = Q.includes('god');

    /* ================= frames: [x0, y0, x1, y1] on a sheet ================= */
    const FR = {
      toffee: {
        sheet: 1,
        stand: [[114, 27, 334, 191]],
        run: [[223, 433, 451, 581], [515, 433, 735, 580], [800, 439, 1033, 576], [1095, 438, 1320, 581]],
        up: [502, 623, 707, 786], peak: [760, 605, 950, 772], down: [1001, 644, 1210, 801],
        hurt: [1045, 837, 1220, 1002], trip: [1045, 837, 1220, 1002], fallen: [1264, 912, 1482, 1000],
        happy: [[792, 849, 1009, 1003], [529, 850, 719, 1005]],
      },
      zetka: {
        sheet: 2,
        stand: [[34, 34, 203, 171]],
        run: [[34, 210, 196, 336], [229, 211, 392, 336], [427, 211, 591, 336], [624, 211, 783, 337],
          [825, 211, 981, 337], [1014, 211, 1176, 337], [1212, 211, 1368, 337]],
        up: [473, 531, 644, 648], peak: [473, 531, 644, 648], down: [694, 552, 869, 671],
        hurt: [724, 737, 922, 813], fallen: [724, 737, 922, 813],
        happy: [[496, 840, 624, 989], [34, 851, 200, 989]],
      },
      mainia: {
        sheet: 3,
        stand: [[230, 57, 389, 252]],
        run: [[77, 294, 228, 481], [267, 297, 414, 475], [447, 296, 598, 480], [626, 297, 773, 474],
          [809, 297, 954, 481], [981, 297, 1128, 480], [1157, 296, 1306, 481], [1329, 296, 1480, 481]],
        up: [384, 551, 533, 742], peak: [571, 534, 734, 712], down: [973, 550, 1120, 741],
        hurt: [1328, 824, 1500, 981], fallen: [870, 858, 1086, 981],
        happy: [[770, 525, 931, 702], [571, 534, 734, 712]],
      },
      tosia: {
        sheet: 4,
        stand: [[217, 28, 372, 242]],
        run: [[45, 276, 205, 474], [227, 277, 382, 465], [413, 276, 563, 471], [585, 275, 749, 458],
          [767, 276, 921, 476], [943, 274, 1102, 466], [1127, 276, 1281, 474], [1297, 282, 1451, 474]],
        up: [345, 517, 498, 721], peak: [537, 509, 706, 699], down: [938, 529, 1093, 732],
        hurt: [1287, 795, 1458, 961], fallen: [840, 838, 1059, 961],
        happy: [[734, 502, 907, 693], [537, 509, 706, 699]],
      },
      coby: {
        sheet: 5,
        walk: [[23, 14, 226, 310], [273, 14, 477, 310], [524, 14, 727, 310], [774, 14, 977, 310],
          [1024, 14, 1228, 310], [1275, 14, 1477, 304], [1525, 14, 1728, 310], [1775, 14, 1978, 304],
          [24, 348, 227, 639], [274, 349, 478, 638], [524, 351, 728, 643]],
        back: [[777, 354, 978, 643], [1035, 355, 1227, 643]],
        hear: [1278, 357, 1498, 643], worried: [1523, 354, 1711, 643], shock: [1749, 349, 1968, 643],
      },
      critters: {
        sheet: 9,
        goblin: {
          walk: [[48, 129, 178, 292], [188, 124, 306, 292], [319, 126, 442, 292], [469, 124, 599, 292],
            [623, 124, 752, 292], [763, 128, 891, 292], [920, 128, 1048, 292]],
          alert: [1058, 142, 1200, 293], ko: [[1199, 213, 1360, 292], [1364, 234, 1505, 295]],
        },
        rat: {
          walk: [[39, 334, 172, 428], [188, 334, 315, 430], [327, 336, 456, 430], [468, 334, 597, 430],
            [614, 334, 752, 428], [768, 334, 894, 428], [913, 334, 1047, 430]],
          alert: [1051, 313, 1199, 434], ko: [[1201, 375, 1355, 431], [1370, 380, 1518, 431]],
        },
        snake: {
          walk: [[43, 466, 158, 561], [189, 466, 320, 561], [350, 463, 493, 561], [509, 467, 647, 561],
            [660, 466, 784, 561], [800, 472, 944, 561]],
          alert: [972, 451, 1173, 561], ko: [[1196, 479, 1340, 565], [1365, 508, 1496, 561]],
        },
        pigeon: {
          walk: [[32, 611, 135, 739], [181, 608, 305, 739], [339, 611, 468, 735], [494, 612, 623, 739],
            [648, 610, 771, 739], [799, 610, 920, 738]],
          alert: [972, 606, 1144, 738], ko: [[1137, 632, 1334, 737], [1352, 647, 1505, 743]],
        },
        squirrel: {
          walk: [[38, 783, 169, 901], [188, 785, 321, 901], [351, 782, 484, 902], [509, 783, 642, 902],
            [659, 786, 800, 902], [819, 782, 954, 902]],
          alert: [992, 768, 1143, 902], ko: [[1165, 811, 1324, 896], [1356, 821, 1508, 896]],
        },
      },
      // the checkpoint tree (sheet 11): bare, then sparks, the star landing, sparkles
      tree: [[90, 116, 282, 346], [334, 65, 524, 345], [573, 63, 764, 345], [802, 53, 994, 345],
        [1035, 83, 1226, 346], [1264, 81, 1456, 346], [1496, 69, 1687, 345], [1726, 40, 1917, 346]],
      items: { sheet: 10, snowball: [312, 213, 527, 437], bauble: [672, 192, 878, 438], heart: [1038, 213, 1296, 438], present: [1418, 192, 1648, 430] },
      tiles: {
        sheet: 8,
        slab: [20, 455, 400, 535],
        houses: [[34, 24, 205, 427], [232, 24, 460, 427], [487, 24, 656, 427], [684, 24, 934, 427], [952, 49, 1160, 427], [1178, 37, 1403, 427]],
        bannerOff: [1536, 150, 1608, 253], bannerOn: [1442, 150, 1514, 253],
        lamp: [1641, 146, 1697, 319], bench: [1427, 298, 1564, 402], planter: [1583, 339, 1678, 402],
        bush: [1698, 323, 1798, 402], crate: [1816, 322, 1895, 402], barrel: [1913, 327, 1983, 402],
        brickPlat: [912, 455, 1102, 503], goldPlat: [1136, 468, 1275, 502], cloud: [1311, 454, 1453, 503],
        longPlat: [1485, 446, 1797, 500], bridge: [1456, 528, 1819, 650],
        q: [826, 597, 884, 650], used: [884, 597, 943, 650], brick: [943, 597, 1001, 650], ice: [1042, 597, 1099, 650],
      },
    };

    /* ================= CFG & characters ================= */
    const W = 1600, H = 900, G = 760;   // G: the ground's top
    const CFG = {
      gravity: 2600, maxFall: 1400, jumpCut: 0.45, coyote: 0.09, buffer: 0.12,
      hearts: 3, invTime: 1.5, starTime: 5,
      coby: { speed: 300, lead: 950, start: 1500, ahead: 900, stopX: 23700, scale: 0.6 },
    };
    const CHARS = {
      toffee: { name: 'Toffee', scale: 0.58, w: 80, h: 82, speed: 500, accel: 1500, stop: 700, jump: 1080, clumsy: true, fps: 13,
        blurb: 'Fast, but clumsy' },
      zetka: { name: 'Zetka', scale: 0.7, w: 76, h: 80, speed: 320, accel: 1800, stop: 2400, jump: 900, gravity: 1750, safe: true, fps: 10,
        blurb: 'Slow and easy. Critters can’t hurt her' },
      mainia: { name: 'Mainia', scale: 0.5, w: 54, h: 90, speed: 420, accel: 2200, stop: 2600, jump: 1050, fps: 14,
        blurb: 'Just right' },
      tosia: { name: 'Tosia', scale: 0.46, w: 54, h: 92, speed: 620, accel: 2600, stop: 2800, jump: 1100, fps: 18,
        blurb: 'The fastest' },
    };
    const ORDER = ['toffee', 'zetka', 'mainia', 'tosia'];

    /* ================= the level ================= */
    const B = 58;                // one block
    const LEVEL_W = 24600;
    // ground: [x0, x1, kind]   gaps between them are pits
    const GROUND = [
      [0, 1900], [2060, 3300], [3300, 3800, 'ice'], [3800, 4300],
      [4700, 6000], [6000, 6363, 'bridge'], [6363, 7600],
      [7770, 9000], [9420, 10200], [10200, 10800, 'ice'], [10800, 11050],
      // the second half: islands, a staircase, ice before a gap, the long jump, a bridge
      [11220, 11900], [12120, 13000], [13200, 13500], [13740, 14010], [14200, 15600],
      [15600, 16200, 'ice'], [16420, 17400], [17800, 18600], [18600, 18963, 'bridge'], [18963, 20200],
      [20420, 21000, 'ice'], [21000, 21600],
      // the town square
      [21830, LEVEL_W],
    ];
    // one-way platforms: [sprite, x, top]
    const PLATS = [
      ['goldPlat', 2380, G - 150], ['goldPlat', 2620, G - 270],
      ['longPlat', 4344, G - 120],
      ['brickPlat', 6060, G - 230],
      ['cloud', 9050, G - 110], ['cloud', 9250, G - 180],
      ['goldPlat', 9700, G - 160], ['brickPlat', 9950, G - 250],
      ['brickPlat', 12500, G - 170], ['goldPlat', 12730, G - 300],
      ['cloud', 13560, G - 140],
      ['longPlat', 17444, G - 150],
      ['goldPlat', 19300, G - 160], ['goldPlat', 19550, G - 280], ['brickPlat', 19800, G - 400],
    ];
    // blocks: [kind, x, top, item?]   kind q | brick | ice
    const BLOCKS = [
      ['brick', 742, G - 220], ['q', 800, G - 220, 'bauble'], ['brick', 858, G - 220], ['q', 916, G - 220, 'bauble'],
      ['q', 4100, G - 220, 'present'],
      // a little pyramid
      ['brick', 5300, G - B], ['brick', 5358, G - B], ['brick', 5358, G - 2 * B], ['brick', 5416, G - B], ['brick', 5416, G - 2 * B],
      ['brick', 5416, G - 3 * B], ['brick', 5474, G - B], ['brick', 5474, G - 2 * B], ['brick', 5474, G - 3 * B],
      ['brick', 5532, G - B], ['brick', 5532, G - 2 * B], ['brick', 5590, G - B],
      ['brick', 6600, G - 220], ['q', 6658, G - 220, 'bauble'], ['q', 6716, G - 220, 'heart'], ['brick', 6774, G - 220],
      ['ice', 7100, G - 200], ['ice', 7158, G - 200], ['ice', 7216, G - 200], ['ice', 7274, G - 200],
      ['q', 8300, G - 220, 'present'], ['brick', 8242, G - 220], ['brick', 8358, G - 220],
      ['q', 10450, G - 230, 'bauble'], ['q', 10508, G - 230, 'heart'],
      ['brick', 12290, G - 220], ['q', 12348, G - 220, 'bauble'], ['brick', 12406, G - 220],
      ['q', 16600, G - 220, 'present'],
      ['brick', 18042, G - 220], ['q', 18100, G - 220, 'heart'], ['brick', 18158, G - 220],
      ['ice', 20560, G - 200], ['ice', 20618, G - 200], ['q', 20676, G - 200, 'bauble'], ['ice', 20734, G - 200],
      ['q', 21200, G - 220, 'heart'],
      // hidden boxes: invisible until you jump into one from below, then a heart drops out
      ['hidden', 1250, G - 220, 'heart'], ['hidden', 7420, G - 220, 'heart'], ['hidden', 11400, G - 220, 'heart'],
      ['hidden', 15460, G - 220, 'heart'], ['hidden', 18780, G - 220, 'heart'],
    ];
    // a big staircase: up four, a dip, down four
    [1, 2, 3, 4].forEach((n, i) => { for (let k = 1; k <= n; k++) BLOCKS.push(['brick', 14800 + i * B, G - k * B]); });
    [4, 3, 2, 1].forEach((n, i) => { for (let k = 1; k <= n; k++) BLOCKS.push(['brick', 15090 + i * B, G - k * B]); });
    // solid things standing on the ground: [sprite, x]
    const PROPS = [['crate', 1500], ['barrel', 4000], ['crate', 5160], ['crate', 8480], ['barrel', 8559], ['crate', 9480],
      ['crate', 16950], ['crate', 19060]];
    // scenery (not solid): [sprite, x, scale]
    const DECOR = [
      ['house0', 120, 0.9], ['house3', 1050, 0.9], ['lamp', 1500, 0.9], ['bush', 1780, 1],
      ['house1', 2150, 0.9], ['house4', 2750, 0.9], ['planter', 3150, 1],
      ['house2', 3900, 0.9], ['bench', 4250, 1],
      ['house5', 5000, 0.9], ['house2', 5700, 0.9], ['bush', 5950, 1],
      ['house0', 6500, 0.9], ['house3', 7150, 0.9], ['lamp', 7550, 0.9],
      ['house5', 8050, 0.9], ['house1', 8550, 0.9],
      ['house4', 9600, 0.9], ['bench', 10050, 1], ['house2', 10450, 0.9],
      ['house1', 11450, 0.9], ['lamp', 11850, 0.9], ['house4', 12500, 0.9], ['house0', 12850, 0.9], ['bush', 13300, 1],
      ['house2', 14350, 0.9], ['house5', 14600, 0.9], ['planter', 15450, 1], ['house3', 16700, 0.9], ['house1', 17150, 0.9],
      ['house4', 18000, 0.9], ['house0', 18420, 0.9], ['bush', 19150, 1], ['house5', 19500, 0.9], ['house2', 20050, 0.9],
      ['house3', 21130, 0.9], ['house1', 21450, 0.9],
      ['house0', 22000, 0.9], ['house1', 22300, 0.9], ['lamp', 22600, 0.9], ['house3', 22780, 0.9], ['planter', 23060, 1],
      ['house4', 23200, 0.9], ['house5', 23520, 0.9], ['bush', 23800, 1], ['house2', 23980, 0.9], ['house0', 24300, 0.9],
    ];
    // baubles to collect: [x, y]
    const BAUBLES = [];
    const row = (x, y, n, gap) => { for (let i = 0; i < n; i++) BAUBLES.push([x + i * (gap || 60), y]); };
    row(480, G - 60, 5);
    row(2395, G - 205, 2, 70); row(2635, G - 325, 2, 70);
    row(3380, G - 60, 6, 70);
    row(4390, G - 175, 4, 70);
    row(4800, G - 60, 3);
    row(5416, G - 3 * B - 70, 2, 58);
    row(6075, G - 285, 3, 60);
    row(7110, G - 255, 4, 58);
    row(8000, G - 60, 4);
    row(9070, G - 165, 2, 60); row(9270, G - 235, 2, 60);
    row(9720, G - 215, 2, 60); row(9970, G - 305, 3, 60);
    row(10300, G - 60, 6, 70);
    row(11300, G - 60, 4);
    row(12535, G - 225, 3); row(12750, G - 355, 2, 60);
    row(13250, G - 60, 2, 50); row(13580, G - 195, 2, 60); row(13790, G - 60, 3);
    row(14990, G - 4 * B - 70, 2, 110);
    row(15680, G - 60, 6, 80);
    row(16460, G - 60, 2);
    row(17470, G - 205, 4, 70);
    row(17900, G - 60, 5);
    row(18660, G - 60, 4);
    row(19320, G - 215, 2, 60); row(19570, G - 335, 2, 60); row(19830, G - 455, 3, 60);
    row(20460, G - 60, 1); row(20820, G - 60, 3, 70);
    row(21060, G - 60, 3);
    row(21950, G - 60, 5);
    // critters: [kind, x0, x1]
    const CRITTERS = [
      ['rat', 1100, 1420], ['squirrel', 2200, 2950], ['pigeon', 3450, 3760],
      ['goblin', 4850, 5090], ['rat', 5680, 5960], ['snake', 6040, 6320],
      ['squirrel', 6900, 7500], ['goblin', 8000, 8400], ['pigeon', 8850, 8990],
      ['snake', 9650, 10150], ['goblin', 10300, 10750], ['rat', 11250, 11560],
      ['goblin', 12330, 12780], ['squirrel', 12650, 12980],
      ['rat', 13230, 13470],
      ['goblin', 14250, 14750], ['snake', 15350, 15590],
      ['squirrel', 15650, 16150],
      ['goblin', 16700, 16930], ['goblin', 17040, 17380],
      ['rat', 17850, 18550], ['snake', 18620, 18940],
      ['squirrel', 19140, 19900], ['goblin', 19900, 20180],
      ['pigeon', 20450, 20990], ['goblin', 21050, 21420],
    ];
    // a snowball rolls in when you pass each of these
    const SNOWBALLS = [2250, 3000, 6450, 7000, 7950, 9500, 10900,
      11400, 12500, 13100, 14300, 14500, 15700, 16500, 18000, 18200, 19100, 20500, 21100];
    const CHECKPOINTS = [12185];      // one, halfway: her Christmas tree
    const START = Q.includes('end') ? 21900 : Q.includes('mid') ? 12185 : 150;

    /* ================= art ================= */
    const SH = {};
    for (let i = 1; i <= 11; i++) { const im = new Image(); im.src = SRC + i + '.webp' + V; SH[i] = im; }
    const ok = (s) => SH[s].complete && SH[s].naturalWidth;

    /* ================= the page ================= */
    const wrap = A.el('div', 'cc');
    const stage = A.el('div', 'cc-stage');
    const cv = A.el('canvas', 'cc-canvas');
    cv.width = W; cv.height = H;
    const over = A.el('div', 'cc-over');
    stage.append(cv, over);
    const bar = A.el('div', 'cc-bar');
    const hint = A.el('div', 'cc-hint', '←/→ or A/D run · Space, ↑ or W jump · P pause');
    const fsBtn = A.el('button', 'cc-fs', '⛶ Full screen');
    fsBtn.type = 'button';
    bar.append(hint, fsBtn);
    wrap.append(stage, bar);
    root.appendChild(wrap);
    const ctx = cv.getContext('2d');
    fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (wrap.requestFullscreen) wrap.requestFullscreen();
      fsBtn.blur();
    });

    /* ================= state ================= */
    let mode = 'select';        // select | play | pause | over | catch | end
    let who = 'mainia', C = CHARS.mainia, F = FR.mainia;
    let treeT = null;    // seconds since the tree lit up
    let P, cam, coby, critters, snowballs, blocks, baubles, items, pops, spawned, checkpoint, hearts, got, t, msg;
    const TOTAL = BAUBLES.length + BLOCKS.filter((b) => b[3] === 'bauble').length;

    // solid and one-way things, built once (blocks are rebuilt each run)
    const groundRects = GROUND.filter((g) => g[2] !== 'bridge').map((g) => ({ x: g[0], y: G, w: g[1] - g[0], h: 400, kind: g[2] || 'ground' }));
    const propRects = PROPS.map(([s, x]) => { const r = FR.tiles[s]; return { x, y: G - (r[3] - r[1]), w: r[2] - r[0], h: r[3] - r[1], kind: s }; });
    const oneWays = PLATS.map(([s, x, y]) => { const r = FR.tiles[s]; return { x: x + 4, y, w: r[2] - r[0] - 8, s, sx: x }; });
    GROUND.filter((g) => g[2] === 'bridge').forEach((g) => oneWays.push({ x: g[0], y: G, w: g[1] - g[0], s: 'bridge', sx: g[0] }));
    DECOR.filter((d) => d[0] === 'bench').forEach(([s, x]) => oneWays.push({ x: x - 60, y: G - 62, w: 120, s: null }));

    function resetWorld() {
      blocks = BLOCKS.map(([kind, x, y, item]) => ({ x, y, w: B, h: B, kind, item, bump: 0 }));
      baubles = BAUBLES.map(([x, y]) => ({ x, y, got: false }));
      critters = CRITTERS.map(([kind, a, b], i) => ({ kind, x: (a + b) / 2, y: G, a, b, dir: i % 2 ? 1 : -1, speed: kind === 'goblin' ? 90 : kind === 'snake' ? 75 : 125, state: 'walk', t: 0, alerted: false, dist: 0 }));
      items = []; pops = []; snowballs = []; spawned = new Set();
      got = 0; checkpoint = START;
      treeT = START >= CHECKPOINTS[0] ? 99 : null;
    }

    function spawnPlayer(x) {
      P = { x, y: G, vx: 0, vy: 0, face: 1, ground: null, coyote: 0, buffer: 0, inv: 0, star: 0, hurt: 0, trip: 0, dist: 0, cut: false, safe: { x, y: G } };
      hearts = CFG.hearts;
      cam = Math.max(0, Math.min(LEVEL_W - W, x - 560));
      coby = { x: x + CFG.coby.start, y: G, dist: 0, stopped: false, wait: false };
      snowballs = [];
      SNOWBALLS.forEach((s) => { if (s < x) spawned.add(s); });
      t = 0; msg = null;
    }

    /* ================= screens ================= */
    function show(cls, nodes) {
      over.className = 'cc-over on ' + cls;
      over.innerHTML = '';
      nodes.forEach((n) => over.appendChild(n));
    }
    function hide() { over.className = 'cc-over'; over.innerHTML = ''; }
    function button(label, fn, cls) {
      const b = A.el('button', 'cc-btn ' + (cls || ''), label);
      b.type = 'button';
      b.addEventListener('click', () => { b.blur(); fn(); });
      return b;
    }
    function portrait(key, frame) {
      const c = document.createElement('canvas');
      c.width = 220; c.height = 220; c.className = 'cc-portrait';
      const draw = () => {
        const s = FR[key].sheet;
        if (!ok(s)) { setTimeout(draw, 120); return; }
        const r = frame || FR[key].stand[0];
        const g = c.getContext('2d');
        const w = r[2] - r[0], h = r[3] - r[1], k = Math.min(200 / w, 200 / h);
        g.clearRect(0, 0, 220, 220);
        g.drawImage(SH[s], r[0], r[1], w, h, 110 - w * k / 2, 210 - h * k, w * k, h * k);
      };
      draw();
      return c;
    }

    function selectScreen() {
      mode = 'select';
      const title = A.el('div', 'cc-title', 'Catch Coby!');
      const story = A.el('p', 'cc-story', 'Coby is carrying presents across town and hasn’t noticed anyone. Run after him and get his attention!');
      const pick = A.el('div', 'cc-pick');
      ORDER.forEach((k) => {
        const card = A.el('button', 'cc-card');
        card.type = 'button';
        card.append(portrait(k), A.el('b', null, CHARS[k].name), A.el('span', null, CHARS[k].blurb));
        card.addEventListener('click', () => { card.blur(); start(k); });
        pick.appendChild(card);
      });
      const how = A.el('p', 'cc-how', 'Jump on critters to knock them out · collect the baubles · grab a present for 5 seconds of sparkle');
      show('select', [title, story, pick, how]);
    }

    function start(k) {
      who = k; C = CHARS[k]; F = FR[k];
      resetWorld();
      spawnPlayer(START);
      hide();
      // the opening: Coby walks past up ahead, and off you go
      mode = 'intro'; t = 0;
      coby.x = P.x + 420;
    }

    function gameOver() {
      mode = 'over';
      show('over', [
        portrait(who, F.hurt),
        A.el('div', 'cc-big', 'Coby got away!'),
        A.el('div', 'cc-btns'),
      ]);
      over.querySelector('.cc-btns').append(
        button('Try again', () => { hide(); spawnPlayer(checkpoint); mode = 'play'; }),
        button('Pick someone else', selectScreen, 'alt'),
      );
    }

    function pause() {
      if (mode !== 'play') return;
      mode = 'pause';
      show('pause', [A.el('div', 'cc-big', 'Paused'), A.el('div', 'cc-btns')]);
      over.querySelector('.cc-btns').append(
        button('Keep running', () => { hide(); mode = 'play'; }),
        button('Pick someone else', selectScreen, 'alt'),
      );
    }

    function ending() {
      mode = 'end';
      show('end', [
        A.el('div', 'cc-big', 'You caught Coby!'),
        A.el('p', 'cc-story', C.name + ' got his attention.'),
        A.el('p', 'cc-score', 'Baubles: ' + got + ' / ' + TOTAL),
        A.el('div', 'cc-btns'),
      ]);
      over.querySelector('.cc-btns').append(
        button('Play again', selectScreen),
        button('Back to the calendar', () => A.close(), 'alt'),
      );
    }

    /* ================= input ================= */
    const held = new Set();
    let jumpHit = false;
    const KEY = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
      ' ': 'jump', ArrowUp: 'jump', w: 'jump', W: 'jump', p: 'pause', P: 'pause' };
    function down(e) {
      const k = KEY[e.key];
      if (!k) return;
      if (mode === 'play' || mode === 'pause' || k === 'jump') {
        if (e.target && e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
        e.preventDefault();
      }
      if (k === 'pause') { if (mode === 'play') pause(); else if (mode === 'pause') { hide(); mode = 'play'; } return; }
      if (k === 'jump' && !held.has('jump')) jumpHit = true;
      held.add(k);
    }
    function up(e) {
      const k = KEY[e.key];
      if (k) held.delete(k);
    }
    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    const blurHandler = () => { held.clear(); if (mode === 'play') pause(); };
    window.addEventListener('blur', blurHandler);

    /* ================= physics ================= */
    const box = (o, w, h) => ({ l: o.x - w / 2, r: o.x + w / 2, t: o.y - h, b: o.y });
    const hits = (a, s) => a.r > s.x + 0.01 && a.l < s.x + s.w - 0.01 && a.b > s.y + 0.01 && a.t < s.y + s.h - 0.01;
    const solids = () => groundRects.concat(propRects, blocks.filter((b) => b.kind !== 'hidden'));

    function groundAhead(x, dir) {
      // is there something to stand on a little way ahead?
      const ax = x + dir * 170;
      return groundRects.some((g) => ax > g.x && ax < g.x + g.w) || oneWays.some((o) => o.y === G && ax > o.x && ax < o.x + o.w);
    }

    function bumpBlock(b) {
      b.bump = 0.15;
      if (b.kind !== 'q') return;
      b.kind = 'used';
      if (b.item === 'bauble') { got++; pops.push({ x: b.x + B / 2, y: b.y, t: 0 }); }
      else items.push({ kind: b.item, x: b.x + B / 2 + 130, y: b.y - 10, vy: -300 });   // it hops out beside the block and drops
      // knock out a critter standing on it
      critters.forEach((c) => { if (c.state === 'walk' && Math.abs(c.x - (b.x + B / 2)) < 50 && Math.abs(c.y - b.y) < 4) knockOut(c); });
    }

    function hurt(fromX) {
      if (P.inv > 0 || P.star > 0 || GOD) return;
      hearts--;
      if (hearts <= 0) { P.hurt = 0.6; gameOver(); return; }
      P.inv = CFG.invTime; P.hurt = 0.4; P.trip = 0;
      P.vx = (P.x < fromX ? -1 : 1) * 320; P.vy = -520; P.ground = null;
    }

    function fellInPit() {
      if (GOD) { P.x = P.safe.x; P.y = P.safe.y; P.vx = P.vy = 0; return; }
      hearts--;
      if (hearts <= 0) { gameOver(); return; }
      P.x = P.safe.x; P.y = P.safe.y; P.vx = 0; P.vy = 0; P.inv = CFG.invTime; P.trip = 0;
      snowballs = [];
    }

    function stepPlayer(dt) {
      const dir = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const onIce = P.ground && (P.ground.kind === 'ice');
      const tripping = P.trip > 0;
      if (P.trip > 0) P.trip -= dt;
      if (P.hurt > 0) P.hurt -= dt;
      if (P.inv > 0) P.inv -= dt;
      if (P.star > 0) P.star -= dt;

      // run
      const ctl = tripping || P.hurt > 0.2 ? 0 : dir;
      const target = ctl * C.speed;
      let acc = ctl ? C.accel : C.stop;
      if (tripping) acc = 900;
      if (!P.ground) acc *= 0.65;
      else if (onIce) acc *= C.clumsy ? 0.12 : 0.18;
      else if (C.clumsy && ctl && Math.sign(ctl) !== Math.sign(P.vx)) acc *= 0.7;   // Toffee skids when he turns
      if (P.vx < target) P.vx = Math.min(target, P.vx + acc * dt);
      else if (P.vx > target) P.vx = Math.max(target, P.vx - acc * dt);
      if (ctl) P.face = ctl;

      // Toffee trips when he's running flat out (but not right at an edge)
      if (C.clumsy && P.ground && !tripping && Math.abs(P.vx) > C.speed * 0.85 && Math.random() < dt * 0.22 && groundAhead(P.x, Math.sign(P.vx))) {
        P.trip = 0.85;
      }

      // jump
      if (jumpHit) P.buffer = CFG.buffer;
      jumpHit = false;
      if (P.buffer > 0) P.buffer -= dt;
      if (P.ground) P.coyote = CFG.coyote; else P.coyote -= dt;
      if (P.buffer > 0 && P.coyote > 0 && !tripping && P.hurt <= 0.2) {
        P.vy = -C.jump; P.ground = null; P.coyote = 0; P.buffer = 0; P.cut = false;
      }
      if (!held.has('jump') && P.vy < 0 && !P.cut) { P.vy *= CFG.jumpCut; P.cut = true; }
      P.vy = Math.min(CFG.maxFall, P.vy + (C.gravity || CFG.gravity) * dt);

      const all = solids();
      // x
      const oldX = P.x;
      P.x += P.vx * dt;
      P.x = Math.max(C.w / 2, Math.min(LEVEL_W - C.w / 2, P.x));
      let bx = box(P, C.w, C.h);
      for (const s of all) {
        if (!hits(bx, s)) continue;
        if (P.x > oldX) P.x = s.x - C.w / 2 - 0.02; else P.x = s.x + s.w + C.w / 2 + 0.02;
        if (C.clumsy && Math.abs(P.vx) > C.speed * 0.8 && P.ground && !tripping) P.trip = 0.7;   // bonk
        P.vx = 0;
        bx = box(P, C.w, C.h);
      }
      // y
      const oldY = P.y;
      P.y += P.vy * dt;
      P.ground = null;
      bx = box(P, C.w, C.h);
      let bumped = null;
      for (const s of all) {
        if (!hits(bx, s)) continue;
        if (P.vy >= 0) { P.y = s.y; P.vy = 0; P.ground = s; }
        else {
          P.y = s.y + s.h + C.h; P.vy = 0;
          if (s.kind === 'q' || s.kind === 'brick' || s.kind === 'ice' || s.kind === 'used') {
            if (!bumped || Math.abs(s.x + B / 2 - P.x) < Math.abs(bumped.x + B / 2 - P.x)) bumped = s;
          }
        }
        bx = box(P, C.w, C.h);
      }
      // a hidden box only shows up when your head hits it from underneath
      if (P.vy < 0) {
        for (const b of blocks) {
          if (b.kind !== 'hidden' || !hits(bx, b) || oldY - C.h < b.y + b.h - 1) continue;
          b.kind = 'q'; P.y = b.y + b.h + C.h; P.vy = 0; bumped = b;
          bx = box(P, C.w, C.h);
          break;
        }
      }
      if (bumped) bumpBlock(bumped);
      if (P.vy >= 0) {
        for (const o of oneWays) {
          if (oldY <= o.y + 0.5 && P.y >= o.y && P.x + C.w / 2 > o.x && P.x - C.w / 2 < o.x + o.w &&
              !all.some((s) => hits({ l: P.x - C.w / 2, r: P.x + C.w / 2, t: o.y - C.h, b: o.y - 0.5 }, s))) {
            P.y = o.y; P.vy = 0; P.ground = { kind: o.s === 'bridge' ? 'ground' : 'plat', x: o.x, w: o.w };
          }
        }
      }
      // remember a safe place to come back to after a pit
      if (P.ground && P.ground.y === G && P.ground.h === 400 && P.x > P.ground.x + 90 && P.x < P.ground.x + P.ground.w - 90) P.safe = { x: P.x, y: P.y };

      if (P.ground) P.dist += Math.abs(P.vx) * dt;
      if (P.y > H + 160) fellInPit();

      // checkpoints
      CHECKPOINTS.forEach((c) => { if (P.x > c && checkpoint < c) { checkpoint = c; treeT = 0; msg = { text: 'Checkpoint!', t: 1.4 }; } });
    }

    /* ================= things to collect ================= */
    function collect() {
      for (const it of items) {
        const floor = surfaceUnder(it.x, it.y);
        it.vy = Math.min(900, it.vy + CFG.gravity * 0.6 / 60);
        const ny = it.y + it.vy / 60;
        if (it.vy > 0 && ny >= floor) { it.y = floor; it.vy = 0; } else it.y = ny;
      }
      items = items.filter((it) => it.y < H + 100);
      const bx = box(P, C.w, C.h);
      for (const b of baubles) {
        if (b.got) continue;
        if (b.x > bx.l - 18 && b.x < bx.r + 18 && b.y > bx.t - 18 && b.y - 36 < bx.b) { b.got = true; got++; }
      }
      items = items.filter((it) => {
        const inside = it.x > bx.l - 20 && it.x < bx.r + 20 && it.y > bx.t && it.y - 44 < bx.b;
        if (!inside) return true;
        if (it.kind === 'heart' && hearts >= CFG.hearts) return true;   // full up: it waits there for later
        if (it.kind === 'heart') { hearts = Math.min(CFG.hearts, hearts + 1); msg = { text: '+1 heart', t: 1.2 }; }
        if (it.kind === 'present') P.star = CFG.starTime;
        return false;
      });
      pops = pops.filter((p) => (p.t += 1 / 60) < 0.45);
    }

    /* ================= critters & snowballs ================= */
    const CR = FR.critters;
    const crScale = { goblin: 0.6, rat: 0.58, snake: 0.6, pigeon: 0.55, squirrel: 0.58 };
    function crSize(c) {
      const r = CR[c.kind].walk[0], s = crScale[c.kind];
      return { w: (r[2] - r[0]) * s * 0.7, h: (r[3] - r[1]) * s * 0.8 };
    }
    function knockOut(c) { c.state = 'ko'; c.t = 0; }

    function stepCritters(dt) {
      const pb = box(P, C.w, C.h);
      for (const c of critters) {
        if (c.state === 'gone') continue;
        if (c.state === 'ko') { c.t += dt; if (c.t > 0.9) c.state = 'gone'; continue; }
        if (Math.abs(c.x - cam - W / 2) > W) continue;     // asleep off screen
        const near = Math.abs(P.x - c.x) < 330;
        if (near && !c.alerted) { c.alerted = true; c.t = 0.45; }
        if (c.t > 0) c.t -= dt;
        else {
          c.x += c.dir * c.speed * dt;
          c.dist += c.speed * dt;
          if (c.x < c.a) { c.x = c.a; c.dir = 1; }
          if (c.x > c.b) { c.x = c.b; c.dir = -1; }
        }
        if (mode !== 'play') continue;
        const sz = crSize(c);
        const cb = box(c, sz.w, sz.h);
        if (pb.r > cb.l && pb.l < cb.r && pb.b > cb.t && pb.t < cb.b) {
          const stomp = P.vy > 0 && pb.b - P.vy / 60 <= cb.t + 14;
          if (stomp) {
            knockOut(c);
            P.vy = held.has('jump') ? -C.jump * 0.9 : -620; P.cut = !held.has('jump');
          } else if (P.star > 0) knockOut(c);
          else if (!C.safe) hurt(c.x);
        }
      }
    }

    function surfaceUnder(x, fromY) {
      let best = Infinity;
      for (const s of solids()) if (x > s.x && x < s.x + s.w && s.y >= fromY - 1 && s.y < best) best = s.y;
      for (const o of oneWays) if (x > o.x && x < o.x + o.w && o.y >= fromY - 1 && o.y < best) best = o.y;
      return best;
    }

    function stepSnowballs(dt) {
      SNOWBALLS.forEach((s) => {
        if (!spawned.has(s) && P.x > s) {
          spawned.add(s);
          const x = cam + W + 60;
          snowballs.push({ x, y: G - 400, vy: 0, vx: -290, rolled: 0, r: 26 });
        }
      });
      const pb = box(P, C.w, C.h);
      snowballs = snowballs.filter((sb) => {
        sb.x += sb.vx * dt;
        sb.rolled += Math.abs(sb.vx) * dt;
        const floor = surfaceUnder(sb.x, sb.y);
        sb.vy = Math.min(CFG.maxFall, sb.vy + CFG.gravity * dt);
        const ny = sb.y + sb.vy * dt;
        if (ny >= floor && sb.y <= floor + 1) { sb.y = floor; sb.vy = 0; } else sb.y = ny;
        if (sb.y > H + 100 || sb.x < cam - 200) return false;
        // something solid in the way: it breaks up
        const sbb = { l: sb.x - sb.r, r: sb.x + sb.r, t: sb.y - 2 * sb.r + 6, b: sb.y - 6 };
        if (solids().some((s) => hits(sbb, s))) return false;
        if (mode === 'play' && pb.r > sbb.l + 6 && pb.l < sbb.r - 6 && pb.b > sbb.t + 4 && pb.t < sbb.b) {
          const stomp = P.vy > 0 && pb.b - P.vy / 60 <= sbb.t + 14;
          if (stomp) { P.vy = held.has('jump') ? -C.jump * 0.9 : -620; P.cut = !held.has('jump'); return false; }
          if (P.star > 0) return false;
          hurt(sb.x);
          return false;
        }
        return true;
      });
    }

    /* ================= Coby ================= */
    // where Coby's feet are: on the ground, or partway through a hop over a pit
    const path = GROUND.map((g) => [g[0], g[1]]).sort((a, b) => a[0] - b[0]);
    function cobyY(x) {
      for (let i = 0; i < path.length; i++) {
        const [a, b] = path[i];
        if (x >= a && x <= b) return { y: G, air: false };
        const n = path[i + 1];
        if (n && x > b && x < n[0]) {
          const k = (x - b) / (n[0] - b), hgt = 40 + 0.2 * (n[0] - b);
          return { y: G - 4 * hgt * k * (1 - k), air: true };
        }
      }
      return { y: G, air: false };
    }

    function stepCoby(dt) {
      if (coby.stopped) return;
      const before = coby.x;
      coby.x += CFG.coby.speed * dt;
      coby.x = Math.max(coby.x, P.x + CFG.coby.lead);            // you get close: he hurries on
      coby.wait = coby.x > cam + W + CFG.coby.ahead;               // far ahead: he waits off screen
      if (coby.wait) coby.x = Math.max(before, cam + W + CFG.coby.ahead);
      if (coby.x >= CFG.coby.stopX) { coby.x = CFG.coby.stopX; coby.stopped = true; }
      coby.dist += coby.x - before;
      const p = cobyY(coby.x);
      coby.y = p.y; coby.air = p.air;
    }

    function checkCatch() {
      if (!coby.stopped || mode !== 'play') return;
      if (P.x > coby.x - 115 && P.y > G - 40) {
        mode = 'catch'; t = 0;
        P.vx = 0; P.vy = 0; P.y = G; P.x = Math.min(P.x, coby.x - 115); P.face = 1; P.star = 0; P.inv = 0;
      }
    }

    /* ================= drawing ================= */
    function spr(sheet, r, x, y, s, flip) {
      // draw frame r with its bottom-middle at (x, y)
      if (!ok(sheet)) return;
      const w = r[2] - r[0], h = r[3] - r[1];
      const dw = w * s, dh = h * s;
      if (flip) {
        ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1);
        ctx.drawImage(SH[sheet], r[0], r[1], w, h, -dw / 2, y - dh, dw, dh);
        ctx.restore();
      } else ctx.drawImage(SH[sheet], r[0], r[1], w, h, x - dw / 2, y - dh, dw, dh);
    }
    const tile = (name, x, y, s) => { const r = FR.tiles[name]; spr(8, r, x + (r[2] - r[0]) * (s || 1) / 2, y + (r[3] - r[1]) * (s || 1), s || 1); };

    // holographic: the frame drawn on a scratch canvas with a moving rainbow over it
    const holo = document.createElement('canvas'), hx = holo.getContext('2d');
    function sprHolo(sheet, r, x, y, s, flip, time) {
      if (!ok(sheet)) return;
      const w = r[2] - r[0], h = r[3] - r[1];
      const dw = Math.ceil(w * s), dh = Math.ceil(h * s);
      holo.width = dw; holo.height = dh;
      hx.globalCompositeOperation = 'source-over';
      if (flip) { hx.save(); hx.translate(dw, 0); hx.scale(-1, 1); }
      hx.drawImage(SH[sheet], r[0], r[1], w, h, 0, 0, dw, dh);
      if (flip) hx.restore();
      // the rainbow goes on as colour only, so the dark outline stays dark; then the
      // sprite's own shape is cut back out
      const off = (time * 260) % (dw + dh);
      const gr = hx.createLinearGradient(-dh + off - dh, 0, off + dw, dh);
      const cols = ['#ff4f9a', '#ffcf4f', '#4fff7a', '#4fd8ff', '#9a6bff', '#ff4f9a', '#ffcf4f', '#4fff7a'];
      cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c));
      hx.globalCompositeOperation = 'color';
      hx.globalAlpha = 0.85;
      hx.fillStyle = gr;
      hx.fillRect(0, 0, dw, dh);
      hx.globalAlpha = 1;
      hx.globalCompositeOperation = 'destination-in';
      if (flip) { hx.save(); hx.translate(dw, 0); hx.scale(-1, 1); }
      hx.drawImage(SH[sheet], r[0], r[1], w, h, 0, 0, dw, dh);
      if (flip) hx.restore();
      ctx.drawImage(holo, x - dw / 2, y - dh);
    }

    // the town from sheet 6, from just under its clouds down to its snow line, with its top
    // faded out so it melts into the sky behind
    let town = null;
    function townStrip() {
      if (town || !ok(6)) return town;
      town = document.createElement('canvas');
      town.width = 2000; town.height = 338;
      const g = town.getContext('2d');
      g.drawImage(SH[6], 0, 150, 2000, 338, 0, 0, 2000, 338);
      g.globalCompositeOperation = 'destination-in';
      const gr = g.createLinearGradient(0, 0, 0, 110);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 2000, 338);
      return town;
    }

    function drawBackground() {
      // her sky far back, then the town (sheet 6, down to its snow line) a bit nearer;
      // both mirrored every other copy so the seams match
      ctx.fillStyle = '#7799ff';
      ctx.fillRect(0, 0, W, H);
      const band = (src, sy, sh, dh, bottom, speed) => {
        if (!src) return;
        const tw = 2000 * dh / sh;
        const off = -((cam * speed) % (tw * 2));
        for (let x = off, i = 0; x < W; x += tw, i++) {
          if (i % 2) { ctx.save(); ctx.translate(x + tw, 0); ctx.scale(-1, 1); ctx.drawImage(src, 0, sy, 2000, sh, 0, bottom - dh, tw, dh); ctx.restore(); }
          else ctx.drawImage(src, 0, sy, 2000, sh, x, bottom - dh, tw, dh);
        }
      };
      band(ok(7) && SH[7], 0, 667, H, H, 0.08);
      band(townStrip(), 0, 338, 338 * 1.1, G, 0.3);
      // a little haze so the town sits behind the street
      ctx.fillStyle = 'rgba(150, 175, 255, .22)';
      ctx.fillRect(0, 0, W, G);
      // what you see down a pit
      const gr = ctx.createLinearGradient(0, G, 0, H);
      gr.addColorStop(0, '#30407e'); gr.addColorStop(1, '#141a3c');
      ctx.fillStyle = gr;
      ctx.fillRect(0, G - 2, W, H - G + 2);
    }

    // the ground: the slab cut in three (two ends and a middle that repeats), and its lower rows
    // repeated down to the bottom of the screen
    function drawGround(g) {
      if (!ok(8)) return;
      const [sx0, sy0, sx1, sy1] = FR.tiles.slab;
      const cap = 24, mid = sx1 - sx0 - 2 * cap, sh = sy1 - sy0;
      const x0 = g.x, x1 = g.x + g.w, top = g.y - 6;
      const leftOpen = groundRects.some((o) => o !== g && Math.abs(o.x + o.w - x0) < 1);
      const rightOpen = groundRects.some((o) => o !== g && Math.abs(o.x - x1) < 1);
      const body = 34;                  // the plain rows at the bottom of the slab
      const strip = (sx, sw, dx, dw) => {
        ctx.drawImage(SH[8], sx, sy0, sw, sh, dx, top, dw, sh);
        for (let y = top + sh; y < H; y += body) ctx.drawImage(SH[8], sx, sy1 - body, sw, body, dx, y, dw, body);
      };
      let x = x0;
      if (!leftOpen) { strip(sx0, cap, x, cap); x += cap; }
      const end = rightOpen ? x1 : x1 - cap;
      while (x < end) {
        const w = Math.min(mid, end - x);
        strip(sx0 + cap, w, x, w);
        x += w;
      }
      if (!rightOpen) strip(sx1 - cap, cap, x1 - cap, cap);
      if (g.kind === 'ice') {
        const r = FR.tiles.ice, iw = r[2] - r[0], ih = r[3] - r[1];
        for (let ix = x0; ix < x1 - 1; ix += iw) ctx.drawImage(SH[8], r[0], r[1], iw, ih, ix, g.y - 4, Math.min(iw, x1 - ix), ih);
      }
    }

    function critterFrame(c) {
      const k = CR[c.kind];
      if (c.state === 'ko') return c.t < 0.25 ? k.ko[0] : k.ko[1];
      if (c.t > 0) return k.alert;
      return k.walk[Math.floor(c.dist / 14) % k.walk.length];
    }

    function playerFrame() {
      if (mode === 'catch' || mode === 'end') {
        if (t < 1.5) return F.stand[0];
        return F.happy[Math.floor((t - 1.5) / 0.45) % 2];
      }
      if (mode === 'over') return F.hurt;
      if (mode === 'intro') return F.stand[0];
      if (P.trip > 0) return F.trip || F.hurt;
      if (P.hurt > 0) return F.hurt;
      if (!P.ground) return P.vy < -250 ? F.up : P.vy < 250 ? F.peak : F.down;
      if (Math.abs(P.vx) > 30) return F.run[Math.floor(P.dist / (C.speed / C.fps)) % F.run.length];
      return F.stand[0];
    }

    function cobyFrame() {
      const c = FR.coby;
      if (mode === 'catch' || mode === 'end') {
        if (t < 0.5) return c.hear;
        if (t < 0.8) return c.back[0];
        if (t < 1.1) return c.back[1];
        if (t < 1.5) return c.worried;
        return c.shock;
      }
      if (coby.stopped) return c.back[1];
      if (coby.air || coby.wait) return c.walk[0];
      return c.walk[Math.floor(coby.dist / 22) % c.walk.length];
    }

    function draw(now) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      drawBackground();
      ctx.save();
      ctx.translate(-Math.round(cam), 0);
      const vis = (x, w) => x + w > cam - 50 && x < cam + W + 50;

      // scenery
      for (const [s, x, k] of DECOR) {
        if (!vis(x - 300, 600)) continue;
        const r = s.startsWith('house') ? FR.tiles.houses[+s.slice(5)] : FR.tiles[s];
        spr(8, r, x, G + 4, k);
      }
      for (const c of CHECKPOINTS) {
        if (!vis(c - 100, 200)) continue;
        // bare until you reach it; then the sparks and the star, one pose after another,
        // and after that it twinkles between two poses
        let f = 0;
        if (treeT != null) f = treeT < 0.9 ? 1 + Math.min(6, Math.floor(treeT / 0.13)) : (Math.floor(treeT / 0.5) % 2 ? 7 : 5);
        spr(11, FR.tree[f], c, G + 4, 0.65);
      }
      // ground, platforms, blocks, props
      for (const g of groundRects) if (vis(g.x, g.w)) drawGround(g);
      for (const o of oneWays) {
        if (!o.s || !vis(o.sx, 400)) continue;
        if (o.s === 'bridge') tile('bridge', o.sx, G - 10);
        else tile(o.s, o.sx, o.y - 6);
      }
      for (const b of blocks) {
        if (!vis(b.x, B) || b.kind === 'hidden') continue;
        const lift = b.bump > 0 ? -10 : 0;
        const r = FR.tiles[b.kind];
        ctx.drawImage(SH[8], r[0], r[1], r[2] - r[0], r[3] - r[1], b.x, b.y + lift, B, B);
      }
      for (const p of propRects) if (vis(p.x, p.w)) tile(p.kind, p.x, p.y);

      // things to collect
      const it = FR.items;
      for (const b of baubles) if (!b.got && vis(b.x - 30, 60)) spr(10, it.bauble, b.x, b.y, 0.17);
      for (const p of pops) spr(10, it.bauble, p.x, p.y - p.t * 200, 0.17);
      for (const i of items) spr(10, it[i.kind], i.x, i.y, i.kind === 'present' ? 0.22 : 0.17);

      // Coby, critters, snowballs
      spr(5, cobyFrame(), coby.x, coby.y, CFG.coby.scale);
      for (const c of critters) {
        if (c.state === 'gone' || !vis(c.x - 100, 200)) continue;
        spr(9, critterFrame(c), c.x, c.y, crScale[c.kind], c.dir < 0);
      }
      for (const sb of snowballs) {
        // it rolls in quarter turns
        const q = Math.floor(sb.rolled / (Math.PI * sb.r / 2)) % 4;
        ctx.save();
        ctx.translate(sb.x, sb.y - sb.r);
        ctx.rotate(-q * Math.PI / 2);
        spr(10, it.snowball, 0, sb.r, 0.245);
        ctx.restore();
      }

      // the player
      const blink = P.inv > 0 && mode === 'play' && Math.floor(P.inv * 10) % 2 === 0;
      if (!blink) {
        const fr = playerFrame();
        if (P.star > 0) sprHolo(F.sheet, fr, P.x, P.y + 2, C.scale, P.face < 0, now / 1000);
        else spr(F.sheet, fr, P.x, P.y + 2, C.scale, P.face < 0);
      }
      ctx.restore();

      drawHud();
    }

    function drawHud() {
      const it = FR.items;
      for (let i = 0; i < CFG.hearts; i++) {
        ctx.globalAlpha = i < hearts ? 1 : 0.25;
        spr(10, it.heart, 50 + i * 58, 82, 0.2);
      }
      ctx.globalAlpha = 1;
      spr(10, it.bauble, 54, 150, 0.2);
      ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 7; ctx.strokeStyle = '#2a1a14'; ctx.fillStyle = '#fff6e2';
      ctx.textAlign = 'left';
      ctx.strokeText('× ' + got, 92, 140); ctx.fillText('× ' + got, 92, 140);
      if (P.star > 0) {
        spr(10, it.present, 60, 230, 0.22);
        const s = Math.ceil(P.star) + '';
        ctx.strokeText(s, 102, 216); ctx.fillText(s, 102, 216);
      }
      if (mode === 'intro') drawIntroWords();
      else if (mode === 'play' && coby.x > cam + W - 30) {
        // Coby is off ahead: a little Coby at the right edge, and how far
        spr(5, FR.coby.walk[Math.floor(coby.dist / 22) % FR.coby.walk.length], W - 90, 300, 0.3);
        ctx.fillStyle = '#fff6e2';
        ctx.beginPath(); ctx.moveTo(W - 34, 250); ctx.lineTo(W - 14, 268); ctx.lineTo(W - 34, 286); ctx.closePath();
        ctx.lineWidth = 5; ctx.stroke(); ctx.fill();
        ctx.font = 'bold 28px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6;
        const m = Math.max(1, Math.round((coby.x - P.x) / 100)) + ' m';
        ctx.strokeText(m, W - 90, 340); ctx.fillText(m, W - 90, 340);
      }
      if (msg) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
        ctx.strokeText(msg.text, W / 2, 140); ctx.fillText(msg.text, W / 2, 140);
      }
    }

    // the opening's words: a bubble over whoever's running, then GO!
    const INTRO_END = 5.2;
    const INTRO = [[0.5, 2.5, 'There’s Coby!'], [2.5, 4.4, 'I have to get his attention!']];
    function drawIntroWords() {
      const line = INTRO.find(([a, b]) => t >= a && t < b);
      if (line) {
        const x = P.x - cam, y = P.y - C.h - 60;
        ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
        const w = ctx.measureText(line[2]).width + 44, h = 62;
        const bx = Math.max(20, Math.min(W - w - 20, x - 40));
        ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#2a1a14'; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(bx, y - h, w, h, 18);
        ctx.moveTo(x - 6, y - 2); ctx.lineTo(x + 6, y + 22); ctx.lineTo(x + 24, y - 2);
        ctx.fill(); ctx.stroke();
        ctx.fillRect(x - 3, y - 6, 24, 6);
        ctx.fillStyle = '#2a1a14'; ctx.textAlign = 'left';
        ctx.fillText(line[2], bx + 22, y - 19);
      }
      if (t >= 4.4) {
        ctx.font = 'bold 120px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center'; ctx.lineWidth = 12; ctx.strokeStyle = '#2a1a14'; ctx.fillStyle = '#ffd36f';
        ctx.strokeText('GO!', W / 2, 330); ctx.fillText('GO!', W / 2, 330);
      }
    }

    /* ================= loop ================= */
    let raf = 0, last = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.033, (now - (last || now)) / 1000);
      last = now;
      if (mode === 'select') { drawTitleBackdrop(now); return; }
      update(dt);
      draw(now);
    }

    function update(dt) {
      if (mode === 'play') {
        stepPlayer(dt);
        if (mode === 'play') collect();
        stepCritters(dt);
        stepSnowballs(dt);
        stepCoby(dt);
        checkCatch();
        blocks.forEach((b) => { if (b.bump > 0) b.bump -= dt; });
        const want = Math.max(0, Math.min(LEVEL_W - W, P.x - 560));
        cam += (want - cam) * Math.min(1, dt * 8);
        if (msg && (msg.t -= dt) <= 0) msg = null;
        if (treeT != null) treeT += dt;
      } else if (mode === 'intro') {
        t += dt;
        const before = coby.x;
        coby.x += (t < 0.4 ? 0 : 230) * dt;
        coby.dist += coby.x - before;
        if (jumpHit && t > 0.3) t = Math.max(t, INTRO_END - 0.5);     // Space skips ahead to "Go!"
        jumpHit = false;
        if (t > INTRO_END) { mode = 'play'; coby.x = Math.max(coby.x, P.x + CFG.coby.start); }
      } else if (mode === 'catch') {
        t += dt;
        if (t > 2.6) ending();
      } else if (mode === 'end') t += dt;
    }

    // behind the character select: her sky, drifting slowly
    function drawTitleBackdrop(now) {
      ctx.fillStyle = '#7799ff';
      ctx.fillRect(0, 0, W, H);
      if (!ok(7)) return;
      const k = H / 667, tw = 2000 * k;
      const off = -((now / 1000 * 18) % (tw * 2));
      for (let x = off, i = 0; x < W; x += tw, i++) {
        if (i % 2) { ctx.save(); ctx.translate(x + tw, 0); ctx.scale(-1, 1); ctx.drawImage(SH[7], 0, 0, tw, H); ctx.restore(); }
        else ctx.drawImage(SH[7], x, 0, tw, H);
      }
    }

    resetWorld();
    spawnPlayer(START);
    selectScreen();
    if (Q.includes('debug')) window.__d23run = (secs, keys) => {
      // run the game for secs of game time in 1/60 s steps; keys(t) gives the held keys
      const out = [];
      for (let i = 0; i < secs * 60; i++) {
        const want = keys ? keys(i / 60) : [];
        if (want.includes('jump') && !held.has('jump')) jumpHit = true;
        held.clear(); want.forEach((k) => held.add(k));
        update(1 / 60);
        if (i % 60 === 0) out.push(window.__d23());
        if (mode !== 'play' && mode !== 'catch' && mode !== 'intro') break;
      }
      draw(performance.now());
      out.push(window.__d23());
      return out;
    };
    if (Q.includes('debug')) window.__d23bot = () => {
      // a simple test runner: run right, jump at gaps, walls, critters and snowballs
      const ahead = (d) => P.x + C.w / 2 + d;
      let jump = false;
      if (P.ground) {
        if (held.has('jump')) return ['right'];      // let go first, so the next press counts
        const footing = (x) => solids().some((q) => Math.abs(q.y - P.y) < 2 && x > q.x && x < q.x + q.w) || oneWays.some((o) => Math.abs(o.y - P.y) < 2 && x > o.x && x < o.x + o.w);
        if (!footing(ahead(20 + Math.abs(P.vx) * 0.04))) jump = true;
        const bx = { l: P.x - C.w / 2, r: ahead(40), t: P.y - C.h, b: P.y - 1 };
        if (solids().some((s) => hits(bx, s))) jump = true;
        if (critters.some((c) => c.state === 'walk' && c.x > P.x && c.x - P.x < 170)) jump = true;
        if (snowballs.some((sb) => sb.x > P.x && sb.x - P.x < 220)) jump = true;
      } else if (P.vy < 0) jump = true;   // hold for a full jump
      else if (P.coyote > 0 && !held.has('jump')) jump = true;   // just ran off an edge
      return jump ? ['right', 'jump'] : ['right'];
    };
    if (Q.includes('debug')) window.__d23audit = () => {
      // places you can stand where a block or prop is too low overhead to fit
      const all = groundRects.concat(propRects, blocks);
      const tops = all.map((s) => ({ x: s.x, w: s.w, y: s.y, what: s.kind })).concat(oneWays.map((o) => ({ x: o.x, w: o.w, y: o.y, what: 'oneway ' + o.s })));
      const bad = [];
      for (const s of tops) for (const c of blocks.concat(propRects)) {
        const gap = s.y - (c.y + c.h);
        if (gap > 0 && gap < 105 && c.x < s.x + s.w + 30 && c.x + c.w > s.x - 30) bad.push(s.what + '@' + s.x + ' under ' + c.kind + '@' + c.x + ' gap ' + gap);
      }
      return bad;
    };
    if (Q.includes('debug')) window.__d23star = () => { P.star = CFG.starTime; return critters.map((c) => c.kind + ':' + c.state + '@' + Math.round(c.x)).join(' '); };
    if (Q.includes('debug')) window.__d23 = () => ({ mode, x: Math.round(P.x), y: Math.round(P.y), hearts, got, coby: Math.round(coby.x), stopped: coby.stopped, checkpoint, star: P.star });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
      window.removeEventListener('blur', blurHandler);
      if (document.fullscreenElement) document.exitFullscreen();
    };
  },
});
