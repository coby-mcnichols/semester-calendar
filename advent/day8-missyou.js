/* Day 8: "I miss you". A little story told with her pictures (assets/advent/door8,
   made by tools/make_door8_art.py).
   1. she walks through the snow, leaving footprints, and looks at a world map (hover the pins)
   2. she cries; in a thought bubble, piece the torn hug picture back together
   3. she walks to a door; open it and it's the room with him on the couch: tap him
   4. it fades to a white room where a trumpet plays White Christmas: pop the notes
   5. she floats left: dodge textbooks, clocks and sad faces (a hit restarts the floating)
   6. she hits a wall and glides down into the rainy city, hears something, bangs on the window
   7. build the McLaren, ten pieces
   8. back in the sitting room she cries alone on the couch; the phone rings; she answers,
      and their texts come up

   For testing, ?peek&d8=map (or puzzle, door, room, notes, float, city, build, end)
   jumps straight to a part. */
Advent.day(8, {
  title: 'Day 8',
  wide: true,
  mount(root, A) {
    const ART = 'assets/advent/door8/';
    const INK = '#3b2a22';
    const jump = new URLSearchParams(location.search).get('d8');

    /* ---------- stage: an SVG for the map, puzzle and building, HTML for pictures ---------- */
    const stage = A.el('div', 'd8');
    stage.tabIndex = 0;
    root.appendChild(stage);
    stage.innerHTML = `
      <div class="d8-pics"></div>
      <svg class="d8-svg" viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg"><defs></defs><g class="d8-layer"></g></svg>
      <div class="d8-weather"></div>
      <div class="d8-html"></div>
      <div class="d8-fade on"></div>`;
    const pics = stage.querySelector('.d8-pics');
    const svg = stage.querySelector('svg');
    const defs = svg.querySelector('defs');
    const layer = svg.querySelector('.d8-layer');
    const weather = stage.querySelector('.d8-weather');
    const html = stage.querySelector('.d8-html');
    const fadeEl = stage.querySelector('.d8-fade');

    const NS = 'http://www.w3.org/2000/svg';
    function sv(tag, attrs, parent) {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    function svgPt(e) {
      const p = svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }
    const f = (v) => Math.round(v * 10) / 10;
    const rand = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const ease = (k) => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const lin = (k) => k;

    ['walk.png', 'fly.png', 'memory.png', 'door.png', 'door-open.png', 'room.webp', 'trumpet.png', 'glide.png', 'umbrella.png',
      'look.png', 'bang.png', 'car.png', 'couch.webp', 'phone.png'].forEach((n) => { new Image().src = ART + n; });

    /* ---------- plumbing: timers and one frame loop ---------- */
    let alive = true;
    const timers = new Set();
    const wait = (ms) => new Promise((r) => {
      const t = setTimeout(() => { timers.delete(t); if (alive) r(); }, ms);
      timers.add(t);
    });
    const tickers = new Set();
    let last = performance.now(), raf = 0;
    function frame(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const fn of [...tickers]) if (fn(dt, now) === false) tickers.delete(fn);
      raf = requestAnimationFrame(frame);
    }
    function tween(ms, fn, ez) {
      ez = ez || ease;
      return new Promise((res) => {
        let t = 0;
        tickers.add((dt) => {
          t += dt * 1000;
          const k = Math.min(1, t / ms);
          fn(ez(k));
          if (k >= 1) { if (alive) res(); return false; }
        });
      });
    }

    /* ---------- sound, all made on the spot ---------- */
    const snd = (() => {
      let ctx = null;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no sound */ }
      const out = ctx && ctx.createGain();
      if (out) { out.gain.value = 0.8; out.connect(ctx.destination); }
      const now = () => ctx ? ctx.currentTime : 0;
      const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
      function tone(freq, t0, dur, type, vol, slide) {
        if (!ctx) return;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t0);
        if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g).connect(out);
        o.start(t0); o.stop(t0 + dur + 0.05);
      }
      let noiseBuf = null;
      function noise(t0, dur, vol, type, freq, q) {
        if (!ctx) return null;
        if (!noiseBuf) {
          noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
          const d = noiseBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noiseBuf; s.loop = dur > 1.9;
        fl.type = type || 'lowpass'; fl.frequency.value = freq || 800; fl.Q.value = q || 0.7;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
        if (dur < 1e6) g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        s.connect(fl).connect(g).connect(out);
        s.start(t0);
        if (dur < 1e6) s.stop(t0 + dur + 0.05);
        return { s, g };
      }
      return {
        wake() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
        now,
        // A deep, round trumpet: two saws through a filter that opens as the note starts.
        trumpet(m, t0, dur) {
          if (!ctx) return;
          const fr = hz(m), g = ctx.createGain(), fl = ctx.createBiquadFilter();
          fl.type = 'lowpass'; fl.Q.value = 1.2;
          fl.frequency.setValueAtTime(420, t0);
          fl.frequency.linearRampToValueAtTime(1500, t0 + 0.08);
          fl.frequency.linearRampToValueAtTime(950, t0 + 0.3);
          const end = t0 + Math.max(0.12, dur - 0.03);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.04);
          g.gain.setValueAtTime(0.09, end - 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
          const lfo = ctx.createOscillator(), lg = ctx.createGain();
          lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(fr * 0.004, t0 + 0.35);
          lfo.connect(lg);
          [-4, 4].forEach((c) => {
            const o = ctx.createOscillator();
            o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = c;
            lg.connect(o.frequency);
            o.connect(fl);
            o.start(t0); o.stop(end + 0.1);
          });
          lfo.start(t0); lfo.stop(end + 0.1);
          fl.connect(g).connect(out);
        },
        pop(m) { const t = now(); tone(hz((m || 72) + 12), t, 0.25, 'sine', 0.12); tone(900, t, 0.06, 'triangle', 0.08, 1700); },
        click() { const t = now(); tone(520, t, 0.06, 'square', 0.04); tone(780, t + 0.03, 0.08, 'triangle', 0.07); },
        thud() { const t = now(); tone(110, t, 0.18, 'sine', 0.3, 60); noise(t, 0.08, 0.12, 'lowpass', 500); },
        bump() { const t = now(); tone(160, t, 0.3, 'sine', 0.3, 70); noise(t, 0.15, 0.15, 'lowpass', 700); },
        buzz() { const t = now(); for (let i = 0; i < 2; i++) tone(150, t + i * 0.22, 0.17, 'square', 0.05); },
        chime() { const t = now(); [76, 79, 83, 88].forEach((m, i) => tone(hz(m), t + i * 0.09, 0.6, 'sine', 0.07)); },
        sad() { const t = now(); [69, 65, 62].forEach((m, i) => tone(hz(m), t + i * 0.16, 0.4, 'triangle', 0.06)); },
        bubble() { const t = now(); tone(300, t, 0.3, 'sine', 0.08, 700); },
        whoosh() { noise(now(), 0.6, 0.12, 'bandpass', 900, 0.6); },
        rain(on) {
          if (!ctx) return;
          if (on && !this._rain) this._rain = noise(now(), 1e9, 0.05, 'bandpass', 2400, 0.4);
          if (!on && this._rain) { try { this._rain.s.stop(); } catch (e) { /* already stopped */ } this._rain = null; }
        },
        close() { this.rain(false); if (ctx) ctx.close(); },
      };
    })();
    stage.addEventListener('pointerdown', () => snd.wake());

    /* ---------- pictures, hints, buttons, fades, weather ---------- */
    function clearScene(bg) {
      pics.innerHTML = '';
      layer.innerHTML = '';
      html.innerHTML = '';
      setWeather('');
      svg.classList.remove('live');
      stage.style.background = bg || '#fbfaf7';
    }
    // A picture placed by percent of the stage: left, top, height (width follows the picture).
    function pic(name, cls) {
      const im = A.el('img', 'd8-pic ' + (cls || ''));
      im.src = ART + name;
      im.alt = '';
      im.draggable = false;
      pics.appendChild(im);
      return im;
    }
    // A whole scene picture, as big as fits, centred.
    function panel(name, cover) { return pic(name, cover ? 'd8-cover' : 'd8-panel'); }
    function hint(text) { const h = A.el('div', 'd8-hint', text); html.appendChild(h); return h; }
    function button(text) {
      return new Promise((res) => {
        const b = A.el('button', 'd8-btn', text);
        b.type = 'button';
        html.appendChild(b);
        b.addEventListener('click', () => { snd.wake(); snd.click(); b.remove(); res(); });
      });
    }
    async function fade(on, ms, color) {
      fadeEl.style.background = color || '#16121a';
      fadeEl.style.transitionDuration = (ms || 700) + 'ms';
      fadeEl.classList.toggle('on', on);
      await wait(ms || 700);
    }
    function setWeather(kind) {
      weather.innerHTML = '';
      weather.className = 'd8-weather ' + (kind || '');
      const n = kind === 'snow' ? 70 : kind === 'rain' ? 90 : 0;
      for (let i = 0; i < n; i++) {
        const s = document.createElement('i');
        s.style.left = rand(-5, 102) + '%';
        s.style.animationDuration = (kind === 'snow' ? rand(6, 13) : rand(0.55, 0.9)) + 's';
        s.style.animationDelay = -rand(0, 13) + 's';
        if (kind === 'snow') { const z = rand(0.3, 0.9); s.style.width = s.style.height = z + 'cqw'; }
        weather.appendChild(s);
      }
      snd.rain(kind === 'rain');
    }
    // Make something clickable, glow it, and wait for the click.
    function clickOn(el, text) {
      return new Promise((res) => {
        el.classList.add('d8-hot');
        const h = text ? hint(text) : null;
        el.addEventListener('click', function go() {
          el.removeEventListener('click', go);
          el.classList.remove('d8-hot');
          if (h) h.remove();
          snd.wake(); snd.click();
          res();
        });
      });
    }
    function hotspot(l, t, w, h) {
      const d = A.el('div', 'd8-spot');
      Object.assign(d.style, { left: l + '%', top: t + '%', width: w + '%', height: h + '%' });
      html.appendChild(d);
      return d;
    }
    function say(text, xPct, yPct, cls) {
      const b = A.el('div', 'd8-say ' + (cls || ''), text);
      b.style.left = xPct + '%'; b.style.top = yPct + '%';
      html.appendChild(b);
      return b;
    }
    // Tears running down from points on a picture (in percent of that picture).
    function tears(im, eyes) {
      const wrap = A.el('div', 'd8-tears');
      pics.appendChild(wrap);
      const place = () => {
        const r = im.getBoundingClientRect(), s = stage.getBoundingClientRect();
        Object.assign(wrap.style, { left: (r.left - s.left) + 'px', top: (r.top - s.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
      };
      eyes.forEach(([x, y], i) => {
        for (let k = 0; k < 2; k++) {
          const d = A.el('i');
          d.style.left = x + '%'; d.style.top = y + '%';
          d.style.animationDelay = (i * 0.3 + k * 0.6) + 's';
          wrap.appendChild(d);
        }
      });
      if (im.complete) place(); else im.addEventListener('load', place);
      tickers.add(() => { if (!wrap.isConnected) return false; place(); });
      return wrap;
    }

    /* ======================================================================
       The world map, drawn from latitudes and longitudes, 1600x900
       ====================================================================== */
    const MX = (lon) => 40 + (lon + 132) * 9.25, MY = (lat) => 40 + (68 - lat) * 12.5;
    const LAND = [
      [-140, 60, -135, 58, -130, 55, -127, 51, -124.5, 48.4, -124, 46, -124.2, 43, -124.3, 40.4, -123, 38, -122.5, 37.5, -120.6, 34.6, -118.4, 34, -117.1, 32.6, -114.5, 30, -112, 27, -110, 23.2, -112, 28.5, -113, 31.5, -111, 29, -109.5, 26, -106, 23, -105.5, 20.5, -104, 19, -101, 17.5, -97, 15.9, -94, 16, -92, 14.5, -88, 13.3, -85.5, 11, -83.5, 9, -80, 7.5, -77.5, 8.5, -82, 9.5, -83.5, 11, -83.3, 15, -86, 15.9, -88.3, 16, -88, 18.5, -87.5, 21.5, -90.4, 21.2, -91, 18.6, -94.5, 18.2, -96, 19, -97.2, 21, -97.7, 24, -97.2, 26, -97.4, 27.8, -94.5, 29.5, -91, 29.2, -89.4, 29, -89.6, 30.2, -87.5, 30.3, -85, 29.7, -83, 29, -82.7, 27.5, -81.7, 25.9, -80.4, 25.2, -80.1, 26.7, -80.5, 28.5, -81.3, 30.5, -80.9, 32, -79, 33.6, -76.7, 34.7, -75.5, 35.3, -76, 37, -75.8, 38.5, -74, 40.5, -72, 41, -70, 41.7, -70.6, 43, -68, 44.4, -66.9, 44.8, -64.8, 45.3, -65.5, 43.5, -63, 44.5, -60, 46, -61, 47, -64.5, 46.2, -66, 48.5, -64.4, 49, -59.5, 50, -57, 51.5, -55.7, 52.5, -58, 54.5, -61, 56, -64, 59.5, -65, 60.5, -69.5, 58.8, -70.5, 61, -77, 62.5, -78, 60, -77.2, 57, -76.6, 55, -79, 51.5, -82, 52.9, -85, 55.2, -90, 57, -93, 59, -94.6, 61, -93, 63, -90, 64, -87, 66, -87, 72, -140, 72],
      [-59.3, 47.6, -56, 49.8, -55.5, 51.6, -53, 49, -52.7, 47, -55.5, 46.8],
      [-85, 21.8, -82, 23.1, -79, 22.4, -75.6, 21, -74.2, 20.2, -77.7, 19.8, -80, 21.8, -82.5, 21.5],
      [-74.4, 19.8, -72.8, 19.9, -70, 19.7, -68.4, 18.6, -71, 17.8, -74.4, 18.4],
      [-73, 78, -60, 82, -30, 83, -20, 80, -20, 72, -22, 70, -25, 68.5, -32, 68, -38, 65.5, -41, 63.5, -43, 60, -45, 60.2, -48, 61, -50.5, 64, -53.5, 66.5, -54, 69.5, -55, 72, -58, 75, -68, 77],
      [-24, 65.5, -22, 66.4, -18, 66.2, -15, 66.3, -13.6, 65.1, -15, 64.3, -18, 63.4, -21, 63.8, -22.7, 64],
      [-5.7, 50.05, -4, 50.4, -1, 50.75, 1.4, 51.15, 1.7, 52.7, 0.3, 53.4, -0.2, 54.5, -1.6, 55.6, -2.6, 56.2, -1.8, 57.6, -3.3, 58.6, -5, 58.6, -6.2, 57.5, -5.6, 56.3, -5, 55, -3, 54.9, -3.5, 54.3, -3, 53.4, -4.5, 53.3, -4.6, 52.8, -4, 52.3, -5.2, 51.7, -3.3, 51.4, -4.2, 51.2],
      [-6, 52.2, -6.1, 53.5, -5.9, 54.6, -7.3, 55.3, -8.4, 55.2, -8.6, 54.3, -10, 54.2, -9.9, 53.4, -9.5, 52.6, -10.4, 52, -9.8, 51.5, -8.2, 51.8, -6.4, 52.2],
      [-5.6, 36, -6.4, 36.9, -7.4, 37.2, -8.9, 37, -8.8, 38.7, -9.5, 39.4, -8.7, 41.1, -8.9, 42.6, -9.3, 43.1, -7.7, 43.8, -4.5, 43.4, -1.8, 43.4, -1.2, 46, -2.2, 47.2, -4.6, 47.9, -4.5, 48.7, -1.6, 48.6, -1.9, 49.7, 0, 49.4, 1.6, 50.2, 2.5, 51.1, 3.6, 51.5, 4.7, 52.9, 5.6, 53.4, 7, 53.6, 8.6, 53.9, 8.6, 55.5, 8.1, 56.6, 10.3, 57.6, 10.6, 56.4, 10.2, 55.2, 11, 54.3, 13.5, 54.4, 14.3, 53.9, 16.5, 54.5, 18.6, 54.5, 19.6, 54.4, 21.2, 55.2, 21, 56.6, 22, 57.6, 23.6, 57, 24.3, 57.9, 23.5, 59.2, 26, 59.6, 28, 59.5, 30, 60, 28.5, 60.6, 23, 60, 21.5, 61, 21.4, 63, 25, 65, 25.4, 65.5, 22.3, 65.9, 21.2, 64.8, 19, 63.5, 17.5, 62.3, 17.3, 61, 18.8, 60, 17.8, 59, 16.4, 58, 16.5, 56.5, 14.3, 55.4, 12.8, 55.4, 12.6, 56.4, 11.8, 58, 11, 59, 10.5, 59.6, 9, 58.9, 7, 58, 5.6, 58.6, 5, 60, 5, 61.6, 6, 62.4, 8.2, 63.5, 10, 64.5, 12.5, 66, 15, 69, 25, 71, 30, 70, 40, 68, 50, 67, 50, 37, 36, 36.5, 36.2, 36.7, 34.5, 36.8, 32.5, 36.1, 30.6, 36.7, 29.2, 36.6, 27.4, 37.4, 26.4, 38.5, 26.8, 39.5, 26.2, 40.1, 26.2, 40.6, 24, 40.8, 22.9, 40.6, 23.9, 39.3, 22.6, 38.3, 24, 38.2, 23, 37.5, 22.8, 36.5, 21.7, 36.8, 21.1, 37.8, 21.6, 38.4, 20.3, 39.4, 19.4, 40.4, 19.5, 41.8, 18.5, 42.5, 17, 43.1, 15.9, 43.6, 15.2, 44.3, 14.2, 45, 13.6, 45.1, 13.7, 45.7, 12.3, 45.4, 12.4, 44.4, 13.6, 43.5, 14.7, 42.1, 16.2, 41.4, 18.5, 40.2, 18, 39.8, 17.1, 40.5, 16.6, 39.6, 17.1, 38.9, 16.1, 38, 15.6, 38.1, 16.2, 39, 15.6, 40, 14.4, 40.6, 12.8, 41.3, 11.1, 42.4, 10.5, 43.6, 8.8, 44.4, 7.5, 43.8, 6.2, 43.1, 4.6, 43.4, 3.1, 43.1, 3.2, 41.9, 0.8, 41, -0.3, 39.5, 0.2, 38.8, -0.7, 37.6, -2.1, 36.7, -4.4, 36.7],
      [-5.9, 35.8, -2, 35.1, 1, 36.5, 3, 36.8, 7, 37, 10, 37.2, 11, 36.8, 10.2, 35.5, 11, 34.5, 10, 33.5, 12, 32.9, 15.2, 32.3, 18.3, 30.6, 20, 31, 20, 32.5, 23, 32.6, 25, 31.6, 29, 30.9, 32, 31.2, 34.2, 31.3, 35, 32.8, 35.6, 34.5, 36, 36, 50, 36, 50, 0, -20, 0, -17, 14.7, -16.8, 20, -17, 21, -14.5, 26, -13, 27.7, -10, 29.5, -9.6, 31, -8.5, 33.3, -6.8, 34],
      [12.4, 38.1, 15.6, 38.3, 15.1, 36.7, 12.5, 37.6], [8.2, 41.1, 9.6, 41, 9.6, 39.1, 8.4, 39],
      [8.6, 42.9, 9.4, 42.9, 9.5, 41.4, 8.6, 41.8], [23.5, 35.5, 26.3, 35.2, 24.5, 34.9],
    ];
    const WATER = [
      [28, 41.4, 29.1, 41.2, 31.3, 41.1, 33.3, 42, 35, 42, 36.8, 41.3, 38.4, 40.9, 41.5, 41.5, 41.6, 42.6, 40, 43.5, 38, 44.5, 37.4, 45.3, 36.6, 45.4, 35.3, 45, 34, 44.4, 33.4, 44.6, 32.5, 45.4, 33.6, 46.1, 31.7, 46.6, 30.2, 45.8, 29.6, 45.2, 28.6, 44, 27.9, 42.7],
      [-92, 46.7, -89, 48, -85, 47.8, -84.5, 46.5, -87, 46.5, -90, 46.6], [-87.8, 42, -86.3, 42.2, -86, 45, -85, 45.8, -87.5, 45.8, -87.9, 44],
      [-84.7, 45.8, -81, 46, -80, 44.8, -81.7, 43.2, -82.5, 43, -83.4, 44.8], [-83.4, 41.7, -79, 42.8, -79.1, 42.5, -82.5, 41.4],
      [-79.8, 43.3, -76.2, 43.5, -76.4, 44.2, -79.2, 43.8],
    ];
    const PINS = [
      ['Kraków', 19.94, 50.06], ['Vienna', 16.37, 48.21], ['Budapest', 19.04, 47.5], ['Ljubljana', 14.51, 46.06],
      ['London', -0.13, 51.51], ['Silverstone', -1.02, 52.07], ['Waterford', -7.11, 52.26], ['Dublin', -6.26, 53.35],
      ['Prague', 14.42, 50.08], ['Graz', 15.44, 47.07], ['Houston', -95.37, 29.76], ['Austin', -97.74, 30.27],
      ['Cincinnati', -84.51, 39.1], ['St. Louis', -90.2, 38.63], ['Zion, Utah', -113.03, 37.3], ['Frankfurt', 8.68, 50.11],
      ['Salzburg', 13.04, 47.81], ['Las Vegas', -115.14, 36.17],
    ];
    function smooth(pts) {
      const n = pts.length, P = (i) => pts[(i + n) % n];
      let d = 'M' + f(pts[0][0]) + ',' + f(pts[0][1]);
      for (let i = 0; i < n; i++) {
        const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
        d += 'C' + f(p1[0] + (p2[0] - p0[0]) / 6) + ',' + f(p1[1] + (p2[1] - p0[1]) / 6) + ' ' +
          f(p2[0] - (p3[0] - p1[0]) / 6) + ',' + f(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f(p2[0]) + ',' + f(p2[1]);
      }
      return d + 'Z';
    }
    function mapMarkup() {
      const toPts = (a) => { const p = []; for (let i = 0; i < a.length; i += 2) p.push([MX(a[i]), MY(a[i + 1])]); return p; };
      let grid = '';
      for (let lon = -120; lon <= 30; lon += 15) grid += `<path d="M${f(MX(lon))},40 L${f(MX(lon))},860" stroke="#97adb8" stroke-width="1.2" stroke-dasharray="4 7"/>`;
      for (let lat = 15; lat <= 65; lat += 15) grid += `<path d="M40,${f(MY(lat))} L1560,${f(MY(lat))}" stroke="#97adb8" stroke-width="1.2" stroke-dasharray="4 7"/>`;
      return `<rect width="1600" height="900" fill="#efe3c8"/>
        <svg x="40" y="40" width="1520" height="820" viewBox="40 40 1520 820" overflow="hidden">
          <rect x="40" y="40" width="1520" height="820" fill="#b9ccd4"/>${grid}
          ${LAND.map((a) => `<path d="${smooth(toPts(a))}" fill="#cfcd9c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`).join('')}
          ${WATER.map((a) => `<path d="${smooth(toPts(a))}" fill="#b9ccd4" stroke="${INK}" stroke-width="1.8"/>`).join('')}
        </svg>
        <rect x="12" y="12" width="1576" height="876" rx="8" fill="none" stroke="#a8674b" stroke-width="30"/>
        <rect x="27" y="27" width="1546" height="846" fill="none" stroke="${INK}" stroke-width="2.6"/>`;
    }

    /* ======================================================================
       Scenes
       ====================================================================== */
    // Her walking picture. She doesn't slide: she fades out, her footprints appear one by one,
    // and she fades back in where they stop.
    function walker(x0, hidden) {
      const im = pic('walk.png', 'd8-walker');
      const w = { im, x: x0, prints: A.el('div', 'd8-prints') };
      pics.insertBefore(w.prints, im);
      im.style.left = x0 + '%';
      if (hidden) im.style.opacity = 0;
      let side = 0;
      w.show = async (on) => { im.style.opacity = on ? 1 : 0; await wait(600); };
      w.to = async (x, secs, stayHidden) => {
        await w.show(false);
        const steps = Math.max(1, Math.round(Math.abs(x - w.x) / 3.2));
        for (let k = 1; k <= steps && alive; k++) {
          const px = w.x + (x - w.x) * k / steps;
          const p = A.el('i');
          p.style.left = (px + (side ? 1.4 : -0.6)) + '%';
          p.style.top = (side ? 95.2 : 96.6) + '%';
          side = 1 - side;
          w.prints.appendChild(p);
          await wait((secs * 1000) / steps);
        }
        w.x = x;
        im.style.left = x + '%';
        if (!stayHidden) await w.show(true);
      };
      return w;
    }

    async function sceneWalk() {
      clearScene('#ffffff');
      setWeather('snow');
      const w = walker(-10, true);
      await fade(false, 900);
      await w.to(34, 3.5);
      await wait(600);
    }

    async function sceneMap() {
      await fade(true, 600, '#f3efe6');
      clearScene('#efe3c8');
      layer.innerHTML = mapMarkup();
      html.appendChild(pic('walk.png', 'd8-mapgirl'));
      svg.classList.add('live');
      await fade(false, 600);
      const pinG = sv('g', {}, layer);
      const pins = PINS.map(([name, lon, lat]) => {
        const x = MX(lon), y = MY(lat);
        const g = sv('g', { class: 'd8-pin', transform: `translate(${f(x)} ${f(y)})` }, pinG);
        g.innerHTML = `<ellipse cx="3" cy="1" rx="6" ry="2.5" fill="#000" opacity=".2"/><path d="M0,0 L0,-16" stroke="${INK}" stroke-width="2.2"/>
          <g class="d8-pinhead"><circle cy="-20" r="8" fill="#c9574a" stroke="${INK}" stroke-width="2"/><circle cx="-2.5" cy="-22.5" r="2.4" fill="#fff" opacity=".7"/></g>`;
        return { name, x, y, g };
      });
      const label = sv('g', { class: 'd8-label' }, layer);
      label.innerHTML = `<rect rx="10" fill="#fbf6ea" stroke="${INK}" stroke-width="2"/><text text-anchor="middle" font-family="Patrick Hand, cursive" font-size="30" fill="${INK}"></text>`;
      const lr = label.querySelector('rect'), lt = label.querySelector('text');
      label.style.display = 'none';
      let on = null;
      function near(e) {
        const p = svgPt(e);
        let best = null, bd = 26;
        for (const pin of pins) { const d = Math.hypot(pin.x - p.x, pin.y - 20 - p.y); if (d < bd) { bd = d; best = pin; } }
        if (best === on) return;
        if (on) on.g.classList.remove('on');
        on = best;
        if (!on) { label.style.display = 'none'; return; }
        on.g.classList.add('on');
        pinG.appendChild(on.g);
        snd.pop(84);
        lt.textContent = on.name;
        const w = lt.getComputedTextLength() + 28;
        const lx = clamp(on.x, 60 + w / 2, 1540 - w / 2);
        let ly = on.y - 50;
        if (ly < 70) ly = on.y + 46;
        lt.setAttribute('x', f(lx)); lt.setAttribute('y', f(ly + 10));
        lr.setAttribute('x', f(lx - w / 2)); lr.setAttribute('y', f(ly - 20)); lr.setAttribute('width', f(w)); lr.setAttribute('height', 40);
        label.style.display = '';
      }
      svg.addEventListener('pointermove', near);
      svg.addEventListener('pointerdown', near);
      await button('go on');
      svg.removeEventListener('pointermove', near);
      svg.removeEventListener('pointerdown', near);
      await fade(true, 600, '#f3efe6');
    }

    async function scenePuzzle() {
      clearScene('#ffffff');
      setWeather('snow');
      const w = walker(34);
      const tr = tears(w.im, [[74, 9]]);
      await fade(false, 700);
      snd.sad();
      await wait(3000);
      // into her thoughts: she fades away and only the bubble is left
      await w.show(false);
      tr.remove();
      w.prints.remove();

      // the thought bubble
      const CX = 800, CY = 450, W = 334, H = 450, X0 = CX - W / 2, Y0 = CY - H / 2;
      const bub = sv('g', { class: 'd8-bubble' }, layer);
      const circ = [];
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; circ.push([CX + Math.cos(a) * 232, CY + Math.sin(a) * 300, 70]); }
      bub.innerHTML =
        circ.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r + 2.6}" fill="${INK}"/>`).join('') +
        circ.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="#fffdf8"/>`).join('') +
        `<ellipse cx="${CX}" cy="${CY}" rx="236" ry="304" fill="#fffdf8"/>
         <rect x="${X0}" y="${Y0}" width="${W}" height="${H}" fill="#ece6dc" stroke="#d2c9bb" stroke-width="2" stroke-dasharray="6 6"/>`;
      svg.classList.add('live');
      bub.style.transformOrigin = '800px 450px';
      snd.bubble();
      await tween(700, (k) => { bub.style.transform = `scale(${0.2 + 0.8 * k})`; bub.style.opacity = Math.min(1, k * 2); });

      // tear the picture into 9 pieces along wobbly lines
      const jag = (n, amp) => Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0 : rand(-amp, amp)));
      const V = [null, jag(14, 10), jag(14, 10), null], Hh = [null, jag(12, 10), jag(12, 10), null];
      const vx = [0, W / 3 + rand(-14, 14), (2 * W) / 3 + rand(-14, 14), W], hy = [0, H / 3 + rand(-14, 14), (2 * H) / 3 + rand(-14, 14), H];
      const vAt = (k, y) => { if (!V[k]) return vx[k]; const t = (y / H) * 14, i = Math.min(13, Math.floor(t)), r = t - i; return vx[k] + V[k][i] * (1 - r) + V[k][i + 1] * r; };
      const hAt = (k, x) => { if (!Hh[k]) return hy[k]; const t = (x / W) * 12, i = Math.min(11, Math.floor(t)), r = t - i; return hy[k] + Hh[k][i] * (1 - r) + Hh[k][i + 1] * r; };
      const corner = (i, j) => [vAt(i, hy[j]), hAt(j, vx[i])];
      const edgeH = (j, x1, x2) => Array.from({ length: 7 }, (_, s) => { const x = x1 + (x2 - x1) * (s + 1) / 8; return [x, hAt(j, x)]; });
      const edgeV = (i, y1, y2) => Array.from({ length: 7 }, (_, s) => { const y = y1 + (y2 - y1) * (s + 1) / 8; return [vAt(i, y), y]; });
      const SCAT = [[160, 170], [380, 130], [150, 450], [330, 720], [1250, 150], [1460, 200], [1260, 440], [1470, 520], [1300, 730]].sort(() => Math.random() - 0.5);
      const pieces = [];
      let k = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1);
        const pts = [a, ...edgeH(j, a[0], b[0]), b, ...edgeV(i + 1, b[1], c[1]), c, ...edgeH(j + 1, d[0], c[0]).reverse(), d, ...edgeV(i, a[1], d[1]).reverse()];
        const dstr = 'M' + pts.map((p) => f(p[0] + X0) + ',' + f(p[1] + Y0)).join(' L') + ' Z';
        const id = 'd8pc' + k;
        sv('clipPath', { id }, defs).appendChild(sv('path', { d: dstr }));
        const g = sv('g', { class: 'd8-piece' }, layer);
        g.innerHTML = `<g clip-path="url(#${id})"><image href="${ART}memory.png" x="${X0}" y="${Y0}" width="${W}" height="${H}" preserveAspectRatio="none"/></g>
          <path d="${dstr}" fill="none" stroke="#fdfcf8" stroke-width="4" stroke-linejoin="round"/>`;
        const pc = { g, cx: X0 + (vx[i] + vx[i + 1]) / 2, cy: Y0 + (hy[j] + hy[j + 1]) / 2, dx: 0, dy: 0, r: 0, done: false };
        pc.tdx = SCAT[k][0] - pc.cx; pc.tdy = SCAT[k][1] - pc.cy; pc.tr = rand(-25, 25);
        pieces.push(pc);
        k++;
      }
      const place = (pc) => pc.g.setAttribute('transform', `translate(${f(pc.dx)} ${f(pc.dy)}) rotate(${f(pc.r)} ${f(pc.cx)} ${f(pc.cy)})`);
      snd.whoosh();
      await tween(800, (e) => { pieces.forEach((pc) => { pc.dx = pc.tdx * e; pc.dy = pc.tdy * e; pc.r = pc.tr * e; place(pc); }); });
      await dragHome(pieces, place, 44, (pc) => { pieces.filter((q) => q.done).forEach((q) => bub.after(q.g)); void pc; });
      snd.chime();
      pieces.forEach((pc) => pc.g.querySelector('path').setAttribute('stroke-width', '2'));
      await wait(1600);
      snd.pop(76);
      const all = [bub, ...pieces.map((p) => p.g)];
      await tween(380, (e) => { all.forEach((g) => { g.style.transformOrigin = CX + 'px ' + CY + 'px'; g.style.transform = `scale(${1 + e * 0.15})`; g.style.opacity = 1 - e; }); });
      all.forEach((g) => g.remove());
      burst(CX, CY);
      await wait(700);
      await fade(true, 600, '#ffffff');
    }

    // Drag pieces until each is dropped near home (dx, dy close to 0).
    function dragHome(pieces, place, snap, onSnap) {
      return new Promise((res) => {
        let drag = null;
        const parent = pieces[0].g.parentNode;
        pieces.forEach((pc) => {
          pc.g.addEventListener('pointerdown', (e) => {
            if (pc.done) return;
            e.preventDefault();
            const p = svgPt(e);
            drag = { pc, ox: p.x - pc.dx, oy: p.y - pc.dy };
            parent.appendChild(pc.g);
            pc.g.classList.add('drag');
            svg.setPointerCapture(e.pointerId);
          });
        });
        const move = (e) => {
          if (!drag) return;
          const p = svgPt(e), pc = drag.pc;
          pc.dx = p.x - drag.ox; pc.dy = p.y - drag.oy; pc.r *= 0.85;
          place(pc);
        };
        const up = () => {
          if (!drag) return;
          const pc = drag.pc;
          drag = null;
          pc.g.classList.remove('drag');
          if (Math.hypot(pc.dx, pc.dy) < snap) {
            pc.dx = pc.dy = pc.r = 0; pc.done = true; place(pc);
            pc.g.classList.add('done');
            snd.click();
            onSnap(pc);
            if (pieces.every((q) => q.done)) {
              svg.removeEventListener('pointermove', move);
              svg.removeEventListener('pointerup', up);
              svg.removeEventListener('pointercancel', up);
              res();
            }
          }
        };
        svg.addEventListener('pointermove', move);
        svg.addEventListener('pointerup', up);
        svg.addEventListener('pointercancel', up);
      });
    }

    function burst(x, y) {
      const g = sv('g', {}, layer);
      const bits = Array.from({ length: 18 }, (_, i) => ({
        c: sv('circle', { r: rand(5, 11), fill: '#fffdf8', stroke: INK, 'stroke-width': 2 }, g), a: (i / 18) * Math.PI * 2, v: rand(160, 320),
      }));
      tween(700, (e) => {
        bits.forEach((b) => { b.c.setAttribute('cx', f(x + Math.cos(b.a) * b.v * e)); b.c.setAttribute('cy', f(y + Math.sin(b.a) * b.v * e)); b.c.setAttribute('opacity', 1 - e); });
      }, lin).then(() => g.remove());
    }

    async function sceneDoor() {
      clearScene('#ffffff');
      setWeather('snow');
      const door = pic('door.png', 'd8-door');
      // only her footprints lead to the door
      const w = walker(14, true);
      await fade(false, 700);
      await w.to(48, 3, true);
      await clickOn(door, 'tap the door');
      snd.whoosh();
      door.src = ART + 'door-open.png';
      await wait(900);
      await fade(true, 800);
    }

    // In room.webp: where he sits, and where their heads are (percent of the stage).
    const ROOM = { him: [50, 30, 17, 66], herHead: [70, 44], hisHead: [60, 31] };
    async function sceneRoom() {
      clearScene('#ebe7df');
      panel('room.webp', true);
      await fade(false, 800);
      const spot = hotspot(...ROOM.him);
      await clickOn(spot, 'tap him');
      await fade(true, 900, '#ffffff');
    }

    // White Christmas, the first 8 bars: [midi note or null for a rest, beats]
    const SONG = [
      [64, 2], [65, 0.5], [64, 0.5], [63, 0.5], [64, 0.5], [65, 2], [66, 0.5], [67, 1.5],
      [null, 0.5], [69, 0.5], [71, 0.5], [72, 0.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [67, 2],
      [null, 1], [60, 0.5], [62, 0.5], [64, 1], [64, 1], [64, 0.5], [69, 1], [67, 0.5], [60, 1], [60, 1], [60, 0.5], [67, 1],
      [65, 0.5], [64, 2], [65, 0.5], [64, 0.5], [62, 0.5], [60, 0.5], [62, 2], [55, 2],
    ];
    async function sceneNotes() {
      // a plain white room, just the trumpet, playing
      clearScene('#ffffff');
      pic('trumpet.png', 'd8-trumpet');
      const from = [1130, 400];   // the bell, in stage units: notes come out here
      await fade(false, 900, '#ffffff');
      const h = hint('pop the notes');
      await wait(1400);
      h.remove();
      const beat = 60 / 64;   // slow and dreamy
      const t0 = snd.now() + 0.3;
      let t = 0;
      const plan = [];
      for (const [m, b] of SONG) {
        // an octave down: a deep, warm trumpet
        if (m != null) { snd.trumpet(m - 12, t0 + t * beat, b * beat); plan.push({ m, at: t * beat }); }
        t += b;
      }
      const total = t * beat;
      const notesG = sv('g', {}, layer);
      svg.classList.add('live');
      let clock = -0.3;
      const live = [];
      tickers.add((dt) => {
        clock += dt;
        while (plan.length && plan[0].at <= clock) {
          const n = plan.shift();
          const g = sv('g', { class: 'd8-note' }, notesG);
          g.innerHTML = `<circle r="40" fill="#eaf1f6" fill-opacity=".85" stroke="#b5c6d4" stroke-width="3"/>
            <text y="15" text-anchor="middle" font-size="44">${n.m % 2 ? '🎵' : '🎶'}</text>`;
          const o = { g, m: n.m, age: 0, x: from[0], y: from[1], tx: from[0] + rand(-500, 560), ty: from[1] - rand(120, 260), wob: rand(0, 6) };
          live.push(o);
          g.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            if (o.dead) return;
            o.dead = true;
            snd.pop(o.m);
            g.style.pointerEvents = 'none';
            g.innerHTML = '';
            const ring = sv('circle', { r: 30, fill: 'none', stroke: '#b5c6d4', 'stroke-width': 4 }, g);
            tween(400, (e2) => { ring.setAttribute('r', f(30 + e2 * 34)); ring.setAttribute('opacity', 1 - e2); }, lin).then(() => g.remove());
          });
        }
        for (let i = live.length - 1; i >= 0; i--) {
          const o = live[i];
          o.age += dt;
          const e = 1 - Math.pow(1 - Math.min(1, o.age / 4.6), 2);
          o.cx = o.x + (o.tx - o.x) * e + Math.sin(o.age * 2 + o.wob) * 14;
          o.cy = o.y + (o.ty - o.y) * e - o.age * 20;
          const sc = Math.min(1, 0.3 + o.age * 2.2);
          o.g.setAttribute('transform', `translate(${f(o.cx)} ${f(o.cy)}) scale(${o.dead ? 1 : f(sc)})`);
          if (!o.dead && o.age > 4) o.g.setAttribute('opacity', f(Math.max(0, 1 - (o.age - 4) / 0.6)));
          if (o.age > 4.6) { if (!o.dead) o.g.remove(); live.splice(i, 1); }
        }
        if (clock > total + 5) return false;
      });
      await wait((total + 5) * 1000);
      await fade(true, 800, '#f3ebe1');
    }

    async function sceneFloat() {
      clearScene('');
      stage.classList.add('d8-sky');
      for (let i = 0; i < 6; i++) {
        const c = A.el('div', 'd8-cloud');
        c.style.top = rand(5, 85) + '%';
        c.style.animationDuration = rand(9, 16) + 's';
        c.style.animationDelay = -rand(0, 16) + 's';
        pics.appendChild(c);
      }
      const girl = pic('fly.png', 'd8-flyer');
      const me = { x: 72, y: 50 };   // percent of the stage, middle of her
      const put = () => { girl.style.left = me.x + '%'; girl.style.top = me.y + '%'; };
      put();
      await fade(false, 800);
      const ctl = { ty: 50, up: 0, down: 0 };
      const mv = (e) => { const r = stage.getBoundingClientRect(); ctl.ty = ((e.clientY - r.top) / r.height) * 100; };
      const kd = (e) => { if (e.key === 'ArrowUp' || e.key === 'w') { ctl.up = 1; e.preventDefault(); } if (e.key === 'ArrowDown' || e.key === 's') { ctl.down = 1; e.preventDefault(); } };
      const ku = (e) => { if (e.key === 'ArrowUp' || e.key === 'w') ctl.up = 0; if (e.key === 'ArrowDown' || e.key === 's') ctl.down = 0; };
      stage.addEventListener('pointermove', mv);
      stage.addEventListener('pointerdown', mv);
      stage.addEventListener('keydown', kd);
      stage.addEventListener('keyup', ku);
      stage.focus({ preventScroll: true });
      const h = hint('move up and down to dodge');
      await wait(1600);
      h.remove();
      const bar = A.el('div', 'd8-progress');
      bar.innerHTML = '<i></i>';
      html.appendChild(bar);
      for (;;) {
        const ok = await floatRound(girl, me, put, ctl, bar);
        if (ok) break;
        const oh = hint('oops! once more');
        await wait(1300);
        oh.remove();
      }
      bar.remove();
      stage.removeEventListener('pointermove', mv);
      stage.removeEventListener('pointerdown', mv);
      stage.removeEventListener('keydown', kd);
      stage.removeEventListener('keyup', ku);
      // she flies into a wall
      await tween(900, (e) => { me.x = 72 - e * 64; put(); }, (k) => k * k);
      snd.bump();
      stage.classList.add('shake');
      setTimeout(() => stage.classList.remove('shake'), 500);
      await fade(true, 160, '#ffffff');
      // and glides down through the sky, holding the trumpet
      clearScene('');
      pic('glide.png', 'd8-glider');
      await fade(false, 500, '#ffffff');
      await wait(5200);
      await fade(true, 900);
      stage.classList.remove('d8-sky');
    }

    function floatRound(girl, me, put, ctl, bar) {
      return new Promise((res) => {
        const DUR = 20;
        const obs = [];
        let t = 0, spawn = 0.8, over = false, kind = 0;
        tickers.add((dt) => {
          if (over) return false;
          t += dt;
          ctl.ty = clamp(ctl.ty + (ctl.down - ctl.up) * 70 * dt, 14, 86);
          me.y += (clamp(ctl.ty, 14, 86) - me.y) * Math.min(1, dt * 5);
          put();
          girl.style.rotate = f(clamp((ctl.ty - me.y) * 0.4, -8, 8)) + 'deg';
          bar.firstChild.style.width = Math.min(100, (t / DUR) * 100) + '%';
          spawn -= dt;
          if (spawn <= 0 && t < DUR - 1.5) {
            spawn = 1.4 - Math.min(0.2, t * 0.01);
            const e = A.el('div', 'd8-thing', ['📚', '🕒', '😢'][kind++ % 3]);
            pics.appendChild(e);
            obs.push({ e, x: -6, y: rand(10, 90), v: 15 + t * 0.25, spin: rand(-40, 40), a: 0 });
          }
          // her body is roughly an oval around her middle; things are small circles
          const W = stage.clientWidth, H = stage.clientHeight;
          for (let i = obs.length - 1; i >= 0; i--) {
            const o = obs[i];
            o.x += o.v * dt; o.a += o.spin * dt;
            o.e.style.left = o.x + '%'; o.e.style.top = o.y + '%'; o.e.style.rotate = f(o.a) + 'deg';
            const dx = ((o.x - me.x) / 100) * W / (W * 0.09), dy = ((o.y - me.y) / 100) * H / (H * 0.105);
            if (dx * dx + dy * dy < 1) {
              over = true;
              snd.bump();
              stage.classList.add('shake');
              setTimeout(() => stage.classList.remove('shake'), 500);
              setTimeout(() => { obs.forEach((q) => q.e.remove()); if (alive) res(false); }, 700);
              return false;
            }
            if (o.x > 106) { o.e.remove(); obs.splice(i, 1); }
          }
          if (t >= DUR && !obs.length) { over = true; res(true); return false; }
        });
      });
    }

    // The shop window with the McLaren in it.
    function shop(cls) {
      const d = A.el('div', 'd8-shop ' + (cls || ''));
      const im = A.el('img');
      im.src = ART + 'car.png'; im.alt = ''; im.draggable = false;
      d.appendChild(im);
      pics.appendChild(d);
      return d;
    }

    async function sceneCity() {
      clearScene('#1d1b2e');
      setWeather('rain');
      const win = shop('side');
      const her = pic('umbrella.png', 'd8-city');
      const tr = tears(her, [[40, 29], [49, 29]]);
      await fade(false, 1000);
      snd.sad();
      await wait(3200);
      // something lights up: she looks round
      snd.chime();
      win.classList.add('lit');
      await wait(500);
      tr.remove();
      const look = pic('look.png', 'd8-city look d8-in');
      await wait(700);
      her.remove();
      await wait(1800);
      // up close at the window, banging on it
      await fade(true, 400);
      clearScene('#1d1b2e');
      setWeather('rain');
      const win2 = shop('front lit');
      pic('bang.png', 'd8-banger');
      void look;
      await fade(false, 400);
      let on = true;
      (async () => {
        while (on && alive) {
          snd.thud();
          win2.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.006)' }, { transform: 'scale(1)' }], { duration: 220 });
          await wait(460);
        }
      })();
      const spot = hotspot(0, 0, 100, 100);
      await clickOn(spot);
      on = false;
      await fade(true, 500, '#f1dab3');
      await sceneBuild();
      // back outside: she turns around
      clearScene('#1d1b2e');
      setWeather('rain');
      shop('side lit');
      const back = pic('look.png', 'd8-city look');
      await fade(false, 700);
      await wait(1400);
      back.style.transform = 'scaleX(-1)';
      await wait(1600);
      await fade(true, 900);
    }

    // Her McLaren cut into ten blocks: build it back up.
    async function sceneBuild() {
      clearScene('#f1dab3');
      // car.png is 630 x 355; each piece's box in it, from tools/make_door8_art.py
      const BOX = [[432, 0, 630, 136], [286, 6, 438, 126], [240, 88, 415, 219], [75, 132, 193, 288], [520, 90, 628, 258],
        [391, 103, 530, 266], [173, 125, 317, 279], [293, 201, 452, 336], [0, 204, 146, 336], [130, 266, 307, 355]];
      const K = 760 / 630, X0 = 800 - 315 * K, Y0 = 470 - 177.5 * K;
      sv('image', { href: ART + 'car.png', x: X0, y: Y0, width: 630 * K, height: 355 * K, opacity: 0.15 }, layer);
      const TRAY = [[130, 170], [1470, 170], [130, 460], [1470, 460], [130, 750], [1470, 750], [470, 110], [1130, 110], [470, 810], [1130, 810]].sort(() => Math.random() - 0.5);
      const parts = BOX.map(([x1, y1, x2, y2], i) => {
        const x = X0 + x1 * K, y = Y0 + y1 * K, w = (x2 - x1) * K, h = (y2 - y1) * K;
        const g = sv('g', { class: 'd8-piece' }, layer);
        g.innerHTML = `<image href="${ART}car-${i}.png" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
        const pc = { g, cx: x + w / 2, cy: y + h / 2, r: 0 };
        pc.dx = TRAY[i][0] - pc.cx; pc.dy = TRAY[i][1] - pc.cy;
        return pc;
      });
      const place = (pc) => pc.g.setAttribute('transform', `translate(${f(pc.dx)} ${f(pc.dy)})`);
      parts.forEach(place);
      svg.classList.add('live');
      await fade(false, 500);
      const h = hint('build it');
      await dragHome(parts, place, 60, () => {});
      h.remove();
      snd.chime();
      await wait(1800);
      await fade(true, 800);
    }

    // Back in the sitting room: she cries alone on the couch, and the phone rings.
    async function sceneEnd() {
      clearScene('#e0dad3');
      panel('couch.webp', true);
      await fade(false, 1200);
      snd.sad();
      await wait(3200);
      // the phone, on the couch beside her
      const phone = A.el('img', 'd8-phonepic');
      phone.src = ART + 'phone.png'; phone.alt = ''; phone.draggable = false;
      html.appendChild(phone);
      let buzz = true;
      (async () => { while (buzz && alive) { snd.buzz(); await wait(1200); } })();
      await clickOn(phone, 'answer it');
      buzz = false;
      phone.remove();
      // she picks up: their messages
      const chat = A.el('div', 'd8-chat');
      chat.innerHTML = '<div class="d8-chat-top">Coby</div><div class="d8-chat-list"></div>';
      html.appendChild(chat);
      const list = chat.querySelector('.d8-chat-list');
      await wait(700);
      for (const [who, text] of THREAD) {
        const dots = A.el('div', 'd8-msg ' + who + ' typing', '• • •');
        list.appendChild(dots);
        list.scrollTop = list.scrollHeight;
        await wait(1400 + Math.min(2600, text.length * 30));
        dots.remove();
        list.appendChild(A.el('div', 'd8-msg ' + who, text));
        list.scrollTop = list.scrollHeight;
        snd.pop(who === 'him' ? 72 : 79);
        await wait(1800 + text.length * 45);
      }
      await wait(1800);
      const again = A.el('button', 'd8-btn', 'back to the calendar');
      again.type = 'button';
      again.addEventListener('click', () => A.close());
      html.appendChild(again);
    }
    // The texts at the end. 'him' comes in on the left, 'her' goes out on the right.
    const THREAD = [
      ['him', 'i miss you'],
      ['her', 'i miss you too... i saw a few things that reminded me of you today'],
      ['him', 'oh?'],
      ['her', 'i imagined you were next to me, i heard a trumpet in a song, i saw a mclaren toy in a shop when walking from school. i see pieces of you'],
      ['him', "i'll see you so soon"],
      ['her', 'i miss you'],
    ];
    function hearts() {
      for (let i = 0; i < 14; i++) {
        const h = A.el('div', 'd8-heart', '♥');
        h.style.left = rand(30, 70) + '%';
        h.style.animationDelay = rand(0, 2.5) + 's';
        h.style.fontSize = rand(1.6, 3.2) + 'cqw';
        html.appendChild(h);
      }
    }

    /* ---------- run ---------- */
    const ORDER = ['walk', 'map', 'puzzle', 'door', 'room', 'notes', 'float', 'city', 'end'];
    const SCENES = { walk: sceneWalk, map: sceneMap, puzzle: scenePuzzle, door: sceneDoor, room: sceneRoom, notes: sceneNotes, float: sceneFloat, city: sceneCity, end: sceneEnd };
    raf = requestAnimationFrame(frame);
    (async () => {
      let i = ORDER.indexOf(jump);
      if (i < 0) i = 0;
      if (jump === 'build') { await sceneBuild(); i = ORDER.indexOf('end'); }
      for (; i < ORDER.length && alive; i++) await SCENES[ORDER[i]]();
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      tickers.clear();
      snd.close();
    };
  },
});
