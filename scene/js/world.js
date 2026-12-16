// Island layout and the things lying around on it. Everything is derived from the readings each frame.
window.CW = window.CW || {};
CW.world = (function () {
  const w = {
    R: 60, Hm: 14, wl: 0, visHalf: 60,
    junk: [], junkSerial: 0,
    castle: { x: null, stage: 0 },
    fire: { x: 0, y: 0, level: 0, want: 0, boost: 0, lit: false, fuel: 0, banked: false },
    coconuts: 3, coconutClock: 0,
    hammock: null,
    palm: { x: 0, y: 0, shake: 0 },
    trees: [],      // the second palm and the bush {kind, x, y, ...}
    beach: [],      // small props on the sand (fish, bottle, coconut shells) {kind,x,t}
  };

  const store = {
    load() {
      if (new URLSearchParams(location.search).has('fresh')) return {}; // previews: start from scratch
      try { const o = JSON.parse(localStorage.getItem('castaway') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
    },
    save(o) { try { localStorage.setItem('castaway', JSON.stringify(o)); } catch (e) { /* preview from file:// may forbid */ } },
  };
  w.saved = store.load();
  w.persist = () => {
    w.saved.castle = w.castle.stage;
    w.saved.coconuts = w.coconuts;
    w.saved.savedAt = Date.now();
    store.save(w.saved);
  };
  // The desktop host keeps a copy on disk; it hands it back at start. Keep whichever is newer.
  w.restore = function (data) {
    if (!data || typeof data !== 'object' || new URLSearchParams(location.search).has('fresh')) return;
    if ((+data.savedAt || 0) > (+w.saved.savedAt || 0)) { w.saved = data; store.save(data); }
  };
  // The host's copy may have arrived before this script ran.
  if (CW.stats && CW.stats.pendingRestore) { const d = CW.stats.pendingRestore; CW.stats.pendingRestore = null; w.restore(d); }

  w.init = function () {
    const g = CW.gfx, st = CW.stats.current;
    w.horizonY = Math.round(g.H * 0.55);
    w.baseY = Math.round(g.H * 0.8);
    w.cx0 = w.cx = Math.round(g.W * CW.config.islandX);
    w.quakeT = 0;
    w.falling = [];
    w.R = islandTarget(st);
    w.castle.stage = w.saved.castle | 0;
    w.coconuts = Number.isFinite(w.saved.coconuts) ? w.saved.coconuts : 3;
    // Junk that is already in the bin is already on the beach at start (also after a resize: start over).
    w.junk = []; w.junkSerial = 0;
    const n = CW.map.junkCount(st.binCount);
    for (let i = 0; i < n; i++) addJunk(true);
  };

  // Each island has its own size, picked once and kept in the save: between the smallest where everything he
  // builds still fits (about 82%) and full size. By free disk space instead when config.islandFromDisk is on
  // (preview: ?disk=0.2&islanddisk). Previews from scratch are full size unless ?island=0..1 says otherwise.
  function islandTarget(st) {
    const q = CW.stats.q, byDisk = CW.config.islandFromDisk || (q && q.has('islanddisk'));
    if (byDisk) return CW.map.islandRadius(st.diskFree);
    const full = CW.map.islandRadius(1), fits = CW.map.islandRadius(0.1);
    let k = q && q.has('island') ? +q.get('island') : q && q.has('fresh') ? 1 : w.saved.islandK;
    if (!Number.isFinite(k)) { k = w.saved.islandK = Math.round(Math.random() * 1000) / 1000; if (w.persist) w.persist(); }
    return Math.round(fits + (full - fits) * Math.max(0, Math.min(1, k)));
  }

  // Height profile of the sand mound.
  w.top = function (x) {
    const u = (x - w.cx) / w.R;
    if (u <= -1 || u >= 1) return Infinity;
    return w.baseY - w.Hm * Math.pow(1 - u * u, 0.7);
  };
  w.groundY = function (x) {
    const t = w.top(x);
    return Math.round(Math.min(t, w.wl - 1));
  };
  w.clampX = (x) => Math.max(w.shoreL, Math.min(w.shoreR, x));

  const KINDS = ['bottle', 'can', 'paper', 'boot', 'crate', 'fishbone', 'can', 'paper', 'tire', 'barrel'];
  function addJunk(beached) {
    const i = w.junkSerial++;
    const big = CW.stats.current.binBytes > 1024 * 1048576;
    let kind = KINDS[Math.floor(CW.gfx.hash(i * 31 + 7) * (big ? KINDS.length : KINDS.length - 2))];
    const slot = (0.13 + i * 0.618034) % 1;
    const side = slot < 0.5 ? -1 : 1;
    w.junk.push({ id: i, kind, slot, state: beached ? 'beached' : 'floating', t: 0, side, x: 0, y: 0, burn: false });
  }

  w.junkToBurn = () => w.junk.filter((j) => j.burn && j.state === 'beached');

  // A coconut falls from the palm and stays on the sand.
  w.dropCoconut = function () {
    if (w.coconuts <= 0) return;
    w.coconuts--; w.persist();
    const crown = CW.island.crown || { x: w.palm.x, y: w.palm.y - 50 };
    w.falling.push({ kind: 'husk', x: crown.x + (Math.random() < 0.5 ? -2 : 3), y: crown.y + 2, vy: 0, vx: (Math.random() - 0.5) * 16 });
  };

  w.update = function (dt, env) {
    const st = CW.stats.current;
    // Earthquake (icons re-sorted): the island shakes for a few seconds.
    if (w.quakeT > 0) {
      w.quakeT = Math.max(0, w.quakeT - dt);
      w.cx = w.cx0 + Math.round(Math.sin(env.t * 47) * 2 * Math.min(1, w.quakeT));
      w.palm.shake = 1;
      if (Math.random() < dt * 12) CW.fx.puff(w.cx + (Math.random() * 2 - 1) * w.visHalf, w.wl - 1, [226, 200, 140], 2);
    } else w.cx = w.cx0;
    for (const f of w.falling) {
      f.vy += 120 * dt; f.y += f.vy * dt; f.x += f.vx * dt;
      if (f.y >= w.groundY(f.x)) { f.done = true; w.beach.push({ kind: f.kind, x: w.clampX(f.x), t: 0, life: 900 }); CW.fx.puff(f.x, w.groundY(f.x), [226, 200, 140], 4); }
    }
    w.falling = w.falling.filter((f) => !f.done);
    // Island size eases toward the disk reading (when that is switched on).
    const Rt = islandTarget(st);
    w.R += (Rt - w.R) * (1 - Math.exp(-dt / 4));
    w.Hm = 9 + w.R * 0.09;
    w.wl = w.baseY - env.tide * 2.5;

    // Visible half-width at the waterline.
    const above = (w.baseY - (w.wl - 1)) / w.Hm;
    const u = above <= 0 ? 1 : above >= 1 ? 0 : Math.sqrt(1 - Math.pow(above, 1 / 0.7));
    w.visHalf = Math.max(8, w.R * u);
    // The same at high tide: dry land all day, so things placed by it do not move with the tide.
    w.landHalf = Math.max(8, w.R * Math.sqrt(1 - Math.pow(Math.min(1, 3.5 / w.Hm), 1 / 0.7)));
    w.shoreL = w.cx - w.visHalf + 3;
    w.shoreR = w.cx + w.visHalf - 3;

    w.palm.x = Math.round(w.cx - w.R * 0.12);
    w.palm.y = w.groundY(w.palm.x);
    w.palm.shake = Math.max(0, w.palm.shake - dt * 1.5);

    // More trees when there is room: a smaller palm at the left tip leaning out over the water (the raft, when he
    // builds one, is pulled up in front of its trunk), with a flowering bush at its foot once the tip reaches past
    // the raft spot. A small island (raft spot under water) gets just the bush; a speck only the big palm.
    // By the high-tide width, so they stay put while the tide comes and goes.
    const trees = [], L = w.landHalf, tipL = w.cx - L + 3;
    if (L >= 100) {
      const x = Math.round(tipL + Math.min(L * 0.09, 5 + (L - 100) * 0.38));
      trees.push({ kind: 'palm', x, Ht: Math.round(30 + Math.min(9, (L - 100) * 0.4)), lean: -16, s: 0.7, nuts: 2, ph: 1.7 });
      if (L >= 116) trees.push({ kind: 'bush', x: x + 8, r: 5, h: 6, seed: 3 });
    }
    else if (L >= 44) trees.push({ kind: 'bush', x: Math.round(tipL + 9), r: 4, h: 5, seed: 3 });
    for (const tr of trees) tr.y = w.groundY(tr.x) + 1;
    w.trees = trees;

    w.hammock = null;
    if (w.visHalf >= 56) {
      const x2 = w.palm.x + 36;
      w.hammock = { x1: w.palm.x + 2, x2, y1: w.palm.y - 10, y2: w.groundY(x2) - 11, post: x2 };
      w.hammock.mid = Math.round((w.hammock.x1 + x2) / 2);
      w.hammock.bed = Math.round((w.hammock.y1 + w.hammock.y2) / 2 + 4);
    }

    w.fire.x = Math.round(w.visHalf >= 40 ? w.cx - w.visHalf * 0.55 : w.cx + w.visHalf * 0.5);
    w.fire.y = w.groundY(w.fire.x);
    // The fire: he lights it himself after dark (nights.js), it burns down in about 2.5 hours unless he puts
    // wood on, and at bedtime he banks it to embers that last the night. Heavy rain puts it out.
    // Activities (cooking, the bonfire) add a boost.
    const F = w.fire;
    if (F.lit) {
      F.fuel -= dt / ((F.banked ? 9 : 2.5) * 3600);
      if (env.storm > 0.75 || env.rain > 0.6) { F.lit = false; F.fuel = 0; F.banked = false; CW.fx && CW.fx.smoke(F.x, F.y - 3, 3); }
      else if (F.fuel <= 0) { F.lit = false; F.fuel = 0; F.banked = false; }
    }
    let want = F.lit ? (F.banked ? 0.28 : 0.4 + 0.6 * Math.min(1, F.fuel * 2)) : 0;
    if (env.storm > 0.6 || env.rain > 0.4) want = Math.min(want, 0.3);
    want = Math.max(want, F.boost);
    F.level += (want - F.level) * (1 - Math.exp(-dt / 1.5));

    // Left of the fire (the right side is where he builds).
    w.castle.x = w.visHalf >= 86 ? Math.round(w.cx - 78) : null;
    if (env.tide > 0.93 && w.castle.stage > 0) { w.castle.stage = 0; w.persist(); CW.fx && CW.fx.puff(w.castle.x || w.cx, w.wl - 2, [220, 196, 140], 10); }

    w.coconutClock += dt;
    if (w.coconuts < 3 && w.coconutClock > 1200) { w.coconuts++; w.coconutClock = 0; w.persist(); }

    // Junk follows the Recycle Bin.
    const target = env.junkTarget;
    const live = w.junk.filter((j) => !j.burn && j.state !== 'burned');
    if (target > live.length) for (let i = live.length; i < target; i++) addJunk(false);
    else if (target < live.length) for (let i = target; i < live.length; i++) live[i].burn = true;
    for (const j of w.junk) {
      if (j.burn && j.state === 'floating') { j.state = 'burned'; continue; }
      const sx = w.cx + (j.slot * 2 - 1) * w.visHalf * 0.86;
      const bx = Math.abs(sx - w.fire.x) < 6 ? sx + 7 : sx;
      if (j.state === 'beached') { j.x = bx; j.y = w.groundY(bx); }
      else if (j.state === 'floating') {
        j.t += dt / 6;
        const sea = j.side * (w.visHalf + 40);
        const k = Math.min(1, j.t);
        j.x = w.cx + sea + (bx - w.cx - sea) * k;
        j.y = w.wl + 6 * (1 - k) + Math.sin(j.t * 9) * (1 - k);
        if (k >= 1) j.state = 'beached';
      }
    }
    w.junk = w.junk.filter((j) => j.state !== 'burned');
    w.beach = w.beach.filter((b) => (b.t += dt) < (b.life || 600));
  };

  return w;
})();
