/* Day 21: the battle. Melka walks up to Coby in the forest and challenges him to a battle:
   his Dragapult, Metagross, Salamence and Cougar against her Habbi, Ditto, Cubone and Cinnamoroll. The rules (types, stats, moves, damage) are in day21-battle-engine.js.
   Her UI pieces are cut from her sheets by tools/make_door21_art.py.
   Movement is stop-motion: things appear, disappear and jump between poses, nothing slides.
   Her creatures are cut by tools/make_door21_creatures.py; any picture missing shows as a named box.
   The battle screen is laid out like Pokémon Showdown: the field, the choices under it, the log beside it.
   Testing: ?peek&d21=battle skips the walk, d21=win and d21=lose jump to the endings. */
Advent.day(14, {
  title: 'Day 14',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door21/';
    const D10 = 'assets/advent/door10/';
    const V = '?v=5';
    const TEST = new URLSearchParams(location.search).get('d21');
    const { Battle, MOVES, DEX, COBY, BAG } = window.D21;

    // Pictures by name, from her door 21 sheets; a picture not drawn yet shows as a named box.
    // Ditto's pictures are her Gup drawings.
    const PICS = {
      ditto: [ART + 'gup.png'],
      'ditto-down': [ART + 'gup-puddle.png'],
    };
    // On the field, creatures are shown at their drawn size times the side's scale (cqw per sheet
    // pixel), times how big each one is, so the cats are small and Salamence is big.
    const SIZE = { dragapult: 1, metagross: 1, salamence: 1.1, cougar: 0.7,
      habbi: 0.62, ditto: 0.75, cubone: 0.8, cinnamoroll: 0.9 };
    const srcs = (name) => PICS[name] || [ART + name + '.png'];

    // what each creature is called in her pictures: Coby's from behind, Melka's facing us
    const front = (c, side) => (side === 'coby' ? c.id + '-back' : c.id);
    const fainted = (c) => c.id + '-down';

    const wait = (ms) => new Promise((r) => later(r, ms));
    const timers = new Set();
    function later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms);
      timers.add(id);
      return id;
    }
    let alive = true;

    /* ---------- little builders ---------- */
    function img(src, cls) {
      const i = A.el('img', cls || '');
      i.src = src + V;
      i.alt = '';
      i.draggable = false;
      return i;
    }
    // a picture that falls back through its stand-ins, and to a named box if none exist
    function sprite(name, cls, label) {
      const box = A.el('div', 'sd-sprite ' + (cls || ''));
      set(box, name, label);
      return box;
    }
    function set(box, name, label) {
      box.innerHTML = '';
      box.dataset.name = name;
      const list = srcs(name);
      let k = 0;
      const i = img(list[0]);
      const scale = +box.dataset.scale;
      if (scale) {
        const fit = () => { i.style.width = (i.naturalWidth * scale * (SIZE[name.split('-')[0]] || 1)) + 'cqw'; };
        if (i.complete && i.naturalWidth) fit(); else i.addEventListener('load', fit);
      }
      i.onerror = () => {
        k++;
        if (k < list.length) i.src = list[k] + V;
        else {
          box.innerHTML = '';
          box.appendChild(A.el('div', 'sd-todo', label || name));
        }
      };
      box.appendChild(i);
    }
    function uiBtn(name, label, onclick) {
      const b = A.el('button', 'sd-imgbtn');
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.appendChild(img(ART + name + '.png'));
      b.addEventListener('click', onclick);
      return b;
    }
    const PILL = {
      Dragon: 'purple', Ghost: 'purple', Poison: 'purple', Psychic: 'purple', Dark: 'purple',
      Steel: 'blue', Normal: 'yellow', Ground: 'yellow', Fire: 'orange', Fighting: 'orange', Bug: 'orange',
      Flying: 'sky', Fairy: 'sky',
    };
    function pill(type) {
      const p = A.el('span', 'sd-pill');
      p.appendChild(img(ART + 'pill-' + (PILL[type] || 'sky') + '.png'));
      p.appendChild(A.el('b', '', type));
      return p;
    }

    /* ---------- the page: the stage (walk, then the field), the controls and the battle log ---------- */
    const wrap = A.el('div', 'sd');
    const stage = A.el('div', 'sd-stage');
    const controls = A.el('div', 'sd-controls');
    const log = A.el('div', 'sd-log');
    const hint = A.el('div', 'sd-hint', 'Click or press Enter to go on');
    wrap.append(stage, controls, log, hint);
    root.appendChild(wrap);

    /* ---------- music: an original chiptune score in the old handheld style, played in code ----------
       Two pulse voices (lead and a quick arpeggio), a triangle bass and noise drums, like the old
       handhelds had. Each song is bars of 16 steps; the lead is [note, steps] pairs, '.' is a rest;
       chords name the arpeggio and the bass. Melodies are mine, not from any game. */
    const MUS = { ac: null, out: null, waves: {}, noise: null, song: null, name: null, step: 0, next: 0, timer: 0, muted: false };
    const CHORD = { Am: ['A', 'C', 'E'], C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], E: ['E', 'G#', 'B'], Dm: ['D', 'F', 'A'] };
    const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    const hz = (n) => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (SEMI[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };
    const SONGS = {
      // walking up through the forest: easy-going, in C
      route: { bpm: 104, loop: 0, drums: 'soft', arp: false, swing: 0,
        chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'],
        lead: [
          [['E5', 4], ['G5', 4], ['C6', 4], ['G5', 4]], [['A5', 6], ['G5', 2], ['F5', 4], ['A5', 4]],
          [['G5', 4], ['D5', 4], ['B4', 4], ['D5', 4]], [['E5', 8], ['C5', 4], ['.', 4]],
          [['C5', 4], ['E5', 4], ['A5', 4], ['G5', 4]], [['F5', 4], ['A5', 4], ['C6', 4], ['A5', 4]],
          [['B5', 4], ['A5', 2], ['G5', 2], ['F5', 4], ['D5', 4]], [['C5', 12], ['.', 4]],
        ] },
      // the battle: fast, in A minor, a run-up then the loop
      battle: { bpm: 152, loop: 2, drums: 'drive', arp: true,
        chords: ['Am', 'E', 'Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E', 'Dm', 'Am', 'Dm', 'E', 'F', 'G', 'Am', 'E'],
        lead: [
          [['A4', 1], ['C5', 1], ['E5', 1], ['A5', 1], ['C6', 1], ['E6', 1], ['A6', 10]],
          [['E5', 2], ['E5', 2], ['.', 2], ['E5', 2], ['G#5', 4], ['B5', 4]],
          [['A4', 2], ['C5', 2], ['E5', 4], ['D5', 2], ['C5', 2], ['B4', 4]],
          [['C5', 2], ['B4', 2], ['A4', 2], ['E4', 2], ['A4', 4], ['.', 4]],
          [['F4', 2], ['A4', 2], ['C5', 4], ['D5', 2], ['C5', 2], ['A4', 4]],
          [['G4', 2], ['B4', 2], ['D5', 4], ['E5', 2], ['D5', 2], ['B4', 2], ['G4', 2]],
          [['A4', 2], ['C5', 2], ['E5', 4], ['A5', 4], ['G5', 2], ['E5', 2]],
          [['F5', 2], ['E5', 2], ['D5', 2], ['C5', 2], ['B4', 4], ['C5', 4]],
          [['A4', 4], ['C5', 2], ['F5', 4], ['E5', 2], ['D5', 2], ['C5', 2]],
          [['B4', 4], ['G#4', 4], ['E4', 4], ['G#4', 2], ['B4', 2]],
          [['D5', 6], ['F5', 2], ['A5', 4], ['F5', 4]],
          [['E5', 6], ['C5', 2], ['A4', 4], ['C5', 4]],
          [['D5', 2], ['E5', 2], ['F5', 4], ['A5', 2], ['G5', 2], ['F5', 4]],
          [['E5', 8], ['G#5', 4], ['B5', 4]],
          [['A5', 4], ['G5', 2], ['F5', 2], ['E5', 4], ['F5', 2], ['G5', 2]],
          [['G5', 4], ['F5', 2], ['E5', 2], ['D5', 4], ['E5', 2], ['F5', 2]],
          [['E5', 4], ['C5', 2], ['A4', 2], ['C5', 4], ['E5', 4]],
          [['B4', 2], ['C5', 2], ['D5', 2], ['E5', 2], ['G#5', 4], ['B5', 4]],
        ] },
      // "!": he's spotted her
      spot: { bpm: 180, loop: null, drums: 'none', arp: false,
        chords: ['E'], lead: [[['B5', 1], ['E6', 3], ['.', 12]]] },
      // victory: a fanfare, then a happy little loop
      victory: { bpm: 132, loop: 2, drums: 'soft', arp: true,
        chords: ['C', 'C', 'C', 'Am', 'F', 'G'],
        lead: [
          [['G4', 2], ['C5', 2], ['E5', 2], ['G5', 6], ['E5', 2], ['G5', 2]],
          [['C6', 12], ['.', 4]],
          [['G5', 2], ['E5', 2], ['C5', 2], ['E5', 2], ['G5', 4], ['C6', 4]],
          [['A5', 4], ['E5', 4], ['C5', 4], ['E5', 4]],
          [['F5', 2], ['A5', 2], ['C6', 4], ['A5', 2], ['F5', 2], ['A5', 4]],
          [['G5', 4], ['B5', 4], ['D6', 4], ['B5', 4]],
        ] },
      // defeat: slow and a bit sad, once
      defeat: { bpm: 84, loop: null, drums: 'none', arp: false,
        chords: ['Am', 'E', 'Am'],
        lead: [[['E5', 4], ['D5', 4], ['C5', 4], ['B4', 4]], [['C5', 4], ['B4', 4], ['G#4', 8]], [['A4', 14], ['.', 2]]] },
    };
    function musInit() {
      if (MUS.ac) { if (MUS.ac.state === 'suspended') MUS.ac.resume(); return; }
      try { MUS.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      const c = MUS.ac;
      MUS.out = c.createGain(); MUS.out.gain.value = MUS.muted ? 0 : 0.5; MUS.out.connect(c.destination);
      // narrow pulse waves, the old handheld sound
      const pulse = (duty) => {
        const n = 32, re = new Float32Array(n), im = new Float32Array(n);
        for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
        return c.createPeriodicWave(re, im);
      };
      MUS.waves = { lead: pulse(0.25), arp: pulse(0.125) };
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      MUS.noise = nb;
    }
    function voice(wave, f, t, len, vol, glide) {
      const c = MUS.ac, o = c.createOscillator(), g = c.createGain();
      if (wave === 'tri') o.type = 'triangle'; else o.setPeriodicWave(MUS.waves[wave]);
      o.frequency.setValueAtTime(f, t);
      if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.setValueAtTime(vol, t + Math.max(0.01, len - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(MUS.out); o.start(t); o.stop(t + len + 0.02);
    }
    function drum(kind, t) {
      const c = MUS.ac, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      const len = kind === 'kick' ? 0.12 : kind === 'snare' ? 0.1 : 0.03;
      src.buffer = MUS.noise;
      f.type = kind === 'kick' ? 'lowpass' : kind === 'snare' ? 'bandpass' : 'highpass';
      f.frequency.value = kind === 'kick' ? 180 : kind === 'snare' ? 1800 : 7000;
      g.gain.setValueAtTime(kind === 'kick' ? 0.9 : kind === 'snare' ? 0.35 : 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(f); f.connect(g); g.connect(MUS.out); src.start(t, Math.random() * 0.5, len + 0.02);
      if (kind === 'kick') voice('tri', 120, t, 0.1, 0.5, 0.4);
    }
    // what plays on one step of a song
    function playStep(song, step, t) {
      const bar = Math.floor(step / 16), s16 = step % 16, dt = 60 / song.bpm / 4;
      const chord = CHORD[song.chords[bar]];
      // lead
      let at = 0;
      for (const [n, len] of song.lead[bar]) {
        if (at === s16 && n !== '.') voice('lead', hz(n), t, len * dt * 0.92, 0.11);
        at += len;
      }
      // arpeggio: the chord, up and down, every step
      if (song.arp && chord) {
        const seq = [chord[0] + '4', chord[1] + (SEMI[chord[1]] < SEMI[chord[0]] ? '5' : '4'), chord[2] + (SEMI[chord[2]] < SEMI[chord[0]] ? '5' : '4')];
        voice('arp', hz(seq[[0, 1, 2, 1][s16 % 4]]), t, dt * 0.8, 0.035);
      }
      // bass: root, octaves on the eighths (the battle), or held roots
      if (chord) {
        const root = chord[0] + '2', up = chord[0] + '3';
        if (song.drums === 'drive') { if (s16 % 2 === 0) voice('tri', hz(s16 % 4 === 0 ? root : up), t, dt * 1.8, 0.32); }
        else if (s16 % 8 === 0) voice('tri', hz(s16 === 0 ? root : chord[2] + '2'), t, dt * 7.5, 0.28);
      }
      // drums
      if (song.drums === 'drive') {
        if (s16 % 8 === 0) drum('kick', t);
        if (s16 % 8 === 4) drum('snare', t);
        if (s16 % 2 === 0) drum('hat', t);
      } else if (song.drums === 'soft' && s16 % 4 === 2) drum('hat', t);
    }
    function music(name) {
      musInit();
      if (!MUS.ac || MUS.name === name) return;
      clearInterval(MUS.timer);
      MUS.name = name; MUS.song = SONGS[name]; MUS.step = 0; MUS.next = MUS.ac.currentTime + 0.08;
      const song = MUS.song, total = song.lead.length * 16, dt = 60 / song.bpm / 4;
      MUS.timer = setInterval(() => {
        if (!alive) { clearInterval(MUS.timer); return; }
        while (MUS.next < MUS.ac.currentTime + 0.2) {
          if (MUS.step >= total) {
            if (song.loop == null) { clearInterval(MUS.timer); MUS.name = null; return; }
            MUS.step = song.loop * 16;
          }
          playStep(song, MUS.step, MUS.next);
          MUS.next += dt; MUS.step++;
        }
      }, 40);
    }
    function musicStop() { clearInterval(MUS.timer); MUS.name = null; }
    // the sound button, top right of the stage
    const muteBtn = A.el('button', 'sd-mute', '🔊');
    muteBtn.type = 'button';
    muteBtn.setAttribute('aria-label', 'Music on or off');
    muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      MUS.muted = !MUS.muted;
      muteBtn.textContent = MUS.muted ? '🔇' : '🔊';
      if (MUS.out) MUS.out.gain.value = MUS.muted ? 0 : 0.5;
      muteBtn.blur();
    });
    wrap.appendChild(muteBtn);
    wrap.addEventListener('pointerdown', musInit, true);

    // the text box, for the walk
    const textBox = A.el('div', 'sd-text');
    textBox.appendChild(img(ART + 'box-text.png', 'sd-boxart'));
    const textLine = A.el('p', 'sd-line');
    const more = img(ART + 'more.png', 'sd-more');
    textBox.append(textLine, more);

    let advance = null;   // resolves the line on screen
    function say(s) {
      textLine.textContent = s;
      more.hidden = false;
      return new Promise((r) => {
        advance = () => { advance = null; more.hidden = true; r(); };
      });
    }

    /* ---------- part 1: the walk ---------- */
    async function walk() {
      wrap.classList.remove('sd-sd');
      hint.textContent = 'Click or press Enter to go on';
      stage.innerHTML = '';
      stage.className = 'sd-stage sd-walk';
      stage.appendChild(img(ART + 'forest.webp', 'sd-bg'));
      music('route');
      const coby = sprite('coby-back', 'sd-coby', 'Coby');   // in the long grass, facing away
      const melka = sprite('melka-back', 'sd-melka', 'Melka');
      const bang = A.el('div', 'sd-bang', '!');
      bang.hidden = true;
      stage.append(coby, melka, bang, textBox);
      textBox.hidden = true;

      // she comes up the sandy path from the bottom in small steps (each step swaps her back view with
      // its mirror image, so her legs alternate), turns right at the bend, and walks across to him
      const MS = TEST ? 40 : 240;
      const UP = 14, X0 = 14, Y0 = 102, Y1 = 49;
      melka.style.left = X0 + '%';
      for (let i = 0; i <= UP; i++) {
        melka.style.top = (Y0 + (Y1 - Y0) * i / UP) + '%';
        melka.classList.toggle('sd-mirror', i % 2 === 1);
        await wait(MS);
      }
      melka.classList.remove('sd-mirror');
      set(melka, 'melka-side', 'Melka');   // her side view faces right
      await wait(MS);
      const ACROSS = 12, X1 = 49.5;
      for (let i = 1; i <= ACROSS; i++) {
        melka.style.left = (X0 + (X1 - X0) * i / ACROSS) + '%';
        await wait(MS);
      }
      await wait(400);
      bang.hidden = false;
      musicStop(); music('spot');
      await wait(700);
      bang.hidden = true;
      set(coby, 'coby-side', 'Coby');   // he turns round to her, on his left
      coby.classList.add('sd-mirror');
      await wait(500);

      textBox.hidden = false;
      await say('Melka: Coby! There you are.');
      await say('Melka: I’ve been training all December…');
      await say('Melka wants to have a Pokémon battle!');
      music('battle');
      await wipe(pickTeam);
    }

    // the cut into the battle, Pokémon style: the screen flashes dark three times, then eight bars
    // close in from alternating sides in jumps until it's black; the battle is set up behind them,
    // and the bars open again. All in jumps (stop-motion), no fades.
    async function wipe(next) {
      const w = A.el('div', 'sd-wipe');
      const flash = w.appendChild(A.el('div', 'sd-flash'));
      const bars = [];
      for (let i = 0; i < 8; i++) {
        const bar = w.appendChild(A.el('div', 'sd-wbar ' + (i % 2 ? 'sd-from-right' : 'sd-from-left')));
        bar.style.top = (i * 12.5) + '%';
        bars.push(bar);
      }
      const STEPS = 6, MS = TEST ? 20 : 70;
      const reach = (k) => bars.forEach((bar) => { bar.style.width = (100 * k / STEPS) + '%'; });
      stage.appendChild(w);
      for (let i = 0; i < 3; i++) {
        flash.hidden = false; await wait(TEST ? 20 : 90);
        flash.hidden = true; await wait(TEST ? 20 : 90);
      }
      for (let k = 1; k <= STEPS; k++) { reach(k); await wait(MS); }
      await wait(TEST ? 50 : 350);
      next();
      stage.appendChild(w);
      for (let k = STEPS - 1; k >= 0; k--) { reach(k); await wait(MS); }
      w.remove();
    }

    /* ---------- the battle: the field ---------- */
    let battle, ui;

    function buildField() {
      wrap.classList.add('sd-sd');
      hint.textContent = 'Click a move, a creature or a treat · keys 1–4 pick a move';
      stage.innerHTML = '';
      stage.className = 'sd-stage sd-battle';
      stage.appendChild(img(ART + 'field.webp', 'sd-bg'));
      const groundFoe = img(ART + 'ground-foe.png', 'sd-ground-foe');
      const groundMine = img(ART + 'ground-mine.png', 'sd-ground-mine');
      const foe = A.el('div', 'sd-sprite sd-foe');
      foe.dataset.scale = '0.07';    // her team, further away
      const mine = A.el('div', 'sd-sprite sd-mine');
      mine.dataset.scale = '0.07';   // Coby's, closer
      const trainers = { melka: sprite('melka-trainer', 'sd-trainer-foe', 'Melka'),
        coby: sprite('coby-trainer', 'sd-trainer-mine', 'Coby') };
      const bars = { melka: statbar('foe'), coby: statbar('mine') };
      const teams = { melka: A.el('div', 'sd-team sd-team-foe'), coby: A.el('div', 'sd-team sd-team-mine') };
      const pop = A.el('div', 'sd-pop');
      const banner = A.el('div', 'sd-banner');
      banner.hidden = true;
      const panel = A.el('div', 'sd-panel');
      panel.hidden = true;
      stage.append(groundFoe, groundMine, trainers.melka, trainers.coby, foe, mine,
        bars.melka.el, bars.coby.el, teams.melka, teams.coby, pop, banner, panel);
      ui = { foe, mine, trainers, bars, teams, sprites: { melka: foe, coby: mine }, pop, banner, panel };
      foe.hidden = mine.hidden = true;
      bars.melka.el.hidden = bars.coby.el.hidden = true;
      log.innerHTML = '';
    }

    // the little bar above each creature: name, level, health
    function statbar(kind) {
      const el = A.el('div', 'sd-stat sd-stat-' + kind);
      const top = A.el('div', 'sd-stat-top');
      const name = A.el('b', 'sd-stat-name');
      const dizzy = img(ART + 'icon-dizzy.png', 'sd-dizzy');
      dizzy.hidden = true;
      const lv = A.el('span', 'sd-stat-lv');
      top.append(name, dizzy, lv);
      const bar = A.el('div', 'sd-bar');
      const fill = img(ART + 'bar-green.png');
      const empty = img(ART + 'bar-empty.png', 'sd-bar-empty');
      bar.append(fill, empty);
      const pct = A.el('span', 'sd-stat-hp');
      el.append(top, bar, pct);
      let shown = 1;
      function paint(frac, c, hp) {
        const col = frac > 0.5 ? 'green' : frac > 0.2 ? 'yellow' : 'red';
        if (!fill.src.includes('bar-' + col)) fill.src = ART + 'bar-' + col + '.png' + V;
        // the empty bar covers the drained part, from the right
        empty.style.clipPath = 'inset(0 0 0 ' + (5 + 90 * frac) + '%)';
        empty.hidden = frac >= 1;
        pct.textContent = Math.ceil(frac * 100) + '%' + (kind === 'mine' && hp != null ? '  ·  ' + hp + ' / ' + c.maxhp : '');
      }
      return {
        el, dizzy,
        show(c) {
          name.textContent = c.name;
          lv.textContent = 'Lv' + c.level;
          shown = c.hp / c.maxhp;
          paint(shown, c, c.hp);
          dizzy.hidden = !c.dizzy;
        },
        // the bar moves in three jumps
        async to(c, hp) {
          const goal = hp / c.maxhp, from = shown;
          for (let s = 1; s <= 3; s++) {
            paint(from + (goal - from) * s / 3, c, s === 3 ? hp : null);
            await wait(110);
          }
          shown = goal;
        },
      };
    }

    // each side's team as little pictures in a corner of the field
    function showTeams() {
      for (const side of ['melka', 'coby']) {
        const box = ui.teams[side];
        box.innerHTML = '';
        box.appendChild(A.el('b', '', side === 'coby' ? 'Coby' : 'Melka'));
        const team = battle ? battle[side].team
          : (side === 'coby' ? COBY : window.D21.MELKA).map((id) => window.D21.make(id, 50));
        team.forEach((c) => {
          if (side === 'melka' && !c.seen) {   // still a surprise
            box.appendChild(A.el('span', 'sd-icon sd-unknown', '?'));
            return;
          }
          const s = sprite(front(c, side), 'sd-icon' + (c.down ? ' down' : ''), '');
          s.title = c.name;
          box.appendChild(s);
        });
      }
    }

    /* ---------- the battle log ---------- */
    function logLine(s, cls) {
      const p = A.el('p', cls || '', s);
      log.appendChild(p);
      log.scrollTop = log.scrollHeight;
    }

    /* ---------- the controls under the field ---------- */
    const TYPE_COLOUR = { purple: '#a45cc0', blue: '#4d8fd8', yellow: '#d9a92a', orange: '#e8643a', sky: '#5fb2cc' };

    function prompt(text) {
      controls.innerHTML = '';
      controls.appendChild(A.el('p', 'sd-prompt', text));
    }
    function row(label, buttons) {
      const r = A.el('div', 'sd-row');
      r.appendChild(A.el('span', 'sd-label', label));
      const b = A.el('div', 'sd-btns');
      buttons.forEach((x) => b.appendChild(x));
      r.appendChild(b);
      controls.appendChild(r);
      return r;
    }
    function button(cls, onclick) {
      const b = A.el('button', 'sd-btn ' + cls);
      b.type = 'button';
      b.addEventListener('click', onclick);
      return b;
    }

    function moveButtons() {
      return battle.me.moves.map((k, i) => {
        const mv = MOVES[k];
        const b = button('sd-movebtn', () => doTurn({ move: i }));
        b.style.setProperty('--type', TYPE_COLOUR[PILL[mv.type] || 'sky']);
        b.append(A.el('b', '', mv.name), pill(mv.type));
        b.title = (mv.power ? 'Power ' + mv.power : 'Status') + (mv.acc === true ? '' : ' · Accuracy ' + mv.acc + '%');
        return b;
      });
    }

    function switchButtons(onPick, first) {
      const team = battle ? battle.coby.team : COBY.map((id) => window.D21.make(id, window.D21.LEVELS.coby));
      return team.map((c, i) => {
        const out = battle && i === battle.coby.at && !first;
        const b = button('sd-switchbtn', () => onPick(i));
        b.disabled = c.down || out;
        const t = A.el('span', 'sd-switchtext');
        t.append(A.el('b', '', c.name),
          A.el('small', '', c.down ? 'fainted' : out ? 'in battle' : Math.ceil(c.hp / c.maxhp * 100) + '%'));
        b.appendChild(t);
        return b;
      });
    }

    function bagButtons() {
      const treat = { man: 'treat-man', fish: 'treat-fish', pud: 'treat-pud' };
      const list = battle.bag.map((it, i) => {
        const b = button('sd-bagbtn', () => doTurn({ item: i }));
        b.disabled = !it.left;
        b.append(img(D10 + treat[it.id] + '.png', 'sd-treat'), A.el('b', '', it.name),
          A.el('small', '', it.left ? '×1' : 'eaten'));
        return b;
      });
      const run = button('sd-runbtn', () => logLine('There’s no running from Melka!', 'sd-chat'));
      run.appendChild(A.el('b', '', 'Run'));
      return list.concat(run);
    }

    // waiting for Coby to choose
    function choose() {
      prompt('What will ' + battle.me.name + ' do?');
      row('Attack', moveButtons());
      row('Switch', switchButtons((i) => doTurn({ swap: i })));
      row('Bag', bagButtons());
    }

    function waiting() {
      prompt('…');
    }

    /* ---------- part 2: picking who goes first ---------- */
    function pickTeam() {
      battle = null;
      music('battle');
      buildField();
      ui.trainers.melka.hidden = ui.trainers.coby.hidden = false;
      showTeams();
      logLine('Melka wants to have a Pokémon battle!', 'sd-chat');
      prompt('How will you start the battle?');
      row('Lead', switchButtons((i) => begin(COBY[i]), true));
    }

    async function begin(lead) {
      battle = new Battle(lead);
      waiting();
      showTeams();
      await wait(TEST ? 100 : 500);
      await play(battle.start());
      choose();
    }

    async function doTurn(action) {
      waiting();
      logLine('Turn ' + (battle.turns + 1), 'sd-turn');
      await play(battle.turn(action));
      await afterTurn();
    }

    async function afterTurn() {
      showTeams();
      const need = battle.need;
      if (need === 'won') return won();
      if (need === 'lost') return lost();
      if (need === 'switch' || need === 'uturn') {
        prompt(need === 'switch' ? 'Who’s next?' : 'Who comes in?');
        row('Switch', switchButtons(async (i) => {
          waiting();
          await play(battle.choose(i));
          showTeams();
          choose();
        }));
        return;
      }
      choose();
    }

    /* ---------- playing the events ---------- */
    async function play(events) {
      for (const e of events) {
        const spr = ui.sprites[e.side], bar = ui.bars[e.side];
        const who = e.c || (e.side === 'coby' ? battle.me : battle.foe);
        if (e.t === 'say') {
          logLine(e.s);
          await wait(TEST ? 120 : 950);
        } else if (e.t === 'pop') {
          ui.pop.innerHTML = '';
          ui.pop.appendChild(img(ART + 'pop-' + e.kind + '.png'));
          ui.pop.className = 'sd-pop on';
          await wait(650);
          ui.pop.className = 'sd-pop';
        } else if (e.t === 'hit') {
          for (let i = 0; i < 3; i++) {   // the blink
            spr.style.visibility = 'hidden'; await wait(90);
            spr.style.visibility = ''; await wait(90);
          }
          await bar.to(who, e.hp);
        } else if (e.t === 'heal') await bar.to(who, e.hp);
        else if (e.t === 'faint') {
          await wait(500);
          for (let i = 0; i < 2; i++) {   // a slow blink, then the fainted picture
            spr.style.visibility = 'hidden'; await wait(260);
            spr.style.visibility = ''; await wait(260);
          }
          set(spr, fainted(who), who.name + ' (fainted)');
          await wait(TEST ? 300 : 1600);
        }
        else if (e.t === 'out') { spr.hidden = true; bar.el.hidden = true; await wait(600); }
        else if (e.t === 'in') {
          ui.trainers[e.side].hidden = true;
          who.seen = true;
          set(spr, front(who, e.side), who.name);
          showTeams();
          bar.show(who);
          spr.hidden = false;
          bar.el.hidden = false;
          await wait(300);
        } else if (e.t === 'dizzy') bar.dizzy.hidden = !e.on;
      }
    }

    /* ---------- part 4: the endings ---------- */
    // Melka comes back onto the field for the ending
    function melkaReturns() {
      ui.foe.hidden = true;
      ui.bars.melka.el.hidden = true;
      ui.trainers.melka.hidden = false;
    }

    async function won() {
      controls.innerHTML = '';
      melkaReturns();
      music('victory');
      showBanner('victory');
      logLine('Melka: Dang it! I’ll never be as cool as you!', 'sd-chat');
      await wait(TEST ? 300 : 2200);
      // TODO: her final line goes here
      endCard([A.el('p', 'sd-big', 'Merry Christmas, Coby ♥')],
        uiBtn('btn-menu', 'Back to the calendar', () => A.close()));
    }

    async function lost() {
      controls.innerHTML = '';
      melkaReturns();
      music('defeat');
      showBanner('defeat');
      logLine('Coby fell face-first into the grass!');
      await wait(TEST ? 300 : 2200);
      endCard([A.el('p', 'sd-big', 'Rematch?')], uiBtn('btn-retry', 'Rematch', pickTeam));
    }

    function showBanner(name) {
      ui.banner.innerHTML = '';
      ui.banner.appendChild(img(ART + name + '.png'));
      ui.banner.hidden = false;
    }

    function endCard(bits, btn) {
      ui.banner.hidden = true;
      const p = ui.panel;
      p.innerHTML = '';
      bits.forEach((x) => p.appendChild(x));
      p.appendChild(btn);
      p.hidden = false;
      btn.focus();
    }

    /* ---------- keys ---------- */
    function key(e) {
      if (!wrap.isConnected) return;
      musInit();
      const k = e.key;
      if (advance && (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z')) {
        e.preventDefault();
        advance();
        return;
      }
      // 1-4 pick a move
      if (/^[1-4]$/.test(k)) {
        const b = controls.querySelectorAll('.sd-movebtn')[+k - 1];
        if (b && !b.disabled) { e.preventDefault(); b.click(); }
        return;
      }
      // Enter and Space press the door's own buttons, never the calendar's door behind it
      if ((k === 'Enter' || k === ' ') && !(document.activeElement && wrap.contains(document.activeElement))) {
        e.preventDefault();
      }
    }
    document.addEventListener('keydown', key);
    if (document.activeElement) document.activeElement.blur();
    stage.addEventListener('click', (e) => {
      if (advance && !e.target.closest('button')) advance();
    });

    // preload her UI so nothing pops in late
    ['box-text', 'more', 'back', 'bar-empty', 'bar-green', 'bar-yellow', 'bar-red', 'ground-foe', 'ground-mine',
      'pop-crit', 'pop-super', 'pop-weak', 'pop-miss', 'icon-dizzy', 'victory', 'defeat', 'btn-retry', 'btn-menu',
      'melka-trainer', 'coby-trainer'].forEach((n) => { new Image().src = ART + n + '.png' + V; });

    if (TEST === 'battle') pickTeam();
    else if (TEST === 'win' || TEST === 'lose') {
      pickTeam();
      battle = new Battle('cougar');
      ui.trainers.coby.hidden = true;
      ui.bars.coby.show(battle.me);
      ui.bars.coby.el.hidden = false;
      ui.mine.hidden = false;
      set(ui.mine, 'cougar-back', 'Cougar');
      battle.need = TEST === 'win' ? 'won' : 'lost';
      if (TEST === 'win') won(); else lost();
    } else walk();

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      timers.clear();
      document.removeEventListener('keydown', key);
      musicStop();
      if (MUS.ac) MUS.ac.close();
    };
  },
});
