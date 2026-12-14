// His free time: hobbies, and gathering food for the kitchen. Each registers an activity and when it is a
// candidate (weight by time of day / weather; 0 = not now) with a recovery time in minutes for the
// freshness scheduler.
(function () {
  const B = CW.brain, A = B.A, H = B.h;
  const { wait, hold, walkTo, outward, shoreFor, headY, hop, climbUp, climbDown, say, rnd, pick, dayKey } = H;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures;
  const g = CW.gfx;
  const day = (e) => (B.part(e) === 'morning' || B.part(e) === 'day') && e.dark < 0.4;
  const evening = (e) => B.part(e) === 'evening';
  const calmSky = (e) => e.storm < 0.3;

  // A seat by the fire after dark, else in the palm's shade.
  function* goSit(guy, w) {
    if (CW.env.dark > 0.3) { const side = guy.x < w.fire.x ? -1 : 1; yield* walkTo(w.fire.x + side * 8); guy.face = -side; }
    else { yield* walkTo(w.palm.x + 7); guy.face = 1; }
  }

  // ---- ukulele --------------------------------------------------------------------------------
  A.ukulele = function* () {
    const guy = G(), w = W();
    yield* goSit(guy, w);
    guy.prop = 'ukulele';
    let next = 0;
    try {
      yield* hold('sit', rnd(70, 150), (t) => {
        guy.target.a1s = 48 + Math.sin(t * 9) * 14; guy.target.a1e = 50;
        guy.target.a2s = 70; guy.target.a2e = 70;
        guy.target.head = 8 + Math.sin(t * 1.5) * 6;
        if (t > next) { next = t + rnd(0.6, 1.4); FX().note(guy.x + guy.face * 4, W().groundY(guy.x) - 14); }
        if (Math.random() < 0.002) say(pick(['LA LA', 'HMM HM', 'OOH', 'DOO WOP']), 1.6);
      });
    } finally { guy.prop = null; }
    yield* hold('sit', 1.5);
  };
  B.addCalm('ukulele', 2, (e) => (calmSky(e) ? (evening(e) ? 4 : day(e) ? 0.8 : 0) : 0), 180);

  // ---- painting -------------------------------------------------------------------------------
  A.painting = function* (data, p) {
    const guy = G(), w = W(), env = CW.env;
    const side = env.sunX < w.cx ? -1 : 1;
    const ex = side < 0 ? w.shoreL + 6 : w.shoreR - 6;
    if (p.done) return; // resumed after it was finished
    yield* walkTo(ex - side * 9);
    guy.face = side;
    p.prog = p.prog || 0;
    const sky = CW.sky.skyColors(env.sun.alt);
    B.props.easel = { draw: () => drawEasel(ex, p.prog, sky) };
    try {
      guy.prop = 'brush';
      const dur = rnd(80, 140);
      yield* hold('stand', dur * (1 - p.prog), (t, dt) => {
        p.prog = Math.min(1, p.prog + dt / dur);
        guy.target.a1s = 78 + Math.sin(t * 5) * 10; guy.target.a1e = 30 + Math.sin(t * 7) * 15;
        if (Math.random() < 0.003) say(pick(['HM', 'YES', 'MORE BLUE', 'HAPPY CLOUD']), 1.4);
      });
      guy.prop = null;
      yield* hold('stand', 2, null, { lean: -6, head: -4 });
      p.done = true;
      if (Math.random() < 0.8) {
        S().st.paintings++; S().save();
        say(pick(['ART!', 'MASTERPIECE', 'NICE']), 2);
        yield* hold('cheer', 1.5);
      } else { say(pick(['HMM', 'NOPE']), 1.6); yield* hold('slump', 2); }
    } finally { delete B.props.easel; guy.prop = null; }
  };
  function drawEasel(x, prog, sky) {
    const w = W(), gy = w.groundY(x), wood = g.lit([128, 92, 54]);
    g.line(x - 3, gy, x, gy - 13, wood); g.line(x + 3, gy, x, gy - 13, wood); g.line(x, gy - 13, x + 1, gy, wood);
    const cx = x - 4, cy = gy - 15, n = Math.round(prog * 9);
    g.rect(cx, cy, 9, 7, g.lit([244, 240, 228]));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) g.px(cx + i, cy + j, g.lit(g.mix(sky[0], sky[1], j / 3)));
      for (let j = 3; j < 6; j++) g.px(cx + i, cy + j, g.lit([40, 100, 150]));
    }
    if (n > 5) g.px(cx + 6, cy + 2, g.pack([255, 220, 120]));
    if (n > 2) { g.px(cx + 2, cy + 4, g.lit([228, 202, 142])); g.px(cx + 3, cy + 4, g.lit([228, 202, 142])); g.px(cx + 2, cy + 3, g.lit([62, 146, 64])); }
  }
  B.addCalm('painting', 2, (e) => (calmSky(e) && e.dark < 0.3 ? (e.sun.alt < 10 && e.sun.alt > 0 ? 3 : 1.2) : 0), 300);

  // ---- reading --------------------------------------------------------------------------------
  A.reading = function* () {
    const guy = G(), w = W();
    yield* goSit(guy, w);
    guy.prop = 'book';
    let page = 0;
    try {
      yield* hold('sit', rnd(80, 180), (t) => {
        guy.target.a1s = 62; guy.target.a1e = 64; guy.target.a2s = 56; guy.target.a2e = 70; guy.target.head = 18;
        if (t > page) { page = t + rnd(5, 9); guy.bookFlip = 0.4; }
        guy.bookFlip = Math.max(0, (guy.bookFlip || 0) - 1 / 15);
      });
      if (Math.random() < 0.2) {
        // Dozes off over it.
        say('ZZ', 1.2);
        yield* hold('sit', 15, () => { guy.eyesClosed = true; }, { head: 30, lean: 10, a1s: 30, a2s: 20 });
        guy.eyesClosed = false;
        say('!', 1);
        yield* hold('sit', 1);
      }
      say(pick(['GOOD BOOK', 'THE END', 'HM', 'PLOT TWIST']), 1.6);
    } finally { guy.prop = null; guy.bookFlip = 0; guy.eyesClosed = false; }
    yield* hold('sit', 1.5);
  };
  B.addCalm('reading', 2, (e) => (evening(e) ? 2 : day(e) ? 1.2 : 0), 240);

  // ---- kite (when it is windy) ----------------------------------------------------------------
  A.kite = function* () {
    const guy = G(), w = W();
    yield* walkTo(w.cx - w.visHalf * 0.35);
    guy.face = 1; // the wind blows to the right
    const J0 = guy.joints();
    const k = { x: J0.h1[0] + 3, y: J0.h1[1] - 3, t: 0 };
    B.props.kite = { draw: (env) => drawKite(k, env) };
    try {
      say(pick(['WHEE', 'UP!']), 1.2);
      yield* hold('stand', rnd(70, 140), (t, dt) => {
        const e = CW.env, J = guy.joints();
        k.t = t;
        const tx = J.h1[0] + 26 + e.wind * 24 + Math.sin(t * 0.7) * 6, ty = J.h1[1] - 38 - e.wind * 14 + Math.sin(t * 1.3) * 5;
        k.x += (tx - k.x) * Math.min(1, dt * 0.8); k.y += (ty - k.y) * Math.min(1, dt * 0.8);
        guy.target.a1s = 140 + Math.sin(t * 2) * 10; guy.target.a1e = 0; guy.target.lean = -6; guy.target.head = -24;
        if (e.wind < 0.15 || e.storm > 0.4) return false;
      });
      yield* wait(4, (t, dt) => { const J = guy.joints(); k.x += (J.h1[0] + 3 - k.x) * dt * 1.2; k.y += (J.h1[1] - 3 - k.y) * dt * 1.2; });
      say(pick(['FUN', 'AGAIN!']), 1.4);
    } finally { delete B.props.kite; }
  };
  function drawKite(k, env) {
    const J = G().joints(), h = J.h1;
    for (let i = 0; i <= 36; i++) { const u = i / 36; g.blend(h[0] + (k.x - h[0]) * u, h[1] + (k.y - h[1]) * u + Math.sin(u * Math.PI) * 4, [240, 240, 240], 0.45); }
    for (let j = 1; j <= 8; j++) g.px(k.x + j * 0.7 + Math.sin(env.t * 6 + j) * 1.2, k.y + 2 + j, g.lit(j % 3 ? [250, 210, 60] : [220, 50, 50]));
    g.sprite(['..r..', '.ryr.', 'ryyyr', '.ryr.', '..r..'], Math.round(k.x - 2), Math.round(k.y - 2), { r: g.lit([220, 50, 50]), y: g.lit([250, 210, 60]) });
  }
  B.addCalm('kite', 2, (e) => (e.wind >= 0.3 && e.storm < 0.3 && e.dark < 0.4 ? 2 + e.wind * 4 : 0), 180);

  // ---- juggling -------------------------------------------------------------------------------
  A.juggling = function* () {
    const guy = G(), w = W();
    yield* walkTo(w.cx + rnd(-0.3, 0.3) * w.visHalf);
    guy.face = pick([-1, 1]);
    const b = { t: 0 };
    B.props.juggle = { front: true, draw: () => drawJuggle(b) };
    try {
      yield* hold('stand', rnd(25, 45), (t) => {
        b.t = t;
        guy.target.a1s = 50 + Math.sin(t * 9) * 18; guy.target.a1e = 60; guy.target.a2s = 50 - Math.sin(t * 9) * 18; guy.target.a2e = 60; guy.target.head = -18;
      });
      if (Math.random() < 0.35) {
        delete B.props.juggle;
        FX().dizzy(guy.x, headY() - 1, 2.5);
        say('OOPS', 1.4);
        yield* hold('sit', 2.5, null, { head: 16 });
      } else { delete B.props.juggle; say(pick(['TA-DA', 'HUP!']), 1.4); yield* hold('cheer', 1.2); }
    } finally { delete B.props.juggle; }
  };
  function drawJuggle(b) {
    const J = G().joints(), cx = (J.h1[0] + J.h2[0]) / 2, cy = Math.min(J.h1[1], J.h2[1]);
    for (let i = 0; i < 3; i++) {
      const u = b.t * 1.5 + i / 3, ph = u % 1, dir = Math.floor(u) % 2 ? 1 : -1;
      g.disc(cx + dir * (ph - 0.5) * 6, cy - 2 - Math.sin(ph * Math.PI) * 12, 1, g.lit([104, 70, 40]));
    }
  }
  B.addCalm('juggling', 2, (e) => (calmSky(e) && e.dark < 0.5 ? 1 : 0), 240);

  // ---- yoga (the other morning workout) -------------------------------------------------------
  const YOGA = [
    { lean: 0, head: -4, a1s: 178, a1e: 4, a2s: 178, a2e: 4, l1h: 3, l1k: 0, l2h: 70, l2k: 130, hipY: 0, rot: 0 },
    { lean: 4, head: -6, a1s: 90, a1e: 0, a2s: -90, a2e: 0, l1h: 40, l1k: 40, l2h: -35, l2k: 0, hipY: 2, rot: 0 },
    { lean: 80, head: 30, a1s: 10, a1e: 0, a2s: 4, a2e: 0, l1h: 3, l1k: 0, l2h: -3, l2k: 0, hipY: 0, rot: 0 },
    { lean: -12, head: -22, a1s: 170, a1e: 0, a2s: 165, a2e: 0, l1h: 3, l1k: 0, l2h: -3, l2k: 0, hipY: 0, rot: 0 },
  ];
  A.yoga = function* () {
    const guy = G(), w = W();
    B.morning = dayKey();
    yield* walkTo(w.cx + rnd(-0.2, 0.2) * w.visHalf);
    guy.face = outward(guy.x);
    const order = YOGA.slice().sort(() => Math.random() - 0.5);
    for (const pose of order) {
      if (pose === YOGA[0] && Math.random() < 0.3) {
        yield* hold(pose, 3, () => { guy.jitter = 1.2; });
        guy.jitter = 0;
        say('WHOA', 1); yield* hold('sit', 1.5); yield* hold('stand', 1);
        continue;
      }
      yield* hold(pose, rnd(6, 10));
      yield* hold('stand', 1.5);
    }
    say(pick(['OM', 'ZEN', 'AAH']), 1.6);
    yield* hold('sit', 4, () => { guy.eyesClosed = true; }, { head: 4 });
    guy.eyesClosed = false;
  };
  B.addCalm('yoga', 3, (e) => (e.dayPart === 'morning' && B.morning !== dayKey() && e.storm < 0.3 ? 1 : 0), 600);

  // ---- sand doodles ---------------------------------------------------------------------------
  A.doodle = function* () {
    const guy = G(), w = W(), st = S();
    const free = st.DOODLES.filter((k) => !st.doodles.some((d) => d.kind === k && Date.now() - d.t < 4 * 3600e3));
    const kind = pick(free.length ? free : st.DOODLES);
    const dx = Math.round(Math.max(-w.visHalf * 0.6, Math.min(w.visHalf * 0.2, pick([-48, -38, -30, 6, 16]))));
    yield* walkTo(w.cx + dx - 6);
    guy.face = 1;
    guy.prop = 'twig';
    try {
      yield* hold('crouch', rnd(14, 24), (t) => {
        guy.target.a1s = 70 + Math.sin(t * 6) * 20; guy.target.a1e = 10 + Math.sin(t * 4) * 10;
        if (Math.random() < 0.06) FX().puff(guy.x + 5, w.groundY(guy.x), [214, 190, 140], 1);
      });
    } finally { guy.prop = null; }
    st.addDoodle(dx, kind);
    yield* hold('stand', 2, null, { head: 14 });
    say(kind === 'SOS' ? 'SOMEONE?' : pick(['ART', 'HEH', 'NICE']), 1.6);
    yield* hold('stand', 1);
  };
  B.addCalm('doodle', 2, (e) => (calmSky(e) && e.dark < 0.4 ? 1 : 0), 300);

  // ---- a message in a bottle of his own -------------------------------------------------------
  A.letter = function* () {
    const guy = G(), w = W();
    yield* walkTo(w.palm.x + 9);
    guy.face = 1;
    guy.prop = 'scroll';
    yield* hold('sit', rnd(10, 16), (t) => { guy.target.lean = 18; guy.target.head = 22; guy.target.a1s = 40 + Math.sin(t * 9) * 6; guy.target.a1e = 50; });
    const line = pick(['DEAR WORLD', 'HELLO?', 'SEND HELP', 'HI MOM', 'NICE HERE']);
    say(line, 2);
    if (CW.journal && !CW.journal.has('bottle', (e) => e.d && e.d.out)) CW.journal.add('bottle', `Wrote a letter ("${line.charAt(0) + line.slice(1).toLowerCase()}..."), put it in a bottle and threw it into the sea.`, { out: true });
    yield* hold('sit', 2);
    guy.prop = 'bottle';
    yield* walkTo(shoreFor(guy.x));
    guy.face = outward(guy.x);
    yield* hold('stand', 0.6, null, { a1s: -40, lean: -8 });
    guy.prop = null;
    const J = guy.joints();
    const b = { x: J.h1[0], y: J.h1[1], vx: guy.face * 38, vy: -34 };
    B.props.thrown = { draw: () => CW.sea.drawBottle(b.x, b.y, guy.face < 0) };
    try {
      yield* hold('cheer', 3, (t, dt) => {
        if (b.done) return;
        b.vy += 50 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > w.wl + 2) { b.done = true; FX().splash(b.x, Math.round(w.wl), 6); delete B.props.thrown; }
      }, { a1s: 150 });
    } finally { delete B.props.thrown; }
    yield* hold('stand', 2.5, null, { head: -4 });
    say(pick(['GOOD LUCK', 'BYE']), 1.6);
    yield* hold('stand', 1);
  };
  B.addCalm('letter', 2, (e) => (e.storm < 0.2 && e.dark < 0.4 ? 0.6 : 0), 720);

  // ---- feeding the gull -----------------------------------------------------------------------
  A.gull = function* () {
    const guy = G(), w = W(), isl = CW.island;
    yield* walkTo(w.cx + rnd(-0.3, 0.3) * w.visHalf);
    guy.face = pick([-1, 1]);
    const spot = Math.round(guy.x + guy.face * 9);
    guy.prop = 'fish';
    say(pick(['HERE BIRDIE', 'PSST', 'BIRD!']), 1.8);
    isl.callGull(spot);
    yield* hold('crouch', 30, () => !(isl.gull && isl.gull.perch === 3), { a1s: 90, a1e: 0 });
    if (!(isl.gull && isl.gull.perch === 3)) { say('...', 1.4); guy.prop = null; return; }
    guy.prop = null;
    isl.gull.eat = 3;
    yield* hold('crouch', 3.5, null, { head: 10 });
    say(pick(['GOOD BIRD', 'FRIEND!', 'HI PAL']), 1.6);
    yield* hold('stand', 3, null, { head: 6 });
    if (isl.gull) isl.gull.leave = true;
    yield* hold('stand', 1.5, null, { head: -20 });
  };
  B.addCalm('gull', 2, (e) => (e.storm < 0.3 && e.dark < 0.5 ? (CW.island.gull ? 1.6 : 0.6) : 0), 300);

  // ---- shells ---------------------------------------------------------------------------------
  A.shells = function* () {
    const guy = G(), w = W(), st = S();
    const side = pick([-1, 1]);
    let found = 0;
    const spots = Math.round(rnd(4, 7));
    for (let i = 0; i < spots; i++) {
      yield* walkTo(w.cx + side * w.visHalf * rnd(0.55, 0.95), { speed: 9 });
      guy.face = pick([-1, 1]);
      yield* hold('crouch', rnd(2, 4), (t) => { guy.target.a1s = 60 + Math.sin(t * 5) * 15; }, { head: 20 });
      if (Math.random() < 0.6) {
        found++;
        st.st.shells = Math.min(99, (st.st.shells | 0) + 1); st.save();
        guy.prop = 'shell';
        say(pick(['OOH', 'PRETTY', '!']), 1);
        yield* hold('stand', 1.2, null, { a1s: 100, a1e: 60, head: 10 });
        guy.prop = null;
      } else yield* hold('stand', 0.6);
    }
    if (found) say(found > 2 ? 'GOOD HAUL' : 'NICE', 1.4);
    yield* hold('stand', 1);
  };
  B.addCalm('shells', 2, (e) => (calmSky(e) && e.dark < 0.4 ? 1.2 : 0), 300);

  // ---- stargazing -----------------------------------------------------------------------------
  A.stargaze = function* () {
    const guy = G(), w = W(), sky = CW.sky;
    // Open sand between the fire and the palm (clear of the hammock).
    yield* walkTo((w.fire.x + w.palm.x) / 2);
    guy.face = w.palm.x > w.fire.x ? 1 : -1;
    const tel = { x: Math.round(guy.x + guy.face * 6), f: guy.face };
    B.props.telescope = { draw: () => drawTelescope(tel) };
    try {
      yield* hold('crouch', 2);
      sky.shootRate = 0.05;
      let seen = sky.shotCount;
      yield* hold('crouch', rnd(90, 180), () => {
        guy.target.lean = 30; guy.target.head = -26; guy.target.a1s = 100; guy.target.a1e = 40;
        if (sky.shotCount !== seen) { seen = sky.shotCount; say(pick(['!', 'A WISH!', 'OOH']), 1.6); }
        if (CW.env.dark < 0.5 || CW.env.storm > 0.3) return false;
      });
      delete B.props.telescope;
      // Then just lie back and look up.
      yield* hold('lie', rnd(40, 80), () => { if (sky.shotCount !== seen) { seen = sky.shotCount; say('!', 1.2); } }, { head: 10 });
      yield* hold('sit', 1.5);
    } finally { delete B.props.telescope; sky.shootRate = 0; }
  };
  function drawTelescope(t) {
    const w = W(), gy = w.groundY(t.x), wood = g.lit([110, 78, 48]), brass = g.lit([206, 164, 72]);
    g.line(t.x, gy - 9, t.x - 3, gy, wood); g.line(t.x, gy - 9, t.x + 3, gy, wood); g.line(t.x, gy - 9, t.x, gy, wood);
    g.line(t.x - t.f * 3, gy - 9, t.x + t.f * 5, gy - 15, brass);
    g.px(t.x + t.f * 5, gy - 16, brass);
  }
  B.addCalm('stargaze', 2, (e) => (e.dark > 0.7 && e.storm < 0.2 && evening(e) ? 3 : 0), 240);

  // ---- spyglass from the lookout --------------------------------------------------------------
  A.spyglass = function* () {
    const st = S(), guy = G();
    if (!st.lookoutUsable()) return;
    yield* climbUp();
    try {
      guy.prop = 'spyglass';
      for (let i = 0; i < 3; i++) {
        guy.face = i % 2 ? -1 : 1;
        yield* hold('stand', rnd(5, 9), null, { a1s: 125, a1e: 150, head: -4 });
      }
      const r = Math.random();
      if (r < 0.15 && !CW.sea.ship) { CW.sea.spawnShip(); say('A SHIP!', 1.8); yield* hop(2); }
      else if (r < 0.35) say(pick(['LAND?', 'NO... A CLOUD']), 2);
      else if (r < 0.5) { CW.sea.fishTimer = 0; say('DOLPHINS!', 1.8); }
      else say(pick(['NOTHING', 'WATER', '...']), 1.6);
      yield* hold('stand', 2.5, null, { a1s: 125, a1e: 150 });
    } finally { guy.prop = null; }
    yield* climbDown();
  };
  B.addCalm('spyglass', 2, (e) => (S().lookoutUsable() && e.dark < 0.4 && e.storm < 0.3 ? 2 : 0), 240);

  // ---- gathering for the kitchen --------------------------------------------------------------
  // Clams, dug at the water's edge when the tide is out.
  A.clams = function* () {
    const guy = G(), w = W(), st = S();
    yield* walkTo(shoreFor(guy.x));
    guy.face = -outward(guy.x);
    guy.prop = 'twig';
    let n = 0;
    try {
      for (let i = 0; i < 3; i++) {
        yield* hold('crouch', rnd(3, 5), (t) => { guy.target.a1s = 70 + Math.sin(t * 9) * 20; if (Math.random() < 0.08) FX().puff(guy.x + guy.face * 4, w.groundY(guy.x), [176, 148, 102], 1); });
        if (Math.random() < 0.7) { n++; say(pick(['CLAM!', 'GOT ONE']), 1); }
        yield* walkTo(guy.x + guy.face * 6);
      }
    } finally { guy.prop = null; }
    if (n) { st.gather('clams', n); guy.prop = 'clams'; yield* hold('stand', 1.2, null, { a1s: 100 }); guy.prop = null; }
    else say('...', 1.2);
  };
  B.addCalm('clams', 2, (e) => (e.tide < -0.3 && e.dark < 0.5 && e.storm < 0.3 && (S().pantry.clams | 0) < 3 ? 1.4 : 0), 240);

  // Chasing the crab that wanders by; half the time it gets away.
  A.crabbing = function* () {
    const guy = G(), w = W(), isl = CW.island, st = S();
    const c = isl.crab;
    if (!c) return;
    say('DINNER!', 1.2);
    let caught = false;
    yield* wait(9, (t, dt) => {
      if (!isl.crab) return false;
      const d = c.x - guy.x;
      if (Math.abs(d) < 3) { caught = Math.random() < 0.5; return false; }
      guy.walkStep(Math.min(Math.abs(d), 20 * dt) / 20, Math.sign(d), 20);
      c.dir = Math.sign(d) || 1; c.t = 0; c.stop = 99; // it scuttles away from him (8/s walk + 5/s panic < his 20/s)
      c.x += c.dir * 5 * dt;
    });
    if (caught && isl.crab) {
      isl.crab = null; isl.crabTimer = 200 + Math.random() * 200;
      guy.prop = 'crabheld';
      say('GOT YOU', 1.4);
      yield* hold('cheer', 1.6);
      st.gather('crab', 1);
      guy.prop = null;
    } else {
      if (isl.crab) isl.crab.dir = isl.crab.x < w.cx ? -1 : 1;
      yield* hold('sit', 1.5, null, { lean: -10 });
      say(pick(['MISSED', 'NEXT TIME', 'RUDE']), 1.6);
      yield* hold('sit', 1.5);
    }
  };
  B.addCalm('crabbing', 2, (e) => (CW.island.crab && (S().pantry.crab | 0) < 2 && e.dark < 0.5 ? 6 : 0), 30);

  // Seaweed from the water's edge (more of it after a storm).
  A.seaweed = function* () {
    const guy = G(), st = S();
    yield* walkTo(shoreFor(guy.x));
    guy.face = outward(guy.x);
    yield* hold('crouch', rnd(3, 5), (t) => { guy.target.a1s = 60 + Math.sin(t * 5) * 20; });
    guy.prop = 'seaweed';
    st.gather('seaweed', 1 + (Math.random() < 0.4 ? 1 : 0));
    yield* hold('stand', 1.2, null, { a1s: 100, head: 10 });
    say(pick(['SALAD', 'SUSHI TIME', 'SLIMY']), 1.4);
    guy.prop = null;
    yield* hold('stand', 1);
  };
  B.addCalm('seaweed', 2, (e) => (e.dark < 0.5 && e.storm < 0.3 && (S().pantry.seaweed | 0) < 3 ? (S().rainT > 0 ? 1.5 : 0.8) : 0), 180);
})();
