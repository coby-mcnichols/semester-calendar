/* Day 21: Snowed In. Melka is snowed in somewhere in the garden, and Coby blasts his way
   through the snow with snowballs that burst in a cross to find her. Snow keeps falling, so
   cleared squares slowly fill in again. His own burst knocks him over (a heart). Some piles
   hide hot cocoa (more snowballs), mittens (a bigger burst), boots (faster) and a clock
   (more time). A heart beside him glows warmer the closer he gets to her. 3 rounds, then
   the mistletoe.
   The pictures are hers, cut from her sheets by tools/make_door21_snow_art.py.
   Testing: ?peek&d21=2 or 3 starts at that round, d21=near hides Melka right next to Coby,
   d21=end shows the ending. */
Advent.day(21, {
  title: 'Day 21 · Snowed In',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door21-snow/';
    const V = '?v=1';
    const TEST = new URLSearchParams(location.search).get('d21');

    // The garden (frame.webp, 1536 x 1024) has a hole in the middle for the grid.
    const W = 1536, H = 1024;
    const HX = 169, HY = 158, HW = 1425 - 169, HH = 914 - 158;
    const COLS = 15, ROWS = 9, CW = HW / COLS, CH = HH / ROWS;
    const TILE = 128;                 // tile pictures are cut so 128 px = one square

    const FUSE = 2000, BURST = 500, BREAK = 300, SETTLE = 700, HIT = 1100, SAFE = 1600;
    const ROUNDS = [
      { time: 90, snow: 7000, pile: 0.7, ice: 0, where: (x, y) => x >= 11 && y >= 6 },
      { time: 100, snow: 5000, pile: 0.78, ice: 0.14, where: (x, y) => x >= 10 && x + y >= 13 },
      { time: 110, snow: 3200, pile: 0.85, ice: 0.26, where: (x, y) => x >= 5 && x <= 9 && y >= 3 && y <= 5 },
    ];
    const ITEMS = { cocoa: 2, mittens: 2, boots: 1, clock: 2 };
    const START = { balls: 1, range: 2, step: 200 };

    const NAMES = ['frame', 'floor-1', 'floor-2', 'hedge-1', 'hedge-2', 'pile-1', 'pile-2', 'pile-3',
      'ice-1', 'ice-2', 'ball-1', 'ball-2', 'ball-3', 'burst-1', 'burst-2', 'burst-3',
      'cocoa', 'mittens', 'boots', 'clock', 'melka-snowed', 'melka-wave', 'melka-happy',
      'coby-cheer', 'coby-down-hit']
      .concat(['down', 'up', 'left', 'right'].flatMap((d) => ['coby-' + d, 'coby-' + d + '-1', 'coby-' + d + '-2']));
    const img = {};
    NAMES.forEach((n) => {
      const i = new Image();
      i.src = ART + n + (n === 'frame' ? '.webp' : '.png') + V;
      img[n] = i;
    });

    /* ---------- the page ---------- */
    const pic = (name, cls) => {
      const i = A.el('img', cls || '');
      i.src = ART + name + '.png' + V;
      i.alt = '';
      i.draggable = false;
      return i;
    };
    const wrap = A.el('div', 'snw');
    const hud = A.el('div', 'snw-hud');
    const livesBox = A.el('div', 'snw-lives');
    const lifeImgs = [0, 1, 2].map(() => livesBox.appendChild(pic('life-full')));
    const roundTxt = A.el('div', 'snw-round');
    const clockBox = A.el('div', 'snw-stat');
    clockBox.appendChild(pic('clock'));
    const timeTxt = clockBox.appendChild(A.el('span', '', ''));
    const warmBox = A.el('div', 'snw-warm');
    const warmImg = warmBox.appendChild(pic('heart-dim'));
    const stat = (name) => {
      const b = A.el('div', 'snw-stat');
      b.appendChild(pic(name));
      return [b, b.appendChild(A.el('span', '', ''))];
    };
    const [cocoaBox, cocoaTxt] = stat('cocoa');
    const [mitBox, mitTxt] = stat('mittens');
    const [bootBox, bootTxt] = stat('boots');
    const left = A.el('div', 'snw-side');
    left.append(livesBox, roundTxt);
    const right = A.el('div', 'snw-side');
    right.append(cocoaBox, mitBox, bootBox, clockBox);
    hud.append(left, warmBox, right);

    const board = A.el('div', 'snw-board');
    const cv = A.el('canvas', 'snw-canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const over = A.el('div', 'snw-over');
    board.append(cv, over);
    const hint = A.el('div', 'snw-hint', 'Arrow keys to walk · Space to drop a snowball');
    wrap.append(hud, board, hint);
    root.appendChild(wrap);

    /* ---------- state ---------- */
    let round = 0, lives = 3, stats = { ...START }, saved = { ...START };
    let grid, items, bombs, bursts, anims, melka, coby, timeLeft, nextSnow;
    let mode = 'card';          // card | play | found
    let gt = 0;                 // game clock (ms); stops while a card is up
    let foundAt = 0, raf = 0, last = 0;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));

    const key = (x, y) => x + ',' + y;
    const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
    const isHedge = (x, y) => x % 2 === 1 && y % 2 === 1;
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

    function build() {
      const R = ROUNDS[round];
      grid = [];
      for (let y = 0; y < ROWS; y++) {
        grid.push([]);
        for (let x = 0; x < COLS; x++) {
          let t = 0;
          if (isHedge(x, y)) t = 1;
          else if (x + y > 1 && Math.random() < R.pile) t = Math.random() < R.ice ? 3 : 2;
          grid[y].push(t);
        }
      }
      // Melka: a random spot in this round's part of the garden, walled in with snow.
      let spots = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!isHedge(x, y) && R.where(x, y)) spots.push([x, y]);
      }
      if (TEST === 'near') spots = [[2, 0]];
      const [mx, my] = spots[Math.random() * spots.length | 0];
      melka = { x: mx, y: my, out: false };
      grid[my][mx] = 2;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = mx + dx, ny = my + dy;
        if (inside(nx, ny) && !isHedge(nx, ny) && nx + ny > 1 && grid[ny][nx] === 0) grid[ny][nx] = 2;
      }
      // Power-ups under some of the plain snow piles.
      items = {};
      const piles = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (grid[y][x] === 2 && !(x === mx && y === my)) piles.push([x, y]);
      }
      shuffle(piles);
      for (const [name, n] of Object.entries(ITEMS)) {
        for (let i = 0; i < n && piles.length; i++) { const [x, y] = piles.pop(); items[key(x, y)] = name; }
      }
      bombs = []; bursts = []; anims = {};
      coby = { x: 0, y: 0, face: 'down', move: null, steps: 0, hitUntil: -1, safeUntil: -1 };
      timeLeft = R.time * 1000;
      nextSnow = gt + R.snow;
    }

    /* ---------- rules ---------- */
    const cobyCell = () => {
      const m = coby.move;
      if (!m) return [coby.x, coby.y];
      return (gt - m.t0) / m.dur < 0.5 ? [m.fx, m.fy] : [m.tx, m.ty];
    };
    const bombAt = (x, y) => bombs.find((b) => b.x === x && b.y === y);

    function canWalk(x, y) {
      if (!inside(x, y) || grid[y][x] !== 0) return false;
      const b = bombAt(x, y);
      return !b;
    }

    function dropBall() {
      if (mode !== 'play' || gt < coby.hitUntil) return;
      const [x, y] = cobyCell();
      if (bombs.length >= stats.balls || bombAt(x, y) || (melka.out && x === melka.x && y === melka.y)) return;
      bombs.push({ x, y, t0: gt });
    }

    function hitBlock(x, y) {
      const t = grid[y][x];
      if (t === 3) { grid[y][x] = 4; return; }
      grid[y][x] = 0;
      anims[key(x, y)] = { kind: 'break', t0: gt, ice: t === 4 };
      if (x === melka.x && y === melka.y) melka.out = true;
    }

    function explode(first) {
      const queue = [first];
      while (queue.length) {
        const b = queue.shift();
        const i = bombs.indexOf(b);
        if (i < 0) continue;
        bombs.splice(i, 1);
        const cells = [[b.x, b.y]];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          for (let r = 1; r <= stats.range; r++) {
            const x = b.x + dx * r, y = b.y + dy * r;
            if (!inside(x, y) || grid[y][x] === 1) break;
            if (melka.out && x === melka.x && y === melka.y) break;
            cells.push([x, y]);
            if (grid[y][x] >= 2) { hitBlock(x, y); break; }
            const other = bombAt(x, y);
            if (other) queue.push(other);
          }
        }
        bursts.push({ cells, t0: gt });
      }
    }

    function snowfall() {
      const [cx, cy] = cobyCell();
      const hot = new Set();
      bursts.forEach((b) => b.cells.forEach(([x, y]) => hot.add(key(x, y))));
      const free = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (grid[y][x] !== 0 || Math.max(Math.abs(x - cx), Math.abs(y - cy)) <= 2) continue;
        const k = key(x, y);
        if (items[k] || anims[k] || hot.has(k) || bombAt(x, y)) continue;
        if (melka.out && x === melka.x && y === melka.y) continue;
        free.push([x, y]);
      }
      if (!free.length) return;
      const [x, y] = free[Math.random() * free.length | 0];
      grid[y][x] = 2;
      anims[key(x, y)] = { kind: 'settle', t0: gt };
    }

    function hurt() {
      lives--;
      const [x, y] = cobyCell();
      coby.x = x; coby.y = y; coby.move = null;
      coby.hitUntil = gt + HIT;
      coby.safeUntil = gt + HIT + SAFE;
      showLives();
      if (lives <= 0) {
        mode = 'card';
        later(() => card('Ouch!', ['Coby’s had too much snow down his collar.'], 'Try again', retry), 900);
      }
    }

    function found() {
      mode = 'found';
      foundAt = gt;
      coby.move = null;
      later(() => {
        if (round < ROUNDS.length - 1) {
          round++;
          saved = { ...stats };
          lives = 3;
          build();
          showAll();
          card('Round ' + (round + 1), [round === 1
            ? 'Melka’s snowed in again, somewhere else. The snow’s falling faster.'
            : 'Last round: she’s deep in the middle, and it’s really coming down now.'], 'Go!', play);
        } else ending();
      }, 2200);
    }

    function retry() {
      stats = { ...saved };
      lives = 3;
      build();
      showAll();
      play();
    }

    /* ---------- input ---------- */
    const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    let held = [];
    function onKey(e) {
      const dir = DIRS[e.key];
      if (dir) {
        e.preventDefault();
        held = held.filter((d) => d !== dir);
        held.push(dir);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (over.classList.contains('on')) { const b = over.querySelector('button'); if (b) b.click(); }
        else if (!e.repeat) dropBall();
      }
    }
    function onKeyUp(e) {
      const dir = DIRS[e.key];
      if (dir) held = held.filter((d) => d !== dir);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);
    const onBlur = () => { held = []; };
    addEventListener('blur', onBlur);

    /* ---------- the loop ---------- */
    function update(dt) {
      gt += dt;
      if (mode === 'play') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          mode = 'card';
          card('Out of time!', ['Melka’s still out there in the snow.'], 'Try again', retry);
          return;
        }
        if (gt >= nextSnow) { snowfall(); nextSnow = gt + ROUNDS[round].snow; }
      }
      for (const b of bombs.slice()) if (gt - b.t0 >= FUSE) explode(b);
      bursts = bursts.filter((b) => gt - b.t0 < BURST);
      for (const [k, a] of Object.entries(anims)) {
        if (gt - a.t0 >= (a.kind === 'settle' ? SETTLE * 2 : BREAK)) delete anims[k];
      }
      if (mode !== 'play') return;

      // walking
      if (coby.move) {
        const m = coby.move;
        if (gt - m.t0 >= m.dur) {
          coby.x = m.tx; coby.y = m.ty; coby.move = null; coby.steps++;
          const k = key(coby.x, coby.y);
          if (items[k]) take(items[k], k);
        }
      }
      if (!coby.move && gt >= coby.hitUntil && held.length) {
        const dir = held[held.length - 1];
        coby.face = dir;
        const [dx, dy] = STEP[dir];
        const tx = coby.x + dx, ty = coby.y + dy;
        if (melka.out && tx === melka.x && ty === melka.y) { coby.face = dir; found(); return; }
        if (canWalk(tx, ty)) coby.move = { fx: coby.x, fy: coby.y, tx, ty, t0: gt, dur: stats.step };
      }

      // caught in a burst
      if (gt >= coby.safeUntil) {
        const [x, y] = cobyCell();
        if (bursts.some((b) => b.cells.some(([bx, by]) => bx === x && by === y))) hurt();
      }
      showTime();
      showWarm();
    }

    function take(name, k) {
      delete items[k];
      if (name === 'cocoa') stats.balls = Math.min(5, stats.balls + 1);
      if (name === 'mittens') stats.range = Math.min(7, stats.range + 1);
      if (name === 'boots') stats.step = Math.max(110, stats.step - 35);
      if (name === 'clock') timeLeft += 15000;
      showStats();
    }

    /* ---------- drawing ---------- */
    const ok = (i) => i && i.complete && i.naturalWidth;
    function put(name, cx, bottom, h, flip) {
      const i = img[name];
      if (!ok(i)) return;
      const w = i.naturalWidth * h / i.naturalHeight;
      if (flip) {
        ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1);
        ctx.drawImage(i, -w / 2, bottom - h, w, h);
        ctx.restore();
      } else ctx.drawImage(i, cx - w / 2, bottom - h, w, h);
    }
    // A tile picture at its own size (scaled so 128 px = a square), sitting on the square's floor.
    function tile(name, x, y) {
      const i = img[name];
      if (!ok(i)) return;
      const s = CW / TILE, w = i.naturalWidth * s, h = i.naturalHeight * s;
      ctx.drawImage(i, HX + (x + 0.5) * CW - w / 2, HY + (y + 1) * CH - h - 1, w, h);
    }
    const cx = (x) => HX + (x + 0.5) * CW;
    const by = (y) => HY + (y + 1) * CH;

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (ok(img.frame)) ctx.drawImage(img.frame, 0, 0, W, H);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const f = img[(x * 7 + y * 3) % 5 === 0 ? 'floor-2' : 'floor-1'];
        if (ok(f)) ctx.drawImage(f, HX + x * CW, HY + y * CH, CW + 0.5, CH + 0.5);
      }
      const [ccx, ccy] = coby.move
        ? (() => { const m = coby.move, p = Math.min(1, (gt - m.t0) / m.dur); return [m.fx + (m.tx - m.fx) * p, m.fy + (m.ty - m.fy) * p]; })()
        : [coby.x, coby.y];

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const t = grid[y][x], a = anims[key(x, y)];
          const it = items[key(x, y)];
          if (t === 0 && it && !a) put(it, cx(x), by(y) - CH * 0.15, CH * 0.68);
          if (t === 1) tile((x + y) % 4 === 0 ? 'hedge-1' : 'hedge-2', x, y);
          else if (t === 3) tile('ice-1', x, y);
          else if (t === 4) tile('ice-2', x, y);
          else if (t === 2) {
            if (a && a.kind === 'settle') tile(gt - a.t0 < SETTLE ? 'pile-3' : 'pile-2', x, y);
            else tile('pile-1', x, y);
          } else if (a && a.kind === 'break') {
            tile(a.ice ? 'ice-2' : (gt - a.t0 < BREAK / 2 ? 'pile-2' : 'pile-3'), x, y);
          }
        }
        for (const b of bombs) if (b.y === y) {
          const e = gt - b.t0;
          put(e < FUSE * 0.4 ? 'ball-1' : e < FUSE * 0.75 ? 'ball-2' : 'ball-3', cx(b.x), by(y) - CH * 0.08, CH * 0.78);
        }
        if (melka.out && melka.y === y) {
          const near = Math.abs(ccx - melka.x) + Math.abs(ccy - melka.y) <= 2.5;
          if (mode === 'found') put('melka-happy', cx(melka.x), by(y), CH * 1.35);
          else if (near) put('melka-wave', cx(melka.x), by(y), CH * 1.4);
          else put('melka-snowed', cx(melka.x), by(y), CH * 1.0);
        }
        if (Math.round(ccy) === y) drawCoby(ccx, ccy);
      }
      for (const b of bursts) {
        const e = gt - b.t0;
        const n = e < BURST / 3 ? 'burst-1' : e < BURST * 2 / 3 ? 'burst-2' : 'burst-3';
        for (const [x, y] of b.cells) put(n, cx(x), by(y) + CH * 0.05, CH * 1.0);
      }
    }

    function drawCoby(x, y) {
      const px = HX + (x + 0.5) * CW, bottom = HY + (y + 1) * CH - 2;
      if (mode === 'found') { put('coby-cheer', px, bottom, CH * 1.3); return; }
      if (gt < coby.hitUntil) { put('coby-down-hit', px, bottom, CH * 0.75); return; }
      // blink while he's safe after a hit (whole frames on and off)
      if (gt < coby.safeUntil && Math.floor(gt / 120) % 2) return;
      let name = 'coby-' + coby.face;
      const m = coby.move;
      if (m) {
        const half = (gt - m.t0) / m.dur >= 0.5 ? 1 : 0;
        name += '-' + (((coby.steps + half) % 2) + 1);
      }
      put(name, px, bottom, CH * 1.22);
    }

    function frame(t) {
      const dt = Math.min(50, t - (last || t));
      last = t;
      if (mode === 'play' || mode === 'found') update(dt);
      draw();
      raf = requestAnimationFrame(frame);
    }

    /* ---------- HUD and cards ---------- */
    function showLives() {
      lifeImgs.forEach((i, n) => { i.src = ART + (n < lives ? 'life-full' : 'life-empty') + '.png' + V; });
    }
    function showTime() {
      const s = Math.ceil(timeLeft / 1000);
      timeTxt.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      clockBox.classList.toggle('low', s <= 10);
    }
    let warm = '';
    function showWarm() {
      const [x, y] = cobyCell();
      const d = Math.abs(x - melka.x) + Math.abs(y - melka.y);
      const w = d <= 3 ? 'heart-hot' : d <= 7 ? 'heart-warm' : 'heart-dim';
      if (w !== warm) { warm = w; warmImg.src = ART + w + '.png' + V; }
    }
    function showStats() {
      cocoaTxt.textContent = '×' + stats.balls;
      mitTxt.textContent = '×' + stats.range;
      bootTxt.textContent = '×' + Math.round((START.step - stats.step) / 35 + 1);
    }
    function showAll() {
      roundTxt.textContent = 'Round ' + (round + 1) + ' of ' + ROUNDS.length;
      showLives(); showTime(); showStats(); showWarm();
    }

    function card(head, lines, btn, then, extra) {
      over.innerHTML = '';
      const c = A.el('div', 'snw-card');
      if (extra) c.appendChild(extra);
      c.appendChild(A.el('div', 'snw-big', head));
      lines.forEach((l) => c.appendChild(A.el('p', '', l)));
      const b = A.el('button', 'snw-btn', btn);
      b.type = 'button';
      b.addEventListener('click', () => { over.classList.remove('on'); over.innerHTML = ''; then(); });
      c.appendChild(b);
      over.appendChild(c);
      over.classList.add('on');
    }

    function play() {
      held = [];
      mode = 'play';
    }

    function ending() {
      mode = 'card';
      over.innerHTML = '';
      const c = A.el('div', 'snw-card snw-end');
      const kiss = c.appendChild(pic('kiss-1', 'snw-kiss'));
      over.appendChild(c);
      over.classList.add('on');
      for (let i = 2; i <= 5; i++) later(() => { kiss.src = ART + 'kiss-' + i + '.png' + V; }, (i - 1) * 750);
      later(() => {
        A.celebrate(4000);
        c.appendChild(A.el('div', 'snw-big', 'Found you!'));
        c.appendChild(A.el('p', '', 'Merry Christmas, Coby.'));
        const b = A.el('button', 'snw-btn', 'Back to the calendar');
        b.type = 'button';
        b.addEventListener('click', () => A.close());
        c.appendChild(b);
      }, 4 * 750 + 600);
    }

    /* ---------- start ---------- */
    if (TEST === '2' || TEST === '3') round = +TEST - 1;
    build();
    showAll();
    raf = requestAnimationFrame(frame);
    if (TEST === 'end') ending();
    else {
      const intro = A.el('div', 'snw-intro');
      intro.append(pic('melka-snowed'));
      card(round ? 'Round ' + (round + 1) : 'Snowed In', [
        'Melka’s snowed in somewhere in the garden! Blast through the snow to find her.',
        'The heart glows warmer as you get closer. Snow keeps falling, and don’t get caught in your own snowballs.',
      ], 'Start', play, intro);
    }

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', onBlur);
    };
  },
});
