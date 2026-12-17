// Going in the water: a swim now and then (never far out, not every day), and a shark that sometimes hangs
// about for the best part of a day after a fishing mishap. It shows its fin off the shore on his side of the
// island for a few minutes, goes under, comes back; while it is around he stays out of the water.
// Pure logic: CW.sharkLogic. The fin, the swim and his reactions: CW.shark.
window.CW = window.CW || {};
CW.sharkLogic = (function () {
  // The chance that a mishap brings the shark for a day: a fish that got away, a reef shark he let go, a
  // raft trip that ended with a shark. Never again within COOL_DAYS of the last time.
  const CHANCE = { lost: 0.04, reefshark: 0.15, raft: 0.25 };
  const HOURS = [16, 30], COOL_DAYS = 10;
  const num = (v) => (Number.isFinite(v) ? v : 0);

  // seen: it showed itself this time (the logbook says so); told: the line that it left is written.
  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    return { since: num(o.since), until: num(o.until), next: num(o.next), seen: !!o.seen, told: o.told !== false };
  }
  const active = (st, now) => now >= st.since && now < st.until;
  function start(st, now, rnd) {
    rnd = rnd || Math.random;
    st.since = now;
    st.until = now + (HOURS[0] + rnd() * (HOURS[1] - HOURS[0])) * 3600e3;
    st.next = st.until + COOL_DAYS * 86400e3;
    st.seen = false; st.told = false;
  }
  // A mishap: maybe it starts stalking him. True if it did.
  function maybeStart(st, why, now, rnd) {
    rnd = rnd || Math.random;
    if (active(st, now) || now < st.next) return false;
    if (!(rnd() < (CHANCE[why] || 0))) return false;
    start(st, now, rnd);
    return true;
  }
  // It has just gone: time for its line in the logbook (once).
  const justLeft = (st, now) => !st.told && st.until > 0 && now >= st.until;

  return { CHANCE, HOURS, COOL_DAYS, normalize, active, start, maybeStart, justLeft };
})();

(function () {
  if (!CW.brain) return; // the tests load only the logic
  const K = CW.sharkLogic, B = CW.brain, A = B.A;
  const { wait, hold, walkTo, headY, say, rnd, pick, log } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures, g = CW.gfx;
  const JW = (k, x, d) => (CW.journal ? CW.journal.add(k, x, d) : null);
  const toward = (cur, to, step) => (Math.abs(to - cur) <= step ? to : cur + Math.sign(to - cur) * step);

  // ---- the shark ------------------------------------------------------------------------------------
  // fin.up: showing (else under water, waiting to come back). target: an x it rushes to (a fish on his line).
  const fin = { x: null, y: 0, dir: 1, vis: 0, up: false, timer: 0, ph: 0, glared: false, target: null };
  const SH = { fin, count: 0 };
  CW.shark = SH;
  const state = () => S() && S().shark;
  SH.active = () => { const s = state(); return !!(s && CW.env && CW.env.now && K.active(s, CW.env.now.getTime())); };
  SH.visible = () => fin.x != null && fin.vis > 0.6;

  SH.mishap = function (why) {
    const s = state();
    if (!s || !CW.env || !CW.env.now || !K.maybeStart(s, why, CW.env.now.getTime())) return false;
    S().save();
    log('shark: stays around for a day (' + why + ')');
    fin.up = false; fin.timer = rnd(30, 90); SH.count = 0;
    return true;
  };
  // It takes the fish off his line: up at once and straight for the bobber.
  SH.snatch = function (x) {
    const w = W();
    if (fin.x == null) { const side = x >= w.cx ? 1 : -1; fin.x = x + side * 30; }
    fin.up = true; fin.timer = Math.max(fin.timer, 60); fin.target = x;
  };

  let forced = false;
  SH.update = function (dt, env) {
    const s = state(), w = W(), guy = G();
    if (!s || !env.now) return;
    const now = env.now.getTime();
    // Preview: ?stalker - it is here now and shows itself in a few seconds.
    if (!forced && CW.stats.q && CW.stats.q.has('stalker')) { forced = true; K.start(s, now); fin.timer = 3; }
    if (K.justLeft(s, now)) {
      s.told = true; S().save();
      if (s.seen) JW('shark', pick(['The shark is gone. I think. I will give it another day before I swim.', 'No sign of the shark today. It must have found easier fish.']), { ev: 'gone' });
      log('shark: gone');
    }
    const on = K.active(s, now) && env.dark < 0.5 && env.storm < 0.8;
    fin.timer -= dt;
    if (!on) fin.up = false;
    else if (fin.timer <= 0) {
      // A few minutes showing, then half an hour to an hour under water.
      fin.up = !fin.up;
      fin.timer = fin.up ? rnd(150, 360) : rnd(1200, 3600);
      if (fin.up) { fin.glared = false; const side = guy.x >= w.cx ? 1 : -1; fin.x = w.cx + side * (w.visHalf + 80); fin.dir = -side; }
    }
    fin.vis += ((fin.up ? 1 : 0) - fin.vis) * (1 - Math.exp(-dt / 1.2));
    if (!fin.up && fin.vis < 0.03) { fin.x = null; fin.target = null; return; }
    if (fin.x == null) return;
    // It patrols off the shore on his side of the island, closer while he is at the water's edge.
    const side = guy.x >= w.cx ? 1 : -1, shore = side > 0 ? w.shoreR : w.shoreL;
    const close = Math.abs(guy.x - shore) < 14;
    fin.ph += dt * 0.45;
    const tx = fin.target != null ? fin.target : shore + side * (close ? 15 : 26) + Math.sin(fin.ph) * 9;
    const nx = toward(fin.x, tx, (fin.target != null ? 16 : 6) * dt);
    if (Math.abs(nx - fin.x) > 0.02) fin.dir = nx > fin.x ? 1 : -1;
    fin.x = nx;
    fin.y = Math.round(w.wl) + 4 + Math.round(Math.sin(fin.ph * 1.7) * 1.2);
    if (fin.up && SH.visible() && !s.seen) {
      s.seen = true; S().save();
      JW('shark', 'A shark is circling the island. It looks at me the way I look at fish.', { ev: 'came' });
    }
  };

  const FIN = ['...x..', '..xx..', '..xxx.', '.xxxx.', '.xxxxx', 'xxxxxx'];
  SH.draw = function () {
    if (fin.x == null || fin.vis < 0.05) return;
    const h = Math.max(1, Math.round(FIN.length * Math.min(1, fin.vis * 1.15)));
    const x = Math.round(fin.x), y = fin.y, c = g.lit([66, 76, 90]);
    g.sprite(FIN.slice(0, h), x - 2, y - h + 1, { x: c }, fin.dir < 0);
    for (let i = 1; i <= 4; i++) g.blend(x - fin.dir * (2 + i), y + 1, [230, 240, 250], 0.55 * fin.vis * (1 - i / 5));
    g.blend(x + fin.dir * 3, y + 1, [230, 240, 250], 0.5 * fin.vis);
  };

  // Each time it shows he notices: half the time he just sits where he is and keeps an eye on it; else he
  // goes to the shore and shouts at it, and sometimes throws a shell so it goes under for a while.
  A.glare = function* () {
    const guy = G(), w = W();
    if (!SH.visible()) return;
    fin.glared = true;
    const side = fin.x >= w.cx ? 1 : -1;
    if (Math.random() < 0.5) {
      guy.face = side;
      yield* hold('sit', 1.2, null, { head: 4 });
      say(SH.count ? pick(['STILL THERE...', 'I SEE YOU', 'HMPF']) : pick(['IS THAT A SHARK?', 'UH OH']), 1.8);
      let next = rnd(8, 14);
      yield* hold('sit', rnd(20, 40), (t) => {
        guy.face = fin.x != null && fin.x < guy.x ? -1 : 1; guy.target.head = -2 + Math.sin(t * 0.7) * 3;
        if (t > next) { next = t + rnd(10, 16); if (Math.random() < 0.5) say(pick(['...', 'GO AWAY', 'NOT GOING IN TODAY']), 1.4); }
        if (!SH.visible()) return false;
      }, { a1s: 40, a1e: 60, a2s: 30, a2e: 60 });
      SH.count++;
      return;
    }
    yield* walkTo(side > 0 ? w.shoreR - 2 : w.shoreL + 2, { speed: 16 });
    guy.face = side;
    say(SH.count ? pick(['YOU AGAIN!', 'STILL HERE?', 'THE SHARK!']) : 'SHARK!', 1.4);
    yield* hold('stand', 1.4, null, { lean: -12, head: -4, a1s: 40, a2s: -20 });
    say(pick(['GO AWAY!', 'SHOO!', 'NOT TODAY', 'I SEE YOU', 'FIND YOUR OWN FISH']), 1.8);
    yield* hold('stand', 2.2, (t) => { guy.target.a1s = 150 + Math.sin(t * 16) * 14; guy.target.a1e = 60; }, { lean: 6 });
    if (SH.visible() && Math.random() < 0.4) {
      yield* hold('stand', 0.6, null, { a1s: 200, a1e: 20, lean: -6 });
      const J = guy.joints(), x0 = J.h1[0], y0 = J.h1[1], x1 = fin.x, wl = Math.round(w.wl);
      const shell = { x: x0, y: y0 };
      B.props.shell = { front: true, draw: () => g.px(Math.round(shell.x), Math.round(shell.y), g.lit([236, 200, 196])) };
      try {
        yield* wait(0.9, (t) => { const u = Math.min(1, t / 0.9); shell.x = x0 + (x1 - x0) * u; shell.y = y0 + (wl - y0) * u - Math.sin(Math.PI * u) * 12; guy.setPose('stand', { a1s: 200 - u * 140, a1e: 0, lean: 8 }); });
      } finally { delete B.props.shell; }
      FX().splash(x1, wl, 4);
      fin.up = false; fin.timer = rnd(1200, 2400);
      say(pick(['HA!', 'AND STAY AWAY', 'BULLSEYE']), 1.5);
      yield* hold('cheer', 1.4);
    } else yield* hold('stand', 2, null, { head: 6, a1s: 6 });
    SH.count++;
  };
  B.addCalm('glare', 3, (e) => (SH.visible() && !fin.glared && fin.target == null && e.dark < 0.5 ? 40 : 0), 1);

  // ---- a swim -----------------------------------------------------------------------------------------
  // Out from the beach a little way (never far), a dive, floating on his back, and back to shake off.
  A.swim = function* () {
    const guy = G(), w = W();
    const ss = CW.stats.q && CW.stats.q.get('swimside'); // preview: l or r
    const side = ss === 'l' ? -1 : ss === 'r' ? 1 : Math.random() < 0.5 ? -1 : 1, shore = side < 0 ? w.shoreL + 1 : w.shoreR - 1, wl = Math.round(w.wl);
    yield* walkTo(shore - side * 4);
    guy.face = side;
    say(pick(['SWIM TIME!', 'IN WE GO', 'LOOKS NICE']), 1.5);
    yield* hold('stand', 1.6, (t) => { guy.target.a1s = 160 + Math.sin(t * 6) * 20; guy.target.a2s = 160 - Math.sin(t * 6) * 20; guy.target.a1e = 10; guy.target.a2e = 10; });
    yield* walkTo(shore, { speed: 10 });
    const out = shore + side * rnd(12, 24);
    const stroke = (t) => { const s = Math.sin(t * 6); guy.setPose('swim', { a1s: 170 + s * 40, a2s: 150 - s * 40, l1h: 10 + s * 15, l2h: -10 - s * 15 }); };
    const swimTo = (tx) => wait(30, (t, dt) => { guy.x = toward(guy.x, tx, 6 * dt); guy.face = Math.sign(tx - guy.x) || guy.face; guy.bed = wl + 3; stroke(t); if (Math.random() < 0.05) FX().splash(guy.x - guy.face * 3, wl, 1); if (guy.x === tx) return false; });
    let after = null;
    const DONE = {};
    try {
      guy.free = true; guy.swim = true;
      FX().splash(guy.x + side * 3, wl, 5);
      yield* swimTo(out);
      // Very rarely, company (preview: ?mate=shark, ?mate=any).
      const mate = CW.mates && CW.mates.roll && CW.mates.roll();
      if (mate) {
        const r = yield* CW.mates.encounter(mate, { side, shore, wl, swimTo, stroke });
        if (r && r.end) { after = r.after; throw DONE; }
      }
      // What he does out there (preview: ?swim=dive.float.lap.wave).
      const want = CW.stats.q && CW.stats.q.get('swim');
      const bits = want ? want.split('.') : ['float'].concat(['dive', 'lap', 'lap', 'wave'].sort(() => Math.random() - 0.5).slice(0, 2)).sort(() => Math.random() - 0.5);
      for (const b of bits) {
        if (b === 'lap') {
          // A few lengths up and down, not far from the beach.
          const a = shore + side * 8, z = shore + side * rnd(18, 26);
          for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) { yield* swimTo(a); yield* swimTo(z); }
          continue;
        }
        if (b === 'dive') {
          say('DEEP BREATH', 1.2);
          yield* wait(1.2, (t) => { guy.bed = wl + 3; guy.setPose('swim', { a1s: 120, a2s: 110 }); });
          FX().splash(guy.x, wl, 4);
          guy.hidden = true;
          const x0 = guy.x, x1 = guy.x + side * rnd(-6, 6);
          yield* wait(rnd(2.5, 4), (t) => { guy.x = x0 + (x1 - x0) * Math.min(1, t / 3); if (Math.random() < 0.08) FX().splash(guy.x + rnd(-1, 1), wl, 1); });
          guy.hidden = false;
          FX().splash(guy.x, wl, 5);
          say(pick(['PFFAH!', 'FOUND A SHELL', 'SALTY!']), 1.4);
          yield* wait(1.6, (t) => { guy.bed = wl + 3; guy.setPose('swim', { a1s: 160, a2s: 150, head: -60 }); });
        } else if (b === 'float') {
          // On his back, hands behind his head, bobbing.
          yield* wait(rnd(20, 40), (t) => { guy.bed = wl + 2 + Math.round(Math.sin(t * 1.6) * 0.6); guy.eyesClosed = t > 3; guy.setPose('sunbathe', { a1s: 165, a1e: 115, a2s: 155, a2e: 115 }); });
          guy.eyesClosed = false;
        } else {
          guy.face = -side;
          say(pick(['HELLO, ISLAND!', 'COME ON IN!', 'WOOO']), 1.4);
          yield* wait(1.6, (t) => { guy.bed = wl + 3; guy.setPose('swim', { a1s: 170 + Math.sin(t * 12) * 20, a2s: 120, head: -55 }); });
        }
      }
      yield* swimTo(shore);
    } catch (e) {
      if (e !== DONE) throw e;
    } finally {
      guy.swim = false; guy.free = false; guy.bed = null; guy.hidden = false; guy.eyesClosed = false;
      guy.x = w.clampX(guy.x);
    }
    yield* hold('stand', 1.6, () => { guy.jitter = 0.9; if (Math.random() < 0.3) FX().drip(guy.x, w.groundY(guy.x) - 12, 1); });
    guy.jitter = 0;
    say(after || pick(['REFRESHING', 'BRRR', 'LOVELY']), 1.4);
    yield* hold('stand', 1.2, null, { head: -6 });
    void headY;
  };
  // Calm, dry daytime only, no shark about; on about half the days, in an hour of its own.
  B.addCalm('swim', 2, (e) => (!SH.active() && B.today('swim', 0.6, 9.5, 16.5) && B.since('swim') > 12 * 3600 && e.dark < 0.1 && B.part(e) === 'day' && e.storm < 0.1 && e.wind < 0.4 && !(e.rain > 0.1) ? 1 : 0), 720);
})();
