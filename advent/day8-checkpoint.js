/* Day 8: the Christmas market checkpoint. One working day (6 Dec 2026), ten visitors.
   Melka or Coby checks papers at the booth; the other one is the spouse who explains the job
   at the start and comes back for the ending. All pictures are hers, cut by
   tools/make_door8_checkpoint_art.py. Everything is placed on a 1600 x 900 stage.

   Testing: ?peek&d8=5 starts at visitor 5 (as Melka), ?peek&d8=end jumps to the ending. */
Advent.day(8, {
  title: 'Day 8 · The Christmas Market Checkpoint',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door8-checkpoint/';
    const V = '?v=3';
    const SW = 1600, SH = 900;

    /* ---------- the layout, in stage pixels ---------- */
    const OUT = { x: 0, y: 0, w: 640, h: 360, img: [1672, 941] };              // outside, whole picture
    const OUT_S = OUT.w / OUT.img[0];
    const WIN = { x: 0, y: 360, w: 640, h: 360, crop: [250, 40, 1430, 704] };  // booth window, cropped
    const WIN_S = WIN.w / (WIN.crop[2] - WIN.crop[0]);
    const GLASS_SRC = [345, 88, 1335, 447];                                     // the glass, in window.webp
    const GLASS = [
      WIN.x + (GLASS_SRC[0] - WIN.crop[0]) * WIN_S, WIN.y + (GLASS_SRC[1] - WIN.crop[1]) * WIN_S,
      WIN.x + (GLASS_SRC[2] - WIN.crop[0]) * WIN_S, WIN.y + (GLASS_SRC[3] - WIN.crop[1]) * WIN_S,
    ];
    const FACE_S = 1.12;                                                        // faces in the window
    const DESK = { x: 640, y: 0, w: 960, h: 900 };
    const DOC_AREA = [650, 8, 1452, 892];                                       // where papers can go

    /* ---------- pictures: sizes, and where the fields are on each paper ---------- */
    const SIZE = {
      'bell.png': [130, 121], 'booth.png': [438, 386], 'btn-inspect.png': [441, 116], 'bubble.png': [917, 200],
      'coal.png': [117, 118], 'gift-open.png': [164, 162], 'gift.png': [174, 172],
      'mark-approved.png': [189, 77], 'mark-denied.png': [195, 79], 'plaque.png': [508, 149],
      'result-right.png': [350, 222], 'result-wrong.png': [354, 222], 'rulebook-shut.png': [207, 146],
      'rulebook.png': [816, 549], 'shut-blue.png': [372, 470], 'shut-green.png': [375, 470], 'shut-red.png': [376, 470],
      'stamp-green.png': [176, 165], 'stamp-red.png': [171, 165],
      'us-cocoa.png': [547, 326], 'us-hug.png': [372, 311], 'us-kiss.png': [444, 309], 'us-money.png': [552, 322],
      'walk-left.png': [108, 175], 'walk-right.png': [106, 175], 'walk-stand.png': [101, 164],
      'permit.png': [699, 484],
    };
    const FACE = {
      santa: [164, 168], elf: [168, 169], granny: [154, 147], hans: [160, 152], snowman: [160, 169],
      krampus: [178, 170], josef: [168, 150], greta: [167, 146], karl: [145, 142], lukas: [141, 144],
      melka: [142, 165], coby: [148, 169],
    };
    // open passports: picture size and the fields (name, sex, expiry, job, photo) in its pixels
    const PASS = {
      santa: [956, 309, 0], elf: [956, 309, 0], granny: [956, 308, -4], hans: [957, 309, -4],
      snowman: [956, 312, -1], krampus: [957, 311, -2], josef: [956, 312, -6], greta: [957, 312, -6],
      karl: [957, 313, -1], lukas: [957, 312, -6],
    };
    function passFields(key) {
      const d = PASS[key][2];
      return {
        name: [490, 31 + d, 840, 69 + d], sex: [490, 71 + d, 840, 109 + d], expiry: [490, 111 + d, 840, 149 + d],
        job: [490, 151 + d, 840, 191 + d], photo: [264, 43 + d, 450, 261 + d],
      };
    }
    // vendor permits and work IDs share one layout (all 699 x 484)
    const PERMIT_FIELDS = {
      photo: [41, 148, 238, 376], name: [252, 146, 600, 188], sex: [252, 190, 600, 230],
      job: [252, 232, 600, 272], valid: [252, 274, 600, 314], number: [252, 316, 600, 356],
    };

    /* ---------- the visitors (the answers stay in here) ---------- */
    const P = 'me', T = 'them';
    const VISITORS = [
      { key: 'santa', name: 'Santa', cover: 'red', verdict: 'approve',
        arrive: 'Ho ho ho! Papers ready, just as requested!', ok: 'Merry Christmas to you both!',
        spots: { 'pass:expiry': [[P, 'Valid until 2031.'], [T, 'Ho ho! I renew every few Christmases.']] } },
      { key: 'elf', name: 'Emil', cover: 'green', verdict: 'deny', extra: ['id', 'id-elf.png'],
        arrive: 'Good morning! I\'m here to help Santa.',
        spots: {
          'pass:photo': [[P, 'Your hair looks different in this photograph.'], [T, 'Oh! I dyed it recently. Do you like it?']],
          'id:photo': [[P, 'Your hair looks different in this photograph.'], [T, 'Oh! I dyed it recently. Do you like it?']],
        },
        wrong: ['pass:expiry'],
        caught: [[P, 'Your passport expired on the 30th of November.'], [T, 'Oh, sugarplums! I knew I forgot something!']] },
      { key: 'granny', name: 'Elisabeth', cover: 'blue', verdict: 'approve', extra: ['permit', 'permit-granny.png'],
        arrive: 'Good morning, dear. I\'ve brought some lovely Christmas baking.',
        ok: 'Thank you, sweetheart. Come visit my stall later!' },
      { key: 'hans', name: 'Hans', cover: 'green', verdict: 'deny', extra: ['permit', 'permit-hans.png'],
        arrive: 'Guten Morgen! I\'m here to sell the finest beer in Germany!',
        spots: { 'pass:photo': [[P, 'You had a beard in this photograph.'], [T, 'I shaved it for the market! Very smart, ja?']] },
        wrong: ['permit:name', 'pass:name'],
        caught: [[P, 'The name on your vendor permit doesn\'t match your passport.'], [T, 'Hey! I\'m honest!'],
          [T, 'Honest Müller! That\'s what everyone calls me. I\'m a very honest man!'],
          [P, 'Your documents must contain matching names.'], [T, 'Ach, you cannot be serious!']] },
      { key: 'snowman', name: 'Schneemann', cover: 'blue', verdict: 'deny',
        arrive: 'Lovely weather we\'re having!',
        wrong: ['pass:photo'],
        caught: [[P, 'This photograph doesn\'t appear to be you.'], [T, 'Oh no! That\'s my wife\'s photograph!'],
          [P, 'I\'m afraid I cannot accept this passport.'], [T, 'She\'s going to melt when she hears about this!']] },
      { key: 'krampus', name: 'Krampus', cover: 'red', verdict: 'approve',
        arrive: 'What are you staring at?', ok: 'Finally. Someone who actually reads the paperwork.',
        spots: { 'pass:photo': [[P, 'Is this really you?'], [T, 'Who else would look like this?']] } },
      { key: 'josef', name: 'Josef', cover: 'green', verdict: 'approve', extra: ['permit', 'permit-josef.png'],
        arrive: 'A beautiful day for a Christmas market, isn\'t it?', ok: 'Danke schön! Merry Christmas!' },
      { key: 'greta', name: 'Greta', cover: 'blue', verdict: 'deny', gift: true,
        arrive: 'Hello! I\'m just bringing a little Christmas present for someone.',
        spots: { 'pass:photo': [[P, 'Your hair looks different in this photograph.'], [T, 'I changed it! That\'s allowed, isn\'t it?']] },
        wrong: ['coal'],
        caught: [[P, 'Coal is prohibited inside the Christmas market.'], [T, 'But it\'s only a little Christmas joke!'],
          [P, 'I\'m afraid you cannot bring it inside.']] },
      { key: 'karl', name: 'Karl', cover: 'blue', verdict: 'deny', extra: ['id', 'id-karl.png'],
        arrive: 'Police officer. Everything should be in order.',
        wrong: ['id:name', 'pass:name'],
        caught: [[P, 'Your name is spelled differently on these documents.'], [T, 'It\'s one letter! Surely you can overlook that?'],
          [P, 'The regulations apply to everyone.'], [T, 'Fine. I\'ll have it corrected.']] },
      { key: 'lukas', name: 'Lukas', cover: 'green', verdict: 'approve',
        arrive: 'Brrr! It\'s freezing out here. May I come inside?', ok: 'Thank you! Have a wonderful Christmas!',
        spots: { 'pass:photo': [[P, 'It\'s hard to see your face under all that.'], [T, 'Sorry! It\'s very cold today.']] } },
    ];
    // what the inspector says about a field that's fine
    const FINE = {
      photo: 'Yes, that\'s you.', name: 'The name is correct.', sex: 'That\'s correct.', expiry: 'Still valid.',
      valid: 'Still valid.', job: 'That\'s in order.', number: 'The number is fine.',
    };

    /* ---------- state ---------- */
    const params = new URLSearchParams(location.search);
    const jump = params.get('d8');
    let me = 'melka', spouse = 'coby';
    const NAMES = { melka: 'Melka', coby: 'Coby' };
    let money = 5, served = 0;
    let dead = false;
    let visitor = null;          // the one at the window
    let canDecide = false;       // papers are on the desk and nothing's been decided
    let bellReady = false;
    let inspecting = false;
    let docs = [];               // papers on the desk
    let zTop = 10;
    const timers = new Set();

    /* ---------- helpers ---------- */
    const el = A.el;
    function wait(ms) {
      return new Promise((res) => {
        const t = setTimeout(() => { timers.delete(t); if (!dead) res(); }, ms);
        timers.add(t);
      });
    }
    function place(e, x, y, w, h) {
      e.style.left = (x / SW * 100) + '%';
      e.style.top = (y / SH * 100) + '%';
      if (w != null) e.style.width = (w / SW * 100) + '%';
      if (h != null) e.style.height = (h / SH * 100) + '%';
    }
    function pic(name, cls) {
      const i = el('img', cls);
      i.src = ART + name + V;
      i.alt = '';
      i.draggable = false;
      return i;
    }
    function sized(name, x, y, scale, cls) {
      const s = SIZE[name] || [100, 100];
      const i = pic(name, 'ckp-abs ' + (cls || ''));
      place(i, x, y, s[0] * scale, s[1] * scale);
      return i;
    }
    function toStage(e) {
      const r = stage.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * SW, (e.clientY - r.top) / r.height * SH];
    }

    /* ---------- build ---------- */
    const wrap = el('div', 'ckp');
    const stage = el('div', 'ckp-stage');
    wrap.appendChild(stage);
    const bar = el('div', 'ckp-bar');
    const muteBtn = el('button', null, 'Music: on');
    const fullBtn = el('button', null, 'Full screen');
    bar.append(muteBtn, fullBtn);
    wrap.appendChild(bar);
    root.appendChild(wrap);

    // outside
    const outClip = el('div', 'ckp-clip');
    place(outClip, OUT.x, OUT.y, OUT.w, OUT.h);
    const outImg = pic('outside.webp', 'ckp-fill');
    outImg.alt = 'The checkpoint outside: a little booth, a red and white barrier and the Christmas market behind it';
    outClip.appendChild(outImg);
    stage.appendChild(outClip);

    // booth window, with the face behind the glass
    const winClip = el('div', 'ckp-clip');
    place(winClip, WIN.x, WIN.y, WIN.w, WIN.h);
    const winImg = pic('window.webp');
    winImg.style.width = (1672 * WIN_S / WIN.w * 100) + '%';
    winImg.style.left = (-WIN.crop[0] * WIN_S / WIN.w * 100) + '%';
    winImg.style.top = (-WIN.crop[1] * WIN_S / WIN.h * 100) + '%';
    winClip.appendChild(winImg);
    stage.appendChild(winClip);
    const glass = el('div', 'ckp-clip');
    place(glass, GLASS[0], GLASS[1], GLASS[2] - GLASS[0], GLASS[3] - GLASS[1]);
    const face = pic('face-santa-0.png', 'ckp-hidden');
    glass.appendChild(face);
    stage.appendChild(glass);

    // speech bubble
    const bub = el('div', 'ckp-abs');
    const BUB = [14, 726, 612, 133.5];
    place(bub, ...BUB);
    const bubImg = pic('bubble.png', 'ckp-bubble-img');
    bubImg.style.cssText = 'left:0;top:0;width:100%;height:100%';
    const sayBox = el('div', 'ckp-say');
    sayBox.style.cssText = 'left:4.5%;top:21%;width:91%;height:70%';
    const whoEl = el('span', 'ckp-who');
    const textEl = el('span');
    sayBox.append(whoEl, textEl);
    const more = el('div', 'ckp-more', '▶');
    more.style.cssText = 'right:3.2%;bottom:6%';
    bub.append(bubImg, sayBox, more);
    stage.appendChild(bub);
    const hint = el('div', 'ckp-hint');
    place(hint, 10, 866, 620, 30);
    stage.appendChild(hint);

    // the desk
    const deskImg = pic('desk.webp', 'ckp-abs');
    place(deskImg, DESK.x, DESK.y, DESK.w, DESK.h);
    stage.appendChild(deskImg);
    const docLayer = el('div', 'ckp-abs');
    docLayer.style.cssText = 'inset:0';
    stage.appendChild(docLayer);

    const tools = el('div', 'ckp-abs');
    tools.style.cssText = 'inset:0;pointer-events:none;z-index:500';
    stage.appendChild(tools);
    const plaque = sized('plaque.png', 656, 12, 0.6);
    const moneyEl = el('div', 'ckp-plaque-text');
    place(moneyEl, 668, 40, 100, 40);
    const countEl = el('div', 'ckp-plaque-text');
    place(countEl, 850, 40, 100, 40);
    const dateEl = el('div', 'ckp-date', '6 December 2026');
    place(dateEl, 664, 104, 300, 30);
    const bookShut = sized('rulebook-shut.png', 1470, 116, 0.6, 'ckp-btn');
    bookShut.alt = 'Rulebook';
    const bookLbl = el('div', 'ckp-hint', 'Rules');
    place(bookLbl, 1470, 204, 124, 24);
    const stampOk = sized('stamp-green.png', 1468, 262, 0.7, 'ckp-stamp');
    stampOk.alt = 'Approve stamp';
    const stampNo = sized('stamp-red.png', 1470, 408, 0.7, 'ckp-stamp');
    stampNo.alt = 'Deny stamp';
    const okLbl = el('div', 'ckp-hint', 'Approve');
    place(okLbl, 1462, 378, 135, 24);
    const noLbl = el('div', 'ckp-hint', 'Deny');
    place(noLbl, 1462, 524, 135, 24);
    const inspectBtn = sized('btn-inspect.png', 1436, 792, 0.34, 'ckp-btn');
    inspectBtn.alt = 'Inspect';
    // the bell sits on the booth counter, in front of whoever's at the window
    const bell = sized('bell.png', 150, 548, 0.5, 'ckp-btn');
    bell.alt = 'Bell: call the next visitor';
    bell.style.zIndex = 400;
    stage.appendChild(bell);
    for (const t of [plaque, moneyEl, countEl, dateEl, bookShut, bookLbl, stampOk, stampNo, okLbl, noLbl, inspectBtn]) {
      t.style.pointerEvents = t.classList.contains('ckp-hint') || t.classList.contains('ckp-plaque-text') || t.classList.contains('ckp-date') || t === plaque ? 'none' : 'auto';
      tools.appendChild(t);
    }
    function drawMoney() {
      moneyEl.textContent = '€' + money;
      countEl.textContent = Math.min(served + (visitor ? 1 : 0), 10) + '/10';
    }
    drawMoney();

    // right / wrong card
    const resultImg = pic('result-right.png', 'ckp-abs ckp-hidden');
    resultImg.style.zIndex = 900;
    stage.appendChild(resultImg);

    // a see-through cover that catches clicks while someone is talking
    const catcher = el('div', 'ckp-abs ckp-hidden');
    catcher.style.cssText += ';inset:0;z-index:1000;cursor:pointer';
    stage.appendChild(catcher);
    const choiceBox = el('div', 'ckp-choices ckp-hidden');
    stage.appendChild(choiceBox);
    const black = el('div', 'ckp-black');
    stage.appendChild(black);

    /* ---------- sound: everything made on the spot, quietly ---------- */
    let ac = null, master = null, musicGain = null, sfxGain = null, musicOn = true, musicTimer = 0;
    function audio() {
      if (ac) return ac;
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
      sfxGain = ac.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
      return ac;
    }
    function tone(freq, t, dur, vol, type, dest) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || sfxGain);
      o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(t, dur, vol, lo, hi) {
      const n = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = ac.createBufferSource(); s.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = (lo + hi) / 2; f.Q.value = (lo + hi) / 2 / (hi - lo);
      const g = ac.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(sfxGain);
      s.start(t);
    }
    const sfx = {
      step() { if (!audio()) return; noise(ac.currentTime, 0.07, 0.35, 300, 900); },
      bell() { if (!audio()) return; const t = ac.currentTime; for (const [f, v] of [[1318, .25], [2637, .08], [3951, .04]]) tone(f, t, 1.4, v); },
      paper() { if (!audio()) return; noise(ac.currentTime, 0.16, 0.5, 1800, 5000); },
      open() { if (!audio()) return; const t = ac.currentTime; noise(t, 0.12, 0.4, 900, 3000); tone(140, t, 0.12, 0.25, 'triangle'); },
      stamp() { if (!audio()) return; const t = ac.currentTime; tone(90, t, 0.18, 0.6, 'sine'); noise(t, 0.09, 0.7, 200, 1400); },
      gift() { if (!audio()) return; const t = ac.currentTime; noise(t, 0.3, 0.45, 2500, 7000); tone(660, t + 0.15, 0.3, 0.08); tone(990, t + 0.25, 0.4, 0.06); },
      right() { if (!audio()) return; const t = ac.currentTime; tone(784, t, 0.35, 0.18); tone(1175, t + 0.12, 0.55, 0.16); },
      wrong() { if (!audio()) return; const t = ac.currentTime; tone(392, t, 0.4, 0.16, 'triangle'); tone(311, t + 0.16, 0.6, 0.14, 'triangle'); },
      coins() { if (!audio()) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) { tone(2200 + Math.random() * 900, t + i * 0.11, 0.18, 0.07); tone(3300 + Math.random() * 900, t + i * 0.11 + 0.02, 0.12, 0.03); } },
      blip() { if (!audio()) return; tone(520, ac.currentTime, 0.05, 0.03, 'square'); },
    };

    // music: an original little music-box waltz. Two moods: the working day, and the ending.
    const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const DAY = {
      beat: 60 / 104,
      chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50], [48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 53]],
      tune: [[76, 2], [74, 1], [72, 3], [69, 2], [72, 1], [77, 3], [76, 1], [74, 1], [72, 1], [71, 3],
             [72, 2], [76, 1], [79, 3], [81, 2], [77, 1], [72, 3], [77, 1], [76, 1], [74, 1], [79, 3]],
    };
    const NIGHT = {
      beat: 60 / 76,
      chords: [[41, 45, 48], [40, 43, 47], [38, 41, 45], [43, 47, 50], [41, 45, 48], [40, 43, 47], [38, 41, 45], [36, 40, 43]],
      tune: [[72, 2], [69, 1], [72, 3], [71, 2], [67, 1], [71, 3], [69, 2], [65, 1], [69, 3], [71, 3],
             [72, 2], [76, 1], [77, 3], [76, 2], [72, 1], [71, 3], [69, 2], [71, 1], [74, 3], [72, 3]],
    };
    let song = DAY, songAt = 0, tuneI = 0, tuneAt = 0, barN = 0;
    function playSong(s) {
      if (!audio()) return;
      song = s; barN = 0; tuneI = 0;
      songAt = tuneAt = ac.currentTime + 0.15;
      clearInterval(musicTimer);
      musicTimer = setInterval(schedule, 120);
      schedule();
    }
    function schedule() {
      if (!ac || dead) return;
      const ahead = ac.currentTime + 0.5;
      const b = song.beat;
      while (songAt < ahead) {
        const ch = song.chords[barN % song.chords.length];
        // oom-pah-pah: low root, then the chord twice, very soft
        tone(NOTE(ch[0] - 12), songAt, b * 1.6, 0.09, 'triangle', musicGain);
        for (let k = 1; k <= 2; k++) for (const n of ch) tone(NOTE(n + 12), songAt + b * k, b * 0.8, 0.025, 'sine', musicGain);
        songAt += b * 3; barN++;
      }
      while (tuneAt < ahead) {
        const [n, len] = song.tune[tuneI % song.tune.length];
        tone(NOTE(n), tuneAt, b * len * 0.95 + 0.3, 0.07, 'sine', musicGain);
        tone(NOTE(n + 12), tuneAt, 0.35, 0.02, 'sine', musicGain);    // the music-box ping
        tuneAt += b * len; tuneI++;
      }
    }
    function setMusic(on) {
      musicOn = on;
      muteBtn.textContent = 'Music: ' + (on ? 'on' : 'off');
      if (musicGain) musicGain.gain.setTargetAtTime(on ? (song === NIGHT ? 0.24 : 0.32) : 0, ac.currentTime, 0.2);
    }
    muteBtn.addEventListener('click', () => setMusic(!musicOn));
    fullBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (stage.requestFullscreen) stage.requestFullscreen();
    });

    /* ---------- the face in the window ---------- */
    let faceKey = null, faceFrame = 0, talkTimer = 0;
    function showFace(key, frame) {
      faceKey = key;
      if (!key) { face.classList.add('ckp-hidden'); return; }
      const [w, h] = FACE[key];
      const gw = GLASS[2] - GLASS[0], gh = GLASS[3] - GLASS[1];
      const fw = w * FACE_S, fh = h * FACE_S;
      face.style.width = (fw / gw * 100) + '%';
      face.style.height = (fh / gh * 100) + '%';
      face.style.left = ((gw - fw) / 2 / gw * 100) + '%';
      face.style.top = ((gh - fh * 0.86) / gh * 100) + '%';
      setFrame(frame || 0);
      face.classList.remove('ckp-hidden');
    }
    function setFrame(f) {
      faceFrame = f;
      if (faceKey) face.src = ART + 'face-' + faceKey + '-' + f + '.png' + V;
    }
    function talk(on, rest) {
      clearInterval(talkTimer);
      if (on) {
        let open = true;
        setFrame(1);
        talkTimer = setInterval(() => { open = !open; setFrame(open ? 1 : 0); }, 170);
      } else if (rest != null) setFrame(rest);
    }
    // preload faces so the poses swap without flicker
    for (const k of Object.keys(FACE)) for (let f = 0; f < 4; f++) { const i = new Image(); i.src = ART + 'face-' + k + '-' + f + '.png' + V; }

    /* ---------- talking ---------- */
    let advance = null;
    catcher.addEventListener('pointerdown', (e) => { e.preventDefault(); if (advance) advance(); });
    function onKey(e) {
      if (e.code === 'Space' || e.key === ' ') {
        if (advance) { e.preventDefault(); advance(); }
        else if (!choiceBox.classList.contains('ckp-hidden')) e.preventDefault();
      }
    }
    document.addEventListener('keydown', onKey);

    // who: 'me', 'them' (whoever's in the window), or a name for someone not in the window
    async function line(who, text, o = {}) {
      if (dead) return;
      const label = who === P ? NAMES[me] : who === T ? (o.name || (visitor ? visitor.name : NAMES[spouse])) : who;
      whoEl.textContent = label;
      textEl.textContent = '';
      bub.classList.remove('ckp-hidden');
      more.classList.add('ckp-hidden');
      catcher.classList.remove('ckp-hidden');
      const theirs = who === T;
      if (theirs && faceKey) talk(true);
      else if (faceKey && o.listen != null) setFrame(o.listen);
      let done = false;
      await new Promise((res) => {
        let i = 0;
        const step = setInterval(() => {
          if (dead) { clearInterval(step); return; }
          i += 1;
          textEl.textContent = text.slice(0, i);
          if (i % 3 === 0) sfx.blip();
          if (i >= text.length) finishTyping();
        }, 26);
        timers.add(step);
        function finishTyping() {
          clearInterval(step);
          textEl.textContent = text;
          done = true;
          if (theirs && faceKey) talk(false, o.rest != null ? o.rest : 0);
          // a line that doesn't wait: it stays in the bubble, and play goes on
          if (o.auto) { advance = null; res(); return; }
          more.classList.remove('ckp-hidden');
        }
        advance = () => {
          if (!done) { finishTyping(); return; }
          advance = null;
          res();
        };
      });
      catcher.classList.add('ckp-hidden');
      more.classList.add('ckp-hidden');
    }
    function quiet(msg) {
      whoEl.textContent = '';
      textEl.textContent = msg || '';
      more.classList.add('ckp-hidden');
    }
    function choose(options) {
      return new Promise((res) => {
        bub.classList.add('ckp-hidden');
        choiceBox.innerHTML = '';
        choiceBox.classList.remove('ckp-hidden');
        options.forEach((t, i) => {
          const b = el('button', 'ckp-choice', t);
          b.type = 'button';
          b.addEventListener('click', () => {
            choiceBox.classList.add('ckp-hidden');
            bub.classList.remove('ckp-hidden');
            res(i);
          });
          choiceBox.appendChild(b);
        });
        choiceBox.firstChild.focus({ preventScroll: true });
      });
    }

    /* ---------- people walking outside ---------- */
    // spots in the outside picture's pixels (feet, middle)
    const BOOTH_SPOT = [560, 845];
    const QUEUE = (i) => [905 + i * 78, 912 - (i % 2) * 10];
    const SHADOW_H = 150;    // how tall the walking shadows are, in outside pixels
    function shadow(kind, frame) {
      const i = pic('walk-' + kind + '-' + frame + '.png', 'ckp-abs');
      i.dataset.kind = kind;
      outClip.appendChild(i);
      return i;
    }
    function putShadow(s, x, y, scale) {
      scale = scale || 1;
      const k = s.dataset.kind;
      const [w, h] = SIZE['walk-' + k + '.png'];
      const hh = SHADOW_H * scale, ww = w * hh / h;
      s.style.left = ((x - ww / 2) / OUT.img[0] * 100) + '%';
      s.style.top = ((y - hh) / OUT.img[1] * 100) + '%';
      s.style.width = (ww / OUT.img[0] * 100) + '%';
      s.style.height = (hh / OUT.img[1] * 100) + '%';
      s.style.zIndex = Math.round(y);
    }
    function setKind(s, kind, frame) {
      s.dataset.kind = kind;
      s.src = ART + 'walk-' + kind + '-' + frame + '.png' + V;
    }
    // walk along points [[x, y, scale], ...], stop-motion: a step every 150 ms
    async function walk(s, pts, from) {
      let [x, y, sc] = from;
      const seq = [0, 1, 2, 1];
      let f = 0;
      for (const [tx, ty, ts] of pts) {
        const dist = Math.hypot(tx - x, ty - y);
        const n = Math.max(1, Math.round(dist / 26));
        const dir = tx < x ? 'left' : 'right';
        const [x0, y0, s0] = [x, y, sc];
        for (let i = 1; i <= n; i++) {
          if (dead) return;
          f = (f + 1) % 4;
          setKind(s, dir, seq[f]);
          x = x0 + (tx - x0) * i / n; y = y0 + (ty - y0) * i / n; sc = s0 + ((ts == null ? s0 : ts) - s0) * i / n;
          putShadow(s, x, y, sc);
          sfx.step();
          await wait(150);
        }
      }
      setKind(s, 'stand', 0);
      putShadow(s, x, y, sc);
    }
    let queue = [];
    function drawQueue() {
      queue.forEach((s, i) => { setKind(s, 'stand', i % 3); putShadow(s, ...QUEUE(i)); });
    }

    /* ---------- papers ---------- */
    function addDoc(kind, imgName, x, y, scale, o = {}) {
      const s = o.size || SIZE[imgName] || SIZE['permit.png'];
      const d = { kind, img: imgName, scale, w: s[0] * scale, h: s[1] * scale, x, y, fields: o.fields || null, el: el('div', 'ckp-doc') };
      d.pic = pic(imgName);
      d.el.appendChild(d.pic);
      docLayer.appendChild(d.el);
      d.el.style.zIndex = ++zTop;
      moveDoc(d, x, y);
      docs.push(d);
      wireDoc(d);
      return d;
    }
    function moveDoc(d, x, y) {
      d.x = Math.max(DOC_AREA[0], Math.min(DOC_AREA[2] - d.w, x));
      d.y = Math.max(DOC_AREA[1], Math.min(DOC_AREA[3] - d.h, y));
      place(d.el, d.x, d.y, d.w, d.h);
    }
    function swapDoc(d, imgName, size, scale, fields) {
      d.img = imgName; d.scale = scale; d.w = size[0] * scale; d.h = size[1] * scale; d.fields = fields;
      d.pic.src = ART + imgName + V;
      moveDoc(d, d.x, d.y);
    }
    function removeDoc(d) {
      d.el.remove();
      docs = docs.filter((x) => x !== d);
    }
    function clearDocs(keepBook) {
      for (const d of docs.slice()) if (!(keepBook && d.kind === 'book')) removeDoc(d);
    }
    function wireDoc(d) {
      let start = null, off = null, moved = false;
      d.el.addEventListener('pointerdown', (e) => {
        if (busyTalking()) return;
        e.preventDefault();
        d.el.setPointerCapture(e.pointerId);
        d.el.style.zIndex = ++zTop;
        const p = toStage(e);
        start = p; off = [p[0] - d.x, p[1] - d.y]; moved = false;
        sfx.paper();
      });
      d.el.addEventListener('pointermove', (e) => {
        if (!start) return;
        const p = toStage(e);
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < 6) return;
        if (inspecting) return;
        moved = true;
        d.el.classList.add('held');
        moveDoc(d, p[0] - off[0], p[1] - off[1]);
      });
      const up = (e) => {
        if (!start) return;
        const p = toStage(e);
        start = null;
        d.el.classList.remove('held');
        if (!moved) clickDoc(d, [(p[0] - d.x) / d.scale, (p[1] - d.y) / d.scale]);
      };
      d.el.addEventListener('pointerup', up);
      d.el.addEventListener('pointercancel', () => { start = null; d.el.classList.remove('held'); });
    }
    const busyTalking = () => !catcher.classList.contains('ckp-hidden') || !choiceBox.classList.contains('ckp-hidden');

    function openPassport(d) {
      if (d.kind !== 'pass-shut') return;
      sfx.open();
      d.kind = 'pass';
      const key = visitor.key;
      swapDoc(d, 'open-' + key + '.png', PASS[key], 0.72, passFields(key));
      moveDoc(d, d.x - 40, d.y + 30);
    }
    function clickDoc(d, pt) {
      if (d.kind === 'pass-shut') { openPassport(d); return; }
      if (d.kind === 'book') { removeDoc(d); sfx.paper(); return; }
      if (d.kind === 'gift') {
        if (!canDecide) return;
        sfx.gift();
        d.kind = 'gift-open';
        swapDoc(d, 'gift-open.png', SIZE['gift-open.png'], 0.75, null);
        const coal = addDoc('coal', 'coal.png', d.x + d.w * 0.28, d.y + d.h * 0.02, 0.5);
        coal.el.style.zIndex = ++zTop;
        return;
      }
      if (d.kind === 'coal') { if (canDecide) spotted('coal'); return; }
      if (!canDecide || !d.fields) return;
      for (const [f, r] of Object.entries(d.fields)) {
        if (pt[0] >= r[0] && pt[0] <= r[2] && pt[1] >= r[1] && pt[1] <= r[3]) {
          spotted(d.kind + ':' + f);
          return;
        }
      }
    }

    /* ---------- the desk tools ---------- */
    function setInspect(on) {
      inspecting = on;
      stage.classList.toggle('inspecting', on);
      inspectBtn.style.filter = on ? 'brightness(1.35) drop-shadow(0 0 .5cqw #ffe7a8)' : '';
    }
    inspectBtn.addEventListener('click', () => {
      if (busyTalking() || !canDecide) return;
      sfx.paper();
      setInspect(!inspecting);
    });
    bookShut.addEventListener('click', () => {
      if (busyTalking()) return;
      const open = docs.find((d) => d.kind === 'book');
      if (open) { removeDoc(open); sfx.paper(); return; }
      sfx.open();
      addDoc('book', 'rulebook.png', 880, 120, 0.66);
    });
    function setBell(on) {
      bellReady = on;
      bell.classList.toggle('off', !on);
    }
    bell.addEventListener('click', () => {
      if (!bellReady || busyTalking()) return;
      setBell(false);
      sfx.bell();
      nextVisitor();
    });
    stampOk.addEventListener('click', () => stampWith('approve'));
    stampNo.addEventListener('click', () => stampWith('deny'));

    function passportDoc() { return docs.find((d) => d.kind === 'pass' || d.kind === 'pass-shut'); }
    function markPassport(kind) {
      const d = passportDoc();
      if (!d) return;
      if (d.kind === 'pass-shut') openPassport(d);
      const name = kind === 'approve' ? 'mark-approved.png' : 'mark-denied.png';
      const m = pic(name, 'ckp-mark');
      const s = SIZE[name];
      const mw = s[0] * 0.95, mh = s[1] * 0.95;            // in passport pixels
      const cx = 620, cy = 248;
      const pw = PASS[visitor.key][0], ph = PASS[visitor.key][1];
      m.style.left = ((cx - mw / 2) / pw * 100) + '%';
      m.style.top = ((cy - mh / 2) / ph * 100) + '%';
      m.style.width = (mw / pw * 100) + '%';
      m.style.height = (mh / ph * 100) + '%';
      m.style.transform = 'rotate(' + (kind === 'approve' ? -6 : 5) + 'deg)';
      d.el.appendChild(m);
      d.el.style.zIndex = ++zTop;
      sfx.stamp();
    }

    async function stampWith(kind) {
      if (!canDecide || busyTalking()) return;
      canDecide = false;
      setInspect(false);
      markPassport(kind);
      await wait(700);
      const should = visitor.verdict;
      const right = kind === should;
      if (kind === 'approve') {
        await line(T, right ? visitor.ok : 'Thank you!');
      } else {
        await line(T, right ? 'Hmph. Fine.' : 'But… my papers were in order!', { rest: 2 });
      }
      await done(kind, right);
    }

    // the inspector points at something
    async function spotted(what) {
      if (!canDecide || busyTalking()) return;
      const v = visitor;
      const wasInspecting = inspecting;
      if (!wasInspecting && !(v.wrong && v.wrong.includes(what)) && !(v.spots && v.spots[what])) return;
      setInspect(false);
      inspecting = wasInspecting;
      if (v.wrong && v.wrong.includes(what)) {
        canDecide = false;
        for (const [who, t] of v.caught) await line(who, t, who === P ? { listen: 2 } : { rest: 2 });
        markPassport('deny');
        await wait(700);
        await done('deny', true);
        return;
      }
      const special = v.spots && v.spots[what];
      if (special) {
        for (const [who, t] of special) await line(who, t, who === P ? { listen: 2 } : { rest: 0 });
      } else if (what !== 'coal' && inspecting) {
        const field = what.split(':')[1];
        await line(P, FINE[field] || 'That looks fine.', { listen: 0 });
      }
      inspecting = false;
      if (faceKey) setFrame(0);
      quiet();
    }

    // a decision is made: right/wrong card, money, the visitor leaves
    async function done(kind, right) {
      setInspect(false);
      clearDocs(true);
      sfx.paper();
      money += right ? 5 : -5;
      resultImg.src = ART + (right ? 'result-right.png' : 'result-wrong.png') + V;
      const s = SIZE[right ? 'result-right.png' : 'result-wrong.png'];
      place(resultImg, 652, 6, s[0] * 0.7, s[1] * 0.7);
      for (const e of [plaque, moneyEl, countEl, dateEl]) e.classList.add('ckp-hidden');
      resultImg.classList.remove('ckp-hidden');
      (right ? sfx.right : sfx.wrong)();
      drawMoney();
      quiet();
      await wait(1400);
      resultImg.classList.add('ckp-hidden');
      for (const e of [plaque, moneyEl, countEl, dateEl]) e.classList.remove('ckp-hidden');
      // they leave the window, and the shadow walks off: in to the market, or back where they came from
      showFace(null);
      const s2 = atBooth;
      atBooth = null;
      if (kind === 'approve') await walk(s2, [[760, 845, 1], [950, 690, 0.8], [1050, 560, 0.62], [1090, 505, 0.55]], [...BOOTH_SPOT, 1]);
      else await walk(s2, [[650, 900, 1], [720, 1010, 1]], [...BOOTH_SPOT, 1]);
      s2.remove();
      served++;
      visitor = null;
      drawMoney();
      if (served >= VISITORS.length) { ending(); return; }
      setBell(true);
      quiet();
      hint.textContent = 'Ring the bell to call the next visitor.';
    }

    let atBooth = null;
    async function nextVisitor() {
      hint.textContent = '';
      const v = VISITORS[served];
      const s = queue.shift();
      drawQueue();
      await walk(s, [BOOTH_SPOT.concat(1)], [...QUEUE(0), 1]);
      atBooth = s;
      visitor = v;
      drawMoney();
      showFace(v.key, 3);
      await wait(350);
      await line(T, v.arrive, { rest: 3, auto: true });
      await wait(500);
      // the papers come through the slot
      sfx.paper();
      addDoc('pass-shut', 'shut-' + v.cover + '.png', 690, 330, 0.36);
      if (v.extra) {
        await wait(220); sfx.paper();
        addDoc(v.extra[0], v.extra[1], 860, 520, 0.6, { size: SIZE['permit.png'], fields: PERMIT_FIELDS });
      }
      if (v.gift) {
        await wait(220); sfx.paper();
        addDoc('gift', 'gift.png', 1010, 330, 0.75);
      }
      setFrame(0);
      canDecide = true;
      if (served === 0) hint.textContent = 'Click the passport to open it. Drag papers around the desk.';
      else hint.textContent = '';
    }

    /* ---------- start: who are you? ---------- */
    function pickScreen() {
      const cover = el('div', 'ckp-cover');
      const bg = pic('outside.webp', 'ckp-fill');
      const t1 = el('div', 'ckp-title', 'The Christmas Market Checkpoint');
      t1.style.fontSize = '4.2cqw'; t1.style.top = '7%';
      const t2 = el('div', 'ckp-title', '6 December 2026 · Ten visitors · Who\'s on shift today?');
      t2.style.fontSize = '1.9cqw'; t2.style.top = '17%';
      cover.append(bg, t1, t2);
      for (const [who, x] of [['melka', 470], ['coby', 830]]) {
        const p = el('button', 'ckp-pick');
        p.type = 'button';
        p.style.background = 'none'; p.style.border = 'none'; p.style.padding = '0';
        const [w, h] = FACE[who];
        place(p, x, 290, 300, 300 * h / w + 60);
        p.append(pic('face-' + who + '-0.png'), document.createTextNode(NAMES[who]));
        p.setAttribute('aria-label', 'Play as ' + NAMES[who]);
        p.addEventListener('click', () => {
          me = who; spouse = who === 'melka' ? 'coby' : 'melka';
          audio();
          if (ac && ac.state === 'suspended') ac.resume();
          sfx.bell();
          playSong(DAY);
          cover.remove();
          intro();
        });
        cover.appendChild(p);
      }
      stage.appendChild(cover);
    }

    async function intro() {
      queue = [];
      for (let i = 0; i < VISITORS.length - served; i++) queue.push(shadow('stand', i % 3));
      drawQueue();
      setBell(false);
      showFace(spouse, 0);
      const S = NAMES[spouse];
      const said = [
        'Hello darling! I\'m so happy we get to work together for the day!',
        'We\'ve got ten visitors to check before we can enjoy the Christmas market ourselves.',
        'Everyone needs a valid passport. Make sure their photograph matches their appearance and that their documents haven\'t expired.',
        'Anyone working at the market needs the appropriate identification or vendor permit. All names must match!',
        'Don\'t forget to inspect any suspicious presents. Coal is strictly prohibited inside the Christmas market.',
        'If you find something wrong, click on the discrepancy. If everything looks correct, approve their passport.',
        'Every correct decision earns us €5, but mistakes will cost us €5.',
        'Good luck, my love! I\'ll see you when we\'re finished.',
      ];
      for (const t of said) await line(T, t, { name: S });
      showFace(null);
      quiet();
      setBell(true);
      hint.textContent = 'Ring the bell to call the first visitor.';
    }

    /* ---------- the ending ---------- */
    async function ending() {
      setBell(false);
      hint.textContent = '';
      clearDocs(false);
      const S = NAMES[spouse];
      showFace(spouse, 0);
      await wait(400);
      await line(T, 'Congratulations, darling! That was a hard day\'s work.', { name: S });
      await line(T, 'Come on, step out for a moment.', { name: S });
      quiet();
      black.classList.add('on');
      await wait(450);
      showFace(null);

      // the booth up close, with the two of them behind the counter
      const cover = el('div', 'ckp-cover');
      const bg = pic('outside.webp', 'ckp-fill');
      const [bw, bh] = SIZE['booth.png'];
      const bs = 870 / bh;
      const bx = (SW - bw * bs) / 2, by = 14;
      const booth = sized('booth.png', bx, by, bs);
      const G = [100, 110, 337, 232];    // the glass, in booth.png
      const gx = bx + G[0] * bs, gy = by + G[1] * bs, gw = (G[2] - G[0]) * bs, gh = (G[3] - G[1]) * bs;
      const us = el('div', 'ckp-clip');
      place(us, gx, gy, gw, gh);
      const usImg = pic('us-hug.png');
      us.appendChild(usImg);
      function showUs(name) {
        const [w, h] = SIZE[name];
        const sc = gh * 0.97 / h;
        usImg.src = ART + name + V;
        usImg.style.width = (w * sc / gw * 100) + '%';
        usImg.style.height = (h * sc / gh * 100) + '%';
        usImg.style.left = ((gw - w * sc) / 2 / gw * 100) + '%';
        usImg.style.top = ((gh - h * sc) / gh * 100) + '%';
      }
      showUs('us-hug.png');
      // the day's money on the plaque, either side of the eagle
      const PL = 0.9, plW = 508 * PL, plX = SW / 2 - plW / 2, plY = 4;
      const moneyPlaque = sized('plaque.png', plX, plY, PL, 'ckp-hidden');
      const earnedText = el('div', 'ckp-plaque-text ckp-hidden', 'Earned');
      place(earnedText, plX + plW * 0.06, plY + 52, plW * 0.3, 50);
      const moneyText = el('div', 'ckp-plaque-text ckp-hidden');
      place(moneyText, plX + plW * 0.64, plY + 52, plW * 0.3, 50);
      earnedText.style.fontSize = moneyText.style.fontSize = '2.2cqw';
      cover.append(bg, booth, us, moneyPlaque, earnedText, moneyText);
      stage.appendChild(cover);
      // the speech bubble and choices move to the bottom middle, over the scene
      place(bub, 494, 742, 612, 133.5);
      bub.style.zIndex = 1150;
      place(choiceBox, 560, 670, 480);
      setMusic(musicOn);
      if (musicOn && musicGain) musicGain.gain.setTargetAtTime(0.24, ac.currentTime, 0.5);
      playSong(NIGHT);
      black.classList.remove('on');
      await wait(500);

      const them = { name: S };
      await line(T, 'We did good.', them);
      await choose(['Yes, we did.', 'Anything for our future.', 'Anything for Christmas.']);
      showUs('us-money.png');
      for (const e of [moneyPlaque, earnedText, moneyText]) e.classList.remove('ckp-hidden');
      let shown = 0;
      sfx.coins();
      while (shown < money) { shown = Math.min(money, shown + 5); moneyText.textContent = '€' + shown; await wait(110); }
      moneyText.textContent = '€' + money;
      await line(T, 'The money sure does help.', them);
      await line(P, 'We can spoil our cats so much!');
      await line(T, 'Are you thinking what I\'m thinking?', them);
      const c = await choose(['Hot chocolate?', 'Bedtime?', 'Dinner time?']);
      if (c === 0) await line(T, 'Yes!! You read my mind. I love you!', them);
      else await line(T, 'Not yet, silly. Let\'s drink some cocoa.', them);
      for (const e of [moneyPlaque, earnedText, moneyText]) e.classList.add('ckp-hidden');
      showUs('us-cocoa.png');
      await line(P, 'I love you so much.');
      await line(T, 'I love you more than anything.', them);
      await line(P, 'Merry Christmas, my love.');
      await line(T, 'Merry Christmas.', them);
      bub.classList.add('ckp-hidden');
      showUs('us-kiss.png');
      await wait(4500);
      black.classList.add('slow', 'on');
      if (musicGain) musicGain.gain.setTargetAtTime(0, ac.currentTime, 1.2);
      await wait(1800);
      const endText = el('div', 'ckp-end-text', 'Merry Christmas, my love.');
      stage.appendChild(endText);
      await wait(60);
      endText.classList.add('on');
      await wait(3500);
      const back = el('button', 'ckp-again', 'Back to the calendar');
      back.type = 'button';
      back.addEventListener('click', () => A.close());
      stage.appendChild(back);
    }

    /* ---------- go ---------- */
    setBell(false);
    quiet();
    if (jump === 'end') {
      served = VISITORS.length; money = 55;
      drawMoney();
      audio(); playSong(DAY);
      ending();
    } else if (jump && +jump >= 1 && +jump <= 10) {
      served = +jump - 1; money = 5 + served * 5;
      drawMoney();
      queue = [];
      for (let i = 0; i < VISITORS.length - served; i++) queue.push(shadow('stand', i % 3));
      drawQueue();
      setBell(true);
    } else {
      pickScreen();
    }

    return () => {
      dead = true;
      advance = null;
      for (const t of timers) { clearTimeout(t); clearInterval(t); }
      clearInterval(talkTimer);
      clearInterval(musicTimer);
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement === stage) document.exitFullscreen();
      if (ac) ac.close();
    };
  },
});
