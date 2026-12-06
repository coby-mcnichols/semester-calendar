/* Day 6: colour-by-pixel. Every box shows its colour number; pick a colour, then
   click or drag over boxes. A box only takes the colour its number asks for.
   When colours 2-9 are all finished, the white (1) boxes fill themselves in. */
Advent.day(6, {
  title: 'Day 6 · Colour by Pixel',
  wide: true,
  mount(root, A) {
    const art = window.PIXEL_ART;
    const pal = Object.fromEntries(art.palette.map((p) => [p.key, p]));
    // Every visit starts on a blank picture; clear what older versions saved.
    localStorage.removeItem('advent-pixel-v1');
    const done = new Set();
    // Test shortcut: open the calendar with ?almost and only the last 5 black boxes are left.
    if (new URLSearchParams(location.search).has('almost')) {
      const flat = art.grid.join('');
      const black = [...flat].map((k, i) => (k === '2' ? i : -1)).filter((i) => i >= 0);
      const leave = new Set(black.slice(-5));
      for (let i = 0; i < flat.length; i++) if (!leave.has(i)) done.add(i);
    }
    const total = art.cols * art.rows;

    // Fit the grid to the panel: cells are 2/3 of the reference sheet's grid.
    const cell = Math.max(12, Math.min(22, Math.floor((Math.min(innerWidth * 0.9, 1040) - art.cols) / art.cols),
      Math.floor((innerHeight * 0.62 - art.rows) / art.rows)));

    const wrap = A.el('div', 'pixel-wrap');
    const grid = A.el('div', 'pgrid');
    grid.style.gridTemplateColumns = 'repeat(' + art.cols + ', ' + cell + 'px)';
    grid.style.setProperty('--cell', cell + 'px');
    const cells = [];
    const byKey = {};
    art.grid.forEach((line, y) => {
      [...line].forEach((k, x) => {
        const i = y * art.cols + x;
        const c = A.el('div', 'pcell', k);
        c.dataset.i = i;
        c.dataset.k = k;
        if (done.has(i)) { c.classList.add('done'); c.style.background = pal[k].hex; }
        cells.push(c);
        (byKey[k] = byKey[k] || []).push(i);
        grid.appendChild(c);
      });
    });

    const palette = A.el('div', 'palette');
    const swatches = {};
    let selected = null;
    for (const p of art.palette) {
      const s = A.el('button', 'swatch');
      s.type = 'button';
      const chip = A.el('span', 'chip', p.key);
      chip.style.background = p.hex;
      chip.style.color = textOn(p.hex);
      s.append(chip, p.name);
      s.addEventListener('click', () => select(p.key));
      swatches[p.key] = s;
      palette.appendChild(s);
    }
    const progress = A.el('div', 'progress');
    wrap.append(grid, palette, progress);
    root.appendChild(wrap);

    function textOn(hex) {
      const n = parseInt(hex.slice(1), 16);
      const l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
      return l > 150 ? '#3a2c24' : '#fff';
    }

    function select(k) {
      selected = k;
      for (const [key, s] of Object.entries(swatches)) s.classList.toggle('sel', key === k);
      cells.forEach((c) => c.classList.toggle('target', c.dataset.k === k && !done.has(+c.dataset.i)));
    }

    function refresh() {
      progress.textContent = done.size + ' / ' + total + ' boxes coloured';
      for (const [k, list] of Object.entries(byKey)) {
        swatches[k].classList.toggle('finished', list.every((i) => done.has(i)));
      }
    }

    let finished = done.size === total;
    function paint(c) {
      if (!c || !c.classList.contains('pcell') || finished) return;
      const i = +c.dataset.i;
      if (done.has(i)) return;
      if (!selected) { A.toast('Pick a colour first!'); return; }
      if (c.dataset.k !== selected) {
        c.classList.remove('nope'); void c.offsetWidth; c.classList.add('nope');
        return;
      }
      done.add(i);
      c.classList.add('done');
      c.classList.remove('target');
      c.style.background = pal[selected].hex;
      refresh();
      if (byKey[selected].every((j) => done.has(j))) A.toast(pal[selected].name + ' all done!');
      if (fillWhite()) A.toast('Every colour done, so the white fills itself in!');
      checkFinished();
    }

    // Once every colour except White (1) is finished, the white boxes fill themselves in.
    function fillWhite() {
      const others = Object.keys(byKey).filter((k) => k !== '1');
      if (!byKey['1'] || !others.every((k) => byKey[k].every((j) => done.has(j)))) return false;
      const left = byKey['1'].filter((i) => !done.has(i));
      if (!left.length) return false;
      left.forEach((i, n) => {
        done.add(i);
        const c = cells[i];
        c.classList.remove('target');
        c.classList.add('done');
        c.style.transition = 'background .3s ease ' + Math.min(1.2, n * 0.003) + 's';
        c.style.background = pal['1'].hex;
      });
      refresh();
      return true;
    }

    function checkFinished() {
      if (finished || done.size !== total) return;
      finished = true;
      setTimeout(() => {
        grid.style.gap = '0';
        setTimeout(startFocus, 1400);
      }, 1300);
    }

    /* ---------- part two: the picture melts into ink; three dials bring the real
       Parky & Habbi into focus out of the pixels ---------- */
    const SPRITES = {};
    for (const n of ['parky', 'parky-blink', 'habbi', 'habbi-blink']) {
      const im = new Image();
      im.src = 'assets/advent/door6/' + n + '.png';
      SPRITES[n] = im;
    }
    let raf = 0, alive = true, blinkTimer = 0;

    async function startFocus() {
      if (!alive) return;
      await Promise.all(Object.values(SPRITES).map((im) => im.decode().catch(() => {})));
      const CELL = 14, CW = art.cols * CELL, CH = art.rows * CELL;
      // Fit the frame and dials on screen, but never shrink them past usable (short phone screens scroll instead).
      const frameW = Math.min(grid.offsetWidth, Math.max(300, (innerHeight * 0.94 - 360) * CW / CH));

      // Source 1: the finished pixel picture. Source 2: the painted cats on white.
      const pix = new Uint8ClampedArray(CW * CH * 4);
      const rgb = {};
      for (const p of art.palette) { const n = parseInt(p.hex.slice(1), 16); rgb[p.key] = [n >> 16, (n >> 8) & 255, n & 255]; }
      for (let y = 0; y < CH; y++) {
        const line = art.grid[(y / CELL) | 0];
        for (let x = 0; x < CW; x++) {
          const c = rgb[line[(x / CELL) | 0]], j = (y * CW + x) * 4;
          pix[j] = c[0]; pix[j + 1] = c[1]; pix[j + 2] = c[2]; pix[j + 3] = 255;
        }
      }
      const off = document.createElement('canvas');
      off.width = CW; off.height = CH;
      const og = off.getContext('2d');
      og.fillStyle = '#fff'; og.fillRect(0, 0, CW, CH);
      og.drawImage(SPRITES.parky, 0, 0, CW, CH);
      og.drawImage(SPRITES.habbi, 0, 0, CW, CH);
      const real = og.getImageData(0, 0, CW, CH).data;

      // Two swirl fields a quarter-turn apart; mixing them by an angle rolls the swirl.
      const N = CW * CH;
      const F = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)];
      for (let y = 0, i = 0; y < CH; y++) {
        for (let x = 0; x < CW; x++, i++) {
          const a = y * 0.034 + Math.sin(x * 0.016) * 1.9, b = (x * 0.7 + y) * 0.026;
          const c = x * 0.029 + Math.sin(y * 0.021) * 1.9, d = (x - y * 0.6) * 0.022;
          F[0][i] = Math.sin(a) + 0.5 * Math.sin(b);
          F[1][i] = Math.cos(a) + 0.5 * Math.cos(b);
          F[2][i] = Math.cos(c) + 0.5 * Math.cos(d);
          F[3][i] = -Math.sin(c) - 0.5 * Math.sin(d);
        }
      }

      // Swap the grid for the focus frame, same picture to start with.
      const focus = A.el('div', 'focus');
      const frame = A.el('div', 'focus-frame');
      frame.style.width = frameW + 'px';
      const cv = A.el('canvas');
      cv.width = CW; cv.height = CH;
      const g = cv.getContext('2d');
      const out = g.createImageData(CW, CH);
      const cats = A.el('div', 'focus-cats');
      for (const n of ['parky', 'habbi']) {
        const a = SPRITES[n].cloneNode(); a.className = n + '-open'; a.alt = '';
        const b = SPRITES[n + '-blink'].cloneNode(); b.className = 'blink ' + n + '-shut'; b.alt = '';
        cats.append(a, b);
      }
      frame.append(cv, cats);
      const dialsBox = A.el('div', 'dials');
      const hint = A.el('p', 'focus-hint', 'Hmm… something is coming into view…');
      focus.append(frame, dialsBox, hint);
      wrap.replaceChildren(focus);

      // ---------- dials ----------
      let ready = false;               // dials wait until the picture has melted
      const dialW = frameW * 0.94;
      const dials = [0, 1, 2].map((k) => makeDial(k));
      function makeDial(k) {
        const box = A.el('div', 'dial');
        box.style.width = dialW + 'px';
        const c = A.el('canvas');
        const dpr = devicePixelRatio || 1;
        box.appendChild(c);
        dialsBox.appendChild(box);
        const h = 56;
        c.width = dialW * dpr; c.height = h * dpr;
        const dg = c.getContext('2d');
        // a hand-drawn ruler: every tick wobbles a little, long ticks fall irregularly
        let seed = 7 + k * 101;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const ticks = [];
        for (let i = -60; i <= 60; i++) {
          const long = i === 0 || rnd() < 0.16;
          ticks.push({ i, long, jx: (rnd() - 0.5) * 2, top: (long ? 12 : 18) + (rnd() - 0.5) * 3,
            bot: (long ? 46 : 38) + (rnd() - 0.5) * 3, w: 2.4 + rnd() * 1.2 });
        }
        const d = { box, v: 0, target: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.35), set: false };
        d.draw = () => {
          dg.setTransform(dpr, 0, 0, dpr, 0, 0);
          dg.clearRect(0, 0, dialW, h);
          dg.strokeStyle = '#17196a';
          dg.lineCap = 'round';
          dg.lineWidth = 3;
          dg.beginPath(); dg.moveTo(0, h / 2); dg.lineTo(dialW, h / 2); dg.stroke();
          const shift = d.v * dialW * 0.45, sp = 22;
          for (const t of ticks) {
            const x = dialW / 2 + t.i * sp + shift + t.jx;
            if (x < -5 || x > dialW + 5) continue;
            dg.lineWidth = t.i === 0 ? 4 : t.w;
            dg.beginPath(); dg.moveTo(x, t.top); dg.lineTo(x + t.jx * 0.4, t.bot); dg.stroke();
          }
        };
        d.draw();
        let lastX = null;
        box.addEventListener('pointerdown', (e) => {
          if (d.set || !ready) return;
          lastX = e.clientX; box.setPointerCapture(e.pointerId);
        });
        box.addEventListener('pointermove', (e) => {
          if (lastX === null || d.set) return;
          d.v = Math.max(-1, Math.min(1, d.v + (e.clientX - lastX) / (dialW * 0.45)));
          lastX = e.clientX;
          d.draw();
        });
        // Dials never lock on their own: it's solved only when all three are lined up at once.
        const up = () => { if (lastX !== null) { lastX = null; checkFocus(); } };
        box.addEventListener('pointerup', up);
        box.addEventListener('pointercancel', up);
        return d;
      }

      function checkFocus() {
        if (!dials.every((x) => Math.abs(x.v) < 0.07)) return;
        // all in focus: settle them exactly on the line, then they stay put
        for (const d of dials) {
          d.set = true;
          d.box.classList.add('set');
          const from = d.v, t0 = performance.now();
          (function ease(now) {
            const t = Math.min(1, (now - t0) / 220);
            d.v = from * (1 - t); d.draw();
            if (t < 1 && alive) requestAnimationFrame(ease);
          })(t0);
        }
        hint.textContent = '';
        setTimeout(solved, 450);
      }

      // ---------- the picture ----------
      // Each dial has its own mess over its whole travel: swirl, scattered pixels, ink.
      // The painting only shows through when ALL THREE are close together: their combined
      // focus shrinks the pixel squares bit by bit, so the cats sharpen out of the pixels.
      const smooth = (a, b, x) => { const e = Math.max(0, Math.min(1, (x - a) / (b - a))); return e * e * (3 - 2 * e); };
      // eases out, so a dial that's only a little off still leaves a visible wobble/scatter/tint
      const amt = (v) => { const e = Math.min(1, Math.abs(v) / 0.85); return 1 - (1 - e) * (1 - e); };
      const INK = [[93, 99, 172], [146, 146, 66], [250, 243, 120], [252, 252, 236]];
      const NAVY = [23, 25, 106];
      function render(now) {
        const e1 = amt(dials[0].v), e2 = amt(dials[1].v), e3 = amt(dials[2].v);
        const A1 = e1 * 30;
        const ph = dials[0].v * 4 + now * 0.00035 * e1;
        const cp = Math.cos(ph), sp = Math.sin(ph);
        const S = e2 * CELL * 1.6;                       // how far the pixel squares wander
        // How far the cats have come out of the pixels (0 while the picture melts):
        // mostly from all three dials together, so the last dial does the big refocus,
        // plus a faint hint once the best two are close, so the second-to-last one stirs it too.
        let s = 0;
        if (ready) {
          const c = dials.map((d) => 1 - Math.min(1, Math.abs(d.v))).sort((a, z) => z - a);
          s = Math.max(smooth(0.2, 1, c[0] * c[1] * c[2]), 0.2 * smooth(0.3, 1, c[0] * c[1]));
        }
        const b = Math.pow(CELL, 1 - s);                  // square size: 14 → 1
        const m = 1 - smooth(0, 0.92, s);                 // pixel picture → painting
        const pixel = b > 1.2, t = e3;
        const o = out.data;
        for (let y = 0, i = 0; y < CH; y++) {
          for (let x = 0; x < CW; x++, i++) {
            let sx = x + A1 * (cp * F[0][i] + sp * F[1][i]);
            let sy = y + A1 * (cp * F[2][i] + sp * F[3][i]);
            if (pixel || S > 0.5) {
              // scatter works in clumps even once the squares are gone, so it shows as grain
              const bq = pixel ? b : 3;
              const qx = Math.floor(sx / bq), qy = Math.floor(sy / bq);
              if (pixel) { sx = (qx + 0.5) * b; sy = (qy + 0.5) * b; }
              if (S > 0.5) {
                const h = Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663);
                sx += ((h & 255) / 127.5 - 1) * S;
                sy += (((h >> 8) & 255) / 127.5 - 1) * S;
              }
            }
            sx = sx < 0 ? 0 : sx >= CW ? CW - 1 : sx;
            sy = sy < 0 ? 0 : sy >= CH ? CH - 1 : sy;
            const j = ((sy | 0) * CW + (sx | 0)) * 4;
            let r = real[j] + (pix[j] - real[j]) * m;
            let gg = real[j + 1] + (pix[j + 1] - real[j + 1]) * m;
            let bb = real[j + 2] + (pix[j + 2] - real[j + 2]) * m;
            if (t > 0.01) {
              // Florence-style ink: four flat washes, with hatching in the darks
              const L = (0.3 * r + 0.59 * gg + 0.11 * bb) / 255 + (F[1][i] * 0.05);
              let ink = L > 0.86 ? INK[3] : L > 0.6 ? INK[2] : L > 0.33 ? INK[1] : INK[0];
              if (L < 0.33 && ((x + (y >> 1) + ((F[0][i] * 3) | 0)) % 6 === 0)) ink = NAVY;
              r += (ink[0] - r) * t; gg += (ink[1] - gg) * t; bb += (ink[2] - bb) * t;
            }
            const k = i * 4;
            o[k] = r; o[k + 1] = gg; o[k + 2] = bb; o[k + 3] = 255;
          }
        }
        g.putImageData(out, 0, 0);
      }

      // The finished pixel picture first, then it melts as the dials spin away from the line.
      render(0);
      const t0 = performance.now();
      (function loop(now) {
        if (!alive) return;
        const t = Math.min(1, (now - t0) / 2200);
        if (!ready) {
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          for (const d of dials) { d.v = d.target * e; d.draw(); }
          if (t === 1) { ready = true; hint.textContent = 'Turn the dials to bring the picture back into focus.'; }
        }
        render(now);
        if (!dials.every((d) => d.set && d.v === 0)) raf = requestAnimationFrame(loop);
        else render(now);
      })(t0);

      // ---------- in focus: the real cats, a blink, confetti ----------
      function solved() {
        if (!alive) return;
        cats.classList.add('on');
        setTimeout(() => blink('parky'), 1100);
        setTimeout(() => blink('habbi'), 1450);
        setTimeout(() => { blink('parky'); blink('habbi'); }, 2100);
        setTimeout(() => { hint.textContent = 'Merry Christmas from Parky & Habbi!'; A.celebrate(5000); }, 2400);
        const idle = () => {
          blinkTimer = setTimeout(() => {
            if (!alive) return;
            const who = Math.random();
            if (who < 0.4 || who > 0.85) blink('parky');
            if (who >= 0.4) setTimeout(() => blink('habbi'), who > 0.85 ? 120 : 0);
            idle();
          }, 2200 + Math.random() * 3000);
        };
        setTimeout(idle, 3000);
      }
      function blink(who) {
        cats.classList.add(who + '-shut');
        setTimeout(() => cats.classList.remove(who + '-shut'), 170);
      }
    }

    // Click or drag to paint.
    let down = false;
    grid.addEventListener('pointerdown', (e) => {
      down = true;
      grid.setPointerCapture(e.pointerId);
      paint(document.elementFromPoint(e.clientX, e.clientY));
    });
    grid.addEventListener('pointermove', (e) => {
      if (down) paint(document.elementFromPoint(e.clientX, e.clientY));
    });
    const up = () => { down = false; };
    grid.addEventListener('pointerup', up);
    grid.addEventListener('pointercancel', up);

    // Number keys pick colours too.
    const onKey = (e) => { if (pal[e.key]) select(e.key); };
    document.addEventListener('keydown', onKey);

    if (finished) grid.style.gap = '0';
    refresh();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(blinkTimer);
      document.removeEventListener('keydown', onKey);
    };
  },
});
