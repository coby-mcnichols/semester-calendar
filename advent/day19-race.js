/* Day 19: The Christmas Grand Prix. A behind-the-wheel racer on a snowy circuit.
   Pick Melka (a little easier) or Coby (hard): they spin round and put their helmet on.
   Three laps (Coby: five, and harder) against seven very chaotic cars: they bump each other, spin, and get launched
   into the air, sometimes right over your head. Finish on the podium to pass.

   Her art comes from her sheets (assets/advent/door19/src), cut into strips by
   tools/make_door19_art.py; advent/day19-race-atlas.js lists the strips.
   Her voices: the race engineer (audio/radio.mp3) and the extra lines (audio/extra.mp3) are
   played a line at a time from the times in VOICE below; her own six clips are whole files.
   In Melka's race the lines that say Coby, or "the Mrs", are left out, and Coby cheers
   without a voice.

   Code map: CFG · art · track · voices & sound · page & screens · input · race setup ·
   player · other cars & chaos · radio triggers · pit stop · drawing · HUD · podium · loop.

   Testing: ?peek&d19=last starts on the final lap, d19=pit starts just before the pit lane
   with a stop asked for, d19=god takes no damage, d19=chaos makes crashes very often,
   d19=debug puts window.__d19() on the page. */
Advent.day(19, {
  title: 'Day 19 · The Christmas Grand Prix',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door19/';
    const V = '?v=3';
    const AT = window.D19_ATLAS || {};
    const Q = (new URLSearchParams(location.search).get('d19') || '').split(',');

    /* ================= CFG ================= */
    const W = 1600, H = 900;
    const SEG = 200;                 // one road segment, world units
    const ROAD = 2000;               // half the road's width
    const RUMBLE = 3;                // segments per kerb stripe
    const DRAW = 260;                // segments drawn ahead
    const DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180);
    const HZ = 300;                  // the horizon on flat ground (cockpit view)
    let LAPS = 3;                    // set by the driver: Melka 3, Coby 5
    const MAXS = 11000;              // top speed, world units a second (330 km/h)
    const KMH = 330 / MAXS;
    const GRAV = 7200;               // for flying cars
    const LEVELS = {
      melka: { ai: [0.7, 0.8], grip: 0.27, dmg: 0.6, slot: 4, chaos: [16, 24], front: 1, calm: 14, laps: 3, wear: 27, name: 'Melka' },
      coby: { ai: [0.8, 0.9], grip: 0.36, dmg: 1.15, slot: 7, chaos: [9, 14], front: 0.75, calm: 7, laps: 5, wear: 19, name: 'Coby' },
    };
    const RIVALS = [
      ['SNT', 'blue'], ['RUD', 'teal'], ['FRO', 'orange'], ['GRN', 'green'],
      ['ELF', 'pink'], ['JCK', 'blue'], ['NUT', 'orange'],
    ];
    const CHIP = { red: '#e0342b', blue: '#2a5fd8', teal: '#1fa3a0', orange: '#f08a1c', pink: '#ec6fb0', green: '#3f9a32' };

    /* ================= art ================= */
    const IMG = {};
    Object.keys(AT).forEach((k) => { const im = new Image(); im.src = ART + k + '.webp' + V; IMG[k] = im; });
    const ready = (k) => IMG[k] && IMG[k].complete && IMG[k].naturalWidth;

    /* ================= the page ================= */
    const wrap = A.el('div', 'gp');
    const stage = A.el('div', 'gp-stage');
    const cv = A.el('canvas', 'gp-canvas');
    cv.width = W; cv.height = H;
    const over = A.el('div', 'gp-over');
    const touch = A.el('div', 'gp-touch');
    stage.append(cv, touch, over);
    const bar = A.el('div', 'gp-bar');
    const hint = A.el('div', 'gp-hint', '↑ go · ↓ brake · ←/→ steer · Space DRS / boost · B pit stop · C camera · P pause');
    const muteBtn = A.el('button', 'gp-fs', '🔊 Sound on');
    const fsBtn = A.el('button', 'gp-fs', '⛶ Full screen');
    muteBtn.type = fsBtn.type = 'button';
    const btns = A.el('div', 'gp-barbtns');
    btns.append(muteBtn, fsBtn);
    bar.append(hint, btns);
    wrap.append(stage, bar);
    root.appendChild(wrap);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (wrap.requestFullscreen) wrap.requestFullscreen();
      fsBtn.blur();
    });

    /* ================= drawing helpers ================= */
    // one frame of a strip; x, y is the anchor (bottom middle, or middle), w the cell's width
    function fr(name, i, x, y, w, o) {
      const a = AT[name];
      if (!a || !ready(name)) return;
      const n = a.n;
      i = ((Math.floor(i) % n) + n) % n;
      const k = w / a.w, h = a.h * k;
      // each strip's frames are lined up on one point: the middle of the feet (by) or the middle
      const dy = a.a === 'b' ? y - h + (a.by || 0) * k : y - h / 2;
      o = o || {};
      if (o.clip != null && dy >= o.clip) return;
      ctx.save();
      if (o.alpha != null) ctx.globalAlpha = o.alpha;
      if (o.clip != null && dy + h > o.clip) { ctx.beginPath(); ctx.rect(-W, -H, W * 3, o.clip + H); ctx.clip(); }
      ctx.translate(x, dy + h / 2);
      if (o.rot) ctx.rotate(o.rot);
      if (o.flip) ctx.scale(-1, 1);
      if (o.shade) ctx.drawImage(shaded(name, i), -w / 2, -h / 2, w, h);
      else ctx.drawImage(IMG[name], i * a.w, 0, a.w, a.h, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    // people at one size: s is screen pixels per pixel of her art; the cheerleader sheet is drawn
    // a little smaller than the drivers' one, so it gets a touch more to match their height
    const ppl = (name, f, x, y, s, o) => fr(name, f, x, y, AT[name] ? AT[name].w * s * (name.startsWith('cheer') ? 1.06 : 1) : 0, o);
    // a frame as a dark shape: the cheerleader stays a secret until after the race
    const SHADE = {};
    function shaded(name, i) {
      const key = name + i;
      if (SHADE[key]) return SHADE[key];
      const a = AT[name], c = document.createElement('canvas');
      c.width = a.w; c.height = a.h;
      const g = c.getContext('2d');
      g.drawImage(IMG[name], i * a.w, 0, a.w, a.h, 0, 0, a.w, a.h);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#231a36'; g.fillRect(0, 0, a.w, a.h);
      return (SHADE[key] = c);
    }
    // a flat thing lying on the road (oil, ice), from segment s for len segments, drawn in
    // slices so it narrows into the distance like the road does
    function decal(name, f, s, len, off, width) {
      const a = AT[name];
      if (!a || !ready(name)) return;
      const far = segs[(s.i + len) % N];
      if (!far.vis && !s.vis) return;
      const y0 = s.p1.sy, y1 = far.p1.sy;
      if (y1 >= y0) return;
      const k = W / 2;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, s.clip); ctx.clip();
      const SL = 10;
      for (let j = 0; j < SL; j++) {
        const q0 = j / SL, q1 = (j + 1) / SL;
        const ya = lerp(y0, y1, q0), yb = lerp(y0, y1, q1);
        const sc = lerp(s.p1.s, far.p1.s, (q0 + q1) / 2);
        const cx = lerp(s.p1.sx, far.p1.sx, (q0 + q1) / 2) + sc * off * ROAD * k;
        const ww = width * sc * k;
        ctx.drawImage(IMG[name], f * a.w, a.h * (1 - q1), a.w, a.h / SL, cx - ww / 2, yb, ww, ya - yb + 1);
      }
      ctx.restore();
    }
    const aspect = (name) => (AT[name] ? AT[name].h / AT[name].w : 1);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    function text(s, x, y, size, col, align, o) {
      o = o || {};
      ctx.font = (o.italic === false ? '' : 'italic ') + '900 ' + size + 'px "Trebuchet MS", "Nunito", sans-serif';
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';
      if (o.stroke !== false) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, size / 7);
        ctx.strokeStyle = o.strokeCol || '#16100c';
        ctx.strokeText(s, x, y);
      }
      ctx.fillStyle = col;
      ctx.fillText(s, x, y);
    }
    function rr(x, y, w, h, r, fill, stroke, lw) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.lineWidth = lw || 3; ctx.strokeStyle = stroke; ctx.stroke(); }
    }

    /* ================= the track ================= */
    const segs = [];
    const lastY = () => (segs.length ? segs[segs.length - 1].p2.wy : 0);
    const ease = { in: (a, b, p) => a + (b - a) * p * p, out: (a, b, p) => a + (b - a) * (1 - (1 - p) * (1 - p)),
      inOut: (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5) };
    function addSeg(curve, y) {
      const n = segs.length;
      segs.push({
        i: n, curve,
        p1: { wy: lastY(), wz: n * SEG }, p2: { wy: y, wz: (n + 1) * SEG },
        sprites: [], cars: [], dark: Math.floor(n / RUMBLE) % 2 === 1, clip: 0,
      });
    }
    function road(enter, hold, leave, curve, hill) {
      const y0 = lastY(), y1 = y0 + (hill || 0) * SEG, tot = enter + hold + leave;
      for (let n = 0; n < enter; n++) addSeg(ease.in(0, curve, n / enter), ease.inOut(y0, y1, n / tot));
      for (let n = 0; n < hold; n++) addSeg(curve, ease.inOut(y0, y1, (enter + n) / tot));
      for (let n = 0; n < leave; n++) addSeg(ease.inOut(curve, 0, n / leave), ease.inOut(y0, y1, (enter + hold + n) / tot));
    }
    // the circuit: a long start straight, a fast right over the hill, the esses, the back
    // straight (DRS), the hairpin, the long sweeper, the bumps, and home
    road(0, 120, 0, 0, 0);                    // 0: start straight (the line is at LINE)
    road(30, 60, 30, 3, 25);                  // fast right, up the hill
    road(30, 40, 30, 0, -25);                 // down the other side
    road(25, 30, 25, -4, 0);                  // the esses
    road(25, 30, 25, 4, 10);
    road(20, 25, 20, -3, -10);
    const DRS1 = [segs.length + 10, segs.length + 170];
    road(40, 120, 40, 0, 15);                 // back straight
    road(20, 40, 20, -6, -15);                // the hairpin
    road(30, 40, 30, 0, 0);
    road(40, 120, 40, 2.5, 20);               // the long sweeper, up
    road(20, 20, 20, 0, -20);
    road(15, 15, 15, 0, 12);                  // the bumps
    road(15, 15, 15, 0, -12);
    road(15, 15, 15, 0, 10);
    road(20, 40, 20, -3.5, -10);              // the last left
    road(30, 50, 30, 4, 0);                   // onto the main straight
    const DRS2 = [segs.length, segs.length + 140];
    road(0, 140, 0, 0, -lastY() / SEG);       // home straight, back to the start's height
    const N = segs.length;
    const TRACK = N * SEG;
    const LINE = 40;                          // the start/finish line
    const PIT_IN = [N - 60, N - 18];          // where a pit stop is taken
    const inDRS = (i) => (i >= DRS1[0] && i < DRS1[1]) || (i >= DRS2[0] && i < DRS2[1]);
    const segAt = (z) => segs[((Math.floor(z / SEG) % N) + N) % N];
    const wrapZ = (z) => ((z % TRACK) + TRACK) % TRACK;

    // the map: integrate the curves as a heading, then close the loop
    const MAP = (() => {
      let x = 0, y = 0, hd = 0;
      const pts = [];
      const turn = 2 * Math.PI / segs.reduce((a, s) => a + s.curve, 0);
      segs.forEach((s) => { hd += s.curve * turn; x += Math.sin(hd); y -= Math.cos(hd); pts.push([x, y]); });
      const ex = pts[N - 1][0] - 0, ey = pts[N - 1][1] - 0;
      pts.forEach((p, i) => { p[0] -= ex * i / N; p[1] -= ey * i / N; });
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      pts.forEach(([a, b]) => { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); });
      return { pts, x0, x1, y0, y1 };
    })();

    // scenery: name, frame, offset (road half-widths, minus is left), world width, solid
    function put(i, name, f, off, w, solid) {
      const s = segs[((i % N) + N) % N];
      s.sprites.push({ name, f, off, w, solid: !!solid, h: w * aspect(name) });
    }
    (function dress() {
      let seed = 7;
      const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      // the start straight: stands, the garage, the gantry, the finish line
      for (let i = 6; i < 110; i += 22) { put(i, 'stand', i % 44 ? 1 : 0, -2.3, 3800, true); put(i + 11, 'side', i % 44 ? 0 : 1, 2.4, 3600, true); }
      put(LINE - 26, 'pitbox', 0, 3.4, 5200, true);
      put(LINE - 14, 'pitbox', 1, 2.1, 2000, true);
      put(LINE + 60, 'stand', 2, -2.0, 2400, true);
      put(PIT_IN[0], 'pit-lane', 0, 1.7, 1800, true);
      put(PIT_IN[0] - 20, 'sign-pit', 0, 1.45, 900, false);
      put(PIT_IN[0] + 14, 'pitbox', 1, 2.3, 2000, true);
      // Christmas along the whole lap
      for (let i = 0; i < N; i += 7) {
        const s = segs[i];
        const side = r() < 0.5 ? -1 : 1;
        if (i > 110 || i < 2) put(i, 'xtree', Math.floor(r() * 8), side * rnd(1.5, 2.6), rnd(900, 1400), true);
        if (r() < 0.35) put(i + 3, 'xtree', Math.floor(r() * 8), -side * rnd(2.2, 3.6), rnd(1000, 1500), true);
        if (r() < 0.25) put(i + 2, 'scenery', Math.floor(r() * 10), side * rnd(4.5, 7.5), rnd(4000, 6500), false);
        // chevrons on the outside of the bends, tyres at the apex
        if (Math.abs(s.curve) >= 2.4 && i % 14 === 0) {
          const out = s.curve > 0 ? -1 : 1;
          put(i, 'chevron', s.curve > 4 || s.curve < -4 ? 2 : (i / 14) % 2, out * 1.32, 900, true);
          if (r() < 0.6) put(i + 4, 'prop', Math.floor(r() * 2), -out * 1.3, 900, true);
        }
      }
      // the light-up decorations in the sweeper, banners and fairy lights on the straights
      for (let i = DRS1[0]; i < DRS1[1]; i += 18) { put(i, 'banner', (i / 18) % 4, (i / 18) % 2 ? 1.35 : -1.35, 1500, true); put(i + 9, 'lights', (i / 9) % 4, (i / 18) % 2 ? -1.4 : 1.4, 1500, false); }
      const sweep = DRS1[1] + 230;
      for (let i = 0; i < 8; i++) put(sweep + i * 16, 'glow', i % 7, i % 2 ? -1.6 : 1.7, 1000, true);
      for (let i = DRS2[0] + 6; i < DRS2[1]; i += 20) put(i, 'banner', (i / 20) % 4, -1.35, 1500, true);
      for (let i = 115; i < 220; i += 26) put(i, 'post', (i / 26) % 4, i % 52 ? 1.35 : -1.35, 500, true);
      for (let i = 260; i < 600; i += 60) put(i, 'stand', 3, i % 120 ? -1.6 : 1.6, 1300, true);
      for (let i = 300; i < N - 80; i += 95) put(i, 'gift', Math.floor(r() * 9), (r() < 0.5 ? -1 : 1) * 1.45, 500, true);
      for (let i = 600; i < N - 80; i += 120) put(i, 'pitbox', 3, 0, 5400, false);   // the red-and-white arch
      // fill the snow: walls with garlands down the straights, snow banks by the kerbs,
      // thick woods through the bends
      for (let i = 0; i < N; i++) {
        const c = Math.abs(segs[i].curve);
        const busy = segs[i].sprites.some((sp) => Math.abs(sp.off) < 2.2);
        if (c < 0.5 && i % 9 === 0 && !(i > LINE - 40 && i < 112)) {
          if (!busy) put(i, 'wall', 1, -1.55, 1800, true);
          put(i + 4, 'wall', 1, 1.55, 1800, true);
        } else if (c >= 0.5 && i % 4 === 0) {
          const out = segs[i].curve > 0 ? -1 : 1;
          put(i, 'xtree', [0, 5, 6, 7][Math.floor(r() * 4)], out * rnd(2.0, 2.8), rnd(1100, 1500), true);
          put(i + 2, 'xtree', [0, 5, 6, 7][Math.floor(r() * 4)], -out * rnd(2.6, 3.6), rnd(1100, 1500), true);
        }
        if (i % 11 === 5 && !busy && i > 112) put(i, 'scenery', r() < 0.6 ? 7 : 4, (r() < 0.5 ? -1 : 1) * rnd(1.5, 1.9), rnd(1600, 2400), false);
      }
    })();

    /* ================= voices & sound ================= */
    // [start, length] in seconds in each file (her text, line by line, split at the pauses)
    const VOICE = {
      radio: { radioCheck: [89.60, 2.66], loudClear: [91.32, 0.94], engine: [93.94, 2.26], grid: [97.84, 1.62], lights: [101.26, 0.72], go: [103.88, 1.14], approach: [108.18, 1.92], left: [112.00, 0.88], right: [114.88, 0.80], side: [117.70, 0.92], clear: [120.36, 0.70], overtake: [123.10, 2.14], lostPos: [127.06, 2.48], drs: [131.52, 0.92], fastLap: [135.98, 2.06], pb: [139.80, 1.12], corner: [142.54, 1.18], slow: [145.72, 1.12], brakeZone: [149.12, 1.04], offTrack: [151.94, 1.30], overBrake: [155.20, 1.64], leading: [158.48, 1.42], tyres: [163.02, 1.28], tyresCrit: [166.28, 2.20], hot: [170.48, 1.34], collide: [173.28, 0.78], minor: [175.84, 2.52], major: [180.14, 2.32], boxCall: [185.68, 2.12], pitLane: [189.82, 1.32], marks: [193.12, 0.90], stopped: [195.82, 0.74], tyresOn: [198.52, 0.70], pitGo: [201.34, 1.16], pitGreat: [204.48, 1.34] },
      extra: { startRace: [1.48, 2.70], fastLap2: [6.00, 2.00], collide2: [9.60, 1.70], multi: [13.26, 2.44], backwards: [17.84, 2.44], pitEnter: [22.22, 1.70], slowPit: [27.88, 2.28], obstacle: [32.16, 2.52], losingLead: [36.38, 2.20], regainLead: [40.44, 1.14], finalLap: [43.30, 2.56], victory: [47.34, 3.38], excellent: [49.90, 0.82], defeat: [52.26, 1.96], xmasWin: [56.24, 3.28] },
    };
    const CLIPS = ['husband', 'favourite', 'proud', 'comeon', 'dontcrash', 'careful'];
    // measured from her files: [seconds of quiet at the start, gain to even out the loudness]
    const CLIP_FIX = { husband: [0.75, 1.25], favourite: [0.64, 2.3], proud: [0.46, 0.75], comeon: [0.67, 1.7], dontcrash: [0.85, 1], careful: [0.83, 1] };
    const COBY_ONLY = new Set(['radioCheck', 'pitEnter', 'victory']);
    const AU = { ctx: null, bufs: {}, radioIn: null, cheerIn: null, sfx: null, master: null, eng: null,
      q: [], playing: null, gap: 0, muted: false };

    function audioInit() {
      if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
      let c;
      try { c = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      AU.ctx = c;
      AU.master = c.createGain(); AU.master.gain.value = AU.muted ? 0 : 1;
      // a gentle limiter so the voices, the engine and the crashes sit at one level
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
      AU.master.connect(comp); comp.connect(c.destination);
      // the engineer sounds like a radio: band-passed, but kept clear
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800;
      const pk = c.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1800; pk.gain.value = 4; pk.Q.value = 0.8;
      const rg = c.createGain(); rg.gain.value = 1.9;
      hp.connect(lp); lp.connect(pk); pk.connect(rg); rg.connect(AU.master);
      AU.radioIn = hp;
      AU.cheerIn = c.createGain(); AU.cheerIn.gain.value = 1.8; AU.cheerIn.connect(AU.master);
      AU.sfx = c.createGain(); AU.sfx.gain.value = 0.5; AU.sfx.connect(AU.master);
      AU.loading = 0;
      const load = (name, file) => { AU.loading++; return fetch(ART + 'audio/' + file + V).then((r) => r.arrayBuffer())
        .then((b) => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then((buf) => { AU.bufs[name] = buf; })
        .catch(() => {}).finally(() => { AU.loading--; }); };
      load('radio', 'radio.mp3'); load('extra', 'extra.mp3');
      CLIPS.forEach((k) => load(k, k + '.mp3'));
      // noise, for crashes and the radio click
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      AU.noise = nb;
    }
    muteBtn.addEventListener('click', () => {
      AU.muted = !AU.muted;
      muteBtn.textContent = phone ? (AU.muted ? '🔇' : '🔊') : (AU.muted ? '🔇 Sound off' : '🔊 Sound on');
      if (AU.master) AU.master.gain.value = AU.muted ? 0 : 1;
      muteBtn.blur();
    });

    // say a line: a radio key, an extra key, or one of her clips. Lower pri goes first.
    const said = {};
    function say(key, o) {
      o = o || {};
      if (who === 'melka' && (COBY_ONLY.has(key) || CLIPS.includes(key))) {
        if (CLIPS.includes(key)) cheerUp(key);   // Coby cheers, quietly
        return false;
      }
      const now = clock;
      if (o.cool && said[key] && now - said[key] < o.cool) return false;
      if (o.once && said[key]) return false;
      said[key] = now;
      const file = VOICE.radio[key] ? 'radio' : VOICE.extra[key] ? 'extra' : key;
      const ch = CLIPS.includes(key) ? 'cheer' : 'radio';
      const item = { key, file, ch, pri: o.pri == null ? 2 : o.pri, at: now, keep: !!o.keep };
      if (AU.q.length > 3) AU.q = AU.q.filter((x) => x.keep);
      AU.q.push(item);
      AU.q.sort((a, b) => a.pri - b.pri || a.at - b.at);
      return true;
    }
    function pumpVoice(dt) {
      if (AU.playing) {
        if (clock >= AU.playing.until) { AU.playing = null; AU.gap = 0.35; }
        return;
      }
      if (AU.gap > 0) { AU.gap -= dt; return; }
      // stale chatter is dropped
      AU.q = AU.q.filter((x) => x.keep || clock - x.at < 5);
      if (!AU.q.length) return;
      if (AU.ctx && !AU.bufs[AU.q[0].file] && AU.loading > 0) return;   // still loading: wait, don't play silence
      const it = AU.q.shift();
      let dur = 1.6;
      const buf = AU.ctx && AU.bufs[it.file];
      if (buf) {
        const src = AU.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(it.ch === 'radio' ? AU.radioIn : AU.cheerIn);
        if (it.file === 'radio' || it.file === 'extra') {
          const [off, len] = VOICE[it.file][it.key];
          src.start(0, off, len); dur = len;
          click();
        } else {
          // her clips: skip the quiet start, and bring them all to the same loudness
          const [lead, gain] = CLIP_FIX[it.file] || [0, 1];
          const g = AU.ctx.createGain(); g.gain.value = gain;
          src.disconnect(); src.connect(g); g.connect(AU.cheerIn);
          src.start(0, lead); dur = buf.duration - lead;
        }
      }
      AU.playing = { ...it, until: clock + dur, start: clock, dur };
      if (it.ch === 'cheer') cheerUp(it.key, dur);
    }
    function click() {
      if (!AU.ctx || !AU.noise) return;
      const c = AU.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = AU.noise; g.gain.setValueAtTime(0.12, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12);
      s.connect(g); g.connect(AU.radioIn); s.start(0, Math.random(), 0.13);
    }
    function bang(size) {
      if (!AU.ctx || !AU.noise) return;
      const c = AU.ctx, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 500 + 1600 / size;
      g.gain.setValueAtTime(0.25 * size, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.18 + 0.3 * size);
      s.buffer = AU.noise; s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(0, Math.random() * 0.4, 0.6 + 0.4 * size);
    }
    function beep(hz, len) {
      if (!AU.ctx) return;
      const c = AU.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.12, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + len);
      o.connect(g); g.connect(AU.sfx); o.start(); o.stop(c.currentTime + len);
    }
    function engine(on, rpm, load) {
      if (!AU.ctx) return;
      const c = AU.ctx;
      if (on && !AU.eng) {
        const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        o1.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 2; g.gain.value = 0;
        o1.connect(f); o2.connect(f); f.connect(g); g.connect(AU.sfx); o1.start(); o2.start();
        AU.eng = { o1, o2, f, g };
      }
      if (!AU.eng) return;
      const t = c.currentTime, e = AU.eng;
      if (!on) { e.g.gain.setTargetAtTime(0, t, 0.08); return; }
      const hz = 46 + rpm * 120;
      e.o1.frequency.setTargetAtTime(hz, t, 0.05);
      e.o2.frequency.setTargetAtTime(hz * 0.5, t, 0.05);
      e.f.frequency.setTargetAtTime(300 + rpm * 900 + load * 400, t, 0.08);
      const duck = AU.playing ? 0.35 : 1;
      e.g.gain.setTargetAtTime((0.025 + load * 0.02) * duck, t, 0.08);
    }

    /* ================= state ================= */
    let mode = 'select';    // select | suit | intro | race | pit | finish | end | pause
    let who = 'melka', L = LEVELS.melka;
    let clock = 0, raceT = 0, t = 0, view = 'cockpit';
    let P, cars, parts, hazards, ui, stats, pit, chaosT, sel, endInfo, prevMode;

    /* ================= screens ================= */
    function show(cls, nodes) {
      over.className = 'gp-over on ' + cls;
      over.innerHTML = '';
      nodes.forEach((n) => over.appendChild(n));
    }
    function hide() { over.className = 'gp-over'; over.innerHTML = ''; }
    function button(label, fn, cls) {
      const b = A.el('button', 'gp-btn ' + (cls || ''), label);
      b.type = 'button';
      b.addEventListener('click', () => { b.blur(); fn(); });
      return b;
    }

    function selectScreen() {
      mode = 'select'; sel = { who: null, t: 0 };
      engine(false);
      const title = A.el('div', 'gp-title', 'The Christmas Grand Prix');
      const story = A.el('p', 'gp-story', 'Race the snowy circuit against seven very chaotic drivers. Finish on the podium!');
      const pickRow = A.el('div', 'gp-pick');
      [['melka', 'Melka', 'A little easier · 3 laps'], ['coby', 'Coby', 'Hard · 5 laps']].forEach(([k, name, blurb]) => {
        const card = A.el('button', 'gp-card');
        card.type = 'button';
        card.dataset.who = k;
        card.append(A.el('div', 'gp-card-space'), A.el('b', null, name), A.el('span', null, blurb));
        card.addEventListener('click', () => { card.blur(); choose(k); });
        pickRow.appendChild(card);
      });
      show('select', [title, story, pickRow]);
    }

    function choose(k) {
      audioInit();
      who = k; L = LEVELS[k]; LAPS = L.laps;
      sel = { who: k, t: 0 };
      mode = 'suit';
      hide();
    }

    function pauseGame() {
      if (mode !== 'race') return;
      prevMode = mode; mode = 'pause';
      engine(false);
      show('pause', [A.el('div', 'gp-big', 'Paused'), A.el('div', 'gp-btns')]);
      over.querySelector('.gp-btns').append(
        button('Keep racing', resume),
        button('Start again', () => { hide(); newRace(); }, 'alt'),
        button('Pick a driver', selectScreen, 'alt'),
      );
    }
    function resume() { hide(); mode = prevMode || 'race'; }

    /* ================= input ================= */
    const held = new Set();
    const hit = new Set();
    const KEY = { ArrowUp: 'gas', w: 'gas', W: 'gas', ArrowDown: 'brake', s: 'brake', S: 'brake',
      ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
      ' ': 'boost', Shift: 'boost', b: 'box', B: 'box', c: 'cam', C: 'cam', p: 'pause', P: 'pause', Escape: 'pause' };
    function down(e) {
      const k = KEY[e.key];
      if (!k) return;
      if (e.target && e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      if (mode !== 'select') e.preventDefault();
      if (k === 'pause') { if (mode === 'race') pauseGame(); else if (mode === 'pause') resume(); return; }
      if (!held.has(k)) hit.add(k);
      held.add(k);
    }
    function up(e) { const k = KEY[e.key]; if (k) held.delete(k); }
    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    const blurHandler = () => { held.clear(); if (mode === 'race') pauseGame(); };
    window.addEventListener('blur', blurHandler);
    // touch: steer, brake and boost buttons; the car goes by itself
    // touch: the buttons show on anything with a touchscreen; the car drives itself (no ↑ to
    // hold) only once you're actually playing by touch, and stops if you use the keyboard
    let coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const canTouch = coarse || navigator.maxTouchPoints > 0;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') coarse = true; }, true);
    document.addEventListener('keydown', () => { coarse = false; });
    if (canTouch) {
      touch.classList.add('on');
      [['left', '◀'], ['right', '▶'], ['brake', 'BRAKE'], ['boost', 'BOOST'], ['box', 'PIT']].forEach(([k, lab]) => {
        const b = A.el('button', 'gp-tb gp-tb-' + k, lab);
        b.type = 'button';
        const on = (e) => { e.preventDefault(); if (!held.has(k)) hit.add(k); held.add(k); };
        const off = (e) => { e.preventDefault(); held.delete(k); };
        b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
        b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
        touch.appendChild(b);
      });
    }
    // phone: the race takes the whole screen (iPhones can't go full screen), the thumb
    // buttons sit big in the corners, the keyboard hints go, and a ✕ leaves. Upright, it asks
    // to be turned sideways (and pauses the race). Desktops and tablets are left as they were.
    const phone = canTouch && Math.min(screen.width, screen.height) < 600;
    const upright = window.matchMedia ? matchMedia('(orientation: portrait)') : null;
    const onTurn = () => { if (upright.matches) pauseGame(); };
    if (phone) {
      wrap.classList.add('gp-phone');
      wrap.appendChild(touch);
      muteBtn.textContent = '🔊';
      const exit = A.el('button', 'gp-fs', '✕');
      exit.type = 'button';
      exit.setAttribute('aria-label', 'Back to the calendar');
      exit.addEventListener('click', () => A.close());
      btns.replaceChildren(exit, muteBtn);
      wrap.appendChild(A.el('div', 'gp-turn', '📱↻ Turn your phone sideways to race'));
      if (upright) upright.addEventListener('change', onTurn);
    }
    // the pause button and the camera button drawn on the HUD can be clicked
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      if (mode === 'race' && x > W - 86 && y < 80) pauseGame();
      else if (mode === 'race' && x > W - 172 && x < W - 92 && y < 80) view = view === 'cockpit' ? 'chase' : 'cockpit';
      else if (mode === 'pit' || mode === 'reveal') hit.add('tap');
    });

    /* ================= race setup ================= */
    function newCar(name, col, slot, isPlayer) {
      const row = Math.floor(slot / 2), side = slot % 2 ? 0.45 : -0.45;
      const z = (LINE - 5 - row * 5) * SEG + (slot % 2 ? -SEG * 1.2 : 0);
      return {
        name, col, isPlayer, z, x: side, run: z - LINE * SEG, speed: 0, target: side,
        skill: isPlayer ? 1 : rnd(L.ai[0], L.ai[1]), state: 'run', st: 0, y: 0, vy: 0, vz: 0, rot: 0, vr: 0,
        laps: 0, lapStart: 0, best: null, done: false, doneT: 0, think: rnd(0.5, 2), steer: 0, brake: 0,
        dmg: 0, smoke: 0,
      };
    }
    function newRace() {
      hide();
      cars = [];
      const slots = [0, 1, 2, 3, 4, 5, 6, 7].filter((s) => s !== L.slot);
      RIVALS.forEach(([n, c], i) => cars.push(newCar(n, c, slots[i], false)));
      P = newCar(who === 'coby' ? 'COB' : 'MEL', 'red', L.slot, true);
      Object.assign(P, { boost: 0.6, heat: 0, tyres: 0, fuel: 1, drs: false, drsOn: false, slide: 0, ice: 0,
        shake: 0, fx: null, fxT: 0, flash: 0, back: 0, slow: 0, off: 0, brakeT: 0, boxAsk: false,
        hitList: [], lastPos: 8, lead: false, hadLead: false, leadT: 0, lap: 0, lapT: 0, lastLap: null });
      cars.push(P);
      if (Q.includes('last')) cars.forEach((c) => { c.run += TRACK * (LAPS - 1); c.laps = LAPS - 1; });
      parts = [];
      hazards = [];
      // oil and ice and cones: a few, away from the start
      let tries = 0;
      while (hazards.length < 9 && tries++ < 100) {
        const i = Math.floor(rnd(160, N - 120));
        if (hazards.some((h) => Math.abs(h.i - i) < 60)) continue;
        const kind = pick(['oil', 'ice', 'ice', 'cones']);
        if (kind === 'cones') {
          const x = rnd(-0.6, 0.6);
          for (let k = 0; k < 3; k++) hazards.push({ i: i + k * 2, x: x + (k - 1) * 0.18, kind: 'cone', gone: false });
        } else hazards.push({ i, x: rnd(-0.55, 0.55), kind, gone: false, f: Math.floor(Math.random() * 2) });
      }
      ui = { banner: null, bannerT: 0, lights: 0, flag: null, flagT: 0, cheer: null, cheerT: 0, cheerDur: 0, msg: null, msgT: 0 };
      stats = { bestLap: null, laps: [], hits: 0, cp: [] };
      chaosT = rnd(L.chaos[0], L.chaos[1]) * (Q.includes('chaos') ? 0.25 : 1) + L.calm;
      pit = null;
      raceT = 0; t = 0;
      Object.keys(said).forEach((k) => delete said[k]);
      AU.q = [];
      mode = 'intro';
      if (Q.includes('pit')) {
        mode = 'race'; ui.lights = 7;
        cars.forEach((c) => { c.z += (PIT_IN[0] - 40 - LINE) * SEG; c.run += (PIT_IN[0] - 40 - LINE) * SEG; c.speed = MAXS * 0.6; });
        P.boxAsk = true; P.tyres = 90; P.dmg = 60;
      }
    }

    /* ================= the player ================= */
    const place = () => 1 + cars.filter((c) => c !== P && ahead(c, P)).length;
    function ahead(a, b) {
      if (a.done && b.done) return a.doneT < b.doneT;
      if (a.done !== b.done) return a.done;
      return a.run > b.run;
    }
    function topSpeed() {
      let m = MAXS * (1 - P.dmg * 0.001) * (1 - P.tyres * 0.0012);
      if (P.drsOn) m *= 1.1;
      if (P.boosting) m *= 1.13;
      if (P.dmg >= 85) m *= 0.92;
      return m;
    }
    function updatePlayer(dt) {
      const s = segAt(P.z);
      const go = held.has('gas') || (coarse && !held.has('brake'));
      const brake = held.has('brake');
      const pct = Math.abs(P.speed) / MAXS;
      const grip = (1 - P.tyres * 0.0035) * (P.ice > 0 ? 0.35 : 1);
      // steering
      let st = (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
      if (P.slide > 0) st += Math.sin(clock * 9) * 1.2;
      P.steer = lerp(P.steer, st, clamp(dt * 7, 0, 1));
      const dx = dt * 2.1 * Math.min(1, pct * 1.6) * grip;
      P.x += P.steer * dx * Math.sign(P.speed || 1);
      P.x -= dx * pct * s.curve * L.grip / Math.max(0.5, grip);
      // speed
      const off = Math.abs(P.x) > 1.05;
      if (brake && P.speed > 50) { P.speed -= MAXS * 1.05 * dt; P.brakeT += dt; }
      else if (brake) { P.speed = Math.max(-MAXS * 0.15, P.speed - MAXS * 0.3 * dt); }
      else if (go) { P.speed += MAXS * (P.speed < 0 ? 1 : 0.24 * (1.25 - pct)) * dt; P.brakeT = 0; }
      else { P.speed -= Math.sign(P.speed) * Math.min(Math.abs(P.speed), MAXS * 0.2 * dt); P.brakeT = 0; }
      if (off) {
        if (P.speed > MAXS * 0.45) P.speed -= MAXS * 0.6 * dt;   // the snow slows you, gently
        P.off += dt;
        if (Math.random() < dt * 20 * pct) spark(P.z + 300, P.x, 'dust');
      } else P.off = 0;
      P.speed = Math.min(P.speed, topSpeed());
      P.x = clamp(P.x, -2.4, 2.4);
      // boost (and DRS on the straights)
      P.drs = inDRS(s.i) && !P.drsOn && cars.some((c) => c !== P && c.run > P.run && c.run - P.run < SEG * 7) && raceT > 8;
      if (P.drs) say('drs', { cool: 30 });
      if (!inDRS(s.i) || brake) P.drsOn = false;
      if (hit.has('boost')) { if (P.drs) { P.drsOn = true; P.drs = false; } }
      P.boosting = held.has('boost') && !P.drsOn && P.boost > 0.02 && P.heat < 96 && P.speed > 0;
      if (P.boosting) { P.boost -= dt * 0.22; P.heat += dt * 9; } else { P.boost = Math.min(1, P.boost + dt * 0.03); P.heat = Math.max(0, P.heat - dt * 4); }
      // move
      const before = P.z;
      P.z = wrapZ(P.z + P.speed * dt);
      P.run += P.speed * dt;
      timing(P);
      P.tyres = Math.min(100, P.tyres + (Math.abs(P.speed) * dt / TRACK) * L.wear + (Math.abs(P.steer) > 0.6 && pct > 0.7 ? dt * 0.5 : 0));
      P.fuel = Math.max(0.08, P.fuel - Math.abs(P.speed) * dt / (TRACK * LAPS * 1.15));
      P.hitCD = Math.max(0, (P.hitCD || 0) - dt);
      P.slide = Math.max(0, P.slide - dt); P.ice = Math.max(0, P.ice - dt);
      P.shake = Math.max(0, P.shake - dt * 3); P.flash = Math.max(0, P.flash - dt * 2.5);
      if (P.fxT > 0) { P.fxT -= dt; if (P.fxT <= 0) P.fx = null; }
      if (P.dmg >= 85 && !P.fx) { P.fx = 0; P.fxT = 0.1; }
      // laps
      const lap = Math.floor(P.run / TRACK);
      if (lap > P.laps && P.run > 0) {
        P.laps = lap;
        lapDone(P);
        if (lap >= LAPS) finishRace();
        else if (lap === LAPS - 1) { say('finalLap', { pri: 1, keep: true }); banner(1); ui.flag = 'flag-white'; ui.flagT = 4; }
        else banner(1);
      }
      hitThings(before, s);
    }
    // timing points every 20 sections: the gap is how long after the leader a car passed the same one
    const CP = SEG * 20;
    function timing(c) {
      if (mode !== 'race' && mode !== 'finish' && mode !== 'pit') return;
      const k = Math.floor(Math.max(0, c.run) / CP);
      if (c.cp == null) c.cp = k;
      while (c.cp < k) {
        c.cp++;
        if (stats.cp[c.cp] == null) stats.cp[c.cp] = raceT;
        c.cpT = raceT;
      }
    }
    function lapDone(c) {
      const tm = raceT - c.lapStart;
      c.lapStart = raceT;
      if (c.laps <= 1 && c.isPlayer) { c.lastLap = tm; c.best = tm; stats.laps.push(tm); return; }
      if (c.laps <= 1) { c.best = tm; return; }
      const fastestEver = stats.bestLap == null || tm < stats.bestLap;
      if (c.isPlayer) {
        const pb = c.best == null || tm < c.best;
        stats.laps.push(tm); c.lastLap = tm;
        if (fastestEver) say(who === 'coby' && Math.random() < 0.5 ? 'fastLap2' : 'fastLap', { pri: 1 });
        else if (pb) say('pb', { pri: 2 });
        if (pb) c.best = tm;
      } else if (c.best == null || tm < c.best) c.best = tm;
      if (fastestEver) stats.bestLap = tm;
    }
    function banner(i) { ui.banner = i; ui.bannerT = 1.8; }

    // the player runs into things: other cars, wrecks, the scenery, oil, ice, cones
    function hitThings(before, s) {
      if (Q.includes('god')) return;
      for (const c of cars) {
        if (c === P || c.state === 'fly' && c.y > 260) continue;
        let dz = c.z - P.z;
        if (dz > TRACK / 2) dz -= TRACK; if (dz < -TRACK / 2) dz += TRACK;
        const dx = c.x - P.x;
        if (Math.abs(dz) < SEG * 0.9 && Math.abs(dx) < 0.42) {
          const still = c.state !== 'run' && c.state !== 'limp';
          if (dz > 0 && P.speed > c.speed) {
            // into the back of them
            const hard = still || P.speed - c.speed > MAXS * 0.25;
            P.speed = c.speed * (hard ? 0.5 : 0.85);
            P.z = wrapZ(c.z - SEG * 0.95); P.run -= (SEG * 0.9 - dz);
            if (raceT > L.calm || still) hurt(c.state === 'wreck' ? 9 : hard ? 6 : 3, hard ? 'boom' : 'spark', c);
            if (!still && raceT > L.calm && Math.random() < 0.35) spinOut(c, 0.9);
          } else if (Math.abs(dz) < SEG * 0.5) {
            // side by side: bounce apart
            const push = Math.sign(dx || 1) * (0.44 - Math.abs(dx));
            P.x -= push * 0.6; c.x += push * 0.6;
            P.speed *= 0.93;
            hurt(3, 'spark', c);
          }
        }
      }
      // scenery
      if (Math.abs(P.x) > 1.1) {
        for (let k = 0; k < 2; k++) {
          const sg = segAt(P.z + k * SEG);
          for (const sp of sg.sprites) {
            if (!sp.solid) continue;
            const half = (sp.w / ROAD) * 0.5 * 0.8;
            if (Math.abs(P.x - sp.off) < half + 0.15 && Math.sign(P.x) === Math.sign(sp.off)) {
              const fast = P.speed > MAXS * 0.35;
              P.speed = fast ? MAXS * 0.08 : P.speed * 0.5;
              P.x = sp.off - Math.sign(sp.off) * (half + 0.2);
              if (fast) hurt(6, 'boom', null);
              return;
            }
          }
        }
      }
      // oil, ice, cones
      for (const h of hazards) {
        if (h.gone) continue;
        const hz = h.i * SEG + SEG / 2;
        let dz = hz - P.z;
        if (dz > TRACK / 2) dz -= TRACK; if (dz < -TRACK / 2) dz += TRACK;
        if (dz > 0 && dz < SEG * 22 && P.speed > MAXS * 0.4) say('obstacle', { once: true, pri: 1 });
        if (Math.abs(dz) < SEG * 0.8 && Math.abs(h.x - P.x) < (h.kind === 'cone' ? 0.22 : 0.4)) {
          if (h.kind === 'oil' && P.slide <= 0) { P.slide = 1.3; P.speed *= 0.85; spark(P.z + 300, P.x, 'puff'); }
          if (h.kind === 'ice' && P.ice <= 0) P.ice = 1.2;
          if (h.kind === 'cone') { h.gone = true; hurt(2, null, null); fling(h.i * SEG, h.x, 'cone'); }
        }
      }
    }
    function hurt(n, fx, other) {
      // one knock at a time: pressing against a wreck doesn't keep hurting
      if (P.hitCD > 0) { if (n >= 10) P.speed = Math.min(P.speed, MAXS * 0.1); return; }
      P.hitCD = 0.7;
      LOG.hurt.push(+raceT.toFixed(1));
      if (Q.includes('debug')) (window.__d19hits = window.__d19hits || []).push([+raceT.toFixed(1), n, fx, other ? other.name + ':' + other.state : 'scenery', Math.round(P.speed)]);
      P.dmg = Math.min(100, P.dmg + n * L.dmg);
      P.shake = Math.min(1, P.shake + n / 14);
      P.flash = Math.min(1, n / 12);
      bang(Math.min(1.5, n / 8));
      if (fx === 'spark') { P.fx = 1; P.fxT = 0.35; spark(P.z + 250, P.x + (other ? (other.x - P.x) / 2 : 0), 'sparks'); }
      if (fx === 'boom') { P.fx = 2; P.fxT = 0.45; spark(P.z + 300, P.x, 'boom'); fling(P.z + 300, P.x, 'bit'); }
      if (n < 3) return;
      P.hitList = P.hitList.filter((x) => clock - x < 25).concat(clock);
      stats.hits++;
      const k = P.hitList.length;
      if (k >= 3) say('multi', { pri: 1, cool: 40 });
      else if (k === 2 && who === 'coby') say('collide2', { pri: 1, cool: 60 });
      else say('collide', { pri: 1, cool: 12 });
      if (P.dmg >= 55 && !said.major) { say('major', { pri: 0, keep: true }); say('careful', { pri: 1 }); }
      else if (P.dmg >= 25 && !said.minor) say('minor', { pri: 1 });
    }

    /* ================= the other cars & the chaos ================= */
    function spinOut(c, s) { if (c.state === 'run' || c.state === 'limp') { LOG.crash.push(['spin', +raceT.toFixed(1)]); c.state = 'spin'; c.st = s || 1.4; c.vr = (Math.random() < 0.5 ? -1 : 1) * rnd(8, 13); } }
    function launch(c, vz, vy) {
      LOG.crash.push(['fly', +raceT.toFixed(1)]);
      c.state = 'fly'; c.y = 1; c.vy = vy || rnd(5200, 6200); c.vz = vz; c.vr = (Math.random() < 0.5 ? -1 : 1) * rnd(4, 8);
      spark(c.z, c.x, 'boom'); fling(c.z, c.x, 'bit'); fling(c.z, c.x, 'bit');
      bang(1.2);
      ui.flag = 'flag-yellow'; ui.flagT = 6;
    }
    function updateCars(dt) {
      for (const c of cars) {
        if (c === P) continue;
        const s = segAt(c.z);
        if (c.state === 'fly') {
          c.vy -= GRAV * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
          const mv = c.vz * dt;
          c.z = wrapZ(c.z + mv); if (!c.ghost) c.run += mv;
          if (Math.random() < dt * 14) spark(c.z, c.x, 'smoke', c.y);
          if (c.y <= 0 && c.vy < 0) {
            c.y = 0; c.state = 'wreck'; c.st = rnd(2.2, 3.2); c.speed = 0; c.smoke = 8; c.rot = 0;
            c.slideTo = (c.x >= P.x ? 1 : -1) * rnd(0.8, 1.0);   // it tumbles off to the side, out of your way
            spark(c.z, c.x, 'boom'); fling(c.z, c.x, 'bit'); bang(1.4);
            // landing on the player
            let dz = c.z - P.z; if (dz > TRACK / 2) dz -= TRACK; if (dz < -TRACK / 2) dz += TRACK;
            if (mode === 'race' && Math.abs(dz) < SEG * 1.1 && Math.abs(c.x - P.x) < 0.5) hurt(11, 'boom', c);
            else if (mode === 'race' && Math.abs(dz) < SEG * 25) say('careful', { pri: 1, cool: 25 });
          }
          continue;
        }
        if (c.state === 'wreck') {
          c.st -= dt; c.speed = 0;
          if (c.slideTo != null) c.x = lerp(c.x, c.slideTo, clamp(dt * 3, 0, 1));
          if (c.st <= 0) { c.state = 'limp'; c.st = 7; if (c.ghost) { c.z = wrapZ(c.z - c.ghost); c.ghost = 0; } }
        } else if (c.state === 'spin') {
          c.st -= dt; c.rot += c.vr * dt; c.speed *= Math.max(0, 1 - 1.6 * dt);
          c.x += Math.sin(c.rot * 0.5) * dt * 0.6;
          if (Math.random() < dt * 10) spark(c.z, c.x, 'puff');
          if (c.st <= 0) { c.state = 'run'; c.rot = 0; c.smoke = 3; if (c.ghost) { c.z = wrapZ(c.z - c.ghost); c.ghost = 0; } }
        } else {
          // driving: pick a lane, slow for bends, keep away from the car in front
          if (c.state === 'limp') { c.st -= dt; if (c.st <= 0) c.state = 'run'; }
          c.think -= dt;
          if (c.think <= 0) { c.think = rnd(1.5, 4); c.target = pick([-0.6, -0.3, 0, 0.3, 0.6]); }
          let bend = 0;
          for (let k = 0; k < 30; k += 5) bend = Math.max(bend, Math.abs(segAt(c.z + k * SEG).curve));
          const want = MAXS * c.skill * (1 - Math.max(0, bend - 2) * 0.055) * (c.state === 'limp' ? 0.7 : 1) * (c.laps >= LAPS ? 0.6 : 1);
          c.speed += clamp(want - c.speed, -MAXS * 0.8 * dt, MAXS * 0.22 * dt);
          for (const o of cars) {
            if (o === c) continue;
            let dz = o.z - c.z; if (dz < -TRACK / 2) dz += TRACK; if (dz > TRACK / 2) dz -= TRACK;
            if (dz > 0 && dz < SEG * 6 && Math.abs(o.x - c.x) < 0.45) {
              if (o.state !== 'run' && o.state !== 'limp') c.target = o.x > 0 ? -0.65 : 0.65;
              else if (c.speed > o.speed) {
                c.target = clamp(o.x + (o.x > c.x ? -0.6 : 0.6), -0.8, 0.8);
                if (dz < SEG * 2.5 && Math.abs(o.x - c.x) < 0.35) c.speed = Math.min(c.speed, o.speed + 300);
              }
            }
          }
          c.x = lerp(c.x, c.target, clamp(dt * 0.9, 0, 1));
        }
        c.smoke = Math.max(0, c.smoke - dt);
        c.z = wrapZ(c.z + c.speed * dt);
        c.run += c.speed * dt;
        timing(c);
        const lap = Math.floor(c.run / TRACK);
        if (lap > c.laps && c.run > 0) {
          c.laps = lap; lapDone(c);
          if (lap >= LAPS && !c.done) { c.done = true; c.doneT = raceT; }
        }
      }
      // cars bumping cars
      const live = cars.filter((c) => c !== P && c.state !== 'fly');
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i], b = live[j];
          let dz = b.z - a.z; if (dz > TRACK / 2) dz -= TRACK; if (dz < -TRACK / 2) dz += TRACK;
          if (Math.abs(dz) > SEG * 0.8 || Math.abs(a.x - b.x) > 0.38) continue;
          const [back, front] = dz > 0 ? [a, b] : [b, a];
          const wild = raceT > L.calm && (front.state === 'wreck' || back.speed > front.speed + 2500) && Math.random() < 0.35 * L.front;
          if (!wild) {
            // a nudge: the one behind lifts off and they ease apart
            const p = Math.sign(a.x - b.x || 1) * 0.06; a.x += p; b.x -= p;
            back.speed = Math.min(back.speed, front.speed * 0.97);
            continue;
          }
          crash(back, front);
        }
      }
      // the chaos clock: something happens every so often, near enough to see
      chaosT -= dt;
      if (chaosT <= 0 && mode === 'race' && raceT > 6) {
        chaosT = rnd(L.chaos[0], L.chaos[1]) * (Q.includes('chaos') ? 0.3 : 1);
        chaos();
      }
    }
    function crash(back, front) {
      spark(front.z - SEG * 0.3, (back.x + front.x) / 2, 'sparks');
      fling(front.z, front.x, 'bit');
      back.speed *= 0.55;
      if (front.state === 'wreck') { spinOut(back, 1.2); return; }
      const roll = Math.random();
      if (roll < 0.3) launch(front, front.speed * 0.4);
      else spinOut(front, rnd(1.2, 1.8));
      if (Math.random() < 0.4) spinOut(back, 1);
      near(front, 'careful');
    }
    function near(c, line) {
      let dz = c.z - P.z; if (dz > TRACK / 2) dz -= TRACK; if (dz < -TRACK / 2) dz += TRACK;
      if (dz > -SEG * 4 && dz < SEG * 30) { say(line, { pri: 1, cool: 25 }); ui.flag = 'flag-yellow'; ui.flagT = 5; }
    }
    function rel(c) { let dz = c.z - P.z; if (dz > TRACK / 2) dz -= TRACK; if (dz < -TRACK / 2) dz += TRACK; return dz; }
    // put a car somewhere near you for a stunt, without changing the race order: it only looks
    // moved (ghost) until it has crashed, then it goes back to where it really is
    function bring(c, dz) {
      const d = dz - rel(c);
      c.z = wrapZ(c.z + d);
      c.ghost = (c.ghost || 0) + d;
    }
    function chaos() {
      if (P.speed < MAXS * 0.4) { chaosT = 3; return; }
      const running = cars.filter((c) => c !== P && c.state === 'run' && !c.ghost);
      if (running.length < 2) return;
      const byDist = (list) => list.slice().sort((a, b) => Math.abs(rel(a)) - Math.abs(rel(b)));
      const behind = byDist(running.filter((c) => rel(c) < 0));
      const ahead = byDist(running.filter((c) => rel(c) > 0));
      const r = Math.random();
      // front: how often the crashes up ahead go ahead (Coby's are a bit rarer); the ones
      // from behind, over your head, are left as they are
      if (r >= 0.4 && Math.random() > L.front) return;
      if (r < 0.4 && behind.length) {
        // one comes over the top of you
        const c = behind[0];
        if (rel(c) < -SEG * 9) bring(c, -SEG * 3);
        c.x = P.x + rnd(-0.2, 0.2);
        launch(c, P.speed + rnd(3800, 4600), rnd(5600, 6400));
        say('careful', { pri: 0, cool: 15 });
      } else if (r < 0.75) {
        // one up ahead is launched back towards you, over your head, and another spins
        const c = ahead[0] || behind[0];
        if (rel(c) < SEG * 13 || rel(c) > SEG * 30) bring(c, SEG * 18);
        c.x = P.x + rnd(-0.25, 0.25);
        launch(c, P.speed * 0.3, rnd(5600, 6300));
        const o = running.find((x) => x !== c);
        if (o) { if (Math.abs(rel(o) - rel(c)) > SEG * 6) bring(o, rel(c) + SEG * 3); o.x = -c.x * 0.6; spinOut(o, 1.8); }
        say('careful', { pri: 0, cool: 15 });
      } else {
        // two bump each other up ahead
        const [c, o] = ahead.length >= 2 ? ahead : byDist(running);
        if (rel(c) < SEG * 10 || rel(c) > SEG * 35) bring(c, SEG * 20);
        bring(o, rel(c) - SEG * 0.5);
        o.x = c.x;
        crash(o, c);
        if (o.state === 'run') spinOut(o, 1.2);   // both go round, so both get put back
        if (c.state === 'run') spinOut(c, 1.4);
      }
    }

    /* ================= particles ================= */
    function spark(z, x, kind, y) {
      parts.push({ z: wrapZ(z), x: x + rnd(-0.1, 0.1), y: y || 0, kind, t: 0,
        life: kind === 'boom' ? 0.9 : kind === 'smoke' ? 1.2 : kind === 'dust' ? 0.7 : 0.5,
        vx: rnd(-0.2, 0.2), vy: kind === 'smoke' ? 400 : 0, vz: 0, rot: 0, vr: 0 });
    }
    function fling(z, x, kind) {
      const n = kind === 'cone' ? 1 : 3;
      for (let i = 0; i < n; i++) {
        parts.push({ z: wrapZ(z), x, y: 50, kind, t: 0, life: 1.4, f: Math.floor(Math.random() * 7),
          vx: rnd(-1.2, 1.2), vy: rnd(2500, 4500), vz: rnd(-3000, 2000), rot: 0, vr: rnd(-10, 10) });
      }
    }
    function updateParts(dt) {
      for (const p of parts) {
        p.t += dt;
        if (p.kind === 'bit' || p.kind === 'cone') {
          p.vy -= GRAV * 0.8 * dt; p.y = Math.max(0, p.y + p.vy * dt); p.x += p.vx * dt; p.z = wrapZ(p.z + p.vz * dt); p.rot += p.vr * dt;
          if (p.y === 0) { p.vy = Math.abs(p.vy) * 0.3; p.vx *= 0.6; p.vz *= 0.6; p.vr *= 0.5; }
        } else { p.y += p.vy * dt; p.x += p.vx * dt; }
      }
      parts = parts.filter((p) => p.t < p.life);
    }

    /* ================= radio triggers ================= */
    function callouts(dt) {
      const pos = place();
      if (raceT > 6) {
        if (pos < P.lastPos) {
          if (pos === 1) {
            if (P.hadLead) say('regainLead', { pri: 1, cool: 20 }); else say('husband', { pri: 1, cool: 40 });
            cheerUp('sign');
          } else say(Math.random() < 0.5 ? 'overtake' : 'clear', { pri: 2, cool: 8 });
        } else if (pos > P.lastPos && !pit) {
          if (P.lastPos === 1) { say('losingLead', { pri: 1, cool: 25 }); cheerUp('sad'); }
          else say(who === 'coby' && Math.random() < 0.45 ? 'comeon' : 'lostPos', { pri: 2, cool: 10 });
        }
      }
      if (pos === 1) { P.hadLead = true; P.leadT += dt; if (P.leadT > 14) { say('leading', { cool: 60 }); P.leadT = -999; } } else P.leadT = 0;
      P.lastPos = pos;
      // around you
      let beside = null, behind = null;
      for (const c of cars) {
        if (c === P || c.state === 'fly') continue;
        const dz = rel(c);
        if (Math.abs(dz) < SEG * 1.2 && Math.abs(c.x - P.x) < 0.9) beside = c;
        else if (dz < -SEG * 1.2 && dz > -SEG * 5 && c.speed > P.speed + 300) behind = c;
      }
      if (beside && P.speed > MAXS * 0.4) {
        P.besideT = (P.besideT || 0) + dt;
        if (P.besideT > 0.7) say(Math.random() < 0.4 ? 'side' : beside.x < P.x ? 'left' : 'right', { pri: 3, cool: 14 });
      } else {
        if (P.besideT > 1.4) say('clear', { pri: 3, cool: 14 });
        P.besideT = 0;
      }
      if (behind) say('approach', { pri: 3, cool: 25 });
      // driving
      const pct = P.speed / MAXS;
      if (P.speed < -200) { P.back += dt; if (P.back > 1.2) say('backwards', { pri: 1, cool: 30 }); } else P.back = 0;
      if (pct < 0.3 && pct >= 0 && raceT > 10) { P.slow += dt; if (P.slow > 5) say('slow', { cool: 40 }); } else P.slow = 0;
      if (P.off > 0.6) say('offTrack', { pri: 2, cool: 25 });
      if (P.brakeT > 1.6 && pct < 0.45) say('overBrake', { cool: 50 });
      let bend = 0;
      for (let k = 12; k < 30; k += 3) bend = Math.max(bend, Math.abs(segAt(P.z + k * SEG).curve));
      if (bend >= 5 && pct > 0.8) say('brakeZone', { cool: 45 });
      const here = Math.abs(segAt(P.z).curve);
      if (here >= 2.5) { P.inBend = true; P.bendClean = (P.bendClean !== false) && P.off === 0 && pct > 0.62; }
      else if (P.inBend) { if (P.bendClean) say('corner', { cool: 40 }); P.inBend = false; P.bendClean = true; }
      // the car
      if (P.tyres > 85) { say('tyresCrit', { pri: 1, once: true, keep: true }); }
      else if (P.tyres > 60) say('tyres', { once: true });
      if (P.heat > 85) say('hot', { cool: 30 });
      if ((P.tyres > 85 || P.dmg >= 55) && !said.boxCall) { say('boxCall', { pri: 1, keep: true }); }
    }

    // the one cheering: Melka for Coby (with her voice), Coby for Melka (just waving)
    function cheerUp(kind, dur) {
      ui.cheer = kind; ui.cheerT = dur || 2.6; ui.cheerDur = ui.cheerT;
    }

    /* ================= the pit stop ================= */
    function startPit() {
      mode = 'pit';
      engine(false);
      pit = { phase: 'in', t: 0, total: 0, pos: 0, wheels: [], pen: 0, msg: null, face: 0 };
      say(who === 'coby' ? 'pitEnter' : 'pitLane', { pri: 0, keep: true });
      say('marks', { pri: 0, keep: true });
      const keys = ['left', 'right', 'gas', 'brake'];
      for (let i = 0; i < 4; i++) pit.wheels.push({ key: pick(keys), done: false });
    }
    function updatePit(dt) {
      pit.t += dt; pit.total += dt;
      const anyKey = (k) => hit.has(k) || hit.has('tap');
      if (pit.phase === 'in') {
        // the car rolls towards the box: stop it on the marks
        pit.pos = Math.min(1.25, pit.pos + dt * 0.55);
        if (anyKey('brake') || anyKey('boost') || pit.pos >= 1.25) {
          const miss = Math.abs(pit.pos - 1);
          pit.pen += miss * 3;
          pit.face = miss < 0.08 ? 2 : miss < 0.2 ? 0 : 5;
          pit.msg = miss < 0.08 ? 'Perfect!' : miss < 0.2 ? 'Good' : 'Missed the marks';
          pit.phase = 'tyres'; pit.t = 0;
          say('stopped', { pri: 0, keep: true });
        }
      } else if (pit.phase === 'tyres') {
        const w = pit.wheels.find((x) => !x.done);
        if (w) {
          for (const k of ['left', 'right', 'gas', 'brake']) {
            if (!hit.has(k)) continue;
            if (k === w.key) { w.done = true; bang(0.25); pit.face = 3; }
            else { pit.pen += 0.5; pit.face = 6; }
          }
          if (hit.has('tap')) { w.done = true; pit.pen += 0.2; }
        } else if (pit.t > 0.3) {
          pit.phase = 'go'; pit.t = 0; pit.wait = rnd(0.7, 1.4);
          say('tyresOn', { pri: 0, keep: true });
        }
      } else if (pit.phase === 'go') {
        if (pit.t > pit.wait) {
          if (anyKey('gas') || anyKey('boost')) leavePit();
        } else if (hit.has('gas')) { pit.pen += 0.5; pit.face = 6; pit.msg = 'Wait for GO!'; }
      }
    }
    function leavePit() {
      const tm = pit.total + pit.pen;
      say('pitGo', { pri: 0, keep: true });
      if (tm < 6.5) say('pitGreat', { pri: 1 });
      else if (tm > 10) say('slowPit', { pri: 1 });
      // the stop itself costs this long: the others keep racing
      const skip = Math.max(0, pit.pen) * 0.8;
      cars.forEach((c) => { if (c !== P && c.state !== 'fly') { c.z = wrapZ(c.z + c.speed * skip); c.run += c.speed * skip; } });
      const to = (LINE + 14) * SEG;
      let jump = to - P.z; if (jump < 0) jump += TRACK;
      P.z = wrapZ(to); P.run += jump;
      const lap = Math.floor(P.run / TRACK);
      if (lap > P.laps) { P.laps = lap; lapDone(P); if (lap >= LAPS) { finishRace(); return; } if (lap === LAPS - 1) say('finalLap', { pri: 1, keep: true }); }
      P.x = 0.75; P.speed = MAXS * 0.25;
      P.tyres = 0; P.dmg = 0; P.heat = 0; P.fuel = 1; P.boxAsk = false; P.fx = null;
      delete said.tyres; delete said.tyresCrit; delete said.minor; delete said.major; delete said.boxCall;
      pit = null;
      mode = 'race';
    }

    /* ================= the finish ================= */
    function finishRace() {
      P.done = true; P.doneT = raceT;
      mode = 'finish'; t = 0;
      banner(2);
      ui.flag = 'flag-chequer'; ui.flagT = 99;
      const pos = place();
      endInfo = { pos, pass: pos <= 3 };
      if (pos === 1) say('xmasWin', { pri: 0, keep: true });
      else if (pos <= 3) say(who === 'coby' ? 'victory' : 'excellent', { pri: 0, keep: true });
      else say('defeat', { pri: 0, keep: true });
    }
    function endScreen() {
      mode = 'end'; t = 0;
      engine(false);
      const { pos, pass } = endInfo;
      const nth = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][pos];
      const nodes = [A.el('div', 'gp-big', pass ? (pos === 1 ? 'You won!' : 'On the podium!') : 'You finished ' + nth)];
      if (stats.bestLap != null && P.best != null) nodes.push(A.el('p', 'gp-score', 'Best lap ' + fmt(P.best)));
      if (!pass) nodes.push(A.el('p', 'gp-story', 'Finish in the top three to open the door.'));
      nodes.push(A.el('div', 'gp-btns'));
      show('end ' + (pass ? 'win' : 'lose'), nodes);
      over.querySelector('.gp-btns').append(
        button(pass ? 'Race again' : 'Try again', newRace),
        button('Pick a driver', selectScreen, 'alt'),
        button('Back to the calendar', () => A.close(), 'alt'),
      );
      if (pass) A.celebrate(4000);
    }
    const fmt = (s) => { if (s == null) return '--:--.---'; const m = Math.floor(s / 60); const r = s - m * 60; return String(m).padStart(2, '0') + ':' + r.toFixed(3).padStart(6, '0'); };

    /* ================= drawing: the world ================= */
    function project(p, cx, cy, cz, camZ) {
      p.cz = p.wz - cz;
      p.s = DEPTH / p.cz;
      p.sx = W / 2 + p.s * (p.wx - cx) * W / 2;
      p.sy = camZ - p.s * (p.wy - cy) * H / 2;
      p.sw = p.s * ROAD * W / 2;
    }
    function poly(x1, y1, x2, y2, x3, y3, x4, y4, col) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
    }
    const COL = {
      snow: ['#eef3f9', '#dfe7f1'], road: ['#5a5d63', '#53565c'], rubber: ['#4d5056', '#484b51'], kerb: ['#d8352f', '#f4f2ee'], lane: '#eceae4', fog: '#dce7f2',
    };
    function drawSegment(s, p1, p2, fog) {
      const r1 = p1.sw / 6, r2 = p2.sw / 6;
      const k = s.dark ? 1 : 0;
      ctx.fillStyle = COL.snow[k];
      ctx.fillRect(0, p2.sy, W, p1.sy - p2.sy + 1);
      poly(p1.sx - p1.sw - r1, p1.sy, p1.sx - p1.sw, p1.sy, p2.sx - p2.sw, p2.sy, p2.sx - p2.sw - r2, p2.sy, COL.kerb[k]);
      poly(p1.sx + p1.sw + r1, p1.sy, p1.sx + p1.sw, p1.sy, p2.sx + p2.sw, p2.sy, p2.sx + p2.sw + r2, p2.sy, COL.kerb[k]);
      const line = s.i === LINE || s.i === LINE + 1;
      if (line) {
        // the chequered line
        const cols = 14;
        for (let c = 0; c < cols; c++) {
          const a = -1 + 2 * c / cols, b = -1 + 2 * (c + 1) / cols;
          poly(p1.sx + p1.sw * a, p1.sy, p1.sx + p1.sw * b, p1.sy, p2.sx + p2.sw * b, p2.sy, p2.sx + p2.sw * a, p2.sy,
            (c + s.i) % 2 ? '#111' : '#f4f2ee');
        }
      } else {
        poly(p1.sx - p1.sw, p1.sy, p1.sx + p1.sw, p1.sy, p2.sx + p2.sw, p2.sy, p2.sx - p2.sw, p2.sy, COL.road[k]);
        // the rubbered-in racing line, a little darker down the middle
        poly(p1.sx - p1.sw * 0.42, p1.sy, p1.sx + p1.sw * 0.42, p1.sy, p2.sx + p2.sw * 0.42, p2.sy, p2.sx - p2.sw * 0.42, p2.sy, COL.rubber[k]);
        // a thin white line along each edge
        const e1 = p1.sw / 60, e2 = p2.sw / 60;
        for (const f of [-1, 1]) poly(p1.sx + f * (p1.sw - e1 * 2), p1.sy, p1.sx + f * (p1.sw - e1 * 4), p1.sy, p2.sx + f * (p2.sw - e2 * 4), p2.sy, p2.sx + f * (p2.sw - e2 * 2), p2.sy, COL.lane);
        if (!s.dark) {
          const l1 = p1.sw / 40, l2 = p2.sw / 40;
          for (const f of [-1 / 3, 1 / 3]) {
            poly(p1.sx + p1.sw * f * 2 - l1, p1.sy, p1.sx + p1.sw * f * 2 + l1, p1.sy, p2.sx + p2.sw * f * 2 + l2, p2.sy, p2.sx + p2.sw * f * 2 - l2, p2.sy, COL.lane);
          }
        }
        // the grid boxes
        if (s.i < LINE && s.i > LINE - 30 && (LINE - s.i) % 5 === 0) {
          for (const f of [-0.45, 0.45]) {
            const a = f - 0.2, b = f + 0.2;
            poly(p1.sx + p1.sw * a, p1.sy, p1.sx + p1.sw * b, p1.sy, p2.sx + p2.sw * b, p2.sy, p2.sx + p2.sw * a, p2.sy, '#f4f2ee');
          }
        }
      }
      if (fog < 1) { ctx.globalAlpha = 1 - fog; ctx.fillStyle = COL.fog; ctx.fillRect(0, p2.sy, W, p1.sy - p2.sy + 1); ctx.globalAlpha = 1; }
    }

    let skyX = 0;
    function drawBackground(hz, camY) {
      const g = ctx.createLinearGradient(0, 0, 0, hz + 40);
      g.addColorStop(0, '#1d63d6'); g.addColorStop(0.6, '#3d8ff0'); g.addColorStop(1, '#a9d2ff');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 60);
      ctx.fillStyle = COL.snow[0]; ctx.fillRect(0, hz, W, H - hz);
      const lift = clamp(-camY / 120, -30, 40);
      layer('clouds', skyX * 0.15, hz - 250 + lift * 0.2, 1.3, 0.95);
      layer('mount', skyX * 0.3, hz + 8 + lift * 0.4, 2.2);
      layer('mount2', skyX * 0.45, hz + 10 + lift * 0.6, 2.0);
      layer('hills', skyX * 0.6, hz + 14 + lift * 0.8, 2.0);
      layer('treeline', skyX * 0.8, hz + 16 + lift, 1.7);
    }
    function layer(name, off, bottom, sc, alpha) {
      const a = AT[name];
      if (!a || !ready(name)) return;
      const w = a.w * sc, h = a.h * sc;
      let x = -(((off % w) + w) % w);
      if (alpha) ctx.globalAlpha = alpha;
      for (; x < W; x += w - 1) ctx.drawImage(IMG[name], 0, 0, a.w, a.h, x, bottom - h, w, h);
      ctx.globalAlpha = 1;
    }

    // a car: which frame for how it's going
    function carFrame(c, steer) {
      if (c.state === 'wreck') return 6;
      if (c.smoke > 0 || c.state === 'limp') return 5;
      if (c.brake > 0.2) return 4;
      const a = Math.abs(steer);
      return a > 0.6 ? 2 : a > 0.25 ? 1 : (Math.floor(clock * 12 + c.x * 5) % 2 ? 3 : 0);
    }

    function drawWorld() {
      const cock = view === 'cockpit';
      const camH = cock ? 760 : 1100;
      const back = cock ? SEG * 0.3 : SEG * 4.6;
      const camZ = wrapZ(P.z - back);
      const base = segAt(camZ);
      const bp = (camZ % SEG) / SEG;
      const ps = segAt(P.z), pp = (P.z % SEG) / SEG;
      const pY = lerp(ps.p1.wy, ps.p2.wy, pp);
      const camY = pY + camH;
      const hz = cock ? HZ : HZ + 40;
      const shake = P.shake * 14;
      ctx.save();
      if (shake) ctx.translate(rnd(-shake, shake), rnd(-shake, shake));
      drawBackground(hz, pY);
      let x = 0, dx = -base.curve * bp, maxy = H;
      const camX = P.x * ROAD;
      const list = [];
      for (let n = 0; n < DRAW; n++) {
        const s = segs[(base.i + n) % N];
        const loop = s.i < base.i ? TRACK : 0;
        s.p1.wx = 0; s.p2.wx = 0;
        project(s.p1, camX - x, camY, camZ - loop, hz);
        project(s.p2, camX - x - dx, camY, camZ - loop, hz);
        s.cx1 = x; s.cx2 = x + dx;
        x += dx; dx += s.curve;
        s.clip = maxy;
        s.vis = !(s.p1.cz <= DEPTH || s.p2.sy >= s.p1.sy || s.p2.sy >= maxy);
        list.push(s);
        if (!s.vis) continue;
        const fog = 1 / Math.pow(Math.E, Math.pow(n / DRAW, 2) * 2.2);
        drawSegment(s, s.p1, s.p2, fog);
        maxy = s.p1.sy > maxy ? maxy : s.p2.sy;
      }
      // spills first: they lie flat, under everything else
      for (let n = list.length - 1; n > 0; n--) {
        const s = list[n];
        if (s.p1.cz <= DEPTH) continue;
        for (const h of hazards) if (!h.gone && h.i === s.i && h.kind !== 'cone') decal(h.kind, h.f, s, 4, h.x, 1400);
      }
      // what's on each segment, far to near
      for (let n = list.length - 1; n > 0; n--) {
        const s = list[n];
        if (s.p1.cz <= DEPTH) continue;
        const sc = s.p1.s, k = W / 2;
        for (const sp of s.sprites) {
          const w = sp.w * sc * k;
          if (w < 2) continue;
          const sx = s.p1.sx + sc * sp.off * ROAD * k;
          if (sx + w < -50 || sx - w > W + 50) continue;
          const flip = sp.name === 'chevron' && sp.off > 0;
          if (sp.name === 'pitbox' && sp.off === 0) { fr(sp.name, sp.f, sx, s.p1.sy, w, { clip: s.clip }); continue; }
          fr(sp.name, sp.f, sx, s.p1.sy, w, { clip: s.clip, flip });
        }
        // the gantry over the line
        if (s.i === LINE + 2) {
          const w = 5600 * sc * k;
          const lf = mode === 'intro' ? ui.lights : 7;
          fr('gantry', lf, s.p1.sx, s.p1.sy, w, { clip: s.clip });
        }
        // hazards
        for (const h of hazards) {
          if (h.gone || h.i !== s.i) continue;
          const sx = s.p1.sx + sc * h.x * ROAD * k;
          if (h.kind === 'cone') fr('prop', 12, sx, s.p1.sy, 260 * sc * k, { clip: s.clip });
        }
        // the cheerleader by the line
        if (s.i === LINE + 6) drawFan(s.p1.sx + sc * 1.55 * ROAD * k, s.p1.sy, 420 * sc * k, s.clip);
        // cars and bits
        if (n < 150) {
          for (const c of s.cars) drawCar(c, s, sc, k);
          for (const p of s.parts) drawPart(p, s, sc, k);
        }
      }
      // the player's car (chase view)
      if (!cock) {
        const w = 760 * (DEPTH / back) * W / 2;
        const f = P.speed > 50 && held.has('brake') ? 4 : P.dmg >= 55 ? 5 : Math.abs(P.steer) > 0.6 ? 2 : Math.abs(P.steer) > 0.25 ? 1 : 0;
        const y = H - 40 + Math.sin(clock * 30) * (P.speed > 100 ? 1.5 : 0);
        fr('car-red', f, W / 2, y, w, { flip: P.steer < -0.25 });
      }
      ctx.restore();
      return { hz, shake };
    }

    // cars and particles are sorted onto segments each frame
    const touched = [];
    function sortOntoSegments() {
      for (const s of touched) { s.cars.length = 0; s.parts.length = 0; }
      touched.length = 0;
      for (const c of cars) {
        if (c === P) continue;
        const s = segAt(c.z);
        if (!s.parts) s.parts = [];
        s.cars.push(c); touched.push(s);
      }
      for (const p of parts) {
        const s = segAt(p.z);
        if (!s.parts) s.parts = [];
        s.parts.push(p); touched.push(s);
      }
      for (const s of segs) if (!s.parts) s.parts = [];
    }

    function drawCar(c, s, sc, k) {
      const pc = (c.z % SEG) / SEG;
      const sx = lerp(s.p1.sx, s.p2.sx, pc) + lerp(s.p1.s, s.p2.s, pc) * c.x * ROAD * k;
      const sy = lerp(s.p1.sy, s.p2.sy, pc);
      const ss = lerp(s.p1.s, s.p2.s, pc);
      const strip0 = 'car-' + c.col;
      const w = 900 * ss * k * (AT[strip0] ? AT[strip0].w / 190 : 1);
      if (w < 3 || w > W * 1.3 || sx < -w || sx > W + w) return;
      const steer = clamp((c.target - c.x) * 3 + s.curve * 0.2, -1, 1);
      const strip = 'car-' + c.col;
      if (c.state === 'fly') {
        const lift = c.y * ss * H / 2;
        // the shadow, then the car up in the air, turning over
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#123';
        ctx.beginPath(); ctx.ellipse(sx, sy - 2, w * 0.45, w * 0.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        fr(strip, 0, sx, sy - lift - w * 0.25, w, { rot: c.rot });
        return;
      }
      if (c.state === 'spin') {
        if (c.col === 'red') { fr('spin', Math.floor(c.rot * 1.3), sx, sy, w * AT.spin.w / AT[strip].w * 190 / 160, { clip: s.clip }); return; }
        fr(strip, 1 + (Math.floor(c.rot * 2) % 2), sx, sy - w * 0.2, w, { rot: Math.sin(c.rot) * 0.5, flip: Math.cos(c.rot) < 0 });
        return;
      }
      c.brake = c.state === 'run' && c.speed < MAXS * c.skill * 0.75 ? 1 : 0;
      fr(strip, carFrame(c, steer), sx, sy, w, { clip: s.clip, flip: steer < -0.25 });
    }
    function drawPart(p, s, sc, k) {
      const sx = s.p1.sx + sc * p.x * ROAD * k;
      const sy = s.p1.sy - p.y * sc * H / 2;
      const q = p.t / p.life;
      if (p.kind === 'bit') { fr('bits', p.f, sx, sy, 220 * sc * k, { rot: p.rot }); return; }
      if (p.kind === 'cone') { fr('prop', 12, sx, sy, 260 * sc * k, { rot: p.rot }); return; }
      const strip = { sparks: 'fx-sparks', boom: 'fx-boom', smoke: 'fx-smoke', dust: 'fx-dust', puff: 'fx-smoke' }[p.kind];
      const n = AT[strip] ? AT[strip].n : 1;
      const size = { sparks: 600, boom: 1300, smoke: 700, dust: 650, puff: 500 }[p.kind];
      fr(strip, Math.min(n - 1, Math.floor(q * n)), sx, sy, size * sc * k);
    }

    function drawFan(x, y, w, clip) {
      const name = who === 'coby' ? 'cheer-melka' : 'cheer-coby';
      let f = 4;
      if (ui.cheer === 'sad') f = 4;
      else if (ui.cheer === 'sign' || P.lastPos === 1) f = 15;
      else f = [5, 6, 8, 6][Math.floor(clock * 4) % 4];
      fr(name, f, x, y, w, { clip, shade: true });
    }

    /* ================= drawing: cockpit & HUD ================= */
    function drawCockpit() {
      // every cockpit strip drawn at the same size per pixel of her art
      const px = 1060 / 366, steer = P.steer;
      const y = H + 64 + (P.speed > 100 ? Math.sin(clock * 37) * 1.5 : 0);
      const cp = (name, f) => fr(name, f, W / 2, y, AT[name].w * px);
      if (P.fx != null && P.fxT > 0) { cp('cock-fx', P.fx); return; }
      const a = Math.abs(steer);
      if (a > 0.2) { cp(steer < 0 ? 'cock-left' : 'cock-right', a > 0.75 ? 2 : a > 0.45 ? 1 : 0); return; }
      if (P.dmg >= 85) cp('cock-dmg', 3);
      else if (P.dmg >= 70) cp('cock-dmg', 2);
      else if (P.dmg >= 55) cp('cock-dmg', 1);
      else if (P.dmg >= 25) cp('cock-dmg', 0);
      else cp('cock', Math.floor(clock * (P.speed > 100 ? 16 : 3)) % 4);
    }

    function needle(cx, cy, r, v, a0, a1) {
      const a = lerp(a0, a1, clamp(v, 0, 1));
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.fillStyle = '#ff4a2a'; ctx.strokeStyle = '#2a0c06'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -r); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ff4a2a'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#2a0c06'; ctx.stroke();
    }

    function drawHUD() {
      const pos = place();
      // position and lap, top left
      fr('hud-pos', 0, 120, 70, 210);
      text(pos + '/' + cars.length, 120, 98, 40, '#ffd23c', 'center', { stroke: false });
      const lapN = clamp(P.laps + 1, 1, LAPS);
      fr('hud-lap', 0, 338, 70, 210);
      text(lapN + '/' + LAPS, 338, 98, 40, '#ffd23c', 'center', { stroke: false });
      // the times, top right
      const tx = W - 410;
      fr('hud-timer', 0, tx, 72, 330);
      text(fmt(raceT - P.lapStart), tx + 40, 52, 30, '#fff', 'center', { stroke: false });
      text(fmt(P.best), tx + 72, 98, 26, '#fff', 'center', { stroke: false });
      // pause and camera buttons
      fr('hud-icons', 2, W - 46, 42, 64);
      rr(W - 168, 12, 70, 60, 12, '#1d1f24', '#cfd3da', 3);
      text(view === 'cockpit' ? '🎥' : '🏎', W - 133, 43, 26, '#fff', 'center', { stroke: false, italic: false });
      // the leaderboard
      const order = cars.slice().sort((a, b) => (ahead(a, b) ? -1 : 1));
      const lx = 24, ly = 130, rh = 30;
      rr(lx, ly, 232, order.length * rh + 12, 12, 'rgba(22,24,30,.82)', '#cfd3da', 3);
      const lead = order[0];
      order.forEach((c, i) => {
        const y = ly + 6 + i * rh;
        if (c === P) rr(lx + 5, y + 1, 222, rh - 2, 7, 'rgba(255,210,60,.28)');
        text(String(i + 1), lx + 22, y + rh / 2, 18, i === 0 ? '#ffd23c' : '#fff', 'center', { stroke: false });
        rr(lx + 40, y + 9, 22, 12, 4, CHIP[c.col]);
        text(c.name, lx + 72, y + rh / 2, 18, '#fff', 'left', { stroke: false });
        let gap = '';
        if (i === 0) gap = 'Leader';
        else if (c.state === 'wreck' || c.state === 'fly') gap = 'CRASH';
        else if (c.cp > 0 && stats.cp[c.cp] != null) gap = '+' + Math.max(0, c.cpT - stats.cp[c.cp]).toFixed(1);
        else gap = '';
        text(gap, lx + 218, y + rh / 2, 15, c.state === 'wreck' || c.state === 'fly' ? '#ff6a4a' : '#cfd3da', 'right', { stroke: false });
      });
      // the car's state: tyres, fuel, damage
      fr('hud-bars', 0, W - 116, 320, 190);
      const bars = [[1 - P.tyres / 100, '#4fd14b'], [P.fuel, '#ffc22e'], [1 - P.dmg / 100, '#ff5a3c']];
      bars.forEach(([v, col], i) => {
        const bx = W - 150, by = 320 - 84 + 167 * [0.17, 0.47, 0.78][i] - 11;
        const n = Math.ceil(clamp(v, 0, 1) * 5);
        for (let j = 0; j < 5; j++) rr(bx + j * 21, by, 17, 22, 4, j < n ? (v < 0.3 ? '#ff4030' : col) : '#3a3d44');
      });
      // the pit prompt: when the tyres or the car need it, and once asked, until you're in
      const lastLap = P.laps >= LAPS - 1;
      const needPit = !P.boxAsk && !lastLap && (P.tyres > 55 || P.dmg >= 40);
      if (needPit || P.boxAsk) {
        const pulse = 0.65 + 0.35 * Math.sin(clock * 7);
        const msg = P.boxAsk ? 'PIT THIS LAP' : (coarse ? 'TAP PIT TO STOP' : 'PRESS B TO PIT');
        const why = P.boxAsk ? 'Keep right at the end of the lap' : P.tyres > 55 ? 'Your tyres are wearing out' : 'Your car is damaged';
        ctx.globalAlpha = pulse;
        rr(W / 2 - 200, 122, 400, 82, 16, 'rgba(200,30,24,.92)', '#fff6e2', 4);
        ctx.globalAlpha = 1;
        text(msg, W / 2, 152, 34, '#fff6e2');
        text(why, W / 2, 187, 18, '#ffd23c', 'center', { stroke: false });
        fr('hud-icons', 1, W - 116, 360, 150, { alpha: pulse });
      }
      // nearly at the pit lane: the big sign
      if (P.boxAsk) {
        const si = segAt(P.z).i;
        if (si > PIT_IN[0] - 60 && si < PIT_IN[1]) fr('sign-pit', 0, W - 360, 280, 260, { alpha: 0.7 + 0.3 * Math.sin(clock * 9) });
      }
      // the map
      drawMap(W - 230, 400, 200, 160);
      // dials, bottom corners
      const kmh = Math.round(Math.abs(P.speed) * KMH);
      const gear = P.speed < -50 ? 'R' : String(clamp(Math.ceil(Math.abs(P.speed) / MAXS * 8 + 0.01), 1, 8));
      const rpm = P.speed < 0 ? 0.3 : ((Math.abs(P.speed) / MAXS * 8) % 1) * 0.65 + 0.3;
      const sw = 230;
      fr('hud-speedo', 0, W - 140, H - 140, sw);
      needle(W - 140 - 1, H - 140 - 4, 78, kmh / 360, -2.35, 2.35);
      text(String(kmh), W - 140, H - 140 + 74, 34, '#fff', 'center', { stroke: false });
      fr('hud-gear', 0, W - 300, H - 132, 92);
      text(gear, W - 300, H - 122, 62, '#ffd23c', 'center', { stroke: false });
      fr('hud-rpm', 0, 140, H - 140, 210);
      needle(140, H - 147, 70, rpm, -2.3, 2.1);
      // boost bar, above the rev counter
      fr('hud-boost', 0, 190, H - 280, 330);
      const bw = 330 * (580 / 704), bx0 = 190 - 165 + 330 * (120 - 29) / 704;
      const segsN = 9, filled = Math.round(clamp(P.boost, 0, 1) * segsN);
      for (let j = 0; j < segsN; j++) {
        ctx.fillStyle = j < filled ? (P.heat > 85 ? '#ff5a3c' : '#ffc928') : '#4a4d55';
        const x0 = bx0 + j * bw / segsN;
        ctx.beginPath(); ctx.moveTo(x0 + 6, H - 291); ctx.lineTo(x0 + bw / segsN - 2, H - 291); ctx.lineTo(x0 + bw / segsN - 8, H - 276); ctx.lineTo(x0, H - 276); ctx.closePath(); ctx.fill();
      }
      if (P.drs || P.drsOn) fr('hud-icons', 0, 190, H - 340, 150, { alpha: P.drsOn ? 1 : 0.55 + 0.45 * Math.sin(clock * 8) });
      // flags
      if (ui.flag && ui.flagT > 0) fr(ui.flag, Math.floor(clock * 6), 150, 520, 120);
      // banners: GO!, LAP!, FINISH!
      if (ui.banner != null && ui.bannerT > 0) {
        const q = 1.8 - ui.bannerT, s = q < 0.2 ? q / 0.2 : 1;
        fr('hud-banner', ui.banner, W / 2, 250, 520 * s, { alpha: Math.min(1, ui.bannerT * 2) });
      }
      // the radio and the fan
      drawRadio();
      drawCheer();
    }

    function drawMap(x, y, w, h) {
      rr(x - 10, y - 10, w + 20, h + 20, 14, 'rgba(22,24,30,.75)', '#cfd3da', 3);
      const { pts, x0, x1, y0, y1 } = MAP;
      const k = Math.min(w / (x1 - x0), h / (y1 - y0));
      const ox = x + (w - (x1 - x0) * k) / 2, oy = y + (h - (y1 - y0) * k) / 2;
      const at = (z) => { const p = pts[Math.floor(wrapZ(z) / SEG) % N]; return [ox + (p[0] - x0) * k, oy + (p[1] - y0) * k]; };
      ctx.lineJoin = 'round';
      for (const [lw, col] of [[9, '#16181d'], [5, '#f4f4f4']]) {
        ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.beginPath();
        pts.forEach((p, i) => { const X = ox + (p[0] - x0) * k, Y = oy + (p[1] - y0) * k; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.closePath(); ctx.stroke();
      }
      const [fx, fy] = at(LINE * SEG);
      ctx.fillStyle = '#111'; ctx.fillRect(fx - 6, fy - 6, 12, 12); ctx.fillStyle = '#fff'; ctx.fillRect(fx - 6, fy - 6, 6, 6); ctx.fillRect(fx, fy, 6, 6);
      for (const c of cars.concat([P])) {
        const [cx, cy] = at(c.z);
        ctx.fillStyle = CHIP[c.col]; ctx.strokeStyle = c === P ? '#ffd23c' : '#111'; ctx.lineWidth = c === P ? 3 : 2;
        ctx.beginPath(); ctx.arc(cx, cy, c === P ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    function drawRadio() {
      const pl = AU.playing;
      if (!pl || pl.ch !== 'radio') return;
      const x = W / 2 - 150, y = 16;
      rr(x, y, 300, 92, 16, 'rgba(22,24,30,.85)', '#e33c2c', 4);
      const face = Math.floor(clock * 7) % 2;
      fr('crew-face-m', face, x + 50, y + 88, 84);
      text('PIT RADIO', x + 190, y + 26, 20, '#ff6a4a', 'center', { stroke: false });
      // a little voice meter
      for (let i = 0; i < 12; i++) {
        const hh = 6 + Math.abs(Math.sin(clock * 17 + i * 1.7)) * 30;
        rr(x + 112 + i * 15, y + 62 - hh / 2, 9, hh, 3, '#ffd23c');
      }
    }
    function drawCheer() {
      if (!ui.cheer || ui.cheerT <= 0) return;
      const name = who === 'coby' ? 'cheer-melka' : 'cheer-coby';
      const q = Math.min(1, (ui.cheerDur - ui.cheerT) * 4, ui.cheerT * 4);
      const x = 110 - (1 - q) * 240, y = 585;
      rr(x - 80, y - 195, 160, 205, 18, 'rgba(255,240,245,.88)', '#e0577e', 4);
      let f;
      if (ui.cheer === 'sad') f = 4;
      else if (ui.cheer === 'sign' || ui.cheer === 'husband' || ui.cheer === 'proud') f = 15;
      else if (ui.cheer === 'careful' || ui.cheer === 'dontcrash') f = 16;
      else f = [5, 7, 8, 6][Math.floor(clock * 5) % 4];
      fr(name, f, x, y, 160, { shade: true });
      text('Your #1 fan', x, y - 178, 18, '#e0577e', 'center', { stroke: false });
    }

    /* ================= the start, the pit stop and the screens drawn on the canvas ================= */
    function drawSelect() {
      // her sky and hills behind the cards, the two drivers stood on the cards
      drawBackground(520, 0);
      ctx.fillStyle = 'rgba(14,20,40,.25)'; ctx.fillRect(0, 0, W, H);
      const cards = over.querySelectorAll('.gp-card');
      const r = cv.getBoundingClientRect();
      cards.forEach((card) => {
        const b = card.getBoundingClientRect();
        const cx = (b.left + b.width / 2 - r.left) * W / r.width;
        const by = (b.top - r.top + b.height * 0.66) * H / r.height;
        const k = card.dataset.who;
        const hov = card.matches(':hover');
        ppl(k, hov ? [5, 6][Math.floor(clock * 4) % 2] : 0, cx, by, 0.75);
      });
    }
    function drawSuit(dt) {
      sel.t += dt;
      drawBackground(520, 0);
      ctx.fillStyle = 'rgba(14,20,40,.2)'; ctx.fillRect(0, 0, W, H);
      const k = sel.who, other = k === 'coby' ? 'cheer-melka' : 'cheer-coby';
      // spin twice, then the helmet goes on
      const t1 = sel.t;
      let f;
      if (t1 < 1.3) f = [0, 1, 2, 3][Math.floor(t1 / 0.11) % 4];
      else if (t1 < 1.8) f = 12;
      else if (t1 < 2.3) f = 13;
      else if (t1 < 2.8) f = 14;
      else f = 15;
      ppl(k, f, W / 2 - 120, 760, 1.3);
      // the other one comes running to cheer
      ppl(other, 4, W / 2 + 300, 760, 1.3, { shade: true });   // who's that? (revealed after the race)
      text(LEVELS[k].name, W / 2 - 120, 120, 72, '#ffd23c');
      if (t1 > 3.6) { newRace(); }
    }

    function drawPit() {
      ctx.fillStyle = '#20232b'; ctx.fillRect(0, 0, W, H);
      // her pit stop, big in the middle
      const ph = pit.phase;
      let f = ph === 'in' ? Math.min(3, Math.floor(pit.pos * 4)) : ph === 'tyres' ? 4 + Math.floor(clock * 6) % 4 : (pit.t > pit.wait ? 8 + Math.floor(clock * 6) % 4 : 6);
      const s = ph === 'in' ? 1.4 + pit.pos * 0.3 : 1.75;
      fr('pitstop', f, W / 2, H / 2 + 30, 362 * s);
      fr('pit-wall', 0, 130, 330, 240);
      fr('pit-wall', 1, W - 110, 330, 170);
      text('PIT STOP', W / 2, 60, 56, '#ffd23c');
      text(fmt(pit.total + pit.pen).slice(3), W / 2, 120, 38, '#fff');
      const crewFace = who === 'coby' ? 'crew-face-f' : 'crew-face-m';
      fr(crewFace, pit.face || 0, 150, H - 30, 170);
      if (pit.msg) text(pit.msg, 150, H - 220, 28, '#fff');
      if (ph === 'in') {
        // the stopping gauge
        const gx = W / 2 - 300, gy = H - 80;
        rr(gx, gy, 600, 50, 14, '#3a3d44', '#cfd3da', 3);
        fr('pit-box', 0, gx + 600 / 1.25, gy + 25, 110);
        ctx.fillStyle = '#ff4a2a'; ctx.beginPath(); ctx.arc(gx + 600 * pit.pos / 1.25, gy + 25, 16, 0, Math.PI * 2); ctx.fill();
        text(coarse ? 'Tap to stop on the box!' : 'Brake (↓ or Space) on the box!', W / 2, 175, 32, '#fff');
      } else if (ph === 'tyres') {
        const sym = { left: '←', right: '→', gas: '↑', brake: '↓' };
        const spots = [[W / 2 - 400, 450], [W / 2 + 400, 450], [W / 2 - 430, 730], [W / 2 + 430, 730]];
        pit.wheels.forEach((w, i) => {
          const [x, y] = spots[i];
          fr('crew-tools', 0, x, y + 40, 110, { alpha: w.done ? 1 : 0.5 });
          if (!w.done && w === pit.wheels.find((v) => !v.done)) {
            rr(x - 46, y - 120, 92, 92, 18, '#ffd23c', '#16100c', 5);
            text(coarse ? 'TAP' : sym[w.key], x, y - 74, coarse ? 30 : 60, '#16100c', 'center', { stroke: false, italic: false });
          } else if (w.done) text('✓', x, y - 74, 54, '#4fd14b');
          fr('crew-work', w.done ? 7 : 3 + (i % 3), x + (i % 2 ? -90 : 90), y + 80, 130, { flip: i % 2 === 1 });
        });
        text(coarse ? 'Change the tyres: tap, tap, tap, tap!' : 'Change the tyres: press each key!', W / 2, 175, 32, '#fff');
      } else {
        const go = pit.t > pit.wait;
        fr('crew-signs', go ? 3 : 4, W / 2 - 330, 470, 150);
        text(go ? (coarse ? 'GO! Tap!' : 'GO! (↑)') : 'Wait for it…', W / 2, 175, 44, go ? '#4fd14b' : '#fff');
      }
    }

    function drawIntro(dt) {
      // radio check, the engine, the grid, then the lights
      t += dt;
      // a short start: the radio check, then the lights, with her line over the lights
      const seq = [[0.3, () => say(who === 'coby' ? 'radioCheck' : 'loudClear', { pri: 0, keep: true })],
        [0.4, () => say('dontcrash', { pri: 0, keep: true })]];
      ui.waitT = (ui.waitT || 0) + dt;
      if (AU.ctx && AU.loading > 0 && ui.waitT < 4) { t = Math.min(t, 0.3); return; }
      seq.forEach(([at, fn], i) => { if (t >= at && !ui['seq' + i]) { ui['seq' + i] = 1; fn(); } });
      // lights begin once the chatter is done
      if (!ui.lightsAt && t > 1 && (!AU.playing || AU.playing.ch === 'cheer' || t > 4)) ui.lightsAt = t + 0.4;
      if (ui.lightsAt && t > ui.lightsAt) {
        const lt = t - ui.lightsAt;
        if (lt < 5) { const nl = 1 + Math.floor(lt); if (nl !== ui.lights) beep(440, 0.18); ui.lights = nl; }
        else if (lt < 5 + (ui.hold || (ui.hold = rnd(0.4, 1.6)))) ui.lights = 5;
        else { ui.lights = 7; go(); }
      }
      if (Q.includes('quick') && t > 0.5) { ui.lights = 7; go(); }
    }
    function go() {
      mode = 'race'; raceT = 0;
      cars.forEach((c) => { c.lapStart = 0; });
      banner(0); beep(880, 0.4);
      ui.flag = 'flag-green'; ui.flagT = 2.5;
      say('go', { pri: 0, keep: true });
      say('startRace', { pri: 1, keep: true });
    }

    // after the race: who's been cheering all along? A dark shape in the spotlight, a flash,
    // and there they are in the cheerleader outfit
    function drawReveal(dt) {
      t += dt;
      const fan = who === 'coby' ? 'cheer-melka' : 'cheer-coby';
      const FLASH = 2.2;
      drawBackground(560, 0);
      ctx.fillStyle = 'rgba(10,8,24,' + (t < FLASH ? 0.85 : Math.max(0.15, 0.85 - (t - FLASH) * 0.8)) + ')';
      ctx.fillRect(0, 0, W, H);
      // the spotlight
      const g = ctx.createRadialGradient(W / 2, 800, 20, W / 2, 620, 420);
      g.addColorStop(0, 'rgba(255,244,214,.55)'); g.addColorStop(1, 'rgba(255,244,214,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(W / 2, 620, 420, 330, 0, 0, Math.PI * 2); ctx.fill();
      if (t < FLASH) {
        // drum roll
        const tick = Math.floor(t * (6 + t * 8));
        if (tick !== ui.roll) { ui.roll = tick; beep(180 + t * 120, 0.05); }
        ppl(fan, Math.floor(t * 3) % 2 ? 0 : 4, W / 2, 830 + Math.sin(t * 9) * 3, 1.9, { shade: true });
        text('Who’s been cheering for you?', W / 2, 150, 54, '#fff6e2');
        return;
      }
      const q = t - FLASH;
      if (!ui.revealed) {
        ui.revealed = true;
        beep(1046, 0.5); bang(0.6);
        say(endInfo.pass ? 'proud' : 'favourite', { pri: 0, keep: true });
        if (who === 'melka') cheerUp(endInfo.pass ? 'proud' : 'careful', 4);
      }
      let f;
      if (q < 0.9) f = 8;                                         // jump!
      else if (q < 2.6) f = [5, 6][Math.floor(q * 4) % 2];        // pompoms
      else if (q < 4.4) f = 15;                                   // the sign
      else f = 16;                                                // a hug, with hearts
      const hop = q < 0.9 ? -Math.sin(q / 0.9 * Math.PI) * 120 : 0;
      ppl(fan, f, W / 2, 830 + hop, 1.9);
      fr('confetti', Math.floor(q * 3), W / 2 - 380, 380 + q * 60, 300, { alpha: Math.max(0, 1 - q / 5) });
      fr('confetti', Math.floor(q * 3) + 1, W / 2 + 380, 330 + q * 70, 300, { alpha: Math.max(0, 1 - q / 5) });
      fr('crew-fx', 6 + Math.floor(q * 4) % 2, W / 2 - 230, 420, 120);
      fr('crew-fx', 7 - Math.floor(q * 4) % 2, W / 2 + 230, 380, 120);
      text(who === 'coby' ? 'Melka!' : 'Coby!', W / 2, 150, 90, '#ffd23c');
      if (q < 0.35) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - q / 0.35) + ')'; ctx.fillRect(0, 0, W, H); }
      if (q > 3 && (hit.size || q > 6.5)) endScreen();
    }

    function drawEnd(dt) {
      t += dt;
      drawBackground(560, 0);
      const { pos, pass } = endInfo;
      const fan = who === 'coby' ? 'cheer-melka' : 'cheer-coby';
      if (pass) {
        fr('podium', 5, W / 2, 800, 760);
        const step = [null, [W / 2, 488], [W / 2 - 200, 590], [W / 2 + 200, 590]];
        const others = [1, 2, 3].filter((p) => p !== pos);
        const generic = ['racer-blue', 'racer-yellow'];
        others.forEach((p, i) => fr(generic[i], 2 + Math.floor(t * 3) % 2, step[p][0], step[p][1], 150));
        const me = pos === 1 ? [17, 18, 16, 19][Math.floor(t / 1.2) % 4] : [5, 6][Math.floor(t * 3) % 2];
        ppl(who, me, step[pos][0], step[pos][1], 0.8);
        const run = clamp(t / 2, 0, 1);
        ppl(fan, run < 1 ? 9 + Math.floor(t * 10) % 4 : (Math.floor(t / 1.5) % 2 ? 15 : 16), lerp(-150, W / 2 - 470, run), 820, 0.8);
        for (let i = 0; i < 3; i++) fr('confetti', i, (i * 530 + t * 80) % (W + 200) - 100, ((t * 160 + i * 300) % (H + 200)) - 100, 260);
      } else {
        ppl(who, [9, 10][Math.floor(t / 1.5) % 2], W / 2 - 160, 800, 1.1);
        ppl(fan, Math.floor(t / 2) % 2 ? 14 : 16, W / 2 + 200, 800, 1.1);
      }
    }

    /* ================= loop ================= */
    let last = performance.now(), raf = 0, snow = [];
    for (let i = 0; i < 70; i++) snow.push({ x: Math.random() * W, y: Math.random() * H, r: rnd(1.5, 4), v: rnd(30, 90) });
    function drawSnow(dt, speed) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of snow) {
        f.y += (f.v + speed * 0.04 * f.r) * dt;
        f.x += (f.x - W / 2) * speed * 0.00012 * dt * f.r + Math.sin(clock + f.r) * 10 * dt;
        if (f.y > H || f.x < 0 || f.x > W) { f.y = rnd(-20, H * 0.3); f.x = rnd(0, W); }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      clock += dt;
      ctx.clearRect(0, 0, W, H);
      if (mode === 'select') { drawSelect(); hit.clear(); return; }
      if (mode === 'suit') { drawSuit(dt); hit.clear(); return; }
      if (mode === 'end') { drawEnd(dt); hit.clear(); return; }
      if (mode === 'reveal') { if (AU.ctx) pumpVoice(dt); drawReveal(dt); hit.clear(); return; }
      if (mode === 'pause') { render(0); hit.clear(); return; }
      if (AU.ctx) pumpVoice(dt);
      if (mode === 'pit') {
        updatePit(dt);
        raceT += dt;
        updateCars(dt); updateParts(dt);
        if (pit) drawPit(); else render(dt);
        hit.clear();
        return;
      }
      if (mode === 'intro') {
        drawIntro(dt);
      }
      if (mode === 'race' || mode === 'finish') {
        raceT += dt;
        if (mode === 'race') {
          updatePlayer(dt);
          if (hit.has('cam')) view = view === 'cockpit' ? 'chase' : 'cockpit';
          if (hit.has('box') && !P.boxAsk) { P.boxAsk = true; say('boxCall', { pri: 1, cool: 10 }); }
          callouts(dt);
          const si = segAt(P.z).i;
          if (P.boxAsk && si >= PIT_IN[0] && si <= PIT_IN[1]) startPit();
        } else {
          // past the line: ease off, then the podium
          t += dt;
          P.speed = Math.max(MAXS * 0.25, P.speed - MAXS * 0.3 * dt);
          P.z = wrapZ(P.z + P.speed * dt);
          P.x = lerp(P.x, 0, dt);
          if (t > 4.5 && !AU.playing) { mode = 'reveal'; t = 0; engine(false); }
        }
        updateCars(dt);
        updateParts(dt);
      }
      skyX += segAt(P.z).curve * (P.speed / MAXS) * dt * 60;
      ui.bannerT -= dt; ui.flagT -= dt; ui.cheerT -= dt;
      const pct = Math.abs(P.speed) / MAXS;
      engine(mode === 'race' || mode === 'intro' || mode === 'finish', mode === 'intro' ? 0.25 + (held.has('gas') ? 0.4 : 0) : ((pct * 8) % 1) * 0.6 + pct * 0.4, held.has('gas') ? 1 : 0);
      render(dt);
      hit.clear();
    }
    function render(dt) {
      if (!P || FAST) return;
      sortOntoSegments();
      drawWorld();
      drawSnow(dt, P.speed);
      if (view === 'cockpit') drawCockpit();
      if (P.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (P.flash * 0.5) + ')'; ctx.fillRect(0, 0, W, H); }
      drawHUD();
      if (mode === 'intro') {
        if (!ui.lightsAt) text('Get ready…', W / 2, 400, 44, '#fff');
      }
    }

    if (Q.includes('debug')) window.__d19 = () => ({ mode, who, z: Math.round(P && P.z), seg: P && segAt(P.z).i, N, x: P && +P.x.toFixed(2), speed: P && Math.round(P.speed), pos: P && place(), lap: P && P.laps, dmg: P && P.dmg, tyres: P && Math.round(P.tyres), raceT: +raceT.toFixed(1), pit: pit && { phase: pit.phase, pos: +pit.pos.toFixed(2), t: +pit.t.toFixed(2) }, cars: cars && cars.map((c) => c.name + ':' + c.state + '@' + Math.round(c.run)) });
    if (Q.includes('debug')) window.__d19go = (k) => { if (k === 'fly') { const c = cars.find((x) => x !== P && x.state === 'run'); c.z = wrapZ(P.z + SEG * 16); c.x = P.x; launch(c, P.speed * 0.3, 6000); } if (k === 'chaos') chaos(); if (k === 'finish') { P.run = TRACK * LAPS - SEG * 3; P.laps = LAPS - 1; } };

    // debug: a test driver. It brakes for what's coming, steers back to the middle against the
    // bend, and reports how the race went. Nothing is drawn while it drives.
    let FAST = false;
    const LOG = { crash: [], hurt: [] };
    if (Q.includes('debug')) window.__d19bot = (secs, skill) => {
      skill = skill == null ? 1 : skill;
      FAST = true;
      const frames = Math.round(secs * 60);
      for (let f = 0; f < frames && mode !== 'end' && mode !== 'reveal'; f++) {
        held.clear();
        if (mode === 'race') {
          if (!P.boxAsk && P.laps < LAPS - 1 && (P.tyres > 55 || P.dmg >= 40)) hit.add('box');
          let bend = 0, sb = 0;
          for (let k = 2; k < 26; k++) { const c = segAt(P.z + k * SEG).curve; if (Math.abs(c) > Math.abs(bend)) bend = c; }
          const here = segAt(P.z).curve;
          const want = Math.abs(bend) >= 5.5 ? 0.6 : Math.abs(bend) >= 4 ? 0.7 : Math.abs(bend) >= 3 ? 0.8 : Math.abs(bend) >= 2 ? 0.9 : 1;
          const pct = P.speed / MAXS;
          if (pct > want * skill + 0.04) held.add('brake'); else held.add('gas');
          // steer: stay near the middle, lean into the bend we're in
          let aim = -here * 0.04;
          for (const c of cars) {
            if (c === P || (c.state === 'fly' && c.y > 260)) continue;
            const dz = rel(c);
            if (dz > 0 && dz < SEG * 6 && Math.abs(c.x - P.x) < 0.5) aim = c.x > 0 ? c.x - 0.62 : c.x + 0.62;
          }
          for (const h of hazards) {
            let dz = h.i * SEG - P.z; if (dz < 0) dz += TRACK;
            if (!h.gone && dz < SEG * 8 && Math.abs(h.x - P.x) < 0.5) aim = h.x > 0 ? h.x - 0.65 : h.x + 0.65;
          }
          const err = aim - P.x;
          if (err > 0.08) held.add('right'); else if (err < -0.08) held.add('left');
          if (here > 1.5 && pct > 0.5) { held.delete('left'); held.add('right'); }
          if (here < -1.5 && pct > 0.5) { held.delete('right'); held.add('left'); }
          if (Math.abs(P.x) > 0.85) { held.delete('left'); held.delete('right'); held.add(P.x > 0 ? 'left' : 'right'); }
        } else if (mode === 'pit') {
          if (pit.phase === 'in') { if (pit.pos > 0.97) hit.add('brake'); }
          else if (pit.phase === 'tyres') { const w = pit.wheels.find((x) => !x.done); if (w && f % 12 === 0) hit.add(w.key); }
          else if (pit.t > pit.wait + 0.3) hit.add('gas');
        }
        cancelAnimationFrame(raf); frame(last + 1000 / 60);
      }
      last = performance.now();
      FAST = false;
      const r = window.__d19();
      return { ...r, hits: LOG.hurt.length, firstCrashes: LOG.crash.slice(0, 6), crashes: LOG.crash.length };
    };
    // debug: run n frames by hand (a hidden page gets no animation frames)
    if (Q.includes('debug')) window.__d19step = (n, keys) => {
      held.clear(); (keys || []).forEach((k) => { held.add(k); hit.add(k); });
      for (let i = 0; i < n; i++) { cancelAnimationFrame(raf); frame(last + 1000 / 60); }
      last = performance.now();
      return window.__d19();
    };

    selectScreen();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
      window.removeEventListener('blur', blurHandler);
      if (phone && upright) upright.removeEventListener('change', onTurn);
      if (AU.ctx) AU.ctx.close();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  },
});
