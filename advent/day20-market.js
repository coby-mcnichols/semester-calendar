/* Day 20: A Day at the Christmas Market. An Oregon Trail style game on a black screen.
   Type a number (or click a line) to choose. Health, sleepiness, warmth and happiness drain
   while you walk the market; all four have to last until the jobs are done:
   talk about next Christmas, buy an ornament, eat a pretzel each, win a snowball fight.
   Then the mistletoe. On the way: a cat (after the snowball fight), a horse (after Melka's pretzel),
   a band, the reindeer and Melka's requests.
   The sprites are cut from her sheets by tools/make_door20_art.py.
   Testing: ?peek&d20=fast makes the events come quickly. */
Advent.day(20, {
  title: 'Day 20 · A Day at the Christmas Market',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door20/';
    const V = '?v=1';
    const FAST = new URLSearchParams(location.search).get('d20') === 'fast';

    const PRICES = { pretzel: 450, beer: 500, cocoa: 400, ornament: 600 };
    const ITEM_NAMES = { pretzel: 'Pretzel', beer: 'Beer', cocoa: 'Hot Cocoa', ornament: 'Ornament' };
    const MULLED = 500;

    /* ---------- the screen ---------- */
    const wrap = A.el('div', 'mkt');
    const screen = A.el('div', 'mkt-screen');
    wrap.appendChild(screen);
    root.appendChild(wrap);

    function pic(name, cls) {
      const i = A.el('img', cls || '');
      i.src = ART + name + '.png' + V;
      i.alt = '';
      i.draggable = false;
      return i;
    }
    // preload every sprite, so nothing pops in late
    ['melka', 'melka-angry', 'melka-scared', 'melka-cocoa', 'coby', 'coby-sad', 'cat', 'coby-pet', 'melka-pet',
      'pretzel', 'beer', 'horse', 'stall-hans', 'walk', 'hug', 'ornament', 'tree', 'coin', 'ornament-broken',
      'wallet', 'hans', 'snowball', 'stall-ginger', 'stall-drinks', 'stall-toys', 'snowman-hat', 'snowman-scarf',
      'snowman-beanie', 'band-trumpet', 'band-violin', 'band-tuba', 'band-beer', 'band-accordion', 'band-drum',
      'dance-1', 'dance-2', 'dance-3', 'kiss-1', 'kiss-2', 'kiss-3', 'kiss-4', 'drift-1', 'drift-2', 'drift-3',
      'reindeer', 'reindeer-walk', 'reindeer-rest', 'title', 'divider'].forEach((n) => { new Image().src = ART + n + '.png' + V; });

    const money = (c) => '€' + (c / 100).toFixed(2);
    const clamp = (v) => Math.max(0, Math.min(100, v));
    const rand = (a, b) => a + Math.random() * (b - a);

    /* ---------- timers that die with the door ---------- */
    const timers = new Set();
    function later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
      return id;
    }
    function clearLater() { timers.forEach(clearTimeout); timers.clear(); }

    /* ---------- keys ---------- */
    let onKey = null;   // (key) => true if handled
    function keydown(e) {
      if (!wrap.isConnected) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const k = e.key === ' ' ? 'Space' : e.key;
      if (onKey && onKey(k)) { e.preventDefault(); e.stopPropagation(); }
    }
    addEventListener('keydown', keydown, true);   // capture, so Esc here doesn't shut the door

    /* ---------- bits of text ---------- */
    function line(text, cls) { return A.el('div', 'mkt-line' + (cls ? ' ' + cls : ''), text); }
    function prompt(text) {
      const p = A.el('div', 'mkt-line mkt-prompt', text || 'What is your choice? ');
      p.appendChild(A.el('span', 'mkt-cursor', '_'));
      return p;
    }
    // a numbered list; returns a key handler for it
    function choices(box, items, cls) {
      const list = A.el('div', 'mkt-choices' + (cls ? ' ' + cls : ''));
      items.forEach((it, i) => {
        const b = A.el('button', 'mkt-choice');
        b.type = 'button';
        b.append(A.el('span', 'mkt-num', (i + 1) + '.'), A.el('span', '', it.label));
        b.addEventListener('click', () => it.act());
        list.appendChild(b);
      });
      box.appendChild(list);
      return (k) => {
        const n = parseInt(k, 10);
        if (n >= 1 && n <= items.length) { items[n - 1].act(); return true; }
        return false;
      };
    }

    /* ========== title + help ========== */
    function frame(cls) {
      screen.className = 'mkt-screen ' + cls;
      screen.innerHTML = '';
      const t = pic('title', 'mkt-title');
      const d1 = pic('divider', 'mkt-divider');
      const mid = A.el('div', 'mkt-framebody');
      const d2 = pic('divider', 'mkt-divider');
      screen.append(t, d1, mid, d2);
      return mid;
    }

    function titleScreen() {
      stopClock();
      const mid = frame('mkt-menu');
      mid.appendChild(line('You may:'));
      const pick = choices(mid, [
        { label: 'New Game', act: newGame },
        { label: 'Help', act: helpScreen },
      ], 'mkt-menu-list');
      mid.appendChild(prompt());
      onKey = (k) => (k === 'Escape' ? false : pick(k));   // Esc on the menu closes the door as usual
    }

    function helpScreen() {
      const mid = frame('mkt-menu');
      mid.append(
        line('We are in Germany!', 'mkt-gap'),
        line('It is your job to have fun, soak up the winter spirit, and importantly... survive.'),
        line('Press ESC to go back to the menu', 'mkt-hint mkt-tap'),
      );
      mid.lastChild.addEventListener('click', titleScreen);
      onKey = (k) => { if (k === 'Escape') { titleScreen(); return true; } return false; };
    }

    /* ========== the game ========== */
    let S = null;            // the run's state
    let view = null;         // what the picture shows
    let clock = 0;           // the 1-second tick
    let mode = 'off';        // 'main' when the menu is up and time runs; 'busy' otherwise

    function newGame() {
      S = {
        mins: 10 * 60 + 10,
        cents: 5500,
        health: 100, sleep: 100, warm: 100, happy: 75,
        beers: 0,
        hands: false,
        melkaHas: null, cocoaLeft: 0, heldFor: 0,
        cobyHasOrnament: false,
        pretzels: 0, cocoas: 0,
        done: { talk: false, ornament: false, pretzelCoby: false, pretzelMelka: false, snowball: false },
        seen: { cat: false, horse: false, band: false, reindeer: false },
        play: 0,             // seconds of walking the market
        lastHug: -99,
        nextAsk: FAST ? 6 : 20,
        asks: ['cocoa', 'mulled'],
        asked: new Set(),
        // the reindeer and the band always come (nobody can say no to them);
        // the cat comes after the snowball fight, the horse after Melka's pretzel
        at: { reindeer: FAST ? 14 : rand(50, 75), band: FAST ? 30 : rand(110, 150) },
        snoozes: 0,
        notes: [],
        extra: {},
        mistletoeTold: false,
      };
      buildGame();
      wake();
    }

    /* ---------- layout of the game screen ---------- */
    let scene, status, text;
    function buildGame() {
      screen.className = 'mkt-screen mkt-game';
      screen.innerHTML = '';
      scene = A.el('div', 'mkt-scene');
      status = A.el('div', 'mkt-status');
      text = A.el('div', 'mkt-text');
      screen.append(scene, status, text);
    }

    // a sprite in the picture: centre x and bottom in %, height in % of the picture
    function put(name, cx, bottom, h, o) {
      o = o || {};
      const i = pic(name, 'mkt-spr' + (o.cls ? ' ' + o.cls : ''));
      i.style.left = cx + '%';
      i.style.bottom = bottom + '%';
      i.style.height = h + '%';
      if (o.flip) i.classList.add('flip');
      if (o.z != null) i.style.zIndex = o.z;
      scene.appendChild(i);
      return i;
    }

    function drifts(z) {
      put('drift-1', 16, -2, 17, { z: z || 6 });
      put('drift-2', 50, -3, 15, { z: z || 6 });
      put('drift-3', 84, -2, 16, { z: z || 6 });
    }

    // the two of us, as things stand
    // Melka stands on the left looking right, Coby on the right looking left (his sprites look right, so flip).
    // faceLeft turns both of them to look left, at something on their left.
    function us(cxM, cxC, h, faceLeft) {
      h = h || 50;
      const x = S.extra;
      if (x.hug) { put('hug', (cxM + cxC) / 2, 3, h + 3, { z: 5 }); return; }
      if (S.hands && !x.scared) { put('walk', (cxM + cxC) / 2, 3, h, { z: 5, flip: !!faceLeft }); return; }
      let m = 'melka';
      if (x.scared) m = 'melka-scared';
      else if (S.melkaHas === 'cocoa') m = 'melka-cocoa';
      else if (S.happy < 25 || x.angry) m = 'melka-angry';
      // melka-scared already looks left (away from the horse); the rest look right
      put(m, cxM, 3, h * (m === 'melka-scared' ? 0.99 : 1), { z: 5, flip: !!faceLeft && m !== 'melka-scared' });
      if (S.melkaHas === 'ornament' && !x.scared) put('ornament', cxM + (faceLeft ? -3.2 : 3.2), 3 + h * 0.36, h * 0.2, { z: 5 });
      put(S.happy < 35 ? 'coby-sad' : 'coby', cxC, 3, S.happy < 35 ? h * 0.93 : h, { z: 5, flip: true });
    }

    function drawScene() {
      if (!scene) return;
      scene.innerHTML = '';
      const x = S.extra;
      if (view === 'market') {
        put('stall-ginger', 13, 26, 50, { z: 1 });
        put('stall-hans', 38, 26, 54, { z: 1 });
        put('stall-drinks', 63, 26, 48, { z: 1 });
        put('tree', 88, 14, 76, { z: 2 });
        put('snowman-hat', 6, 6, 32, { z: 3 });
        drifts();
        if (x.cat === 'sit') { put('cat', 74, 7, 28, { z: 7, flip: true }); us(40, 56); }
        // Coby kneels left of the cat with Melka watching from the right; Melka kneels right of it with Coby on the left
        else if (x.cat === 'coby') { put('coby-pet', 46, 6, 40, { z: 7 }); put('melka', 65, 3, 50, { z: 5, flip: true }); }
        else if (x.cat === 'melka') { put('coby', 35, 3, 50, { z: 5 }); put('melka-pet', 57, 6, 38, { z: 7 }); }
        else us(42, 57);
        if (x.horse) put('horse', x.horse, 3, 50, { z: 4 });
        if (x.broken) put('ornament-broken', x.broken, 2, 15, { z: 7 });
        if (x.item) put(x.item, 50, 58, 26, { z: 8, cls: 'mkt-held' });
      } else if (view === 'wake') {
        put(x.angry ? 'melka-angry' : 'melka', 50, 4, 70, { z: 5 });
      } else if (view === 'reindeer') {
        put('stall-toys', 14, 30, 48, { z: 1 });
        // three reindeer; while feeding, each one stands up or lies down on its own (x.deer)
        const deer = x.deer || [{ up: 'reindeer' }, { up: null }, { up: 'reindeer-walk' }];
        const at = x.deer ? [18, 42, 66] : [22, 46, 64];
        deer.forEach((d, i) => {
          const img = d.up
            ? put(d.up, at[i], i === 2 && !x.deer ? 9 : 4, 52, { z: 4, flip: d.up === 'reindeer-walk' })
            : put('reindeer-rest', at[i], 4, 40, { z: 4, flip: i === 1 });
          if (x.deer) {
            img.classList.add('mkt-click');
            img.addEventListener('click', () => x.feed && x.feed(i));
          }
          if (d.say) {
            const t = A.el('div', 'mkt-pop', d.say);
            t.style.left = at[i] + '%';
            t.style.bottom = (d.up ? 58 : 46) + '%';
            scene.appendChild(t);
          }
        });
        drifts();
        us(x.deer ? 82 : 78, x.deer ? 93 : 91, 46, true);
      } else if (view === 'snowmen') {
        put('snowman-hat', 20, 8, 50, { z: 2 });
        put('snowman-scarf', 42, 8, 46, { z: 2 });
        put('snowman-beanie', 64, 8, 45, { z: 2 });
        drifts();
        us(80, 92, 46);
      } else if (view === 'band') {
        put('stall-ginger', 88, 30, 44, { z: 1 });
        put('tree', 30, 18, 72, { z: 1 });
        // back row, standing together by the tree
        put('band-tuba', 19, 24, 40, { z: 2 });
        put('band-accordion', 41, 24, 40, { z: 2, flip: true });
        // front row
        put('band-trumpet', 9, 5, 45, { z: 3 });
        put('band-violin', 30, 5, 44, { z: 3 });
        put('band-drum', 50, 5, 45, { z: 3, flip: true });
        // one dancer slapping his shoes, and the beer girl by the stall
        put(x.pose || ['dance-1', 'dance-2', 'dance-1', 'dance-3'][x.step % 4], 66, 4, 48, { z: 4 });
        put('band-beer', 94, 22, 38, { z: 2, flip: true });
        drifts(7);
        us(79, 90, 44, true);
      } else if (view === 'snowball') {
        put('stall-toys', 14, 30, 44, { z: 1 });
        put('snowman-beanie', 86, 8, 34, { z: 2 });
        put('tree', 50, 6, 80, { z: 4 });
        drifts();
        if (x.peek) put(x.hit ? 'melka-scared' : 'melka', x.peek, 6, 50, { z: 3, flip: x.peek > 50 });
        if (x.ball) put('snowball', x.ball[0], x.ball[1], x.ball[2], { z: 9 });
      } else if (view === 'kiss') {
        put('tree', 14, 6, 70, { z: 1 });
        put('snowman-scarf', 86, 8, 36, { z: 1 });
        drifts();
        put('kiss-' + x.kiss, 50, 4, 92, { z: 5 });
      }
    }

    function bar(name, v, cls) {
      const row = A.el('div', 'mkt-bar ' + cls);
      row.appendChild(A.el('span', 'mkt-barname', name));
      const blocks = A.el('span', 'mkt-blocks');
      const n = v > 0 ? Math.max(1, Math.floor(v / 10)) : 0;   // 5 blocks lit means at least half
      for (let i = 0; i < 10; i++) blocks.appendChild(A.el('i', i < n ? 'on' : ''));
      if (v <= 25) row.classList.add('low');
      row.appendChild(blocks);
      return row;
    }

    function clockText() {
      const h = Math.floor(S.mins / 60) % 24, m = S.mins % 60;
      const h12 = ((h + 11) % 12) + 1;
      return h12 + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
    }

    function drawStatus() {
      if (!status) return;
      status.innerHTML = '';
      const top = A.el('div', 'mkt-row');
      top.append(A.el('span', '', 'Time: ' + clockText()), A.el('span', '', 'Money: ' + money(S.cents)));
      const bars = A.el('div', 'mkt-bars');
      bars.append(bar('Health', S.health, 'b-health'), bar('Warmth', S.warm, 'b-warm'),
        bar('Sleepiness', S.sleep, 'b-sleep'), bar('Happiness', S.happy, 'b-happy'));
      const d = S.done;
      const todo = A.el('div', 'mkt-todo');
      [['Talk about next Christmas', d.talk], ['Buy an ornament', d.ornament],
        ['Pretzel for you', d.pretzelCoby], ['Pretzel for Melka', d.pretzelMelka],
        ['Snowball fight', d.snowball]].forEach(([t, ok]) => todo.appendChild(A.el('span', ok ? 'ok' : '', (ok ? '[x] ' : '[ ] ') + t)));
      const bag = [];
      if (S.hands) bag.push('holding hands');
      if (S.pretzels) bag.push(S.pretzels + ' pretzel' + (S.pretzels > 1 ? 's' : ''));
      if (S.cocoas) bag.push(S.cocoas + ' hot cocoa' + (S.cocoas > 1 ? 's' : ''));
      if (S.cobyHasOrnament) bag.push('the ornament');
      if (S.melkaHas === 'cocoa') bag.push('Melka: hot cocoa');
      if (S.melkaHas === 'ornament') bag.push('Melka: the ornament');
      if (S.beers) bag.push(S.beers + (S.beers > 1 ? ' beers' : ' beer') + ' drunk');
      const carry = A.el('div', 'mkt-carry', bag.length ? 'You have: ' + bag.join(', ') : '');
      status.append(top, bars, todo, carry);
    }

    function draw() { drawScene(); drawStatus(); }

    /* ---------- the text box ---------- */
    // text, then "press space"
    function say(lines, then, o) {
      mode = 'busy';
      text.innerHTML = '';
      [].concat(lines).forEach((l) => text.appendChild(line(l, l.startsWith('Melka:') ? 'mkt-melka' : '')));
      const go = line('Press SPACE BAR to continue', 'mkt-hint mkt-tap');
      let used = false;
      const next = () => { if (used) return; used = true; then(); };
      go.addEventListener('click', next);
      if (!(o && o.noSkip)) text.appendChild(go);
      onKey = (k) => { if (k === 'Space' || k === 'Enter') { next(); return true; } return k === 'Escape'; };
      draw();
    }
    // text, then numbered answers
    function ask(lines, items) {
      mode = 'busy';
      text.innerHTML = '';
      [].concat(lines).forEach((l) => text.appendChild(line(l, l.startsWith('Melka:') ? 'mkt-melka' : '')));
      const pick = choices(text, items);
      text.appendChild(prompt());
      onKey = (k) => pick(k) || k === 'Escape';
      draw();
    }
    function note(t) { S.notes.push(t); if (S.notes.length > 1) S.notes.shift(); }

    /* ---------- morning ---------- */
    function wake() {
      view = 'wake';
      S.extra = { angry: S.snoozes > 0 };
      const lines = S.snoozes === 0
        ? [clockText() + '. The alarm goes off.', 'Melka is already dressed for the Christmas market.']
        : [clockText() + '. The alarm goes off again.', 'Melka: Coby. Get. Up.'];
      ask(lines, [
        { label: 'Get up', act: () => { S.extra = {}; arrive(); } },
        { label: '10 more mins', act: () => {
          S.snoozes++;
          if (S.snoozes >= 2) return die('Melka killed you.', 'melka-angry');
          S.mins += 10;
          wake();
        } },
      ]);
    }

    function arrive() {
      S.mins += 25;
      view = 'market';
      say(['You arrive at the Christmas market.', 'It smells like pretzels, sugar and snow.'], main);
      startClock();
    }

    /* ---------- the clock ---------- */
    function startClock() { if (!clock) clock = setInterval(tick, 1000); }
    function stopClock() { clearInterval(clock); clock = 0; }

    function tick() {
      if (!S || mode !== 'main') return;
      const had = S.melkaHas;
      S.play++;
      S.mins++;
      if (!S.hands) S.warm -= 0.42;
      S.sleep -= 0.2;
      S.happy -= 0.13;
      if (S.warm < 25) S.health -= 0.5;
      if (S.sleep < 15) S.health -= 0.3;
      if (S.melkaHas === 'cocoa') {
        S.warm += 0.5;
        if (--S.cocoaLeft <= 0) { S.melkaHas = null; note('Melka finished her hot cocoa.'); }
      }
      if (S.melkaHas) S.heldFor++; else S.heldFor = 0;
      S.warm = clamp(S.warm); S.sleep = clamp(S.sleep); S.happy = clamp(S.happy); S.health = clamp(S.health);
      if (checkDead()) return;
      if (event()) return;
      if (S.melkaHas !== had) main(true); else drawStatus();
    }

    function checkDead() {
      if (S.warm <= 0) { die('You froze to death.', 'coby-sad'); return true; }
      if (S.health <= 0) { die('You ran out of health.', 'coby-sad'); return true; }
      if (S.sleep <= 0) { die('You fell asleep in the snow.', 'coby-sad'); return true; }
      if (S.happy <= 0) { die('Melka went home without you.', 'melka-angry'); return true; }
      return false;
    }

    /* ---------- the market menu ---------- */
    function allDone() { return Object.values(S.done).every(Boolean); }
    function allSeen() { return Object.values(S.seen).every(Boolean); }

    function main(fromTick) {
      view = 'market';
      if (!fromTick) S.extra = {};
      mode = 'main';
      const o = [];
      o.push({ label: 'Visit Hans’s stand', act: () => act(shop) });
      o.push(S.hands
        ? { label: 'Let go of Melka’s hand', act: () => act(() => { S.hands = false; main(); }) }
        : { label: 'Hold Melka’s hand', act: () => act(() => { S.hands = true; S.mins += 2; note('You hold hands. Warm fingers, cold noses.'); main(); }) });
      o.push({ label: 'Hug Melka', act: () => act(hug) });
      if (S.pretzels) o.push({ label: 'Eat a pretzel', act: () => act(eatPretzel) });
      if (S.cocoas) o.push({ label: 'Have a hot cocoa', act: () => act(haveCocoa) });
      if (S.cobyHasOrnament) o.push({ label: 'Let Melka hold the ornament', act: () => act(giveOrnament) });
      if (S.melkaHas === 'ornament') o.push({ label: 'Take the ornament back', act: () => act(() => {
        S.melkaHas = null; S.cobyHasOrnament = true; note('You take the ornament back.'); main();
      }) });
      if (!S.done.talk) o.push({ label: 'Talk about next Christmas', act: () => act(talk) });
      if (!S.done.snowball) o.push({ label: 'Have a snowball fight', act: () => act(snowball) });
      o.push({ label: 'Sit on a bench and rest', act: () => act(rest) });
      if (allDone() && allSeen()) o.push({ label: 'Kiss under the mistletoe', act: () => act(kiss) });

      text.innerHTML = '';
      text.appendChild(line(S.notes[0] || 'You are at the Christmas market. What will you do?', 'mkt-note'));
      const pick = choices(text, o, 'two');
      text.appendChild(prompt());
      onKey = (k) => pick(k) || k === 'Escape';
      draw();
    }

    // every choice made on the market: time passes, and a carried ornament might slip
    function act(fn) {
      if (mode !== 'main') return;
      mode = 'busy';
      S.notes = [];
      S.mins += 5;
      if (S.cobyHasOrnament && fn !== giveOrnament && Math.random() < 0.02) return dropOrnament();
      fn();
    }

    function dropOrnament() {
      S.cobyHasOrnament = false;
      S.done.ornament = false;
      S.happy = clamp(S.happy - 10);
      S.hands = false;
      S.extra = { broken: 58 };
      say(['Oh no! The ornament slips out of your hands', 'and shatters on the cobblestones.', 'You’ll have to buy another one.'], main);
    }

    function hug() {
      S.hands = false;
      const soon = S.play - S.lastHug < 20;
      S.lastHug = S.play;
      S.warm = clamp(S.warm + (soon ? 4 : 20));
      S.happy = clamp(S.happy + 4);
      S.extra = { hug: true };
      say(soon ? ['Another hug. Melka giggles.', 'Melka: You just hugged me, silly!'] : ['You wrap Melka up in a big hug.', 'You both warm right up.'], main);
    }

    function rest() {
      S.hands = false;
      S.mins += 20;
      S.sleep = clamp(S.sleep + 30);
      S.warm = clamp(S.warm - 10);
      if (checkDead()) return;
      say(['You sit on a bench and rest your feet.', 'Less sleepy, but the bench is cold.'], main);
    }

    function eatPretzel() {
      S.hands = false;
      ask('Who gets the pretzel?', [
        { label: 'You', act: () => pretzel('coby') },
        { label: 'Melka', act: () => pretzel('melka') },
        { label: 'Not yet', act: main },
      ]);
    }
    function pretzel(who) {
      S.pretzels--;
      S.health = clamp(S.health + 20);
      S.happy = clamp(S.happy + 5);
      S.extra = { item: 'pretzel' };
      if (who === 'coby') { S.done.pretzelCoby = true; say('You eat a warm, salty pretzel. Delicious.', main); }
      else { S.done.pretzelMelka = true; say(['Melka eats her pretzel in about four bites.', 'Melka: Mmm! So good.'], afterMelkaPretzel); }
    }

    // the horse comes right after Melka's first pretzel
    function afterMelkaPretzel() { if (S.seen.horse) main(); else horse(); }

    function haveCocoa() {
      S.hands = false;
      ask('Who gets the hot cocoa?', [
        { label: 'Give it to Melka', act: () => {
          S.cocoas--;
          if (S.melkaHas === 'ornament') { S.cobyHasOrnament = true; note('She hands you the ornament to hold.'); }
          S.melkaHas = 'cocoa'; S.cocoaLeft = 40; S.heldFor = 0;
          S.happy = clamp(S.happy + 6);
          say(['Melka wraps both hands around the mug.', 'Melka: Thank you!'], main);
        } },
        { label: 'Drink it yourself', act: () => {
          S.cocoas--;
          S.warm = clamp(S.warm + 22); S.sleep = clamp(S.sleep + 8);
          say('You drink the hot cocoa. Warm all the way down.', main);
        } },
        { label: 'Not yet', act: main },
      ]);
    }

    function giveOrnament() {
      S.hands = false;
      S.cobyHasOrnament = false;
      if (S.melkaHas === 'cocoa') { S.cocoas++; note('She hands you her cocoa... you save it for later.'); }
      S.melkaHas = 'ornament'; S.heldFor = 0;
      S.happy = clamp(S.happy + 15);
      say(['You let Melka hold the ornament.', 'Melka: It’s so pretty! I’ll be SO careful.'], main);
    }

    /* ---------- Hans's stand ---------- */
    function shop() {
      S.hands = false;
      mode = 'busy';
      let bill = 0, said = '';
      const leave = () => { buildGame(); main(); };
      function draw() {
        screen.className = 'mkt-screen mkt-shop';
        screen.innerHTML = '';
        const head = A.el('div', 'mkt-shophead');
        head.append(A.el('div', 'mkt-red'), line('Der Wintermarktstand von Hans', 'mkt-c'), line('December 2026', 'mkt-c'), A.el('div', 'mkt-red'));
        const body = A.el('div', 'mkt-shopbody');
        const hans = pic('hans', 'mkt-hans');
        const right = A.el('div', 'mkt-shopright');
        const items = ['pretzel', 'beer', 'cocoa', 'ornament'];
        const list = A.el('div', 'mkt-items');
        items.forEach((it, i) => {
          const b = A.el('button', 'mkt-choice mkt-item');
          b.type = 'button';
          b.append(A.el('span', 'mkt-num', (i + 1) + '.'), A.el('span', 'mkt-iname', ITEM_NAMES[it]), A.el('span', 'mkt-price', money(PRICES[it])));
          b.addEventListener('click', () => buy(it));
          list.appendChild(b);
        });
        const totals = A.el('div', 'mkt-totals');
        totals.append(A.el('div', 'mkt-red short'), row('Total bill:', money(bill)), row('Amount you have:', money(S.cents), 'gap'));
        right.append(list, totals);
        right.appendChild(line(said, 'mkt-said'));
        const q = prompt('Which item would you like to buy? ');
        const out = line('Press SPACE BAR to leave store', 'mkt-tap');
        out.addEventListener('click', leave);
        right.append(q, out);
        body.append(hans, right);
        screen.append(head, body);
      }
      function row(a, b, cls) {
        const r = A.el('div', 'mkt-trow' + (cls ? ' ' + cls : ''));
        r.append(A.el('span', '', a), A.el('span', '', b));
        return r;
      }
      function buy(it) {
        if (!pay(PRICES[it])) return;
        bill += PRICES[it];
        if (it === 'pretzel') { S.pretzels++; said = 'Hans: Ein Brezel, bitte schön!'; }
        if (it === 'cocoa') { S.cocoas++; said = 'Hans: Hot cocoa, nice and hot!'; }
        if (it === 'ornament') {
          if (S.cobyHasOrnament || S.melkaHas === 'ornament') { said = 'Hans: Another one? Lovely!'; }
          else { S.cobyHasOrnament = true; S.done.ornament = true; said = 'Hans: Careful, it is glass!'; }
        }
        if (it === 'beer') {
          S.beers++;
          if (S.beers >= 3) return die('You drank 3 beers.', 'beer');
          S.happy = clamp(S.happy + 10); S.warm = clamp(S.warm + 6); S.sleep = clamp(S.sleep - 30);
          said = S.beers === 1 ? 'You drink the beer. Getting sleepy...' : 'Second beer. Your eyes are SO heavy.';
          if (S.sleep <= 0) return die('You fell asleep at Hans’s stand.', 'beer');
        }
        draw();
      }
      draw();
      onKey = (k) => {
        if (k === 'Space' || k === 'Escape') { leave(); return true; }
        const n = parseInt(k, 10);
        if (n >= 1 && n <= 4) { buy(['pretzel', 'beer', 'cocoa', 'ornament'][n - 1]); return true; }
        return false;
      };
    }

    // pay or die trying
    function pay(c) {
      if (S.cents < c) { die('You ran out of money.', 'wallet'); return false; }
      S.cents -= c;
      return true;
    }

    /* ---------- the jobs ---------- */
    function talk() {
      if (S.happy < 50) {
        S.extra = { angry: true };
        return say(['You start talking about next Christmas...', 'but you’re too grumpy to sound excited.'], () => die('Melka said you don’t sound interested.', 'melka-angry'));
      }
      S.happy = clamp(S.happy + 10);
      S.mins += 15;
      S.done.talk = true;
      say([
        'Melka: Okay. OKAY. This time next year we’ll be MARRIED.',
        'Melka: Married, Coby! And maybe pregnant!! I’m so excited',
        'Melka: I can’t even stand still!',
      ], () => say(['You: And when it happens...', 'You: we’re getting Parky a little Santa hat.', 'Melka: YES. He’ll hate it. Perfect.'], main));
    }

    // snowball fight: Melka hides behind the tree, you throw when she peeks out
    function snowball() {
      S.hands = false;
      if (S.warm < 200 / 3) {
        view = 'snowball';
        S.extra = {};
        return say(['You run into the snow for a snowball fight,', 'but you were already too cold.'], () => die('You died of cold.', 'snowball'));
      }
      view = 'snowball';
      S.extra = {};
      mode = 'busy';
      say(['Snowball fight! Melka runs and hides behind the tree.', 'Throw when she peeks out. Hit her 3 times!'], fight);
    }
    function fight() {
      let hits = 0, out = false, busy = false, over = false;
      const x = S.extra;
      // the cold bites, fast, down to a third
      const chill = setInterval(() => {
        S.warm = Math.max(100 / 3, S.warm - 4);
        drawStatus();
        if (S.warm <= 100 / 3) clearInterval(chill);
      }, 120);
      timers.add(chill);
      text.innerHTML = '';
      const msg = line('Melka is hiding...', 'mkt-note');
      const btn = line('Press SPACE BAR to throw', 'mkt-hint mkt-tap');
      btn.addEventListener('click', throwBall);
      text.append(msg, line('Hits: 0 / 3', 'mkt-hits'), btn);
      onKey = (k) => { if (k === 'Space' || k === 'Enter') { throwBall(); return true; } return k === 'Escape'; };
      function peek() {
        if (over) return;
        out = true;
        x.peek = Math.random() < 0.5 ? 43 : 57;
        x.hit = false;
        drawScene();
        later(() => { if (over || busy) return; hide(); }, rand(900, 1400));
      }
      function hide() {
        out = false; x.peek = 0; drawScene();
        later(peek, rand(500, 1300));
      }
      function throwBall() {
        if (busy || over) return;
        busy = true;
        const target = x.peek || (Math.random() < 0.5 ? 43 : 57);
        const wasOut = out;
        const steps = [[50, 0, 14], [(50 + target) / 2, 18, 10], [target, 34, 7]];
        steps.forEach((s, i) => later(() => { x.ball = s; drawScene(); }, i * 120));
        later(() => {
          x.ball = null;
          if (wasOut && out) {
            hits++;
            x.hit = true;
            text.children[1].textContent = 'Hits: ' + hits + ' / 3';
            msg.textContent = ['Got her!', 'Another hit!', 'Direct hit!'][hits - 1];
            drawScene();
            if (hits >= 3) { over = true; return later(win, 900); }
            later(() => { busy = false; hide(); }, 600);
          } else {
            msg.textContent = 'Missed!';
            drawScene();
            busy = false;
          }
        }, 380);
      }
      function win() {
        clearInterval(chill);
        S.warm = Math.max(S.warm, 100 / 3);
        S.done.snowball = true;
        S.happy = clamp(S.happy + 12);
        S.mins += 20;
        S.extra = { peek: 43 };
        say(['Melka surrenders, covered in snow and laughing.', 'Melka: Okay okay, you win! I’m freezing!'], () => (S.seen.cat ? main() : cat()));
      }
      later(peek, 800);
    }

    /* ---------- things that happen ---------- */
    function event() {
      const p = S.play;
      // once the jobs are done, hurry up whatever hasn't happened yet
      if (allDone() && !S.seen.band) S.at.band = Math.min(S.at.band, p + 4);
      if (allDone() && !S.seen.reindeer) S.at.reindeer = Math.min(S.at.reindeer, p + 4);

      if (!S.seen.cat && S.catBack != null && p >= S.catBack) { cat(); return true; }
      if (!S.seen.reindeer && p >= S.at.reindeer) { reindeer(); return true; }
      if (!S.seen.band && p >= S.at.band) { band(); return true; }
      if (p >= S.nextAsk) {
        const q = nextAsk();
        S.nextAsk = p + (FAST ? 10 : rand(32, 46));
        if (q) { q(); return true; }
      }
      if (allDone() && allSeen() && !S.mistletoeTold) {
        S.mistletoeTold = true;
        mode = 'busy';
        say(['Melka grabs your sleeve and points up.', 'There’s mistletoe hanging over Hans’s stand...'], main);
        return true;
      }
      return false;
    }

    function horse() {
      view = 'market';
      S.seen.horse = true;
      S.hands = false;
      mode = 'busy';
      S.extra = { horse: 108 };
      draw();
      later(() => {
        S.extra = { horse: 78, scared: true };
        if (S.melkaHas === 'cocoa') {
          S.melkaHas = null;
          S.health = clamp(S.health - 35); S.happy = clamp(S.happy - 35);
          say(['A HORSE clops through the market!', 'Melka screams and drops her hot cocoa all over herself.'], after);
        } else if (S.melkaHas === 'ornament') {
          S.melkaHas = null; S.done.ornament = false;
          S.happy = clamp(S.happy - 25);
          S.extra.broken = 36;
          say(['A HORSE clops through the market!', 'Melka jumps and the ornament smashes on the ground.', 'You’ll need a new one.'], after);
        } else {
          S.happy = clamp(S.happy - 8);
          say(['A HORSE clops through the market!', 'Melka hides behind you until it’s gone.'], after);
        }
      }, 700);
      function after() { if (!checkDead()) main(); }
    }

    function cat() {
      view = 'market';
      S.seen.cat = true;
      S.hands = false;
      S.extra = { cat: 'sit' };
      const pet = (who, lines) => () => {
        S.happy = 100;
        if (who !== 'both') { S.extra = { cat: who }; return say(lines, main); }
        // both: one at a time, so there's only ever one cat
        S.extra = { cat: 'coby' };
        say(lines, main);
        later(() => { if (S.extra.cat === 'coby') { S.extra.cat = 'melka'; drawScene(); } }, 1600);
      };
      ask(S.catBack != null ? 'The ginger cat is back! What do you do?' : 'A ginger cat trots up to say hello! What do you do?', [
        { label: 'You pet the cat', act: pet('coby', ['You give the cat a good scratch behind the ears.', 'Happiness completely restored!']) },
        { label: 'Melka pets the cat', act: pet('melka', ['Melka: Hiii baby! Who’s a good kitty!', 'Happiness completely restored!']) },
        { label: 'You both pet the cat', act: pet('both', ['You both pet the cat. It purrs like an engine.', 'Happiness completely restored!']) },
        // leaving it isn't the end: everything has to be seen in one run, so it comes back a little later
        { label: 'Leave it be', act: () => {
          S.extra = {};
          S.seen.cat = false;
          S.catBack = S.play + (FAST ? 8 : 20);
          say('The cat wanders off into the crowd... for now.', main);
        } },
      ]);
    }

    function band() {
      S.seen.band = true;
      view = 'band';
      S.extra = { step: 0 };
      S.happy = clamp(S.happy + 12);
      S.warm = clamp(S.warm + 8);
      S.sleep = clamp(S.sleep + 5);
      S.mins += 15;
      const dance = setInterval(() => { S.extra.step++; drawScene(); }, 450);
      timers.add(dance);
      say(['An oompah band starts playing by the Christmas tree!', 'Everyone claps along. You feel a little warmer and happier.'], () => {
        clearInterval(dance);
        say('A dancer grabs your arm and pulls you in to slap dance with him!', slapDance);
      });
    }

    // The slap dance: he lifts a knee and slaps that shoe. Press the arrow for the side the slap is on.
    // dance-2 slaps on the right of the picture, dance-3 on the left.
    function slapDance() {
      const BEATS = 8, NEED = 6;
      const x = S.extra = { step: 0, pose: 'dance-1' };
      let beat = 0, hits = 0, want = null, answered = true;
      text.innerHTML = '';
      const msg = line('Watch his feet...', 'mkt-note');
      const score = line('Slaps: 0  (get ' + NEED + ' of ' + BEATS + ')');
      const keys = A.el('div', 'mkt-arrows');
      const lb = A.el('button', 'mkt-choice', '\u2190 Left');
      const rb = A.el('button', 'mkt-choice', 'Right \u2192');
      lb.type = rb.type = 'button';
      lb.addEventListener('click', () => press('L'));
      rb.addEventListener('click', () => press('R'));
      keys.append(lb, rb);
      text.append(msg, score, keys, line('Press \u2190 or \u2192 when he slaps that side', 'mkt-hint'));
      onKey = (k) => {
        if (k === 'ArrowLeft') { press('L'); return true; }
        if (k === 'ArrowRight') { press('R'); return true; }
        return k === 'Escape' || k === 'Space';
      };
      drawScene();
      function press(side) {
        if (answered) return;
        answered = true;
        if (side === want) { hits++; msg.textContent = ['Slap!', 'Nice!', 'Ja!', 'Wunderbar!'][hits % 4]; }
        else msg.textContent = 'Wrong foot!';
        score.textContent = 'Slaps: ' + hits + '  (get ' + NEED + ' of ' + BEATS + ')';
      }
      function next() {
        if (!answered) msg.textContent = 'Too slow!';
        if (beat >= BEATS) return finish();
        beat++;
        want = Math.random() < 0.5 ? 'L' : 'R';
        answered = false;
        x.pose = want === 'L' ? 'dance-3' : 'dance-2';
        drawScene();
        later(() => { x.pose = 'dance-1'; drawScene(); }, 850);
        later(next, rand(1250, 1650));
      }
      function finish() {
        x.pose = 'dance-1';
        if (hits >= NEED) {
          S.happy = clamp(S.happy + 15); S.warm = clamp(S.warm + 10);
          say(['You nailed the slap dance! The whole market cheers.', 'Melka: COBY. That was amazing!'], main);
        } else {
          S.happy = clamp(S.happy + 4);
          say(['The dancer laughs and pats you on the back.', 'Melka: I loved it anyway!'], main);
        }
      }
      later(next, 1000);
    }

    // Melka drags you to the reindeer pen. Always happens, there's no saying no.
    function reindeer() {
      S.seen.reindeer = true;
      S.hands = false;
      mode = 'busy';
      view = 'market';
      S.extra = {};
      ask('Melka: COBY. The REINDEER are here!! Can we go see them?!', [
        { label: 'Yes!', act: go },
        { label: 'Maybe later', act: () => say(['Melka: Nope! We’re going.', 'She drags you across the market by the sleeve.'], go) },
      ]);
      function go() {
        view = 'reindeer';
        S.extra = {};
        S.happy = clamp(S.happy + 10);
        S.warm = clamp(S.warm - 5);
        S.mins += 30;
        say(['You walk over to the reindeer pen.', 'Melka: They’re SO fluffy. Look at his little bells!'], feedReindeer);
      }
    }

    // Feeding the reindeer: they stand up and lie down on their own. Feed one while it's standing;
    // poke one that's resting and it snorts at you. Three feeds and Melka is over the moon.
    function feedReindeer() {
      const NEED = 3;
      const STAND = ['reindeer', 'reindeer-walk', 'reindeer'];
      const deer = [0, 1, 2].map((i) => ({ up: i === 1 ? null : STAND[i], say: '' }));
      const x = S.extra = { deer };
      let fed = 0, over = false;
      text.innerHTML = '';
      const msg = line('Melka: Can we feed them? Pleeease?', 'mkt-melka');
      const score = line('Fed: 0 / ' + NEED);
      text.append(msg, score);
      const pick = choices(text, ['the left reindeer', 'the middle reindeer', 'the right reindeer']
        .map((n, i) => ({ label: 'Feed ' + n, act: () => feed(i) })));
      text.appendChild(line('Only feed them while they\u2019re standing up!', 'mkt-hint'));
      onKey = (k) => pick(k) || k === 'Escape' || k === 'Space';
      x.feed = feed;
      drawScene();
      // each reindeer gets up or lies down every second or two, on its own
      deer.forEach((d, i) => {
        const flip = () => {
          if (over) return;
          d.up = d.up ? null : STAND[i];
          d.say = '';
          drawScene();
          later(flip, rand(d.up ? 1300 : 1100, d.up ? 2300 : 2600));
        };
        later(flip, rand(900, 2200));
      });
      function feed(i) {
        if (over) return;
        const d = deer[i];
        if (d.up) {
          fed++;
          d.say = 'Munch!';
          msg.textContent = ['Melka: He ate it! Good boy!', 'Melka: Look at his little nose!', 'Melka: They love you!'][fed - 1] || 'Munch!';
          score.textContent = 'Fed: ' + fed + ' / ' + NEED;
          if (fed >= NEED) {
            over = true;
            S.happy = clamp(S.happy + 15);
            drawScene();
            return later(() => say(['All the reindeer are fed and happy.', 'Melka: Best. Day. EVER.'], main), 900);
          }
        } else {
          d.say = 'Snort!';
          msg.textContent = 'Melka: Shh, that one\u2019s sleeping!';
          S.happy = clamp(S.happy - 2);
        }
        drawScene();
      }
    }

    // Melka asks for something
    function nextAsk() {
      if (!S.cobyHasOrnament && S.melkaHas !== 'ornament') S.asks = S.asks.filter((a) => a !== 'ornament');
      else if (!S.asked.has('ornament') && !S.asks.includes('ornament')) S.asks.unshift('ornament');
      let q = S.asks.shift();
      if (!q) {
        const pool = ['cocoa', 'pretzel', 'hug', 'snowmen', 'mulled'].filter((a) => a !== S.lastAsk && !(a === 'mulled' && S.asked.has('mulled')));
        q = pool[Math.floor(Math.random() * pool.length)];
      }
      if (q === 'ornament' && !S.cobyHasOrnament) return null;
      if (q === 'cocoa' && S.melkaHas === 'cocoa') q = 'hug';
      S.lastAsk = q;
      S.asked.add(q);
      S.hands = q === 'hug' ? false : S.hands;
      return ASKS[q];
    }
    const no = (n, lines) => () => {
      S.happy = clamp(S.happy - n);
      S.extra = { angry: true };
      say(lines || 'Melka pouts.', () => { if (!checkDead()) main(); });
    };
    const ASKS = {
      cocoa: () => ask(S.asked.has('cocoa-yes') ? 'Melka: Can I have more hot chocolate?' : 'Melka: Can I have a hot chocolate? Pleeease?', [
        { label: 'Yes (' + money(PRICES.cocoa) + ')', act: () => {
          if (!pay(PRICES.cocoa)) return;
          S.asked.add('cocoa-yes');
          if (S.melkaHas === 'ornament') { S.cobyHasOrnament = true; note('She hands you the ornament to hold.'); }
          S.melkaHas = 'cocoa'; S.cocoaLeft = 40; S.heldFor = 0;
          S.happy = clamp(S.happy + 8);
          say('Melka: Yay! Thank you!', main);
        } },
        { label: 'No', act: no(12, 'Melka: Fine. I’ll just be cold, then.') },
      ]),
      mulled: () => ask('Melka: Can I try the mulled wine?', [
        { label: 'Yes (' + money(MULLED) + ')', act: () => {
          if (!pay(MULLED)) return;
          S.happy = clamp(S.happy - 30);
          S.extra = { angry: true };
          say(['Melka takes one sip.', 'Melka: This is disgusting.'], () => { if (!checkDead()) main(); });
        } },
        { label: 'No', act: no(6) },
      ]),
      ornament: () => ask('Melka: Can I hold the ornament?', [
        { label: 'Yes', act: giveOrnament },
        { label: 'No', act: no(10, 'Melka: I wasn’t going to drop it...') },
      ]),
      pretzel: () => ask('Melka: Can we get another pretzel?', [
        { label: 'Yes (' + money(PRICES.pretzel) + ')', act: () => {
          if (!pay(PRICES.pretzel)) return;
          S.health = clamp(S.health + 10); S.happy = clamp(S.happy + 8);
          S.done.pretzelMelka = true;
          S.extra = { item: 'pretzel' };
          say('Melka: Best. Pretzel. Ever.', afterMelkaPretzel);
        } },
        { label: 'No', act: no(8) },
      ]),
      hug: () => ask('Melka: I’m freezing... hug?', [
        { label: 'Yes', act: hug },
        { label: 'No', act: no(10, 'Melka: Wow. Okay.') },
      ]),
      snowmen: () => ask('Melka: Can we go look at the snowmen?', [
        { label: 'Yes', act: () => {
          view = 'snowmen';
          S.extra = {};
          S.happy = clamp(S.happy + 8);
          S.mins += 15;
          say('Melka: That one has a little scarf! I love him.', main);
        } },
        { label: 'No', act: no(5) },
      ]),
    };

    /* ---------- endings ---------- */
    function die(reason, sprite) {
      stopClock();
      clearLater();
      mode = 'off';
      screen.className = 'mkt-screen mkt-dead';
      screen.innerHTML = '';
      const box = A.el('div', 'mkt-deadbox');
      box.append(A.el('div', 'mkt-youdie', 'YOU DIE'));
      if (sprite) box.appendChild(pic(sprite, 'mkt-deadpic'));
      box.append(line(reason, 'mkt-c'));
      const back = line('Press SPACE BAR to go back to the menu', 'mkt-hint mkt-tap mkt-c');
      back.addEventListener('click', titleScreen);
      box.appendChild(back);
      screen.appendChild(box);
      onKey = (k) => { if (k === 'Space' || k === 'Enter' || k === 'Escape') { titleScreen(); return true; } return false; };
    }

    function kiss() {
      stopClock();
      mode = 'busy';
      view = 'kiss';
      S.hands = false;
      S.extra = { kiss: 1 };
      text.innerHTML = '';
      text.appendChild(line('You stand together under the mistletoe...', 'mkt-note'));
      onKey = (k) => k === 'Escape' || k === 'Space';
      draw();
      [2, 3, 4].forEach((f, i) => later(() => { S.extra.kiss = f; drawScene(); }, 900 * (i + 1)));
      later(() => {
        text.innerHTML = '';
        text.append(line('THE END', 'mkt-theend'), line('Merry Christmas, Coby.', 'mkt-c'));
        const back = line('Press SPACE BAR to go back to the menu', 'mkt-hint mkt-tap mkt-c');
        back.addEventListener('click', titleScreen);
        text.appendChild(back);
        onKey = (k) => { if (k === 'Space' || k === 'Enter' || k === 'Escape') { titleScreen(); return true; } return false; };
      }, 900 * 3 + 1400);
    }

    titleScreen();

    return () => {
      stopClock();
      clearLater();
      removeEventListener('keydown', keydown, true);
    };
  },
});
