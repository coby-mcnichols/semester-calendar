/* Day 18: hangman. Eight wrong guesses: head, body, arm, arm, leg, leg, foot, foot. */
Advent.day(18, {
  title: 'Day 18 · Hangman',
  mount(root, A) {
    const ANSWER = 'I LOVE YOU FROM HEAD TO MISTLETOE';
    const LETTERS = new Set(ANSWER.replace(/ /g, ''));
    const MAX = 8;
    let guessed = new Set(), wrong = 0, over = false;

    const ink = 'stroke="#3a2c24" stroke-width="6" stroke-linecap="round" fill="none"';
    const wrap = A.el('div', 'hangman');
    wrap.innerHTML =
      '<svg viewBox="0 0 220 250" aria-hidden="true">' +
      // gallows, with a little garland
      '<path d="M20 238 H150 M50 238 V18 H150 V42" ' + ink + '/>' +
      '<path d="M50 60 L90 18" ' + ink + '/>' +
      '<path d="M54 22 q12 12 24 0 q12 12 24 0 q12 12 24 0" stroke="#5f8a5a" stroke-width="5" fill="none"/>' +
      '<circle cx="66" cy="27" r="4" fill="#c8443a"/><circle cx="90" cy="27" r="4" fill="#e0a843"/><circle cx="114" cy="27" r="4" fill="#c8443a"/>' +
      // the eight parts, in order
      '<circle class="part" cx="150" cy="64" r="22" ' + ink + '/>' +
      '<path class="part" d="M150 86 V150" ' + ink + '/>' +
      '<path class="part" d="M150 100 L122 128" ' + ink + '/>' +
      '<path class="part" d="M150 100 L178 128" ' + ink + '/>' +
      '<path class="part" d="M150 150 L128 196" ' + ink + '/>' +
      '<path class="part" d="M150 150 L172 196" ' + ink + '/>' +
      '<path class="part" d="M128 196 H112" ' + ink + '/>' +
      '<path class="part" d="M172 196 H188" ' + ink + '/>' +
      '</svg>';
    const right = A.el('div');
    const phrase = A.el('div', 'phrase');
    const lives = A.el('div', 'lives');
    right.append(phrase, lives);
    wrap.appendChild(right);

    const kb = A.el('div', 'keyboard');
    const keys = {};
    for (const row of ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']) {
      const r = A.el('div', 'keyrow');
      for (const ch of row) {
        const k = A.el('button', 'key', ch);
        k.type = 'button';
        k.addEventListener('click', () => guess(ch));
        keys[ch] = k;
        r.appendChild(k);
      }
      kb.appendChild(r);
    }
    const msg = A.el('div', 'note');
    root.append(wrap, kb, msg);

    function render() {
      phrase.innerHTML = '';
      for (const word of ANSWER.split(' ')) {
        const w = A.el('div', 'word');
        for (const ch of word) w.appendChild(A.el('div', 'slot', guessed.has(ch) ? ch : ''));
        phrase.appendChild(w);
      }
      wrap.querySelectorAll('.part').forEach((p, i) => p.classList.toggle('on', i < wrong));
      lives.textContent = (MAX - wrong) + ' guess' + (MAX - wrong === 1 ? '' : 'es') + ' left';
    }

    function guess(ch) {
      if (over || guessed.has(ch)) return;
      guessed.add(ch);
      const hit = LETTERS.has(ch);
      keys[ch].classList.add(hit ? 'hit' : 'miss');
      keys[ch].disabled = true;
      if (!hit) wrong++;
      render();
      if ([...LETTERS].every((c) => guessed.has(c))) {
        over = true;
        msg.textContent = 'You got it! I love you from head to mistletoe!';
        A.celebrate(3800).then(A.close);
      } else if (wrong >= MAX) {
        over = true;
        msg.innerHTML = '';
        msg.append('Oh no, he’s all drawn! ');
        const again = A.el('button', 'btn red', 'Try again');
        again.type = 'button';
        again.addEventListener('click', reset);
        msg.appendChild(again);
      }
    }

    function reset() {
      guessed = new Set(); wrong = 0; over = false;
      Object.values(keys).forEach((k) => { k.className = 'key'; k.disabled = false; });
      msg.textContent = '';
      render();
    }

    const onKey = (e) => {
      const ch = e.key.toUpperCase();
      if (/^[A-Z]$/.test(ch) && !e.ctrlKey && !e.metaKey) guess(ch);
    };
    document.addEventListener('keydown', onKey);
    render();
    return () => document.removeEventListener('keydown', onKey);
  },
});
