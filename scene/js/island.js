// The island: sand, palm, hammock, campfire, sandcastle, junk from the Recycle Bin, crab and gull.
window.CW = window.CW || {};
CW.island = (function () {
  const g = CW.gfx;
  const isl = { crab: null, crabTimer: 50, gull: null, gullTimer: 25 };

  const C = {
    sand: [228, 202, 142], sandHi: [244, 224, 170], sandDk: [206, 178, 120], wet: [176, 148, 102],
    grass: [92, 150, 60], grassDk: [60, 112, 44], rock: [128, 124, 118], rockDk: [92, 88, 84],
    bark: [122, 86, 52], barkDk: [92, 62, 38], barkHi: [152, 110, 68],
    leaf: [62, 146, 64], leafDk: [36, 100, 46], leafHi: [110, 186, 80], nut: [104, 70, 40],
    rope: [208, 176, 116], ropeDk: [164, 128, 80], post: [110, 78, 48],
    stone: [120, 116, 112], log: [96, 62, 36],
    castle: [214, 186, 128], castleDk: [186, 156, 104], flag: [210, 50, 40],
  };
  const JUNK = {
    bottle: { rows: ['kggg.', '.ggd.'], pal: { k: [150, 110, 60], g: [70, 160, 100], d: [40, 100, 60] } },
    can: { rows: ['rrr', 'sss', 'rrr'], pal: { r: [200, 52, 42], s: [190, 190, 196] } },
    paper: { rows: ['pp.', 'ppp'], pal: { p: [236, 236, 226] } },
    boot: { rows: ['bb..', 'bb..', 'bbbb', 'dddd'], pal: { b: [112, 72, 40], d: [60, 40, 26] } },
    crate: { rows: ['wwwwww', 'wdwwdw', 'wwwwww', 'wdwwdw', 'wwwwww'], pal: { w: [172, 122, 70], d: [122, 82, 46] } },
    fishbone: { rows: ['w.w.w', 'wwwww', 'w.w.w'], pal: { w: [232, 232, 222] } },
    tire: { rows: ['.kkkk.', 'kk..kk', '.kkkk.'], pal: { k: [38, 38, 44] } },
    barrel: { rows: ['bbbb', 'rrrr', 'bbbb', 'rrrr', 'bbbb'], pal: { b: [62, 92, 160], r: [140, 82, 50] } },
    fish: { rows: ['.sss.s', 'ssssss', '.sss.s'], pal: { s: [176, 190, 204] } },
    shell: { rows: ['.p.', 'ppp'], pal: { p: [236, 200, 196] } },
    husk: { rows: ['.nn.', 'nnnn', '.nn.'], pal: { n: [104, 70, 40] } },
    scroll: { rows: ['ppp', 'ppp'], pal: { p: [236, 226, 196] } },
    leaf: { rows: ['..gggg..', '.gggggg.', 'gg.gg.gg'], pal: { g: [62, 146, 64] } },
    log: { rows: ['.llllllll.', 'dLLLLLLLLd', '.llllllll.'], pal: { l: [124, 86, 52], L: [156, 112, 70], d: [88, 58, 34] } },
    cloth: { rows: ['wwwwww', 'wwppww', 'wwwwww'], pal: { w: [238, 228, 204], p: [196, 140, 96] } },
    seaweed: { rows: ['g.g.g', '.ggg.', 'gg.gg'], pal: { g: [52, 120, 70] } },
    crabheld: { rows: ['r...r', '.rrr.', 'r.r.r'], pal: { r: [212, 72, 50] } },
  };
  isl.JUNK = JUNK;

  function litPal(p) { const o = {}; for (const k in p) o[k] = g.lit(p[k]); return o; }
  isl.drawThing = function (kind, x, y, flip) {
    const s = JUNK[kind];
    if (!s) return;
    g.sprite(s.rows, Math.round(x - s.rows[0].length / 2), Math.round(y - s.rows.length + 1), litPal(s.pal), flip);
  };

  isl.update = function (dt, env) {
    const w = CW.world;
    isl.crabTimer -= dt;
    if (!isl.crab && isl.crabTimer <= 0 && w.visHalf > 40 && env.storm < 0.3) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      isl.crab = { x: dir > 0 ? w.shoreL - 2 : w.shoreR + 2, dir, t: 0, stop: 2 + Math.random() * 3 };
    }
    if (isl.crab) {
      const c = isl.crab;
      c.t += dt;
      if (c.t > c.stop && c.t < c.stop + 2) { /* pause, look around */ } else c.x += c.dir * 8 * dt;
      if (c.x < w.shoreL - 6 || c.x > w.shoreR + 6) { isl.crab = null; isl.crabTimer = 120 + Math.random() * 240; }
    }
    isl.gullTimer -= dt;
    if (!isl.gull && isl.gullTimer <= 0 && env.storm < 0.4 && env.dark < 0.6) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      isl.gull = { x: dir > 0 ? -10 : g.W + 10, y: 30 + Math.random() * 40, dir, t: 0, perch: Math.random() < 0.5 ? 0 : -1 };
    }
    if (isl.gull) {
      const b = isl.gull;
      b.t += dt;
      const crown = isl.crown;
      // Called down to be fed: fly to the spot, land, eat, leave.
      if (b.target != null && b.perch !== 3 && b.perch !== -1) {
        const gy = w.groundY(b.target) - 1;
        b.dir = b.target > b.x ? 1 : -1;
        b.x += b.dir * Math.min(Math.abs(b.target - b.x), 26 * dt);
        b.y += (Math.abs(b.target - b.x) < 30 ? gy - b.y : (gy - 40) - b.y) * Math.min(1, dt * 1.6);
        if (Math.abs(b.target - b.x) < 1 && Math.abs(gy - b.y) < 1.5) { b.perch = 3; b.y = gy; b.landT = 0; }
        return;
      }
      if (b.perch === 3) {
        b.landT += dt;
        b.y = w.groundY(b.x) - 1;
        b.eat = Math.max(0, (b.eat || 0) - dt);
        if (b.leave || b.landT > 45 || env.storm > 0.3) { b.perch = -1; b.target = null; b.y -= 3; b.dir = Math.random() < 0.5 ? 1 : -1; }
        return;
      }
      if (b.perch === 0 && crown && Math.abs(b.x - crown.x) < 3 && b.t > 3) { b.perch = 1; b.perchT = 0; }
      if (b.perch === 1) {
        b.perchT += dt;
        b.x = crown.x + 1; b.y = crown.y - 3;
        if (b.perchT > 25 || env.storm > 0.3 || w.palm.shake > 0.3) { b.perch = -1; b.y -= 2; }
      } else {
        const ty = b.perch === 0 && crown ? crown.y - 3 : 25 + Math.sin(b.t * 0.7) * 8;
        b.x += b.dir * 22 * dt;
        b.y += (ty - b.y) * Math.min(1, dt * (b.perch === 0 && crown && Math.abs(b.x - crown.x) < 40 ? 1.5 : 0.3));
        if (b.x < -20 || b.x > g.W + 20) { isl.gull = null; isl.gullTimer = 150 + Math.random() * 300; }
      }
    }
  };

  // A gull, please: comes down next to x (used when he feeds it).
  isl.callGull = function (x) {
    const b = isl.gull;
    if (b && b.perch !== -1) { b.target = x; b.perch = 2; b.leave = false; return; }
    const dir = x < CW.world.cx ? 1 : -1;
    isl.gull = { x: dir > 0 ? -10 : g.W + 10, y: 30 + Math.random() * 20, dir, t: 0, perch: 2, target: x };
  };

  isl.drawBack = function (env) {
    const w = CW.world, P = litPal(C), t = env.t;
    const wlY = Math.round(w.wl);
    // Sand mound, column by column.
    for (let x = Math.floor(w.cx - w.R); x <= Math.ceil(w.cx + w.R); x++) {
      const top = w.top(x);
      if (!(top < wlY)) continue;
      const y0 = Math.round(top);
      for (let y = y0; y < wlY; y++) {
        let c = P.sand;
        if (y === y0) c = P.sandHi;
        else if (y >= wlY - 2) c = P.wet;
        else if (g.hash(x * 7919 + y * 104729) < 0.08) c = P.sandDk;
        else if (g.bayer(x, y) < Math.max(0, Math.min(0.6, (w.cx - w.R * 0.1 - x) / (w.R * 1.4)))) c = P.sandDk;
        g.px(x, y, c);
      }
    }
    // Rocks and grass.
    const rocks = [[0.96, 3]];
    for (const [f, s] of rocks) {
      const x = Math.round(w.cx + f * w.visHalf), y = w.groundY(x);
      if (Math.abs(f) * w.visHalf < 10) continue;
      g.rect(x - s, y - s + 1, s * 2, s, P.rock);
      g.rect(x - s + 1, y - s, s * 2 - 2, 1, P.rock);
      g.rect(x - s, y, s * 2, 1, P.rockDk);
    }
    const tufts = [-0.32, -0.18, 0.12, 0.42, 0.55];
    for (let i = 0; i < tufts.length; i++) {
      const x = Math.round(w.cx + tufts[i] * w.visHalf), y = w.groundY(x);
      const sway = Math.round(Math.sin(t * 2 + i) * env.wind * 1.5 + env.wind);
      g.line(x, y, x - 1 + sway, y - 3, P.grassDk);
      g.line(x + 1, y, x + 1 + sway, y - 4, P.grass);
      g.line(x + 2, y, x + 3 + sway, y - 2, P.grassDk);
    }
    // A few low patches of sparse grass on the upper sand.
    const patches = [[-0.52, 5], [-0.06, 4], [0.27, 6], [0.68, 4]];
    patches.forEach(([f, n], pi) => {
      const x0 = Math.round(w.cx + f * w.visHalf);
      for (let k = 0; k < n; k++) {
        const x = x0 + Math.round((g.hash(pi * 31 + k) - 0.5) * 12), y = w.groundY(x);
        const h = 1 + Math.floor(g.hash(pi * 17 + k * 5 + 3) * 3), lean = Math.round(Math.sin(t * 2.2 + x * 0.7) * env.wind * 1.2 + env.wind * 0.8);
        g.line(x, y, x + (h > 1 ? lean : 0), y - h, (k + pi) % 2 ? P.grass : P.grassDk);
      }
    });
    // Shells.
    for (let i = 0; i < 4; i++) {
      const x = Math.round(w.cx + (g.hash(i + 99) * 1.6 - 0.8) * w.visHalf);
      g.px(x, w.groundY(x) + 1, g.lit([236, 204, 200]));
    }
    drawTrees(env, P);
    CW.structures.drawBack(env);
    drawPalm(env, P);
    CW.structures.drawPalm(env);
    if (w.hammock) drawHammock(env, P, false);
    drawFirePit(env, P);
    drawCastle(env, P);
    for (const j of w.junk) {
      if (j.state === 'beached' || j.state === 'floating') isl.drawThing(j.kind, j.x, j.y, j.slot > 0.5);
    }
    for (const b of w.beach) isl.drawThing(b.kind, b.x, w.groundY(b.x), b.flip);
    for (const f of w.falling) isl.drawThing(f.kind, f.x, f.y, false);
    if (CW.sea.bottle && CW.sea.bottle.landed && !CW.sea.bottle.taken) CW.sea.drawBottle(CW.sea.bottle.x, w.groundY(CW.sea.bottle.x) , CW.sea.bottle.side < 0);
    if (isl.crab) {
      const c = isl.crab, x = Math.round(c.x), y = w.groundY(c.x);
      const leg = Math.floor(env.t * 8) & 1;
      g.sprite(leg ? ['r...r', '.rrr.', 'r.r.r'] : ['r...r', '.rrr.', '.r.r.'], x - 2, y - 2, { r: g.lit([212, 72, 50]) });
      g.px(x - 1, y - 3, g.lit([30, 20, 20])); g.px(x + 1, y - 3, g.lit([30, 20, 20]));
    }
  };

  // Drawn after the guy: front strands of the hammock, foam, gull, fire glow.
  isl.drawFront = function (env) {
    const w = CW.world, P = litPal(C), t = env.t;
    if (w.hammock) drawHammock(env, P, true);
    drawFlames(env);
    // Foam where the sea meets the sand.
    const wlY = Math.round(w.wl);
    const foam = g.scale([235, 242, 248], Math.max(0.45, env.lightK));
    const x0 = Math.floor(w.cx - w.visHalf) - 3, x1 = Math.ceil(w.cx + w.visHalf) + 3;
    for (let x = x0; x <= x1; x++) {
      const s = Math.sin(x * 0.55 + t * (1.6 + env.wind * 2)) + Math.sin(x * 0.23 - t * 1.1);
      if (s > 0.4 - env.wind) g.blend(x, wlY, foam, 0.85);
      if (s > 1.1 - env.wind) g.blend(x, wlY + 1, foam, 0.5);
    }
    for (const side of [-1, 1]) {
      const ex = w.cx + side * (w.visHalf + 2);
      const k = (Math.sin(t * 1.3 + side) + 1) / 2;
      for (let i = 0; i < 4 + env.wind * 6; i++) g.blend(ex + side * (i * 1.2 + k * 3), wlY - (i % 2), foam, 0.6 * (1 - i / (5 + env.wind * 6)));
    }
    if (isl.gull) drawGull(isl.gull, env);
    // Warm light from the fire.
    const f = w.fire;
    if (f.level > 0.05) g.glow(f.x, f.y - 4, 16 + f.level * 16, [255, 130, 50], (0.18 + 0.5 * env.dark) * Math.min(1.4, f.level) * (0.9 + 0.1 * Math.sin(t * 13)));
    CW.structures.drawFront(env);
  };

  // The big palm in the middle: coconuts, the birdhouse and trophies hang on it, lights in December.
  function drawPalm(env, P) {
    const w = CW.world;
    palmTree(env, P, { x: w.palm.x, y: w.palm.y, Ht: 50, lean: -9, s: 1, shake: w.palm.shake, nuts: Math.min(3, w.coconuts), main: true, ph: 0 });
  }
  // FRONDS: [angle in degrees (0 = right, -90 = up), length] for a palm leaning left; mirrored for one leaning right.
  const FRONDS = [[-172, 22], [-146, 20], [-116, 15], [-72, 15], [-38, 21], [-10, 23], [16, 17], [160, 17]];
  const BULBS = [[255, 70, 60], [80, 240, 100], [255, 220, 70], [90, 150, 255]];
  // o: {x, y (base), Ht, lean (px the top leans over; < 0 = left), s (frond size), shake, nuts, main, ph (sway phase)}
  function palmTree(env, P, o) {
    const t = env.t, bx = o.x, by = o.y, Ht = o.Ht, lean = o.lean, mirror = lean > 0;
    const bend = env.wind * 1.2 + Math.sin(t * (0.8 + env.wind * 2.5) + o.ph) * (0.12 + env.wind * 0.45) + Math.sin(t * 22) * (o.shake || 0) * 0.6;
    const trunkX = (u) => bx + lean * u * u + bend * 7 * u * u * u * (Ht / 50);
    let tx = bx, ty = by;
    for (let i = 0; i <= Ht; i++) {
      const u = i / Ht, x = trunkX(u), y = by - i;
      const wdt = o.main ? (u < 0.25 ? 4 : 3) : u < 0.3 ? 3 : 2;
      const ring = i % 4 === 0;
      for (let k = 0; k < wdt; k++) {
        const c = ring ? P.barkDk : k === wdt - 1 ? P.barkHi : k === 0 ? P.barkDk : P.bark;
        g.px(Math.round(x) - 1 + k, y, c);
      }
      tx = x; ty = y;
    }
    const crown = { x: Math.round(tx) + 1, y: ty };
    if (o.main) {
      isl.crown = crown;
      isl.trunkAt = (h) => trunkX(Math.min(1, h / Ht));
    }
    const nuts = [[-2, 2], [1, 3], [3, 1]];
    for (let i = 0; i < (o.nuts || 0); i++) g.disc(crown.x + (mirror ? -nuts[i][0] : nuts[i][0]), crown.y + nuts[i][1], 1, P.nut);
    const lights = o.main && env.season.lights;
    FRONDS.forEach(([a, L0], fi) => {
      const L = Math.max(6, Math.round(L0 * o.s));
      const rad = (a * Math.PI) / 180;
      const dx = mirror ? -Math.cos(rad) : Math.cos(rad), dy = Math.sin(rad);
      for (let s = 0; s <= L; s++) {
        const u = s / L;
        const x = crown.x + dx * s + bend * 5 * u * u * (1 + env.wind) * o.s;
        const y = crown.y + dy * s + 0.42 * s * s / L * (1 - env.wind * 0.3);
        const leaflet = Math.max(1, Math.round((1 - u) * 4 * Math.min(1, o.s + 0.15)));
        g.px(x, y, P.leafDk);
        for (let k = 1; k <= leaflet; k++) g.px(x + (dx > 0 ? -k * 0.4 : k * 0.4), y + k, k === leaflet ? P.leafDk : P.leaf);
        if (s % 3 === 0) g.px(x, y - 1, P.leafHi);
        if (lights && s > 3 && s % 5 === 0 && Math.sin(t * 3 + fi * 1.7 + s) > -0.2) g.px(x, y + leaflet + 1, g.pack(BULBS[(fi + s) % 4]));
      }
    });
    g.disc(crown.x, crown.y, 1, P.leafDk);
    if (lights) {
      for (let i = 6; i < Ht - 4; i += 6) {
        if (Math.sin(t * 2.5 + i) > -0.3) g.px(Math.round(trunkX(i / Ht)) + ((i / 6) % 2 ? 2 : -1), by - i, g.pack(BULBS[(i / 6) % 4]));
      }
    }
  }

  // A round flowering bush (hibiscus), swaying a little in the wind. o: {x, y, r (half-width), h, seed}
  const FLOWER = [[222, 52, 70], [246, 120, 150], [250, 200, 70]];
  function drawBush(env, P, o) {
    const sway = env.wind * 1.2 + Math.sin(env.t * 1.7 + o.seed) * (0.2 + env.wind * 0.5);
    for (let dx = -o.r; dx <= o.r; dx++) {
      const q = dx / (o.r + 0.5), top = Math.round(o.h * Math.sqrt(Math.max(0, 1 - q * q)) * (0.85 + 0.15 * g.hash(dx * 31 + o.seed)));
      for (let j = 0; j <= top; j++) {
        const lift = j / Math.max(1, o.h);
        const x = Math.round(o.x + dx + sway * lift * lift), y = o.y - j;
        const n = g.hash((dx + 40) * 977 + j * 131 + o.seed);
        const c = j === top ? (n < 0.5 ? P.leafHi : P.leaf) : lift < 0.35 || Math.abs(q) > 0.85 ? (n < 0.7 ? P.leafDk : P.leaf) : n < 0.25 ? P.leafDk : n > 0.85 ? P.leafHi : P.leaf;
        g.px(x, y, c);
      }
    }
    for (let k = 0; k < 4; k++) { // flowers on the upper half
      const dx = Math.round((g.hash(o.seed * 7 + k) * 2 - 1) * (o.r - 1)), q = dx / (o.r + 0.5);
      const top = Math.round(o.h * Math.sqrt(Math.max(0, 1 - q * q)));
      const j = Math.max(2, top - 1 - Math.floor(g.hash(o.seed * 13 + k) * 3)), lift = j / o.h;
      const x = Math.round(o.x + dx + sway * lift * lift), c = g.lit(FLOWER[(o.seed + k) % (k === 3 ? 3 : 2)]);
      g.px(x, o.y - j, c); g.px(x + 1, o.y - j, c);
    }
  }
  // The trees and bushes besides the big palm (world.js decides which fit).
  function drawTrees(env, P) {
    for (const tr of CW.world.trees || []) {
      if (tr.kind === 'palm') palmTree(env, P, tr);
      else drawBush(env, P, tr);
    }
  }

  function drawHammock(env, P, front) {
    const h = CW.world.hammock, w = CW.world;
    if (!front) {
      // Post.
      const py = w.groundY(h.post);
      g.rect(h.post - 1, h.y2, 2, py - h.y2 + 1, P.post);
    }
    const sag = 5;
    const sway = Math.sin(env.t * 1.2) * env.wind * 1.5;
    for (let x = h.x1; x <= h.x2; x++) {
      const u = (x - h.x1) / (h.x2 - h.x1);
      const y = h.y1 + (h.y2 - h.y1) * u + sag * 4 * u * (1 - u) + sway * 4 * u * (1 - u);
      if (front) {
        // Front edge of the net covers the sleeper a bit.
        if (u > 0.12 && u < 0.88) g.px(x, Math.round(y) - 1, (x & 1) ? P.rope : P.ropeDk);
      } else {
        g.px(x, Math.round(y), P.rope);
        g.px(x, Math.round(y) + 1, (x & 1) ? P.ropeDk : P.rope);
      }
    }
    h.bedY = h.y1 + (h.y2 - h.y1) * 0.5 + sag;
  }

  function drawFirePit(env, P) {
    const f = CW.world.fire;
    const x = f.x, y = f.y;
    for (const dx of [-3, -2, 2, 3]) g.px(x + dx, y, P.stone);
    g.px(x - 4, y, P.stone); g.px(x + 4, y, P.stone);
    g.line(x - 2, y, x + 1, y - 1, P.log);
    g.line(x + 2, y, x - 1, y - 1, P.log);
    // Glowing embers while it burns low.
    if (f.lit && f.level < 0.6) {
      const t = env.t;
      for (const [dx, k] of [[-1, 0], [0, 1.7], [1, 3.1]]) if (Math.sin(t * 2.3 + k) > -0.4) g.px(x + dx, y - 1, g.pack(Math.sin(t * 3.1 + k) > 0.3 ? [255, 150, 50] : [200, 60, 30]));
    }
  }

  function drawFlames(env) {
    const f = CW.world.fire, t = env.t;
    if (f.level < 0.05) return;
    const x = f.x, y = f.y - 1;
    const cols = [[255, 244, 170], [255, 196, 70], [246, 120, 36], [180, 50, 24]];
    const width = f.level > 1.3 ? 4 : 2;
    for (let k = -width; k <= width; k++) {
      const n = Math.sin(t * 11 + k * 1.9) * 0.5 + Math.sin(t * 17 + k * 3.1) * 0.5;
      const h = Math.max(0, Math.round(f.level * (6 + f.level * 2) * (1 - Math.abs(k) / (width + 1.5)) * (0.75 + 0.25 * n)));
      for (let i = 0; i < h; i++) {
        const u = i / Math.max(1, h);
        const c = cols[Math.min(3, Math.floor(u * 3.2 + Math.abs(k) * 0.3))];
        g.px(x + k + Math.round(Math.sin(t * 9 + i) * u * 0.8 + env.wind * u * 2), y - i, g.pack(c));
      }
    }
    if (Math.random() < f.level * 0.35) CW.fx && CW.fx.spark(x, y - 3);
    if (Math.random() < f.level * 0.12) CW.fx && CW.fx.smoke(x, y - 6 - f.level * 4, 1);
  }

  function drawCastle(env, P) {
    const w = CW.world, s = w.castle.stage;
    if (!w.castle.x || s <= 0) return;
    const x = w.castle.x, y = w.groundY(x);
    g.rect(x - 4, y - 2, 9, 3, P.castle);
    g.rect(x - 4, y, 9, 1, P.castleDk);
    if (s >= 2) { g.rect(x - 1, y - 6, 3, 4, P.castle); g.px(x - 1, y - 7, P.castle); g.px(x + 1, y - 7, P.castle); }
    if (s >= 3) { g.rect(x - 4, y - 4, 2, 2, P.castle); g.rect(x + 3, y - 4, 2, 2, P.castleDk); }
    if (s >= 4) {
      g.px(x, y - 4, P.castleDk);
      g.line(x, y - 8, x, y - 12, g.lit([90, 70, 50]));
      const flap = Math.floor(env.t * 4) & 1;
      g.rect(x + 1, y - 12, 3, 2, P.flag);
      if (flap) g.px(x + 4, y - 11, P.flag);
    }
  }

  function drawGull(b, env) {
    const x = Math.round(b.x), y = Math.round(b.y);
    const c = { w: g.lit([240, 240, 236]), d: g.lit([90, 90, 96]), o: g.lit([240, 170, 40]) };
    if (b.perch === 3) {
      const peck = b.eat > 0 && Math.floor(env.t * 6) & 1;
      g.sprite(peck ? ['....', '.ww.', 'wwwo', '.d..'] : ['.ww.', 'wwwo', '.ww.', '.d..'], x - 1, y - 3, c, b.dir < 0);
      return;
    }
    if (b.perch === 1) {
      g.sprite(['.ww.', 'wwwo', '.ww.', '.d..'], x - 1, y - 1, c, b.dir < 0);
      return;
    }
    const f = Math.floor(env.t * 6 + b.x) % 3;
    const rows = f === 0 ? ['w.....w', '.w.d.w.', '..www..'] : f === 1 ? ['.......', 'wwwdwww', '..www..'] : ['.......', '..wdw..', 'ww.w.ww'];
    g.sprite(rows, x - 3, y - 1, c, b.dir < 0);
  }

  return isl;
})();
