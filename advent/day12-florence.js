/* Day 12: seven months. A Florence-style story told from his side.
   1. phone buzzing on a white table: piece the replies together (5, 4, 3, 2, 1 pieces)
   2. plane window: spin the clock 10 times to fly to Dublin
   3. arrivals hall: dodge the crowd, top-down
   4. taxi in the dark: spin the clock 6 times
   5. Heuston Station: pick flowers, she texts, she's there, they talk, mend the heart

   For testing, ?peek&d12=plane (or walk, traffic, station) jumps straight to a part. */
Advent.day(12, {
  title: 'Day 12 · Seven Months',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door12/';
    const HER = 'Melka 💛';
    // Words for the bubbles. Leave them '' for wordless, Florence-style bubbles.
    const WORDS = {
      chatHer: ['', '', '', '', ''],   // her messages, one before each of his replies
      chatHim: ['', '', '', '', ''],   // his replies, pieced from 5, 4, 3, 2 and 1 pieces
      her1: '', him1: '', her2: '', him2: '',   // at the station
    };
    const AR = 1672 / 941;            // stage width / height
    const LW = 1672, LH = 941;        // canvas drawing units

    const stage = A.el('div', 'd12');
    stage.tabIndex = 0;
    root.appendChild(stage);

    ['her-closed', 'her-open', 'him-closed', 'him-open'].forEach((n) => { new Image().src = ART + n + '.png'; });
    new Image().src = ART + 'kiss.png';
    new Image().src = ART + 'heuston.webp';
    const planeImg = new Image();
    planeImg.src = ART + 'plane.webp';

    /* ---------- plumbing ---------- */
    let alive = true;
    const stoppers = new Set();
    const wait = (ms) => new Promise((r) => {
      const t = setTimeout(() => { stoppers.delete(stop); if (alive) r(); }, ms);
      const stop = () => clearTimeout(t);
      stoppers.add(stop);
    });
    function loop(fn) {
      let last = performance.now(), id = 0;
      const step = (now) => {
        if (!alive) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (fn(dt, now) === false) { stoppers.delete(stop); return; }
        id = requestAnimationFrame(step);
      };
      const stop = () => cancelAnimationFrame(id);
      stoppers.add(stop);
      id = requestAnimationFrame(step);
      return () => { stop(); stoppers.delete(stop); };
    }
    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const pct = (el, l, t, w) => { el.style.left = l + '%'; el.style.top = t + '%'; if (w != null) el.style.width = w + '%'; };
    function layer(cls, parent) { const d = A.el('div', cls); (parent || stage).appendChild(d); return d; }

    /* ---------- sound (all made up on the spot, no files) ---------- */
    const S = (() => {
      let ctx = null;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no sound */ }
      const wake = () => { if (ctx && ctx.state === 'suspended') ctx.resume(); };
      function tone(freq, t0, dur, type, vol, slide) {
        if (!ctx) return;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t0);
        if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g).connect(ctx.destination);
        o.start(t0); o.stop(t0 + dur + 0.05);
      }
      function buzz(pulses, len) {
        try { navigator.vibrate && navigator.vibrate(Array(pulses).fill(0).flatMap(() => [len, 140])); } catch (e) { /* fine */ }
        if (!ctx) return;
        wake();
        const t = ctx.currentTime;
        for (let i = 0; i < pulses; i++) {
          const t0 = t + i * (len + 140) / 1000, d = len / 1000;
          const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
          o.type = 'sawtooth'; o.frequency.value = 92;
          o2.type = 'square'; o2.frequency.value = 46;
          f.type = 'lowpass'; f.frequency.value = 420;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.32, t0 + 0.02);
          g.gain.setValueAtTime(0.32, t0 + d - 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
          o.connect(f); o2.connect(f); f.connect(g).connect(ctx.destination);
          o.start(t0); o2.start(t0); o.stop(t0 + d + 0.05); o2.stop(t0 + d + 0.05);
        }
      }
      function rumble(cut) {
        if (!ctx) return { set() {}, stop() {} };
        wake();
        const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b = 0;
        for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5; }
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = buf; src.loop = true;
        f.type = 'lowpass'; f.frequency.value = cut || 500;
        g.gain.value = 0.0001;
        src.connect(f).connect(g).connect(ctx.destination);
        src.start();
        return {
          set(v) { g.gain.setTargetAtTime(Math.max(0.0001, v), ctx.currentTime, 0.25); },
          stop() { g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); setTimeout(() => { try { src.stop(); } catch (e) { /* gone */ } }, 1200); },
        };
      }
      return {
        wake,
        buzz,
        rumble,
        pop() { if (ctx) { wake(); tone(520, ctx.currentTime, 0.12, 'sine', 0.18, 880); } },
        snap() { if (ctx) { wake(); tone(300, ctx.currentTime, 0.08, 'triangle', 0.22, 180); } },
        send() { if (ctx) { wake(); tone(700, ctx.currentTime, 0.16, 'sine', 0.16, 1300); } },
        blip(hi) { if (ctx) { wake(); tone(hi ? rand(560, 720) : rand(260, 360), ctx.currentTime, 0.07, 'triangle', 0.08); } },
        bonk() { if (ctx) { wake(); tone(140, ctx.currentTime, 0.25, 'square', 0.12, 70); } },
        chime() {
          if (!ctx) return;
          wake();
          const t = ctx.currentTime;
          [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.11, 0.9, 'sine', 0.14));
        },
        close() { if (ctx) ctx.close(); },
      };
    })();

    /* ---------- keys and prompts ---------- */
    const held = new Set();
    let spaceWaiter = null;
    const promptEl = layer('d12-prompt hidden');
    function waitSpace(text) {
      promptEl.innerHTML = '';
      promptEl.append(A.el('kbd', null, 'SPACE'), ' ' + text);
      promptEl.classList.remove('hidden');
      return new Promise((r) => {
        spaceWaiter = () => { spaceWaiter = null; promptEl.classList.add('hidden'); S.wake(); r(); };
      });
    }
    promptEl.addEventListener('click', () => { if (spaceWaiter) spaceWaiter(); });
    const hintEl = layer('d12-hint hidden');
    function hint(text) { hintEl.textContent = text || ''; hintEl.classList.toggle('hidden', !text); }

    const onKey = (e) => {
      if (e.key === ' ') {
        e.preventDefault();
        if (spaceWaiter && !e.repeat) spaceWaiter();
        return;
      }
      if (e.key.startsWith('Arrow')) e.preventDefault();
      held.add(e.key.toLowerCase());
    };
    const onKeyUp = (e) => held.delete(e.key.toLowerCase());
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);

    const fader = layer('d12-fade');
    async function fade(color, ms) {
      fader.style.background = color || '#000';
      fader.classList.add('on');
      await wait(ms || 700);
    }
    async function unfade(ms) { fader.classList.remove('on'); await wait(ms || 700); }

    /* ---------- speech bubbles and the jigsaw ---------- */
    const BW = 300, BH = 84, TAIL = 20;
    function bubblePath(tail) {
      const r = BH / 2;
      let bottom = '';
      if (tail === 'right') bottom = `L${BW * 0.86} ${BH} L${BW * 0.9} ${BH + TAIL} L${BW * 0.74} ${BH} `;
      if (tail === 'left') bottom = `L${BW * 0.26} ${BH} L${BW * 0.1} ${BH + TAIL} L${BW * 0.14} ${BH} `;
      return `M${r} 0 H${BW - r} A${r} ${r} 0 0 1 ${BW - r} ${BH} ${bottom}H${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
    }
    const SVGNS = 'http://www.w3.org/2000/svg';
    const svg = (tag, attrs) => {
      const e = document.createElementNS(SVGNS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      return e;
    };
    // box: {l, t, w} in % of the stage: where bubble unit (0,0) sits and how wide BW is.
    const unitTo = (box, ux, uy) => [box.l + ux / BW * box.w, box.t + uy / BW * box.w * AR];

    function bubble(box, tail, cls, text) {
      const s = svg('svg', { viewBox: `-4 -4 ${BW + 8} ${BH + TAIL + 8}`, class: 'd12-bubble ' + (cls || '') });
      s.append(svg('path', { d: bubblePath(tail) }));
      const wrap = A.el('div', 'd12-bwrap');
      wrap.appendChild(s);
      const [l, t] = unitTo(box, -4, -4);
      pct(wrap, l, t, box.w * (BW + 8) / BW);
      if (text) {
        const p = A.el('div', 'd12-btext', text);
        p.style.height = (BH / (BH + TAIL + 8) * 100) + '%';
        p.style.top = (4 / (BH + TAIL + 8) * 100) + '%';
        wrap.appendChild(p);
      }
      stage.appendChild(wrap);
      return wrap;
    }

    let uid = 0;
    // Cut a bubble into n jigsaw pieces, scatter them in the zones, wait for them all to be put back.
    function jigsaw(n, box, tail, zones) {
      const xs = [0];
      for (let k = 1; k < n; k++) xs.push(BW * k / n + rand(-0.12, 0.12) * BW / n);
      xs.push(BW);
      const dir = xs.map(() => (Math.random() < 0.5 ? 1 : -1));
      const kr = BH * 0.14, M = kr * 1.8;
      const path = bubblePath(tail);
      const els = [];

      const outline = svg('svg', { viewBox: `-4 -4 ${BW + 8} ${BH + TAIL + 8}`, class: 'd12-outline' });
      outline.append(svg('path', { d: path }));
      const ow = A.el('div', 'd12-bwrap');
      ow.appendChild(outline);
      const [ol, ot] = unitTo(box, -4, -4);
      pct(ow, ol, ot, box.w * (BW + 8) / BW);
      stage.appendChild(ow);
      els.push(ow);

      let left = n;
      return new Promise((resolve) => {
        for (let i = 0; i < n; i++) {
          const x0 = xs[i] - M, x1 = xs[i + 1] + M, y0 = -4, h = BH + TAIL + 8;
          const id = 'd12m' + (++uid);
          const s = svg('svg', { viewBox: `${x0} ${y0} ${x1 - x0} ${h}`, class: 'd12-piece' });
          const mask = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: x0, y: y0, width: x1 - x0, height: h });
          mask.append(svg('rect', { x: x0, y: y0, width: x1 - x0, height: h, fill: 'black' }));
          mask.append(svg('rect', { x: xs[i], y: y0, width: xs[i + 1] - xs[i], height: h, fill: 'white' }));
          const holes = [];
          const knobY = (k) => BH * (k % 2 ? 0.4 : 0.6);
          if (i > 0) {   // left edge
            const c = { cx: xs[i] + dir[i] * kr * 0.6, cy: knobY(i), r: kr };
            if (dir[i] < 0) mask.append(svg('circle', { ...c, fill: 'white' })); else holes.push(c);
          }
          if (i < n - 1) {   // right edge
            const c = { cx: xs[i + 1] + dir[i + 1] * kr * 0.6, cy: knobY(i + 1), r: kr };
            if (dir[i + 1] > 0) mask.append(svg('circle', { ...c, fill: 'white' })); else holes.push(c);
          }
          holes.forEach((c) => mask.append(svg('circle', { ...c, fill: 'black' })));
          const defs = svg('defs', {});
          defs.append(mask);
          s.append(defs, svg('path', { d: path, mask: `url(#${id})` }));

          const p = A.el('div', 'd12-pwrap');
          p.appendChild(s);
          const w = box.w * (x1 - x0) / BW;
          const [hl, ht] = unitTo(box, x0, y0);
          const hPct = w * h / (x1 - x0) * AR;   // height in % of stage height
          const z = zones[i % zones.length];
          let pl = rand(z[0], Math.max(z[0], z[1] - w)), pt = rand(z[2], Math.max(z[2], z[3] - hPct));
          pct(p, pl, pt, w);
          p.style.setProperty('--tilt', rand(-14, 14) + 'deg');
          stage.appendChild(p);
          els.push(p);
          requestAnimationFrame(() => p.classList.add('in'));

          let drag = null;
          p.addEventListener('pointerdown', (e) => {
            if (p.classList.contains('placed')) return;
            e.preventDefault();
            S.wake();
            p.setPointerCapture(e.pointerId);
            const r = stage.getBoundingClientRect();
            drag = { x: e.clientX, y: e.clientY, l: pl, t: pt, w: r.width, h: r.height };
            p.classList.add('drag');
          });
          p.addEventListener('pointermove', (e) => {
            if (!drag) return;
            pl = drag.l + (e.clientX - drag.x) / drag.w * 100;
            pt = drag.t + (e.clientY - drag.y) / drag.h * 100;
            pct(p, pl, pt);
          });
          const drop = () => {
            if (!drag) return;
            const d = Math.hypot((pl - hl) * drag.w / 100, (pt - ht) * drag.h / 100);
            drag = null;
            p.classList.remove('drag');
            if (d < 0.05 * stage.clientWidth) {
              pl = hl; pt = ht;
              pct(p, hl, ht);
              p.classList.add('placed');
              S.snap();
              if (--left === 0) setTimeout(() => { if (alive) resolve(els); }, 380);
            }
          };
          p.addEventListener('pointerup', drop);
          p.addEventListener('pointercancel', drop);
        }
      });
    }

    /* ---------- the phone ---------- */
    const phone = (() => {
      const wrap = layer('d12-phone lying hidden');
      const body = A.el('div', 'd12-pbody');
      const img = A.el('img');
      img.src = ART + 'phone.webp';
      img.alt = 'His phone';
      const screen = A.el('div', 'd12-screen');
      const lock = A.el('div', 'd12-lock');
      const time = A.el('div', 'd12-time');
      const now = new Date();
      time.textContent = now.getHours() + ':' + String(now.getMinutes()).padStart(2, '0');
      const note = A.el('button', 'd12-note');
      note.type = 'button';
      note.append(A.el('b', null, HER), A.el('span', null, '1 new message'));
      lock.append(time, note);
      const chat = A.el('div', 'd12-chat hidden');
      const head = A.el('div', 'd12-chathead');
      head.append(A.el('span', 'd12-avatar', '💛'), A.el('b', null, HER));
      const msgs = A.el('div', 'd12-msgs');
      const compose = A.el('div', 'd12-compose');
      chat.append(head, msgs, compose);
      screen.append(lock, chat);
      body.append(img, screen);
      wrap.appendChild(body);

      function state(s) { wrap.classList.remove('lying', 'up', 'away', 'hidden'); wrap.classList.add(s); }
      function add(side, kind, value) {
        const m = A.el('div', 'd12-msg ' + side + ' ' + kind);
        if (kind === 'bubble') {
          m.style.width = value.w + '%';
          if (value.text) m.textContent = value.text;
        } else if (kind === 'emoji') {
          m.textContent = value;
        } else if (kind === 'typing') {
          m.innerHTML = '<i></i><i></i><i></i>';
        }
        msgs.appendChild(m);
        return m;
      }
      async function herSays(kind, value) {
        const t = add('her', 'typing');
        await wait(rand(800, 1300));
        t.remove();
        add('her', kind, value);
        S.pop();
      }
      function showNote(on) {
        lock.classList.remove('hidden');
        chat.classList.add('hidden');
        note.classList.toggle('hidden', !on);
      }
      function openChat() { lock.classList.add('hidden'); chat.classList.remove('hidden'); }
      // Where the compose box is, in % of the stage, for laying the jigsaw outline over it.
      function composeBox() {
        const s = stage.getBoundingClientRect(), c = compose.getBoundingClientRect();
        const w = (c.width / s.width) * 100 * 0.84;
        const l = ((c.left - s.left) / s.width) * 100 + ((c.width / s.width) * 100 - w) / 2;
        const hPct = w / BW * (BH + TAIL) * AR;
        const t = ((c.top - s.top + c.height / 2) / s.height) * 100 - hPct / 2 + 1;
        return { l, t, w };
      }
      return { wrap, body, note, msgs, state, add, herSays, showNote, openChat, composeBox };
    })();

    function buzzLoop(el) {
      let on = true;
      (async () => {
        while (on && alive) {
          el.classList.remove('buzz'); void el.offsetWidth; el.classList.add('buzz');
          S.buzz(2, 380);
          await wait(2300);
        }
      })();
      return () => { on = false; el.classList.remove('buzz'); };
    }

    /* ---------- the spinning clock ---------- */
    function spinClock(turns, box, onTurn) {
      const wrap = layer('d12-clock');
      pct(wrap, box.l, box.t, box.w);
      const s = svg('svg', { viewBox: '-110 -110 220 220' });
      s.append(svg('circle', { r: 100, class: 'face' }));
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        s.append(svg('line', { x1: Math.sin(a) * 80, y1: -Math.cos(a) * 80, x2: Math.sin(a) * (i % 3 ? 88 : 92) * 1.0, y2: -Math.cos(a) * (i % 3 ? 88 : 92), class: i % 3 ? 'tick' : 'tick big' }));
      }
      const hour = svg('line', { x1: 0, y1: 8, x2: 0, y2: -48, class: 'hour' });
      const minute = svg('line', { x1: 0, y1: 12, x2: 0, y2: -78, class: 'minute' });
      const knob = svg('circle', { cy: -70, r: 12, class: 'grab' });
      const mg = svg('g', {});
      mg.append(minute, knob);
      s.append(hour, mg, svg('circle', { r: 7, class: 'pin' }));
      const count = A.el('div', 'd12-count');
      const arrow = A.el('div', 'd12-spin', '↻ spin me');
      wrap.append(s, count, arrow);

      const need = turns * 360;
      let total = 0, prev = null;
      const draw = () => {
        mg.setAttribute('transform', `rotate(${total % 360})`);
        hour.setAttribute('transform', `rotate(${total / 12})`);
        count.textContent = Math.min(turns, Math.floor(total / 360)) + ' / ' + turns;
      };
      draw();
      return new Promise((resolve) => {
        const angle = (e) => {
          const r = s.getBoundingClientRect();
          return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
        };
        let done = false;
        const add = (d) => {
          if (done) return;
          const before = Math.floor(total / 360);
          total = Math.max(0, Math.min(need, total + d));
          if (Math.floor(total / 360) > before) S.blip(true);
          if (total > 30) arrow.classList.add('gone');
          onTurn(total / need, d / need);
          draw();
          if (total >= need) {
            done = true;
            wrap.classList.add('done');
            stopKeys();
            setTimeout(() => { wrap.remove(); if (alive) resolve(); }, 600);
          }
        };
        s.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          S.wake();
          s.setPointerCapture(e.pointerId);
          prev = angle(e);
          wrap.classList.add('held');
        });
        s.addEventListener('pointermove', (e) => {
          if (prev == null) return;
          const a = angle(e);
          let d = a - prev;
          if (d > 180) d -= 360;
          if (d < -180) d += 360;
          prev = a;
          add(d);
        });
        const up = () => { prev = null; wrap.classList.remove('held'); };
        s.addEventListener('pointerup', up);
        s.addEventListener('pointercancel', up);
        // arrow keys spin it too
        const stopKeys = loop((dt) => {
          if (held.has('arrowright') || held.has('d')) add(540 * dt);
          if (held.has('arrowleft') || held.has('a')) add(-540 * dt);
        });
      });
    }

    function canvasLayer(cls) {
      const c = A.el('canvas', 'd12-canvas ' + (cls || ''));
      c.width = LW; c.height = LH;
      stage.appendChild(c);
      return c;
    }

    /* =================== 1. the phone on the table =================== */
    async function phoneScene() {
      const table = layer('d12-white');
      stage.insertBefore(table, phone.wrap);
      phone.state('lying');
      phone.showNote(true);
      const stopBuzz = buzzLoop(phone.body);
      await waitSpace('to check phone');
      stopBuzz();
      phone.state('up');
      await wait(700);
      hint('tap the notification');
      await new Promise((r) => phone.note.addEventListener('click', r, { once: true }));
      hint('');
      S.pop();
      phone.openChat();
      await wait(500);

      // her message, then his reply pieced together from 5, 4, 3, 2 and finally 1 piece
      const zones = [[3, 30, 12, 82], [70, 97, 12, 82]];
      for (let round = 0; round < 5; round++) {
        await phone.herSays('bubble', { w: rand(48, 72), text: WORDS.chatHer[round] });
        await wait(400);
        hint(round === 0 ? 'drag the pieces into the empty bubble' : '');
        const box = phone.composeBox();
        const els = await jigsaw(5 - round, box, null, zones);
        hint('');
        els.forEach((e) => e.classList.add('sent'));
        await wait(250);
        els.forEach((e) => e.remove());
        phone.add('him', 'bubble', { w: rand(50, 74), text: WORDS.chatHim[round] });
        S.send();
        await wait(500);
      }

      await phone.herSays('emoji', '❤️');
      await wait(500);
      for (const emoji of ['❤️', '✈️']) {
        const b = A.el('button', 'd12-emojibtn', emoji);
        b.type = 'button';
        const box = phone.composeBox();
        pct(b, box.l + box.w / 2, box.t + 4);
        stage.appendChild(b);
        await new Promise((r) => b.addEventListener('click', r, { once: true }));
        b.remove();
        phone.add('him', 'emoji', emoji);
        S.send();
        await wait(900);
      }

      await waitSpace('to put down phone');
      phone.state('away');
      await wait(500);
      await fade('#000', 700);
      table.remove();
      phone.wrap.classList.add('hidden');
    }

    /* =================== 2. the flight =================== */
    // The window glass and the wing, traced on the 1672x941 plane picture.
    const GLASS = [[800, 100], [840, 82], [1000, 58], [1150, 36], [1260, 24], [1320, 30], [1380, 70], [1420, 140], [1432, 220],
      [1436, 400], [1434, 600], [1422, 680], [1395, 730], [1350, 762], [1270, 780], [1100, 776], [950, 758], [880, 724],
      [825, 665], [790, 595], [770, 490], [758, 360], [758, 230], [768, 160]];
    const WING = [[752, 468], [900, 447], [1090, 433], [1176, 397], [1182, 401], [1148, 450], [1090, 472], [990, 520],
      [1020, 556], [1024, 578], [940, 583], [840, 590], [828, 598], [822, 640], [830, 658], [800, 660], [752, 640]];
    const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

    async function planeScene() {
      const bg = A.el('img', 'd12-bg');
      bg.src = ART + 'plane.webp';
      bg.alt = '';
      stage.insertBefore(bg, fader);
      const cv = canvasLayer();
      stage.insertBefore(cv, fader);
      const g = cv.getContext('2d');
      const hum = S.rumble(380);
      hum.set(0.05);

      // ground features, as offsets along the ground (they slide left to right: the nose is to the left)
      const lights = Array.from({ length: 60 }, (_, i) => ({ x: i * 60 + rand(-10, 10), row: i % 3 }));
      const city = Array.from({ length: 260 }, () => ({ x: rand(0, 2400), d: Math.pow(Math.random(), 1.6), c: pick(['#ffd27a', '#ffb35c', '#fff1c4', '#ff9f5a']) }));
      const puffs = Array.from({ length: 9 }, () => ({ x: rand(700, 1500), y: rand(470, 760), r: rand(60, 140), s: rand(0.4, 1) }));
      let p = 0, slide = 0;

      function horizon() {
        // where the ground's top edge is: on the runway, climbing away, gone, coming back, landed
        if (p < 0.12) return 520;
        if (p < 0.34) return 520 + (p - 0.12) / 0.22 * 520;
        if (p < 0.68) return 1100;
        if (p < 0.9) return 1100 - (p - 0.68) / 0.22 * 580;
        return 520;
      }
      function speed() {   // how fast the ground goes by
        if (p < 0.12) return 0.4 + p / 0.12 * 1.6;
        if (p > 0.9) return Math.max(0.15, 2 - (p - 0.9) / 0.1 * 1.85);
        return 2;
      }
      const night = () => Math.max(0, Math.min(0.62, (p - 0.45) / 0.4 * 0.62));

      function draw(now) {
        g.clearRect(0, 0, LW, LH);
        g.save();
        poly(g, GLASS);
        g.clip();
        // night creeping in over the sunset sky
        g.fillStyle = `rgba(16, 18, 48, ${night()})`;
        g.fillRect(0, 0, LW, LH);
        // drifting cloud puffs while cruising
        const cloudA = p > 0.3 && p < 0.75 ? Math.min(1, (p - 0.3) / 0.06, (0.75 - p) / 0.06) : 0;
        if (cloudA > 0) {
          for (const c of puffs) {
            const x = ((c.x - 700 + slide * c.s * 0.25) % 900) + 650;
            const gr = g.createRadialGradient(x, c.y, 0, x, c.y, c.r);
            gr.addColorStop(0, `rgba(255, 214, 200, ${0.35 * cloudA})`);
            gr.addColorStop(1, 'rgba(255, 214, 200, 0)');
            g.fillStyle = gr;
            g.fillRect(x - c.r, c.y - c.r, c.r * 2, c.r * 2);
          }
        }
        const hy = horizon();
        if (hy < 960) {
          const tilt = p > 0.12 && p < 0.34 ? -0.06 * Math.sin((p - 0.12) / 0.22 * Math.PI) : 0;
          g.translate(1100, hy);
          g.rotate(tilt);
          const dusk = night();
          const gr = g.createLinearGradient(0, 0, 0, 420);
          gr.addColorStop(0, dusk > 0.3 ? '#1b1c33' : '#4a3d52');
          gr.addColorStop(1, dusk > 0.3 ? '#0c0d1c' : '#2a2436');
          g.fillStyle = gr;
          g.fillRect(-500, 0, 1000, 600);
          // haze line
          g.fillStyle = 'rgba(255, 190, 150, .25)';
          g.fillRect(-500, 0, 1000, 4);
          // far city / terminal lights
          for (const c of city) {
            const x = ((c.x + slide * (0.15 + c.d * 0.5)) % 2400) - 1200;
            const y = 6 + c.d * 200;
            g.fillStyle = c.c;
            g.globalAlpha = 0.55 + 0.45 * Math.sin(now / 400 + c.x);
            g.fillRect(x, y, 2 + c.d * 3, 2 + c.d * 3);
          }
          g.globalAlpha = 1;
          // runway: a pale strip with edge lights, rushing past
          if (p < 0.3 || p > 0.75) {
            g.fillStyle = '#3b3a4a';
            g.fillRect(-500, 230, 1000, 90);
            g.fillStyle = 'rgba(255,255,255,.75)';
            for (let i = 0; i < 14; i++) {
              const x = ((i * 120 + slide * 2.2) % 1680) - 840;
              g.fillRect(x, 272, 60, 5);
            }
            for (const l of lights) {
              const x = ((l.x + slide * (1.4 + l.row * 0.6)) % 3600) - 1800;
              const y = [226, 324, 380][l.row];
              const col = l.row === 2 ? '#6fb6ff' : '#ffe9a8';
              const gr2 = g.createRadialGradient(x, y, 0, x, y, 12);
              gr2.addColorStop(0, col);
              gr2.addColorStop(1, 'rgba(255,240,200,0)');
              g.fillStyle = gr2;
              g.fillRect(x - 12, y - 12, 24, 24);
            }
          }
        }
        g.restore();
        // the wing goes back on top
        if (planeImg.complete) {
          g.save();
          poly(g, WING);
          g.clip();
          g.drawImage(planeImg, 0, 0, LW, LH);
          g.fillStyle = `rgba(16, 18, 48, ${night() * 0.7})`;
          g.fillRect(0, 0, LW, LH);
          g.restore();
        }
      }
      const stopDraw = loop((dt, now) => { slide += dt * 40 * speed(); draw(now); });

      await unfade(700);
      hint('spin the clock to fly to Dublin');
      await spinClock(10, { l: 9, t: 20, w: 25 }, (np, dp) => {
        p = np;
        slide += Math.max(0, dp) * 9000 * speed();
        hum.set(0.05 + (p > 0.08 && p < 0.92 ? 0.12 : 0.03));
        if (np > 0.02) hint('');
      });
      hint('landed in Dublin ✈️');
      hum.set(0.02);
      await wait(1600);
      hint('');
      hum.stop();
      await fade('#000', 700);
      stopDraw();
      bg.remove();
      cv.remove();
    }

    /* =================== 3. the arrivals hall =================== */
    async function walkScene() {
      const cv = canvasLayer('walk');
      stage.insertBefore(cv, fader);
      const g = cv.getContext('2d');
      const L = 300, R = LW - 300;           // the corridor
      const SPEED = 300, GOAL = SPEED * 26;  // about 26 seconds of walking
      const me = { x: LW / 2, y: 740, hurt: 0, step: 0 };
      let dist = 0, people = [], spawnT = 0, target = null, finished = false, doorY = null, last = 0;
      const coats = ['#c8443a', '#e0a843', '#5f8a5a', '#7fb2c9', '#d97a8a', '#8a6fb2', '#4b6a8a', '#b07a4a', '#6d6d6d', '#e8dcc0'];
      const hairs = ['#2b1d14', '#6b4a2b', '#d8b26a', '#1b1b1b', '#9b5a2a', '#cfcfcf', '#3d2a1f'];

      function spawn() {
        const toward = Math.random() < 0.65;
        people.push({
          x: rand(L + 40, R - 40), y: -60,
          vy: toward ? SPEED + rand(70, 170) : SPEED - rand(110, 200),
          vx: rand(-25, 25), coat: pick(coats), hair: pick(hairs), step: rand(0, 6),
          bag: Math.random() < 0.4 ? pick(['#3a3a48', '#7a3030', '#30507a', '#c0a060']) : null, toward,
        });
      }

      const toLogical = (e) => {
        const r = cv.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width * LW, (e.clientY - r.top) / r.height * LH];
      };
      const onMove = (e) => { target = toLogical(e); };
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerdown', onMove);
      cv.addEventListener('pointerleave', () => { target = null; });

      function person(x, y, coat, hair, step, opts) {
        opts = opts || {};
        const sw = Math.sin(step) * 9;
        g.save();
        g.translate(x, y);
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.beginPath(); g.ellipse(4, 6, 40, 26, 0, 0, 7); g.fill();
        if (opts.bag) {   // suitcase rolling along behind
          const by = opts.toward ? -58 : 50;
          g.strokeStyle = '#222'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(24, opts.toward ? -10 : 10); g.lineTo(26, by + (opts.toward ? 18 : 0)); g.stroke();
          g.fillStyle = opts.bag;
          g.fillRect(14, by, 26, 20);
          g.strokeRect(14, by, 26, 20);
        }
        // arms swing
        g.fillStyle = opts.skin || '#e8b896';
        g.beginPath(); g.arc(-33, sw, 9, 0, 7); g.fill();
        g.beginPath(); g.arc(33, -sw, 9, 0, 7); g.fill();
        g.fillStyle = coat;
        g.strokeStyle = '#2a211c'; g.lineWidth = 3;
        g.beginPath(); g.ellipse(0, 0, 32, 17, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = hair;
        if (opts.curly) {
          for (let i = 0; i < 11; i++) {
            const a = i / 11 * Math.PI * 2;
            g.beginPath(); g.arc(Math.cos(a) * 14, Math.sin(a) * 14 - 2, 8, 0, 7); g.fill();
          }
        }
        g.beginPath(); g.arc(0, -2, 17, 0, 7); g.fill(); g.stroke();
        g.restore();
      }

      function drawFloor() {
        g.fillStyle = '#2d2a33';
        g.fillRect(0, 0, LW, LH);
        g.fillStyle = '#d9d4cb';
        g.fillRect(L - 20, 0, R - L + 40, LH);
        const off = dist % 120;
        g.strokeStyle = 'rgba(120,110,100,.25)'; g.lineWidth = 2;
        for (let y = off - 120; y < LH; y += 120) { g.beginPath(); g.moveTo(L - 20, y); g.lineTo(R + 20, y); g.stroke(); }
        for (let x = L - 20; x < R + 20; x += 120) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, LH); g.stroke(); }
        // yellow guide lines
        g.fillStyle = '#e8c04a';
        for (let y = (dist % 80) - 80; y < LH; y += 80) { g.fillRect(L + 30, y, 8, 46); g.fillRect(R - 38, y, 8, 46); }
        // pillars and plants down the sides
        const po = dist % 360;
        for (let y = po - 360; y < LH + 100; y += 360) {
          for (const x of [L - 90, R + 90]) {
            g.fillStyle = '#4a4552'; g.fillRect(x - 50, y - 50, 100, 100);
            g.fillStyle = '#5c566a'; g.fillRect(x - 40, y - 40, 80, 80);
            g.fillStyle = '#3d6a42';
            g.beginPath(); g.arc(x, y + 180, 34, 0, 7); g.fill();
            g.fillStyle = '#5f8a5a';
            g.beginPath(); g.arc(x - 8, y + 172, 18, 0, 7); g.fill();
          }
        }
        // signs hanging over the walkway every so often
        const so = dist % 1400;
        const sy = so - 200;
        g.fillStyle = '#1e2a3a';
        g.fillRect(LW / 2 - 260, sy, 520, 70);
        g.fillStyle = '#ffd34a';
        g.font = '800 30px Nunito, sans-serif';
        g.textAlign = 'center';
        g.fillText('Arrivals · Teacht Isteach  ↑', LW / 2, sy + 46);
      }

      function drawExit() {
        if (doorY == null) return;
        g.fillStyle = '#1e2a3a';
        g.fillRect(L - 20, doorY - 140, R - L + 40, 140);
        g.fillStyle = 'rgba(160, 210, 235, .55)';
        const open = Math.min(1, Math.max(0, (doorY - 200) / 300)) * 150;
        g.fillRect(LW / 2 - 300 - open, doorY - 40, 300, 30);
        g.fillRect(LW / 2 + open, doorY - 40, 300, 30);
        g.fillStyle = '#3fb34f';
        g.font = '900 40px Nunito, sans-serif';
        g.textAlign = 'center';
        g.fillText('EXIT · SLÍ AMACH  ➜  Taxis', LW / 2, doorY - 80);
      }

      function hud() {
        const f = Math.min(1, dist / GOAL);
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fillRect(LW / 2 - 300, 24, 600, 18);
        g.fillStyle = '#ffd34a';
        g.fillRect(LW / 2 - 300, 24, 600 * f, 18);
        g.font = '800 26px Nunito, sans-serif';
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.fillText('to the exit', LW / 2, 72);
      }

      await unfade(600);
      hint('dodge the crowd: ← → (or move the mouse)');
      const hintOff = setTimeout(() => hint(''), 4500);
      await new Promise((resolve) => {
        loop((dt, now) => {
          last = now;
          // moving
          let mx = 0, my = 0;
          if (held.has('arrowleft') || held.has('a')) mx -= 1;
          if (held.has('arrowright') || held.has('d')) mx += 1;
          if (held.has('arrowup') || held.has('w')) my -= 1;
          if (held.has('arrowdown') || held.has('s')) my += 1;
          if (mx || my) target = null;
          if (target) {
            const dx = target[0] - me.x, dy = target[1] - me.y;
            mx = Math.max(-1, Math.min(1, dx / 60));
            my = Math.max(-1, Math.min(1, dy / 60));
          }
          me.x = Math.max(L + 40, Math.min(R - 40, me.x + mx * 560 * dt));
          me.y = Math.max(520, Math.min(870, me.y + my * 400 * dt));
          me.step += dt * 11;

          // the world goes by
          const v = finished ? SPEED * 0.8 : SPEED;
          dist += v * dt;
          if (!finished) {
            spawnT -= dt;
            const rate = 0.55 - Math.min(0.3, dist / GOAL * 0.3);
            if (spawnT <= 0) { spawn(); if (Math.random() < 0.35) spawn(); spawnT = rate; }
            if (dist >= GOAL) { finished = true; doorY = -40; }
          } else {
            doorY += v * dt;
          }
          for (const o of people) {
            o.y += (o.vy - SPEED + v) * dt;
            o.x += o.vx * dt;
            if (o.x < L + 40 || o.x > R - 40) o.vx *= -1;
            o.step += dt * 9;
            // bumping into someone
            if (me.hurt <= 0 && Math.hypot(o.x - me.x, o.y - me.y) < 66) {
              me.hurt = 1;
              S.bonk();
              S.buzz(1, 900);
              stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
              o.vx = o.x < me.x ? -90 : 90;
            }
          }
          people = people.filter((o) => o.y < LH + 120 && o.y > -200);
          me.hurt = Math.max(0, me.hurt - dt);

          // drawing
          drawFloor();
          drawExit();
          for (const o of people) person(o.x, o.y, o.coat, o.hair, o.step, { bag: o.bag, toward: o.toward });
          const jit = me.hurt > 0 ? [rand(-5, 5), rand(-5, 5)] : [0, 0];
          person(me.x + jit[0], me.y + jit[1], me.hurt > 0 ? '#e02424' : '#1f1b1d', me.hurt > 0 ? '#a83a2a' : '#4a2c1c', me.step,
            { curly: true, skin: me.hurt > 0 ? '#ff7a6a' : '#e8b896' });
          if (me.hurt > 0) {
            g.fillStyle = `rgba(255, 40, 40, ${me.hurt * 0.22})`;
            g.fillRect(0, 0, LW, LH);
          }
          hud();
          if (doorY != null && doorY > me.y - 10) { resolve(); return false; }
          return true;
        });
      });
      clearTimeout(hintOff);
      hint('');
      await fade('#000', 700);
      cv.remove();
    }

    /* =================== 4. the taxi in the dark =================== */
    async function trafficScene() {
      const cv = canvasLayer();
      stage.insertBefore(cv, fader);
      const g = cv.getContext('2d');
      const VX = LW / 2, VY = 410, F = 520;
      let z = 0, p = 0;
      const eng = S.rumble(240);
      eng.set(0.08);
      const ahead = Array.from({ length: 7 }, (_, i) => ({ lane: pick([-1.6, -1.6, 1.6]), z: 3 + i * 4.5, ph: rand(0, 6) }));
      const oncoming = Array.from({ length: 6 }, (_, i) => ({ lane: rand(4.6, 5.4), z: 6 + i * 9 }));
      const drops = Array.from({ length: 90 }, () => ({ x: rand(0, LW), y: rand(0, LH * 0.8), r: rand(2, 6) }));
      const towers = Array.from({ length: 40 }, (_, i) => ({ x: i * 46 + rand(-10, 10), h: rand(30, 150), w: rand(30, 60) }));
      const scr = (X, Z, Y) => [VX + X * F / Z, VY + (Y == null ? 1.3 : Y) * F / Z];
      function glow(x, y, r, col) {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, col);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      function draw(now) {
        const sky = g.createLinearGradient(0, 0, 0, VY);
        sky.addColorStop(0, '#07080f'); sky.addColorStop(1, '#262038');
        g.fillStyle = sky; g.fillRect(0, 0, LW, VY + 2);
        for (const t of towers) {
          g.fillStyle = '#121220';
          g.fillRect(t.x, VY - t.h, t.w, t.h);
          g.fillStyle = 'rgba(255, 200, 120, .5)';
          for (let wy = VY - t.h + 8; wy < VY - 6; wy += 14) {
            for (let wx = t.x + 6; wx < t.x + t.w - 6; wx += 12) if ((wx * 7 + wy * 3) % 5 < 2) g.fillRect(wx, wy, 4, 5);
          }
        }
        g.fillStyle = '#121219';
        g.fillRect(0, VY, LW, LH - VY);
        // the road
        g.fillStyle = '#1c1c26';
        g.beginPath();
        const [a1] = scr(-7, 0.6), [a2] = scr(7, 0.6);
        g.moveTo(VX - 4, VY); g.lineTo(VX + 4, VY); g.lineTo(a2, LH); g.lineTo(a1, LH); g.closePath(); g.fill();
        // lane dashes rushing at us
        g.fillStyle = 'rgba(230, 230, 210, .55)';
        for (let i = 0; i < 30; i++) {
          const zz = ((i * 2.4 - z) % 72 + 72) % 72 + 0.8;
          for (const X of [0, 3.2]) {
            const [x1, y1] = scr(X, zz), [x2, y2] = scr(X, zz + 1);
            const w = 0.12 * F / zz;
            g.beginPath();
            g.moveTo(x1 - w, y1); g.lineTo(x1 + w, y1); g.lineTo(x2 + w * 0.8, y2); g.lineTo(x2 - w * 0.8, y2);
            g.fill();
          }
        }
        // street lamps
        for (let i = 0; i < 12; i++) {
          const zz = ((i * 6 - z * 0.999) % 72 + 72) % 72 + 1;
          for (const X of [-6.5, 7.5]) {
            const [x, y] = scr(X, zz, 1.3), [, ty] = scr(X, zz, -3.6);
            g.strokeStyle = '#2a2a33'; g.lineWidth = Math.max(1, 0.25 * F / zz);
            g.beginPath(); g.moveTo(x, y); g.lineTo(x, ty); g.stroke();
            glow(x, ty, Math.min(240, 2.6 * F / zz), 'rgba(255, 170, 70, .55)');
          }
        }
        // oncoming headlights (they drive on the left here, so they pass on our right)
        for (const o of oncoming) {
          o.z -= 0.035;
          if (o.z < 0.9) o.z += 54;
          const [x, y] = scr(o.lane, o.z, 1.0);
          const s = 0.55 * F / o.z;
          glow(x - s, y, Math.min(300, 1.5 * F / o.z), 'rgba(255, 245, 210, .8)');
          glow(x + s, y, Math.min(300, 1.5 * F / o.z), 'rgba(255, 245, 210, .8)');
        }
        // tail lights ahead, creeping and braking
        for (const c of ahead.slice().sort((m, n) => n.z - m.z)) {
          const zz = c.z + Math.sin(now / 900 + c.ph) * 0.4;
          const [x, y] = scr(c.lane, zz, 0.9);
          const s = 0.75 * F / zz;
          g.fillStyle = '#0b0b10';
          g.fillRect(x - s * 1.2, y - s * 0.9, s * 2.4, s * 1.4);
          const brake = Math.sin(now / 700 + c.ph) > 0.3;
          const col = brake ? 'rgba(255, 40, 40, .95)' : 'rgba(200, 30, 30, .7)';
          glow(x - s, y - s * 0.3, s * (brake ? 1.8 : 1.2), col);
          glow(x + s, y - s * 0.3, s * (brake ? 1.8 : 1.2), col);
        }
        // rain on the windscreen
        for (const d of drops) {
          g.fillStyle = 'rgba(200, 210, 255, .18)';
          g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill();
          d.y += 0.3; if (d.y > LH * 0.8) { d.y = 0; d.x = rand(0, LW); }
        }
        // dashboard
        g.fillStyle = '#050507';
        g.beginPath();
        g.moveTo(0, LH); g.lineTo(0, LH * 0.84); g.quadraticCurveTo(LW / 2, LH * 0.76, LW, LH * 0.84); g.lineTo(LW, LH); g.fill();
        glow(LW * 0.7, LH * 0.9, 60, 'rgba(90, 160, 255, .35)');
      }
      const stopDraw = loop((dt, now) => draw(now));

      await unfade(700);
      hint('spin the clock: off to Heuston Station');
      await spinClock(6, { l: 6, t: 18, w: 22 }, (np, dp) => {
        p = np;
        z += Math.max(0, dp) * 260;
        for (const c of ahead) { c.z -= Math.max(0, dp) * 6; if (c.z < 2.2) c.z += 31; }
        if (np > 0.03) hint('');
      });
      eng.stop();
      await fade('#000', 800);
      stopDraw();
      cv.remove();
    }

    /* =================== 5. Heuston Station =================== */
    async function stationScene() {
      const bg = A.el('img', 'd12-bg');
      bg.src = ART + 'heuston.webp';
      bg.alt = 'Heuston Station at night';
      stage.insertBefore(bg, phone.wrap);
      await unfade(800);

      // flowers growing in the planter: pick five
      const NEED = 5;
      const bouquet = layer('d12-bouquet');
      const flowers = [];
      const cols = ['#ff7aa2', '#ffd34a', '#ff9a4a', '#d982ff', '#ff5a6a', '#fff2f2', '#ff8fc4'];
      for (let i = 0; i < 7; i++) {
        const f = A.el('button', 'd12-flower');
        f.type = 'button';
        f.setAttribute('aria-label', 'Flower');
        f.style.setProperty('--c', cols[i]);
        f.style.setProperty('--h', rand(5.5, 9) + 'cqw');
        f.style.setProperty('--r', rand(-10, 10) + 'deg');
        pct(f, 66 + i * 3.1, 0);
        f.style.top = 'auto';
        f.style.bottom = '23%';
        f.innerHTML = '<i></i>';
        stage.insertBefore(f, phone.wrap);
        flowers.push(f);
      }
      let picked = 0;
      hint('pick some flowers for her 💐  0 / ' + NEED);
      await new Promise((resolve) => {
        flowers.forEach((f) => f.addEventListener('click', () => {
          if (f.classList.contains('picked') || picked >= NEED) return;
          f.classList.add('picked');
          S.pop();
          const fl = A.el('span', 'd12-bflower');
          fl.style.setProperty('--c', getComputedStyle(f).getPropertyValue('--c'));
          fl.style.setProperty('--r', (picked - 2) * 14 + 'deg');
          bouquet.appendChild(fl);
          picked++;
          hint('pick some flowers for her 💐  ' + picked + ' / ' + NEED);
          if (picked >= NEED) setTimeout(resolve, 500);
        }));
      });
      hint('');
      flowers.forEach((f) => f.remove());

      // she texts
      phone.wrap.classList.remove('hidden');
      phone.state('away');
      phone.showNote(true);
      phone.note.querySelector('span').textContent = '1 new message';
      await wait(50);
      const stopBuzz = buzzLoop(phone.body);
      phone.state('up');
      await waitSpace('to open');
      stopBuzz();
      phone.openChat();
      await phone.herSays('emoji', '😨');
      await waitSpace('to put down phone');
      phone.state('away');
      await wait(700);

      // there she is
      const pair = layer('d12-pair');
      const her = A.el('img', 'her'), him = A.el('img', 'him');
      her.src = ART + 'her-closed.png'; her.alt = 'Her';
      him.src = ART + 'him-closed.png'; him.alt = 'Him';
      pair.append(him, her);
      stage.insertBefore(pair, phone.wrap);
      bouquet.classList.add('held');
      await wait(1100);

      async function talk(who, ms) {
        const img = who === 'her' ? her : him;
        const end = performance.now() + ms;
        let open = false;
        while (performance.now() < end && alive) {
          open = !open;
          img.src = ART + who + (open ? '-open' : '-closed') + '.png';
          if (open) S.blip(who === 'her');
          await wait(open ? 150 : 110);
        }
        img.src = ART + who + '-closed.png';
      }
      const HER_BOX = { l: 17, t: 21, w: 24 }, HIM_BOX = { l: 57, t: 17, w: 24 };
      const zones = [[2, 28, 56, 92], [72, 97, 50, 92]];

      const b1 = bubble(HER_BOX, 'right', 'her', WORDS.her1);
      await talk('her', 2000);
      await wait(300);
      hint('piece together what he says');
      let els = await jigsaw(3, HIM_BOX, 'left', zones);
      hint('');
      els.forEach((e) => e.remove());
      const b2 = bubble(HIM_BOX, 'left', 'him', WORDS.him1);
      await talk('him', 2000);
      await wait(700);
      b1.classList.add('gone'); b2.classList.add('gone');
      await wait(400);
      b1.remove(); b2.remove();

      const b3 = bubble(HER_BOX, 'right', 'her', WORDS.her2);
      await talk('her', 1800);
      await wait(300);
      els = await jigsaw(2, HIM_BOX, 'left', zones);
      els.forEach((e) => e.remove());
      const b4 = bubble(HIM_BOX, 'left', 'him', WORDS.him2);
      await talk('him', 1800);
      await wait(700);
      b3.classList.add('gone'); b4.classList.add('gone');
      await wait(400);
      b3.remove(); b4.remove();

      // half a heart: bring the other half
      const HEART = 'M50 86 C20 64 2 46 2 26 C2 12 13 2 27 2 C38 2 46 9 50 17 C54 9 62 2 73 2 C87 2 98 12 98 26 C98 46 80 64 50 86 Z';
      const CUT_L = '0,0 50,0 44,20 56,38 44,56 54,72 50,90 0,90';
      const CUT_R = '50,0 100,0 100,90 50,90 54,72 44,56 56,38 44,20';
      function half(points, cls) {
        const id = 'd12h' + (++uid);
        const s = svg('svg', { viewBox: '-2 -2 104 94', class: 'd12-heart ' + cls });
        const cp = svg('clipPath', { id });
        cp.append(svg('polygon', { points }));
        const defs = svg('defs', {});
        defs.append(cp);
        s.append(defs, svg('path', { d: HEART, 'clip-path': `url(#${id})` }));
        const w = A.el('div', 'd12-hwrap ' + cls);
        w.appendChild(s);
        stage.insertBefore(w, phone.wrap);
        return w;
      }
      const HL = 41.5, HT = 14, HW = 14;
      const leftHalf = half(CUT_L, 'left');
      pct(leftHalf, HL, HT, HW);
      S.pop();
      await wait(600);
      const rightHalf = half(CUT_R, 'right');
      let rl = 78, rt = 60;
      pct(rightHalf, rl, rt, HW);
      hint('bring her the other half');
      await new Promise((resolve) => {
        let drag = null;
        rightHalf.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          rightHalf.setPointerCapture(e.pointerId);
          const r = stage.getBoundingClientRect();
          drag = { x: e.clientX, y: e.clientY, l: rl, t: rt, w: r.width, h: r.height };
          rightHalf.classList.add('drag');
        });
        rightHalf.addEventListener('pointermove', (e) => {
          if (!drag) return;
          rl = drag.l + (e.clientX - drag.x) / drag.w * 100;
          rt = drag.t + (e.clientY - drag.y) / drag.h * 100;
          pct(rightHalf, rl, rt);
        });
        const drop = () => {
          if (!drag) return;
          const d = Math.hypot((rl - HL) * drag.w / 100, (rt - HT) * drag.h / 100);
          drag = null;
          rightHalf.classList.remove('drag');
          if (d < 0.06 * stage.clientWidth) { pct(rightHalf, HL, HT); resolve(); }
        };
        rightHalf.addEventListener('pointerup', drop);
        rightHalf.addEventListener('pointercancel', drop);
      });
      hint('');
      S.snap();
      leftHalf.classList.add('whole'); rightHalf.classList.add('whole');
      await wait(700);

      // the hug
      pair.classList.add('kiss');
      pair.innerHTML = '';
      const kiss = A.el('img', 'kissimg');
      kiss.src = ART + 'kiss.png';
      kiss.alt = 'They kiss';
      pair.appendChild(kiss);
      bouquet.classList.add('hug');
      await wait(900);
      const banner = layer('d12-banner');
      banner.append(A.el('div', 'big', 'Happy Anniversary!!!'), A.el('div', 'small', '7 months 💛'));
      S.chime();
      A.celebrate(5500);
      await wait(2500);
      const again = A.el('button', 'btn d12-again', 'play again');
      again.type = 'button';
      again.addEventListener('click', () => { A.close(); setTimeout(() => document.querySelector('.door[data-day="12"]')?.click(), 50); });
      stage.appendChild(again);
    }

    /* ---------- run ---------- */
    const ORDER = ['phone', 'plane', 'walk', 'traffic', 'station'];
    const from = Math.max(0, ORDER.indexOf(new URLSearchParams(location.search).get('d12')));
    (async () => {
      const scenes = [phoneScene, planeScene, walkScene, trafficScene, stationScene];
      if (from > 0) { fader.style.background = '#000'; fader.classList.add('on'); }
      for (let i = from; i < scenes.length; i++) {
        if (!alive) return;
        await scenes[i]();
      }
    })();
    setTimeout(() => stage.focus(), 50);

    return () => {
      alive = false;
      stoppers.forEach((s) => s());
      stoppers.clear();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      S.close();
      try { navigator.vibrate && navigator.vibrate(0); } catch (e) { /* fine */ }
    };
  },
});
