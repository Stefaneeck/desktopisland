// Things that wash ashore and that he keeps: what can turn up and how rare it is (pure logic in
// CW.findLogic), and the item drifting in, lying on the sand, and his treasure chest (CW.finds).
window.CW = window.CW || {};
CW.findLogic = (function () {
  // w: relative chance per wash-up. stack: he happily keeps many (no "prefer something new" damping).
  // play: what he does with it later (treasure.js); wear: worn on the head.
  const ITEMS = [
    { id: 'seaglass', name: 'SEA GLASS', tier: 'common', w: 22, stack: true, play: 'sun' },
    { id: 'starfish', name: 'STARFISH', tier: 'common', w: 14, stack: true },
    { id: 'conch', name: 'CONCH', tier: 'common', w: 14, play: 'blow' },
    { id: 'float', name: 'GLASS FLOAT', tier: 'common', w: 12 },
    { id: 'coin', name: 'GOLD COIN', tier: 'uncommon', w: 8, stack: true, play: 'flip' },
    { id: 'duck', name: 'RUBBER DUCK', tier: 'uncommon', w: 7, play: 'float' },
    { id: 'compass', name: 'COMPASS', tier: 'uncommon', w: 5, play: 'compass' },
    { id: 'watch', name: 'POCKET WATCH', tier: 'uncommon', w: 5, play: 'watch' },
    { id: 'shipbottle', name: 'SHIP IN A BOTTLE', tier: 'uncommon', w: 4, play: 'admire' },
    { id: 'bell', name: 'SHIPS BELL', tier: 'rare', w: 2.5, play: 'ring' },
    { id: 'map', name: 'TREASURE MAP', tier: 'rare', w: 2.5 },
    { id: 'pearl', name: 'PEARL', tier: 'rare', w: 2, play: 'sun' },
    { id: 'hat', name: 'CAPTAINS HAT', tier: 'rare', w: 1.5, play: 'wear', wear: 'captain' },
    { id: 'crown', name: 'SUNKEN CROWN', tier: 'legendary', w: 0.4, play: 'wear', wear: 'crown' },
    // Oddities: things that fell off a ship somewhere. Each turns up on fewer than 1 day in 100.
    { id: 'brick', name: 'TOY BRICK', tier: 'rare', w: 0.04, odd: true },
    { id: 'flipflop', name: 'FLIP-FLOP', tier: 'rare', w: 0.04, odd: true },
    { id: 'teddy', name: 'TEDDY BEAR', tier: 'rare', w: 0.04, odd: true, play: 'admire' },
    { id: 'dino', name: 'TOY DINOSAUR', tier: 'rare', w: 0.04, odd: true, play: 'admire' },
    { id: 'cassette', name: 'CASSETTE TAPE', tier: 'rare', w: 0.04, odd: true },
    { id: 'snowglobe', name: 'SNOW GLOBE', tier: 'rare', w: 0.04, odd: true, play: 'admire' },
    { id: 'cube', name: 'PUZZLE CUBE', tier: 'rare', w: 0.04, odd: true, play: 'admire' },
    { id: 'mug', name: 'COFFEE MUG', tier: 'rare', w: 0.04, odd: true, play: 'admire' },
    { id: 'radio', name: 'TRANSISTOR RADIO', tier: 'rare', w: 0.04, odd: true },
    // Clothes: he puts them on, and from then on dresses up from what he has (cloth: where it goes).
    { id: 'tshirt', name: 'WHITE T-SHIRT', tier: 'rare', w: 0.04, cloth: 'top' },
    { id: 'hawaii', name: 'HAWAIIAN SHIRT', tier: 'rare', w: 0.04, cloth: 'top' },
    { id: 'stripes', name: 'STRIPED SHIRT', tier: 'rare', w: 0.04, cloth: 'top' },
    { id: 'cap', name: 'BASEBALL CAP', tier: 'rare', w: 0.04, cloth: 'head' },
    { id: 'strawhat', name: 'STRAW HAT', tier: 'rare', w: 0.04, cloth: 'head' },
    { id: 'beanie', name: 'WOOLLY HAT', tier: 'rare', w: 0.04, cloth: 'head' },
    { id: 'heartshades', name: 'HEART SUNGLASSES', tier: 'rare', w: 0.04, cloth: 'face' },
    { id: 'tie', name: 'NECKTIE', tier: 'rare', w: 0.04, cloth: 'neck' },
  ];
  const byId = {};
  for (const it of ITEMS) byId[it.id] = it;
  const SLOTS = ['top', 'head', 'face', 'neck'];
  const RANK = { common: 0, uncommon: 1, rare: 2, legendary: 3 };
  const AGAIN = 0.3; // something he already has turns up this much less often

  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    const have = {}, first = {};
    for (const k in o.have || {}) { const n = Math.floor(+o.have[k]); if (byId[k] && n > 0) have[k] = Math.min(999, n); }
    for (const k in o.first || {}) if (have[k] && typeof o.first[k] === 'string') first[k] = o.first[k];
    const d = o.drift;
    const drift = d && byId[d.id] ? { id: d.id, side: d.side < 0 ? -1 : 1, landed: !!d.landed, dx: Number.isFinite(d.dx) ? d.dx : 0 } : null;
    const outfit = {};
    for (const k of SLOTS) { const id = o.outfit && o.outfit[k]; if (byId[id] && byId[id].cloth === k && have[id]) outfit[k] = id; }
    return {
      v: 1, have, first, chest: !!o.chest, outfit, outfitDay: typeof o.outfitDay === 'string' ? o.outfitDay : '', wardrobe: !!o.wardrobe,
      map: o.map === 'have' || o.map === 'dug' ? o.map : 'none',
      nextAt: Number.isFinite(o.nextAt) ? o.nextAt : 0,
      drift, held: byId[o.held] ? o.held : null, stormy: !!o.stormy,
    };
  }

  const weight = (it, col) => it.w * (col && col.have[it.id] && !it.stack ? AGAIN : 1);

  function roll(o) {
    const rnd = o.rnd || Math.random;
    let it = o.force && byId[o.force];
    if (!it) {
      const sum = ITEMS.reduce((a, x) => a + weight(x, o.col), 0);
      let r = rnd() * sum;
      it = ITEMS[ITEMS.length - 1];
      for (const x of ITEMS) if ((r -= weight(x, o.col)) <= 0) { it = x; break; }
    }
    return { id: it.id, name: it.name, tier: it.tier };
  }

  // Into the collection: {first, count}, or null for something unknown.
  function add(col, id, n, day) {
    if (!byId[id]) return null;
    const first = !col.have[id];
    col.have[id] = Math.min(999, (col.have[id] || 0) + Math.max(1, n | 0 || 1));
    if (first) col.first[id] = day || new Date().toDateString();
    if (id === 'map' && col.map !== 'have') col.map = 'have';
    return { first, count: col.have[id] };
  }

  const total = (col) => Object.values(col.have).reduce((a, b) => a + b, 0);

  // The n finest things he owns, rarest first.
  function best(col, n) {
    return ITEMS.filter((it) => col.have[it.id]).sort((a, b) => RANK[b.tier] - RANK[a.tier] || a.w - b.w).slice(0, n).map((it) => it.id);
  }

  // Minutes until the next thing washes up.
  // Today's clothes: for every slot he has something for, usually one of those (sometimes nothing).
  function dress(c, rnd) {
    rnd = rnd || Math.random;
    const out = {};
    for (const k of SLOTS) {
      const own = ITEMS.filter((it) => it.cloth === k && c.have[it.id]);
      if (own.length && rnd() < 0.7) out[k] = own[Math.floor(rnd() * own.length)].id;
    }
    return out;
  }
  // What the weather asks for. wx: {dark 0..1, rain 0..1, sun (bright midday)}. Returns why his outfit
  // no longer fits ('shades', 'hot', 'rain', 'sun', 'cosy') or null.
  function misfit(o, have, wx) {
    o = o || {};
    const sunHat = !!(have.cap || have.strawhat);
    if (o.face === 'heartshades' && (wx.dark > 0.4 || wx.rain > 0.2)) return 'shades';
    if (o.head === 'beanie' && wx.sun) return 'hot';
    if (wx.rain > 0.3 && sunHat && o.head !== 'cap' && o.head !== 'strawhat') return 'rain';
    if (wx.sun && sunHat && !o.head) return 'sun';
    if (wx.dark > 0.6 && wx.rain <= 0.3 && have.beanie && o.head !== 'beanie') return 'cosy';
    return null;
  }
  // An outfit for this weather from what he has (a bit random, but never one misfit() objects to).
  function suit(c, wx, rnd) {
    rnd = rnd || Math.random;
    const out = dress(c, rnd), own = (k) => ITEMS.filter((it) => it.cloth === k && c.have[it.id]).map((it) => it.id);
    const sunHats = own('head').filter((id) => id !== 'beanie');
    if (wx.rain > 0.3 || wx.sun) { if (sunHats.length) out.head = sunHats[Math.floor(rnd() * sunHats.length)]; else if (out.head === 'beanie' && wx.sun) delete out.head; }
    else if (wx.dark > 0.6 && c.have.beanie) out.head = 'beanie';
    if (wx.dark > 0.4 || wx.rain > 0.2) delete out.face;
    else if (wx.sun && own('face').length && rnd() < 0.8) out.face = own('face')[0];
    return out;
  }
  const gapMin = (o) => { const r = (o.rnd || Math.random)(); return o.afterStorm ? 3 + r * 7 : 40 + r * 80; };

  return { ITEMS, byId, RANK, SLOTS, normalize, roll, add, total, best, gapMin, dress, misfit, suit };
})();

CW.finds = (function () {
  const F = {};
  const L = CW.findLogic;
  const S = () => CW.structures, W = () => CW.world;
  const log = (t) => { if (CW.stats && CW.stats.host) window.chrome.webview.postMessage({ type: 'log', text: t }); };

  // ---- sprites (anchored bottom-centre) ---------------------------------------------------------
  const SPR = {
    seaglass: { rows: ['.g.', 'gGg'], pal: { g: [80, 186, 150], G: [176, 244, 214] } },
    starfish: { rows: ['..o..', 'ooooo', '.ooo.', 'o...o'], pal: { o: [236, 120, 70] } },
    conch: { rows: ['..pp', '.ppP', 'pppP', 'ppp.'], pal: { p: [232, 184, 160], P: [252, 228, 214] } },
    float: { rows: ['.nb.', 'bBBb', 'nBBn', '.bn.'], pal: { b: [70, 150, 190], B: [156, 214, 236], n: [126, 98, 60] } },
    coin: { rows: ['.cc.', 'cCCc', '.cc.'], pal: { c: [206, 156, 34], C: [255, 226, 110] } },
    duck: { rows: ['..yy.', '..yko', 'yyyy.', '.yyy.'], pal: { y: [250, 214, 40], k: [30, 30, 30], o: [240, 128, 40] } },
    compass: { rows: ['.bb.', 'bwrb', 'bwwb', '.bb.'], pal: { b: [190, 150, 70], w: [240, 236, 220], r: [210, 50, 40] } },
    watch: { rows: ['.b.', 'bbb', 'bwb', 'bkb', '.b.'], pal: { b: [222, 180, 70], w: [244, 240, 226], k: [40, 40, 40] } },
    shipbottle: { rows: ['gggggk', 'g.w.g.', 'gbbbg.', 'ggggg.'], pal: { g: [150, 210, 190], w: [244, 244, 240], b: [128, 86, 50], k: [150, 110, 64] } },
    bell: { rows: ['.b.', 'bbb', 'bbb', 'bBb'], pal: { b: [214, 170, 60], B: [120, 88, 30] } },
    map: { rows: ['pppp', 'prpp', 'pppr'], pal: { p: [228, 206, 150], r: [200, 40, 40] } },
    pearl: { rows: ['.w.', 'sws', 'sss'], pal: { s: [150, 150, 164], w: [252, 252, 248] } },
    hat: { rows: ['.wwww.', '.nnyn.', 'nnnnnn'], pal: { n: [28, 36, 70], w: [236, 236, 232], y: [236, 196, 70] } },
    brick: { rows: ['.r.r.', 'rrrrr', 'rRRRr'], pal: { r: [214, 44, 40], R: [160, 26, 24] } },
    flipflop: { rows: ['.pp.', 'pwwp', 'pppp', '.pp.'], pal: { p: [236, 96, 146], w: [246, 246, 240] } },
    teddy: { rows: ['bb.bb', 'bbbbb', '.bkb.', 'bbbbb', '.bbb.', '.b.b.'], pal: { b: [164, 114, 64], k: [40, 30, 20] } },
    dino: { rows: ['..gg', '..gk', 'ggg.', '.g.g'], pal: { g: [84, 172, 84], k: [20, 24, 20] } },
    cassette: { rows: ['kkkkk', 'kwkwk', 'kkkkk'], pal: { k: [42, 42, 48], w: [220, 220, 220] } },
    snowglobe: { rows: ['.ccc.', 'cwgwc', '.ccc.', 'bbbbb'], pal: { c: [182, 222, 242], w: [252, 252, 252], g: [60, 142, 72], b: [122, 82, 42] } },
    cube: { rows: ['rgb', 'ywr', 'bgy'], pal: { r: [210, 50, 40], g: [60, 170, 70], b: [50, 90, 210], y: [240, 210, 40], w: [244, 244, 244] } },
    mug: { rows: ['www.', 'wrwh', 'wwwh', 'www.'], pal: { w: [238, 238, 232], r: [204, 52, 52], h: [204, 204, 198] } },
    radio: { rows: ['.....a', '....a.', 'bbbbbb', 'bgbwkb', 'bgbkwb', 'bbbbbb'], pal: { a: [200, 200, 206], b: [184, 62, 50], g: [64, 44, 40], w: [240, 230, 200], k: [40, 34, 30] } },
    tshirt: { rows: ['ww.ww', 'wwwww', '.www.', '.www.'], pal: { w: [236, 236, 230] } },
    hawaii: { rows: ['rr.rr', 'ryrrr', '.rry.', '.yrr.'], pal: { r: [214, 60, 50], y: [250, 214, 60] } },
    stripes: { rows: ['ww.ww', 'nnnnn', '.www.', '.nnn.'], pal: { w: [236, 236, 230], n: [40, 50, 110] } },
    cap: { rows: ['.bbb..', 'bbbbBB'], pal: { b: [40, 110, 200], B: [28, 74, 140] } },
    strawhat: { rows: ['..ss..', '.srrs.', 'ssssss'], pal: { s: [226, 196, 120], r: [180, 50, 40] } },
    beanie: { rows: ['..w..', '.rrr.', 'rrrrr', 'wwwww'], pal: { r: [200, 50, 60], w: [240, 240, 236] } },
    heartshades: { rows: ['p.pp.p', 'pppppp', '.p..p.'], pal: { p: [240, 80, 140] } },
    tie: { rows: ['rRr', '.r.', '.r.', 'rrr', '.r.'], pal: { r: [190, 30, 40], R: [140, 20, 30] } },
    crown: { rows: ['y.y.y', 'yryby', 'yyyyy'], pal: { y: [246, 204, 60], r: [214, 40, 60], b: [60, 120, 220] } },
    box: { rows: ['.ddd.', 'dyyyd', 'ddddd'], pal: { d: [110, 74, 40], y: [236, 196, 70] } },
  };
  F.SPR = SPR;
  F.size = (id) => (SPR[id] ? [SPR[id].rows[0].length, SPR[id].rows.length] : [0, 0]);

  F.drawItem = function (id, x, y, flip) {
    const s = SPR[id], g = CW.gfx;
    if (!s) return;
    const pal = {};
    for (const k in s.pal) pal[k] = g.lit(s.pal[k]);
    g.sprite(s.rows, Math.round(x - s.rows[0].length / 2), Math.round(y - s.rows.length + 1), pal, flip);
  };

  // ---- where the chest stands: open sand between the fire and the tally board ---------------------
  F.chestX = function () {
    const w = W(), a = w.fire.x, b = w.palm.x - 17;
    const x = a < b - 12 ? Math.round((a + b) / 2) : Math.round(w.palm.x - 26);
    return Math.max(Math.round(w.shoreL) + 5, Math.min(Math.round(w.shoreR) - 5, x));
  };

  // ---- something drifting in (also used for salvage: salvage.js) -----------------------------------
  // {id, side, landed, dx}: floats in from out at sea on one side, then lies on the sand at dx from the centre.
  F.newDrift = function (id, landed) {
    const w = W(), side = Math.random() < 0.5 ? -1 : 1;
    return { id, side, landed: !!landed, dx: Math.round((side > 0 ? w.shoreR - 2 : w.shoreL + 2) - w.cx) };
  };
  F.driftX = (d) => (d && d.landed ? W().clampX(W().cx + d.dx) : null);
  // One step of floating in; true on the step it lands.
  F.driftStep = function (d, dt) {
    const w = W();
    if (!d || d.landed) return false;
    if (d.x == null) d.x = d.side > 0 ? w.shoreR + 70 : w.shoreL - 70;
    d.x -= d.side * 3.5 * dt;
    if (d.side > 0 ? d.x > w.shoreR + 1 : d.x < w.shoreL - 1) return false;
    d.landed = true;
    d.dx = Math.round((d.side > 0 ? w.shoreR - 2 : w.shoreL + 2) - w.cx);
    CW.fx.splash(w.cx + d.dx, Math.round(w.wl), 3);
    return true;
  };
  // Half under water on its way in; on the sand, with a glint now and then so you can spot it.
  F.drawDrift = function (d, env, draw, size) {
    const w = W(), g = CW.gfx;
    if (!d.landed) {
      if (d.x == null) return;
      const wl = Math.round(w.wl), bob = Math.sin(env.t * 2.4 + d.x * 0.3) > 0.2 ? 0 : 1;
      draw(d.id, d.x, wl + 1 + bob, d.side > 0);
      const [sw] = size(d.id);
      if (CW.sky.seaRow) for (let y = wl + 1; y <= wl + 2 + bob; y++) for (let x = Math.round(d.x - sw / 2) - 1; x <= Math.round(d.x + sw / 2); x++) g.blend(x, y, CW.sky.seaRow(y), 0.6);
      if (Math.sin(env.t * 2.4 + d.x * 0.3) > 0.9) g.blend(Math.round(d.x) + 2, wl, [230, 240, 250], 0.6);
      return;
    }
    const x = F.driftX(d), y = w.groundY(x);
    draw(d.id, x, y, d.side > 0);
    const [, sh] = size(d.id);
    const ph = (env.t + d.dx * 0.13) % 2.8;
    if (ph < 0.22) g.px(Math.round(x) + 1, y - sh, g.pack([255, 255, 240]));
    else if (ph < 0.32) { g.px(Math.round(x), y - sh - 1, g.pack([255, 250, 220])); g.px(Math.round(x) + 2, y - sh + 1, g.pack([255, 250, 220])); }
  };

  // ---- treasures washing up -----------------------------------------------------------------------
  let forced = null, forcedDone = false;
  F.spawn = function (id, landed) {
    const st = S(), c = st.finds;
    if (!c) return null;
    c.drift = F.newDrift(L.roll({ rnd: Math.random, col: c, force: id }).id, landed);
    if (landed) st.save();
    return c.drift;
  };
  F.landedX = () => { const c = S().finds; return c ? F.driftX(c.drift) : null; };

  F.update = function (dt, env) {
    const st = S(), c = st.finds, w = W();
    if (!c || !env.now) return;
    const now = env.now.getTime();
    // Preview: ?find=<id> washes that up a few seconds in.
    if (!forcedDone && CW.stats && CW.stats.q && CW.stats.q.get('find')) { forced = CW.stats.q.get('find'); forcedDone = true; c.nextAt = now + 4000; c.drift = null; }
    // After a storm the beach is full of surprises.
    if (env.storm > 0.5) c.stormy = true;
    else if (c.stormy && env.storm < 0.3) { c.stormy = false; c.nextAt = Math.min(c.nextAt || Infinity, now + L.gapMin({ afterStorm: true }) * 60e3); }
    if (!c.nextAt) c.nextAt = now + L.gapMin({}) * 60e3;
    // A new day, a new outfit from what he has (preview: ?wear=hawaii.cap.tie).
    const day = env.now.toDateString();
    if (c.outfitDay !== day) { c.outfitDay = day; c.outfit = L.suit(c, F.wx(env)); st.save(); }
    const pw = CW.stats && CW.stats.q && CW.stats.q.get('wear');
    if (pw != null) { if (!F.wearPreview) { F.wearPreview = {}; for (const id of pw.split('.')) if (L.byId[id] && L.byId[id].cloth) F.wearPreview[L.byId[id].cloth] = id; } CW.guy.wear = F.wearPreview; }
    else CW.guy.wear = c.outfit || {};
    if (!c.drift && !c.held && now >= c.nextAt && env.storm < 0.45 && w.visHalf > 16) {
      F.spawn(forced);
      forced = null;
      c.nextAt = now + L.gapMin({}) * 60e3;
    }
    if (F.driftStep(c.drift, dt)) { st.save(); log('washed ashore: ' + c.drift.id); }
    if (c.lidT > 0) c.lidT -= dt;
    if (c.bellT > 0) c.bellT -= dt;
  };

  // ---- drawing ------------------------------------------------------------------------------------
  // The weather as far as his clothes care.
  F.wx = (e) => {
    const h = e.now ? e.now.getHours() : 12;
    return { dark: e.dark || 0, rain: e.rain || 0, sun: (e.dark || 0) < 0.2 && (e.overcast || 0) < 0.35 && h >= 10 && h < 16 };
  };
  // The wardrobe: a peg rail on the hut's front wall, left of the door, with what he is not wearing on it.
  F.wardrobeX = () => { const h = S().sites.hut; return h ? h.x - 13 : null; };
  F.hasWardrobe = () => { const st = S(), c = st.finds; return !!(c && c.wardrobe && st.st && st.st.st.hut >= 6 && !st.sites.hut.flooded); };
  function drawWardrobe() {
    if (!F.hasWardrobe()) return;
    const h = S().sites.hut, c = S().finds, y = h.eave + 9, x0 = h.x - 16, g = CW.gfx;
    g.rect(x0, y, 8, 1, g.lit([110, 76, 44]));
    const worn = Object.values(CW.guy.wear || {});
    const spare = L.ITEMS.filter((it) => it.cloth && c.have[it.id] && !worn.includes(it.id)).slice(0, 3);
    spare.forEach((it, i) => {
      const px = x0 + 1 + i * 3, sh = SPR[it.id].rows.length;
      g.px(px + 1, y - 1, g.lit([70, 50, 30]));
      F.drawItem(it.id, px + 1, y + sh, false);
    });
  }

  F.draw = function (env) {
    const c = S().finds;
    drawWardrobe();
    if (c && c.drift) F.drawDrift(c.drift, env, F.drawItem, F.size);
    if (CW.salvage) CW.salvage.draw(env);
  };

  // The chest with his best finds on and beside it, and the ship's bell under the hut's eave.
  F.drawChest = function (env) {
    const st = S(), c = st.finds, w = W(), g = CW.gfx;
    if (!c) return;
    const bellHangs = c.have.bell && st.st && st.st.st.hut >= 4 && !st.sites.hut.flooded;
    if (bellHangs) {
      const h = st.sites.hut, bx = h.x0 - 1, by = h.eave + 1;
      const sw = c.bellT > 0 ? (Math.floor(env.t * 8) % 2 ? 1 : -1) : 0;
      g.px(bx, by, g.lit([150, 110, 70])); g.px(bx, by + 1, g.lit([150, 110, 70]));
      F.drawItem('bell', bx + sw, by + 5, false);
    }
    if (!c.chest) return;
    const x = F.chestX(), y = w.groundY(x), x0 = x - 3;
    const wood = g.lit([150, 100, 56]), lid = g.lit([178, 126, 72]), band = g.lit([96, 64, 36]), lock = g.lit([236, 196, 70]), dark = g.lit([46, 30, 18]);
    g.rect(x0, y - 2, 7, 3, wood);
    g.rect(x0, y - 2, 1, 3, band); g.rect(x0 + 6, y - 2, 1, 3, band);
    if (c.lidT > 0) {
      // Open: the lid stands up behind, gold glints inside.
      g.rect(x0, y - 3, 7, 1, dark);
      g.rect(x0, y - 7, 7, 3, lid); g.rect(x0, y - 4, 7, 1, band);
      if (c.have.coin) { g.px(x0 + 2, y - 3, lock); g.px(x0 + 4, y - 3, g.lit([255, 226, 110])); }
    } else {
      g.rect(x0, y - 4, 7, 2, lid); g.rect(x0, y - 3, 7, 1, band);
      g.px(x, y - 3, lock);
      // (not what he has in his hands or on his head right now)
      const guy = CW.guy, worn = Object.values(guy.wear || {});
      const inUse = (id) => guy.findId === id || (guy.hat && L.byId[id].wear === guy.hat) || worn.includes(id) || (id === 'bell' && bellHangs);
      const top = L.best(c, 4).filter((id) => !inUse(id)).slice(0, 3);
      if (top[0]) F.drawItem(top[0], x, y - 5, false);
      if (top[1]) F.drawItem(top[1], x + 7, y, false);
      if (top[2]) F.drawItem(top[2], x - 7, y, true);
    }
  };

  return F;
})();
