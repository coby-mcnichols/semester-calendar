/* Day 11: What Were We Even Fighting About?
   A bullet-box boss fight. Melka is furious about something; neither of them remembers what.
   Coby is the little heart in the box: dodge her attacks, and on your turn pick
   BOOP (0 damage, makes it worse), TALK (guess what the fight is about), SNACK (heal) or MERCY.
   Every guess is wrong. After the last one she asks "Do YOU remember?", throws everything,
   runs out of steam, and TALK gets "Honestly? No." Then MERCY turns into a hug.
   All of it is drawn on one 640 x 480 canvas, from her sheets (assets/advent/door11-fight,
   cut by tools/make_door11_fight_art.py). The words are drafts for her to check. */
Advent.day(11, {
  title: 'Day 11 · What Were We Even Fighting About?',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door11-fight/';
    const V = '?v=1';
    const W = 640, H = 480;
    const FONT = '"Pixelify Sans", monospace';

    /* ---------- the words (all drafts) ---------- */
    const INTRO = ['* Melka blocks the way!', '* She looks VERY upset about something.', '* You have no idea what.'];
    const CHECK = ['* MELKA – ATK ∞  DEF 0', '* Furious. Doesn’t remember why.', '* Won’t admit it.'];
    const GUESSES = [
      { id: 'cookie', label: 'The last cookie?', ask: '* “Is this about the last cookie?”', attack: 'sparkle',
        lines: [['I would NEVER fight over a cookie.', 'angry'], ['(She would.)', null], ['...not THIS time.', 'idle']] },
      { id: 'love', label: 'Who loves who more?', ask: '* “Is it about who loves who more?”', attack: 'look',
        lines: [['No, that one’s settled.', 'idle'], ['It’s me.', 'angry']] },
      { id: 'hangup', label: '“No, YOU hang up”?', ask: '* “Is it ‘no, YOU hang up first’?”', attack: 'silent',
        lines: [['That’s a different fight.', 'idle'], ['We’re still on that one too.', 'angry']] },
      { id: 'bad', label: 'I said you’re bad?', ask: '* “Is it because I said you’re bad?”', attack: 'bang',
        lines: [['You DID say that.', 'angry'], ['I’m still mad about it.', 'angry'], ['...but no.', 'surprised']] },
      { id: 'home', label: 'Everyone’s home?', ask: '* “Is it because I said everyone I love is at home?”', attack: 'crescent',
        lines: [['Everyone you love is at home?', 'idle'], ['I’m not AT home.', 'angry'], ['...close, but no.', 'surprised']] },
    ];
    const BOOPS = [
      'You did NOT just boop me in the middle of a fight.',
      'AGAIN?!',
      'I’m adding that to the list of things we’re fighting about.',
    ];
    const SNACKS = [
      { label: 'Hot Cocoa', heal: 12, text: ['* You drink the hot cocoa.', '* Warm all the way down.'] },
      { label: 'Candy Cane', heal: 6, text: ['* You crunch the candy cane.'] },
      { label: 'Half a Cookie', heal: 8, text: ['* You eat half a cookie.', '* She eyes it. Suspicious.'] },
    ];
    const FLAVOR = {
      guessing: [
        ['* Melka is tapping her foot.'],
        ['* Melka crosses her arms. Harder.'],
        ['* Melka is very sure she’s right.', '* About what, she’s not sure.'],
        ['* Melka sighs, loudly, in your direction.'],
        ['* Smells like hot cocoa.', '* Nobody is drinking it.'],
      ],
      asked: [['* Melka is out of breath.', '* She’s still waiting for an answer.']],
      honest: [['* The fight is over.', '* Nobody won. Nobody remembers.']],
    };
    const MAX_HP = 20, HIT = 3;
    let MAX_HP_GOD = false;                     // testing only: nothing hits

    /* ---------- pictures ---------- */
    const imgs = {};
    const load = (n) => { const i = new Image(); i.src = ART + n + '.png' + V; imgs[n] = i; };
    const ANIM = {   // frames, frames a second, and whether it stops on its last frame
      idle: [4, 4], cast: [4, 8, true], slash: [4, 7], hurt: [2, 8, true], weak: [2, 1.5],
      surprised: [1, 1], angry: [1, 1], special: [4, 7],
    };
    for (const [k, [n]] of Object.entries(ANIM)) for (let i = 1; i <= n; i++) load('m-' + k + '-' + i);
    for (let i = 1; i <= 6; i++) { load('face-' + i); load('talk-' + i); }
    ['bit-crescent', 'bit-sparkle', 'bit-vein', 'bit-bang', 'bubble', 'game-over'].forEach(load);
    const ok = (i) => i && i.complete && i.naturalWidth;

    /* ---------- page ---------- */
    const wrap = A.el('div', 'f11');
    const cv = document.createElement('canvas');
    // drawn at twice its 640 x 480 size: sharp enough on a big screen, light enough to stay smooth
    cv.width = W * 2; cv.height = H * 2;
    cv.className = 'f11-cv';
    cv.tabIndex = 0;
    const g = cv.getContext('2d');
    const help = A.el('div', 'f11-help', 'Arrow keys move · Z or Enter chooses · X goes back. Or tap, and drag to move the heart.');
    const after = A.el('div', 'f11-after');
    wrap.append(cv, help, after);
    root.appendChild(wrap);

    /* ---------- state ---------- */
    let alive = true;
    let t = 0;                                  // seconds since the door opened
    let hp = MAX_HP;
    let stage = 'guessing';                     // guessing | asked | honest | won
    const guessed = new Set();
    const snacks = SNACKS.map((s) => ({ ...s, left: 1 }));
    let boops = 0;

    let pose = { name: 'idle', at: 0 };
    let shake = 0;                              // Melka shakes when booped
    let bubble = null;                          // { text, shown }
    let box = { x: 32, y: 250, w: 576, h: 140 };      // drawn
    let boxTo = { ...box };                     // where it's going
    const TEXT_BOX = { x: 32, y: 250, w: 576, h: 140 };
    let content = { mode: 'none' };             // text | list | dodge | none
    let btnSel = 0;
    let menuLive = false;                       // the four buttons take input
    let mercyGold = false;
    let screen = null;                          // 'over' | null
    let zones = [];                             // tappable rectangles, rebuilt every frame

    // what's waiting on the player
    let waiter = null;                          // { kind: 'advance'|'menu'|'list'|'over', resolve }
    let typing = null;                          // { obj, key, speed, done }

    /* ---------- little sounds ---------- */
    let ac = null;
    function audio() {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = false; } }
      return ac || null;
    }
    function beep(freq, len, type, vol) {
      const a = audio();
      if (!a) return;
      const o = a.createOscillator(), v = a.createGain();
      o.type = type || 'square'; o.frequency.value = freq;
      v.gain.setValueAtTime(vol || 0.03, a.currentTime);
      v.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + len);
      o.connect(v); v.connect(a.destination);
      o.start(); o.stop(a.currentTime + len);
    }

    /* ---------- text helpers ---------- */
    const wrapped = new Map();                  // measuring text every frame is slow: remember it
    function wrapText(text, maxW, font) {
      const key = font + '|' + maxW + '|' + text;
      if (!wrapped.has(key)) wrapped.set(key, wrapLines(text, maxW, font));
      return wrapped.get(key);
    }
    function wrapLines(text, maxW, font) {
      g.font = font;
      const out = [];
      for (const para of text.split('\n')) {
        const star = para.startsWith('* ');
        let line = '';
        for (const w of para.split(' ')) {
          const tryL = line ? line + ' ' + w : w;
          if (g.measureText(tryL).width > maxW && line) { out.push(line); line = (star ? '  ' : '') + w; }
          else line = tryL;
        }
        out.push(line);
      }
      return out;
    }
    // Type `obj[key]` out letter by letter; resolves when it's all shown.
    function typeOut(obj, total, speed, blip) {
      return new Promise((resolve) => {
        obj.shown = 0;
        typing = { obj, total, speed, blip, resolve, last: 0 };
      });
    }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const waitFor = (kind) => new Promise((resolve) => { waiter = { kind, resolve }; });

    /* ---------- the box and Melka talking ---------- */
    async function say(lines, opts) {
      opts = opts || {};
      boxTo = { ...TEXT_BOX };
      const text = lines.join('\n');
      content = { mode: 'text', text, portrait: opts.portrait || null, shown: 0 };
      await typeOut(content, text.length, 45, false);
      if (opts.noWait) return;
      await waitFor('advance');
    }
    async function speak(text, poseName) {
      if (poseName) setPose(poseName);
      if (text.startsWith('(')) {   // stage directions go in the box, not her mouth
        await say(['* ' + text]);
        return;
      }
      bubble = { text, shown: 0 };
      await typeOut(bubble, text.length, 32, true);
      await waitFor('advance');
      bubble = null;
    }
    function setPose(name) { if (pose.name !== name) pose = { name, at: t }; }

    async function chooseList(items) {
      content = { mode: 'list', items, sel: Math.max(0, items.findIndex((i) => !i.off)) };
      const r = await waitFor('list');
      return r;
    }
    async function mainMenu(flavor) {
      menuLive = true;
      boxTo = { ...TEXT_BOX };
      const text = flavor.join('\n');
      content = { mode: 'text', text, shown: 0 };
      typeOut(content, text.length, 45, false);
      const r = await waitFor('menu');
      menuLive = false;
      typing = null;
      return r;
    }

    /* ---------- dodging ---------- */
    let fight = null;      // { kind, t, dur, bullets, heart, inv, spawn }
    const held = new Set();
    function dodge(kind) {
      const big = kind === 'final';
      boxTo = big ? { x: 190, y: 252, w: 260, h: 136 } : { x: 235, y: 252, w: 170, h: 136 };
      content = { mode: 'dodge' };
      return new Promise((resolve) => {
        fight = {
          kind, t: -0.7, dur: big ? 12 : 7.5, bullets: [], inv: 0, next: 0, n: 0, resolve,
          heart: { x: 320, y: 320 },
        };
        setPose({ sparkle: 'cast', look: 'angry', silent: 'idle', bang: 'surprised', crescent: 'slash', boop: 'slash', final: 'special' }[kind] || 'angry');
      });
    }
    const rnd = (a, b) => a + Math.random() * (b - a);
    function inner() {
      return { x0: box.x + 6, y0: box.y + 6, x1: box.x + box.w - 6, y1: box.y + box.h - 6 };
    }
    // Each attack adds bullets as time goes on.
    const ATTACKS = {
      silent(f, b) {        // "..." bouncing around: the silent treatment
        if (f.n < 5 && f.t > f.next) {
          f.next = f.t + 0.9; f.n++;
          const a = rnd(0.5, 2.6);
          f.bullets.push({ kind: 'dots', x: rnd(b.x0 + 15, b.x1 - 15), y: b.y0 + 8, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, r: 11, bounce: true });
        }
      },
      look(f, b) {          // angry veins raining down, faster and faster
        if (f.t > f.next) {
          f.next = f.t + Math.max(0.2, 0.4 - f.t * 0.025);
          f.bullets.push({ kind: 'bit-vein', x: rnd(b.x0 + 6, b.x1 - 6), y: b.y0 - 14, vx: 0, vy: 95 + f.t * 12, r: 8, spin: rnd(-3, 3) });
        }
      },
      sparkle(f, b) {       // fans of sparkles from her hand, with one gap in each
        if (f.t > f.next) {
          f.next = f.t + 0.75;
          const cx = rnd(b.x0 + 30, b.x1 - 30), gap = Math.floor(rnd(0, 6));
          for (let i = 0; i < 6; i++) {
            if (i === gap) continue;
            const a = Math.PI / 2 + (i - 2.5) * 0.28;
            f.bullets.push({ kind: 'bit-sparkle', x: cx, y: b.y0 - 10, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, r: 7, spin: 4 });
          }
        }
      },
      crescent(f, b, fast) {   // crescents sweeping across from the sides
        if (f.t > f.next) {
          f.next = f.t + (fast ? 0.55 : 0.7);
          const left = f.n++ % 2 === 0;
          const y = Math.random() < 0.35 ? f.heart.y : rnd(b.y0 + 14, b.y1 - 14);
          f.bullets.push({ kind: 'bit-crescent', x: left ? b.x0 - 24 : b.x1 + 24, y, vx: (left ? 1 : -1) * (fast ? 210 : 170), vy: 0, r: 13, scale: 0.5, flip: !left });
        }
      },
      bang(f) {             // "!" lands where the heart is, after a blink of warning
        if (f.t > f.next) {
          f.next = f.t + 0.6;
          f.bullets.push({ kind: 'bit-bang', x: f.heart.x, y: f.heart.y, vx: 0, vy: 0, r: 11, warn: 0.55, life: 0.45 });
        }
      },
      boop(f, b) { ATTACKS.crescent(f, b, true); },
      final(f, b) {         // everything at once: veins, then crescents, then sparkles join in
        if (!f.sub) f.sub = [['look', 0], ['crescent', 1], ['sparkle', 4]].map(([k, at]) => ({ k, next: at, n: 0 }));
        for (const s of f.sub) {
          if (s.k === 'look' && f.t > 4 && f.t < 8) continue;          // a breather for the sparkles
          const view = { t: f.t, next: s.next, n: s.n, bullets: f.bullets, heart: f.heart };
          ATTACKS[s.k](view, b);
          s.next = view.next + (s.k === 'look' ? 0.25 : 0); s.n = view.n;  // veins a bit sparser here
        }
      },
    };

    function updateFight(dt) {
      const f = fight;
      f.t += dt;
      const b = inner();
      const h = f.heart;
      // move the heart
      let mx = 0, my = 0;
      if (held.has('left')) mx -= 1;
      if (held.has('right')) mx += 1;
      if (held.has('up')) my -= 1;
      if (held.has('down')) my += 1;
      const sp = 150 * dt;
      h.x += mx * sp; h.y += my * sp;
      h.x = Math.max(b.x0 + 8, Math.min(b.x1 - 8, h.x));
      h.y = Math.max(b.y0 + 8, Math.min(b.y1 - 8, h.y));
      if (f.t < 0) return;                       // the box is still settling
      if (f.t < f.dur) ATTACKS[f.kind](f, b);
      f.inv = Math.max(0, f.inv - dt);
      for (const u of f.bullets) {
        if (u.warn > 0) { u.warn -= dt; continue; }
        if (u.life != null) { u.life -= dt; if (u.life <= 0) u.dead = true; }
        u.x += u.vx * dt; u.y += u.vy * dt;
        if (u.spin) u.rot = (u.rot || 0) + u.spin * dt;
        if (u.bounce) {
          if (u.x < b.x0 + 14 || u.x > b.x1 - 14) { u.vx *= -1; u.x = Math.max(b.x0 + 14, Math.min(b.x1 - 14, u.x)); }
          if (u.y < b.y0 + 6 || u.y > b.y1 - 6) { u.vy *= -1; u.y = Math.max(b.y0 + 6, Math.min(b.y1 - 6, u.y)); }
          if (f.t > f.dur) u.dead = true;
        }
        if (u.x < b.x0 - 60 || u.x > b.x1 + 60 || u.y < b.y0 - 60 || u.y > b.y1 + 40) u.dead = true;
        if (!u.dead && f.inv <= 0 && !MAX_HP_GOD && Math.hypot(u.x - h.x, u.y - h.y) < u.r + 5) {
          f.inv = 1; hp = Math.max(0, hp - HIT);
          beep(140, 0.18, 'sawtooth', 0.05);
          if (hp <= 0) return endFight(false);
        }
      }
      f.bullets = f.bullets.filter((u) => !u.dead);
      if (f.t > f.dur + 0.6 && !f.bullets.some((u) => !u.bounce)) endFight(true);
    }
    function endFight(survived) {
      const f = fight;
      fight = null;
      held.clear();
      content = { mode: 'none' };
      boxTo = { ...TEXT_BOX };
      f.resolve(survived);
    }

    async function attack(kind) {
      const survived = await dodge(kind);
      if (survived) return true;
      // GAME OVER, then back to the menu with full HP (the guesses so far are kept)
      screen = 'over';
      bubble = null;
      await wait(700);
      if (!alive) return false;
      await waitFor('over');
      screen = null;
      hp = MAX_HP;
      setPose(stage === 'asked' ? 'weak' : 'idle');
      return false;
    }

    /* ---------- the fight itself ---------- */
    async function battle() {
      try { await document.fonts.load('18px "Pixelify Sans"'); } catch (e) { /* fall back */ }
      await wait(250);
      if (!alive) return;
      await say(INTRO);
      let flavor = FLAVOR.guessing[0];
      while (alive && stage !== 'won') {
        if (stage === 'guessing' && guessed.size === GUESSES.length) { await finale(); flavor = FLAVOR[stage][0]; continue; }
        setPose(stage === 'asked' ? 'weak' : 'idle');
        const b = await mainMenu(flavor);
        const turn = await act(b);
        if (turn === 'back') continue;
        if (stage === 'guessing') flavor = FLAVOR.guessing[Math.floor(Math.random() * FLAVOR.guessing.length)];
        else flavor = FLAVOR[stage] ? FLAVOR[stage][0] : flavor;
      }
    }

    async function act(b) {
      if (b === 0) {                         // BOOP
        if (stage === 'honest') { await say(['* You boop her nose.', '* She giggles. It’s over, really.']); return; }
        await say(['* You boop her nose.', '* 0 damage. She is OUTRAGED.']);
        setPose('hurt'); shake = 0.5; beep(900, 0.08, 'square', 0.03);
        await wait(500);
        await speak(BOOPS[Math.min(boops++, BOOPS.length - 1)], 'angry');
        await attack('boop');
        return;
      }
      if (b === 1) {                         // TALK
        const items = [{ label: 'Check' }];
        let pick;
        if (stage === 'guessing') {
          const left = GUESSES.filter((q) => !guessed.has(q.id));
          left.forEach((q) => items.push({ label: q.label, q }));
        } else if (stage === 'asked') items.push({ label: 'Honestly? No.', honest: true });
        pick = await chooseList(items);
        if (pick < 0) return 'back';
        const it = items[pick];
        if (pick === 0) { await say(CHECK); return 'back'; }
        if (it.honest) return honest();
        guessed.add(it.q.id);
        await say([it.q.ask]);
        for (const [line, p] of it.q.lines) await speak(line, p);
        await attack(it.q.attack);
        return;
      }
      if (b === 2) {                         // SNACK
        const items = snacks.map((s) => ({ label: s.label, off: !s.left }));
        if (!items.some((i) => !i.off)) { await say(['* You’re out of snacks.']); return 'back'; }
        const pick = await chooseList(items);
        if (pick < 0 || items[pick].off) return 'back';
        const s = snacks[pick];
        s.left = 0;
        const before = hp;
        hp = Math.min(MAX_HP, hp + s.heal);
        beep(660, 0.12, 'triangle', 0.05);
        await say([...s.text, hp === MAX_HP && before + s.heal >= MAX_HP ? '* Your HP was maxed out.' : '* You recovered ' + (hp - before) + ' HP!']);
        if (stage === 'guessing') await attack(['look', 'silent', 'sparkle'][Math.floor(Math.random() * 3)]);
        return;
      }
      // MERCY
      const items = [{ label: mercyGold ? 'Hug' : 'Make up', gold: mercyGold }];
      const pick = await chooseList(items);
      if (pick < 0) return 'back';
      if (mercyGold) return hug();
      await say(['* You try to make up.', '* Melka is not ready to make up.', '* She doesn’t know why either.']);
      if (stage === 'guessing') await attack(['silent', 'look', 'bang'][Math.floor(Math.random() * 3)]);
    }

    async function finale() {
      await speak('...wait.', 'surprised');
      await speak('Do YOU remember?', 'angry');
      await say(['* Before you can answer,', '* she throws EVERYTHING.']);
      if (await attack('final')) {
        stage = 'asked';
        setPose('weak');
        await say(['* Melka runs out of steam.']);
      }
    }

    async function honest() {
      await say(['* “Honestly? No.”']);
      await say(['* Melka is quiet for a long time.']);
      await speak('...', 'weak');
      await speak('...me neither.', 'idle');
      await say(['* You both crack up.'], { portrait: 'face-4' });
      stage = 'honest';
      mercyGold = true;
      beep(880, 0.15, 'triangle', 0.05);
    }

    async function hug() {
      setPose('special');
      await say(['* You hug it out.'], { portrait: 'face-1' });
      await say(['* Neither of you will ever remember', '  what that fight was about.'], { portrait: 'face-1' });
      await say(['* You’ll both remember the making up.'], { portrait: 'face-4' });
      stage = 'won';
      await say(['* YOU WON!', '* (Well. You both did.)'], { noWait: true });
      A.celebrate(4000);
      const back = A.el('button', 'btn', 'Back to the calendar');
      back.type = 'button';
      back.addEventListener('click', () => A.close());
      after.appendChild(back);
      help.classList.add('hidden');
    }

    /* ---------- input ---------- */
    function confirm() {
      audio();
      if (typing) {
        typing.obj.shown = typing.total;
        // the menu doesn't wait for its flavor text: a press there picks straight away
        if (!waiter || waiter.kind !== 'menu') return;
        typing = null;
      }
      if (!waiter) return;
      const w = waiter;
      if (w.kind === 'advance' || w.kind === 'over') { waiter = null; w.resolve(); return; }
      if (w.kind === 'menu') { waiter = null; beep(520, 0.05); w.resolve(btnSel); return; }
      if (w.kind === 'list') {
        const it = content.items[content.sel];
        if (it.off) { beep(200, 0.06); return; }
        waiter = null; beep(520, 0.05); w.resolve(content.sel);
      }
    }
    function back() {
      if (waiter && waiter.kind === 'list') { const w = waiter; waiter = null; w.resolve(-1); }
    }
    function moveSel(dx, dy) {
      if (waiter && waiter.kind === 'menu') {
        if (dx) { btnSel = (btnSel + dx + 4) % 4; beep(380, 0.03); }
      } else if (waiter && waiter.kind === 'list') {
        const n = content.items.length;
        let s = content.sel + dx + dy * 2;
        if (s >= 0 && s < n) { content.sel = s; beep(380, 0.03); }
      }
    }
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    function onKey(e) {
      if (!alive) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const dir = KEYS[k];
      if (dir || [' ', 'Enter', 'z', 'x', 'Shift', 'Backspace'].includes(k)) e.preventDefault();
      if (fight) { if (dir) held.add(dir); return; }
      if (dir) moveSel(dir === 'left' ? -1 : dir === 'right' ? 1 : 0, dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
      else if (k === 'z' || k === 'Enter' || k === ' ') confirm();
      else if (k === 'x' || k === 'Shift' || k === 'Backspace') back();
    }
    function onKeyUp(e) {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (KEYS[k]) held.delete(KEYS[k]);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);

    function toLogical(e) {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
    }
    let drag = null;
    cv.addEventListener('pointerdown', (e) => {
      audio();
      cv.focus({ preventScroll: true });
      const [x, y] = toLogical(e);
      if (fight) {
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        drag = { id: e.pointerId, x, y };
        return;
      }
      const z = zones.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (z) { z.fn(); return; }
      if (waiter && (waiter.kind === 'advance' || waiter.kind === 'over') || typing) confirm();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || !fight) return;
      const [x, y] = toLogical(e);
      fight.heart.x += (x - drag.x) * 1.1; fight.heart.y += (y - drag.y) * 1.1;
      drag.x = x; drag.y = y;
    });
    const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);

    /* ---------- drawing ---------- */
    function draw() {
      const k = cv.width / W;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.imageSmoothingEnabled = false;
      zones = [];
      g.fillStyle = '#000';             // a plain black background
      g.fillRect(0, 0, W, H);

      if (screen === 'over') return drawOver();
      drawMelka();
      if (bubble) drawBubble();
      drawBox();
      drawHud();
    }

    function poseFrame() {
      const [n, fps, hold] = ANIM[pose.name];
      let f = Math.floor((t - pose.at) * fps);
      f = hold ? Math.min(n - 1, f) : f % n;
      return 'm-' + pose.name + '-' + (f + 1);
    }
    function drawMelka() {
      const im = imgs[poseFrame()];
      if (!ok(im)) return;
      let dx = 0;
      if (shake > 0) dx = Math.sin(t * 80) * 4 * shake;
      const s = 1.15;
      g.drawImage(im, 320 - 140 * s + dx, 238 - 182 * s, im.naturalWidth * s, im.naturalHeight * s);
    }
    function drawBubble() {
      const im = imgs.bubble;
      const font = '16px ' + FONT;
      const lines = wrapText(bubble.text, 180, font);
      g.font = font;
      if (bubble.tw == null) bubble.tw = Math.max(...lines.map((l) => g.measureText(l).width));
      const tw = bubble.tw;
      const w = Math.max(140, Math.min(236, tw + 52)), h = 86;
      const x = 396, y = 36;                  // tail by her head; the right edge stays in the picture
      if (ok(im)) {
        const sw = im.naturalWidth, sh = im.naturalHeight, L = 34, R = 22;
        g.drawImage(im, 0, 0, L, sh, x, y, L * h / sh, h);
        g.drawImage(im, L, 0, sw - L - R, sh, x + L * h / sh, y, w - (L + R) * h / sh, h);
        g.drawImage(im, sw - R, 0, R, sh, x + w - R * h / sh, y, R * h / sh, h);
      }
      g.fillStyle = '#000';
      g.textBaseline = 'top';
      let left = bubble.shown;
      const top = y + h / 2 - lines.length * 10;
      lines.forEach((l, i) => {
        const part = l.slice(0, Math.max(0, left));
        left -= l.length + 1;
        g.fillText(part, x + 32, top + i * 20);
      });
    }
    function drawBox() {
      const b = box;
      g.fillStyle = '#000';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.strokeStyle = '#fff'; g.lineWidth = 4;
      g.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      g.save();
      g.beginPath(); g.rect(b.x + 4, b.y + 4, b.w - 8, b.h - 8); g.clip();
      if (content.mode === 'text') drawText(content);
      else if (content.mode === 'list') drawList(content);
      else if (content.mode === 'dodge' && fight) drawFight(fight);
      g.restore();
    }
    function drawText(c) {
      const font = '19px ' + FONT;
      let x = box.x + 26;
      if (c.portrait && ok(imgs[c.portrait])) {
        const p = imgs[c.portrait];
        g.drawImage(p, box.x + 14, box.y + 6, 120 * 0.92, 140 * 0.92);
        x = box.x + 140;
      }
      const lines = wrapText(c.text, box.x + box.w - x - 20, font);
      g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'top';
      let left = c.shown;
      lines.forEach((l, i) => {
        g.fillText(l.slice(0, Math.max(0, left)), x, box.y + 20 + i * 28);
        left -= l.length + 1;
      });
    }
    function heart(x, y, size, alpha) {
      g.save();
      g.globalAlpha = alpha == null ? 1 : alpha;
      g.fillStyle = '#ff2030';
      g.font = size + 'px "Segoe UI Symbol", ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('♥', x, y + 1);
      g.restore();
    }
    function drawList(c) {
      const font = '19px ' + FONT;
      g.font = font; g.textBaseline = 'top';
      c.items.forEach((it, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = box.x + 60 + col * 270, y = box.y + 20 + row * 34;
        g.fillStyle = it.off ? '#666' : it.gold ? '#ffe040' : '#fff';
        g.fillText('* ' + it.label, x, y);
        if (i === c.sel) heart(x - 20, y + 10, 18);
        zones.push({ x: x - 30, y: y - 6, w: 260, h: 32, fn: () => { if (c.sel === i) confirm(); else { c.sel = i; confirm(); } } });
      });
    }
    function drawFight(f) {
      for (const u of f.bullets) {
        if (u.warn > 0) {             // a blinking ring where the "!" will land
          if (Math.floor(u.warn * 12) % 2 === 0) {
            g.strokeStyle = '#ff4060'; g.lineWidth = 2;
            g.beginPath(); g.arc(u.x, u.y, 14, 0, Math.PI * 2); g.stroke();
          }
          continue;
        }
        if (u.kind === 'dots') {
          g.fillStyle = '#fff'; g.font = 'bold 30px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('...', u.x, u.y - 6);
          g.textAlign = 'left';
          continue;
        }
        const im = imgs[u.kind];
        if (!ok(im)) continue;
        const s = u.scale || 1;
        const w = im.naturalWidth * s, h = im.naturalHeight * s;
        g.save();
        g.translate(u.x, u.y);
        if (u.rot) g.rotate(u.rot);
        if (u.flip) g.scale(-1, 1);
        g.drawImage(im, -w / 2, -h / 2, w, h);
        g.restore();
      }
      const blink = f.inv > 0 && Math.floor(f.inv * 10) % 2 === 0;
      heart(f.heart.x, f.heart.y, 20, blink ? 0.35 : 1);
    }
    function drawHud() {
      g.textBaseline = 'middle';
      g.font = '18px ' + FONT;
      g.fillStyle = '#fff';
      g.fillText('COBY', 34, 412);
      g.fillText('LV 1', 120, 412);
      g.font = '13px ' + FONT;
      g.fillText('HP', 210, 413);
      g.fillStyle = '#c00'; g.fillRect(236, 403, MAX_HP * 2.4, 20);
      g.fillStyle = '#ffe040'; g.fillRect(236, 403, hp * 2.4, 20);
      g.fillStyle = '#fff'; g.font = '18px ' + FONT;
      g.fillText(hp + ' / ' + MAX_HP, 300, 412);
      // the four buttons
      const NAMES = ['BOOP', 'TALK', 'SNACK', 'MERCY'];
      NAMES.forEach((n, i) => {
        const x = 34 + i * 146, y = 432, w = 130, h = 40;
        const sel = menuLive && btnSel === i;
        const gold = i === 3 && mercyGold;
        const col = sel ? '#ffe040' : gold ? '#ffe040' : '#ff8a2a';
        g.strokeStyle = col; g.lineWidth = 3;
        g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
        g.fillStyle = col;
        g.font = 'bold 22px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'left';
        g.fillText(n, x + 42, y + h / 2 + 1);
        if (sel) heart(x + 22, y + h / 2, 20);
        if (menuLive) zones.push({ x, y, w, h, fn: () => { btnSel = i; confirm(); } });
      });
    }
    function drawOver() {
      const im = imgs['game-over'];
      if (ok(im)) g.drawImage(im, W / 2 - 211 * 0.85, 60, 422 * 0.85, 182 * 0.85);
      g.font = '20px ' + FONT; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Get up. You two never go to bed angry.', W / 2, 300);
      const x = W / 2 - 90, y = 360, w = 180, h = 44;
      const live = waiter && waiter.kind === 'over';
      g.strokeStyle = live ? '#ffe040' : '#555'; g.lineWidth = 3;
      g.strokeRect(x, y, w, h);
      g.fillStyle = live ? '#ffe040' : '#555'; g.font = 'bold 22px ' + FONT;
      g.fillText('TRY AGAIN', W / 2 + 10, y + h / 2 + 1);
      if (live) heart(x + 22, y + h / 2, 20);
      g.textAlign = 'left';
      if (live) zones.push({ x, y, w, h, fn: confirm });
    }

    /* ---------- the loop ---------- */
    let last = performance.now(), raf = 0;
    function tick(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      shake = Math.max(0, shake - dt);
      // the box glides to its new size
      const e = Math.min(1, dt * 12);
      for (const k of ['x', 'y', 'w', 'h']) box[k] += (boxTo[k] - box[k]) * e;
      if (typing) {
        const ty = typing;
        const before = Math.floor(ty.obj.shown);
        ty.obj.shown = Math.min(ty.total, ty.obj.shown + ty.speed * dt);
        if (ty.blip && Math.floor(ty.obj.shown) > before && before % 2 === 0) beep(560 + Math.random() * 60, 0.03, 'square', 0.018);
        if (ty.obj.shown >= ty.total) { typing = null; ty.resolve(); }
      }
      if (fight) updateFight(dt);
      draw();
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    battle();

    // for testing in the console
    window.door11fight = {
      get state() { return { stage, hp, guessed: [...guessed], fight: fight && fight.kind }; },
      guessAll() { GUESSES.forEach((q) => guessed.add(q.id)); },
      setHp(n) { hp = n; },
      god(on) { MAX_HP_GOD = on; },
      shot() { return cv.toDataURL('image/jpeg', 0.6); },
    };
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      if (ac) ac.close();
      delete window.door11fight;
    };
  },
});
