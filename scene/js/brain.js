// What he does. Activities are generators (one step per frame, receiving dt); a higher-priority activity
// interrupts a lower one. Urgent: bonfire 9 > shave 8 > storm 7 > sleep/nap 6 > fireworks 5 > meals 4.
// Calm time is picked by freshness (sched.js): what he has not done for a while is likelier, and never the
// same thing twice in a row. Each activity gets (data, p): p is its progress, saved in snapshots so that
// after a restart he can carry on where he was.
window.CW = window.CW || {};
CW.brain = (function () {
  const B = { cur: null, forced: null, meals: {}, morning: '', lastCalm: null, recent: [], lastDish: null, lastDone: {}, needRod: false, pile: [], props: {}, snapAt: 0, ready: false };
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures;
  const PL = CW.projLogic, F = CW.fishLogic, K = CW.foodLogic;
  const say = (t, s) => CW.fx.say(t, s);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const dayKey = () => CW.env.now.toDateString();
  const nowS = () => CW.env.now.getTime() / 1000;
  // The day part for free time: lunch counts as day, dinner as day or evening depending on the light.
  const part = (e) => (e.dayPart === 'lunch' ? 'day' : e.dayPart === 'dinner' ? (e.dark > 0.3 ? 'evening' : 'day') : e.dayPart);
  B.part = part;
  const log = (t) => { if (CW.stats.host) window.chrome.webview.postMessage({ type: 'log', text: t }); };
  const JW = (k, x, d) => (CW.journal ? CW.journal.add(k, x, d) : null);

  // ---- step helpers -------------------------------------------------------------------------
  function* wait(secs, fn) { let t = 0; while (t < secs) { const dt = yield; t += dt; if (fn && fn(t, dt) === false) return; } }
  function* hold(pose, secs, fn, over) { G().setPose(pose, over); yield* wait(secs, fn); }
  function* walkTo(x, opt) {
    opt = opt || {};
    const guy = G();
    for (let n = 0; n < 5000; n++) {
      const raw = typeof x === 'function' ? x() : x;
      const tx = opt.free ? raw : W().clampX(raw);
      const d = tx - guy.x;
      if (Math.abs(d) < 0.6) break;
      const dt = yield;
      const step = Math.min(Math.abs(d), (opt.speed || 14) * dt);
      guy.walkStep(step / Math.max(1e-6, (opt.speed || 14)), Math.sign(d), opt.speed || 14, opt.carry);
    }
    guy.setPose(opt.carry ? 'carry' : 'stand');
    if (opt.face) guy.face = opt.face;
  }
  const outward = (x) => (x >= W().cx ? 1 : -1);
  const shoreFor = (x) => (outward(x) > 0 ? W().shoreR - 1 : W().shoreL + 1);
  const headY = () => (G().headTop ? G().headTop[1] : W().groundY(G().x) - 22);
  function* hop(secs) { const guy = G(); try { yield* hold('cheer', secs, (t) => { guy.hop = Math.max(0, Math.sin(t * 10)) * 2; }); } finally { guy.hop = 0; } }

  // Hammering, with the odd hit on the thumb.
  function* hammer(secs, pose) {
    const guy = G();
    guy.prop = 'hammer';
    try {
      for (let t0 = 0; t0 < secs; t0 += 2) {
        let next = 0;
        yield* hold(pose || 'kneel', 2, (t) => {
          const s = Math.sin(t * 10);
          guy.target.a1s = (pose === 'stand' ? 120 : 70) + s * 45; guy.target.a1e = 25;
          if (s < -0.97 && t > next) { next = t + 0.3; const J = guy.joints(); FX().puff(J.h1[0], J.h1[1] + 1, [214, 190, 140], 1); }
        });
        if (Math.random() < 0.04) {
          say('OUCH', 1.2); guy.prop = null;
          yield* hold('stand', 1.4, (t) => { guy.hop = Math.abs(Math.sin(t * 9)) * 2; guy.target.a1s = 40 + Math.sin(t * 20) * 30; });
          guy.hop = 0; guy.prop = 'hammer';
        }
      }
    } finally { guy.prop = null; guy.hop = 0; }
  }
  // Up the lookout ladder (beside the hut) and onto its deck; and back down.
  function* climbUp() {
    const guy = G(), h = S().sites.hut, lx = h.x1 + 5;
    yield* walkTo(lx);
    guy.free = true; guy.x = lx; guy.face = -1;
    const g0 = W().groundY(lx), top = h.deck - 1;
    yield* wait((g0 - top) / 7, (t) => {
      guy.bed = Math.max(top, g0 - t * 7);
      const s = Math.sin(t * 8);
      guy.setPose('cheer', { a1s: 150 + s * 20, a2s: 150 - s * 20, l1h: 30 + s * 25, l1k: 40, l2h: 30 - s * 25, l2k: 40 });
    });
    guy.bed = top;
    yield* walkTo(h.x + 3, { free: true });
  }
  function* climbDown() {
    const guy = G(), h = S().sites.hut, lx = h.x1 + 5;
    yield* walkTo(lx, { free: true });
    const g0 = W().groundY(lx), top = h.deck - 1;
    yield* wait((g0 - top) / 8, (t) => {
      guy.bed = Math.min(g0, top + t * 8);
      const s = Math.sin(t * 8);
      guy.setPose('cheer', { a1s: 150 + s * 20, a2s: 150 - s * 20, l1h: 30 + s * 25, l1k: 40, l2h: 30 - s * 25, l2k: 40 });
    });
    guy.bed = null; guy.free = false;
    yield* hold('stand', 0.4);
  }

  // ---- activities ---------------------------------------------------------------------------
  const A = {};

  A.wander = function* () {
    const w = W(), guy = G();
    // Pick a spot that is not hidden under a desktop icon.
    let x = rnd(w.shoreL + 4, w.shoreR - 4);
    for (let i = 0; i < 8 && CW.icons.covers(x, w.groundY(x) - 22, w.groundY(x)); i++) x = rnd(w.shoreL + 4, w.shoreR - 4);
    yield* walkTo(x);
    const r = Math.random();
    if (r < 0.35) {
      // A long sit, looking out to sea.
      guy.face = outward(guy.x);
      yield* hold('sit', rnd(40, 120), (t) => {
        guy.target.head = Math.sin(t * 0.15) * 8;
        if (Math.random() < 0.003) say(pick(['...', 'HM', '?', 'NICE DAY']));
      });
    } else if (r < 0.5 && CW.env.storm < 0.3) {
      // Lying in the sand, hands behind the head.
      yield* hold('lie', rnd(60, 150), () => { if (Math.random() < 0.002) say(pick(['AAH', '...'])); }, { a1s: 172, a2s: 168 });
      yield* hold('sit', 1.5);
    } else if (r < 0.62) {
      yield* hold('scratch', 2.5, (t) => { guy.target.a1e = 150 + Math.sin(t * 14) * 12; });
      yield* hold('stand', 1);
    } else if (r < 0.8) {
      yield* hold('stand', rnd(6, 12), (t) => { if (Math.floor(t * 2) % 3 === 0 && Math.random() < 0.05) FX().note(guy.x + guy.face * 3, CW.world.groundY(guy.x) - 20); });
    } else {
      for (let i = 0; i < 3; i++) { guy.face = -guy.face; yield* hold('stand', rnd(0.8, 1.6), null, { head: Math.random() < 0.5 ? -12 : 8 }); }
    }
  };

  // ---- fishing ------------------------------------------------------------------------------
  const TROPHY = new Set(['tuna', 'swordfish', 'moonfish', 'barracuda', 'mahi', 'grouper']);
  const edible = (c) => !['boot', 'can', 'puffer', 'lionfish', 'clown', 'reefshark', 'golden', 'serpent'].includes(c.id);

  function* release() {
    const guy = G(), w = W();
    yield* hold('cheer', 0.4, null, { a1s: 120 });
    FX().splash(guy.x + guy.face * 14, Math.round(w.wl) + 3, 6);
    guy.catch = null; guy.prop = 'rod';
    yield* hold('stand', 0.6);
  }

  // He has it in his hands: what now? Returns {fish, trophy} to keep, or null. Each catch goes in his logbook.
  function* landed(c, mustCatch) {
    const out = { rec: null, how: 'free' };
    const r = yield* landedRaw(c, mustCatch, out);
    const how = r ? (r.trophy ? 'trophy' : 'kept') : out.how;
    if (CW.journal) CW.journal.fish(c, how, out.rec);
    return r;
  }
  function* landedRaw(c, mustCatch, out) {
    const guy = G(), w = W(), st = S();
    const rec = F.record(st.fishLog, c);
    out.rec = rec;
    st.save();
    log(`caught ${c.id} ${c.len}px ${c.kg}kg${rec.first ? ' (first)' : rec.best ? ' (record)' : ''}`);
    guy.prop = 'catch'; guy.catch = c;
    if (c.id === 'boot') {
      say('?', 1.5);
      guy.prop = 'boot'; guy.catch = null;
      yield* hold('carry', 1.2);
      w.beach.push({ kind: 'boot', x: guy.x - guy.face * 6, t: 0, life: 400 });
      guy.prop = 'rod';
      return null;
    }
    if (c.id === 'puffer') {
      yield* hold('stand', 0.9, null, { a1s: 90, a1e: 10 });
      c.puffed = true;
      FX().puff(guy.x + guy.face * 6, headY() + 8, [232, 216, 150], 4);
      say('!', 1);
      yield* hold('stand', 1.4, null, { a1s: 100, a1e: 0, lean: -14, head: 10 });
      say('NOPE', 1.4);
      yield* release();
      return null;
    }
    if (c.id === 'golden') {
      say('GOLDEN!', 1.8);
      yield* hold('cheer', 2, () => { if (Math.random() < 0.4) { const J = guy.joints(); FX().sparkle(J.h1[0], J.h1[1]); } });
      say('A WISH...', 2.2);
      yield* hold('stand', 2.4, null, { head: -12, a1s: 90 });
      yield* release();
      for (let i = 0; i < 10; i++) FX().sparkle(guy.x + guy.face * 14, Math.round(w.wl) - 2);
      yield* hold('stand', 1.5, null, { head: 10 });
      return null;
    }
    if (c.id === 'squid') {
      FX().puff(guy.x + guy.face * 3, headY() + 3, [36, 26, 44], 8);
      say('BLEH', 1.4);
      yield* hold('stand', 1.4, null, { head: 20, a1s: 60 });
    }
    if (c.id === 'can') {
      say(pick(['A CAN?', 'RECYCLING']), 1.5);
      yield* hold('carry', 1.2);
      w.beach.push({ kind: 'can', x: guy.x - guy.face * 6, t: 0, life: 400 });
      guy.prop = 'rod'; guy.catch = null;
      return null;
    }
    if (c.id === 'lionfish') {
      say('LIONFISH', 1.4);
      yield* hold('stand', 1.2, null, { a1s: 90, a1e: 10 });
      say('OUCH!', 1.2);
      yield* hold('stand', 1.2, (t) => { guy.target.a1e = 30 + Math.sin(t * 22) * 30; }, { lean: -10, head: 12 });
      say('SPIKY ONE', 1.4);
      yield* release();
      return null;
    }
    if (c.id === 'clown') {
      say('CLOWNFISH', 1.5);
      yield* hold('stand', 1.5, null, { a1s: 90, a1e: 30, head: 12 });
      say(pick(['TOO CUTE', 'GO HOME, LITTLE ONE', 'AWW']), 1.6);
      yield* release();
      return null;
    }
    if (c.id === 'reefshark') {
      say('SHARK!', 1.4);
      yield* hold('stand', 1.4, null, { lean: -16, a1s: 120, a2s: 120, head: -8 });
      say(F.kgText(c.kg), 1.2);
      yield* hold('carry', 1.2);
      say(pick(['OFF YOU GO', 'NO HARD FEELINGS', 'BYE!']), 1.5);
      yield* release();
      if (CW.shark) CW.shark.mishap('reefshark');
      return null;
    }
    if (c.id === 'eel') {
      say('SLIPPERY', 1.4);
      yield* hold('stand', 1.6, (t) => { guy.target.a1s = 90 + Math.sin(t * 16) * 25; guy.target.lean = Math.sin(t * 9) * 6; });
    }
    // Show it off: the name, then the size.
    const big = c.len >= 9;
    say(c.name, 1.8);
    yield* hold(big ? 'carry' : 'cheer', 1.8, null, big ? null : { a2s: 10 });
    say(F.kgText(c.kg), 1.6);
    yield* hold('stand', 1.6, null, { a1s: 90, a1e: 10 });
    if (rec.first && c.tier !== 'common') { say('NEW!', 1.5); yield* hop(1.5); }
    else if (rec.best) { say('RECORD!', 1.6); yield* hop(1.6); }
    // A first catch or a new record of a big one goes up on the palm (for a day).
    if ((rec.first || rec.best) && TROPHY.has(c.id) && st.trophies.length < 3) return { fish: c, trophy: true };
    if (mustCatch) return { fish: c };
    if (st.basket.length + B.pile.length >= 4) { out.how = 'full'; say(pick(['TOO MANY', 'GO ON']), 1.4); yield* release(); return null; }
    if (c.len <= 3 && Math.random() < 0.5) { out.how = 'small'; say('TOO SMALL', 1.4); yield* release(); return null; }
    return { fish: c };
  }

  // The legendary one takes the bait, the line and the rod.
  function* serpent() {
    const guy = G(), w = W(), b = guy.bobber;
    b.tight = true;
    say('!!', 1.2);
    const sv = (B.serpent = { x: b.x + guy.face * 4, dir: -guy.face, t: 0, phase: 'tug' });
    try {
      yield* wait(2.6, (t) => {
        guy.rodA = 25 - t * 6; guy.setPose('fish', { lean: -20 }); guy.jitter = 1.4;
        b.under = Math.sin(t * 20) > 0;
        if (Math.random() < 0.3) FX().splash(b.x, Math.round(w.wl) + 2, 1);
      });
      guy.jitter = 0; guy.bobber = null; guy.prop = null;
      FX().splash(sv.x, Math.round(w.wl), 12);
      sv.phase = 'rise';
      say('!!!', 1.5);
      yield* wait(4.5, (t) => { sv.t = t; guy.setPose('sit', { lean: -14, head: -16, a1s: 120, a2s: 110 }); });
      sv.phase = 'dive'; sv.t = 0;
      yield* wait(1.6, (t) => { sv.t = t; });
      FX().splash(sv.x, Math.round(w.wl), 10);
    } finally { B.serpent = null; guy.jitter = 0; }
    B.needRod = true;
    log('the sea serpent took the rod');
    say('MY ROD...', 2);
    JW('fish', CW.journalLogic.fishLine({ id: 'serpent' }), { id: 'serpent', name: 'SEA SERPENT', kg: 0, tier: 'legendary', how: 'lost' });
    yield* hold('slump', 3);
    return 'lost';
  }

  // A heavy fish: a battle of minutes. It takes line, he pumps it back, some kinds jump, now and then they both
  // rest; on its runs it pulls him to the water's edge. Whether he loses it depends on its weight (F.battle).
  // Returns the seconds it took, or 'lost'.
  function* bigFight(c, bt, safe, forceLose) {
    const guy = G(), w = W(), wl = Math.round(w.wl), side = guy.face, b = guy.bobber;
    const lostAt = forceLose ? bt.secs * rnd(0.3, 0.5) : !safe && Math.random() < bt.lose ? bt.secs * rnd(0.4, 0.92) : null;
    const cur = B.cur, prio0 = cur ? cur.prio : 0;
    if (cur) cur.prio = Math.max(prio0, 4.5); // not even lunch gets him off this one
    b.fish = null; b.under = true; b.tight = true;
    let far = 0.7, phase = 'run', pt = 0, plen = rnd(4, 7), talk = rnd(6, 10), jump = null, jumped = false, end = 0;
    say(pick(['WHOA! A BIG ONE!', 'ITS HEAVY!', 'THIS ONE IS HUGE!']), 1.8);
    const LINES = { run: ['ITS TAKING LINE!', 'HOLD ON!', 'NO NO NO!', 'EASY... EASY...'], pump: ['COME ON!', 'COME TO PAPA', 'HEAVE!', 'GOT YOU NOW'], rest: ['MY ARMS...', 'YOU WONT WIN', 'PHEW...', 'WHO IS CATCHING WHO?'] };
    try {
      yield* wait(bt.secs + 90, (t, dt) => {
        if (lostAt != null && t >= lostAt) return false;
        const tired = t > bt.secs * 0.8; // by now the fish tires and he wins the line back
        if (tired && far < 0.04 && !jump) { end = t; return false; }
        pt += dt;
        if (!jump && pt > plen) {
          pt = 0;
          const r = Math.random();
          phase = tired ? (r < 0.8 ? 'pump' : 'rest') : r < 0.4 ? 'run' : r < 0.8 ? 'pump' : 'rest';
          plen = phase === 'rest' ? rnd(3, 6) : rnd(5, 10);
          if (bt.jumps && !tired && Math.random() < 0.3) jump = { t: 0, h: rnd(8, 13) };
        }
        if (jump) {
          if (jump.t === 0) { FX().splash(b.x, wl + 2, 6); say(jumped ? pick(['THERE IT IS AGAIN!', 'LOOK AT IT GO!']) : pick(['LOOK AT THE SIZE OF IT!', 'A ' + c.name + '!']), 1.8); }
          jump.t += dt;
          const u = Math.min(1, jump.t / 1.1);
          b.fish = c; b.under = false; b.y = wl + 3 - Math.round(4 * jump.h * u * (1 - u));
          if (u >= 1) { FX().splash(b.x, wl + 2, 7); b.fish = null; b.under = true; b.y = wl + 3; jump = null; jumped = true; }
        }
        const k = phase === 'run' ? 1 : phase === 'pump' ? 0.6 : 0.2;
        if (phase === 'run') far = Math.min(1.3, far + dt * 0.05);
        else if (phase === 'pump') far = Math.max(0, far - dt * (tired ? 0.08 : 0.045) * (Math.sin(t * 3) > -0.2 ? 1 : 0.2));
        // A run drags him toward the water; pumping he steps back again.
        const edge = side > 0 ? w.shoreR - 2 : w.shoreL + 2;
        if (phase === 'run' && Math.abs(edge - guy.x) > 0.5) guy.x += Math.sign(edge - guy.x) * dt * 1.2;
        if (phase === 'pump' && Math.random() < dt * 0.4) guy.x -= side * 0.5;
        guy.x = w.clampX(guy.x); guy.face = side;
        b.x = guy.x + side * (8 + far * 32) + Math.sin(t * 5) * k;
        guy.rodA = 38 + (phase === 'rest' ? 10 : 0) + Math.sin(t * (phase === 'run' ? 15 : 6)) * (3 + 5 * k);
        const pump = phase === 'pump' ? Math.sin(t * 3) : 0;
        guy.setPose('stand', { lean: -12 - 8 * k + pump * 6, head: phase === 'rest' ? 10 : -4, a1s: 72 + pump * 18, a1e: 30, a2s: 64 + pump * 18, a2e: 34, l1h: 16, l1k: 12, l2h: -20, l2k: 6 });
        guy.jitter = phase === 'run' ? 0.7 : phase === 'pump' ? 0.3 : 0;
        if (Math.random() < dt * (phase === 'run' ? 1.2 : 0.4)) FX().splash(b.x + rnd(-2, 2), wl + 2, phase === 'run' ? 3 : 1);
        if ((talk -= dt) < 0) { talk = rnd(9, 16); say(pick(LINES[phase]), 1.6); }
      });
    } finally {
      guy.jitter = 0;
      if (cur) cur.prio = prio0;
    }
    if (lostAt == null) return end || bt.secs;
    guy.bobber = null; guy.rodA = 80;
    say(pick(['NOOOO!', 'THE LINE SNAPPED!', 'IT THREW THE HOOK!']), 2);
    yield* hold('sit', 2.5, null, { lean: -16, head: -10 }); // on his backside in the sand
    yield* hold('slump', 3, null, { head: 12 });
    say(pick(['IT WAS HUGE...', 'NEXT TIME, FISH', 'ALL THAT FOR NOTHING']), 2.2);
    yield* hold('slump', 2.5);
    const mins = Math.max(1, Math.round(lostAt / 60));
    const after = jumped ? pick(['It jumped once and I saw how big it was. That hurts the most.', 'My arms are still shaking.']) : pick(['My arms are still shaking.', 'I sat in the sand and stared at the sea for a while.']);
    JW('fish', `Fought ${jumped ? 'a ' + c.name.toLowerCase() : 'something huge'} for ${mins === 1 ? 'a minute' : mins + ' minutes'} and then it got away. ${after}`, { id: c.id, how: 'lost' });
    log(`a ${c.id} of ${c.kg} kg got away after ${Math.round(lostAt)} s`);
    if (CW.shark) CW.shark.mishap('lost');
    return 'lost';
  }

  // One cast. Returns {fish, trophy} to keep, null, or 'lost'.
  function* oneCast(mustCatch, last) {
    const guy = G(), w = W(), e = CW.env;
    guy.prop = 'rod';
    guy.rodA = 100; yield* wait(0.3);
    guy.rodA = 30;
    guy.bobber = { x: guy.x + guy.face * rnd(18, 28), y: Math.round(w.wl) + 3 };
    FX().splash(guy.bobber.x, guy.bobber.y, 3);
    const bx = guy.bobber.x;
    yield* wait(mustCatch ? rnd(8, 20) : rnd(12, 35), (t) => { guy.bobber.x = bx + Math.sin(t * 0.8) * 0.6; guy.bobber.y = Math.round(w.wl) + 3 + (Math.sin(t * 2.2) > 0.6 ? 1 : 0); });
    const month = e.now.getMonth(), winter = month === 11 || month <= 1;
    if (!(mustCatch && last) && !CW.stats.fish && Math.random() > (winter ? 0.38 : 0.5)) {
      guy.bobber = null;
      yield* hold('fish', 1, null, { head: 20 });
      say(pick(['...', 'HM', 'NOTHING']), 1.4);
      return null;
    }
    yield* wait(1.4, (t) => { guy.bobber.under = Math.sin(t * 18) > 0; });
    guy.bobber.under = false;
    say('!', 1.2);
    let c = F.roll({ night: e.dark > 0.5, storm: e.storm, month, force: CW.stats.fish });
    CW.stats.fish = null; // a species forced by a preview bites once
    if (mustCatch && last && !edible(c)) c = F.roll({ force: pick(['mackerel', 'bream', 'snapper']), month });
    if (c.id === 'serpent') return yield* serpent();
    // Reel it in: big ones fight; heavy ones are a battle of minutes (bigFight).
    const sp = F.byId[c.id], fight = 0.8 + (sp.fight || 0.4) * (0.5 + c.len / 10);
    const qb = CW.stats.q && CW.stats.q.get('battle'); // preview: ?battle=win or ?battle=lose
    if (qb) { c.kg = Math.max(c.kg, 30); c.len = sp.len[1]; }
    const bt = F.battle(c);
    if (bt) {
      const r = yield* bigFight(c, bt, (mustCatch && last) || qb === 'win', qb === 'lose');
      if (r === 'lost') return null;
      c.fought = Math.max(1, Math.round(r / 60));
      guy.bobber.fish = c; guy.bobber.under = false; guy.bobber.y = Math.round(w.wl) + 3;
      say(pick(['GOT IT!', 'YES! YES!', 'GOTCHA!']), 1.6);
    } else {
    guy.bobber.tight = true; guy.bobber.fish = c;
    let sp2 = 0;
    yield* wait(fight, (t) => {
      guy.rodA = 55 + Math.sin(t * 11) * (6 + (sp.fight || 0) * 5);
      guy.setPose('fish', { lean: -10 - (sp.fight || 0) * 4 });
      guy.jitter = sp.fight ? 0.6 : 0;
      guy.bobber.x += Math.sin(t * 7) * 0.4;
      if (t > sp2) { sp2 = t + 0.5; FX().splash(guy.bobber.x, Math.round(w.wl) + 2, sp.fight ? 3 : 1); }
    });
    guy.jitter = 0;
    // Now and then it gets away (a big fighter more often); with the shark about, it may take it off the line.
    const shark = CW.shark && CW.shark.visible() && Math.random() < 0.3;
    if (!(mustCatch && last) && !CW.stats.fish && (shark || Math.random() < (sp.fight ? 0.06 : 0.02))) {
      const bx2 = guy.bobber.x;
      if (shark) {
        CW.shark.snatch(bx2);
        yield* wait(1.6, (t) => { guy.rodA = 55 + Math.sin(t * 20) * 12; guy.setPose('fish', { lean: -14 }); if (Math.random() < 0.2) FX().splash(bx2, Math.round(w.wl) + 2, 4); });
        for (let i = 0; i < 4; i++) FX().splash(bx2, Math.round(w.wl) + 1, 5);
        CW.shark.fin.target = null;
      }
      guy.bobber = null; guy.rodA = 75;
      say(shark ? 'HEY! THAT WAS MINE' : pick(['SNAP!', 'IT GOT AWAY!', 'NOOO']), 1.6);
      yield* hold('slump', 2.2, null, { head: 10 });
      log(shark ? `the shark took a ${c.id}` : `a ${c.id} got away`);
      if (shark) JW('fish', 'The shark took a fish right off my line. The cheek of it.', { id: 'reefshark', how: 'lost' });
      else if (c.len >= 9) JW('fish', `A big one got away. ${pick(['It was THIS big.', 'Snapped the line clean off.', 'I saw it jump.'])}`, { id: c.id, how: 'lost' });
      if (CW.shark && !shark) CW.shark.mishap('lost');
      return null;
    }
    }
    yield* wait(1.2, (t) => {
      guy.bobber.x += (guy.x + guy.face * 9 - guy.bobber.x) * Math.min(1, t * 0.2);
      guy.bobber.y += (w.groundY(guy.x) - 14 - guy.bobber.y) * Math.min(1, t * 0.2);
    });
    guy.bobber = null;
    return yield* landed(c, mustCatch);
  }

  // opts.mustCatch: for a meal; returns the fish in his hands (prop 'catch').
  A.fishing = function* (opts) {
    opts = opts || {};
    const guy = G(), w = W(), st = S();
    const sx = shoreFor(guy.x);
    yield* walkTo(sx);
    guy.face = outward(sx);
    if (B.needRod) {
      say('NEW ROD', 1.6);
      yield* hold('sit', 6, (t) => { guy.target.a1e = 60 + Math.sin(t * 10) * 20; guy.target.head = 16; });
      B.needRod = false;
    }
    guy.prop = 'rod'; guy.rodA = 70;
    yield* hold('fish', 0.6);
    let dinner = null;
    try {
      const tries = opts.mustCatch ? 8 : Math.ceil(rnd(1.5, 4));
      for (let i = 0; i < tries; i++) {
        const r = yield* oneCast(opts.mustCatch, i === tries - 1);
        if (r === 'lost') return null;
        if (r && opts.mustCatch && !r.trophy) { dinner = r.fish; return dinner; }
        if (r) {
          // Put it on the sand next to him and cast again.
          r.fish.trophy = !!r.trophy;
          B.pile.push(r.fish);
          guy.catch = null; guy.prop = 'rod';
          yield* hold('crouch', 0.6);
          if (st.basket.length + B.pile.length >= 4) break;
        }
        guy.prop = 'rod'; guy.rodA = 70;
        yield* hold('fish', 1);
      }
      guy.prop = null;
      // Bring the catch home: food to the basket / drying rack, a first rare one up on the palm. Each fish
      // stays in B.pile until it is stored, so an interruption or a save on the way loses nothing.
      B.pileCarried = true;
      const food = B.pile.filter((f) => !f.trophy), trophies = B.pile.filter((f) => f.trophy);
      const store = (f) => { const i = B.pile.indexOf(f); if (i >= 0) B.pile.splice(i, 1); if (f.trophy) st.addTrophy(f); else st.addFish(f); };
      if (food.length) {
        guy.prop = 'catch'; guy.catch = food[0];
        yield* walkTo(st.storeX() + (guy.x > st.storeX() ? 5 : -5));
        guy.face = st.storeX() > guy.x ? 1 : -1;
        yield* hold('crouch', 1);
        for (const f of food) store(f);
        guy.prop = null; guy.catch = null;
        say(food.length > 1 ? pick(['DINNER X' + food.length, 'STOCKED']) : pick(['FOR LATER', 'DINNER']), 1.5);
        yield* hold('stand', 1);
      }
      for (const f of trophies) {
        guy.prop = 'catch'; guy.catch = f;
        yield* walkTo(w.palm.x + 6);
        guy.face = -1;
        yield* hold('stand', 0.5);
        guy.prop = 'hammer';
        yield* hammer(3, 'stand');
        store(f);
        guy.prop = null; guy.catch = null;
        say(pick(['TROPHY!', 'LOOK AT THAT']), 1.8);
        yield* hold('cheer', 1.5, null, { head: -10 });
      }
    } finally {
      B.pileCarried = false;
      if (guy.prop === 'rod') guy.prop = null;
      guy.bobber = null; guy.jitter = 0;
      if (!dinner) guy.catch = null;
      // Interrupted with fish on the sand: they still end up in the basket.
      for (const f of B.pile.splice(0)) { if (f.trophy) st.addTrophy(f); else st.addFish(f); }
    }
    return null;
  };

  // ---- kitchen --------------------------------------------------------------------------------
  const recipe = (id) => K.RECIPES.concat(K.DRINKS).find((r) => r.id === id) || null;

  // Fetch what a dish needs: a coconut off the palm, the rest from the kitchen corner / basket.
  function* fetchFor(r) {
    const guy = G(), w = W(), st = S();
    if (r.needs.coconut) {
      yield* walkTo(() => w.palm.x + 5);
      guy.face = -1;
      yield* hold('push', 1.6, (t) => { guy.target.lean = 22 + Math.sin(t * 16) * 6; w.palm.shake = 1; });
      FX().puff(guy.x - 2, w.groundY(guy.x), [104, 70, 40], 3);
      yield* hold('crouch', 0.6);
    }
    if (Object.keys(r.needs).some((k) => k !== 'coconut')) {
      const x = r.needs.fish ? st.storeX() : w.fire.x + (w.cx > w.fire.x ? 22 : -22);
      yield* walkTo(x + (guy.x > x ? 5 : -5));
      guy.face = x > guy.x ? 1 : -1;
      yield* hold('crouch', 1);
    }
  }

  // Cook (or prepare) r; p.cooked survives a restart.
  function* cook(r, p) {
    const guy = G(), w = W();
    const total = (r.cook || 0) + (p.fish ? p.fish.len * 1.2 : 0);
    p.cooked = Math.min(total, p.cooked || 0);
    guy.dish = { id: r.id, fish: p.fish, cook: total ? p.cooked / total : 1 };
    if (r.tool === 'none' || total <= 0) return;
    if (r.tool === 'board') {
      const side = guy.x < w.fire.x ? -1 : 1;
      yield* walkTo(w.fire.x + side * 13);
      guy.face = -side;
      const bx = Math.round(guy.x + guy.face * 6);
      B.props.board = { draw: () => CW.food.board(r.id, bx, W().groundY(bx) - 1, p.cooked / total) };
      guy.prop = 'knife';
      yield* hold('kneel', total - p.cooked, (t, dt) => { p.cooked += dt; guy.target.a1s = 50 + Math.abs(Math.sin(t * 9)) * 30; guy.target.a1e = 30; guy.target.head = 24; });
      return;
    }
    const side = guy.x < w.fire.x ? -1 : 1;
    yield* walkTo(w.fire.x + side * 7);
    guy.face = -side;
    w.fire.boost = 1;
    if (r.tool === 'pot') {
      B.props.pot = { draw: () => CW.food.pot(r.id, W().fire.x, W().fire.y) };
      guy.prop = 'spoon';
      yield* hold('crouch', total - p.cooked, (t, dt) => { p.cooked += dt; guy.target.a1s = 74 + Math.sin(t * 4) * 12; guy.target.a1e = 20; });
      return;
    }
    guy.prop = 'stick';
    yield* hold('warm', total - p.cooked, (t, dt) => {
      p.cooked += dt; guy.dish.cook = p.cooked / total;
      if (Math.random() < 0.02 + (p.fish ? p.fish.len * 0.004 : 0)) FX().smoke(guy.x - side * 8, w.fire.y - 8, 1);
    });
  }

  // Serve and eat (or drink) it; leftovers stay on the beach for a while.
  function* consume(r, p, drink) {
    const guy = G(), w = W();
    say(r.name, 2);
    if (r.tool === 'pot' || (r.tool === 'board' && r.id !== 'sushi')) { yield* hold('crouch', 0.8); delete B.props.pot; delete B.props.board; guy.prop = drink ? 'cup' : 'bowl'; }
    else if (r.id === 'sushi') { guy.prop = 'sushi'; }
    else if (drink) guy.prop = 'cup';
    guy.dish = { id: r.id, fish: p.fish, cook: 1 };
    yield* hold('sit', 1);
    const n = drink ? 4 : Math.max(3, Math.min(7, Math.round((p.fish ? p.fish.len : 6) / 2)));
    for (let i = 0; i < n; i++) {
      yield* hold('drink', drink ? 1.2 : 0.5, null, { head: drink ? -20 : 6, a1s: 112, a1e: 110 });
      yield* hold('sit', drink ? 1.8 : 0.6);
    }
    delete B.props.board;
    guy.prop = null; guy.dish = null;
    say(drink ? pick(['AAH', 'REFRESHING', 'MMM']) : pick(['YUM', 'TASTY', 'MMM', 'DELICIOUS']), 1.6);
    const left = { grilled: 'fishbone', soup: 'fishbone', crab: 'shell', clams: 'shell', corn: 'husk', stew: 'husk', coconutwater: 'husk', colada: 'husk' }[r.id];
    if (left) w.beach.push({ kind: left, x: guy.x + guy.face * 4, t: 0, life: 900 });
    if (p.fish && p.fish.len >= 9) {
      say('SO FULL', 1.6);
      yield* hold('lie', 6, () => { guy.eyesClosed = true; });
      guy.eyesClosed = false;
    }
    yield* hold('sit', 2);
  }

  A.meal = function* (data, p) {
    const guy = G(), st = S();
    p.key = p.key || dayKey() + CW.env.dayPart;
    if (B.meals[p.key]) return; // resumed after he had already eaten
    try {
      if (!p.took) {
        let r = recipe(p.dish);
        if (!r || !K.canMake(r, st.pantryView())) r = K.pick(K.RECIPES, st.pantryView(), { nowS: nowS(), ate: st.ate, last: B.lastDish, rnd: Math.random });
        if (!r) {
          // Nothing in the kitchen: catch something first.
          const fish = yield* A.fishing({ mustCatch: true }, {});
          if (!fish) return;
          p.dish = 'grilled'; p.fish = fish;
        } else {
          p.dish = r.id;
          yield* fetchFor(r);
          p.took = true;
          p.fish = st.useFor(r);
        }
        p.took = true;
        st.save(); // the save now says "taken", together with the emptier pantry
      }
      const r = recipe(p.dish);
      yield* cook(r, p);
      yield* consume(r, p, false);
      B.meals[p.key] = true;
      st.markAte(r.id); B.lastDish = r.id;
    } finally { W().fire.boost = 0; delete B.props.pot; delete B.props.board; guy.dish = null; if (guy.prop !== 'rod') guy.prop = null; }
  };

  // A drink, chosen by the time of day: leaf tea in the morning, water or coconut on a hot afternoon,
  // a pina colada around sunset.
  function drinkChoices(e) {
    const ids = e.dayPart === 'morning' ? ['tea', 'coconutwater', 'rain'] : part(e) === 'evening' || e.sun.alt < 8 ? ['colada', 'coconutwater', 'tea'] : ['coconutwater', 'rain', 'colada'];
    return ids.map(recipe);
  }
  B.canDrink = (e) => K.pick(drinkChoices(e), S().pantryView(), { nowS: nowS(), ate: S().ate, rnd: Math.random, recover: 4 * 3600 }) != null;
  A.drink = function* (data, p) {
    const guy = G(), st = S();
    try {
      if (p.done) return; // resumed after he had already drunk it
      if (!p.took) {
        const r = K.pick(drinkChoices(CW.env), st.pantryView(), { nowS: nowS(), ate: st.ate, rnd: Math.random, recover: 4 * 3600 });
        if (!r) return;
        p.dish = r.id;
        yield* fetchFor(r);
        p.took = true;
        st.useFor(r);
      }
      const r = recipe(p.dish);
      if (r.id === 'coconutwater') { guy.prop = 'coconut'; yield* hold('crouch', 1.5, (t) => { guy.target.a1s = 90 + Math.abs(Math.sin(t * 10)) * 40; }); say('CRACK', 0.8); }
      yield* cook(r, p);
      yield* consume(r, p, true);
      p.done = true;
      st.markAte(r.id);
      // ...and a moment to enjoy it.
      guy.face = outward(guy.x);
      yield* hold('sit', rnd(15, 40), null, { lean: -8 });
    } finally { W().fire.boost = 0; delete B.props.pot; delete B.props.board; guy.dish = null; guy.prop = null; }
  };

  // ---- vignettes ------------------------------------------------------------------------------
  A.sandcastle = function* () {
    const guy = G(), w = W();
    if (!w.castle.x) return;
    yield* walkTo(() => w.castle.x - 7);
    guy.face = 1;
    while (w.castle.stage < 4 && w.castle.x) {
      yield* hold('kneel', 5, (t) => { guy.target.a1s = 60 + Math.sin(t * 8) * 14; guy.target.a2s = 50 - Math.sin(t * 8) * 14; if (Math.random() < 0.05) FX().puff(w.castle.x - 2, w.groundY(w.castle.x) - 2, [220, 196, 140], 1); });
      w.castle.stage++;
      w.persist();
    }
    yield* hold('cheer', 1.5);
    say(pick(['TA-DA', '!']), 1.6);
    yield* hold('stand', 2);
  };

  A.bottle = function* () {
    const guy = G(), w = W(), sea = CW.sea;
    const side = Math.random() < 0.5 ? -1 : 1;
    const b = sea.spawnBottle(side);
    try {
      yield* walkTo(side > 0 ? w.shoreR - 8 : w.shoreL + 8);
      guy.face = side;
      yield* hold('sit', 60, () => !b.landed);
      yield* walkTo(() => b.x - side * 2);
      guy.face = side;
      yield* hold('crouch', 0.7);
      b.taken = true;
      guy.prop = 'bottle';
      yield* hold('read', 1.4);
      guy.prop = 'scroll';
      yield* hold('read', 4, null, { head: 22 });
      const note = pick([
        ['?', 'A bottle washed up. The note inside is in a language I do not know.'],
        ['SPAM', 'A message in a bottle! It was an advertisement for a cruise.'],
        ['...', 'A bottle with a note: "If you find this, write back." I did.'],
        ['HM', 'A bottle washed up with a drawing of a cat inside. Nice cat.'],
        ['A MAP?', 'A bottle with a map inside. Of a different island. Not very useful.'],
        ['NICE', 'Someone sent a bottle with a poem about the sea. Kept it.'],
      ]);
      say(note[0], 2);
      if (!CW.journal.has('bottle', (e) => e.d && e.d.in)) JW('bottle', note[1], { in: true });
      yield* hold('read', 2);
      guy.prop = 'bottle';
      yield* hold('cheer', 0.4, null, { a2s: 0 });
      guy.prop = null;
      FX().splash(guy.x + side * 18, Math.round(w.wl) + 3, 6);
      yield* hold('stand', 1);
    } finally { sea.bottle = null; if (guy.prop === 'bottle' || guy.prop === 'scroll') guy.prop = null; }
  };

  A.ship = function* () {
    const guy = G(), w = W(), sea = CW.sea, gfx = CW.gfx;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const s = sea.spawnShip(dir);
    yield* walkTo(w.cx + rnd(-0.4, 0.4) * w.visHalf);
    yield* hold('stand', 60, () => !(s.x > gfx.W * 0.15 && s.x < gfx.W * 0.85));
    say('!', 1.2);
    yield* walkTo(() => (s.x < guy.x ? w.shoreL + 2 : w.shoreR - 2), { speed: 24 });
    let k = 0;
    yield* wait(80, (t) => {
      if (sea.ship !== s || s.x < gfx.W * 0.1 || s.x > gfx.W * 0.9) return false;
      guy.face = s.x < guy.x ? -1 : 1;
      guy.hop = Math.max(0, Math.sin(t * 9)) * 3;
      guy.setPose('cheer', { a1s: 150 + Math.sin(t * 12) * 20, a2s: 150 - Math.sin(t * 12) * 20 });
      if (t > k) { k = t + 3; say(pick(['HEY!', 'HELP!', 'OI!', 'HERE!']), 2); }
    });
    guy.hop = 0;
    yield* hold('slump', 6);
    say('...', 2);
    if (!CW.journal.has('ship')) JW('ship', pick(['A ship passed by. I waved and shouted. It did not stop.', 'Saw a ship today. They did not see me.', 'A ship on the horizon. Jumped and waved. It sailed on.']));
    yield* hold('slump', 3);
  };

  A.coconut = function* () {
    const guy = G(), w = W();
    if (w.coconuts <= 0) return;
    yield* walkTo(() => w.palm.x + 5);
    guy.face = -1;
    yield* hold('push', 2.2, (t) => { guy.target.lean = 22 + Math.sin(t * 16) * 6; w.palm.shake = 1; });
    yield* hold('stand', 0.2, null, { head: -24 });
    // Coconut falls on his head.
    const crown = CW.island.crown || { x: w.palm.x, y: w.palm.y - 50 };
    const nut = { x: crown.x, y: crown.y + 2, vy: 0 };
    w.coconuts--; w.persist();
    B.falling = nut;
    try {
      yield* wait(4, (t, dt) => {
        const head = headY();
        nut.vy += 120 * dt; nut.y += nut.vy * dt; nut.x += (guy.x - nut.x) * Math.min(1, dt * 3);
        if (nut.y >= head) return false;
      });
    } finally { B.falling = null; }
    FX().dizzy(guy.x, headY() - 1, 3.5);
    say('OUCH', 1.8);
    yield* hold('sit', 3.5, null, { head: 16 });
    guy.prop = 'coconut';
    yield* hold('drink', 3, () => { if (Math.random() < 0.03) FX().note(guy.x, w.groundY(guy.x) - 22); });
    guy.prop = null;
    S().markAte('coconutwater');
    w.beach.push({ kind: 'husk', x: guy.x + guy.face * 5, t: 0, life: 600 });
    yield* hold('sit', 2);
  };

  A.sunbathe = function* () {
    const guy = G(), w = W();
    yield* walkTo(w.cx + (Math.random() < 0.5 ? -1 : 1) * w.visHalf * 0.45);
    yield* hold('sunbathe', rnd(25, 45), () => { guy.eyesClosed = true; });
    guy.eyesClosed = false;
    yield* hold('sit', 1.2);
  };

  A.jacks = function* () {
    const guy = G();
    B.morning = dayKey();
    yield* walkTo(W().cx + 6);
    for (let i = 0; i < 10; i++) {
      guy.hop = 2; yield* hold('cheer', 0.3, null, { l1h: 18, l2h: -18 });
      guy.hop = 0; yield* hold('stand', 0.3);
    }
    yield* hold('cheer', 1.5, null, { lean: -10 });
    say(pick(['PHEW', '!']), 1.5);
    yield* hold('stand', 1);
  };

  // Watching the sun go down, with a pina colada if the pantry allows.
  A.sunset = function* () {
    const guy = G(), env = CW.env, w = W(), st = S();
    const sunSide = env.sunX < w.cx ? -1 : 1;
    let r = null;
    const colada = recipe('colada'), coco = recipe('coconutwater');
    if (K.canMake(colada, st.pantryView()) && Math.random() < 0.8) r = colada;
    else if (K.canMake(coco, st.pantryView()) && Math.random() < 0.4) r = coco;
    if (r) { yield* fetchFor(r); st.useFor(r); st.markAte(r.id); }
    yield* walkTo(sunSide > 0 ? w.shoreR - 4 : w.shoreL + 4);
    guy.face = sunSide;
    if (r) { guy.dish = { id: r.id }; guy.prop = 'cup'; say(r.name, 2); }
    try {
      yield* hold('sit', 600, (t) => {
        if (r && t % 10 < 1.3) guy.setPose('drink', { head: -16, a1s: 112, a1e: 110 });
        else guy.setPose('sit', { lean: -10 });
        return CW.env.sun.alt > -2.5;
      });
    } finally { guy.dish = null; guy.prop = null; }
  };

  A.evening = function* () {
    const guy = G(), w = W();
    const side = guy.x < w.fire.x ? -1 : 1;
    yield* walkTo(w.fire.x + side * 7);
    guy.face = -side;
    const dur = rnd(150, 360);
    if (Math.random() < 0.3) {
      yield* hold('lie', dur, () => part(CW.env) === 'evening', { a1s: 172 });
      yield* hold('sit', 1);
      return;
    }
    yield* hold('warm', dur, (t) => {
      if (part(CW.env) !== 'evening') return false;
      if (Math.random() < 0.002) say(pick(['...', 'HM', 'ZZ']), 1.5);
    });
  };

  // ---- sleep, storms --------------------------------------------------------------------------
  function* intoHut(still, zzz) {
    const guy = G(), st = S(), h = st.sites.hut;
    yield* walkTo(() => st.sites.hut.x, { speed: zzz ? 14 : 22 });
    st.doorOpen = 1.2;
    yield* hold('stand', 0.5);
    guy.hidden = true; st.inside = true;
    let z = 0;
    try {
      yield* wait(1e9, (t) => {
        st.inside = true;
        if (zzz && t > z) { z = t + 2; FX().zzz(h.winX + 2, h.winY - 4); }
        if (!st.hutUsable()) return false;
        return still();
      });
    } finally { guy.hidden = false; st.inside = false; }
    st.doorOpen = 1.2;
  }

  function* sleepHere(stillAsleep, nap) {
    const guy = G(), w = W();
    if ((!nap || CW.env.rain > 0.25) && S().hutUsable()) {
      yield* intoHut(stillAsleep, true);
      yield* hold('stand', 0.8, null, { head: -6 });
      yield* hold('cheer', 1.4, null, { lean: -8 });
      return;
    }
    const hm = w.hammock;
    if (hm) {
      yield* walkTo(hm.mid + 6);
      guy.face = -1;
      guy.bed = hm.bedY || hm.bed;
      guy.x = hm.mid + 4;
    } else {
      const side = guy.x < w.fire.x ? -1 : 1;
      yield* walkTo(w.fire.x + side * 10);
      guy.face = side;
    }
    guy.setPose('lie'); guy.eyesClosed = true;
    // Preview: ?dream=feast shows that dream a few seconds into a nap.
    const fd = (CW.stats.q && CW.stats.q.get('dream')) || undefined;
    let z = 0, dreamT = nap && (fd || Math.random() < 0.75) ? (fd ? 4 : rnd(20, 60)) : Infinity, dreamt = null;
    try {
      yield* wait(1e9, (t) => {
        if (w.hammock) guy.bed = w.hammock.bedY || w.hammock.bed; else guy.bed = null;
        if (t > z) { z = t + 1.6; const J = guy.joints(); FX().zzz(J.head[0] + 1, J.head[1] - 4); }
        // Most naps bring a dream (one at most, or another when you look in on him).
        if (CW.nights && !CW.nights.dream && CW.nights.peeked()) dreamT = t;
        if (t > dreamT && CW.nights) { dreamT = Infinity; const J = guy.joints(); dreamt = CW.nights.dreamAt(J.head[0], J.head[1] - 4, fd); }
        return stillAsleep();
      });
    } finally { guy.eyesClosed = false; }
    const N = CW.nights;
    if (N && N.dream && dreamt) N.dream.life = Math.min(N.dream.life, N.dream.t + 0.8); // you're back: it fades
    // Wake up.
    yield* hold('lie', 0.8);
    guy.bed = null;
    yield* hold('sit', 1.2, null, { head: -6 });
    if (dreamt && N) {
      if (Math.random() < 0.6) say(pick(['WHAT A DREAM', 'WHERE AM I', 'AW. JUST A DREAM']), 1.8);
      if (Math.random() < 0.3) JW('dream', 'Dozed off ' + (w.hammock ? 'in the hammock' : 'in the sand') + ' and dreamt about ' + N.dreamText(N.lastDream) + '.', { ev: 'dream', k: dreamt });
      N.lastDream = null;
    }
    yield* hold('cheer', 1.4, null, { lean: -8 });
  }

  A.sleep = function* () { yield* sleepHere(() => CW.env.dayPart === 'sleep', false); };

  A.nap = function* () {
    yield* sleepHere(() => CW.stats.current.idleSec >= 3, true);
    // You're back: wave hello.
    yield* A.wave();
  };

  // Now and then a nap in the afternoon, even with you at the PC: not every day, and only one.
  A.daynap = function* () {
    const end = nowS() + rnd(8, 20) * 60;
    say(pick(['YAAAWN', 'FORTY WINKS', 'SO SLEEPY']), 1.6);
    yield* hold('stand', 1.6, null, { a1s: 150, a1e: 150, head: -12 });
    yield* sleepHere(() => nowS() < end, true);
  };

  A.wave = function* () {
    const guy = G();
    say(pick(['HI!', 'HEY!', 'HELLO']), 2.4);
    yield* hold('stand', 2.4, (t) => { guy.setPose('stand', { a1s: 160, a1e: 20 + Math.sin(t * 12) * 30 }); });
    yield* hold('stand', 0.5);
  };

  A.storm = function* () {
    const guy = G(), w = W();
    if (!CW.journal.has('weather', (x) => !(x.d && x.d.rain))) JW('weather', S().hutUsable() ? 'A storm rolled in. Sat it out in the hut, listening to the rain.' : 'A storm rolled in. Nowhere to hide. Soaked to the bone.');
    if (S().hutUsable()) {
      // Sit it out in the hut.
      yield* intoHut(() => CW.env.storm > 0.3, false);
      yield* hold('stand', 1, null, { head: -16 });
      say('PHEW', 1.5);
      return;
    }
    yield* walkTo(() => w.palm.x + 4, { speed: 22 });
    guy.face = 1;
    guy.prop = 'leaf';
    try {
      yield* hold('hug', 1e9, () => { guy.jitter = 0.8; guy.target.a1s = 160; guy.target.a1e = 30; return CW.env.storm > 0.3; });
    } finally { guy.jitter = 0; guy.prop = null; }
    yield* hold('stand', 1);
    yield* hold('stand', 1, () => { guy.jitter = 1.5; });
    guy.jitter = 0;
    say('PHEW', 1.5);
  };

  // A passing shower (not the CPU storm): something to do in the rain until it stops, then maybe a rainbow.
  A.rainy = function* () {
    const guy = G(), w = W(), st = S();
    const raining = () => CW.env.rain > 0.12;
    say(pick(['RAIN!', 'HERE IT COMES', 'DRIP DROP', 'OH. RAIN']), 1.6);
    yield* hold('stand', 1.4, null, { head: -16 });
    const did = [];
    let last = null;
    while (raining()) {
      const opts = ['leaf', 'catch', 'shower'];
      if (st.hutUsable()) opts.push('hut', 'hut');
      const k = pick(opts.filter((o) => o !== last));
      last = k;
      if (!did.includes(k)) did.push(k);
      const until = CW.env.t + rnd(60, 180);
      const still = () => raining() && CW.env.t < until;
      if (k === 'hut') {
        // Listen to it on the roof.
        const h = st.sites.hut;
        let next = 0;
        yield* intoHut(() => {
          if (CW.env.t > next && CW.nights) { next = CW.env.t + rnd(2.5, 6); CW.nights.sfx(pick(['PLIC', 'PLOC', 'TIK', 'PLIP']), h.x + rnd(-12, 12), h.ridge - 2, 1.4); }
          return still();
        }, false);
        yield* hold('stand', 0.8, null, { head: -16 });
      } else if (k === 'leaf') {
        // A big palm leaf for an umbrella.
        yield* walkTo(() => w.palm.x + 6, { speed: 22 });
        guy.face = pick([-1, 1]);
        guy.prop = 'leaf';
        try {
          yield* hold('stand', 1e9, () => {
            guy.target.a1s = 160; guy.target.a1e = 30;
            if (Math.random() < 0.003) say(pick(['DRIP', 'COSY', 'LA LA', 'NICE AND DRY']), 1.3);
            return still();
          });
        } finally { guy.prop = null; }
      } else if (k === 'catch') {
        // Hold a coconut shell up and catch fresh water.
        yield* walkTo(w.clampX(guy.x + rnd(-24, 24)));
        guy.prop = 'cup';
        try {
          yield* hold('stand', Math.max(5, Math.min(50, until - CW.env.t)), () => { guy.target.a1s = 170; guy.target.a1e = 10; guy.target.head = -14; return raining(); });
          if (raining()) {
            st.gather('water', 1);
            say(pick(['FRESH WATER!', 'GLUG GLUG', 'AAAH']), 1.6);
            yield* hold('stand', 1.6, (t) => { guy.target.a1s = 120 + Math.sin(t * 4) * 10; guy.target.a1e = 120; guy.target.head = -20; });
          }
        } finally { guy.prop = null; }
        yield* wait(Math.max(0, Math.min(40, until - CW.env.t)), () => still());
      } else {
        // A free shower.
        yield* walkTo(w.clampX(w.cx + rnd(-30, 30)));
        say(pick(['FREE SHOWER!', 'AAAH', 'BATH TIME']), 1.6);
        let scrub = 0;
        yield* hold('stand', 1e9, (t) => {
          if (t > scrub) scrub = t + rnd(3, 6);
          if (scrub - t > 1.5) { guy.setPose('scratch'); guy.target.a1e = 150 + Math.sin(t * 14) * 14; }
          else { guy.setPose('stand'); guy.target.a1s = 165; guy.target.a2s = 165; guy.target.head = -20; }
          if (Math.random() < 0.002) say(pick(['LA LA', 'BEHIND THE EARS', 'SPLISH']), 1.3);
          return still();
        });
        yield* hold('stand', 1, () => { guy.jitter = 1.5; }); // shake it off
        guy.jitter = 0;
      }
    }
    const e = CW.env, bow = e.sun.alt > 2 && e.sun.alt < 40 && e.storm < 0.2;
    if (bow) {
      yield* wait(4);
      guy.face = e.sunX < CW.gfx.W / 2 ? 1 : -1;
      say(pick(['A RAINBOW!', 'LOOK! A RAINBOW', 'OOOH']), 2.2);
      yield* hold('cheer', 2, null, { head: -18 });
      yield* hold('stand', 4, null, { head: -18 });
    } else say(pick(['STOPPED', 'THAT WAS NICE', 'PHEW']), 1.5);
    if (!CW.journal.has('weather', (x) => !!(x.d && x.d.rain))) {
      const lines = { hut: 'A rain shower. Sat in the hut and listened to it on the roof.', leaf: 'It rained for a while. Stood under the palm with a big leaf on my head.', catch: 'A rain shower! Caught fresh water in a coconut shell.', shower: 'It rained. Took a shower in it, my first in weeks.' };
      JW('weather', (lines[did[0]] || 'It rained for a while.') + (bow ? ' Then a rainbow!' : ''), { rain: true, bow });
    }
  };

  A.bonfire = function* () {
    const guy = G(), w = W();
    w.fire.boost = 1.4;
    try {
      for (let n = 0; n < 30; n++) {
        const items = w.junkToBurn();
        if (!items.length) break;
        items.sort((a, b) => Math.abs(a.x - guy.x) - Math.abs(b.x - guy.x));
        const j = items[0];
        yield* walkTo(() => j.x - (j.x > guy.x ? 3 : -3), { speed: 18 });
        guy.face = j.x >= guy.x ? 1 : -1;
        yield* hold('crouch', 0.5);
        j.state = 'carried';
        guy.prop = j.kind;
        const side = guy.x < w.fire.x ? -1 : 1;
        yield* walkTo(() => w.fire.x + side * 7, { carry: true, speed: 16 });
        guy.face = -side;
        yield* hold('cheer', 0.25, null, { a1s: 120, a2s: 120 });
        guy.prop = null;
        j.state = 'burned';
        w.fire.boost = 2.2;
        for (let i = 0; i < 12; i++) FX().spark(w.fire.x, w.fire.y - 6);
        FX().smoke(w.fire.x, w.fire.y - 10, 4);
        yield* hold('stand', 0.6);
        w.fire.boost = 1.6;
      }
      yield* hold('warm', 5);
      say(pick(['CLEAN!', 'BYE JUNK', 'AH']), 2);
      yield* hold('stand', 1.5);
    } finally {
      w.fire.boost = 0;
      if (guy.prop && CW.island.JUNK[guy.prop] && !['rod', 'fish'].includes(guy.prop)) guy.prop = null;
      for (const j of w.junk) if (j.state === 'carried') j.state = 'burned';
    }
  };

  A.shave = function* () {
    const guy = G(), w = W();
    const from = Math.max(2, (w.saved.beard | 0) || 3);
    w.saved.beardShaved = Date.now(); w.persist();
    yield* walkTo(shoreFor(guy.x));
    guy.face = outward(guy.x);
    guy.prop = 'shell';
    try {
      for (let s = from; s >= 0; s--) {
        guy.beardOverride = s;
        yield* hold('shave', 1.4, (t) => { guy.target.a1e = 120 + Math.sin(t * 14) * 16; if (Math.random() < 0.1) FX().puff(guy.x + guy.face * 3, w.groundY(guy.x) - 14, [98, 68, 44], 1); });
      }
    } finally { guy.beardOverride = null; guy.prop = null; }
    say('FRESH!', 2);
    yield* hold('cheer', 1.4);
  };

  A.fireworks = function* () {
    const guy = G();
    if (!CW.env.season.fireworks) CW.fx.forceFireworks = 25;
    yield* walkTo(W().cx);
    say('WOW', 2);
    yield* hold('stand', 1e9, (t) => {
      guy.setPose(Math.sin(t * 1.3) > 0.7 ? 'cheer' : 'stand', { head: -24 });
      return CW.env.season.fireworks || CW.fx.forceFireworks > 0;
    });
  };

  // ---- projects -------------------------------------------------------------------------------
  const STAGE_SAY = {
    hut: ['WOOD!', 'A FLOOR!', 'THE FRAME!', 'A ROOF!', 'WALLS!', 'A DOOR!', 'HOME!'],
    garden: ['DUG!', 'SEEDS IN', 'SPROUTS!', 'GROWING', 'RIPE!'],
    raft: ['LOGS!', 'THE DECK!', 'A MAST!', 'A SAIL!', 'READY!'],
    lookout: ['A LADDER', 'A DECK!', 'A RAILING', 'MY FLAG!'],
  };

  // Driftwood (or cloth for the sail) from the beach to the site; from his salvage pile if he has some,
  // which also saves work time on the stage.
  function* fetchMaterial(site, prop) {
    const guy = G(), w = W(), st = S();
    const id = CW.salvageLogic.forBuild(st.salvage.have, prop);
    if (id) {
      yield* walkTo(CW.salvage.pileX() - 2);
      yield* hold('crouch', 0.9);
      if (st.useSalvage(id, true)) { guy.prop = 'salvage'; guy.salvageId = id; }
      yield* walkTo(site.x + rnd(-8, 8), { carry: true, speed: 12 });
      yield* hold('crouch', 0.5);
      guy.prop = null; guy.salvageId = null;
      FX().puff(guy.x + guy.face * 3, w.groundY(guy.x), [220, 196, 140], 4);
      return;
    }
    const side = Math.random() < 0.5 ? -1 : 1;
    yield* walkTo(side < 0 ? w.shoreL + 2 : w.shoreR - 2);
    guy.face = side;
    yield* hold('crouch', 0.8);
    guy.prop = prop;
    yield* walkTo(site.x + rnd(-8, 8), { carry: true, speed: 12 });
    yield* hold('crouch', 0.5);
    guy.prop = null;
    FX().puff(guy.x + guy.face * 3, w.groundY(guy.x), [220, 196, 140], 4);
  }

  function* fetchWater() {
    const guy = G(), w = W();
    yield* walkTo(shoreFor(guy.x));
    guy.face = outward(guy.x);
    yield* hold('crouch', 1);
    guy.prop = 'coconut';
  }
  function* pour(x) {
    const guy = G(), w = W();
    yield* walkTo(x);
    guy.face = 1;
    guy.prop = 'coconut';
    yield* hold('stand', 3, () => { const J = guy.joints(); if (Math.random() < 0.5) FX().drip(J.h1[0] + guy.face, J.h1[1] + 1, 1); }, { a1s: 100, a1e: 40, lean: 10 });
    guy.prop = null;
  }

  function* workOn(proj, stage, secs) {
    const guy = G(), w = W(), st = S();
    if (proj === 'hut' && stage === 4) {
      guy.prop = 'leaf';
      return yield* hold('cheer', secs, (t) => { guy.target.a1s = 150 + Math.sin(t * 6) * 20; guy.target.a2s = 150 - Math.sin(t * 6) * 20; if (Math.random() < 0.03) FX().puff(guy.x + guy.face * 4, headY() - 4, [204, 170, 96], 1); });
    }
    if ((proj === 'hut' && stage === 5) || (proj === 'raft' && stage === 4)) {
      // Weaving walls / sewing the sail.
      return yield* hold('stand', secs, (t) => { guy.target.a1s = 80 + Math.sin(t * 7) * 12; guy.target.a1e = 30 + Math.sin(t * 5) * 20; guy.target.a2s = 70 - Math.sin(t * 7) * 10; });
    }
    if (proj === 'garden') {
      if (stage === 1) { guy.prop = 'twig'; return yield* hold('push', secs, (t) => { guy.target.a1s = 60 + Math.sin(t * 8) * 25; if (Math.random() < 0.06) FX().puff(guy.x + guy.face * 5, w.groundY(guy.x), [112, 78, 48], 2); }); }
      if (stage === 2) return yield* hold('kneel', secs, (t) => { guy.target.a1s = 70 + Math.abs(Math.sin(t * 5)) * 20; });
      if (stage <= 4) { yield* fetchWater(); return yield* pour(st.sites.garden.x - 8); }
      return yield* hold('crouch', secs, (t) => { guy.target.a1s = 70 + Math.sin(t * 9) * 15; if (Math.random() < 0.04) FX().puff(guy.x + guy.face * 4, w.groundY(guy.x) - 2, [76, 156, 64], 1); });
    }
    if (proj === 'lookout' && stage >= 2) {
      yield* climbUp();
      yield* hammer(secs, 'stand');
      return yield* climbDown();
    }
    return yield* hammer(secs, stage <= 2 ? 'kneel' : 'stand');
  }

  A.build = function* (data, p) {
    const st = S(), guy = G(), w = W();
    if (!PL.canBuild(st.st)) return;
    const proj = PL.current(st.st), site = st.site(proj);
    if (site.flooded) return;
    const stage = st.st.st[proj] + 1;
    if (p.proj !== proj || p.stage !== stage) { p.proj = proj; p.stage = stage; p.trips = 0; p.spots = 0; }
    const trips = proj === 'garden' ? 0 : proj === 'raft' && stage === 4 ? 1 : 2;
    try {
      for (; p.trips < trips; p.trips++) yield* fetchMaterial(site, proj === 'raft' && stage === 4 ? 'cloth' : 'log');
      const spots = st.workSpots(proj), n = proj === 'lookout' ? 1 : 3;
      for (; p.spots < n; p.spots++) {
        yield* walkTo(spots[p.spots % spots.length]);
        guy.face = site.x > guy.x ? 1 : -1;
        yield* workOn(proj, stage, rnd(10, 18) * (n === 1 ? 2.5 : 1));
      }
    } finally { guy.prop = null; }
    // (Owed stages may have been applied meanwhile; never build one twice.)
    if (PL.current(st.st) !== proj || st.st.st[proj] + 1 !== stage || !PL.completeStage(st.st)) { say('HM', 1.4); yield* hold('stand', 1); return; }
    st.save();
    log(`built ${proj} stage ${st.st.st[proj]}`);
    JW('build', CW.journalLogic.buildLine(proj, st.st.st[proj]), { proj, stage: st.st.st[proj] });
    for (let i = 0; i < 12; i++) FX().puff(site.x + rnd(-16, 16), st.siteTop(proj) + rnd(0, 20), [214, 196, 150], 1);
    yield* walkTo(site.x + (guy.x < site.x ? -28 : 28));
    guy.face = site.x > guy.x ? 1 : -1;
    say(STAGE_SAY[proj][stage - 1] || '!', 2);
    yield* hold('cheer', 1.6);
    yield* hold('stand', 1.6, null, { head: -8 });
  };

  // Nothing owed: fiddle with the current project.
  A.tinker = function* () {
    const st = S(), guy = G();
    const proj = PL.current(st.st), site = st.site(proj);
    if (site.flooded) return;
    yield* walkTo(pick(st.workSpots(proj)));
    guy.face = site.x > guy.x ? 1 : -1;
    const r = Math.random();
    if (r < 0.4) {
      say(pick(['HM', 'PLANS...', 'NEXT?']), 1.6);
      yield* hold('scratch', 3, (t) => { guy.target.a1e = 150 + Math.sin(t * 14) * 12; });
      // Sketching the plan in the sand.
      guy.prop = 'twig';
      try { yield* hold('crouch', rnd(10, 18), (t) => { guy.target.a1s = 70 + Math.sin(t * 6) * 20; guy.target.a1e = 10 + Math.sin(t * 4) * 10; }); } finally { guy.prop = null; }
      yield* hold('stand', 2, null, { head: -10 });
    } else if (r < 0.75) { yield* hammer(rnd(14, 24), 'kneel'); yield* hold('stand', 2, null, { head: -6 }); }
    else {
      // Measuring with outstretched arms, from both sides.
      for (let i = 0; i < 2; i++) {
        yield* hold('stand', 2, null, { a1s: 90, a2s: 90, a1e: 0, a2e: 0 });
        guy.face = -guy.face;
        yield* hold('stand', 1.5, null, { a1s: 90, a2s: 90, a1e: 0, a2e: 0 });
        if (i === 0) yield* walkTo(pick(st.workSpots(proj)));
      }
      say('OK', 1.2);
    }
  };

  // The island shrank and something he built stands in the water.
  const flooded = () => { const st = S(); return ['hut', 'garden'].find((k) => st.st.st[k] > 0 && st.sites[k].flooded) || null; };
  A.mourn = function* () {
    const what = flooded(), w = W(), guy = G();
    if (!what) return;
    const side = S().sites[what].x < w.cx ? -1 : 1;
    yield* walkTo(side < 0 ? w.shoreL + 1 : w.shoreR - 1);
    guy.face = side;
    yield* hold('slump', 6);
    say(what === 'hut' ? 'MY HUT...' : 'MY GARDEN...', 2.2);
    yield* hold('slump', 5);
  };

  // Swim back to the island after losing the raft.
  function* swimBack(dir, tick) {
    const guy = G(), w = W();
    guy.prop = null; guy.swim = true; guy.free = true; guy.bed = null;
    FX().splash(guy.x, Math.round(w.wl), 8);
    guy.face = -dir;
    yield* wait(90, (t, dt) => {
      guy.bed = Math.round(w.wl) + 6 + Math.round(Math.sin(t * 3) * 0.6);
      guy.x += -dir * 7 * dt;
      const s = Math.sin(t * 6);
      guy.setPose('swim', { a1s: 170 + s * 40, a2s: 150 - s * 40, l1h: 10 + s * 15, l2h: -10 - s * 15 });
      if (Math.random() < 0.08) FX().splash(guy.x + dir * 4, Math.round(w.wl), 1);
      if (tick) tick(t, dt);
      if ((dir < 0 && guy.x >= w.shoreL + 1) || (dir > 0 && guy.x <= w.shoreR - 1)) return false;
    });
    guy.swim = false; guy.bed = null; guy.free = false;
    yield* hold('crouch', 0.7);
    yield* hold('stand', 1.4, () => { guy.jitter = 1.2; if (Math.random() < 0.3) FX().drip(guy.x, W().groundY(guy.x) - 12, 1); });
    guy.jitter = 0;
  }

  // Paddle (back) toward x on the raft.
  function* paddle(live, toX, speed) {
    const guy = G(), w = W();
    const dir = toX > live.x ? 1 : -1;
    guy.face = dir; guy.prop = 'paddle';
    yield* wait(60, (t, dt) => {
      live.x += dir * speed * dt;
      live.y = Math.min(S().raftDeckAt(live.x), Math.round(w.wl) - 3 + Math.sin(t * 2) * 0.6);
      guy.x = live.x; guy.bed = live.y - 1;
      guy.setPose('sit', { a1s: 60 + Math.sin(t * 5) * 40, a2s: 40 + Math.sin(t * 5 + 1) * 40 });
      if ((dir > 0 && live.x >= toX) || (dir < 0 && live.x <= toX)) return false;
    });
  }

  const RAFT_END = {
    // It sinks under him.
    *sink(live, dir) {
      const guy = G(), w = W();
      say('UH OH', 1.6);
      guy.prop = null;
      yield* wait(3, (t) => { live.y = Math.round(w.wl) - 3 + t * 1.3; guy.bed = live.y - 1; guy.setPose('stand', { a1s: 40 + Math.sin(t * 14) * 30, a2s: 30, lean: -6 }); });
      yield* swimBack(dir, (t, dt) => { live.y += dt * 2; if (live.y > w.wl + 10) live.gone = true; });
      say('...', 2);
      yield* hold('slump', 4);
    },
    // A shark: paddle back as fast as he can; the raft breaks up on the beach.
    *shark(live, dir) {
      const guy = G(), w = W(), sea = CW.sea;
      sea.fin.at = { x: live.x + dir * 10 };
      say('SHARK!', 1.6);
      yield* hold('sit', 1.2, null, { lean: -20, head: -10 });
      yield* paddle(live, dir < 0 ? w.shoreL - 2 : w.shoreR + 2, 14);
      sea.fin.at = null;
      guy.bed = null; guy.free = false; guy.x = w.clampX(guy.x);
      yield* hold('crouch', 0.5);
      live.gone = true;
      for (let i = 0; i < 10; i++) FX().puff(live.x + rnd(-9, 9), w.groundY(w.clampX(live.x)) - 2, [156, 112, 70], 1);
      say('NOPE', 1.6);
      yield* hold('slump', 4);
    },
    // A big wave knocks him off; the raft drifts away.
    *wave(live, dir) {
      const guy = G(), w = W();
      for (let i = 0; i < 4; i++) FX().splash(live.x + dir * 8, Math.round(w.wl), 8);
      say('WHOA', 1.4);
      yield* hold('stand', 0.6, () => { guy.jitter = 2; });
      guy.jitter = 0;
      yield* swimBack(dir, (t, dt) => { live.x += dir * 4 * dt; if (Math.abs(live.x - w.cx) > CW.gfx.W) live.gone = true; });
      say('MY RAFT...', 2);
      yield* hold('slump', 4);
    },
    // He looks back at the island and turns around: this is home now.
    *home(live, dir) {
      const guy = G(), w = W();
      guy.prop = null;
      guy.face = -dir;
      yield* hold('sit', 3, null, { head: -6 });
      say('...', 1.6);
      yield* hold('sit', 2.5);
      say('HOME', 1.8);
      yield* paddle(live, dir < 0 ? w.shoreL - 2 : w.shoreR + 2, 6);
      guy.bed = null; guy.free = false; guy.x = w.clampX(guy.x);
      guy.face = dir;
      yield* hammer(5, 'kneel');
      live.gone = true;
      for (let i = 0; i < 8; i++) FX().puff(live.x + rnd(-9, 9), w.groundY(w.clampX(live.x)) - 2, [156, 112, 70], 1);
      say('NEXT TIME', 1.8);
      yield* hold('stand', 2);
    },
  };

  // The raft is ready: off he goes. The raft only counts as used once the trip has an ending, so an
  // interruption (storm, restart) leaves it ready on the beach.
  A.launch = function* () {
    const st = S(), guy = G(), w = W(), site = st.sites.raft;
    if (!st.raftReady()) return;
    const dir = site.x < w.cx ? -1 : 1;
    yield* walkTo(site.x - dir * 12);
    guy.face = dir;
    say(pick(['BYE ISLAND!', 'OFF I GO!', 'FREEDOM!']), 2);
    yield* hold('cheer', 2);
    const live = (st.raftLive = { x: site.x, y: st.raftDeckAt(site.x) });
    const tries = st.st.raftTries + 1;
    const outcome = CW.stats.q.get('raft') || (tries === 1 ? 'sink' : tries === 2 ? 'shark' : pick(['sink', 'shark', 'home', 'wave']));
    log(`launching the raft, try ${tries}: ${outcome}`);
    try {
      // Push it down the beach into the water.
      const edge = dir < 0 ? w.shoreL - 12 : w.shoreR + 12;
      guy.free = true;
      yield* wait(30, (t, dt) => {
        live.x += dir * 6 * dt; live.y = st.raftDeckAt(live.x);
        guy.x = live.x - dir * 11; guy.face = dir;
        const s = Math.sin(t * 9);
        guy.setPose('push', { lean: 26, l1h: s * 22, l2h: -s * 22, l1k: Math.max(0, -s) * 30, l2k: Math.max(0, s) * 30 });
        if ((dir < 0 && live.x <= edge) || (dir > 0 && live.x >= edge)) return false;
      });
      // Hop on and paddle out.
      yield* hold('crouch', 0.4);
      guy.x = live.x; guy.bed = live.y - 1;
      yield* hold('sit', 0.8);
      const far = outcome === 'home' ? 46 : outcome === 'sink' ? 22 : 34;
      yield* paddle(live, edge + dir * far, 5);
      yield* RAFT_END[RAFT_END[outcome] ? outcome : 'sink'](live, dir);
      PL.launchRaft(st.st); st.save();
      JW('raft', CW.journalLogic.raftLine(outcome), { outcome, tries });
      if (outcome === 'shark' && CW.shark) CW.shark.mishap('raft');
    } finally {
      st.raftLive = null; CW.sea.fin.at = null;
      guy.free = false; guy.swim = false; guy.bed = null; guy.prop = null;
      guy.x = w.clampX(guy.x);
    }
  };

  A.harvest = function* () {
    const st = S(), guy = G(), site = st.sites.garden;
    if (site.flooded || st.st.st.garden < 5) return;
    yield* walkTo(site.x - 12);
    guy.face = 1;
    for (let i = 0; i < 3; i++) {
      yield* walkTo(site.x - 8 + i * 6);
      yield* hold('crouch', 1.4, (t) => { guy.target.a1s = 70 + Math.sin(t * 8) * 15; });
    }
    if (!PL.harvest(st.st)) return;
    for (const k of ['tomato', 'corn', 'pumpkin', 'pineapple']) st.gather(k, 1);
    st.save();
    guy.prop = 'fruit';
    say(pick(['VEGGIES!', 'FRESH!', 'LOOK!']), 1.6);
    yield* hold('cheer', 1.2);
    yield* walkTo(W().fire.x + (W().cx > W().fire.x ? 22 : -22));
    yield* hold('crouch', 0.8);
    guy.prop = null;
    yield* hold('stand', 1);
  };

  A.water = function* () {
    const st = S(), guy = G();
    if (st.sites.garden.flooded) return;
    yield* fetchWater();
    yield* pour(st.sites.garden.x - 8);
    yield* pour(st.sites.garden.x + 2);
    say(pick(['GROW!', 'THERE', 'DRINK UP']), 1.4);
    yield* hold('stand', 1.2, null, { head: 10 });
    guy.prop = null;
  };

  // One mark a day on the board by the palm.
  A.tally = function* () {
    const st = S(), guy = G(), w = W();
    const key = dayKey();
    if (st.st.markDay === key) return;
    yield* walkTo(() => w.palm.x - 3);
    guy.face = -1;
    if (st.st.marks === 0) yield* hammer(4, 'stand'); // first he makes the board
    guy.prop = 'shell';
    yield* hold('stand', 3, (t) => { guy.target.a1s = 85 + Math.sin(t * 12) * 8; guy.target.a1e = 30; });
    guy.prop = null;
    st.st.marks++; st.st.markDay = key; st.save();
    say('DAY ' + st.st.marks, 2);
    yield* hold('stand', 2, null, { head: -6 });
  };

  // ---- desktop icon reactions ---------------------------------------------------------------
  A.bonk = function* (r) {
    const guy = G(), w = W();
    guy.bed = null; guy.eyesClosed = false;
    FX().dizzy(guy.x, headY() - 1, 3.5);
    say('OUCH', 1.4);
    yield* hold('crouch', 0.7, null, { head: 30 });
    // Stagger out from under the icon, toward the nearer edge that is still on the island.
    const left = r.x - 5, right = r.x + r.w + 5;
    let tx = Math.abs(guy.x - left) < Math.abs(guy.x - right) ? left : right;
    if (tx < w.shoreL || tx > w.shoreR) tx = tx === left ? right : left;
    guy.jitter = 1.2;
    try { yield* walkTo(tx, { speed: 9 }); } finally { guy.jitter = 0; }
    guy.face = r.x + r.w / 2 > guy.x ? 1 : -1;
    say('OI!', 2.2);
    yield* hold('stand', 2.2, (t) => { guy.setPose('stand', { a1s: 150 + Math.sin(t * 14) * 15, a1e: 70, lean: -4 }); });
    yield* hold('stand', 0.6);
  };

  A.inspect = function* (r) {
    const guy = G(), w = W();
    const cx = r.x + r.w / 2;
    let tx = guy.x < cx ? r.x - 4 : r.x + r.w + 4;
    if (tx < w.shoreL || tx > w.shoreR) tx = guy.x < cx ? r.x + r.w + 4 : r.x - 4;
    yield* walkTo(tx);
    guy.face = cx > guy.x ? 1 : -1;
    yield* hold('crouch', 0.8);
    say('?', 1.6);
    yield* hold('crouch', 1.6, null, { head: 10 });
    yield* hold('crouch', 1.8, (t) => { guy.target.a1s = 84 + Math.sin(t * 10) * 12; guy.target.a1e = 20; });
    yield* hold('stand', 0.8);
    say(pick(['HM', 'NEAT', 'OK']), 1.6);
    yield* hold('stand', 1.2, null, { head: -6 });
  };

  A.boat = function* (r) {
    const guy = G(), w = W();
    const dir = r.x + r.w / 2 < w.cx ? -1 : 1;
    say('!', 1);
    yield* walkTo(dir < 0 ? w.shoreL + 1 : w.shoreR - 1, { speed: 24 });
    guy.face = dir;
    let next = 0, n = 0;
    try {
      yield* wait(6.5, (t) => {
        guy.hop = Math.max(0, Math.sin(t * 9)) * 3;
        guy.setPose('cheer', { a1s: 150 + Math.sin(t * 12) * 20, a2s: 150 - Math.sin(t * 12) * 20 });
        if (t > next) { next = t + 3; say(n++ === 0 ? 'HEY!' : 'OVER HERE!', 2.6); }
      });
    } finally { guy.hop = 0; }
    yield* hold('slump', 3);
    say('...', 2);
    yield* hold('slump', 2);
  };

  A.quake = function* () {
    const guy = G(), w = W();
    guy.bed = null; guy.prop = null; guy.eyesClosed = false;
    w.quakeT = 3;
    w.dropCoconut();
    say('WHOA!', 2);
    try {
      yield* hold('stand', 0.6, () => { guy.jitter = 2; });
      yield* hold('lie', 2.4, () => { guy.jitter = 1.2; guy.eyesClosed = true; }, { a1s: 120, a2s: 60, l1h: 50, l1k: 30 });
    } finally { guy.jitter = 0; guy.eyesClosed = false; }
    yield* hold('sit', 1.2);
    FX().dizzy(guy.x, headY() - 1, 2.5);
    yield* hold('sit', 2.2, null, { head: 14 });
    say('PHEW', 1.5);
    yield* hold('stand', 1);
  };

  A.glance = function* (d) {
    const guy = G(), r = d.rect;
    guy.face = r.x + r.w / 2 > guy.x ? 1 : -1;
    const up = r.y + r.h / 2 < W().groundY(guy.x) - 30;
    say(d.isNew ? '!' : '?', 1.6);
    yield* hold('stand', 1.8, null, { head: up ? -22 : 6 });
    yield* hold('stand', 0.5);
  };

  // From CW.icons: what happened on the desktop. A newer drop replaces an earlier icon reaction.
  const ICON_ACTS = new Set(['inspect', 'boat', 'glance']);
  B.iconEvent = function (kind, rect, isNew) {
    const cur = B.cur;
    const asleep = !!cur && (cur.name === 'sleep' || cur.name === 'nap');
    if (kind === 'bonk' || kind === 'quake') { if (kind === 'bonk' && G().hidden) return; B.pending = { name: kind, prio: 10, data: rect }; return; }
    if (kind === 'island' || kind === 'sea') {
      if (asleep || G().hidden) return;
      if (cur && cur.prio >= 5 && !ICON_ACTS.has(cur.name)) { say('?', 1.5); return; }
      B.pending = { name: kind === 'island' ? 'inspect' : 'boat', prio: 5, data: rect };
      return;
    }
    if (asleep) return;
    if (!cur || cur.prio <= 2) B.pending = { name: 'glance', prio: 2.5, data: { rect, isNew } };
    else say(isNew ? '!' : '?', 1.5);
  };

  // ---- scheduling ---------------------------------------------------------------------------
  // Interrupting activities: [name, priority, condition].
  const URGENT = [
    ['bonfire', 9, (e) => W().junkToBurn().length > 0 && e.storm < 0.5],
    ['shave', 8, () => B.wantShave],
    ['storm', 7, (e) => e.storm > 0.5],
    ['sleep', 6, (e) => e.dayPart === 'sleep'],
    ['nap', 6, () => CW.stats.current.idleSec >= CW.config.napAfterSec],
    ['fireworks', 5, (e) => e.season.fireworks],
    ['rainy', 4.5, (e) => e.rain > 0.25 && e.dayPart !== 'sleep'],
    ['meal', 4, (e) => (e.dayPart === 'lunch' || e.dayPart === 'dinner') && !B.meals[e.now.toDateString() + e.dayPart]],
  ];
  // Calm-time choices: {name, prio, weight(env) -> number (0 = not now), recover minutes}.
  const CALM = [];
  B.addCalm = (name, prio, weight, recover) => CALM.push({ name, prio, weight, recover });
  // Seconds since he last did it (Infinity if never): a hard minimum gap for things that should stay rare.
  B.since = (name) => (B.lastDone[name] == null ? Infinity : nowS() - B.lastDone[name]);
  // For the rare ones: true only on some days (chance), during one hour of its own between fromH and toH.
  // Decided by the date and the name, so restarts agree, and the scheduler can't make it a habit.
  const h01 = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
  B.today = function (name, chance, fromH, toH) {
    const d = CW.env.now;
    let k = 2166136261;
    for (const ch of name + d.toDateString()) k = Math.imul(k ^ ch.charCodeAt(0), 16777619);
    if (h01(k) >= chance) return false;
    const start = fromH + h01(k + 1) * Math.max(0, toH - fromH - 1), h = d.getHours() + d.getMinutes() / 60;
    return h >= start && h < start + 1;
  };
  const calm = B.addCalm;
  const morningFree = (e) => e.dayPart === 'morning' && B.morning !== dayKey() && e.storm < 0.3;
  const curSite = () => S().site(PL.current(S().st));
  const daytime = (e) => part(e) === 'morning' || part(e) === 'day';
  calm('sunset', 3, (e) => (e.sun.alt > -1.5 && e.sun.alt < 4 && e.sun.az > 180 && e.storm < 0.3 ? 50 : 0), 600);
  calm('jacks', 3, (e) => (morningFree(e) ? 1 : 0), 600);
  calm('tally', 3, (e) => (daytime(e) && e.dark < 0.4 && e.storm < 0.5 && S().st.markDay !== dayKey() ? 1 : 0), 600);
  calm('build', 2, (e) => (PL.canBuild(S().st) && !curSite().flooded && daytime(e) && e.dark < 0.4 && e.storm < 0.3 ? (e.dayPart === 'morning' ? 14 : 9) : 0), 20);
  calm('launch', 2, (e) => (S().raftReady() && !S().sites.raft.flooded && !(CW.shark && CW.shark.active()) && daytime(e) && e.dark < 0.2 && e.storm < 0.1 && e.wind < 0.5 ? 10 : 0), 60);
  calm('tinker', 2, (e) => (!PL.canBuild(S().st) && !curSite().flooded && e.dark < 0.4 && e.storm < 0.3 ? 0.5 : 0), 180);
  calm('mourn', 2, (e) => (flooded() && e.storm < 0.5 && e.dark < 0.6 ? 0.8 : 0), 360);
  calm('harvest', 2, (e) => (S().st.st.garden >= 5 && PL.done(S().st, 'garden') && !S().sites.garden.flooded && e.dark < 0.4 ? 6 : 0), 60);
  calm('water', 2, (e) => (PL.done(S().st, 'garden') && S().st.st.garden < 5 && !S().sites.garden.flooded && e.dark < 0.3 && e.storm < 0.2 ? 1 : 0), 240);
  // Less keen with a full basket (he'd only throw them back).
  calm('fishing', 2, (e) => (e.storm < 0.3 ? (e.dark > 0.5 ? 0.8 : 1.8) * (S().basket.length >= 4 ? 0.3 : 1) : 0), 90);
  calm('drink', 2, (e) => (e.storm < 0.3 && B.canDrink(e) ? (e.sun.alt > 25 ? 2.5 : 1.2) : 0), 150);
  calm('evening', 2, (e) => (part(e) === 'evening' ? 3 : 0), 45);
  calm('sandcastle', 2, (e) => (W().castle.x && W().castle.stage < 4 && e.dark < 0.5 ? 1.5 : 0), 300);
  calm('bottle', 2, (e) => (e.storm < 0.2 && e.dark < 0.5 ? 0.8 : 0), 480);
  calm('ship', 2, (e) => (e.storm < 0.3 && e.dark < 0.5 ? 0.8 : 0), 480);
  calm('coconut', 2, (e) => (W().coconuts > 0 && e.dark < 0.6 ? 1 : 0), 240);
  calm('sunbathe', 2, (e) => (e.sun.alt > 12 && part(e) === 'day' && e.storm < 0.1 ? 1.5 : 0), 180);
  calm('daynap', 2, (e) => (B.today('daynap', 0.3, 13, 17) && B.since('daynap') > 12 * 3600 && part(e) === 'day' && e.storm < 0.3 && !(e.rain > 0.2) ? 1 : 0), 600);
  calm('wander', 2, () => 1.2, 8);

  const isCalm = (name) => CALM.some((c) => c.name === name);
  const resumable = (name) => name === 'meal' || isCalm(name);

  function start(name, prio, data, p0, calmPick) {
    if (B.cur) { try { B.cur.gen.return(); } catch (e) { /* ignore */ } }
    const guy = G(), st = S();
    guy.prop = null; guy.bobber = null; guy.bed = null; guy.hop = 0; guy.jitter = 0; guy.eyesClosed = false; guy.beardOverride = null;
    guy.hidden = false; guy.free = false; guy.swim = false; guy.catch = null; guy.dish = null; guy.hat = null; guy.findId = null; guy.salvageId = null;
    guy.x = W().clampX(guy.x);
    st.inside = false; st.raftLive = null;
    B.props = {}; B.serpent = null;
    W().fire.boost = 0;
    CW.salvage.inUse = {}; CW.pets.poolPreview = null;
    if (name === 'shave') B.wantShave = false;
    if (calmPick) { B.lastCalm = name; B.lastDone[name] = nowS(); B.recent = B.recent.filter((n) => n !== name).concat(name).slice(-3); }
    const p = p0 && typeof p0 === 'object' ? p0 : {};
    const gen = A[name](data, p);
    B.cur = { name, prio, gen, p };
    gen.next();
    // Tell the desktop host (it writes castaway.log) what he is up to.
    log('doing ' + name + (data && data.x != null ? ` at ${Math.round(data.x)},${Math.round(data.y)}` : '') + (p0 ? ' (resumed)' : ''));
  }

  function chooseCalm(env) {
    const avail = [];
    for (const c of CALM) {
      if (!A[c.name]) continue;
      let wgt = 0;
      try { wgt = +c.weight(env) || 0; } catch (e) { wgt = 0; }
      // Rituals (prio 3: sunset, morning workout, tally) happen once per recovery time, never on a loop.
      if (wgt > 0 && c.prio >= 3 && B.lastDone[c.name] != null && nowS() - B.lastDone[c.name] < c.recover * 60) wgt = 0;
      if (wgt > 0) avail.push({ name: c.name, prio: c.prio, weight: wgt, recover: c.recover * 60 });
    }
    if (!avail.length) return { name: 'wander', prio: 1 };
    const top = Math.max(...avail.map((a) => a.prio));
    const pool = avail.filter((a) => a.prio === top);
    return { name: CW.schedLogic.pick(pool, { last: B.lastCalm, recent: B.recent, nowS: nowS(), lastDone: B.lastDone, rnd: Math.random }) || 'wander', prio: top };
  }
  const calmWeight = (name, env) => { const c = CALM.find((x) => x.name === name); try { return c ? +c.weight(env) || 0 : 0; } catch (e) { return 0; } };

  // ---- save & resume --------------------------------------------------------------------------
  // Snapshot: enough to carry on after a restart (battery, shutdown, crash). Also sent to the host.
  B.snapshot = function () {
    if (!B.ready) return;
    const w = W(), guy = G(), st = S();
    st.save();
    if (st.preview) return;
    const cur = B.cur;
    w.saved.snap = {
      at: Date.now(),
      dx: Math.round(guy.x - w.cx), face: guy.face,
      act: cur && resumable(cur.name) ? { name: cur.name, prio: cur.prio, p: cur.p } : null,
      meals: B.meals, morning: B.morning, lastCalm: B.lastCalm, recent: B.recent, lastDish: B.lastDish, needRod: B.needRod,
      beach: w.beach.filter((b) => CW.island.JUNK[b.kind]).map((b) => ({ kind: b.kind, dx: Math.round(b.x - w.cx), t: Math.round(b.t), life: b.life || 600 })),
      pile: B.pile, fire: Math.round(w.fire.level * 100) / 100,
      fireState: { lit: w.fire.lit, fuel: Math.round(w.fire.fuel * 1000) / 1000, banked: w.fire.banked },
    };
    w.saved.lastDone = B.lastDone;
    w.persist();
    if (CW.stats.host) window.chrome.webview.postMessage({ type: 'state', data: w.saved });
  };

  B.init = function () {
    const w = W(), guy = G(), st = S();
    const beardNow = CW.map.beardStage(CW.stats.current.uptimeDays);
    // Restarted since we last saw a beard? Shave it off on camera.
    if ((w.saved.beard | 0) >= 2 && beardNow === 0) B.wantShave = true;
    w.saved.beard = beardNow;
    const ld = w.saved.lastDone;
    if (ld && typeof ld === 'object') for (const k in ld) if (Number.isFinite(ld[k])) B.lastDone[k] = ld[k];
    const snap = w.saved.snap;
    if (snap && !st.preview) {
      // Position and belongings always come back; the fire only after a short break, the task within 10 min.
      if (Number.isFinite(snap.dx)) guy.x = w.clampX(w.cx + snap.dx);
      if (snap.face === 1 || snap.face === -1) guy.face = snap.face;
      const today = dayKey();
      for (const k in snap.meals || {}) if (k.startsWith(today)) B.meals[k] = true;
      if (snap.morning === today) B.morning = today;
      B.lastCalm = snap.lastCalm || null; B.recent = Array.isArray(snap.recent) ? snap.recent.filter((n) => typeof n === 'string').slice(-3) : [];
      B.lastDish = snap.lastDish || null; B.needRod = !!snap.needRod;
      for (const b of snap.beach || []) if (b && CW.island.JUNK[b.kind] && Number.isFinite(b.dx)) w.beach.push({ kind: b.kind, x: w.clampX(w.cx + b.dx), t: +b.t || 0, life: +b.life || 600 });
      for (const f of snap.pile || []) if (f && F.byId[f.id]) { if (f.trophy) st.addTrophy(f); else st.addFish(f); }
      snap.pile = []; // stored now; never twice
      if (Number.isFinite(snap.fire) && Date.now() - snap.at < 12 * 3600e3) w.fire.level = snap.fire;
      // The fire kept burning down while nobody watched.
      const fs = snap.fireState;
      if (fs && fs.lit && Number.isFinite(fs.fuel)) {
        const left = fs.fuel - (Date.now() - snap.at) / 1000 / ((fs.banked ? 9 : 2.5) * 3600);
        if (left > 0) { w.fire.lit = true; w.fire.fuel = left; w.fire.banked = !!fs.banked; } else w.fire.level = 0;
      } else if (fs) w.fire.level = 0;
      if (snap.act && A[snap.act.name] && resumable(snap.act.name) && Date.now() - snap.at < 10 * 60e3) B.resume = snap.act;
      log(`restored from a snapshot ${Math.round((Date.now() - snap.at) / 1000)}s old` + (B.resume ? ', resuming ' + B.resume.name : ''));
    }
    w.persist();
    if (CW.stats.act && A[CW.stats.act]) B.forced = CW.stats.act;
    B.ready = true;
    B.snapAt = Date.now();
  };

  B.force = (name) => { if (A[name]) B.forced = name; };

  B.update = function (dt, env) {
    if (B.forced) { start(B.forced, 99); B.forced = null; B.resume = null; }
    if (B.resume) {
      const r = B.resume;
      B.resume = null;
      if (r.name === 'meal' || calmWeight(r.name, env) > 0) start(r.name, r.prio, undefined, r.p, false);
    }
    if (B.pending) {
      const e = B.pending;
      B.pending = null;
      if (!B.cur || e.prio > B.cur.prio || B.cur.prio === 99 || ICON_ACTS.has(B.cur.name)) start(e.name, e.prio, e.data);
    }
    // Preempt?
    const cur = B.cur;
    for (const [name, prio, cond] of URGENT) {
      if (cond(env) && (!cur || prio > cur.prio) && !(cur && cur.name === name)) { start(name, prio); break; }
    }
    if (!B.cur) { const a = chooseCalm(env); start(a.name, a.prio, undefined, null, true); }
    const r = B.cur.gen.next(dt);
    if (r.done) { B.cur = null; G().setPose('stand'); }
    // Remember the beard for the shave-after-restart gag.
    const beardNow = env.beard;
    if (beardNow > 0 && W().saved.beard !== beardNow) { W().saved.beard = beardNow; W().persist(); }
    if (Date.now() - B.snapAt > 20000) { B.snapAt = Date.now(); B.snapshot(); }
  };

  // ---- drawing --------------------------------------------------------------------------------
  function drawSerpent(sv) {
    const g = CW.gfx, w = W(), wl = Math.round(w.wl);
    if (sv.phase === 'tug') return;
    const rise = sv.phase === 'rise' ? Math.min(1, sv.t / 1.2) : Math.max(0, 1 - sv.t / 1.6);
    const H = Math.round(18 * rise), d = sv.dir;
    const body = g.lit([52, 130, 96]), belly = g.lit([170, 204, 120]), dark = g.lit([30, 86, 62]);
    // Humps behind.
    if (rise > 0.4) for (const off of [12, 21]) for (let a = 0; a <= 6; a++) { const x = sv.x + d * off + a - 3, y = wl - Math.round(Math.sin((a / 6) * Math.PI) * 3 * rise); g.px(x, y, body); g.px(x, y + 1, dark); }
    // Neck and head.
    for (let k = 0; k < H; k++) {
      const x = Math.round(sv.x + Math.sin(k * 0.22 + sv.t * 2) * 2 * d);
      g.px(x - 1, wl - k, body); g.px(x, wl - k, body); g.px(x + d, wl - k, belly);
    }
    if (H > 3) {
      const hx = Math.round(sv.x + Math.sin(H * 0.22 + sv.t * 2) * 2 * d), hy = wl - H;
      g.sprite(['.bbbb.', 'bbbbbb', 'bbbbbbb', 'dd.bbbb'], hx - 3, hy - 3, { b: body, d: dark }, d < 0);
      g.px(hx + d * 1, hy - 2, g.pack([250, 220, 60]));
      if (sv.phase === 'rise') g.line(hx + d * 3, hy, hx + d * 11, hy - 6, g.lit([128, 92, 54])); // his rod
    }
  }

  B.drawWorld = function (env) {
    if (B.falling) CW.gfx.disc(B.falling.x, B.falling.y, 1, CW.gfx.lit([104, 70, 40]));
    if (B.serpent) drawSerpent(B.serpent);
    // His catch, waiting on the sand.
    const guy = G();
    if (!B.pileCarried) B.pile.forEach((f, i) => CW.fish.draw(f, guy.x - guy.face * (8 + i * 3), W().groundY(guy.x) - 1 - (i % 2), guy.face > 0));
    for (const k in B.props) if (B.props[k] && !B.props[k].front) B.props[k].draw(env);
  };
  B.drawFront = function (env) {
    for (const k in B.props) if (B.props[k] && B.props[k].front) B.props[k].draw(env);
  };

  // For hobbies.js and the debug panel.
  B.A = A;
  B.h = { wait, hold, walkTo, outward, shoreFor, headY, hop, hammer, climbUp, climbDown, say, rnd, pick, dayKey, nowS, log, recipe, fetchFor, intoHut };
  B.debugList = () => ['build', 'launch', 'harvest', 'fishing', 'meal', 'drink', 'tally'].concat(CALM.map((c) => c.name).filter((n) => !['build', 'launch', 'harvest', 'fishing', 'drink', 'tally', 'wander', 'mourn'].includes(n)), ['wave', 'shave', 'fireworks']);

  return B;
})();
