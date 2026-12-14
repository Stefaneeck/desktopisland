// Desktop icons as part of his world: where you drop one, relative to him and the island, matters.
window.CW = window.CW || {};

// Pure logic (tested in Node).
CW.iconLogic = (function () {
  // Host items are physical px relative to the primary screen; P = physical px per art px.
  function toMap(items, P) {
    const m = new Map(), seen = {};
    for (const it of items) {
      seen[it.n] = (seen[it.n] || 0) + 1;
      m.set(it.n + '#' + seen[it.n], { n: it.n, x: it.x / P, y: it.y / P, w: it.w / P, h: it.h / P });
    }
    return m;
  }

  function diff(prev, next, minMove) {
    minMove = minMove == null ? 2 : minMove;
    const moved = [], added = [], removed = [];
    for (const [key, to] of next) {
      const from = prev.get(key);
      if (!from) added.push({ key, to });
      else if (Math.abs(to.x - from.x) + Math.abs(to.y - from.y) > minMove) moved.push({ key, from, to });
    }
    for (const key of prev.keys()) if (!next.has(key)) removed.push(key);
    return { moved, added, removed, mass: moved.length >= Math.max(5, next.size * 0.3) };
  }

  const overlap = (r, b) => r.x < b.x1 && r.x + r.w > b.x0 && r.y < b.y1 && r.y + r.h > b.y0;

  function classify(r, s) {
    if (overlap(r, s.guy)) return 'bonk';
    if (overlap(r, s.island)) return 'island';
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const gap = cx < s.island.x0 ? s.island.x0 - cx : cx > s.island.x1 ? cx - s.island.x1 : 0;
    if (cy > s.horizonY && gap <= s.seaReach) return 'sea';
    return 'glance';
  }

  return { toMap, diff, classify, overlap };
})();

// Live part (browser only).
CW.icons = (function () {
  const I = { map: null, last: null };

  // Where he and the island are right now, in art px.
  function sceneBoxes() {
    const w = CW.world, guy = CW.guy, gy = w.groundY(guy.x);
    return {
      guy: { x0: guy.x - 4, x1: guy.x + 4, y0: gy - 22, y1: gy + 1 },
      island: { x0: w.cx - w.visHalf, x1: w.cx + w.visHalf, y0: w.baseY - w.Hm - 4, y1: w.wl + 2 },
      horizonY: w.horizonY,
      seaReach: 120,
    };
  }
  I.sceneBoxes = sceneBoxes;

  I.update = function (items) {
    if (!CW.gfx.P || !CW.world.horizonY) { I.pending = items; return; }
    const next = CW.iconLogic.toMap(items, CW.gfx.P);
    const prev = I.map;
    I.map = next;
    if (!prev) return; // first list = baseline
    const d = CW.iconLogic.diff(prev, next);
    if (d.mass) { CW.brain.iconEvent('quake', null); return; }
    const s = sceneBoxes();
    // The most interesting change wins: bonk > island > sea > glance.
    const rank = { bonk: 4, island: 3, sea: 2, glance: 1 };
    let best = null;
    for (const m of d.moved) {
      const kind = CW.iconLogic.classify(m.to, s);
      if (!best || rank[kind] > rank[best.kind]) best = { kind, rect: m.to };
    }
    if (!best && d.added.length) best = { kind: 'glance', rect: d.added[0].to, isNew: true };
    if (best) CW.brain.iconEvent(best.kind, best.rect, best.isNew);
  };

  // Called once the scene exists (icons may arrive before boot).
  I.boot = function () { if (I.pending) { const p = I.pending; I.pending = null; I.update(p); } };

  // Is any icon covering this spot (so he'd be hidden standing there)?
  I.covers = function (x, y0, y1) {
    if (!I.map) return false;
    for (const r of I.map.values()) if (x > r.x - 3 && x < r.x + r.w + 3 && y0 < r.y + r.h && y1 > r.y) return true;
    return false;
  };

  // Browser preview only: sketch the fake icons (on the desktop, Explorer draws the real ones).
  I.drawPreview = function () {
    if (CW.stats.host || !I.map || !I.simulated) return;
    const g = CW.gfx, y = g.pack([236, 196, 90]), yd = g.pack([200, 150, 50]), t = g.pack([240, 240, 240]);
    for (const r of I.map.values()) {
      const x = Math.round(r.x + r.w / 2 - 6), top = Math.round(r.y + 3);
      g.rect(x, top, 5, 2, yd); g.rect(x, top + 2, 12, 9, y); g.rect(x, top + 10, 12, 1, yd);
      g.rect(Math.round(r.x + 2), top + 14, Math.round(r.w - 4), 2, t);
    }
  };

  // Preview/testing: fake an icon list and a drop of the given kind.
  I.simulate = function (kind) {
    const P = CW.gfx.P, w = CW.world, s = sceneBoxes();
    const base = [];
    for (let i = 0; i < 12; i++) base.push({ n: 'icon' + i, x: 4 * P, y: (4 + i * 26) * P, w: 19 * P, h: 25 * P });
    I.map = CW.iconLogic.toMap(base, P);
    const next = base.map((b) => ({ ...b }));
    const put = (x, y) => { next[0].x = Math.round(x * P); next[0].y = Math.round(y * P); };
    if (kind === 'bonk') put(s.guy.x0 - 6, s.guy.y0 - 2);
    else if (kind === 'island') put(w.cx + (CW.guy.x < w.cx ? 1 : -1) * w.visHalf * 0.5 - 9, w.baseY - w.Hm - 10);
    else if (kind === 'sea') put(w.cx + w.visHalf + 40, w.wl + 10);
    else if (kind === 'quake') for (let i = 0; i < 12; i++) { next[i].x += 40 * P; }
    else put(30, 20);
    I.simulated = true;
    I.update(next);
  };

  return I;
})();
