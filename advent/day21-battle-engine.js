/* Day 21: the Pokémon battle, its rules (no drawing here).
   Real types, base stats and moves for Dragapult, Metagross, Salamence, Cubone and Ditto are copied from
   Pokémon Showdown's data (play.pokemonshowdown.com/data/pokedex.json and moves.json). Cougar,
   Habbi and Cinnamoroll, and their moves, are ours. Nothing is loaded from Showdown while playing.
   The damage formula is the real one, simplified: no items, weather or Tera; the one ability is Ditto's Imposter.

   A Battle answers each of Coby's choices with a list of events for the screen to play in order:
     {t:'say', s}                    a line in the text box
     {t:'pop', kind}                 one of her pop-ups: crit, super, weak, miss
     {t:'hit', side, hp, frac}       a creature is hit; hp is what it has left
     {t:'heal', side, hp}            a creature gets health back
     {t:'faint', side}               it switches to its fainted picture
     {t:'out', side}                 it leaves the field
     {t:'in', side}                  the side's active creature comes onto the field
     {t:'dizzy', side, on}           the dizzy icon on its name tag
   side is 'coby' or 'melka'; c is the creature itself. After a turn, battle.need says what comes next:
     null (pick an action), 'switch' (Coby's creature fainted: pick another),
     'uturn' (after U-turn: pick who comes in), 'won' or 'lost'. */
(function (G) {
  'use strict';

  const CHART = {
    Normal: { Ghost: 0, Steel: 0.5, Rock: 0.5 },
    Fighting: { Normal: 2, Ice: 2, Rock: 2, Dark: 2, Steel: 2, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Fairy: 0.5, Ghost: 0 },
    Flying: { Fighting: 2, Bug: 2, Grass: 2, Rock: 0.5, Steel: 0.5, Electric: 0.5 },
    Poison: { Grass: 2, Fairy: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0 },
    Ground: { Fire: 2, Electric: 2, Poison: 2, Rock: 2, Steel: 2, Grass: 0.5, Bug: 0.5, Flying: 0 },
    Bug: { Grass: 2, Psychic: 2, Dark: 2, Fire: 0.5, Fighting: 0.5, Poison: 0.5, Flying: 0.5, Ghost: 0.5, Steel: 0.5, Fairy: 0.5 },
    Ghost: { Psychic: 2, Ghost: 2, Dark: 0.5, Normal: 0 },
    Steel: { Ice: 2, Rock: 2, Fairy: 2, Fire: 0.5, Water: 0.5, Electric: 0.5, Steel: 0.5 },
    Fire: { Grass: 2, Ice: 2, Bug: 2, Steel: 2, Fire: 0.5, Water: 0.5, Rock: 0.5, Dragon: 0.5 },
    Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Steel: 0.5, Dark: 0 },
    Dragon: { Dragon: 2, Steel: 0.5, Fairy: 0 },
    Dark: { Psychic: 2, Ghost: 2, Fighting: 0.5, Dark: 0.5, Fairy: 0.5 },
    Fairy: { Fighting: 2, Dragon: 2, Dark: 2, Fire: 0.5, Poison: 0.5, Steel: 0.5 },
    Ice: { Grass: 2, Ground: 2, Flying: 2, Dragon: 2, Fire: 0.5, Water: 0.5, Ice: 0.5, Steel: 0.5 },
  };
  const eff = (type, types) => types.reduce((m, d) => m * ((CHART[type] || {})[d] ?? 1), 1);

  // cat: P physical, S special, X status. sec: a chance of an extra effect.
  const MOVES = {
    // Showdown
    dragondarts: { name: 'Dragon Darts', type: 'Dragon', cat: 'P', power: 50, acc: 100, hits: 2 },
    shadowball: { name: 'Shadow Ball', type: 'Ghost', cat: 'S', power: 80, acc: 100, sec: { chance: 20, foe: { spd: -1 } } },
    fireblast: { name: 'Fire Blast', type: 'Fire', cat: 'S', power: 110, acc: 85 },
    uturn: { name: 'U-turn', type: 'Bug', cat: 'P', power: 70, acc: 100, uturn: true },
    meteormash: { name: 'Meteor Mash', type: 'Steel', cat: 'P', power: 90, acc: 90, sec: { chance: 20, self: { atk: 1 } } },
    psychicfangs: { name: 'Psychic Fangs', type: 'Psychic', cat: 'P', power: 85, acc: 100 },
    earthquake: { name: 'Earthquake', type: 'Ground', cat: 'P', power: 100, acc: 100 },
    bulletpunch: { name: 'Bullet Punch', type: 'Steel', cat: 'P', power: 40, acc: 100, prio: 1 },
    outrage: { name: 'Outrage', type: 'Dragon', cat: 'P', power: 120, acc: 100 },
    dualwingbeat: { name: 'Dual Wingbeat', type: 'Flying', cat: 'P', power: 40, acc: 90, hits: 2 },
    dragondance: { name: 'Dragon Dance', type: 'Dragon', cat: 'X', acc: true, self: { atk: 1, spe: 1 } },
    bonemerang: { name: 'Bonemerang', type: 'Ground', cat: 'P', power: 50, acc: 90, hits: 2 },
    boneclub: { name: 'Bone Club', type: 'Ground', cat: 'P', power: 65, acc: 85, sec: { chance: 10, flinch: true } },
    headbutt: { name: 'Headbutt', type: 'Normal', cat: 'P', power: 70, acc: 100, sec: { chance: 30, flinch: true } },
    growl: { name: 'Growl', type: 'Normal', cat: 'X', acc: 100, foe: { atk: -1 } },
    icebeam: { name: 'Ice Beam', type: 'Ice', cat: 'S', power: 90, acc: 100 },
    transform: { name: 'Transform', type: 'Normal', cat: 'X', acc: true, transform: true },
    closecombat: { name: 'Close Combat', type: 'Fighting', cat: 'P', power: 120, acc: 100, after: { def: -1, spd: -1 } },
    moonblast: { name: 'Moonblast', type: 'Fairy', cat: 'S', power: 95, acc: 100, sec: { chance: 30, foe: { spa: -1 } } },
    sweetkiss: { name: 'Sweet Kiss', type: 'Fairy', cat: 'X', acc: 75, confuse: true },
    // ours
    walkerwhack: { name: 'Walker Whack', type: 'Fighting', cat: 'P', power: 80, acc: 100 },
    slowsteady: { name: 'Slow and Steady', type: 'Normal', cat: 'X', acc: true, self: { def: 1, spd: 1 } },
    hiss: { name: 'Hiss', type: 'Normal', cat: 'X', acc: 100, foe: { atk: -1 } },
    bitingmood: { name: 'Biting Mood', type: 'Dark', cat: 'P', power: 80, acc: 100 },
    zoomies: { name: 'Zoomies', type: 'Normal', cat: 'P', power: 25, acc: 100, hits: [2, 5] },
    bootywiggle: { name: 'Booty Wiggle', type: 'Normal', cat: 'X', acc: true, self: { atk: 2 } },
    eatsnow: { name: 'Eat Snow', type: 'Normal', cat: 'X', acc: true, heal: 0.5, line: '{u} is getting fat.' },
    acidsplash: { name: 'Acid Splash', type: 'Poison', cat: 'S', power: 75, acc: 100 },
    wobble: { name: 'Wobble', type: 'Poison', cat: 'X', acc: 100, foe: { acc: -1 } },
    gloop: { name: 'Gloop', type: 'Poison', cat: 'P', power: 65, acc: 100 },
    jellybounce: { name: 'Jelly Bounce', type: 'Normal', cat: 'P', power: 60, acc: 100 },
    earflap: { name: 'Ear Flap', type: 'Flying', cat: 'S', power: 75, acc: 100 },
    cinnamonroll: { name: 'Cinnamon Roll', type: 'Fairy', cat: 'X', acc: true, heal: 0.5 },
  };

  // base stats: Showdown's for the real ones, ours for the rest
  const DEX = {
    dragapult: { name: 'Dragapult', types: ['Dragon', 'Ghost'], base: [88, 120, 75, 100, 75, 142],
      moves: ['dragondarts', 'shadowball', 'fireblast', 'uturn'] },
    metagross: { name: 'Metagross', types: ['Steel', 'Psychic'], base: [80, 135, 130, 95, 90, 70],
      moves: ['meteormash', 'psychicfangs', 'earthquake', 'bulletpunch'] },
    salamence: { name: 'Salamence', types: ['Dragon', 'Flying'], base: [95, 135, 80, 110, 80, 100],
      moves: ['outrage', 'dualwingbeat', 'earthquake', 'dragondance'] },
    cougar: { name: 'Cougar', types: ['Normal', 'Fighting'], base: [85, 105, 90, 50, 85, 60],
      moves: ['walkerwhack', 'closecombat', 'slowsteady', 'hiss'] },

    habbi: { name: 'Habbi', types: ['Normal', 'Dark'], base: [95, 100, 85, 60, 75, 85],
      moves: ['bitingmood', 'zoomies', 'bootywiggle', 'eatsnow'] },
    ditto: { name: 'Ditto', types: ['Normal'], base: [48, 48, 48, 48, 48, 48],   // Showdown's, with its one move
      moves: ['transform'] },
    cubone: { name: 'Cubone', types: ['Ground'], base: [50, 50, 95, 40, 50, 35],
      moves: ['bonemerang', 'boneclub', 'headbutt', 'icebeam'] },   // Ice Beam by TM: her answer to Salamence
    cinnamoroll: { name: 'Cinnamoroll', types: ['Fairy', 'Flying'], base: [100, 60, 90, 115, 110, 95],
      moves: ['moonblast', 'earflap', 'sweetkiss', 'cinnamonroll'] },
  };

  const COBY = ['dragapult', 'metagross', 'salamence', 'cougar'];
  const MELKA = ['habbi', 'ditto', 'cubone', 'cinnamoroll'];   // the order she sends them out
  // Coby's team is far stronger on paper, so Melka's creatures are higher level.
  // Tuned by simulation: switching well wins about 3 in 4, a Dragon Dance Salamence sweep about half,
  // never switching about 1 in 3.
  const LEVELS = { coby: 50, habbi: 58, ditto: 66, cubone: 66, cinnamoroll: 62 };

  const BAG = [
    { id: 'man', name: 'Gingerbread Man', heal: 0.5 },
    { id: 'fish', name: 'Fish', heal: 0.5, cure: true },
    { id: 'pud', name: 'Christmas Pudding', heal: 0.75 },
  ];

  const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const STAT_NAME = { atk: 'Attack', def: 'Defence', spa: 'Sp. Atk', spd: 'Sp. Def', spe: 'Speed', acc: 'accuracy' };

  function make(id, level) {
    const d = DEX[id];
    const st = {};
    d.base.forEach((b, i) => {
      const core = Math.floor((2 * b + 31) * level / 100);
      st[STATS[i]] = i === 0 ? core + level + 10 : core + 5;
    });
    const maxhp = st.hp;
    return { id, name: d.name, types: d.types, moves: d.moves, level, st, maxhp, hp: maxhp,
      boost: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0 }, dizzy: 0, down: false };
  }

  const stageMul = (n) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
  const accMul = (n) => (n >= 0 ? (3 + n) / 3 : 3 / (3 - n));
  const stat = (c, k) => Math.floor(c.st[k] * stageMul(c.boost[k]));

  class Battle {
    constructor(lead, rng) {
      this.rng = rng || Math.random;
      this.coby = { team: COBY.map((id) => make(id, LEVELS.coby)), at: COBY.indexOf(lead) };
      this.melka = { team: MELKA.map((id) => make(id, LEVELS[id])), at: 0 };
      this.bag = BAG.map((b) => ({ ...b, left: 1 }));
      this.need = null;
      this.turns = 0;
    }
    get me() { return this.coby.team[this.coby.at]; }
    get foe() { return this.melka.team[this.melka.at]; }
    sideOf(c) { return this.coby.team.includes(c) ? 'coby' : 'melka'; }
    alive(side) { return this[side].team.filter((c) => !c.down); }
    r(n) { return Math.floor(this.rng() * n); }

    // the opening lines, once both creatures are out
    start() {
      return [{ t: 'in', side: 'melka', c: this.foe }, { t: 'say', s: 'Melka sent out ' + this.foe.name + '!' },
        { t: 'in', side: 'coby', c: this.me }, { t: 'say', s: 'Go, ' + this.me.name + '!' }];
    }

    // action: {move: i} | {swap: teamIndex} | {item: bagIndex}
    turn(action) {
      const ev = [];
      this.turns++;
      this.uturned = false;
      const foeMove = this.pickFoeMove();
      if (action.swap != null) {
        this.swapIn(action.swap, ev);
        this.act(this.foe, this.me, foeMove, ev);
      } else if (action.item != null) {
        this.useItem(action.item, ev);
        this.act(this.foe, this.me, foeMove, ev);
      } else {
        const mine = MOVES[this.me.moves[action.move]];
        const theirs = MOVES[foeMove];
        const pa = mine.prio || 0, pb = theirs.prio || 0;
        const sa = stat(this.me, 'spe'), sb = stat(this.foe, 'spe');
        const cobyFirst = pa !== pb ? pa > pb : sa !== sb ? sa > sb : this.rng() < 0.5;
        const a = this.me, b = this.foe;
        if (cobyFirst) {
          this.act(a, b, this.me.moves[action.move], ev, true);
          if (!b.down && !a.down) this.act(b, a, foeMove, ev, false, this.flinched);
        } else {
          this.act(b, a, foeMove, ev, true);
          if (!a.down && !b.down) this.act(a, b, this.me.moves[action.move], ev, false, this.flinched);
        }
      }
      this.settle(ev);
      return ev;
    }

    // after a faint or U-turn, Coby picks who comes in; no turn is used
    choose(i, ev = []) {
      this.swapIn(i, ev);
      this.need = null;
      this.imposter(ev);   // a Ditto still waiting to copy someone
      return ev;
    }

    swapIn(i, ev) {
      if (!this.me.down) ev.push({ t: 'out', side: 'coby', c: this.me }, { t: 'say', s: 'Come back, ' + this.me.name + '!' });
      this.me.boost = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0 };
      this.me.dizzy = 0;
      this.coby.at = i;
      ev.push({ t: 'in', side: 'coby', c: this.me }, { t: 'dizzy', side: 'coby', on: false }, { t: 'say', s: 'Go, ' + this.me.name + '!' });
    }

    useItem(i, ev) {
      const it = this.bag[i];
      it.left--;
      const c = this.me;
      ev.push({ t: 'say', s: 'Coby gave ' + c.name + ' a ' + it.name + '!' });
      this.heal(c, it.heal, ev);
      if (it.cure && c.dizzy) {
        c.dizzy = 0;
        ev.push({ t: 'dizzy', side: 'coby', on: false }, { t: 'say', s: c.name + ' isn’t confused any more!' });
      }
    }

    heal(c, frac, ev) {
      const before = c.hp;
      c.hp = Math.min(c.maxhp, c.hp + Math.round(c.maxhp * frac));
      if (c.hp === before) ev.push({ t: 'say', s: c.name + '’s health is already full!' });
      else ev.push({ t: 'heal', side: this.sideOf(c), c, hp: c.hp }, { t: 'say', s: c.name + ' got some health back.' });
    }

    // Melka: a super-effective move if she has one, otherwise a random move that does something
    pickFoeMove() {
      const f = this.foe, m = this.me;
      if (f.moves.includes('transform')) return 'transform';
      const hurts = f.moves.filter((k) => MOVES[k].cat !== 'X' && eff(MOVES[k].type, m.types) > 0);
      const great = hurts.filter((k) => eff(MOVES[k].type, m.types) > 1);
      if (great.length) return great[this.r(great.length)];
      const ok = f.moves.filter((k) => {
        const mv = MOVES[k];
        if (mv.cat !== 'X') return eff(mv.type, m.types) > 0;
        if (mv.heal) return f.hp < f.maxhp * 0.6;
        if (mv.self) return Object.keys(mv.self).every((s) => f.boost[s] < 2);
        if (mv.foe) return Object.keys(mv.foe).every((s) => m.boost[s] > -2);
        if (mv.confuse) return !m.dizzy;
        return true;
      });
      const pool = ok.length ? ok : f.moves;
      return pool[this.r(pool.length)];
    }

    act(u, t, key, ev, first, flinched) {
      const mv = MOVES[key];
      this.flinched = false;
      if (flinched) {
        ev.push({ t: 'say', s: u.name + ' flinched and couldn’t move!' });
        return;
      }
      const us = this.sideOf(u), ts = this.sideOf(t);
      if (u.dizzy) {
        u.dizzy--;
        if (!u.dizzy) {
          ev.push({ t: 'dizzy', side: us, on: false }, { t: 'say', s: u.name + ' snapped out of its confusion!' });
        } else {
          ev.push({ t: 'say', s: u.name + ' is confused!' });
          if (this.rng() < 1 / 3) {
            const d = this.calc(u, u, { power: 40, cat: 'P', type: '' }, 1, false);
            this.hurt(u, d, ev);
            ev.push({ t: 'say', s: 'It hurt itself in its confusion!' });
            return;
          }
        }
      }
      ev.push({ t: 'say', s: u.name + ' used ' + mv.name + '!' });
      if (mv.acc !== true && this.rng() * 100 >= mv.acc * accMul(u.boost.acc)) {
        ev.push({ t: 'pop', kind: 'miss' }, { t: 'say', s: u.name + '’s attack missed!' });
        return;
      }
      if (mv.transform) {
        this.copy(u, t, ev);
        return;
      }
      if (mv.cat === 'X') {
        if (mv.self) this.boost(u, mv.self, ev);
        if (mv.foe) this.boost(t, mv.foe, ev);
        if (mv.heal) {
          if (u.id === 'habbi') ev.push({ t: 'say', s: 'Habbi ate some snow!' });
          this.heal(u, mv.heal, ev);
          if (mv.line) ev.push({ t: 'say', s: mv.line.replace('{u}', u.name) });
        }
        if (mv.confuse) {
          if (t.dizzy) ev.push({ t: 'say', s: t.name + ' is already confused!' });
          else {
            t.dizzy = 2 + this.r(3);
            ev.push({ t: 'dizzy', side: ts, on: true }, { t: 'say', s: t.name + ' became confused!' });
          }
        }
        return;
      }
      const e = eff(mv.type, t.types);
      if (e === 0) {
        ev.push({ t: 'say', s: 'It doesn’t affect ' + t.name + '…' });
        return;
      }
      let hits = 1;
      if (Array.isArray(mv.hits)) {
        const roll = this.rng();   // Showdown's odds for 2-5 hits: 35%, 35%, 15%, 15%
        hits = roll < 0.35 ? 2 : roll < 0.7 ? 3 : roll < 0.85 ? 4 : 5;
      } else if (mv.hits) hits = mv.hits;
      let n = 0, crit = false, dealt = 0;
      const start = t.hp;
      for (; n < hits && !t.down; n++) {
        const c = this.rng() < 1 / 24;
        crit = crit || c;
        const d = this.calc(u, t, mv, e, c);
        dealt += d;
        this.hurt(t, d, ev, start);
      }
      if (crit) ev.push({ t: 'pop', kind: 'crit' }, { t: 'say', s: 'A critical hit!' });
      if (e > 1) ev.push({ t: 'pop', kind: 'super' }, { t: 'say', s: 'It’s super effective!' });
      if (e < 1) ev.push({ t: 'pop', kind: 'weak' }, { t: 'say', s: 'It’s not very effective…' });
      if (hits > 1) ev.push({ t: 'say', s: 'It hit ' + n + (n === 1 ? ' time!' : ' times!') });
      if (mv.after) this.boost(u, mv.after, ev);
      if (mv.sec && !t.down && this.rng() * 100 < mv.sec.chance) {
        if (mv.sec.self) this.boost(u, mv.sec.self, ev);
        if (mv.sec.foe) this.boost(t, mv.sec.foe, ev);
        if (mv.sec.flinch && first) this.flinched = true;
      }
      if (mv.uturn && us === 'coby' && !u.down) this.uturned = true;
      // for Parky: how hard was that?
      ev.push({ t: 'blow', side: ts, frac: dealt / t.maxhp, id: t.id });
    }

    // Ditto becomes a copy of its target: types, stats (not health), moves and stat changes
    copy(u, t, ev) {
      u.types = t.types.slice();
      u.st = { ...t.st, hp: u.st.hp };
      u.moves = t.moves.slice();
      u.boost = { ...t.boost };
      ev.push({ t: 'say', s: u.name + ' transformed into ' + t.name + '!' });
    }

    // Ditto's ability, Imposter (as in Showdown): it transforms the moment it comes out
    imposter(ev) {
      if (this.foe.id === 'ditto' && !this.foe.down && this.foe.moves.includes('transform') && !this.me.down) {
        this.copy(this.foe, this.me, ev);
      }
    }

    calc(u, t, mv, e, crit) {
      const phys = mv.cat === 'P';
      let A = phys ? stat(u, 'atk') : stat(u, 'spa');
      let D = phys ? stat(t, 'def') : stat(t, 'spd');
      if (crit) {   // a critical hit ignores the attacker's drops and the target's raises
        A = Math.max(A, phys ? u.st.atk : u.st.spa);
        D = Math.min(D, phys ? t.st.def : t.st.spd);
      }
      let d = Math.floor(Math.floor(Math.floor(2 * u.level / 5 + 2) * mv.power * A / D) / 50) + 2;
      if (crit) d = Math.floor(d * 1.5);
      d = Math.floor(d * (85 + this.r(16)) / 100);
      if (u.types.includes(mv.type)) d = Math.floor(d * 1.5);
      d = Math.floor(d * e);
      return Math.max(1, d);
    }

    hurt(c, d, ev) {
      c.hp = Math.max(0, c.hp - d);
      ev.push({ t: 'hit', side: this.sideOf(c), c, hp: c.hp });
      if (!c.hp) c.down = true;
    }

    boost(c, changes, ev) {
      for (const [k, n] of Object.entries(changes)) {
        const was = c.boost[k];
        c.boost[k] = Math.max(-6, Math.min(6, was + n));
        const who = c.name + '’s ' + STAT_NAME[k];
        if (c.boost[k] === was) ev.push({ t: 'say', s: who + (n > 0 ? ' won’t go any higher!' : ' won’t go any lower!') });
        else ev.push({ t: 'say', s: who + (n > 1 ? ' rose sharply!' : n > 0 ? ' rose!' : n < -1 ? ' fell harshly!' : ' fell!') });
      }
    }

    // faints, Melka's next creature, and what Coby must do next
    settle(ev) {
      const f = this.foe, m = this.me;
      if (f.down) {
        ev.push({ t: 'faint', side: 'melka', c: f },
          { t: 'say', s: f.id === 'habbi' ? 'Habbi fell asleep!' : f.name + ' fainted!' });
        if (this.melka.at < this.melka.team.length - 1) {
          this.melka.at++;
          ev.push({ t: 'out', side: 'melka', c: f }, { t: 'dizzy', side: 'melka', on: false },
            { t: 'in', side: 'melka', c: this.foe }, { t: 'say', s: 'Melka sent out ' + this.foe.name + '!' });
          this.imposter(ev);   // if Coby's creature fainted too, Ditto copies the next one instead
        } else {
          this.need = 'won';
          return;
        }
      }
      if (m.down) {
        ev.push({ t: 'faint', side: 'coby', c: m }, { t: 'say', s: m.name + ' fainted!' });
        this.need = this.alive('coby').length ? 'switch' : 'lost';
        return;
      }
      if (this.uturned && this.alive('coby').length > 1) this.need = 'uturn';
    }
  }

  G.D21 = { Battle, MOVES, DEX, COBY, MELKA, LEVELS, BAG, eff, make };
})(typeof window !== 'undefined' ? window : globalThis);
