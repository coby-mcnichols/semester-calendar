/* Day 15: sixteen words, four hidden groups of four. Pick four you think belong together
   and submit. Four mistakes and the rest of the answers are shown. Groups run from
   easiest (gold) to hardest (plum). */
Advent.day(15, {
  title: 'Day 15 · Groups of Four',
  mount(root, A) {
    const GROUPS = [
      { name: 'Cat behaviour', words: ['Flehmen', 'Bunting', 'Chattering', 'Allorubbing'] },
      { name: 'Formula 1', words: ['Porpoising', 'Dirty Air', 'Parc Fermé', 'Lift-and-Coast'] },
      { name: 'Risk of Rain 2 items', words: ['Halcyon Seed', 'Planula', 'N’kuhana’s Opinion', 'Wake of Vultures'] },
      { name: 'Catholic Advent: the O Antiphons', words: ['Radix Jesse', 'Adonai', 'Sapientia', 'Clavis David'] },
    ];
    const LEVELS = ['gold', 'green', 'blue', 'plum'];
    const MAX_MISTAKES = 4;

    const wrap = A.el('div', 'grp');
    const intro = A.el('p', 'grp-intro', 'Create four groups of four!');
    const solvedEl = A.el('div', 'grp-solved');
    const board = A.el('div', 'grp-board');
    const msg = A.el('div', 'grp-msg');
    const lives = A.el('div', 'grp-lives');
    const btns = A.el('div', 'grp-btns');
    const mk = (label, fn, cls) => {
      const b = A.el('button', 'grp-btn' + (cls ? ' ' + cls : ''), label);
      b.type = 'button';
      b.addEventListener('click', fn);
      btns.appendChild(b);
      return b;
    };
    mk('Shuffle', () => { shuffle(left); draw(); });
    const deselect = mk('Deselect all', () => { picked.clear(); draw(); });
    const submit = mk('Submit', check, 'dark');
    wrap.append(intro, solvedEl, board, msg, lives, btns);
    root.appendChild(wrap);

    let left, picked, solved, mistakes, guesses, over, busy;
    const groupOf = (w) => GROUPS.findIndex((g) => g.words.includes(w));

    function shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function reset() {
      left = shuffle(GROUPS.flatMap((g) => g.words));
      picked = new Set();
      solved = [];
      mistakes = 0;
      guesses = new Set();
      over = false;
      busy = false;
      solvedEl.innerHTML = '';
      say('');
      btns.classList.remove('hidden');
      draw();
    }

    function draw() {
      board.innerHTML = '';
      left.forEach((w) => {
        const t = A.el('button', 'grp-tile' + (picked.has(w) ? ' on' : ''), w);
        t.type = 'button';
        if (w.length > 14) t.classList.add('long');
        t.addEventListener('click', () => {
          if (over || busy) return;
          if (picked.has(w)) picked.delete(w);
          else if (picked.size < 4) picked.add(w);
          draw();
        });
        board.appendChild(t);
      });
      lives.innerHTML = '';
      lives.append('Mistakes remaining: ');
      for (let i = 0; i < MAX_MISTAKES; i++) lives.appendChild(A.el('span', 'dot' + (i < MAX_MISTAKES - mistakes ? '' : ' gone')));
      submit.disabled = picked.size !== 4 || over;
      deselect.disabled = !picked.size || over;
    }

    function say(s) { msg.textContent = s; msg.classList.toggle('show', !!s); }

    function showGroup(gi) {
      const g = GROUPS[gi];
      const bar = A.el('div', 'grp-bar ' + LEVELS[gi]);
      bar.append(A.el('b', '', g.name), A.el('span', '', g.words.join(', ')));
      solvedEl.appendChild(bar);
      solved.push(gi);
      left = left.filter((w) => !g.words.includes(w));
    }

    function check() {
      if (picked.size !== 4 || over || busy) return;
      const sel = [...picked];
      const key = sel.slice().sort().join('|');
      if (guesses.has(key)) { say('Already guessed!'); return; }
      guesses.add(key);
      // the chosen tiles hop, one after another, before the verdict
      busy = true;
      const tiles = [...board.children].filter((t) => picked.has(t.textContent));
      tiles.forEach((t, i) => { t.style.animationDelay = (i * 0.1) + 's'; t.classList.add('hop'); });
      setTimeout(() => {
        busy = false;
        if (sel.every((w) => groupOf(w) === groupOf(sel[0]))) {
          picked.clear();
          showGroup(groupOf(sel[0]));
          say('');
          draw();
          if (solved.length === GROUPS.length) win();
          return;
        }
        mistakes++;
        tiles.forEach((t) => { t.classList.remove('hop'); t.style.animationDelay = ''; void t.offsetWidth; t.classList.add('shake'); });
        say('Not quite!');
        if (mistakes >= MAX_MISTAKES) setTimeout(lose, 900);
        else setTimeout(draw, 450);
      }, 650);
    }

    function win() {
      over = true;
      btns.classList.add('hidden');
      say('Perfect! You found every group.');
      done();
      A.celebrate(3800);
    }

    function lose() {
      over = true;
      picked.clear();
      say('Next time! Here are the groups.');
      btns.classList.add('hidden');
      const rest = GROUPS.map((_, i) => i).filter((i) => !solved.includes(i));
      rest.forEach((gi, k) => setTimeout(() => {
        showGroup(gi);
        draw();
        if (k === rest.length - 1) done(true);
      }, 500 * (k + 1)));
      draw();
    }

    function done(lost) {
      const row = A.el('div', 'grp-btns');
      if (lost) {
        const again = A.el('button', 'grp-btn dark', 'Try again');
        again.type = 'button';
        again.addEventListener('click', () => { row.remove(); reset(); });
        row.appendChild(again);
      }
      const back = A.el('button', 'grp-btn' + (lost ? '' : ' dark'), 'Back to the calendar');
      back.type = 'button';
      back.addEventListener('click', A.close);
      row.appendChild(back);
      wrap.appendChild(row);
    }

    reset();
  },
});
