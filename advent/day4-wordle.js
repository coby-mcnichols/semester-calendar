/* Day 4: a five-letter word game. The answer is SANTA. */
Advent.day(4, {
  title: 'Day 4 · Wordle',
  mount(root, A) {
    const ANSWER = 'SANTA';
    const ROWS = 6;
    let row = 0, cur = '', over = false;
    const rank = { grey: 1, yellow: 2, green: 3 };

    const grid = A.el('div', 'wgrid');
    const rowsEl = [];
    for (let r = 0; r < ROWS; r++) {
      const re = A.el('div', 'wrow');
      for (let c = 0; c < 5; c++) re.appendChild(A.el('div', 'tile'));
      rowsEl.push(re);
      grid.appendChild(re);
    }

    const kb = A.el('div', 'keyboard');
    const keys = {};
    const layout = ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'];
    for (const line of layout) {
      const r = A.el('div', 'keyrow');
      for (const ch of line) {
        const label = ch === '⏎' ? 'ENTER' : ch;
        const k = A.el('button', 'key' + (ch === '⏎' || ch === '⌫' ? ' wide' : ''), label);
        k.type = 'button';
        k.addEventListener('click', () => press(ch === '⏎' ? 'Enter' : ch === '⌫' ? 'Backspace' : ch));
        keys[ch] = k;
        r.appendChild(k);
      }
      kb.appendChild(r);
    }
    const msg = A.el('div', 'note');
    root.append(grid, msg, kb);

    function paintRow() {
      [...rowsEl[row].children].forEach((t, i) => {
        t.textContent = cur[i] || '';
        t.classList.toggle('filled', !!cur[i]);
      });
    }

    function score(guess) {
      const res = Array(5).fill('grey');
      const left = {};
      for (let i = 0; i < 5; i++) {
        if (guess[i] === ANSWER[i]) res[i] = 'green';
        else left[ANSWER[i]] = (left[ANSWER[i]] || 0) + 1;
      }
      for (let i = 0; i < 5; i++) {
        if (res[i] !== 'green' && left[guess[i]]) { res[i] = 'yellow'; left[guess[i]]--; }
      }
      return res;
    }

    function submit() {
      if (cur.length < 5) {
        rowsEl[row].classList.remove('shake'); void rowsEl[row].offsetWidth; rowsEl[row].classList.add('shake');
        msg.textContent = 'Not enough letters';
        return;
      }
      const res = score(cur);
      [...rowsEl[row].children].forEach((t, i) => {
        t.style.animationDelay = (i * 0.12) + 's';
        t.classList.add(res[i]);
        const k = keys[cur[i]];
        const prev = ['green', 'yellow', 'grey'].find((c) => k.classList.contains(c));
        if (!prev || rank[res[i]] > rank[prev]) {
          k.classList.remove('green', 'yellow', 'grey');
          k.classList.add(res[i]);
        }
      });
      const won = cur === ANSWER;
      row++;
      cur = '';
      if (won) {
        over = true;
        msg.textContent = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'][row - 1];
        setTimeout(() => A.celebrate(3800).then(A.close), 800);
      } else if (row >= ROWS) {
        over = true;
        msg.innerHTML = '';
        msg.append('So close! ');
        const again = A.el('button', 'btn red', 'Try again');
        again.type = 'button';
        again.addEventListener('click', reset);
        msg.appendChild(again);
      } else {
        msg.textContent = '';
      }
    }

    function press(k) {
      if (over) return;
      if (k === 'Enter') submit();
      else if (k === 'Backspace') { cur = cur.slice(0, -1); paintRow(); }
      else if (/^[A-Z]$/.test(k) && cur.length < 5) { cur += k; paintRow(); }
    }

    function reset() {
      row = 0; cur = ''; over = false; msg.textContent = '';
      rowsEl.forEach((r) => [...r.children].forEach((t) => { t.className = 'tile'; t.textContent = ''; t.style.animationDelay = ''; }));
      Object.values(keys).forEach((k) => k.classList.remove('green', 'yellow', 'grey'));
    }

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); press(e.key); }
      else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toUpperCase());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  },
});
