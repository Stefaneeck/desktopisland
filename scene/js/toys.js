// Salvage: picking up what washed ashore and putting it on his pile; and the toys he keeps from it:
// drumming on the barrel by the fire, floating in the old tire, casting the fishing net, surfing on a plank,
// and (rarely, until it ends up in the sea) kicking a football about.
(function () {
  const B = CW.brain, A = B.A;
  const { wait, hold, walkTo, outward, shoreFor, headY, hop, say, rnd, pick, log } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures;
  const SL = CW.salvageLogic, SV = CW.salvage, g = CW.gfx;
  const BIG = ['wood', 'plank', 'crate', 'barrel', 'tire'];
  const toward = (cur, to, step) => (Math.abs(to - cur) <= step ? to : cur + Math.sign(to - cur) * step);
  const have = (id) => (S().salvage && S().salvage.have[id]) | 0;

  // ---- collecting -------------------------------------------------------------------------------
  const FIRST = { wood: 'DRIFTWOOD!', plank: 'A PLANK!', rope: 'ROPE!', cloth: 'SAILCLOTH!', crate: 'A CRATE!', barrel: 'A BARREL!', tire: 'A TIRE?', net: 'A NET!', ball: 'A FOOTBALL!' };
  const AGAIN = { wood: ['MORE WOOD', 'GOOD LOG', 'FIREWOOD'], plank: ['ANOTHER PLANK', 'NICE BOARD'], rope: ['MORE ROPE', 'HANDY'], cloth: ['MORE CLOTH', 'SAILCLOTH'], crate: ['ANOTHER CRATE', 'EMPTY...'] };
  const THEN = { barrel: 'A DRUM!', tire: 'A FLOATIE!', net: 'FISH, BEWARE', plank: 'A SURFBOARD?', ball: 'GAME ON!' };

  A.gather = function* () {
    const guy = G(), w = W(), st = S(), c = st.salvage;
    if (!c.drift && !c.held) SV.spawn(CW.stats.q.get('wash'), true); // from the debug panel: there is something
    if (c.drift && !c.drift.landed) {
      // Still floating in: wait for it at the water's edge.
      yield* walkTo(c.drift.side > 0 ? w.shoreR - 8 : w.shoreL + 8);
      guy.face = c.drift.side;
      yield* hold('stand', 90, () => !(c.drift && !c.drift.landed), { head: 6 });
    }
    let id = c.held;
    if (!id) {
      if (!c.drift || !c.drift.landed) return;
      const d = c.drift, x = SV.landedX();
      say('!', 1);
      yield* hold('stand', 0.6, null, { head: -6 });
      yield* walkTo(x - d.side * 5);
      guy.face = d.side;
      yield* hold('crouch', rnd(1, 1.8), (t) => { guy.target.a1s = 70 + Math.sin(t * 8) * 12; });
      id = d.id;
      c.held = id; c.drift = null; st.save();
    }
    const it = SL.byId[id], had = c.have[id] | 0, big = BIG.includes(id);
    guy.prop = 'salvage'; guy.salvageId = id;
    try {
      const look = big ? null : { a1s: 120, a1e: 40, head: -12 };
      yield* hold(big ? 'carry' : 'stand', 1.3, null, look);
      say(had ? pick(AGAIN[id] || [it.name]) : FIRST[id], 1.8);
      yield* hold(big ? 'carry' : 'stand', 1.8, null, look);
      if (!had && THEN[id]) { say(THEN[id], 1.6); yield* hold(big ? 'carry' : 'stand', 1.6, null, look); }
      const home = SV.homeX(id);
      yield* walkTo(home + (id === 'tire' || id === 'barrel' || id === 'ball' ? 4 : -3), { carry: big, speed: big ? 11 : 14 });
      yield* hold('crouch', 0.9);
      st.addSalvage(id);
      c.held = null; st.save();
      guy.prop = null; guy.salvageId = null;
      FX().puff(guy.x + guy.face * 3, w.groundY(guy.x), [220, 196, 140], 3);
      yield* hold('stand', 1, null, { head: 6 });
      if (Math.random() < 0.35) { say(pick(['FOR LATER', 'USEFUL', 'GOOD STUFF']), 1.4); yield* hold('stand', 1.2); }
    } finally {
      if (guy.prop === 'salvage') guy.prop = null;
      guy.salvageId = null;
    }
  };
  B.addCalm('gather', 3, (e) => {
    const c = S().salvage;
    return c && ((c.drift && c.drift.landed) || c.held) && e.dark < 0.6 && e.storm < 0.4 ? 30 : 0;
  }, 1);

  // ---- the barrel drum ----------------------------------------------------------------------------
  const RHYTHMS = [[1, 0, 1, 1], [1, 1, 0, 1, 0, 1], [1, 0, 0, 1, 1, 0, 1, 0]];
  A.drum = function* () {
    const guy = G(), w = W();
    if (!have('barrel')) return;
    const bx = SV.barrelX(), face = w.fire.x > bx ? 1 : -1;
    yield* walkTo(bx - face * 2);
    guy.face = face;
    if (CW.env.dark > 0.3) w.fire.boost = 1.2;
    // The barrel between his knees.
    SV.inUse = { barrel: 1 };
    B.props.drum = { front: true, draw: () => SV.drawItem('barrel', bx + face, w.groundY(bx), false) };
    say(pick(['BOM BOM', 'A BEAT!', 'LISTEN']), 1.4);
    const rh = pick(RHYTHMS);
    let beat = -1, next = rnd(6, 10);
    yield* hold('sit', rnd(30, 60), (t) => {
      const ph = t * 4, k = Math.floor(ph) % rh.length, hit = rh[k] && ph % 1 < 0.35;
      guy.target.a1s = hit && k % 2 === 0 ? 48 : 82; guy.target.a1e = 12;
      guy.target.a2s = hit && k % 2 === 1 ? 44 : 78; guy.target.a2e = 12;
      guy.target.head = Math.sin(t * 8) * 5;
      if (rh[k] && Math.floor(ph) !== beat) { beat = Math.floor(ph); if (Math.random() < 0.45) FX().note(bx + face, w.groundY(bx) - 8); }
      if (t > next) { next = t + rnd(8, 14); if (Math.random() < 0.6) say(pick(['BOM BA-DOM', 'TIKI TIKI', 'BOM!', 'YEAH']), 1.2); }
    });
    w.fire.boost = 0;
    say(pick(['THANK YOU!', 'ENCORE?', 'NAILED IT']), 1.4);
    yield* hold('sit', 2);
    delete B.props.drum; SV.inUse = {};
  };
  B.addCalm('drum', 2, (e) => (have('barrel') && e.storm < 0.3 ? (B.part(e) === 'evening' ? 1.2 : B.part(e) === 'day' ? 0.3 : 0) : 0), 480);

  // ---- floating in the tire ---------------------------------------------------------------------------
  function drawRing(r) {
    const k = g.lit([38, 38, 44]), hi = g.lit([84, 84, 92]);
    const x = Math.round(r.x), y = Math.round(r.y);
    g.sprite(['.kkkkkkk.', 'kh.....hk', '.kkkkkkk.'], x - 4, y - 1, { k, h: hi });
  }
  A.floatie = function* () {
    const guy = G(), w = W();
    if (!have('tire')) return;
    const tx = SV.tireX(), wl = Math.round(w.wl);
    yield* walkTo(tx + 4);
    guy.face = -1;
    yield* hold('crouch', 0.8);
    SV.inUse = { tire: 1 };
    guy.prop = 'salvage'; guy.salvageId = 'tire';
    const side = outward(tx), shore = side < 0 ? w.shoreL + 1 : w.shoreR - 1;
    yield* walkTo(shore, { carry: true, speed: 12 });
    guy.face = side;
    guy.prop = null; guy.salvageId = null;
    const ring = { x: guy.x, y: wl };
    try {
      B.props.tire = { front: true, draw: () => drawRing(ring) };
      guy.free = true; guy.swim = true;
      FX().splash(guy.x + side * 3, wl, 6);
      const out = shore + side * rnd(9, 15);
      const sit = (t, extra) => { guy.bed = wl + 3 + Math.round(Math.sin(t * 1.6) * 0.6); ring.x = guy.x; ring.y = wl - 1 + Math.round(Math.sin(t * 1.6) * 0.6); guy.setPose('sit', extra); };
      yield* wait(20, (t, dt) => { guy.x = toward(guy.x, out, 5 * dt); sit(t, { a1s: 60 + Math.sin(t * 6) * 30, a2s: 50 - Math.sin(t * 6) * 30 }); if (guy.x === out) return false; });
      say(pick(['AAAH...', 'BLISS', 'THIS IS THE LIFE']), 2);
      let next = rnd(15, 25);
      yield* wait(rnd(40, 90), (t) => {
        sit(t, { a1s: 165, a1e: 120, a2s: 160, a2e: 120, lean: -16, head: -12 });
        guy.x = out + Math.sin(t * 0.3) * 3;
        if (t > next) { next = t + rnd(15, 25); if (Math.random() < 0.5) say(pick(['...', 'HM HM', 'NICE']), 1.2); }
      });
      guy.face = -side;
      yield* wait(20, (t, dt) => { guy.x = toward(guy.x, shore, 5 * dt); sit(t, { a1s: 60 + Math.sin(t * 6) * 30, a2s: 50 - Math.sin(t * 6) * 30 }); if (guy.x === shore) return false; });
    } finally {
      guy.swim = false; guy.free = false; guy.bed = null; delete B.props.tire;
      guy.x = w.clampX(guy.x);
    }
    yield* hold('stand', 1.2, () => { guy.jitter = 0.8; if (Math.random() < 0.3) FX().drip(guy.x, w.groundY(guy.x) - 12, 1); });
    guy.jitter = 0;
    guy.prop = 'salvage'; guy.salvageId = 'tire';
    try {
      yield* walkTo(tx + 4, { carry: true, speed: 12 });
      yield* hold('crouch', 0.8);
    } finally { guy.prop = null; guy.salvageId = null; SV.inUse = {}; }
  };
  B.addCalm('floatie', 2, (e) => (have('tire') && !(CW.shark && CW.shark.active()) && e.sun.alt > 15 && B.part(e) === 'day' && e.storm < 0.1 && e.wind < 0.45 ? 1.2 : 0), 480);

  // ---- the fishing net --------------------------------------------------------------------------------
  function drawNet(n) {
    const c = g.lit([96, 124, 110]), fl = g.lit([236, 120, 60]), wl = Math.round(W().wl);
    if (n.state === 'fly') { CW.salvage.drawItem('net', n.x, n.y, false); return; }
    // Spread on the water (or pulled up the beach), with the line back to his hand.
    const half = Math.round(2 + 4 * n.open), y = n.state === 'water' ? wl : n.y;
    for (let i = -half; i <= half; i++) { if ((i & 1) === 0) g.blend(n.x + i, y, [96, 124, 110], 0.8); if (n.state === 'water' && (i & 1)) g.blend(n.x + i, y + 1, [96, 124, 110], 0.4); }
    g.px(Math.round(n.x) - half, y - 1, fl); g.px(Math.round(n.x) + half, y - 1, fl);
    for (let i = 0; i < n.fish; i++) g.px(Math.round(n.x) - 1 + i * 2, y - 1, g.lit([196, 206, 216]));
    const J = G().joints(), h = J.h1;
    for (let i = 0; i <= 8; i++) { const u = i / 8; if (i % 2 === 0) g.blend(h[0] + (n.x - h[0]) * u, h[1] + (y - h[1]) * u + 2 * u * (1 - u) * 4, [200, 190, 160], 0.5); }
    void c;
  }
  A.netfish = function* () {
    const guy = G(), w = W(), st = S();
    if (!have('net')) return;
    const px = SV.postX();
    yield* walkTo(px - 3);
    guy.face = 1;
    yield* hold('stand', 0.8, null, { a1s: 150, a1e: 10 });
    SV.inUse = { net: 1 };
    guy.prop = 'salvage'; guy.salvageId = 'net';
    const net = { x: 0, y: 0, open: 0, state: 'fly', fish: 0 };
    try {
      yield* walkTo(shoreFor(guy.x));
      guy.face = outward(guy.x);
      const wl = Math.round(w.wl), f = guy.face;
      yield* hold('stand', 1.4, (t) => { guy.target.a1s = 40 + Math.sin(t * 7) * 70; guy.target.a1e = 10; }, { lean: -6 });
      say('HUP!', 0.9);
      guy.prop = null;
      const x0 = guy.x + f * 3, x1 = guy.x + f * rnd(14, 20), y0 = headY();
      B.props.net = { draw: () => drawNet(net) };
      yield* wait(1, (t) => { const u = Math.min(1, t); net.x = x0 + (x1 - x0) * u; net.y = y0 + (wl - y0) * u - Math.sin(u * Math.PI) * 10; guy.setPose('stand', { a1s: 150 - u * 60, a1e: 0, lean: 8 }); });
      net.state = 'water'; net.open = 1;
      FX().splash(x1, wl, 6);
      yield* hold('crouch', rnd(8, 14), (t) => { guy.target.a1s = 70; if (Math.random() < 0.01) FX().splash(x1 + rnd(-4, 4), wl, 1); }, { head: 12 });
      // Pull it in.
      const r = Math.random();
      net.fish = r < 0.55 ? 1 + Math.floor(Math.random() * 3) : 0;
      yield* wait(2.6, (t) => { const u = Math.min(1, t / 2.6); net.x = x1 + (x0 - x1) * u; net.open = 1 - u * 0.6; guy.setPose('stand', { a1s: 60 + Math.sin(t * 10) * 25, a1e: 30, lean: -10 }); if (Math.random() < 0.15) FX().splash(net.x, wl, 1); });
      net.state = 'beach'; net.y = w.groundY(w.clampX(net.x)) - 1;
      yield* hold('crouch', 1.2, null, { head: 16 });
      if (net.fish) {
        let kept = 0;
        for (let i = 0; i < net.fish; i++) if (st.addFish(CW.fishLogic.roll({ force: Math.random() < 0.7 ? 'sardine' : 'mackerel' }))) kept++;
        log(`net: ${net.fish} fish (${kept} kept)`);
        say(net.fish === 1 ? 'A FISH!' : net.fish + ' FISH!', 1.8);
        yield* hold('cheer', 1.6);
        if (kept < net.fish) { say(kept ? 'BASKET FULL' : 'NO ROOM. GO ON', 1.6); for (let i = 0; i < 3; i++) FX().splash(x1, wl, 2); yield* hold('stand', 1.6); }
      } else if (r < 0.75) {
        st.gather('seaweed', 1);
        say('SEAWEED. FINE', 1.6); yield* hold('stand', 1.6);
      } else if (r < 0.92) { say('EMPTY...', 1.6); yield* hold('slump', 2.5); }
      else { say('A BOOT. AGAIN.', 1.8); yield* hold('stand', 2, null, { head: 14 }); }
      delete B.props.net;
      guy.prop = 'salvage'; guy.salvageId = 'net';
      yield* walkTo(px - 3);
      guy.face = 1;
      yield* hold('stand', 0.8, null, { a1s: 150, a1e: 10 });
    } finally { delete B.props.net; if (guy.prop === 'salvage') guy.prop = null; guy.salvageId = null; SV.inUse = {}; }
  };
  B.addCalm('netfish', 2, (e) => (have('net') && e.dark < 0.4 && e.storm < 0.25 ? 0.7 : 0), 360);

  // ---- surfing on a plank -------------------------------------------------------------------------------
  function drawBoard(b) {
    const p = g.lit([190, 146, 92]), d = g.lit([146, 104, 60]), x = Math.round(b.x), y = Math.round(b.y);
    g.rect(x - 5, y, 10, 1, p); g.rect(x - 4, y + 1, 8, 1, d);
  }
  function drawWave(v) {
    if (!(v.h > 0.2)) return;
    const wl = Math.round(W().wl), x = Math.round(v.x);
    for (let i = -12; i <= 12; i++) {
      const hh = Math.round(v.h * Math.max(0, 1 - Math.abs(i) / 12) * 3);
      for (let j = 0; j < hh; j++) g.blend(x + i * v.dir, wl - j, j === hh - 1 ? [240, 248, 252] : [120, 170, 200], j === hh - 1 ? 0.85 : 0.6);
    }
  }
  A.surf = function* () {
    const guy = G(), w = W();
    if (!have('plank')) return;
    yield* walkTo(SV.pileX() - 2);
    yield* hold('crouch', 0.8);
    SV.inUse = { plank: 1 };
    guy.prop = 'salvage'; guy.salvageId = 'plank';
    const side = Math.random() < 0.5 ? -1 : 1, shore = side < 0 ? w.shoreL + 1 : w.shoreR - 1, wl = Math.round(w.wl);
    const board = { x: 0, y: wl }, wave = { x: 0, h: 0, dir: -side };
    try {
      yield* walkTo(shore, { carry: true, speed: 12 });
      guy.face = side;
      say(pick(['SURFS UP!', 'WAVES!', 'HERE GOES']), 1.6);
      yield* hold('carry', 1.2);
      guy.prop = null; guy.salvageId = null;
      B.props.board = { draw: () => drawBoard(board) };
      B.props.wave = { front: true, draw: () => drawWave(wave) };
      const rides = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let ride = 0; ride < rides; ride++) {
        // Paddle out lying on the board.
        guy.free = true; guy.swim = true; guy.face = side;
        FX().splash(guy.x, wl, 4);
        const out = shore + side * rnd(28, 40);
        yield* wait(25, (t, dt) => {
          guy.x = toward(guy.x, out, 6 * dt); guy.bed = wl + 3;
          const s = Math.sin(t * 6);
          guy.setPose('swim', { a1s: 170 + s * 40, a2s: 150 - s * 40, l1h: 6, l2h: -6 });
          board.x = guy.x - side; board.y = wl + 1;
          if (guy.x === out) return false;
        });
        guy.face = -side;
        const calm = CW.env.wind < 0.12 && Math.random() < 0.5;
        say(calm ? 'NO WAVES...' : 'WAIT FOR IT...', 1.6);
        yield* wait(calm ? rnd(10, 16) : rnd(3, 6), (t) => { guy.bed = wl + 3 + Math.round(Math.sin(t * 1.6) * 0.6); guy.setPose('swim', { a1s: 120, a2s: 110 }); board.y = wl + 1; });
        if (calm) { yield* paddleIn(board, shore, wl); break; }
        // Here it comes: up on the board and ride it in.
        wave.x = guy.x + side * 14; wave.h = 0;
        yield* wait(2, (t, dt) => { wave.h = Math.min(1, wave.h + dt); wave.x = toward(wave.x, guy.x + side * 3, 10 * dt); });
        guy.swim = false;
        say(pick(['UP!', 'NOW!']), 0.8);
        const wipe = Math.random() < 0.35, stopX = wipe ? shore + side * rnd(8, 16) : shore;
        yield* wait(20, (t, dt) => {
          guy.x = toward(guy.x, stopX, 13 * dt); wave.x = guy.x + side * 3;
          board.x = guy.x; board.y = wl - 2 + Math.round(Math.sin(t * 5) * 0.5);
          guy.bed = board.y - 1;
          guy.setPose('stand', { a1s: 95 + Math.sin(t * 7) * 15, a2s: 90 - Math.sin(t * 7) * 15, a1e: 0, a2e: 0, lean: 10, l1h: 20, l2h: -20, l1k: 20, l2k: 20 });
          if (Math.random() < 0.2) FX().splash(guy.x + side * 5, wl, 1);
          if (guy.x === stopX) return false;
        });
        wave.h = 0;
        if (wipe) {
          say('WHOA!', 1);
          for (let i = 0; i < 4; i++) FX().splash(guy.x, wl, 5);
          yield* paddleIn(board, shore, wl);
          say(pick(['GLUB', 'NEXT TIME', 'PFFT']), 1.6);
          yield* hold('stand', 1.6, () => { guy.jitter = 0.8; });
          guy.jitter = 0;
        } else {
          guy.bed = null; guy.free = false; guy.x = w.clampX(guy.x);
          board.x = guy.x - side * 2; board.y = w.groundY(guy.x) - 1;
          say(pick(['WHEEE!', 'RADICAL!', 'TEN OUT OF TEN']), 1.8);
          yield* hold('cheer', 1.8);
        }
      }
    } finally {
      guy.swim = false; guy.free = false; guy.bed = null; guy.jitter = 0;
      guy.x = w.clampX(guy.x);
      delete B.props.board; delete B.props.wave;
      if (guy.prop === 'salvage') guy.prop = null;
      guy.salvageId = null;
    }
    guy.prop = 'salvage'; guy.salvageId = 'plank';
    try {
      yield* walkTo(SV.pileX() - 2, { carry: true, speed: 12 });
      yield* hold('crouch', 0.8);
    } finally { guy.prop = null; guy.salvageId = null; SV.inUse = {}; }
  };
  // Swim back in, pushing the board.
  function* paddleIn(board, shore, wl) {
    const guy = G(), w = W();
    guy.swim = true; guy.free = true; guy.face = shore > guy.x ? 1 : -1;
    yield* wait(30, (t, dt) => {
      guy.x = toward(guy.x, shore, 6 * dt); guy.bed = wl + 3;
      const s = Math.sin(t * 6);
      guy.setPose('swim', { a1s: 170 + s * 40, a2s: 150 - s * 40, l1h: 10 + s * 15, l2h: -10 - s * 15 });
      board.x = guy.x + guy.face * 4; board.y = wl + 1;
      if (guy.x === shore) return false;
    });
    guy.swim = false; guy.free = false; guy.bed = null; guy.x = w.clampX(guy.x);
    board.x = guy.x + guy.face * 3; board.y = w.groundY(guy.x) - 1;
  }
  B.addCalm('surf', 2, (e) => (have('plank') && !(CW.shark && CW.shark.active()) && e.dark < 0.3 && e.storm < 0.25 && B.part(e) === 'day' ? 0.6 + e.wind : 0), 480);

  // ---- the football ---------------------------------------------------------------------------------
  // Keepy-uppy (he remembers his best), a few headers, a shot at the palm trunk; now and then a big kick
  // lands it in the sea: mostly he swims out for it, sometimes it floats off and that's the end of the ball.
  A.football = function* () {
    const guy = G(), w = W(), st = S(), c = st.salvage;
    if (!have('ball')) return;
    const home = SV.ballX();
    yield* walkTo(home - 4);
    guy.face = 1;
    yield* hold('crouch', 0.7);
    SV.inUse = { ball: 1 };
    // Where the ball is: at his feet while he dribbles, else wherever it was kicked.
    const ball = { x: home, y: w.groundY(home), dribble: false, gone: false };
    const at = () => (ball.dribble ? [guy.x + guy.face * 3, w.groundY(guy.x + guy.face * 3)] : [ball.x, ball.y]);
    B.props.ball = { front: true, draw: () => { if (!ball.gone) { const [x, y] = at(); SV.drawItem('ball', x, y, false); } } };
    const foot = () => w.groundY(guy.x) - 2;
    const kickPose = (leg, k, extra) => guy.setPose('stand', Object.assign(leg ? { l1h: 3 + 55 * k, l1k: 25 * k } : { l2h: -3 + 55 * k, l2k: 25 * k }, { a1s: 30, a2s: -30, a1e: 20, a2e: 20 }, extra || {}));
    let lost = false;
    try {
      ball.dribble = true;
      const spot = Math.round((w.fire.x + w.palm.x) / 2);
      yield* walkTo(spot, { speed: 12 });
      ball.dribble = false; [ball.x, ball.y] = at();

      // Keepy-uppy.
      say(pick(['KEEPY-UPPY', 'WATCH THIS', 'OLE!']), 1.4);
      yield* hold('stand', 1, null, { head: 14 });
      const n = 2 + Math.floor(Math.pow(Math.random(), 1.6) * 22);
      for (let i = 1; i <= n; i++) {
        const T = rnd(0.65, 0.85), h = rnd(7, 12), leg = i % 2;
        yield* wait(T, (t) => {
          const u = Math.min(1, t / T);
          ball.x = guy.x + guy.face * 3; ball.y = foot() - h * 4 * u * (1 - u);
          kickPose(leg, Math.max(0, 1 - u * 5), { head: 14 - 16 * Math.sin(Math.PI * u) });
        });
        if (i >= 3) say(String(i), 0.55);
      }
      // Missed it: it bounces off and rolls away.
      const rollTo = w.clampX(guy.x + guy.face * rnd(8, 16));
      yield* wait(1.4, (t, dt) => { ball.x = toward(ball.x, rollTo, 14 * dt); ball.y = w.groundY(ball.x) - Math.round(Math.abs(Math.sin(t * 7)) * 3 * Math.max(0, 1 - t)); kickPose(0, 0, { head: 10 }); });
      if (n > (c.juggle | 0) && n >= 5) {
        const before = c.juggle | 0;
        c.juggle = n; st.save();
        say('RECORD! ' + n, 1.8);
        yield* hop(1.6);
        // Worth writing down when it passes 10, 20, ...
        if (n >= 10 && Math.floor(n / 10) > Math.floor(before / 10) && CW.journal) CW.journal.add('salvage', `Did ${n} keepy-uppies with the football. A new record.`, { id: 'ball' });
      } else say(pick(['OOPS', 'ARGH', 'NEARLY', n + '. NOT BAD']), 1.3);
      yield* walkTo(ball.x - guy.face * 3);

      // A few headers, from a throw.
      if (Math.random() < 0.45) {
        guy.face = Math.random() < 0.5 ? 1 : -1;
        yield* hold('crouch', 0.6);
        const top = () => headY() - 1, k = 2 + Math.floor(Math.random() * 4);
        say('HEADERS!', 1.2);
        for (let i = 0; i < k; i++) {
          const T = 0.8, h = rnd(8, 12);
          yield* wait(T, (t) => { const u = Math.min(1, t / T); ball.x = guy.x + guy.face; ball.y = top() - h * 4 * u * (1 - u); guy.setPose('stand', { head: -20 + (u < 0.15 ? 14 : 0), a1s: 20, a2s: -20, lean: -4 }); });
        }
        yield* wait(0.5, (t) => { ball.y = Math.min(foot() - 6, ball.y + 2); guy.setPose('stand', { a1s: 80, a2s: 80, a1e: 30, a2e: 30, head: 10 }); });
        ball.dribble = true;
        say(pick(['TA-DA', 'GOAL!', 'HE SCORES']), 1.3);
        yield* hold('cheer', 1.3);
      }

      // A shot at the palm trunk: it bounces back. Sometimes a coconut comes down too.
      if (Math.random() < 0.6) {
        ball.dribble = true;
        yield* walkTo(w.palm.x - 22, { speed: 12 });
        guy.face = 1; ball.dribble = false; [ball.x, ball.y] = at();
        yield* hold('stand', 0.6, null, { head: 6 });
        const x0 = ball.x, x1 = w.palm.x - 2;
        yield* wait(0.45, (t) => { const u = Math.min(1, t / 0.45); ball.x = x0 + (x1 - x0) * u; ball.y = w.groundY(ball.x) - Math.sin(Math.PI * u) * 5; kickPose(1, Math.max(0, 1 - u * 3)); });
        w.palm.shake = Math.max(w.palm.shake, 0.7);
        if (w.coconuts > 0 && Math.random() < 0.25) { w.dropCoconut(); say('BONK', 1.2); }
        const back = guy.x + 3;
        yield* wait(0.9, (t, dt) => { ball.x = toward(ball.x, back, 22 * dt); ball.y = w.groundY(ball.x); });
        say(pick(['GOAL!', 'POST!', 'SAVED BY THE PALM']), 1.4);
        yield* hold('cheer', 1.2);
      }

      // The big one: into the sea.
      if (Math.random() < 0.12) {
        ball.dribble = false; [ball.x, ball.y] = at();
        const side = outward(guy.x), shore = side < 0 ? w.shoreL + 1 : w.shoreR - 1, wl = Math.round(w.wl);
        guy.face = side;
        say('BIG ONE!', 1);
        yield* hold('stand', 0.8, null, { head: 6 });
        const x0 = ball.x, y0 = ball.y, x1 = shore + side * rnd(14, 24);
        yield* wait(1.3, (t) => { const u = Math.min(1, t / 1.3); ball.x = x0 + (x1 - x0) * u; ball.y = y0 + (wl - y0) * u - Math.sin(Math.PI * u) * 26; kickPose(1, Math.max(0, 1 - u * 4)); });
        FX().splash(x1, wl, 5);
        ball.y = wl;
        say('NOOO!', 1.2);
        yield* walkTo(shore, { speed: 18 });
        guy.face = side;
        const shark = CW.shark && CW.shark.active();
        if (shark || Math.random() < 0.35) {
          // It drifts off on the current; he watches it go.
          yield* hold('stand', rnd(6, 9), (t, dt) => { ball.x += side * 3 * dt; ball.y = wl + Math.round(Math.sin(t * 2) * 0.6); }, { head: 4, a1s: 120, a1e: 40 });
          say(shark ? 'NOT WITH THAT SHARK THERE' : pick(['BYE, BALL', 'COME BACK!', 'THERE IT GOES']), 2);
          yield* hold('slump', 3, (t, dt) => { ball.x += side * 3 * dt; });
          ball.gone = true; lost = true;
          c.have.ball = 0; st.save();
          if (CW.journal) CW.journal.add('salvage', 'Kicked the football into the sea and it floated off. I miss it already.', { id: 'ball' });
          log('football lost at sea');
        } else {
          // Swim out, push it back in.
          guy.free = true; guy.swim = true;
          FX().splash(guy.x + side * 2, wl, 4);
          const swimTo = (tx, push) => wait(30, (t, dt) => {
            guy.x = toward(guy.x, tx, 6 * dt); guy.bed = wl + 3; guy.face = Math.sign(tx - guy.x) || guy.face;
            const s = Math.sin(t * 6);
            guy.setPose('swim', { a1s: 170 + s * 40, a2s: 150 - s * 40, l1h: 10 + s * 15, l2h: -10 - s * 15 });
            if (push) { ball.x = guy.x + guy.face * 5; ball.y = wl; } else ball.y = wl + Math.round(Math.sin(t * 2) * 0.6);
            if (guy.x === tx) return false;
          });
          yield* swimTo(x1 - side * 4, false);
          yield* swimTo(shore, true);
          guy.swim = false; guy.free = false; guy.bed = null; guy.x = w.clampX(guy.x);
          ball.dribble = true;
          yield* hold('stand', 1.4, () => { guy.jitter = 0.8; if (Math.random() < 0.3) FX().drip(guy.x, w.groundY(guy.x) - 12, 1); });
          guy.jitter = 0;
          say(pick(['GOT IT', 'PHEW', 'SALTY BALL']), 1.4);
          yield* hold('stand', 1.2);
        }
      }

      if (!lost) {
        ball.dribble = true;
        yield* walkTo(home - 3, { speed: 12 });
        ball.dribble = false; ball.x = home; ball.y = w.groundY(home);
        yield* hold('crouch', 0.6);
      }
    } finally {
      delete B.props.ball; SV.inUse = {};
      guy.swim = false; guy.free = false; guy.bed = null; guy.jitter = 0;
      guy.x = w.clampX(guy.x);
    }
  };
  B.addCalm('football', 2, (e) => (have('ball') && B.since('football') > 2.5 * 3600 && e.dark < 0.3 && e.storm < 0.3 && !(e.rain > 0.2) && (B.part(e) === 'day' || B.part(e) === 'morning') ? 0.3 : 0), 480);
})();
