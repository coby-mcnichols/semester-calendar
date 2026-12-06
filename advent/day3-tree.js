/* Day 3: decorate the tree. Pick a tree, tinsel, lights and a topper, then open the box
   in the corner one ornament at a time (one from every place we've been) and drag each
   onto the tree. When the box is empty it turns into "Done!", which throws confetti and
   heads back to the calendar. */
Advent.day(3, {
  title: 'Day 3 · Deck the Tree',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door3/';
    const SW = 360, SH = 500;   // the tree box, in tree-sprite pixels
    const RES = 2;              // canvas pixels per sprite pixel

    const STEPS = [
      { key: 'tree', title: 'Pick a tree', opts: [
        { id: 'green', name: 'Evergreen', img: 'tree-green' },
        { id: 'snowy', name: 'Snowy fir', img: 'tree-snowy' },
      ] },
      { key: 'tinsel', title: 'Pick the tinsel', opts: [
        { id: 'red', name: 'Red', img: 'tinsel-red-swatch' },
        { id: 'gold', name: 'Gold', img: 'tinsel-gold-swatch' },
        { id: 'silver', name: 'Silver', img: 'tinsel-silver-swatch' },
        { id: 'frost', name: 'Frost', img: 'tinsel-frost-swatch' },
      ] },
      { key: 'lights', title: 'Pick the lights', opts: [
        { id: 'warm', name: 'Warm white', img: 'lights-warm' },
        { id: 'multi', name: 'Rainbow', img: 'lights-multi' },
      ] },
      { key: 'topper', title: 'Pick a topper', opts: [
        { id: 'star', name: 'Star', img: 'star' },
        { id: 'angel', name: 'Angel', img: 'angel' },
      ] },
    ];

    const ORNAMENTS = [
      ['dublin', 'Dublin', 'a Celtic cross'],
      ['krakow', 'Kraków', 'St. Mary’s Basilica'],
      ['vienna', 'Vienna', 'wrapped in a Christmas wreath'],
      ['atlanta', 'Atlanta', 'the home of Coca-Cola'],
      ['st-louis', 'St. Louis', 'the Gateway Arch'],
      ['zion', 'Utah', 'Zion National Park'],
      ['las-vegas', 'Las Vegas', 'jackpot! 777'],
      ['prague', 'Prague', 'the castle and Charles Bridge'],
      ['london', 'London', 'a red phone box'],
      ['ljubljana', 'Ljubljana', 'the dragon'],
      ['graz', 'Graz', 'the old town'],
      ['salzburg', 'Salzburg', 'a red wooden nutcracker'],
      ['frankfurt', 'Frankfurt', 'a gingerbread cookie'],
      ['budapest', 'Budapest', 'the Parliament'],
      ['texas', 'Texas', 'howdy, cowboy'],
      ['ohio', 'Ohio', 'the Cincinnati Zoo'],
    ].map(([id, place, what]) => ({ id, place, what }));
    // shuffle so every visit opens the box in a different order
    for (let i = ORNAMENTS.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ORNAMENTS[i], ORNAMENTS[j]] = [ORNAMENTS[j], ORNAMENTS[i]];
    }

    const BULB = {
      warm: ['#ffd257', '#ffc23d', '#ffe08a'],
      multi: ['#e8413a', '#3d7be0', '#3fae4a', '#ffc23d', '#a04ad8'],
    };

    /* ---------- pictures ---------- */
    const img = {};
    const load = (n) => { const i = new Image(); i.src = ART + n + '.png'; img[n] = i; return i; };
    STEPS.forEach((s) => s.opts.forEach((o) => load(o.img)));
    ['tinsel-red', 'tinsel-gold', 'tinsel-silver', 'tinsel-frost'].forEach(load);
    ORNAMENTS.forEach((o) => load('orn-' + o.id));

    /* ---------- the stage ---------- */
    const stage = A.el('div', 'dt');
    const room = A.el('div', 'dt-room');
    const win = A.el('div', 'dt-window');
    room.append(win, A.el('div', 'dt-rug'));

    const treeBox = A.el('div', 'dt-tree');
    const cv = document.createElement('canvas');
    cv.width = SW * RES; cv.height = SH * RES;
    const g = cv.getContext('2d');
    const topper = A.el('img', 'dt-topper hidden');
    topper.alt = '';
    const hung = A.el('div', 'dt-hung');
    const empty = A.el('div', 'dt-empty', 'pick a tree →');
    treeBox.append(empty, cv, topper, hung);

    // the picker on the right
    const pick = A.el('div', 'dt-pick');
    const stepNo = A.el('div', 'dt-stepno');
    const stepTitle = A.el('h3');
    const opts = A.el('div', 'dt-opts');
    const next = A.el('button', 'dt-btn', 'Next ▸');
    next.type = 'button';
    pick.append(stepNo, stepTitle, opts, next);

    // the box, the caption and the done button
    const box = A.el('button', 'dt-box hidden');
    box.type = 'button';
    box.setAttribute('aria-label', 'Take an ornament out of the box');
    const boxImg = A.el('img');
    boxImg.src = ART + 'box.png';
    boxImg.alt = '';
    box.append(boxImg);
    const caption = A.el('div', 'dt-caption hidden');
    const capPlace = A.el('b');
    const capWhat = A.el('span');
    caption.append(capPlace, capWhat);
    const hint = A.el('div', 'dt-hint hidden');
    const done = A.el('button', 'dt-done hidden', 'Done!');
    done.type = 'button';

    stage.append(room, treeBox, pick, box, caption, hint, done);
    root.appendChild(stage);

    /* ---------- state ---------- */
    const choice = {};
    let step = 0;
    let rows = null;       // per sprite row: [left, right] of the tree, or null
    let mask = null;       // tree alpha, SW x SH
    let bulbs = [];        // {x, y, c, ph}
    let loose = null;      // the ornament out of the box: {o, el, homeX, homeY}
    let drawn = 0;         // ornaments taken out
    let raf = 0, alive = true, finished = false;

    /* ---------- picker ---------- */
    function showStep() {
      const s = STEPS[step];
      stepNo.textContent = 'Step ' + (step + 1) + ' of ' + STEPS.length;
      stepTitle.textContent = s.title;
      opts.innerHTML = '';
      opts.className = 'dt-opts dt-opts-' + s.key;
      s.opts.forEach((o) => {
        const b = A.el('button', 'dt-opt' + (choice[s.key] === o.id ? ' on' : ''));
        b.type = 'button';
        const i = A.el('img');
        i.src = ART + o.img + '.png';
        i.alt = '';
        b.append(i, A.el('span', '', o.name));
        b.addEventListener('click', () => {
          choice[s.key] = o.id;
          opts.querySelectorAll('.dt-opt').forEach((x) => x.classList.toggle('on', x === b));
          apply(s.key);
          next.disabled = false;
        });
        opts.appendChild(b);
      });
      next.disabled = !choice[s.key];
      next.textContent = step === STEPS.length - 1 ? 'Hang ornaments ▸' : 'Next ▸';
    }

    next.addEventListener('click', () => {
      if (!choice[STEPS[step].key]) return;
      if (step < STEPS.length - 1) { step++; showStep(); return; }
      pick.classList.add('gone');
      setTimeout(() => {
        pick.classList.add('hidden');
        box.classList.remove('hidden');
        say('Open the box for an ornament!');
      }, 350);
    });

    function apply(key) {
      if (key === 'tree') {
        empty.classList.add('hidden');
        const t = img['tree-' + choice.tree];
        whenLoaded(t, () => { readTree(t); decorate(); });
      } else if (key === 'tinsel') {
        whenLoaded(img['tinsel-' + choice.tinsel], decorate);
      } else if (key === 'lights') {
        decorate();
      } else if (key === 'topper') {
        topper.src = ART + choice.topper + '.png';
        topper.className = 'dt-topper dt-topper-' + choice.topper;
      }
      draw(performance.now());
    }

    // lay out the lights and tinsel again, leaving out bulbs the tinsel covers
    function decorate() {
      layoutLights();
      buildTinsel();
      bulbs.forEach((b) => { if (!b.wire) b.hidden = underTinsel(b.x, b.y); });
      draw(performance.now());
    }

    function whenLoaded(i, fn) {
      if (i.complete && i.naturalWidth) fn();
      else i.addEventListener('load', fn, { once: true });
    }

    /* ---------- the tree: where it is, row by row ---------- */
    function treeRect(t) {
      // tree sprite sits on the bottom of the box, centred
      const w = t.naturalWidth * SH / t.naturalHeight;
      return { x: (SW - w) / 2, y: 0, w, h: SH };
    }

    function readTree(t) {
      const c = document.createElement('canvas');
      c.width = SW; c.height = SH;
      const cx = c.getContext('2d');
      const r = treeRect(t);
      cx.drawImage(t, r.x, r.y, r.w, r.h);
      const d = cx.getImageData(0, 0, SW, SH).data;
      mask = new Uint8Array(SW * SH);
      rows = [];
      for (let y = 0; y < SH; y++) {
        let l = -1, rr = -1;
        for (let x = 0; x < SW; x++) {
          if (d[(y * SW + x) * 4 + 3] > 100) { mask[y * SW + x] = 1; if (l < 0) l = x; rr = x; }
        }
        rows.push(l < 0 ? null : [l, rr]);
      }
    }

    function onTree(x, y) {
      x = Math.round(x); y = Math.round(y);
      if (!mask || x < 0 || y < SH * 0.08 || x >= SW || y >= SH * 0.9) return false;
      // anywhere inside the tree's outline counts (gaps between branches too),
      // just not the very tip or the trunk
      const r = rows[y];
      return !!r && x >= r[0] + 4 && x <= r[1] - 4;
    }

    // the tree's left/right edge at height y (sprite px)
    function span(y) {
      y = Math.max(0, Math.min(SH - 1, Math.round(y)));
      for (let d = 0; d < 20; d++) if (rows[y - d]) return rows[y - d];
      return [SW / 2, SW / 2];
    }

    /* ---------- lights: small bulbs on strands spiralling down the tree ---------- */
    function layoutLights() {
      bulbs = [];
      if (!rows || !choice.lights) return;
      const cols = BULB[choice.lights];
      const top = SH * 0.1, bottom = SH * 0.86;
      const N = 7;   // seven passes across the front of the tree
      let k = 0;
      for (let s = 0; s < N; s++) {
        const y0 = top + (bottom - top) * (s / N);
        const y1 = y0 + (bottom - top) / N * 0.95;
        const [l0] = span(y0), [, r1] = span(y1);
        const x0 = l0 - 6, x1 = r1 + 6;
        const len = Math.hypot(x1 - x0, y1 - y0);
        const n = Math.max(4, Math.round(len / 15));
        const sag = 6 + s * 1.5;
        const path = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x = x0 + (x1 - x0) * t;
          const y = y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * sag;
          path.push([x, y]);
          if (i > 0 && i < n) bulbs.push({ x, y, c: cols[k++ % cols.length], ph: Math.random() * 6.28, s });
        }
        bulbs.push({ wire: path });
      }
    }

    /* ---------- drawing ---------- */
    function draw(now) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      if (!choice.tree) return;
      const t = img['tree-' + choice.tree];
      if (!t.complete) return;
      g.setTransform(RES, 0, 0, RES, 0, 0);
      g.imageSmoothingEnabled = false;
      const r = treeRect(t);
      g.globalCompositeOperation = 'source-over';
      g.drawImage(t, r.x, r.y, r.w, r.h);
      // everything else only lands on the tree itself, so it reads as wrapped round it
      g.globalCompositeOperation = 'source-atop';
      // lights first, so the tinsel drapes over the wire
      drawLights(now);
      if (tinsel) {
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.shadowColor = 'rgba(0, 0, 0, .45)';
        g.shadowOffsetY = 2 * RES;
        g.drawImage(tinsel, 0, 0);
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';
    }

    // the tinsel is drawn once into its own layer, made solid, and remembered as a mask
    // so the bulbs underneath it can be left out
    let tinsel = null, tinselMask = null;
    function buildTinsel() {
      tinsel = null; tinselMask = null;
      const ti = img['tinsel-' + choice.tinsel];
      if (!choice.tinsel || !rows || !ti.complete) return;
      const c = document.createElement('canvas');
      c.width = cv.width; c.height = cv.height;
      const tg = c.getContext('2d');
      tg.imageSmoothingEnabled = false;
      tg.setTransform(RES, 0, 0, RES, 0, 0);
      for (let i = 0; i < 3; i++) drawTinsel(tg, ti);   // stacked so it's no longer see-through
      const d = tg.getImageData(0, 0, c.width, c.height).data;
      tinselMask = new Uint8Array(SW * SH);
      for (let y = 0; y < SH; y++) {
        for (let x = 0; x < SW; x++) {
          if (d[((y * RES) * c.width + x * RES) * 4 + 3] > 40) tinselMask[y * SW + x] = 1;
        }
      }
      tinsel = c;
    }

    function underTinsel(x, y) {
      if (!tinselMask) return false;
      for (let dy = -3; dy <= 6; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const xx = Math.round(x + dx), yy = Math.round(y + dy);
          if (xx >= 0 && yy >= 0 && xx < SW && yy < SH && tinselMask[yy * SW + xx]) return true;
        }
      }
      return false;
    }

    function drawTinsel(g, ti) {
      // the twisty piece, twice: a swag across the top half and another, mirrored, lower down
      [[0.31, 1, -0.14], [0.63, -1, 0.12]].forEach(([fy, flip, rot]) => {
        const y = SH * fy;
        const [l, rr] = span(y + 20);
        const w = (rr - l) * 1.15;
        // squashed flatter and thinner than the sprite, so it drapes rather than blankets
        const h = ti.naturalHeight * w / ti.naturalWidth * 0.55;
        g.save();
        g.translate((l + rr) / 2, y);
        g.rotate(rot);
        g.scale(flip, 1);
        g.drawImage(ti, -w / 2, -h * 0.45, w, h);
        g.restore();
      });
    }

    function drawLights(now) {
      const T = now / 1000;
      for (const b of bulbs) {
        if (b.wire) {
          g.strokeStyle = '#1d2a18';
          g.lineWidth = 1.4;
          g.beginPath();
          b.wire.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.stroke();
        }
      }
      for (const b of bulbs) {
        if (b.wire || b.hidden) continue;
        const tw = 0.55 + 0.45 * Math.sin(T * 2.2 + b.ph);
        const x = Math.round(b.x), y = Math.round(b.y);
        // glow
        g.globalAlpha = 0.35 * tw;
        g.fillStyle = b.c;
        g.beginPath();
        g.arc(x, y + 2, 7, 0, 6.29);
        g.fill();
        g.globalAlpha = 1;
        // the bulb, pixel style: cap, body, highlight
        g.fillStyle = '#2a2a2a';
        g.fillRect(x - 1, y - 2, 2, 2);
        g.fillStyle = '#1a1208';
        g.fillRect(x - 2.5, y - 0.5, 5, 6);
        g.fillStyle = b.c;
        g.fillRect(x - 1.5, y, 3, 5);
        g.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.5 * tw) + ')';
        g.fillRect(x - 1.5, y, 1, 1.5);
      }
    }

    let last = 0;
    function loop(now) {
      if (!alive) return;
      if (now - last > 66 && choice.lights) { last = now; draw(now); }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    /* ---------- ornaments ---------- */
    function say(s) {
      hint.textContent = s;
      hint.classList.toggle('hidden', !s);
    }

    // stage-relative position, in % of stage width/height
    function stagePos(e) {
      const r = stage.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
    }

    box.addEventListener('click', () => {
      if (loose || drawn >= ORNAMENTS.length) {
        if (loose) { A.wiggle(loose.el); say('Hang this one on the tree first!'); }
        return;
      }
      const o = ORNAMENTS[drawn++];
      const el = A.el('img', 'dt-orn dt-loose');
      el.src = ART + 'orn-' + o.id + '.png';
      el.alt = o.place + ': ' + o.what;
      el.draggable = false;
      stage.appendChild(el);
      loose = { o, el };
      sitHome();
      capPlace.textContent = o.place;
      capWhat.textContent = o.what;
      caption.classList.remove('hidden');
      caption.classList.remove('pop'); void caption.offsetWidth; caption.classList.add('pop');
      say(drawn === 1 ? 'Drag it onto the tree!' : '');
      el.addEventListener('pointerdown', grab);
      if (drawn === ORNAMENTS.length) {
        // the box is empty: swap it for the done button
        box.classList.add('hidden');
        done.classList.remove('hidden');
      }
    });

    function sitHome() {
      const el = loose.el;
      el.classList.add('dt-loose');
      el.classList.remove('dt-drag');
      el.style.left = '';
      el.style.top = '';
    }

    let dragOff = null;
    function grab(e) {
      if (!loose || e.currentTarget !== loose.el) return;
      e.preventDefault();
      const el = loose.el;
      el.setPointerCapture(e.pointerId);
      el.classList.remove('dt-loose');
      el.classList.add('dt-drag');
      const [px, py] = stagePos(e);
      el.style.left = px + '%';
      el.style.top = py + '%';
      say('');
      dragOff = e.pointerId;
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', drop);
      el.addEventListener('pointercancel', drop);
    }

    function move(e) {
      if (e.pointerId !== dragOff) return;
      const [px, py] = stagePos(e);
      loose.el.style.left = px + '%';
      loose.el.style.top = py + '%';
    }

    function drop(e) {
      if (e.pointerId !== dragOff || !loose) return;
      dragOff = null;
      const el = loose.el;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', drop);
      el.removeEventListener('pointercancel', drop);
      // where did it land on the tree? the hook is at the top of the bauble,
      // so test the middle of the ball (a bit below the pointer)
      const tr = treeBox.getBoundingClientRect();
      const sx = (e.clientX - tr.left) / tr.width * SW;
      const sy = (e.clientY - tr.top) / tr.height * SH;
      if (onTree(sx, sy)) hang(sx, sy);
      else {
        sitHome();
        say('Hang it on the branches!');
      }
    }

    function hang(sx, sy) {
      const el = loose.el;
      el.removeEventListener('pointerdown', grab);
      el.className = 'dt-orn dt-on';
      el.style.left = (sx / SW * 100) + '%';
      el.style.top = (sy / SH * 100) + '%';
      el.style.animationDelay = (-Math.random() * 3) + 's';
      hung.appendChild(el);
      loose = null;
      caption.classList.add('hidden');
      if (drawn < ORNAMENTS.length) say('');
      else say('All hung up! Press Done when you’re happy.');
    }

    // a free-ish branch for a bauble that was still in hand when Done was pressed
    function freeSpot() {
      const taken = [...hung.children].map((c) => [parseFloat(c.style.left) / 100 * SW, parseFloat(c.style.top) / 100 * SH]);
      let best = [SW / 2, SH / 2], bestD = -1;
      for (let i = 0; i < 300; i++) {
        const x = Math.random() * SW, y = SH * (0.2 + Math.random() * 0.65);
        if (!onTree(x, y)) continue;
        const d = Math.min(...taken.map(([a, b]) => Math.hypot(a - x, b - y)), 999);
        if (d > bestD) { bestD = d; best = [x, y]; }
      }
      return best;
    }

    done.addEventListener('click', () => {
      if (finished) return;
      finished = true;
      if (loose) hang(...freeSpot());
      done.classList.add('hidden');
      say('');
      stage.classList.add('dt-finale');
      A.celebrate(3000).then(() => { if (alive) A.close(); });
    });

    showStep();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  },
});
