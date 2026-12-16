// Animals that become his pets: a parrot, a sea turtle and a little fish. They visit now and then; the first
// time they keep their distance, then he feeds them and they come closer, until they are friends and he
// builds each a home (a birdhouse on the palm, a shaded raft off the left tip, a rock pool off the right tip).
// Trust and visits are pure logic (CW.petLogic); visitors, pets at home and their houses are CW.pets.
// What he does with them: petcare.js.
window.CW = window.CW || {};
CW.petLogic = (function () {
  // need: trust to be friends. gap: minutes between visits. food: favourite, from his pantry.
  const KINDS = {
    bird: { name: 'PARROT', pet: 'PIP', need: 5, gap: [100, 260], food: 'corn' },
    turtle: { name: 'TURTLE', pet: 'MOSS', need: 6, gap: [130, 320], food: 'seaweed' },
    fish: { name: 'LITTLE FISH', pet: 'BUBBLES', need: 4, gap: [100, 240], food: 'clams' },
  };
  // Materials for each home, from his salvage pile (any one option will do).
  const HOUSE = { bird: [{ plank: 2 }, { crate: 1 }], turtle: [{ wood: 3, cloth: 1, rope: 1 }], fish: [{}] };
  const QUIET = 10; // minutes without visitors after each visit
  const MAX_PETS = 2; // friends at once: with two, the third kind stays away
  const isPet = (st, k) => st[k].trust >= KINDS[k].need;
  const petKinds = (st) => Object.keys(KINDS).filter((k) => isPet(st, k));

  function one(o, need) {
    o = o && typeof o === 'object' ? o : {};
    const trust = Math.max(0, Math.min(need, Math.floor(+o.trust) || 0));
    return { trust, home: !!o.home && trust >= need, visits: Math.max(0, Math.floor(+o.visits) || 0) };
  }
  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    const st = { v: 1, nextAt: {}, quietUntil: Number.isFinite(o.quietUntil) ? o.quietUntil : 0 };
    for (const k in KINDS) {
      st[k] = one(o[k], KINDS[k].need);
      const t = o.nextAt && o.nextAt[k];
      st.nextAt[k] = Number.isFinite(t) ? t : 0;
    }
    return st;
  }

  function stage(kind, trust) {
    const need = KINDS[kind].need;
    if (trust >= need) return 'friend';
    if (trust <= 0) return 'wild';
    return trust >= Math.ceil(need / 2) ? 'curious' : 'shy';
  }

  // One visit is over. The first time it only gets to know him; after that, being fed builds trust
  // (its favourite food twice as fast). Returns {before, after, friend: became friends just now}.
  function visit(st, kind, o) {
    const p = st[kind], need = KINDS[kind].need, before = p.trust;
    o = o || {};
    p.visits++;
    if (before <= 0) p.trust = 1;
    else if (o.fed) p.trust = Math.min(need, before + (o.fav ? 2 : 1));
    return { before, after: p.trust, friend: before < need && p.trust >= need };
  }

  // How close he can come before it shies away (px).
  const reach = (kind, trust) => { const need = KINDS[kind].need; return trust >= need ? 0 : Math.round(30 * (1 - trust / need)); };

  // Birds and fish come by day, the turtle also at dusk; nobody in rough weather or rain.
  const canVisit = (kind, e) => e.storm < 0.25 && !(e.rain > 0.2) && (kind === 'turtle' ? e.dark < 0.6 : e.dark < 0.35);

  // Whose visit is due: the one that has waited longest. Pets with a home live here and do not visit.
  function due(st, now, e) {
    if (now < (st.quietUntil || 0)) return null;
    const full = petKinds(st).length >= MAX_PETS;
    let best = null;
    for (const k in KINDS) {
      const t = st.nextAt[k];
      if (st[k].home || !t || t > now || !canVisit(k, e) || (full && !isPet(st, k))) continue;
      if (!best || t < st.nextAt[best]) best = k;
    }
    return best;
  }

  // Minutes until it comes again; sooner if he missed it.
  const gapMin = (kind, rnd, missed) => { const [a, b] = KINDS[kind].gap, v = a + (rnd || Math.random)() * (b - a); return missed ? v / 3 : v; };

  // The materials he would use for its home, or null if his pile does not have them.
  function houseNeeds(kind, have) {
    for (const n of HOUSE[kind]) if (Object.keys(n).every((k) => ((have && have[k]) | 0) >= n[k])) return { ...n };
    return null;
  }

  // More friends than MAX_PETS (a save from before the limit): the newest friends (fewest visits) move on.
  // Returns the kinds that left; they start over as strangers.
  function trim(st) {
    const p = petKinds(st);
    if (p.length <= MAX_PETS) return [];
    const gone = p.sort((a, b) => st[a].visits - st[b].visits).slice(0, p.length - MAX_PETS);
    for (const k of gone) { st[k] = { trust: 0, home: false, visits: 0 }; st.nextAt[k] = 0; }
    return gone;
  }

  return { KINDS, HOUSE, QUIET, MAX_PETS, normalize, stage, visit, reach, canVisit, due, gapMin, houseNeeds, isPet, petKinds, trim };
})();

CW.pets = (function () {
  const P = { visitor: null, live: {}, talk: null, calls: {} };
  const L = CW.petLogic;
  const S = () => CW.structures, W = () => CW.world, g = CW.gfx;
  const q = { get: (k) => (CW.stats && CW.stats.q ? CW.stats.q.get(k) : null) };
  const log = (t) => { if (CW.stats && CW.stats.host) window.chrome.webview.postMessage({ type: 'log', text: t }); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const ease = (cur, to, k) => cur + (to - cur) * Math.min(1, k);
  const toward = (cur, to, step) => (Math.abs(to - cur) <= step ? to : cur + Math.sign(to - cur) * step);

  // ---- places -----------------------------------------------------------------------------------
  // The birdhouse hangs on the left of the palm trunk, above the tally board. Returns its bottom centre.
  P.birdhouse = function () {
    const w = W(), isl = CW.island, hgt = 30;
    const x = Math.round((isl.trunkAt ? isl.trunkAt(hgt) : w.palm.x - 3) - 4);
    return { x, y: w.palm.y - hgt + 4, perch: { x: x + 3, y: w.palm.y - hgt + 2 } };
  };
  // The turtle's shaded raft, anchored off the left tip (clear of a raft standing in the water).
  P.turtleRaft = function () {
    const w = W(), r = S().sites.raft;
    let x = w.shoreL - 16;
    if (r && r.flooded) x = Math.min(x, r.x - 24);
    return { x: Math.round(Math.max(10, x)), y: Math.round(w.wl) - 1 };
  };
  // The rock pool in the shallows off the right tip (past a flooded garden).
  P.pool = function () {
    const w = W(), gd = S().sites.garden;
    let x0 = w.shoreR + 4;
    if (gd && gd.flooded) x0 = Math.max(x0, gd.x + 15);
    x0 = Math.round(Math.min(g.W - 18, x0));
    return { x0, x1: x0 + 14, y: Math.round(w.wl) };
  };
  // Where a visitor turns up, and where he stands to meet it.
  P.meetX = function (kind) {
    const w = W();
    if (kind === 'turtle') return w.shoreL + 10;
    if (kind === 'fish') return w.shoreR - 1;
    return P.visitor ? w.clampX(P.visitor.x) : w.palm.x + 10;
  };

  // ---- visitors ---------------------------------------------------------------------------------
  let forced = null;
  function spawnVisitor(kind) {
    const w = W(), pets = S().pets, stg = L.stage(kind, pets[kind].trust);
    const v = { kind, stg, t: 0, phase: 'arrive', engaged: false, ate: false, eatT: 0, flee: false };
    if (kind === 'bird') {
      v.dir = Math.random() < 0.5 ? 1 : -1;
      v.x = v.dir > 0 ? -10 : g.W + 10; v.y = 30 + Math.random() * 20;
      // Shy birds stay up high; curious ones come down near him.
      const crown = CW.island.crown || { x: w.palm.x - 8, y: w.palm.y - 50 };
      if (stg === 'wild') v.perch = { x: crown.x + 1, y: crown.y - 3 };
      else if (stg === 'shy') v.perch = w.hammock ? { x: w.hammock.post, y: w.hammock.y2 - 1 } : { x: crown.x + 1, y: crown.y - 3 };
      else { const x = w.clampX(CW.guy.x + (Math.random() < 0.5 ? -14 : 14)); v.perch = { x, y: w.groundY(x) - 1 }; }
    } else if (kind === 'turtle') {
      v.x = w.shoreL - 60; v.y = Math.round(w.wl) + 2; v.dir = 1; v.swim = true;
      v.rest = w.shoreL + (stg === 'wild' ? 1 : 4);
    } else {
      v.x = w.shoreR + 40; v.y = Math.round(w.wl) + 3; v.dir = -1;
      v.rest = w.shoreR + (stg === 'wild' ? 14 : 8);
    }
    v.stay = 240; // seconds it waits for him
    P.visitor = v;
    log(`visitor: ${kind} (trust ${pets[kind].trust}/${L.KINDS[kind].need})`);
    return v;
  }
  // He comes too close too soon: it is off.
  P.scare = function () { const v = P.visitor; if (v && v.phase !== 'leave') { v.phase = 'leave'; v.flee = true; v.t = 0; } };
  // Food goes down at x: it comes and eats.
  P.feed = function (x) { const v = P.visitor; if (v && v.phase !== 'leave') { v.phase = 'eat'; v.feedX = x; v.eatT = 0; v.t = 0; } };
  // The visit is over (it leaves in its own time).
  P.dismiss = function () { const v = P.visitor; if (v && v.phase !== 'leave') { v.phase = 'leave'; v.t = 0; } };

  function stepVisitor(v, dt, env) {
    const w = W();
    v.t += dt;
    if (v.phase === 'wait' && !v.engaged) v.stay -= dt;
    if (v.phase !== 'leave' && (v.stay <= 0 || env.storm > 0.45)) { v.phase = 'leave'; v.t = 0; }
    if (v.kind === 'bird') {
      if (v.phase === 'arrive' || v.phase === 'wait') {
        const p = v.perch;
        v.dir = p.x > v.x ? 1 : -1;
        v.x = toward(v.x, p.x, 26 * dt);
        v.y = ease(v.y, Math.abs(p.x - v.x) < 30 ? p.y : p.y - 30, dt * 1.6);
        if (Math.abs(p.x - v.x) < 1 && Math.abs(p.y - v.y) < 1.2) { v.y = p.y; v.sit = true; v.phase = 'wait'; } else v.sit = false;
      } else if (v.phase === 'eat') {
        const tx = v.feedX + (v.x < v.feedX ? -2 : 2), ty = w.groundY(tx) - 1;
        if (!v.sit || Math.abs(v.x - tx) > 1) { v.sit = false; v.dir = tx > v.x ? 1 : -1; v.x = toward(v.x, tx, 22 * dt); v.y = ease(v.y, Math.abs(tx - v.x) < 20 ? ty : ty - 16, dt * 2); if (Math.abs(v.x - tx) < 1 && Math.abs(v.y - ty) < 1.2) { v.y = ty; v.sit = true; } }
        else { v.eatT += dt; v.peck = Math.floor(v.t * 6) & 1; if (v.eatT > 7) v.ate = true; }
      } else {
        v.sit = false; v.peck = 0;
        if (!v.left) { v.left = true; v.dir = v.x < w.cx ? -1 : 1; }
        v.x += v.dir * (v.flee ? 34 : 24) * dt; v.y -= (v.flee ? 14 : 6) * dt;
        if (v.x < -20 || v.x > g.W + 20) return false;
      }
    } else if (v.kind === 'turtle') {
      const edge = w.shoreL;
      if (v.phase === 'arrive' || v.phase === 'wait') {
        v.dir = 1;
        if (v.x < edge - 1) { v.swim = true; v.x += 5 * dt; v.y = Math.round(w.wl) + 2; }
        else if (v.x < v.rest) { v.swim = false; v.x += 1.6 * dt; v.y = w.groundY(v.x); }
        else { v.swim = false; v.y = w.groundY(v.x); v.phase = 'wait'; }
      } else if (v.phase === 'eat') {
        const tx = v.feedX - 5;
        if (Math.abs(v.x - tx) > 0.5) { v.dir = tx > v.x ? 1 : -1; v.x = toward(v.x, tx, 1.6 * dt); v.swim = v.x < edge - 1; v.y = v.swim ? Math.round(w.wl) + 2 : w.groundY(v.x); }
        else { v.eatT += dt; v.munch = Math.floor(v.t * 3) & 1; if (v.eatT > 8) v.ate = true; }
      } else {
        v.dir = -1; v.munch = 0;
        if (v.x > edge - 1) { v.x -= (v.flee ? 3 : 1.6) * dt; v.swim = false; v.y = w.groundY(Math.max(edge, v.x)); }
        else { if (!v.swim) CW.fx.splash(v.x, Math.round(w.wl), 4); v.swim = true; v.x -= 6 * dt; v.y = Math.round(w.wl) + 2 + Math.min(4, v.t * 0.5); }
        if (v.x < edge - 70) return false;
      }
    } else {
      // The fish: in the shallows off the right tip.
      const sway = Math.sin(v.t * 1.3) * 3;
      if (v.phase === 'arrive' || v.phase === 'wait') {
        v.x = toward(v.x, v.rest + sway, 8 * dt); v.dir = Math.cos(v.t * 1.3) > 0 ? 1 : -1;
        if (Math.abs(v.x - v.rest - sway) < 1) v.phase = 'wait';
      } else if (v.phase === 'eat') {
        const tx = v.feedX + 4;
        v.dir = tx > v.x ? 1 : -1; v.x = toward(v.x, tx + Math.sin(v.t * 4), 10 * dt); v.y = Math.round(w.wl) + 1;
        v.eatT += dt;
        if (Math.random() < dt * 1.5) CW.fx.splash(v.x, Math.round(w.wl), 1);
        if (v.eatT > 6) v.ate = true;
      } else {
        v.dir = 1; v.x += (v.flee ? 30 : 14) * dt; v.y = Math.round(w.wl) + 3 + Math.min(3, v.t);
        if (v.x > w.shoreR + 70) return false;
      }
    }
    return true;
  }

  // ---- pets at home -----------------------------------------------------------------------------
  // The parrot: in its house, flying about, perched around the island, or riding on his shoulder.
  function rideable() {
    const guy = CW.guy, B = CW.brain, pz = guy.pose;
    if (!guy || guy.hidden || guy.swim || guy.free || guy.bed != null || !B || !B.cur || B.cur.prio > 2) return false;
    return pz && Math.abs(pz.rot || 0) < 30 && !['sleep', 'nap', 'storm', 'surf', 'floatie'].includes(B.cur.name);
  }
  function birdSpots() {
    const w = W(), st = S(), out = [], crown = CW.island.crown;
    if (crown) out.push({ x: crown.x + 1, y: crown.y - 3 });
    if (w.hammock) out.push({ x: w.hammock.post, y: w.hammock.y2 - 1 });
    if (st.st && st.st.st.hut >= 4 && !st.sites.hut.flooded) out.push({ x: st.sites.hut.x, y: st.sites.hut.ridge - 1 });
    if (st.finds && st.finds.chest) { const x = CW.finds.chestX(); out.push({ x: x - 2, y: w.groundY(x) - 5 }); }
    return out;
  }
  function stepBird(b, dt, env) {
    const w = W(), home = P.birdhouse(), guy = CW.guy;
    b.t += dt;
    const night = env.dark > 0.45 || env.storm > 0.35;
    if (night && b.state !== 'house' && b.state !== 'sleep' && b.state !== 'tohouse') { b.state = 'tohouse'; b.t = 0; }
    if (b.state === 'house' || b.state === 'sleep') {
      b.x = home.perch.x; b.y = home.perch.y; b.sit = true; b.dir = 1;
      b.state = night ? 'sleep' : 'house';
      if (!night && b.t > b.dur) nextBird(b);
      return;
    }
    if (b.state === 'shoulder') {
      if (!rideable() || b.t > b.dur) { b.state = 'fly'; b.target = pick(birdSpots().concat([home.perch])); b.t = 0; b.dur = rnd(20, 60); return; }
      const J = guy.joints();
      b.x = J.sh[0] - guy.face; b.y = J.sh[1] - 1; b.dir = guy.face; b.sit = true;
      return;
    }
    if (b.state === 'hand') {
      if (b.t > 90) { nextBird(b); return; }
      const J = guy.joints();
      b.x = J.h1[0]; b.y = J.h1[1] - 1; b.dir = -guy.face; b.sit = true;
      return;
    }
    // Flying somewhere (a spot, his shoulder, the house), then sitting there for a while.
    let tgt = b.target;
    if (b.state === 'toshoulder' || b.state === 'tohand') {
      if ((b.state === 'toshoulder' && !rideable()) || b.t > 30) { nextBird(b); return; }
      const J = guy.joints();
      tgt = b.state === 'tohand' ? { x: J.h1[0], y: J.h1[1] - 1 } : { x: J.sh[0] - guy.face, y: J.sh[1] - 1 };
    }
    if (b.state === 'tohouse') tgt = home.perch;
    if (!tgt) { nextBird(b); return; }
    if (b.state === 'perch') { b.x = tgt.x; b.y = tgt.y; b.sit = true; if (b.t > b.dur) nextBird(b); return; }
    b.sit = false;
    b.dir = tgt.x > b.x ? 1 : -1;
    b.x = toward(b.x, tgt.x, 24 * dt);
    b.y = ease(b.y, Math.abs(tgt.x - b.x) < 24 ? tgt.y : Math.min(b.y, tgt.y - 12), dt * 2);
    if (Math.abs(tgt.x - b.x) < 1 && Math.abs(tgt.y - b.y) < 1.5) {
      b.t = 0;
      if (b.state === 'tohouse') { b.state = 'house'; b.dur = rnd(30, 120); }
      else if (b.state === 'toshoulder') { b.state = 'shoulder'; b.dur = rnd(40, 120); }
      else if (b.state === 'tohand') b.state = 'hand';
      else { b.state = 'perch'; b.dur = rnd(25, 80); }
    }
    void w;
  }
  function nextBird(b) {
    const r = Math.random();
    b.t = 0;
    if (r < 0.3 && rideable()) { b.state = 'toshoulder'; return; }
    if (r < 0.55) { b.state = 'tohouse'; return; }
    b.state = 'fly'; b.target = pick(birdSpots()) || P.birdhouse().perch;
  }

  // The turtle: basking on its raft, paddling around it, or resting on the beach at the left tip.
  function stepTurtle(t, dt, env) {
    const w = W(), raft = P.turtleRaft();
    t.t += dt;
    if (t.called != null) {
      // Called over by him: swim to the tip and crawl up to him.
      const tx = t.called;
      t.dir = tx > t.x ? 1 : -1;
      if (t.x < w.shoreL - 1 && tx > t.x) { t.swim = true; t.x = toward(t.x, tx, 5 * dt); t.y = Math.round(w.wl) + 2; }
      else { t.swim = false; t.x = toward(t.x, tx, 1.6 * dt); t.y = w.groundY(w.clampX(t.x)); }
      t.state = 'called';
      return;
    }
    if (t.state === 'called') { t.state = 'swim'; t.t = 0; t.dur = rnd(20, 50); }
    const night = env.dark > 0.5;
    if (night && t.state !== 'bask') { t.state = 'tobask'; }
    if (t.state === 'bask') {
      t.x = raft.x + 1; t.y = raft.y - 1; t.swim = false; t.dir = 1; t.sleep = night;
      if (!night && t.t > t.dur) { t.t = 0; t.state = Math.random() < 0.6 ? 'swim' : 'toshore'; t.dur = rnd(60, 180); }
      return;
    }
    t.sleep = false;
    if (t.state === 'swim') {
      t.swim = true; t.y = Math.round(w.wl) + 2;
      const tx = raft.x + Math.sin(t.t * 0.15) * 18;
      t.dir = Math.cos(t.t * 0.15) > 0 ? 1 : -1;
      t.x = toward(t.x, tx, 6 * dt);
      if (t.t > t.dur) { t.t = 0; t.state = 'tobask'; }
      return;
    }
    if (t.state === 'toshore') {
      const tx = w.shoreL + 3;
      t.dir = 1;
      if (t.x < w.shoreL - 1) { t.swim = true; t.x = toward(t.x, tx, 5 * dt); t.y = Math.round(w.wl) + 2; }
      else { t.swim = false; t.x = toward(t.x, tx, 1.6 * dt); t.y = w.groundY(t.x); if (t.x >= tx) { t.state = 'shore'; t.t = 0; t.dur = rnd(60, 200); } }
      return;
    }
    if (t.state === 'shore') { t.swim = false; t.y = w.groundY(w.clampX(t.x)); if (t.t > t.dur) { t.state = 'tobask'; t.t = 0; } return; }
    // tobask: back into the water and up onto the raft.
    const tx = raft.x + 1;
    t.dir = tx > t.x ? 1 : -1;
    if (t.x > w.shoreL - 1) { t.swim = false; t.x = toward(t.x, w.shoreL - 2, 1.6 * dt); t.y = w.groundY(w.clampX(t.x)); }
    else { t.swim = true; t.x = toward(t.x, tx, 5 * dt); t.y = Math.round(w.wl) + 2; if (Math.abs(t.x - tx) < 0.5) { t.state = 'bask'; t.t = 0; t.dur = rnd(90, 300); CW.fx.splash(t.x, Math.round(w.wl), 2); } }
  }

  // The fish: laps of its pool, now and then a jump.
  function stepFish(f, dt, env) {
    const pl = P.pool();
    f.t += dt;
    const lo = pl.x0 + 3, hi = pl.x1 - 3;
    if (f.called != null) { f.dir = f.called > f.x ? 1 : -1; f.x = toward(f.x, Math.max(lo, Math.min(hi, f.called)), 8 * dt); f.y = pl.y + 1; }
    else {
      if (f.x <= lo) f.dir = 1; else if (f.x >= hi) f.dir = -1;
      f.x += f.dir * (env.dark > 0.5 ? 1.5 : 5) * dt;
      f.y = pl.y + 2 + (Math.sin(f.t * 0.9) > 0.6 ? 1 : 0);
    }
    if (f.jump > 0) f.jump = Math.max(0, f.jump - dt);
    else if (env.dark < 0.5 && Math.random() < dt / 90) { f.jump = 1; CW.fx.splash(f.x, pl.y, 3); }
  }

  // ---- the parrot repeats what he says ------------------------------------------------------------
  let lastBubble = null, talkCool = 0;
  function mimic(dt) {
    const b = P.live.bird, fx = CW.fx;
    talkCool = Math.max(0, talkCool - dt);
    if (P.talk) { P.talk.t += dt; if (P.talk.t > P.talk.delay + P.talk.life) P.talk = null; }
    const bub = fx.bubble;
    if (!bub || bub === lastBubble) { if (!bub) lastBubble = null; return; }
    lastBubble = bub;
    if (!b || b.state === 'sleep' || talkCool > 0 || P.talk) return;
    const near = b.state === 'shoulder' || b.state === 'hand' || Math.abs(b.x - CW.guy.x) < 50;
    if (!near || bub.text.length > 14 || /^[.?!]+$/.test(bub.text)) return;
    if (Math.random() < 0.3) { P.say(Math.random() < 0.15 ? 'SQUAWK!' : bub.text, 1.6, 1.1); talkCool = 40; }
  }
  // The parrot talks (its own little bubble).
  P.say = function (text, life, delay) { P.talk = { text, t: 0, life: life || 1.6, delay: delay || 0 }; };

  // ---- each step --------------------------------------------------------------------------------
  P.update = function (dt, env) {
    const st = S(), pets = st.pets;
    if (!pets || !env.now) return;
    const now = env.now.getTime();
    // First run: the first visits are a while off, one after the other.
    for (const k in L.KINDS) if (!pets.nextAt[k] && !pets[k].home) pets.nextAt[k] = now + L.gapMin(k) * 60e3;
    // Preview: ?visit=turtle comes by a few seconds in.
    if (forced == null && q.get('visit') && L.KINDS[q.get('visit')]) { forced = q.get('visit'); pets.nextAt[forced] = now; pets.quietUntil = 0; }
    if (!P.visitor) {
      const k = L.due(pets, now, env);
      if (k && W().visHalf > 30) spawnVisitor(k);
    } else if (!stepVisitor(P.visitor, dt, env)) {
      // Gone. Missed: it comes back sooner; otherwise petcare already planned the next visit.
      const v = P.visitor;
      P.visitor = null;
      if (!v.engaged) {
        pets.nextAt[v.kind] = now + L.gapMin(v.kind, Math.random, true) * 60e3; log(`missed the ${v.kind}`);
        if (CW.journal && pets[v.kind].trust > 0) CW.journal.add('pet', CW.journalLogic.petLine(v.kind, 'missed', L.KINDS[v.kind].name, L.KINDS[v.kind].pet, CW.env && CW.env.dayPart === 'sleep'), { kind: v.kind, ev: 'missed' });
      }
      pets.quietUntil = now + L.QUIET * 60e3;
      st.save();
    }
    // Pets at home.
    for (const k in L.KINDS) {
      if (!pets[k].home) { delete P.live[k]; continue; }
      if (!P.live[k]) P.live[k] = k === 'bird' ? { x: P.birdhouse().perch.x, y: P.birdhouse().perch.y, state: 'house', t: 0, dur: 20, dir: 1 }
        : k === 'turtle' ? { x: P.turtleRaft().x, y: P.turtleRaft().y, state: 'bask', t: 0, dur: 60, dir: 1 }
        : { x: P.pool().x0 + 7, y: P.pool().y + 2, t: 0, dir: 1, jump: 0 };
      const a = P.live[k];
      if (k === 'bird') stepBird(a, dt, env); else if (k === 'turtle') stepTurtle(a, dt, env); else stepFish(a, dt, env);
    }
    mimic(dt);
  };

  // A pet moves in: the parrot flies to its house, the turtle swims to its raft, the fish into the pool.
  P.moveIn = function (kind) {
    const w = W();
    if (kind === 'bird') P.live.bird = { x: -10, y: 40, state: 'tohouse', t: 0, dur: 30, dir: 1 };
    if (kind === 'turtle') P.live.turtle = { x: w.shoreL - 50, y: Math.round(w.wl) + 2, state: 'tobask', t: 0, dur: 60, dir: 1, swim: true };
    if (kind === 'fish') P.live.fish = { x: P.pool().x1 - 3, y: P.pool().y + 2, t: 0, dir: -1, jump: 1 };
  };
  // He calls the parrot to his hand / lets it go; calls the turtle or the fish over to x / lets them be.
  P.callBird = function (on) { const b = P.live.bird; if (b) { b.state = on ? 'tohand' : 'toshoulder'; b.t = 0; } };
  P.call = function (kind, x) { const a = P.live[kind]; if (a) a.called = x; };

  // ---- drawing ----------------------------------------------------------------------------------
  const lit = (c) => g.lit(c);
  const BIRD = { r: [214, 48, 40], g: [52, 170, 72], b: [40, 110, 210], y: [246, 206, 60], k: [24, 24, 24] };
  function drawBird(b, env) {
    const x = Math.round(b.x), y = Math.round(b.y), pal = {};
    for (const k in BIRD) pal[k] = lit(BIRD[k]);
    const flip = b.dir < 0;
    if (b.sit) {
      if (b.state === 'sleep') { g.sprite(['.rr', 'rkr'], x - 1, y - 1, pal, flip); return; } // just its head in the doorway
      const rows = b.peck ? ['....', '.rr.', 'rkry', '.ggb', '.gg.'] : ['.rr.', 'rkry', '.gg.', '.ggb', '..g.'];
      g.sprite(rows, x - 2, y - rows.length + 1, pal, flip);
      return;
    }
    const f = Math.floor(env.t * 8 + b.x) % 2;
    const rows = f ? ['bb....', '.bggry', '..gg..', '...g..'] : ['......', '.gggry', 'bbgg..', '...g..'];
    g.sprite(rows, x - 3, y - 2, pal, flip);
  }

  const TURT = { s: [96, 120, 60], S: [136, 156, 78], k: [62, 80, 40], h: [150, 170, 110], e: [24, 24, 24] };
  function drawTurtle(t, env) {
    const x = Math.round(t.x), y = Math.round(t.y), pal = {};
    for (const k in TURT) pal[k] = lit(TURT[k]);
    const flip = t.dir < 0, step = !t.swim && !t.sleep && Math.floor(env.t * 2) & 1;
    const head = t.sleep ? '.' : t.munch ? 'h' : 'e';
    const rows = [
      '..kkkk...',
      '.kSsSsk..',
      'kSsSsSsh' + (t.sleep ? '.' : 'h'),
      (step ? '.h...h.' : 'h.....h') + (t.sleep ? '..' : head + '.'),
    ];
    if (t.swim) {
      // Only the top of the shell and the head above the water.
      g.sprite(rows.slice(0, 3), x - 4, y - 3, pal, flip);
      const sky = CW.sky;
      if (sky.seaRow) for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 5; xx <= x + 5; xx++) g.blend(xx, yy, sky.seaRow(Math.max(yy, Math.round(W().wl) + 1)), yy >= y ? 0.75 : 0.35);
      if (Math.sin(env.t * 3 + x) > 0.8) g.blend(x + (flip ? -5 : 5), y - 2, [230, 240, 250], 0.7);
      return;
    }
    g.sprite(rows, x - 4, y - 3, pal, flip);
    if (t.sleep && Math.random() < 0.004) CW.fx.zzz(x + 2, y - 6);
  }

  const FISHC = { y: [252, 210, 50], b: [50, 110, 220], k: [20, 20, 30] };
  function drawLittleFish(f, env, under) {
    const x = Math.round(f.x), y = Math.round(f.y - (f.jump ? Math.sin(f.jump * Math.PI) * 6 : 0)), pal = {};
    for (const k in FISHC) pal[k] = lit(FISHC[k]);
    g.sprite(['y.byk', 'yybyy', 'y.by.'], x - 2, y - 1, pal, f.dir < 0);
    if (under && !f.jump && CW.sky.seaRow) for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 3; xx <= x + 3; xx++) g.blend(xx, yy, CW.sky.seaRow(Math.max(yy, Math.round(W().wl) + 1)), 0.3);
    if (Math.sin(env.t * 2 + x) > 0.93) g.blend(x, y - 2, [240, 250, 255], 0.6);
  }

  // The birdhouse on the trunk (drawn with the palm).
  P.drawPalm = function (env) {
    const pets = S().pets;
    if (!pets || !pets.bird.home) return;
    const h = P.birdhouse(), x0 = h.x - 3, y = h.y;
    const wood = lit([170, 124, 76]), dk = lit([110, 76, 44]), roof = lit([204, 170, 96]), hole = lit([40, 28, 20]);
    g.rect(x0, y - 5, 6, 6, wood);
    g.rect(x0 + 5, y - 5, 1, 6, dk);
    for (let i = 0; i < 4; i++) g.rect(x0 - 1 + i, y - 6 - i, 8 - 2 * i, 1, i === 0 ? dk : roof);
    g.px(x0 + 2, y - 3, hole); g.px(x0 + 3, y - 3, hole); g.px(x0 + 2, y - 2, hole); g.px(x0 + 3, y - 2, hole);
    g.px(h.perch.x - 1, h.perch.y + 1, dk); g.px(h.perch.x, h.perch.y + 1, dk);
    g.px(x0 + 6, y - 4, lit([70, 70, 74])); // the nail
    void env;
  };

  // In the water and on the sand: the turtle's raft, the rock pool, the turtle and the fish.
  P.drawBack = function (env) {
    const pets = S().pets, w = W();
    if (!pets) return;
    if (pets.turtle.home) drawTurtleRaft(env);
    if (pets.fish.home || P.poolPreview) drawPool(env, P.poolPreview != null ? P.poolPreview : 1);
    if (P.live.fish) drawLittleFish(P.live.fish, env, true);
    if (P.live.turtle) drawTurtle(P.live.turtle, env);
    const v = P.visitor;
    if (v && v.kind === 'turtle') drawTurtle(v, env);
    if (v && v.kind === 'fish' && v.x < w.shoreR + 80) drawLittleFish(v, env, true);
  };
  // In the air (after him): the parrot, visiting or at home, and what it says.
  P.drawFront = function (env) {
    const v = P.visitor, b = P.live.bird;
    if (v && v.kind === 'bird') drawBird(v, env);
    if (b) drawBird(b, env);
    if (P.talk && P.talk.t >= P.talk.delay && b) CW.fx.drawBubble(Math.round(b.x), Math.round(b.y) - 5, { text: P.talk.text });
  };

  function drawTurtleRaft(env) {
    const r = P.turtleRaft(), x = r.x, y = r.y + Math.round(Math.sin(env.t * 1.4) * 0.5);
    const lg = lit([124, 86, 52]), hi = lit([156, 112, 70]), dk = lit([88, 58, 34]), rope = lit([208, 176, 116]);
    const cloth = lit([238, 228, 204]), clothDk = lit([202, 190, 162]);
    for (let i = -7; i <= 7; i++) { g.px(x + i, y, (i + 7) % 5 === 2 ? rope : hi); g.px(x + i, y + 1, (i + 7) % 5 === 2 ? rope : lg); }
    g.px(x - 7, y + 1, dk); g.px(x + 7, y + 1, dk);
    // Two posts and the sailcloth shade between them.
    g.rect(x - 6, y - 7, 1, 7, dk); g.rect(x + 6, y - 6, 1, 6, dk);
    const flap = Math.sin(env.t * (2 + env.wind * 6)) > 0.3 ? 1 : 0;
    for (let i = -6; i <= 6; i++) { const sag = Math.round(1.2 * (1 - (i * i) / 36)); g.px(x + i, y - 7 + sag + (i > 3 ? flap : 0) + Math.round((i + 6) / 13), i % 3 === 0 ? clothDk : cloth); }
    if (CW.structures.waterOver) CW.structures.waterOver(x - 8, x + 8, y + 3);
  }

  // A ring of stones in the shallows. k < 1: still being built (the first stones only).
  function drawPool(env, k) {
    const p = P.pool();
    const st = lit([138, 134, 126]), sth = lit([182, 178, 170]), std = lit([96, 92, 88]);
    const stones = [];
    // Back row (at the waterline), the two ends, then the front row (a little lower: nearer to you).
    for (let x = p.x0 + 1; x <= p.x1 - 2; x += 3) stones.push([x, p.y]);
    stones.push([p.x0 - 1, p.y + 2], [p.x1, p.y + 2]);
    for (let x = p.x0; x <= p.x1 - 1; x += 3) stones.push([x, p.y + 4]);
    const n = Math.ceil(stones.length * Math.max(0, Math.min(1, k)));
    if (k >= 1) {
      // Clear, calm water inside, with a glint.
      for (let y = p.y + 1; y <= p.y + 3; y++) for (let x = p.x0 + 1; x <= p.x1 - 1; x++) g.blend(x, y, [110, 196, 206], 0.5);
      if (Math.sin(env.t * 1.7) > 0.6) g.blend(p.x0 + 5 + Math.round(Math.sin(env.t * 0.7) * 3), p.y + 1, [235, 248, 252], 0.8);
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = stones[i];
      g.rect(x, y, 2, 2, st); g.px(x, y, sth); g.px(x + 1, y + 1, std);
    }
  }

  P.stepBird = stepBird; // for the tests
  return P;
})();
