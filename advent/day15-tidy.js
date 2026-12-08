/* Day 15: tidying up, in the manner of a quiet sorting puzzle.
   Each page is a shelf of things in a muddle. Drag one onto another's spot and they swap.
   No rules are written down: the page's name is the only clue, and the shelf settles when
   everything is in the right order, left to right. A little ? lights up the first thing
   that's in the wrong place, if you get stuck.
   ?peek&d15=N starts on page N (1-based), for testing. */
Advent.day(15, {
  title: 'Day 15 · A Little Tidying',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door15/';
    // order: the pieces from left to right once tidy (numbers are the sheet's pieces)
    // hang: they dangle from a string instead of standing on the shelf
    const PAGES = [
      { name: 'Christmas hats', sheet: 'hats', order: [1, 2, 3, 4, 5] },
      { name: 'Gingerbread men', sheet: 'gingerbread', order: [1, 2, 3, 4, 5] },
      // the tabby bowl's tag hangs below its base: sink it so the base sits on the shelf
      // (sink: sheet piece → picture pixels below the base)
      { name: 'Cat bowls', sheet: 'bowls', order: [1, 2, 3], sink: { 3: 42 } }, // cheese, black, tabby
      { name: 'Christmas ornaments', sheet: 'ornaments', order: [1, 2, 3, 4, 5, 6, 7], hang: true },
      // least to most holes, and each one smaller than the last (shrink: the last one's size)
      { name: 'Churu', sheet: 'churu', order: [1, 2, 3, 4, 5, 6, 7, 8], shrink: 0.62 },
      { name: 'Candy canes', sheet: 'canes', order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
      { name: 'Stolen hair ties', sheet: 'hairties', order: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], either: true }, // small to big, or big to small
    ];
    const GAP = 0.04;            // space between pieces, as a share of the shelf's width

    const wrap = A.el('div', 'td15');
    const head = A.el('div', 'td15-head');
    const pageName = A.el('div', 'td15-name');
    const dots = A.el('div', 'td15-dots');
    head.append(pageName, dots);
    const stage = A.el('div', 'td15-stage');
    const foot = A.el('div', 'td15-foot');
    const hint = A.el('button', 'td15-hint', '?');
    hint.type = 'button';
    hint.title = 'A little nudge';
    foot.append(hint);
    wrap.append(head, stage, foot);
    root.appendChild(wrap);

    let pages = [], at = 0, slots = [], gap = 0, items = [], done = false, drag = null, dead = false;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };

    /* ---------- sound: soft wooden taps ---------- */
    let ac = null;
    function tap(freq, vol, len) {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.7, t + len);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + len);
    }
    const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];

    /* ---------- loading ---------- */
    function loadImg(src) {
      return new Promise((res) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => res(null);
        i.src = src;
      });
    }
    // a page whose pictures aren't there yet is left out
    Promise.all(PAGES.map((p) => Promise.all(p.order.map((k) => loadImg(ART + p.sheet + '-' + k + '.png')))))
      .then((imgs) => {
        if (dead) return;
        pages = PAGES.map((p, i) => ({ ...p, imgs: imgs[i] })).filter((p) => p.imgs.every(Boolean));
        const q = parseInt(new URLSearchParams(location.search).get('d15'), 10);
        at = q > 0 ? Math.min(q, pages.length) - 1 : 0;
        dots.innerHTML = '';
        pages.forEach(() => dots.appendChild(A.el('span', 'td15-dot')));
        startPage();
      });

    /* ---------- a page ---------- */
    function startPage() {
      const p = pages[at];
      done = false;
      stage.innerHTML = '';
      stage.className = 'td15-stage' + (p.hang ? ' hang' : '');
      if (p.hang) stage.appendChild(A.el('div', 'td15-string'));
      else stage.appendChild(A.el('div', 'td15-shelf'));
      pageName.textContent = p.name;
      [...dots.children].forEach((d, i) => d.className = 'td15-dot' + (i < at ? ' done' : i === at ? ' now' : ''));
      hint.disabled = false;

      // slots[k] is the k-th place from the left; the piece that belongs there is p.imgs[k]
      const n = p.order.length;
      const deal = muddle(n);
      items = p.imgs.map((img, want) => {
        const el = document.createElement('img');
        el.src = img.src;
        el.className = 'td15-item';
        el.draggable = false;
        el.alt = '';
        stage.appendChild(el);
        return { el, img, want, slot: -1 };
      });
      slots = [];
      deal.forEach((want, k) => { items[want].slot = k; });
      layout(true);
      items.forEach((it, i) => {
        it.el.classList.add('arrive');
        it.el.style.animationDelay = (i * 40) + 'ms';
      });
    }

    // a shuffle with as few pieces already in place as possible, and never already tidy
    function muddle(n) {
      let best = null, bestFixed = Infinity;
      for (let tries = 0; tries < 60; tries++) {
        const a = [...Array(n).keys()];
        for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        // tidy back to front would look finished the other way round, so that's out too
        if (n > 2 && a.every((v, i) => v === n - 1 - i)) continue;
        const fixed = a.filter((v, i) => v === i).length;
        if (fixed < bestFixed) { best = a; bestFixed = fixed; }
        if (fixed === 0) break;
      }
      return best;
    }

    // Pieces stand on the shelf (or hang from the string), with even gaps between them
    // whatever order they're in.
    function layout(instant) {
      const p = pages[at];
      if (!p) return;
      const W = stage.clientWidth, H = stage.clientHeight;
      const tops = 0.14 * H, floor = H * 0.86;
      // how big each piece is drawn, relative to its picture, before the page's scale
      const n = p.imgs.length;
      const size = (k) => (p.shrink && n > 1 ? 1 - (1 - p.shrink) * k / (n - 1) : 1);
      const sink = (k) => ((p.sink && p.sink[p.order[k]]) || 0) * size(k);
      const widths = p.imgs.map((i, k) => i.naturalWidth * size(k));
      const heights = p.imgs.map((i, k) => i.naturalHeight * size(k) - sink(k));
      const sumW = widths.reduce((a, b) => a + b, 0);
      const usable = W * (1 - GAP * (p.imgs.length + 1));
      const scale = Math.min(usable / sumW, (floor - tops) / Math.max(...heights));
      gap = (W - sumW * scale) / (p.imgs.length + 1);
      for (const it of items) {
        const w = widths[it.want] * scale, h = it.img.naturalHeight * size(it.want) * scale;
        it.w = w; it.h = h;
        it.el.style.width = w + 'px';
        it.el.style.height = h + 'px';
        it.y = p.hang ? H * 0.06 : floor - h + sink(it.want) * scale;
      }
      arrange(instant);
    }
    // the centre of each place, packed left to right from the pieces now in them
    function arrange(instant) {
      let x = gap;
      slots = items.map(() => 0);
      for (let k = 0; k < items.length; k++) {
        const it = items.find((o) => o.slot === k);
        slots[k] = x + it.w / 2;
        x += it.w + gap;
      }
      for (const it of items) {
        if (drag && drag.it === it) continue;
        if (instant) it.el.style.transition = 'none';
        place(it);
        if (instant) { void it.el.offsetWidth; it.el.style.transition = ''; }
      }
    }
    function place(it) {
      it.x = slots[it.slot] - it.w / 2;
      it.el.style.transform = 'translate(' + it.x + 'px,' + it.y + 'px)';
    }

    /* ---------- dragging ---------- */
    function pointFor(e) {
      const r = stage.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    stage.addEventListener('pointerdown', (e) => {
      if (done || drag) return;
      const it = items.find((i) => i.el === e.target);
      if (!it) return;
      e.preventDefault();
      stage.setPointerCapture(e.pointerId);
      const pt = pointFor(e);
      drag = { it, id: e.pointerId, dx: pt.x - it.x, dy: pt.y - it.y, lastX: pt.x, tilt: 0 };
      it.el.classList.add('held');
      clearGlow();
      tap(330, 0.06, 0.08);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const pt = pointFor(e);
      const it = drag.it;
      // a little sway in the direction it's being pulled
      drag.tilt = Math.max(-12, Math.min(12, drag.tilt * 0.7 + (pt.x - drag.lastX) * 0.9));
      drag.lastX = pt.x;
      it.el.style.transform = 'translate(' + (pt.x - drag.dx) + 'px,' + (pt.y - drag.dy - 8) + 'px) rotate(' + drag.tilt + 'deg) scale(1.06)';
      // the place it would land in
      const k = nearest(pt.x - drag.dx + it.w / 2);
      items.forEach((o) => o.el.classList.toggle('under', o !== it && o.slot === k));
    });
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { it, dx } = drag;
      const pt = pointFor(e);
      drag = null;
      it.el.classList.remove('held');
      items.forEach((o) => o.el.classList.remove('under'));
      const k = nearest(pt.x - dx + it.w / 2);
      const other = items.find((o) => o.slot === k);
      if (other && other !== it) {
        other.slot = it.slot;
        tap(440, 0.07, 0.1);
      } else {
        tap(392, 0.05, 0.08);
      }
      it.slot = k;
      arrange();
      if (items.every((o) => o.slot === o.want) || (pages[at].either && items.every((o) => o.slot === items.length - 1 - o.want))) later(tidy, 260);
    };
    stage.addEventListener('pointerup', drop);
    stage.addEventListener('pointercancel', drop);

    function nearest(cx) {
      let best = 0;
      slots.forEach((c, k) => { if (Math.abs(c - cx) < Math.abs(slots[best] - cx)) best = k; });
      return best;
    }

    /* ---------- the nudge ---------- */
    function clearGlow() { items.forEach((o) => o.el.classList.remove('glow')); stage.querySelectorAll('.td15-spot').forEach((s) => s.remove()); }
    hint.addEventListener('click', () => {
      if (done) return;
      clearGlow();
      // the leftmost place holding the wrong thing, and the thing that belongs there
      const k = slots.findIndex((_, k) => items.find((o) => o.slot === k).want !== k);
      if (k < 0) return;
      const it = items.find((o) => o.want === k);
      it.el.classList.add('glow');
      const spot = A.el('div', 'td15-spot');
      spot.style.left = (slots[k] - 9) + 'px';
      stage.appendChild(spot);
      later(clearGlow, 2200);
    });

    /* ---------- tidy! ---------- */
    function tidy() {
      done = true;
      hint.disabled = true;
      items.forEach((it, k) => later(() => {
        it.el.classList.remove('hop');
        void it.el.offsetWidth;
        it.el.classList.add('hop');
        tap(NOTES[k % NOTES.length], 0.08, 0.35);
      }, 90 * it.want));
      const n = items.length;
      later(() => {
        const tick = A.el('div', 'td15-tick', '✓');
        stage.appendChild(tick);
        dots.children[at].className = 'td15-dot done';
      }, 90 * n + 150);
      later(() => {
        at++;
        if (at < pages.length) startPage();
        else finish();
      }, 90 * n + 1500);
    }

    function finish() {
      stage.innerHTML = '';
      stage.className = 'td15-stage end';
      pageName.textContent = 'All tidy!';
      foot.innerHTML = '';
      // one of each page, standing together
      const row = A.el('div', 'td15-endrow');
      for (const p of pages) {
        const img = document.createElement('img');
        img.src = p.imgs[p.imgs.length - 1].src;
        img.alt = '';
        row.appendChild(img);
      }
      stage.append(row);
      const note = A.el('p', 'note', 'Everything in its place. (The hair ties are still stolen.)');
      const back = A.el('button', 'btn', 'Back to the calendar');
      back.type = 'button';
      back.addEventListener('click', A.close);
      foot.append(note, back);
      A.celebrate(3800);
    }

    const onResize = () => { if (!drag) layout(true); };
    addEventListener('resize', onResize);

    return () => {
      dead = true;
      timers.forEach(clearTimeout);
      removeEventListener('resize', onResize);
      if (ac) ac.close();
    };
  },
});
