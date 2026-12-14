/* Day 11: making Christmas cards.
   Each card is white card stock with a silhouette cut out of it (a cat in a Santa hat,
   the two of us under the mistletoe, a Christmas tree). Tap a paper to slip a piece of it
   in behind the card; it only shows through the cut-out, like a collage glued from
   below. Drag pieces to move them; hold one by a corner and it dangles and swings. Later pieces
   stack on top.
   Three cards, then they're laid out together.
   No door of its own any more: it opens door 16, before the drinks
   (day16-tea.js mounts it), so it registers as window.CardMaking. */
window.CardMaking = {
  // opts.onDone: called from the last screen's button instead of going back to the calendar
  mount(root, A, opts) {
    opts = opts || {};
    const ART = 'assets/advent/door11/';
    const S = 600;                                   // card size, in drawing units
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    const load = (n) => { const i = new Image(); i.src = ART + n + '.png'; i.onload = () => render(); return i; };
    const PAPERS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => load('paper' + i));
    const TICKETS = [1, 2, 3, 4, 5, 6, 7].map((i) => load('ticket' + i));
    // How big each piece is, as its width (tickets) or long side (papers) on the card.
    // Tickets roughly follow real life, with the card about 27 cm across: a boarding pass is
    // about two palms (~20 cm), a rail ticket is card-sized, a phone a bit smaller, and the
    // Vienna and Krakow bus tickets are small.
    const BASE = 0.48;
    const SIZE = new Map([
      [TICKETS[1], 0.75],           // Aer Lingus boarding pass, the biggest
      [TICKETS[0], 0.34],           // Irish Rail
      [TICKETS[2], 0.27],           // American (on a phone)
      [TICKETS[3], 0.22],           // Vienna
      [TICKETS[4], 0.22],           // Krakow
      [TICKETS[5], 0.56],           // Bayern v Arsenal match ticket (~15 cm)
      [TICKETS[6], 0.33],           // Polaroid (~9 cm)
      [PAPERS[1], 0.5 * 2 / 3],     // red
      [PAPERS[2], 0.5 * 2 / 3],     // beige
      [PAPERS[5], 0.5 * 2 / 3],     // mixed greens
      [PAPERS[6], 0.5],             // gold stripes
      [PAPERS[7], 0.5],             // dark grey felt
      [PAPERS[8], 0.5],             // plum
    ]);
    const CUT = { couple: load('cut-couple'), tree: load('cut-tree') };

    const CARDS = [
      { name: 'cat', mask: drawCat, papers: PAPERS.map((img) => ({ kind: 'strip', img })) },
      { name: 'couple', mask: 'couple', papers: TICKETS.map((img) => ({ kind: 'ticket', img })) },
      { name: 'tree', mask: 'tree', papers: [...PAPERS.map((img) => ({ kind: 'strip', img })), ...TICKETS.map((img) => ({ kind: 'ticket', img }))] },
    ];
    const RINGS = ['#16b35a', '#16e0f0', '#9aa415', '#f6a2dd', '#f0a020', '#7a5cff', '#e0484f', '#2c9be0', '#c8b400', '#ff7aa8', '#3fbf8f'];

    /* ---------- page ---------- */
    const wrap = A.el('div', 'cards11');
    const count = A.el('div', 'c11-count');
    const cv = document.createElement('canvas');
    cv.width = cv.height = S * DPR;
    cv.className = 'c11-card';
    const g = cv.getContext('2d');
    const hint = A.el('div', 'c11-hint', 'Tap a paper to slip it under the card. Drag to move it, or hold a corner to let it swing.');
    const swatches = A.el('div', 'c11-swatches');
    const tools = A.el('div', 'c11-tools');
    const undo = A.el('button', 'c11-round c11-undo', '↶');
    undo.type = 'button'; undo.setAttribute('aria-label', 'Take the last piece off');
    const next = A.el('button', 'c11-round c11-next', '→');
    next.type = 'button'; next.setAttribute('aria-label', 'Next card');
    tools.append(undo, next);
    wrap.append(count, cv, hint, swatches, tools);
    root.appendChild(wrap);

    /* ---------- state ---------- */
    let ci = 0;                 // which card
    let pieces = [];            // what's been slipped under this card, bottom first
    let drag = null;            // { piece, dx, dy }
    const done = [];            // finished cards, as pictures
    const maskCv = document.createElement('canvas');
    maskCv.width = maskCv.height = S;
    const mg = maskCv.getContext('2d');
    const layer = document.createElement('canvas');   // the papers, before cutting
    layer.width = layer.height = S;
    const lg = layer.getContext('2d');
    const stock = document.createElement('canvas');   // the card with its hole
    stock.width = stock.height = S;
    const sg = stock.getContext('2d');

    /* ---------- the cat (drawn here, in the style of the reference) ---------- */
    function drawCat(x) {
      x.save();
      x.translate(S * 0.03, S * 0.02); x.scale(0.72, 0.72);   // drawn on an 800 grid
      x.fillStyle = '#000'; x.strokeStyle = '#000'; x.lineCap = 'round'; x.lineJoin = 'round';
      // head and ear
      x.beginPath(); x.ellipse(325, 355, 140, 118, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.moveTo(192, 340); x.lineTo(188, 214); x.quadraticCurveTo(196, 204, 210, 210); x.lineTo(290, 262); x.closePath(); x.fill();
      // body, sitting
      x.beginPath();
      x.moveTo(252, 694);
      x.bezierCurveTo(226, 620, 230, 520, 262, 446);
      x.lineTo(430, 430);
      x.bezierCurveTo(505, 470, 540, 560, 544, 640);
      x.bezierCurveTo(546, 676, 530, 694, 505, 694);
      x.closePath(); x.fill();
      // tail curling up the right side
      x.lineWidth = 46;
      x.beginPath(); x.moveTo(500, 668); x.bezierCurveTo(610, 660, 650, 520, 596, 462); x.stroke();
      // whiskers
      x.lineWidth = 6;
      for (const [a, b, c, d] of [[226, 360, 148, 354], [222, 374, 146, 396], [228, 386, 172, 432], [432, 380, 480, 378], [432, 392, 472, 418], [420, 402, 442, 440]]) {
        x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke();
      }
      // Santa hat: the cone, then a white band and pompom with a dark outline
      x.beginPath();
      x.moveTo(236, 196);
      x.bezierCurveTo(300, 118, 400, 92, 462, 104);
      x.bezierCurveTo(528, 116, 548, 190, 552, 270);
      x.lineTo(500, 330);
      x.closePath(); x.fill();
      x.lineWidth = 78;
      x.beginPath(); x.moveTo(250, 198); x.quadraticCurveTo(390, 214, 490, 334); x.stroke();
      x.beginPath(); x.arc(556, 282, 32, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.lineWidth = 60;
      x.beginPath(); x.moveTo(250, 198); x.quadraticCurveTo(390, 214, 490, 334); x.stroke();
      x.beginPath(); x.arc(556, 282, 23, 0, Math.PI * 2); x.fill();
      // sleepy eyes and nose
      x.lineWidth = 9;
      x.beginPath(); x.moveTo(238, 366); x.lineTo(262, 368); x.stroke();
      x.beginPath(); x.moveTo(330, 368); x.lineTo(356, 368); x.stroke();
      x.beginPath(); x.arc(296, 380, 5, 0, Math.PI * 2); x.fill();
      x.restore();
    }

    function buildMask() {
      const card = CARDS[ci];
      mg.clearRect(0, 0, S, S);
      if (typeof card.mask === 'function') card.mask(mg);
      else {
        const im = CUT[card.mask];
        if (im.complete && im.naturalWidth) {
          const k = Math.min(S * 0.84 / im.naturalWidth, S * 0.86 / im.naturalHeight);
          const w = im.naturalWidth * k, h = im.naturalHeight * k;
          mg.drawImage(im, (S - w) / 2, (S - h) / 2, w, h);
        }
      }
      // the card stock: warm white with a faint grain, and the silhouette cut out of it
      sg.globalCompositeOperation = 'source-over';
      sg.fillStyle = '#fdfbf5'; sg.fillRect(0, 0, S, S);
      for (let i = 0; i < 1800; i++) {
        sg.fillStyle = Math.random() < 0.5 ? 'rgba(120,100,70,.05)' : 'rgba(255,255,255,.6)';
        sg.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5);
      }
      sg.globalCompositeOperation = 'destination-out';
      sg.drawImage(maskCv, 0, 0);
      sg.globalCompositeOperation = 'source-over';
    }

    /* ---------- pieces of paper ---------- */
    function addPiece(src) {
      const ang = (Math.random() - 0.5) * 1.4;
      const x = S / 2 + (Math.random() - 0.5) * S * 0.4, y = S / 2 + (Math.random() - 0.5) * S * 0.45;
      const im = src.img;
      const ratio = im.naturalHeight / im.naturalWidth;
      // papers: a clean rectangle in the paper's own shape, sized by its long side
      // tickets: sized by their width
      const long = S * (SIZE.get(im) || (src.kind === 'strip' ? 0.5 : BASE));
      const w = src.kind === 'strip' && ratio > 1 ? long / ratio : long;
      pieces.push({ kind: src.kind, img: im, x, y, ang: ang * 0.6, w, h: w * ratio });
      render();
    }
    function drawPieceTo(x, p) {
      x.save();
      x.translate(p.x, p.y); x.rotate(p.ang);
      x.shadowColor = 'rgba(40,20,10,.35)'; x.shadowBlur = 5; x.shadowOffsetX = 1.5; x.shadowOffsetY = 2.5;
      if (p.img.complete && p.img.naturalWidth) x.drawImage(p.img, -p.w / 2, -p.h / 2, p.w, p.h);
      x.restore();
    }
    function hit(px, py) {
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i], c = Math.cos(-p.ang), s = Math.sin(-p.ang);
        const lx = c * (px - p.x) - s * (py - p.y), ly = s * (px - p.x) + c * (py - p.y);
        if (Math.abs(lx) <= p.w / 2 && Math.abs(ly) <= p.h / 2) return p;
      }
      return null;
    }

    /* ---------- drawing the card ---------- */
    function compose(x, ghost) {
      // the papers, stacked, then trimmed to the cut-out
      lg.globalCompositeOperation = 'source-over';
      lg.clearRect(0, 0, S, S);
      lg.fillStyle = '#2f2838'; lg.fillRect(0, 0, S, S);          // the empty hole looks dark
      for (const p of pieces) drawPieceTo(lg, p);
      lg.globalCompositeOperation = 'destination-in';
      lg.drawImage(maskCv, 0, 0);
      lg.globalCompositeOperation = 'source-over';
      x.clearRect(0, 0, S, S);
      x.drawImage(layer, 0, 0);
      // the card on top, throwing a little shadow into the hole so it looks cut
      x.save();
      x.shadowColor = 'rgba(30,15,5,.45)'; x.shadowBlur = 6; x.shadowOffsetX = 2; x.shadowOffsetY = 3;
      x.drawImage(stock, 0, 0);
      x.restore();
      // while dragging, a see-through ghost so you can see the whole piece
      if (ghost) { x.globalAlpha = 0.28; drawPieceTo(x, ghost); x.globalAlpha = 1; }
    }
    function render() {
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      compose(g, drag && drag.piece);
    }

    /* ---------- input ---------- */
    function pos(e) {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * S, y: (e.clientY - r.top) / r.height * S };
    }
    // Grab a corner and the piece hangs from your finger: a pendulum around the grab point,
    // swung by gravity and by how the hand moves. Grab elsewhere and it just slides.
    // soft: weak gravity and heavy damping, so it drifts slowly instead of swinging about
    const GRAV = 900, DAMP = 9, HAND = 0.15;
    let raf = 0;
    function onCorner(piece, lx, ly) {
      return Math.abs(lx) > piece.w * 0.3 && Math.abs(ly) > piece.h * 0.3;
    }
    cv.addEventListener('pointerdown', (e) => {
      const p = pos(e), piece = hit(p.x, p.y);
      if (!piece) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
      const c = Math.cos(-piece.ang), s = Math.sin(-piece.ang);
      const lx = c * (p.x - piece.x) - s * (p.y - piece.y), ly = s * (p.x - piece.x) + c * (p.y - piece.y);
      drag = { piece, dx: p.x - piece.x, dy: p.y - piece.y, id: e.pointerId, tx: p.x, ty: p.y };
      if (onCorner(piece, lx, ly)) {
        // the centre hangs off the grab point at distance r, at angle phi from straight down
        const vx = piece.x - p.x, vy = piece.y - p.y;
        Object.assign(drag, {
          dangle: true, r: Math.hypot(vx, vy), phi: Math.atan2(vx, vy), w: 0,
          phi0: Math.atan2(-lx, -ly), px: p.x, py: p.y, pvx: 0, pvy: 0, last: performance.now(),
        });
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(swing);
      }
      cv.classList.add('dragging');
      render();
    });
    function swing(now) {
      const d = drag;
      if (!d || !d.dangle) return;
      const dt = Math.min(0.033, (now - d.last) / 1000);
      d.last = now;
      if (dt > 0) {
        // the hand's velocity and acceleration, smoothed a little
        const nvx = (d.tx - d.px) / dt, nvy = (d.ty - d.py) / dt;
        const ax = Math.max(-40000, Math.min(40000, (nvx - d.pvx) / dt));
        const ay = Math.max(-40000, Math.min(40000, (nvy - d.pvy) / dt));
        d.pvx += (nvx - d.pvx) * 0.5; d.pvy += (nvy - d.pvy) * 0.5;
        d.px = d.tx; d.py = d.ty;
        const steps = 4, h = dt / steps;
        for (let i = 0; i < steps; i++) {
          const gx = -ax * HAND, gy = GRAV - ay * HAND;     // gravity as felt by the swinging paper
          const acc = (gx * Math.cos(d.phi) - gy * Math.sin(d.phi)) / Math.max(30, d.r) - DAMP * d.w;
          d.w += acc * h; d.phi += d.w * h;
        }
      }
      const piece = d.piece;
      piece.ang = d.phi - d.phi0;
      piece.x = d.px + d.r * Math.sin(d.phi); piece.y = d.py + d.r * Math.cos(d.phi);
      render();
      raf = requestAnimationFrame(swing);
    }
    cv.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const p = pos(e);
      drag.tx = p.x; drag.ty = p.y;
      if (drag.dangle) return;                 // the swing loop moves it
      drag.piece.x = p.x - drag.dx; drag.piece.y = p.y - drag.dy;
      render();
    });
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      cancelAnimationFrame(raf);
      drag = null; cv.classList.remove('dragging'); render();
    };
    cv.addEventListener('pointerup', drop);
    cv.addEventListener('pointercancel', drop);
    cv.addEventListener('wheel', (e) => {
      const p = pos(e), piece = (drag && drag.piece) || hit(p.x, p.y);
      if (!piece) return;
      e.preventDefault();
      piece.ang += Math.sign(e.deltaY) * 0.08;
      render();
    }, { passive: false });
    undo.addEventListener('click', () => { pieces.pop(); render(); });
    next.addEventListener('click', () => {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      compose(c.getContext('2d'));
      done.push(c.toDataURL('image/png'));
      if (ci < CARDS.length - 1) { ci++; startCard(); } else finale();
    });

    function startCard() {
      pieces = []; drag = null;
      count.textContent = 'Card ' + (ci + 1) + ' of ' + CARDS.length;
      swatches.innerHTML = '';
      CARDS[ci].papers.forEach((src, i) => {
        const b = A.el('button', 'c11-swatch' + (src.kind === 'ticket' ? ' ticket' : ''));
        b.type = 'button';
        b.style.backgroundImage = 'url(' + src.img.src + ')';
        b.style.borderColor = RINGS[i % RINGS.length];
        b.setAttribute('aria-label', src.kind === 'ticket' ? 'Ticket' : 'Paper');
        b.addEventListener('click', () => addPiece(src));
        swatches.appendChild(b);
      });
      next.textContent = ci < CARDS.length - 1 ? '→' : '✓';
      next.setAttribute('aria-label', ci < CARDS.length - 1 ? 'Next card' : 'Finish');
      buildMask();
      render();
    }

    function finale() {
      wrap.innerHTML = '';
      wrap.classList.add('finale');
      const row = A.el('div', 'c11-row');
      done.forEach((src, i) => {
        const im = document.createElement('img');
        im.src = src; im.alt = 'Card ' + (i + 1);
        im.style.setProperty('--tilt', ((i - 1) * 4) + 'deg');
        row.appendChild(im);
      });

      // A pop-up over the finished cards: pick one, say who it's for and what to say.
      // Sending hands the card to his own email.
      const pop = A.el('div', 'c11-pop');
      const box = pop.appendChild(A.el('div', 'c11-popbox'));
      box.appendChild(A.el('div', 'c11-count', 'Send one of your cards to someone?'));
      const pick = box.appendChild(A.el('div', 'c11-pick'));
      let chosen = 0;
      const imgs = done.map((src, i) => {
        const im = document.createElement('img');
        im.src = src; im.alt = 'Card ' + (i + 1);
        im.tabIndex = 0;
        im.addEventListener('click', () => choose(i));
        im.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(i); } });
        pick.appendChild(im);
        return im;
      });
      const form = box.appendChild(A.el('div', 'c11-send'));
      const to = document.createElement('input');
      to.type = 'email'; to.placeholder = 'Their email address'; to.className = 'c11-to';
      to.setAttribute('aria-label', 'Their email address');
      const msg = document.createElement('textarea');
      msg.rows = 4; msg.placeholder = 'Write a message…'; msg.className = 'c11-msg';
      msg.setAttribute('aria-label', 'Message');
      const send = A.el('button', 'btn', 'Send it ✉');
      send.type = 'button';
      const after = A.el('div', 'c11-after');
      form.append(to, msg, send, after);
      // typing in the boxes shouldn't steer anything behind the card maker
      [to, msg].forEach((el) => el.addEventListener('keydown', (e) => e.stopPropagation()));

      function choose(i) {
        chosen = i;
        imgs.forEach((im, k) => im.classList.toggle('chosen', k === i));
        after.innerHTML = '';
      }
      choose(0);
      const notNow = A.el('button', 'c11-notnow', 'Not now');
      notNow.type = 'button';
      notNow.addEventListener('click', () => pop.classList.add('hidden'));
      box.appendChild(notNow);
      const again = A.el('button', 'btn c11-again', 'Send a card ✉');
      again.type = 'button';
      again.addEventListener('click', () => pop.classList.remove('hidden'));

      const SUBJECT = 'A Christmas card for you';
      async function cardFile() {
        const blob = await (await fetch(done[chosen])).blob();
        return new File([blob], 'christmas-card.png', { type: 'image/png' });
      }
      send.addEventListener('click', async () => {
        if (chosen < 0) return;
        const file = await cardFile();
        const text = msg.value.trim();
        // Phones (and some computers) have a share menu that takes the picture and the words.
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: SUBJECT, text }); return; } catch (e) {
            if (e && e.name === 'AbortError') return;      // he closed the menu: nothing to do
          }
        }
        // Otherwise (Opera on Windows): copy the card, save a copy, and open an email ready to paste into.
        let copied = false;
        try {
          if (navigator.clipboard && window.ClipboardItem) {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
            copied = true;
          }
        } catch (e) { /* not allowed here: the saved copy still works */ }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file); a.download = 'christmas-card.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);

        const addr = to.value.trim(), q = encodeURIComponent;
        after.innerHTML = '';
        after.appendChild(A.el('p', '', copied
          ? 'Your card is copied! Open an email below and press Ctrl+V to paste it in. (A copy is also saved in your Downloads.)'
          : 'Your card is saved in your Downloads. Open an email below and attach christmas-card.png.'));
        const links = A.el('div', 'c11-links');
        const gmail = A.el('a', 'btn', 'Open Gmail');
        gmail.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + q(addr) + '&su=' + q(SUBJECT) + '&body=' + q(text);
        gmail.target = '_blank'; gmail.rel = 'noopener';
        const app = A.el('a', 'btn', 'Open my email app');
        app.href = 'mailto:' + addr + '?subject=' + q(SUBJECT) + '&body=' + q(text);
        links.append(gmail, app);
        after.appendChild(links);
      });

      const back = A.el('button', 'btn c11-done', opts.onDone ? 'All done! →' : 'Back to the calendar');
      back.type = 'button';
      back.addEventListener('click', () => (opts.onDone ? opts.onDone() : A.close()));
      wrap.append(row, again, back, pop);
      A.celebrate(3800);
      setTimeout(() => to.focus(), 50);
    }

    // the cut-out pictures may still be loading: rebuild the card when they arrive
    CUT.couple.addEventListener('load', () => { if (CARDS[ci].mask === 'couple') { buildMask(); render(); } });
    CUT.tree.addEventListener('load', () => { if (CARDS[ci].mask === 'tree') { buildMask(); render(); } });
    startCard();
    window.door11 = { add: (i) => addPiece(CARDS[ci].papers[i]), next: () => next.click(), get pieces() { return pieces; } };
    return () => { cancelAnimationFrame(raf); delete window.door11; };
  },
};
