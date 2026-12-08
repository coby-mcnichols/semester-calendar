/* Day 9: Parky's snowman, back in the snowy village.
   A story like door 2: click (or Space/Enter) moves on. Habbi runs in, runs in
   little circles, makes a snowball, knocks the snowman's head onto Parky, and
   the two of them have a snowball fight. Reuses door 2's stage and dialogue box. */
Advent.day(10, {
  title: 'Day 10 · The Snowman',
  wide: true,
  mount(root, A) {
    const P = 'Parky', H = 'Habbi';
    const DIR = 'assets/advent/door9/';
    const SPRITE = (n) => DIR + n + '.png?v=2';
    // ms per letter: Habbi talks slower than Parky
    const PACE = { parky: 24, habbi: 40 };

    // mood: [resting pose, talking pose]. No talking pose means a little bob instead.
    const MOODS = {
      parky: {
        calm: ['parky-neutral', 'parky-open'],
        wonder: ['parky-tilt', null],
        angry: ['parky-angry', 'parky-angry-open'],
        snowmad: ['parky-snow-shout', 'parky-snow-smirk'],
        snowcalm: ['parky-snow-smirk', null],
        cuddle: ['parky-snow-smirk2', null],
      },
      habbi: {
        happy: ['habbi-excited', 'habbi-open'],
        panic: ['habbi-shock', 'habbi-open'],
        shock: ['habbi-shock', null],
        tilt: ['habbi-tilt', null],
        reach: ['habbi-reach', null],
        snow: ['habbi-snow-look', 'habbi-snow-open'],
      },
    };

    /* ---------- build the stage ---------- */
    const stage = A.el('div', 'village snowday');
    stage.tabIndex = 0;
    const bg = A.el('img', 'vbg');
    bg.src = 'assets/advent/village.webp';
    bg.alt = '';
    const parky = A.el('div', 'vcat parky');
    const habbi = A.el('div', 'vcat habbi flip');
    const pImg = A.el('img'), hImg = A.el('img');
    pImg.alt = 'Parky'; hImg.alt = 'Habbi';
    parky.appendChild(pImg); habbi.appendChild(hImg);
    const cats = { parky, habbi }, imgs = { parky: pImg, habbi: hImg };

    const man = A.el('div', 's9man');
    const manWhole = A.el('img', 'whole'), manBody = A.el('img', 'headless');
    manWhole.src = SPRITE('snowman'); manBody.src = SPRITE('snowman-headless');
    manWhole.alt = 'A snowman'; manBody.alt = '';
    man.append(manWhole, manBody);

    const box = A.el('div', 'vbox');
    const name = A.el('div', 'vname');
    const inner = A.el('div', 'vinner');
    const text = A.el('p', 'vtext');
    const hint = A.el('div', 'vhint', 'click ▸');
    inner.append(text, hint);
    box.append(name, inner);
    stage.append(bg, man, parky, habbi, box);
    root.appendChild(stage);

    // Preload every picture so swaps never flash.
    ['parky-neutral', 'parky-open', 'parky-tilt', 'parky-angry', 'parky-angry-open',
      'parky-snow-shout', 'parky-snow-smirk', 'parky-snow-smirk2',
      'habbi-excited', 'habbi-open', 'habbi-shock', 'habbi-tilt', 'habbi-reach',
      'habbi-run1', 'habbi-run2', 'habbi-snow-look', 'habbi-snow-wave', 'habbi-snow-open', 'snowball',
    ].forEach((n) => { new Image().src = SPRITE(n); });

    const mood = { parky: 'calm', habbi: 'happy' };
    const setPose = (cat, p) => { imgs[cat].src = SPRITE(p); };
    function setMood(cat, m) { mood[cat] = m; setPose(cat, MOODS[cat][m][0]); }
    setMood('parky', 'calm');
    setPose('habbi', 'habbi-run1');

    let alive = true;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    function retrigger(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }
    const hop = (cat) => retrigger(cats[cat], 'hop');

    /* ---------- where things are, in % of the stage ---------- */
    // fx, fy: a point on the element as fractions of its box.
    function pt(node, fx, fy) {
      const s = stage.getBoundingClientRect(), r = node.getBoundingClientRect();
      return {
        x: (r.left - s.left + r.width * fx) / s.width * 100,
        y: (r.top - s.top + r.height * fy) / s.height * 100,
      };
    }
    // Paw points on the 440x520 sprite canvas (Habbi is mirrored, so his are flipped).
    const habbiPaw = (pose) => pose === 'reach' ? pt(habbi, 0.2, 0.47) : pt(habbi, 0.15, 0.6);
    const parkyPaw = () => pt(parky, 0.9, 0.62);

    /* ---------- Habbi running about ---------- */
    let hx = 108;       // his left edge, % of the stage
    const HOME = 64;
    let runRaf = 0, circling = false;
    habbi.style.left = hx + '%';

    function runFrames(now) {
      setPose('habbi', Math.floor(now / 110) % 2 ? 'habbi-run2' : 'habbi-run1');
    }
    // Run in a straight line to x, facing the way he's going.
    function runTo(to, speed) {
      speed = speed || 0.05;   // % per ms
      return new Promise((resolve) => {
        let last = 0;
        habbi.classList.toggle('flip', to < hx);
        function step(now) {
          if (!alive) return resolve();
          const dt = Math.min(50, now - (last || now));
          last = now;
          const d = to - hx;
          hx += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
          habbi.style.left = hx + '%';
          runFrames(now);
          if (Math.abs(to - hx) < 0.01) { runRaf = 0; habbi.classList.add('flip'); resolve(); return; }
          runRaf = requestAnimationFrame(step);
        }
        runRaf = requestAnimationFrame(step);
      });
    }
    // Little laps around his spot until stopCircles().
    function startCircles() {
      circling = true;
      const t0 = performance.now();
      function step(now) {
        if (!alive || !circling) return;
        const a = (now - t0) / 1000 * Math.PI * 2.2;
        const nx = HOME + Math.sin(a) * 6;
        habbi.classList.toggle('flip', Math.cos(a) < 0);
        hx = nx;
        habbi.style.left = hx + '%';
        habbi.style.translate = '0 ' + (Math.cos(a + Math.PI / 2) * 1.2).toFixed(2) + 'cqw';
        habbi.style.zIndex = Math.sin(a) > 0 ? 4 : 2;
        runFrames(now);
        runRaf = requestAnimationFrame(step);
      }
      runRaf = requestAnimationFrame(step);
    }
    async function stopCircles() {
      circling = false;
      cancelAnimationFrame(runRaf);
      habbi.style.translate = '';
      habbi.style.zIndex = '';
      await runTo(HOME, 0.04);
    }

    /* ---------- typing ---------- */
    let typing = null;
    function say(who, line, m, pace) {
      if (typing) typing.finish();
      const cat = who === P ? 'parky' : 'habbi';
      if (m) setMood(cat, m);
      const [rest, open] = MOODS[cat][mood[cat]];
      name.textContent = who;
      name.className = 'vname ' + cat;
      box.classList.add('typing');
      text.textContent = '';
      let i = 0, flap = 0;
      const moving = cat === 'habbi' && (circling || runRaf);
      return new Promise((resolve) => {
        const t = setInterval(() => {
          i++;
          text.textContent = line.slice(0, i);
          if (!moving && i % 3 === 0) {
            if (open) { flap ^= 1; setPose(cat, flap ? open : rest); } else if (i % 9 === 0) retrigger(cats[cat], 'bob');
          }
          if (i >= line.length) typing.finish();
        }, pace || PACE[cat]);
        typing = {
          finish() {
            clearInterval(t);
            text.textContent = line;
            box.classList.remove('typing');
            if (!moving) setPose(cat, rest);
            typing = null;
            resolve();
          },
        };
      });
    }
    function hush() { name.textContent = ''; text.textContent = ''; box.classList.add('typing'); }

    /* ---------- moving on ---------- */
    let waiting = null;
    const next = () => new Promise((r) => { waiting = r; });
    function advance() {
      if (typing) { typing.finish(); return; }
      if (waiting) { const w = waiting; waiting = null; w(); }
    }
    stage.addEventListener('click', advance);
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); advance(); }
    };
    document.addEventListener('keydown', onKey);
    async function line(who, m, words, pace) {
      await say(who, words, m, pace);
      if (alive) await next();
    }

    /* ---------- snow ---------- */
    // A snowball flying from a to b in an arc; resolves when it lands.
    function fling(a, b, ms, lift) {
      const ball = A.el('img', 's9ball');
      ball.src = SPRITE('snowball');
      ball.alt = '';
      stage.appendChild(ball);
      const frames = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        frames.push({
          left: (a.x + (b.x - a.x) * t) + '%',
          top: (a.y + (b.y - a.y) * t - lift * 4 * t * (1 - t)) + '%',
          rotate: (t * 540) + 'deg',
        });
      }
      const anim = ball.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' });
      return anim.finished.catch(() => {}).then(() => ball.remove());
    }
    // A burst of snow flecks at p.
    function puff(p, n, spread) {
      for (let k = 0; k < n; k++) {
        const f = A.el('div', 's9fx');
        const size = 0.8 + Math.random() * 1.6;
        f.style.width = f.style.height = size + 'cqw';
        f.style.left = p.x + '%'; f.style.top = p.y + '%';
        stage.appendChild(f);
        const ang = Math.random() * Math.PI * 2, dist = spread * (0.4 + Math.random() * 0.6);
        f.animate([
          { transform: 'translate(0,0)', opacity: 1 },
          { transform: `translate(${Math.cos(ang) * dist}cqw, ${Math.sin(ang) * dist + 2}cqw)`, opacity: 0 },
        ], { duration: 450 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' })
          .finished.catch(() => {}).then(() => f.remove());
      }
    }
    // The snowman's head bursts into flecks that rain down onto Parky.
    function headRain(from) {
      for (let k = 0; k < 26; k++) {
        const f = A.el('div', 's9fx');
        const size = 1 + Math.random() * 2.2;
        f.style.width = f.style.height = size + 'cqw';
        f.style.left = from.x + '%'; f.style.top = from.y + '%';
        stage.appendChild(f);
        const to = pt(parky, 0.25 + Math.random() * 0.6, 0.3 + Math.random() * 0.4);
        const dx = to.x - from.x, dy = to.y - from.y, lift = 8 + Math.random() * 10;
        const frames = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          frames.push({ left: (from.x + dx * t) + '%', top: (from.y + dy * t - lift * 4 * t * (1 - t)) + '%', opacity: t < 0.85 ? 1 : 0 });
        }
        f.animate(frames, { duration: 380 + Math.random() * 260, delay: Math.random() * 90, easing: 'ease-in', fill: 'forwards' })
          .finished.catch(() => {}).then(() => f.remove());
      }
    }
    function laugh(cat, words) {
      const p = pt(cats[cat], 0.5, 0.05);
      const l = A.el('div', 's9laugh', words);
      l.style.left = p.x + '%'; l.style.top = p.y + '%';
      stage.appendChild(l);
      l.animate([
        { transform: 'translateY(0) rotate(-4deg)', opacity: 0 },
        { transform: 'translateY(-1.5cqw) rotate(3deg)', opacity: 1, offset: 0.2 },
        { transform: 'translateY(-5cqw) rotate(-3deg)', opacity: 0 },
      ], { duration: 1000, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => l.remove());
    }

    /* ---------- the snowball fight: about five seconds, very fast ---------- */
    async function fight() {
      const SNOWY = {
        parky: { rest: 'parky-snow-shout', throw: 'parky-snow-smirk2' },
        habbi: { rest: 'habbi-snow-look', throw: 'habbi-snow-wave' },
      };
      let habbiSnowy = false;
      const restOf = (cat) => (cat === 'habbi' && !habbiSnowy ? 'habbi-tilt' : SNOWY[cat].rest);
      const throwOf = (cat) => (cat === 'habbi' && !habbiSnowy ? 'habbi-reach' : SNOWY[cat].throw);
      say(H, 'HAHAHAHAHA!', null, 30);
      const t0 = performance.now();
      let turn = 'habbi', shots = 0, laughs = 0;
      const flying = [];
      while (alive && performance.now() - t0 < 5000) {
        const from = turn, to = turn === 'habbi' ? 'parky' : 'habbi';
        setPose(from, throwOf(from));
        hop(from);
        const a = from === 'habbi' ? (habbiSnowy ? habbiPaw('wave') : habbiPaw('reach')) : parkyPaw();
        const b = pt(cats[to], 0.35 + Math.random() * 0.3, 0.35 + Math.random() * 0.3);
        flying.push(fling(a, b, 300 + Math.random() * 120, 10 + Math.random() * 10).then(() => {
          if (!alive) return;
          puff(b, 9, 4);
          retrigger(cats[to], 'hit');
          if (to === 'habbi') habbiSnowy = true;
          setPose(to, restOf(to));
        }));
        setTimeout(() => { if (alive) setPose(from, restOf(from)); }, 160);
        if (shots % 3 === 1) laugh(from, ['HAHA!', 'HAHAHA!', 'AHAHA!', 'HEHE!'][laughs++ % 4]);
        if (shots === 7) say(P, 'AHAHAHAHHA!');
        shots++;
        // mostly take turns, sometimes the same cat throws twice in a row
        if (Math.random() < 0.75) turn = to;
        await wait(190 + Math.random() * 120);
      }
      await Promise.all(flying);
      if (typing) typing.finish();
      habbiSnowy = true;
      setPose('habbi', SNOWY.habbi.rest);
      setPose('parky', SNOWY.parky.rest);
      await wait(400);
    }

    /* ---------- the story ---------- */
    async function play() {
      await line(P, 'calm', 'I love being all fluffy. The weather is nice, I contrast the snow, and I’m all pretty.');
      if (!alive) return;
      await line(P, 'wonder', 'Uh oh…. I hear something.');
      if (!alive) return;

      hush();
      await runTo(HOME);
      if (!alive) return;
      setMood('habbi', 'panic');
      hop('habbi');
      await line(H, 'panic', 'BROTHER! IT’S TERRIBLE! I THREW UP! I’M COLD! I’M WET!');
      if (!alive) return;
      await line(P, 'angry', 'I had peace! Brother, please calm down.');
      if (!alive) return;

      startCircles();
      await line(H, null, 'Cold paws cold paws cold paws cold paws!');
      if (!alive) return;
      await line(P, 'angry', 'Then do something! Play, warm yourself up!');
      if (!alive) return;
      await stopCircles();
      if (!alive) return;

      setMood('habbi', 'shock');
      hop('habbi');
      await line(H, 'shock', 'Like… with a toy?');
      if (!alive) return;
      await line(P, 'calm', 'Yes, Habbakkuk.');
      if (!alive) return;
      hop('habbi');
      await line(H, 'happy', 'OKAY! If you’re making a toy doll… I’ll make a ball!');
      if (!alive) return;

      // He makes a snowball.
      setMood('habbi', 'reach');
      hop('habbi');
      const held = A.el('img', 's9ball held');
      held.src = SPRITE('snowball');
      held.alt = 'a snowball';
      const paw = habbiPaw('reach');
      held.style.left = paw.x + '%';
      held.style.top = (paw.y - 1) + '%';
      stage.appendChild(held);
      await line(H, 'reach', 'And I’ll throw it and catch it!');
      if (!alive) return;

      // ...right at the snowman's head.
      hush();
      held.remove();
      hop('habbi');
      const head = pt(man, 0.5, 0.3);
      await fling({ x: paw.x, y: paw.y - 1 }, head, 520, 14);
      if (!alive) return;
      man.classList.add('popped');
      puff(head, 14, 5);
      headRain(head);
      await wait(330);
      if (!alive) return;
      setMood('parky', 'snowmad');
      retrigger(parky, 'hit');
      puff(pt(parky, 0.5, 0.3), 10, 4);
      setMood('habbi', 'tilt');
      await wait(450);
      if (!alive) return;

      await line(P, 'snowmad', 'HABBI! THAT WAS SO DUMB! NOW I’M FREEZING!', 60);
      if (!alive) return;
      await line(H, 'tilt', 'PlAy ThEn');
      if (!alive) return;

      hush();
      await fight();
      if (!alive) return;

      await line(P, 'snowcalm', 'I’m going to lay down and warm up by the fire. This was fun, wanna join me?');
      if (!alive) return;
      await line(H, 'snow', 'Butt to butt cuddles?');
      if (!alive) return;
      await say(P, 'Butt to butt cuddles.', 'cuddle');
      if (!alive) return;
      for (const cat of ['parky', 'habbi']) {
        const p = pt(cats[cat], 0.5, 0.05);
        const h = A.el('div', 's9heart', '♥');
        h.style.left = p.x + '%'; h.style.top = p.y + '%';
        h.style.color = '#e0607a';
        stage.appendChild(h);
        h.animate([{ transform: 'translateY(1cqw) scale(.4)', opacity: 0 }, { transform: 'translateY(-1cqw) scale(1.1)', opacity: 1, offset: 0.35 }, { transform: 'translateY(-3cqw) scale(1)', opacity: 1 }],
          { duration: 1400, easing: 'ease-out', fill: 'forwards' });
      }
      await next();
      if (!alive) return;
      A.close();
    }

    setTimeout(() => stage.focus(), 50);
    play();

    return () => {
      alive = false;
      circling = false;
      cancelAnimationFrame(runRaf);
      document.removeEventListener('keydown', onKey);
      if (typing) typing.finish();
    };
  },
});
