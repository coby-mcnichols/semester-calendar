/* Door 19 (file still named day13): escape room, a second round of door 7 with new puzzles.
   Five estimation tests, each scored out of 100; the average must reach 70. */
Advent.day(19, {
  title: 'Day 19 · Escape Room',
  mount(root, A) {
    const PASS = 70;
    // The puzzle values.
    const P = {
      count: {
        n: 78,
        dots: [[603.2,209.4],[555.6,242.6],[497.3,160.7],[697.3,142],[452.3,273.9],[492.9,369.4],[330.1,66.8],[493.7,101.6],[56.6,307],[351.9,110.9],[553.8,90.5],[596.5,186],[186.9,253.8],[453.4,216.9],[691.8,199.5],[375.5,112.4],[356.8,312.4],[590.7,276.1],[188.2,191.2],[573.5,134],[302.8,209.7],[107.5,405.7],[78.8,94.2],[87.3,368.2],[164.7,266.7],[155,202],[524.2,353.4],[127.8,113.8],[134.1,336.6],[180.5,345.8],[169.1,63.1],[311.6,126],[407.7,143.3],[189,278.3],[689.8,240.6],[606.6,101.3],[669.4,228.6],[475.2,280.6],[562.6,64.7],[719.9,108.2],[583.9,397.8],[220.7,266.5],[517.4,65],[412.5,342.6],[350,327.4],[98.1,323.8],[410.9,397.8],[499.3,321.6],[140.7,363.1],[260.9,194.3],[471.4,185.5],[121.9,166.8],[321.1,179.2],[244.5,156.7],[618.8,405.9],[545.7,397.5],[646.9,420.8],[557.1,114.2],[545.1,140.4],[55.9,116.7],[289.9,246.1],[254.6,111.5],[579.4,335],[180.9,422.5],[432.7,183.7],[620.6,431.1],[699.7,111.9],[451.4,152.3],[292.3,368.3],[574.5,186.7],[342.8,368],[625.7,276.1],[714.8,83],[127,85.2],[247.1,326.9],[206.6,129.8],[685,373.7],[631.5,96]],
      },
      track: { x0: 104.71, vx: 360.79, vy: 433.28, T: 0.9628, landingX: 452.1, g: 900 },
      angle: { target: 30, frame: -14.43, stripes: [137.6, 99.5] },
      tempo: { bpm: 118 },
      split: { num: 2, den: 7, fromLeft: false },
    };
    const GROUND = 450, LX1 = 100, LX2 = 700, LY = 250;
    const C = { ink: '#3a2c24', dim: '#a09080', signal: '#c8443a', good: '#3f8a5a', faint: '#eadfca', gold: '#e8b64a', snow: '#ffffff', ice: '#b9cde0' };
    const BAUBLES = ['#c8443a', '#3f8a5a', '#e8b64a', '#c8443a', '#5b8fc9'];
    const points = (err, sigma) => Math.round(100 * Math.exp(-0.5 * (err / sigma) ** 2));

    let alive = true;
    const cleanups = [];
    const view = A.el('div', 'escape');
    root.appendChild(view);

    /* ---------- screens ---------- */
    function intro() {
      view.innerHTML = '';
      view.append(
        A.el('div', 'lock', '🎄🔒🎄'),
        A.el('div', 'note', 'Five tiny tests of Christmas instinct'),
      );
      const play = A.el('button', 'btn red', '▶  Play');
      play.type = 'button';
      play.addEventListener('click', titleCard);
      view.appendChild(play);
    }

    function titleCard() {
      view.innerHTML = '';
      const big = A.el('p', 'big', 'ESCAPE ROOM');
      const sub = A.el('h3', '', 'Get 70% to pass Santa’s Aptitude Test');
      view.append(A.el('div', 'lock', '🎅🔒🦌'), big, sub,
        A.el('div', 'note', 'Count · Track · Angle · Tempo · Split'));
      const go = A.el('button', 'btn', 'Begin');
      go.type = 'button';
      go.addEventListener('click', () => runAll());
      view.appendChild(go);
    }

    /* ---------- stage ---------- */
    let canvas, g, instr, stepEl, controls;
    function stage(step, text) {
      view.innerHTML = '';
      stepEl = A.el('div', 'step', step);
      instr = A.el('div', 'instr', text);
      const sw = A.el('div', 'stage-wrap');
      canvas = document.createElement('canvas');
      canvas.width = 1600; canvas.height = 1000;
      g = canvas.getContext('2d');
      g.setTransform(2, 0, 0, 2, 0, 0);
      sw.appendChild(canvas);
      controls = A.el('div', 'center');
      view.append(stepEl, instr, sw, controls);
    }
    const clear = () => { g.clearRect(0, 0, 800, 500); };
    function text(s, x, y, size, color, align) {
      g.font = '400 ' + (size || 26) + 'px "Patrick Hand", cursive';
      g.fillStyle = color || C.ink;
      g.textAlign = align || 'center';
      g.textBaseline = 'middle';
      g.fillText(s, x, y);
    }
    // a shiny Christmas bauble with a little gold cap
    function bauble(x, y, r, col) {
      g.fillStyle = C.gold;
      g.fillRect(x - r * 0.35, y - r * 1.25, r * 0.7, r * 0.45);
      g.fillStyle = col;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.65)';
      g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2); g.fill();
    }
    function star(x, y, r, col) {
      g.fillStyle = col;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
    }
    // a red-and-white candy-cane line
    function cane(x1, y1, x2, y2, w) {
      g.lineCap = 'round';
      g.strokeStyle = C.signal; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = w * 0.55; g.setLineDash([w * 0.9, w * 0.9]);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.setLineDash([]); g.lineCap = 'butt';
    }
    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * 800, y: (e.clientY - r.top) / r.height * 500 };
    }
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    function button(label, cls) {
      return new Promise((res) => {
        const b = A.el('button', 'btn' + (cls ? ' ' + cls : ''), label);
        b.type = 'button';
        b.addEventListener('click', () => { b.remove(); res(); }, { once: true });
        controls.appendChild(b);
        b.focus();
      });
    }
    function listen(target, type, fn) {
      target.addEventListener(type, fn);
      const off = () => target.removeEventListener(type, fn);
      cleanups.push(off);
      return off;
    }

    async function countdown() {
      for (const n of ['3', '2', '1']) {
        const t0 = performance.now();
        for (;;) {
          const p = performance.now() - t0;
          if (p >= 650 || !alive) break;
          clear();
          g.globalAlpha = Math.max(0.3, 1 - p / 650 * 0.7);
          text(n, 400, 250, 120, C.signal);
          g.globalAlpha = 1;
          await frame();
        }
      }
      clear();
    }

    /* ---------- 1. count ---------- */
    async function testCount() {
      stage('TEST 1 OF 5 · COUNT', 'Baubles will flash for two seconds. How many were there?');
      text('ready when you are', 400, 250, 30, C.dim);
      await button('Start');
      await countdown();
      const drawDots = () => { P.count.dots.forEach(([x, y], i) => bauble(x, y, 6, BAUBLES[i % BAUBLES.length])); };
      drawDots();
      await wait(2000);
      clear();
      text('?', 400, 250, 120, C.faint);
      const guess = await new Promise((res) => {
        const inp = A.el('input');
        inp.type = 'number'; inp.min = '0'; inp.inputMode = 'numeric'; inp.placeholder = '…';
        const b = A.el('button', 'btn', 'Lock in');
        b.type = 'button';
        const done = () => { const v = parseInt(inp.value, 10); if (isNaN(v) || v < 0) { inp.focus(); return; } controls.innerHTML = ''; res(v); };
        b.addEventListener('click', done);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
        controls.append(inp, b);
        inp.focus();
      });
      const err = Math.abs(guess - P.count.n) / P.count.n;
      clear(); drawDots();
      // the answer, on a card over the dots
      g.fillStyle = 'rgba(251,247,238,.92)';
      g.beginPath(); g.roundRect(250, 195, 300, 110, 18); g.fill();
      text(P.count.n + ' baubles', 400, 235, 48, C.good);
      text('you said ' + guess, 400, 280, 26, C.signal);
      return { name: 'Count', pts: points(err, 0.2), human: 'There were ' + P.count.n + ' baubles. You said ' + guess + '.' };
    }

    /* ---------- 2. track ---------- */
    async function testTrack() {
      stage('TEST 2 OF 5 · TRACK', 'Watch the bauble. It vanishes mid-flight. Click where it will land.');
      const t = P.track;
      const at = (s) => ({ x: t.x0 + t.vx * s, y: GROUND - t.vy * s + 0.5 * t.g * s * s });
      // a snowbank for the ground, with its top edge exactly on GROUND
      const groundLine = () => {
        g.fillStyle = '#e2edf7';
        g.beginPath(); g.moveTo(0, 500); g.lineTo(0, GROUND); g.lineTo(800, GROUND); g.lineTo(800, 500); g.closePath(); g.fill();
        g.strokeStyle = C.ice; g.lineWidth = 3; g.beginPath(); g.moveTo(0, GROUND); g.lineTo(800, GROUND); g.stroke();
        g.fillStyle = '#fff';
        for (let x = 40; x < 800; x += 90) { g.beginPath(); g.arc(x, GROUND + 26, 4, 0, Math.PI * 2); g.fill(); }
      };
      const ball = (p, col) => bauble(p.x, p.y - 11, 11, col);
      clear(); groundLine(); ball(at(0), C.signal);
      await button('Launch');
      const shown = 0.45 * t.T * 1000, t0 = performance.now();
      for (;;) {
        const ms = performance.now() - t0;
        if (ms >= shown || !alive) break;
        clear(); groundLine();
        g.setLineDash([3, 7]); g.strokeStyle = C.dim; g.lineWidth = 2; g.beginPath();
        for (let s = 0; s <= ms / 1000; s += 0.01) { const p = at(s); s === 0 ? g.moveTo(p.x, p.y - 10) : g.lineTo(p.x, p.y - 10); }
        g.stroke(); g.setLineDash([]);
        ball(at(ms / 1000), C.signal);
        await frame();
      }
      clear(); groundLine();
      const x = await new Promise((res) => {
        const offMove = listen(canvas, 'pointermove', (e) => {
          const p = pos(e);
          clear(); groundLine();
          cane(p.x, GROUND - 26, p.x, GROUND + 14, 5);
        });
        const offDown = listen(canvas, 'pointerdown', (e) => { offMove(); offDown(); res(pos(e).x); });
      });
      clear(); groundLine();
      g.setLineDash([3, 7]); g.strokeStyle = C.good; g.lineWidth = 2; g.beginPath();
      for (let s = 0; s <= t.T; s += 0.01) { const p = at(s); s === 0 ? g.moveTo(p.x, p.y - 10) : g.lineTo(p.x, p.y - 10); }
      g.stroke(); g.setLineDash([]);
      ball({ x: t.landingX, y: GROUND }, C.good);
      cane(x, GROUND - 26, x, GROUND + 14, 6);
      const err = Math.abs(x - t.landingX);
      return { name: 'Track', pts: points(err, 60), human: 'You were ' + Math.round(err) + ' px ' + (x < t.landingX ? 'short' : 'long') + '.' };
    }

    /* ---------- 3. angle ---------- */
    async function testAngle() {
      const a = P.angle, CX = 400, CY = 265, R = 170, D = Math.PI / 180;
      stage('TEST 3 OF 5 · ANGLE', 'Drag the handle ' + a.target + '° counterclockwise from the dashed line. Letting go locks it in.');
      const dir = (deg) => ({ x: Math.cos(deg * D), y: -Math.sin(deg * D) });
      const norm = (d) => ((d % 360) + 360) % 360;
      function draw(rel, showTarget) {
        clear();
        // distracting tilted stripes, in faint ribbon colours
        g.lineWidth = 10;
        const n = dir(a.frame + 90), u = dir(a.frame);
        for (const [i, off] of a.stripes.entries()) {
          g.strokeStyle = ['#f3d9d4', '#d9e9dc', '#f4e6c4'][i % 3];
          const ox = CX + n.x * off, oy = CY + n.y * off;
          g.beginPath(); g.moveTo(ox - u.x * 900, oy - u.y * 900); g.lineTo(ox + u.x * 900, oy + u.y * 900); g.stroke();
        }
        text(a.target + '° counterclockwise', 400, 30, 28, C.dim);
        const ref = dir(a.frame);
        g.setLineDash([10, 8]); g.strokeStyle = C.ink; g.lineWidth = 3;
        g.beginPath(); g.moveTo(CX, CY); g.lineTo(CX + ref.x * R, CY + ref.y * R); g.stroke(); g.setLineDash([]);
        if (showTarget) {
          const tg = dir(a.frame + a.target);
          g.strokeStyle = C.good; g.lineWidth = 5; g.beginPath(); g.moveTo(CX, CY); g.lineTo(CX + tg.x * R, CY + tg.y * R); g.stroke();
        }
        if (rel != null) {
          g.fillStyle = 'rgba(200,68,58,.12)';
          g.beginPath(); g.moveTo(CX, CY); g.arc(CX, CY, 60, -a.frame * D, -(a.frame + rel) * D, true); g.closePath(); g.fill();
          const h = dir(a.frame + rel);
          cane(CX, CY, CX + h.x * R, CY + h.y * R, 8);
          bauble(CX + h.x * R, CY + h.y * R, 14, C.signal);
        }
        star(CX, CY, 13, C.gold);
      }
      let rel = 0;
      draw(rel);
      const relFrom = (e) => { const p = pos(e); return norm(Math.atan2(-(p.y - CY), p.x - CX) / D - a.frame); };
      const answer = await new Promise((res) => {
        let dragging = false;
        listen(canvas, 'pointerdown', (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); rel = relFrom(e); draw(rel); });
        listen(canvas, 'pointermove', (e) => { if (dragging) { rel = relFrom(e); draw(rel); } });
        listen(canvas, 'pointerup', () => { if (dragging) { dragging = false; res(rel); } });
      });
      draw(answer, true);
      const d = Math.abs(norm(answer - a.target));
      const err = Math.min(d, 360 - d);
      return { name: 'Angle', pts: points(err, 12), human: 'You made ' + Math.round(answer) + '°, off by ' + Math.round(err) + '°.' };
    }

    /* ---------- 4. tempo ---------- */
    async function testTempo() {
      const T = 60000 / P.tempo.bpm;
      stage('TEST 4 OF 5 · TEMPO', 'Four beats will play, then silence. Keep the beat going: tap 8 more times (click or Space).');
      let audio = null;
      try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no sound */ }
      const click = (hi) => {
        if (!audio) return;
        // a little jingle bell: two bright partials, starting on the beat
        const now = audio.currentTime;
        for (const [f, vol] of [[hi ? 1568 : 1319, 0.35], [hi ? 3920 : 3297, 0.12]]) {
          const o = audio.createOscillator(), v = audio.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          v.gain.setValueAtTime(vol, now);
          v.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          o.connect(v).connect(audio.destination);
          o.start(now); o.stop(now + 0.26);
        }
      };
      let pulse = 0, label = '', taps = [];
      const draw = () => {
        clear();
        // a jingle bell that swings and swells on each beat
        const r = 70 + pulse * 30, cx = 400, cy = 230;
        g.save();
        g.translate(cx, cy - r);
        g.rotate(Math.sin(pulse * Math.PI) * 0.18);
        g.translate(-cx, -(cy - r));
        // holly on top
        g.fillStyle = C.good;
        g.beginPath(); g.ellipse(cx - 22, cy - r - 6, 22, 10, -0.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + 22, cy - r - 6, 22, 10, 0.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.signal;
        for (const dx of [-7, 7, 0]) { g.beginPath(); g.arc(cx + dx, cy - r - (dx ? 4 : 12), 7, 0, Math.PI * 2); g.fill(); }
        // the bell
        const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
        grad.addColorStop(0, pulse > 0.05 ? '#fff6cf' : '#fbeec4');
        grad.addColorStop(1, pulse > 0.05 ? '#e0a020' : '#e8c46e');
        g.fillStyle = grad;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#b8862c'; g.lineWidth = 6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx - r * 0.85, cy + r * 0.12); g.quadraticCurveTo(cx, cy + r * 0.32, cx + r * 0.85, cy + r * 0.12); g.stroke();
        g.lineCap = 'butt';
        g.fillStyle = '#6b4a1c';
        g.beginPath(); g.arc(cx, cy + r * 0.55, r * 0.12, 0, Math.PI * 2); g.fill();
        g.restore();
        if (label.length > 2) text(label, cx, 360, 34, C.ink);   // "keep going" sits under the bell
        else text(label, cx, cy - 12, 54, C.ink);
        for (let i = 0; i < 8; i++) star(400 - 7 * 30 / 2 + i * 30, 430, 12, i < taps.length ? C.gold : C.faint);
      };
      label = '♪'; draw();
      await button('Start the beat');
      if (audio && audio.state === 'suspended') await audio.resume();
      const start = performance.now() + 500;
      let lastBeat = 0;
      for (let b = 0; b < 4; b++) {
        const at = start + b * T;
        while (performance.now() < at && alive) { pulse = Math.max(0, pulse - 0.06); draw(); await frame(); }
        click(b === 0);
        pulse = 1; label = String(b + 1); lastBeat = at;
      }
      label = 'keep going';
      const got = await new Promise((res) => {
        let raf = 0;
        const loop = () => { pulse = Math.max(0, pulse - 0.06); draw(); raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop);
        cleanups.push(() => cancelAnimationFrame(raf));
        const tap = () => {
          const now = performance.now();
          if (now < lastBeat + T * 0.4) return;   // still part of the count-in
          taps.push(now); pulse = 1; label = String(taps.length);
          if (taps.length >= 8) { cancelAnimationFrame(raf); offK(); offP(); draw(); res(taps.slice()); }
        };
        const offK = listen(document, 'keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); tap(); } });
        const offP = listen(canvas, 'pointerdown', tap);
      });
      if (audio) audio.close();
      const intervals = got.map((t, i) => t - (i === 0 ? lastBeat : got[i - 1]));
      const mean = intervals.reduce((s, v) => s + v, 0) / intervals.length;
      const err = intervals.reduce((s, v) => s + Math.abs(v - T), 0) / intervals.length;
      label = '';
      draw();
      text('beat: ' + Math.round(T) + ' ms · yours: ' + Math.round(mean) + ' ms', 400, 362, 28, C.ink);
      return { name: 'Tempo', pts: points(err, 60), human: 'You were ' + (mean < T ? 'rushing' : 'dragging') + ', ' + Math.round(err) + ' ms off per beat.' };
    }

    /* ---------- 5. split ---------- */
    async function testSplit() {
      const s = P.split, frac = s.num / s.den, side = s.fromLeft ? 'left' : 'right';
      const target = s.fromLeft ? LX1 + frac * (LX2 - LX1) : LX2 - frac * (LX2 - LX1);
      stage('TEST 5 OF 5 · SPLIT', 'Mark the point ' + s.num + '/' + s.den + ' of the way from the ' + side + ' end. Letting go locks it in.');
      const base = () => {
        clear();
        // a ribbon with a gold star at each end
        g.lineCap = 'round';
        g.strokeStyle = '#2f6b45'; g.lineWidth = 9; g.beginPath(); g.moveTo(LX1, LY); g.lineTo(LX2, LY); g.stroke();
        g.strokeStyle = '#5fae78'; g.lineWidth = 3; g.beginPath(); g.moveTo(LX1, LY - 1); g.lineTo(LX2, LY - 1); g.stroke();
        g.lineCap = 'butt';
        for (const x of [LX1, LX2]) star(x, LY, 18, C.gold);
        text(s.num + '/' + s.den + ' from the ' + side + ' end', 400, 130, 30, C.dim);
        const startX = s.fromLeft ? LX1 : LX2;
        text('start', startX, LY + 42, 22, C.signal);
      };
      const mark = (x, col, lock) => {
        const from = s.fromLeft ? LX1 : LX2;
        g.fillStyle = C.gold; g.globalAlpha = 0.85; g.fillRect(Math.min(from, x), LY - 4, Math.abs(x - from), 8); g.globalAlpha = 1;
        cane(x, LY - 32, x, LY + 32, lock ? 7 : 5);
      };
      base();
      const clamp = (x) => Math.max(LX1, Math.min(LX2, x));
      const x = await new Promise((res) => {
        let dragging = false, cur = null;
        listen(canvas, 'pointerdown', (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); cur = clamp(pos(e).x); base(); mark(cur, C.signal); });
        listen(canvas, 'pointermove', (e) => { if (dragging) { cur = clamp(pos(e).x); base(); mark(cur, C.signal); } });
        listen(canvas, 'pointerup', () => { if (dragging) { dragging = false; res(cur); } });
      });
      base(); mark(x, C.signal, true);
      g.strokeStyle = C.good; g.lineWidth = 4; g.beginPath(); g.moveTo(target, LY - 40); g.lineTo(target, LY + 40); g.stroke();
      star(target, LY - 50, 13, C.gold);
      const err = Math.abs(x - target) / (LX2 - LX1);
      return { name: 'Split', pts: points(err, 0.05), human: 'Off by ' + (err * 100).toFixed(1) + '% of the line.' };
    }

    /* ---------- run ---------- */
    async function runAll() {
      const results = [];
      for (const test of [testCount, testTrack, testAngle, testTempo, testSplit]) {
        const r = await test();
        if (!alive) return;
        results.push(r);
        instr.textContent = r.human;
        const tag = A.el('div', 'score', '⭐ ' + r.pts + ' / 100 ⭐');
        controls.appendChild(tag);
        await button(results.length < 5 ? 'Next test' : 'See if you escaped', results.length < 5 ? '' : 'red');
        tag.remove();
        cleanups.splice(0).forEach((f) => f());
      }
      finish(results);
    }

    function finish(results) {
      const total = Math.round(results.reduce((s, r) => s + r.pts, 0) / results.length);
      const passed = total >= PASS;
      view.innerHTML = '';
      view.append(
        A.el('div', 'lock', passed ? '🎁🔓🎁' : '❄️🔒❄️'),
        A.el('p', 'big', total + '%'),
        A.el('h3', '', passed ? 'You escaped! Santa’s Aptitude Test: PASSED' : 'Still locked in… you need 70% to pass'),
      );
      const table = A.el('table');
      for (const r of results) {
        const tr = A.el('tr');
        tr.append(A.el('td', '', r.name), A.el('td', '', r.human), A.el('td', 'pts', String(r.pts)));
        table.appendChild(tr);
      }
      view.appendChild(table);
      const again = A.el('button', 'btn' + (passed ? '' : ' red'), passed ? 'Back to the calendar' : 'Try again');
      again.type = 'button';
      again.addEventListener('click', () => (passed ? A.close() : titleCard()));
      view.appendChild(again);
      if (passed) A.celebrate(4000);
    }

    intro();
    return () => { alive = false; cleanups.forEach((f) => f()); };
  },
});
