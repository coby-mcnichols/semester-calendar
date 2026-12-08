# Wigilia Remix: plan for door 24

Coby's first Wigilia with Melka's family, played as one rhythm remix: two fast songs back to back (not carols),
and five mini-games take turns on their beat. **6 laps**, one per family member and one per dish. This is a plan to hand to a new chat; nothing is built yet.

**Door:** 24 (Christmas Eve, still empty).
**Decided (2026-12-07):** the six people (Mom, Dad, Mania 3, Tosia 8, Michał a teen, Melka), the six dishes and the
meat jelly trap, a fast song instead of a carol, parents separate at the wafer but one pile for presents.
**Songs (her files, measured 2026-12-07):**
- Song 1: `Downloads/Rhythm Rally - Rhythm Heaven.mp4`, 84 s, a steady **~182 BPM**. Laps 1–3.
- Song 2: `Downloads/Air Rally Rhythm Heaven Fever.mp3`, 100 s, also **~182 BPM**, with a short intro (~6 s). Laps 4–6.
- Neither file speeds up by itself, so the game does all the speeding up. No looping: the door lasts as long as the
  two songs (about 3 minutes). Pull the audio out to `assets/advent/door24/song1.m4a` and `song2.mp3`.
**Gift:** Parky and Habbi jump out. **Melka gets no present** (4 piles).
**Built (2026-12-08), not committed:** `advent/day24-wigilia.js` + `.css`, `tools/make_door24_art.py`,
`assets/advent/door24/` (sprites, `song1.m4a`, `song2.mp3`). Beat grid measured: both songs 182 BPM; game beat = every
other beat (91/min); song 1 beat 0 at 0.048 s, laps from beat 4; song 2 beat 0 at 0.654 s, laps from beat 12.
A lap is 38 beats (spin 8, wafer 10, dinner 8, presents 8, unwrap 4). `?peek&auto` plays itself (test only).
**Still waiting on (from her):** her test-play; approval of the wafer words (section 5) and the other text
(title cards, "Objection!", "Halfway!", "Faster now!", "Coby you made a mess!!", "Wesołych Świąt!", ratings).

---

## 1. Rules for whoever builds this (from earlier doors)

- **Melka supplies all the art.** Never draw characters or scenes. List the images needed and keep it short.
  Coby is human: brown hair, brown eyes, stubble.
- **Inspired by Rhythm Heaven, not a copy.** Our own screens, cards, sounds and words. No names, characters
  or look from it. (The music is her pick, a track from it; that's her call for this private gift.)
- **Movement is stop-motion.** Sprites jump between poses. Nothing slides, bobs or fades.
- **Polish theming is hers to choose.** Use only the dishes, words and customs she gives. Don't add more.
- **She approves every line of text**, and especially the blessings.
- **She test-plays before anything is committed.** Commit only this door's files and its `index.html` lines.
- **Door setup:** `Advent.day(24, { title, wide: true, mount(root, A) { …; return cleanup } })`, with files
  `advent/day24-wigilia.js` and `.css`. A `tools/make_door24_art.py` cuts her sheets into `assets/advent/door24/`.
  Model: `advent/day10-snake.js` and `tools/make_door10_art.py`.
- **Testing links:** `?peek&d24=N` starts at lap N (1–6; 4 starts song 2), `?peek&d24=G` starts at mini-game G of lap 1
  (`spin`, `bless`, `eat`, `sort`, `wrap`), and `?peek&d24=end` / `d24=lose` show the endings.

---

## 2. The shape

- **Two songs, back to back.** Song 1 carries laps 1–3, song 2 carries laps 4–6. Every mini-game lasts a fixed
  number of bars. Between games a card flips in on the downbeat (one bar), and the music never stops.
- **The breather between songs:** at the end of lap 3, song 1 slows down over a bar or two (playback rate dropping
  to about 0.8), then song 2 starts during its intro. Laps 4–6 speed up again from there.
- **Fitting the laps:** each song is split into 3 equal laps, cut on bar lines (about 21 bars a lap). That's about
  3 bars per mini-game plus its 1-bar card. The exact bar counts are worked out in the build.
- **One lap = five mini-games, always in this order:**
  1. Spin Mania → 2. Wafer blessing → 3. Dinner → 4. Sort presents → 5. Unwrap
- **6 laps.** Lap N's blessing is with family member N, and lap N's dinner is dish N.
- **Speed:** each lap plays a little faster (the playback rate goes up a step). The songs are already fast, so the
  steps are small: laps 1–3 at 1.00 → 1.05 → 1.10, the slow-down, then laps 4–6 at 1.00 → 1.08 → 1.15.
  Tuned in test-play.
- **Hearts:** 3 hearts, shown in the corner all the time. **Only a wrong or timed-out blessing costs a heart.**
  Losing all 3 = the "try again" ending. Misses in the other games only lower the score.
- **Unwrap runs through the whole door:** the same gift is unwrapped a bit more each lap and opens in lap 6.
- **Score at the end:** beats hit out of beats played → a rating (words to be approved by her,
  e.g. "Try again" / "OK" / "Superb").

### Timing (all games)
- Hit window about ±90 ms = good, ±160 ms = OK, otherwise a miss. Judge against `audio.currentTime`, not frame time.
- A short count-in (4 beats) before lap 1.
- Every input game has a visible cue **one beat early** so it can be read as well as heard.

---

## 3. The five mini-games (each its own scene)

### 3.1 Spin Mania (red light, green light) — living room
- Mania stands with her arms up, asking to be picked **up**. Click on the beat: Coby lifts her overhead
  (`coby-hold`) and each click turns her one frame round (`mania-fly-left` → 2…6 → `mania-fly-right`).
- Melka peeks round the door frame: `melka-peek1` (a beat of warning) → `peek2` → `peek3` (looking, 2 beats).
  While she looks, Mania must be **down** and Coby **whistles** (`coby-whistle`, `coby-whistle2`).
  Clicking while she looks = caught: `coby-caught`, `melka-angry`, Mania cries. A miss, not a heart.
- Good spins: `coby-hold-yay`/`yay2`, `mania-yay`. Melka turns up more often in later laps.

### 3.2 Wafer blessing — kitchen, on a timer
- Standing scene: the family member on the left (facing right), Coby on the right (`w-coby-*`, facing left).
  Poses for everyone: idle, talk, eat, yay, sad.
- They break the wafer (`wafer` → `wafer-snap`, with a snap sound), then **6 word tiles appear: 3 good wishes and
  3 bad ones. Click the 3 good ones** before the timer runs out.
- All 3 right: both `yay` and a chime (no card: she cut "Hold it!"). A bad one, or time out: both `sad`, "Objection!" card, lose a heart.
- Dad's eating pose had a fork; it is covered with a piece of wafer.

### 3.3 Dinner — the table
- Coby (`eat-*`, a close-up) sits in front of the middle candle so he hides it. Each dish appears in a poof
  (`poof`, `poof2`) in front of him: full → half → empty (`-1/-2/-3`) as he bites on the beat.
- Family behind: `bg-table-neutral` while eating, `bg-table-happy` when a dish is cleared,
  `bg-table-away` when he messes up (ate the jelly or missed).
- **Meat jelly trap:** sometimes the poof brings the jelly. Don't bite; biting = `eat-yuck`, a miss.
- `eat-full` / `eat-happy` at the end of a dish.

### 3.4 Sort presents — top-down floor
- Seen from above. The labels are painted on the floor: **↑ Tosia, ← Parents, → Michał, ↓ Mania** (Tosia is Antonina; the floor was redrawn).
- A gift (`gift-1`…`9`, name tag added in code) appears in the middle on the beat; Coby's hand (`hand`,
  `hand-throw`) pushes it in the arrow's direction. Right pile = hit; wrong or late = miss.

### 3.5 Unwrap — plain floor
- `bg-floor-plain` (the floor with the labels cut out). The gift goes `wrap-1` → `wrap-6` over the 6 laps, one
  click per beat. Lap 6 ends with Parky and Habbi jumping out (`cats-1` → `cats-3`).

---

## 4. The endings

- **Win (lap 6 done, at least 1 heart left):** the gift opens and Parky and Habbi jump out, the whole family
  smiles, then the score and rating. "Back to the calendar."
- **Lose (out of hearts):** the music stops, the table frowns, one line from Melka, then "Try again".
  A retry starts again from lap 1.

---

## 5. Content (drafts for her to approve)

Lap order goes from the youngest first to Melka last. Coby gives a real wafer wish: "I wish you ___ and ___",
built from 2 tiles out of one shared pool. The wrong tiles are wishes that fit someone else at the table
(wishing Dad "growing big and strong").
**Approved by her 2026-12-07** (the wishes and the dishes).

Wafer tiles: 6 per person, 3 good and 3 bad; click the good ones. **Drafts, she approves.**

| Lap | Person | Good (click) | Bad (don't) | Dish |
|---|---|---|---|---|
| 1 | Mania | health · growing big and strong · sweet dreams | tummy aches · scary dreams · no presents | Barszcz |
| 2 | Tosia | health · winning every match · lots of friends | losing every match · itchy dresses · bad grades | Pierogi |
| 3 | Michał | good grades · passing your exams · good friends | failed exams · early mornings · slow wifi | Ryba po grecku |
| 4 | Mom | health · lots of joy · a peaceful year | burnt dinners · a messy house · a bad cold | Bigos |
| 5 | Dad | health · God's blessing · peace | a bad back · flat tyres · missing Mass | Meat rolled around a pickle |
| 6 | Melka | love · next Christmas together · happiness | missing each other · bad phone signal · a grumpy year | Makowiec |

- Meat jelly: the trap in the dinner game (section 3.3), not one of the six dishes.
- Still needed: the mini-game card
  titles, the "Objection!" wording, the rating words and the ending lines.

---

## 6. Art (received 2026-12-07)

Her sheets are in `assets/advent/door24/src/`; `tools/make_door24_art.py` cuts them into `assets/advent/door24/`.
Fixes made in the tool: Mania's first spin frame is the last one flipped; Michał's fork-free poses get the legs of
the old sheet; Dad's fork is covered by wafer; the dishes are cut where the plates touch; the wafer, the snap and
the plain floor are made by the tool. Gift name tags and all words are added in code.

---

## 7. Build order

1. Beat clock and audio (the song plays, beats counted from `audio.currentTime`), lap and mini-game switching,
   hearts. Test with plain boxes for timing only, not shown to her as art.
2. The five mini-games, one at a time, each testable with `?peek&d24=G`.
3. Her art cut in by `tools/make_door24_art.py`.
4. Endings and the score.
5. Her test-play, tune speed and hit windows, then commit.
