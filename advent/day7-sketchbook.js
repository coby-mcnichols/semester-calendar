/* Door 7's reward: the book Santa hands over when the escape room is passed.
   Drawing our moments: her sketchbook spread starts blank; the camera zooms in on
   one moment at a time and the player scribbles with the pencil to bring the sketch out,
   then the handwritten note writes itself in. After the last one, zoom out to the whole spread.
   Art: assets/advent/door7-book/sketchbook.webp is hers; blank.webp is made from it by
   tools/make_door7_book_art.py. Pencil: Twemoji (CC-BY 4.0, twitter/twemoji).
   Door 7 calls Sketchbook.mount(root, A) and gets back a cleanup function. */
window.Sketchbook = {
  mount(root, A) {
    const W = 1567, H = 1004;
    const DIR = 'assets/advent/door7-book/';

    // Regions on the spread, in image pixels. Earlier entries win where they overlap.
    const REGIONS = [
      ['n0', [[185,95],[415,95],[415,150],[400,150],[398,190],[418,195],[418,232],[380,250],[362,300],[280,300],[185,210]]],
      ['n1', [[225,455],[437,455],[441,580],[425,622],[240,625],[225,470]]],
      ['n2', [[550,690],[775,680],[775,850],[630,850],[560,770]]],
      ['n3', [[1172,130],[1410,130],[1410,340],[1195,340],[1185,262],[1152,232],[1138,190],[1160,176]]],
      ['n4', [[1052,555],[1252,555],[1252,606],[1150,622],[1058,634]]],
      ['d0', [[360,80],[786,80],[786,336],[665,336],[655,318],[580,316],[570,336],[360,336]]],
      ['d1', [[380,312],[730,312],[730,690],[380,690]]],
      ['d2', [[160,620],[350,620],[360,684],[600,684],[600,955],[160,955]]],
      ['d3', [[770,75],[1180,75],[1180,416],[770,416]]],
      ['d4', [[760,404],[1070,404],[1070,618],[1360,618],[1360,600],[1420,600],[1420,965],[760,965]]],
    ];
    // One moment at a time, in reading order: left page, then right.
    const MOMENTS = [
      { draw: 'd0', note: 'n0' },
      { draw: 'd1', note: 'n1' },
      { draw: 'd2', note: 'n2' },
      { draw: 'd3', note: 'n3' },
      { draw: 'd4', note: 'n4' },
    ];
    const DONE_AT = 0.6;   // share of the sketch's ink that must be shaded in

    let alive = true, raf = 0, dirty = true;
    const timers = [];
    const later = (ms) => new Promise((r) => timers.push(setTimeout(r, ms)));

    /* ---------- page ---------- */
    const wrap = A.el('div', 'sk17');
    const top = A.el('div', 'sk17-top', 'Our sketchbook');
    const view = A.el('div', 'sk17-view');
    const stage = A.el('div', 'sk17-stage');
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    canvas.className = 'sk17-canvas';
    stage.appendChild(canvas);
    const pencil = document.createElement('img');
    pencil.className = 'sk17-pencil hidden';
    pencil.src = DIR + 'pencil.svg';
    pencil.alt = '';
    view.append(stage, pencil);
    const hint = A.el('div', 'sk17-hint', '');
    const start = A.el('button', 'btn', 'Let’s draw ✏️');
    start.type = 'button';
    wrap.append(top, view, hint, start);
    root.appendChild(wrap);

    const ctx = canvas.getContext('2d');
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const reveal = mk(), work = mk(), tmp = mk();
    const rctx = reveal.getContext('2d'), wctx = work.getContext('2d', { willReadFrequently: true }), tctx = tmp.getContext('2d');

    const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = DIR + src; });
    let sketch, blank;
    const masks = {}, boxes = {}, inkPts = {};

    function buildMasks() {
      // label every pixel with the first region that holds it (scanline fill, no antialiasing)
      const L = new Uint8Array(W * H);
      for (let i = REGIONS.length - 1; i >= 0; i--) {
        const poly = REGIONS[i][1];
        for (let y = 0; y < H; y++) {
          const yc = y + 0.5, xs = [];
          for (let a = 0; a < poly.length; a++) {
            const [ax, ay] = poly[a], [bx, by] = poly[(a + 1) % poly.length];
            if ((ay <= yc) !== (by <= yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
          }
          xs.sort((p, q) => p - q);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const from = Math.max(0, Math.round(xs[k])), to = Math.min(W, Math.round(xs[k + 1]));
            L.fill(i + 1, y * W + from, y * W + to);
          }
        }
      }
      const sk = mk(), skc = sk.getContext('2d'); skc.drawImage(sketch, 0, 0);
      const bl = mk(), blc = bl.getContext('2d'); blc.drawImage(blank, 0, 0);
      const S = skc.getImageData(0, 0, W, H).data, B = blc.getImageData(0, 0, W, H).data;
      REGIONS.forEach(([name], i) => {
        const m = mk(), mc = m.getContext('2d');
        const img = mc.createImageData(W, H), d = img.data;
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        const pts = [];
        for (let p = 0, k = 0; p < W * H; p++, k += 4) {
          if (L[p] !== i + 1) continue;
          d[k + 3] = 255;
          const x = p % W, y = (p / W) | 0;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          const ink = (B[k] + B[k + 1] + B[k + 2]) - (S[k] + S[k + 1] + S[k + 2]);
          if (ink > 90 && (x + y) % 3 === 0) pts.push(x, y);
        }
        mc.putImageData(img, 0, 0);
        // feather the edge so a region's border never shows as a line on the paper
        const f = mk(), fc = f.getContext('2d');
        fc.filter = 'blur(4px)';
        fc.drawImage(m, 0, 0);
        masks[name] = f;
        boxes[name] = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
        inkPts[name] = pts;
      });
    }

    // speckled graphite: each pass over the paper only fills some of the grain
    let grain;
    function buildGrain() {
      const g = document.createElement('canvas'); g.width = g.height = 96;
      const gc = g.getContext('2d'), img = gc.createImageData(96, 96);
      for (let k = 0; k < img.data.length; k += 4) img.data[k + 3] = 40 + Math.random() * 130;
      gc.putImageData(img, 0, 0);
      grain = wctx.createPattern(g, 'repeat');
    }

    /* ---------- drawing ---------- */
    function render() {
      if (dirty && sketch) {
        dirty = false;
        tctx.globalCompositeOperation = 'source-over';
        tctx.clearRect(0, 0, W, H);
        tctx.drawImage(reveal, 0, 0);
        tctx.drawImage(work, 0, 0);
        tctx.globalCompositeOperation = 'source-in';
        tctx.drawImage(sketch, 0, 0);
        ctx.drawImage(blank, 0, 0);
        ctx.drawImage(tmp, 0, 0);
      }
      if (alive) raf = requestAnimationFrame(render);
    }

    // zoom so `box` fills the view; null zooms back out to the spread
    function focus(box) {
      if (!box) { stage.style.transform = 'translate(0,0) scale(1)'; return; }
      const pad = 1.12;
      const s = Math.min(3.2, W / (box.w * pad), H / (box.h * pad));
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      let tx = 0.5 - s * cx / W, ty = 0.5 - s * cy / H;
      tx = Math.min(0, Math.max(1 - s, tx));
      ty = Math.min(0, Math.max(1 - s, ty));
      stage.style.transform = 'translate(' + tx * 100 + '%,' + ty * 100 + '%) scale(' + s + ')';
    }
    const union = (a, b) => {
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
    };

    let state = 'idle', mi = 0, brush = 30, last = null, checkAt = 0;

    function toImage(e) {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
    }
    function placePencil(clientX, clientY) {
      const r = view.getBoundingClientRect();
      pencil.style.left = (clientX - r.left) + 'px';
      pencil.style.top = (clientY - r.top) + 'px';
    }
    function scribble(a, b) {
      wctx.save();
      wctx.globalCompositeOperation = 'source-over';
      wctx.strokeStyle = grain;
      wctx.lineWidth = brush;
      wctx.lineCap = wctx.lineJoin = 'round';
      wctx.beginPath();
      wctx.moveTo(a[0], a[1]);
      wctx.lineTo(b[0] + 0.01, b[1]);
      wctx.stroke();
      // keep the pencil inside this moment's drawing
      wctx.globalCompositeOperation = 'destination-in';
      const bx = boxes[MOMENTS[mi].draw];
      wctx.drawImage(masks[MOMENTS[mi].draw], bx.x, bx.y, bx.w, bx.h, bx.x, bx.y, bx.w, bx.h);
      wctx.restore();
      dirty = true;
      const now = performance.now();
      if (now > checkAt) { checkAt = now + 250; if (coverage() >= DONE_AT) finishDrawing(); }
    }
    function coverage() {
      const name = MOMENTS[mi].draw, bx = boxes[name], pts = inkPts[name];
      if (!pts.length) return 1;
      const d = wctx.getImageData(bx.x, bx.y, bx.w, bx.h).data;
      let sum = 0;
      for (let k = 0; k < pts.length; k += 2) {
        sum += d[((pts[k + 1] - bx.y) * bx.w + (pts[k] - bx.x)) * 4 + 3];
      }
      return sum / (pts.length / 2) / 255;
    }

    view.addEventListener('pointerenter', (e) => { if (state === 'draw') pencil.classList.remove('hidden'); placePencil(e.clientX, e.clientY); });
    view.addEventListener('pointerleave', () => { if (state === 'draw') pencil.classList.add('hidden'); });
    view.addEventListener('pointerdown', (e) => {
      if (state !== 'draw') return;
      e.preventDefault();
      try { view.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ }
      pencil.classList.remove('hidden');
      placePencil(e.clientX, e.clientY);
      last = toImage(e);
      scribble(last, last);
    });
    view.addEventListener('pointermove', (e) => {
      if (state === 'draw') { pencil.classList.remove('hidden'); placePencil(e.clientX, e.clientY); }
      if (state !== 'draw' || !last) return;
      const p = toImage(e);
      scribble(last, p);
      last = p;
    });
    const lift = () => {
      last = null;
      if (state === 'draw' && coverage() >= DONE_AT) finishDrawing();
    };
    view.addEventListener('pointerup', lift);
    view.addEventListener('pointercancel', lift);

    /* ---------- the moments ---------- */
    async function begin() {
      start.classList.add('hidden');
      top.textContent = 'Drawing our moments';
      for (mi = 0; mi < MOMENTS.length; mi++) {
        const m = MOMENTS[mi];
        const bd = boxes[m.draw];
        focus(union(bd, boxes[m.note]));
        hint.textContent = '';
        await later(1200);
        if (!alive) return;
        brush = Math.max(26, Math.hypot(bd.w, bd.h) * 0.06);
        hint.textContent = mi === 0 ? 'Scribble over the page to draw it in ✏️' : 'Moment ' + (mi + 1) + ' of ' + MOMENTS.length;
        state = 'draw';
        await new Promise((r) => { finishDrawing.resolve = r; });
        if (!alive) return;
        await later(1600);
        if (!alive) return;
        if (mi < MOMENTS.length - 1) { focus(null); await later(1300); }
      }
      // the whole spread, drawn (filling any hairline left between regions)
      rctx.fillRect(0, 0, W, H);
      dirty = true;
      focus(null);
      hint.textContent = '';
      await later(1300);
      if (!alive) return;
      top.textContent = 'All our moments, drawn together';
      const back = A.el('button', 'btn', 'Back to the calendar');
      back.type = 'button';
      back.addEventListener('click', () => A.close());
      wrap.appendChild(back);
      A.celebrate(3800);
    }

    async function finishDrawing() {
      if (state !== 'draw') return;
      state = 'busy';
      last = null;
      pencil.classList.add('hidden');
      hint.textContent = '';
      const m = MOMENTS[mi];
      // shade the rest of the sketch in
      for (let i = 0; i < 14 && alive; i++) {
        wctx.save();
        wctx.globalAlpha = 0.18;
        wctx.drawImage(masks[m.draw], 0, 0);
        wctx.restore();
        dirty = true;
        await later(50);
      }
      rctx.drawImage(masks[m.draw], 0, 0);
      wctx.clearRect(0, 0, W, H);
      dirty = true;
      await writeNote(m.note);
      finishDrawing.resolve && finishDrawing.resolve();
    }

    // the note writes itself in, left to right, the pencil riding along the front
    async function writeNote(name) {
      const bx = boxes[name], ms = 900 + bx.w * 6;
      const t0 = performance.now();
      pencil.classList.remove('hidden');
      pencil.classList.add('writing');
      while (alive) {
        const t = Math.min(1, (performance.now() - t0) / ms);
        const x = bx.x + bx.w * t;
        wctx.clearRect(0, 0, W, H);
        wctx.save();
        wctx.beginPath();
        wctx.rect(bx.x, bx.y, x - bx.x, bx.h);
        wctx.clip();
        wctx.drawImage(masks[name], 0, 0);
        wctx.restore();
        dirty = true;
        const r = canvas.getBoundingClientRect();
        const wob = Math.sin(t * 40) * 0.25 + 0.5;
        placePencil(r.left + x / W * r.width, r.top + (bx.y + bx.h * wob) / H * r.height);
        if (t >= 1) break;
        await new Promise((res) => requestAnimationFrame(res));
      }
      pencil.classList.add('hidden');
      pencil.classList.remove('writing');
      rctx.drawImage(masks[name], 0, 0);
      wctx.clearRect(0, 0, W, H);
      dirty = true;
    }

    Promise.all([load('sketchbook.webp'), load('blank.webp')]).then(([s, b]) => {
      if (!alive) return;
      sketch = s; blank = b;
      buildMasks();
      buildGrain();
      dirty = true;
      start.addEventListener('click', begin);
    });
    raf = requestAnimationFrame(render);

    // test hook: finish the moment being drawn
    window.sketchbook = { finish: () => finishDrawing(), get state() { return state; }, get moment() { return mi; }, coverage: () => coverage(), boxes };
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      delete window.sketchbook;
    };
  },
};
