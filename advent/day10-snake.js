/* Day 10: Habbi snake. Habbi crawls round the living-room rug eating Christmas treats and
   getting longer. Bumping into the rug's edge or into Habbi's own body means a nap (try again).
   After GOAL treats Habbi is full, and fat.
   Habbi is built from her pieces: a head for each direction, straight bits, four corners and
   four tail ends. Each piece is drawn in its own grid square (cut at the square's edge),
   so the pieces join up; the head sits on top and spills over.
   The sprites are cut from her sheets by tools/make_door10_art.py.
   Testing: ?peek&d10=win makes the goal 3 treats. */
Advent.day(10, {
  title: 'Day 10 · Hungry Habbi',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door10/';
    const V = '?v=1';
    const GOAL = new URLSearchParams(location.search).get('d10') === 'win' ? 3 : 25;

    // The rug in room.webp (873 x 887): a COLS x ROWS grid of CELL art pixels from (X0, Y0).
    const ROOM_W = 873, ROOM_H = 887;
    const COLS = 16, ROWS = 12, CELL = 35, X0 = 157, Y0 = 274;
    const BODY = 121;               // how thick Habbi's body is in the sprites
    const HEAD = 0.85;              // heads are drawn a little smaller than they are in the sheet
    const STEP_START = 190, STEP_END = 115;   // ms per square, at 0 treats and at GOAL treats

    const TREATS = ['paw', 'man', 'cane', 'flake', 'fish', 'pud', 'gift', 'star'];
    const PIECES = ['head-up', 'head-down', 'head-left', 'head-right', 'sleep', 'mid-h', 'mid-v',
      'corner-a', 'corner-b', 'corner-c', 'corner-d', 'tail-a', 'tail-b', 'tail-c', 'tail-d']
      .concat(TREATS.map((t) => 'treat-' + t));
    const img = {};
    PIECES.forEach((n) => { const i = new Image(); i.src = ART + n + '.png' + V; img[n] = i; });

    const BEST_KEY = 'advent-d10-best';
    let best = +localStorage.getItem(BEST_KEY) || 0;

    /* ---------- the page ---------- */
    const wrap = A.el('div', 'hab');
    const pic = (name, cls, ext) => {
      const i = A.el('img', cls || '');
      i.src = ART + name + (ext || '.png') + V;
      i.alt = '';
      i.draggable = false;
      return i;
    };
    const top = A.el('div', 'hab-top');
    top.appendChild(pic('garland', 'hab-garland'));
    const scores = A.el('div', 'hab-scores');
    const scoreBox = A.el('div', 'hab-panel hab-score');
    scoreBox.appendChild(pic('score'));
    const scoreNum = A.el('span', 'hab-num', '0');
    scoreBox.appendChild(scoreNum);
    const bestBox = A.el('div', 'hab-panel hab-best');
    bestBox.appendChild(pic('best'));
    const bestNum = A.el('span', 'hab-num', String(best));
    bestBox.appendChild(bestNum);
    scores.append(scoreBox, bestBox);
    top.appendChild(scores);

    const board = A.el('div', 'hab-board');
    board.appendChild(pic('room', 'hab-room', '.webp'));
    const cv = A.el('canvas', 'hab-canvas');
    board.appendChild(cv);
    const over = A.el('div', 'hab-over');
    board.appendChild(over);

    const btns = A.el('div', 'hab-btns');
    const imgBtn = (name, label) => {
      const b = A.el('button', 'hab-btn');
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.appendChild(pic(name));
      return b;
    };
    const pauseBtn = imgBtn('btn-pause', 'Pause');
    const restartBtn = imgBtn('btn-restart', 'Restart');
    btns.append(pauseBtn, restartBtn);

    const hint = A.el('div', 'hab-hint', 'Arrow keys or swipe to steer · Space to pause');
    wrap.append(top, board, btns, hint);
    root.appendChild(wrap);

    /* ---------- the game ---------- */
    const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
    const OPP = { U: 'D', D: 'U', L: 'R', R: 'L' };
    let snake, dir, queue, treat, eaten, state, timer = 0, stepMs;
    // state: 'intro' | 'run' | 'pause' | 'nap' | 'won'

    function reset() {
      const y = Math.floor(ROWS / 2);
      snake = [{ x: 5, y }, { x: 4, y }, { x: 3, y }];
      dir = 'R';
      queue = [];
      eaten = 0;
      stepMs = STEP_START;
      scoreNum.textContent = '0';
      placeTreat();
    }

    function placeTreat() {
      const free = [];
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
        }
      }
      const spot = free[Math.floor(Math.random() * free.length)];
      let kind;
      do { kind = TREATS[Math.floor(Math.random() * TREATS.length)]; } while (treat && kind === treat.kind);
      treat = { ...spot, kind };
    }

    function step() {
      if (state !== 'run') return;
      if (queue.length) dir = queue.shift();
      const [dx, dy] = DIRS[dir];
      const head = { x: snake[0].x + dx, y: snake[0].y + dy };
      const grows = head.x === treat.x && head.y === treat.y;
      // the tail moves out of the way this step, unless Habbi is growing
      const body = grows ? snake : snake.slice(0, -1);
      const out = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
      if (out) return nap(false);
      const hit = body.findIndex((s) => s.x === head.x && s.y === head.y);
      // the tail and the piece next to it are Habbi's booty
      if (hit >= 0) return nap(hit >= snake.length - 2);
      snake.unshift(head);
      if (grows) {
        eaten++;
        scoreNum.textContent = String(eaten);
        if (eaten > best) {
          best = eaten;
          bestNum.textContent = String(best);
          localStorage.setItem(BEST_KEY, String(best));
        }
        if (eaten >= GOAL) return win();
        stepMs = STEP_START - (STEP_START - STEP_END) * (eaten / GOAL);
        placeTreat();
      } else {
        snake.pop();
      }
      draw();
      timer = setTimeout(step, stepMs);
    }

    function turn(d) {
      if (state === 'intro') { start(); }
      if (state !== 'run') return;
      const last = queue.length ? queue[queue.length - 1] : dir;
      if (d === last || d === OPP[last] || queue.length >= 2) return;
      queue.push(d);
    }

    function start() {
      clearTimeout(timer);
      reset();
      state = 'run';
      over.innerHTML = '';
      over.className = 'hab-over';
      over.onclick = null;
      pauseBtn.disabled = false;
      draw();
      timer = setTimeout(step, stepMs);
    }

    function pause() {
      if (state === 'run') {
        state = 'pause';
        clearTimeout(timer);
        card([A.el('p', 'hab-big', 'Paused'), A.el('p', '', 'Tap Pause or press Space to keep going.')]);
      } else if (state === 'pause') {
        state = 'run';
        over.innerHTML = '';
        over.className = 'hab-over';
        timer = setTimeout(step, stepMs);
      }
    }

    function nap(booty) {
      state = 'nap';
      clearTimeout(timer);
      pauseBtn.disabled = true;
      draw(true);
      timer = setTimeout(() => {
        const again = imgBtn('btn-restart', 'Try again');
        again.addEventListener('click', start);
        card([
          pic('sleep', 'hab-cardpic'),
          A.el('p', 'hab-big', booty ? 'Habbi hates his booty touched!' : 'Bonk! Habbi needs a nap.'),
          nums('', eaten + ' of ' + GOAL + ' treats eaten.'),
          again,
        ]);
      }, 900);
    }

    /* ---------- the ending ---------- */
    function win() {
      state = 'won';
      clearTimeout(timer);
      pauseBtn.disabled = true;
      treat = null;
      draw();
      const pages = [
        () => [pic('long', 'hab-long'), nums('hab-big', 'Habbi ate all ' + GOAL + ' Christmas treats!')],
        () => [pic('happy', 'hab-cardpic'), A.el('p', 'hab-big', 'Habbi is now very, very fat.'),
          A.el('p', '', 'A fat, happy Christmas cat.')],
        () => [pic('cuddle', 'hab-cuddle', '.webp'), A.el('p', 'hab-big', 'Merry Christmas, Coby ♥'),
          A.el('p', '', 'Love, Melka, Habbi (fat) and Parky')],
      ];
      let page = 0;
      const show = () => {
        const bits = pages[page]();
        if (page < pages.length - 1) {
          bits.push(A.el('p', 'hab-tap', 'tap to continue ▸'));
        } else {
          const again = imgBtn('btn-restart', 'Play again');
          again.addEventListener('click', start);
          bits.push(again);
        }
        card(bits, page === pages.length - 1 ? 'end' : '');
        page++;
      };
      over.onclick = (e) => {
        if (page < pages.length && !e.target.closest('button')) show();
      };
      timer = setTimeout(show, 500);
    }

    // a line of text whose numbers are set in a plainer font, so 25 doesn't read as 2S
    function nums(cls, text) {
      const p = A.el('p', cls);
      text.split(/(\d+)/).forEach((bit, i) => p.appendChild(i % 2 ? A.el('b', 'hab-n', bit) : document.createTextNode(bit)));
      return p;
    }

    function card(children, extra) {
      over.innerHTML = '';
      over.className = 'hab-over on' + (extra ? ' ' + extra : '');
      const c = A.el('div', 'hab-card');
      children.forEach((ch) => c.appendChild(ch));
      over.appendChild(c);
    }

    function intro() {
      clearTimeout(timer);
      reset();
      state = 'intro';
      pauseBtn.disabled = true;
      over.onclick = null;
      const go = imgBtn('btn-start', 'Start');
      go.addEventListener('click', start);
      card([
        pic('sit', 'hab-cardpic'),
        A.el('p', 'hab-big', 'Habbi is hungry!'),
        nums('', 'Help Habbi eat ' + GOAL + ' Christmas treats. Habbi is in a biting mood, so don’t bump into the edge of the rug, or into yourself.'),
        go,
      ]);
      draw();
    }

    /* ---------- drawing ---------- */
    const ctx = cv.getContext('2d');
    let k = 1;   // canvas pixels per art pixel

    function size() {
      const w = board.clientWidth;
      if (!w) return;
      cv.width = Math.round(w * devicePixelRatio);
      cv.height = Math.round(w * ROOM_H / ROOM_W * devicePixelRatio);
      k = cv.width / ROOM_W;
      draw();
    }

    // which way a neighbouring square is from (a)
    function side(a, b) {
      if (b.x > a.x) return 'R';
      if (b.x < a.x) return 'L';
      return b.y > a.y ? 'D' : 'U';
    }
    const CORNER = { LU: 'corner-a', DL: 'corner-b', DR: 'corner-c', RU: 'corner-d' };
    const TAIL = { D: 'tail-a', L: 'tail-b', U: 'tail-c', R: 'tail-d' };   // by where the body is
    const HEADS = { U: 'head-up', D: 'head-down', L: 'head-left', R: 'head-right' };

    // put a sprite in square (x, y): fit = scale, ax/ay = 0 left/top, .5 centre, 1 right/bottom
    function place(name, x, y, opt) {
      const im = img[name];
      if (!im.complete || !im.naturalWidth) return;
      const c = CELL * k;
      const s = c / BODY * (opt.scale || 1);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      const cx = (X0 + x * CELL) * k, cy = (Y0 + y * CELL) * k;
      const dx = cx + (c - w) * opt.ax + (opt.nx || 0) * c;
      const dy = cy + (c - h) * opt.ay + (opt.ny || 0) * c;
      ctx.save();
      if (opt.clip) {
        ctx.beginPath();
        ctx.rect(Math.floor(cx), Math.floor(cy), Math.ceil(c) + 1, Math.ceil(c) + 1);
        ctx.clip();
      }
      ctx.drawImage(im, Math.round(dx), Math.round(dy), Math.round(w), Math.round(h));
      ctx.restore();
    }

    function draw(asleep) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.imageSmoothingEnabled = false;
      if (!snake) return;
      if (treat) {
        const t = img['treat-' + treat.kind];
        const fit = Math.min(1.25 * BODY / t.naturalWidth, 1.25 * BODY / t.naturalHeight) || 1;
        place('treat-' + treat.kind, treat.x, treat.y, { ax: 0.5, ay: 0.5, scale: fit });
      }
      // body, tail first, cut to their own squares
      for (let i = snake.length - 1; i >= 1; i--) {
        const s = snake[i];
        const toHead = side(s, snake[i - 1]);
        if (i === snake.length - 1) {
          place(TAIL[toHead], s.x, s.y, {
            clip: true,
            ax: toHead === 'L' ? 1 : toHead === 'R' ? 0 : 0.5,
            ay: toHead === 'U' ? 1 : toHead === 'D' ? 0 : 0.5,
          });
          continue;
        }
        const toTail = side(s, snake[i + 1]);
        const pair = [toHead, toTail].sort().join('');
        if (pair === 'LR') place('mid-h', s.x, s.y, { ax: 0.5, ay: 0.5 });
        else if (pair === 'DU') place('mid-v', s.x, s.y, { ax: 0.5, ay: 0.5 });
        else {
          // a corner sits in the square's outer corner, its arms reaching out through the open sides
          place(CORNER[pair], s.x, s.y, {
            clip: true,
            ax: pair.includes('L') ? 1 : 0,
            ay: pair.includes('U') ? 1 : 0,
          });
        }
      }
      const h = snake[0];
      if (asleep) {
        place('sleep', h.x, h.y, { ax: 0.5, ay: 0.5, scale: HEAD });
        return;
      }
      const o = { scale: HEAD, ax: 0.5, ay: 0.5 };
      if (dir === 'R') { o.ax = 1; o.nx = 0.2; }
      if (dir === 'L') { o.ax = 0; o.nx = -0.2; }
      if (dir === 'D') { o.ay = 1; o.ny = 0.2; }
      if (dir === 'U') { o.ay = 0.5; o.ny = -0.1; }
      place(HEADS[dir], h.x, h.y, o);
    }

    /* ---------- controls ---------- */
    const KEYS = {
      ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R',
      w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R',
    };
    function keydown(e) {
      if (!wrap.isConnected) return;
      if (KEYS[e.key]) {
        e.preventDefault();
        turn(KEYS[e.key]);
      } else if (e.key === ' ') {
        e.preventDefault();
        if (state === 'intro') start();
        else pause();
      }
    }
    document.addEventListener('keydown', keydown);

    let touch = null;
    board.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY }; });
    board.addEventListener('pointermove', (e) => {
      if (!touch || state !== 'run') return;
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
      touch = { x: e.clientX, y: e.clientY };
    });
    const lift = () => { touch = null; };
    board.addEventListener('pointerup', lift);
    board.addEventListener('pointercancel', lift);

    pauseBtn.addEventListener('click', pause);
    restartBtn.addEventListener('click', start);

    const ro = new ResizeObserver(size);
    ro.observe(board);
    PIECES.forEach((n) => { if (!img[n].complete) img[n].addEventListener('load', () => draw(state === 'nap')); });

    intro();
    size();
    if (GOAL < 25) {
      // testing only: lay Habbi out by hand, e.g. __d10([[5,5],[4,5],[4,6]], 'R')
      window.__d10 = (cells, d, food) => {
        clearTimeout(timer);
        state = 'pause';
        snake = cells.map(([x, y]) => ({ x, y }));
        dir = d;
        if (food) treat = { x: food[0], y: food[1], kind: 'fish' };
        over.className = 'hab-over';
        draw();
      };
    }

    return () => {
      clearTimeout(timer);
      ro.disconnect();
      document.removeEventListener('keydown', keydown);
    };
  },
});
