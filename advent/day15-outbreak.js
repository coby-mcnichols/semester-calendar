/* Day 15: Spirit Outbreak, in the manner of an outbreak strategy game's cure mode.
   The Grinch has let loose a gloom that drains the Christmas spirit out of people. It
   spreads and evolves on its own; the player (nobody in particular) fights it:
   fund the cure, slow the spread, keep people's spirits up. Two scientists are working
   on the cure under the mistletoe; once it's ready it has to be handed out everywhere.

   Win: the cure is finished and handed out, and nobody is gloomy any more.
   Lose: Christmas is cancelled for half the world, or nobody trusts you any more.

   Pictures (her art, cut by tools/make_door15_grink_art.py): the world map, planes,
   boats, and the five kiss frames that show how far the cure has got.
   Everything else (dots, bubbles, hexagons, bars) is drawn in code.

   ?peek&d15=rich starts with 300 cheer, ?peek&d15=map colours the regions,
   and in peek mode window.ob15.step() runs one day, for testing. */
Advent.day(15, {
  title: 'Day 15 · Spirit Outbreak',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door15-grink/';
    const MW = 1600, MH = 1168;          // map pixels
    const CELL = 8, GW = MW / CELL, GH = Math.round(MH / CELL);
    const params = new URLSearchParams(location.search);
    const RICH_START = params.get('d15') === 'rich';

    /* ---------- the world ---------- */
    // seeds: where each region's middle is on the map (a region can have several);
    // every land cell belongs to the nearest seed.
    // pop in millions. clim: cold / mild / hot. rich: true for wealthy regions.
    const REGIONS = [
      { id: 'can', name: 'Canada', pop: 40, clim: 'cold', rich: true, seeds: [[250, 290], [430, 320], [120, 200], [400, 150], [300, 180]] },
      { id: 'usa', name: 'United States', pop: 335, clim: 'mild', rich: true, seeds: [[270, 490], [400, 520], [390, 585]] },
      { id: 'mex', name: 'Mexico & Central America', pop: 180, clim: 'hot', rich: false, seeds: [[290, 625], [360, 690]] },
      { id: 'nsa', name: 'Northern South America', pop: 330, clim: 'hot', rich: false, seeds: [[480, 800], [560, 850]] },
      { id: 'ssa', name: 'Southern South America', pop: 100, clim: 'mild', rich: false, seeds: [[470, 1000], [440, 1100]] },
      { id: 'grl', name: 'Greenland', pop: 0.056, clim: 'cold', rich: true, seeds: [[600, 120], [620, 230]] },
      { id: 'weu', name: 'Western Europe', pop: 330, clim: 'mild', rich: true, seeds: [[740, 460], [720, 540], [800, 500]] },
      { id: 'neu', name: 'Northern Europe', pop: 28, clim: 'cold', rich: true, seeds: [[830, 280], [720, 270]] },
      { id: 'eeu', name: 'Eastern Europe', pop: 280, clim: 'cold', rich: false, seeds: [[880, 460], [870, 520]] },
      { id: 'rus', name: 'Russia', pop: 145, clim: 'cold', rich: false, seeds: [[1000, 330], [1150, 250], [1300, 200], [1450, 250], [1380, 380]] },
      { id: 'mea', name: 'Middle East & Central Asia', pop: 450, clim: 'hot', rich: false, seeds: [[920, 600], [1020, 600], [1050, 490], [960, 680]] },
      { id: 'naf', name: 'North Africa', pop: 260, clim: 'hot', rich: false, seeds: [[750, 680], [870, 690]] },
      { id: 'caf', name: 'Central Africa', pop: 800, clim: 'hot', rich: false, seeds: [[820, 840], [720, 800], [900, 860]] },
      { id: 'saf', name: 'Southern Africa', pop: 250, clim: 'hot', rich: false, seeds: [[840, 1030], [950, 1030]] },
      { id: 'ind', name: 'India & South Asia', pop: 2000, clim: 'hot', rich: false, seeds: [[1080, 700], [1030, 650]] },
      { id: 'chn', name: 'China & Mongolia', pop: 1420, clim: 'mild', rich: false, seeds: [[1170, 580], [1170, 490], [1260, 620], [1290, 500]] },
      { id: 'jpk', name: 'Japan & Korea', pop: 175, clim: 'mild', rich: true, seeds: [[1370, 580], [1320, 585]] },
      { id: 'sea', name: 'Southeast Asia', pop: 690, clim: 'hot', rich: false, seeds: [[1220, 720], [1260, 860], [1340, 770], [1400, 880]] },
      { id: 'aus', name: 'Australia', pop: 27, clim: 'hot', rich: true, seeds: [[1300, 1050]] },
      { id: 'nzl', name: 'New Zealand', pop: 5, clim: 'mild', rich: true, seeds: [[1440, 1100]] },
    ];
    REGIONS.forEach((r, i) => { r.i = i; });
    const NO_AIRPORT = new Set(['grl']);
    // where it can break out: anywhere with people in it
    const STARTS = ['usa', 'mex', 'nsa', 'weu', 'eeu', 'rus', 'mea', 'naf', 'caf', 'ind', 'chn', 'sea'];

    /* ---------- the gloom's own evolutions (it picks these itself) ---------- */
    // fx: inf (infectivity), sev (severity), leth (lethality: cancels Christmas), air, sea,
    //     land, cold, heat, cocoa (wealthy regions), poor (poor regions), dodge (slows the cure),
    //     wrap (the cure needs more work)
    const GLOOM = [
      { id: 'cards', name: 'Christmas Cards', kind: 'Spread', cost: 7, needs: [], fx: { inf: 2, land: 0.5 } },
      { id: 'crowds', name: 'Mall Crowds', kind: 'Spread', cost: 7, needs: [], fx: { inf: 2, cocoa: 0.3 } },
      { id: 'fly1', name: 'Holiday Flights', kind: 'Spread', cost: 9, needs: ['cards'], fx: { inf: 1, air: 1 } },
      { id: 'gossip1', name: 'Gossip', kind: 'Spread', cost: 8, needs: ['cards', 'crowds'], fx: { inf: 1, land: 1 } },
      { id: 'sea1', name: 'Cruise Ships', kind: 'Spread', cost: 9, needs: ['crowds'], fx: { inf: 1, sea: 1 } },
      { id: 'fly2', name: 'Red-Eye Flights', kind: 'Spread', cost: 15, needs: ['fly1'], fx: { inf: 2, air: 1 } },
      { id: 'gossip2', name: 'Group Chats', kind: 'Spread', cost: 14, needs: ['gossip1'], fx: { inf: 2, land: 1 } },
      { id: 'sea2', name: 'Ferry Season', kind: 'Spread', cost: 14, needs: ['sea1'], fx: { inf: 1, sea: 1 } },
      { id: 'dinners', name: 'Family Dinners', kind: 'Spread', cost: 13, needs: ['fly2', 'gossip2'], fx: { inf: 3, poor: 1 } },
      { id: 'office', name: 'Office Parties', kind: 'Spread', cost: 13, needs: ['gossip2', 'sea2'], fx: { inf: 3, cocoa: 0.5 } },
      { id: 'doom', name: 'Doomscrolling', kind: 'Spread', cost: 22, needs: ['dinners', 'office'], fx: { inf: 6, land: 1 } },
      { id: 'sigh', name: 'Sighing', kind: 'Symptom', cost: 4, needs: [], fx: { inf: 1, sev: 1 } },
      { id: 'eyes', name: 'Eye-Rolling', kind: 'Symptom', cost: 4, needs: [], fx: { inf: 1, sev: 1 } },
      { id: 'carols', name: 'Skipping Carols', kind: 'Symptom', cost: 8, needs: ['sigh'], fx: { inf: 1, sev: 2 } },
      { id: 'grumble', name: 'Grumbling', kind: 'Symptom', cost: 6, needs: ['sigh', 'eyes'], fx: { inf: 2, sev: 1 } },
      { id: 'bare', name: 'Bare Trees', kind: 'Symptom', cost: 9, needs: ['eyes'], fx: { sev: 3 } },
      { id: 'regift', name: 'Returning Gifts', kind: 'Symptom', cost: 14, needs: ['carols'], fx: { inf: 2, sev: 4, leth: 2 } },
      { id: 'sweater', name: 'Jumper Refusal', kind: 'Symptom', cost: 9, needs: ['grumble'], fx: { inf: 2, sev: 2 } },
      { id: 'unplug', name: 'Lights Unplugged', kind: 'Symptom', cost: 14, needs: ['bare'], fx: { inf: 1, sev: 4, leth: 2 } },
      { id: 'scrooge', name: 'Scrooge Mode', kind: 'Symptom', cost: 20, needs: ['regift', 'sweater', 'unplug'], fx: { sev: 6, leth: 5 } },
      { id: 'humbug', name: 'Bah Humbug', kind: 'Symptom', cost: 24, needs: ['scrooge'], fx: { inf: 3, sev: 6, leth: 6 } },
      { id: 'cancel', name: 'Christmas Cancelled', kind: 'Symptom', cost: 30, needs: ['humbug'], fx: { sev: 8, leth: 10 } },
      { id: 'scarf', name: 'Thick Scarf', kind: 'Ability', cost: 10, needs: [], fx: { cold: 1 } },
      { id: 'cocoa1', name: 'Cocoa Resistance', kind: 'Ability', cost: 12, needs: [], fx: { cocoa: 1 } },
      { id: 'sunhat', name: 'Sun Hat', kind: 'Ability', cost: 10, needs: [], fx: { heat: 1 } },
      { id: 'boots', name: 'Snow Boots', kind: 'Ability', cost: 16, needs: ['scarf'], fx: { cold: 1 } },
      { id: 'dodge1', name: 'Mistletoe Dodging', kind: 'Ability', cost: 15, needs: ['scarf', 'cocoa1', 'sunhat'], fx: { dodge: 1 } },
      { id: 'shades', name: 'Beach Shades', kind: 'Ability', cost: 16, needs: ['sunhat'], fx: { heat: 1 } },
      { id: 'wrap1', name: 'Unwrappable', kind: 'Ability', cost: 14, needs: ['dodge1'], fx: { wrap: 1 } },
      { id: 'cocoa2', name: 'Marshmallow Proof', kind: 'Ability', cost: 18, needs: ['cocoa1', 'dodge1'], fx: { cocoa: 1 } },
      { id: 'dodge2', name: 'Mistletoe Allergy', kind: 'Ability', cost: 24, needs: ['dodge1'], fx: { dodge: 1 } },
      { id: 'wrap2', name: 'Tape Everywhere', kind: 'Ability', cost: 22, needs: ['wrap1'], fx: { wrap: 1 } },
    ];
    const GL = {};
    GLOOM.forEach((t) => { GL[t.id] = t; });

    /* ---------- the player's upgrades ---------- */
    // pos: [column, row] on the hex grid. needs: any one of these must be bought first.
    // fx: res (research speed), counterCocoa / counterWrap (undo those gloom abilities),
    //     poorFund (poor regions research like wealthy ones), deploy (hands the cure out faster),
    //     air / sea / land (cut that kind of spread), slow (slower spread everywhere),
    //     drain (trust lost per day), trust (trust gained per day), leth (fewer cancellations),
    //     recover (gloomy people cheer up on their own), income (cheer per day)
    const TABS = [
      { id: 'research', name: 'Research', traits: [
        { id: 'fund1', name: 'Lab Funding', cost: 6, pos: [0, 0], needs: [], fx: { res: 0.3 },
          desc: 'New microscopes, a better coffee machine. The cure moves faster.' },
        { id: 'samples', name: 'Gloom Samples', cost: 6, pos: [0, 2], needs: [], fx: { res: 0.2 },
          desc: 'Jars of grumbling, labelled and sealed. Something to study.' },
        { id: 'nights', name: 'Night Shifts', cost: 10, pos: [1, 0], needs: ['fund1'], fx: { res: 0.3 },
          desc: 'The lab lights stay on. So does the kettle.' },
        { id: 'mistle', name: 'Mistletoe Studies', cost: 10, pos: [1, 1], needs: ['fund1', 'samples'], fx: { res: 0.35 },
          desc: 'Research shows standing under it helps. Further research needed.' },
        { id: 'cocoaT', name: 'Cocoa Trials', cost: 10, pos: [1, 2], needs: ['samples'], fx: { res: 0.2, counterCocoa: 1 },
          desc: 'Stronger hot chocolate. Undoes the gloom’s Cocoa Resistance.' },
        { id: 'unwrap', name: 'Tape Cutters', cost: 12, pos: [2, 0], needs: ['nights'], fx: { counterWrap: 1 },
          desc: 'Undoes the gloom’s wrapping, so the cure needs less work.' },
        { id: 'world', name: 'Worldwide Labs', cost: 14, pos: [2, 1], needs: ['mistle'], fx: { poorFund: 1, res: 0.2 },
          desc: 'Every region helps with the research, not only the wealthy ones.' },
        { id: 'deploy1', name: 'Sleigh Delivery', cost: 12, pos: [2, 2], needs: ['cocoaT'], fx: { deploy: 1 },
          desc: 'When the cure is ready, it gets handed out faster.' },
        { id: 'deploy2', name: 'Reindeer Express', cost: 18, pos: [3, 1], needs: ['world', 'deploy1', 'unwrap'], fx: { deploy: 1, res: 0.3 },
          desc: 'Faster still, and the lab gets a boost too.' },
      ] },
      { id: 'response', name: 'Response', traits: [
        { id: 'screen', name: 'Airport Screening', cost: 6, pos: [0, 0], needs: [], fx: { air: 0.5 },
          desc: 'Anyone sighing at the gate gets a second look.' },
        { id: 'ports', name: 'Port Checks', cost: 6, pos: [0, 2], needs: [], fx: { sea: 0.5 },
          desc: 'Boats are checked for gloom before anyone gets off.' },
        { id: 'borders', name: 'Border Patrols', cost: 8, pos: [1, 0], needs: ['screen'], fx: { land: 0.5 },
          desc: 'Fewer grumbles slip across borders.' },
        { id: 'squads', name: 'Carol Squads', cost: 8, pos: [1, 1], needs: ['screen', 'ports'], fx: { slow: 0.12 },
          desc: 'Carollers on every corner. The gloom spreads more slowly everywhere.' },
        { id: 'harbour', name: 'Harbour Lockdown', cost: 10, pos: [1, 2], needs: ['ports'], fx: { sea: 0.4 },
          desc: 'Even fewer boats carry the gloom.' },
        { id: 'flights', name: 'Flight Bans', cost: 14, pos: [2, 0], needs: ['borders'], fx: { air: 0.45 },
          desc: 'Gloomy passengers stay on the ground.' },
        { id: 'choir', name: 'Choir Tours', cost: 14, pos: [2, 1], needs: ['squads'], fx: { slow: 0.15 },
          desc: 'Full choirs, every town, every night.' },
        { id: 'stayhome', name: 'Stay-Home Orders', cost: 16, pos: [3, 1], needs: ['choir'], fx: { slow: 0.25, drain: 0.06 },
          desc: 'Slows the gloom a lot. People don’t like it: trust drops a little every day.' },
      ] },
      { id: 'morale', name: 'Morale', traits: [
        { id: 'ads', name: 'Christmas Adverts', cost: 5, pos: [0, 1], needs: [], fx: { trust: 0.06 },
          desc: 'The good kind, with a dog and a snowman. Trust slowly goes up.' },
        { id: 'lights', name: 'Light Shows', cost: 8, pos: [1, 0], needs: ['ads'], fx: { leth: 0.25 },
          desc: 'Hard to cancel Christmas with the whole street lit up. Fewer cancellations.' },
        { id: 'cocoa', name: 'Free Cocoa', cost: 8, pos: [1, 2], needs: ['ads'], fx: { trust: 0.06, recover: 0.002 },
          desc: 'A warm cup for everyone. A few gloomy people cheer up.' },
        { id: 'santa', name: 'Santa Visits', cost: 14, pos: [2, 0], needs: ['lights'], fx: { leth: 0.35 },
          desc: 'Nobody cancels Christmas with Santa on the sofa. Far fewer cancellations.' },
        { id: 'markets', name: 'Christmas Markets', cost: 10, pos: [2, 1], needs: ['lights', 'cocoa'], fx: { income: 0.25 },
          desc: 'Mulled wine and gingerbread. More cheer every day.' },
        { id: 'kindness', name: 'Random Kindness', cost: 14, pos: [2, 2], needs: ['cocoa'], fx: { recover: 0.004 },
          desc: 'Shovelled driveways, paid-for coffees. More gloomy people cheer up.' },
        { id: 'snow', name: 'Snow Day', cost: 18, pos: [3, 1], needs: ['santa', 'markets', 'kindness'], fx: { leth: 0.2, recover: 0.003, trust: 0.05 },
          desc: 'Everyone stays in, builds snowmen, and remembers why they love Christmas.' },
      ] },
    ];
    const UP = {};
    TABS.forEach((t) => t.traits.forEach((tr) => { tr.tab = t.id; UP[tr.id] = tr; }));

    // things to do in one region (from the region card)
    const SQUAD_COST = 5, LAB_COST = 8, QUAR_COST = 3, SQUAD_DAYS = 45;

    /* ---------- state ---------- */
    let S = null;
    function fresh() {
      return {
        day: 0, started: false, over: false, speed: 1, paused: false,
        cheer: RICH_START ? 300 : 15, cheerFrac: 0, trust: 100,
        H: REGIONS.map((r) => r.pop * 1e6), G: REGIONS.map(() => 0), C: REGIONS.map(() => 0),
        seen: REGIONS.map(() => false), allGloom: REGIONS.map(() => false),
        squad: REGIONS.map(() => 0), lab: REGIONS.map(() => false), quar: REGIONS.map(() => false),
        bought: new Set(), gloom: new Set(), gloomPts: 0,
        cure: 0, deploying: false, cureMarks: new Set(), firstCancel: false, halfWarned: false,
        trips: [], bubbles: [], newsShown: new Set(),
      };
    }
    const WORLD = REGIONS.reduce((s, r) => s + r.pop * 1e6, 0);

    /* ---------- DOM ---------- */
    const wrap = A.el('div', 'ob15');
    const top = A.el('div', 'ob15-top');
    const news = A.el('div', 'ob15-news');
    const dayEl = A.el('div', 'ob15-day');
    const speeds = A.el('div', 'ob15-speeds');
    const SPEEDS = [['❚❚', 0], ['▶', 1], ['▶▶', 2], ['▶▶▶', 3]];
    const speedBtns = SPEEDS.map(([label, v]) => {
      const b = A.el('button', 'ob15-speed', label);
      b.type = 'button';
      b.addEventListener('click', () => setSpeed(v));
      speeds.appendChild(b);
      return b;
    });
    top.append(news, dayEl, speeds);

    const mapBox = A.el('div', 'ob15-map');
    const mapImg = A.el('img', 'ob15-mapimg');
    mapImg.src = ART + 'map.jpg';
    mapImg.alt = '';
    mapImg.draggable = false;
    const dots = A.el('canvas', 'ob15-dots');
    dots.width = MW; dots.height = MH;
    const layer = A.el('div', 'ob15-layer');
    const hover = A.el('div', 'ob15-hover hidden');
    const info = A.el('div', 'ob15-info hidden');
    mapBox.append(mapImg, dots, layer, hover, info);

    const bar = A.el('div', 'ob15-bar');
    const evoBtn = A.el('button', 'ob15-evo');
    evoBtn.type = 'button';
    const evoNum = A.el('span', 'ob15-evo-num', '0');
    evoBtn.append(A.el('span', 'ob15-evo-label', 'Upgrades'), evoNum, A.el('span', 'ob15-evo-unit', 'cheer'));
    const world = A.el('div', 'ob15-world');
    const worldHead = A.el('div', 'ob15-world-head');
    const worldName = A.el('div', 'ob15-world-name', 'The Grinch’s gloom');
    const trustEl = A.el('div', 'ob15-trust');
    worldHead.append(worldName, trustEl);
    const worldBar = A.el('div', 'ob15-worldbar');
    const wbG = A.el('div', 'ob15-wb-g'), wbC = A.el('div', 'ob15-wb-c');
    worldBar.append(wbG, wbC);
    const worldNums = A.el('div', 'ob15-world-nums');
    world.append(worldHead, worldBar, worldNums);
    const cureBox = A.el('div', 'ob15-cure');
    const kiss = A.el('img', 'ob15-kiss');
    kiss.alt = 'Coby and Melka in lab coats under the mistletoe';
    kiss.draggable = false;
    const cureText = A.el('div', 'ob15-cure-text');
    const cureLabel = A.el('div', 'ob15-cure-label', 'The cure');
    const cureBar = A.el('div', 'ob15-curebar');
    const cureFill = A.el('div', 'ob15-curefill');
    cureBar.appendChild(cureFill);
    const curePct = A.el('div', 'ob15-cure-pct');
    cureText.append(cureLabel, cureBar, curePct);
    cureBox.append(cureText, kiss);
    bar.append(evoBtn, world, cureBox);

    const overlay = A.el('div', 'ob15-overlay hidden');
    const newsCard = A.el('div', 'ob15-overlay ob15-newsbox hidden');
    wrap.append(top, mapBox, bar, overlay, newsCard);
    root.appendChild(wrap);

    // preload the kiss frames so they swap without a flash
    for (let i = 1; i <= 5; i++) { const im = new Image(); im.src = ART + 'kiss-' + i + '.png'; }

    /* ---------- timers ---------- */
    let dead = false, tickT = 0;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };

    /* ---------- sound ---------- */
    let ac = null;
    function blip(freq, len, type, vol) {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + len);
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + len);
    }

    /* ---------- land cells, from the map's own colours ---------- */
    const cellRegion = new Int16Array(GW * GH).fill(-1);
    const regionCells = REGIONS.map(() => []);
    const borders = REGIONS.map(() => new Set());
    let landReady = false;

    function buildLand() {
      const c = document.createElement('canvas');
      c.width = GW; c.height = GH;
      const g = c.getContext('2d');
      g.drawImage(mapImg, 0, 0, GW, GH);
      const d = g.getImageData(0, 0, GW, GH).data;
      const seeds = [];
      REGIONS.forEach((r) => r.seeds.forEach(([x, y]) => seeds.push([x / CELL, y / CELL, r.i])));
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const k = (y * GW + x) * 4, rr = d[k], gg = d[k + 1], bb = d[k + 2];
          // the sea is blue; ice and land are not
          if (bb > rr + 18 && bb >= gg - 4) continue;
          let best = -1, bd = 1e9;
          for (const [sx, sy, ri] of seeds) {
            const dd = (sx - x) ** 2 + (sy - y) ** 2;
            if (dd < bd) { bd = dd; best = ri; }
          }
          if (bd > 70 * 70) continue;
          cellRegion[y * GW + x] = best;
          regionCells[best].push(y * GW + x);
        }
      }
      // land borders: neighbouring cells of two different regions
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const a = cellRegion[y * GW + x];
          if (a < 0) continue;
          for (const [dx, dy] of [[1, 0], [0, 1]]) {
            if (x + dx >= GW || y + dy >= GH) continue;
            const b = cellRegion[(y + dy) * GW + x + dx];
            if (b >= 0 && b !== a) { borders[a].add(b); borders[b].add(a); }
          }
        }
      }
      // the same shuffled order every visit, so the dots fill a region in a steady way
      let seed = 15;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      regionCells.forEach((cells) => {
        for (let i = cells.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          [cells[i], cells[j]] = [cells[j], cells[i]];
        }
      });
      landReady = true;
    }

    function regionAt(clientX, clientY) {
      const b = dots.getBoundingClientRect();
      const x = Math.floor((clientX - b.left) / b.width * GW);
      const y = Math.floor((clientY - b.top) / b.height * GH);
      if (x < 0 || y < 0 || x >= GW || y >= GH) return null;
      // a little forgiving: look at the cell and its neighbours
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= GW || yy >= GH) continue;
        const ri = cellRegion[yy * GW + xx];
        if (ri >= 0) return REGIONS[ri];
      }
      return null;
    }

    function cellXY(cell) {
      return [(cell % GW + 0.5) * CELL, (Math.floor(cell / GW) + 0.5) * CELL];
    }
    function regionPoint(ri) {
      const cells = regionCells[ri];
      if (!cells.length) return [REGIONS[ri].seeds[0][0], REGIONS[ri].seeds[0][1]];
      return cellXY(cells[Math.floor(Math.random() * cells.length)]);
    }
    const pct = (x, y) => ({ left: (x / MW * 100) + '%', top: (y / MH * 100) + '%' });

    /* ---------- numbers ---------- */
    function gloomStats() {
      const s = { inf: 0, sev: 0, leth: 0, air: 0, sea: 0, land: 0, cold: 0, heat: 0, cocoa: 0, poor: 0, dodge: 0, wrap: 0 };
      S.gloom.forEach((id) => { const fx = GL[id].fx; for (const k in fx) s[k] += fx[k]; });
      return s;
    }
    function myStats() {
      const s = { res: 0, counterCocoa: 0, counterWrap: 0, poorFund: 0, deploy: 0, air: 0, sea: 0, land: 0,
        slow: 0, drain: 0, trust: 0, leth: 0, recover: 0, income: 0 };
      S.bought.forEach((id) => { const fx = UP[id].fx; for (const k in fx) s[k] += fx[k]; });
      return s;
    }
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    function fmt(n) { return Math.floor(n).toLocaleString('en-GB'); }
    const cureNeed = (gs, me) => 100 * (1 + 0.3 * Math.max(0, gs.wrap - me.counterWrap));
    const trustMul = () => 0.4 + 0.6 * S.trust / 100;

    /* ---------- news ---------- */
    let newsQueue = [], newsBusy = false;
    function say(text) {
      newsQueue.push(text);
      if (newsQueue.length > 4) newsQueue.shift();   // at top speed, skip the oldest
      if (!newsBusy) nextNews();
    }
    function nextNews() {
      if (!newsQueue.length) { newsBusy = false; return; }
      newsBusy = true;
      news.textContent = newsQueue.shift();
      later(nextNews, newsQueue.length > 2 ? 1800 : 3600);
    }

    /* ---------- the daily step ---------- */
    function day() {
      if (S.over) return;
      S.day++;
      const gs = gloomStats(), me = myStats();
      const beta = (0.3 + 0.04 * gs.inf) * (1 - Math.min(0.75, me.slow) * trustMul());
      const leth = 0.0021 * gs.leth * (1 - Math.min(0.85, me.leth));
      const before = { G: sum(S.G), C: sum(S.C) };
      const cocoa = Math.max(0, gs.cocoa - me.counterCocoa);

      REGIONS.forEach((r, i) => {
        const P = r.pop * 1e6;
        let H = S.H[i], G = S.G[i];
        if (G <= 0) return;
        let m = 1;
        if (r.clim === 'cold') m *= 0.5 + 0.25 * Math.min(2, gs.cold);
        if (r.clim === 'hot') m *= 0.5 + 0.25 * Math.min(2, gs.heat);
        if (r.rich) m *= 0.5 + 0.25 * Math.min(2, cocoa);
        else m *= 1.1 + 0.15 * gs.poor;
        if (S.squad[i] > 0) m *= 0.65;
        if (S.quar[i]) m *= 0.75;
        m *= 0.85 + Math.random() * 0.3;
        let n = G * beta * m * (H / P);
        if (H > 0 && H < 40) n = H;                        // the last few always go
        n = Math.min(H, Math.max(n, H > 0 ? Math.min(H, beta * 0.4) : 0));
        if (S.deploying) n = 0;                            // once cured, people stay cheerful
        H -= n; G += n;
        // some cheer up again
        // (never the very last ones: only the cure can finish the gloom off)
        const back = G > 1000 ? G * me.recover * trustMul() : 0;
        G -= back; H += back;
        if (leth > 0) {
          let c = Math.min(G, G * leth * (S.deploying ? 0.2 : 1) * (0.85 + Math.random() * 0.3));
          if (G < 60 && H <= 0) c = G;
          G -= c; S.C[i] += c;
          if (c >= 1 && !S.firstCancel) {
            S.firstCancel = true;
            say('Christmas has been cancelled in ' + r.name + '. Keep it from spreading!');
          }
        }
        // handing out the cure
        if (S.deploying) {
          const fix = G * (0.08 + 0.04 * me.deploy) * trustMul();
          G -= fix; H += fix;
          if (G < 1) { H += G; G = 0; }
        }
        S.H[i] = H; S.G[i] = G;
        if (!S.allGloom[i] && H < 1 && P > 0) {
          S.allGloom[i] = true;
          say('Not one cheerful person left in ' + r.name + '.');
        }
        if (S.allGloom[i] && H >= 1 && G < P * 0.5) S.allGloom[i] = false;
      });
      REGIONS.forEach((r, i) => { if (S.squad[i] > 0) S.squad[i]--; });

      // over land borders
      if (!S.deploying) {
        REGIONS.forEach((r, i) => {
          if (S.G[i] <= 0) return;
          const share = S.G[i] / (r.pop * 1e6);
          borders[i].forEach((j) => {
            if (S.G[j] >= 1 || S.H[j] <= 0) return;
            const shut = (S.quar[i] || S.quar[j]) ? 0.1 : 1;
            const p = (0.002 + share * (0.06 + 0.12 * gs.land)) * shut * (1 - Math.min(0.9, me.land));
            if (Math.random() < p) infectNew(j, 'over the border from ' + r.name);
          });
        });
      }

      // planes and boats
      if (Math.random() < 0.35) launch('plane', gs, me);
      if (Math.random() < 0.22) launch('boat', gs, me);
      moveTrips();

      // cheer bubbles: where people are still cheerful, more where there are labs
      const happy = REGIONS.filter((r, i) => S.H[i] >= 1);
      if (happy.length && Math.random() < 0.2) {
        const labs = happy.filter((r) => S.lab[r.i]);
        const list = labs.length && Math.random() < 0.5 ? labs : happy;
        bubble('cheer', list[Math.floor(Math.random() * list.length)].i, 2 + Math.floor(Math.random() * 2));
      }

      // cheer trickles in
      S.cheerFrac += 0.55 + me.income;
      if (S.cheerFrac >= 1) { const k = Math.floor(S.cheerFrac); S.cheer += k; S.cheerFrac -= k; }

      // the gloom evolves on its own
      const after = { G: sum(S.G), C: sum(S.C) };
      S.gloomPts += 0.55 + Math.max(0, after.G + after.C - before.G - before.C) / WORLD * 110;
      gloomEvolves(after);

      // trust
      const newC = Math.max(0, after.C - before.C);
      const quars = S.quar.filter((q) => q).length;
      S.trust += me.trust - me.drain - quars * 0.05 - newC / WORLD * 100 + (S.day % 3 === 0 ? 0.02 : 0);
      S.trust = Math.max(0, Math.min(100, S.trust));

      // the research
      if (!S.deploying) {
        let fund = 0, all = 0;
        REGIONS.forEach((r, i) => {
          const w = r.rich || me.poorFund ? 3 : 1;
          fund += (S.H[i] + 0.3 * S.G[i]) * w * (S.lab[i] ? 1.6 : 1);
          all += r.pop * 1e6 * w;
        });
        const rate = 0.22 * (1 + me.res) * Math.min(1.4, fund / all) * trustMul() * (1 - 0.2 * gs.dodge);
        S.cure = Math.min(cureNeed(gs, me), S.cure + rate);
        const p = S.cure / cureNeed(gs, me) * 100;
        for (const mark of [25, 50, 75]) {
          if (p >= mark && !S.cureMarks.has(mark)) {
            S.cureMarks.add(mark);
            say(mark === 75 ? 'The cure is ' + mark + '% done. They are very close now.' : 'The cure is ' + mark + '% done.');
          }
        }
        if (p >= 100) {
          S.deploying = true;
          say('The cure is ready! Now it has to reach everyone.');
        }
      }

      if (!S.halfWarned && after.C > WORLD * 0.3) {
        S.halfWarned = true;
        say('Christmas is cancelled for almost a third of the world.');
      }

      checkEnd();
      if (!S.over) breakingNews();
      draw();
    }

    /* ---------- breaking news (her pictures; they don't change the game) ---------- */
    // region: where it happens. at: the share of that region that must be gloomy first.
    const NEWS = [
      { id: 'china', region: 'chn', at: 0.05, pic: 'news-china.jpg',
        text: 'Chinese scientists believe the gloom is caused by seeing its effects around you. People in China now walk with their eyes closed, and keep walking into poles. China is not safe!' },
      { id: 'gorillas', region: 'caf', at: 0.05, pic: 'news-gorillas.jpg',
        text: 'Gorillas at a Kenyan zoo are running loose after a gloomy employee forgot to lock up properly. Officers on the scene cannot find the runaway gorillas.' },
      { id: 'kaaba', region: 'mea', at: 0.15, pic: 'news-kaaba.jpg',
        text: 'The Kaaba is finally abandoned, as discontented Muslims turn to Christianity in search of Christmas spirit and celebrate the birth of Christ.' },
    ];
    function breakingNews() {
      if (!newsCard.classList.contains('hidden')) return;
      for (const n of NEWS) {
        if (S.newsShown.has(n.id)) continue;
        const r = REGIONS.find((x) => x.id === n.region);
        if ((S.G[r.i] + S.C[r.i]) / (r.pop * 1e6) < n.at) continue;
        S.newsShown.add(n.id);
        showNews(n);
        return;
      }
    }
    function showNews(n) {
      const wasPaused = S.paused;
      S.paused = true;
      clearTimeout(tickT);
      newsCard.innerHTML = '';
      const box = A.el('div', 'ob15-card ob15-news-card');
      const pic = A.el('img', 'ob15-news-pic');
      pic.src = ART + n.pic;
      pic.alt = '';
      pic.draggable = false;
      const ok = A.el('button', 'ob15-go', 'Continue');
      ok.type = 'button';
      ok.addEventListener('click', () => {
        newsCard.classList.add('hidden');
        newsCard.innerHTML = '';
        if (!S.over) setSpeed(wasPaused ? 0 : S.speed);
      });
      box.append(A.el('div', 'ob15-news-tag', 'Breaking news'), pic, A.el('p', null, n.text), ok);
      newsCard.appendChild(box);
      newsCard.classList.remove('hidden');
      blip(880, 0.2, 'square', 0.06);
    }

    function gloomEvolves(after) {
      const share = (after.G + after.C) / WORLD;
      const open = GLOOM.filter((t) => !S.gloom.has(t.id) && (!t.needs.length || t.needs.some((n) => S.gloom.has(n))));
      if (!open.length) return;
      // early on it spreads; once it's everywhere it gets nastier
      const want = (t) => t.kind === 'Spread' ? (share < 0.3 ? 3 : 1)
        : t.kind === 'Symptom' ? (share > 0.15 || S.day > 70 ? 3 : 0.6) : 1.2;
      if (!S.gloomNext || !open.includes(S.gloomNext)) {
        let total = open.reduce((s, t) => s + want(t), 0), x = Math.random() * total;
        S.gloomNext = open.find((t) => (x -= want(t)) <= 0) || open[0];
      }
      const t = S.gloomNext;
      if (S.gloomPts >= t.cost) {
        S.gloomPts -= t.cost;
        S.gloom.add(t.id);
        S.gloomNext = null;
        say('The gloom evolved: ' + t.name + '.');
      }
    }

    function infectNew(j, how) {
      if (S.G[j] >= 1 || S.H[j] <= 0) return;
      S.H[j] -= 1; S.G[j] += 1;
      if (S.seen[j]) return;
      S.seen[j] = true;
      say('The gloom has reached ' + REGIONS[j].name + ', ' + how + '.');
      bubble('alert', j, 0);
    }

    /* ---------- planes and boats ---------- */
    function launch(kind, gs, me) {
      const ok = REGIONS.filter((r, i) => !S.quar[i] && (kind === 'plane' ? !NO_AIRPORT.has(r.id) : true));
      if (ok.length < 2) return;
      const a = ok[Math.floor(Math.random() * ok.length)];
      const b = ok[Math.floor(Math.random() * ok.length)];
      if (a === b) return;
      const share = S.G[a.i] / (a.pop * 1e6);
      const level = kind === 'plane' ? gs.air : gs.sea;
      const block = 1 - Math.min(0.9, kind === 'plane' ? me.air : me.sea);
      const carry = !S.deploying && S.G[a.i] > 0
        && Math.random() < Math.min(0.9, share * (1 + 2 * level) + 0.06 + 0.15 * level) * block;
      const [x0, y0] = regionPoint(a.i), [x1, y1] = regionPoint(b.i);
      const steps = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / (kind === 'plane' ? 110 : 70)));
      const img = A.el('img', 'ob15-' + kind);
      img.alt = '';
      img.draggable = false;
      img.src = ART + kind + '-1.png';
      if (x1 < x0) img.classList.add('flip');
      if (carry) img.classList.add('carry');
      layer.appendChild(img);
      const trip = { kind, img, a: a.i, b: b.i, x0, y0, x1, y1, steps, at: 0, carry };
      place(trip, 0);
      S.trips.push(trip);
    }
    // where a trip is, part-way through the current day (t from 0 to 1)
    function place(t, part) {
      const f = Math.min(1, (t.at + part) / t.steps);
      const x = t.x0 + (t.x1 - t.x0) * f;
      const y = t.y0 + (t.y1 - t.y0) * f - Math.sin(f * Math.PI) * (t.kind === 'plane' ? 60 : 0);
      t.img.style.left = (x / MW * 100) + '%';
      t.img.style.top = (y / MH * 100) + '%';
    }
    function moveTrips() {
      S.trips = S.trips.filter((t) => {
        t.at++;
        if (t.at >= t.steps) {
          t.img.remove();
          if (t.carry && !S.quar[t.b]) infectNew(t.b, (t.kind === 'plane' ? 'on a plane from ' : 'on a boat from ') + REGIONS[t.a].name);
          return false;
        }
        place(t, 0);   // the frame loop glides it on from here
        return true;
      });
    }

    /* ---------- bubbles ---------- */
    // cheer (gold): collect cheer. alert (purple): the gloom just arrived somewhere;
    // click it to send a carol squad there for free.
    function bubble(kind, ri, value) {
      if (S.bubbles.length > 8) return;
      const [x, y] = regionPoint(ri);
      const b = A.el('button', 'ob15-bubble ' + kind);
      b.type = 'button';
      b.setAttribute('aria-label', kind === 'cheer' ? 'Collect cheer' : 'Send a carol squad');
      b.textContent = kind === 'cheer' ? value : '!';
      Object.assign(b.style, pct(x, y));
      const entry = { b, kind, value };
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        if (S.over) return;
        if (kind === 'cheer') { S.cheer += value; blip(620, 0.12); }
        else {
          S.squad[ri] = Math.max(S.squad[ri], 25);
          S.cheer += 1;
          blip(440, 0.15, 'sine');
          say('A carol squad heads for ' + REGIONS[ri].name + '.');
        }
        drop(entry);
        draw();
      });
      layer.appendChild(b);
      S.bubbles.push(entry);
      later(() => drop(entry), kind === 'alert' ? 8000 : 6500);
    }
    function drop(entry) {
      entry.b.remove();
      S.bubbles = S.bubbles.filter((e) => e !== entry);
    }

    /* ---------- drawing ---------- */
    const g = dots.getContext('2d');
    // dots per region: the target from the latest day, and what is shown now (it catches up)
    const wantC = REGIONS.map(() => 0), wantG = REGIONS.map(() => 0);
    const showC = REGIONS.map(() => 0), showG = REGIONS.map(() => 0);
    function paintDots() {
      if (params.get('d15') !== 'map') g.clearRect(0, 0, MW, MH);
      if (!landReady || !S || params.get('d15') === 'map') return;
      REGIONS.forEach((r, i) => {
        const cells = regionCells[i];
        const top = Math.min(cells.length, Math.max(showC[i], showG[i]));
        for (let k = 0; k < Math.ceil(top); k++) {
          const [x, y] = cellXY(cells[k]);
          const cancelled = k < showC[i];
          // the newest dot fades in as the count creeps past it
          const edge = Math.min(1, (cancelled ? showC[i] : top) - k);
          g.fillStyle = cancelled ? 'rgba(12, 10, 18, ' + (0.9 * edge) + ')' : 'rgba(92, 66, 140, ' + (0.88 * edge) + ')';
          g.beginPath();
          g.arc(x, y, 3.6, 0, Math.PI * 2);
          g.fill();
        }
        // a ring round regions with a lab, a carol squad or a quarantine
        const [sx, sy] = r.seeds[0];
        let ring = 0;
        for (const [on, col] of [[S.lab[i], '#e2b04a'], [S.squad[i] > 0, '#ef7a6e'], [S.quar[i], '#9ad1ff']]) {
          if (!on) continue;
          g.strokeStyle = col;
          g.lineWidth = 5;
          g.beginPath();
          g.arc(sx, sy, 16 + ring * 8, 0, Math.PI * 2);
          g.stroke();
          ring++;
        }
      });
    }

    // every frame: glide the planes and boats, let the dots catch up
    let dotsDirty = true, lastTick = performance.now(), frozenPart = 0, raf = 0, lastFrame = performance.now();
    function frame(now) {
      if (dead) return;
      const dt = Math.min(100, now - lastFrame);
      lastFrame = now;
      if (S) {
        const running = S.started && !S.over && !S.paused;
        const part = running ? Math.min(1, (now - lastTick) / MS[S.speed]) : frozenPart;
        if (running) frozenPart = part;
        S.trips.forEach((t) => place(t, part));
        const k = 1 - Math.exp(-dt / (S.started ? MS[S.speed] * 0.45 : 1));
        let moved = dotsDirty;
        for (let i = 0; i < REGIONS.length; i++) {
          if (showC[i] !== wantC[i] || showG[i] !== wantG[i]) moved = true;
          showC[i] += (wantC[i] - showC[i]) * k;
          showG[i] += (wantG[i] - showG[i]) * k;
          if (Math.abs(wantC[i] - showC[i]) < 0.01) showC[i] = wantC[i];
          if (Math.abs(wantG[i] - showG[i]) < 0.01) showG[i] = wantG[i];
        }
        // thousands of dots: only repaint when they've changed
        if (moved) { paintDots(); dotsDirty = false; }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    function draw() {
      dotsDirty = true;
      if (landReady) {
        REGIONS.forEach((r, i) => {
          const cells = regionCells[i], P = r.pop * 1e6;
          const cShare = S.C[i] / P, gShare = S.G[i] / P;
          wantC[i] = S.C[i] >= 1 ? Math.max(1, cells.length * Math.sqrt(cShare)) : 0;
          wantG[i] = S.G[i] >= 1 ? Math.max(1, cells.length * Math.sqrt(cShare + gShare)) : 0;
        });
        if (!S.started) for (let i = 0; i < REGIONS.length; i++) { showC[i] = wantC[i]; showG[i] = wantG[i]; }
      }
      // the world loses its colour as the spirit goes
      const gone = (sum(S.G) * 0.6 + sum(S.C)) / WORLD;
      mapImg.style.filter = 'saturate(' + (1 - 0.85 * gone).toFixed(3) + ') brightness(' + (1 - 0.35 * gone).toFixed(3) + ')';

      dayEl.textContent = S.started ? 'Day ' + S.day : '';
      evoNum.textContent = S.cheer;
      trustEl.textContent = 'Trust ' + Math.round(S.trust) + '%';
      trustEl.classList.toggle('low', S.trust < 35);
      const g1 = sum(S.G), c1 = sum(S.C);
      wbG.style.width = (g1 / WORLD * 100) + '%';
      wbC.style.width = (c1 / WORLD * 100) + '%';
      worldNums.innerHTML = '';
      for (const [label, n, cls] of [['Cheerful', sum(S.H), 'h'], ['Gloomy', g1, 'g'], ['Cancelled Christmas', c1, 'c']]) {
        const s = A.el('span', 'ob15-num ' + cls);
        s.append(A.el('b', null, fmt(n)), document.createTextNode(' ' + label));
        worldNums.appendChild(s);
      }
      const gs = gloomStats(), me = myStats();
      let p, frame;
      if (S.deploying) {
        const peak = Math.max(1, S.deployFrom || (S.deployFrom = g1));
        p = 100 - Math.min(100, g1 / peak * 100);
        cureLabel.textContent = 'Handing out the cure';
        curePct.textContent = Math.floor(p) + '% of the gloomy cheered up';
        frame = 5;
      } else {
        p = S.cure / cureNeed(gs, me) * 100;
        cureLabel.textContent = 'The cure';
        curePct.textContent = Math.floor(p) + '%';
        frame = Math.min(4, Math.floor(p / 25) + 1);
      }
      cureFill.style.width = p + '%';
      const src = ART + 'kiss-' + frame + '.png';
      if (!kiss.src.endsWith(src)) kiss.src = src;
      if (infoRegion) fillInfo();
    }

    /* ---------- hover and the region card ---------- */
    let infoRegion = null, infoParts = null;
    mapBox.addEventListener('pointermove', (e) => {
      if (!landReady || e.target.closest('.ob15-info')) { hover.classList.add('hidden'); return; }
      const r = regionAt(e.clientX, e.clientY);
      if (!r) { hover.classList.add('hidden'); return; }
      const b = mapBox.getBoundingClientRect();
      hover.textContent = r.name;
      hover.style.left = (e.clientX - b.left + 14) + 'px';
      hover.style.top = (e.clientY - b.top + 10) + 'px';
      hover.classList.remove('hidden');
    });
    mapBox.addEventListener('pointerleave', () => hover.classList.add('hidden'));
    mapBox.addEventListener('pointerdown', (e) => {
      if (!landReady || !S.started || S.over) return;
      if (e.target.closest('.ob15-bubble') || e.target.closest('.ob15-info')) return;
      const r = regionAt(e.clientX, e.clientY);
      if (!r) { infoRegion = null; info.classList.add('hidden'); return; }
      openInfo(r);
    });

    function openInfo(r) {
      infoRegion = r;
      info.innerHTML = '';
      const name = A.el('div', 'ob15-info-name', r.name);
      const rows = {};
      const table = A.el('div', 'ob15-info-rows');
      for (const k of ['Cheerful', 'Gloomy', 'Cancelled']) {
        const row = A.el('div', 'ob15-info-row');
        const v = A.el('b');
        row.append(A.el('span', null, k), v);
        table.appendChild(row);
        rows[k] = v;
      }
      const tags = A.el('div', 'ob15-info-tags');
      const acts = A.el('div', 'ob15-info-acts');
      const mk = (label, fn) => {
        const b = A.el('button', 'ob15-mini');
        b.type = 'button';
        b.addEventListener('click', fn);
        acts.appendChild(b);
        return b;
      };
      const squad = mk('', () => {
        if (S.cheer < SQUAD_COST || S.squad[r.i] > 0) return;
        S.cheer -= SQUAD_COST; S.squad[r.i] = SQUAD_DAYS;
        blip(560, 0.15);
        say('A carol squad heads for ' + r.name + '.');
        draw();
      });
      const lab = mk('', () => {
        if (S.cheer < LAB_COST || S.lab[r.i]) return;
        S.cheer -= LAB_COST; S.lab[r.i] = true;
        blip(700, 0.18);
        say('A new lab opens in ' + r.name + '.');
        draw();
      });
      const quar = mk('', () => {
        if (S.quar[r.i]) { S.quar[r.i] = false; draw(); return; }
        if (S.cheer < QUAR_COST) return;
        S.cheer -= QUAR_COST; S.quar[r.i] = true;
        blip(300, 0.2, 'sine');
        say(r.name + ' is under quarantine.');
        draw();
      });
      const close = A.el('button', 'ob15-info-x', '×');
      close.type = 'button';
      close.setAttribute('aria-label', 'Close');
      close.addEventListener('click', () => { infoRegion = null; info.classList.add('hidden'); });
      info.append(close, name, table, tags, acts);
      infoParts = { rows, tags, squad, lab, quar };
      info.classList.remove('hidden');
      fillInfo();
    }
    function fillInfo() {
      const r = infoRegion, i = r.i, p = infoParts;
      p.rows.Cheerful.textContent = fmt(S.H[i]);
      p.rows.Gloomy.textContent = fmt(S.G[i]);
      p.rows.Cancelled.textContent = fmt(S.C[i]);
      p.tags.textContent = [r.clim === 'cold' ? 'Cold' : r.clim === 'hot' ? 'Hot' : 'Mild', r.rich ? 'Wealthy' : 'Poor',
        NO_AIRPORT.has(r.id) ? 'No airport' : null].filter(Boolean).join(' · ');
      p.squad.textContent = S.squad[i] > 0 ? 'Carol squad here (' + S.squad[i] + ' days)' : 'Send carol squad (' + SQUAD_COST + ')';
      p.squad.disabled = S.squad[i] > 0 || S.cheer < SQUAD_COST;
      p.lab.textContent = S.lab[i] ? 'Lab open' : 'Open a lab (' + LAB_COST + ')';
      p.lab.disabled = S.lab[i] || S.cheer < LAB_COST;
      p.quar.textContent = S.quar[i] ? 'Lift quarantine' : 'Quarantine (' + QUAR_COST + ')';
      p.quar.disabled = !S.quar[i] && S.cheer < QUAR_COST;
    }

    /* ---------- speed ---------- */
    const MS = { 1: 620, 2: 320, 3: 150 };
    function setSpeed(v) {
      if (!S.started || S.over) return;
      if (!newsCard.classList.contains('hidden')) return;   // read the news first
      S.paused = v === 0;
      if (v) S.speed = v;
      speedBtns.forEach((b, k) => b.classList.toggle('on', SPEEDS[k][1] === (S.paused ? 0 : S.speed)));
      schedule();
    }
    function schedule() {
      clearTimeout(tickT);
      if (dead || S.over || S.paused || !S.started) return;
      lastTick = performance.now();
      tickT = setTimeout(() => { day(); schedule(); }, MS[S.speed]);
    }

    /* ---------- upgrades ---------- */
    function canBuy(t) {
      return !t.needs.length || t.needs.some((n) => S.bought.has(n));
    }
    function canSell(t) {
      // nothing bought may be left without a way in
      for (const id of S.bought) {
        const o = UP[id];
        if (o === t || !o.needs.length || !o.needs.includes(t.id)) continue;
        if (!o.needs.some((n) => n !== t.id && S.bought.has(n))) return false;
      }
      return true;
    }
    // costs creep up the more you buy in a tab
    function price(t) {
      const n = [...S.bought].filter((id) => UP[id].tab === t.tab).length;
      return t.cost + n;
    }

    let evoTab = 0, evoPick = null;
    const ALL_TABS = [...TABS.map((t) => ({ id: t.id, name: t.name })), { id: 'gloom', name: 'The Gloom' }];
    function openUpgrades() {
      if (!S.started || S.over) return;
      overlay.innerHTML = '';
      overlay.className = 'ob15-overlay evo';
      const box = A.el('div', 'ob15-evobox');
      const head = A.el('div', 'ob15-evohead');
      const tabs = A.el('div', 'ob15-tabs');
      ALL_TABS.forEach((t, k) => {
        const b = A.el('button', 'ob15-tab ' + t.id + (k === evoTab ? ' on' : ''), t.name);
        b.type = 'button';
        b.addEventListener('click', () => { evoTab = k; evoPick = null; openUpgrades(); });
        tabs.appendChild(b);
      });
      const pts = A.el('div', 'ob15-evohum');
      pts.append(A.el('b', null, String(S.cheer)), document.createTextNode(' cheer'));
      const back = A.el('button', 'ob15-back', 'Back to the world');
      back.type = 'button';
      back.addEventListener('click', closeOverlay);
      head.append(tabs, pts, back);

      const body = A.el('div', 'ob15-evobody');
      if (ALL_TABS[evoTab].id === 'gloom') {
        body.classList.add('gloom');
        body.appendChild(gloomPage());
      } else {
        const tab = TABS[evoTab];
        const grid = A.el('div', 'ob15-hexes ' + tab.id);
        const HW = 124, HH = 108;
        let maxX = 0, maxY = 0;
        tab.traits.forEach((t) => {
          const [c, r] = t.pos;
          const x = c * HW * 0.78, y = r * (HH + 6) + (c % 2 ? (HH + 6) / 2 : 0);
          maxX = Math.max(maxX, x + HW); maxY = Math.max(maxY, y + HH);
          const h = A.el('button', 'ob15-hex');
          h.type = 'button';
          h.style.left = x + 'px';
          h.style.top = y + 'px';
          h.classList.add(S.bought.has(t.id) ? 'done' : canBuy(t) ? 'open' : 'locked');
          if (evoPick === t.id) h.classList.add('pick');
          h.append(A.el('span', null, t.name));
          h.addEventListener('click', () => { evoPick = t.id; openUpgrades(); });
          grid.appendChild(h);
        });
        grid.style.width = maxX + 'px';
        grid.style.height = maxY + 'px';
        const gridWrap = A.el('div', 'ob15-hexwrap');
        gridWrap.appendChild(grid);
        body.append(gridWrap, detail());
      }
      const meters = A.el('div', 'ob15-meters');
      const gs = gloomStats();
      for (const [label, v, max] of [['Gloom infectivity', gs.inf, 30], ['Gloom severity', gs.sev, 45], ['Gloom lethality', gs.leth, 32]]) {
        const m = A.el('div', 'ob15-meter');
        const track = A.el('div', 'ob15-meter-track');
        const fill = A.el('div', 'ob15-meter-fill');
        fill.style.width = Math.min(100, v / max * 100) + '%';
        track.appendChild(fill);
        m.append(A.el('span', null, label), track);
        meters.appendChild(m);
      }
      box.append(head, body, meters);
      overlay.appendChild(box);
    }
    function detail() {
      const side = A.el('div', 'ob15-detail');
      if (!evoPick) {
        side.append(A.el('p', 'ob15-detail-desc', 'Pick a hexagon to see what it does.'));
        return side;
      }
      const t = UP[evoPick];
      side.append(A.el('div', 'ob15-detail-name', t.name), A.el('p', 'ob15-detail-desc', t.desc));
      const act = A.el('button', 'ob15-act');
      act.type = 'button';
      if (S.bought.has(t.id)) {
        const refund = Math.floor(t.cost / 2);
        act.textContent = 'Undo (+' + refund + ')';
        act.disabled = !canSell(t);
        act.addEventListener('click', () => {
          S.bought.delete(t.id);
          S.cheer += refund;
          blip(330, 0.15, 'sine');
          draw(); openUpgrades();
        });
      } else {
        const p = price(t);
        act.textContent = canBuy(t) ? 'Buy (' + p + ')' : 'Locked';
        act.disabled = !canBuy(t) || S.cheer < p;
        act.addEventListener('click', () => {
          if (S.cheer < p || !canBuy(t)) return;
          S.cheer -= p;
          S.bought.add(t.id);
          blip(660, 0.18);
          draw(); openUpgrades();
        });
      }
      side.appendChild(act);
      return side;
    }
    // what the gloom has evolved so far
    function gloomPage() {
      const page = A.el('div', 'ob15-gloompage');
      for (const kind of ['Spread', 'Symptom', 'Ability']) {
        const col = A.el('div', 'ob15-gloomcol');
        col.appendChild(A.el('h4', null, kind === 'Spread' ? 'How it spreads' : kind === 'Symptom' ? 'Symptoms' : 'Abilities'));
        const got = GLOOM.filter((t) => t.kind === kind && S.gloom.has(t.id));
        if (!got.length) col.appendChild(A.el('p', 'ob15-none', 'Nothing yet.'));
        got.forEach((t) => col.appendChild(A.el('div', 'ob15-gloomtrait', t.name)));
        page.appendChild(col);
      }
      return page;
    }
    function closeOverlay() {
      overlay.className = 'ob15-overlay hidden';
      overlay.innerHTML = '';
    }
    evoBtn.addEventListener('click', openUpgrades);

    /* ---------- start and end ---------- */
    function intro() {
      S = fresh();
      newsCard.classList.add('hidden');
      newsCard.innerHTML = '';
      layer.innerHTML = '';
      info.classList.add('hidden');
      infoRegion = null;
      news.textContent = '';
      newsQueue = [];
      overlay.innerHTML = '';
      overlay.className = 'ob15-overlay';
      const box = A.el('div', 'ob15-card');
      box.append(
        A.el('h3', null, 'Spirit Outbreak'),
        A.el('p', null, 'The Grinch has let something loose: a gloom that drains the Christmas spirit out of everyone it touches.'),
        A.el('p', null, 'Stop it. Two scientists are working on a cure under the mistletoe. Keep the world cheerful long enough for them to finish, then hand the cure out everywhere.'),
      );
      const how = A.el('ul', 'ob15-how');
      ['Spend cheer on upgrades: Research, Response and Morale.',
        'Click the gold bubbles for more cheer.',
        'A purple “!” means the gloom just arrived somewhere: click it to send carol singers.',
        'Click a region to send a carol squad, open a lab or quarantine it.',
        'Don’t let Christmas be cancelled for half the world, and keep people’s trust.'].forEach((t) => how.appendChild(A.el('li', null, t)));
      box.appendChild(how);
      const go = A.el('button', 'ob15-go', 'Start');
      go.type = 'button';
      go.addEventListener('click', begin);
      box.appendChild(go);
      overlay.appendChild(box);
      speedBtns.forEach((b) => b.classList.remove('on'));
      draw();
    }

    function begin() {
      closeOverlay();
      const startId = STARTS[Math.floor(Math.random() * STARTS.length)];
      const r = REGIONS.find((x) => x.id === startId);
      S.started = true;
      S.seen[r.i] = true;
      S.H[r.i] -= 1; S.G[r.i] = 1;
      say('Day 1: someone in ' + r.name + ' sighed at a Christmas advert. It’s started.');
      bubble('alert', r.i, 0);
      setSpeed(1);
      draw();
    }

    function checkEnd() {
      const G = sum(S.G), C = sum(S.C);
      if (C >= WORLD * 0.5) return end('cancelled');
      if (S.trust <= 0) return end('trust');
      if (S.deploying && G < 1) return end('cured');
    }

    function end(how) {
      S.over = true;
      clearTimeout(tickT);
      S.trips.forEach((t) => t.img.remove());
      S.trips = [];
      S.bubbles.forEach((b) => b.b.remove());
      S.bubbles = [];
      draw();
      later(() => {
        overlay.innerHTML = '';
        overlay.className = 'ob15-overlay end ' + how;
        const box = A.el('div', 'ob15-card end');
        const pic = A.el('img', 'ob15-endkiss');
        pic.alt = 'Coby and Melka under the mistletoe';
        pic.draggable = false;
        const days = S.day + (S.day === 1 ? ' day' : ' days');
        if (how === 'cured') {
          box.append(pic, A.el('h3', null, 'Christmas is saved!'),
            A.el('p', null, 'After ' + days + ', the gloom is gone. ' + fmt(sum(S.H)) + ' people have their Christmas spirit back.'),
            A.el('p', null, 'All thanks to two scientists and one sprig of mistletoe.'));
          // their kiss, one frame at a time
          let f = 1;
          pic.src = ART + 'kiss-1.png';
          const step = () => { if (f < 5) { f++; pic.src = ART + 'kiss-' + f + '.png'; later(step, 700); } };
          later(step, 900);
        } else if (how === 'cancelled') {
          pic.src = ART + 'kiss-1.png';
          pic.classList.add('sad');
          box.append(pic, A.el('h3', null, 'Christmas is cancelled'),
            A.el('p', null, 'After ' + days + ', half the world has given up on Christmas. The cure was ' +
              Math.floor(S.cure / cureNeed(gloomStats(), myStats()) * 100) + '% done.'),
            A.el('p', null, 'The Grinch wins this one. Try again?'));
        } else {
          pic.src = ART + 'kiss-1.png';
          pic.classList.add('sad');
          box.append(pic, A.el('h3', null, 'Nobody’s listening'),
            A.el('p', null, 'After ' + days + ', people stopped trusting the plan. Too many quarantines, too many cancelled Christmases.'),
            A.el('p', null, 'Try again?'));
        }
        const btns = A.el('div', 'ob15-endbtns');
        const again = A.el('button', 'ob15-go', 'Play again');
        again.type = 'button';
        again.addEventListener('click', intro);
        const back = A.el('button', 'ob15-back', 'Back to the calendar');
        back.type = 'button';
        back.addEventListener('click', () => A.close());
        btns.append(again, back);
        box.appendChild(btns);
        overlay.appendChild(box);
      }, 900);
    }

    if (mapImg.complete && mapImg.naturalWidth) buildLand();
    else mapImg.addEventListener('load', () => { buildLand(); draw(); }, { once: true });
    intro();

    // ?peek&d15=map paints every region a different colour, to check the borders
    if (params.get('d15') === 'map') {
      const show = () => {
        if (!landReady) return later(show, 200);
        REGIONS.forEach((r, i) => {
          g.fillStyle = 'hsla(' + (i * 137 % 360) + ',80%,50%,.55)';
          regionCells[i].forEach((c) => { const [x, y] = cellXY(c); g.fillRect(x - 4, y - 4, 8, 8); });
          r.seeds.forEach(([x, y]) => { g.fillStyle = '#000'; g.fillRect(x - 5, y - 5, 10, 10); });
        });
      };
      show();
    }

    // for testing balance from the console: ob15.step() runs one day
    if (params.has('peek')) {
      window.ob15 = {
        step: () => day(), get S() { return S; }, UP, REGIONS, price: (t) => price(t), canBuy: (t) => canBuy(t),
        cureNeed: () => cureNeed(gloomStats(), myStats()), begin,
      };
    }

    return () => {
      dead = true;
      clearTimeout(tickT);
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      if (ac) ac.close();
    };
  },
});
