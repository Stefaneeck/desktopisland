// Company on a swim: very rarely something in the sea takes an interest in him while he is out there.
// A shark that stalks him back to the beach, dolphins that circle him, a sea turtle that swims a lap with
// him, a manta gliding underneath, a jellyfish that stings, a school of fish swirling round him.
// Pure logic: CW.mateLogic. The animals and the scenes (called from the swim in water.js): CW.mates.
window.CW = window.CW || {};
CW.mateLogic = (function () {
  const CHANCE = 0.05; // per swim; he swims on about half the days, so once every month or two
  const KINDS = [['dolphins', 25], ['turtle', 25], ['fish', 20], ['manta', 12], ['jelly', 10], ['shark', 8]];
  const IDS = KINDS.map((k) => k[0]);
  // Who turns up on this swim, or null. forced: a kind (preview) or 'any'.
  function roll(rnd, forced) {
    rnd = rnd || Math.random;
    if (forced && IDS.includes(forced)) return forced;
    if (!forced && !(rnd() < CHANCE)) return null;
    const total = KINDS.reduce((a, k) => a + k[1], 0);
    let r = rnd() * total;
    for (const [id, w] of KINDS) { r -= w; if (r < 0) return id; }
    return IDS[0];
  }
  return { CHANCE, KINDS, IDS, roll };
})();

CW.mates = (function () {
  const M = { cur: null, update() {}, draw() {} };
  if (!CW.brain) return M; // the tests load only the logic
  const L = CW.mateLogic, B = CW.brain, g = CW.gfx;
  const { wait, say, rnd, pick } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx;
  const toward = (cur, to, step) => (Math.abs(to - cur) <= step ? to : cur + Math.sign(to - cur) * step);
  const journal = (id, x) => { if (CW.journal) CW.journal.add('swim', x, { id }); };

  M.roll = () => L.roll(Math.random, CW.stats.q && CW.stats.q.get('mate'));

  // ---- the scenes ------------------------------------------------------------------------------
  // ctx: {side (+1: the sea is to the right), shore (x of the water's edge), wl, swimTo(x), stroke(t)}.
  // Returns {end: true, after} when he has to get out of the water now.
  M.encounter = function* (kind, ctx) {
    const guy = G(), { side, shore, wl, stroke } = ctx;
    const tread = (t) => { guy.bed = wl + 3; guy.setPose('swim', { a1s: 165 + Math.sin(t * 5) * 18, a2s: 140 - Math.sin(t * 5) * 18, head: -55 }); };
    const m = (M.cur = { kind, t: 0, x: guy.x + side * 32, dir: -side, leaving: false, fade: 1 });
    try {
      if (kind === 'shark') {
        // The fin comes in from deeper water and closes in...
        yield* wait(rnd(6, 9), (t, dt) => { m.t = t; m.x = toward(m.x, guy.x + side * 12, 5 * dt); m.dir = Math.sign(guy.x - m.x) || m.dir; stroke(t * 0.6); guy.bed = wl + 3; });
        guy.face = side;
        say('UH OH...', 1.4);
        yield* wait(1.4, (t) => tread(t));
        say('SHARK!', 1.2);
        // ...and follows him all the way back.
        yield* wait(40, (t, dt) => {
          m.t += dt; guy.x = toward(guy.x, shore, 13 * dt); guy.face = -side; guy.bed = wl + 3; stroke(t * 1.8);
          m.x = toward(m.x, guy.x + side * 9, 11 * dt); m.dir = -side;
          if (Math.random() < 0.25) FX().splash(guy.x + side * 2, wl, 1);
          if (Math.abs(guy.x - shore) < 0.5) return false;
        });
        journal('shark', 'Went for a swim and a shark followed me all the way back to the beach. Never swum so fast in my life.');
        return { end: true, after: pick(['NOPE. NOPE. NOPE.', 'NOT TODAY SHARK', 'TOO CLOSE!']) };
      }
      if (kind === 'jelly') {
        m.x = guy.x + side * 14;
        yield* wait(rnd(6, 9), (t, dt) => { m.t = t; m.x = toward(m.x, guy.x + side * 2, 2.2 * dt); stroke(t * 0.5); guy.bed = wl + 3; if (Math.abs(m.x - guy.x) < 3) return false; });
        say('OW! OW! OW!', 1.6);
        FX().splash(guy.x, wl, 4);
        yield* wait(1.2, (t) => { guy.bed = wl + 3; guy.setPose('swim', { a1s: 170 + Math.sin(t * 30) * 30, a2s: 100, head: -50 }); });
        yield* wait(40, (t, dt) => { m.t += dt; guy.x = toward(guy.x, shore, 10 * dt); guy.face = -side; guy.bed = wl + 3; stroke(t * 1.5); if (Math.random() < 0.01) say('OW', 0.8); if (Math.abs(guy.x - shore) < 0.5) return false; });
        journal('jelly', 'Got stung by a jellyfish while swimming. Said OW all the way back to the beach.');
        return { end: true, after: pick(['STUPID JELLYFISH', 'THAT STINGS!', 'OW. OW.']) };
      }
      if (kind === 'dolphins') {
        m.n = 2 + Math.floor(Math.random() * 2); m.leaps = 0;
        say('DOLPHINS!', 1.6);
        let leaps = 0, k = 0;
        yield* wait(rnd(18, 28), (t) => {
          m.t = t; m.cx = guy.x; tread(t);
          if (m.leaps !== leaps) { leaps = m.leaps; if (t > k) { k = t + 4; say(pick(['WHEEE!', 'HA HA!', 'SHOW OFFS!', 'AGAIN!']), 1.2); } }
        });
        say(pick(['BYE GUYS!', 'COME BACK SOON!']), 1.6);
        journal('dolphins', 'Dolphins swam circles around me while I was in the water. Best swim of my life.');
        return null;
      }
      if (kind === 'turtle') {
        yield* wait(rnd(5, 7), (t, dt) => { m.t = t; m.x = toward(m.x, guy.x + side * 11, 6 * dt); m.dir = Math.sign(guy.x - m.x) || m.dir; tread(t); });
        say(pick(['A TURTLE! HELLO!', 'HELLO THERE!']), 1.6);
        // A lap together: in toward the beach and back out, the turtle at his side.
        const a = shore + side * 8, z = shore + side * rnd(18, 26);
        for (const tx of [a, z, a]) {
          yield* wait(20, (t, dt) => {
            m.t += dt; guy.x = toward(guy.x, tx, 5 * dt); guy.face = Math.sign(tx - guy.x) || guy.face; guy.bed = wl + 3; stroke(t);
            m.x = toward(m.x, guy.x + guy.face * 11, 6.5 * dt); m.dir = guy.face;
            if (Math.abs(guy.x - tx) < 0.5) return false;
          });
        }
        say(pick(['IT WON!', 'SEE YOU AROUND!', 'FASTER THAN ME']), 1.6);
        journal('turtle', 'A sea turtle swam a lap with me. It won.');
        return null;
      }
      if (kind === 'manta') {
        // A big shadow glides underneath while he floats, then it leaps a bit further on.
        m.x = guy.x + side * 30;
        yield* wait(rnd(9, 12), (t, dt) => { m.t = t; m.x -= side * 6.5 * dt; m.dir = -side; guy.bed = wl + 2; guy.setPose('sunbathe', { a1s: 165, a1e: 115, a2s: 155, a2e: 115, head: -10 }); if (t > 3 && t < 3.2) say('WHOA... HUGE', 1.6); });
        m.leap = 0;
        yield* wait(1.6, (t) => { m.leap = t / 1.6; tread(t); });
        m.leap = null;
        FX().splash(m.x, wl, 6);
        say(pick(['SHOW OFF!', 'WOW!']), 1.4);
        journal('manta', 'A manta ray glided right underneath me while I was floating. Then it jumped out of the water. Show off.');
        return null;
      }
      // A school of little fish swirls round him.
      m.cx = guy.x;
      say('FISH!', 1.2);
      yield* wait(rnd(12, 18), (t) => { m.t = t; m.cx = guy.x; tread(t); if (t > 4 && t < 4.2) say(pick(['IT TICKLES!', 'HI FISHIES!']), 1.4); });
      journal('fish', 'A school of little silver fish swirled all around me while I was swimming. It tickled.');
      return null;
    } finally {
      // Whatever it is swims off on its own.
      m.leaving = true; m.dir = side; m.leap = null;
    }
  };

  M.update = function (dt) {
    const m = M.cur;
    if (!m || !m.leaving) return;
    m.t += dt; m.fade -= dt / 8;
    if (m.x != null) m.x += m.dir * 8 * dt;
    if (m.cx != null) m.cx += m.dir * 6 * dt;
    if (m.fade <= 0) M.cur = null;
  };

  // ---- drawing (after the swimmer and the water in front of him) ---------------------------------
  const FIN = ['...k', '..kk', '.kkk', 'kkkk'];
  const DOLPHIN = ['.....d.....', '...ddddd...', '.dddddddkd.', 'd..bbbbb...'];
  const TURTLE = ['..ssss...', '.sSSSSshh', 'sssssss.k'];
  const MANTA = ['....d....', '.ddddddd.', 'dd.....dd'];
  const JELLY = ['.ppp.', 'pPPPp'];
  // Above the water line solid, below it a faint shape in the water.
  function put(rows, x, y, pal, flip, wl, a) {
    const w = rows[0].length;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const c = pal[rows[j][i]];
      if (!c) continue;
      const xx = Math.round(flip ? x + (w - 1 - i) : x + i), yy = Math.round(y + j);
      if (yy <= wl) { if (a >= 1) g.px(xx, yy, g.lit(c)); else g.blend(xx, yy, g.unpack(g.lit(c)), a); }
      else if (yy < wl + 5) g.blend(xx, yy, g.unpack(g.lit(c)), 0.28 * a);
    }
  }
  const shadow = (x, y, w, h, a) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i - w / 2) ** 2 / (w * w / 4) + (j - h / 2) ** 2 / (h * h / 4) <= 1) g.blend(Math.round(x - w / 2 + i), Math.round(y + j), [16, 32, 52], a); };

  M.draw = function (env) {
    const m = M.cur;
    if (!m) return;
    const wl = Math.round(W().wl), a = Math.max(0, Math.min(1, m.fade)), t = env.t;
    if (m.kind === 'shark') {
      shadow(m.x, wl + 2, 16, 3, 0.35 * a);
      put(FIN, m.x - 2, wl - 3 + (Math.sin(t * 2) > 0.7 ? 1 : 0), { k: [70, 82, 96] }, m.dir < 0, wl, a);
      if (Math.sin(t * 9) > 0.6) g.blend(Math.round(m.x + m.dir * 3), wl, [230, 240, 250], 0.6 * a);
    } else if (m.kind === 'jelly') {
      const y = wl - 1 + (Math.sin(t * 1.5) > 0 ? 1 : 0);
      put(JELLY, m.x - 2, y, { p: [236, 150, 200], P: [250, 200, 230] }, false, wl, 0.85 * a);
      for (let i = 0; i < 3; i++) for (let j = 1; j < 5; j++) g.blend(Math.round(m.x - 1 + i + Math.sin(t * 2 + j + i) * 0.6), wl + j, [236, 160, 210], 0.3 * a);
    } else if (m.kind === 'turtle') {
      const bob = Math.sin(t * 2) > 0.3 ? 0 : 1;
      shadow(m.x, wl + 1, 10, 3, 0.25 * a);
      put(TURTLE, m.x - 4, wl - 1 + bob, { s: [96, 120, 64], S: [132, 150, 80], h: [150, 160, 110], k: [30, 30, 24] }, m.dir < 0, wl, a);
    } else if (m.kind === 'manta') {
      if (m.leap != null) {
        const h = Math.sin(Math.PI * m.leap) * 9;
        put(MANTA, m.x - 4, wl - 3 - h, { d: [52, 58, 74] }, m.dir < 0, wl + 99, 1);
      } else shadow(m.x, wl + 3, 18, 4, 0.55 * a);
    } else if (m.kind === 'dolphins') {
      for (let i = 0; i < m.n; i++) {
        const ang = m.t * 1.1 + i * (6.28 / m.n), x = m.cx + Math.cos(ang) * (11 + i * 2), dir = -Math.sin(ang) > 0 ? 1 : -1;
        const up = Math.cos(ang * 3 + i) > -0.3, leapPh = ((m.t + i * 2.3) % 6.5) / 1.2;
        if (leapPh < 1) {
          if (leapPh > 0.95 && !m.leapLock) { m.leaps++; m.leapLock = true; } else if (leapPh < 0.9) m.leapLock = false;
          put(DOLPHIN, x - 5, wl - 3 - Math.sin(Math.PI * leapPh) * 7, { d: [92, 112, 136], b: [196, 204, 214], k: [24, 28, 36] }, dir < 0, wl + 99, a);
        } else if (up) put(DOLPHIN, x - 5, wl - 2, { d: [92, 112, 136], b: [196, 204, 214], k: [24, 28, 36] }, dir < 0, wl, a);
        else shadow(x, wl + 2, 11, 3, 0.5 * a);
      }
    } else if (m.kind === 'fish') {
      for (let i = 0; i < 14; i++) {
        const ang = m.t * (1.6 + (i % 3) * 0.3) + i * 0.45, x = m.cx + Math.cos(ang) * (5 + (i % 4) * 2.2), y = wl + 2 + ((i * 7) % 4) + Math.sin(ang * 2) * 0.8;
        g.blend(Math.round(x), Math.round(y), [220, 230, 240], 0.55 * a);
        if (i === Math.floor(m.t * 2) % 14 && Math.sin(m.t * 7) > 0.8) g.blend(Math.round(x), wl - 1, [230, 240, 250], 0.8 * a);
      }
    }
  };
  return M;
})();
