/* Day 24: Wigilia Remix. Coby's first Christmas Eve with Melka's family, as one rhythm remix:
   two songs back to back, and five mini-games take turns on their beat, six laps in all.
     1. Spin Mania: lift and spin her on the beat, but put her down when Melka peeks in.
     2. Wafer: break the wafer, then pick the 3 good wishes out of 6 before the timer runs out.
     3. Dinner: food poofs onto the plate, Coby bites on the beat. Never bite the meat jelly.
     4. Presents: throw each gift to its person's spot with the arrow keys.
     5. Unwrap: tear a bit more of Coby's gift each lap; Parky and Habbi jump out at the end.
   Only the wafer can cost a heart (3 hearts). Losing them all retries from that lap.

   Timing: everything is counted in "beats" of the music (91 a minute: every other beat of the
   182 BPM songs). The songs play through Web Audio; each lap plays a bit faster. Beat times are
   worked out from the audio clock, never from frame time.

   The sprites are cut from her sheets by tools/make_door24_art.py.
   Testing: ?peek&d24=N starts at lap N (1-6), d24=spin|wafer|eat|sort|wrap starts at that game
   of lap 1, d24=end shows the win, d24=lose the lose screen. */
Advent.day(24, {
  title: 'Christmas Eve · Wigilia Remix',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door24/';
    const V = '?v=4';
    const TEST = new URLSearchParams(location.search).get('d24');
    const AUTO = new URLSearchParams(location.search).has('auto');   // testing: plays itself
    // testing: ?slow plays everything at half speed (the music too), to learn the cues
    const SLOW = new URLSearchParams(location.search).has('slow') ? 0.5 : 1;

    /* ---------- the music ---------- */
    const BEAT = 120 / 182;          // seconds per game beat at normal speed
    // offset: where beat 0 falls in the file. start: the first beat of lap 1 (after the count-in).
    const SONGS = [
      // (offsets measured on the drums: the hits land 27 ms before the plain tempo grid)
      // her tempos, in game beats a minute (the songs' own speed is 91): laps 1-3 go 60, 70, 80;
      // laps 4-6 go 85, 100, 115
      { file: 'song1.m4a', offset: 0.021, start: 4, laps: [1, 2, 3], rates: [60 / 91, 70 / 91, 80 / 91] },
      { file: 'song2.mp3', offset: 0.627, start: 12, laps: [4, 5, 6], rates: [85 / 91, 100 / 91, 115 / 91] },
    ];
    SONGS.forEach((s) => { s.rates = s.rates.map((r) => r * SLOW); });
    // beats per mini-game; a lap is all five
    const GAMES = [
      { key: 'spin', len: 8, title: 'Spin Mania!' },
      { key: 'wafer', len: 8, title: 'Wafer!' },      // every game is whole bars, so each starts on a downbeat
      { key: 'eat', len: 8, title: 'Dinner!' },
      { key: 'sort', len: 8, title: 'Presents!' },
      { key: 'wrap', len: 4, title: 'Unwrap!' },
    ];
    const LAP = GAMES.reduce((n, g) => n + g.len, 0);

    // The whole door as a list of slots: song, lap, game, first beat (in its song) and length.
    const PLAN = [];
    SONGS.forEach((s, si) => s.laps.forEach((lap, li) => {
      let b = s.start + li * LAP;
      GAMES.forEach((g, gi) => { PLAN.push({ si, lap, li, gi, game: g, start: b, len: g.len }); b += g.len; });
    }));

    /* ---------- people, dishes, words ---------- */
    // Laps 1-6: who breaks the wafer with Coby, and what's for dinner.
    const PEOPLE = ['mania', 'tosia', 'michal', 'mom', 'dad', 'melka'];
    // how tall each one stands in the kitchen, as a share of the scene's height
    // A close-up: their feet are below the picture's bottom edge (y 120%), so they stand in front.
    const TALL = { coby: 100, dad: 102, mom: 95, michal: 92, melka: 90, tosia: 72, mania: 40 };
    // Mania is tiny: she stands further back, feet just at the bottom edge, so all of her shows
    const FEET = { mania: 102 };
    const DISHES = ['barszcz', 'pierogi', 'ryba', 'bigos', 'rolada', 'makowiec'];
    // Drafts: she approves these.
    const WISHES = {
      mania: { good: ['health', 'growing big and strong', 'sweet dreams'],
        bad: ['tummy aches', 'scary dreams', 'no presents'] },
      tosia: { good: ['health', 'winning every match', 'lots of friends'],
        bad: ['losing every match', 'itchy dresses', 'bad grades'] },
      michal: { good: ['good grades', 'passing your exams', 'good friends'],
        bad: ['failed exams', 'early mornings', 'slow wifi'] },
      mom: { good: ['health', 'lots of joy', 'a peaceful year'],
        bad: ['burnt dinners', 'a messy house', 'a bad cold'] },
      dad: { good: ['health', "God's blessing", 'peace'],
        bad: ['a bad back', 'flat tyres', 'missing Mass'] },
      melka: { good: ['love', 'next Christmas together', 'happiness'],
        bad: ['missing each other', 'bad phone signal', 'a grumpy year'] },
    };
    // Sorting: arrow -> whose pile. The names are painted on the floor (label = where, in % of the
    // floor picture); each person has a colour, on a frame round their name and on their gift tags,
    // so you can match colours instead of reading.
    const PILES = {
      up: { who: 'Tosia', x: 50, y: 30, color: '#e2503f', ink: '#fff', label: [50.3, 16.6, 16, 10] },
      left: { who: 'Parents', x: 11, y: 63, color: '#3f7fe2', ink: '#fff', label: [11.8, 48.4, 18, 10] },
      right: { who: 'Michał', x: 88, y: 60, color: '#3fa65a', ink: '#fff', label: [86.7, 46.6, 17, 10] },
      down: { who: 'Mania', x: 50, y: 76, color: '#f2c230', ink: '#2a1a12', label: [50, 90.8, 19, 10] },
    };
    const DIRS = Object.keys(PILES);
    // the angle of Coby's arm, from the bottom-right corner to the middle of the 16:9 floor
    const ARM_DEG = Math.atan2(-48 * 9, -50 * 16) * 180 / Math.PI;

    // Spin, call and response: Mania shouts "up!" on a call beat, you spin her on the next beat.
    // Melka looks in on the LOOKS beats (her eye shows, with a warning sound, the beat before):
    // a tap while she looks gets Coby caught.
    const SPIN_CALLS = { 1: [1, 5], 2: [1, 3], 3: [1, 4, 6], 4: [1, 3, 5], 5: [1, 2, 5], 6: [1, 2, 3, 5] };
    const LOOKS = { 1: [4], 2: [6], 3: [3], 4: [5], 5: [4], 6: [7] };
    // Dinner: the beats something poofs onto the plate (then 2 bites), and which of them is jelly.
    const JELLY = { 1: [], 2: [4], 3: [1], 4: [4], 5: [1], 6: [4] };
    // Presents: the beats a new gift lands in the middle (thrown on the next beat).
    const GIFTS = { 1: [1, 3, 5], 2: [1, 3, 5], 3: [1, 2, 4, 5], 4: [1, 2, 3, 5], 5: [1, 2, 3, 4, 5],
      6: [1, 2, 3, 4, 5, 6] };

    const GOOD_MS = 75, OK_MS = 120;   // hit windows (real time): outside them a tap is a miss

    /* ---------- pictures ---------- */
    const pic = (name, cls) => {
      const i = A.el('img', 'wig-spr ' + (cls || ''));
      if (name) i.src = ART + name + '.webp' + V;
      i.alt = '';
      i.draggable = false;
      return i;
    };
    const setPic = (img, name) => {
      const src = ART + name + '.webp' + V;
      if (img.dataset.name !== name) { img.src = src; img.dataset.name = name; }
    };
    // Place a sprite: x, y = where its bottom middle goes (percent of the scene); h = height (percent).
    const put = (img, x, y, h, extra) => {
      img.style.left = x + '%';
      img.style.top = y + '%';
      img.style.height = h + '%';
      img.style.transform = 'translate(-50%, -100%)' + (extra || '');
    };
    const show = (el, on) => { el.style.visibility = on ? 'visible' : 'hidden'; };

    // warm the cache so nothing pops in late
    const ALL = ['bg-living', 'bg-kitchen', 'bg-table-happy', 'bg-table-neutral', 'bg-table-away',
      'bg-floor', 'bg-floor-plain', 'coby-hold', 'coby-hold-yay', 'coby-hold-yay2', 'coby-whistle',
      'coby-whistle2', 'coby-caught', 'mania-up', 'mania-yay', 'mania-cry', 'melka-peek1', 'melka-peek2',
      'melka-peek3', 'melka-yay', 'melka-smile', 'melka-angry', 'eat-idle', 'eat-open', 'eat-bite',
      'eat-chew', 'eat-chew2', 'eat-yuck', 'eat-full', 'eat-happy', 'poof', 'poof2', 'hand', 'hand-throw',
      'wafer', 'wafer-snap', 'table-candle', 'heart-full', 'heart-half', 'arm-hand', 'arm-hand-throw', 'heart-empty', 'cats-1', 'cats-2', 'cats-3']
      .concat(['left', 2, 3, 4, 5, 6, 'right'].map((k) => 'mania-fly-' + k))
      .concat(DISHES.concat('jelly').flatMap((d) => [1, 2, 3].map((k) => d + '-' + k)))
      .concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => 'gift-' + k))
      .concat([1, 2, 3, 4, 5, 6].map((k) => 'wrap-' + k))
      .concat(['dad', 'mom', 'mania', 'michal', 'tosia', 'melka'].flatMap((w) => ['stand-' + w, 'jump-' + w]))
      .concat(PEOPLE.concat('coby').flatMap((p) => ['idle', 'talk', 'eat', 'yay', 'sad'].map((k) => 'w-' + p + '-' + k)));
    const cache = ALL.map((n) => { const i = new Image(); i.src = ART + n + '.webp' + V; return i; });
    const NAT = {};
    ALL.forEach((n, k) => { NAT[n] = cache[k]; });
    const natH = (n) => (NAT[n] && NAT[n].naturalHeight) || 400;
    // Show pose `name` with its feet (bottom) at x, y, at k percent of the scene per picture pixel,
    // so every pose of one person is drawn at the same size. anchor: 'c' middle, 'l' left edge
    // (people facing right line up on their backs), 'r' right edge.
    const pose = (img, name, x, y, k, anchor) => {
      setPic(img, name);
      img.style.left = x + '%';
      img.style.top = y + '%';
      img.style.height = (natH(name) * k) + '%';
      img.style.transform = anchor === 'l' ? 'translate(0, -100%)'
        : anchor === 'r' ? 'translate(-100%, -100%)' : 'translate(-50%, -100%)';
    };
    // sizes, in percent of the scene per picture pixel
    const MELKA_K = 54 / 667;          // her peek poses are 667 px tall, floor line included
    const K = {
      coby: 64 / 621,                 // spin scene: Coby stands 64% tall
      mania: 22 / 299,                // Mania standing: a small 3-year-old
      maniaFly: 30 / 299 * 1.25,      // Mania lifted up and spun
      eat: 19 / 443,                  // Coby at the far end of the table
      dish: 7 / 165,
      wafer: (who) => TALL[who] / natH('w-' + who + '-idle'),
    };

    /* ---------- the page ---------- */
    const wrap = A.el('div', 'wig');
    const stage = A.el('div', 'wig-stage');
    wrap.appendChild(stage);
    const hint = A.el('div', 'wig-hint', 'Tap, click or Space on the ticks · swipe or arrow keys for presents');
    wrap.appendChild(hint);
    root.appendChild(wrap);

    const scene = (bg) => {
      const s = A.el('div', 'wig-scene');
      if (bg) { const b = pic(bg, 'wig-bg'); s.appendChild(b); s.bg = b; }
      stage.appendChild(s);
      return s;
    };

    // HUD: hearts, lap, the flash card
    const hud = A.el('div', 'wig-hud');
    const MAX_HALVES = 20;   // ten hearts
    const hearts = Array.from({ length: MAX_HALVES / 2 }, (_, i) => i).map(() => { const h = pic('heart-full', 'wig-heart'); hud.appendChild(h); return h; });
    const lapTag = A.el('div', 'wig-lap', '');
    hud.appendChild(lapTag);
    const beatLamp = A.el('div', 'wig-lamp');   // flashes on every game beat
    hud.appendChild(beatLamp);
    stage.appendChild(hud);
    const card = A.el('div', 'wig-card');
    stage.appendChild(card);
    // The cue sign: a yellow "!" during the beat before you press, a red "✕" before a beat you mustn't.
    const cueSign = A.el('div', 'wig-cue');
    stage.appendChild(cueSign);
    const flash = (text, kind) => {
      card.textContent = text;
      card.className = 'wig-card on ' + (kind || '');
    };
    const unflash = () => { card.className = 'wig-card'; };

    /* --- scene 1: spin Mania, living room --- */
    const S1 = scene('bg-living');
    const s1melka = pic('melka-peek1', 'wig-melka');
    const s1coby = pic('coby-whistle');
    const s1mania = pic('mania-up');
    S1.append(s1melka, s1coby, s1mania);

    /* --- scene 2: the wafer, kitchen --- */
    const S2 = scene('bg-kitchen');
    const s2who = pic(null);
    const s2coby = pic('w-coby-idle');
    const s2wafer = pic('wafer', 'wig-wafer');
    const s2tiles = A.el('div', 'wig-tiles');
    const s2timer = A.el('div', 'wig-timer');
    const s2bar = A.el('div', 'wig-timer-bar');
    s2timer.appendChild(s2bar);
    S2.append(s2who, s2coby, s2wafer, s2tiles, s2timer);

    /* --- scene 3: dinner --- */
    const S3 = scene('bg-table-neutral');
    S3.classList.add('wig-zoom');   // the camera moves in on Coby's end of the table
    const s3coby = pic('eat-idle', 'wig-eater');
    const s3dish = pic(null);
    const s3poof = pic('poof');
    // the middle table candle, cut from her picture: it is nearer than Coby's plate
    const s3candle = pic('table-candle', 'wig-candle');
    S3.append(s3coby, s3dish, s3candle, s3poof);

    /* --- scene 4: presents, seen from above --- */
    const S4 = scene('bg-floor');
    const s4piles = A.el('div', 'wig-piles');
    const s4gift = A.el('div', 'wig-gift');
    const s4giftImg = pic('gift-1');
    const s4tag = A.el('span', 'wig-tag', '');
    s4gift.append(s4giftImg, s4tag);
    const s4hand = pic('hand', 'wig-hand');
    const s4poof = pic('poof2');
    S4.append(s4piles, s4gift, s4hand, s4poof);
    Object.values(PILES).forEach((pl) => {
      const f = A.el('div', 'wig-spot');
      const [x, y, w, h] = pl.label;
      Object.assign(f.style, { left: x + '%', top: y + '%', width: w + '%', height: h + '%', borderColor: pl.color });
      S4.insertBefore(f, s4piles);
    });

    /* --- scene 5: unwrap --- */
    const S5 = scene('bg-floor-plain');
    const s5gift = pic('wrap-1');
    S5.appendChild(s5gift);
    // the win: the whole family along the bottom, jumping up and down
    const FAMILY = ['dad', 'mom', 'mania', 'michal', 'tosia', 'melka'];
    const FAMILY_X = [9, 23, 37, 63, 77, 91];
    const s5family = FAMILY.map(() => { const i = pic(null); show(i, false); S5.appendChild(i); return i; });

    /* --- start / end screens --- */
    const over = A.el('div', 'wig-over');
    stage.appendChild(over);
    const SCENES = { spin: S1, wafer: S2, eat: S3, sort: S4, wrap: S5 };
    const onScene = (key) => Object.entries(SCENES).forEach(([k, s]) => s.classList.toggle('on', k === key));

    /* ---------- sounds ---------- */
    let ac = null;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
    const buffers = [null, null];
    const loading = ac ? SONGS.map((s, i) => fetch(ART + s.file + V)
      .then((r) => r.arrayBuffer())
      .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then((buf) => { buffers[i] = buf; })) : [];

    let noise = null;
    // a sound now, or at audio-clock time `when` (cues are scheduled exactly on their beat)
    function sfx(kind, when) {
      if (!ac) return;
      const t = Math.max(ac.currentTime, when || 0);
      const out = ac.createGain();
      out.connect(ac.destination);
      if (!noise) {
        noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const burst = (dur, freq, type, vol) => {
        const n = ac.createBufferSource();
        n.buffer = noise;
        const f = ac.createBiquadFilter();
        f.type = type; f.frequency.value = freq;
        n.connect(f); f.connect(out);
        out.gain.setValueAtTime(vol, t);
        out.gain.exponentialRampToValueAtTime(0.001, t + dur);
        n.start(t); n.stop(t + dur);
      };
      const tone = (f0, f1, dur, type, vol) => {
        const o = ac.createOscillator();
        o.type = type || 'square';
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        o.connect(out);
        out.gain.setValueAtTime(vol, t);
        out.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.start(t); o.stop(t + dur);
      };
      if (kind === 'snap') burst(0.09, 2500, 'highpass', 0.9);
      else if (kind === 'bite') tone(220, 90, 0.09, 'square', 0.18);
      else if (kind === 'spin') tone(500, 900, 0.08, 'triangle', 0.25);
      else if (kind === 'throw') burst(0.12, 900, 'bandpass', 0.45);
      else if (kind === 'rip') burst(0.14, 1800, 'bandpass', 0.5);
      else if (kind === 'poof') burst(0.15, 600, 'lowpass', 0.35);
      else if (kind === 'miss') tone(160, 110, 0.14, 'sawtooth', 0.1);
      else if (kind === 'yuck') tone(300, 120, 0.3, 'sawtooth', 0.12);
      else if (kind === 'good') tone(880, 1320, 0.16, 'triangle', 0.22);
      else if (kind === 'bad') tone(140, 100, 0.35, 'sawtooth', 0.16);
      else if (kind === 'tick') tone(1400, 1400, 0.04, 'square', 0.08);
      else if (kind === 'cue') tone(1050, 1050, 0.05, 'triangle', 0.32);     // press on this
      else if (kind === 'count') tone(700, 700, 0.07, 'triangle', 0.3);
      else if (kind === 'warn1') tone(520, 520, 0.1, 'square', 0.4);        // Melka is coming: hm...
      else if (kind === 'warn2') tone(420, 240, 0.2, 'square', 0.45);       // ...hm?
      else if (kind === 'land') tone(330, 330, 0.06, 'triangle', 0.25);     // a gift lands
      else if (kind === 'wobble') tone(160, 320, 0.3, 'sawtooth', 0.45);    // the jelly
      else if (kind === 'up1') tone(560, 560, 0.08, 'square', 0.45);           // Mania: u-
      else if (kind === 'up2') tone(800, 1700, 0.14, 'square', 0.5);           // -up!
      else if (kind === 'thunk') { tone(180, 70, 0.14, 'square', 0.6); burst(0.12, 700, 'lowpass', 0.6); }
      else if (kind === 'ting') tone(1900, 1800, 0.12, 'square', 0.4);          // Coby lifts his fork
      else if (kind === 'thump') tone(140, 55, 0.2, 'square', 0.7);             // a gift lands
      else if (kind === 'swish') burst(0.1, 2600, 'bandpass', 0.9);             // Coby's hand gets ready
      else if (kind === 'crinkle2') burst(0.14, 5200, 'highpass', 0.9);
      else if (kind === 'wobble2') tone(210, 300, 0.12, 'sawtooth', 0.4);
      else if (kind === 'crinkle') burst(0.22, 3500, 'highpass', 1.0);          // paper crinkles
      else if (kind === 'clap') burst(0.07, 1500, 'bandpass', 1.0);             // the timing check
      else if (kind === 'heal') { tone(660, 990, 0.12, 'triangle', 0.5); tone(990, 1320, 0.2, 'triangle', 0.4); }
      else if (kind === 'ouch') tone(240, 120, 0.25, 'square', 0.14);       // lost half a heart
    }

    /* ---------- the clock ---------- */
    // segs: when the playback rate changes. songPos = seconds into the file.
    let src = null, gainNode = null, segs = [], song = -1, ending = false;
    // How late the sound reaches her ears (Bluetooth headphones can be 0.2 s or more). Measured by
    // the timing check and kept; until then, the browser's own guess.
    const DELAY_KEY = 'advent-d24-delay';
    let delay = localStorage.getItem(DELAY_KEY) == null ? null : +localStorage.getItem(DELAY_KEY);
    const MUSIC_VOL = 0.55;   // the music sits under the cue sounds
    const lat = () => (delay != null ? delay : (ac && (ac.outputLatency || ac.baseLatency)) || 0);
    function posAt(t) {
      let s = segs[0];
      for (const g of segs) if (g.ctx <= t) s = g;
      return s.pos + (t - s.ctx) * s.rate;
    }
    function ctxAt(pos) {
      let s = segs[0];
      for (const g of segs) if (g.pos <= pos) s = g;
      return s.ctx + (pos - s.pos) / s.rate;
    }
    const beatToPos = (si, b) => SONGS[si].offset + b * BEAT;
    const posToBeat = (si, p) => (p - SONGS[si].offset) / BEAT;
    function rateFor(si, b) {
      const s = SONGS[si];
      const li = Math.max(0, Math.min(2, Math.floor((b - s.start) / LAP)));
      return s.rates[li];
    }
    function nowBeat() {
      if (!ac || song < 0 || !segs.length) return -99;
      return posToBeat(song, posAt(ac.currentTime - lat()));
    }

    // Play song si from beat fromBeat (a little before a lap, for the count-in).
    // countTo: the beat play starts on; four count-in ticks lead up to it.
    function playSong(si, fromBeat, when, countTo) {
      stopSong();
      song = si;
      const s = SONGS[si];
      const t0 = when || ac.currentTime + 0.12;
      const pos0 = Math.max(0, beatToPos(si, fromBeat));
      src = ac.createBufferSource();
      src.buffer = buffers[si];
      gainNode = ac.createGain();
      gainNode.gain.value = MUSIC_VOL;
      src.connect(gainNode);
      gainNode.connect(ac.destination);
      const r0 = rateFor(si, Math.max(fromBeat, s.start));
      src.playbackRate.setValueAtTime(r0, t0);
      segs = [{ ctx: t0, pos: pos0, rate: r0 }];
      // speed up at each later lap
      s.rates.forEach((r, li) => {
        const b = s.start + li * LAP;
        if (b <= fromBeat || li === 0) return;
        const p = beatToPos(si, b);
        const t = ctxAt(p);
        src.playbackRate.setValueAtTime(r, t);
        segs.push({ ctx: t, pos: p, rate: r });
      });
      src.start(t0, pos0);
      if (countTo != null) {
        for (let k = 4; k >= 1; k--) {
          const p = beatToPos(si, countTo - k);
          if (p >= pos0) sfx('count', ctxAt(p));
        }
      }
      return t0;
    }
    function stopSong() {
      if (src) { try { src.stop(); } catch (e) { /* already stopped */ } src.disconnect(); }
      src = null; segs = []; song = -1;
    }

    // Song 1 slows down and fades after its last lap; song 2 comes in.
    function slowIntoSong2() {
      const end = beatToPos(0, SONGS[0].start + 3 * LAP);
      const t = ctxAt(end);
      const r = segs[segs.length - 1].rate;
      src.playbackRate.setValueAtTime(r, t);
      src.playbackRate.linearRampToValueAtTime(0.55, t + 1.6);
      gainNode.gain.setValueAtTime(MUSIC_VOL, t);
      gainNode.gain.linearRampToValueAtTime(0, t + 1.8);
      return t + 1.9;
    }

    /* ---------- game state ---------- */
    let heartsLeft = MAX_HALVES, hits = 0, total = 0, slot = -1, game = null, running = false, raf = 0;
    let retryLap = 1, wrapStage = 1, transition = null, losing = false, nextHeal = 0;
    let playedNow = 0, immuneUntil = -1;
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));

    // heartsLeft counts halves: 20 = ten full hearts
    function drawHearts() {
      hearts.forEach((h, i) => setPic(h, heartsLeft >= 2 * i + 2 ? 'heart-full'
        : heartsLeft === 2 * i + 1 ? 'heart-half' : 'heart-empty'));
    }
    function score(ok, weight) {
      total += weight || 1; if (ok) hits += weight || 1;
      if (AUTO) (window.__d24log = window.__d24log || []).push([lapNow(), slot >= 0 ? PLAN[slot].game.key : '-', +relNow.toFixed(2), ok, new Error().stack.split(String.fromCharCode(10))[2].trim()]);
    }
    const msOff = (db) => Math.abs(db) * BEAT / (segs.length ? segs[segs.length - 1].rate : 1) * 1000;
    function rateNow() {
      if (!segs.length || !ac) return 1;
      let s = segs[0];
      const t = ac.currentTime;
      for (const g of segs) if (g.ctx <= t) s = g;
      return s.rate;
    }
    // the cue nearest to beat rb that fits; null if none is close enough
    function nearest(cues, rb, fits) {
      let best = null, bd = 1e9;
      for (const c of cues) {
        if (c.done || !fits(c)) continue;
        const d = Math.abs(c.b - rb);
        if (d < bd) { bd = d; best = c; }
      }
      if (!best) return null;
      const ms = bd * BEAT / rateNow() * 1000;
      return ms <= OK_MS ? best : null;
    }
    // A tap that isn't on a cue's beat: it's a miss, like in any rhythm game.
    // A tap off the beat: if a cue is coming up (or just went by) it counts as that cue's miss, so one
    // mistake never costs twice (tapping late used to cost half for the tap and half for the cue).
    function offBeat(rb) {
      const c = (game && game.cues || []).find((k) => !k.done && !k.look && !k.jelly && Math.abs(k.b - rb) < 0.5);
      if (c) c.done = true;
      sfx('miss'); slip();
    }
    // Every slip costs half a heart: a missed beat, an off-beat tap, the jelly, a wrong present,
    // being caught. (A wrong wafer wish costs a whole one.)
    function slip() { score(false); loseHeart(1); }
    const lateBy = (c, rb) => (rb - c.b) * BEAT / rateNow() * 1000 > OK_MS;

    /* ---------- the five games ---------- */
    const G = {};

    // 1. Spin Mania. One pose per beat, round and back: side, diagonal, back, top, back, diagonal, side.
    const SPIN = ['left', 2, 3, 4, 5, 6, 'right', 6, 5, 4, 3, 2];
    G.spin = {
      enter(lap) {
        this.calls = SPIN_CALLS[lap];
        this.look = new Set(LOOKS[lap]);
        this.warn = new Set(LOOKS[lap].map((b) => b - 1));
        this.cues = this.calls.map((c) => ({ b: c + 1, call: c }))
          .concat(LOOKS[lap].map((b) => ({ b, look: true })));
        this.frame = 0; this.liftAt = -9; this.caught = -1;
        pose(s1coby, 'coby-whistle', 40, 97, K.coby);
        pose(s1mania, 'mania-up', 47, 99.5, K.mania);
        show(s1melka, false);
      },
      input(rb) {
        const near = Math.round(rb);
        if (this.look.has(near) && Math.abs(rb - near) * BEAT / rateNow() * 1000 <= OK_MS * 1.5) {
          if (this.caught >= 0 && rb - this.caught < 1.5) return;   // already caught this time
          const lc = this.cues.find((c) => c.look && c.b === near);
          if (lc) lc.done = true;
          this.caught = near;
          sfx('bad'); slip();
          return;
        }
        const c = nearest(this.cues, rb, (k) => !k.look);
        if (!c) { offBeat(rb); return; }
        c.done = true;
        this.frame = (this.frame + 2) % SPIN.length;   // half a turn: two poses
        this.liftAt = rb;
        sfx('spin'); score(true);
      },
      frameAt(rb) {
        for (const c of this.cues) {
          if (c.done || !lateBy(c, rb)) continue;
          c.done = true;
          if (c.look) score(true); else slip();   // waiting while Melka looks is right
        }
        const b = Math.floor(rb);
        const looking = this.look.has(b);
        const warning = this.warn.has(b) && !looking;
        const caught = this.caught >= 0 && rb - this.caught < 1.5;
        // Melka. Her peeks keep the sheet's full height, so they share one size and one floor line;
        // the wall edge down their left side goes on the doorway's left jamb (x 59%).
        if (caught) { pose(s1melka, 'melka-angry', 67, 83, MELKA_K); show(s1melka, true); }
        else if (looking) {
          pose(s1melka, rb - b < 0.5 ? 'melka-peek2' : 'melka-peek3', 59, 83, MELKA_K, 'l'); show(s1melka, true);
        } else if (warning) { pose(s1melka, 'melka-peek1', 59, 83, MELKA_K, 'l'); show(s1melka, true); }
        else show(s1melka, false);
        // Coby and Mania
        const up = rb - this.liftAt;
        if (caught) {
          pose(s1coby, 'coby-caught', 40, 97, K.coby);
          pose(s1mania, 'mania-cry', 47, 99.5, K.mania);
        } else if (up >= 0 && up < 0.75) {
          // lifted and spun: two poses of the turn, then she's put down again
          pose(s1coby, up < 0.3 ? (this.frame % 4 ? 'coby-hold-yay' : 'coby-hold-yay2') : 'coby-hold', 40, 97, K.coby);
          const k = (this.frame - 2 + (up < 0.37 ? 1 : 2) + SPIN.length) % SPIN.length;
          pose(s1mania, 'mania-fly-' + SPIN[k], 40, 37, K.maniaFly);   // on his fists
        } else {
          pose(s1coby, b % 2 ? 'coby-whistle2' : 'coby-whistle', 40, 97, K.coby);
          // the cue: on a call beat Mania throws her arms up with a squeal ("up!")
          const calling = this.cues.some((c) => !c.look && !c.done && c.b - rb > 0 && c.b - rb <= 0.5);
          pose(s1mania, calling ? 'mania-yay' : 'mania-up', 47, 99.5, K.mania);
        }
      },
    };

    // 2. The wafer
    G.wafer = {
      enter(lap) {
        this.who = PEOPLE[lap - 1];
        // laps 4-6 are faster, so the wishes show half a beat sooner and stay a touch longer
        this.open = lap >= 4 ? 0.5 : 1;
        this.close = lap >= 4 ? 7.8 : 7.6;
        this.state = 'wait'; this.picked = 0; this.broken = false;
        const w = WISHES[this.who];
        const words = w.good.map((t) => ({ t, good: true })).concat(w.bad.map((t) => ({ t, good: false })));
        for (let i = words.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [words[i], words[j]] = [words[j], words[i]];
        }
        s2tiles.innerHTML = '';
        this.btns = words.map((w2) => {
          const b = A.el('button', 'wig-tile', w2.t);
          b.type = 'button';
          b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.pick(b, w2); });
          s2tiles.appendChild(b);
          return b;
        });
        s2tiles.classList.remove('on');
        s2timer.classList.remove('on');
        this.pose('idle');
        setPic(s2wafer, 'wafer'); put(s2wafer, 50, 66, 13); show(s2wafer, true);
      },
      pose(p) {
        // standing on the kitchen floor (the bottom edge); lined up on their backs
        pose(s2who, 'w-' + this.who + '-' + p, this.who === 'mania' ? 14 : 6, FEET[this.who] || 120, K.wafer(this.who), 'l');
        pose(s2coby, 'w-coby-' + p, 94, 120, K.wafer('coby'), 'r');
      },
      pick(b, w) {
        if (this.state !== 'pick' || b.disabled) return;
        b.disabled = true;
        if (w.good) {
          b.classList.add('good');
          sfx('tick');
          if (++this.picked === 3) this.finish(true);
        } else {
          b.classList.add('bad');
          this.finish(false);
        }
      },
      finish(ok) {
        this.state = ok ? 'won' : 'lost';
        this.btns.forEach((b) => { b.disabled = true; });
        s2timer.classList.remove('on');
        score(ok, 3);
        this.pose(ok ? 'yay' : 'sad');
        if (!ok) { flash('Objection!', 'no'); later(700, unflash); }   // a right wish: just smiles and a chime
        if (ok) sfx('good');
        else { sfx('bad'); loseHeart(); }
      },
      input() {},
      frameAt(rb) {
        if (rb >= this.open && !this.broken) {
          this.broken = true;
          setPic(s2wafer, 'wafer-snap'); put(s2wafer, 50, 68, 16);
          this.pose('talk');
          this.state = 'pick';
          s2tiles.classList.add('on'); s2timer.classList.add('on');
        }
        if (this.state === 'pick') {
          const left = Math.max(0, 1 - (rb - this.open) / (this.close - this.open));
          s2bar.style.width = (left * 100) + '%';
          if (left <= 0) this.finish(false);
        }
        if (this.state === 'won' && rb >= 7) this.pose(Math.floor(rb) % 2 ? 'eat' : 'yay');
      },
      leave() { if (this.state === 'pick') this.finish(false); },   // out of time, even if a frame was skipped
      sounds(lap) { return [{ b: lap >= 4 ? 0.5 : 1, kind: 'snap' }]; },
    };

    // 3. Dinner
    G.eat = {
      enter(lap) {
        this.dish = DISHES[lap - 1];
        this.cues = [];
        [1, 4].forEach((p) => {
          const jelly = JELLY[lap].includes(p);
          this.cues.push({ b: p + 1, jelly, poof: p }, { b: p + 2, jelly, poof: p });
        });
        this.stage = 0; this.food = null; this.mood = 'neutral'; this.moodUntil = 0;
        this.face = 'eat-idle'; this.faceUntil = 0; this.poofAt = -9;
        S3.bg && setPic(S3.bg, 'bg-table-neutral');
        pose(s3coby, 'eat-idle', 50, 46.5, K.eat);
        show(s3dish, false); show(s3poof, false);
      },
      setFace(f, until) { this.face = f; this.faceUntil = until; },
      input(rb) {
        const c = nearest(this.cues, rb, () => true);
        if (!c) { this.setFace('eat-open', rb + 0.5); offBeat(rb); return; }   // chewing air
        c.done = true;
        if (c.jelly) {
          this.setFace('eat-yuck', rb + 1.2);
          sfx('yuck'); slip(); return;
        }
        this.stage++;
        this.setFace('eat-bite', rb + 0.35);
        sfx('bite'); score(true);
        if (this.stage >= 2) { this.mood = 'happy'; this.moodUntil = rb + 1; }
      },
      frameAt(rb) {
        for (const c of this.cues) {
          if (c.done || !lateBy(c, rb)) continue;
          c.done = true;
          if (c.jelly) score(true);            // left the jelly alone: good
          else slip();
        }
        // the food: a poof on beats 1 and 4
        for (const p of [1, 4]) {
          if (rb >= p && this.poofAt < p) {
            this.poofAt = p; this.stage = 0;
            this.food = JELLY[lapNow()].includes(p) ? 'jelly' : this.dish;
          }
        }
        if (this.food) {
          const st = this.food === 'jelly' ? 1 : Math.min(3, this.stage + 1);
          pose(s3dish, this.food + '-' + st, 50, 50.5, K.dish); show(s3dish, true);
          // the jelly wobbles, so you can see it's the one not to eat
          if (this.food === 'jelly') s3dish.style.transform += Math.floor(rb * 4) % 2 ? ' rotate(6deg)' : ' rotate(-6deg)';
        }
        show(s3poof, rb - this.poofAt < 0.4);
        if (rb - this.poofAt < 0.4) { setPic(s3poof, rb - this.poofAt < 0.2 ? 'poof' : 'poof2'); put(s3poof, 50, 52, 11); }
        if (this.food === 'jelly' && rb > this.poofAt + 2.5) { this.food = null; show(s3dish, false); }
        // Coby's face
        let f = this.face;
        if (rb > this.faceUntil) {
          // the cue: Coby lifts his fork, mouth open, for the whole beat before a bite
          const next = this.cues.find((c) => !c.done && !c.jelly && c.b - rb > 0 && c.b - rb <= 0.5);
          if (rb >= 7) f = 'eat-full';
          else if (next) f = 'eat-open';            // the cue: mouth opens just before a bite
          else if (this.face === 'eat-bite') f = Math.floor(rb * 2) % 2 ? 'eat-chew' : 'eat-chew2';
          else if (this.mood === 'happy' && rb < this.moodUntil) f = 'eat-happy';
          else f = 'eat-idle';
        }
        pose(s3coby, f, 50, 46.5, K.eat);
        const m = rb < this.moodUntil ? this.mood : 'neutral';
        setPic(S3.bg, 'bg-table-' + m);
      },
    };

    // 4. Presents
    G.sort = {
      enter(lap) {
        this.cues = GIFTS[lap].map((b) => ({ b: b + 1, at: b, dir: DIRS[Math.floor(Math.random() * 4)],
          gift: 1 + Math.floor(Math.random() * 9) }));
        this.cur = null; this.throwAt = -9; this.throwDir = 'up'; this.missAt = -9;
        s4piles.innerHTML = '';
        show(s4gift, false); show(s4poof, false);
        this.handIdle();
      },
      // Coby's arm reaches in from the bottom-right corner, fist first. The fist goes at (x, y).
      arm(name, x, y) {
        show(s4hand, true);
        setPic(s4hand, 'arm-' + name);   // long sleeve: the arm comes from past the corner
        s4hand.style.left = x + '%'; s4hand.style.top = y + '%'; s4hand.style.height = (name === 'hand' ? 16 : 16 * 235 / 164) + '%';
        s4hand.style.transformOrigin = '100% 50%';
        s4hand.style.transform = 'translate(-100%, -50%) rotate(' + ARM_DEG + 'deg)';
      },
      // waiting: the hand hangs back near the corner; swiping: the fist sweeps through the gift
      // the hand comes up, ready, on the "and" before the swipe
      handIdle(rb) {
        if (this.cur && this.cur.b - rb <= 0.5) this.arm('hand', 74, 77); else show(s4hand, false);
      },
      handPush(dir) {
        const d = { up: [0, -7], down: [0, 7], left: [-7, 0], right: [7, 0] }[dir];
        this.arm('hand-throw', 50 + d[0], 52 + d[1]);
      },
      input(rb, dir) {
        if (!dir) return;
        const c = nearest(this.cues, rb, () => true);
        if (!c) { offBeat(rb); return; }
        c.done = true;
        if (c.dir !== dir) { this.missAt = rb; sfx('miss'); slip(); this.toPile(c, dir, true); return; }
        this.toPile(c, dir, false);
        sfx('throw'); score(true);
      },
      toPile(c, dir, wrong) {
        this.throwAt = nowRel(); this.throwDir = dir;
        if (this.cur === c) { this.cur = null; show(s4gift, false); }
        if (wrong) return;
        const p = PILES[dir];
        const n = s4piles.children.length;
        const g = pic('gift-' + c.gift, 'wig-piled');
        put(g, p.x + ((n * 7) % 5 - 2) * 1.6, p.y + ((n * 3) % 4 - 1.5) * 1.2, 10);
        s4piles.appendChild(g);
      },
      frameAt(rb) {
        for (const c of this.cues) {
          if (!c.done && rb >= c.at && this.cur !== c && !(this.cur && rb < this.cur.b)) {
            this.cur = c;
            setPic(s4giftImg, 'gift-' + c.gift);
            s4tag.textContent = PILES[c.dir].who;
            s4tag.style.background = PILES[c.dir].color;
            s4tag.style.color = PILES[c.dir].ink;
            show(s4gift, true);
          }
          if (!c.done && lateBy(c, rb)) {
            c.done = true; sfx('miss'); slip();
            if (this.cur === c) { this.cur = null; show(s4gift, false); this.missAt = rb; }
          }
        }
        if (rb - this.throwAt < 0.35) this.handPush(this.throwDir); else this.handIdle(rb);
        // the cue: each gift lands with a poof (and a thump); a missed one vanishes in a puff
        const landed = this.cur && rb - this.cur.at < 0.3;
        show(s4poof, landed || rb - this.missAt < 0.35);
        if (landed) { setPic(s4poof, 'poof2'); put(s4poof, 50, 64, 26); }
        else if (rb - this.missAt < 0.35) { setPic(s4poof, 'poof'); put(s4poof, 50, 60, 22); }
      },
    };

    // 5. Unwrap
    G.wrap = {
      enter(lap) {
        this.lap = lap;
        // call and response: the paper crinkles (and the gift wiggles), rip it on the next beat
        this.cues = [1, 2].map((c) => ({ b: c + 1, call: c }));
        this.shake = -9; this.done = false;
        setPic(s5gift, 'wrap-' + wrapStage); put(s5gift, 50, 82, 52);
      },
      input(rb) {
        const c = nearest(this.cues, rb, () => true);
        if (!c) { offBeat(rb); return; }
        c.done = true; this.shake = rb; sfx('rip'); score(true);
      },
      frameAt(rb) {
        for (const c of this.cues) if (!c.done && lateBy(c, rb)) { c.done = true; slip(); }
        if (rb >= 3.5 && !this.done) {
          this.done = true;
          wrapStage = Math.min(7, this.lap + 1);
          if (wrapStage <= 6) sfx('rip');
        }
        const name = wrapStage === 7 && this.done ? 'cats-1' : 'wrap-' + wrapStage;
        const wiggle = this.cues.some((c) => !c.done && ((rb >= c.b - 1 && rb < c.b - 0.75) || (rb >= c.b - 0.5 && rb < c.b - 0.25)));
        const tilt = rb - this.shake < 0.3 ? (Math.floor(this.shake) % 2 ? ' rotate(9deg)' : ' rotate(-9deg)')
          : wiggle ? (Math.floor(rb * 6) % 2 ? ' rotate(4deg)' : ' rotate(-4deg)') : '';
        setPic(s5gift, name); put(s5gift, 50, 82, name.startsWith('cats') ? 58 : 52, tilt);
      },
    };

    /* ---------- running the door ---------- */
    const lapNow = () => (slot >= 0 ? PLAN[slot].lap : 1);
    let relNow = 0;
    const nowRel = () => relNow;

    // heartsLeft counts halves; every mistake costs a whole heart (2)
    function loseHeart(halves) {
      // a moment of mercy: after losing some heart, the next beat can't take any more
      if (playedNow < immuneUntil) return;
      immuneUntil = playedNow + 1;
      heartsLeft = Math.max(0, heartsLeft - (halves || 2));
      sfx('ouch');
      // at dinner, the whole family turns to look at Coby
      if (game === G.eat) { G.eat.mood = 'away'; G.eat.moodUntil = relNow + 1.4; }
      drawHearts();
      retryLap = lapNow();
      if (heartsLeft <= 0 && !losing) { losing = true; later(500, lose); }
    }

    // Rhythm Heaven's cue grammar, the same in every game: before each press there are two cue
    // sounds, one beat before and half a beat before (ONE - and - PRESS), so the cue itself counts
    // you in. Only the sounds differ: Mania's u-up!, the plate's thunk and Coby's fork, a gift's
    // thump and his hand's swish, the paper's crinkles. Before a beat you must NOT press there's a
    // different call: Melka's hm... hm?, the jelly's wobbles. Nothing sounds on the press beat
    // except your own hit.
    const CUES = {
      spin: { one: 'up1', and: 'up2', x: 47, y: 60 },
      eat: { one: 'thunk', and: 'ting', x: 63, y: 52 },
      sort: { one: 'thump', and: 'swish', x: 59, y: 36 },
      wrap: { one: 'crinkle', and: 'crinkle2', x: 66, y: 22 },
    };
    const pressBeats = (g) => (g.cues || []).filter((c) => !c.look && !c.jelly).map((c) => c.b);
    const dontBeats = (g) => (g.cues || []).filter((c) => c.look || c.jelly).map((c) => c.b);
    function soundsFor(key, g, lap) {
      if (g.sounds) return g.sounds(lap);
      const cue = CUES[key], out = [];
      if (!cue) return out;
      const presses = pressBeats(g);
      presses.forEach((b) => {
        if (!presses.includes(b - 1)) out.push({ b: b - 1, kind: cue.one });
        out.push({ b: b - 0.5, kind: cue.and });
      });
      if (key === 'spin') g.warn.forEach((w) => out.push({ b: w, kind: 'warn1' }, { b: w + 0.5, kind: 'warn2' }));
      if (key === 'eat') JELLY[lap].forEach((p) => out.push({ b: p, kind: 'wobble' },
        { b: p + 0.5, kind: 'wobble2' }, { b: p + 1.5, kind: 'wobble2' }));
      return out;
    }

    // The cue sign follows the same count: a small "!" on the ONE, a big "!" on the "and".
    // A red "✕" before (and on) a beat you mustn't press.
    let badges = [];
    function badgesFor(key, g) {
      const cue = CUES[key], out = [];
      if (!cue) return out;
      const presses = pressBeats(g);
      presses.forEach((b) => {
        if (!presses.includes(b - 1)) out.push({ from: b - 1, to: b - 0.5, go: true, big: false });
        out.push({ from: b - 0.5, to: b, go: true, big: true });
      });
      const nx = key === 'spin' ? 70 : cue.x, ny = key === 'spin' ? 20 : cue.y;
      dontBeats(g).forEach((b) => {
        out.push({ from: b - 1, to: b - 0.5, go: false, big: false, x: nx, y: ny });
        out.push({ from: b - 0.5, to: b + 0.5, go: false, big: true, x: nx, y: ny });
      });
      out.forEach((k) => { if (k.x == null) { k.x = cue.x; k.y = cue.y; } });
      return out;
    }
    function drawSign(rb) {
      const s2 = badges.find((k) => rb >= k.from && rb < k.to);
      if (!s2) { cueSign.className = 'wig-cue'; return; }
      cueSign.className = 'wig-cue on ' + (s2.go ? 'go' : 'no') + (s2.big ? ' big' : '');
      cueSign.textContent = s2.go ? '!' : '✕';
      cueSign.style.left = s2.x + '%';
      cueSign.style.top = s2.y + '%';
    }

    // Leaving a game: any cue not reached is settled, and a game with fewer than half its beats hit
    // costs half a heart (the wafer has its own rule).
    let gameStart = { hits: 0, total: 0 }, leftSlot = -1;
    function leaveSlot() {
      if (slot < 0 || !game || leftSlot === slot) return;
      leftSlot = slot;
      if (AUTO) autoplay(PLAN[slot], 99);   // testing: a skipped frame mustn't cost the autoplayer
      if (game.leave) game.leave();
      for (const c of game.cues || []) {
        if (c.done) continue;
        c.done = true;
        if (c.look || c.jelly) score(true); else slip();
      }
    }

    function enterSlot(i) {
      leaveSlot();
      slot = i;
      const p = PLAN[i];
      game = G[p.game.key];
      onScene(p.game.key);
      lapTag.textContent = 'Lap ' + p.lap + ' / 6';
      game.enter(p.lap);
      gameStart = { hits, total };
      badges = badgesFor(p.game.key, game);
      soundsFor(p.game.key, game, p.lap).forEach((e) => sfx(e.kind, ctxAt(beatToPos(song, p.start + e.b))));
      flash(p.game.title);
    }

    function tick() {
      raf = requestAnimationFrame(tick);
      if (!running || song < 0) return;
      const b = nowBeat();
      beatLamp.classList.toggle('on', b > -0.05 && b - Math.floor(b) < 0.18);
      // count-in
      const first = PLAN.findIndex((p) => p.si === song);
      const lastOfSong = PLAN.length - 1 - [...PLAN].reverse().findIndex((p) => p.si === song);
      if (slot < first && b < PLAN[first].start) {
        const k = Math.floor(PLAN[first].start - b);
        if (transition === 'part2' && b < PLAN[first].start - 4) flash('Faster now!', 'big');
        else if (k >= 1 && k <= 4) flash(k === 4 ? 'Ready?' : String(k));
        return;
      }
      // which slot are we in
      let i = slot;
      while (i + 1 < PLAN.length && PLAN[i + 1].si === song && b >= PLAN[i + 1].start) i++;
      if (i < first) i = first;
      if (i !== slot && b >= PLAN[i].start) enterSlot(i);
      if (!game) return;
      const p = PLAN[slot];
      const rb = b - p.start;
      relNow = rb;
      // every 1.5 laps played, a heart comes back (up to ten)
      const played = (p.lap - 1) * LAP + (p.start - SONGS[p.si].start - p.li * LAP) + rb;
      playedNow = played;
      if (played >= nextHeal) {
        nextHeal += 1.5 * LAP;
        if (heartsLeft < MAX_HALVES && heartsLeft > 0) {
          heartsLeft = Math.min(MAX_HALVES, heartsLeft + 2);
          drawHearts(); sfx('heal');
          hud.classList.add('heal'); later(700, () => hud.classList.remove('heal'));
        }
      }
      if (rb > 0.6 && card.className.indexOf('yes') < 0 && card.className.indexOf('no') < 0) unflash();
      if (AUTO) autoplay(p, rb);
      game.frameAt(rb);
      drawSign(rb);
      if (AUTO) {
        wrap.dataset.test = [p.lap, p.game.key, rb.toFixed(2), hits + '/' + total, heartsLeft, rateNow()].join(' ');
      }
      // end of a song
      if (slot === lastOfSong && rb >= p.len) {
        if (song === 0 && transition !== 'slowing') {
          leaveSlot();
          transition = 'slowing';
          const t2 = slowIntoSong2();
          flash('Halfway!', 'big');
          later((t2 - ac.currentTime) * 1000 - 50, () => {
            if (!running) return;
            transition = 'part2';
            playSong(1, 0, t2, SONGS[1].start);
          });
        } else if (song === 1) {
          leaveSlot();
          if (heartsLeft > 0) win();
        }
      }
    }

    // Testing only (?auto): hit every cue right on the beat, pick the good wishes.
    function autoplay(p, rb) {
      const g = game;
      if (p.game.key === 'wafer') {
        if (g.state === 'pick' && rb >= 3) {
          const i = g.btns.findIndex((b) => !b.disabled && WISHES[g.who].good.includes(b.textContent));
          if (i >= 0) g.pick(g.btns[i], { good: true });
        }
        return;
      }
      for (const c of g.cues || []) {
        if (c.done || c.look || c.jelly || c.auto || rb < c.b) continue;
        c.auto = true;
        // right on the cue's beat (a hidden test page only draws about once a second)
        if (p.game.key === 'sort') g.input(c.b, c.dir);
        else g.input(c.b);
      }
    }

    // The timing check: 8 claps, she taps along; the median lateness of her taps is how late the
    // sound reaches her. Kept in localStorage, so it's done once.
    let check = null;
    function timingCheck(then) {
      if (ac.state === 'suspended') ac.resume();
      const gap = 0.62, t0 = ac.currentTime + 1.2;
      check = { claps: [], taps: [] };
      for (let k = 0; k < 8; k++) { sfx('clap', t0 + k * gap); check.claps.push(t0 + k * gap); }
      endScreen('start', [A.el('p', 'wig-big', 'Timing check'),
        A.el('p', '', 'Tap (click, tap or Space) right on each of the 8 claps.')]);
      later((t0 + 8 * gap + 0.5 - ac.currentTime) * 1000, () => {
        const d = check.taps.map((t) => {
          const c = check.claps.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
          return t - c;
        }).filter((x) => Math.abs(x) < 0.31).sort((a, b) => a - b);
        check = null;
        if (d.length < 4) {
          endScreen('start', [A.el('p', 'wig-big', 'Timing check'),
            A.el('p', '', 'I didn’t catch enough taps. Try again?'),
            button('Try again', () => timingCheck(then))]);
          return;
        }
        delay = Math.max(-0.05, Math.min(0.5, d[d.length >> 1]));
        localStorage.setItem(DELAY_KEY, String(delay));
        endScreen('start', [A.el('p', 'wig-big', 'Timing check'),
          A.el('p', '', 'Your sound reaches you about ' + Math.round(delay * 1000) + ' ms late. Saved: the game allows for it.'),
          button('Start', then), button('Check again', () => timingCheck(then))]);
      });
    }

    function press(dir) {
      if (check) { check.taps.push(ac.currentTime); return; }
      if (!running || !game || slot < 0) return;
      if (ac && ac.state === 'suspended') ac.resume();
      const rb = nowBeat() - PLAN[slot].start;
      const key = PLAN[slot].game.key;
      if (key === 'sort') { if (dir) game.input(rb, dir); }
      else if (!dir) game.input(rb);
    }

    function startAt(lap, gameKey) {
      over.className = 'wig-over';
      over.innerHTML = '';
      timers.splice(0).forEach(clearTimeout);
      heartsLeft = MAX_HALVES; drawHearts();
      hits = 0; total = 0; transition = null;
      let i = PLAN.findIndex((p) => p.lap === lap && (!gameKey || p.game.key === gameKey));
      if (i < 0) i = 0;
      wrapStage = PLAN[i].lap;
      slot = i - 1;
      game = null;
      const p = PLAN[i];
      onScene(p.game.key);
      G[p.game.key].enter(p.lap);
      running = true;
      if (ac.state === 'suspended') ac.resume();
      leftSlot = -1; losing = false; immuneUntil = -1;
      nextHeal = (p.lap - 1) * LAP + (p.start - SONGS[p.si].start - p.li * LAP) + 1.5 * LAP;
      playSong(p.si, p.start - 4, 0, p.start);
    }

    function endScreen(cls, kids) {
      cueSign.className = 'wig-cue';
      over.innerHTML = '';
      const box = A.el('div', 'wig-box');
      kids.forEach((k) => box.appendChild(k));
      over.appendChild(box);
      over.className = 'wig-over on ' + cls;
    }
    const button = (text, fn) => {
      const b = A.el('button', 'wig-btn', text);
      b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      return b;
    };

    function lose() {
      running = false;
      stopSong();
      onScene('eat');
      setPic(S3.bg, 'bg-table-away');
      show(s3dish, false); show(s3poof, false);
      pose(s3coby, 'eat-yuck', 50, 46.5, K.eat);
      unflash();
      const m = pic('melka-angry', 'wig-boxpic');
      endScreen('lose', [m, A.el('p', 'wig-big', 'Coby you made a mess!!'),
        A.el('p', '', 'Out of hearts. Try again from the start.'),
        button('Try again', () => startAt(1))]);
    }

    function win() {
      running = false;
      onScene('wrap');
      unflash();
      // Parky and Habbi jump out, on the music that's left
      const frames = ['cats-1', 'cats-2', 'cats-3'];
      frames.forEach((f, k) => later(k * 450, () => { setPic(s5gift, f); put(s5gift, 50, 76, 44); }));
      later(1500, () => {
        const pct = total ? Math.round(hits / total * 100) : 100;
        const rating = pct >= 90 ? 'Superb!' : pct >= 70 ? 'Great!' : 'OK!';
        A.celebrate(4000);
        // the family jumps up and down, every other one at a time (stop-motion: stand, jump, stand)
        const KF = 30 / 315;   // Mom stands 30% of the scene tall; everyone else to the same scale
        let up = false;
        const hop = () => {
          FAMILY.forEach((who, k) => {
            pose(s5family[k], ((k % 2 === 0) === up ? 'jump-' : 'stand-') + who, FAMILY_X[k], 99, KF);
            // they're drawn facing right: the three on the right side turn round to face the middle
            if (FAMILY_X[k] > 50) s5family[k].style.transform += ' scaleX(-1)';
            show(s5family[k], true);
          });
          up = !up;
        };
        hop();
        timers.push(setInterval(hop, 330));
        endScreen('win', [A.el('p', 'wig-big', 'Congrats, welcome to the family!'),
          A.el('p', 'wig-rating', rating + ' · ' + pct + '% on the beat'),
          button('Back to the calendar', () => A.close())]);
      });
      later(30000, stopSong);
    }

    // The start card stays short: the rules live in a "How to play" panel.
    function startScreen() {
      onScene('spin');
      G.spin.enter(1);
      endScreen('start', [A.el('p', 'wig-big', 'Wigilia Remix'),
        A.el('p', '', 'Six laps of Christmas Eve, on the beat. Sound on!'),
        (() => {
          const row = A.el('div', 'wig-btnrow');
          const b = button('Loading…', () => {});
          b.disabled = true;
          row.append(b, button('How to play', howToPlay));
          Promise.all(loading).then(() => {
            b.textContent = 'Start';
            b.disabled = false;
            // the first time, the timing check comes first
            b.onclick = () => (delay == null && !AUTO ? timingCheck(go) : go());
            row.appendChild(button('Timing check', () => timingCheck(go)));
          }).catch(() => { b.textContent = 'The music would not load'; });
          return row;
        })()]);
    }
    function go() {
      const n = +TEST;
      if (n >= 1 && n <= 6) startAt(n);
      else if (G[TEST]) startAt(1, TEST);
      else startAt(1);
    }

    function howToPlay() {
      const g = A.el('div', 'wig-rules');
      ['Spin: Mania squeals “up!”, spin her on the next beat. Melka peeking? Don’t move.',
        'Wafer: pick the 3 good wishes before the time runs out.',
        'Presents: a gift thumps down, swipe it to its person (match the colour) on the next beat. Or use the arrow keys.',
        'Unwrap: the paper crinkles, rip on the next beat.'].forEach((t) => g.appendChild(A.el('p', '', t)));
      endScreen('start', [A.el('p', 'wig-big', 'How to play'),
        A.el('p', 'wig-small', 'Tap, click or press Space. Every press is counted in: a sound on ONE, a sound on “and”, then you PRESS. ONE – and – PRESS. A yellow ! shows the count; a red ✕ means don’t press.'),
        g,
        A.el('p', 'wig-dinner', 'Dinner: the plate lands with a THUNK. Don’t bite on the thunk! Bite twice, on the next two beats: thunk – ting – BITE – ting – BITE. Meat jelly wobbles: never bite it.'),
        A.el('p', 'wig-small', 'A missed beat, an off-beat tap, the jelly or a wrong present each cost half a heart. Every 1.5 laps a heart comes back.'),
        button('Back', startScreen)]);
    }

    /* ---------- input ---------- */
    const onKey = (e) => {
      if (e.repeat) return;
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', s: 'down', a: 'left', d: 'right' }[e.key];
      if (dir) { e.preventDefault(); press(dir); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(null); }
    };
    document.addEventListener('keydown', onKey);
    // Tap = the main button. In the presents game a swipe (mouse drag or finger) sends the gift
    // that way; it counts the moment the swipe is long enough, so it's judged on the beat.
    let swipe = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      if (slot >= 0 && PLAN[slot].game.key === 'sort') { swipe = { x: e.clientX, y: e.clientY }; return; }
      press(null);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (Math.hypot(dx, dy) < stage.clientWidth * 0.04) return;
      swipe = null;
      press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    const endSwipe = () => { swipe = null; };
    stage.addEventListener('pointerup', endSwipe);
    stage.addEventListener('pointercancel', endSwipe);

    drawHearts();
    if (!ac) {
      endScreen('start', [A.el('p', 'wig-big', 'This door needs sound'), A.el('p', '', 'Try another browser.')]);
    } else if (TEST === 'lose') { retryLap = 3; lose(); }
    else if (TEST === 'end') { total = 10; hits = 9; win(); }
    else startScreen();
    raf = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey);
      stopSong();
      if (ac) ac.close();
      cache.length = 0;
    };
  },
});
