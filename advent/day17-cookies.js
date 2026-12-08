/* Day 17: Hands Off the Cookies. A lane-defence game on the living-room rug: Parky, Habbi and
   Cougar walk in from the right along the five stripes towards the plate of cookies on the left.
   Put spray bottles, cucumbers, vacuum cleaners, laser pointers and advent wreaths in their way.
   Wreaths (and the sky) drop jingle bells; click them to collect them; bells pay for everything.
   Each lane has one robot vacuum that chases the whole lane out, once. A cat past it eats the cookies.
   The sprites are cut from her sheets by tools/make_door17_art.py; the shop cards and wave bar are CSS.
   Testing: ?peek&d17=fast runs at 3x speed, d17=rich starts with lots of bells,
   d17=end skips to just before the final wave. They combine: d17=fast,rich */
Advent.day(17, {
  title: 'Day 17 · Hands Off the Cookies',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door17/';
    const V = '?v=1';
    const Q = (new URLSearchParams(location.search).get('d17') || '').split(',');
    const SPEED = Q.includes('fast') ? 3 : 1;

    /* ================= the floor ================= */
    const W = 1536, H = 1024;
    const LANE_Y = [215, 361, 514, 664, 825, 990];   // the rug's stripes
    const LANES = 5, COLS = 9, GRID_X = 262, CELL = 141;
    const foot = (l) => LANE_Y[l + 1] - 20;
    const cellX = (c) => GRID_X + CELL * (c + 0.5);
    const BODY = 95;                                  // how long a cat is on the floor, nose to bum

    /* ================= CFG: everything worth tuning ================= */
    const CFG = {
      startBells: 150, bell: 25, skyEvery: [11, 15], bellLife: 12,
      robotAt: 262, cookiesAt: 150, robotSpeed: 850,
      drop: { speed: 650, dmg: 20 },
      towers: {
        wreath:   { name: 'Advent wreath', cost: 50, cool: 7.5, hp: 300, every: 23.6, first: 7, h: 92,   // 26 s / 1.1: her ask
                    about: 'Lights its candles, then drops a jingle bell.' },
        spray:    { name: 'Spray bottle', cost: 100, cool: 7.5, hp: 300, every: 1.45, h: 104,
                    about: 'Squirts water at cats in its stripe.' },
        cucumber: { name: 'Cucumber', cost: 50, cool: 30, hp: 2400, h: 58,
                    about: 'Cats are scared of it. Blocks the stripe for a long time.' },
        double:   { name: 'Double spray', cost: 200, cool: 7.5, hp: 300, every: 1.45, h: 100,
                    about: 'Two bottles, two squirts at once.' },
        laser:    { name: 'Laser pointer', cost: 125, cool: 20, hp: 300, every: 7, h: 54,
                    about: 'The cat it hits stops to chase the red dot for a while.' },
        vacuum:   { name: 'Vacuum cleaner', cost: 150, cool: 45, h: 126,
                    about: 'One loud roar: every cat close by runs away.' },
      },
      order: ['wreath', 'spray', 'cucumber', 'double', 'laser', 'vacuum'],
      startCool: { cucumber: 20, double: 25, laser: 30, vacuum: 40 },   // not ready at the start
      // tuned with d17=bot: a sharp player wins ~85%, an average one ~45%, a careless one loses
      cats: {
        parky:  { name: 'Parky', hp: 240, speed: 21, dps: 65, scale: 0.6 },
        santa:  { name: 'Parky', hp: 240, hat: 430, speed: 21, dps: 65, scale: 0.6, art: 'parky' },
        habbi:  { name: 'Habbi', hp: 145, speed: 65, dps: 52, scale: 0.6, zoomies: true },
        cougar: { name: 'Cougar', hp: 1200, speed: 12.6, dps: 90, scale: 0.62 },
      },
      confuse: 7, scareBack: 170, fadeTime: 0.7, chaseSpeed: 560,
      vacuumArm: 0.7, vacuumGone: 1.5, vacuumReach: CELL * 1.6,
    };
    if (Q.includes('rich')) {
      CFG.startBells = 5000;
      CFG.startCool = {};
      Object.values(CFG.towers).forEach((T) => { T.cool = 0.2; });
    }

    // when each cat walks in (seconds), plus the two big-wave banners
    function buildPlan() {
      const p = [];
      const at = (t, type) => p.push({ t, type });
      [22, 44, 60, 74, 86, 97, 107].forEach((t) => at(t, 'parky'));
      at(92, 'habbi'); at(118, 'santa'); at(126, 'parky'); at(132, 'habbi'); at(140, 'cougar');
      at(147, 'parky'); at(153, 'santa'); at(158, 'parky');
      p.push({ t: 166, banner: 'A big wave of cats is coming!' });
      ['parky', 'santa', 'parky', 'habbi', 'parky', 'cougar', 'santa', 'habbi', 'parky']
        .forEach((k, i) => at(172 + i * 0.9, k));
      ['parky', 'santa', 'habbi', 'cougar', 'parky', 'parky', 'santa', 'habbi', 'cougar', 'parky',
        'santa', 'parky', 'habbi', 'santa'].forEach((k, i) => at(195 + i * 4.2, k));
      p.push({ t: 259, banner: 'The final wave!' });
      ['parky', 'santa', 'cougar', 'parky', 'habbi', 'santa', 'parky', 'cougar', 'habbi', 'santa',
        'parky', 'santa', 'cougar', 'habbi', 'parky', 'santa', 'cougar', 'parky']
        .forEach((k, i) => at(265 + i * 0.8, k));
      return p.sort((a, b) => a.t - b.t);
    }
    const BIG_WAVES = [172, 265];

    /* ================= art ================= */
    const img = {};
    const CAT_FRAMES = {
      parky: ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8', 'stand', 'crouch',
        'alert', 'puff', 'jump-1', 'jump-2', 'sad', 'wet', 'soaked-1', 'soaked-2', 'loaf-1',
        'run-1', 'run-2', 'run-3', 'run-4', 'run-5'],
      cougar: ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'stand', 'crouch', 'alert',
        'sad', 'wet', 'soaked-1', 'soaked-2', 'loaf-1', 'run-1', 'run-2', 'run-3', 'run-4', 'run-5'],
    };
    CAT_FRAMES.habbi = CAT_FRAMES.parky;
    const NAMES = ['plate', 'robot-1', 'robot-2', 'robot-zoom-1', 'robot-zoom-2', 'spray-1', 'spray-2',
      'spray-shoot-1', 'spray-shoot-2', 'drop', 'splash', 'double-1', 'double-2', 'double-shoot-1',
      'double-shoot-2', 'vacuum', 'vacuum-on-1', 'vacuum-on-2', 'cucumber-1', 'cucumber-2', 'cucumber-3',
      'laser', 'laser-ready', 'laser-short', 'laser-shoot', 'bell', 'trowel', 'paw',
      'wreath-1', 'wreath-2', 'wreath-3', 'wreath-4', 'wreath-5', 'wreath-6', 'wreath-7', 'wreath-8', 'wreath-9'];
    Object.keys(CAT_FRAMES).forEach((c) => CAT_FRAMES[c].forEach((f) => NAMES.push(c + '-' + f)));
    let toLoad = NAMES.length + 2;
    const loaded = () => { if (--toLoad === 0) artReady(); };
    function load(key, src) {
      const i = new Image();
      i.onload = loaded; i.onerror = loaded;
      i.src = src;
      img[key] = i;
    }
    NAMES.forEach((n) => load(n, ART + n + '.png' + V));
    load('room', ART + 'room.jpg' + V);
    load('hat', 'assets/advent/santa-hat.png');
    const src = (n) => ART + n + '.png' + V;

    /* ================= the page ================= */
    const wrap = A.el('div', 'ck');
    const stage = A.el('div', 'ck-stage');
    const cv = A.el('canvas', 'ck-canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // the shop: bell counter, one card per thing, the trowel
    const shop = A.el('div', 'ck-shop');
    const counter = A.el('div', 'ck-count');
    const countImg = A.el('img'); countImg.src = src('bell'); countImg.alt = '';
    const countNum = A.el('span', 'ck-count-num', '0');
    counter.append(countImg, countNum);
    shop.appendChild(counter);
    const cards = {};
    CFG.order.forEach((k, i) => {
      const T = CFG.towers[k];
      const b = A.el('button', 'ck-card');
      b.type = 'button';
      b.title = T.name + ' (' + (i + 1) + '): ' + T.about;
      const picBox = A.el('span', 'ck-card-pic');
      const p = A.el('img'); p.src = src(k === 'wreath' ? 'wreath-1' : k === 'cucumber' ? 'cucumber-1' : k === 'laser' ? 'laser' : k === 'vacuum' ? 'vacuum' : k + '-1'); p.alt = '';
      picBox.appendChild(p);
      const price = A.el('span', 'ck-price');
      const pb = A.el('img'); pb.src = src('bell'); pb.alt = '';
      price.append(pb, A.el('span', '', String(T.cost)));
      const cool = A.el('span', 'ck-cool');
      b.append(picBox, price, cool);
      b.addEventListener('click', () => pickCard(k));
      shop.appendChild(b);
      cards[k] = { b, cool, last: '' };
    });
    const trowel = A.el('button', 'ck-trowel');
    trowel.type = 'button';
    trowel.title = 'Trowel: click a thing on the rug to take it away';
    const tImg = A.el('img'); tImg.src = src('trowel'); tImg.alt = '';
    trowel.appendChild(tImg);
    trowel.addEventListener('click', () => pickCard(selected === 'trowel' ? null : 'trowel'));
    shop.appendChild(trowel);

    // the wave bar: fills as the cats come; the paw shows how far along it is
    const wave = A.el('div', 'ck-wave');
    const waveFill = A.el('div', 'ck-wave-fill');
    const waveTrack = A.el('div', 'ck-wave-track');
    waveTrack.appendChild(waveFill);
    const paw = A.el('img', 'ck-paw'); paw.src = src('paw'); paw.alt = '';
    wave.append(waveTrack);
    const banner = A.el('div', 'ck-banner hidden');
    const screen = A.el('div', 'ck-screen on');
    screen.appendChild(A.el('div', 'ck-loading', 'Loading…'));
    stage.append(cv, shop, wave, banner, screen);

    const bar = A.el('div', 'ck-bar');
    const hint = A.el('div', 'ck-hint', 'Click a card, then a spot on the rug · 1–6 pick a card · Esc drops it · P pause');
    const pauseBtn = A.el('button', 'ck-btn ck-pause', 'Pause');
    pauseBtn.type = 'button';
    pauseBtn.addEventListener('click', () => togglePause());
    bar.append(hint, pauseBtn);
    wrap.append(stage, bar);
    root.appendChild(wrap);

    /* ================= sound: a little jingle when a bell is collected ================= */
    let ac = null;
    function jingle() {
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        const t0 = ac.currentTime;
        [1568, 2093, 1760].forEach((f, i) => {
          const o = ac.createOscillator(), g = ac.createGain();
          const s = t0 + i * 0.06;
          o.type = 'triangle'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, s);
          g.gain.exponentialRampToValueAtTime(0.12, s + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
          o.connect(g).connect(ac.destination);
          o.start(s); o.stop(s + 0.35);
        });
      } catch (e) { /* no sound, no problem */ }
    }

    /* ================= state ================= */
    let mode = 'loading';        // loading | intro | play | pause | over
    let t, bells, plan, planI, cats, grid, drops, fx, bellsOnFloor, robots, nextSky, spawned, total;
    const coolLeft = {}, coolMax = {};
    let selected = null;         // a tower key, 'trowel' or null
    let hover = null;            // {l, c}
    let bannerUntil = 0;

    function reset() {
      t = Q.includes('end') ? 245 : 0;
      bells = CFG.startBells;
      if (Q.includes('end')) bells = Math.max(bells, 1500);
      countNum.textContent = String(bells);
      plan = buildPlan();
      planI = 0;
      while (planI < plan.length && plan[planI].t < t) planI++;
      total = plan.filter((p) => p.type).length;
      spawned = plan.slice(0, planI).filter((p) => p.type).length;
      cats = []; drops = []; fx = []; bellsOnFloor = [];
      grid = Array.from({ length: LANES }, () => Array(COLS).fill(null));
      robots = Array.from({ length: LANES }, (_, l) => ({ l, state: 'idle', x: 205 }));
      CFG.order.forEach((k) => { coolLeft[k] = coolMax[k] = CFG.startCool[k] || 0; });
      nextSky = t + 6;
      selected = null;
      lastLane = -1;
    }

    /* ================= the shop ================= */
    function canBuy(k) { return bells >= CFG.towers[k].cost && coolLeft[k] <= 0; }
    function pickCard(k) {
      if (mode !== 'play') return;
      if (k && k !== 'trowel' && !canBuy(k)) {
        A.wiggle(cards[k].b);
        const T = CFG.towers[k];
        if (bells < T.cost) A.toast('Not enough bells: the ' + T.name.toLowerCase() + ' costs ' + T.cost + '. Click the bells to collect them!');
        else A.toast('The ' + T.name.toLowerCase() + ' is still recharging. Wait for the dark part of the card to clear.');
        return;
      }
      selected = selected === k ? null : k;
      Object.keys(cards).forEach((n) => cards[n].b.classList.toggle('sel', n === selected));
      trowel.classList.toggle('sel', selected === 'trowel');
      stage.classList.toggle('placing', !!selected);
    }

    function cellAt(x, y) {
      if (x < GRID_X || x >= GRID_X + CELL * COLS) return null;
      for (let l = 0; l < LANES; l++) {
        if (y >= LANE_Y[l] && y < LANE_Y[l + 1]) return { l, c: Math.floor((x - GRID_X) / CELL) };
      }
      return null;
    }

    function place(k, l, c) {
      const T = CFG.towers[k];
      const tw = { type: k, l, c, x: cellX(c), hp: T.hp || 1, timer: 0, charge: 0, first: true,
        shoot: 0, flash: 0, age: 0, hitT: 0 };
      if (k === 'spray' || k === 'double') tw.timer = 0.6;
      if (k === 'laser') tw.timer = 1.2;
      grid[l][c] = tw;
      bells -= T.cost;
      coolLeft[k] = coolMax[k] = T.cool;
      fx.push({ kind: 'puff', x: tw.x, y: foot(l) - 10, life: 0.35, max: 0.35 });
    }
    function removeTower(tw) {
      if (grid[tw.l][tw.c] === tw) grid[tw.l][tw.c] = null;
      tw.dead = true;
    }

    /* ================= input ================= */
    function toCanvas(e) {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
    }
    function pointerDown(e) {
      if (mode !== 'play') return;
      const p = toCanvas(e);
      if (e.button === 2) { pickCard(null); return; }
      // bells first: they sit on top of everything
      for (let i = bellsOnFloor.length - 1; i >= 0; i--) {
        const b = bellsOnFloor[i];
        if (!b.taken && Math.hypot(p.x - b.x, p.y - b.y) < 52) { collect(b); return; }
      }
      const cell = cellAt(p.x, p.y);
      if (!cell || !selected) return;
      const here = grid[cell.l][cell.c];
      if (selected === 'trowel') {
        if (here) { removeTower(here); fx.push({ kind: 'puff', x: here.x, y: foot(here.l) - 10, life: 0.35, max: 0.35 }); }
        pickCard(null);
        return;
      }
      if (here) { A.toast('Something is already there.'); return; }
      if (!canBuy(selected)) { pickCard(null); return; }
      place(selected, cell.l, cell.c);
      pickCard(null);
    }
    function pointerMove(e) {
      const p = toCanvas(e);
      hover = cellAt(p.x, p.y);
      let overBell = false;
      for (const b of bellsOnFloor) if (!b.taken && Math.hypot(p.x - b.x, p.y - b.y) < 52) overBell = true;
      cv.style.cursor = overBell ? 'pointer' : '';
    }
    cv.addEventListener('pointerdown', pointerDown);
    cv.addEventListener('pointermove', pointerMove);
    cv.addEventListener('pointerleave', () => { hover = null; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    function keydown(e) {
      if (!wrap.isConnected) return;
      if (e.key === 'Escape' && selected) { pickCard(null); e.stopPropagation(); e.preventDefault(); return; }
      if (e.key === 'p' || e.key === 'P') { togglePause(); e.preventDefault(); return; }
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= CFG.order.length) { pickCard(CFG.order[n - 1]); e.preventDefault(); }
    }
    addEventListener('keydown', keydown, true);

    function togglePause() {
      if (mode === 'play') {
        mode = 'pause';
        pauseBtn.textContent = 'Carry on';
        showScreen('pause');
      } else if (mode === 'pause') {
        mode = 'play';
        pauseBtn.textContent = 'Pause';
        hideScreen();
      }
    }

    /* ================= bells ================= */
    function dropBell(x, y, fromSky) {
      const ty = fromSky ? LANE_Y[0] + 60 + Math.random() * (LANE_Y[5] - LANE_Y[0] - 140) : y + 30 + Math.random() * 20;
      bellsOnFloor.push({
        x: fromSky ? GRID_X + 60 + Math.random() * (CELL * COLS - 120) : x,
        y: fromSky ? -60 : y, ty, sky: fromSky,
        vx: fromSky ? 0 : (Math.random() - 0.5) * 140, vy: fromSky ? 75 : -340,
        landed: false, life: CFG.bellLife, taken: false, k: 0, spin: Math.random() * 6,
      });
    }
    function collect(b) {
      b.taken = true; b.k = 0; b.fx = b.x; b.fy = b.y;
      jingle();
    }

    /* ================= cats ================= */
    let lastLane = -1;
    function spawn(type) {
      let l;
      do { l = Math.floor(Math.random() * LANES); } while (l === lastLane && Math.random() < 0.7);
      lastLane = l;
      const C = CFG.cats[type];
      cats.push({ type, art: C.art || type, C, l, x: W + 20 + Math.random() * 40, hp: C.hp, hat: C.hat || 0,
        state: 'walk', st: 0, anim: Math.random(), hitT: 0, scared: new Set(), lasered: new Set(), target: null });
      spawned++;
    }
    const alive = (c) => c.state === 'walk' || c.state === 'swat' || c.state === 'scared' || c.state === 'confused';
    function setState(c, s) { c.state = s; c.st = 0; }

    function hurt(c, dmg) {
      c.hitT = 0.12;
      if (c.hat > 0) {
        c.hat -= dmg;
        if (c.hat <= 0) {
          c.hat = 0;
          const w = img[c.art + '-walk-1'].naturalWidth * c.C.scale;
          fx.push({ kind: 'hat', x: c.x + w * 0.3, y: foot(c.l) - 100, vx: 120, vy: -260, rot: 0, life: 1.4, max: 1.4 });
        }
        return;
      }
      c.hp -= dmg;
      if (c.hp <= 0) setState(c, 'soaked');
    }
    function chase(c) {
      if (!alive(c)) return;
      setState(c, 'flee');
      c.fast = true;
    }

    // the thing a walking cat bumps into, if any
    function blocker(c) {
      let best = null;
      for (const tw of grid[c.l]) {
        if (!tw || tw.dead) continue;
        if (c.x <= tw.x + 42 && c.x >= tw.x - 60 && (!best || tw.x > best.x)) best = tw;
      }
      return best;
    }

    /* ================= update ================= */
    function update(dt) {
      t += dt;
      // the plan
      while (planI < plan.length && plan[planI].t <= t) {
        const p = plan[planI++];
        if (p.banner) showBanner(p.banner);
        else spawn(p.type);
      }
      // bells from the sky
      if (t >= nextSky) {
        dropBell(0, 0, true);
        nextSky = t + CFG.skyEvery[0] + Math.random() * (CFG.skyEvery[1] - CFG.skyEvery[0]);
      }
      CFG.order.forEach((k) => { coolLeft[k] = Math.max(0, coolLeft[k] - dt); });

      // the things on the rug
      for (let l = 0; l < LANES; l++) for (const tw of grid[l]) if (tw) updateTower(tw, dt);

      // the cats
      for (const c of cats) updateCat(c, dt);
      cats = cats.filter((c) => !c.gone);

      // water drops
      for (const d of drops) {
        d.x += CFG.drop.speed * dt;
        for (const c of cats) {
          if (c.l !== d.l || !alive(c) || c.x > W - 15) continue;
          if (d.x >= c.x && d.x <= c.x + BODY) {
            hurt(c, CFG.drop.dmg);
            d.gone = true;
            fx.push({ kind: 'splash', x: d.x, y: d.y, life: 0.25, max: 0.25 });
            break;
          }
        }
        if (d.x > W + 30) d.gone = true;
      }
      drops = drops.filter((d) => !d.gone);

      // the robot vacuums
      for (const r of robots) {
        if (r.state !== 'zoom') continue;
        r.x += CFG.robotSpeed * dt;
        for (const c of cats) if (c.l === r.l && alive(c) && c.x < r.x + 70) chase(c);
        if (r.x > W + 140) r.state = 'gone';
      }

      // bells on the floor
      for (const b of bellsOnFloor) {
        if (b.taken) {
          b.k += dt / 0.45;
          if (b.k >= 1) { b.gone = true; bells += CFG.bell; }
          continue;
        }
        if (!b.landed) {
          if (b.sky) { b.y += b.vy * dt; if (b.y >= b.ty) { b.y = b.ty; b.landed = true; } }
          else {
            b.vy += 1100 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.vy > 0 && b.y >= b.ty) { b.y = b.ty; b.landed = true; }
          }
        } else {
          b.life -= dt;
          if (b.life <= 0) b.gone = true;
        }
      }
      bellsOnFloor = bellsOnFloor.filter((b) => !b.gone);

      for (const f of fx) {
        f.life -= dt;
        if (f.kind === 'hat') { f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += 5 * dt; }
      }
      fx = fx.filter((f) => f.life > 0);

      if (mode === 'play' && planI >= plan.length && !cats.length) win();
    }

    function catAhead(l, x) {
      return cats.some((c) => c.l === l && alive(c) && c.x > x - 20 && c.x < W - 25);
    }

    // the nearest cat in front of a laser that it hasn't fooled yet
    function laserTarget(tw) {
      let target = null;
      for (const c of cats) {
        if (c.l === tw.l && alive(c) && c.state !== 'confused' && !c.lasered.has(tw) && c.x > tw.x && c.x < W - 30 &&
          (!target || c.x < target.x)) target = c;
      }
      return target;
    }

    function updateTower(tw, dt) {
      const T = CFG.towers[tw.type];
      tw.age += dt;
      tw.shoot = Math.max(0, tw.shoot - dt);
      tw.flash = Math.max(0, tw.flash - dt);
      tw.hitT = Math.max(0, tw.hitT - dt);
      const y = foot(tw.l);
      if (tw.type === 'spray' || tw.type === 'double') {
        tw.timer -= dt;
        if (tw.timer <= 0 && catAhead(tw.l, tw.x)) {
          tw.timer = T.every;
          tw.shoot = 0.3;
          drops.push({ l: tw.l, x: tw.x + 50, y: y - 78 });
          if (tw.type === 'double') drops.push({ l: tw.l, x: tw.x + 5, y: y - 72 });
        }
      } else if (tw.type === 'wreath') {
        tw.charge += dt;
        const need = tw.first ? T.first : T.every;
        if (tw.charge >= need) {
          tw.charge = 0; tw.first = false; tw.flash = 0.8;
          dropBell(tw.x, y - 80, false);
        }
      } else if (tw.type === 'laser') {
        tw.timer -= dt;
        if (tw.timer <= 0) {
          const target = laserTarget(tw);
          if (target) {
            tw.timer = T.every;
            tw.shoot = 0.5;
            setState(target, 'confused');
            target.lasered.add(tw);   // each laser only fools each cat once
            target.target = null;
          }
        }
      } else if (tw.type === 'vacuum') {
        if (!tw.blasted && tw.age >= CFG.vacuumArm) {
          tw.blasted = true;
          for (const c of cats) {
            if (Math.abs(c.l - tw.l) <= 1 && Math.abs(c.x + BODY / 2 - tw.x) < CFG.vacuumReach) chase(c);
          }
          fx.push({ kind: 'roar', x: tw.x, y: y - 60, life: 0.5, max: 0.5 });
        }
        if (tw.age >= CFG.vacuumGone) removeTower(tw);
      }
    }

    function updateCat(c, dt) {
      const C = c.C;
      c.st += dt;
      c.anim += dt;
      c.hitT = Math.max(0, c.hitT - dt);
      if (c.state === 'walk') {
        const b = blocker(c);
        if (b) {
          if (b.type === 'cucumber' && !c.scared.has(b)) { c.scared.add(b); setState(c, 'scared'); return; }
          if (b.type !== 'vacuum') { setState(c, 'swat'); c.target = b; return; }
        }
        c.x -= C.speed * dt;
        const r = robots[c.l];
        if (c.x < CFG.robotAt && r.state === 'idle') r.state = 'zoom';
        if (c.x < CFG.cookiesAt && r.state !== 'zoom') lose(c);
      } else if (c.state === 'swat') {
        const tw = c.target;
        if (!tw || tw.dead) { setState(c, 'walk'); c.target = null; return; }
        tw.hp -= C.dps * dt;
        tw.hitT = 0.15;
        if (tw.hp <= 0) { removeTower(tw); setState(c, 'walk'); c.target = null; }
      } else if (c.state === 'scared') {
        if (c.st > 0.4) c.x += CFG.scareBack * dt;
        if (c.st > 1.0) setState(c, 'walk');
      } else if (c.state === 'confused') {
        // stays put, batting at the red dot in front of it
        if (c.st > CFG.confuse) setState(c, 'walk');
      } else if (c.state === 'soaked') {
        if (c.st > 1.3) setState(c, 'flee');
      } else if (c.state === 'flee') {
        // a soaked cat fades away where it stands; a chased one is blown back up the stripe
        if (c.fast) c.x += CFG.chaseSpeed * dt;
        if (c.st > CFG.fadeTime || c.x > W + 160) c.gone = true;
      }
    }

    /* ================= drawing ================= */
    const ready = (n) => img[n] && img[n].complete && img[n].naturalWidth;
    // draw a sprite h px tall, its feet at y; ax 0 = left edge at x, 0.5 = centred
    function sprite(n, x, y, h, ax, flip) {
      if (!ready(n)) return 0;
      const im = img[n];
      const w = im.naturalWidth * h / im.naturalHeight;
      if (flip) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(-1, 1);
        ctx.drawImage(im, -w * (1 - ax), -h, w, h);
        ctx.restore();
      } else ctx.drawImage(im, x - w * ax, y - h, w, h);
      return w;
    }
    // a sprite at its natural size times k (keeps frames of different sizes in proportion)
    function spriteK(n, x, y, k, ax) {
      if (!ready(n)) return 0;
      const im = img[n];
      ctx.drawImage(im, x - im.naturalWidth * k * ax, y - im.naturalHeight * k, im.naturalWidth * k, im.naturalHeight * k);
      return im.naturalWidth * k;
    }
    const kOf = (n, h) => (ready(n) ? h / img[n].naturalHeight : 0);

    function drawTower(tw) {
      const T = CFG.towers[tw.type];
      const y = foot(tw.l);
      const shake = tw.hitT > 0 ? Math.sin(t * 60) * 2 : 0;
      const x = tw.x + shake;
      const bob = Math.floor(tw.age / 0.8) % 2;
      if (tw.type === 'spray' || tw.type === 'double') {
        const base = tw.type + '-1';
        const k = kOf(base, T.h);
        const left = x - img[base].naturalWidth * k / 2;
        const n = tw.shoot > 0 ? tw.type + '-shoot-' + (tw.shoot > 0.15 ? 1 : 2) : tw.type + '-' + (bob + 1);
        spriteK(n, left, y, k, 0);
      } else if (tw.type === 'wreath') {
        let n;
        if (tw.flash > 0) n = 'wreath-9';
        else n = 'wreath-' + (1 + Math.min(7, Math.floor(tw.charge / (tw.first ? T.first : T.every) * 8)));
        spriteK(n, x, y, kOf('wreath-1', T.h), 0.5);
      } else if (tw.type === 'cucumber') {
        const f = tw.hp / T.hp;
        sprite('cucumber-' + (f > 0.66 ? 1 : f > 0.33 ? 2 : 3), x, y, T.h * (f > 0.66 ? 1 : 0.95), 0.5);
      } else if (tw.type === 'laser') {
        const k = kOf('laser', T.h);
        const left = x - img.laser.naturalWidth * k / 2;
        const n = tw.shoot > 0 ? (tw.shoot > 0.3 ? 'laser-short' : 'laser-shoot') : tw.timer < 0.8 && cats && laserTarget(tw) ? 'laser-ready' : 'laser';
        spriteK(n, left, y - 8, k, 0);
      } else if (tw.type === 'vacuum') {
        const n = tw.age < 0.15 ? 'vacuum' : 'vacuum-on-' + (Math.floor(tw.age / 0.08) % 2 + 1);
        spriteK(n, x, y, kOf('vacuum', T.h), 0.5);
      }
    }

    function catFrame(c) {
      const fr = CAT_FRAMES[c.art];
      const walks = fr.filter((f) => f.startsWith('walk')).length;
      const run = (fps) => 'run-' + (Math.floor(c.anim * fps) % 5 + 1);
      switch (c.state) {
        case 'walk':
          if (c.C.zoomies) return [run(12), false];
          return ['walk-' + (Math.floor(c.anim * 8 * c.C.speed / 20) % walks + 1), false];
        case 'swat': return [Math.floor(c.st / 0.22) % 2 ? 'crouch' : 'stand', false];
        case 'scared':
          if (c.st < 0.3 || c.art === 'cougar') return ['alert', false];
          if (c.st < 0.5) return ['puff', false];
          return ['jump-' + (Math.floor(c.st / 0.12) % 2 + 1), false];
        case 'confused': return [Math.floor(c.st / 0.3) % 2 ? 'crouch' : 'stand', false];
        case 'soaked':
          if (c.st < 0.3) return ['sad', false];
          if (c.st < 0.6) return ['wet', false];
          return ['soaked-' + (Math.floor(c.st / 0.25) % 2 + 1), false];
        default:   // flee
          if (!c.fast) return ['soaked-' + (Math.floor(c.st / 0.25) % 2 + 1), false];
          return [c.art === 'cougar' ? 'alert' : 'puff', false];
      }
    }

    // Parky's head in each frame (facing right, as on her sheet), measured by tools/make_door17_art.py:
    // [x of the head, y of the top of the head, y of the eyes], as fractions of the frame
    const HEAD = {"alert": [0.823, 0.22, 0.537], "crouch": [0.811, 0.043, 0.382], "jump-1": [0.826, 0.138, 0.389],
      "jump-2": [0.852, 0.075, 0.457], "puff": [0.841, 0.269, 0.529], "stand": [0.839, 0.091, 0.36],
      "walk-1": [0.812, 0.193, 0.477], "walk-2": [0.829, 0.222, 0.52], "walk-3": [0.825, 0.211, 0.506],
      "walk-4": [0.824, 0.221, 0.5], "walk-5": [0.841, 0.211, 0.493], "walk-6": [0.839, 0.217, 0.496],
      "walk-7": [0.808, 0.173, 0.459], "walk-8": [0.804, 0.196, 0.488]};

    function drawCat(c) {
      const [f, right] = catFrame(c);
      const n = c.art + '-' + f;
      if (!ready(n)) return;
      const im = img[n];
      const k = c.C.scale;
      const w = im.naturalWidth * k, h = im.naturalHeight * k;
      const y = foot(c.l) + 6;
      const lunge = c.state === 'swat' && f === 'crouch' ? -6 : 0;
      ctx.save();
      if (c.state === 'flee') ctx.globalAlpha = Math.max(0, 1 - c.st / CFG.fadeTime);
      if (c.hitT > 0) ctx.filter = 'brightness(1.7) saturate(.6)';
      if (!right) {
        // facing left, nose at c.x
        ctx.translate(c.x + lunge + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(im, 0, -h, w, h);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        ctx.drawImage(im, c.x + BODY - w, y - h, w, h);
      }
      ctx.restore();
      const head = HEAD[f];
      if (c.hat > 0 && head && ready('hat') && c.state !== 'soaked' && c.state !== 'flee') {
        // the brim goes across the top of the head, a little above the eyes
        const hx = c.x + lunge + (1 - head[0]) * w;
        const brimY = y - h + (head[1] + 0.42 * (head[2] - head[1])) * h;
        const hw = 0.5 * img[c.art + '-walk-1'].naturalWidth * k;
        const hh = hw * img.hat.naturalHeight / img.hat.naturalWidth;
        ctx.drawImage(img.hat, hx - 0.42 * hw, brimY - 0.56 * hh, hw, hh);
      }
      if (c.state === 'confused') {
        // the red dot it is batting at, just in front of its nose
        const dx = c.x - 26 + Math.sin(c.st * 9) * 14, dy = y - 6 + Math.cos(c.st * 7) * 5;
        ctx.save();
        ctx.shadowColor = 'rgba(255,0,0,.9)'; ctx.shadowBlur = 14;
        ctx.fillStyle = '#ff2a2a';
        ctx.beginPath(); ctx.arc(dx, dy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (ready('room')) ctx.drawImage(img.room, 0, 0, W, H);
      else { ctx.fillStyle = '#e8d2a6'; ctx.fillRect(0, 0, W, H); }
      if (mode === 'loading') return;

      sprite('plate', 78, (LANE_Y[2] + LANE_Y[3]) / 2 + 48, 96, 0.5);

      // where the chosen thing would go
      if (selected && hover && mode === 'play') {
        const here = grid[hover.l][hover.c];
        ctx.fillStyle = selected === 'trowel' ? (here ? 'rgba(255,90,60,.28)' : 'rgba(255,255,255,.12)')
          : here ? 'rgba(255,60,60,.25)' : 'rgba(255,255,255,.28)';
        ctx.fillRect(GRID_X + hover.c * CELL + 4, LANE_Y[hover.l] + 4, CELL - 8, LANE_Y[hover.l + 1] - LANE_Y[hover.l] - 8);
        if (selected !== 'trowel' && !here) {
          ctx.globalAlpha = 0.5;
          drawTower({ type: selected, l: hover.l, c: hover.c, x: cellX(hover.c), hp: 1e9, age: 0, charge: 0,
            first: true, shoot: 0, flash: 0, hitT: 0, timer: 9 });
          ctx.globalAlpha = 1;
        }
      }

      for (let l = 0; l < LANES; l++) {
        const r = robots[l];
        if (r.state === 'idle') sprite('robot-' + (Math.floor(t / 0.7) % 2 + 1), r.x, foot(l) + 2, 60, 0.5);
        for (const tw of grid[l]) if (tw) drawTower(tw);
        cats.filter((c) => c.l === l).sort((a, b) => b.x - a.x).forEach(drawCat);
        if (r.state === 'zoom') sprite('robot-zoom-' + (Math.floor(t / 0.06) % 2 + 1), r.x, foot(l) + 2, 62, 0.62);
      }

      for (const d of drops) sprite('drop', d.x, d.y + 12, 24, 0.5);
      for (const f of fx) {
        const a = f.life / f.max;
        if (f.kind === 'splash') {
          ctx.globalAlpha = Math.min(1, a * 2);
          sprite('splash', f.x, f.y + 26, 46, 0.5);
        } else if (f.kind === 'puff') {
          ctx.globalAlpha = a * 0.7;
          ctx.fillStyle = '#fff';
          for (let i = 0; i < 5; i++) {
            const ang = i / 5 * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(f.x + Math.cos(ang) * (1 - a) * 50, f.y + Math.sin(ang) * (1 - a) * 18, 14 * a + 4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (f.kind === 'roar') {
          ctx.globalAlpha = a;
          ctx.strokeStyle = 'rgba(255,255,255,.9)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, CFG.vacuumReach * (1 - a * 0.7), 150 * (1 - a * 0.7), 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (f.kind === 'hat' && ready('hat')) {
          ctx.globalAlpha = Math.min(1, a * 2);
          ctx.save();
          ctx.translate(f.x, f.y); ctx.rotate(f.rot);
          ctx.drawImage(img.hat, -28, -26, 56, 52);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // bells on top of everything
      for (const b of bellsOnFloor) {
        let x = b.x, y = b.y, h = 62;
        if (b.taken) {
          const e = 1 - Math.pow(1 - Math.min(1, b.k), 2);
          x = b.fx + (60 - b.fx) * e; y = b.fy + (70 - b.fy) * e; h = 62 - 26 * e;
        } else {
          if (b.landed && b.life < 3) ctx.globalAlpha = (Math.sin(b.life * 14) > 0 ? 1 : 0.45);
          y += Math.sin(t * 3 + b.spin) * 3;
        }
        sprite('bell', x, y + h / 2, h, 0.5);
        ctx.globalAlpha = 1;
      }
    }

    /* ================= the HTML bits ================= */
    let lastBells = -1;
    function syncHud() {
      if (bells !== lastBells) { countNum.textContent = String(bells); lastBells = bells; }
      CFG.order.forEach((k) => {
        const card = cards[k], T = CFG.towers[k];
        const off = bells < T.cost || coolLeft[k] > 0;
        const cool = coolLeft[k] > 0 ? Math.round(coolLeft[k] / coolMax[k] * 100) : 0;
        const key = off + ':' + cool + ':' + (bells < T.cost);
        if (key !== card.last) {
          card.last = key;
          card.b.classList.toggle('off', off);
          card.b.classList.toggle('poor', bells < T.cost);
          card.cool.style.height = Math.min(100, cool) + '%';
        }
      });
      if (selected && selected !== 'trowel' && !canBuy(selected)) pickCard(null);
      const last = plan[plan.length - 1].t;
      const f = Math.min(1, t / last);
      waveFill.style.width = (f * 100) + '%';
      paw.style.left = (f * 100) + '%';
      if (bannerUntil && t > bannerUntil) { banner.classList.add('hidden'); bannerUntil = 0; }
    }
    // flags on the wave bar where the big waves are
    function markWaves() {
      const last = buildPlan().slice(-1)[0].t;
      BIG_WAVES.forEach((bt) => {
        const m = A.el('span', 'ck-flag');
        m.style.left = (bt / last * 100) + '%';
        waveTrack.appendChild(m);
      });
      waveTrack.appendChild(paw);
    }
    markWaves();

    function showBanner(text) {
      banner.textContent = text;
      banner.classList.remove('hidden');
      banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop');
      bannerUntil = t + 3.2;
    }

    function hideScreen() { screen.className = 'ck-screen'; screen.innerHTML = ''; }
    function showScreen(kind, cat) {
      screen.innerHTML = '';
      screen.className = 'ck-screen on ck-' + kind;
      const box = A.el('div', 'ck-box');
      const pics = A.el('div', 'ck-pics');
      const im = (n, flip) => { const i = A.el('img', flip ? 'ck-flip' : ''); i.src = src(n); i.alt = ''; return i; };
      if (kind === 'intro') {
        box.append(A.el('h2', '', 'Hands Off the Cookies'));
        pics.append(im('parky-walk-1'), im('plate'), im('habbi-walk-1', true), im('cougar-walk-1', true));
        box.append(pics);
        box.append(A.el('p', '', 'Parky, Habbi and Cougar are after the Christmas cookies. Put things in their way!'));
        const ul = A.el('ul');
        ul.append(
          A.el('li', '', 'Click a card, then a spot on the rug.'),
          A.el('li', '', 'Click the jingle bells to collect them. Advent wreaths make more.'),
          A.el('li', '', 'Each stripe has one robot vacuum. A cat that gets past it eats the cookies.'));
        box.append(ul);
        const go = A.el('button', 'ck-btn ck-go', 'Start');
        go.type = 'button';
        go.addEventListener('click', start);
        box.append(go);
      } else if (kind === 'pause') {
        box.append(A.el('h2', '', 'Paused'));
        const go = A.el('button', 'ck-btn ck-go', 'Carry on');
        go.type = 'button';
        go.addEventListener('click', togglePause);
        box.append(go);
      } else if (kind === 'lose') {
        box.append(A.el('h2', '', cat.C.name + ' ate the cookies!'));
        pics.append(im('plate'), im(cat.art + '-loaf-1', true));
        box.append(pics);
        box.append(A.el('p', '', 'Not a crumb left. Try again?'));
        const go = A.el('button', 'ck-btn ck-go', 'Try again');
        go.type = 'button';
        go.addEventListener('click', start);
        box.append(go);
      } else if (kind === 'win') {
        box.append(A.el('h2', '', 'The cookies are safe!'));
        pics.append(im('parky-soaked-1'), im('plate'), im('habbi-soaked-1', true), im('cougar-soaked-1', true));
        box.append(pics);
        box.append(A.el('p', '', 'Every cat went home soaked. Merry Christmas, Coby ♥'));
        const again = A.el('button', 'ck-btn', 'Play again');
        again.type = 'button';
        again.addEventListener('click', start);
        const back = A.el('button', 'ck-btn ck-go', 'Back to the calendar');
        back.type = 'button';
        back.addEventListener('click', () => A.close());
        const row = A.el('div', 'ck-row');
        row.append(again, back);
        box.append(row);
      }
      screen.appendChild(box);
    }

    function start() {
      reset();
      hideScreen();
      banner.classList.add('hidden'); bannerUntil = 0;
      mode = 'play';
      pauseBtn.textContent = 'Pause';
      pickCard(null);
      lastBells = -1;
    }
    function lose(c) {
      if (mode !== 'play') return;
      mode = 'over';
      if (sim) { sim.result = 'lose'; sim.who = c.type; return; }
      pickCard(null);
      showScreen('lose', c);
    }
    function win() {
      mode = 'over';
      if (sim) { sim.result = 'win'; return; }
      pickCard(null);
      showScreen('win');
      A.celebrate();
    }
    /* ================= testing: d17=bot plays itself many times and logs how it went ================= */
    let sim = null;
    function botThink() {
      // collect bells a moment after they land, like a person would
      for (const b of bellsOnFloor) if (b.landed && !b.taken && CFG.bellLife - b.life > sim.reaction) { b.taken = true; b.k = 0.99; b.fx = b.x; b.fy = b.y; }
      const free = (l, c) => !grid[l][c];
      const buy = (k, l, c) => { if (canBuy(k) && free(l, c)) { place(k, l, c); return true; } return false; };
      const laneCats = (l) => cats.filter((c) => c.l === l && alive(c) && c.x < W - 30);
      const shooters = (l) => grid[l].filter((tw) => tw && (tw.type === 'spray' || tw.type === 'double'))
        .reduce((s, tw) => s + (tw.type === 'double' ? 2 : 1), 0);
      const wreaths = grid.flat().filter((tw) => tw && tw.type === 'wreath').length;
      const firstFree = (l, from, to) => { for (let c = from; c <= to; c++) if (free(l, c)) return c; return -1; };
      // 1. a stripe with a cat and nothing to shoot it
      for (let l = 0; l < LANES; l++) {
        if (laneCats(l).length && !shooters(l)) {
          const c = firstFree(l, 2, 5);
          if (c >= 0 && buy('spray', l, c)) return;
          if (c >= 0) return;   // save up for it
        }
      }
      // 2. vacuum a crowd
      for (let l = 0; l < LANES; l++) {
        const cs = cats.filter((c) => Math.abs(c.l - l) <= 1 && alive(c) && c.x < W - 100);
        for (const c of cs) {
          const near = cs.filter((o) => Math.abs(o.x - c.x) < CFG.vacuumReach * 0.8).length;
          const col = Math.floor((c.x + BODY / 2 - GRID_X) / CELL);
          if (near >= 4 && col >= 0 && col < COLS && c.l === l && buy('vacuum', l, Math.max(0, col - 1))) return;
        }
      }
      // 3. cucumbers in front of Habbi or crowds
      for (let l = 0; l < LANES; l++) {
        const cs = laneCats(l);
        if ((cs.some((c) => c.type === 'cougar') || cs.length >= 3) && !grid[l].some((tw) => tw && tw.type === 'cucumber')) {
          const c = firstFree(l, 6, 7);
          if (c >= 0 && buy('cucumber', l, c)) return;
        }
      }
      // 4. wreaths
      if (wreaths < sim.wreaths) {
        for (let l = 0; l < LANES; l++) for (let c = 0; c < 2; c++) if (free(l, c)) { if (buy('wreath', l, c)) return; else return; }
      }
      // 5. more water where it is needed most
      let bestL = -1, bestNeed = -1;
      for (let l = 0; l < LANES; l++) {
        const hp = laneCats(l).reduce((s, c) => s + c.hp + c.hat, 0) + 150;
        const need = hp / (shooters(l) + 0.5);
        if (need > bestNeed && firstFree(l, 2, 5) >= 0) { bestNeed = need; bestL = l; }
      }
      if (bestL >= 0) {
        const c = firstFree(bestL, 2, 5);
        if (bells >= CFG.towers.double.cost + 50) buy('double', bestL, c);
        else if (shooters(bestL) < 1 || t > 150) buy('spray', bestL, c);
      }
    }
    function botRun(games, opts) {
      const out = { win: 0, lose: 0, who: {}, at: [] };
      for (let g = 0; g < games; g++) {
        sim = { reaction: opts.reaction, wreaths: opts.wreaths };
        reset();
        mode = 'play';
        let think = 0;
        while (mode === 'play' && t < 600) {
          update(1 / 30);
          think += 1 / 30;
          if (think >= opts.every) { think = 0; botThink(); }
        }
        out.robots = (out.robots || 0) + robots.filter((r) => r.state !== 'idle').length;
        if (sim.result === 'win') out.win++;
        else { out.lose++; out.who[sim.who] = (out.who[sim.who] || 0) + 1; out.at.push(Math.round(t)); }
      }
      sim = null;
      mode = 'intro';
      reset();
      showScreen('intro');
      return out;
    }
    if (Q.includes('bot')) {
      window.d17bot = botRun; window.d17cfg = CFG;
      // step the game by hand: d17.step(seconds), d17.place('spray', lane, col), d17.spawn('cougar', lane)
      window.d17 = {
        step(sec) { for (let i = 0; i < sec * 30 && mode === 'play'; i++) update(1 / 30); syncHud(); draw(); return mode; },
        place(k, l, c) { bells += CFG.towers[k].cost; coolLeft[k] = 0; place(k, l, c); },
        spawn(type, l) { spawn(type); cats[cats.length - 1].l = l; },
        clearPlan() { plan = plan.filter((p) => !p.type || p.t > 9999); planI = 0; plan.push({ t: 9999, type: 'parky' }); },
      };
    }

    function artReady() {
      if (mode !== 'loading') return;
      reset();
      mode = 'intro';
      showScreen('intro');
    }

    /* ================= the loop ================= */
    let raf = 0, prev = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - prev) / 1000) * SPEED;
      prev = now;
      if (mode === 'play') { update(dt); syncHud(); }
      draw();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', keydown, true);
      if (ac) ac.close();
    };
  },
});
