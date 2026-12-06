/* Day 14: on my way to you.
   1. Panic: nothing is packed (her three chair pictures, tap through).
   2. Packing: the suitcase opens; each thing gets got ready with care (fold, roll, pair, flip, wrap, lid on)
      and then dragged into its own spot. Her letter goes on top last and opens to be read.
   3. The keys and power bank are missing: search the room. The plant shifts and shifts back, the books
      vanish and show a box behind; the box lid is a 3x3 of squares that press down and pop back up.
      It opens when exactly 1, 2 and 4 are down (FOUR, ONE, TOO in the letter).
   4. The trip: the windy gate, then waiting in the cold.
   5. He walks up from behind and comes round in front; she's shocked; then the two of them holding hands.
   The stage is 1000 x 625 units; everything is placed in those. */
Advent.day(14, {
  title: 'Day 14 · On My Way to You',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door14/';
    const SW = 1000, SH = 625;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let alive = true;

    const wrap = A.el('div', 'd14');
    const stage = A.el('div', 'd14-stage');
    const say = A.el('p', 'd14-say');
    wrap.append(stage, say);
    root.appendChild(wrap);

    function pic(name, cls, alt) {
      const i = A.el('img', 'd14-pic ' + (cls || ''));
      i.src = ART + name;
      i.alt = alt || '';
      i.draggable = false;
      return i;
    }
    function place(el, x, y, w, h) {
      el.style.left = (x / SW * 100) + '%';
      el.style.top = (y / SH * 100) + '%';
      if (w != null) el.style.width = (w / SW * 100) + '%';
      if (h != null) el.style.height = (h / SH * 100) + '%';
    }
    function toStage(e) {
      const r = stage.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * SW, (e.clientY - r.top) / r.height * SH];
    }
    function clear() { stage.innerHTML = ''; stage.className = 'd14-stage'; stage.onclick = null; }
    function line(t) { say.textContent = t; }
    // the next tap anywhere on the stage
    function tap() {
      return new Promise((r) => {
        stage.classList.add('tappable');
        stage.onclick = () => { stage.onclick = null; stage.classList.remove('tappable'); r(); };
      });
    }
    // stop motion: jump through poses (no gliding), one every `ms`
    async function frames(el, poses, ms) {
      for (const f of poses) {
        if (!alive) return;
        if (typeof f === 'function') f(); else el.style.transform = f;
        await wait(ms);
      }
    }
    function snow(n) {
      const s = A.el('div', 'd14-snow');
      for (let i = 0; i < (n || 40); i++) {
        const f = A.el('i');
        f.style.left = (Math.random() * 100) + '%';
        f.style.animationDelay = (-Math.random() * 9) + 's';
        f.style.animationDuration = (6 + Math.random() * 6) + 's';
        f.style.setProperty('--s', (0.4 + Math.random() * 0.8).toFixed(2));
        f.style.setProperty('--d', ((Math.random() - 0.5) * 8).toFixed(1) + 'cqw');
        s.appendChild(f);
      }
      return s;
    }

    /* ============ 1. panic ============ */
    async function panic() {
      clear();
      stage.classList.add('indoors');
      const lines = [
        'The train leaves in an hour… and nothing is packed.',
        'Okay. Okay. Breathe.',
        'Let’s do this!',
      ];
      let p = null;
      for (let i = 0; i < 3; i++) {
        const n = pic('panic' + (i + 1) + '.png', 'd14-cut', 'Her, ' + ['head in her hands', 'looking up', 'standing up'][i]);
        stage.appendChild(n);
        if (p) p.remove();
        p = n;
        line(lines[i] + '  (tap)');
        await tap();
        if (!alive) return;
      }
      suitcase();
    }

    /* ============ 2. packing ============ */
    async function suitcase() {
      clear();
      stage.classList.add('indoors');
      const s = pic('suitcase.png', 'd14-cut d14-case', 'Her peach suitcase');
      stage.appendChild(s);
      line('Tap the suitcase to open it.');
      await tap();
      if (!alive) return;
      s.src = ART + 'suitcase-open.png';
      await wait(700);
      if (!alive) return;
      packing();
    }

    const O = 'stroke="#3a2a24" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
    const o = 'stroke="#3a2a24" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none"';
    const shoe = (fill, x, y, l, flipX, sole) => {
      // a runner seen from above (or its sole), l long, toe to the right
      const t = 'translate(' + x + ' ' + y + ')' + (flipX ? ' translate(' + l + ' 0) scale(-1 1)' : '');
      const body = 'M6 26 Q6 3 ' + (l * 0.3) + ' 4 L' + (l * 0.8) + ' 8 Q' + (l - 2) + ' 12 ' + (l - 2) + ' 26 Q' + (l - 2) + ' 40 ' + (l * 0.8) + ' 44 L' + (l * 0.3) + ' 48 Q6 49 6 26 Z';
      if (sole) {
        let tread = '';
        for (let k = 1; k < 9; k++) tread += '<path d="M' + (l * k / 9) + ' 12 l0 28" ' + o + ' opacity=".35"/>';
        return '<g transform="' + t + '"><path d="' + body + '" fill="#eadfca" ' + O + '/>' + tread +
          '<path d="M' + (l * 0.08) + ' 26 Q' + (l * 0.5) + ' 20 ' + (l * 0.92) + ' 26" ' + o + ' opacity=".4"/></g>';
      }
      let stripes = '';
      for (let k = 0; k < 3; k++) {
        const sx = l * 0.42 + k * 12;
        stripes += '<path d="M' + sx + ' 6 L' + (sx + 16) + ' 24" stroke="#f3ead9" stroke-width="5" stroke-linecap="round"/>';
      }
      let laces = '';
      for (let k = 0; k < 4; k++) {
        const lx = l * 0.55 + k * l * 0.07;
        laces += '<path d="M' + lx + ' 18 L' + (lx + 6) + ' 34" ' + o + ' stroke="#f3ead9"/>';
      }
      return '<g transform="' + t + '"><path d="' + body + '" fill="' + fill + '" ' + O + '/>' +
        '<path d="M' + (l * 0.08) + ' 26 Q' + (l * 0.08) + ' 14 ' + (l * 0.24) + ' 14 L' + (l * 0.42) + ' 16 Q' + (l * 0.48) + ' 26 ' + (l * 0.42) + ' 36 L' + (l * 0.24) + ' 38 Q' + (l * 0.08) + ' 38 ' + (l * 0.08) + ' 26 Z" fill="#5a3b26" ' + o + '/>' +
        stripes + '<path d="M' + (l * 0.52) + ' 14 L' + (l * 0.86) + ' 16 L' + (l * 0.86) + ' 36 L' + (l * 0.52) + ' 38 Z" fill="#7a5030" ' + o + '/>' + laces + '</g>';
    };
    const glove = (x, y, r, flip) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ' 30 50)' + (flip ? ' translate(60 0) scale(-1 1)' : '') + '">' +
      '<path d="M12 96 L12 52 L4 34 Q2 26 10 26 L18 38 L18 12 Q18 5 24 5 Q30 5 30 12 L30 8 Q30 1 36 1 Q42 1 42 8 L42 12 Q42 5 48 5 Q54 5 54 12 L54 20 Q54 14 59 14 Q64 14 64 20 L62 60 Q60 72 56 76 L56 96 Z" fill="#7a5232" ' + O + '/>' +
      '<rect x="12" y="78" width="44" height="20" rx="3" fill="#5e3d25" ' + O + '/>' +
      '<path d="M20 80 v16 M28 80 v16 M36 80 v16 M44 80 v16" ' + o + ' opacity=".5"/>' +
      '<path d="M30 14 v26 M42 12 v28 M54 20 v22" ' + o + ' opacity=".5"/></g>';

    const ITEMS = [
      {
        key: 'sweater', name: 'burgundy sweater', slot: [92, 92, 260, 170], cell: 0, verb: 'Tap to fold it',
        steps: ['Folded the sleeves in…', 'Folded in half. So soft.'],
        art: [
          '<path d="M85 20 Q130 42 175 20 L200 25 L252 112 L226 130 L182 78 L182 162 L78 162 L78 78 L34 130 L8 112 L60 25 Z" fill="#7b2335" ' + O + '/>' +
          '<rect x="78" y="144" width="104" height="18" fill="#611a29" ' + O + '/><path d="M98 26 Q130 46 162 26" ' + o + '/>' +
          '<g fill="#f1e4d0">' + [0, 1, 2, 3, 4].map((k) => '<path d="M' + (92 + k * 19) + ' 92 l6 -7 l6 7 l-6 7 z"/>').join('') + '</g>',
          '<path d="M80 20 Q130 42 180 20 L182 162 L78 162 Z" fill="#7b2335" ' + O + '/>' +
          '<path d="M82 46 L178 76 L178 98 L82 68 Z M178 46 L82 76 L82 98 L178 68 Z" fill="#6c1e2f" ' + O + '/>' +
          '<rect x="78" y="144" width="104" height="18" fill="#611a29" ' + O + '/><path d="M98 26 Q130 46 162 26" ' + o + '/>',
          '<rect x="14" y="20" width="232" height="132" rx="14" fill="#7b2335" ' + O + '/>' +
          '<path d="M100 20 Q130 44 160 20" ' + o + '/><path d="M20 86 Q130 92 240 86" ' + o + ' opacity=".55"/>' +
          '<rect x="14" y="132" width="232" height="20" rx="6" fill="#611a29" ' + O + '/>' +
          '<g fill="#f1e4d0">' + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => '<path d="M' + (44 + k * 24) + ' 62 l6 -7 l6 7 l-6 7 z"/>').join('') + '</g>',
        ],
      },
      {
        key: 'scarf', name: 'red scarf', slot: [372, 92, 236, 170], cell: 1, verb: 'Tap to roll it up',
        steps: ['Rolling…', 'All rolled up!'],
        art: [
          '<path d="M14 70 Q60 52 118 72 Q176 92 222 70 L222 104 Q176 126 118 106 Q60 86 14 104 Z" fill="#cc3a31" ' + O + '/>' +
          '<path d="M60 64 L60 96 M178 78 L178 112" stroke="#9e2a24" stroke-width="7"/>' +
          '<path d="M14 74 l-10 4 M14 84 l-10 2 M14 94 l-10 0 M14 102 l-10 -2 M222 74 l10 -2 M222 84 l10 0 M222 94 l10 2 M222 102 l10 4" ' + o + '/>',
          '<path d="M14 92 L118 92 L118 132 L14 132 Z" fill="#cc3a31" ' + O + '/><path d="M60 92 L60 132" stroke="#9e2a24" stroke-width="7"/>' +
          '<path d="M14 96 l-10 0 M14 106 l-10 0 M14 118 l-10 0 M14 128 l-10 0" ' + o + '/>' +
          '<circle cx="164" cy="96" r="54" fill="#cc3a31" ' + O + '/>' +
          '<circle cx="168" cy="96" r="38" fill="none" stroke="#9e2a24" stroke-width="4"/><circle cx="171" cy="96" r="21" fill="none" stroke="#9e2a24" stroke-width="4"/>',
          '<circle cx="118" cy="86" r="76" fill="#cc3a31" ' + O + '/>' +
          '<circle cx="122" cy="86" r="58" fill="none" stroke="#9e2a24" stroke-width="5"/><circle cx="126" cy="86" r="40" fill="none" stroke="#9e2a24" stroke-width="5"/>' +
          '<circle cx="129" cy="86" r="22" fill="none" stroke="#9e2a24" stroke-width="5"/><circle cx="131" cy="86" r="6" fill="#9e2a24"/>' +
          '<path d="M176 132 l14 12 M168 140 l10 14 M158 146 l6 15" ' + o + '/>',
        ],
      },
      {
        key: 'gloves', name: 'brown gloves', slot: [92, 282, 150, 124], cell: 2, verb: 'Tap to pair them',
        steps: ['A matching pair.'],
        art: [
          glove(2, 14, -16, false) + glove(84, 14, 16, true),
          glove(22, 12, -6, false) + glove(66, 14, 6, true),
        ],
      },
      {
        key: 'runners', name: 'brown runners', slot: [262, 282, 346, 124], cell: 3, verb: 'Tap to put them sole to sole',
        steps: ['Sole to sole, so the dirt stays in.'],
        art: [
          shoe('#8a5d3c', 8, 6, 300, false) + shoe('#8a5d3c', 30, 66, 300, false),
          shoe('#8a5d3c', 22, 10, 300, false) + shoe('#8a5d3c', 22, 62, 300, true, true),
        ],
      },
      {
        key: 'present', name: 'present for him', slot: [92, 424, 196, 126], cell: 4, verb: 'Tap to wrap it',
        steps: ['Wrapped…', '…and a bow on top!'],
        art: [
          '<rect x="16" y="14" width="164" height="98" rx="4" fill="#c9a06b" ' + O + '/><path d="M16 40 L180 40" ' + o + ' opacity=".4"/>',
          '<rect x="16" y="14" width="164" height="98" rx="4" fill="#3f6b4a" ' + O + '/>' +
          '<g fill="#c8443a">' + [0, 1, 2, 3, 4, 5].map((k) => '<circle cx="' + (34 + k * 26) + '" cy="' + (30 + (k % 2) * 46) + '" r="5"/><circle cx="' + (46 + k * 26) + '" cy="' + (54 + (k % 2) * 46) + '" r="4"/>').join('') + '</g>' +
          '<rect x="88" y="14" width="20" height="98" fill="#e3b04b" ' + O + '/><rect x="16" y="53" width="164" height="20" fill="#e3b04b" ' + O + '/>',
          '<rect x="16" y="14" width="164" height="98" rx="4" fill="#3f6b4a" ' + O + '/>' +
          '<g fill="#c8443a">' + [0, 1, 2, 3, 4, 5].map((k) => '<circle cx="' + (34 + k * 26) + '" cy="' + (30 + (k % 2) * 46) + '" r="5"/><circle cx="' + (46 + k * 26) + '" cy="' + (54 + (k % 2) * 46) + '" r="4"/>').join('') + '</g>' +
          '<rect x="88" y="14" width="20" height="98" fill="#e3b04b" ' + O + '/><rect x="16" y="53" width="164" height="20" fill="#e3b04b" ' + O + '/>' +
          '<path d="M98 63 Q70 34 62 52 Q56 72 98 63 Z M98 63 Q126 34 134 52 Q140 72 98 63 Z" fill="#c8443a" ' + O + '/>' +
          '<path d="M98 63 L84 92 M98 63 L112 92" stroke="#c8443a" stroke-width="7" stroke-linecap="round"/><circle cx="98" cy="63" r="8" fill="#a8352d" ' + O + '/>',
        ],
      },
      {
        key: 'tin', name: 'cookie tin', slot: [306, 424, 164, 126], cell: 5, verb: 'Tap to put the lid on',
        steps: ['Click!'],
        art: [
          '<ellipse cx="56" cy="64" rx="50" ry="50" fill="#c7d3dc" ' + O + '/><ellipse cx="56" cy="64" rx="40" ry="40" fill="#efe2c9" ' + o + '/>' +
          '<circle cx="42" cy="50" r="12" fill="#b9814f" ' + o + '/><circle cx="70" cy="58" r="12" fill="#c98f5a" ' + o + '/>' +
          '<path d="M48 76 l5 10 l11 1 l-8 7 l3 11 l-11 -6 l-10 6 l3 -11 l-8 -7 l11 -1 z" fill="#d9a15f" ' + o + '/>' +
          '<ellipse cx="124" cy="64" rx="36" ry="54" fill="#2f5a43" ' + O + '/><ellipse cx="124" cy="64" rx="26" ry="42" fill="none" stroke="#c8443a" stroke-width="5"/>',
          '<ellipse cx="82" cy="63" rx="76" ry="58" fill="#2f5a43" ' + O + '/><ellipse cx="82" cy="63" rx="62" ry="46" fill="none" stroke="#c8443a" stroke-width="6"/>' +
          '<path d="M82 28 L104 72 L60 72 Z M82 44 L98 82 L66 82 Z" fill="#4f8a62" ' + o + '/><rect x="77" y="82" width="10" height="10" fill="#7a5232"/>' +
          '<path d="M82 22 l3 6 l6 0 l-5 4 l2 6 l-6 -4 l-6 4 l2 -6 l-5 -4 l6 0 z" fill="#e3b04b"/>',
        ],
      },
    ];
    const LETTER = { slot: [262, 232, 176, 120] };
    const CELLS = [[690, 40], [840, 40], [690, 215], [840, 215], [690, 390], [840, 390]];
    const CELL = [140, 160];
    const LETTER_TEXT = 'FOUR days to go before I see my ONE and only. I love you darling and I miss you so much. ' +
      'Winter is so cold and you’re my warmth. I hope you miss me TOO.';

    function svgOf(w, h, inner) {
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">' + inner + '</svg>';
    }
    // where an item sits on the table: its slot's shape, shrunk to fit its cell
    function trayRect(it) {
      const [, , w, h] = it.slot;
      const k = Math.min(CELL[0] / w, CELL[1] / h, 1);
      const [cx, cy] = CELLS[it.cell];
      return [cx + (CELL[0] - w * k) / 2, cy + (CELL[1] - h * k) / 2, w * k, h * k];
    }

    function letterNote() {
      const n = A.el('div', 'd14-letter');
      n.append(A.el('p', null, LETTER_TEXT));
      return n;
    }

    function packing() {
      clear();
      stage.classList.add('floor', 'packing');
      stage.insertAdjacentHTML('beforeend',
        '<svg class="d14-case-top" viewBox="0 0 1000 625" preserveAspectRatio="none">' +
        '<defs><pattern id="d14lining" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
        '<rect width="28" height="28" fill="#e7d6c2"/><path d="M0 0 H28 M0 0 V28" stroke="#d8c3aa" stroke-width="2"/></pattern></defs>' +
        '<rect x="40" y="40" width="620" height="550" rx="44" fill="#f4c6aa" ' + O + '/>' +
        '<path d="M120 46 v-14 M580 46 v-14" ' + O + '/>' +
        '<rect x="70" y="70" width="560" height="490" rx="26" fill="url(#d14lining)" ' + O + '/>' +
        '<path d="M70 315 H630" stroke="#cdb59a" stroke-width="3" stroke-dasharray="10 8"/>' +
        '<rect x="676" y="24" width="312" height="560" rx="22" fill="#a47552" opacity=".28"/></svg>');

      const things = ITEMS.map((it) => {
        const slot = A.el('div', 'd14-slot');
        place(slot, ...it.slot);
        const el = A.el('div', 'd14-item');
        el.innerHTML = svgOf(it.slot[2], it.slot[3], it.art[0]);
        el.title = it.verb;
        place(el, ...trayRect(it));
        stage.append(slot, el);
        return { it, el, slot, step: 0, packed: false };
      });
      const tag = A.el('div', 'd14-tag hidden');
      stage.appendChild(tag);
      line('Get each thing ready with care, then drag it into its spot in the suitcase.');

      let drag = null, letter = null;
      const ready = (t) => t.step >= t.it.art.length - 1;
      function hitThing(p) {
        for (let i = things.length - 1; i >= 0; i--) {
          const t = things[i];
          if (t.packed) continue;
          const r = t.el.getBoundingClientRect(), s = stage.getBoundingClientRect();
          const x = (r.left - s.left) / s.width * SW, y = (r.top - s.top) / s.height * SH;
          const w = r.width / s.width * SW, h = r.height / s.height * SH;
          if (p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h) return { t, off: [p[0] - x, p[1] - y], size: [w, h] };
        }
        return null;
      }

      stage.onpointerdown = (e) => {
        if (drag) return;
        const p = toStage(e);
        if (letter && !letter.packed) {
          const [x, y, w, h] = letter.at;
          if (p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h) {
            e.preventDefault();
            letter.el.classList.add('lifted');
            drag = { letter: true, off: [p[0] - x, p[1] - y], id: e.pointerId, start: p, size: [w, h] };
            try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
          }
          return;
        }
        const h = hitThing(p);
        if (!h) return;
        e.preventDefault();
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        drag = { t: h.t, off: h.off, size: h.size, id: e.pointerId, start: p, moved: false };
      };
      stage.onpointermove = (e) => {
        if (!drag || e.pointerId !== drag.id) {
          const p = toStage(e);
          const h = !drag && hitThing(p);
          stage.style.cursor = h ? (ready(h.t) ? 'grab' : 'pointer') : '';
          if (h && !ready(h.t)) {
            tag.textContent = h.t.it.verb;
            place(tag, p[0] + 14, p[1] + 10);
            tag.classList.remove('hidden');
          } else tag.classList.add('hidden');
          return;
        }
        const p = toStage(e);
        if (!drag.moved && Math.hypot(p[0] - drag.start[0], p[1] - drag.start[1]) < 6) return;
        if (drag.t && !ready(drag.t)) return;        // not ready yet: a tap, not a drag
        drag.moved = true;
        tag.classList.add('hidden');
        const el = drag.letter ? letter.el : drag.t.el;
        el.classList.add('lifted');
        place(el, p[0] - drag.off[0], p[1] - drag.off[1]);
        if (drag.t) {
          const [sx, sy, sw, sh] = drag.t.it.slot;
          drag.t.slot.classList.toggle('near', p[0] > sx && p[0] < sx + sw && p[1] > sy && p[1] < sy + sh);
        }
      };
      stage.onpointerup = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        const p = toStage(e);
        if (d.letter) return dropLetter(p);
        const t = d.t;
        t.el.classList.remove('lifted');
        t.slot.classList.remove('near');
        if (!d.moved) {
          if (ready(t)) { line('Ready! Drag the ' + t.it.name + ' into the suitcase.'); A.wiggle(t.slot); return; }
          t.step++;
          t.el.innerHTML = svgOf(t.it.slot[2], t.it.slot[3], t.it.art[t.step]);
          line(t.it.steps[t.step - 1] + (ready(t) ? '  Now drag it into the suitcase.' : ''));
          if (ready(t)) { t.el.title = ''; t.slot.classList.add('show'); }
          return;
        }
        const [sx, sy, sw, sh] = t.it.slot;
        const cx = p[0] - d.off[0] + d.size[0] / 2, cy = p[1] - d.off[1] + d.size[1] / 2;
        if (cx > sx - 30 && cx < sx + sw + 30 && cy > sy - 30 && cy < sy + sh + 30) {
          t.packed = true;
          place(t.el, ...t.it.slot);
          t.slot.classList.add('filled');
          t.el.classList.add('packed');
          line('The ' + t.it.name + ' fits just right.');
          if (things.every((x) => x.packed)) setTimeout(() => alive && showLetter(), 700);
        } else {
          const other = ITEMS.find((it) => it !== t.it && cx > it.slot[0] && cx < it.slot[0] + it.slot[2] && cy > it.slot[1] && cy < it.slot[1] + it.slot[3]);
          place(t.el, ...trayRect(t.it));
          if (other) line('Hmm, that’s the spot for the ' + other.name + '. Look for the matching outline.');
        }
      };

      function showLetter() {
        const el = A.el('div', 'd14-item d14-env');
        el.innerHTML = svgOf(176, 120,
          '<rect x="6" y="6" width="164" height="108" rx="6" fill="#f6ecd8" ' + O + '/>' +
          '<path d="M6 10 L88 70 L170 10" ' + o + '/><path d="M6 112 L66 58 M170 112 L110 58" ' + o + ' opacity=".5"/>' +
          '<path d="M88 64 c-14 -14 -26 2 0 18 c26 -16 14 -32 0 -18 z" fill="#c8443a" ' + o + '/>');
        letter = { el, at: [760, 260, 176, 120], packed: false };
        place(el, ...letter.at);
        stage.appendChild(el);
        const spot = A.el('div', 'd14-slot show');
        place(spot, ...LETTER.slot);
        stage.appendChild(spot);
        letter.spot = spot;
        line('One last thing: my letter goes on top.');
      }
      async function dropLetter(p) {
        letter.el.classList.remove('lifted');
        const [sx, sy, sw, sh] = LETTER.slot;
        if (p[0] > sx - 40 && p[0] < sx + sw + 40 && p[1] > sy - 40 && p[1] < sy + sh + 40) {
          letter.packed = true;
          place(letter.el, ...LETTER.slot);
          letter.spot.classList.add('filled');
          stage.onpointerdown = stage.onpointermove = stage.onpointerup = null;
          await wait(500);
          if (!alive) return;
          const big = A.el('div', 'd14-readcard');
          big.appendChild(letterNote());
          const btn = A.el('button', 'd14-btn', 'Close the suitcase');
          big.appendChild(btn);
          stage.appendChild(big);
          line('');
          btn.onclick = async () => {
            big.remove();
            line('Zzzzip! All packed.');
            const lid = A.el('div', 'd14-lidtop');
            lid.innerHTML = '<svg viewBox="0 0 1000 625" width="100%" height="100%" preserveAspectRatio="none">' +
              '<rect x="40" y="40" width="620" height="550" rx="44" fill="#f4c6aa" ' + O + '/>' +
              [130, 230, 330, 430, 530].map((x) => '<path d="M' + x + ' 60 V570" ' + o + ' opacity=".55"/>').join('') +
              '<rect x="300" y="18" width="100" height="30" rx="10" fill="#4c4646" ' + O + '/></svg>';
            stage.appendChild(lid);
            await wait(900);
            if (!alive) return;
            clear();
            stage.classList.add('indoors');
            stage.appendChild(pic('suitcase.png', 'd14-cut d14-case', 'Her suitcase, closed and ready'));
            await wait(1100);
            if (alive) room();
          };
        } else {
          place(letter.el, ...letter.at);
        }
      }
    }

    /* ============ 3. the room ============ */
    // in the room picture's own pixels (1606 x 979)
    const RW = 1606, RH = 979;
    function roomPlace(el, x, y, w, h) {
      el.style.left = (x / RW * 100) + '%';
      el.style.top = (y / RH * 100) + '%';
      if (w != null) el.style.width = (w / RW * 100) + '%';
      if (h != null) el.style.height = (h / RH * 100) + '%';
    }
    function room() {
      clear();
      stage.classList.add('room');
      const bg = pic('room-books.webp', 'd14-cover', 'Her sitting room: an armchair, a little table, a sofa, a big plant and a shelf of books');
      const plant = pic('plant.png', 'd14-plant');
      roomPlace(plant, 1180, 426, 330, 424);
      const small = pic('plant-small.png', 'd14-plant');
      roomPlace(small, 520, 643, 122, 121);
      stage.append(bg, small, plant);
      // pushed aside to look behind it, then put back: two poses, no sliding
      const nudge = (el) => frames(el, ['translateX(10%)', ''], 600);
      line('Ready to go! …wait. Where are my keys? And my power bank?! Search the room.');
      let booksGone = false, found = false;
      const SPOTS = [
        { box: [520, 636, 642, 764], go() { nudge(small); line('Not under the little plant either…'); } },
        { box: [1190, 420, 1510, 850], go() {
          nudge(plant);
          line('Not behind the plant…');
        } },
        { box: [1340, 175, 1495, 335], go() {
          if (!booksGone) {
            booksGone = true;
            bg.src = ART + 'room-box.webp';
            line('The books are out of the way… there’s a little box back there!');
          } else openLid();
        } },
        { box: [150, 560, 500, 880], go() { line('Not under the armchair cushion…'); } },
        { box: [670, 540, 1180, 800], go() { line('Down the back of the sofa? Nope. Just crumbs.'); } },
        { box: [1040, 140, 1340, 385], go() { line('Only mugs in the cupboard.'); } },
        { box: [380, 255, 650, 455], go() { line('Pins, pictures… no keys.'); } },
      ];
      stage.onclick = (e) => {
        if (found) return;
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * RW, y = (e.clientY - r.top) / r.height * RH;
        const s = SPOTS.find((q) => x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3]);
        if (s) s.go();
      };
      stage.onpointermove = (e) => {
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * RW, y = (e.clientY - r.top) / r.height * RH;
        stage.style.cursor = SPOTS.some((q) => x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3]) ? 'pointer' : '';
      };
    }

    /* ---- the box lid: 669 x 594 picture ---- */
    const TILES = [
      [[140, 55], [262, 55], [242, 140], [118, 138]], [[270, 55], [395, 55], [385, 141], [250, 141]], [[405, 55], [535, 55], [522, 143], [393, 142]],
      [[115, 150], [240, 150], [222, 240], [88, 238]], [[250, 150], [383, 150], [375, 250], [228, 248]], [[392, 150], [522, 150], [520, 258], [382, 256]],
      [[85, 248], [218, 250], [198, 356], [52, 350]], [[228, 256], [370, 258], [352, 360], [205, 356]], [[380, 260], [512, 263], [498, 366], [360, 362]],
    ];
    const LW = 669, LH = 594;
    const CODE = [0, 1, 3];   // squares 1, 2 and 4

    function openLid() {
      stage.onclick = stage.onpointermove = null;
      stage.style.cursor = '';
      const shade = A.el('div', 'd14-shade');
      const box = A.el('div', 'd14-lid');
      const lidImg = pic('lid.png', 'd14-lidpic', 'The bakery box lid, a 3 by 3 grid of chocolate squares');
      box.appendChild(lidImg);
      const pct = (poly) => 'polygon(' + poly.map(([x, y]) => (x / LW * 100).toFixed(2) + '% ' + (y / LH * 100).toFixed(2) + '%').join(',') + ')';
      const tiles = TILES.map((poly, i) => {
        const hole = A.el('div', 'd14-hole');
        hole.style.clipPath = pct(poly);
        const t = A.el('div', 'd14-tile');
        t.style.clipPath = pct(poly);
        const cx = poly.reduce((s, q) => s + q[0], 0) / 4, cy = poly.reduce((s, q) => s + q[1], 0) / 4;
        t.style.transformOrigin = (cx / LW * 100) + '% ' + (cy / LH * 100) + '%';
        box.append(hole, t);
        return { t, poly, down: false, i };
      });
      shade.append(box);
      stage.appendChild(shade);
      line('It’s locked… the squares press down. Is there a code somewhere?');

      let open = false;
      function inPoly(p, poly) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const [xi, yi] = poly[i], [xj, yj] = poly[j];
          if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
      }
      box.onclick = (e) => {
        if (open) return;
        const r = box.getBoundingClientRect();
        const p = [(e.clientX - r.left) / r.width * LW, (e.clientY - r.top) / r.height * LH];
        const t = tiles.find((q) => inPoly(p, q.poly));
        if (!t) return;
        t.down = !t.down;
        t.t.classList.toggle('down', t.down);
        const downs = tiles.filter((q) => q.down).map((q) => q.i);
        if (downs.length === CODE.length && CODE.every((c) => downs.includes(c))) unlock();
      };
      box.onpointermove = (e) => {
        const r = box.getBoundingClientRect();
        const p = [(e.clientX - r.left) / r.width * LW, (e.clientY - r.top) / r.height * LH];
        box.style.cursor = !open && tiles.some((q) => inPoly(p, q.poly)) ? 'pointer' : '';
      };
      async function unlock() {
        open = true;
        line('Click! It opened!');
        await wait(600);
        if (!alive) return;
        // the inside: the lid lifts away and shows tissue paper with the keys and power bank on it
        const inside = A.el('div', 'd14-inside');
        inside.innerHTML = '<svg viewBox="0 0 669 594" width="100%" height="100%">' +
          '<path d="M118 20 L578 20 L548 372 L30 362 Z" fill="#5c3a30" stroke="#3a2a24" stroke-width="6" stroke-linejoin="round"/>' +
          '<path d="M150 46 L552 46 L528 346 L60 338 Z" fill="#f2e6d0" stroke="#3a2a24" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M180 70 L260 120 L200 190 M420 64 L360 140 L470 210 M120 280 L230 240 L300 320 M520 120 L450 260 L520 320" ' +
          'fill="none" stroke="#d6c6aa" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        const keys = pic('keys.png', 'd14-found d14-keys', 'Her keys');
        const pb = pic('powerbank.png', 'd14-found d14-pb', 'Her power bank');
        inside.append(keys, pb);
        box.appendChild(inside);
        tiles.forEach((q) => { q.t.classList.add('gone'); });
        box.querySelectorAll('.d14-hole').forEach((h) => h.classList.add('gone'));
        await wait(700);
        if (!alive) return;
        line('My keys and my power bank! Tap them to take them.');
        let got = 0;
        for (const f of [keys, pb]) {
          f.onclick = (e) => {
            e.stopPropagation();
            if (f.classList.contains('taken')) return;
            f.classList.add('taken');
            got++;
            if (got === 2) done();
          };
        }
      }
      async function done() {
        line('Found them! Now I can go.');
        await wait(1400);
        if (alive) trip();
      }
    }

    /* ============ 4. the trip ============ */
    async function trip() {
      clear();
      stage.classList.add('outside');
      const g = pic('gate.png', 'd14-cut d14-gust', 'Her, the wind blowing her hair and dress');
      stage.append(snow(50), g);
      line('On my way… the wind is freezing.  (tap)');
      await tap();
      if (!alive) return;
      ending();
    }

    /* ============ 5. he's here ============ */
    async function ending() {
      clear();
      stage.classList.add('outside');
      const her = pic('cold.png', 'd14-her', 'Her hugging herself in the cold');
      const him = pic('him.png', 'd14-him', 'Him, brown hair and a stubbly beard, walking up');
      stage.append(snow(60), him, her);
      line('So cold… where is he?  (tap)');
      await tap();
      if (!alive) return;
      // he's there behind her, far off… then he's gone… then he's right in front of her
      him.style.left = '60%'; him.style.bottom = '26%'; him.style.height = '52%';
      him.style.opacity = 1;
      await wait(1500);
      if (!alive) return;
      him.style.opacity = 0;
      await wait(700);
      if (!alive) return;
      him.style.left = '67%'; him.style.bottom = '3%'; him.style.height = '94%';
      him.style.zIndex = 4;
      him.style.opacity = 1;
      await wait(900);
      if (!alive) return;
      her.src = ART + 'shock.png';
      her.alt = 'Her covering her face, overwhelmed';
      her.classList.add('shocked');
      line('…YOU’RE HERE!  (tap)');
      await tap();
      if (!alive) return;
      clear();
      stage.classList.add('outside');
      stage.append(snow(30), pic('together.png', 'd14-cut d14-pair', 'The two of them, holding hands'));
      line('Merry Christmas, my darling. I’m finally with you. ♥');
    }

    panic();
    return () => { alive = false; };
  },
});
