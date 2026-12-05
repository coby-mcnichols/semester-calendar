/* Day 6: colour-by-pixel. Every box shows its colour number; pick a colour, then
   click or drag over boxes. A box only takes the colour its number asks for.
   When colours 2-9 are all finished, the white (1) boxes fill themselves in. */
Advent.day(6, {
  title: 'Day 6 · Colour by Pixel',
  wide: true,
  mount(root, A) {
    const art = window.PIXEL_ART;
    const pal = Object.fromEntries(art.palette.map((p) => [p.key, p]));
    const KEY = 'advent-pixel-v1';
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    const done = new Set(saved);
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

    let saveTimer = 0;
    function save() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => localStorage.setItem(KEY, JSON.stringify([...done])), 300);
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
      save();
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
      save();
      return true;
    }

    function checkFinished() {
      if (finished || done.size !== total) return;
      finished = true;
      localStorage.setItem(KEY, JSON.stringify([...done]));
      setTimeout(() => {
        grid.style.gap = '0';
        A.celebrate(4200).then(A.close);
      }, 1300);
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
    // Picks up a saved game where only the white was left.
    if (!finished && fillWhite()) checkFinished();
    return () => { document.removeEventListener('keydown', onKey); localStorage.setItem(KEY, JSON.stringify([...done])); };
  },
});
