/* Day 1: a Stardew-style riverside. Melka, Parky and Habbi explain the shopping list,
   then Coby fishes it up. Hold to wind up a cast and let go to throw; click when the "!"
   shows to hook; then hold to lift the green bar and keep the fish inside it until the
   catch meter fills. Lose it and the same thing bites again on the next cast. */
Advent.day(1, {
  title: 'Day 1 · Gone Fishing',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door18/';
    const W = 1200, H = 628, RES = 2;

    // d = difficulty, m = how it moves (0 mixed, 1 dart, 2 smooth, 3 sinker, 4 floater),
    // as in the game. list = which line of Melka's list it ticks off.
    const ITEMS = [
      { img: 'broken-glasses', name: 'Broken Glasses', d: 12, m: 2 },
      { img: 'cranberry', name: 'Cranberry Sauce', d: 26, m: 0, list: 0 },
      { img: 'carp', name: 'Carp', d: 15, m: 0, fish: true },
      { img: 'carp', name: 'Carp', d: 15, m: 0, fish: true },
      { img: 'sweater', name: 'Christmas Sweater', d: 32, m: 4, list: 1 },
      { img: 'hat', name: 'Christmas Hat', d: 22, m: 3 },
      { img: 'glasses', name: 'Glasses', d: 28, m: 2 },
      { img: 'car', name: 'Car Toy', d: 40, m: 1, list: 2 },
    ];
    const LIST = ['Cranberry sauce', 'Christmas sweater', 'Car toy'];

    const TALK = [
      ['Melka', 'melka', 'Christmas is coming! We are missing a few things from our list…'],
      ['Melka', 'melka', 'Since this is Stardew, maybe you could fish everything we need to be happy?'],
      ['Parky', 'parky', 'Meow?'],
      ['Habbi', 'habbi', 'Miw?'],
      ['Melka', 'melka', 'Yes, you make us very happy, but Daddy needs to get cranberry sauce, a Christmas sweater and a car toy.'],
    ];

    /* ---------- pictures ---------- */
    const img = {};
    const load = (n, ext) => { const i = new Image(); i.src = ART + n + (ext || '.png'); return i; };
    img.river = load('river', '.webp');
    ITEMS.forEach((it) => { if (!img[it.img]) img[it.img] = load(it.img); });
    ['melka', 'parky', 'habbi', 'letter'].forEach((n) => load(n));

    /* ---------- the stage ---------- */
    const stage = A.el('div', 'sdv');
    stage.tabIndex = 0;
    const cv = document.createElement('canvas');
    cv.width = W * RES; cv.height = H * RES;
    const g = cv.getContext('2d');

    const box = A.el('div', 'sdv-box');
    const textWrap = A.el('div', 'sdv-text');
    const text = A.el('p');
    const arrow = A.el('span', 'sdv-arrow hidden', '▼');
    textWrap.append(text, arrow);
    const port = A.el('div', 'sdv-port');
    const frame = A.el('div', 'sdv-frame');
    const face = A.el('img');
    face.alt = '';
    frame.appendChild(face);
    const nameEl = A.el('div', 'sdv-name');
    port.append(frame, nameEl);
    box.append(port, textWrap);

    const list = A.el('div', 'sdv-list hidden');
    list.appendChild(A.el('b', '', 'Melka’s list'));
    const ul = A.el('ul');
    const lis = LIST.map((s) => { const li = A.el('li', '', s); ul.appendChild(li); return li; });
    list.appendChild(ul);

    const hint = A.el('div', 'sdv-hint hidden');
    const hurray = A.el('div', 'sdv-hurray hidden');
    [...'HURRAYYY'].forEach((ch, i) => {
      const s = A.el('span', '', ch);
      s.style.animationDelay = (i * 0.09) + 's';
      hurray.appendChild(s);
    });
    const letter = A.el('div', 'sdv-letter hidden');
    const letterImg = A.el('img');
    letterImg.alt = 'Congratulations Coby! You have gotten everything from Melka’s shopping list! Christmas is saved! though these gifts seem very targetted…';
    letter.appendChild(letterImg);

    stage.append(cv, list, hint, box, hurray, letter);
    root.appendChild(stage);

    /* ---------- little sounds ---------- */
    let ac = null;
    function audio() {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
      if (ac && ac.state === 'suspended') ac.resume();
    }
    function tone(f0, f1, dur, type, vol, delay) {
      if (!ac) return;
      const t = ac.currentTime + (delay || 0);
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      v.gain.setValueAtTime(vol || 0.06, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(v); v.connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    const sfx = {
      cast() { tone(700, 180, 0.28, 'triangle', 0.08); },
      plop() { tone(380, 110, 0.14, 'sine', 0.14); },
      nibble() { tone(500, 300, 0.05, 'sine', 0.05); },
      bite() { tone(880, 880, 0.07, 'square', 0.06); tone(1320, 1320, 0.12, 'square', 0.06, 0.08); },
      reel() { tone(1900, 1500, 0.02, 'square', 0.018); },
      catch() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.05, i * 0.09)); },
      lose() { tone(330, 330, 0.14, 'square', 0.05); tone(220, 200, 0.28, 'square', 0.05, 0.14); },
    };

    /* ---------- Coby: the farmer from Melka's screenshot, rod and all ---------- */
    img.coby = load('coby');
    const S = 3;                                     // screen pixels per sprite pixel
    const FEET_X = 717, FEET_Y = 338;                // where he stands on the bank
    const SPR_W = 33, SPR_H = 30;
    const SPR_FOOT = 25, SPR_TIP = [2, 8.5];         // his feet and the rod tip, in sprite pixels
    const OX = FEET_X - SPR_FOOT * S, OY = FEET_Y - SPR_H * S;
    const tipScreen = [OX + SPR_TIP[0] * S, OY + SPR_TIP[1] * S];
    function drawCoby(shake) {
      if (!img.coby.complete || !img.coby.naturalWidth) return;
      const dx = shake ? Math.round(Math.sin(T / 2)) : 0;
      g.drawImage(img.coby, OX + dx, OY, SPR_W * S, SPR_H * S);
    }

    /* ---------- game state ---------- */
    let state = 'talk';
    let T = 0;                // 60 ticks a second
    let held = false;
    let idx = 0;              // which item bites next
    let power = 0, pdir = 1;
    let bob = null;           // the bobber: {x, y, sx, sy, tx, ty}
    let castT = 0, biteAt = 0, biteEnd = 0, nextNibble = 0, nibbleUntil = 0, retractT = 0, retractTo = 'idle';
    let fight = null;
    let caught = null;        // {item, len}
    let ripples = [], floats = [];
    const shown = {};         // hints already shown
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a));   // like C#'s Random.Next(a, b)

    function showHint(key, msg) {
      if (shown[key]) return;
      shown[key] = true;
      hint.textContent = msg;
      hint.classList.remove('hidden');
    }
    const hideHint = () => hint.classList.add('hidden');
    function floatText(s, x, y, color, size) { floats.push({ s, x, y, t: 0, color: color || '#fff', size: size || 30 }); }
    function ripple(x, y) { ripples.push({ x, y, t: 0 }); }

    /* ---------- talking ---------- */
    let line = 0, typing = null;
    function say(i) {
      const [who, pic, words] = TALK[i];
      nameEl.textContent = who;
      face.src = ART + pic + '.png';
      face.className = 'pixel';
      arrow.classList.add('hidden');
      text.textContent = '';
      let n = 0;
      const iv = setInterval(() => {
        n++;
        text.textContent = words.slice(0, n);
        if (n % 2 === 0 && words[n - 1] !== ' ') tone(560 + Math.random() * 80, 560, 0.03, 'square', 0.02);
        if (n >= words.length) done();
      }, 28);
      function done() { clearInterval(iv); text.textContent = words; arrow.classList.remove('hidden'); typing = null; }
      typing = { done };
    }
    function advanceTalk() {
      if (typing) { typing.done(); return; }
      line++;
      if (line < TALK.length) { say(line); return; }
      box.classList.add('hidden');
      list.classList.remove('hidden');
      state = 'idle';
      showHint('cast', 'Hold to wind up your cast · let go to throw');
    }

    /* ---------- fishing ---------- */
    function cast() {
      hideHint();
      state = 'cast';
      castT = 0;
      const [sx, sy] = tipScreen;
      const tx = 640 - 30 - power * 400, ty = 268 - power * 22;
      bob = { sx, sy, tx, ty, x: sx, y: sy };
      if (power > 0.97) floatText('MAX', FEET_X, OY - 20, '#ffe14d', 26);
      sfx.cast();
    }

    function retract(next) {
      hideHint();
      state = 'retract';
      retractT = 0;
      retractTo = next;
      if (bob) { bob.sx = bob.x; bob.sy = bob.y; }
    }

    function hook() {
      state = 'fight';
      hideHint();
      floatText('HIT!', FEET_X - 10, OY - 30, '#ffe14d', 40);
      sfx.bite();
      const it = ITEMS[idx];
      fight = {
        it, d: it.d, m: it.m,
        barH: 120, barPos: 568 - 120, barSpeed: 0,
        fish: 508, speed: 0, target: -1, accel: 0, float: 0,
        progress: 0.3, inBar: false, perfect: true, intro: 0,
      };
    }

    // One tick of the reeling minigame, with the game's own numbers.
    function fightStep() {
      const f = fight;
      if (f.intro < 1) { f.intro = Math.min(1, f.intro + 1 / 18); return; }
      const d = f.d;
      if (Math.random() < d * (f.m === 2 ? 20 : 1) / 4000 && (f.m !== 2 || f.target === -1)) {
        const below = 548 - f.fish, above = f.fish;
        const pct = Math.min(99, d + rnd(10, 45)) / 100;
        f.target = f.fish + rnd(Math.min(-above, below), below) * pct;
      }
      if (f.m === 4) f.float = Math.max(f.float - 0.01, -1.5);
      else if (f.m === 3) f.float = Math.min(f.float + 0.01, 1.5);
      if (Math.abs(f.fish - f.target) > 3 && f.target !== -1) {
        f.accel = (f.target - f.fish) / (rnd(10, 30) + (100 - Math.min(100, d)));
        f.speed += (f.accel - f.speed) / 5;
      } else if (f.m !== 2 && Math.random() < d / 2000) {
        f.target = f.fish + (Math.random() < 0.5 ? rnd(-100, -51) : rnd(50, 101));
      } else {
        f.target = -1;
      }
      if (f.m === 1 && Math.random() < d / 1000) {
        f.target = f.fish + (Math.random() < 0.5 ? rnd(-100 - d * 2, -51) : rnd(50, 101 + d * 2));
      }
      f.target = Math.max(-1, Math.min(f.target, 524));
      f.fish += f.speed + f.float;
      if (f.fish > 524) f.fish = 524; else if (f.fish < 0) f.fish = 0;

      // the fish's middle is drawn at fish + 30; it counts once it's 14 inside either end
      const mid = f.fish + 30;
      f.inBar = mid >= f.barPos + 14 && mid <= f.barPos + f.barH - 14;

      const grav = held ? -0.25 : 0.25;
      if (held && (f.barPos === 0 || f.barPos === 568 - f.barH)) f.barSpeed = 0;
      f.barSpeed += grav;
      f.barPos += f.barSpeed;
      if (f.barPos + f.barH > 568) { f.barPos = 568 - f.barH; f.barSpeed = -f.barSpeed * 2 / 3; }
      else if (f.barPos < 0) { f.barPos = 0; f.barSpeed = -f.barSpeed * 2 / 3; }

      if (f.inBar) {
        f.progress += 0.003;   // 1.5x the game's speed
        if (T % 5 === 0) sfx.reel();
      } else {
        f.progress -= 0.003;
        f.perfect = false;
      }
      if (T % 24 === 0 && bob) ripple(bob.x, bob.y);
      if (f.progress >= 1) win();
      else if (f.progress <= 0) lose();
    }

    function win() {
      const it = fight.it;
      hideHint();
      if (fight.perfect) floatText('PERFECT!', FEET_X, OY - 70, '#ffe14d', 34);
      fight = null;
      bob = null;
      caught = { it, len: it.fish ? rnd(15, 31) : 0, t: T };
      state = 'caught';
      sfx.catch();
      if (it.list != null) lis[it.list].classList.add('got');
      if (idx === ITEMS.length - 1) finale();
    }

    function lose() {
      fight = null;
      hideHint();
      sfx.lose();
      floatText('It got away…', FEET_X - 140, OY - 10, '#fff', 28);
      retract('idle');   // idx stays: the same thing bites next time
    }

    function nextItem() {
      caught = null;
      idx++;
      state = 'idle';
    }

    function finale() {
      state = 'done';
      hideHint();
      list.classList.add('hidden');
      hurray.classList.remove('hidden');
      A.celebrate(3800);
      later(3800, () => {
        hurray.classList.add('hidden');
        letterImg.src = ART + 'letter.png';
        letter.classList.remove('hidden');
      });
    }

    function step() {
      T++;
      switch (state) {
        case 'charge':
          power += 0.02 * pdir;
          if (power >= 1) { power = 1; pdir = -1; }
          if (power <= 0) { power = 0; pdir = 1; }
          break;
        case 'cast': {
          castT++;
          const t = Math.min(1, castT / 34);
          bob.x = bob.sx + (bob.tx - bob.sx) * t;
          bob.y = bob.sy + (bob.ty - bob.sy) * t - 4 * 110 * t * (1 - t);
          if (t >= 1) {
            state = 'wait';
            sfx.plop();
            ripple(bob.x, bob.y); ripple(bob.x, bob.y);
            biteAt = T + rnd(70, 230);
            nextNibble = T + rnd(25, 70);
            showHint('wait', 'Wait for the bite… click when you see the !');
          }
          break;
        }
        case 'wait':
          if (T >= nextNibble && T < biteAt - 20) {
            nibbleUntil = T + 8;
            nextNibble = T + rnd(35, 90);
            ripple(bob.x, bob.y);
            sfx.nibble();
          }
          if (T >= biteAt) {
            state = 'bite';
            biteEnd = T + 66;
            ripple(bob.x, bob.y); ripple(bob.x, bob.y);
            sfx.bite();
          }
          break;
        case 'bite':
          if (T >= biteEnd) {
            floatText('Too slow…', FEET_X - 120, OY - 10, '#fff', 28);
            retract('idle');
          }
          break;
        case 'fight':
          fightStep();
          if (!shown.reel && fight && fight.intro >= 1) showHint('reel', 'Hold to lift the green bar · keep the fish inside it!');
          break;
        case 'retract': {
          retractT++;
          const t = Math.min(1, retractT / 16);
          if (bob) {
            bob.x = bob.sx + (tipScreen[0] - bob.sx) * t;
            bob.y = bob.sy + (tipScreen[1] - bob.sy) * t - 40 * t * (1 - t);
          }
          if (t >= 1) { bob = null; state = retractTo; }
          break;
        }
      }
      ripples.forEach((r) => { r.t++; });
      ripples = ripples.filter((r) => r.t < 50);
      floats.forEach((f) => { f.t++; });
      floats = floats.filter((f) => f.t < 70);
    }

    /* ---------- drawing ---------- */
    function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
    function rounded(x, y, w, h, r, fill, stroke, lw) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 3; g.stroke(); }
    }
    function label(s, x, y, size, color, align) {
      g.font = '700 ' + size + 'px "Pixelify Sans", monospace';
      g.textAlign = align || 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = Math.max(4, size / 6);
      g.strokeStyle = '#3f1a07';
      g.strokeText(s, x, y);
      g.fillStyle = color;
      g.fillText(s, x, y);
    }
    function fitImage(im, cx, cy, size) {
      if (!im.complete || !im.naturalWidth) return;
      const k = size / Math.max(im.naturalWidth, im.naturalHeight);
      const w = im.naturalWidth * k, h = im.naturalHeight * k;
      g.drawImage(im, cx - w / 2, cy - h / 2, w, h);
    }

    const FISH_ICON = [
      '....OOO....',
      '..OOcccO..O',
      '.OcWccccOOO',
      'OccccccccCO',
      '.OcccccOOcO',
      '..OOOOO..OO',
    ];
    const FISH_PAL = { O: '#1d3c55', c: '#4fb3c9', W: '#ffffff', C: '#2e7f9a' };

    // The reeling panel, drawn beside Coby like in the game.
    const UI = { x: 772, y: 58, w: 140, h: 524 };
    const TRACK = { x: 830, y: 84, w: 34, h: 470 };
    function drawFight(f) {
      const k = TRACK.h / 568;
      const s = 1 - Math.pow(1 - f.intro, 3);
      g.save();
      g.translate(UI.x + UI.w / 2, UI.y + UI.h / 2);
      g.scale(s, s);
      g.translate(-(UI.x + UI.w / 2), -(UI.y + UI.h / 2));

      // backdrop with a notch pointing at Coby
      rounded(UI.x, UI.y, UI.w, UI.h, 16, '#fcefd2', '#d9bb8c', 4);
      g.beginPath();
      g.moveTo(UI.x + 2, 300); g.lineTo(UI.x - 16, 318); g.lineTo(UI.x + 2, 334); g.closePath();
      g.fillStyle = '#fcefd2'; g.fill();
      g.strokeStyle = '#d9bb8c'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(UI.x, 302); g.lineTo(UI.x - 16, 318); g.lineTo(UI.x, 332); g.stroke();

      // the rod along the left, with its reel
      rect(794, 76, 5, 468, '#55555f');
      rect(796, 76, 2, 468, '#8a8a96');
      for (let y = 100; y < 520; y += 42) rect(789, y, 14, 3, '#2f2f38');
      g.fillStyle = '#6b3f1d'; g.beginPath(); g.arc(797, 548, 15, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c98a45'; g.beginPath(); g.arc(797, 548, 10, 0, Math.PI * 2); g.fill();
      g.save();
      g.translate(797, 548);
      g.rotate(held && f.inBar ? T / 3 : 0);
      rect(-2, -10, 4, 20, '#6b3f1d'); rect(-10, -2, 20, 4, '#6b3f1d');
      g.restore();
      rect(803, 546, 16, 5, '#3a2414');

      // bamboo frame
      rect(813, 66, 68, 508, '#6e3f18');
      rect(817, 70, 60, 500, '#d48c3c');
      rect(819, 72, 5, 496, '#f1b968');
      rect(870, 72, 4, 496, '#b06a2a');
      for (let y = 150; y < 560; y += 84) { rect(817, y, 60, 4, '#9c5a22'); rect(817, y + 4, 60, 2, '#f1b968'); }

      // water
      const grd = g.createLinearGradient(0, TRACK.y, 0, TRACK.y + TRACK.h);
      grd.addColorStop(0, '#b6dcf5'); grd.addColorStop(0.55, '#5b9de0'); grd.addColorStop(1, '#2b5fc4');
      g.fillStyle = grd;
      g.fillRect(TRACK.x, TRACK.y, TRACK.w, TRACK.h);
      rect(TRACK.x - 2, TRACK.y - 2, TRACK.w + 4, 2, '#6e3f18');
      // a few bubbles and some weed at the bottom
      for (let i = 0; i < 5; i++) {
        const by = TRACK.y + TRACK.h - ((T * 0.6 + i * 97) % TRACK.h);
        rect(TRACK.x + 6 + (i * 7) % 22, by, 3, 3, 'rgba(255,255,255,.35)');
      }
      ['#3f9a3a', '#6cc04a'].forEach((c, i) => {
        for (let j = 0; j < 4; j++) rect(TRACK.x + 5 + j * 7 + i * 3, TRACK.y + TRACK.h - 8 - (j % 2) * 6 - i * 3, 3, 8 + (j % 2) * 6, c);
      });

      // the green bar
      const by = TRACK.y + f.barPos * k, bh = f.barH * k;
      g.globalAlpha = f.inBar ? 1 : 0.55;
      rect(TRACK.x + 1, by, TRACK.w - 2, bh, '#3e8f1d');
      rect(TRACK.x + 3, by + 2, TRACK.w - 6, bh - 4, f.inBar ? '#86dc3c' : '#7fc66a');
      rect(TRACK.x + 3, by + 2, TRACK.w - 6, 3, f.inBar ? '#c3f27a' : '#a9dc98');
      g.globalAlpha = 1;

      // the fish
      const shake = f.inBar ? 0 : 2;
      const fx = TRACK.x + TRACK.w / 2 + (Math.random() - 0.5) * shake * 2;
      const fy = TRACK.y + (f.fish + 30) * k + (Math.random() - 0.5) * shake * 2;
      FISH_ICON.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const c = FISH_PAL[row[x]];
          if (c) rect(fx - 16.5 + x * 3, fy - 9 + y * 3, 3, 3, c);
        }
      });

      // catch meter
      rect(885, 66, 18, 508, '#3a1f0c');
      rect(887, 68, 14, 504, '#6b3a17');
      const p = Math.max(0, Math.min(1, f.progress));
      const ph = 500 * p;
      rect(888, 570 - ph, 12, ph, meterColor(p));
      g.restore();
    }
    function meterColor(p) {
      const lerp = (a, b, t) => Math.round(a + (b - a) * t);
      const [a, b, t] = p < 0.5 ? [[232, 56, 30], [240, 208, 32], p * 2] : [[240, 208, 32], [70, 208, 22], (p - 0.5) * 2];
      return 'rgb(' + lerp(a[0], b[0], t) + ',' + lerp(a[1], b[1], t) + ',' + lerp(a[2], b[2], t) + ')';
    }

    const BOBBER = ['.oo.', 'oWWo', 'oRRo', '.oo.'];
    const BOB_PAL = { o: '#3a1e14', W: '#f4f0e8', R: '#d0423a' };
    const snap = (v) => Math.round(v / S) * S;
    function drawBobber(x, y, under) {
      x = snap(x - 2 * S); y = snap(y - 3 * S);
      BOBBER.forEach((row, j) => {
        if (under && j < 2) return;                 // pulled under: only the red shows
        for (let i = 0; i < 4; i++) {
          const c = BOB_PAL[row[i]];
          if (c) rect(x + i * S, y + j * S + (under ? S : 0), S, S, c);
        }
      });
      if (!under) rect(x + S, y + S, 1.5, 1.5, '#ffffff');
    }
    // the fishing line as little square pixels along a sagging curve
    function pixelLine(x0, y0, x1, y1, sag) {
      const mx = (x0 + x1) / 2, my = Math.max(y0, y1) + sag;
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5);
      g.fillStyle = 'rgba(235,245,255,.9)';
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
        const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
        g.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, 1.5, 1.5);
      }
    }

    function draw() {
      g.setTransform(RES, 0, 0, RES, 0, 0);
      g.imageSmoothingEnabled = false;
      if (img.river.complete && img.river.naturalWidth) g.drawImage(img.river, 0, 0, W, H);
      else rect(0, 0, W, H, '#2a8fc0');

      // ripples on the water
      ripples.forEach((r) => {
        const k = r.t / 50;
        g.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(r.x, r.y + 2, 6 + 26 * k, 3 + 9 * k, 0, 0, Math.PI * 2);
        g.stroke();
      });

      // Coby
      drawCoby(state === 'fight');

      // line and bobber
      if (bob) {
        const under = state === 'bite';
        const dip = state === 'fight' ? Math.sin(T / 3) * 2 : (T < nibbleUntil ? 3 : 0);
        const bx = bob.x + (state === 'fight' ? Math.sin(T / 7) * 3 : 0);
        const byy = bob.y + (state === 'wait' ? Math.sin(T / 14) * 1.2 : 0) + dip;
        const sag = state === 'fight' ? 0 : state === 'cast' ? 10 : 30;
        pixelLine(tipScreen[0], tipScreen[1], bx, byy - 6, sag);
        drawBobber(bx, byy, under);
      }

      // the casting power bar beside him
      if (state === 'charge') {
        const x = FEET_X + 34, y = OY + 6, h = 84;
        rect(x - 3, y - 3, 16, h + 6, '#3f1a07');
        rect(x, y, 10, h, '#7a4a22');
        const ph = h * power;
        rect(x, y + h - ph, 10, ph, meterColor(power));
      }

      // the "!" when something bites
      if (state === 'bite') {
        const bounce = Math.abs(Math.sin(T / 5)) * 6;
        label('!', FEET_X, OY - 26 - bounce, 54, '#ffe14d');
      }

      if (fight) drawFight(fight);

      // holding up the catch
      if (caught) {
        const lift = Math.min(1, (T - caught.t) / 12);
        const iy = OY - 10 - 26 * lift;
        // a soft glow so dark catches (the sweater) stand out from the tree behind
        const glow = g.createRadialGradient(FEET_X + 3, iy - 10, 6, FEET_X + 3, iy - 10, 58);
        glow.addColorStop(0, 'rgba(255,248,220,.85)');
        glow.addColorStop(1, 'rgba(255,248,220,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(FEET_X + 3, iy - 10, 58, 0, Math.PI * 2); g.fill();
        fitImage(img[caught.it.img], FEET_X + 3, iy - 10, 84);
        const bw = 300, bx = FEET_X - bw / 2, bt = OY - 180;
        rounded(bx, bt, bw, caught.len ? 86 : 64, 10, '#fcefd2', '#8a4513', 4);
        g.save();
        g.font = '700 26px "Pixelify Sans", monospace';
        g.fillStyle = '#3f1a07'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(caught.it.name, FEET_X, bt + 30);
        if (caught.len) {
          g.font = '400 20px "Pixelify Sans", monospace';
          g.fillText('Length: ' + caught.len + ' in.', FEET_X, bt + 62);
        }
        g.restore();
        if (state === 'caught' && T - caught.t > 30) {
          label('click ▸', FEET_X, bt - 18 + Math.sin(T / 8) * 2, 18, '#fff');
        }
      }

      // floating words
      floats.forEach((f) => {
        g.globalAlpha = Math.min(1, (70 - f.t) / 20);
        label(f.s, f.x, f.y - f.t * 0.7, f.size, f.color);
        g.globalAlpha = 1;
      });
    }

    /* ---------- input ---------- */
    function press() {
      audio();
      held = true;
      if (state === 'talk') { advanceTalk(); return; }
      if (state === 'idle') { state = 'charge'; power = 0; pdir = 1; return; }
      if (state === 'wait') { retract('idle'); return; }   // pulled in too soon
      if (state === 'bite') { hook(); return; }
      if (state === 'caught') nextItem();
    }
    function release() {
      held = false;
      if (state === 'charge') cast();
    }
    const onDown = (e) => {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      stage.focus();
      press();
    };
    const onUp = () => { if (held) release(); };
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
    const isKey = (e) => e.key === ' ' || e.key === 'Enter' || e.key === 'c' || e.key === 'C';
    const onKeyDown = (e) => {
      if (!isKey(e)) return;
      e.preventDefault();
      if (!e.repeat) press();
    };
    const onKeyUp = (e) => { if (isKey(e)) { e.preventDefault(); onUp(); } };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    stage.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ---------- run ---------- */
    let alive = true, raf = 0, last = 0, acc = 0;
    function loop(now) {
      if (!alive) return;
      const dt = Math.min(100, now - (last || now));
      last = now;
      acc += dt;
      while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
      draw();
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    say(0);
    // ?peek: a handle for testing
    if (location.search.includes('peek')) {
      window.door18 = { get state() { return state; }, get idx() { return idx; }, get fight() { return fight; } };
    }
    setTimeout(() => stage.focus(), 50);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      if (typing) typing.done();
      stage.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      if (ac) ac.close();
    };
  },
});
