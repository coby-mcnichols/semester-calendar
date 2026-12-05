/* Day 2: Habbi's first Christmas, in the snowy village.
   Click (or Space/Enter) moves on. Parky's explanation has a blank in each line:
   the player picks how it ends, then Parky reads the finished line. */
Advent.day(2, {
  title: 'Day 2 · Habbi’s First Christmas',
  wide: true,
  mount(root, A) {
    const P = 'Parky', H = 'Habbi';
    const SPRITE = (cat, pose) => 'assets/advent/xmas/' + cat + '-' + pose + '.png?v=2';

    // run: Habbi starts zooming back and forth (and never stops).
    // blank: the start of the line, the two endings to choose from, and how the line ends.
    const SCRIPT = [
      { run: true, say: [H, "It's so pretty Parky, it's so cool!!! So many lights! So many trees to bite! Let's go let's go!!"] },
      { run: true, say: [P, 'Oh Habbi! You’re so silly.'] },
      { say: [P, 'Wait… Habbi, is this your first Christmas?'] },
      { hop: 'habbi', say: [H, "Yes!!! What's Christmas!?"] },
      { blank: ['Once a year, humans invite a strange bearded man into their homes to deliver', ['cardboard boxes', 'suspiciously acquired objects'], '.'] },
      { blank: ['They bring an enormous tree indoors, cover it in shiny objects and balls, and expect us to', ['not get caught hiding in it', 'not commit several festive felonies'], '.'] },
      { blank: ['Everyone gets excited about something called “Christmas spirit”, which I assume is', ['the smell of tuna', 'a hallucination caused by the cold'], '.'] },
      { blank: ['Humans spend hours wrapping presents when they could simply leave the', ['cardboard boxes', 'sacrificial wrapping paper'], 'out for me.'] },
      { blank: ['There’s a magical reindeer with a glowing nose, which sounds like a terrible case of', ['hay fever', 'an unfortunate laser pointer incident'], '.'] },
      { blank: ['And apparently, Christmas is about love, family and giving, although I personally believe it’s about', ['stealing the turkey', 'hiding from tiny humans'], '.'] },
      { hop: 'habbi', say: [H, "Boxes!?!??! Food!?!? People!?!??! I'm so excited!!!!!"] },
    ];

    /* ---------- build the stage ---------- */
    const stage = A.el('div', 'village');
    stage.tabIndex = 0;
    const bg = A.el('img', 'vbg');
    bg.src = 'assets/advent/village.webp';
    bg.alt = '';
    const parky = A.el('div', 'vcat parky');
    const habbi = A.el('div', 'vcat habbi');
    const pImg = A.el('img'), hImg = A.el('img');
    pImg.alt = 'Parky'; hImg.alt = 'Habbi';
    parky.appendChild(pImg); habbi.appendChild(hImg);

    const box = A.el('div', 'vbox');
    const name = A.el('div', 'vname');
    const inner = A.el('div', 'vinner');
    const text = A.el('p', 'vtext');
    const hint = A.el('div', 'vhint', 'click ▸');
    inner.append(text, hint);
    box.append(name, inner);
    const choices = A.el('div', 'vchoices hidden');
    stage.append(bg, parky, habbi, box, choices);
    root.appendChild(stage);

    // Preload every pose so swaps never flash.
    ['parky-neutral', 'parky-open', 'parky-tilt', 'habbi-neutral', 'habbi-open', 'habbi-excited',
      'habbi-tilt', 'habbi-run1', 'habbi-run2'].forEach((n) => { new Image().src = 'assets/advent/xmas/' + n + '.png?v=2'; });

    const pose = { parky: 'neutral', habbi: 'excited' };
    function setPose(cat, p) {
      pose[cat] = p;
      (cat === 'parky' ? pImg : hImg).src = SPRITE(cat, p);
    }
    setPose('parky', 'neutral');
    setPose('habbi', 'run1');

    /* ---------- Habbi's zoomies ---------- */
    // x is the left edge as a % of the stage; he runs between MIN and MAX.
    const MIN = -4, MAX = 78, SPEED = 0.042;   // % per ms
    let running = false, x = 28, dir = 1, frame = 0, frameT = 0, last = 0, raf = 0;
    const HOME = 62;   // where he sits once he stops

    function loop(now) {
      const dt = Math.min(50, now - (last || now));
      last = now;
      if (running) {
        x += dir * SPEED * dt;
        if (x > MAX) { x = MAX; dir = -1; }
        if (x < MIN) { x = MIN; dir = 1; }
        frameT += dt;
        if (frameT > 110) { frameT = 0; frame ^= 1; setPose('habbi', frame ? 'run2' : 'run1'); }
        habbi.classList.toggle('flip', dir < 0);
        habbi.style.left = x + '%';
        raf = requestAnimationFrame(loop);
      } else if (Math.abs(x - HOME) > 0.4) {
        // trot over to his spot, then sit
        dir = x < HOME ? 1 : -1;
        x += dir * Math.min(Math.abs(HOME - x), SPEED * dt);
        frameT += dt;
        if (frameT > 110) { frameT = 0; frame ^= 1; setPose('habbi', frame ? 'run2' : 'run1'); }
        habbi.classList.toggle('flip', dir < 0);
        habbi.style.left = x + '%';
        raf = requestAnimationFrame(loop);
      } else {
        x = HOME;
        habbi.style.left = x + '%';
        habbi.classList.remove('flip');
        setPose('habbi', 'excited');
        raf = 0;
      }
    }
    function startRun() { running = true; if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    function stopRun() { running = false; if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    habbi.style.left = x + '%';

    /* ---------- typing ---------- */
    let typing = null;   // {full, done}
    let flap = 0;
    const talkPoses = { parky: ['neutral', 'open'], habbi: ['excited', 'open'] };

    function hop(cat) {
      const n = cat === 'parky' ? parky : habbi;
      n.classList.remove('hop'); void n.offsetWidth; n.classList.add('hop');
    }

    function say(who, line) {
      const cat = who === P ? 'parky' : 'habbi';
      name.textContent = who;
      name.className = 'vname ' + cat;
      box.classList.add('typing');
      text.textContent = '';
      let i = 0;
      return new Promise((resolve) => {
        typing = {
          finish() {
            clearInterval(t);
            text.textContent = line;
            box.classList.remove('typing');
            if (cat === 'parky' || !running) setPose(cat, talkPoses[cat][0]);
            typing = null;
            resolve();
          },
        };
        const t = setInterval(() => {
          i++;
          text.textContent = line.slice(0, i);
          // mouth flaps while typing (Habbi keeps his run frames while running)
          if ((cat === 'parky' || !running) && i % 3 === 0) {
            flap ^= 1;
            setPose(cat, talkPoses[cat][flap]);
          }
          if (i >= line.length) typing.finish();
        }, 24);
      });
    }

    /* ---------- moving on ---------- */
    let waiting = null;   // resolves on the next click/key
    function next() { return new Promise((r) => { waiting = r; }); }
    function advance() {
      if (!choices.classList.contains('hidden')) return;
      if (typing) { typing.finish(); return; }
      if (waiting) { const w = waiting; waiting = null; w(); }
    }
    stage.addEventListener('click', advance);
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (choices.classList.contains('hidden')) advance();
      } else if ((e.key === '1' || e.key === '2') && pickFrom) {
        pickFrom(Number(e.key) - 1);
      }
    };
    document.addEventListener('keydown', onKey);

    let pickFrom = null;
    function choose(options) {
      choices.innerHTML = '';
      return new Promise((resolve) => {
        pickFrom = (i) => {
          pickFrom = null;
          choices.classList.add('hidden');
          resolve(options[i]);
        };
        options.forEach((opt, i) => {
          const b = A.el('button');
          b.type = 'button';
          b.innerHTML = '<kbd>' + (i + 1) + '</kbd>';
          b.append(opt);
          b.addEventListener('click', (e) => { e.stopPropagation(); if (pickFrom) pickFrom(i); });
          choices.appendChild(b);
        });
        choices.classList.remove('hidden');
        setTimeout(() => choices.querySelector('button')?.focus(), 50);
      });
    }

    const join = (start, mid, end) => start + ' ' + mid + (end === '.' ? '.' : ' ' + end);

    let alive = true;
    async function play() {
      for (const beat of SCRIPT) {
        if (!alive) return;
        if (beat.run === true) startRun();
        if (beat.run === false) stopRun();
        if (beat.hop) hop(beat.hop);
        if (beat.say) {
          await say(beat.say[0], beat.say[1]);
          await next();
        } else if (beat.blank) {
          const [start, options, end] = beat.blank;
          setPose('parky', 'tilt');
          await say(P, join(start, '______', end));
          if (!alive) return;
          setPose('parky', 'tilt');
          const picked = await choose(options);
          if (!alive) return;
          // Parky just says the answer they picked, not the whole line again.
          await say(P, picked.charAt(0).toUpperCase() + picked.slice(1) + '.');
          await next();
        }
      }
      if (!alive) return;
      A.close();
    }

    setTimeout(() => stage.focus(), 50);
    play();

    return () => {
      alive = false;
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      if (typing) typing.finish();
    };
  },
});
