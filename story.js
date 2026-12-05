/* ============================================================
   STORY SCRIPT — Parky & Habbi's birthday story
   Follows Storyline.txt. Edit lines here; game.js plays them.

   Each entry is one "beat". The player presses SPACE to move to
   the next beat. Beats marked enter / exit / pounce are Habbi's
   run-ons: they play on a timer and continue by themselves.

     p / h     pose for Parky / Habbi (file assets/<cat>-<pose>.png)
     say       [speaker, line]      narr   stage direction (italic)
     hop       'parky' | 'habbi' | 'both'  (little jump for shouting)
     choice    [[button text, label], …]   goto 'LABEL' jumps to a label
     decor     snaps the room to fully decorated (used right after the card)
     wait      ms to hold the screen with no text      glitch  ms of glitching, then black
     space     switch to the space scene               only    'parky' | 'habbi' (fade the other out)
     party     fade back to the decorated room with both cats
     hurt      'parky' | 'habbi'  video-game damage flash (red flicker + knockback)
   Cats' mouths flap automatically while their line types (neutral/open, angry/angry-open).
   ============================================================ */

/* Mommy's card. Text between the backticks appears exactly as typed,
   line breaks included. */
const CARD = {
  greeting: `To my dearest and brightest Coby,`,
  body: `I love you more than I can express.

I hope this coming year brings you many blessings.
I hope you don't worry for your health.
I hope you get even closer to The Lord.
I hope you're full of joy and everything you set your mind to will be more fruitful than you predict.

I wish all the best for you, my King.`,
  wish: `HAPPY BIRTHDAY`,
  sign: `Yours forever and ever,
Your future wife,
Melka soon-to-be McNichols`,
};

const P = 'Parky', H = 'Habbi', BOTH = 'Parky & Habbi';

const STORY = [
  /* ---------------- ACT 1 — WHERE HAVE YOU BEEN? ---------------- */
  { p: 'sleep', narr: 'Parky is curled into a ball, sleeping peacefully.' },
  { p: 'peek', narr: 'He slowly opens one eye… and notices Daddy.' },
  { say: [P, '...'] },
  { p: 'neutral', narr: 'He sits up.' },
  { p: 'open', say: [P, "Oh. You're here."] },

  { p: 'neutral', narr: 'Parky looks at Daddy.' },
  { p: 'angry', narr: 'His expression suddenly changes.' },
  { p: 'angry-open', hop: 'parky', say: [P, 'WHERE WERE YOU!?'] },
  { p: 'angry-open', say: [P, 'The lunatic has been running all over the place! I wanted to sleep! He kept tackling me! And running into things! And making noise!'] },
  { p: 'angry', say: [P, 'Honestly, Father. I cannot live like this.'] },

  { p: 'neutral', narr: 'Parky glances at the spot where the food bowls should be.' },
  { p: 'open', say: [P, 'And nobody has fed us today.'] },
  { p: 'angry-open', hop: 'parky', say: [P, 'NOBODY.'] },

  { p: 'neutral', choice: [['Fill the blue bowl', 'BLUE'], ['Fill the green bowl', 'GREEN']] },

  { label: 'BLUE', p: 'tongue', show: ['bowl-blue'], narr: 'Daddy fills the blue bowl.' },
  { p: 'open', say: [P, 'Finally. Someone competent.'] },
  { p: 'tongue', narr: 'Parky takes one bite… and stops.' },
  { p: 'neutral', say: [P, "Hm. That's not what I'm hungry for."], goto: 'FED' },

  { label: 'GREEN', p: 'neutral', show: ['bowl-green'], narr: 'Daddy fills the green bowl.' },
  { p: 'angry', narr: 'Parky stares at it.' },
  { p: 'angry-open', hop: 'parky', say: [P, "That's HIS bowl."] },
  { narr: 'From somewhere far away…' },
  { say: [H, 'FOOD?!'] },
  { p: 'angry', say: [P, 'Unbelievable.'], goto: 'FED' },

  { label: 'FED', enter: true, hide: ['bowl-blue', 'bowl-green'] },
  { h: 'open', hop: 'habbi', say: [H, 'MOVEMENT?! WHERE?!'] },
  { h: 'shock', narr: 'He notices Daddy.' },
  { h: 'excited', hop: 'habbi', say: [H, "OH! IT'S DADDY!"] },
  { h: 'open', say: [H, "WHAT'S OVER THERE?!"] },

  { h: 'reach', choice: [['Look where Habbi is pointing', 'LOOK'], ["Don't look", 'NOLOOK']] },

  { label: 'LOOK', narr: 'Daddy turns to look.' },
  { narr: 'There is nothing there. Just the wall.' },
  { exit: true },
  { narr: 'When Daddy turns back, Habbi is gone.' },
  { p: 'tilt', say: [P, 'He does that.'] },
  { p: 'open', say: [P, 'There is never anything there, Father. Never.'], goto: 'LOOKED' },

  { label: 'NOLOOK', h: 'tilt', narr: 'Daddy does not look.' },
  { h: 'shock', hop: 'habbi', say: [H, '…NOBODY EVER LOOKS!'] },
  { h: 'open', say: [H, "FINE! I'LL GO LOOK MYSELF!"] },
  { exit: true },
  { p: 'open', say: [P, 'Good. Never encourage him.'], goto: 'LOOKED' },

  { label: 'LOOKED', p: 'angry', narr: 'Parky remains thoroughly unimpressed.' },

  { p: 'neutral', say: [P, 'Anyway.'] },
  { narr: '…' },
  { p: 'open', say: [P, 'I want to cuddle.'] },
  { p: 'tongue', say: [P, 'Give it to me now, Daddy. I want cuddle now.'] },

  /* ---------------- ACT 2 — THE PLAN ---------------- */
  { enter: true },
  { h: 'open', hop: 'habbi', say: [H, 'HEYYYYY!'] },
  { h: 'excited', say: [H, 'Soooo... wanna play?!'] },
  { h: 'neutral', p: 'neutral', narr: '…' },
  { h: 'tilt', say: [H, 'Wait... cuddle?'] },
  { h: 'shock', say: [H, 'Oh no... better run!'] },
  { exit: true },

  { p: 'tilt', say: [P, 'He drives me crazy, Dad.'] },
  { p: 'open', say: [P, "He's so dumb. He doesn't even know what day it is today."] },
  { p: 'neutral', say: [P, "Honestly, I don't know how I put up with him."] },

  { p: 'knife', narr: 'Parky produces a large kitchen knife.' },
  { p: 'knife', say: [P, "I'm hungry, Father."] },
  { p: 'knife', hop: 'parky', narr: 'He holds up the knife.' },
  { p: 'knife', say: [P, 'Do you know what day it is today?'] },
  { narr: '…' },

  { pounce: true },
  { hop: 'habbi', say: [H, 'BROTHER!!!!'] },
  { p: 'angry', narr: 'Parky drops the knife.' },
  { p: 'angry-open', hop: 'parky', say: [P, 'YOU FORGOT THE PLAN!?'] },
  { h: 'shock', narr: 'Habbi freezes.' },
  { h: 'open', say: [H, 'AH! YES! PLAN!'] },
  { h: 'excited', hop: 'habbi', say: [H, 'YES YES YES! THE PLAN!'] },
  { exit: true },

  { p: 'neutral', narr: 'Parky looks back at Daddy.' },
  { p: 'open', say: [P, 'I live with an idiot.'] },
  { p: 'neutral', narr: '…' },
  { p: 'open', say: [P, 'Anyway, Father. Where were we?'] },

  /* ---------------- ACT 3 — THE SURPRISE ---------------- */
  { enter: true, carry: true, p: 'neutral' },
  { h: 'excited', hop: 'habbi', say: [H, 'I GOT IT! I GOT IT! I GOT IT!'] },
  { h: 'neutral', carry: false, show: ['cake'], narr: 'He places the cake in the centre.' },
  { p: 'open', say: [P, 'Finally.'] },

  { p: 'neutral', h: 'neutral', narr: 'Both cats look towards Daddy.' },
  { p: 'open', h: 'excited', hop: 'both', say: [BOTH, 'HAPPY BIRTHDAY, DADDY!!!'] },
  { p: 'knife', h: 'neutral', narr: 'Parky lifts the knife…' },
  { p: 'knife', hop: 'parky', cake: 'cut', show: ['slice'], narr: '…and cuts the cake. A slice appears.' },
  { p: 'neutral', takeSlice: true, narr: 'Daddy takes a slice.' },
  { h: 'reach', narr: 'Habbi immediately reaches towards it.' },
  { h: 'reach', hop: 'habbi', say: [H, 'OOOH! CAKE!'] },
  { p: 'open', h: 'neutral', say: [P, 'Of course you want the cake.'] },

  { h: 'reach', choice: [['Give Habbi some cake', 'A'], ['Do not give Habbi cake', 'B']] },

  { label: 'A', h: 'excited', giveSlice: true, narr: 'Habbi receives his slice.' },
  { h: 'excited', hop: 'habbi', say: [H, 'FOR ME?!'] },
  { h: 'open', say: [H, 'I LOVE YOU, DADDY!'] },
  { h: 'excited', hop: 'habbi', narr: 'Habbi is absolutely delighted.' },
  { h: 'shock', hurt: 'habbi', narr: 'Habbi takes a big bite...' },
  { h: 'neutral', say: [H, "I'll throw this up later."] },
  { p: 'open', say: [P, 'He would eat the entire cake if you let him.'], goto: 'MOMMY' },

  { label: 'B', h: 'shock', narr: "Habbi realises he isn't getting any cake." },
  { h: 'shock', hop: 'habbi', say: [H, 'WHAT?! NO CAKE?! BUT I WANT CAKE!'] },
  { h: 'shock', narr: 'He is absolutely devastated.' },
  { p: 'neutral', say: [P, 'Heh...'] },
  { p: 'open', say: [P, "I'd never eat human food."], goto: 'MOMMY' },

  { label: 'MOMMY', p: 'neutral', h: 'neutral', narr: 'Parky suddenly remembers something.' },
  { p: 'open', hop: 'parky', say: [P, 'Oh! Wait!'] },
  { p: 'open', h: 'excited', say: [P, 'Mommy was here earlier. She left you something!'] },
  { p: 'neutral', show: ['card'], narr: 'A birthday card appears in front of the cats.' },
  { p: 'open', say: [P, "It's for you, Daddy."] },
  { p: 'neutral', card: true, narr: 'Click the card to open it.' },

  /* ---------------- ACT 4 — A LITTLE CELEBRATION ----------------
     `decor` puts up the banner, presents and bowls at once, so when
     Daddy puts the card down the room is already decorated. */
  { decor: true, p: 'neutral', h: 'excited', narr: 'Daddy puts the card down. While he was reading, the room got decorated.' },
  { h: 'excited', hop: 'habbi', say: [H, 'SURPRISE!!! WE DECORATED!'] },
  { p: 'open', h: 'neutral', say: [P, 'I decorated. The child played with strings.'] },
  { h: 'excited', hop: 'habbi', say: [H, 'I LIKE STRINGS!'] },
  { p: 'tilt', say: [P, 'Hair ties are the superior choice, but we can play with the fishing rod later. Anyways...'] },
  { p: 'tilt', h: 'neutral', say: [P, 'Well?'] },
  { p: 'open', say: [P, 'You should enjoy your birthday.'] },

  { p: 'neutral', h: 'neutral', narr: 'Both look towards Daddy.' },
  { p: 'open', h: 'excited', hop: 'both', say: [BOTH, 'WE LOVE YOU!'] },
  { p: 'neutral', h: 'neutral', narr: '…' },
  { p: 'open', say: [P, 'Happy birthday, Daddy.'] },
  { p: 'tongue', say: [P, 'Also, you still owe me a cuddle.'] },
  { h: 'shock', hop: 'habbi', say: [H, 'CUDDLE?! NOT IT! NOT IT!'] },
  { p: 'tongue', say: [P, 'Good. More for me.'] },
  { p: 'neutral', h: 'excited', hop: 'habbi', say: [H, 'HAPPY BIRTHDAY!!!'] },
  { p: 'angry', narr: 'Parky gives Habbi an unimpressed expression.' },
  { p: 'angry-open', say: [P, 'Quiet.'] },
  { p: 'angry', h: 'neutral', say: [H, '...'] },
  { p: 'neutral', narr: '…' },
  { h: 'open', say: [H, 'CAKE?'] },

  /* ---------------- EPILOGUE — SOMETHING IS WRONG ----------------
     10 seconds on the final party screen, then the glitch. */
  { p: 'neutral', h: 'excited', wait: 10000 },
  { p: 'open', say: [P, "Wait... I've been here before."] },
  { h: 'neutral', say: [H, "Daddy... I don't feel so good."] },
  { glitch: 2000 },

  /* On black. Whichever is picked plays first; then the other one is offered.
     'once' hides an option once it has been played; with none left it goes to `otherwise`. */
  { choice: [['December 5th', 'DEC5'], ['2000', 'Y2K']] },

  /* ---- December 5th: Habbi in space ---- */
  { label: 'DEC5', space: true, only: 'habbi', h: 'open', hop: 'habbi', say: [H, "Daddy, did you know a lot happened on your birthday? And since you're old, I think you're responsible!"] },
  { h: 'open', say: [H, '1349 — 500 Jews of the Free Imperial City of Nuremberg are massacred during Black Death riots, part of a wave of pogroms across Western Europe.'] },
  { h: 'open', say: [H, '1492 — Christopher Columbus is the first European to sight Hispaniola (modern Dominican Republic and Haiti).'] },
  { h: 'open', say: [H, '1590 — Italian bishop Niccolò Sfondrati is chosen as Pope Gregory XIV.'] },
  { h: 'open', say: [H, '1717 — English pirate Blackbeard ransacks the merchant sloop "Margaret" and keeps her captain, Henry Bostock.'] },
  { h: 'open', say: [H, '1792 — George Washington is re-elected US President.'] },

  /* Ohio State sits in the middle of Habbi's list. */
  { h: 'open', hop: 'habbi', say: [H, '2020 — Ohio State crushes Michigan State 52–12!'] },
  { h: 'excited', choice: [['Go O-HI-O', 'OHIO'], ['Go Bucks', 'BUCKS']] },
  { label: 'OHIO', h: 'open', hop: 'habbi', say: [H, 'GO O-HI-O!!!'], goto: 'DEC5_MORE' },
  { label: 'BUCKS', h: 'open', hop: 'habbi', say: [H, 'GO BUCKS!!!'], goto: 'DEC5_MORE' },

  { label: 'DEC5_MORE', h: 'open', say: [H, '1804 — Thomas Jefferson is re-elected US President, and George Clinton is elected Vice-President.'] },
  { h: 'open', say: [H, '1848 — US President James K. Polk triggers the Gold Rush of 1849 by confirming a gold discovery in California.'] },
  { h: 'open', say: [H, '1933 — Prohibition ends in the US at 5:32 PM EST when the 21st Amendment is ratified, repealing the 18th Amendment.'] },
  { h: 'open', say: [H, '1946 — US President Harry Truman creates the Committee on Civil Rights by Executive Order 9808.'] },
  { h: 'open', say: [H, "Wow, Daddy, you've spent many busy birthdays!"], goto: 'SPACE_NEXT' },

  /* ---- 2000: Parky in space ---- */
  { label: 'Y2K', space: true, only: 'parky', p: 'open', say: [P, 'Your year was so eventful, Daddy.'] },
  { p: 'open', say: [P, 'The PlayStation 2 launched.'] },
  { p: 'open', say: [P, 'American Psycho came out.'] },
  { p: 'open', say: [P, 'Eminem\'s "The Real Slim Shady" came out.'] },
  { p: 'open', say: [P, 'The Olympics were held in Sydney.'] },
  { p: 'open', say: [P, 'McLaren won seven races.'] },
  { p: 'open', say: [P, 'Ohio State beat Penn State 45–6.'] },
  { p: 'open', hop: 'parky', say: [P, 'Go Bucks!'] },
  { p: 'open', say: [P, 'Scientists revealed the first draft of the human genome.'] },
  { p: 'open', hop: 'parky', say: [P, 'Your birthday means so much to so many people, Daddy!!'], goto: 'SPACE_NEXT' },

  /* ---- after each one: offer the other, then "birthday?" ---- */
  { label: 'SPACE_NEXT', choice: [['December 5th', 'DEC5', 'once'], ['2000', 'Y2K', 'once']], otherwise: 'BDAY' },
  { label: 'BDAY', choice: [['birthday?', 'PARTY']] },

  /* ---- back at the party ---- */
  { label: 'PARTY', party: true, p: 'open', h: 'open', say: [BOTH, 'So many cool people were born today... Józef Piłsudski, Walt Disney....'] },
  { p: 'open', h: 'open', hop: 'both', say: [BOTH, 'And most importantly... YOU!!!! We love you, Daddy!!'] },
  { end: true, p: 'neutral', h: 'excited' },
];
