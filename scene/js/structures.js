// Things he builds over days (hut, garden, raft, a lookout on the hut roof) and the belongings that show
// his history: fish basket or drying rack, trophies on the palm, tally board, shells, sand doodles.
// Progress is pure logic (projects.js); this file owns work-time, persistence, geometry and drawing.
window.CW = window.CW || {};
CW.structures = (function () {
  const PL = CW.projLogic, g = CW.gfx;
  const q = new URLSearchParams(location.search);
  const S = {
    st: null, preview: false, lastBeat: 0, saveAt: 0, sites: {}, raftLive: null, doorOpen: 0, inside: false,
    basket: [], trophies: [], fishLog: {}, doodles: [], pantry: {}, ate: {}, rainT: 0,
  };
  // Fixed spots, art px from the island centre: they stay put when the island grows or shrinks.
  const OFF = { raft: -97, hut: 46, garden: 90 };
  const C = {
    log: [124, 86, 52], logDk: [88, 58, 34], logHi: [156, 112, 70],
    plank: [170, 124, 76], plankDk: [124, 86, 50],
    thatch: [204, 170, 96], thatchDk: [156, 122, 62], thatchHi: [230, 202, 132],
    wall: [190, 160, 100], wallDk: [150, 120, 70], rope: [208, 176, 116],
    dark: [46, 32, 24], soil: [112, 78, 48], soilDk: [84, 56, 34],
    leaf: [76, 156, 64], leafDk: [46, 110, 46], tomato: [222, 54, 40], corn: [242, 208, 72], pumpkin: [232, 128, 36],
    cloth: [238, 228, 204], clothDk: [202, 190, 162], patch: [196, 140, 96], flag: [204, 42, 40],
    frame: [96, 64, 40], glass: [58, 78, 108], shell: [238, 206, 200], shell2: [246, 236, 222],
    board: [178, 138, 86], mark: [70, 48, 30], nail: [70, 70, 74], doodle: [190, 160, 102],
  };
  const LAMP = [255, 214, 120];

  // A flame's brightness, 0.55-1: a few uneven wobbles, so it never looks like a pulse.
  const flicker = (t, seed) => Math.min(1, 0.78 + 0.1 * Math.sin(t * 7.3 + seed) + 0.07 * Math.sin(t * 12.9 + seed * 2) + 0.05 * Math.sin(t * 23.1 + seed * 3));
  const log = (t) => { if (CW.stats.host) window.chrome.webview.postMessage({ type: 'log', text: t }); };
  const dayKey = () => ((CW.env && CW.env.now) || new Date()).toDateString();
  const validFish = (f) => f && CW.fishLogic.byId[f.id];
  const nowMs = () => ((CW.env && CW.env.now) || new Date()).getTime();
  // A trophy hangs for a day at most: he takes it down at night (if it has hung a few hours), or after 24 hours.
  // Older saves kept them for good; those go.
  const TROPHY_MAX = 24 * 3600e3, TROPHY_NIGHT = 3 * 3600e3;
  const freshTrophy = (f) => validFish(f) && Number.isFinite(f.at) && nowMs() - f.at < TROPHY_MAX;

  // ---- state & persistence ------------------------------------------------------------------
  S.init = function () {
    const sv = CW.world.saved;
    S.st = PL.normalize(sv.proj, dayKey());
    S.st.shells = Math.max(0, +sv.proj?.shells || 0);
    S.basket = Array.isArray(sv.basket) ? sv.basket.filter(validFish).slice(0, 4) : [];
    S.trophies = Array.isArray(sv.trophies) ? sv.trophies.filter(freshTrophy).slice(0, 3) : [];
    S.fishLog = sv.fishLog && typeof sv.fishLog === 'object' ? sv.fishLog : {};
    S.doodles = Array.isArray(sv.doodles) ? sv.doodles.filter((d) => d && Date.now() - d.t < 4 * 3600e3) : [];
    S.pantry = {};
    const K = CW.foodLogic;
    for (const k of K.INGREDIENTS) if (k !== 'fish' && k !== 'coconut') S.pantry[k] = Math.max(0, Math.min(K.MAX, (sv.pantry && +sv.pantry[k]) | 0));
    S.ate = sv.ate && typeof sv.ate === 'object' ? sv.ate : {};
    // Treasures: what washed up and what he keeps. Something he was carrying to the chest goes in it.
    const FL = CW.findLogic;
    S.finds = FL.normalize(sv.finds);
    if (S.finds.held) { FL.add(S.finds, S.finds.held); S.finds.chest = true; S.finds.held = null; }
    // Previews: ?finds=duck.coin:5.bell.map (the chest is there with these in it).
    if (q.has('finds')) {
      S.preview = true;
      S.finds = FL.normalize(null);
      for (const part of q.get('finds').split('.')) { const [k, v] = part.split(':'); if (FL.add(S.finds, k, parseInt(v, 10) || 1)) S.finds.chest = true; }
      if (FL.ITEMS.filter((it) => it.cloth && S.finds.have[it.id]).length >= 2) S.finds.wardrobe = true;
    }
    // Salvage on his pile, and the animals he is making friends with.
    const SL = CW.salvageLogic, PT = CW.petLogic;
    S.salvage = SL.normalize(sv.salvage);
    if (S.salvage.held) { SL.add(S.salvage.have, S.salvage.held); S.salvage.held = null; }
    S.pets = PT.normalize(sv.pets);
    S.shark = CW.sharkLogic ? CW.sharkLogic.normalize(sv.shark) : null;
    // Previews: ?salvage=wood:3,plank:2,barrel,tire,net  ?pets=bird:home,turtle:3,fish:friend
    if (q.has('salvage')) {
      S.preview = true;
      S.salvage = SL.normalize(null);
      for (const part of q.get('salvage').split(',')) { const [k, v] = part.split(':'); SL.add(S.salvage.have, k, parseInt(v, 10) || 1); }
    }
    if (q.has('pets')) {
      S.preview = true;
      S.pets = PT.normalize(null);
      for (const part of q.get('pets').split(',')) {
        const [k, v] = part.split(':');
        if (!PT.KINDS[k]) continue;
        const need = PT.KINDS[k].need;
        S.pets[k].trust = v === 'home' || v === 'friend' ? need : Math.max(0, Math.min(need, parseInt(v, 10) || 0));
        S.pets[k].home = v === 'home';
      }
    }
    if (q.has('proj')) { S.preview = true; applyParam(q.get('proj')); }
    // His logbook (journal.js); day numbers start where his tally board says.
    S.journal = CW.journalLogic.normalize(S.preview ? null : sv.journal, (CW.env && CW.env.now) || new Date(), S.st.marks);
    // At most two pets at once; with more (an older save) the newest moves on, with a line in his logbook.
    for (const k of PT.trim(S.pets)) {
      const name = PT.KINDS[k].pet.charAt(0) + PT.KINDS[k].pet.slice(1).toLowerCase();
      const went = k === 'bird' ? 'flew off over the sea' : 'swam off out to sea';
      CW.journalLogic.add(S.journal, { t: ((CW.env && CW.env.now) || new Date()).getTime(), k: 'pet', x: `${name} ${went}. Found friends of its own, I think. Good luck, ${name}.`, d: { kind: k, ev: 'left' } });
      log('pet moved on: ' + k);
    }
    if (q.has('pantry')) { S.preview = true; for (const part of q.get('pantry').split(',')) { const [k, v] = part.split(':'); if (k in S.pantry) S.pantry[k] = Math.min(K.MAX, parseInt(v, 10) || 0); } }
  };

  // Kitchen: fish come from the basket, coconuts from the palm, the rest from the pantry.
  S.pantryView = () => ({ ...S.pantry, fish: S.basket.length, coconut: CW.world.coconuts });
  S.gather = (item, n) => { if (item in S.pantry) { S.pantry = CW.foodLogic.add(S.pantry, item, n); S.save(); } };
  // Take what a recipe needs (the fish is returned; coconuts come off the palm).
  S.useFor = function (r) {
    let fish = null;
    for (const k in r.needs) {
      if (k === 'fish') fish = S.takeFish();
      else if (k === 'coconut') { CW.world.coconuts = Math.max(0, CW.world.coconuts - r.needs[k]); CW.world.persist(); }
    }
    const rest = {};
    for (const k in r.needs) if (k !== 'fish' && k !== 'coconut') rest[k] = r.needs[k];
    S.pantry = CW.foodLogic.consume({ needs: rest }, S.pantry);
    S.save();
    return fish;
  };
  S.markAte = (id) => { S.ate[id] = CW.env.now.getTime() / 1000; S.save(); };

  // Previews: ?proj=hut:7,garden:5,raft:5,lookout:2,basket:3,shells:5,marks:9,tries:1,trophy:swordfish.moonfish,doodle:SOS.heart
  function applyParam(spec) {
    const s = S.st, F = CW.fishLogic;
    for (const part of spec.split(',')) {
      const [k, v] = part.split(':');
      const n = Math.max(0, parseInt(v, 10) || 0);
      if (k in PL.STAGES) s.st[k] = Math.min(PL.STAGES[k], n);
      else if (k === 'basket') S.basket = Array.from({ length: Math.min(4, n) }, (_, i) => F.roll({ force: ['mackerel', 'bream', 'snapper', 'sardine'][i % 4] }));
      else if (k === 'shells') s.shells = n;
      else if (k === 'marks') s.marks = n;
      else if (k === 'tries') s.raftTries = n;
      else if (k === 'budget') s.budget = Math.min(PL.COST * PL.MAX_OWED, n);
      else if (k === 'trophy') S.trophies = (v || '').split('.').filter((id) => F.byId[id]).slice(0, 3).map((id) => ({ ...F.roll({ force: id }), at: nowMs() }));
      else if (k === 'doodle') S.doodles = (v || '').split('.').map((kind, i) => ({ dx: -48 + i * 26, kind, t: Date.now() }));
    }
    // Which project is under way, given the stages.
    let i = PL.CHAIN.length;
    for (let k = 0; k < PL.CHAIN.length; k++) {
      const p = PL.CHAIN[k];
      if (p === 'raft') { if (s.st.lookout > 0) continue; i = k; break; }
      if (s.st[p] < PL.STAGES[p]) { i = k; break; }
    }
    s.i = i;
  }

  S.save = function () {
    if (S.preview || !S.st) return;
    const sv = CW.world.saved;
    sv.finds = S.finds; sv.salvage = S.salvage; sv.pets = S.pets; sv.shark = S.shark; sv.journal = S.journal;
    sv.proj = S.st; sv.basket = S.basket; sv.trophies = S.trophies; sv.fishLog = S.fishLog; sv.pantry = S.pantry; sv.ate = S.ate;
    sv.doodles = S.doodles.filter((d) => Date.now() - d.t < 4 * 3600e3);
    CW.world.persist();
  };

  // Work time. In the desktop host: one tick per stats heartbeat (every 2 s), which keeps coming while the
  // scene is paused or covered; a gap (PC asleep or off) counts as 10 s at most. Not during his sleep hours.
  S.beat = function () {
    const now = Date.now();
    const gap = S.lastBeat ? Math.min(10000, now - S.lastBeat) : 0;
    S.lastBeat = now;
    if (gap > 0) work(gap / 3600e3, new Date(now));
  };
  // Browser preview: scene time instead (so ?speed=600 builds a hut in minutes).
  S.tick = function (dt) { if (!CW.stats.host && CW.env.now) work(dt / 3600, CW.env.now); };
  function work(h, date) {
    if (!S.st || CW.map.dayPart(date, 0, CW.config, CW.config.dayNight !== false && CW.env ? CW.env.wakeH : null) === 'sleep') return;
    PL.accrue(S.st, h);
    // Every 30 s a full snapshot (also posted to the host's state.json, so a shutdown while covered keeps it).
    if (Date.now() - S.saveAt > 30000) { S.saveAt = Date.now(); if (CW.brain && CW.brain.ready) CW.brain.snapshot(); else S.save(); }
  }

  // Stages owed while nobody watched appear at once (boot, or back after >= 2 min hidden).
  S.applyAway = function () {
    if (!S.st || S.preview) return []; // ?proj=...,budget:n previews want to watch the building
    const built = PL.applyAway(S.st);
    if (built.length) {
      S.save(); log('built while away: ' + built.join(', ') + ' -> ' + JSON.stringify(S.st.st));
      const seen = {};
      for (const p of built) { seen[p] = (seen[p] || 0) + 1; }
      for (const p in seen) for (let i = seen[p] - 1; i >= 0; i--) if (CW.journal) CW.journal.add('build', CW.journalLogic.buildLine(p, S.st.st[p] - i), { proj: p, stage: S.st.st[p] - i, away: true });
    }
    return built;
  };

  // ---- belongings ---------------------------------------------------------------------------
  // Into the treasure chest. Returns {first, count}.
  S.addFind = (id, n) => {
    const r = CW.findLogic.add(S.finds, id, n, dayKey());
    if (r) { S.finds.chest = true; log(`kept ${id} x${n || 1}` + (r.first ? ' (first)' : ' (now ' + r.count + ')')); S.save(); }
    return r;
  };
  // Onto his salvage pile.
  S.addSalvage = (id) => {
    const n = CW.salvageLogic.add(S.salvage.have, id);
    if (n != null) { log(`salvaged ${id} (now ${n})`); if (CW.journal) CW.journal.bump('salvage', id, (k) => CW.journalLogic.salvageLine(id, k)); S.save(); }
    return n;
  };
  // Off the pile: true if he had it. forProject: a building stage, which then needs less work time.
  S.useSalvage = (needs, forProject) => {
    if (typeof needs === 'string') needs = { [needs]: 1 };
    if (!CW.salvageLogic.take(S.salvage.have, needs)) return false;
    if (forProject) { let n = 0; for (const k in needs) n += needs[k]; PL.bonus(S.st, n * CW.salvageLogic.BONUS); }
    S.save();
    return true;
  };
  S.addFish = (f) => { if (S.basket.length < 4) { S.basket.push({ id: f.id, name: f.name, tier: f.tier, len: f.len, kg: f.kg }); S.save(); return true; } return false; };
  S.takeFish = () => { const f = S.basket.shift() || null; S.save(); return f; };
  S.addTrophy = (f) => { if (S.trophies.length < 3) { S.trophies.push({ id: f.id, name: f.name, tier: f.tier, len: f.len, kg: f.kg, at: nowMs() }); S.save(); } };
  S.addDoodle = (dx, kind) => { S.doodles = S.doodles.filter((d) => Math.abs(d.dx - dx) > 14).concat([{ dx, kind, t: Date.now() }]).slice(-4); S.save(); };
  S.storeX = () => (S.st.st.hut >= 5 && !S.sites.hut.flooded ? S.sites.hut.x1 + 14 : basketX());
  function basketX() { const w = CW.world; return Math.round(w.fire.x + (w.cx > w.fire.x ? 10 : -10)); }

  S.site = (p) => S.sites[p === 'lookout' ? 'hut' : p];
  S.hutUsable = () => S.st.st.hut >= 6 && !S.sites.hut.flooded;
  S.lookoutUsable = () => S.st.st.lookout >= 2 && !S.sites.hut.flooded;
  S.raftReady = () => S.st.st.raft >= PL.STAGES.raft && !S.raftLive;
  S.workSpots = function (p) {
    const h = S.sites.hut, gd = S.sites.garden, r = S.sites.raft;
    if (p === 'hut') return [h.x0 - 3, h.x - 9, h.x + 9, h.x1 + 3];
    if (p === 'garden') return [gd.x - 12, gd.x - 4, gd.x + 4];
    if (p === 'raft') return [r.x - 11, r.x + 11, r.x + 4];
    return [h.x1 + 2];
  };
  S.siteTop = function (p) {
    const s = S.site(p);
    if (p === 'hut') return s.ridge;
    if (p === 'lookout') return s.deck - 4;
    return CW.world.groundY(s.x) - 12;
  };
  // Deck height of the raft at x: resting on the highest sand under it, or floating.
  S.raftDeckAt = function (x) {
    const w = CW.world;
    let gr = Infinity;
    for (let xx = x - 9; xx <= x + 9; xx += 3) gr = Math.min(gr, w.groundY(xx));
    return Math.min(gr - 2, Math.round(w.wl) - 3);
  };

  // ---- geometry, every step -----------------------------------------------------------------
  S.update = function (dt) {
    const w = CW.world;
    for (const k in OFF) {
      const x = Math.round(w.cx + OFF[k]);
      const dist = Math.abs(x - w.cx);
      const flooded = dist > w.visHalf - 2;
      S.sites[k] = { x, flooded, sink: flooded ? Math.min(8, 2 + (dist - w.visHalf) * 0.12) : 0 };
    }
    const h = S.sites.hut, c = h.x;
    h.x0 = c - 17; h.x1 = c + 17;
    let gr = Infinity;
    for (let x = h.x0; x <= h.x1; x += 2) gr = Math.min(gr, w.groundY(x));
    h.floor = h.flooded ? Math.round(w.wl - 4 + h.sink) : gr - 3;
    h.eave = h.floor - 22; h.ridge = h.eave - 12; h.deck = h.ridge - 6;
    h.winX = h.x1 - 5; h.winY = h.eave + 7;
    S.doorOpen = Math.max(0, S.doorOpen - dt);
    if (S.trophies.length) {
      const asleep = CW.env && CW.env.dayPart === 'sleep', t = nowMs();
      const keep = S.trophies.filter((f) => { const age = t - f.at; return age < TROPHY_MAX && !(asleep && age > TROPHY_NIGHT); });
      if (keep.length < S.trophies.length) { S.trophies = keep; S.save(); }
    }
    // Rain fills a coconut shell: one portion of fresh water per two minutes of storm or a good shower.
    const env = CW.env;
    if (S.st && (env.storm > 0.4 || env.rain > 0.4) && (S.pantry.water | 0) < CW.foodLogic.MAX) {
      S.rainT += dt;
      if (S.rainT > 120) { S.rainT = 0; S.gather('water', 1); }
    }
  };

  // ---- drawing ------------------------------------------------------------------------------
  function litPal() { const o = {}; for (const k in C) o[k] = g.lit(C[k]); return o; }

  // Water in front of whatever stands in the sea (flooded spots, the raft, a swimmer).
  function waterOver(x0, x1, y1) {
    const sky = CW.sky, w = CW.world;
    if (!sky.seaRow) return;
    const wl = Math.round(w.wl);
    for (let y = wl + 1; y <= y1; y++) {
      const c = sky.seaRow(y);
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) g.blend(x, y, c, 0.72);
    }
    const foam = g.scale([235, 242, 248], Math.max(0.45, CW.env.lightK));
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) if (g.hash(x * 13 + Math.floor(CW.env.t * 3)) < 0.35) g.blend(x, wl + 1, foam, 0.55);
  }
  S.waterOver = waterOver;

  // Driftwood logs, bottom at y.
  function pile(x, y, P, n) {
    const L = [[-7, 6, 0], [-5, 7, -2], [-6, 3, -4]];
    for (let k = 0; k < n; k++) {
      const [a, b, dy] = L[k];
      g.rect(x + a, y + dy - 1, b - a + 1, 1, P.logHi);
      g.rect(x + a, y + dy, b - a + 1, 1, P.log);
      g.px(x + a, y + dy - 1, P.logDk); g.px(x + b, y + dy, P.logDk);
    }
  }

  S.drawBack = function (env) {
    if (!S.st) return;
    const P = litPal();
    drawDoodles(env, P);
    drawRaft(env, P);
    drawHut(env, P);
    drawGarden(env, P);
    drawRack(env, P);
    drawBasket(env, P);
    drawKitchen(env, P);
    drawTally(env, P);
    drawShells(env, P);
    CW.salvage.drawPile(env);
    CW.finds.drawChest(env);
  };

  function drawHut(env, P) {
    const n = S.st.st.hut, h = S.sites.hut;
    if (n <= 0) return;
    const w = CW.world, c = h.x, x0 = h.x0, x1 = h.x1, fl = h.floor, eave = h.eave, ridge = h.ridge;
    const gy = (x) => (h.flooded ? Math.round(w.wl + 6) : w.groundY(x));
    if (n < 5) pile(x1 + 8, gy(x1 + 8) - 1, P, 2); // material for the next stage
    if (n === 1) { pile(c, gy(c) - 1, P, 3); if (h.flooded) waterOver(c - 9, c + 9, Math.round(w.wl) + 8); return; }
    // Stilts and floor.
    for (const sx of [x0 + 1, x0 + 11, x1 - 12, x1 - 2]) g.rect(sx, fl + 2, 2, Math.max(1, gy(sx) - fl - 1), P.logDk);
    g.rect(x0 - 1, fl, x1 - x0 + 3, 1, P.plank);
    g.rect(x0 - 1, fl + 1, x1 - x0 + 3, 1, P.plankDk);
    for (let x = x0 + 2; x < x1; x += 5) g.px(x, fl, P.plankDk);
    // Woven walls with a doorway.
    if (n >= 5) {
      for (let x = x0 + 1; x <= x1 - 1; x++) for (let y = eave + 1; y < fl; y++) {
        const door = x >= c - 4 && x <= c + 3 && y >= fl - 19;
        g.px(x, y, door ? P.dark : y === eave + 5 || y === fl - 6 ? P.rope : x % 3 === 0 ? P.wallDk : P.wall);
      }
    }
    // Frame.
    if (n >= 3) {
      for (const px of [x0, x1 - 1]) g.rect(px, eave, 2, fl - eave, P.log);
      for (const px of [c - 5, c + 4]) g.rect(px, eave + 1, 1, fl - eave - 1, P.logDk);
      g.rect(x0, eave, x1 - x0 + 1, 1, P.logDk);
      if (n === 3) {
        g.line(x0 - 3, eave + 1, c, ridge, P.log); g.line(x1 + 3, eave + 1, c, ridge, P.log);
        g.line(c, ridge, c, eave, P.logDk);
      }
    }
    // Palm-leaf thatch.
    if (n >= 4) {
      const half = x1 - c + 4;
      for (let y = ridge; y <= eave + 1; y++) {
        const hw = Math.round(((y - ridge) / (eave + 1 - ridge)) * half);
        for (let x = c - hw; x <= c + hw; x++) {
          const k = g.hash(x * 7 + y * 131);
          g.px(x, y, (y - ridge) % 3 === 2 && k < 0.7 ? P.thatchDk : k < 0.15 ? P.thatchHi : P.thatch);
        }
      }
      const sway = Math.round(Math.sin(env.t * 3) * env.wind);
      for (let x = c - half; x <= c + half; x++) {
        if (g.hash(x * 3 + 1) < 0.7) g.px(x + sway, eave + 2, P.thatchDk);
        if (g.hash(x * 5 + 2) < 0.3) g.px(x + sway, eave + 3, P.thatchDk);
      }
      g.px(c, ridge - 1, P.thatchDk);
    }
    // Door, window and a step.
    if (n >= 6) {
      if (S.doorOpen > 0) g.rect(c + 2, fl - 19, 2, 19, P.plank);
      else {
        for (let x = c - 4; x <= c + 3; x++) g.rect(x, fl - 19, 1, 19, x % 3 === 0 ? P.plankDk : P.plank);
        g.px(c + 2, fl - 10, P.dark);
      }
      const wx = x1 - 7, wy = eave + 5;
      g.rect(wx - 1, wy - 1, 7, 7, P.frame);
      if (S.inside && env.dark > 0.3) {
        // A candle inside: a dim, living glow, brightest low in the left pane where the flame sits.
        const k = flicker(env.t, 1);
        for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
          const near = 1 - Math.min(1, Math.hypot(x - 1, y - 3.5) / 5);
          g.px(wx + x, wy + y, g.pack(g.mix([34, 24, 18], LAMP, (0.18 + 0.5 * near) * k)));
        }
        g.px(wx + 1, wy + 3, g.pack(g.mix([255, 170, 80], [255, 236, 170], k > 0.85 ? 1 : 0.4)));
      } else g.rect(wx, wy, 5, 5, P.glass);
      g.rect(wx + 2, wy, 1, 5, P.frame); g.rect(wx, wy + 2, 5, 1, P.frame);
      g.rect(c - 5, fl + 2, 10, 1, P.plankDk);
    }
    // A lantern by the door.
    if (n >= 7) {
      g.rect(c - 8, eave + 2, 1, 2, P.dark);
      g.rect(c - 9, eave + 4, 3, 3, P.frame);
      g.px(c - 8, eave + 5, env.dark > 0.2 ? g.pack(g.mix([200, 120, 50], LAMP, flicker(env.t, 7))) : g.lit([200, 170, 110]));
    }
    drawLookout(env, P, gy);
    if (h.flooded) waterOver(x0 - 6, x1 + 10, Math.round(w.wl) + 12);
  }

  function drawLookout(env, P, gy) {
    const L = S.st.st.lookout, h = S.sites.hut;
    if (L <= 0) return;
    const c = h.x, lx = h.x1 + 4, dk = h.deck, a = c - 4, b = h.x1 + 8;
    const top = L >= 2 ? dk : h.eave + 2, bot = gy(lx);
    g.rect(lx, top, 1, bot - top + 1, P.log); g.rect(lx + 3, top, 1, bot - top + 1, P.log);
    for (let y = top + 2; y < bot; y += 3) g.rect(lx, y, 4, 1, P.logDk);
    if (L >= 2) {
      g.rect(c, dk + 2, 1, h.ridge - dk - 2, P.logDk);
      g.rect(a, dk, b - a + 1, 1, P.plank); g.rect(a, dk + 1, b - a + 1, 1, P.plankDk);
    }
    if (L >= 3) {
      for (const px of [a, c + 6, b]) g.rect(px, dk - 4, 1, 4, P.logDk);
      g.rect(a, dk - 4, b - a + 1, 1, P.log);
    }
    if (L >= 4) {
      g.rect(a + 1, dk - 17, 1, 17, P.logDk);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
        const wav = Math.round(Math.sin(env.t * (5 + env.wind * 6) - i * 0.9) * (0.4 + env.wind * 0.6));
        g.px(a + 2 + i, dk - 17 + j + (i > 1 ? wav : 0), j === 1 && i === 2 ? g.lit([250, 250, 240]) : P.flag);
      }
    }
  }

  function drawGarden(env, P) {
    const s = S.sites.garden;
    let n = S.st.st.garden;
    if (n <= 0) return;
    if (PL.done(S.st, 'garden')) n = Math.max(4, n); // harvested: plants without fruit, until it regrows
    const w = CW.world, wl = Math.round(w.wl);
    const gy = (x) => (s.flooded ? wl - 1 + Math.round(s.sink) : w.groundY(x));
    for (let x = s.x - 9; x <= s.x + 9; x++) {
      const y = gy(x);
      g.px(x, y, P.soilDk);
      if ((x - s.x + 9) % 4 < 3) g.px(x, y - 1, P.soil);
    }
    if (n >= 2) for (const fx of [s.x - 11, s.x + 11]) { const y = gy(fx); g.rect(fx, y - 4, 1, 4, P.logDk); }
    [-6, -2, 2, 6].forEach((dx, i) => {
      const x = s.x + dx, y = gy(x) - 2, sw = Math.round(Math.sin(env.t * 2 + i) * env.wind);
      if (n === 2) { g.rect(x, y - 2, 1, 3, P.logDk); g.px(x, y - 3, P.cloth); }
      if (n === 3) { g.px(x, y, P.leaf); g.px(x - 1, y - 1, P.leafDk); g.px(x + 1, y - 1, P.leaf); }
      if (n >= 4) {
        const tall = i === 1 ? 8 : 5;
        g.line(x, y, x + sw, y - tall, P.leafDk);
        g.px(x - 1, y - 2, P.leaf); g.px(x - 2, y - 3, P.leaf); g.px(x + 1, y - 3, P.leaf); g.px(x + 2, y - 4, P.leaf);
        g.px(x + sw - 1, y - tall, P.leaf); g.px(x + sw + 1, y - tall, P.leaf);
        if (n >= 5) {
          if (i === 1) g.rect(x + 1, y - 6, 1, 3, P.corn);
          else if (i === 2) g.disc(x + 2, y + 1, 1, P.pumpkin);
          else if (i === 3) { g.rect(x - 1, y - 2, 2, 3, P.corn); g.px(x, y - 3, P.leafDk); }
          else { g.px(x - 2, y - 2, P.tomato); g.px(x + 2, y - 3, P.tomato); g.px(x + sw, y - tall + 1, P.tomato); }
        }
      }
    });
    if (s.flooded) waterOver(s.x - 12, s.x + 12, wl + 10);
  }

  function drawRaft(env, P) {
    const s = S.sites.raft, live = S.raftLive;
    const n = live ? PL.STAGES.raft : S.st.st.raft;
    if (n <= 0 || (live && live.gone)) return;
    const w = CW.world, wl = Math.round(w.wl);
    const x = Math.round(live ? live.x : s.x);
    let deck = live ? Math.round(live.y) : S.raftDeckAt(x);
    if (!live && s.flooded) deck = wl - 3 + Math.round(Math.sin(env.t * 1.5) * 0.6);
    if (n === 1) pile(x, deck + 1, P, 3);
    else {
      for (let i = -9; i <= 9; i++) {
        const rope = (i + 9) % 5 === 2;
        g.px(x + i, deck, rope ? P.rope : P.logHi);
        g.px(x + i, deck + 1, rope ? P.rope : P.log);
        if (Math.abs(i) < 9) g.px(x + i, deck + 2, P.logDk);
      }
      if (n >= 3) { g.rect(x - 1, deck - 15, 1, 15, P.logDk); g.rect(x - 5, deck - 13, 9, 1, P.log); }
      if (n >= 4) {
        const puff = 1 + env.wind * 2;
        for (let y = deck - 12; y <= deck - 3; y++) {
          const u = (y - (deck - 7.5)) / 4.5;
          const wdt = Math.round(5 + puff * (1 - u * u));
          for (let i = 0; i < wdt; i++) g.px(x + i, y, i === 0 ? P.clothDk : i >= 2 && i <= 3 && y >= deck - 8 && y <= deck - 7 ? P.patch : P.cloth);
        }
      }
      if (n >= 5) {
        g.rect(x - 7, deck - 3, 3, 3, P.log); g.rect(x - 7, deck - 2, 3, 1, P.logDk); // a barrel of supplies
        const flap = Math.floor(env.t * 5) & 1;
        g.px(x, deck - 15, P.flag); g.px(x + 1, deck - 15 + flap, P.flag);
        if (!live) { g.line(x + 10, deck - 7, x + 12, deck + 1, P.log); g.rect(x + 12, deck, 2, 3, P.plank); }
      }
    }
    if (!live && s.flooded) waterOver(x - 10, x + 14, wl + 6);
  }

  // Fish drying on a rack next to the hut (once it has walls), else in a basket by the fire.
  function drawRack(env, P) {
    const h = S.sites.hut;
    if (S.st.st.hut < 5 || h.flooded) return;
    const w = CW.world, a = h.x1 + 10, b = a + 9, ya = w.groundY(a), yb = w.groundY(b);
    const top = Math.min(ya, yb) - 10;
    g.rect(a, top, 1, ya - top + 1, P.log); g.rect(b, top, 1, yb - top + 1, P.log);
    g.rect(a, top, b - a + 1, 1, P.rope);
    S.basket.forEach((f, i) => hangFish(f, a + 2 + i * 2, top + 1));
  }
  function hangFish(f, x, y) {
    const sp = CW.fishLogic.byId[f.id];
    if (!sp || !sp.back) return;
    const len = Math.max(3, Math.min(7, Math.round(f.len * 0.6)));
    const back = g.lit(sp.back), belly = g.lit(sp.belly);
    g.px(x - 1, y, back); g.px(x + 1, y, back); g.px(x, y + 1, back);
    for (let j = 2; j < len + 2; j++) g.px(x, y + j, j < len / 2 + 2 ? back : belly);
    if (f.len >= 8) for (let j = 3; j < len + 1; j++) g.px(x + 1, y + j, belly);
  }

  function drawBasket(env, P) {
    if (S.st.st.hut >= 5 && !S.sites.hut.flooded) return;
    if (!S.basket.length && !Object.keys(S.fishLog).length) return;
    const w = CW.world, x = basketX(), y = w.groundY(x);
    S.basket.forEach((f, i) => {
      const sp = CW.fishLogic.byId[f.id];
      if (!sp || !sp.back) return;
      const c = g.lit(sp.back), tx = x - 2 + i * 1.5;
      g.px(tx - 0.5, y - 4, c); g.px(tx + 0.5, y - 4, c); g.px(tx, y - 3, c);
    });
    g.sprite(['b.b.b.b', 'bBbBbBb', '.bBbBb.'], x - 3, y - 2, { b: P.rope, B: g.lit([164, 128, 80]) });
  }

  // What he has gathered, lined up next to the fire (up to four kinds).
  function drawKitchen(env, P) {
    const w = CW.world, side = w.cx > w.fire.x ? 1 : -1;
    const have = Object.keys(S.pantry).filter((k) => S.pantry[k] > 0).slice(0, 4);
    have.forEach((k, i) => { const x = Math.round(w.fire.x + side * (16 + i * 5)); CW.food.icon(k, x, w.groundY(x) - 1); });
  }

  // Trophies hang head down by the tail from a stick nailed to the trunk, under the leaves (the birdhouse is on
  // the other side, the hammock lower down).
  S.drawPalm = function (env) {
    const isl = CW.island;
    if (!S.st || !isl.trunkAt) return;
    const w = CW.world, n = S.trophies.length;
    if (n) {
      const hgt = 38, tx = Math.round(isl.trunkAt(hgt)) + 1, ty = w.palm.y - hgt;
      const stick = g.lit(C.log), stickDk = g.lit(C.logDk), rope = g.lit(C.rope);
      for (let i = 0; i < 3 + n * 6; i++) { g.px(tx + i, ty, stick); if (i > 0) g.px(tx + i, ty + 1, stickDk); }
      g.px(tx, ty + 1, g.lit(C.nail));
      S.trophies.forEach((f, i) => {
        const hx = tx + 5 + i * 6;
        g.px(hx, ty + 2, rope); g.px(hx, ty + 3, rope);
        CW.fish.draw(f, hx, ty + 6 + Math.floor((f.len || 9) / 2), false, { hang: true });
      });
    }
    CW.pets.drawPalm(env);
  };

  // Days on the island, carved in groups of five.
  function drawTally(env, P) {
    const m = Math.min(20, S.st.marks);
    if (m <= 0) return;
    const w = CW.world, px = w.palm.x - 11, gy = w.groundY(px);
    const rows = Math.ceil(m / 5), bh = rows * 4 + 1, top = gy - 7 - bh;
    g.rect(px, top + bh, 1, gy - top - bh + 1, P.logDk);
    g.rect(px - 6, top, 13, bh, P.board);
    g.rect(px - 6, top + bh - 1, 13, 1, g.lit([140, 104, 62]));
    for (let r = 0; r < rows; r++) {
      const n = Math.min(5, m - r * 5), y = top + 1 + r * 4;
      for (let k = 0; k < Math.min(4, n); k++) g.rect(px - 4 + k * 2, y, 1, 3, P.mark);
      if (n === 5) g.line(px - 5, y + 2, px + 3, y, P.mark);
    }
  }

  function drawShells(env, P) {
    const n = Math.min(8, S.st.shells | 0);
    if (!n) return;
    const w = CW.world;
    const hut = S.st.st.hut >= 2 && !S.sites.hut.flooded;
    const x0 = hut ? S.sites.hut.x + 6 : w.palm.x + 4;
    for (let k = 0; k < n; k++) { const x = x0 + k * 2; g.px(x, w.groundY(x) - 1, k & 1 ? P.shell2 : P.shell); }
  }

  const DOODLE = {
    heart: ['.x.x.', 'xxxxx', '.xxx.', '..x..'],
    sun: ['x.x.x', '.xxx.', 'xxxxx', '.xxx.', 'x.x.x'],
    fish: ['.xxx.x', 'xx.xxx', '.xxx.x'],
    smile: ['x...x', '.....', 'x...x', '.xxx.'],
    boat: ['..x..', '..xx.', '..x..', 'xxxxx', '.xxx.'],
    star: ['..x..', 'xxxxx', '.xxx.', '.x.x.'],
    palm: ['xx.xx', '..x..', '..x..', '.x...'],
  };
  S.DOODLES = ['SOS', 'HI', ...Object.keys(DOODLE)];
  // Doodles are drawn into the slope of the mound that faces you.
  function drawDoodles(env, P) {
    const w = CW.world, now = Date.now();
    for (const d of S.doodles) {
      if (now - d.t > 4 * 3600e3) continue;
      const x = Math.round(w.cx + d.dx), top = w.top(x);
      if (!(top < w.wl - 10)) continue;
      const y = Math.round(top) + 3;
      if (d.kind === 'SOS' || d.kind === 'HI') g.text(d.kind, x - (g.textWidth(d.kind) >> 1), y, P.doodle);
      else if (DOODLE[d.kind]) g.sprite(DOODLE[d.kind], x - (DOODLE[d.kind][0].length >> 1), y, { x: P.doodle });
    }
  }

  // After the guy: lantern and window light, water in front of the raft and of a swimmer.
  S.drawFront = function (env) {
    if (!S.st) return;
    const h = S.sites.hut, n = S.st.st.hut, w = CW.world, guy = CW.guy;
    if (n >= 7 && env.dark > 0.2) { const k = flicker(env.t, 7); g.glow(h.x - 8, h.eave + 5, 9 + 4 * env.dark * k, [255, 190, 90], (0.16 + 0.3 * env.dark) * k); }
    if (S.inside && n >= 6 && env.dark > 0.3) { const k = flicker(env.t, 1); g.glow(h.winX - 1, h.winY + 1, 5 + 2 * k, [255, 180, 90], 0.1 + 0.08 * k); }
    if (S.raftLive && !S.raftLive.gone) waterOver(S.raftLive.x - 11, S.raftLive.x + 13, Math.round(w.wl) + 16);
    if (guy.swim) waterOver(guy.x - 10, guy.x + 10, Math.round(w.wl) + 12);
  };

  return S;
})();
