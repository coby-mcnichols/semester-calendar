# Snowball Showdown: plan for a battle door

A turn-based creature battle for the advent calendar: **Coby vs Melka**, a snowball fight in the snowy village.
First you walk up to Coby, then the battle starts. This is a plan to hand to a new chat; nothing is built yet.

**Door:** not picked yet (15, 17 and 21–25 are free).
**Still waiting on:** Coby's favourite Pokémon, from his siblings. The teams are kept as data, so swapping or adding
one is a small change plus that creature's sprites.

---

## 1. Rules for whoever builds this (from earlier doors)

- **Melka supplies all the art.** Never draw characters or scenes. List the images needed and keep the list short.
  She'll redraw the Pokémon and the others herself and keep their real names: it's a private gift for Coby,
  and these are his favourite franchises.
- **The game is ours.** Our own battle screen, text box, menus, music and sounds. Don't copy Pokémon's or
  Showdown's interface, sprites, music or sound effects. Use Showdown only for **data** (types, stats, moves).
- **Movement is stop-motion.** Sprites jump between a couple of poses or disappear and reappear. No bobbing,
  hops, wiggles, fades or confetti.
- **She test-plays before anything is committed.** Commit only this door's files and its `index.html` lines.
  Other doors may have uncommitted work in progress.
- **She approves every line of text** before it's final.
- **Door setup:** `Advent.day(n, { title, wide: true, mount(root, A) { …; return cleanup } })`, with files
  `advent/dayNN-battle.js` and `.css`. A `tools/make_doorNN_art.py` cuts her sheets into
  `assets/advent/doorNN/`. Look at `advent/day10-snake.js` and `tools/make_door10_art.py` as the model.
- **Testing links:** `?peek&dNN=battle` skips the walk, and `?peek&dNN=end` jumps to the ending.

---

## 2. The flow

### Part 1: the walk (about 30 seconds)
1. **The snowy village.** Coby stands on the left. Parky sits off to the side in a loaf.
   Maybe reuse door 2's village (`assets/advent/village.webp`).
2. **Melka walks in from the right.** Stop-motion: two walking frames that swap while she jumps a step closer,
   about 6–8 steps.
3. She stops. A **"!"** pops above her head (it just appears; no animation).
4. Text box, one line per click:
   - Melka: "Coby! There you are."
   - Melka: "I've been training all December…"
   - Parky: "hr murr?"
   - **"Melka wants to have a snowball battle!"**
5. **The cut to the battle:** a hard stop-motion wipe (for example, the screen fills with snow in 3–4 jumps), no fade.

### Part 2: picking a team (about 15 seconds)
- Coby sees his four creatures as cards and **picks who goes first.**
- Melka always opens with **Habbi**, so a smart Coby picks Cougar.

### Part 3: the battle (3–5 minutes)
- **Coby's creature** is bottom-left, seen from behind. **Melka's creature** is top-right, facing us.
  Each has a name tag and a health bar.
- **Parky** sits in a corner and comments now and then (section 5).
- **Menu:** Fight · Team · Bag · Run
  - **Fight:** the four moves, each showing its type.
  - **Team:** switch creatures. It uses up the turn, and Melka gets a free hit.
  - **Bag:** treats from door 10 heal (gingerbread, fish and so on). Two or three uses in the whole battle.
  - **Run:** "There's no running from Melka!"
- **Turn order:** whoever is faster moves first (use the Showdown speed stats).
- **Melka's moves:** she uses a super-effective move when she has one, otherwise a random move.
  She sends out her next creature in a fixed order when one faints.
- **When it's hit**, a creature blinks (disappears and reappears 2–3 times). When it faints, it switches to its
  fainted picture.
- **Text after each move:** "Dragapult used Dragon Darts!" → "It's super effective!" / "It's not very effective…" /
  "It doesn't affect Cinnamoroll…"

### Part 4: the ending
- **Coby wins:** Melka's last creature faints.
  - Melka: "Okay okay, you win!"
  - Parky: "Miw."
  - Then the hug pictures (Melka hugging Habbi, Coby hugging Parky) and the cuddle scene from door 10.
  - Final line: *(she writes this one)*
- **Coby loses:** "Coby fell face-first into the snow!" → a **Rematch** button that goes back to team picking,
  without the walk.

---

## 3. The teams

Real types and stats come from Showdown (`play.pokemonshowdown.com/data/pokedex.json`). Habbi, Gup, Cinnamoroll
and Cougar get made-up types chosen so the matchups are fun.

### Coby (seen from behind)
| Creature | Type | Speed | Moves (from Showdown's random-battle sets, plus our own) | Role |
|---|---|---|---|---|
| **Dragapult** | Dragon / Ghost | 142 | Dragon Darts, Shadow Ball, Fire Blast, U-turn | Fastest; ghost-proof against Normal moves |
| **Metagross** | Steel / Psychic | 70 | Meteor Mash, Psychic Fangs, Earthquake, Bullet Punch | Tank; beats Cinnamoroll and Gup |
| **Salamence** | Dragon / Flying | 100 | Outrage, Dual Wingbeat, Earthquake, Dragon Dance | Hard hitter; floats over Cubone's Ground moves |
| **Cougar** (Siamese cat with her metal walking frame) | Normal / Fighting *(ours)* | 60 | **Walker Whack** (Fighting), **Close Combat** (Fighting), **Slow and Steady** (raises defence), **Hiss** (Normal) | Fighting hits Habbi 4×: "extremely powerful against him" |

### Melka (facing us), in the order she sends them out
| Creature | Type *(ours unless real)* | Moves | Gimmick |
|---|---|---|---|
| **Habbi** | Normal / Dark | **Biting Mood** (Dark), **Zoomies** (Normal, hits 2–5 times), **Booty Wiggle** (raises attack), **Eat Snow** (heals; "Habbi is getting fat.") | Biting Mood is super effective on Dragapult and Metagross |
| **Gup** (Risk of Rain 2) | Poison | **Acid Splash**, **Wobble** (lowers accuracy), **Gloop**, **Jelly Bounce** | **Splits when it faints:** Gup → **Geep** → **Gip**, each smaller with less health. "Gup split in two!" |
| **Cubone** | Ground (real) | **Bonemerang** (hits twice), **Bone Club**, **Headbutt**, **Growl** (real Cubone moves) | Super effective on Metagross; does nothing to Salamence |
| **Cinnamoroll** | Fairy / Flying | **Moonblast** (Fairy), **Ear Flap** (Flying), **Sweet Kiss** (confuses), **Cinnamon Roll** (heals) | The final boss. Immune to Dragon moves, beats Dragapult, Salamence and Cougar; weak to Metagross |

### Who beats whom (why switching matters)
- **Cougar → Habbi** (4×) · **Habbi → Dragapult, Metagross** (Dark)
- **Metagross → Gup, Cinnamoroll** · **Cubone → Metagross** (Ground)
- **Cinnamoroll → Dragapult, Salamence, Cougar** · **Salamence and Dragapult → hit hard but can't touch Cinnamoroll with Dragon moves**

### Balancing
- Use the real damage formula, simplified (level, attack/defence, power, same-type bonus, type multiplier,
  a random 85–100%). No abilities, held items, crits or Tera.
- Coby's team is far stronger on paper, so give **Melka's creatures higher levels** until the fight is close.
  Check numbers with Showdown's damage calculator (`calc.pokemonshowdown.com`).
- **Target:** someone who switches smartly wins with 1–2 creatures left. Someone who only clicks Fight on the
  first move should lose sometimes.

---

## 4. Where to get the data
- Types and stats: `https://play.pokemonshowdown.com/data/pokedex.json`
- Moves (power, type, accuracy): `https://play.pokemonshowdown.com/data/moves.json`
- Type chart: `https://play.pokemonshowdown.com/data/typechart.js`
- Typical move sets: `smogon/pokemon-showdown` on GitHub, `data/random-battles/gen9/sets.json`
- Copy only the numbers you need into the door's own file. Don't load anything from Showdown at runtime.

---

## 5. Parky on the side
- Parky sits in the corner the whole battle. After about 1 in 3 turns, Parky says something in a small bubble:
  "hr murr?", "Miw", "mrrp"…
- Special moments:
  - When one of Coby's creatures faints: "Miw…"
  - When Habbi gets hit hard: "hr murr?"
  - At the ending: "Miw."
- *(Melka to add more Parky noises.)*

---

## 6. Sprites needed (Melka draws these)

**Coby's team, from behind, plus a fainted pose (8)**
1. Dragapult, from behind · 2. Dragapult fainted
3. Metagross, from behind · 4. Metagross fainted
5. Salamence, from behind · 6. Salamence fainted
7. Cougar with her walking frame, from behind · 8. Cougar fainted

**Melka's team, facing front, plus a fainted pose (7)**
9. Cubone · 10. Cubone fainted
11. Gup · 12. Geep (medium) · 13. Gip (tiny) · 14. a sad Gup puddle (fainted)
15. Cinnamoroll · 16. Cinnamoroll fainted

**The walk (4–5)**
17. Melka walking, side view, two frames · 18. Melka standing
19. Coby standing
20. *(maybe)* the village background, if door 2's doesn't fit

**Battle (1)**
21. A snowy battle background (just a snowy field)

**Already have, no need to draw**
- Habbi facing front, and Habbi asleep (door 10)
- Parky loaf (door 10)
- Treats for the Bag, hug pictures, and the cuddle scene (door 10)
- Snowball (door 20)

**Optional:** cards for the team picker could just reuse the from-behind pictures, so nothing extra is needed.

White or see-through backgrounds are both fine, and one or two sheets is fine.

---

## 7. Open questions
1. Coby's favourite Pokémon (from his siblings): swap it in, or make it a fifth creature?
2. Which door?
3. The final line of the ending.
4. More Parky noises.
5. Should Coby be able to use the Bag, or only Melka?
