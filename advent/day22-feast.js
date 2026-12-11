/* Day 22: The Feast of the Winter Star. A Stardew-style day in town: it's the town Secret
   Santa, Coby drew Melka, and he has until the 6pm feast to find her the perfect present.
   Two town maps (south: home, the bakery, the pet shop, Walter's lock shop, the pond; north:
   the church, the library, the café, the big tree) and five rooms to walk into. People are
   drawn smaller the further back they stand, so the rooms have depth.
   Every first chat costs ten minutes. Three villagers are stuck on their own Secret Santa
   and four have little errands: all optional, counted at the end.
   Nebuchadnezzar (the ginger kitten) and Osmosis (the Aussie pup) are gifts she loves: 4 of
   5 hearts. The keys (moving in together) are the perfect gift: all 5 hearts and the kiss.
   For the keys: hear Walter's story, take the spare key from the hook at home, have Walter
   cut it. Any gift then gets wrapped at home, and the feast starts at the big tree up north.
   The pictures are hers, cut from her sheets by tools/make_door22_art.py. Side-on poses
   face right; left is a mirror. Only Melka's blushing face is used: nobody else blushes.
   Testing: ?peek&d22=kitten|puppy|keys|none goes straight to the feast with that gift,
   d22=late starts the day at 5:20pm, d22=north starts by the church. */
Advent.day(22, {
  title: 'Day 22 · The Feast of the Winter Star',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door22/';
    const V = '?v=6';
    const TEST = new URLSearchParams(location.search).get('d22');

    const VW = 980, VH = 540;              // the canvas
    const START = 9 * 60, FEAST = 18 * 60; // minutes since midnight
    const TICK = 12200;                    // real ms per 10 town minutes (about 11 minutes a day)
    const CHAT = 10;                       // minutes for a first chat

    /* ---------- the places ----------
       Everything is in the picture's own pixels. walk: where feet can go; block: furniture
       and lamp posts inside those; depth: [far y, height there, near y, height there] for how
       tall a person is; out: a door or edge that leads somewhere else. */
    const SCENES = {
      south: {
        img: 'town-south', w: 1536, h: 1024, town: true, zoom: 1, depth: [0, 66, 1024, 66],
        walk: [[315, 320, 372, 540], [150, 515, 620, 592], [150, 515, 202, 992], [150, 912, 1392, 992],
          [590, 330, 1062, 700], [778, 690, 838, 992], [1040, 515, 1392, 592], [1338, 515, 1392, 992],
          [735, 0, 792, 340], [1060, 398, 1330, 525]],
        block: [[625, 380, 785, 520], [845, 375, 1000, 515], [752, 445, 868, 640],   // stalls, tree
          [1192, 440, 1285, 490]],                                                  // the bench by the pond
        edges: [{ zone: [735, 0, 792, 30], dir: 'up', to: 'north', at: [770, 1000, 'up'] }],
      },
      north: {
        img: 'town-north', w: 1536, h: 1024, town: true, zoom: 1, depth: [0, 66, 1024, 66],
        walk: [[480, 330, 1030, 560], [250, 440, 520, 520], [1150, 395, 1300, 560], [70, 470, 600, 610],
          [70, 560, 150, 900], [70, 822, 1460, 905], [1390, 450, 1460, 905], [960, 480, 1460, 600],
          [500, 560, 610, 905], [945, 560, 1050, 905], [720, 810, 820, 1024], [705, 130, 815, 300], [600, 280, 920, 336]],
        block: [[700, 440, 820, 515], [440, 545, 530, 592], [1040, 440, 1135, 482], [1330, 440, 1420, 482]],
        edges: [{ zone: [720, 990, 820, 1024], dir: 'down', to: 'south', at: [762, 30, 'down'] }],
      },
      house: {
        img: 'room-house', w: 1536, h: 1024, zoom: 1, depth: [160, 92, 960, 128],
        walk: [[600, 240, 945, 960], [660, 940, 870, 998], [45, 160, 620, 300], [650, 175, 890, 245],
          [915, 170, 1495, 305], [45, 430, 612, 625], [920, 470, 1495, 625], [45, 690, 612, 870],
          [930, 715, 1495, 875]],
        block: [[280, 205, 430, 295], [245, 440, 440, 600], [45, 530, 100, 615], [55, 680, 195, 850],
          [195, 730, 250, 785], [435, 700, 535, 780], [585, 320, 612, 470], [580, 605, 612, 705],
          [918, 320, 952, 470], [922, 605, 956, 712], [975, 395, 1020, 490], [1065, 460, 1155, 600],
          [1180, 500, 1305, 575], [1335, 460, 1425, 600], [1445, 410, 1495, 480], [995, 665, 1065, 770],
          [1165, 660, 1340, 810], [1420, 750, 1495, 830], [1440, 160, 1495, 240]],
        edges: [{ zone: [660, 950, 870, 998], dir: 'down', to: 'south', at: [342, 350, 'down'] }],
        spawn: [765, 925, 'up'],
      },
      bakery: {
        img: 'room-bakery', w: 1672, h: 941, depth: [520, 330, 925, 405],
        walk: [[60, 520, 610, 650], [520, 590, 1320, 925]],
        block: [],
        edges: [{ zone: [60, 520, 165, 650], dir: 'left', to: 'south', at: [385, 935, 'down'] }],
        spawn: [140, 595, 'side'],
      },
      petshop: {
        img: 'room-petshop', w: 1536, h: 1024, depth: [500, 195, 1000, 265],
        walk: [[480, 500, 1010, 905], [680, 895, 860, 1000]],
        block: [[515, 790, 615, 900], [915, 790, 1005, 900]],
        edges: [{ zone: [680, 965, 860, 1000], dir: 'down', to: 'south', at: [520, 935, 'down'] }],
        spawn: [770, 955, 'up'],
      },
      locksmith: {
        img: 'room-locksmith', w: 1536, h: 1024, depth: [640, 215, 1000, 270],
        walk: [[480, 640, 1110, 905], [660, 895, 880, 1000]],
        block: [],
        edges: [{ zone: [660, 965, 880, 1000], dir: 'down', to: 'south', at: [640, 935, 'down'] }],
        spawn: [770, 955, 'up'],
      },
      church: {
        img: 'room-church', w: 1672, h: 941, depth: [565, 235, 940, 365],
        walk: [[640, 640, 1030, 940], [480, 565, 1180, 650]],
        block: [],
        edges: [{ zone: [640, 905, 1030, 940], dir: 'down', to: 'north', at: [320, 490, 'down'] }],
        spawn: [835, 885, 'up'],
      },
      library: {
        img: 'room-library', w: 1671, h: 941, depth: [600, 230, 940, 345],
        walk: [[650, 600, 1020, 940]],
        block: [],
        edges: [{ zone: [650, 905, 1020, 940], dir: 'down', to: 'north', at: [1235, 470, 'down'] }],
        spawn: [835, 885, 'up'],
      },
    };
    // Doors you walk up to and press Space.
    const DOORS = [
      { scene: 'south', x: 342, y: 335, to: 'house', label: 'go home' },
      { scene: 'south', x: 385, y: 920, to: 'bakery', label: 'go into the bakery' },
      { scene: 'south', x: 520, y: 920, to: 'petshop', label: 'go into Whiskers & Wags' },
      { scene: 'south', x: 640, y: 920, to: 'locksmith', label: 'go into Walter’s lock shop' },
      { scene: 'north', x: 320, y: 455, to: 'church', label: 'go into the church' },
      { scene: 'north', x: 1235, y: 410, to: 'library', label: 'go into the library' },
    ];

    // Everyone in town. pace: [x0, x1] walks back and forth.
    const VILLAGERS = {
      walter: { name: 'Walter', scene: 'locksmith', x: 990, y: 680 },
      rosie: { name: 'Rosie', scene: 'south', x: 1240, y: 565 },
      bruno: { name: 'Bruno', scene: 'bakery', x: 1060, y: 650 },
      edith: { name: 'Edith', scene: 'south', x: 1140, y: 955 },
      lottie: { name: 'Lottie', scene: 'petshop', x: 905, y: 545 },
      hank: { name: 'Josh', scene: 'south', x: 300, y: 560, pace: [180, 560] },
      ada: { name: 'Professor Ada', scene: 'north', x: 1330, y: 540 },
      felix: { name: 'Rishi', scene: 'library', x: 965, y: 630 },
      nina: { name: 'Nina', scene: 'north', x: 1120, y: 885 },
      tom: { name: 'Father Tom', scene: 'north', x: 400, y: 585 },
      agnes: { name: 'Sister Agnes', scene: 'church', x: 1090, y: 605 },
      hale: { name: 'Mayor Nikita', scene: 'north', x: 512, y: 480 },
      pete: { name: 'Cade', scene: 'north', x: 400, y: 878, pace: [180, 1340] },
      gus: { name: 'David', scene: 'south', x: 1150, y: 416, faceUp: true },
    };
    const MELKA_PATH = [[700, 700], [980, 700], [1015, 420], [980, 700]];

    /* ---------- pictures ---------- */
    const img = {};
    const load = (n, ext) => { const i = new Image(); i.src = ART + n + (ext || '.png') + V; img[n] = i; };
    Object.values(SCENES).forEach((s) => load(s.img, '.webp'));
    ['down', 'up', 'left', 'right', 'gift-down', 'gift-up', 'gift-left', 'gift-right']
      .forEach((p) => [0, 1, 2, 3, 4, 5, 6, 7].forEach((n) => load('coby-' + p + '-' + n)));
    ['down', 'down-1', 'up', 'up-1', 'side', 'side-1', 'side-2'].forEach((p) => load('melka-' + p));
    Object.keys(VILLAGERS).forEach((v) => ['down', 'up', 'side', 'side-1'].forEach((p) => load(v + '-' + p)));
    ['parky', 'habbi', 'puppy', 'kitten'].forEach((n) => load(n));
    const src = (n) => ART + n + '.png' + V;

    /* ---------- the page ---------- */
    const pic = (name, cls) => {
      const i = A.el('img', cls || '');
      i.src = src(name);
      i.alt = '';
      i.draggable = false;
      return i;
    };
    const wrap = A.el('div', 'fws');
    const hud = A.el('div', 'fws-hud');
    const carryBox = A.el('div', 'fws-carry');
    const clockBox = A.el('div', 'fws-clock');
    hud.append(carryBox, clockBox);

    const board = A.el('div', 'fws-board');
    const cv = A.el('canvas', 'fws-canvas');
    cv.width = VW; cv.height = VH;
    const ctx = cv.getContext('2d');
    const feastBox = A.el('div', 'fws-feast');
    feastBox.appendChild(pic('room-feast', 'fws-feast-bg')).src = ART + 'room-feast.webp' + V;
    const giftPop = feastBox.appendChild(A.el('img', 'fws-gift'));
    giftPop.alt = '';
    const heartsRow = feastBox.appendChild(A.el('div', 'fws-hearts'));
    const heartImgs = [0, 1, 2, 3, 4].map(() => heartsRow.appendChild(pic('heart-empty')));

    const talk = A.el('div', 'fws-talk');
    const talkText = talk.appendChild(A.el('div', 'fws-text'));
    const talkName = talkText.appendChild(A.el('div', 'fws-name'));
    const talkLine = talkText.appendChild(A.el('p', ''));
    const talkChoices = talkText.appendChild(A.el('div', 'fws-choices'));
    const faceBox = talk.appendChild(A.el('div', 'fws-face'));
    const more = talk.appendChild(A.el('div', 'fws-more', '▼'));

    const over = A.el('div', 'fws-over');
    board.append(cv, feastBox, talk, over);
    const hint = A.el('div', 'fws-hint', 'Arrow keys to walk · Space to talk');
    const journal = A.el('div', 'fws-journal');
    // Gift ideas, listed as people mention or offer them.
    const ideasBox = A.el('div', 'fws-ideas');
    const row = A.el('div', 'fws-row');
    row.append(board, ideasBox);
    wrap.append(hud, row, hint, journal);
    root.appendChild(wrap);

    /* ---------- state ---------- */
    let S;
    let mode = 'card';     // card | walk | talk | feast
    let raf = 0, last = 0, clockMs = 0, now = 0;
    const fake2 = () => now;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const held = new Set();

    function newDay() {
      S = {
        scene: 'south',
        min: TEST === 'late' ? 17 * 60 + 20 : START,
        met: {},
        spare: false, gift: null, wrapped: false,
        fish: 0,          // Nina: 1 asked, 2 have the fish, 3 done
        letter: 0,        // Cade's letter: 1 carrying, 2 delivered
        dinner: 0,        // Father Tom's message for Edith: 1 carrying, 2 delivered
        hank: 0,          // 1 asked, 2 Ada answered, 3 told him
        santaTom: 0,      // 1 asked, 2 know the answer, 3 told him
        book: 0,          // Father Tom's book for Sister Agnes: 1 carrying, 2 given
        agnesLetter: 0,   // Sister Agnes's card for Cade: 1 carrying, 2 given
        ideas: [],        // gift ideas heard so far, in order
        agnesHint: false,
        santaBruno: 0,
        santaGus: 0,
        catHeard: false,
        coby: { x: 342, y: 380, face: 'down', flip: false, step: 0, stepAt: 0, moving: false },
        melka: { x: 700, y: 700, face: 'side', flip: false, to: 1, waitUntil: 0, step: 0, stepAt: 0, moving: false },
        pacers: {},
      };
      Object.entries(VILLAGERS).forEach(([id, v]) => {
        if (v.pace) S.pacers[id] = { x: v.x, dir: 1, waitUntil: 0, stopped: false };
      });
      if (TEST === 'north') { S.scene = 'north'; S.coby.x = 420; S.coby.y = 520; }
      clockMs = 0;
      showHud();
    }
    const DEEDS = 9;
    const deeds = () => [S.fish === 3, S.letter === 2, S.dinner === 2, S.hank === 3, S.santaTom === 3,
      S.santaBruno === 3, S.santaGus === 3, S.book === 2, S.agnesLetter === 2].filter(Boolean).length;
    // Gifts with a picture of their own; the others only ever show as the wrapped present.
    const GIFT_PIC = { kitten: 'kitten', puppy: 'puppy', keys: 'keys' };
    const GIFT_NAME = { kitten: 'Nebuchadnezzar', puppy: 'Osmosis', keys: 'New key', cookies: 'Christmas cookies', fish: 'A gutted fish' };

    /* ---------- HUD and journal ---------- */
    function clockText(m) {
      const h = Math.floor(m / 60), mm = Math.floor((m % 60) / 10) * 10;
      return ((h + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + (h < 12 ? 'am' : 'pm');
    }
    function showHud() {
      clockBox.textContent = clockText(Math.min(S.min, FEAST));
      clockBox.classList.toggle('late', S.min >= FEAST - 60);
      carryBox.innerHTML = '';
      const what = S.gift ? (S.wrapped ? 'present' : GIFT_PIC[S.gift]) : S.spare ? 'keys' : null;
      if (what) carryBox.appendChild(pic(what));
      const words = [];
      if (S.gift) words.push(S.wrapped ? 'Present, wrapped' : GIFT_NAME[S.gift] + ' (needs wrapping)');
      else if (S.spare) words.push('Spare key (uncut)');
      if (S.fish === 2) words.push('A fish');
      if (S.letter === 1) words.push('Cade’s letter');
      if (S.book === 1) words.push('A new Liturgy of the Hours');
      if (S.agnesLetter === 1) words.push('Sister Agnes’s card');
      if (words.length) carryBox.appendChild(A.el('span', '', words.join(' · ')));
      showJournal();
      showIdeas();
    }
    function showJournal() {
      const t = [];
      if (!S.gift && !S.spare) t.push('Find Melka the perfect present');
      else if (S.spare && !S.gift) t.push('Take the spare key to Walter to be cut');
      else if (!S.wrapped) t.push('Wrap the present at home');
      else t.push('Head to the feast at the big tree up north');
      if (deeds() < DEEDS) t.push('Socialise: help people around town (' + deeds() + ' of ' + DEEDS + ' favours done)');
      if (S.santaTom === 1) t.push('Find out what Sister Agnes would like, for Father Tom');
      if (S.santaTom === 2) t.push('Tell Father Tom: a new Liturgy of the Hours');
      if (S.santaBruno === 1) t.push('Find out what Walter would like, for Bruno');
      if (S.santaBruno === 2) t.push('Tell Bruno: pierogi');
      if (S.santaGus === 1) t.push(S.catHeard ? 'Tell David: Cade wants a cat' : 'Find out what Cade would like, for David');
      if (S.fish === 1) t.push('Get a fish from David for Nina');
      if (S.fish === 2) t.push('Bring the fish to Nina');
      if (S.letter === 1) t.push('Take Cade’s letter to Walter');
      if (S.dinner === 1) t.push('Tell Edith that Father Tom is coming to dinner');
      if (S.hank === 1) t.push('Ask Professor Ada if she likes Josh');
      if (S.hank === 2) t.push('Tell Josh what Ada said');
      if (S.book === 1) t.push('Give Sister Agnes the book from Father Tom');
      if (S.agnesLetter === 1) t.push('Take Sister Agnes’s card to Cade');
      journal.innerHTML = '';
      t.forEach((x, i) => journal.appendChild(A.el('div', i ? '' : 'main', x)));
    }
    const IDEAS = {
      keys: ['A key to your place', 'Walter’s story'], kitten: ['Nebuchadnezzar', 'Lottie'],
      puppy: ['Osmosis', 'Rosie'], cookies: ['Christmas cookies', 'Bruno'], fish: ['A gutted fish', 'David'],
    };
    function idea(k) { if (!S.ideas.includes(k)) { S.ideas.push(k); showIdeas(); } }
    function showIdeas() {
      ideasBox.innerHTML = '';
      ideasBox.appendChild(A.el('div', 'fws-ideas-head', 'Gift ideas'));
      if (!S.ideas.length) ideasBox.appendChild(A.el('p', 'fws-ideas-none', 'Talk to people around town.'));
      S.ideas.forEach((k) => {
        const it = ideasBox.appendChild(A.el('div', 'fws-idea' + (S.gift === k ? ' chosen' : '')));
        const t = it.appendChild(A.el('div', ''));
        t.appendChild(A.el('b', '', IDEAS[k][0]));
        t.appendChild(A.el('span', '', 'from ' + IDEAS[k][1]));
      });
    }
    function spend(m) { S.min += m; showHud(); }

    /* ---------- talking ---------- */
    let pages = [], pageAt = 0, pageThen = null, choiceAt = 0;
    function say(list, then) {
      if (!list.length) { if (then) then(); return; }
      pages = list; pageAt = 0; pageThen = then || null;
      if (mode !== 'feast') mode = 'talk';
      talk.classList.add('on');
      showPage();
    }
    function showPage() {
      const p = pages[pageAt];
      talkName.textContent = p.who || '';
      talkName.style.display = p.who ? '' : 'none';
      talkLine.textContent = p.text;
      talk.classList.toggle('narrate', !p.who);
      if (p.face) {
        faceBox.style.backgroundImage = 'url("' + src(p.face) + '")';
        faceBox.classList.toggle('wide', p.face.startsWith('melka-'));
        faceBox.style.display = '';
      }
      else faceBox.style.display = 'none';
      talkChoices.innerHTML = '';
      choiceAt = 0;
      if (p.ask) {
        p.ask.forEach(([label], i) => {
          const b = talkChoices.appendChild(A.el('button', 'fws-choice', label));
          b.type = 'button';
          b.addEventListener('click', (e) => { e.stopPropagation(); pick(i); });
        });
        markChoice();
      }
      more.style.display = p.ask ? 'none' : '';
    }
    function markChoice() {
      [...talkChoices.children].forEach((b, i) => b.classList.toggle('sel', i === choiceAt));
    }
    function pick(i) {
      const fn = pages[pageAt].ask[i][1];
      endTalk();
      fn();
    }
    function nextPage() {
      const p = pages[pageAt];
      if (p.ask) { pick(choiceAt); return; }
      if (p.then) p.then();
      pageAt++;
      if (pageAt < pages.length) { showPage(); return; }
      endTalk();
      if (pageThen) pageThen();
    }
    function endTalk() {
      talk.classList.remove('on');
      if (mode === 'talk') mode = 'walk';
      held.clear();
      Object.values(S.pacers).forEach((p) => { p.stopped = false; });
    }
    talk.addEventListener('click', () => { if (!pages[pageAt].ask) nextPage(); });

    // A page: v('walter', 3, 'text', fn) is Walter with face 3 (0 plain, 1 wondering, 2 happy,
    // 3 smiling, 4 excited); fn runs when the page is read.
    const v = (id, f, text, then) => ({
      who: VILLAGERS[id].name,
      face: 'face-' + id + '-f' + (id === 'pete' ? 0 : id === 'gus' && f === 0 ? 3 : f),
      text, then,
    });
    const coby = (text, then, mood) => ({ who: 'Coby', face: 'face-coby-' + (mood || 'talk'), text, then });
    const note = (text, ask) => ({ text, ask });
    const yesNo = (q, yes) => note(q, [['Yes', yes], ['Not yet', () => {}]]);
    const done = (fn) => () => { fn(); showHud(); };

    // First chat: ten minutes. Repeats are free.
    function first(id) {
      if (S.met[id]) return false;
      S.met[id] = true;
      spend(CHAT);
      return true;
    }

    const cookieOffer = () => (S.gift ? [] : [
      v('bruno', 3, 'Can I tempt you with a box of Christmas cookies? Fresh this morning.', () => idea('cookies')),
      yesNo('Buy Christmas cookies for Melka? (20 minutes)', done(() => { spend(20); S.gift = 'cookies'; S.spare = false; }))]);

    const TALK = {
      walter() {
        const p = [];
        if (S.letter === 1) p.push(coby('Cade asked me to bring you this.'), v('walter', 4, 'A letter? From my brother up north! Thank you, son.', done(() => { S.letter = 2; })));
        if (S.spare && !S.gift) {
          p.push(v('walter', 3, 'A copy, eh? Leave it with me, I’ll have it cut before the feast.', done(() => {
            spend(60); S.spare = false; S.gift = 'keys';
          })), note('An hour later, Walter hands Coby a shiny new key.'));
          return p;
        }
        if (first('walter')) p.push(v('walter', 0, 'Morning, son. If it’s got a hinge or a lock, I’ve fixed it. Forty years in this workshop.'));
        p.push(v('walter', 3, 'First Christmas I was married, I didn’t give her a thing in a box. I gave her a key. Best present I ever gave.', () => idea('keys')));
        return p;
      },
      rosie() {
        const p = [];
        if (first('rosie')) p.push(v('rosie', 0, 'Hi! I’m Rosie. My dad and I raise Aussies out past the park. We’ve got one pup left from the litter.'));
        p.push(v('rosie', 3, 'Your girl came by last week and threw a stick for him for an hour. She called him Osmosis, Aussie the Ossie, because he soaks up every bit of attention. He hasn’t stopped looking for her since.', () => idea('puppy')));
        if (!S.gift) p.push(yesNo('Take Osmosis home for Melka? (30 minutes)', done(() => { spend(30); S.gift = 'puppy'; S.spare = false; })));
        return p;
      },
      bruno() {
        if (first('bruno')) {
          const p = [];
          p.push(v('bruno', 3, 'Ah, Coby! Bruno, flour up to the elbows, as always. Your Melka’s been at my window all week.'),
            v('bruno', 0, 'She never buys anything. She just asked me how big a loaf you’d bake for two people sharing breakfast every day.'),
            v('bruno', 1, 'Say, I drew Walter for the Secret Santa, and I’m stumped. What do you get a man who can open anything? Edith would know. She’s been married to him forty years.', done(() => { S.santaBruno = 1; })));
          return p.concat(cookieOffer());
        }
        if (S.santaBruno === 2) {
          return [coby('Edith says he just wants pierogi.'),
            v('bruno', 4, 'Pierogi! I can do pierogi! I’ll make him a whole tray.', done(() => { S.santaBruno = 3; }))];
        }
        const p = S.santaBruno === 1 ? [v('bruno', 1, 'Any luck finding out what Walter wants? Edith would know.')]
          : [v('bruno', 0, 'She never buys anything. She just asked me how big a loaf you’d bake for two people sharing breakfast every day.')];
        return p.concat(cookieOffer());
      },
      edith() {
        const p = [];
        if (S.dinner === 1) p.push(coby('Father Tom says he accepts your dinner invitation.'), v('edith', 4, 'Oh, wonderful! I’ll set another plate.', done(() => { S.dinner = 2; })));
        if (first('edith')) p.push(v('edith', 0, 'Edith, dear. I’ve lived on this street since before the lamps were electric.'));
        if (S.santaBruno === 1) {
          p.push(coby('Bruno drew Walter for the Secret Santa. What would he like?'),
            v('edith', 2, 'Pierogi. He just wants pierogi. Forty years, and that’s all he ever wants.', done(() => { S.santaBruno = 2; })));
        }
        p.push(v('edith', 3, 'I watched that girl of yours stop to say hello to every cat in the lane. She has a soft spot for strays, that one. Just like she has for you.'));
        return p;
      },
      lottie() {
        const p = [];
        if (first('lottie')) p.push(v('lottie', 0, 'Welcome to Whiskers & Wags! I’m Lottie. Mind the ginger one, he climbs everything.'));
        p.push(v('lottie', 3, 'Melka named him through the window: Nebuchadnezzar. She comes by every day to say goodnight to him. He’s yours if you want him.', () => idea('kitten')));
        if (!S.gift) p.push(yesNo('Take Nebuchadnezzar home for Melka? (30 minutes)', done(() => { spend(30); S.gift = 'kitten'; S.spare = false; })));
        return p;
      },
      hank() {
        if (S.hank === 2) {
          return [coby('Ada says she’ll be waiting for you under the mistletoe.'),
            v('hank', 4, 'Under the mistletoe?! I have to find a nicer shirt!', done(() => { S.hank = 3; }))];
        }
        if (first('hank')) {
          return [v('hank', 0, 'Josh. I chop the firewood for this whole town.'),
            v('hank', 1, 'Can I ask you something? Could you find out if Ada likes me? Don’t make it weird.', done(() => { S.hank = 1; }))];
        }
        if (S.hank === 1) return [v('hank', 1, 'Did you ask Ada yet? Not weird, right?')];
        if (S.hank === 3) return [v('hank', 2, 'Does this shirt look nice? Be honest.')];
        return [v('hank', 0, 'Josh. I chop the firewood for this whole town.')];
      },
      ada() {
        const p = [];
        if (first('ada')) p.push(v('ada', 0, 'Professor Ada. I study snowflakes. No two are alike, I’ve checked.'));
        if (S.hank === 1) {
          p.push(coby('Josh wants to know if you like him.', null, 'explain'),
            v('ada', 4, 'Josh? Of course I like him! Tell him I’ll be waiting under the mistletoe.', done(() => { S.hank = 2; })));
        } else if (!p.length) p.push(v('ada', 3, 'No two are alike. I’ve checked. Twice.'));
        return p;
      },
      felix() {
        const p = [];
        if (first('felix')) p.push(v('felix', 0, 'Rishi, keeper of the books. Shh… just kidding, it’s Christmas.'));
        if (S.agnesHint && S.santaTom === 1) {
          p.push(coby('Sister Agnes said you’d know what she likes to read.'),
            v('felix', 3, 'Sister Agnes? She’s worn her Liturgy of the Hours right through. She needs a new one.', done(() => { S.santaTom = 2; })));
        } else if (!p.length) p.push(v('felix', 3, 'Shh… just kidding. Merry Christmas, Coby.'));
        return p;
      },
      nina() {
        if (S.fish === 2) {
          return [v('nina', 4, 'Ooh, perfect for my chowder. All right, here’s my secret: if you want to know what Melka wants… ask her fiancé.', done(() => { S.fish = 3; })),
            coby('…That’s me.', null, 'surprised'),
            v('nina', 2, 'Then you already know, don’t you?')];
        }
        if (first('nina')) {
          return [v('nina', 0, 'Nina, from the café. I hear everything in this town.'),
            v('nina', 3, 'I’ll trade you a secret for a fish. David down at the pond always has one to spare.', done(() => { S.fish = 1; }))];
        }
        if (S.fish === 3) return [v('nina', 2, 'Ask her fiancé!')];
        return [v('nina', 3, 'One fish, one secret. David is down by the pond.')];
      },
      tom() {
        if (S.santaTom === 2) {
          return [coby('Rishi says Sister Agnes needs a new Liturgy of the Hours.'),
            v('tom', 4, 'Of course! Hers is held together with tape. Bless you, Coby.', done(() => { S.santaTom = 3; })),
            v('tom', 3, 'I’ve a new one right here. Would you give it to her from me? I’m hopeless at keeping secrets.', done(() => { S.book = 1; }))];
        }
        if (first('tom')) {
          return [v('tom', 3, 'Merry Christmas, Coby! Come by for midnight Mass tonight.'),
            v('tom', 1, 'I drew Sister Agnes for the Secret Santa, and I haven’t the faintest idea. Maybe ask her yourself? Subtly.', done(() => { S.santaTom = 1; })),
            v('tom', 0, 'Oh, and if you pass Edith, tell her I accept her dinner invitation. I’ve heard about her pierogi.', done(() => { S.dinner = 1; }))];
        }
        if (S.santaTom === 1) return [v('tom', 1, 'Any idea what Sister Agnes would like?')];
        return [v('tom', 3, 'Merry Christmas, Coby! Come by for midnight Mass tonight.')];
      },
      agnes() {
        const p = [];
        if (first('agnes')) p.push(v('agnes', 0, 'Peace be with you, Coby. Isn’t the church lovely with the trees in?'));
        if (S.book === 1) {
          p.push(coby('Father Tom asked me to give you this.', null, 'smile'),
            v('agnes', 4, 'A new Liturgy of the Hours! Oh, bless him. Mine was held together with tape.', done(() => { S.book = 2; })),
            v('agnes', 3, 'Would you do me a kindness? Take this card to Cade. It’s for his mother.', done(() => { S.agnesLetter = 1; })));
          return p;
        }
        if (S.santaTom === 1 && !S.agnesHint) {
          p.push(coby('If someone got you a present, Sister, what would you like?', null, 'thinking'),
            v('agnes', 2, 'A present? Oh, I’d love a book. Rishi at the library knows just what I read.', done(() => { S.agnesHint = true; })));
        } else if (!p.length) p.push(v('agnes', 3, 'Peace be with you, Coby.'));
        return p;
      },
      hale() {
        const p = [];
        if (first('hale')) p.push(v('hale', 3, 'Mayor Nikita! Isn’t it a wonderful feast day? I pulled every Secret Santa name out of the hat myself.'));
        p.push(v('hale', 2, 'You drew Melka, didn’t you, Coby? Lucky man.'));
        return p;
      },
      pete() {
        const p = [];
        if (S.agnesLetter === 1) {
          p.push(coby('Sister Agnes asked me to give you this.', null, 'smile'),
            v('pete', 0, 'A card from Sister Agnes? For my mum! She’ll be thrilled. Thank you, Coby.', done(() => { S.agnesLetter = 2; })));
        }
        if (first('pete')) {
          return p.concat([v('pete', 0, 'Cade, post office! Lovely day for it.'),
            v('pete', 0, 'All I want for Christmas is a cat. I tell everyone. Nobody listens.', done(() => { S.catHeard = true; })),
            v('pete', 0, 'Say, are you heading down to the square? Take this letter to Walter for me. My feet are frozen.', done(() => { S.letter = 1; }))]);
        }
        if (p.length) return p;
        return [v('pete', 0, 'All I want for Christmas is a cat. I tell everyone. Nobody listens.', done(() => { S.catHeard = true; }))];
      },
      gus() {
        const p = [];
        if (first('gus')) {
          p.push(v('gus', 3, 'David. I’ve been fishing this pond since it froze, and I’m not stopping for Christmas.'),
            v('gus', 1, 'I drew Cade the postman for the Secret Santa. Man walks all day and never says what he wants. Could you find out?', done(() => { S.santaGus = 1; })));
        } else if (S.santaGus === 1 && S.catHeard) {
          p.push(coby('Cade says he wants a cat.'),
            v('gus', 4, 'A cat! I’ll ask Lottie at the pet shop. Thanks, Coby.', done(() => { S.santaGus = 3; })));
        } else if (S.santaGus === 1) p.push(v('gus', 1, 'Found out what Cade wants yet?'));
        if (S.fish === 1) p.push(coby('Nina wants a fish.'), v('gus', 2, 'A fish for Nina? Here, take this one. She makes a fine chowder.', done(() => { S.fish = 2; })));
        if (!p.length) p.push(v('gus', 3, 'They’re biting today. Cold fish, warm heart.'));
        if (!S.gift) {
          p.push(v('gus', 2, 'Want one for your girl? Gutted it myself. Nice and fresh.', () => idea('fish')),
            yesNo('Take the gutted fish as Melka’s present? (10 minutes)', done(() => { spend(10); S.gift = 'fish'; S.spare = false; })));
        }
        return p;
      },
    };

    function talkTo(t) {
      const c = S.coby;
      if (t.kind === 'door') return go(t.to);
      if (t.kind === 'leave') return go(t.e.to, t.e.at);
      if (t.kind === 'closed') return say([note('The ' + t.name + ' is closed for Christmas.')]);
      if (t.kind === 'tree') {
        return say([yesNo(S.wrapped ? 'Head to the feast now?' : 'Head to the feast now? You haven’t got a wrapped present yet.', feast)]);
      }
      if (t.kind === 'hook') {
        if (S.met.walter && !S.gift && !S.spare) {
          return say([yesNo('Take the spare key from the dresser? (10 minutes)', done(() => { spend(10); S.spare = true; }))]);
        }
        return say([note(S.spare ? 'The spare key is already in Coby’s pocket.' : 'Socks, a scarf, and the spare key to Coby’s place.')]);
      }
      if (t.kind === 'table') {
        if (S.gift && !S.wrapped) return say([yesNo('Wrap the present? (30 minutes)', done(() => { spend(30); S.wrapped = true; }))]);
        return say([note(S.wrapped ? 'The present’s wrapped and ready for the feast.' : 'Wrapping paper and ribbon, ready for a present.')]);
      }
      if (t.kind === 'parky') {
        const isNew = first('parky');
        const last = { who: 'Parky', face: 'parky-face', text: 'What we really want is for her to stop leaving. Every night she kisses us goodbye and the door shuts until morning.' };
        return say(isNew ? [{ who: 'Parky', face: 'parky-face', text: 'Mrrp. I am the cat of this house. A dog? Absolutely not. I will be moving out.' }, last] : [last]);
      }
      if (t.kind === 'habbi') {
        first('habbi');
        return say([{ who: 'Habbi', face: 'habbi-face', text: 'A kitten?? But I’m the baby. I’ve always been the baby. Who will get carried around like a loaf if not me?' }]);
      }
      if (t.kind === 'melka') {
        const m = S.melka;
        m.face = Math.abs(c.x - m.x) > Math.abs(c.y - m.y) ? 'side' : c.y < m.y ? 'up' : 'down';
        m.flip = c.x < m.x;
        const isNew = first('melka');
        const p = [];
        if (isNew) p.push({ who: 'Melka', face: 'face-melka-f2', text: 'Coby! What are you doing out here? …No, don’t tell me. I like surprises.' });
        p.push({ who: 'Melka', face: 'face-melka-f5', text: 'I always hate the walk home after dinner at yours. It’s too quiet without you.' });
        return say(p);
      }
      const pc = S.pacers[t.id];
      if (pc) pc.stopped = true;
      say(TALK[t.id]());
    }

    /* ---------- moving between places ---------- */
    function go(to, at) {
      const from = S.scene;
      S.scene = to;
      const sc = SCENES[to];
      let [x, y, face] = at || sc.spawn || [0, 0, 'down'];
      if (!at && !sc.spawn) {
        // back outside: stand just below the door we came out of
        const d = DOORS.find((q) => q.to === from && q.scene === to);
        if (d) { x = d.x; y = d.y + 30; face = 'down'; }
      }
      Object.assign(S.coby, { x, y, face, flip: face === 'side' ? false : S.coby.flip, moving: false });
      held.clear();
    }

    /* ---------- walking ---------- */
    const inRect = (x, y, r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
    function tall(sc, y) {
      const [y0, h0, y1, h1] = sc.depth;
      const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
      return h0 + (h1 - h0) * t;
    }
    function free(sc, x, y) {
      const hw = tall(sc, y) * 0.15;
      return [x - hw, x + hw].every((px) => sc.walk.some((r) => inRect(px, y, r)) && !sc.block.some((r) => inRect(px, y, r)));
    }

    function targets() {
      const sc = S.scene, list = [];
      Object.entries(VILLAGERS).forEach(([id, vg]) => {
        if (vg.scene !== sc) return;
        const p = S.pacers[id];
        list.push({ kind: 'person', id, x: p ? p.x : vg.x, y: vg.y, label: 'talk to ' + vg.name });
      });
      if (sc === 'south') list.push({ kind: 'melka', x: S.melka.x, y: S.melka.y, label: 'talk to Melka' });
      if (sc === 'house') {
        list.push({ kind: 'parky', x: 1122, y: 790, label: 'talk to Parky' });
        list.push({ kind: 'habbi', x: 1280, y: 845, label: 'talk to Habbi' });
        list.push({ kind: 'hook', x: 485, y: 805, label: 'look in the dresser' });
        [[342, 625], [355, 305], [1242, 600], [1200, 190], [222, 800]].forEach(([x, y]) =>
          list.push({ kind: 'table', x, y, label: 'use the wrapping paper' }));
      }
      if (sc === 'north') {
        list.push({ kind: 'tree', x: 760, y: 545, label: 'go to the feast' });
        [['gift shop', 320, 860], ['general store', 770, 860], ['café', 1240, 860]].forEach(([name, x, y]) =>
          list.push({ kind: 'closed', name, x, y, label: 'try the ' + name + ' door' }));
      }
      DOORS.forEach((d) => { if (d.scene === sc) list.push({ kind: 'door', to: d.to, x: d.x, y: d.y, label: d.label }); });
      const here = SCENES[sc];
      if (here.spawn) here.edges.forEach((e) => list.push({ kind: 'leave', e, x: here.spawn[0], y: here.spawn[1] + 10, label: 'go outside' }));
      return list;
    }
    function nearest() {
      const c = S.coby, sc = SCENES[S.scene], reach = tall(sc, c.y) * 1.3;
      let best = null, bd = reach;
      for (const t of targets()) {
        const d = Math.hypot(t.x - c.x, (t.y - c.y) * 1.3);
        if (d < bd) { bd = d; best = t; }
      }
      return best;
    }

    let hintNow = '';
    function update(dt, t) {
      clockMs += dt;
      while (clockMs >= TICK) { clockMs -= TICK; S.min += 10; showHud(); }
      if (S.min >= FEAST) { feast(); return; }

      const sc = SCENES[S.scene], c = S.coby;
      let dx = 0, dy = 0;
      if (held.has('left')) dx -= 1;
      if (held.has('right')) dx += 1;
      if (held.has('up')) dy -= 1;
      if (held.has('down')) dy += 1;
      c.moving = !!(dx || dy);
      if (c.moving) {
        if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
        const step = tall(sc, c.y) * 3.2 * dt / 1000;
        if (free(sc, c.x + dx * step, c.y)) c.x += dx * step;
        if (free(sc, c.x, c.y + dy * step)) c.y += dy * step;
        if (dx) { c.face = 'side'; c.flip = dx < 0; } else c.face = dy < 0 ? 'up' : 'down';
        if (t - c.stepAt > 95) { c.step++; c.stepAt = t; }
        for (const e of sc.edges) {   // walk into the way out, heading out
          if (held.has(e.dir) && inRect(c.x, c.y, e.zone)) { go(e.to, e.at); return; }
        }
      }

      // Melka strolls round the square in the south, stopping to look at things.
      const m = S.melka;
      m.moving = false;
      if (t > m.waitUntil) {
        const [tx, ty] = MELKA_PATH[m.to];
        const ddx = tx - m.x, ddy = ty - m.y, d = Math.hypot(ddx, ddy), step = 70 * dt / 1000;
        if (d <= step) {
          m.x = tx; m.y = ty; m.to = (m.to + 1) % MELKA_PATH.length; m.waitUntil = t + 2500;
          m.face = 'down'; m.flip = false;
        } else {
          m.x += ddx / d * step; m.y += ddy / d * step; m.moving = true;
          if (Math.abs(ddx) > Math.abs(ddy)) { m.face = 'side'; m.flip = ddx < 0; } else m.face = ddy < 0 ? 'up' : 'down';
          if (t - m.stepAt > 180) { m.step++; m.stepAt = t; }
        }
      }
      // Josh and Cade pace back and forth.
      Object.entries(S.pacers).forEach(([id, p]) => {
        if (p.stopped || t < p.waitUntil) return;
        const [x0, x1] = VILLAGERS[id].pace;
        p.x += p.dir * 55 * dt / 1000;
        if (p.x > x1 || p.x < x0) { p.x = Math.max(x0, Math.min(x1, p.x)); p.dir *= -1; p.waitUntil = t + 3000; }
      });

      const n = nearest();
      const h = n ? 'Space to ' + n.label : 'Arrow keys to walk · Space to talk';
      if (h !== hintNow) { hintNow = h; hint.textContent = h; }
    }

    /* ---------- drawing ---------- */
    function put(name, x, foot, h, flip) {
      const i = img[name];
      if (!i || !i.complete || !i.naturalWidth) return;
      const w = i.naturalWidth * h / i.naturalHeight;
      if (flip) {
        ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1);
        ctx.drawImage(i, -w / 2, foot - h, w, h);
        ctx.restore();
      } else ctx.drawImage(i, x - w / 2, foot - h, w, h);
    }
    // Frame 0 is Coby standing; walking runs through her other seven frames in turn.
    function cobyPic() {
      const c = S.coby;
      const dir = c.face === 'side' ? (c.flip ? 'left' : 'right') : c.face;
      return 'coby-' + (S.wrapped ? 'gift-' : '') + dir + '-' + (c.moving ? c.step % 7 + 1 : 0);
    }
    function melkaPic() {
      const m = S.melka;
      if (m.face === 'side') return m.moving ? ['melka-side-1', 'melka-side-2'][m.step % 2] : 'melka-side';
      return 'melka-' + m.face + (m.moving && m.step % 2 ? '-1' : '');
    }

    function draw() {
      const sc = SCENES[S.scene], c = S.coby;
      const s = sc.zoom || (sc.town ? 1 : VW / sc.w); // most rooms fit the width; town and home are walked round
      const vw = VW / s, vh = VH / s;
      const cx = sc.w <= vw ? (sc.w - vw) / 2 : Math.max(0, Math.min(sc.w - vw, c.x - vw / 2));
      const cy = sc.h <= vh ? (sc.h - vh) / 2 : Math.max(0, Math.min(sc.h - vh, c.y - tall(sc, c.y) * 0.6 - vh / 2));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#1e1410';
      ctx.fillRect(0, 0, VW, VH);
      ctx.setTransform(s, 0, 0, s, -cx * s, -cy * s);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const bg = img[sc.img];
      if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0, sc.w, sc.h);

      const things = [];
      Object.entries(VILLAGERS).forEach(([id, vg]) => {
        if (vg.scene !== S.scene) return;
        const p = S.pacers[id];
        const h = tall(sc, vg.y);
        if (p && !p.stopped) {
          const step = Math.floor(fake2() / 260) % 2 ? '-side-1' : '-side';
          things.push({ y: vg.y, f: () => put(id + step, p.x, vg.y, h * 1.22, p.dir < 0) });   // her walking poses are squatter
        }
        else things.push({ y: vg.y, f: () => put(id + (vg.faceUp ? '-up' : '-down'), p ? p.x : vg.x, vg.y, h) });
      });
      if (S.scene === 'south') {
        if (S.gift !== 'puppy') things.push({ y: 570, f: () => put('puppy', 1285, 570, 36) });
        const m = S.melka;
        things.push({ y: m.y, f: () => put(melkaPic(), m.x, m.y, 70, m.flip) });
      }
      if (S.scene === 'house') {
        things.push({ y: 790, f: () => put('parky', 1122, 790, 52) });
        things.push({ y: 845, f: () => put('habbi', 1280, 845, 54, true) });
      }
      const h = tall(sc, c.y);
      things.push({ y: c.y, f: () => put(cobyPic(), c.x, c.y, h) });
      things.sort((a, b) => a.y - b.y).forEach((q) => q.f());
    }

    function frame(t) {
      const dt = Math.min(50, t - (last || t));
      last = t;
      now = t;
      if (mode === 'walk') update(dt, t);
      if (mode !== 'feast') draw();
      raf = requestAnimationFrame(frame);
    }

    /* ---------- keys ---------- */
    const DIRS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    function onKey(e) {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const act = k === ' ' || k === 'Enter' || k === 'e';
      if (!DIRS[k] && !act) return;
      e.preventDefault();
      if (over.classList.contains('on')) {          // a card is up: Space or Enter presses its button
        const b = over.querySelector('.fws-btn');
        if (act && !e.repeat && b) b.click();
        return;
      }
      if (talk.classList.contains('on')) {
        const p = pages[pageAt];
        if (p.ask && DIRS[k] && !e.repeat) {
          choiceAt = (choiceAt + (DIRS[k] === 'left' || DIRS[k] === 'up' ? -1 : 1) + p.ask.length) % p.ask.length;
          markChoice();
        } else if (act && !e.repeat) nextPage();
        return;
      }
      if (mode !== 'walk') return;
      if (DIRS[k]) held.add(DIRS[k]);
      else if (!e.repeat) { const n = nearest(); if (n) talkTo(n); }
    }
    function onKeyUp(e) {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (DIRS[k]) held.delete(DIRS[k]);
    }
    function onBlur() { held.clear(); }
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);
    addEventListener('blur', onBlur);

    /* ---------- the feast ---------- */
    function fillHearts(n, then) {
      heartImgs.forEach((x) => { x.src = src('heart-empty'); });
      for (let i = 0; i < n; i++) later(() => { heartImgs[i].src = src('heart-full'); }, 500 + i * 450);
      later(then, 700 + n * 450);
    }
    function feast() {
      mode = 'feast';
      S.min = Math.max(S.min, FEAST);
      showHud();
      held.clear();
      talk.classList.remove('on');
      board.classList.add('at-feast');
      hint.textContent = 'Space to carry on';
      journal.innerHTML = '';
      heartImgs.forEach((x) => { x.src = src('heart-empty'); });
      giftPop.style.display = 'none';
      const gift = S.gift;
      const melka = (text, face) => ({ who: 'Melka', face: face || 'melka-sit', text });
      if (!gift) {
        say([note('Six o’clock. The Feast of the Winter Star begins, and Coby arrives empty-handed.')], () => {
          say([melka('You came. That’s the best part anyway.', 'melka-shy')], () => fillHearts(2, () => again(
            'Not quite…', 'Coby ran out of time to find her a present.')));
        });
        return;
      }
      // An unwrapped present loses a heart.
      const minus = S.wrapped ? 0 : 1;
      const hearts = (n) => Math.max(0, n - minus);
      const unwrapped = S.wrapped ? [] : [note('It isn’t even wrapped.')];
      say([note('Six o’clock. The Feast of the Winter Star begins. Coby hands Melka his Secret Santa present.')], () => {
        const own = GIFT_PIC[gift];
        giftPop.src = src(S.wrapped ? 'present' : own || 'present');
        giftPop.style.display = S.wrapped || own ? '' : 'none';
        later(() => {
          if (own) giftPop.src = src(own); else giftPop.style.display = 'none';
          if (gift === 'keys') {
            say([melka('Coby… are these—', 'melka-cry'),
              { who: 'Coby', face: 'face-coby-smile', text: 'To our place. No more walking home after dinner. Whenever you’re ready.' }]
              .concat(unwrapped), () => fillHearts(hearts(5), S.wrapped ? perfect : () => again(
              'So close!', 'The perfect gift… but it wasn’t wrapped.')));
          } else if (gift === 'cookies') {
            say([melka('Oh… cookies. That’s… thank you, Coby.', 'melka-shy')].concat(unwrapped,
              [note('She smiles politely. She didn’t really want food for Christmas.')]), () => fillHearts(hearts(1), () => again(
              'Not quite…', 'She was hoping for something that wasn’t food.')));
          } else if (gift === 'fish') {
            say([melka('Coby… is that a… fish? A dead one?', 'melka-cry'), note('Melka bursts into tears.')].concat(unwrapped),
              () => fillHearts(0, () => again('Oh no…', 'She cried. Maybe not the fish.')));
          } else {
            const text = gift === 'kitten'
              ? 'NEBUCHADNEZZAR! You got him! Oh, he’s so tiny. Parky’s going to be so grumpy, and I don’t even care.'
              : 'Osmosis! Hi, baby! Hi! Coby, he remembers me!';
            const after = gift === 'kitten' ? 'She cuddles him all through dinner.' : 'He falls asleep on her feet under the table.';
            say([melka(text)].concat(unwrapped), () => fillHearts(hearts(4), () => say([note(after)], () => again(
              'A wonderful gift.', 'But maybe there’s something she wants even more…'))));
          }
        }, S.wrapped ? 1100 : 300);
      });
    }

    function card(head, lines, buttons, extra) {
      if (mode !== 'feast') mode = 'card';
      over.innerHTML = '';
      const c = A.el('div', 'fws-card');
      if (extra) c.appendChild(extra);
      c.appendChild(A.el('div', 'fws-big', head));
      lines.forEach((l) => c.appendChild(A.el('p', '', l)));
      const row = c.appendChild(A.el('div', 'fws-btns'));
      buttons.forEach(([label, fn]) => {
        const b = row.appendChild(A.el('button', 'fws-btn', label));
        b.type = 'button';
        b.addEventListener('click', () => { over.classList.remove('on'); over.innerHTML = ''; fn(); });
      });
      over.appendChild(c);
      over.classList.add('on');
    }
    const deedLine = () => 'Good deeds around town: ' + deeds() + ' of ' + DEEDS + '.';

    function again(head, sub) {
      card(head, [sub, deedLine()], [['Try the day again', restart], ['Back to the calendar', () => A.close()]]);
    }
    function restart() {
      board.classList.remove('at-feast');
      newDay();
      hint.textContent = 'Arrow keys to walk · Space to talk';
      hintNow = '';
      mode = 'walk';
    }
    function perfect() {
      giftPop.style.display = 'none';
      over.innerHTML = '';
      const c = A.el('div', 'fws-card fws-end');
      c.appendChild(pic('kiss', 'fws-kiss'));
      over.appendChild(c);
      over.classList.add('on');
      later(() => {
        A.celebrate(4000);
        c.appendChild(A.el('div', 'fws-big', 'The perfect gift.'));
        c.appendChild(A.el('p', '', 'Merry Christmas, Coby.'));
        c.appendChild(A.el('p', 'fws-small', deedLine()));
        const b = A.el('button', 'fws-btn', 'Back to the calendar');
        b.type = 'button';
        b.addEventListener('click', () => A.close());
        c.appendChild(b);
      }, 1800);
    }

    /* ---------- start ---------- */
    newDay();
    // Testing only: runs the game frame by frame without the browser's animation clock.
    let fake = 100000;
    if (TEST === 'debug') {
      window.d22 = {
        get S() { return S; }, get mode() { return mode; }, go, nextPage, feast, nearest,
        walk(dir, ms) {
          held.clear(); if (dir) held.add(dir);
          for (let t = 0; t < ms;) { const dt = 8 + Math.random() * 40; t += dt; fake += dt; now = fake; if (mode === 'walk') update(dt, fake); }
          held.clear(); draw();
          return [S.scene, Math.round(S.coby.x), Math.round(S.coby.y)];
        },
        space() { const n = nearest(); if (n) talkTo(n); return n && n.label; },
        read() { const out = []; let k = 0; while (talk.classList.contains('on') && k++ < 30) { out.push(talkName.textContent + ': ' + talkLine.textContent); if (pages[pageAt].ask) break; nextPage(); } return out; },
        pick(i) { pick(i); },
      };
    }
    raf = requestAnimationFrame(frame);
    if (['kitten', 'puppy', 'keys', 'cookies', 'fish', 'none', 'bare'].includes(TEST)) {
      if (TEST === 'bare') S.gift = 'keys';
      else if (TEST !== 'none') { S.gift = TEST; S.wrapped = true; }
      feast();
    } else {
      const intro = A.el('div', 'fws-intro');
      intro.append(pic('present'));
      card('The Feast of the Winter Star', [
        'It’s the town Secret Santa, and Coby drew Melka.',
        'The feast starts at 6pm. Find her the perfect present before then. Talk to people around town for ideas, but every chat takes time.',
        'The path at the top of the square leads up to the church, the library and the café.',
      ], [['Start', () => { mode = 'walk'; }]], intro);
    }

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', onBlur);
    };
  },
});
