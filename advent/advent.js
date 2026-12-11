/* Advent calendar shell: the door hotspots, the pop-up panel, and confetti/snow.
   Each day's game registers itself with Advent.day(n, {title, mount}). */
(function () {
  'use strict';

  // Door centres on the 1600x2000 calendar art, in art pixels.
  const DOORS = {
    1: [138, 275], 2: [346, 275], 3: [553, 275], 4: [1268, 210], 5: [715, 487],
    6: [921, 487], 7: [1128, 487], 8: [1441, 425], 9: [150, 898], 10: [357, 898],
    11: [563, 898], 12: [835, 960], 13: [1075, 958], 14: [1451, 915], 15: [315, 1215],
    16: [905, 1292], 17: [1183, 1257], 18: [1466, 1262], 19: [143, 1543], 20: [622, 1535],
    21: [1096, 1530], 22: [1415, 1515], 23: [310, 1822], 24: [1043, 1802], 25: [1410, 1773],
  };
  const ART_W = 1600, ART_H = 2000, DOOR_R = 92;
  // Every door is titled "Day N", except these.
  const TITLES = { 5: 'Coby’s Birthday', 12: 'Our Anniversary', 24: 'Christmas Eve' };

  const days = {};
  const $ = (id) => document.getElementById(id);
  const modal = $('modal'), panel = $('panel'), body = $('panel-body'), title = $('panel-title');
  let current = null;   // {n, cleanup}

  const params = new URLSearchParams(location.search);
  const peek = params.has('peek');   // ?peek opens every door, for testing

  function unlocked(n) {
    if (peek) return true;
    const now = new Date();
    return now.getMonth() === 11 && now.getDate() >= n;
  }

  const opened = new Set(JSON.parse(localStorage.getItem('advent-opened') || '[]'));
  function markOpened(n) {
    opened.add(n);
    localStorage.setItem('advent-opened', JSON.stringify([...opened]));
    const d = document.querySelector('.door[data-day="' + n + '"]');
    if (d) d.classList.add('opened');
  }

  function buildDoors() {
    const wrap = $('doors');
    for (let n = 1; n <= 25; n++) {
      const [x, y] = DOORS[n];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'door';
      b.dataset.day = n;
      b.setAttribute('aria-label', 'Door ' + n);
      b.style.left = ((x - DOOR_R) / ART_W * 100) + '%';
      b.style.top = ((y - DOOR_R) / ART_H * 100) + '%';
      b.style.width = (DOOR_R * 2 / ART_W * 100) + '%';
      b.style.height = (DOOR_R * 2 / ART_H * 100) + '%';
      if (opened.has(n)) b.classList.add('opened');
      if (!unlocked(n)) b.classList.add('locked');
      b.addEventListener('click', () => openDoor(n, b));
      wrap.appendChild(b);
    }
  }

  function openDoor(n, btn) {
    if (!unlocked(n)) {
      wiggle(btn);
      toast('No peeking! Door ' + n + ' opens on December ' + n + '.');
      return;
    }
    const day = days[n];
    if (!day) {
      wiggle(btn);
      toast('Door ' + n + ' is still being wrapped… check back soon!');
      return;
    }
    markOpened(n);
    title.textContent = TITLES[n] || 'Day ' + n;
    body.innerHTML = '';
    panel.className = day.wide ? 'wide' : '';
    modal.classList.remove('hidden');
    // Every door plays full screen. The click on the door is what lets the browser do it;
    // if it says no, the door just opens in the window as before.
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    // Each visit gets its own copy of the helpers. Once the player leaves, that copy goes
    // quiet, so a game's late timers (confetti, "back to the calendar") can't reach into
    // the next visit: every open starts the game fresh.
    const visit = { n, cleanup: null };
    const live = () => current === visit;
    const own = {
      ...api,
      close() { if (live()) close(); },
      celebrate(ms) { return live() ? celebrate(ms) : new Promise(() => {}); },
      toast(msg) { if (live()) toast(msg); },
    };
    current = visit;
    visit.cleanup = day.mount(body, own) || null;
  }

  function close() {
    if (!current) return;
    if (typeof current.cleanup === 'function') current.cleanup();
    current = null;
    body.innerHTML = '';
    modal.classList.add('hidden');
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }

  function wiggle(el) {
    el.classList.remove('wiggle');
    void el.offsetWidth;
    el.classList.add('wiggle');
  }

  let toastTimer = 0;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  /* ---------- confetti + snowflakes ---------- */
  const fx = $('fx'), ctx = fx.getContext('2d');
  let parts = [], fxUntil = 0, fxRaf = 0;
  const COLORS = ['#c8443a', '#e8b04a', '#5f8a5a', '#f4ecd8', '#d97a8a', '#7fb2c9'];

  function sizeFx() {
    fx.width = innerWidth * devicePixelRatio;
    fx.height = innerHeight * devicePixelRatio;
  }
  addEventListener('resize', sizeFx);
  sizeFx();

  function celebrate(ms) {
    ms = ms || 3500;
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < 180; i++) {
      parts.push({
        kind: 'confetti', x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.55,
        vx: (Math.random() - 0.5) * 16, vy: -8 - Math.random() * 14,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
        c: COLORS[i % COLORS.length],
      });
    }
    for (let i = 0; i < 110; i++) {
      parts.push({
        kind: 'snow', x: Math.random() * W, y: -Math.random() * H * 0.8,
        vx: (Math.random() - 0.5) * 0.8, vy: 1 + Math.random() * 2.2,
        r: 4 + Math.random() * 9, sway: Math.random() * 6, rot: Math.random(),
      });
    }
    fxUntil = performance.now() + ms;
    if (!fxRaf) fxRaf = requestAnimationFrame(tick);
    return new Promise((r) => setTimeout(r, ms));
  }

  function flake(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(1.2, p.r / 5);
    ctx.lineCap = 'round';
    for (let a = 0; a < 6; a++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, p.r);
      ctx.moveTo(0, p.r * 0.55); ctx.lineTo(p.r * 0.28, p.r * 0.8);
      ctx.moveTo(0, p.r * 0.55); ctx.lineTo(-p.r * 0.28, p.r * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function tick(now) {
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const fading = now > fxUntil;
    for (const p of parts) {
      if (p.kind === 'confetti') {
        p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)));
        ctx.restore();
      } else {
        p.y += p.vy; p.x += p.vx + Math.sin((now / 700) + p.sway) * 0.6; p.rot += 0.01;
        if (!fading && p.y > innerHeight + 20) p.y = -20;
        flake(p);
      }
    }
    parts = parts.filter((p) => p.y < innerHeight + 40);
    if (parts.length) fxRaf = requestAnimationFrame(tick);
    else { fxRaf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* ---------- wiring ---------- */
  $('close').addEventListener('click', close);
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current && !document.fullscreenElement) close();
  });

  // Little helpers the games share.
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const api = { close, celebrate, toast, el, wiggle };

  window.Advent = {
    day(n, def) { days[n] = def; },
    start() { buildDoors(); },
    ...api,
  };
})();
