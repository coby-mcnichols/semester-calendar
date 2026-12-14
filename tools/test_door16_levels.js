// Plays door 16's rooms with no screen, to check each one can be won with all three hair ties.
// In node:  node tools/test_door16_levels.js [room] [scan|trace]
// In the browser (no node here): open the calendar, load this file with a <script> tag, then
//   D16Test()  or  D16Test(4, 'scan')  returns the lines.
//   scan = try the plan's last move at every moment; trace = where the churu went
// A plan is a list of [seconds, what, ...]: 'cut' i (yarn number i, counted among the live ones),
// 'tap' x y, 'slide' i x.
const { Engine, LEVELS, CFG } = typeof require !== 'undefined' ? require('../advent/day16-rope.js') : window.D16Engine;

const PLANS = {
  1: [[0.5, 'cut', 0]],
  2: [[0.3, 'cut', 0], ['apex', 'cut', 0]],
  3: [[1.95, 'cut', 0], ['apex', 'cut', 0]],
  4: [[0.3, 'cut', 0]],
  5: [[0.3, 'cut', 0], [1.0, 'tap', 110, 470], [1.5, 'tap', 110, 470], [3.75, 'pop']],
  6: [[0.3, 'cut', 0]],
  7: [[0.2, 'slide', 0, 1200], [0.3, 'tap', 1480, 250], [5, 'cut', 0]],
  8: [[1.8, 'cut', 0]],
  9: [[0.3, 'cut', 0], [1.3, 'cut', 0], [4.7, 'cut', 0]],
};

function cutRope(E, i) {
  const r = E.w.ropes[i];
  if (!r) return false;
  const k = Math.floor(r.pts.length / 2), p = r.pts[k], q = r.pts[k + 1];
  const nx = -(q.y - p.y), ny = q.x - p.x, d = Math.hypot(nx, ny) || 1;
  const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
  return E.swipe(mx - nx / d * 20, my - ny / d * 20, mx + nx / d * 20, my + ny / d * 20) > 0;
}

// when: seconds, or 'apex' (the churu turns round while hanging), or 'above' (it is over the mouth)
function play(n, cat, plan, every = 12) {
  const E = Engine(LEVELS[n - 1], cat);
  const steps = plan.slice();
  const trace = [];
  let prevVx = null;
  for (let f = 0; f < 120 * 12 && E.w.state === 'play'; f++) {
    const t = f * CFG.dt, c = E.w.candy, vx = c.x - c.px;
    while (steps.length) {
      const [when, what, a, b] = steps[0];
      const go = typeof when === 'number' ? t >= when
        : when === 'apex' ? prevVx !== null && Math.sign(vx) !== Math.sign(prevVx) && t > 0.4 && E.w.ropes.length > 0
        : when === 'above' ? Math.abs(c.x - E.w.mouth.x) < 30 : false;
      if (!go) break;
      steps.shift();
      const at = '@' + t.toFixed(2) + '(' + (c.x | 0) + ',' + (c.y | 0) + ')';
      if (what === 'cut' && cutRope(E, a)) trace.push('CUT' + at);
      if (what === 'tap') { E.tap(a, b); trace.push('TAP' + at); }
      if (what === 'pop') { E.tap(c.x, c.y); trace.push('POP' + at); }
      if (what === 'slide') E.w.sliders[a].target = b;
    }
    prevVx = vx;
    if (f % every === 0) trace.push(t.toFixed(2) + ':' + (c.x | 0) + ',' + (c.y | 0) + (E.w.inBubble ? 'b' : '') + (E.w.ropes.length ? 'r' + E.w.ropes.length : ''));
    E.step();
  }
  return { state: E.w.state, why: E.w.why, ties: E.w.got.length, t: E.w.t.toFixed(2), at: [E.w.candy.x | 0, E.w.candy.y | 0], mouth: [E.w.mouth.x | 0, E.w.mouth.y | 0], trace };
}

function D16Test(only, mode) {
 const out = [];
 const log = (...a) => out.push(a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : x)).join(' '));
for (let n = 1; n <= LEVELS.length; n++) {
  if (only && +only !== n) continue;
  if (mode === 'scan') {
    // the plan with its last move pushed to each time in turn
    const plan = PLANS[n];
    for (let s = 0.2; s < 6; s += 0.05) {
      const p = plan.slice(0, -1).concat([[s].concat(plan[plan.length - 1].slice(1))]);
      const r = play(n, 'parker', p);
      if (r.state === 'won') log(n, 'last move at', s.toFixed(2), r.state, 'ties', r.ties);
    }
    continue;
  }
  for (const cat of ['parker', 'habbi']) {
    const r = play(n, cat, PLANS[n] || []);
    log(n, cat, r.state, r.why, 'ties', r.ties, 't', r.t, 'ended at', r.at, 'mouth', r.mouth);
    if (mode === 'trace') log(r.trace.join(' '));
  }
}
 return out;
}
if (typeof window !== 'undefined') { window.D16Test = D16Test; window.D16Play = play; window.D16Plans = PLANS; }
else console.log(D16Test(...process.argv.slice(2)).join('\n'));
