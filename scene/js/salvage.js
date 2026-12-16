// Useful things washing ashore: building stock (driftwood, planks, rope, sailcloth, crates), a few toys
// (barrel, old tire, fishing net) and, very rarely, something to play with (a football). What can turn up is pure logic (CW.salvageLogic); the item drifting in and
// his pile under the hammock are CW.salvage. Collecting and playing: toys.js. Pet houses: petcare.js.
window.CW = window.CW || {};
CW.salvageLogic = (function () {
  // w: relative chance per wash-up (they add up to 100). max: how many he keeps; a full pile stops that
  // thing from washing up. use: 'build' gets used up, a 'toy' he keeps. rare: a chance of its own per wash-up,
  // apart from the rest (so it stays rare however full his pile is); it can be lost again (the ball).
  const ITEMS = [
    { id: 'wood', name: 'DRIFTWOOD', w: 30, max: 8, use: 'build' },
    { id: 'plank', name: 'PLANK', w: 22, max: 6, use: 'build' },
    { id: 'rope', name: 'ROPE', w: 14, max: 4, use: 'build' },
    { id: 'cloth', name: 'SAILCLOTH', w: 10, max: 3, use: 'build' },
    { id: 'crate', name: 'CRATE', w: 8, max: 2, use: 'build' },
    { id: 'barrel', name: 'BARREL', w: 6, max: 1, use: 'toy' },
    { id: 'tire', name: 'OLD TIRE', w: 5, max: 1, use: 'toy' },
    { id: 'net', name: 'FISHING NET', w: 5, max: 1, use: 'toy' },
    { id: 'ball', name: 'FOOTBALL', w: 0, rare: 0.01, max: 1, use: 'toy' },
  ];
  const byId = {};
  for (const it of ITEMS) byId[it.id] = it;
  const BONUS = 0.5; // work-hours one piece of salvage saves on a building project

  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    const have = {};
    for (const k in o.have || {}) { const n = Math.floor(+o.have[k]); if (byId[k] && n > 0) have[k] = Math.min(byId[k].max, n); }
    const d = o.drift;
    const drift = d && byId[d.id] ? { id: d.id, side: d.side < 0 ? -1 : 1, landed: !!d.landed, dx: Number.isFinite(d.dx) ? d.dx : 0 } : null;
    return { v: 1, have, drift, held: byId[o.held] ? o.held : null, nextAt: Number.isFinite(o.nextAt) ? o.nextAt : 0, stormy: !!o.stormy, juggle: Math.max(0, Math.floor(+o.juggle) || 0) };
  }

  // The next thing to wash up (an item), or null when his pile is full of everything.
  function roll(o) {
    const rnd = o.rnd || Math.random, have = o.have || {};
    if (o.force && byId[o.force]) return byId[o.force];
    for (const it of ITEMS) if (it.rare && (have[it.id] | 0) < it.max && rnd() < it.rare) return it;
    const open = ITEMS.filter((it) => it.w > 0 && (have[it.id] | 0) < it.max);
    if (!open.length) return null;
    let r = rnd() * open.reduce((a, x) => a + x.w, 0);
    for (const x of open) if ((r -= x.w) <= 0) return x;
    return open[open.length - 1];
  }

  // Onto the pile: the new count, or null for something unknown.
  function add(have, id, n) {
    if (!byId[id]) return null;
    have[id] = Math.min(byId[id].max, (have[id] | 0) + Math.max(1, n | 0 || 1));
    return have[id];
  }
  const has = (have, needs) => Object.keys(needs).every((k) => (have[k] | 0) >= needs[k]);
  // Take all of it, or nothing.
  function take(have, needs) {
    if (!has(have, needs)) return false;
    for (const k in needs) have[k] = (have[k] | 0) - needs[k];
    return true;
  }
  // What he takes from the pile instead of fetching driftwood for a project ('log') or the sail ('cloth').
  function forBuild(have, prop) {
    const order = prop === 'cloth' ? ['cloth'] : ['wood', 'plank', 'crate'];
    return order.find((k) => (have[k] | 0) > 0) || null;
  }
  // Minutes until the next thing washes up; a storm brings in lots.
  const gapMin = (o) => { const r = (o.rnd || Math.random)(); return o.afterStorm ? 2 + r * 4 : 20 + r * 30; };

  return { ITEMS, byId, BONUS, normalize, roll, add, has, take, forBuild, gapMin };
})();

CW.salvage = (function () {
  const V = {};
  const L = CW.salvageLogic;
  const S = () => CW.structures, W = () => CW.world;
  const q = { get: (k) => (CW.stats && CW.stats.q ? CW.stats.q.get(k) : null) };
  const log = (t) => { if (CW.stats && CW.stats.host) window.chrome.webview.postMessage({ type: 'log', text: t }); };

  // ---- sprites (anchored bottom-centre) ---------------------------------------------------------
  const SPR = {
    wood: { rows: ['.llllllll.', 'dLLLLLLLLd', '.llllllll.'], pal: { l: [124, 86, 52], L: [156, 112, 70], d: [88, 58, 34] } },
    plank: { rows: ['pppppppppp', 'PPPPPPPPPP'], pal: { p: [190, 146, 92], P: [146, 104, 60] } },
    rope: { rows: ['.rrr.', 'r.R.r', '.rrr.'], pal: { r: [208, 176, 116], R: [164, 128, 80] } },
    cloth: { rows: ['wwwwww', 'wwppww', 'WWWWWW'], pal: { w: [238, 228, 204], W: [202, 190, 162], p: [196, 140, 96] } },
    crate: { rows: ['wwwwww', 'wdwwdw', 'wwwwww', 'wdwwdw', 'wwwwww'], pal: { w: [172, 122, 70], d: [122, 82, 46] } },
    barrel: { rows: ['.bbb.', 'hhhhh', 'bbBbb', 'hhhhh', '.bbb.'], pal: { b: [150, 100, 56], B: [176, 124, 72], h: [84, 84, 92] } },
    tire: { rows: ['.kkkk.', 'kk..kk', 'k....k', 'kk..kk', '.kkkk.'], pal: { k: [38, 38, 44] } },
    net: { rows: ['.n.n.', 'nnnnn', 'n.o.n', 'nnnnn'], pal: { n: [96, 124, 110], o: [236, 120, 60] } },
    ball: { rows: ['wkw', 'kwk', 'wkw'], pal: { w: [246, 246, 240], k: [40, 40, 48] } },
  };
  V.SPR = SPR;
  V.size = (id) => (SPR[id] ? [SPR[id].rows[0].length, SPR[id].rows.length] : [0, 0]);
  V.drawItem = function (id, x, y, flip) {
    const s = SPR[id], g = CW.gfx;
    if (!s) return;
    const pal = {};
    for (const k in s.pal) pal[k] = g.lit(s.pal[k]);
    g.sprite(s.rows, Math.round(x - s.rows[0].length / 2), Math.round(y - s.rows.length + 1), pal, flip);
  };

  // ---- where things go --------------------------------------------------------------------------
  // The pile: under the hammock, by its post (or beside the palm on a small island).
  V.pileX = function () { const w = W(); return Math.round((w.hammock ? w.hammock.post : w.palm.x + 30) - 8); };
  // The tire leans on the palm; the barrel stands by the fire (on the side away from his pantry).
  V.tireX = () => Math.round(W().palm.x + 6);
  V.barrelX = function () { const w = W(), side = w.cx > w.fire.x ? 1 : -1; return Math.round(w.fire.x - side * 10); };
  // The ball lies on the open sand between the fire and the palm.
  V.ballX = () => Math.round(W().fire.x + 20);
  V.homeX = (id) => (id === 'tire' ? V.tireX() : id === 'barrel' ? V.barrelX() : id === 'ball' ? V.ballX() : V.pileX());

  // ---- washing up -------------------------------------------------------------------------------
  let forced = null, forcedDone = false;
  V.spawn = function (id, landed) {
    const st = S(), c = st.salvage;
    if (!c) return null;
    const it = L.roll({ rnd: Math.random, have: c.have, force: id });
    if (!it) return null;
    c.drift = CW.finds.newDrift(it.id, landed);
    // A bit further up the beach than treasures, so the two never lie on top of each other.
    c.drift.dx += c.drift.side > 0 ? -6 : 6;
    if (landed) st.save();
    return c.drift;
  };
  V.landedX = () => { const c = S().salvage; return c ? CW.finds.driftX(c.drift) : null; };

  V.update = function (dt, env) {
    const st = S(), c = st.salvage, w = W();
    if (!c || !env.now) return;
    const now = env.now.getTime();
    // Preview: ?wash=<id> washes that up a few seconds in.
    if (!forcedDone && q.get('wash')) { forced = q.get('wash'); forcedDone = true; c.nextAt = now + 3000; c.drift = null; }
    if (env.storm > 0.5) c.stormy = true;
    else if (c.stormy && env.storm < 0.3) { c.stormy = false; c.nextAt = Math.min(c.nextAt || Infinity, now + L.gapMin({ afterStorm: true }) * 60e3); }
    if (!c.nextAt) c.nextAt = now + L.gapMin({}) * 60e3;
    if (!c.drift && !c.held && now >= c.nextAt && env.storm < 0.45 && w.visHalf > 16) {
      V.spawn(forced);
      forced = null;
      c.nextAt = now + L.gapMin({}) * 60e3;
    }
    const d = c.drift;
    if (CW.finds.driftStep(d, dt)) {
      d.dx += d.side > 0 ? -6 : 6;
      st.save();
      log('washed ashore: ' + d.id);
    }
  };

  // ---- drawing ----------------------------------------------------------------------------------
  V.draw = function (env) {
    const c = S().salvage;
    if (c && c.drift) CW.finds.drawDrift(c.drift, env, V.drawItem, V.size);
  };

  // His pile, kept low under the hammock: crates by the post (sailcloth folded on top), a low stack of
  // driftwood beside them; planks lean against the post, the rope and the net hang on it. The tire leans
  // on the palm and the barrel stands by the fire. Whatever he is using right now is not here.
  V.postX = function () { const w = W(); return Math.round(w.hammock ? w.hammock.post : w.palm.x + 30); };
  V.drawPile = function (env) {
    const st = S(), c = st.salvage, w = W(), g = CW.gfx;
    if (!c) return;
    const have = c.have, out = V.inUse || {};
    const n = (id) => Math.max(0, (have[id] | 0) - (out[id] | 0));
    const P = V.postX(), gy = (x) => w.groundY(x);
    let x = P - 2;
    // Crates, right next to the post where the hammock hangs highest.
    for (let i = 0; i < Math.min(2, n('crate')); i++) { V.drawItem('crate', x - 3, gy(x - 3), i === 1); if (i === 0 && n('cloth')) V.drawItem('cloth', x - 3, gy(x - 3) - 5, false); x -= 7; }
    // Driftwood: one log, or two with one on top.
    const logs = Math.min(2, n('wood'));
    if (logs) { V.drawItem('wood', x - 5, gy(x - 5), false); if (logs > 1) V.drawItem('wood', x - 5 + 1, gy(x - 5) - 2, true); x -= 11; }
    if (n('cloth') && !n('crate')) V.drawItem('cloth', logs ? x + 6 : x - 3, gy(x) - (logs ? 3 + 2 * (logs - 1) : 0), false);
    // Planks leaning on the post (on the side away from the hammock).
    const pl = g.lit([190, 146, 92]), pd = g.lit([146, 104, 60]);
    for (let i = 0; i < Math.min(3, n('plank')); i++) {
      const bx = P + 2 + i * 2, by = gy(bx), top = gy(P) - 11 + i;
      g.line(bx, by, P + 1, top, i % 2 ? pd : pl);
      g.line(bx + 1, by, P + 2, top, pd);
    }
    const hy = w.hammock ? w.hammock.y2 : gy(P) - 11;
    if (n('rope')) V.drawItem('rope', P, gy(P) - 5, false);
    if (n('net')) V.drawItem('net', P, hy + 4, false);
    if (n('tire')) { const tx = V.tireX(); V.drawItem('tire', tx, gy(tx), false); }
    if (n('barrel')) { const bx = V.barrelX(); V.drawItem('barrel', bx, gy(bx), false); }
    if (n('ball')) { const bx = V.ballX(); V.drawItem('ball', bx, gy(bx), false); }
    void env;
  };

  return V;
})();
