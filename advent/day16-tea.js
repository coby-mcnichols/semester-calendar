/* Day 16: make us a drink. The kitchen counter from her picture: scoop from the five boxes
   (hot cocoa at the back, sugar, catnip, coffee, flowers) into the teapot, pour in milk from the carton,
   pour the pot into the cup, then drag the finished cup down to whoever ordered it.
   Pour the pot or the cup out in the sink to start over.
   The door opens on the Christmas card making (day11-cards.js); when the cards are done,
   a pop-up says it's time for a warm drink, and then the drinks game starts.
   Her picture of the two of us over tea (tea-break.webp) is the very end.
   Everything is placed in the kitchen picture's own pixels (852 x 628). */
function mountTea(root, A) {
    const ART = 'assets/advent/door16/';
    const V = '?v=4';                              // bump when the pictures are remade, so no old copies are kept
    const AW = 852, AH = 628;

    // What's in each box, its colour in a drink, and its outline to grab it by (front boxes first).
    const STUFF = {
      flower: { color: [214, 160, 112], box: [[683, 385], [765, 370], [828, 410], [825, 477], [752, 500], [683, 465]] },
      coffee: { color: [62, 40, 28],    box: [[612, 325], [680, 305], [757, 345], [757, 380], [683, 388], [683, 440], [660, 437], [612, 397]] },
      catnip: { color: [176, 182, 96],  box: [[673, 283], [745, 262], [820, 298], [818, 362], [765, 380], [757, 345], [690, 310]] },
      sugar:  { color: null,            box: [[540, 272], [625, 262], [682, 298], [612, 325], [612, 390], [590, 382], [540, 352]] },
      cocoa:  { color: [104, 58, 34],   box: [[494, 213], [585, 200], [640, 232], [640, 262], [540, 272], [540, 300], [494, 285]] },
    };
    const MILK = [240, 233, 220], WATER = [212, 196, 170];
    const ORDERS = [
      { who: 'Coby', what: 'Hot cocoa with milk', needs: ['cocoa', 'milk'] },
      { who: 'The Kitties', what: 'Catnip tea', needs: ['catnip'] },
      { who: 'Melka', what: 'Flower tea with sugar', needs: ['flower', 'sugar'] },
    ];
    const SPOON_TIP = [40, 53];                    // where the pointer drawn on every spoon picture points

    // Things that move, at rest: [x, y, w, h] in kitchen pixels.
    const HOME = { pot: [162, 179, 312, 248], cup: [359, 404, 205, 158], milk: [588, 39, 159, 251] };
    const POT_SPOUT = [308, 72], POT_TOP = [150, 12];  // in the teapot picture
    const CUP_LIP = [42, 30];                          // the cup's left rim, in the cup picture
    const MILK_CAP = [102, 30];                        // the carton's cap
    const CUP_SURF = { cx: 108, cy: 37, rx: 55, ry: 18 };  // the cup's drink, in the cup picture
    const SINK = [0, 360, 300, 628];
    const POT_ZONE = [190, 180, 450, 428], CUP_ZONE = [362, 400, 562, 565];

    /* ---------- build ---------- */
    const wrap = A.el('div', 'tea');
    const scene = A.el('div', 'tea-scene');
    const bg = A.el('img', 'tea-bg');
    bg.src = ART + 'kitchen.png' + V;
    bg.alt = 'A kitchen counter with a sink, five boxes of tea things and a carton of milk';
    bg.draggable = false;
    scene.appendChild(bg);

    function place(el, x, y, w, h) {
      el.style.left = (x / AW * 100) + '%';
      el.style.top = (y / AH * 100) + '%';
      if (w != null) el.style.width = (w / AW * 100) + '%';
      if (h != null) el.style.height = (h / AH * 100) + '%';
    }
    function img(name, cls) {
      const i = A.el('img', cls);
      i.src = ART + name + V;
      i.alt = '';
      i.draggable = false;
      return i;
    }

    // the milk
    const milk = A.el('div', 'tea-thing tea-milk');
    milk.appendChild(img('milk.png'));
    place(milk, ...HOME.milk);

    // the teapot: picture, then its water (body + top surface), then bits floating on it
    const pot = A.el('div', 'tea-thing tea-pot');
    const potLiq = A.el('div', 'tea-liq');
    const potSurf = A.el('div', 'tea-liq tea-surf');
    const potBits = A.el('div', 'tea-bits');
    pot.append(img('teapot.png'), potLiq, potSurf, potBits);
    place(pot, ...HOME.pot);

    // the cup: picture, its drink, bits
    const cup = A.el('div', 'tea-thing tea-cup');
    const cupLiq = A.el('div', 'tea-cupliq');
    cup.append(img('cup.png'), cupLiq);
    place(cup, ...HOME.cup);
    cupLiq.style.left = ((CUP_SURF.cx - CUP_SURF.rx) / HOME.cup[2] * 100) + '%';
    cupLiq.style.top = ((CUP_SURF.cy - CUP_SURF.ry) / HOME.cup[3] * 100) + '%';
    cupLiq.style.width = (CUP_SURF.rx * 2 / HOME.cup[2] * 100) + '%';
    cupLiq.style.height = (CUP_SURF.ry * 2 / HOME.cup[3] * 100) + '%';

    // the boxes standing in front of the carton's foot, laid over it while it's at home
    const front = img('front.png', 'tea-front');
    place(front, 585, 195, 167, 125);

    const streamEl = A.el('div', 'tea-stream hidden');
    scene.append(milk, front, pot, cup, streamEl);

    // the order bar
    const bar = A.el('div', 'tea-bar');
    const slots = ORDERS.map((o) => {
      const s = A.el('div', 'tea-slot');
      const mini = A.el('div', 'tea-mini');
      const label = A.el('div', 'tea-order');
      label.append(A.el('b', null, o.who), A.el('span', null, o.what));
      s.append(mini, label);
      bar.appendChild(s);
      return { el: s, mini, done: false, order: o };
    });

    const finale = A.el('div', 'tea-finale hidden');
    const table = img('tea-break.webp');
    table.alt = 'The two of us drinking tea at a table by the window, the three cats on the rug';
    const back = A.el('button', 'btn', 'Back to the calendar');
    back.type = 'button';
    back.addEventListener('click', () => A.close());
    finale.append(table, A.el('p', 'tea-cheers', 'All served! Cheers, my love ☕'), back);

    wrap.append(scene, bar, finale);
    root.appendChild(wrap);

    /* ---------- state ---------- */
    let potHas = new Set();                // water is always there; these are what's been added
    let cupHas = null;                     // null = empty cup; else a Set (may hold 'milk' only)
    let busy = false;                      // an animation is playing
    let drag = null;

    const rgb = (c) => 'rgb(' + c.map(Math.round).join(',') + ')';
    function mixColor(has) {
      const teas = [...has].filter((k) => STUFF[k] && STUFF[k].color);
      let c;
      if (teas.length) {
        c = [0, 1, 2].map((i) => teas.reduce((s, k) => s + STUFF[k].color[i], 0) / teas.length);
      } else {
        c = has.has('milk') && !has.has('water') ? MILK : WATER;
      }
      if (has.has('milk') && teas.length) c = c.map((v, i) => v * 0.8 + MILK[i] * 0.2);   // a splash: still rich
      else if (has.has('milk')) c = c.map((v, i) => v * 0.3 + MILK[i] * 0.7);
      return c;
    }
    const lighter = (c, t) => c.map((v) => v + (255 - v) * t);

    function bitsFor(box, has, area, seed) {
      box.innerHTML = '';
      let n = seed;
      const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
      for (const k of has) {
        if (k !== 'catnip' && k !== 'flower') continue;   // only leaves and petals float; the rest just colour it
        for (let i = 0; i < 3; i++) {
          const b = img('bit-' + k + '.png', 'tea-bit');
          b.style.left = (area[0] + rnd() * (area[2] - area[0])) + '%';
          b.style.top = (area[1] + rnd() * (area[3] - area[1])) + '%';
          b.style.transform = 'translate(-50%,-50%) rotate(' + Math.round(rnd() * 360) + 'deg)';
          box.appendChild(b);
        }
      }
    }

    function drawPot() {
      const c = mixColor(potHas);
      const plain = potHas.size === 0;
      potLiq.style.background = rgb(c);
      potSurf.style.background = rgb(lighter(c, 0.22));
      pot.classList.toggle('plain', plain);
      // the surface spans about x 70-220, y 100-152 of the teapot picture
      bitsFor(potBits, potHas, [26, 44, 66, 58], 7);
    }
    function drawCup() {
      cup.classList.toggle('empty', !cupHas);
      if (!cupHas) return;
      const c = mixColor(cupHas);                 // nothing solid ever goes in the cup: just the drink
      cupLiq.style.background = 'radial-gradient(ellipse at 50% 40%, ' + rgb(lighter(c, 0.12)) + ', ' + rgb(c) + ' 75%)';
    }

    /* ---------- geometry ---------- */
    function toArt(e) {
      const r = scene.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * AW, (e.clientY - r.top) / r.height * AH];
    }
    const inBox = (p, b) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
    function inPoly(p, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    }
    // the cup counts as served anywhere below the counter: on the order bar or just off the picture's foot
    function overBar(e) {
      return e.clientY >= scene.getBoundingClientRect().bottom - 8;
    }

    // What's under the pointer, front to back.
    function hit(p) {
      if (inBox(p, CUP_ZONE)) return { kind: 'cup' };
      if (inBox(p, POT_ZONE)) return { kind: 'pot' };
      for (const k of Object.keys(STUFF)) if (inPoly(p, STUFF[k].box)) return { kind: 'spoon', what: k };
      if (inBox(p, [592, 40, 746, 270])) return { kind: 'milk' };
      return null;
    }

    // Put a thing so that its own point `pt` (in its picture's pixels) lands on `at`,
    // turned by `deg` around its middle (and mirrored if flip).
    function poseAt(el, size, pt, at, deg, flip) {
      const cx = size[2] / 2, cy = size[3] / 2;
      let dx = (pt[0] - cx) * (flip ? -1 : 1), dy = pt[1] - cy;
      const a = deg * Math.PI / 180;
      const rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
      place(el, at[0] - rx - cx, at[1] - ry - cy);
      el.style.transform = 'rotate(' + deg + 'deg)';
      el.classList.toggle('flip', !!flip);         // the picture turns round inside, on its own
    }

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let alive = true;

    async function pour(from, to, color, ms) {
      place(streamEl, from[0] - 4, from[1], 8, Math.max(4, to - from[1]));
      streamEl.style.background = rgb(color);
      streamEl.classList.remove('hidden', 'stop');
      void streamEl.offsetWidth;
      streamEl.classList.add('go');
      await wait(ms);
      streamEl.classList.add('stop');
      await wait(260);
      streamEl.classList.remove('go', 'stop');
      streamEl.classList.add('hidden');
    }

    function goHome(el, key) {
      el.classList.add('settle');
      place(el, ...HOME[key]);
      el.style.transform = '';
      el.classList.remove('flip');
      setTimeout(() => el.classList.remove('settle', 'lifted'), 380);
    }

    /* ---------- pointer ---------- */
    scene.addEventListener('pointerdown', (e) => {
      if (busy || drag) return;
      const p = toArt(e);
      const h = hit(p);
      if (!h) return;
      e.preventDefault();
      try { scene.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
      if (h.kind === 'spoon') {
        const s = img('spoon-' + h.what + '.png', 'tea-spoon');
        scene.appendChild(s);
        place(s, p[0] - SPOON_TIP[0], p[1] - SPOON_TIP[1], 161, 96);
        scene.classList.add('spooning');
        drag = { kind: 'spoon', what: h.what, el: s, id: e.pointerId };
        return;
      }
      const el = h.kind === 'pot' ? pot : h.kind === 'cup' ? cup : milk;
      const home = HOME[h.kind];
      el.classList.add('lifted');
      drag = { kind: h.kind, el, id: e.pointerId, off: [p[0] - home[0], p[1] - home[1]] };
    });

    scene.addEventListener('pointermove', (e) => {
      const p = toArt(e);
      if (!drag) {
        scene.style.cursor = !busy && hit(p) ? 'grab' : '';
        return;
      }
      if (e.pointerId !== drag.id) return;
      if (drag.kind === 'spoon') {
        place(drag.el, p[0] - SPOON_TIP[0], p[1] - SPOON_TIP[1]);
        drag.el.classList.toggle('aim', (inBox(p, POT_ZONE) && !inBox(p, CUP_ZONE)) || (drag.what === 'sugar' && cupHas && inBox(p, CUP_ZONE)));
        return;
      }
      place(drag.el, p[0] - drag.off[0], p[1] - drag.off[1]);
      // lean a little when it's over somewhere it can pour
      let lean = 0;
      if (drag.kind === 'milk' && (inBox(p, POT_ZONE) || inBox(p, CUP_ZONE))) lean = -14;
      if (drag.kind === 'pot' && inBox(p, CUP_ZONE)) lean = 10;
      if (drag.kind === 'pot') {
        const sink = inBox(p, SINK) && !inBox(p, CUP_ZONE);
        drag.el.classList.toggle('flip', sink);     // turn round so the spout faces the sink
        if (sink) lean = -10;
      }
      if (drag.kind === 'cup' && inBox(p, SINK)) lean = -12;
      drag.el.style.transform = lean ? 'rotate(' + lean + 'deg)' : '';
    });

    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      scene.classList.remove('spooning');
      const p = toArt(e);
      if (d.kind === 'spoon') return dropSpoon(d, p);
      if (d.kind === 'milk') return dropMilk(p);
      if (d.kind === 'pot') return dropPot(p);
      return dropCup(p, e);
    }
    scene.addEventListener('pointerup', endDrag);
    scene.addEventListener('pointercancel', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      scene.classList.remove('spooning');
      if (d.kind === 'spoon') d.el.remove();
      else goHome(d.el, d.kind);
    });

    /* ---------- drops ---------- */
    async function dropSpoon(d, p) {
      // spoons go in the teapot; only sugar may go in a poured cup (it melts away: nothing solid in the cup)
      const intoCup = inBox(p, CUP_ZONE) && d.what === 'sugar' && cupHas;
      if (!intoCup && (!inBox(p, POT_ZONE) || inBox(p, CUP_ZONE))) {
        d.el.classList.add('fade');
        setTimeout(() => d.el.remove(), 250);
        return;
      }
      d.el.classList.add('tip');
      await wait(260);
      d.el.classList.add('fade');
      setTimeout(() => d.el.remove(), 250);
      if (!alive) return;
      if (intoCup) { cupHas.add('sugar'); drawCup(); ripple(cup); return; }
      potHas.add(d.what);
      drawPot();
      ripple(pot);
    }

    function ripple(el) {
      el.classList.remove('plop');
      void el.offsetWidth;
      el.classList.add('plop');
    }

    async function dropMilk(p) {
      const intoPot = inBox(p, POT_ZONE), intoCup = !intoPot && inBox(p, CUP_ZONE);
      if (!intoPot && !intoCup) return goHome(milk, 'milk');
      busy = true;
      milk.classList.add('settle');
      const at = intoPot ? [HOME.pot[0] + 170, HOME.pot[1] - 30] : [HOME.cup[0] + 104, HOME.cup[1] - 40];
      poseAt(milk, HOME.milk, MILK_CAP, at, -62);
      await wait(380);
      const floor = intoPot ? HOME.pot[1] + 40 : HOME.cup[1] + CUP_SURF.cy;
      if (intoPot) streamEl.classList.add('behind'); else streamEl.classList.remove('behind');
      await pour([at[0], at[1] + 4], floor, MILK, 700);
      if (!alive) return;
      if (intoPot) { potHas.add('milk'); drawPot(); ripple(pot); }
      else {
        if (!cupHas) cupHas = new Set();
        cupHas.add('milk');
        drawCup();
        ripple(cup);
      }
      goHome(milk, 'milk');
      busy = false;
    }

    async function dropPot(p) {
      const toCup = inBox(p, CUP_ZONE), toSink = !toCup && inBox(p, SINK);
      if (!toCup && !toSink) return goHome(pot, 'pot');
      busy = true;
      pot.classList.add('settle');
      streamEl.classList.remove('behind');
      const color = mixColor(potHas);
      if (toCup) {
        const at = [HOME.cup[0] + CUP_SURF.cx, HOME.cup[1] - 50];
        poseAt(pot, HOME.pot, POT_SPOUT, at, 38);
        await wait(380);
        await pour(at, HOME.cup[1] + CUP_SURF.cy, color, 800);
        if (!alive) return;
        cupHas = new Set([...(cupHas || []), ...potHas, 'water']);
        drawCup();
        ripple(cup);
      } else {
        // turned round so the spout faces the sink
        const at = [170, 410];
        poseAt(pot, HOME.pot, POT_SPOUT, at, -40, true);
        await wait(380);
        await pour(at, 560, color, 800);
        if (!alive) return;
      }
      potHas = new Set();      // filled back up with fresh water
      drawPot();
      goHome(pot, 'pot');
      busy = false;
    }

    async function dropCup(p, e) {
      if (overBar(e)) return serve();
      if (!inBox(p, SINK)) return goHome(cup, 'cup');
      if (!cupHas) return goHome(cup, 'cup');
      busy = true;
      cup.classList.add('settle');
      streamEl.classList.remove('behind');
      const at = [160, 430];
      const color = mixColor(cupHas);
      poseAt(cup, HOME.cup, CUP_LIP, at, -80);
      await wait(380);
      cupLiq.classList.add('hidden');
      await pour(at, 560, color, 600);
      if (!alive) return;
      cupHas = null;
      cupLiq.classList.remove('hidden');
      drawCup();
      goHome(cup, 'cup');
      busy = false;
    }

    function serve() {
      if (!cupHas) {
        A.toast('That cup’s empty!');
        A.wiggle(bar);
        return goHome(cup, 'cup');
      }
      const has = [...cupHas].filter((k) => k !== 'water').sort().join('+');
      const slot = slots.find((s) => !s.done && [...s.order.needs].sort().join('+') === has);
      if (!slot) {
        const done = slots.find((s) => s.done && [...s.order.needs].sort().join('+') === has);
        A.toast(done ? done.order.who + ' already has one!' : 'Hmm… nobody ordered that one.');
        A.wiggle(bar);
        return goHome(cup, 'cup');
      }
      slot.done = true;
      slot.el.classList.add('done');
      // a little copy of the finished cup goes in the slot
      const mini = cup.cloneNode(true);
      mini.className = 'tea-thing tea-cup tea-cupmini';
      mini.removeAttribute('style');
      slot.mini.appendChild(mini);
      A.wiggle(slot.el);
      // and a clean cup appears on the saucer
      cupHas = null;
      drawCup();
      cup.classList.remove('lifted');
      place(cup, ...HOME.cup);
      cup.style.transform = '';
      cup.classList.add('fresh');
      setTimeout(() => cup.classList.remove('fresh'), 500);
      if (slots.every((s) => s.done)) finish();
    }

    async function finish() {
      busy = true;
      await A.celebrate(2600);
      if (!alive) return;
      scene.classList.add('hidden');
      bar.classList.add('hidden');
      finale.classList.remove('hidden');
    }

    drawPot();
    drawCup();
    return () => { alive = false; };
}

Advent.day(16, {
  title: 'Day 16 · Christmas Cards, then a Warm Drink',
  wide: true,
  mount(root, A) {
    let cleanup = null, alive = true;
    const swap = (fn) => { if (cleanup) cleanup(); root.innerHTML = ''; cleanup = fn() || null; };

    // 1. the cards; their last screen hands over to the pop-up instead of closing
    swap(() => window.CardMaking.mount(root, A, { onDone: teaBreak }));

    // 2. the pop-up: her picture, and off to make something warm
    function teaBreak() {
      if (!alive) return;
      const pop = A.el('div', 'tea-break');
      const card = A.el('div', 'tea-break-card');
      const go = A.el('button', 'btn', 'Let’s make the drinks →');
      go.type = 'button';
      card.append(A.el('p', 'tea-cheers', 'That tired me out! Let’s have something warm to drink.'), go);
      pop.appendChild(card);
      root.appendChild(pop);
      go.addEventListener('click', () => { if (alive) swap(() => mountTea(root, A)); });
    }

    return () => { alive = false; if (cleanup) cleanup(); };
  },
});
