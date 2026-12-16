// Waves, sun/moon glitter, and things out on the water (ship, bottle, shark fin, jumping fish).
window.CW = window.CW || {};
CW.sea = (function () {
  const g = CW.gfx;
  const sea = { rows: [], ship: null, bottle: null, fishJump: null, fin: { a: 0, on: 0 }, fishTimer: 30, life: null, lifeTimer: 45 };

  sea.init = function () {
    const hy = CW.world.horizonY;
    sea.rows = [];
    for (let k = 1, y = hy + 2; y < g.H; k++) {
      sea.rows.push(y);
      y += Math.max(2, Math.round(1 + k * 0.55));
    }
  };

  sea.spawnShip = function (dir) {
    dir = dir || (Math.random() < 0.5 ? 1 : -1);
    sea.ship = { x: dir > 0 ? -16 : g.W + 16, dir, speed: 7, steam: Math.random() < 0.5 };
    return sea.ship;
  };
  sea.spawnBottle = function (side) {
    const w = CW.world;
    sea.bottle = { side, t: 0, x: 0, y: 0, landed: false, target: side > 0 ? w.shoreR + 1 : w.shoreL - 1 };
    return sea.bottle;
  };

  sea.update = function (dt, env) {
    const w = CW.world;
    if (sea.ship) {
      sea.ship.x += sea.ship.dir * sea.ship.speed * dt;
      if (sea.ship.x < -30 || sea.ship.x > g.W + 30) sea.ship = null;
    }
    if (sea.bottle && !sea.bottle.landed) {
      const b = sea.bottle;
      b.t = Math.min(1, b.t + dt / 22);
      b.target = b.side > 0 ? w.shoreR + 2 : w.shoreL - 2;
      const sx = w.cx + b.side * (w.visHalf + 120), sy = w.horizonY + 14;
      const e = 1 - (1 - b.t) * (1 - b.t);
      b.x = sx + (b.target - sx) * e;
      b.y = sy + (w.wl - sy) * e + Math.sin(env.t * 3) * 0.8 * (1 - b.t);
      if (b.t >= 1) { b.landed = true; b.y = w.wl - 1; }
    }
    sea.fishTimer -= dt;
    if (sea.fishTimer <= 0 && env.storm < 0.3) {
      sea.fishTimer = 40 + Math.random() * 80;
      const side = Math.random() < 0.5 ? -1 : 1;
      sea.fishJump = { x: w.cx + side * (w.visHalf + 20 + Math.random() * 60), y: w.horizonY + 25 + Math.random() * 30, t: 0, dir: -side };
    }
    if (sea.fishJump && (sea.fishJump.t += dt) > 1.2) {
      CW.fx && CW.fx.splash(sea.fishJump.x + sea.fishJump.dir * 10, sea.fishJump.y, 4);
      sea.fishJump = null;
    }
    // Fish under the surface now and then: a few shadows gliding past the island, or a small school out in
    // open water. One at a time, and not too often.
    // (Preview: ?sealife=shadows or school, right away.)
    const want = !sea.wanted && CW.stats.q && CW.stats.q.get('sealife');
    if (want) { sea.wanted = true; sea.lifeTimer = 0; }
    sea.lifeTimer -= dt;
    if (!sea.life && sea.lifeTimer <= 0 && env.storm < 0.35 && env.dark < 0.6) {
      sea.lifeTimer = 150 + Math.random() * 270;
      const dir = want ? 1 : Math.random() < 0.5 ? 1 : -1;
      if (want ? want === 'shadows' : Math.random() < 0.6) {
        const n = 1 + Math.floor(Math.random() * 3);
        const fish = [];
        for (let i = 0; i < n; i++) fish.push({ dx: -dir * i * (6 + Math.random() * 5), dy: (Math.random() - 0.5) * 5, ph: Math.random() * 6, len: 4 + Math.floor(Math.random() * 3) });
        sea.life = { k: 'shadows', dir, x: want ? w.cx - w.visHalf - 30 : dir > 0 ? -12 : g.W + 12, y: w.wl + 7 + Math.random() * 16, speed: 7 + Math.random() * 5, fish, t: 0 };
      } else {
        sea.life = { k: 'school', dir, x: want ? w.cx - w.visHalf - 90 : dir > 0 ? -24 : g.W + 24, y: w.horizonY + 12 + Math.random() * 22, speed: 8 + Math.random() * 4, n: 10 + Math.floor(Math.random() * 8), t: 0 };
      }
    }
    if (sea.life) {
      const L = sea.life;
      L.t += dt;
      L.x += L.dir * L.speed * dt;
      if (L.k === 'school' && Math.random() < dt * 0.12) CW.fx && CW.fx.splash(L.x + (Math.random() - 0.5) * 10, Math.round(L.y), 2);
      if ((L.dir > 0 && L.x > g.W + 40) || (L.dir < 0 && L.x < -40) || env.storm > 0.5) sea.life = null;
    }
    // A shark fin circles the island when it gets rough, or a given spot (around his raft).
    sea.fin.on += ((env.wind > 0.55 || sea.fin.at ? 1 : 0) - sea.fin.on) * (1 - Math.exp(-dt / (sea.fin.at ? 0.8 : 5)));
    sea.fin.a += dt * (sea.fin.at ? 1.2 : 0.35);
  };

  sea.draw = function (env) {
    const w = CW.world, hy = w.horizonY, W = g.W, t = env.t;
    // Horizon line.
    for (let x = 0; x < W; x++) g.blend(x, hy, CW.sky.horizonColor, 0.35);
    // Ship (behind the waves).
    if (sea.ship) drawShip(sea.ship, env);
    // Waves.
    const wind = env.wind, storm = env.storm;
    const crest = g.scale([200, 225, 240], Math.max(0.35, env.lightK));
    for (let r = 0; r < sea.rows.length; r++) {
      const y = sea.rows[r];
      const depth = (y - hy) / (g.H - hy);
      const n = Math.round(5 + depth * 10 + wind * 10);
      const len = Math.max(1, Math.round(1 + depth * 5 * (1 + wind)));
      const speed = (2 + depth * 10) * (0.6 + wind * 2.2);
      for (let k = 0; k < n; k++) {
        const h = g.hash(r * 131 + k * 7);
        const ph = t * (0.25 + h * 0.3) + h * 10;
        if ((ph % 1) > 0.55 + wind * 0.3) continue;
        const dir = (r & 1) ? 1 : -1;
        let x = (h * (W + 40) + t * speed * dir * (0.5 + h)) % (W + 40);
        if (x < 0) x += W + 40;
        x -= 20;
        const a = (0.22 + depth * 0.25 + wind * 0.25) * Math.sin((ph % 1) / (0.55 + wind * 0.3) * Math.PI);
        const cap = storm > 0.2 && h > 0.6;
        const yy = y + Math.round(Math.sin(t * (1 + wind * 2) + x * 0.05) * wind * depth * 2);
        for (let i = 0; i < len; i++) g.blend(x + i, yy, cap ? [240, 245, 250] : crest, cap ? 0.75 : a);
      }
    }
    if (sea.life) drawLife(sea.life, env);
    // Glitter path under the sun / moon.
    if (env.sun.alt > -1.5 && storm < 0.8) glitter(env.sunX, Math.min(1, 1.2 - env.sun.alt / 40) * (1 - storm), g.mix([255, 160, 80], [255, 245, 210], Math.min(1, env.sun.alt / 12)), t);
    else if (env.moon.alt > 0 && env.dark > 0.5) glitter(env.moonX, 0.55 * Math.sin(Math.PI * env.moonPhase) * (1 - storm), [220, 225, 240], t);
    // Island shadow on the water.
    for (let x = Math.floor(w.cx - w.visHalf); x <= w.cx + w.visHalf; x++) {
      const d = Math.abs(x - w.cx) / w.visHalf;
      const len = Math.round((1 - d * d) * (3 + w.R * 0.03));
      for (let i = 1; i <= len; i++) g.blend(x, Math.round(w.wl) + i, [0, 10, 30], 0.28 * (1 - i / (len + 1)));
    }
    // Shark fin circling when it gets rough.
    if (sea.fin.on > 0.05) {
      const at = sea.fin.at;
      const fx = at ? at.x + Math.cos(sea.fin.a) * 16 : w.cx + Math.cos(sea.fin.a) * (w.visHalf + 30);
      const fy = Math.round(at ? w.wl + 4 + Math.sin(sea.fin.a) * 3 : w.wl + 5 + Math.sin(sea.fin.a) * 9);
      if (Math.sin(sea.fin.a) > -0.2) {
        const dir = Math.sin(sea.fin.a) > 0 ? -1 : 1;
        const c = g.lit([70, 80, 92]);
        const fin = ['.x..', 'xx..', 'xxx.', 'xxxx'];
        g.sprite(fin, Math.round(fx), fy - 4, { x: c }, dir < 0);
        g.blend(fx - dir * 2, fy, [230, 240, 250], 0.6 * sea.fin.on);
        g.blend(fx - dir * 3, fy, [230, 240, 250], 0.4 * sea.fin.on);
      }
    }
    // The shark that hangs around for a day (water.js).
    if (CW.shark) CW.shark.draw(env);
    // Dolphins passing by (dolphins.js).
    if (CW.dolphins) CW.dolphins.draw(env);
    // Birds and sea life passing by (wildlife.js).
    if (CW.wild) CW.wild.draw(env);
    // Jumping fish.
    if (sea.fishJump) {
      const f = sea.fishJump, u = f.t / 1.2;
      const x = f.x + f.dir * u * 10, y = f.y - Math.sin(u * Math.PI) * 7;
      g.sprite(['.ss', 'sss'], Math.round(x), Math.round(y), { s: g.lit([190, 200, 210]) }, f.dir < 0);
    }
    // Floating bottle.
    if (sea.bottle && !sea.bottle.landed) drawBottle(sea.bottle.x, sea.bottle.y, sea.bottle.side < 0);
  };

  function drawLife(L, env) {
    const t = env.t, hy = CW.world.horizonY;
    if (L.k === 'shadows') {
      // Dark shapes just under the surface, tails sweeping.
      const c = [2, 14, 32], a = 0.55 * Math.max(0.5, env.lightK);
      for (const f of L.fish) {
        const x = Math.round(L.x + f.dx), y = Math.round(L.y + f.dy + Math.sin(t * 0.8 + f.ph) * 1.5);
        for (let i = 0; i < f.len; i++) { g.blend(x - L.dir * i, y, c, a); if (i > 0 && i < f.len - 1) g.blend(x - L.dir * i, y + 1, c, a * 0.85); }
        g.blend(x - L.dir, y - 1, c, a * 0.6); g.blend(x - L.dir * 2, y - 1, c, a * 0.6);
        const tail = Math.sin(t * 7 + f.ph) > 0 ? 1 : 0;
        g.blend(x - L.dir * f.len, y - 1 + tail, c, a * 0.9); g.blend(x - L.dir * f.len, y + 1 + tail, c, a * 0.9);
      }
      return;
    }
    // A school of small silver fish, swirling, glinting now and then.
    for (let i = 0; i < L.n; i++) {
      const dx = (g.hash(i * 13 + 5) - 0.5) * 18 + Math.sin(t * 1.3 + i) * 2;
      const dy = (g.hash(i * 7 + 1) - 0.5) * 5 + Math.sin(t * 2 + i * 1.7);
      const x = Math.round(L.x + dx), y = Math.round(L.y + dy);
      if (y <= hy + 1) continue;
      const glint = Math.sin(t * 5 + i * 2.3) > 0.85;
      g.blend(x, y, glint ? [240, 248, 255] : [150, 176, 196], glint ? 0.8 : 0.45);
      g.blend(x - L.dir, y, [150, 176, 196], 0.3);
    }
  }

  function glitter(cx, k, c, t) {
    if (k <= 0) return;
    const w = CW.world, hy = w.horizonY;
    for (let y = hy + 1; y < g.H; y++) {
      const depth = (y - hy) / (g.H - hy);
      const half = 4 + depth * 30;
      for (let i = 0; i < 3; i++) {
        const h = g.hash(y * 17 + i * 101 + Math.floor(t * 2.5 + i * 0.37));
        if (h < 0.35) continue;
        const x = cx + (g.hash(y * 31 + i * 7 + Math.floor(t * 2.5)) - 0.5) * 2 * half;
        const len = 2 + Math.floor(h * 4 * (0.4 + depth));
        const a = k * (1 - Math.abs(x - cx) / (half + 1)) * (0.25 + depth * 0.35);
        if (Math.abs(x - w.cx) < w.visHalf && y < w.wl + 2 && y > w.wl - w.Hm - 2) continue;
        for (let j = 0; j < len; j++) g.blend(x + j, y, c, a);
      }
    }
  }

  function drawShip(s, env) {
    const hy = CW.world.horizonY;
    const x = Math.round(s.x), y = hy - 1;
    const hull = g.lit([60, 50, 50]), white = g.lit([235, 230, 220]), red = g.lit([180, 50, 40]);
    const rows = s.steam
      ? ['....rr....', '....ww....', '.wwwwwww..', 'hhhhhhhhhh', '.hhhhhhhh.']
      : ['....w.....', '...ww.....', '..www.ww..', '.wwww.www.', 'hhhhhhhhhh', '.hhhhhhhh.'];
    g.sprite(rows, x - 5, y - rows.length + 1, { h: hull, w: white, r: red }, s.dir < 0);
    if (env.dark > 0.5) { g.px(x - 3, y - 2, g.pack([255, 220, 120])); g.px(x + 2, y - 2, g.pack([255, 220, 120])); }
    if (s.steam && Math.random() < 0.08) CW.fx && CW.fx.smoke(x + (s.dir > 0 ? -1 : 0), y - 6, 1);
  }

  function drawBottle(x, y, flip) {
    g.sprite(['kggg.', '.ggd.'], Math.round(x) - 2, Math.round(y) - 1, { k: g.lit([150, 110, 60]), g: g.lit([70, 160, 100]), d: g.lit([40, 100, 60]) }, flip);
  }
  sea.drawBottle = drawBottle;

  return sea;
})();
