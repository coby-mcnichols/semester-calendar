/* Door 13 (file still named day18): Getting Things Out Of The Way. A Cuphead-style boss rush in the Christmas night sky.
   Coby fights the three fiancé-visa forms (I-129F, DS-160, I-134) with gingerbread hearts,
   hopping between clouds (fall off and it's over) and riding the Christmas plane when it comes.

   Each form fights in rounds, like in Cuphead:
     - dodge round: the form's big face looms up behind the village, watching. It can't be hurt.
       Its hands slam and sweep, it spits things, and the anti-cats fly in.
     - attack round: the form itself steps out onto its cloud (still big, but right there).
       Now it can be shot, and it fights back with its own attacks.
   A form leaves after losing a third of its health and the face comes back. When a form is
   out of health: KNOCKOUT!, it falls apart, and it gets stamped APPROVED.
   After all three: VISA APPROVED!, Melka, and the ending.

   All her art is cut from her sheets by tools/make_door18_boss_art.py into strips listed in
   advent/day18-boss-atlas.js, Melka in the ending included.

   Code map:  CFG (all the numbers) · art · input · tasks (timed scripts) · world (sky, clouds,
   plane) · Coby · shots · enemy bullets & telegraphs · the bosses · the cats · collisions ·
   drawing · HUD · screens (title, pause, defeat, ending).

   Testing: ?peek&d18=2 or 3 starts at that form, d18=end shows the ending,
   d18=weak gives the forms very little health, d18=god means Coby can't be hurt. */
Advent.day(13, {
  title: 'Day 13 · Getting Things Out Of The Way',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door18-boss/';
    const V = '?v=1';
    const AT = window.D18_ATLAS || {};
    const Q = (new URLSearchParams(location.search).get('d18') || '').split(',');

    /* ================= CFG: everything worth tuning ================= */
    const CFG = {
      W: 1600, H: 900,
      hearts: 5,
      coby: {
        scale: 0.7, speed: 430, jump: 1090, gravity: 2700, maxFall: 1500,
        dash: 1150, dashTime: 0.2, dashCool: 0.4, coyote: 0.1, jumpBuffer: 0.12,
        hurtTime: 0.28, invTime: 2.0,
      },
      shot: { every: 0.13, speed: 1300, dmg: 1, charge: 1.0, chargeDmg: 7, superDmg: 30, meter: 50 },
      bubble: 6.5,                     // seconds of bubble shield from a present
      plane: { gap: [22, 30], stay: 10, y: 650 },
      bosses: [
        { name: 'Form I-129F', hp: 100, dodge: 13, cool: [2.0, 1.35], face: 'face1', hand: 'hand1' },
        { name: 'Form DS-160', hp: 110, dodge: 13, cool: [1.85, 1.25], face: 'face2', hand: 'hand2' },
        { name: 'Form I-134',  hp: 140, dodge: 15, cool: [1.55, 0.95], face: 'face3', hand: null },
      ],
      rounds: 3,                       // attack rounds per form (a form leaves after losing 1/rounds)
      roundMax: 24,                    // ...or after this many seconds
      cats: {
        parky:  { hp: 10, name: 'ANTI-PARKY', bio: 'Hates being touched. Never has mood swings.' },
        habbi:  { hp: 7,  name: 'ANTI-HABBI', bio: 'No one knows how he’s different.' },
        cougar: { hp: 5,  name: 'ANTI-COUGAR', bio: 'A silent kitten clone. Loves cats. Hates people.' },
      },
      // which anti-cats come in each dodge round of each form
      catPlan: [
        [['parky'], ['parky'], ['parky']],
        [['cougar'], ['cougar'], ['cougar', 'parky']],
        [['habbi'], ['habbi'], ['habbi', 'cougar']],
      ],
    };
    if (Q.includes('weak')) CFG.bosses.forEach((b) => { b.hp = 12; b.dodge = 6; });
    const GOD = Q.includes('god');
    const W = CFG.W, H = CFG.H;

    /* ================= art ================= */
    const img = {};
    const load = (key, src) => { const i = new Image(); i.src = src; img[key] = i; return i; };
    Object.keys(AT).forEach((n) => load(n, ART + n + '.webp' + V));
    const ready = (n) => img[n] && img[n].complete && img[n].naturalWidth;

    // a red copy of a strip, for the one red flash when something is hit
    const reds = {};
    function redOf(n) {
      if (reds[n]) return reds[n];
      if (!ready(n)) return img[n];
      const c = document.createElement('canvas');
      c.width = img[n].naturalWidth; c.height = img[n].naturalHeight;
      const g = c.getContext('2d');
      g.drawImage(img[n], 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(235,40,40,.62)';
      g.fillRect(0, 0, c.width, c.height);
      return (reds[n] = c);
    }

    /* ================= the page ================= */
    const wrap = A.el('div', 'bos');
    const stage = A.el('div', 'bos-stage');
    const cv = A.el('canvas', 'bos-canvas');
    const over = A.el('div', 'bos-over');
    // an old-film layer over everything (grain, vignette), the HTML screens included
    const film = A.el('div', 'bos-film');
    stage.append(cv, over, film);
    const bar = A.el('div', 'bos-bar');
    const hint = A.el('div', 'bos-hint', 'A/D or ←/→ move · Space jump · E or hold the mouse to shoot (aim with the mouse) · ↑/↓ aim · Shift dash · C special · Esc pause');
    const fsBtn = A.el('button', 'bos-fs', '⛶ Full screen');
    fsBtn.type = 'button';
    const muteBtn = A.el('button', 'bos-fs', '🔊 Sound on');
    muteBtn.type = 'button';
    const btnRow = A.el('div', 'bos-btnrow');
    btnRow.append(muteBtn, fsBtn);
    bar.append(hint, btnRow);

    /* ================= sound: small cartoon effects, made in code ================= */
    const SND = { ac: null, out: null, noise: null, muted: false, last: {} };
    function unlock() {
      if (SND.ac) { if (SND.ac.state === 'suspended') SND.ac.resume(); return; }
      try { SND.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      const c = SND.ac;
      SND.out = c.createGain(); SND.out.gain.value = SND.muted ? 0 : 0.8;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      SND.out.connect(comp); comp.connect(c.destination);
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      SND.noise = nb;
    }
    muteBtn.addEventListener('click', () => {
      SND.muted = !SND.muted;
      muteBtn.textContent = SND.muted ? '🔇 Sound off' : '🔊 Sound on';
      if (SND.out) SND.out.gain.value = SND.muted ? 0 : 0.8;
      muteBtn.blur();
    });
    // a tone that slides from f0 to f1
    function tone(type, f0, f1, len, vol, at) {
      const c = SND.ac, t = c.currentTime + (at || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(SND.out); o.start(t); o.stop(t + len + 0.02);
    }
    // a burst of noise through a filter
    function hiss(type, freq, len, vol, at) {
      const c = SND.ac, t = c.currentTime + (at || 0);
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = SND.noise; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(f); f.connect(g); g.connect(SND.out); src.start(t, Math.random() * 0.5, len + 0.05);
    }
    const SFX = {
      pew: () => tone('square', 980, 520, 0.07, 0.035),
      big: () => { tone('square', 520, 180, 0.22, 0.09); tone('sine', 260, 120, 0.25, 0.12); },
      super: () => { hiss('bandpass', 1400, 0.45, 0.25); [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.25, 0.08, i * 0.05)); },
      hit: () => { hiss('bandpass', 2200, 0.05, 0.12); tone('triangle', 420, 300, 0.05, 0.05); },
      meow: () => { tone('sine', 700, 1300, 0.12, 0.12); tone('sine', 1300, 500, 0.25, 0.1, 0.11); },
      hurt: () => { tone('square', 420, 110, 0.35, 0.13); hiss('lowpass', 900, 0.25, 0.25); },
      dash: () => hiss('highpass', 1800, 0.18, 0.18),
      jump: () => tone('square', 300, 620, 0.12, 0.05),
      heart: () => { tone('triangle', 660, 660, 0.1, 0.12); tone('triangle', 990, 990, 0.18, 0.12, 0.09); },
      bubble: () => [784, 988, 1175, 1568].forEach((f, i) => tone('sine', f, f * 1.02, 0.14, 0.08, i * 0.05)),
      boom: () => { hiss('lowpass', 500, 0.6, 0.5); tone('sine', 120, 40, 0.5, 0.25); },
      slam: () => { hiss('lowpass', 300, 0.35, 0.55); tone('sine', 90, 35, 0.35, 0.3); },
      warn: () => { tone('square', 880, 880, 0.07, 0.05); tone('square', 880, 880, 0.07, 0.05, 0.12); },
      count: () => tone('square', 440, 440, 0.16, 0.08),
      go: () => { tone('square', 880, 880, 0.35, 0.09); tone('triangle', 1320, 1320, 0.35, 0.05); },
      ko: () => { hiss('lowpass', 700, 0.9, 0.5); tone('sine', 150, 45, 0.8, 0.3); [1046, 1318, 1568].forEach((f, i) => tone('triangle', f, f, 0.6, 0.06, 0.3 + i * 0.08)); },
      stamp: () => { hiss('lowpass', 250, 0.25, 0.7); tone('sine', 110, 50, 0.2, 0.35); },
      fanfare: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(i < 4 ? 'square' : 'triangle', f, f, i < 4 ? 0.14 : 0.5, 0.06, i * 0.13)),
      lose: () => [392, 370, 349, 294].forEach((f, i) => tone('triangle', f, f * (i === 3 ? 0.9 : 1), i === 3 ? 0.7 : 0.28, 0.1, i * 0.3)),
    };
    // play one, but not more often than every `gap` seconds (for the rapid ones)
    function sfx(name, gap) {
      if (!SND.ac || SND.muted) return;
      const now = SND.ac.currentTime;
      if (gap && SND.last[name] != null && now - SND.last[name] < gap) return;
      SND.last[name] = now;
      try { SFX[name](); } catch (e) { /* no sound */ }
    }
    window.addEventListener('keydown', unlock, true);
    wrap.addEventListener('pointerdown', unlock, true);
    wrap.append(stage, bar);
    root.appendChild(wrap);
    const ctx = cv.getContext('2d');
    (function grain() {
      const g = document.createElement('canvas');
      g.width = g.height = 160;
      const gx = g.getContext('2d'), d = gx.createImageData(160, 160);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = Math.random() * 255;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
        d.data[i + 3] = Math.random() < 0.5 ? 22 : 0;
      }
      gx.putImageData(d, 0, 0);
      film.style.setProperty('--grain', 'url(' + g.toDataURL() + ')');
    })();

    const pic = (name, cls, frame) => {
      // one frame of a strip as an <img>-like element (a div with the strip as background)
      const a = AT[name];
      const d = A.el('div', 'bos-pic ' + (cls || ''));
      d.style.aspectRatio = a.w + ' / ' + a.h;
      d.style.backgroundImage = 'url(' + ART + name + '.webp' + V + ')';
      d.style.backgroundSize = (a.n * 100) + '% 100%';
      d.style.backgroundPosition = (a.n > 1 ? ((frame || 0) / (a.n - 1)) * 100 : 0) + '% 0';
      return d;
    };

    /* ================= helpers ================= */
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ================= input ================= */
    const held = new Set(), hit = new Set();
    const KEY = {
      ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
      ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down',
      ' ': 'jump', e: 'shoot', E: 'shoot', Shift: 'dash', c: 'special', C: 'special',
      Escape: 'pause', p: 'pause', P: 'pause', Enter: 'enter',
    };
    function keydown(e) {
      if (!wrap.isConnected) return;
      const k = KEY[e.key];
      if (!k) return;
      // Esc would close the door: here it pauses instead (in full screen the browser uses it to leave)
      if (k === 'pause' && (document.fullscreenElement || !(paused || mode === 'play' || mode === 'intro' || mode === 'ko'))) return;
      if (mode === 'story' && k !== 'jump' && k !== 'enter') return;
      e.preventDefault();
      e.stopPropagation();
      if (!held.has(k)) hit.add(k);
      held.add(k);
      if (k === 'pause') togglePause();
      if (k === 'enter' || k === 'jump') onEnterKey();
    }
    function keyup(e) {
      const k = KEY[e.key];
      if (k) held.delete(k);
    }
    window.addEventListener('keydown', keydown, true);
    window.addEventListener('keyup', keyup, true);
    const blur = () => { held.clear(); mouse.down = false; if (mode === 'play' || mode === 'intro') pause(); };
    window.addEventListener('blur', blur);

    // the mouse: hold the button over the game to shoot at the pointer
    const mouse = { down: false, x: 0, y: 0 };
    function toWorld(e) {
      const r = cv.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width * cv.width, py = (e.clientY - r.top) / r.height * cv.height;
      mouse.x = (px - (cv.width - W * k) / 2) / k;
      mouse.y = (py - (cv.height - H * k) / 2) / k;
    }
    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      toWorld(e); mouse.down = true;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
      e.preventDefault();
    });
    cv.addEventListener('pointermove', toWorld);
    const mouseUp = () => { mouse.down = false; };
    cv.addEventListener('pointerup', mouseUp);
    cv.addEventListener('pointercancel', mouseUp);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ================= tasks: timed scripts written as generators =================
       A task yields a number (wait that many seconds of game time) or a function
       (wait until it returns true). Pausing the game pauses every task. */
    let tasks = [];
    function spawn(fn, ...args) {
      const t = { it: fn(...args), wait: 0, until: null, dead: false };
      tasks.push(t);
      return t;
    }
    function stepTasks(dt) {
      for (const t of tasks.slice()) {
        if (t.dead) continue;
        if (t.until) {
          if (!t.until()) continue;
          t.until = null; t.wait = 0;
        } else {
          t.wait -= dt;
          if (t.wait > 0) continue;
        }
        for (let guard = 0; guard < 60 && !t.dead; guard++) {
          const r = t.it.next();
          if (r.done) { t.dead = true; break; }
          if (typeof r.value === 'function') { t.until = r.value; break; }
          t.wait += r.value || 0;
          if (t.wait > 0) break;
        }
      }
      tasks = tasks.filter((t) => !t.dead);
    }
    // run fn as its own task until it ends or stop() says so
    function* until(fn, stop) {
      const t = spawn(fn);
      yield () => t.dead || stop();
      t.dead = true;
    }

    /* ================= state ================= */
    let mode = 'title';         // title | intro | play | ko | dead | ending
    let paused = false;
    let time = 0;               // game seconds
    let shake = 0;
    let bi = 0;                 // which form (0, 1, 2)
    let boss, form, face, coby;
    let shots = [], bullets = [], fx = [], teles = [], cats = [], hands = [], gifts = [];
    let banners = [];           // HUD pop-ups (countdown, READY?, cat intros...)
    const seenCat = {};
    const stars = Array.from({ length: 38 }, () => ({
      x: rnd(20, W - 20), y: rnd(20, 520), f: Math.floor(rnd(0, 5)), s: rnd(0.16, 0.36), p: rnd(0, 6),
    }));
    const snow = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(1.5, 3.6), v: rnd(30, 75), p: rnd(0, 6) }));
    let shooting = null, nextShooting = 6;
    let hurtFlash = 0, lostAt = -9, nextHeart = 12;

    /* ================= world: clouds and the plane ================= */
    // y is the walkable top of the cloud; hw is how far either side of x you can stand.
    const PLATS = [
      { x: 290, y: 740, hw: 270, kind: 'still' },
      { x: 800, y: 790, hw: 250, kind: 'still' },
      { x: 560, y: 575, hw: 190, kind: 'drift', amp: 70, per: 8 },
      { x: 1050, y: 640, hw: 150, kind: 'still' },
      { x: 230, y: 430, hw: 190, kind: 'fall', ice: true },
      { x: 880, y: 440, hw: 180, kind: 'blink', off: 0 },
      { x: 730, y: 300, hw: 170, kind: 'still', ice: true },
      { x: 1090, y: 330, hw: 125, kind: 'fall', ice: true },
    ];
    let plats, plane;
    function resetWorld() {
      plats = PLATS.map((p) => ({ ...p, x0: p.x, y0: p.y, dx: 0, dy: 0, solid: true, alpha: 1, t: 0, stood: 0, vy: 0, state: 'ok' }));
      plane = { state: 'off', next: rnd(14, 20), x: -500, y: CFG.plane.y, dir: 1, t: 0, dx: 0, dy: 0, solid: false, flash: 0, hw: 290 };
    }
    // A long cloud is one of her cloud pictures cut in three: the two rounded ends are kept
    // as they are and the plain middle is stretched to the length needed.
    const CLOUD_S = 1.15;
    const bounds = {};
    function frameBounds(name, f) {
      const key = name + f;
      if (bounds[key]) return bounds[key];
      const a = AT[name];
      if (!ready(name)) return { x0: 0, x1: a.w, y0: 0, y1: a.h };
      const c = document.createElement('canvas');
      c.width = a.w; c.height = a.h;
      const g = c.getContext('2d');
      g.drawImage(img[name], f * a.w, 0, a.w, a.h, 0, 0, a.w, a.h);
      const d = g.getImageData(0, 0, a.w, a.h).data;
      let x0 = a.w, x1 = 0, y0 = a.h, y1 = 0;
      for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
        if (d[(y * a.w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      return (bounds[key] = { x0, x1: x1 + 1, y0, y1: y1 + 1 });
    }
    function longCloud(name, f, cx, bottom, width, s, alpha) {
      const a = AT[name];
      if (!ready(name)) return;
      const b = frameBounds(name, f), cw = b.x1 - b.x0, h = a.h * s;
      const cap = cw * 0.4;                       // each rounded end, in the picture
      const capW = Math.min(cap * s, width / 2);  // ...and on screen
      const mid = Math.max(0, width - capW * 2);
      const sx = f * a.w + b.x0, x = cx - width / 2, y = bottom - h;
      ctx.save();
      if (alpha != null) ctx.globalAlpha *= alpha;
      ctx.drawImage(img[name], sx, 0, cap, a.h, x, y, capW, h);
      ctx.drawImage(img[name], sx + cap, 0, cw - cap * 2, a.h, x + capW - 0.5, y, mid + 1, h);
      ctx.drawImage(img[name], sx + cw - cap, 0, cap, a.h, x + capW + mid, y, capW, h);
      ctx.restore();
    }
    // where to draw a cloud's picture so its fluffy top is just under the feet of whoever stands on it
    function cloudArt(p) {
      const name = p.ice ? 'cloud-ice' : 'cloud', f = 1;
      const b = frameBounds(name, f), h = AT[name].h * CLOUD_S, ch = (b.y1 - b.y0) * CLOUD_S;
      const top = p.y - ch * (p.ice ? 0.12 : 0.2);
      return { name, f, h, width: p.hw * 2 + 70, bottom: top - b.y0 * CLOUD_S + h };
    }

    function updatePlats(dt) {
      for (const p of plats) {
        const ox = p.x, oy = p.y;
        p.t += dt;
        if (p.kind === 'drift') p.x = p.x0 + Math.sin(time * Math.PI * 2 / p.per) * p.amp;
        if (p.kind === 'blink') {
          // here 5s, flickers for 1s, gone for 2s
          const c = (time + p.off) % 8;
          p.solid = c < 6;
          p.alpha = c < 5 ? 1 : c < 6 ? (Math.floor(c * 12) % 2 ? 0.35 : 0.9) : 0;
        }
        if (p.kind === 'fall') {
          if (p.state === 'ok' && coby.on === p) { p.stood += dt; if (p.stood > 0.55) p.state = 'shake'; }
          else if (p.state === 'ok') p.stood = Math.max(0, p.stood - dt);
          if (p.state === 'shake') {
            p.stood += dt;
            p.x = p.x0 + Math.sin(time * 70) * 3;
            if (p.stood > 0.9) { p.state = 'drop'; p.vy = 0; }
          } else if (p.state === 'drop') {
            p.vy += 1500 * dt; p.y += p.vy * dt;
            p.alpha = clamp(1 - (p.y - p.y0) / 400, 0, 1);
            if (p.y > p.y0 + 420) { p.state = 'gone'; p.solid = false; p.t = 0; }
          } else if (p.state === 'gone') {
            if (p.t > 2.6) { p.state = 'back'; p.y = p.y0; p.x = p.x0; p.t = 0; p.solid = true; p.stood = 0; }
          } else if (p.state === 'back') {
            p.alpha = Math.min(1, p.t / 0.6);
            if (p.t > 0.6) p.state = 'ok';
          }
        }
        p.dx = p.x - ox; p.dy = p.y - oy;
      }
      updatePlane(dt);
    }

    function updatePlane(dt) {
      const P = plane, ox = P.x, oy = P.y;
      P.t += dt;
      P.flash = Math.max(0, P.flash - dt);
      if (P.state === 'off') {
        if (mode === 'play') P.next -= dt;
        if (P.next <= 0) {
          P.state = 'warn'; P.t = 0;
          P.dir = Math.random() < 0.5 ? 1 : -1;
          P.y = CFG.plane.y;
          P.x = P.dir > 0 ? -480 : W + 480;
          tele('warn', P.dir > 0 ? 70 : W - 70, P.y - 30, 1.4);
        }
      } else if (P.state === 'warn') {
        if (P.t > 1.4) { P.state = 'in'; P.t = 0; P.solid = true; P.from = P.x; P.to = W / 2 - P.dir * 90; }
      } else if (P.state === 'in') {
        const k = Math.min(1, P.t / 2.2);
        P.x = lerp(P.from, P.to, 1 - Math.pow(1 - k, 3));
        if (k >= 1) { P.state = 'hover'; P.t = 0; }
      } else if (P.state === 'hover') {
        P.x = P.to + Math.sin(P.t * 0.8) * 70;
        if (P.t > CFG.plane.stay) { P.state = 'out'; P.t = 0; P.from = P.x; }
      } else if (P.state === 'out') {
        P.x = P.from + P.dir * 380 * P.t * P.t;
        if (Math.abs(P.x - W / 2) > W) { P.state = 'off'; P.solid = false; P.next = rnd(...CFG.plane.gap); }
      }
      if (P.state !== 'off' && P.state !== 'warn') P.y = CFG.plane.y + Math.sin(P.t * 2.1) * 8;
      P.dx = P.x - ox; P.dy = P.y - oy;
    }
    const allPlats = () => plats.concat(plane.solid ? [plane] : []);

    /* ================= Coby ================= */
    function newCoby() {
      return {
        x: 290, y: 740, vx: 0, vy: 0, face: 1, on: null, coyote: 0, buffer: 0,
        hearts: CFG.hearts, inv: 0, hurt: 0, dash: 0, dashCool: 0, airDash: true,
        shootCd: 0, charge: 0, meter: 0, special: 0, bubble: 0, bubbleT: 0,
        duck: false, aim: 'f', aimA: 0, dead: false, drop: 0, t: 0, ignore: null,
      };
    }
    const C = CFG.coby;
    function cobyBox() {
      const h = coby.duck ? 62 : coby.dash > 0 ? 70 : 100;
      return { x: coby.x - 22, y: coby.y - h, w: 44, h };
    }
    function updateCoby(dt) {
      const c = coby;
      c.t += dt;
      c.inv = Math.max(0, c.inv - dt);
      c.hurt = Math.max(0, c.hurt - dt);
      c.dashCool = Math.max(0, c.dashCool - dt);
      c.special = Math.max(0, c.special - dt);
      c.drop = Math.max(0, c.drop - dt);
      if (c.bubble > 0) { c.bubble -= dt; if (c.bubble <= 0) { addFx('bubble-pop', c.x, c.y - 60, { fps: 12, s: 0.55, alpha: 0.6 }); } }
      if (c.dead) {
        c.vy = Math.min(c.vy + C.gravity * dt, C.maxFall);
        if (!c.on) c.y += c.vy * dt;
        return;
      }
      const canAct = mode === 'play' || mode === 'ko';
      const L = canAct && held.has('left'), R = canAct && held.has('right');
      const up = canAct && held.has('up'), down = canAct && held.has('down');
      if (canAct && hit.has('jump')) c.buffer = C.jumpBuffer;
      else c.buffer = Math.max(0, c.buffer - dt);
      c.coyote = c.on ? C.coyote : Math.max(0, c.coyote - dt);

      // standing on something that moves: go with it
      if (c.on) { c.x += c.on.dx; c.y += c.on.dy; }

      const locked = c.hurt > 0 || c.special > 0;
      c.duck = !!c.on && down && !locked && c.dash <= 0;
      if (canAct && hit.has('dash') && c.dashCool <= 0 && !locked && (c.on || c.airDash)) {
        c.dash = C.dashTime; c.dashCool = C.dashCool; sfx('dash');
        if (!c.on) c.airDash = false;
        if (L) c.face = -1; if (R) c.face = 1;
        addFx('cloudpuff', c.x - c.face * 40, c.y - 20, { f0: 0, n: 1, life: 0.3, s: 0.8, alpha: 0.8, vx: -c.face * 60 });
      }
      if (c.dash > 0) {
        c.dash -= dt;
        c.vx = c.face * C.dash;
        c.vy = 0;
      } else if (locked) {
        c.vx *= Math.pow(0.02, dt);
      } else {
        const dir = (R ? 1 : 0) - (L ? 1 : 0);
        if (dir) c.face = dir;
        c.vx = c.duck ? 0 : dir * C.speed;
      }
      // jump, or drop down through a cloud with Down + Space
      if (c.buffer > 0 && !locked && c.dash <= 0) {
        if (c.on && down && c.on !== plane) {
          c.ignore = c.on; c.drop = 0.25; c.on = null; c.buffer = 0; c.coyote = 0;
        } else if (c.on || c.coyote > 0) {
          c.vy = -C.jump; c.on = null; c.buffer = 0; c.coyote = 0; sfx('jump');
        }
      }
      if (c.dash <= 0) {
        c.vy = Math.min(c.vy + C.gravity * dt, C.maxFall);
        if (!held.has('jump') && c.vy < -350) c.vy += C.gravity * 1.4 * dt;   // short hop
      }
      c.x = clamp(c.x + c.vx * dt, 28, W - 28);
      const prev = c.y;
      if (!c.on) c.y += c.vy * dt;
      // still on it?
      if (c.on && (!c.on.solid || Math.abs(c.x - c.on.x) > c.on.hw + 6)) { c.on = null; }
      if (!c.on && c.vy >= 0) {
        for (const p of allPlats()) {
          if (!p.solid || (c.drop > 0 && p === c.ignore)) continue;
          if (prev <= p.y + 4 && c.y >= p.y && Math.abs(c.x - p.x) <= p.hw) {
            c.y = p.y; c.vy = 0; c.on = p; c.airDash = true;
            break;
          }
        }
      }
      // aim: hold the mouse button to shoot at the pointer; with the keys, ↑ / ↓ plus a direction is diagonal
      if (mouse.down && canAct) {
        c.aimA = Math.atan2(mouse.y - (c.y - 70), mouse.x - c.x);
        // he only turns to the pointer when standing still: walking, he faces the way he walks
        if (c.dash <= 0 && !locked && !L && !R) c.face = Math.cos(c.aimA) < 0 ? -1 : 1;
      } else {
        const dx = (R ? 1 : 0) - (L ? 1 : 0);
        const dy = up ? -1 : (down && !c.on) ? 1 : 0;
        c.aimA = dy && dx ? Math.atan2(dy, dx) : dy ? dy * Math.PI / 2 : (c.face < 0 ? Math.PI : 0);
      }
      c.aim = Math.sin(c.aimA) < -0.35 ? 'u' : Math.sin(c.aimA) > 0.35 ? 'd' : 'f';
      // falling off costs one heart: Coby pops back onto the first cloud
      if (c.y > H + 160 && (mode === 'play' || mode === 'ko')) {
        if (mode === 'play' && !GOD && c.bubble <= 0) {
          c.inv = 0;
          hurtCoby();
          if (c.dead) return;
        }
        const home = plats[0];
        c.x = home.x; c.y = home.y; c.vy = 0; c.vx = 0; c.on = home; c.dash = 0; c.hurt = 0;
        c.inv = Math.max(c.inv, C.invTime);
        addFx('cloudpuff', c.x, c.y + 10, { f0: 0, n: 3, fps: 8, s: 1.3, alpha: 0.9 });
      }
      if (c.bubble > 0) c.bubbleT += dt;

      // shooting: hold Z to keep firing; it charges as you hold, let go when charged for a big heart
      c.shootCd -= dt;
      if (canAct && !locked && c.dash <= 0) {
        if (held.has('shoot') || mouse.down) {
          c.charge += dt;
          if (c.shootCd <= 0) { fire('heart', CFG.shot.dmg, 0.5); c.shootCd = CFG.shot.every; }
        } else {
          if (c.charge >= CFG.shot.charge) fire('heart-big', CFG.shot.chargeDmg, 0.62, true);
          c.charge = 0;
        }
        if (hit.has('special') && c.meter >= CFG.shot.meter) {
          c.meter = 0; c.special = 0.5; c.charge = 0;
          fire('heart-super', CFG.shot.superDmg, 0.75, true, true);
          shake = Math.max(shake, 8);
        }
      } else if (!held.has('shoot') && !mouse.down) c.charge = 0;
    }

    function hurtCoby() {
      const c = coby;
      if (GOD || c.inv > 0 || c.dead || c.bubble > 0 || mode !== 'play') return;
      c.hearts--; sfx('hurt');
      c.hurt = C.hurtTime; c.inv = C.invTime; c.dash = 0;
      hurtFlash = 0.35; lostAt = time;
      addFx('heart-pop', c.x, c.y - 150, { f0: 1, n: 1, life: 0.9, s: 0.9, vy: -60 });
      c.vx = 0; if (!c.on) c.vy = Math.min(c.vy, -300);   // a flinch on the spot, no sliding backwards
      shake = Math.max(shake, 10);
      addFx('heart-pop', c.x, c.y - 60, { f0: 2, n: 1, life: 0.25, s: 0.7 });
      if (form && form.on) form.laugh = 1.1;
      if (c.hearts <= 0) die(false);
    }

    function die(fell) {
      const c = coby;
      if (c.dead) return;
      c.dead = true; c.hearts = 0; c.vy = fell ? 0 : -300; sfx('lose');
      mode = 'dead';
      tasks = [];
      if (!fell) addFx('coby-ghost', c.x, c.y - 80, { vy: -90, life: 2.2, pixel: true, s: 0.7, alpha: 0.9, wob: 1 });
      else addFx('coby-ghost', c.x, H - 90, { vy: -110, life: 2.4, pixel: true, s: 0.7, alpha: 0.9, wob: 1 });
      spawn(function* () { yield 1.6; showDefeat(); });
    }

    /* ================= Coby's hearts ================= */
    function fire(spr, dmg, s, big, pierce) {
      sfx(spr === 'heart' ? 'pew' : spr === 'heart-big' ? 'big' : 'super', spr === 'heart' ? 0.1 : 0);
      const c = coby;
      const a = c.aimA != null ? c.aimA : (c.face < 0 ? Math.PI : 0);
      const vx = Math.cos(a), vy = Math.sin(a);
      // out of his hand: a little in front of him, at chest height (lower when ducking)
      const ox = vx * 48, oy = (c.duck ? -32 : -70) + vy * 55;
      const sp = CFG.shot.speed * (pierce ? 0.62 : big ? 0.85 : 1);
      const left = vx < -0.01;
      shots.push({
        spr, x: c.x + ox, y: c.y + oy, vx: vx * sp, vy: vy * sp, dmg, s,
        r: pierce ? 70 : big ? 34 : 18, pierce, hitSet: new Set(), life: 1.6,
        // the heart stays the right way up: going left it's mirrored, not upside down
        rot: left ? a - Math.PI : a, flip: left,
      });
    }
    function updateShots(dt) {
      for (const s of shots) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
        if (s.x < -100 || s.x > W + 100 || s.y < -100 || s.y > H + 100) s.life = 0;
      }
      shots = shots.filter((s) => s.life > 0);
    }
    function landHit(s, x, y) {
      sfx('hit', 0.07);
      if (!s.pierce) { s.life = 0; addFx('heart-pop', x, y, { f0: 0, n: 1, life: 0.18, s: s.dmg > 1 ? 0.6 : 0.4 }); }
      else addFx('heart-pop', x, y, { f0: 3, n: 1, life: 0.25, s: 0.6 });
    }
    function gainMeter(n) { coby.meter = Math.min(CFG.shot.meter, coby.meter + n); }

    /* ================= enemy bullets, effects, telegraphs ================= */
    // b: { spr, f, x, y, vx, vy, ax, ay, r (circle) or hw/hh (box), s, life, spin, fps, n }
    function bullet(o) {
      const b = { f: 0, vx: 0, vy: 0, ax: 0, ay: 0, s: 1, life: 8, rot: 0, spin: 0, t: 0, r: 20, ...o };
      bullets.push(b);
      return b;
    }
    function updateBullets(dt) {
      for (const b of bullets) {
        b.t += dt;
        if (b.update) b.update(b, dt);
        b.vx += b.ax * dt; b.vy += b.ay * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.rot += b.spin * dt;
        b.life -= dt;
        if (b.x < -320 || b.x > W + 320 || b.y > H + 260 || b.y < -500) b.life = 0;
      }
      bullets = bullets.filter((b) => b.life > 0);
    }
    function addFx(spr, x, y, o) {
      const a = AT[spr];
      const e = { spr, x, y, f0: 0, n: a ? a.n : 1, fps: 10, t: 0, s: 1, vx: 0, vy: 0, ay: 0, rot: 0, spin: 0, alpha: 1, ...o };
      if (e.life == null) e.life = e.n / e.fps;
      fx.push(e);
      return e;
    }
    function updateFx(dt) {
      for (const e of fx) {
        e.t += dt; e.vy += e.ay * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.rot += e.spin * dt;
        if (e.wob) e.x += Math.sin(e.t * 4) * 0.6;
      }
      fx = fx.filter((e) => e.t < e.life);
    }
    function tele(kind, x, y, life, o) {
      if (kind === 'warn' || kind === 'bang') sfx('warn', 0.35);
      const t = { kind, x, y, life, t: 0, ...o };
      teles.push(t);
      return t;
    }
    function updateTeles(dt) {
      for (const t of teles) t.t += dt;
      teles = teles.filter((t) => t.t < t.life);
    }
    function clearDanger(puff) {
      for (const b of bullets) if (puff) addFx('poof', b.x, b.y, { life: 0.3, s: 0.45, alpha: 0.8 });
      bullets = []; teles = []; hands = [];
    }
    function aimAt(x, y, speed, spread) {
      const a = Math.atan2(coby.y - 55 - y, coby.x - x) + (spread || 0);
      return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, a };
    }

    /* ================= the boss: rounds, the face, the form ================= */
    function rage() { return boss ? clamp(1 - boss.hp / boss.max, 0, 1) : 0; }
    function cool() { const c = CFG.bosses[bi].cool; return lerp(c[0], c[1], rage()); }
    function speedUp() { return 0.85 + rage() * 0.15; }

    // each form has three clouds on the right and hops between them in this order
    // three on the right and one up on the left, which it has to jump right over Coby to reach
    const SPOTS = [[1360, 745], [1250, 545], [1425, 385], [330, 335]];
    const HOPS = [0, 1, 3, 2, 1, 3];
    // which way the form faces: left (-1) from the right-hand clouds, right (1) from the left one
    const fdir = () => (form && form.x < W / 2 ? 1 : -1);
    function newForm() {
      return {
        on: true, x: SPOTS[0][0], y: SPOTS[0][1], spot: 0, hopI: 0, state: 'enter', t: 0, pose: null, flash: 0, laugh: 0,
        glitch: 0,
      };
    }
    function formHit(dmg) {
      if (!form || !form.on || form.state !== 'fight') return false;
      boss.hp = Math.max(0, boss.hp - dmg);
      if (time - (form.flashAt || -9) > 0.3) { form.flash = 0.09; form.flashAt = time; }   // one red flash, not a constant glow
      gainMeter(dmg);
      return true;
    }
    const FORM_S = 2.5;   // how big the forms are drawn
    function formBox() {
      return { x: form.x - 93, y: form.y - 245, w: 186, h: 240 };
    }

    // the big face behind the village, during dodge rounds
    function newFace() { return { on: false, rise: 0, target: 0, pose: null, poseT: 0, t: 0 }; }
    const FACE = [
      { x: 1010, y: 880, s: 2.0, mouth: [-120, -150] },
      { x: 1010, y: 880, s: 1.9, mouth: [-60, -190] },
      { x: 1000, y: 880, s: 3.3, mouth: [-40, -170] },
    ];
    function faceMouth() {
      const F = FACE[bi];
      return { x: F.x + F.mouth[0], y: F.y - (1 - face.rise) * 520 + F.mouth[1] };
    }

    function* fight() {
      boss = { hp: CFG.bosses[bi].hp, max: CFG.bosses[bi].hp, i: bi };
      form = null; face = newFace();
      mode = 'intro';
      banner('phase', 2.6, { f: bi });
      yield 2.4;
      for (const n of [0, 1, 2]) { banner('count', 0.62, { f: n }); yield 0.62; }
      banner('fx-ready', 0.9); yield 0.9;
      banner('fx-fight', 0.8);
      mode = 'play';
      // the I-134: once it's down to half, all three anti-kitties keep coming
      if (bi === 2) spawn(function* () {
        const order = ['parky', 'habbi', 'cougar'];
        let n = 0;
        while (boss && boss.i === 2 && boss.hp > 0) {
          yield 7;
          if (mode === 'play' && rage() >= 0.5 && cats.filter((c) => !c.dying).length < 3) addCat(order[n++ % 3]);
        }
      });
      const chunk = boss.max / CFG.rounds;
      for (let round = 0; boss.hp > 0; round++) {
        yield* dodgeRound(round);
        const floor = Math.max(0, Math.ceil(boss.hp / chunk - 1) * chunk - 0.001);
        yield* attackRound(floor);
      }
      yield* knockout();
    }

    function* dodgeRound(round) {
      face.on = true; face.target = 1;
      makeHands();
      const plan = CFG.catPlan[bi][Math.min(round, 2)];
      plan.forEach((kind, i) => spawn(function* () { yield 1.2 + i * 3.2; addCat(kind); }));
      if (Math.random() < 0.7) spawn(function* () { yield rnd(3, 7); dropGift(); });
      yield 1.1;
      const end = time + CFG.bosses[bi].dodge;
      const moves = FACE_MOVES[bi];
      let bag = [];
      while (time < end) {
        if (!bag.length) bag = shuffle(moves);
        yield* bag.pop()();
        yield cool() * 0.9;
      }
      // the cats that are left fly off; the face sinks
      cats.forEach((k) => { if (!k.dying) k.leave = true; });
      face.target = 0;
      yield 1.2;
      face.on = false;
      dropHands();
    }

    function* attackRound(floor) {
      form = newForm();
      addFx('cloudpuff', form.x - 70, form.y, { f0: 0, n: 3, fps: 8, s: 1.6, alpha: 0.9 });
      addFx('cloudpuff', form.x + 70, form.y, { f0: 0, n: 3, fps: 8, s: 1.6, alpha: 0.9 });
      yield 0.9;
      form.state = 'fight';
      const end = time + CFG.roundMax;
      const moves = FORM_MOVES[bi];
      let bag = [];
      const done = () => boss.hp <= floor || time > end;
      while (!done()) {
        if (!bag.length) bag = shuffle(moves);
        const move = bag.pop();
        yield* until(move, done);
        if (done()) break;
        yield* until(hop, done);
        if (done()) break;
        // the I-134 doubles up when it's angry
        if (bi === 2 && rage() > 0.5 && Math.random() < 0.6) { const extra = pick(moves); spawn(function* () { yield* until(extra, done); }); }
        const wait = time + cool();
        yield () => done() || time > wait;
      }
      if (boss.hp <= 0) return;
      form.state = 'leave'; form.t = 0; pose('twist');
      yield 0.8;
      addFx('cloudpuff', form.x, form.y, { f0: 1, n: 2, fps: 6, s: 1.8, alpha: 0.9 });
      form = null;
      yield 0.4;
    }

    function* knockout() {
      mode = 'ko';
      clearDanger(true);
      cats.forEach((k) => { if (!k.dying) killCat(k); });
      form.state = 'dead'; form.t = 0;
      banner('fx-ko', 1.6);
      shake = 16;
      yield 1.4;
      // falls apart...
      form.deadSpr = 'd' + (bi + 1); form.t = 0;
      yield AT[form.deadSpr].n / 8;
      form.deadSpr = 'd' + (bi + 1) + '-end'; form.t = 0;
      yield AT[form.deadSpr].n / 6 + 0.3;
      // ...and gets stamped
      form.deadSpr = 'd' + (bi + 1) + '-ok'; form.t = 0; form.okStep = 0;
      yield 0.45; shake = 12; form.okStep = 1; sfx('stamp');
      yield 0.6; form.okStep = 2;
      yield 1.6;
      form = null;
      if (bi < 2) {
        bi++;
        coby.hearts = Math.min(CFG.hearts, coby.hearts + 1);   // a heart back between forms
        spawn(fight);
      } else {
        startEnding();
      }
    }

    /* ---------- the face's moves (dodge rounds) ---------- */
    const HAND = () => CFG.bosses[bi].hand;
    const handScale = () => (bi === 0 ? 0.78 : 0.7);

    // The face's two hands rest either side of it on the rooftops and rise and sink with it.
    // Each move takes a hand from there, does its thing, and puts it back.
    function faceBase() { return FACE[bi].y + (1 - face.rise) * 520; }
    function makeHands() {
      face.hands = null;
      if (!HAND()) return;
      const F = FACE[bi];
      face.hands = [-1, 1].map((side) => {
        // her hands have the sleeve on the left: the left hand is turned round so its sleeve faces the face
        const h = {
          side, spr: HAND() + '-open', s: handScale(), hw: 95, hh: 60, safe: true, t: 0, busy: false,
          flip: side < 0, rot: 0, restX: F.x + side * 390, restDy: -170,
        };
        h.x = h.restX; h.y = faceBase() + h.restDy;
        hands.push(h);
        return h;
      });
    }
    function dropHands() {
      if (face.hands) hands = hands.filter((h) => !face.hands.includes(h));
      face.hands = null;
    }
    function* glide(h, x, y, secs) {
      const x0 = h.x, y0 = h.y;
      for (let t = 0; t < secs; t += 1 / 60) {
        const e = t / secs, k = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
        h.x = lerp(x0, x, k); h.y = lerp(y0, y, k);
        yield 1 / 60;
      }
      h.x = x; h.y = y;
    }
    function* handHome(h) {
      h.spr = HAND() + '-open'; h.safe = true; h.rot = 0; h.flip = h.side < 0; h.vx = 0; h.vy = 0;
      yield* glide(h, h.restX, faceBase() + h.restDy, 0.6);
      h.busy = false;
    }

    // a fist lifts up over Coby, then slams down onto his cloud
    function* slam() {
      if (!face.hands) return;
      face.pose = 'talk'; face.poseT = 1.6;
      const x = clamp(coby.x, 110, W - 110);
      const h = face.hands.reduce((a, b) => (Math.abs(a.restX - x) < Math.abs(b.restX - x) ? a : b));
      h.busy = true; h.spr = HAND() + '-fist';
      yield* glide(h, x, 120, 0.55);
      tele('col', x, 0, 0.85, { w: 220 });
      yield 0.85;
      let floorY = H - 20;
      for (const p of allPlats()) if (p.solid && Math.abs(p.x - x) < p.hw && p.y >= coby.y - 5 && p.y < floorY) floorY = p.y;
      h.spr = HAND() + '-slam'; h.safe = false; h.vy = 2600;
      yield () => h.y + h.hh >= floorY;
      h.y = floorY - h.hh; h.vy = 0; sfx('slam');
      shake = Math.max(shake, 10);
      addFx('cloudpuff', x - 110, floorY + 10, { f0: 0, n: 1, life: 0.4, s: 1.2 });
      addFx('cloudpuff', x + 110, floorY + 10, { f0: 0, n: 1, life: 0.4, s: 1.2 });
      yield 0.45;
      yield* handHome(h);
    }

    // the right hand comes up to Coby's height and sweeps across the whole sky
    function* sweep() {
      if (!face.hands) return;
      face.pose = 'talk'; face.poseT = 1.4;
      const h = face.hands[1];
      const y = clamp(coby.y - 50, 140, H - 150);
      h.busy = true; h.spr = HAND() + '-grab';
      yield* glide(h, W - 90, y, 0.6);
      tele('lane', 0, y, 0.8, { h: 120 });
      tele('bang', W - 210, y - 90, 0.8);
      yield 0.8;
      h.safe = false; h.flip = true; h.vx = -1150 * speedUp();
      yield () => h.x < -240;
      // and back home from under the rooftops
      h.vx = 0; h.safe = true; h.flip = false;
      h.x = h.restX; h.y = H + 220;
      yield* handHome(h);
    }

    // the hand nearest Coby rises beside the face and points at him: papers fly off the fingertip
    function* point() {
      if (!face.hands) return;
      face.pose = 'talk'; face.poseT = 2;
      const h = face.hands[0];
      h.busy = true; h.spr = HAND() + '-point';
      yield* glide(h, h.restX - 30, 440, 0.5);
      const aim = () => {
        const a = Math.atan2(coby.y - 55 - h.y, coby.x - h.x);
        if (Math.cos(a) < 0) { h.flip = true; h.rot = a - Math.PI; } else { h.flip = false; h.rot = a; }
        return a;
      };
      for (let i = 0; i < 20; i++) { aim(); yield 1 / 60; }
      tele('bang', h.x, h.y - 90, 0.45);
      for (let i = 0; i < 27; i++) { aim(); yield 1 / 60; }
      const n = 3 + (rage() > 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = aim(), tip = 95, sp = 500 * speedUp();
        const x = h.x + Math.cos(a) * tip, y = h.y + Math.sin(a) * tip;
        if (bi === 0) bullet({ spr: 'paper', f: i % 4, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 1.4, r: 20, spin: 4 });
        else bullet({ spr: 'cursor', f: i % 4, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 1.6, r: 18, rot: a + 2.2 });
        for (let k = 0; k < 24; k++) { aim(); yield 1 / 60; }
      }
      yield 0.2;
      yield* handHome(h);
    }

    function* spit() {
      face.pose = 'spit'; face.poseT = 2.3;
      yield 0.5;
      const m = faceMouth();
      const n = 11;
      for (let i = 0; i < n; i++) {
        const ph = i * 0.55;
        const sp = 430 * speedUp();
        if (bi === 0) {
          bullet({
            spr: 'paper', f: i % 4, x: m.x, y: m.y, vx: -sp, s: 1.5, r: 20, spin: 5, y0: m.y, ph,
            update: (b) => { b.y = b.y0 + Math.sin(b.t * 3.2 + ph) * 150 + b.t * 90; b.vy = 0; },
          });
        } else {
          bullet({
            spr: 'glitch', f: i % 2, x: m.x, y: m.y, vx: -sp * 1.1, s: 1.1, r: 22, y0: m.y,
            update: (b) => { b.y = b.y0 + b.t * 160 + (Math.floor(b.t * 6) % 2 ? 26 : -26); b.vy = 0; },
          });
        }
        yield 0.17;
      }
    }

    // the safe has no hands: it throws money about
    function* coinFan() {
      face.pose = 'open'; face.poseT = 1.8;
      yield 0.6;
      const m = faceMouth();
      const gap = Math.floor(rnd(2, 7));
      for (let i = 0; i < 11; i++) {
        if (i === gap || i === gap + 1) continue;
        const a = Math.PI + 0.15 + i * 0.13;
        const sp = 700 * speedUp();
        bullet({ spr: 'coin', x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.9 - 300, ay: 900, s: 0.9, r: 16, spin: 6 });
      }
      yield 0.8;
    }
    function* bagToss() {
      face.pose = 'throw'; face.poseT = 1.3; face.throwF = 0;
      yield 0.5;
      const m = faceMouth();
      for (let i = 0; i < 3; i++) {
        const tx = coby.x + rnd(-120, 120), tt = 1.25;
        const vy = -720;
        const vx = (tx - m.x) / tt;
        const ay = 2 * ((coby.y - 50 - m.y) - vy * tt) / (tt * tt);
        bullet({
          spr: 'bag', x: m.x, y: m.y, vx, vy, ay: Math.max(600, ay), s: 1.1, r: 28, spin: 2,
          update: (b) => {
            if (b.vy > 0 && b.t > 0.4 && !b.burst && b.y >= coby.y - 40) {
              b.burst = true; b.life = 0;
              for (let k = 0; k < 4; k++) bullet({ spr: 'coin', x: b.x, y: b.y, vx: (k - 1.5) * 170, vy: -420, ay: 1300, s: 0.75, r: 13, spin: 8 });
            }
          },
        });
        yield 0.45;
      }
    }
    function* calcThrow() {
      face.pose = 'throw'; face.poseT = 1.4; face.throwF = 1;
      yield 0.55;
      const m = faceMouth();
      for (let i = 0; i < 3; i++) {
        const v = aimAt(m.x, m.y, 560 * speedUp(), (i - 1) * 0.16);
        bullet({ spr: 'calc2', x: m.x, y: m.y, vx: v.vx, vy: v.vy, s: 1, r: 26, spin: 7 });
        yield 0.22;
      }
    }
    function* dollarRain() {
      face.pose = 'laugh'; face.poseT = 1.6;
      yield* rainOf('dollar', 1.2, 22);
    }
    function* rainOf(spr, s, r) {
      const cols = [];
      for (let x = 70; x < 1180; x += 95) cols.push(x);
      const gap = Math.floor(rnd(0, cols.length - 2));
      const order = shuffle(cols.map((x, i) => i).filter((i) => i !== gap && i !== gap + 1));
      for (const i of order) {
        bullet({ spr, f: i % 3, x: cols[i] + rnd(-12, 12), y: -40, vy: 260, ay: 520, s, r });
        yield 0.07;
      }
    }

    const FACE_MOVES = [
      [slam, sweep, point, spit],
      [slam, sweep, point, spit],
      [coinFan, bagToss, calcThrow, dollarRain],
    ];

    /* ---------- the forms' moves (attack rounds) ---------- */
    const mouth = () => (form ? { x: form.x + fdir() * 80, y: form.y - 155 } : { x: 1240, y: 560 });
    const pose = (p) => { if (form) form.pose = p; };

    // Form I-129F
    function* paperFan() {
      pose('windup'); yield 0.55; pose('angry');
      const m = mouth(), n = 3 + (rage() > 0.5 ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const v = aimAt(m.x, m.y, 470 * speedUp(), (i - (n - 1) / 2) * 0.2);
        bullet({ spr: 'paper', f: i % 4, x: m.x, y: m.y, vx: v.vx, vy: v.vy, s: 1.5, r: 20, spin: 3 });
      }
      yield 0.4; pose(null);
    }
    function* paperSpin() {
      pose('windup'); yield 0.5; pose('angry');
      const m = mouth();
      for (const dy of [-110, 60]) {
        const vy = (coby.y - 60 - m.y + dy) / 1.2;
        bullet({ spr: 'paperspin', f: 0, fps: 10, n: 2, x: m.x, y: m.y + dy * 0.3, vx: fdir() * 900, ax: -fdir() * 760, vy, ay: -vy * 0.9, s: 1.7, r: 30, life: 3.4 });
        yield 0.3;
      }
      yield 0.4; pose(null);
    }
    function* clips() {
      for (let i = 0; i < 3 + (rage() > 0.6 ? 1 : 0); i++) {
        const m = mouth();
        const v = aimAt(m.x, m.y, 760 * speedUp());
        bullet({ spr: 'clip', f: i % 3, x: m.x, y: m.y, vx: v.vx, vy: v.vy, s: 1.5, r: 15, rot: v.a });
        yield 0.26;
      }
    }
    function* stampDrop() {
      pose('windup');
      const x = clamp(coby.x, 80, 1180), y = coby.on ? coby.on.y : coby.y;
      tele('target', x, y - 40, 1.05);
      tele('col', x, 0, 1.05, { w: 170 });
      yield 1.0;
      pose('stamp');
      const st = bullet({ spr: 'stamp', f: 0, x, y: -120, vy: 1900, s: 2.0, hw: 70, hh: 45, bottom: true, life: 3 });
      yield () => st.y >= y || st.life <= 0;
      st.y = y; st.vy = 0; st.life = 0.35;
      shake = Math.max(shake, 7);
      addFx('rejected', x, y - 70, { life: 0.9, s: 1.2, vy: -30 });
      const ink = bullet({ spr: 'ink', x, y: y - 12, s: 1.3, hw: 55, hh: 20, life: 1.4, still: true });
      yield 0.4; pose(null);
    }
    function* stacks() {
      pose('laugh');
      const xs = [coby.x, coby.x - 280, coby.x + 280].map((x) => clamp(x, 60, 1180));
      for (const x of xs) tele('target', x, coby.y - 40, 0.9);
      yield 0.9;
      xs.forEach((x, i) => bullet({ spr: 'stack', f: 3, x, y: -80 - i * 90, vy: 300, ay: 1500, s: 1.7, hw: 38, hh: 40, bottom: true }));
      yield 0.6; pose(null);
    }
    // three red stamps in a row, each one landing where Coby is now: keep moving
    function* stampChase() {
      pose('windup'); yield 0.3;
      for (let i = 0; i < 3; i++) {
        const x = clamp(coby.x, 80, 1180), y = coby.on ? coby.on.y : clamp(coby.y, 200, 820);
        tele('target', x, y - 40, 0.75);
        tele('col', x, 0, 0.75, { w: 160 });
        yield 0.75;
        pose('stamp');
        const st = bullet({ spr: 'stamp', f: i % 3, x, y: -120, vy: 2100, s: 1.9, hw: 66, hh: 42, bottom: true, life: 3 });
        yield () => st.y >= y || st.life <= 0;
        st.y = y; st.vy = 0; st.life = 0.3;
        shake = Math.max(shake, 6);
        addFx('rejected', x, y - 70, { life: 0.7, s: 1, vy: -30 });
        bullet({ spr: 'ink', x, y: y - 12, s: 1.2, hw: 50, hh: 18, life: 1.6 });
        pose('windup');
      }
      yield 0.3; pose(null);
    }
    // a flurry of loose forms drifting down from the top, swaying like snow
    function* paperFlurry() {
      pose('laugh');
      const gap = rnd(120, 1050);
      for (let i = 0; i < 12; i++) {
        let x = rnd(40, 1200);
        if (Math.abs(x - gap) < 110) x += 230;
        const ph = rnd(0, 6), x0 = x;
        bullet({ spr: 'paper', f: i % 4, x, y: -30, vy: 150 * speedUp(), s: 1.5, r: 19, x0, life: 9,
          update: (b) => { b.x = b.x0 + Math.sin(b.t * 2.2 + ph) * 70; b.rot = Math.sin(b.t * 2.2 + ph) * 0.6; } });
        yield 0.12;
      }
      yield 0.3; pose(null);
    }

    // Form DS-160: erratic, glitchy, jumps about
    // to the next cloud in the pattern: the DS-160 glitches across, the others jump
    function* hop() {
      if (!form) return;
      form.hopI = (form.hopI + 1) % HOPS.length;
      const to = SPOTS[HOPS[form.hopI]];
      if (bi === 1) {
        pose('glitch'); form.glitch = 0.5; yield 0.4;
        if (!form) return;
        form.x = to[0]; form.y = to[1];
        yield 0.25; pose(null);
        return;
      }
      pose('windup'); yield 0.2;
      if (!form) return;
      const x0 = form.x, y0 = form.y, far = Math.abs(to[0] - x0), secs = 0.5 + far / 1800;
      addFx('cloudpuff', x0, y0, { f0: 0, n: 1, life: 0.35, s: 1.2 });
      for (let t = 0; t < secs && form; t += 1 / 60) {
        const k = t / secs;
        form.x = lerp(x0, to[0], k); form.y = lerp(y0, to[1], k) - Math.sin(Math.PI * k) * (170 + far * 0.2);
        yield 1 / 60;
      }
      if (!form) return;
      form.x = to[0]; form.y = to[1];
      addFx('cloudpuff', form.x, form.y, { f0: 0, n: 1, life: 0.35, s: 1.2 });
      shake = Math.max(shake, 3);
      pose(null);
    }
    function* fields() {
      const lanes = [330, 520, 720];
      const safe = Math.floor(rnd(0, 3));
      const ys = lanes.filter((y, i) => i !== safe);
      ys.forEach((y) => tele('lane', 0, y, 0.85, { h: 60 }));
      yield 0.85;
      ys.forEach((y, i) => {
        for (let k = 0; k < 3; k++) bullet({ spr: 'field', f: k, x: W + 80 + k * 230 + i * 70, y, vx: -820 * speedUp(), s: 2.6, hw: 70, hh: 18 });
      });
      yield 0.5;
    }
    function* cursors() {
      const m = mouth();
      for (let i = 0; i < 4; i++) {
        const v = aimAt(m.x, m.y, 470 * speedUp(), (i - 1.5) * 0.5);
        bullet({
          spr: 'cursor', f: i % 4, x: m.x, y: m.y - 40, vx: v.vx, vy: v.vy, s: 1.7, r: 17, home: 1.1,
          update: (b, dt) => {
            b.rot = Math.atan2(b.vy, b.vx) + 2.2;
            if (b.t < b.home) {
              const want = Math.atan2(coby.y - 55 - b.y, coby.x - b.x), cur = Math.atan2(b.vy, b.vx);
              let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
              const a = cur + clamp(d, -2.4 * dt, 2.4 * dt), sp = Math.hypot(b.vx, b.vy);
              b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
            }
          },
        });
        yield 0.15;
      }
      yield 0.4;
    }
    function* spinner() {
      const x = clamp(coby.x + rnd(-60, 60), 120, 1150), y = clamp(coby.y - 70, 150, 760);
      tele('target', x, y, 1.0);
      yield 1.0;
      const s = bullet({ spr: 'spinner', f: 0, fps: 10, n: 4, x, y, s: 1.6, r: 0, life: 0.6 });
      s.harmless = true;
      yield 0.5;
      const n = 8, off = rnd(0, 1);
      for (let i = 0; i < n; i++) {
        const a = (i + off) / n * Math.PI * 2;
        bullet({ spr: 'spinner', f: 3, x, y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, s: 0.9, r: 14, spin: 6 });
      }
    }
    function* errors() {
      pose('angry');
      const spots = [[coby.x, coby.y - 60]];
      for (let i = 0; i < 2; i++) spots.push([rnd(120, 1150), rnd(200, 760)]);
      const pops = spots.map(([x, y]) => bullet({ spr: 'error', x: clamp(x, 100, 1180), y: clamp(y, 120, 800), s: 2.3, hw: 100, hh: 45, life: 1.6, harmless: true, blink: true }));
      yield 0.95;
      pops.forEach((p) => { p.harmless = false; p.blink = false; p.hot = true; });
      shake = Math.max(shake, 4);
      yield 0.55;
      pops.forEach((p) => { p.life = 0; addFx('poof', p.x, p.y, { life: 0.3, s: 0.8 }); });
      pose(null);
    }
    function* keys() {
      pose('windup'); yield 0.45; pose('type');
      for (let i = 0; i < 5; i++) {
        const m = mouth();
        bullet({ spr: 'keyboard', f: i % 3, x: m.x, y: clamp(coby.y - 55 + rnd(-20, 20), 100, 820), vx: fdir() * 700 * speedUp(), s: 1.5, hw: 40, hh: 18 });
        yield 0.3;
      }
      pose(null);
    }

    // Form I-134: the hardest, more of everything as it gets angrier
    function* dollars() {
      pose('laugh');
      yield* rainOf('dollar', 1.2, 22);
      pose(null);
    }
    function* statements() {
      pose('windup'); yield 0.45; pose('angry');
      const m = mouth();
      for (let i = 0; i < 4; i++) {
        const y0 = clamp(coby.y - 60, 180, 780);
        bullet({ spr: 'bank', f: i % 4, x: m.x, y: y0, vx: fdir() * 440 * speedUp(), s: 1.4, r: 22, y0, update: (b) => { b.y = b.y0 + Math.sin(b.t * 4 + i) * 85; } });
        yield 0.35;
      }
      pose(null);
    }
    // calculators that bounce along the clouds towards Coby
    function* calcs() {
      pose('windup'); yield 0.35; pose('angry');
      for (let i = 0; i < 3; i++) {
        const m = mouth();
        bullet({
          spr: 'calc', f: i % 3, x: m.x, y: m.y, vx: fdir() * (320 * speedUp() + i * 40), vy: -500, ay: 1500, s: 1.6, r: 22, spin: -5, bounces: 0,
          update: (b, dt) => {
            if (b.vy <= 0 || b.bounces > 4) return;
            for (const p of allPlats()) {
              if (p.solid && Math.abs(b.x - p.x) < p.hw && b.y >= p.y - 18 && b.y - b.vy * dt < p.y - 10) { b.y = p.y - 18; b.vy = -620; b.bounces++; return; }
            }
          },
        });
        yield 0.35;
      }
      pose(null);
    }
    // the money bag bursts: coins shoot up and rain down in arcs
    function* coinFountain() {
      pose('laugh'); yield 0.4;
      const m = mouth();
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 - rnd(0.25, 1.15);
        const sp = rnd(700, 1050);
        bullet({ spr: 'coin', x: m.x + 40, y: m.y + 60, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ay: 1250, s: 0.9, r: 15, spin: 8 });
        yield 0.05;
      }
      yield 0.4; pose(null);
    }
    function* tornado() {
      pose('tornado'); yield 0.8;
      const y = coby.on ? coby.on.y : clamp(coby.y, 300, 800);
      const tx = form ? form.x + fdir() * 150 : 1180;
      tele('warn', tx, y - 90, 0.6);
      yield 0.6;
      bullet({ spr: 'tornado', f: 0, fps: 10, n: 4, x: tx, y: y + 8, vx: (coby.x < tx ? -1 : 1) * 330 * speedUp(), s: 2.4, hw: 55, hh: 62, bottom: true, life: 6 });
      yield 0.5; pose(null);
    }
    function* bigStamp() {
      pose('final');
      const x = clamp(coby.x, 120, 1150), y = coby.on ? coby.on.y : coby.y;
      tele('target', x, y - 40, 1.1);
      tele('col', x, 0, 1.1, { w: 240 });
      yield 1.1;
      const st = bullet({ spr: 'bigstamp', f: 1, x, y: -160, vy: 2000, s: 1.9, hw: 115, hh: 55, bottom: true, life: 3 });
      yield () => st.y >= y || st.life <= 0;
      st.y = y; st.vy = 0; st.life = 0.4;
      shake = Math.max(shake, 12);
      addFx('rejected', x, y - 80, { life: 1, s: 1.5, vy: -30 });
      yield 0.4; pose(null);
    }
    function* moneyStream() {
      for (let i = 0; i < 5; i++) {
        const m = mouth();
        const v = aimAt(m.x, m.y, 600 * speedUp());
        bullet({ spr: 'money', f: i % 4, x: m.x, y: m.y, vx: v.vx, vy: v.vy, s: 1.4, r: 18, rot: v.a });
        yield 0.2;
      }
    }

    const FORM_MOVES = [
      // I-129F: paper and red stamps
      [paperFan, paperSpin, clips, stampChase, stacks, paperFlurry],
      // DS-160: a glitchy computer: walls of form fields, cursors, pop-ups, loading spinners, keyboards
      [fields, cursors, spinner, errors, keys],
      // I-134: money, money, money
      [dollars, statements, calcs, tornado, bigStamp, moneyStream, coinFountain],
    ];

    /* ================= presents (the bubble shield) ================= */
    function dropGift() {
      gifts.push({ x: rnd(120, 1100), y: -60, f: Math.floor(rnd(0, 3)), t: 0 });
    }
    function updateGifts(dt) {
      for (const g of gifts) {
        g.t += dt; g.y += 85 * dt; g.x += Math.sin(g.t * 1.6) * 40 * dt;
        const b = cobyBox();
        if (g.x > b.x - 30 && g.x < b.x + b.w + 30 && g.y > b.y - 30 && g.y - 50 < b.y + b.h) {
          g.got = true;
          if (g.heart) {
            coby.hearts = Math.min(CFG.hearts, coby.hearts + 1); sfx('heart');
            addFx('heart-pop', g.x, g.y - 25, { f0: 0, n: 1, life: 0.35, s: 0.7 });
          } else {
            coby.bubble = CFG.bubble; coby.bubbleT = 0; sfx('bubble');
            addFx('heart-pop', g.x, g.y - 25, { f0: 3, n: 1, life: 0.3, s: 0.5 });
          }
        }
      }
      gifts = gifts.filter((g) => !g.got && g.y < H + 80);
    }

    /* ================= the anti-cats ================= */
    function addCat(kind) {
      if (mode !== 'play') return;
      const fromLeft = coby.x > W / 2;
      const k = {
        kind, hp: CFG.cats[kind].hp, x: fromLeft ? -140 : W + 140, y: 200, face: fromLeft ? 1 : -1,
        anim: kind + '-fly', t: 0, flash: 0, hidden: false, dying: false, leave: false, vx: 0, vy: 0,
      };
      cats.push(k);
      if (!seenCat[kind]) { seenCat[kind] = true; banner('cat', 4.2, { kind }); }
      k.task = spawn(CAT_AI[kind], k);
    }
    function killCat(k) {
      sfx('meow');
      k.dying = true; k.task && (k.task.dead = true);
      k.hidden = false;
      k.t = 0; k.vx = k.face * -60; k.vy = -260;
      addFx('prop', k.x, k.y - 40, { vy: -260, vx: rnd(-80, 80), spin: 14, life: 1.4, s: 0.6 });
      const angel = { parky: 'parky-angel', cougar: 'cougar-angel' }[k.kind];
      if (angel) addFx(angel, k.x, k.y - 20, { vy: -70, life: 2.2, s: k.kind === 'cougar' ? 0.6 : 0.65, alpha: 0.85, wob: 1, delay: 0.3 });
    }
    function catHit(k, dmg) {
      if (k.dying || k.hidden) return false;
      k.hp -= dmg;
      if (time - (k.flashAt || -9) > 0.3) { k.flash = 0.09; k.flashAt = time; }
      gainMeter(dmg);
      if (k.hp <= 0) killCat(k);
      return true;
    }
    const catScale = { parky: 0.75, habbi: 1.15, cougar: 0.55 };
    function catBox(k) {
      const r = { parky: [70, 50], habbi: [80, 36], cougar: [40, 28] }[k.kind];
      return { x: k.x - r[0], y: k.y - r[1], w: r[0] * 2, h: r[1] * 2 };
    }
    function* flyTo(k, x, y, speed) {
      for (;;) {
        const dx = x - k.x, dy = y - k.y, d = Math.hypot(dx, dy);
        if (d < 8 || k.leave) return;
        const st = Math.min(d, speed / 60);
        k.x += dx / d * st; k.y += dy / d * st;
        if (Math.abs(dx) > 4) k.face = dx > 0 ? 1 : -1;
        yield 1 / 60;
      }
    }
    function* catLeave(k) {
      k.anim = k.kind + '-fly';
      const x = k.x < W / 2 ? -220 : W + 220;
      k.leave = false;
      yield* flyTo(k, x, k.y - 120, 500);
      cats.splice(cats.indexOf(k), 1);
    }
    function* sitAnim(k, anim, secs) { k.anim = anim; k.t = 0; yield secs; }

    const CAT_AI = {
      // slow and heavy: bombs from above, and heavy dives
      *parky(k) {
        k.anim = 'parky-fly';
        yield* flyTo(k, clamp(coby.x, 150, 1150), 180, 300);
        while (!k.leave) {
          k.anim = 'parky-move';
          const tx = clamp(coby.x + rnd(-40, 40), 120, 1150);
          yield* flyTo(k, tx, rnd(150, 230), 160);
          if (k.leave) break;
          if (Math.random() < 0.62) {
            k.anim = 'parky-bomb'; k.t = 0;
            const below = coby.on ? coby.on.y : coby.y;
            tele('target', k.x, below - 30, 0.55);
            yield 0.5;
            bullet({
              spr: 'bomb', x: k.x, y: k.y + 60, vy: 120, ay: 1400, s: 1.1, r: 22, spin: 2, bomb: true,
              update: (b) => {
                if (b.vy <= 0) return;
                for (const p of allPlats()) {
                  if (p.solid && Math.abs(b.x - p.x) < p.hw + 10 && b.y >= p.y - 10 && b.y - b.vy / 60 < p.y + 10) { explode(b, p); return; }
                }
              },
            });
            yield 0.5;
          } else {
            yield* sitAnim(k, 'parky-mad', 0.75);   // the "!" before a dive
            const tx = coby.x, ty = coby.y - 50;
            k.anim = 'parky-dive'; k.face = tx > k.x ? 1 : -1;
            const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy) || 1;
            for (let i = 0; i < 40 && !k.leave; i++) { k.x += dx / d * 15; k.y += dy / d * 15; yield 1 / 60; }
            k.anim = 'parky-rise';
            yield* flyTo(k, k.x, 190, 240);
          }
          k.anim = 'parky-idle';
          yield 0.6;
        }
        yield* catLeave(k);
      },
      // very fast: dashes across the screen at Coby's height, skids, turns, dashes back
      *habbi(k) {
        k.anim = 'habbi-fly';
        const side = k.x < W / 2 ? 110 : W - 110;
        yield* flyTo(k, side, clamp(coby.y - 60, 140, 800), 700);
        while (!k.leave) {
          for (let n = 0; n < 3 && !k.leave; n++) {
            k.anim = 'habbi-fly';
            yield* flyTo(k, k.x, clamp(coby.y - 55, 140, 800), 650);
            k.face = k.x < W / 2 ? 1 : -1;
            yield* sitAnim(k, 'habbi-windup', 0.7);
            k.anim = 'habbi-dash'; k.stretch = 1;
            const to = k.face > 0 ? W - 110 : 110;
            while (Math.abs(to - k.x) > 20 && !k.leave) { k.x += k.face * 1250 / 60 * speedUp(); yield 1 / 60; }
            k.stretch = 0;
            yield* sitAnim(k, 'habbi-skid', 0.45);
            k.face = -k.face;
            yield 0.25;
          }
          if (k.leave) break;
          // a sudden dive
          yield* sitAnim(k, 'habbi-mad', 0.5);
          k.anim = 'habbi-dive';
          const tx = coby.x, ty = coby.y - 40;
          const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy) || 1;
          k.face = dx > 0 ? 1 : -1;
          for (let i = 0; i < 45 && !k.leave; i++) { k.x += dx / d * 18; k.y += dy / d * 18; yield 1 / 60; }
          k.anim = 'habbi-fly';
          yield* flyTo(k, k.x < W / 2 ? 110 : W - 110, 260, 600);
          yield* sitAnim(k, 'habbi-grin', 0.6);
        }
        yield* catLeave(k);
      },
      // looks sweet, then vanishes and pounces from somewhere else; small sneaky paws
      *cougar(k) {
        k.anim = 'cougar-fly';
        yield* flyTo(k, clamp(coby.x + (k.x < W / 2 ? -320 : 320), 80, 1180), clamp(coby.y - 60, 150, 800), 420);
        while (!k.leave) {
          yield* sitAnim(k, 'cougar-sweet', 1.0);
          // sneak a little closer
          k.anim = 'cougar-fly';
          const side = coby.x > k.x ? -1 : 1;
          yield* flyTo(k, clamp(coby.x + side * 270, 60, 1200), clamp(coby.y - 55, 140, 800), 110);
          if (k.leave) break;
          k.face = coby.x > k.x ? 1 : -1;
          for (let i = 0; i < 2; i++) {
            const v = aimAt(k.x, k.y, 360);
            bullet({ spr: 'paw', x: k.x + k.face * 30, y: k.y, vx: v.vx, vy: v.vy, s: 0.5, r: 12, flip: v.vx < 0 });
            yield 0.35;
          }
          // vanish...
          yield* sitAnim(k, 'cougar-fade', 0.4);
          k.hidden = true;
          yield 0.8;
          // ...and turn up right next to Coby
          const s2 = Math.random() < 0.5 ? -1 : 1;
          k.x = clamp(coby.x + s2 * 250, 50, W - 50); k.y = clamp(coby.y - 50, 120, 820);
          k.face = coby.x > k.x ? 1 : -1;
          k.hidden = false;
          yield* sitAnim(k, 'cougar-show', 0.3);
          yield* sitAnim(k, 'cougar-alert', 0.5);
          k.anim = 'cougar-pounce';
          const dx = coby.x - k.x, dy = coby.y - 50 - k.y, d = Math.hypot(dx, dy) || 1;
          for (let i = 0; i < 26; i++) { k.x += dx / d * 16; k.y += dy / d * 16; yield 1 / 60; }
          yield* sitAnim(k, 'cougar-grin', 0.5);
        }
        yield* catLeave(k);
      },
    };
    function explode(b, p) {
      b.life = 0; sfx('boom', 0.15);
      addFx('boom', b.x, b.y - 30, { fps: 14, s: 1.5 });
      shake = Math.max(shake, 8);
      if (p === plane) plane.flash = 0.3;
      bullet({ x: b.x, y: b.y - 40, r: 95, life: 0.3, harmless: false, invisible: true });
    }
    function updateCats(dt) {
      for (const k of cats) {
        k.t += dt; k.flash = Math.max(0, k.flash - dt);
        if (k.dying) {
          k.vy += 1400 * dt; k.x += k.vx * dt; k.y += k.vy * dt;
          if (k.y > H + 200) k.gone = true;
          continue;
        }
        if (k.leave && k.task && !k.left) { k.left = true; k.task.dead = true; k.task = spawn(catLeave, k); }
      }
      cats = cats.filter((k) => !k.gone);
    }

    /* ================= collisions ================= */
    const boxHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    function circleBox(cx, cy, r, b) {
      const nx = clamp(cx, b.x, b.x + b.w), ny = clamp(cy, b.y, b.y + b.h);
      return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
    }
    function bulletBox(b) {
      if (b.hw) return { x: b.x - b.hw, y: b.bottom ? b.y - b.hh * 2 : b.y - b.hh, w: b.hw * 2, h: b.hh * 2 };
      return null;
    }
    function collide() {
      // Coby's hearts → the form, the cats
      for (const s of shots) {
        if (s.life <= 0) continue;
        if (form && form.on && form.state === 'fight' && !s.hitSet.has(form) && circleBox(s.x, s.y, s.r, formBox())) {
          if (formHit(s.dmg)) { s.hitSet.add(form); landHit(s, s.x, s.y); }
        }
        for (const k of cats) {
          if (s.life <= 0 || s.hitSet.has(k) || k.dying || k.hidden) continue;
          if (circleBox(s.x, s.y, s.r, catBox(k))) { if (catHit(k, s.dmg)) { s.hitSet.add(k); landHit(s, s.x, s.y); } }
        }
      }
      if (mode !== 'play' || coby.dead) return;
      const cb = cobyBox();
      for (const b of bullets) {
        if (b.harmless || b.life <= 0) continue;
        const bb = bulletBox(b);
        if (bb ? boxHit(cb, bb) : circleBox(b.x, b.y, b.r * 0.85, cb)) {
          hurtCoby();
          if (!b.hw && !b.bomb && !b.invisible) b.life = 0;
          if (b.bomb) explode(b, null);
        }
      }
      for (const h of hands) {
        if (h.safe) continue;
        const hb = { x: h.x - h.hw, y: h.y + (h.by || 0) - h.hh, w: h.hw * 2, h: h.hh * 2 };
        if (boxHit(cb, hb)) hurtCoby();
      }
      for (const k of cats) {
        if (k.dying || k.hidden) continue;
        const kb = catBox(k);
        if (boxHit(cb, { x: kb.x + 10, y: kb.y + 8, w: kb.w - 20, h: kb.h - 16 })) hurtCoby();
      }
      if (form && form.on && form.state === 'fight') {
        const fb = formBox();
        if (boxHit(cb, { x: fb.x + 20, y: fb.y + 30, w: fb.w - 40, h: fb.h - 30 })) hurtCoby();
      }
    }

    /* ================= drawing ================= */
    let k = 1;   // canvas pixels per world pixel
    function size() {
      const w = stage.clientWidth;
      if (!w) return;
      const h = stage.clientHeight || w * 9 / 16;
      cv.width = Math.round(w * devicePixelRatio);
      cv.height = Math.round(h * devicePixelRatio);
      k = Math.min(cv.width / W, cv.height / H);
    }

    // draw one frame of a strip: x, y is the bottom middle (strips cut with a 'b' anchor) or the middle
    function spr(n, f, x, y, o) {
      o = o || {};
      const a = AT[n];
      if (!a || !ready(n)) return;
      const fr = ((Math.floor(f) % a.n) + a.n) % a.n;
      const s = o.s || 1, w = a.w * s, h = a.h * s;
      ctx.save();
      ctx.translate(x, y);
      if (o.rot) ctx.rotate(o.rot);
      if (o.flip) ctx.scale(-1, 1);
      if (o.sx) ctx.scale(o.sx, 1);
      if (o.alpha != null) ctx.globalAlpha *= clamp(o.alpha, 0, 1);
      ctx.imageSmoothingEnabled = !o.pixel;
      const src = o.red ? redOf(n) : img[n];
      ctx.drawImage(src, fr * a.w, 0, a.w, a.h, -w / 2, a.a === 'b' ? -h : -h / 2, w, h);
      ctx.restore();
    }

    function drawSky() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#11153a');
      g.addColorStop(0.55, '#262c5c');
      g.addColorStop(1, '#3a3f72');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      for (const s of stars) spr('star', s.f, s.x, s.y, { s: s.s, alpha: 0.45 + 0.55 * Math.abs(Math.sin(time * 0.9 + s.p)) });
      spr('moon', 0, 420, 125 + Math.sin(time * 0.6) * 4, { s: 0.95 });
      if (shooting) {
        spr('shooting', shooting.f, shooting.x, shooting.y, { s: 0.55, alpha: shooting.a, flip: true });
      }
      const px = (coby ? coby.x - W / 2 : 0);
      spr('mountain', 0, 260 - px * 0.015, 790, { s: 1.9, alpha: 0.85 });
      spr('mountain', 1, 640 - px * 0.015, 790, { s: 1.9, alpha: 0.8 });
      spr('mountain', 0, 1330 - px * 0.015, 790, { s: 1.6, alpha: 0.8, flip: true });
      spr('castle', 0, 1240 - px * 0.025, 800, { s: 1.15, alpha: 0.9 });
      // drifting clouds far away
      for (let i = 0; i < 3; i++) {
        const x = ((time * (12 + i * 5) + i * 610) % (W + 400)) - 200;
        spr('cloud', i, x, 300 + i * 120, { s: 0.9 - i * 0.15, alpha: 0.28 });
      }
    }
    function drawVillage() {
      const px = (coby ? coby.x - W / 2 : 0) * 0.04;
      for (const x of [-20, 845, 1710]) spr('village', 0, x - px, H + 4, { s: 1.26 });
      spr('tree', 0, 70 - px * 1.5, H + 6, { s: 0.75 });
      spr('lamp', Math.floor(time * 2) % 2, 560 - px * 1.5, H + 6, { s: 0.7 });
      spr('tree', 2, 1000 - px * 1.5, H + 6, { s: 0.8 });
      spr('lamp', Math.floor(time * 2 + 1) % 2, 1480 - px * 1.5, H + 6, { s: 0.7 });
    }
    function drawSnow(dt) {
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      for (const f of snow) {
        f.y += f.v * dt; f.x += Math.sin(time + f.p) * 12 * dt;
        if (f.y > H + 5) { f.y = -5; f.x = rnd(0, W); }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    function drawFace() {
      if (!face || (!face.on && face.rise <= 0)) return;
      const F = FACE[bi], name = CFG.bosses[bi].face;
      const y = F.y + (1 - face.rise) * 520;
      let n = name, f = Math.floor(time * 0.7) % (AT[name].n);
      if (face.poseT > 0) {
        if (face.pose === 'talk') { n = name === 'face3' ? 'face3-laugh' : name === 'face2' ? 'face2-laugh' : 'face1-talk'; f = Math.floor(time * 6); }
        if (face.pose === 'spit') { n = name === 'face1' ? 'face1-spit' : 'face2-spit'; f = 0; }
        if (face.pose === 'laugh') { n = name === 'face3' ? 'face3-laugh' : name + '-laugh'; f = Math.floor(time * 6); }
        if (face.pose === 'open') { n = 'face3-open'; f = Math.min(1, Math.floor(face.t * 4)); }
        if (face.pose === 'throw') { n = 'face3-throw'; f = face.throwF || 0; }
        if (!AT[n]) n = name;
      } else if (name === 'face2' && Math.floor(time * 3) % 11 === 0) n = 'face2-glitch';
      spr(n, f, F.x, y, { s: F.s, flip: true });
    }

    function drawPlats() {
      for (const p of plats) {
        if (p.alpha <= 0) continue;
        const c = cloudArt(p);
        longCloud(c.name, c.f, p.x, c.bottom, c.width, CLOUD_S, p.alpha);
      }
      const P = plane;
      if (P.state !== 'off' && P.state !== 'warn') {
        spr('plane', Math.floor(time * 18), P.x, P.y + 7, { s: 0.92, flip: P.dir < 0, red: P.flash > 0 });
      }
    }

    function drawForm() {
      if (!form) return;
      // its three clouds
      for (const [sx, sy] of SPOTS) spr('cloud', 1, sx, sy + 95, { s: 1.8 });
      const n = 'f' + (bi + 1);
      if (form.state === 'dead') {
        if (form.deadSpr) {
          const a = AT[form.deadSpr];
          let f = Math.min(a.n - 1, Math.floor(form.t * (form.deadSpr.endsWith('-ok') ? 0 : form.deadSpr.endsWith('-end') ? 6 : 8)));
          if (form.deadSpr.endsWith('-ok')) f = form.okStep;
          spr(form.deadSpr, f, form.x, form.y + 8, { s: 1.5 });
        } else {
          spr(n + '-hurt', 0, form.x + Math.sin(time * 60) * 5, form.y, { s: FORM_S });
        }
        return;
      }
      let pose = form.pose;
      if (form.state === 'enter') pose = 'enter';
      if (form.state === 'leave') pose = 'twist';
      if (!pose && form.laugh > 0) pose = bi === 1 ? 'angry' : 'laugh';
      if (!pose) pose = rage() > 0.5 ? 'angry' : 'idle';
      if (bi === 1 && form.glitch > 0) pose = 'glitch';
      let name = n + '-' + pose;
      if (!AT[name]) name = n + '-idle';
      const bob = form.state === 'fight' ? Math.sin(time * 2.2) * 6 : 0;
      const jitter = bi === 1 && form.glitch > 0 ? rnd(-6, 6) : 0;
      // her forms face right: on the right-hand clouds they're mirrored to face Coby, on the left one they're as drawn
      spr(name, 0, form.x + jitter, form.y + bob, { s: FORM_S, red: form.flash > 0, flip: fdir() < 0 });
    }

    function drawCoby() {
      const c = coby;
      if (!c) return;
      if (c.dead) { spr('coby-dead', 0, c.x, c.y + 4, { s: C.scale, pixel: true, flip: c.face < 0 }); return; }
      if (c.inv > 0 && c.hurt <= 0 && Math.floor(c.inv * 14) % 2) return;
      let n = 'coby-idle', f = 0;
      const shooting = (held.has('shoot') || mouse.down) && mode === 'play';
      if (c.hurt > 0) { n = 'coby-hurt'; f = c.hurt > C.hurtTime / 2 ? 0 : 1; }
      else if (c.special > 0) n = 'coby-special';
      else if (c.dash > 0) { n = 'coby-dash'; f = c.dash > C.dashTime / 2 ? 0 : 1; }
      else if (!c.on) {
        if (shooting && c.aim === 'u') n = 'coby-up';
        else if (shooting && c.aim === 'd') n = 'coby-down';
        else if (shooting) n = 'coby-shoot';
        else { n = 'coby-jump'; f = c.vy < -250 ? 0 : c.vy < 250 ? 1 : 2; }
      } else if (c.duck) n = shooting ? 'coby-crawl' : 'coby-duck';
      else if (Math.abs(c.vx) > 10) { n = 'coby-run'; f = Math.floor(c.t * 11); }
      else if (shooting && c.aim === 'u') n = 'coby-up';
      else if (shooting) n = 'coby-shoot';
      else { const b = c.t % 3.2; f = b > 3.05 ? 2 : (Math.floor(c.t * 1.4) % 2); }
      if (mode === 'title' || mode === 'intro' || mode === 'story') { n = 'coby-idle'; f = (c.t % 3.2) > 3.05 ? 2 : 0; }
      spr(n, f, c.x, c.y + 3, { s: C.scale, pixel: true, flip: c.face < 0 });
      // charging glow
      if (c.charge > 0.2 && (held.has('shoot') || mouse.down)) {
        const full = c.charge >= CFG.shot.charge;
        spr('heart-s', 0, c.x + c.face * 30, c.y - 140, { s: 0.6 + Math.min(1, c.charge / CFG.shot.charge) * 0.5, pixel: true, alpha: full ? 0.6 + 0.4 * Math.sin(time * 20) : 0.6 });
      }
      if (c.bubble > 0) {
        const left = c.bubble;
        const f2 = left < 1 ? 2 : left < 2 ? 1 : 0;
        spr('bubble', f2, c.x, c.y - 62, { s: 0.75, alpha: 0.38 + (left < 2 ? 0.1 * Math.sin(time * 25) : 0) });
      }
    }

    function drawCats() {
      for (const k of cats) {
        if (k.hidden) continue;
        let n = k.anim, f = Math.floor(k.t * 10);
        if (k.dying) {
          n = k.kind === 'habbi' ? 'habbi-dead' : k.t < 0.3 ? k.kind + '-hurt' : k.kind + '-fall';
          f = Math.floor(k.t * 8);
        }
        if (!AT[n]) n = k.kind + '-fly';
        if (n.endsWith('-idle') && k.kind === 'parky') f = Math.floor(k.t * 3);
        const sx = k.stretch ? 1.35 : 1;
        spr(n, f, k.x, k.y, { s: catScale[k.kind], flip: k.face < 0, red: k.flash > 0, sx });
        if (!k.dying) nameTag(CFG.cats[k.kind].name, k.x, k.y - (k.kind === 'parky' ? 95 : 70));
      }
    }
    function nameTag(text, x, y) {
      ctx.save();
      ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#2a1a14';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = '#ff6b5b';
      ctx.fillText(text, x, y);
      ctx.restore();
    }

    function drawShots() {
      for (const s of shots) spr(s.spr, 0, s.x, s.y, { s: s.s, rot: s.rot, flip: s.flip, pixel: true });
    }
    function drawBullets() {
      for (const b of bullets) {
        if (b.invisible || !b.spr) continue;
        if (b.blink && Math.floor(b.t * 12) % 2) continue;
        const f = b.fps ? b.f + Math.floor(b.t * b.fps) : b.f;
        spr(b.spr, f, b.x, b.y, { s: b.s, rot: b.rot, flip: b.flip, alpha: b.harmless && b.spr === 'error' ? 0.55 : 1, red: !!b.hot && Math.floor(b.t * 20) % 2 === 0 });
      }
    }
    function drawHands() {
      for (const h of hands) spr(h.spr, 0, h.x, h.y + (h.by || 0) + (AT[h.spr].a === 'b' ? h.hh : 0), { s: h.s, flip: h.flip, rot: h.rot });
    }
    function drawFx() {
      for (const e of fx) {
        if (e.delay && e.t < e.delay) continue;
        const fade = e.life > 0.4 ? clamp((e.life - e.t) / 0.3, 0, 1) : 1;
        spr(e.spr, e.f0 + Math.min(e.n - 1, Math.floor(e.t * e.fps)), e.x, e.y, { s: e.s, rot: e.rot, alpha: e.alpha * fade, pixel: e.pixel });
      }
    }
    function drawTeles() {
      for (const t of teles) {
        const p = t.t / t.life, blink = 0.55 + 0.45 * Math.sin(t.t * 22);
        if (t.kind === 'col') {
          ctx.fillStyle = 'rgba(230,60,50,' + (0.10 + 0.12 * p) + ')';
          ctx.fillRect(t.x - t.w / 2, 0, t.w, H);
        } else if (t.kind === 'lane') {
          ctx.fillStyle = 'rgba(230,60,50,' + (0.08 + 0.12 * p) + ')';
          ctx.fillRect(0, t.y - t.h / 2, W, t.h);
        } else if (t.kind === 'warn') spr('warn', Math.floor(t.t * 6), t.x, t.y, { s: 0.75, alpha: blink });
        else if (t.kind === 'bang') spr('bang', Math.floor(t.t * 6), t.x, t.y, { s: 0.7, alpha: blink });
        else if (t.kind === 'target') spr('target', p > 0.6 ? 1 : 0, t.x, t.y, { s: 0.8, alpha: blink });
      }
    }
    function drawGifts() {
      for (const g of gifts) {
        if (g.heart) spr('ui-heart', 0, g.x, g.y - 28, { s: 0.6 + Math.sin(g.t * 6) * 0.05 });
        else spr('gift', g.f, g.x, g.y, { s: 0.85, rot: Math.sin(g.t * 2) * 0.15 });
      }
    }

    /* ================= HUD ================= */
    function banner(kind, life, o) {
      banners.push({ kind, life, t: 0, ...o });
      if (kind === 'count' || kind === 'fx-ready') sfx('count');
      else if (kind === 'fx-fight') sfx('go');
      else if (kind === 'fx-ko') sfx('ko');
    }
    function drawHud(dt) {
      if (mode === 'title' || mode === 'ending' || !coby) return;
      // hearts
      for (let i = 0; i < CFG.hearts; i++) {
        const lost = i === coby.hearts && time - lostAt < 0.8;   // the one just lost shakes and pops
        const wob = lost ? Math.sin(time * 60) * 6 : 0, grow = lost ? 1 + (0.8 - (time - lostAt)) * 0.6 : 1;
        spr('ui-heart', i < coby.hearts ? 0 : 1, 50 + i * 58 + wob, 50, { s: 0.68 * grow });
      }
      // special meter
      const m = coby.meter / CFG.shot.meter;
      const full = m >= 1;
      spr('fx-special', full ? 2 : 0, 100, 100, { s: full ? 0.62 + 0.03 * Math.sin(time * 8) : 0.5 });
      if (!full) {
        ctx.fillStyle = 'rgba(40,20,14,.8)'; roundRect(52, 126, 96, 9, 4); ctx.fill();
        ctx.fillStyle = '#f2c94c'; roundRect(52, 126, 96 * m, 9, 4); ctx.fill();
      }
      // which form, and its health
      if (boss) {
        spr('ui-phase', bi, W / 2, 48, { s: 0.42 });
        const bx = W - 380, by = 30, bw = 330;
        ctx.save();
        ctx.globalAlpha = form && form.state === 'fight' ? 1 : 0.55;
        ctx.fillStyle = '#3a2219'; roundRect(bx, by, bw, 34, 17); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.rect(bx, by - 10, bw * boss.hp / boss.max, 60); ctx.clip();
        spr('fx-bar', 0, bx + bw / 2, by + 17, { s: bw / AT['fx-bar'].w });
        ctx.restore();
        ctx.font = 'bold 17px "Trebuchet MS", sans-serif'; ctx.textAlign = 'right';
        ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a14';
        const label = CFG.bosses[bi].name + (face && face.on ? '  · can’t be hurt now' : '');
        ctx.strokeText(label, W - 50, by + 58); ctx.fillStyle = '#f7ecd6'; ctx.fillText(label, W - 50, by + 58);
        ctx.restore();
      }
      // pop-ups
      for (const b of banners) {
        const p = b.t / b.life, pop = Math.min(1, b.t / 0.15), fade = clamp((b.life - b.t) / 0.25, 0, 1);
        ctx.save(); ctx.globalAlpha = fade;
        if (b.kind === 'phase') spr('ui-phase', b.f, W / 2, H * 0.38, { s: 1.2 * (0.8 + 0.2 * pop) });
        else if (b.kind === 'count') spr('ui-count', b.f, W / 2, H * 0.42, { s: 1.4 * (1.25 - 0.25 * pop) });
        else if (b.kind === 'cat') drawCatIntro(b, p);
        else spr(b.kind, 0, W / 2, H * 0.42, { s: (b.kind === 'fx-ko' ? 2.1 : 1.7) * (1.2 - 0.2 * pop) });
        ctx.restore();
      }
    }
    function drawCatIntro(b, p) {
      const c = CFG.cats[b.kind];
      const slide = Math.min(1, b.t / 0.3);
      const x = lerp(-520, 30, 1 - Math.pow(1 - slide, 3)), y = 160;
      ctx.fillStyle = 'rgba(42,26,20,.9)'; roundRect(x, y, 470, 110, 18); ctx.fill();
      ctx.strokeStyle = '#e8b04a'; ctx.lineWidth = 3; roundRect(x, y, 470, 110, 18); ctx.stroke();
      spr(b.kind === 'parky' ? 'parky-mad' : b.kind === 'habbi' ? 'habbi-grin' : 'cougar-grin', 2, x + 70, y + 58, { s: b.kind === 'habbi' ? 0.75 : b.kind === 'parky' ? 0.52 : 0.62 });
      ctx.textAlign = 'left';
      ctx.font = 'bold 30px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ff6b5b';
      ctx.fillText(c.name, x + 140, y + 46);
      ctx.font = '19px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#f7ecd6';
      ctx.fillText(c.bio, x + 140, y + 80);
    }
    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }

    /* ================= the ending ================= */
    let ending = null;
    function startEnding() {
      mode = 'ending';
      clearDanger(false);
      cats = []; gifts = []; form = null; face = newFace();
      plane.state = 'off'; plane.solid = false; plane.next = 999;
      ending = { t: 0, step: 0, melkaX: W + 120, confetti: [] };
      A.celebrate(5000);
      spawn(function* () {
        // VISA APPROVED!
        ending.step = 1; yield 0.4; shake = 14; ending.stamped = true; sfx('stamp'); sfx('fanfare');
        yield 3.0;
        // Coby walks to the middle cloud, Melka comes in
        ending.step = 2;
        coby.on = null; coby.vx = 0;
        coby.x = 400; coby.y = H - 16; coby.face = 1; coby.dead = false;
        yield 2.0;
        ending.step = 3; ending.say = { who: 'melka', text: 'You defeated all that paperwork just to get to me?' };
        yield () => ending.next; ending.next = false;
        ending.say = { who: 'coby', text: 'Of course, darling.' };
        yield () => ending.next; ending.next = false;
        ending.say = null;
        ending.step = 4; ending.loveT = 0;    // she blows him a kiss: a heart floats over to him
        yield 2.4;
        ending.step = 5; ending.loveT = 0;    // together at last: a burst of hearts
        for (let i = 0; i < 18; i++) {
          addFx('ui-heart', rnd(660, 860), H - rnd(140, 260),
            { f0: 0, n: 1, vy: -rnd(110, 220), vx: rnd(-50, 50), life: rnd(2, 3), s: rnd(0.25, 0.45), wob: 1, delay: i * 0.05 });
        }
        yield 3.0;
        showEndCard();
      });
    }
    function updateEnding(dt) {
      if (!ending) return;
      ending.t += dt;
      if (ending.step >= 2 && ending.step < 4) {
        coby.x = Math.min(coby.x + 170 * dt, 640);
        ending.melkaX = Math.max(ending.melkaX - 300 * dt, 880);
      }
      if (ending.step >= 4) ending.loveT += dt;
      if (ending.step === 5) {
        coby.x = Math.min(coby.x + 120 * dt, 700);
        ending.melkaX = Math.max(ending.melkaX - 120 * dt, 820);
        if (Math.random() < dt * 9) addFx('ui-heart', rnd(680, 840), H - rnd(150, 240), { f0: 0, n: 1, vy: -rnd(100, 170), life: rnd(1.8, 2.6), s: rnd(0.22, 0.4), wob: 1 });
      }
      if (ending.step >= 1) {
        if (ending.confetti.length < 140 && Math.random() < 0.7) {
          ending.confetti.push({ x: rnd(0, W), y: -30, vy: rnd(80, 160), c: pick(['#c8443a', '#e8b04a', '#5f8a5a', '#f4ecd8', '#d97a8a', '#7fb2c9']), rot: rnd(0, 6), spin: rnd(-4, 4) });
        }
        for (const c of ending.confetti) { c.y += c.vy * dt; c.rot += c.spin * dt; if (c.y > H + 40) { c.y = -30; c.x = rnd(0, W); } }
      }
      if (hit.has('jump') || hit.has('enter') || hit.has('shoot')) ending.next = true;
    }
    function drawEnding() {
      if (!ending) return;
      const s = ending.step;
      // a big cloud for the two of them to stand on
      // the fight's clouds sink away below the village...
      const sink = Math.min(1, ending.t / 2.2);
      if (sink < 1) {
        for (const p of plats) {
          const c = cloudArt(p);
          longCloud(c.name, c.f, p.x, c.bottom + sink * sink * 700, c.width, CLOUD_S, (p.alpha || 1) * (1 - sink));
        }
      }
      // ...and the two of them meet on the snowy ground in front of it
      const G = H - 16, E = 1.45;    // where they stand, and how much closer than in the fight
      if (s >= 2) {
        const MS = C.scale * E;
        // her pictures are drawn a little bigger than his, so she's scaled down to just under his height
        const MEL = MS * 0.88;
        const cobyWalks = (s < 4 && coby.x < 640) || (s === 5 && coby.x < 700);
        // in her sheet the cheering pose is drawn smaller than the others (155 px tall, not 187): scaled up to match
        const cheer = !cobyWalks && s >= 4;
        spr(cobyWalks ? 'coby-run' : (cheer ? 'coby-yay' : 'coby-idle'), cobyWalks ? Math.floor(ending.t * 11) : 0, coby.x, G + 3, { s: cheer ? MS * 1.2 : MS, pixel: true });
        // she faces left, towards him
        const walking = (s < 4 && ending.melkaX > 880) || (s === 5 && ending.melkaX > 820);
        if (walking) spr('melka-walk', Math.floor(ending.t * 9), ending.melkaX, G + 3, { s: MEL, pixel: true, flip: true });
        else if (s === 4) spr('melka-love', Math.min(6, Math.floor(ending.loveT * 3.2)), ending.melkaX, G + 3, { s: MEL, pixel: true, flip: true });
        else if (s === 5) spr('melka-love', 6, ending.melkaX, G + 3, { s: MEL, pixel: true, flip: true });
        else spr('melka-idle', Math.floor(ending.t * 2), ending.melkaX, G + 3, { s: MEL, pixel: true, flip: true });
        // the blown kiss: a heart floats from her to him
        if (s === 4 && ending.loveT > 0.9) {
          const k = Math.min(1, (ending.loveT - 0.9) / 1.1);
          spr('heart-m', 0, lerp(ending.melkaX - 40, coby.x + 20, k), G - 170 - Math.sin(k * Math.PI) * 80, { s: 0.6 + k * 0.3, pixel: true, flip: true });
        }
      }
      // speech
      if (ending.say) {
        const melka = ending.say.who === 'melka';
        bubble(ending.say.text, melka ? ending.melkaX : coby.x, H - 300, melka ? 'Melka' : 'Coby');
      }
      if (s === 1) {
        const p = Math.min(1, ending.t / 0.4);
        spr('d3-ok', ending.stamped ? 2 : 0, W / 2, H * 0.78, { s: 2.2 * (1.4 - 0.4 * p) });
        bigText('VISA APPROVED!', W / 2, H * 0.2, 100, '#5fb24f');
      }
      for (const c of ending.confetti) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
        ctx.fillStyle = c.c; ctx.fillRect(-7, -4, 14, 8 * Math.abs(Math.cos(c.rot * 2)) + 1);
        ctx.restore();
      }
    }
    function bubble(text, x, y, who) {
      ctx.save();
      ctx.font = '26px "Trebuchet MS", sans-serif';
      const w = Math.min(760, ctx.measureText(text).width + 60), h = 100;
      const bx = clamp(x - w / 2, 20, W - w - 20), by = y - h - 40;
      ctx.fillStyle = '#fff8ea'; ctx.strokeStyle = '#3a2219'; ctx.lineWidth = 4;
      roundRect(bx, by, w, h, 22); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 14, by + h - 2); ctx.lineTo(x, by + h + 26); ctx.lineTo(x + 14, by + h - 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c8443a'; ctx.font = 'bold 18px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(who, bx + 22, by + 28);
      ctx.fillStyle = '#2a1a14'; ctx.font = '25px "Trebuchet MS", sans-serif';
      ctx.fillText(text, bx + 22, by + 62);
      ctx.font = '15px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#8a6a55'; ctx.textAlign = 'right';
      ctx.fillText('Space ▸', bx + w - 16, by + 26);
      ctx.restore();
    }
    function bigText(t, x, y, size, color) {
      ctx.save();
      ctx.font = '900 ' + size + 'px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 16; ctx.strokeStyle = '#2a1a14'; ctx.strokeText(t, x, y);
      ctx.fillStyle = color; ctx.fillText(t, x, y);
      ctx.restore();
    }

    /* ================= screens (HTML over the canvas) ================= */
    function card(children, cls) {
      over.innerHTML = '';
      over.className = 'bos-over on ' + (cls || '');
      children.forEach((c) => over.appendChild(c));
    }
    function hideCard() { over.innerHTML = ''; over.className = 'bos-over'; }
    function picBtn(name, label, onClick) {
      const b = A.el('button', 'bos-btn');
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.appendChild(pic(name, '', 0));
      b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
      return b;
    }

    let onEnter = null;
    function onEnterKey() { if (onEnter && !paused) { const f = onEnter; onEnter = null; f(); } }

    function showTitle() {
      mode = 'title';
      reset(0);
      const start = picBtn('ui-start', 'Start', () => story());
      const info = A.el('div', 'bos-info');
      info.appendChild(pic('ui-info', 'bos-infopic'));
      const ctl = A.el('div', 'bos-controls');
      ctl.innerHTML = '<b>Controls</b>' +
        '<span><kbd>A</kbd><kbd>D</kbd> or <kbd>←</kbd><kbd>→</kbd></span><i>move</i>' +
        '<span><kbd>Space</kbd></span><i>jump</i>' +
        '<span><kbd>E</kbd> or <kbd>🖱 hold</kbd></span><i>shoot · hold to charge</i>' +
        '<span><kbd>🖱</kbd></span><i>aim anywhere with the mouse</i>' +
        '<span><kbd>↑</kbd>/<kbd>↓</kbd> + <kbd>←</kbd>/<kbd>→</kbd></span><i>aim up, down or diagonally</i>' +
        '<span><kbd>↓</kbd>+<kbd>Space</kbd></span><i>drop through a cloud</i>' +
        '<span><kbd>Shift</kbd></span><i>dash</i>' +
        '<span><kbd>C</kbd></span><i>special (when it glows)</i>' +
        '<span><kbd>Esc</kbd></span><i>pause</i>';
      info.appendChild(ctl);
      const blurb = A.el('p', 'bos-story', 'Three evil visa forms stand between Coby and Melka. Beat them all, one by one. Mind your step: the clouds are all there is.');
      card([pic('ui-title', 'bos-titlepic'), blurb, info, start], 'title');
      onEnter = () => story();
    }

    // A short storybook before the first fight, like the start of an old cartoon.
    const STORY = [
      {
        pics: [['face1', 0]],
        lines: ['Once upon a Christmas, Melka was all set to move to Coby…',
          '…but the evil Paperwork Man buried her in forms, and won’t let her go.'],
      },
      {
        pics: [['parky-mad', 2], ['habbi-grin', 2], ['cougar-grin', 0]],
        lines: ['What’s worse, he made anti-versions of our kitties!',
          'Each one is the opposite of the real thing:'],
        list: ['Anti-Parky hates being touched and never has mood swings.',
          'Anti-Habbi… no one knows how he’s different.',
          'Anti-Cougar is a silent kitten clone who loves cats and hates people.'],
      },
      {
        pics: [['coby-oh', 0]],
        lines: ['Three forms. Three anti-kitties. One very determined man.'],
        big: 'Please save our family, Coby!',
      },
    ];
    function story() {
      mode = 'story';
      let page = 0;
      const show = () => {
        const pg = STORY[page];
        const book = A.el('div', 'bos-book');
        const pics = A.el('div', 'bos-bookpics');
        pg.pics.forEach(([n, f]) => pics.appendChild(pic(n, 'bos-bookpic' + (n.startsWith('face') ? ' face' : ''), f)));
        book.appendChild(pics);
        pg.lines.forEach((t) => book.appendChild(A.el('p', '', t)));
        if (pg.list) {
          const ul = A.el('ul');
          pg.list.forEach((t) => ul.appendChild(A.el('li', '', t)));
          book.appendChild(ul);
        }
        if (pg.big) book.appendChild(A.el('p', 'bos-bookbig', pg.big));
        book.appendChild(A.el('p', 'bos-booknext', page < STORY.length - 1 ? 'Space or click ▸' : 'Space or click to begin ▸'));
        const skip = A.el('button', 'bos-skip', 'Skip ▸▸');
        skip.type = 'button';
        skip.addEventListener('click', (e) => { e.stopPropagation(); begin(0); });
        card([book, skip], 'story');
        over.onclick = next;
        onEnter = next;
      };
      const next = () => {
        page++;
        if (page >= STORY.length) { over.onclick = null; begin(0); } else show();
      };
      show();
    }

    function begin(from) {
      over.onclick = null; onEnter = null;
      iris = { t: 0, dir: 'in', life: 0.9 };
      hideCard();
      reset(from);
      spawn(fight);
    }

    function reset(from) {
      tasks = []; shots = []; bullets = []; fx = []; teles = []; cats = []; hands = []; gifts = []; banners = [];
      bi = from; boss = null; form = null; face = newFace(); ending = null;
      paused = false; shake = 0;
      resetWorld();
      coby = newCoby();
    }

    function togglePause() {
      if (paused) resume();
      else if (mode === 'play' || mode === 'intro' || mode === 'ko') pause();
    }
    function pause() {
      if (paused || !(mode === 'play' || mode === 'intro' || mode === 'ko')) return;
      paused = true;
      held.clear(); mouse.down = false;
      const panel = A.el('div', 'bos-paused');
      panel.appendChild(pic('ui-paused'));
      // her paused panel has the three buttons painted on: these sit on top of them
      [['Resume', 0.415, resume], ['Restart', 0.62, () => begin(bi)], ['Exit', 0.82, () => showTitle()]].forEach(([label, y, fn]) => {
        const b = A.el('button', 'bos-hot');
        b.type = 'button'; b.setAttribute('aria-label', label);
        b.style.top = (y * 100) + '%';
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
        panel.appendChild(b);
      });
      card([panel], 'pause');
    }
    function resume() { if (!paused) return; paused = false; hideCard(); last = performance.now(); }

    function showDefeat() {
      mode = 'dead';
      const pct = boss ? Math.round(100 * (1 - boss.hp / boss.max)) : 0;
      const txt = A.el('p', 'bos-big', 'The paperwork won this round.');
      const prog = A.el('p', '', CFG.bosses[bi].name + ': ' + pct + '% processed');
      const meter = A.el('div', 'bos-prog');
      const fill = A.el('i'); fill.style.width = pct + '%'; meter.appendChild(fill);
      const btns = A.el('div', 'bos-btns');
      btns.append(picBtn('ui-restart', 'Try again', () => begin(bi)), picBtn('ui-exit', 'Back to the title', () => showTitle()));
      card([pic('ui-defeat', 'bos-banner'), txt, prog, meter, btns], 'defeat');
      onEnter = () => begin(bi);
    }

    function showEndCard() {
      const btns = A.el('div', 'bos-btns');
      btns.append(picBtn('ui-restart', 'Play again', () => showTitle()));
      card([
        pic('ui-xmas', 'bos-banner'),
        A.el('p', 'bos-love', 'LOVE CONQUERS ALL… EVEN IMMIGRATION PAPERWORK.'),
        A.el('p', 'bos-big', 'Merry Christmas, my love!'),
        btns,
      ], 'end');
    }

    /* ================= the loop ================= */
    let last = performance.now(), raf = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!paused) step(dt);
      draw(paused ? 0 : dt);
      hit.clear();
    }
    function step(dt) {
      time += dt;
      hurtFlash = Math.max(0, hurtFlash - dt);
      // a heart to pick up every so often, more often when Coby is hurting
      if (mode === 'play' && coby && !coby.dead) {
        nextHeart -= dt * (coby.hearts <= 2 ? 1.6 : 1);
        if (nextHeart <= 0) { nextHeart = rnd(13, 19); gifts.push({ x: rnd(120, 1100), y: -60, f: 0, t: 0, heart: true }); }
      }
      if (iris) { iris.t += dt; if (iris.t > iris.life) iris = null; }
      for (const b of banners) b.t += dt;
      banners = banners.filter((b) => b.t < b.life);
      shake = Math.max(0, shake - 40 * dt);
      if (face) {
        face.rise = clamp(face.rise + (face.target - face.rise) * Math.min(1, dt * 3), 0, 1);
        face.poseT = Math.max(0, face.poseT - dt);
        face.t = face.poseT > 0 ? face.t + dt : 0;
      }
      if (form) {
        form.t += dt; form.flash = Math.max(0, form.flash - dt);
        form.laugh = Math.max(0, form.laugh - dt); form.glitch = Math.max(0, form.glitch - dt);
      }
      for (const h of hands) {
        h.t += dt;
        if (h.vx) h.x += h.vx * dt;
        if (h.vy) h.y += h.vy * dt;
        if (!h.busy && h.restX != null && face) { h.x = h.restX; h.y = faceBase() + h.restDy + Math.sin(time * 2 + h.side) * 6; }
      }
      nextShooting -= dt;
      if (nextShooting <= 0) { shooting = { x: rnd(500, 1400), y: rnd(60, 220), f: Math.floor(rnd(0, 3)), a: 1, t: 0 }; nextShooting = rnd(9, 16); }
      if (shooting) { shooting.t += dt; shooting.x -= 520 * dt; shooting.y += 160 * dt; shooting.a = 1 - shooting.t / 1.4; if (shooting.t > 1.4) shooting = null; }
      if (coby && mode !== 'title' && mode !== 'ending') {
        updatePlats(dt);
        updateCoby(dt);
      }
      stepTasks(dt);
      updateShots(dt); updateBullets(dt); updateFx(dt); updateTeles(dt); updateCats(dt); updateGifts(dt);
      if (mode === 'ending') updateEnding(dt);
      collide();
    }
    function draw(dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0d1030';
      ctx.fillRect(0, 0, cv.width, cv.height);
      const ox = (cv.width - W * k) / 2, oy = (cv.height - H * k) / 2;
      const sx = shake ? rnd(-shake, shake) : 0, sy = shake ? rnd(-shake, shake) : 0;
      ctx.setTransform(k, 0, 0, k, ox + sx * k, oy + sy * k);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      drawSky();
      drawFace();
      drawVillage();
      if (mode !== 'ending') { drawPlats(); drawForm(); }
      drawGifts();
      drawCats();
      if (mode === 'ending') drawEnding();
      else drawCoby();
      drawShots();
      drawBullets();
      drawHands();
      drawFx();
      drawTeles();
      drawSnow(dt);
      drawHud(dt);
      if (hurtFlash > 0) { ctx.fillStyle = 'rgba(200,30,20,' + (hurtFlash * 0.9) + ')'; ctx.fillRect(0, 0, W, H); }
      drawFilm();
      ctx.restore();
    }

    // old film: a flicker, the odd scratch and speck of dust, and the iris opening on a new fight
    let iris = null;   // { t, dir: 'in' | 'out', life }
    const dust = [];
    function drawFilm() {
      if (Math.random() < 0.06) dust.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(1.5, 4), life: rnd(0.05, 0.14), t: 0 });
      if (Math.random() < 0.025) dust.push({ scratch: true, x: rnd(0, W), life: rnd(0.08, 0.3), t: 0 });
      ctx.save();
      for (const d of dust) {
        d.t += 1 / 60;
        if (d.scratch) {
          ctx.strokeStyle = 'rgba(30,20,12,.35)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(d.x, 0); ctx.lineTo(d.x + rnd(-6, 6), H); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(25,15,10,.5)';
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (let i = dust.length - 1; i >= 0; i--) if (dust[i].t > dust[i].life) dust.splice(i, 1);
      ctx.fillStyle = 'rgba(255,240,210,' + (Math.random() * 0.035) + ')';
      ctx.fillRect(0, 0, W, H);
      if (iris) {
        const p = clamp(iris.t / iris.life, 0, 1);
        const open = iris.dir === 'in' ? p : 1 - p;
        const r = Math.hypot(W, H) / 2 * (open * open);
        ctx.fillStyle = '#120b06';
        ctx.beginPath(); ctx.rect(0, 0, W, H);
        ctx.arc(coby ? coby.x : W / 2, coby ? coby.y - 70 : H / 2, Math.max(0.1, r), 0, Math.PI * 2, true);
        ctx.fill('evenodd');
      }
      ctx.restore();
    }

    /* ================= go ================= */
    fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => {});
    });
    const ro = new ResizeObserver(size);
    ro.observe(stage);
    size();
    raf = requestAnimationFrame(frame);

    // testing only (?peek&d18=test): run the game by hand, e.g. __d18.run(3, ['right', 'shoot'])
    if (Q.includes('test')) {
      window.__d18 = {
        run(secs, keys) {
          (keys || []).forEach((k) => held.add(k));
          for (let i = 0; i < secs * 60; i++) { if (!paused) step(1 / 60); hit.clear(); }
          (keys || []).forEach((k) => held.delete(k));
          draw(1 / 60);
          return { mode, bi, hp: boss && boss.hp, hearts: coby.hearts, x: Math.round(coby.x), y: Math.round(coby.y), on: !!coby.on, form: form && form.state, face: face && face.on, cats: cats.map((c) => c.kind), bullets: bullets.length, tasks: tasks.length };
        },
        press(k) { hit.add(k); held.add(k); step(1 / 60); hit.clear(); held.delete(k); },
        state: () => ({ coby, boss, form, cats, bullets, plane }),
        hurt: (n) => { boss.hp = Math.max(0, boss.hp - n); },
      };
    }

    const startAt = { 2: 1, 3: 2 }[Q.find((q) => q === '2' || q === '3')];
    if (Q.includes('end')) { reset(2); startEnding(); }
    else if (startAt != null) begin(startAt);
    else showTitle();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', keydown, true);
      window.removeEventListener('keyup', keyup, true);
      window.removeEventListener('blur', blur);
      window.removeEventListener('keydown', unlock, true);
      if (SND.ac) SND.ac.close();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  },
});
