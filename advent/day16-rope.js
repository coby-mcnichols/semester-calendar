/* Day 18 (file still named day16): Churu Drop. Pick Parker or Habbi, then cut the yarn so the churu falls into the cat's mouth,
   picking up the three hair ties on the way. Nine rooms, each with one new thing: cups that grab
   the churu, a cushion to bounce on, bubbles and a squeaky mouse, magic stockings and a spray bottle,
   a sliding scratching post with Christmas lights and a laser switch, a roomba and a cucumber, and a
   rival cat's paw. Passing = feeding the cat in all nine.

   All the art is cut from her sheets by tools/make_door16_rope_art.py (sizes in day16-rope-atlas.js).
   The physics is plain Verlet: each yarn is a chain of points, and the churu also may never be further
   from a yarn's anchor than the yarn's length.

   Testing: ?peek&d16=5 starts at level 5, d16=parker / d16=habbi skips the pick, d16=debug draws the
   hit circles (and window.__d16() gives the running room). They combine: d16=habbi,7,debug.
   window.D16Engine is the physics on its own, for tools/test_door16_levels.js. */
(function () {
  'use strict';

  /* ================= the levels (1600 x 900 room; the floor is at y 880) ================= */
  // cat.x is where the cat's mouth is. ropes: a = anchor, len = yarn length (default: just taut).
  const LEVELS = [
    { room: 'room-window', name: 'One Snip', hint: true,
      candy: [800, 380], cat: { x: 800 },
      ropes: [{ a: [800, 130] }],
      ties: [[800, 520], [800, 610], [800, 700]] },
    { room: 'room-window', name: 'Swing Time',
      candy: [800, 257], cat: { x: 1400 },
      ropes: [{ a: [500, 120], len: 330 }, { a: [1100, 120], len: 330 }],
      ties: [[905, 382], [1100, 450], [1295, 382]] },
    { room: 'room-fire', name: 'Grabby Cups',
      candy: [480, 160], cat: { x: 975 },
      ropes: [{ a: [300, 90], len: 200 }],
      cups: [{ x: 740, y: 320, r: 270 }],
      ties: [[480, 290], [750, 585], [975, 660]] },
    { room: 'room-fire', name: 'Boing',
      candy: [300, 300], cat: { x: 1000 },
      ropes: [{ a: [300, 100] }],
      cushions: [{ x: 330, y: 720, w: 230, rot: 0.44 }],
      ties: [[300, 480], [590, 545], [830, 632]] },
    { room: 'room-kitchen', name: 'Bubble Trouble',
      candy: [300, 380], cat: { x: 1000 },
      ropes: [{ a: [300, 200] }],
      bubbles: [{ x: 300, y: 690 }],
      mice: [{ x: 110, y: 470, dir: 1 }],
      ties: [[300, 560], [700, 555], [972, 190]] },
    { room: 'room-kitchen', name: 'Stocking Stuffers',
      candy: [250, 200], cat: { x: 1340 },
      ropes: [{ a: [250, 60] }],
      stockings: [{ a: [250, 620], b: [1340, 150] }],
      sprays: [{ x: 1080, y: 420, dir: 1, every: 2.4, phase: 0.6 }],
      ties: [[250, 420], [1340, 300], [1340, 600]] },
    { room: 'room-garden', name: 'Twinkle Trap', help: 'Tap the laser.',
      candy: [400, 330], cat: { x: 1200 },
      sliders: [{ y: 110, x0: 300, x1: 1300, x: 400 }],
      ropes: [{ slider: 0, len: 220 }],
      lights: [{ a: [1020, 480], b: [1380, 480], laser: [1480, 250] }],
      ties: [[800, 330], [1200, 330], [1200, 640]] },
    { room: 'room-garden', name: 'Roomba Ride',
      candy: [900, 300], cat: { x: 1400 },
      ropes: [{ a: [900, 110] }],
      roombas: [{ y: 840, x0: 200, x1: 1400, speed: 260 }],
      cucumbers: [{ x: 650, y: 690 }],
      ties: [[900, 450], [900, 620], [1150, 744]] },
    { room: 'room-attic', name: 'Paws Off',
      candy: [500, 250], cat: { x: 1140 },
      ropes: [{ a: [330, 110], len: 220 }, { a: [700, 80], len: 260 }],
      cups: [{ x: 1000, y: 200, r: 260 }],
      paws: [{ x: 1140, y: 665, dir: 1, every: 3, phase: 0 }],
      ties: [[620, 330], [1000, 462], [1140, 560]] },
  ];

  /* ================= CFG: everything worth tuning ================= */
  const CFG = {
    W: 1600, H: 900, ground: 880,
    g: 1500, dt: 1 / 120, iters: 16, seg: 18,
    candyR: 32, tieR: 52, eatR: 78,
    candyDrag: 0.15, yarnDrag: 1.2,
    bubbleR: 58, bubbleLift: 380, bubbleDrag: 1.6,
    mouseReach: 560, mouseWide: 190, mousePush: 720,
    sprayReach: 470, sprayWide: 120, sprayPush: 2600, sprayFor: 0.7,
    cushionBounce: 0.92, cushionMin: 820,
    stockingR: 52, pawR: 78, pawOut: 0.35, pawHold: 0.55,
    lightsR: 20, cucumberR: 44, slideSpeed: 420,
    cats: {
      // scale on screen, and where the mouth is from the body's bottom-left, in sprite pixels
      parker: { name: 'Parker', scale: 0.72, mouth: [188, -92] },
      habbi: { name: 'Habbi', scale: 0.82, mouth: [112, -138] },
    },
  };

  /* ================= the physics, no drawing ================= */
  function Engine(level, cat) {
    const C = CFG, dt = C.dt;
    const L = JSON.parse(JSON.stringify(level));
    const w = {
      t: 0, state: 'play', why: '', got: [], events: [],
      candy: P(L.candy[0], L.candy[1]), inBubble: null, stockingCool: 0,
      ropes: [], strands: [],
      cups: (L.cups || []).map((c) => ({ ...c, used: false })),
      bubbles: (L.bubbles || []).map((b) => ({ ...b, gone: false })),
      mice: (L.mice || []).map((m) => ({ ...m, puff: 0, cool: 0 })),
      cushions: (L.cushions || []).map((c) => ({ ...c, squish: 0 })),
      stockings: L.stockings || [],
      sprays: (L.sprays || []).map((s) => ({ ...s, on: 0 })),
      paws: (L.paws || []).map((p) => ({ ...p, out: 0, stole: false })),
      lights: (L.lights || []).map((l) => ({ ...l, on: true, pulse: 0 })),
      cucumbers: L.cucumbers || [],
      roombas: (L.roombas || []).map((r) => ({ ...r, x: r.x0, v: r.speed })),
      sliders: (L.sliders || []).map((s) => ({ ...s, target: s.x })),
      ties: (L.ties || []).map((t) => ({ x: t[0], y: t[1], got: false })),
      mouth: null,
    };
    w.candy.w = 1;
    const cc = C.cats[cat] || C.cats.parker;
    w.mouth = { x: L.cat.x, y: (L.cat.y || C.ground) + cc.mouth[1] * cc.scale };

    function P(x, y) { return { x, y, px: x, py: y, w: 1 }; }
    const vel = (p) => [(p.x - p.px) / dt, (p.y - p.py) / dt];
    const setVel = (p, vx, vy) => { p.px = p.x - vx * dt; p.py = p.y - vy * dt; };
    const ev = (type, x, y, extra) => w.events.push({ type, x, y, ...extra });

    function anchorOf(r) {
      if (r.slider != null) { const s = w.sliders[r.slider]; return [s.x, s.y]; }
      return r.a;
    }
    // a yarn from the anchor to the churu, laid out straight
    function addRope(def) {
      const [ax, ay] = anchorOf(def);
      const c = w.candy;
      const d = Math.hypot(c.x - ax, c.y - ay);
      const len = def.len || d;
      const n = Math.max(3, Math.round(len / C.seg));
      const pts = [];
      for (let i = 0; i <= n; i++) {
        if (i === n) { pts.push(c); break; }
        const f = i / n;
        // slack yarn sags a little at the start so it doesn't twang
        const sag = Math.sin(f * Math.PI) * Math.sqrt(Math.max(0, len * len - d * d)) * 0.5;
        pts.push(P(ax + (c.x - ax) * f, ay + (c.y - ay) * f + sag));
      }
      pts[0].w = 0;
      w.ropes.push({ ...def, pts, len, rest: len / n, alive: true });
    }
    L.ropes.forEach(addRope);

    // let the yarn settle for a moment before the player sees it (the churu stays put)
    for (let k = 0; k < 90; k++) { const keep = [w.candy.x, w.candy.y]; yarnStep(); w.candy.x = w.candy.px = keep[0]; w.candy.y = w.candy.py = keep[1]; }

    function yarnStep() {
      const drag = 1 - C.yarnDrag * dt;
      for (const r of w.ropes.concat(w.strands)) {
        for (let i = 1; i < r.pts.length; i++) {
          const p = r.pts[i];
          if (p === w.candy || p.pinned) continue;
          const vx = (p.x - p.px) * drag, vy = (p.y - p.py) * drag;
          p.px = p.x; p.py = p.y;
          p.x += vx; p.y += vy + C.g * dt * dt;
        }
      }
      for (let it = 0; it < C.iters; it++) {
        for (const r of w.ropes.concat(w.strands)) {
          if (r.alive || r.strand === 'anchor') {
            const [ax, ay] = anchorOf(r);
            r.pts[0].x = ax; r.pts[0].y = ay;
          }
          if (r.strand === 'candy') { const e = r.pts[r.pts.length - 1]; e.x = w.candy.x; e.y = w.candy.y; }
          const pts = r.pts;
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const wa = (i === 0 && (r.alive || r.strand === 'anchor')) ? 0 : (a === w.candy ? 0 : 1);
            const wb = b === w.candy ? (r.alive ? 0.06 : 0) : (r.strand === 'candy' && i + 1 === pts.length - 1 ? 0 : 1);
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.0001;
            const s = (d - r.rest) / d / ((wa + wb) || 1);
            a.x += dx * s * wa; a.y += dy * s * wa;
            b.x -= dx * s * wb; b.y -= dy * s * wb;
          }
        }
      }
    }

    function step() {
      if (w.state !== 'play') { yarnStep(); w.t += dt; return; }
      w.t += dt;
      const c = w.candy;

      // moving things
      for (const s of w.sliders) {
        const d = Math.max(s.x0, Math.min(s.x1, s.target)) - s.x;
        s.x += Math.max(-C.slideSpeed * dt, Math.min(C.slideSpeed * dt, d * 12 * dt));
      }
      for (const r of w.roombas) {
        r.x += r.v * dt;
        if (r.x > r.x1) { r.x = r.x1; r.v = -Math.abs(r.v); }
        if (r.x < r.x0) { r.x = r.x0; r.v = Math.abs(r.v); }
      }
      for (const m of w.mice) { m.puff = Math.max(0, m.puff - dt); m.cool = Math.max(0, m.cool - dt); }
      for (const k of w.cushions) k.squish = Math.max(0, k.squish - dt);
      for (const s of w.sprays) {
        const ph = (w.t + s.phase) % s.every;
        s.on = ph < C.sprayFor ? ph / C.sprayFor : 0;
      }
      for (const p of w.paws) {
        if (p.stole) continue;
        const ph = (w.t + p.phase) % p.every, o = C.pawOut, h = C.pawHold;
        p.out = ph < o ? ph / o : ph < o + h ? 1 : ph < o + h + o ? 1 - (ph - o - h) / o : 0;
      }
      for (const l of w.lights) l.pulse = Math.max(0, l.pulse - dt);
      w.stockingCool = Math.max(0, w.stockingCool - dt);

      // the churu
      let [vx, vy] = vel(c);
      let ax = 0, ay = C.g;
      if (w.inBubble) {
        ay = -C.bubbleLift;
        vx *= 1 - C.bubbleDrag * dt; vy *= 1 - C.bubbleDrag * dt;
      } else {
        vx *= 1 - C.candyDrag * dt; vy *= 1 - C.candyDrag * dt;
      }
      for (const s of w.sprays) {
        if (!s.on) continue;
        const dx = (c.x - s.x) * s.dir, dy = c.y - (s.y - 30);
        if (dx > 20 && dx < C.sprayReach && Math.abs(dy) < C.sprayWide + dx * 0.25) ax += C.sprayPush * s.dir;
      }
      c.px = c.x; c.py = c.y;
      c.x += vx * dt + ax * dt * dt; c.y += vy * dt + ay * dt * dt;

      yarnStep();
      // the yarn may go slack but never stretch: pull the churu back inside each yarn's reach
      for (let k = 0; k < 2; k++) {
        for (const r of w.ropes) {
          if (!r.alive) continue;
          const [axx, ayy] = anchorOf(r);
          const dx = c.x - axx, dy = c.y - ayy, d = Math.hypot(dx, dy);
          if (d > r.len) { c.x = axx + dx / d * r.len; c.y = ayy + dy / d * r.len; }
        }
      }

      // cups grab the churu when it comes close
      for (const u of w.cups) {
        if (u.used) continue;
        const d = Math.hypot(c.x - u.x, c.y - u.y);
        if (d < u.r) { u.used = true; addRope({ a: [u.x, u.y], len: d, cup: true }); ev('grab', u.x, u.y); }
      }
      // floating bubbles
      if (!w.inBubble) {
        for (const b of w.bubbles) {
          if (!b.gone && Math.hypot(c.x - b.x, c.y - b.y) < C.bubbleR + C.candyR * 0.4) {
            b.gone = true; w.inBubble = b; ev('bubble', c.x, c.y);
            [vx, vy] = vel(c); setVel(c, vx * 0.3, vy * 0.2);
          }
        }
      }
      // cushions bounce it back up
      for (const k of w.cushions) {
        const cs = Math.cos(k.rot), sn = Math.sin(k.rot);
        const rx = c.x - k.x, ry = c.y - k.y;
        const lx = rx * cs + ry * sn, ly = -rx * sn + ry * cs;
        const top = -18;
        if (Math.abs(lx) < k.w / 2 && ly + C.candyR > top && ly < 40) {
          let [gx, gy] = vel(c);
          const lvx = gx * cs + gy * sn, lvy = -gx * sn + gy * cs;
          if (lvy > 0) {
            const nvy = -Math.max(lvy * C.cushionBounce, C.cushionMin);
            const ly2 = top - C.candyR;
            c.x = k.x + lx * cs - ly2 * sn; c.y = k.y + lx * sn + ly2 * cs;
            setVel(c, lvx * cs - nvy * sn, lvx * sn + nvy * cs);
            k.squish = 0.22; ev('boing', c.x, c.y);
          }
        }
      }
      // cucumbers are solid
      for (const k of w.cucumbers) {
        const dx = c.x - k.x, dy = c.y - k.y, d = Math.hypot(dx, dy), min = C.cucumberR + C.candyR;
        if (d < min) {
          const nx = dx / d, ny = dy / d;
          c.x = k.x + nx * min; c.y = k.y + ny * min;
          let [gx, gy] = vel(c);
          const vn = gx * nx + gy * ny;
          if (vn < 0) { gx -= 1.35 * vn * nx; gy -= 1.35 * vn * ny; setVel(c, gx * 0.9, gy * 0.9); ev('bonk', c.x, c.y); }
        }
      }
      // roombas give it a ride
      for (const r of w.roombas) {
        const top = r.y - 64;
        if (Math.abs(c.x - r.x) < 92 && c.y + C.candyR > top && c.y < r.y) {
          const [, gy] = vel(c);
          if (gy >= 0) {
            c.y = top - C.candyR;
            setVel(c, r.v, gy > 300 ? -gy * 0.25 : 0);
            if (gy > 300) ev('thud', c.x, c.y);
          }
        }
      }
      // magic stockings: in one, out of the other (only when nothing holds it)
      if (!w.stockingCool && !w.ropes.some((r) => r.alive)) {
        for (const s of w.stockings) {
          for (const [from, to] of [[s.a, s.b], [s.b, s.a]]) {
            if (Math.hypot(c.x - from[0], c.y - from[1]) < C.stockingR) {
              const [gx, gy] = vel(c);
              c.x = to[0]; c.y = to[1]; setVel(c, gx, gy);
              w.stockingCool = 0.6; ev('whoosh', to[0], to[1], { from });
              break;
            }
          }
        }
      }
      // hair ties
      for (const t of w.ties) {
        if (!t.got && Math.hypot(c.x - t.x, c.y - t.y) < C.tieR) { t.got = true; w.got.push(t); ev('tie', t.x, t.y); }
      }
      // dangers
      for (const l of w.lights) {
        if (!l.on) continue;
        if (segDist(c.x, c.y, l.a[0], l.a[1], (l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2 + 30) < C.lightsR + C.candyR ||
            segDist(c.x, c.y, (l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2 + 30, l.b[0], l.b[1]) < C.lightsR + C.candyR) {
          return lose('zap');
        }
      }
      for (const p of w.paws) {
        if (p.out > 0.6 && Math.hypot(c.x - p.x, c.y - p.y) < C.pawR) { p.stole = true; p.out = 1; return lose('paw'); }
      }
      // the cat
      if (Math.hypot(c.x - w.mouth.x, c.y - w.mouth.y) < C.eatR) { w.state = 'won'; ev('eat', c.x, c.y); return; }
      if (c.y > C.H + 60 || c.y < -260 || c.x < -200 || c.x > C.W + 200) return lose(w.inBubble && c.y < 0 ? 'floated' : 'fell');
    }

    function lose(why) {
      w.state = 'lost'; w.why = why;
      for (const r of w.ropes) if (r.alive) cutAt(r, Math.floor(r.pts.length / 2));
      ev('lose', w.candy.x, w.candy.y, { why });
    }

    function segDist(px, py, ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
      return Math.hypot(px - ax - dx * t, py - ay - dy * t);
    }

    function cutAt(r, i) {
      r.alive = false;
      const a = r.pts.slice(0, i + 1);
      const b = r.pts.slice(i + 1).map((p) => (p === w.candy ? { x: p.x, y: p.y, px: p.x, py: p.y, w: 0 } : p));
      w.strands.push({ ...r, pts: a, strand: 'anchor', fade: 1 });
      if (b.length > 1) w.strands.push({ ...r, pts: b, strand: 'candy', fade: 1 });
      w.ropes = w.ropes.filter((x) => x !== r);
    }

    function crosses(ax, ay, bx, by, cx, cy, dx, dy) {
      const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
      if (!d) return false;
      const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
      const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
      return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    }

    // a swipe from (ax, ay) to (bx, by): cut every yarn it crosses
    function swipe(ax, ay, bx, by) {
      let n = 0;
      for (const r of w.ropes.slice()) {
        for (let i = 0; i < r.pts.length - 1; i++) {
          const p = r.pts[i], q = r.pts[i + 1];
          if (crosses(ax, ay, bx, by, p.x, p.y, q.x, q.y)) { cutAt(r, i); ev('snip', (p.x + q.x) / 2, (p.y + q.y) / 2); n++; break; }
        }
      }
      return n;
    }

    // a tap: pop the bubble, squeak the mouse, flick the laser switch
    function tap(x, y) {
      if (w.state !== 'play') return false;
      const c = w.candy;
      if (w.inBubble && Math.hypot(x - c.x, y - c.y) < C.bubbleR + 30) {
        w.inBubble = null; ev('pop', c.x, c.y);
        const [vx, vy] = vel(c); setVel(c, vx * 0.5, Math.max(vy, 0) * 0.5);
        return true;
      }
      for (const m of w.mice) {
        if (Math.hypot(x - m.x, y - m.y) < 90) { squeak(m); return true; }
      }
      for (const l of w.lights) {
        if (l.laser && Math.hypot(x - l.laser[0], y - l.laser[1]) < 100) {
          l.on = !l.on; l.pulse = 0.3; ev('click', l.laser[0], l.laser[1]); return true;
        }
      }
      return false;
    }
    function squeak(m) {
      if (m.cool) return;
      m.puff = 0.5; m.cool = 0.35; ev('squeak', m.x, m.y);
      const c = w.candy;
      const dx = (c.x - m.x) * m.dir, dy = c.y - m.y;
      if (dx > 0 && dx < C.mouseReach && Math.abs(dy) < C.mouseWide + dx * 0.2) {
        const [vx, vy] = vel(c);
        setVel(c, vx + C.mousePush * m.dir * (1 - dx / C.mouseReach * 0.4), vy - 60);
      }
    }
    function grabSlider(x, y) {
      return w.sliders.findIndex((s) => Math.abs(x - s.x) < 90 && Math.abs(y - s.y) < 110);
    }
    function dragSlider(i, x) { if (w.sliders[i]) w.sliders[i].target = x; }

    function fadeStrands() {
      for (const s of w.strands) s.fade -= 1 / 60;
      w.strands = w.strands.filter((s) => s.fade > 0);
    }

    return { w, step, swipe, tap, grabSlider, dragSlider, fadeStrands, cfg: C };
  }

  const api = { Engine, LEVELS, CFG };
  if (typeof window !== 'undefined') window.D16Engine = api;
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof Advent === 'undefined') return;

  /* ================= the door ================= */
  Advent.day(18, {
    title: 'Day 18 · Churu Drop',
    wide: true,
    mount(root, A) {
      const ART = 'assets/advent/door16-rope/';
      const V = '?v=1';
      const ATLAS = window.D16_ATLAS;
      const Q = (new URLSearchParams(location.search).get('d16') || '').split(',');
      const DEBUG = Q.includes('debug');
      const C = CFG, W = C.W, H = C.H;
      const SAVE = 'd16-rope';
      const saved = JSON.parse(localStorage.getItem(SAVE) || '{}');
      let levelNo = Q.map(Number).find((n) => n >= 1 && n <= LEVELS.length) || saved.level || 1;
      let cat = Q.includes('parker') ? 'parker' : Q.includes('habbi') ? 'habbi' : null;
      let alive = true;

      /* ---------- the pictures ---------- */
      const img = {};
      const pic = (name) => {
        if (!img[name]) {
          const i = new Image();
          i.src = ART + name + (name.startsWith('room-') ? '.jpg' : '.png') + V;
          img[name] = i;
        }
        return img[name];
      };
      Object.keys(ATLAS).forEach(pic);
      const size = (name) => ATLAS[name] || { w: 100, h: 100 };

      /* ---------- the page ---------- */
      const wrap = A.el('div', 'cr');
      const stage = A.el('div', 'cr-stage');
      const cv = A.el('canvas', 'cr-canvas');
      const ctx = cv.getContext('2d');
      const hud = A.el('div', 'cr-hud');
      const lvl = A.el('div', 'cr-level');
      const slots = A.el('div', 'cr-ties');
      const btnRestart = button('btn-restart', 'Start this room again');
      const btnHome = button('btn-home', 'Pick a cat');
      hud.append(lvl, slots, A.el('div', 'cr-gap'), btnRestart, btnHome);
      // a tiny hint, only after three misses in the same room; the count itself is never shown
      const help = A.el('div', 'cr-help hidden');
      const fails = {};
      const screen = A.el('div', 'cr-screen hidden');
      stage.append(cv, hud, help, screen);
      wrap.appendChild(stage);
      root.appendChild(wrap);

      function button(name, label) {
        const b = A.el('button', 'cr-btn');
        b.type = 'button';
        b.setAttribute('aria-label', label);
        b.title = label;
        const i = new Image(); i.src = ART + name + '.png' + V; i.alt = '';
        b.appendChild(i);
        return b;
      }

      function fit() {
        const r = stage.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      }
      const ro = new ResizeObserver(fit); ro.observe(stage); fit();

      const toWorld = (e) => {
        const r = cv.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
      };

      /* ---------- a game ---------- */
      let E = null, level = null, acc = 0, last = 0, raf = 0, fx = [], trail = [], over = 0, endT = 0;
      let swiping = null, sliding = -1, hintOn = false;

      function start(n) {
        levelNo = n;
        level = LEVELS[n - 1];
        E = Engine(level, cat);
        fx = []; trail = []; over = 0; endT = 0; hintOn = !!level.hint;
        localStorage.setItem(SAVE, JSON.stringify({ ...saved, level: n }));
        saved.level = n;
        lvl.textContent = 'Room ' + n + ' of ' + LEVELS.length + ' · ' + level.name;
        help.textContent = level.help || '';
        help.classList.toggle('hidden', !level.help || (fails[n] || 0) < 3);
        drawSlots();
        hide();
        hud.classList.remove('hidden');
      }

      function drawSlots() {
        slots.innerHTML = '';
        const names = ['ui-tie-pink', 'ui-tie-purple', 'ui-tie-blue'];
        for (let i = 0; i < 3; i++) {
          const i2 = new Image();
          i2.src = ART + (E && E.w.got.length > i ? names[i] : 'ui-slot') + '.png' + V;
          i2.alt = '';
          slots.appendChild(i2);
        }
      }

      /* ---------- input ---------- */
      cv.addEventListener('pointerdown', (e) => {
        if (!E || E.w.state !== 'play') return;
        cv.setPointerCapture(e.pointerId);
        const [x, y] = toWorld(e);
        const s = E.grabSlider(x, y);
        if (s >= 0) { sliding = s; return; }
        swiping = { x, y, moved: 0, t: performance.now() };
        trail.push({ x, y, life: 1, cut: false });
      });
      cv.addEventListener('pointermove', (e) => {
        if (!E) return;
        const [x, y] = toWorld(e);
        if (sliding >= 0) { E.dragSlider(sliding, x); return; }
        if (!swiping) return;
        const n = E.swipe(swiping.x, swiping.y, x, y);
        if (n) hintOn = false;
        swiping.moved += Math.hypot(x - swiping.x, y - swiping.y);
        swiping.x = x; swiping.y = y;
        trail.push({ x, y, life: 1, cut: !!n });
      });
      const up = (e) => {
        if (sliding >= 0) { sliding = -1; return; }
        if (swiping && swiping.moved < 14 && E) {
          const [x, y] = toWorld(e);
          E.tap(x, y);
        }
        swiping = null;
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', () => { swiping = null; sliding = -1; });
      btnRestart.addEventListener('click', () => { if (cat) start(levelNo); });
      btnHome.addEventListener('click', pickScreen);

      /* ---------- the loop ---------- */
      function frame(now) {
        if (!alive) return;
        raf = requestAnimationFrame(frame);
        const dtMs = Math.min(50, now - (last || now)); last = now;
        if (E) {
          acc += dtMs / 1000;
          while (acc >= C.dt) { E.step(); acc -= C.dt; }
          E.fadeStrands();
          for (const e of E.w.events.splice(0)) onEvent(e);
          if (E.w.state !== 'play') {
            endT += dtMs / 1000;
            if (!over && endT > (E.w.state === 'won' ? 2.2 : 1.8)) { over = 1; endPanel(); }
          }
        }
        draw(now / 1000);
      }

      function onEvent(e) {
        if (e.type === 'tie') { burst(e.x, e.y, 'heart-burst'); drawSlots(); }
        if (e.type === 'pop') fx.push({ kind: 'anim', x: e.x, y: e.y, frames: ['bubble-crack', 'bubble-pop', 'bubble-drops'], t: 0, len: 0.36, h: 140 });
        if (e.type === 'snip') fx.push({ kind: 'anim', x: e.x, y: e.y, frames: ['rope-snap'], t: 0, len: 0.25, h: 70 });
        if (e.type === 'grab') fx.push({ kind: 'anim', x: e.x, y: e.y, frames: ['cup-glow'], t: 0, len: 0.4, h: 80 });
        if (e.type === 'whoosh') fx.push({ kind: 'anim', x: e.x, y: e.y, frames: ['puff-1', 'puff-2'], t: 0, len: 0.4, h: 90 });
        if (e.type === 'lose' && e.why === 'fell') fx.push({ kind: 'anim', x: e.x, y: Math.min(e.y, C.ground - 20), frames: ['tube-splat'], t: 0, len: 9, h: 50, hold: true });
        if (e.type === 'lose' && e.why === 'zap') fx.push({ kind: 'anim', x: e.x, y: e.y, frames: ['splat'], t: 0, len: 0.6, h: 110 });
      }
      function burst(x, y) {
        fx.push({ kind: 'anim', x, y, frames: ['ui-tie-pink'], t: 0, len: 0, h: 0 });
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, t: 0, len: 0.5 });
        }
      }

      /* ---------- drawing ---------- */
      function sprite(name, x, y, h, opt) {
        const i = pic(name); if (!i.complete || !i.naturalWidth) return;
        const s = size(name), sc = h / s.h, ww = s.w * sc;
        opt = opt || {};
        ctx.save();
        ctx.translate(x, y);
        if (opt.rot) ctx.rotate(opt.rot);
        if (opt.flip) ctx.scale(-1, 1);
        if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
        const ox = opt.ox != null ? opt.ox : 0.5, oy = opt.oy != null ? opt.oy : 0.5;
        ctx.drawImage(i, -ww * ox, -h * oy, ww, h);
        ctx.restore();
      }

      let ropeTex = null;
      function rope() {
        if (ropeTex) return ropeTex;
        const i = pic('rope-cup');
        if (!i.complete || !i.naturalWidth) return null;
        // the straight bit of her yarn, under the cup
        const s = size('rope-cup');
        const c = document.createElement('canvas');
        const sx = Math.round(s.w * 0.26), sw = Math.round(s.w * 0.48), sy = Math.round(s.h * 0.42), sh = Math.round(s.h * 0.5);
        c.width = sw; c.height = sh;
        c.getContext('2d').drawImage(i, sx, sy, sw, sh, 0, 0, sw, sh);
        ropeTex = c;
        return c;
      }
      function drawYarn(pts, alpha) {
        const t = rope(); if (!t) return;
        const thick = 15, unit = t.width / thick;   // texture pixels per world pixel
        let off = 0;
        ctx.save();
        if (alpha != null) ctx.globalAlpha = Math.max(0, alpha);
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d < 0.5) continue;
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
          let done = 0;
          while (done < d) {
            const srcY = off % t.height;
            const left = Math.min(d - done + 1, (t.height - srcY) / unit);
            ctx.drawImage(t, 0, srcY, t.width, Math.max(1, left * unit), -thick / 2, done, thick, left);
            done += left - 0.0001; off += left * unit;
          }
          ctx.restore();
        }
        ctx.restore();
      }

      function drawRoom() {
        const r = size(level.room);
        const h = W / r.w * r.h, y = H - h;
        const [cr, cg, cb] = r.wall;
        const g = ctx.createLinearGradient(0, 0, 0, y + 40);
        g.addColorStop(0, `rgb(${cr * 0.55 | 0},${cg * 0.55 | 0},${cb * 0.6 | 0})`);
        g.addColorStop(1, `rgb(${cr},${cg},${cb})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, y + 40);
        const i = pic(level.room);
        if (i.complete && i.naturalWidth) {
          ctx.drawImage(i, 0, y, W, h);
          const f = ctx.createLinearGradient(0, y - 1, 0, y + 46);
          f.addColorStop(0, `rgba(${cr},${cg},${cb},1)`);
          f.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
          ctx.fillStyle = f; ctx.fillRect(0, y - 1, W, 47);
        }
      }

      function catFrame(t) {
        const w = E.w, c = w.candy, m = w.mouth;
        const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
        const P = cat === 'parker';
        if (w.state === 'won') {
          const k = endT;
          if (P) return k < 1.1 ? (Math.floor(k * 6) % 2 ? 'parker-chew-1' : 'parker-chew-2') : k < 1.7 ? (Math.floor(k * 6) % 2 ? 'parker-lick-1' : 'parker-lick-2') : (Math.floor(k * 4) % 2 ? 'parker-happy-1' : 'parker-cheer-1');
          return k < 1.1 ? 'habbi-chew-' + (1 + Math.floor(k * 8) % 4) : k < 1.5 ? 'habbi-lick' : (Math.floor(k * 5) % 2 ? 'habbi-jump-1' : 'habbi-jump-2');
        }
        if (w.state === 'lost') {
          const k = endT;
          if (P) return k < 0.8 ? (Math.floor(k * 6) % 2 ? 'parker-angry-1' : 'parker-angry-2') : 'parker-sad';
          // once he cries he holds still (her ask)
          return k < 0.6 ? 'habbi-huh-1' : k < 1 ? 'habbi-teary' : 'habbi-cry-3';
        }
        if (d < 150) return P ? 'parker-open-wide' : 'habbi-open-wide';
        if (d < 260) return P ? 'parker-open-2' : (dx > 30 && dy < 0 ? 'habbi-stretch-3' : 'habbi-open-2');
        if (d < 380) return P ? 'parker-open-1' : (dx > 30 && dy < 0 ? 'habbi-stretch-2' : 'habbi-open-1');
        const moving = Math.hypot(c.x - c.px, c.y - c.py) > 0.3;
        if (moving || w.t < 0.8) {
          if (P) return dy < -200 && Math.abs(dx) < 300 ? 'parker-look-up' : dx > 0 ? 'parker-look-r' : 'parker-grump-2';
          return dy < -200 && Math.abs(dx) < 260 ? 'habbi-look-up' : dx > 120 ? 'habbi-look-r' : dx < -120 ? 'habbi-look-l' : 'habbi-look-c';
        }
        if (P) return (t % 4) < 3.7 ? 'parker-grump-1' : 'parker-grump-2';
        return (t % 2.6) < 0.8 ? 'habbi-wag-' + (1 + Math.floor(t * 8) % 3) : 'habbi-wag-1';
      }

      function drawCat(t) {
        const cc = C.cats[cat], name = catFrame(t), s = size(name);
        const ax = level.cat.x - cc.mouth[0] * cc.scale, ay = level.cat.y || C.ground;
        // keep the body planted: put this frame's tail-and-feet corner where the cat sits
        let x = ax - s.ax * cc.scale, y = ay - s.ay * cc.scale, rot = 0;
        if (E.w.state === 'won' && name.includes('jump')) y -= Math.abs(Math.sin(endT * 9)) * 30;
        const i = pic(name);
        if (i.complete && i.naturalWidth) {
          ctx.save();
          ctx.translate(x, y);
          if (rot) ctx.rotate(rot);
          ctx.drawImage(i, 0, 0, s.w * cc.scale, s.h * cc.scale);
          ctx.restore();
        }
        if (DEBUG) circle(E.w.mouth.x, E.w.mouth.y, C.eatR, '#0f0');
      }

      function circle(x, y, r, col, dash) {
        ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }

      let candyRot = -0.25;
      function draw(t) {
        const k = cv.width / W;
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.clearRect(0, 0, W, H);
        if (!E) return;
        const w = E.w;
        drawRoom();

        // lights and their switch
        for (const l of w.lights) {
          const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], len = Math.hypot(dx, dy);
          const name = l.on ? (Math.floor(t * 8) % 2 ? 'lights-spark-1' : 'lights-spark-2') : 'lights-off';
          ctx.save(); ctx.translate((l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2); ctx.rotate(Math.atan2(dy, dx));
          const s = size(name), sc = (len * (l.on ? 1.18 : 1.05)) / s.w;
          const i = pic(name);
          if (i.complete) ctx.drawImage(i, -s.w * sc / 2, -s.h * sc * 0.3, s.w * sc, s.h * sc);
          ctx.restore();
          if (l.laser) {
            // it breathes while the lights are on, so it looks like something to tap
            const p = 1 + l.pulse * 0.4 + (l.on ? Math.sin(t * 5) * 0.06 : 0);
            sprite(l.on ? 'laser-off' : 'laser-gear', l.laser[0], l.laser[1], (l.on ? 62 : 96) * p);
          }
          if (DEBUG) {
            ctx.save(); ctx.strokeStyle = '#f00'; ctx.lineWidth = 2 * (C.lightsR + C.candyR); ctx.globalAlpha = 0.25; ctx.beginPath();
            ctx.moveTo(l.a[0], l.a[1]); ctx.lineTo((l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2 + 30); ctx.lineTo(l.b[0], l.b[1]); ctx.stroke(); ctx.restore();
          }
        }
        // sliding scratching posts on their yarn rail
        for (const s of w.sliders) {
          drawYarn([{ x: s.x0 - 40, y: s.y }, { x: s.x1 + 40, y: s.y }]);
          sprite('cup', s.x0 - 50, s.y, 44); sprite('cup', s.x1 + 50, s.y, 44);
          sprite('post', s.x, s.y, 150, { oy: 0.45 });
        }
        // cups: dashed reach until they grab
        for (const u of w.cups) {
          if (!u.used) circle(u.x, u.y, u.r, 'rgba(255,255,255,.55)', [10, 12]);
          sprite(u.used ? 'cup-rope' : 'cup', u.x, u.y, u.used ? 58 : 52);
        }
        for (const r of w.ropes) if (r.slider == null && !r.cup) sprite('cup', r.a[0], r.a[1] - 4, 50);
        for (const st of w.stockings) {
          for (const p of [st.a, st.b]) sprite('stocking-swirl-' + (1 + Math.floor(t * 6) % 3), p[0], p[1], 120);
          if (DEBUG) { circle(st.a[0], st.a[1], C.stockingR, '#ff0'); circle(st.b[0], st.b[1], C.stockingR, '#ff0'); }
        }
        for (const k of w.cushions) sprite(k.squish ? 'cushion-squish' : 'cushion', k.x, k.y + 10, k.squish ? 82 : 92, { rot: k.rot });
        for (const k of w.cucumbers) { sprite('cucumber-1', k.x, k.y, 78, { rot: -0.2 }); if (DEBUG) circle(k.x, k.y, C.cucumberR, '#0ff'); }
        for (const r of w.roombas) {
          const moving = Math.floor(t * 8) % 2 ? 'roomba-3' : 'roomba-4';
          sprite(moving, r.x, r.y - 30, 76, { flip: r.v < 0 });
        }
        for (const s of w.sprays) {
          const name = s.on ? 'spray-' + (2 + Math.min(2, Math.floor(s.on * 3))) : 'spray-1';
          sprite(name, s.x, s.y, 110, { flip: s.dir < 0, ox: name === 'spray-1' ? 0.5 : 0.2 });
          if (DEBUG) { ctx.save(); ctx.strokeStyle = '#08f'; ctx.strokeRect(s.dir > 0 ? s.x + 20 : s.x - C.sprayReach, s.y - 30 - C.sprayWide, C.sprayReach - 20, C.sprayWide * 2); ctx.restore(); }
        }
        for (const m of w.mice) {
          const name = m.puff ? 'mouse-' + (4 + Math.min(2, Math.floor((0.5 - m.puff) * 8))) : (t % 3 < 0.2 ? 'mouse-2' : 'mouse-1');
          sprite(name, m.x, m.y, 70, { flip: m.dir < 0, ox: name >= 'mouse-4' ? 0.33 : 0.5 });
        }
        // free bubbles
        for (const b of w.bubbles) if (!b.gone) sprite('bubble-wob-' + (1 + Math.floor(t * 2) % 2), b.x, b.y + Math.sin(t * 2) * 6, C.bubbleR * 2.1);
        // hair ties
        const ties = ['tie-pink', 'tie-purple', 'tie-blue'];
        w.ties.forEach((ti, i) => { if (!ti.got) sprite(ties[i], ti.x, ti.y + Math.sin(t * 3 + i) * 5, 58, { rot: Math.sin(t * 2 + i) * 0.15 }); });

        drawCat(t);

        // yarn: the fading cut bits, then the live ones
        for (const s of w.strands) drawYarn(s.pts, s.fade);
        for (const r of w.ropes) drawYarn(r.pts);

        // the churu
        const c = w.candy;
        if (w.state !== 'won' || endT < 0.25) {
          const vx = (c.x - c.px) / C.dt;
          const want = -0.25 + Math.max(-0.7, Math.min(0.7, vx * 0.0009));
          candyRot += (want - candyRot) * 0.08;
          let sc = 1, x = c.x, y = c.y;
          if (w.state === 'won') { const f = endT / 0.25; sc = 1 - f * 0.8; x += (w.mouth.x - x) * f; y += (w.mouth.y - y) * f; }
          const stolen = w.state === 'lost' && w.why === 'paw';
          const zapped = w.state === 'lost' && w.why === 'zap';
          if (!stolen && !zapped) sprite('churu-1', x, y, 62 * sc, { rot: candyRot });
          if (w.inBubble) sprite('bubble', c.x, c.y, C.bubbleR * 2.3, { alpha: 0.9 });
          if (DEBUG) circle(c.x, c.y, C.candyR, '#f0f');
        }
        // paws come in last, over everything
        for (const p of w.paws) {
          const dir = p.dir || 1;
          const back = 340 * (1 - p.out);
          const x = p.x + back * dir, y = p.y - back;
          const name = p.stole ? 'paw-grab' : p.out > 0.9 ? 'paw-4' : p.out > 0.1 ? 'paw-3' : 'paw-1';
          // the pad is at the sprite's lower left; the arm runs off to the upper right
          sprite(name, x, y, 160, { ox: 0.22, oy: 0.74, flip: dir < 0 });
          if (p.stole) sprite('churu-1', x - 10 * dir, y + 10, 50, { rot: -0.4 });
          if (DEBUG) circle(p.x, p.y, C.pawR, p.out > 0.6 ? '#f00' : '#fa0');
        }
        // effects
        for (const f of fx) {
          f.t += 1 / 60;
          if (f.kind === 'anim') {
            if (!f.len) continue;
            const i = Math.min(f.frames.length - 1, Math.floor(f.t / f.len * f.frames.length));
            sprite(f.frames[i], f.x, f.y, f.h, { alpha: f.hold ? 1 : 1 - Math.max(0, f.t / f.len - 0.6) * 2.5 });
          } else {
            const k2 = f.t / f.len;
            ctx.save(); ctx.globalAlpha = 1 - k2; ctx.fillStyle = '#ffe27a';
            ctx.beginPath(); ctx.arc(f.x + f.vx * f.t, f.y + f.vy * f.t, 9 * (1 - k2) + 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          }
        }
        fx = fx.filter((f) => f.t < (f.len || 0.01));
        // the swipe trail
        for (const p of trail) p.life -= 0.09;
        trail = trail.filter((p) => p.life > 0);
        if (trail.length > 1) {
          ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (let i = 1; i < trail.length; i++) {
            const a = trail[i - 1], b = trail[i];
            if (Math.hypot(b.x - a.x, b.y - a.y) > 300) continue;
            ctx.strokeStyle = `rgba(255,255,255,${b.life * 0.85})`; ctx.lineWidth = 10 * b.life;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
          ctx.restore();
        }
        if (hintOn) sprite('tutorial', W / 2 + 330, 200, 150, { alpha: 0.95 });
      }

      /* ---------- the screens ---------- */
      function hide() { screen.classList.add('hidden'); screen.innerHTML = ''; }
      function show(cls) { screen.className = 'cr-screen ' + (cls || ''); screen.innerHTML = ''; return screen; }

      function hotspot(parent, x, y, s, label, fn) {
        const b = A.el('button', 'cr-hot');
        b.type = 'button'; b.setAttribute('aria-label', label); b.title = label;
        b.style.left = (x - s / 2) * 100 + '%'; b.style.top = (y - s * 0.32) * 100 + '%';
        b.style.width = s * 100 + '%'; b.style.height = s * 0.64 * 100 + '%';
        b.addEventListener('click', fn);
        parent.appendChild(b);
        return b;
      }

      function endPanel() {
        const won = E.w.state === 'won';
        const last = won && levelNo === LEVELS.length;
        if (last) return finale();
        const s = show('dim');
        const box = A.el('div', 'cr-panel ' + (won ? 'win' : 'lose'));
        const im = new Image(); im.src = ART + (won ? 'panel-win' : 'panel-lose') + '.png' + V; im.alt = won ? 'Level complete!' : 'Try again!';
        box.appendChild(im);
        if (won) {
          // her panel shows all three ties; cover the ones not picked up
          [0.354, 0.488, 0.622].forEach((x, i) => {
            if (E.w.got.length > i) return;
            const o = new Image(); o.src = ART + 'ui-slot.png' + V; o.className = 'cr-miss';
            o.style.left = (x - 0.055) * 100 + '%'; o.style.top = (0.47 - 0.1) * 100 + '%';
            box.appendChild(o);
          });
          hotspot(box, 0.323, 0.84, 0.15, 'Pick a cat', pickScreen);
          hotspot(box, 0.492, 0.84, 0.15, 'Play this room again', () => start(levelNo));
          hotspot(box, 0.665, 0.84, 0.15, 'Next room', () => start(levelNo + 1));
          const best = saved.ties || {};
          best[levelNo] = Math.max(best[levelNo] || 0, E.w.got.length);
          saved.ties = best; localStorage.setItem(SAVE, JSON.stringify(saved));
        } else {
          hotspot(box, 0.393, 0.82, 0.19, 'Pick a cat', pickScreen);
          hotspot(box, 0.611, 0.82, 0.19, 'Try this room again', () => start(levelNo));
          fails[levelNo] = (fails[levelNo] || 0) + 1;
          const why = { fell: 'Splat. Mind the floor.', zap: 'Zap! Those lights bite.', paw: 'A sneaky paw got it.', floated: 'It floated away…' }[E.w.why];
          if (why) box.appendChild(A.el('p', 'cr-why', why));
        }
        s.appendChild(box);
      }

      function pickScreen() {
        E = null;
        hud.classList.add('hidden');
        help.classList.add('hidden');
        const s = show('pick');
        s.appendChild(A.el('h3', 'cr-title', 'Churu Drop'));
        s.appendChild(A.el('p', 'cr-sub', 'Who’s hungry? Cut the yarn so the churu lands in their mouth.'));
        const row = A.el('div', 'cr-cats');
        for (const k of ['parker', 'habbi']) {
          const b = A.el('button', 'cr-cat');
          b.type = 'button';
          const i = new Image(); i.src = ART + 'badge-' + k + '.png' + V; i.alt = C.cats[k].name;
          b.appendChild(i);
          b.addEventListener('click', () => { cat = k; start(saved.level || 1); });
          row.appendChild(b);
        }
        s.appendChild(row);
        const n = saved.level || 1;
        if (n > 1) {
          const again = A.el('button', 'cr-link', 'Start again from room 1');
          again.type = 'button';
          again.addEventListener('click', () => { saved.level = 1; saved.ties = {}; localStorage.setItem(SAVE, JSON.stringify(saved)); pickScreen(); });
          s.appendChild(A.el('p', 'cr-sub small', 'You’re up to room ' + n + ' of ' + LEVELS.length + '.'));
          s.appendChild(again);
        }
      }

      // the last room: the chosen cat's own little ending, then the calendar's confetti
      function finale() {
        const s = show('dim finale');
        const P = cat === 'parker';
        const stage2 = A.el('div', 'cr-finale ' + cat);
        const im = new Image(); im.alt = '';
        stage2.appendChild(im);
        const line = A.el('p', 'cr-say', '');
        s.append(stage2, line);
        const best = saved.ties || {}; best[levelNo] = Math.max(best[levelNo] || 0, E.w.got.length); saved.ties = best;
        saved.done = true; localStorage.setItem(SAVE, JSON.stringify(saved));
        const total = Object.values(best).reduce((a, b) => a + b, 0);
        const steps = P
          ? [['parker-chew-1', 300], ['parker-chew-2', 300], ['parker-chew-1', 300], ['parker-lick-1', 350], ['parker-lick-2', 350],
             ['parker-lick-1', 350], ['parker-grump-1', 900, 'stare'], ['parker-grump-1', 1600, 'say:…Another.']]
          : [['habbi-chew-1', 220], ['habbi-chew-2', 220], ['habbi-chew-3', 220], ['habbi-chew-4', 220], ['habbi-jump-1', 260, 'hop'],
             ['habbi-jump-2', 260, 'hop'], ['habbi-jump-1', 260, 'hop'], ['habbi-jump-2', 500, 'tip'], ['habbi-jump-2', 1600, 'back']];
        let i = 0;
        const next = () => {
          if (!alive) return;
          if (i >= steps.length) return done();
          const [name, ms, how] = steps[i++];
          im.src = ART + name + '.png' + V;
          im.className = how && !how.startsWith('say') ? how : '';
          if (how && how.startsWith('say:')) line.textContent = how.slice(4);
          setTimeout(next, ms);
        };
        next();
        function done() {
          A.celebrate(4000);
          stage2.classList.add('small');
          const card = A.el('div', 'cr-done');
          card.append(A.el('p', 'cr-title small', C.cats[cat].name + ' is full!'),
            A.el('p', 'cr-sub', total + ' of ' + LEVELS.length * 3 + ' hair ties found.'));
          const back = A.el('button', 'btn', 'Back to the calendar');
          back.type = 'button'; back.addEventListener('click', () => A.close());
          const again = A.el('button', 'cr-link', 'Play again');
          again.type = 'button'; again.addEventListener('click', () => { saved.level = 1; localStorage.setItem(SAVE, JSON.stringify(saved)); pickScreen(); });
          card.append(back, again);
          s.appendChild(card);
        }
      }

      if (DEBUG) window.__d16 = () => E;   // testing: the running room's physics
      if (cat) start(levelNo); else pickScreen();
      raf = requestAnimationFrame(frame);

      return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
    },
  });
})();
