/* Day 5: Parky & Habbi's birthday story, played full screen. Esc comes back here. */
Advent.day(5, {
  title: 'Day 5 · Parky & Habbi’s Birthday',
  mount(root, A) {
    const card = A.el('div', 'player-card');
    const img = A.el('img');
    img.src = 'assets/background.jpg';
    img.alt = '';
    const play = A.el('button', 'play-big', '▶');
    play.type = 'button';
    play.setAttribute('aria-label', 'Play the birthday story full screen');
    card.append(img, play, A.el('div', 'note', 'press Esc any time to come back to the calendar'));
    root.appendChild(card);

    let cinema = null;

    function stop() {
      if (!cinema) return;
      const c = cinema;
      cinema = null;
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      c.remove();
      A.close();
    }

    function onFs() { if (!document.fullscreenElement) stop(); }

    play.addEventListener('click', () => {
      cinema = A.el('div');
      cinema.id = 'cinema';
      const frame = document.createElement('iframe');
      frame.src = 'birthday.html?v=' + Date.now();
      frame.allow = 'fullscreen; autoplay';
      cinema.append(frame, A.el('div', 'esc', 'Esc to exit'));
      document.body.appendChild(cinema);
      frame.addEventListener('load', () => {
        frame.contentWindow.focus();
        // Same page origin, so we can hear Esc pressed inside the story too.
        frame.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
      });
      cinema.requestFullscreen?.().then(() => {
        document.addEventListener('fullscreenchange', onFs);
      }).catch(() => { /* full screen refused: the overlay still fills the window */ });
    });

    const onKey = (e) => { if (e.key === 'Escape' && cinema) stop(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (cinema) { const c = cinema; cinema = null; c.remove(); }
    };
  },
});
