// Halloween and Easter on the island. In the last week of October he carves a coconut into a lantern
// that flickers by the hut at night, and bats come out at dusk. At Easter there are no eggs, so he
// paints pebbles, hides them, forgets where, and goes on a hunt. (The dates are in mapping.season.)
window.CW = window.CW || {};
CW.holiday = (function () {
  const H = { carving: false, update() {}, draw() {}, drawFront() {} };
  if (!CW.brain) return H; // the tests load only the logic
  const B = CW.brain, A = B.A, g = CW.gfx;
  const { hold, walkTo, say, rnd, pick } = B.h;
  const W = () => CW.world, G = () => CW.guy;
  const state = () => { const s = W().saved; return s ? s.holiday || (s.holiday = {}) : {}; };
  const year = (e) => (e.now || new Date()).getFullYear();
  const flicker = (t) => Math.min(1, 0.78 + 0.1 * Math.sin(t * 7.3) + 0.07 * Math.sin(t * 12.9 + 2) + 0.05 * Math.sin(t * 23.1 + 3));
  const journal = (x) => { if (CW.journal) CW.journal.add('holiday', x, {}); };
  const EGG = [[236, 120, 160], [120, 190, 236], [250, 214, 80], [140, 210, 120], [200, 150, 236]];

  // Lantern and egg basket: under the hut window, or by the fire if there is no hut yet.
  H.spotX = () => {
    const S = CW.structures, h = S && S.sites.hut, n = S && S.st ? S.st.st.hut : 0;
    return h && n >= 6 && !h.flooded ? h.x + 9 : Math.round(W().fire.x - 8);
  };
  // Carved this year (preview: ?carved, without touching the save).
  const carved = (e) => state().carved === year(e) || !!(CW.stats.q && CW.stats.q.has('carved'));
  const eggsOf = (e) => { const s = state(); return s.eggs && s.eggs.year === year(e) ? s.eggs : null; };

  // ---- drawing -----------------------------------------------------------------------------------
  function drawLantern(env, carved) {
    const x = H.spotX(), y = W().groundY(x), k = flicker(env.t);
    const face = !carved ? g.lit([120, 80, 46]) : env.dark > 0.2 ? g.pack(g.mix([200, 90, 20], [255, 200, 90], k)) : g.lit([58, 36, 20]);
    const b = g.lit([120, 80, 46]), d = g.lit([84, 56, 32]);
    ['.bbb.', 'bebeb', 'bbbbb', 'bmmmd', '.ddd.'].forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch !== '.') g.px(x - 2 + i, y - 4 + j, ch === 'b' ? b : ch === 'd' ? d : face);
    }));
  }
  function drawBats(env) {
    const cr = CW.island.crown;
    if (!cr) return;
    const c = g.pack([22, 16, 28]);
    for (let i = 0; i < 3; i++) {
      const a = env.t * (0.9 + i * 0.23) + i * 2.1;
      const x = Math.round(cr.x + Math.cos(a) * (14 + i * 6) + Math.sin(a * 2.3) * 3), y = Math.round(cr.y - 10 - i * 4 + Math.sin(a * 1.7) * 5);
      const up = Math.sin(env.t * 14 + i * 3) > 0;
      g.px(x, y, c);
      for (const s of [-1, 1]) { g.px(x + s, y - (up ? 1 : 0), c); g.px(x + 2 * s, y + (up ? -1 : 1), c); }
    }
  }
  function drawEgg(x, ci, buried) {
    const y = W().groundY(x), c = g.lit(EGG[ci % 5]), hi = g.lit(g.mix(EGG[ci % 5], [255, 255, 255], 0.5));
    if (!buried) g.px(x, y - 3, c);
    g.px(x, y - 2, hi); g.px(x + 1, y - 2, c);
    g.px(x, y - 1, c); g.px(x + 1, y - 1, c);
  }

  H.draw = function (env) {
    if (!env.now) return;
    if (env.season.halloween && (carved(env) || H.carving)) drawLantern(env, carved(env));
    if (env.season.halloween && env.dark > 0.15) drawBats(env);
    const e = eggsOf(env);
    if (e && env.season.easter) {
      for (const x of e.spots) drawEgg(x, x, true);
      for (let i = 0; i < e.found; i++) drawEgg(H.spotX() - 4 + i * 3, i, false);
    }
  };
  H.drawFront = function (env) {
    if (!env.now || !env.season.halloween || !carved(env) || env.dark < 0.2) return;
    const x = H.spotX(), k = flicker(env.t);
    g.glow(x, W().groundY(x) - 2, 6 + 2 * k, [255, 150, 50], (0.12 + 0.1 * k) * Math.min(1, env.dark * 1.5));
  };

  // ---- Halloween: carving ----------------------------------------------------------------------
  A.carve = function* () {
    const w = W(), guy = G(), env = CW.env, s = state(), x = H.spotX();
    try {
      say(pick(['HALLOWEEN! I NEED A PUMPKIN', 'NO PUMPKINS HERE...']), 2);
      yield* hold('stand', 1.5, null, { head: -6 });
      say('A COCONUT WILL DO', 1.8);
      yield* walkTo(x + 5);
      guy.face = -1; H.carving = true;
      yield* hold('crouch', rnd(7, 10), (t) => {
        guy.target.a1s = 80 + Math.sin(t * 12) * 18;
        if (Math.random() < 0.06) CW.fx.puff(x, w.groundY(x) - 3, [236, 230, 214], 1);
      });
      s.carved = year(env); w.persist();
      say(pick(['SPOOKY!', 'BOO!', 'SCARY. VERY SCARY.']), 1.8);
      yield* hold('stand', 1.5, null, { head: -8 });
      journal('Carved a face into a coconut for Halloween. Scariest thing on the island. Apart from the shark.');
    } finally { H.carving = false; }
  };
  B.addCalm('carve', 3, (e) => (e.season.halloween && e.now && !carved(e) && e.dark < 0.4 ? 50 : 0), 1);

  // ---- Easter: painting, hiding, hunting -------------------------------------------------------
  A.eggs = function* () {
    const w = W(), guy = G(), env = CW.env, s = state();
    say('NO EGGS ON THIS ISLAND...', 2);
    yield* hold('stand', 1.5, null, { head: -6 });
    say('PEBBLES WILL DO!', 1.8);
    yield* walkTo(Math.round(w.fire.x + 10));
    yield* hold('sit', rnd(7, 10), (t) => {
      guy.target.a1s = 100 + Math.sin(t * 8) * 20; guy.target.head = -12;
      if (Math.random() < 0.05) CW.fx.puff(guy.x + guy.face * 4, w.groundY(guy.x) - 3, EGG[Math.floor(t * 3) % 5], 1);
    });
    say('A BIT OF COLOUR', 1.6);
    const left = w.shoreL + 10, right = w.shoreR - 10, spots = [];
    for (let i = 0; i < 4; i++) spots.push(Math.round(left + ((right - left) * (i + 0.2 + Math.random() * 0.6)) / 4));
    spots.sort(() => Math.random() - 0.5);
    const e = (s.eggs = { year: year(env), spots: [], found: 0, hidAt: env.now.getTime() });
    for (const x of spots) {
      yield* walkTo(x + (guy.x < x ? -3 : 3));
      guy.face = x < guy.x ? -1 : 1;
      yield* hold('crouch', rnd(1, 1.6));
      e.spots.push(x); w.persist();
    }
    say(pick(['NO PEEKING!', 'HIDDEN. PERFECTLY.']), 1.8);
    yield* hold('stand', 1.5);
    journal('No eggs on this island, so I painted pebbles and hid them. Very cleverly. Too cleverly maybe.');
  };
  A.egghunt = function* () {
    const w = W(), guy = G(), e = eggsOf(CW.env);
    if (!e || !e.spots.length) return;
    say('NOW WHERE DID I PUT THEM?', 2.2);
    yield* hold('scratch', 2);
    if (!e.found) {
      yield* walkTo(Math.round(w.shoreL + 12 + Math.random() * (w.shoreR - w.shoreL - 24)));
      yield* hold('crouch', 1.2);
      say(pick(['NOT HERE', 'HMM. NO.']), 1.4);
      yield* hold('stand', 0.8);
    }
    while (e.spots.length) {
      let best = 0;
      e.spots.forEach((x, i) => { if (Math.abs(x - guy.x) < Math.abs(e.spots[best] - guy.x)) best = i; });
      const x = e.spots[best];
      yield* walkTo(x + (guy.x < x ? -3 : 3));
      guy.face = x < guy.x ? -1 : 1;
      yield* hold('crouch', 1.2);
      e.spots.splice(best, 1); e.found++; w.persist();
      say(e.spots.length ? pick(['FOUND ONE!', 'THERE YOU ARE!', 'ANOTHER ONE!']) : 'ALL OF THEM!', 1.5);
      yield* hold('cheer', e.spots.length ? 1 : 2);
    }
    say('I AM REALLY GOOD AT THIS', 2);
    yield* hold('stand', 1.5);
    journal('Easter egg hunt: found every one of my own eggs. Still undefeated.');
  };
  B.addCalm('eggs', 3, (e) => (e.season.easter && e.now && !eggsOf(e) && e.dark < 0.3 ? 50 : 0), 1);
  B.addCalm('egghunt', 3, (e) => { const x = e.now && eggsOf(e); return x && x.spots.length && e.dark < 0.4 && e.now - x.hidAt > 20 * 60e3 ? 40 : 0; }, 1);

  return H;
})();
