/* Day 7: escape room.
   Five estimation tests, each scored out of 100; the average must reach 70. */
Advent.day(7, {
  title: 'Day 7 · Escape Room',
  mount(root, A) {
    const PASS = 70;
    // The puzzle values.
    const P = {
      count: {
        n: 53,
        dots: [[594.7,364],[187.7,168.8],[345.5,312.4],[506.1,162.5],[132.3,433.2],[389.1,100.9],[635.9,139],[650.1,194.3],[687.6,292],[627.4,300.6],[446.5,104.1],[422.9,130.4],[724.7,83.4],[193.9,91.9],[322.2,205.5],[250.1,86.8],[709.1,244.9],[412.4,408.9],[294.4,122.1],[299.1,407.1],[310.3,371.1],[734.1,393.9],[444.1,161.6],[112.3,222.9],[262.6,66.4],[181.8,291.5],[240.4,100.4],[289.3,141.2],[663.3,177.3],[117.3,148.6],[226.8,110.3],[524,419.7],[473.9,353.9],[415.5,289.3],[292,184.2],[680.8,362],[166.4,75.9],[66.4,311.4],[297.2,344.6],[441.6,239.8],[535.9,213],[214.2,199],[67.2,216.4],[728.6,111.7],[481.5,216.6],[665.7,257.1],[162.7,427.2],[354.8,153.9],[686.1,337.5],[177.5,143.5],[327.4,118.7],[62.8,346.8],[576,111.5]],
      },
      track: { x0: 87.84, vx: 394.3, vy: 508.09, T: 1.1291, landingX: 533.04, g: 900 },
      angle: { target: 293, frame: 8.05, stripes: [141.6, -163.8, 126.9] },
      tempo: { bpm: 90 },
      split: { num: 8, den: 13, fromLeft: false },
    };
    const GROUND = 450, LX1 = 100, LX2 = 700, LY = 250;
    const C = { ink: '#3a2c24', dim: '#a09080', signal: '#c8443a', good: '#5f8a5a', faint: '#eadfca' };
    const points = (err, sigma) => Math.round(100 * Math.exp(-0.5 * (err / sigma) ** 2));

    let alive = true;
    const cleanups = [];
    const view = A.el('div', 'escape');
    root.appendChild(view);

    /* ---------- screens ---------- */
    function intro() {
      view.innerHTML = '';
      view.append(
        A.el('div', 'lock', '🔒'),
        A.el('div', 'note', 'Five tiny tests of instinct'),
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
      view.append(A.el('div', 'lock', '🎅🔒'), big, sub,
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
          text(n, 400, 250, 120);
          g.globalAlpha = 1;
          await frame();
        }
      }
      clear();
    }

    /* ---------- 1. count ---------- */
    async function testCount() {
      stage('TEST 1 OF 5 · COUNT', 'Dots will flash for two seconds. How many were there?');
      text('ready when you are', 400, 250, 30, C.dim);
      await button('Start');
      await countdown();
      const drawDots = (col) => { g.fillStyle = col; for (const [x, y] of P.count.dots) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); } };
      drawDots(C.ink);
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
      clear(); drawDots(C.ink);
      // the answer, on a card over the dots
      g.fillStyle = '#fbf7ee';
      g.beginPath(); g.roundRect(250, 195, 300, 110, 18); g.fill();
      text(P.count.n + ' dots', 400, 235, 48, C.good);
      text('you said ' + guess, 400, 280, 26, C.signal);
      return { name: 'Count', pts: points(err, 0.2), human: 'There were ' + P.count.n + ' dots. You said ' + guess + '.' };
    }

    /* ---------- 2. track ---------- */
    async function testTrack() {
      stage('TEST 2 OF 5 · TRACK', 'Watch the ball. It vanishes mid-flight. Click where it will land.');
      const t = P.track;
      const at = (s) => ({ x: t.x0 + t.vx * s, y: GROUND - t.vy * s + 0.5 * t.g * s * s });
      const groundLine = () => { g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(24, GROUND); g.lineTo(776, GROUND); g.stroke(); };
      const ball = (p, col) => { g.fillStyle = col; g.beginPath(); g.arc(p.x, p.y - 10, 10, 0, Math.PI * 2); g.fill(); };
      clear(); groundLine(); ball(at(0), C.ink);
      await button('Launch');
      const shown = 0.45 * t.T * 1000, t0 = performance.now();
      for (;;) {
        const ms = performance.now() - t0;
        if (ms >= shown || !alive) break;
        clear(); groundLine();
        g.setLineDash([3, 7]); g.strokeStyle = C.dim; g.lineWidth = 2; g.beginPath();
        for (let s = 0; s <= ms / 1000; s += 0.01) { const p = at(s); s === 0 ? g.moveTo(p.x, p.y - 10) : g.lineTo(p.x, p.y - 10); }
        g.stroke(); g.setLineDash([]);
        ball(at(ms / 1000), C.ink);
        await frame();
      }
      clear(); groundLine();
      const x = await new Promise((res) => {
        const offMove = listen(canvas, 'pointermove', (e) => {
          const p = pos(e);
          clear(); groundLine();
          g.strokeStyle = C.signal; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, GROUND - 26); g.lineTo(p.x, GROUND + 14); g.stroke();
        });
        const offDown = listen(canvas, 'pointerdown', (e) => { offMove(); offDown(); res(pos(e).x); });
      });
      clear(); groundLine();
      g.setLineDash([3, 7]); g.strokeStyle = C.good; g.lineWidth = 2; g.beginPath();
      for (let s = 0; s <= t.T; s += 0.01) { const p = at(s); s === 0 ? g.moveTo(p.x, p.y - 10) : g.lineTo(p.x, p.y - 10); }
      g.stroke(); g.setLineDash([]);
      ball({ x: t.landingX, y: GROUND }, C.good);
      g.strokeStyle = C.signal; g.lineWidth = 3; g.beginPath(); g.moveTo(x, GROUND - 26); g.lineTo(x, GROUND + 14); g.stroke();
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
        // distracting tilted stripes
        g.strokeStyle = C.faint; g.lineWidth = 10;
        const n = dir(a.frame + 90), u = dir(a.frame);
        for (const off of a.stripes) {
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
          g.strokeStyle = C.signal; g.lineWidth = 4; g.beginPath(); g.moveTo(CX, CY); g.lineTo(CX + h.x * R, CY + h.y * R); g.stroke();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(CX + h.x * R, CY + h.y * R, 14, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        g.fillStyle = C.ink; g.beginPath(); g.arc(CX, CY, 6, 0, Math.PI * 2); g.fill();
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
      return { name: 'Angle', pts: points(err, 8), human: 'You made ' + Math.round(answer) + '°, off by ' + Math.round(err) + '°.' };
    }

    /* ---------- 4. tempo ---------- */
    async function testTempo() {
      const T = 60000 / P.tempo.bpm;
      stage('TEST 4 OF 5 · TEMPO', 'Four beats will play, then silence. Keep the beat going: tap 8 more times (click or Space).');
      let audio = null;
      try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no sound */ }
      const click = (hi) => {
        if (!audio) return;
        const o = audio.createOscillator(), v = audio.createGain();
        o.frequency.value = hi ? 1200 : 900;
        v.gain.setValueAtTime(0.5, audio.currentTime);
        v.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
        o.connect(v).connect(audio.destination);
        o.start(); o.stop(audio.currentTime + 0.13);
      };
      let pulse = 0, label = '', taps = [];
      const draw = () => {
        clear();
        const r = 70 + pulse * 40;
        g.fillStyle = pulse > 0.05 ? 'rgba(200,68,58,' + (0.25 + pulse * 0.6) + ')' : '#efe5d0';
        g.beginPath(); g.arc(400, 230, r, 0, Math.PI * 2); g.fill();
        text(label, 400, 230, 54, C.ink);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i < taps.length ? C.signal : C.faint;
          g.beginPath(); g.arc(400 - 7 * 26 / 2 + i * 26, 410, 8, 0, Math.PI * 2); g.fill();
        }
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
      text('beat: ' + Math.round(T) + ' ms · yours: ' + Math.round(mean) + ' ms', 400, 230, 28, C.ink);
      return { name: 'Tempo', pts: points(err, 60), human: 'You were ' + (mean < T ? 'rushing' : 'dragging') + ', ' + Math.round(err) + ' ms off per beat.' };
    }

    /* ---------- 5. split ---------- */
    async function testSplit() {
      const s = P.split, frac = s.num / s.den, side = s.fromLeft ? 'left' : 'right';
      const target = s.fromLeft ? LX1 + frac * (LX2 - LX1) : LX2 - frac * (LX2 - LX1);
      stage('TEST 5 OF 5 · SPLIT', 'Mark the point ' + s.num + '/' + s.den + ' of the way from the ' + side + ' end. Letting go locks it in.');
      const base = () => {
        clear();
        g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(LX1, LY); g.lineTo(LX2, LY); g.stroke();
        for (const x of [LX1, LX2]) { g.beginPath(); g.moveTo(x, LY - 18); g.lineTo(x, LY + 18); g.stroke(); }
        text(s.num + '/' + s.den + ' from the ' + side + ' end', 400, 130, 30, C.dim);
        const startX = s.fromLeft ? LX1 : LX2;
        text('start', startX, LY + 42, 22, C.signal);
      };
      const mark = (x, col, lock) => {
        const from = s.fromLeft ? LX1 : LX2;
        g.fillStyle = col; g.globalAlpha = 0.45; g.fillRect(Math.min(from, x), LY - 5, Math.abs(x - from), 10); g.globalAlpha = 1;
        g.strokeStyle = col; g.lineWidth = lock ? 4 : 2; g.beginPath(); g.moveTo(x, LY - 30); g.lineTo(x, LY + 30); g.stroke();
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
        const tag = A.el('div', 'score', r.pts + ' / 100');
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
        A.el('div', 'lock', passed ? '🔓' : '🔒'),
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
