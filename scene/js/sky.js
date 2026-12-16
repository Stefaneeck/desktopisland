// Sky and sea backdrop (cached), sun, moon, stars, clouds, rain and lightning.
window.CW = window.CW || {};
CW.sky = (function () {
  const g = CW.gfx;
  const sky = { cache: null, key: '', clouds: [], stars: [], drops: [], bolt: null, flash: 0, shooters: [], shootRate: 0, shotCount: 0 };
  // How grey the sky is: the CPU storm, or a rain shower.
  const grey = (env) => (env.overcast != null ? env.overcast : env.storm);
  const starVis = (env) => Math.min(1, Math.max(0, (-env.sun.alt - 4) / 8)) * (1 - grey(env));
  // How hard it rains: the storm, or a shower (lighter).
  const rainK = (env) => Math.max(env.storm, (env.rain || 0) * 0.55);

  // A shooting star: now and then at night, more often while he is stargazing.
  sky.shoot = function () {
    const dir = Math.random() < 0.5 ? -1 : 1;
    sky.shooters.push({ x: g.W * (0.15 + Math.random() * 0.7), y: 6 + Math.random() * CW.world.horizonY * 0.35, vx: dir * (70 + Math.random() * 40), vy: 22 + Math.random() * 14, t: 0, life: 0.6 + Math.random() * 0.4 });
    sky.shotCount++;
  };

  // Sky colour keyframes by sun altitude: [alt, top, bottom].
  const KEYS = [
    [-18, [6, 8, 26], [16, 20, 50]],
    [-10, [14, 18, 48], [44, 40, 86]],
    [-4, [34, 40, 96], [196, 108, 96]],
    [0, [62, 84, 156], [252, 150, 88]],
    [5, [84, 132, 204], [252, 196, 138]],
    [14, [66, 136, 226], [170, 210, 242]],
    [40, [46, 116, 226], [146, 196, 246]],
  ];
  function skyColors(alt) {
    if (alt <= KEYS[0][0]) return [KEYS[0][1], KEYS[0][2]];
    for (let i = 1; i < KEYS.length; i++) {
      if (alt <= KEYS[i][0]) {
        const a = KEYS[i - 1], b = KEYS[i], t = (alt - a[0]) / (b[0] - a[0]);
        return [g.mix(a[1], b[1], t), g.mix(a[2], b[2], t)];
      }
    }
    const k = KEYS[KEYS.length - 1];
    return [k[1], k[2]];
  }
  sky.skyColors = skyColors;

  sky.init = function () {
    const rnd = g.rng(CW.stats.seed ^ 0x5eed);
    sky.stars = [];
    for (let i = 0; i < 140; i++) {
      sky.stars.push({ x: Math.floor(rnd() * g.W), y: Math.floor(Math.pow(rnd(), 1.4) * (CW.world.horizonY - 12)), b: 0.3 + rnd() * 0.7, ph: rnd() * 6.28, big: rnd() < 0.06 });
    }
    sky.clouds = [];
    for (let i = 0; i < 16; i++) sky.clouds.push(makeCloud(rnd, i));
    sky.drops = [];
    for (let i = 0; i < 320; i++) sky.drops.push({ x: rnd() * g.W, y: rnd() * g.H, v: 0.8 + rnd() * 0.4 });
    sky.key = '';
  };

  function makeCloud(rnd, i) {
    const storm = i >= 5;
    const w = storm ? 40 + rnd() * 50 : 18 + rnd() * 30;
    let h = 0;
    // Puffs sitting on a flat base, biggest in the middle.
    const blobs = [];
    const n = 3 + Math.floor(rnd() * 3);
    const gap = w / n;
    let rMax = 0;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const r = gap * (0.4 + 0.85 * Math.sin(Math.PI * u)) * (0.7 + rnd() * 0.6);
      rMax = Math.max(rMax, r);
      blobs.push([u * w + (rnd() - 0.5) * 3, 0, r, 0]);
    }
    // A couple of smaller puffs on top for a bumpy silhouette.
    for (let k = 0; k < 2; k++) {
      const b = blobs[1 + Math.floor(rnd() * Math.max(1, n - 2))];
      blobs.push([b[0] + (rnd() - 0.5) * gap, 0, b[2] * (0.45 + rnd() * 0.2), b[2] * (0.75 + rnd() * 0.3)]);
    }
    const base = Math.round(rMax * (storm ? 1.6 : 1.5));
    for (const b of blobs) b[1] = base - b[2] * 0.5 - b[3];
    h = base + 1;
    const mask = [];
    for (let y = 0; y < h; y++) for (let x = Math.floor(-gap); x < w + gap; x++) {
      if (y > base) continue;
      let inside = false;
      for (const b of blobs) if ((x - b[0]) ** 2 + ((y - b[1]) * 1.1) ** 2 <= b[2] * b[2]) { inside = true; break; }
      if (inside) mask.push([x, y, y / base]);
    }
    const H = CW.world.horizonY;
    return { x: rnd() * (g.W + 120) - 60, y: storm ? 4 + rnd() * 50 : 8 + rnd() * (H * 0.55), w, h, mask, storm, sp: 0.6 + rnd() * 0.8, order: i };
  }

  // Rebuild the static sky + sea gradient when the light changes enough.
  function rebuild(env) {
    const W = g.W, H = g.H, hy = CW.world.horizonY;
    if (!sky.cache || sky.cache.length !== W * H) sky.cache = new Uint32Array(W * H);
    let [top, bot] = skyColors(env.sun.alt);
    const st = grey(env);
    if (st > 0) { top = g.mix(top, g.scale([70, 74, 86], env.lightK), st * 0.85); bot = g.mix(bot, g.scale([110, 114, 122], env.lightK), st * 0.85); }
    const sunX = env.sunX, sunY = env.sunY;
    const glowK = Math.max(0, 1 - Math.abs(env.sun.alt - 1) / 9) * (1 - st);
    const glowC = [255, 150, 70];
    for (let y = 0; y < hy; y++) {
      const t = Math.pow(y / hy, 1.25);
      const c = g.mix(top, bot, t);
      for (let x = 0; x < W; x++) {
        let cc = c;
        if (glowK > 0) {
          const d = Math.hypot((x - sunX) * 0.6, (y - sunY) * 1.4) / (W * 0.5);
          if (d < 1) cc = g.add(c, glowC, glowK * (1 - d) * (1 - d) * 0.55);
        }
        sky.cache[y * W + x] = g.dither(cc, x, y, 12);
      }
    }
    // Sea: hazy at the horizon, deep blue toward the viewer.
    let deep = [22, 78, 128], near = [12, 52, 96];
    deep = g.mul(deep, env.light); near = g.mul(near, env.light);
    if (st > 0) { deep = g.mix(deep, g.scale([56, 70, 80], env.lightK), st * 0.8); near = g.mix(near, g.scale([40, 52, 62], env.lightK), st * 0.8); }
    const haze = g.mix(bot, deep, 0.5);
    for (let y = hy; y < H; y++) {
      const t = Math.pow((y - hy) / (H - hy), 0.55);
      const c = t < 0.12 ? g.mix(haze, deep, t / 0.12) : g.mix(deep, near, (t - 0.12) / 0.88);
      for (let x = 0; x < W; x++) sky.cache[y * W + x] = g.dither(c, x, y, 8);
    }
    sky.seaRow = (y) => { const t = Math.pow((y - hy) / (H - hy), 0.55); return t < 0.12 ? g.mix(haze, deep, t / 0.12) : g.mix(deep, near, (t - 0.12) / 0.88); };
    sky.horizonColor = bot;
  }

  sky.update = function (dt, env) {
    const key = [Math.round(env.sun.alt * 3), Math.round(grey(env) * 30), g.W, g.H, Math.round(env.sunX / 3)].join(',');
    if (key !== sky.key) { rebuild(env); sky.key = key; }
    const wind = env.wind;
    for (const c of sky.clouds) {
      c.x += (1.2 + wind * 16) * c.sp * dt;
      if (c.x > g.W + 70) c.x = -c.w - 70;
    }
    if (starVis(env) > 0.5 && Math.random() < dt * (0.0007 + sky.shootRate)) sky.shoot();
    for (const s of sky.shooters) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    sky.shooters = sky.shooters.filter((s) => s.t < s.life);
    // Lightning.
    sky.flash = Math.max(0, sky.flash - dt * 4);
    if (env.storm > 0.55 && Math.random() < dt * 0.12 * env.storm) {
      const x = CW.world.cx + (Math.random() - 0.5) * g.W * 0.9;
      const pts = [[x, 8 + Math.random() * 20]];
      let px = x, py = pts[0][1];
      while (py < CW.world.horizonY) { px += (Math.random() - 0.5) * 10; py += 3 + Math.random() * 6; pts.push([px, Math.min(py, CW.world.horizonY)]); }
      sky.bolt = { pts, life: 0.35 };
      sky.flash = 1;
      if (Math.random() < 0.6) sky.thunder = { t: 0.8 + Math.random() * 2.2, x };
    }
    // The thunder after it (a little later, the further away).
    if (sky.thunder && (sky.thunder.t -= dt) <= 0) {
      if (CW.nights && CW.nights.sfx) CW.nights.sfx(['RUMBLE...', 'KRAKOOM!', 'BOOM!', 'RRRUMBLE'][Math.floor(Math.random() * 4)], Math.round(Math.max(30, Math.min(g.W - 30, sky.thunder.x))), 24);
      sky.thunder = null;
    }
    if (sky.bolt && (sky.bolt.life -= dt) <= 0) sky.bolt = null;
    // Rain.
    const n = Math.floor(rainK(env) * sky.drops.length);
    for (let i = 0; i < n; i++) {
      const d = sky.drops[i];
      d.y += 230 * d.v * dt;
      d.x += (40 + wind * 90) * d.v * dt;
      if (d.y > g.H) { d.y -= g.H + 10; d.x = Math.random() * (g.W + 80) - 80; }
      if (d.x > g.W) d.x -= g.W + 40;
    }
  };

  sky.draw = function (env) {
    g.buf.set(sky.cache);
    const hy = CW.world.horizonY;
    // Stars.
    const vis = starVis(env);
    if (vis > 0) {
      for (const s of sky.stars) {
        const a = vis * s.b * (0.65 + 0.35 * Math.sin(env.t * (1.3 + s.b) + s.ph));
        g.blend(s.x, s.y, [255, 250, 230], a);
        if (s.big && a > 0.5) { g.blend(s.x - 1, s.y, [200, 210, 255], a * 0.4); g.blend(s.x + 1, s.y, [200, 210, 255], a * 0.4); g.blend(s.x, s.y - 1, [200, 210, 255], a * 0.4); g.blend(s.x, s.y + 1, [200, 210, 255], a * 0.4); }
      }
    }
    for (const s of sky.shooters) {
      const a = vis * (1 - s.t / s.life);
      for (let k = 0; k < 8; k++) g.blend(s.x - s.vx * 0.01 * k, s.y - s.vy * 0.01 * k, [255, 252, 230], a * (1 - k / 8));
    }
    // Moon.
    if (env.moon.alt > -3) drawMoon(env, vis);
    // Sun.
    if (env.sun.alt > -2) {
      const low = Math.max(0, Math.min(1, env.sun.alt / 12));
      const core = g.mix([255, 150, 70], [255, 246, 200], low);
      const r = 6;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const d = dx * dx + dy * dy;
        const y = Math.round(env.sunY) + dy;
        if (y >= hy || d > r * r + r * 0.8) continue;
        g.blend(Math.round(env.sunX) + dx, y, d > (r - 1) * (r - 1) ? g.mix(core, [255, 120, 60], 0.3) : core, 1 - grey(env) * 0.85);
      }
    }
    // A rainbow opposite the sun, for a few minutes after a shower, when the sun is out and not too high.
    const ra = env.rainAfter;
    if (ra != null && ra < 12 && env.sun.alt > 2 && env.sun.alt < 40 && env.storm < 0.2) drawRainbow(env, Math.min(1, ra / 1.5) * (1 - ra / 12));
    // Jets fly behind the clouds, everything else in front (flyby.js).
    if (CW.flyby) CW.flyby.drawHigh(env);
    drawClouds(env, false);
    if (CW.flyby) CW.flyby.drawLow(env);
  };

  const BOW = [[226, 64, 60], [244, 150, 56], [246, 226, 90], [96, 196, 96], [80, 136, 228], [132, 86, 200]];
  function drawRainbow(env, k) {
    const hy = CW.world.horizonY, K = (hy - 10) / 65;
    const cx = env.sunX < g.W / 2 ? g.W * 0.7 : g.W * 0.3, cy = hy + env.sun.alt * K, R = 42 * K;
    const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(g.W - 1, Math.ceil(cx + R + 2));
    const y0 = Math.max(0, Math.floor(cy - R - 2));
    for (let y = y0; y < hy; y++) {
      const fade = Math.min(1, (hy - y) / 24); // thins out toward the horizon
      for (let x = x0; x <= x1; x++) {
        const b = Math.floor(R - Math.hypot(x - cx, y - cy));
        if (b >= 0 && b < BOW.length) g.blend(x, y, BOW[b], 0.34 * k * fade);
      }
    }
  }

  function drawMoon(env, starVis) {
    const r = 5, cx = Math.round(env.moonX), cy = Math.round(env.moonY);
    const p = env.moonPhase, k = Math.cos(2 * Math.PI * p);
    const dayFade = 0.35 + 0.65 * Math.min(1, Math.max(0, (-env.sun.alt + 2) / 8));
    const a = dayFade * (1 - grey(env) * 0.9);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r * 0.6) continue;
      if (cy + dy >= CW.world.horizonY) continue;
      const nx = dx / r, ny = dy / r, s = Math.sqrt(Math.max(0, 1 - ny * ny));
      const lit = p < 0.5 ? nx > k * s : nx < -k * s;
      const crater = (dx === -2 && dy === -1) || (dx === 1 && dy === 2) || (dx === 2 && dy === -2);
      if (lit) g.blend(cx + dx, cy + dy, crater ? [205, 205, 190] : [244, 240, 222], a);
      else if (starVis > 0.3) g.blend(cx + dx, cy + dy, [40, 46, 72], a * 0.8);
    }
  }

  function drawClouds(env, front) {
    const st = grey(env);
    const nNormal = 2 + Math.round(env.wind * 3);
    let base = g.mix([250, 250, 252], [255, 196, 168], Math.max(0, 1 - Math.abs(env.sun.alt - 2) / 8));
    base = g.mul(base, env.light);
    const stormC = g.scale([92, 96, 106], env.lightK);
    for (const c of sky.clouds) {
      const show = c.storm ? (c.order - 5) < st * 11 : c.order < nNormal || st > 0.2;
      if (!show) continue;
      const col = c.storm ? stormC : g.mix(base, stormC, st);
      const shade = g.scale(col, 0.8);
      const cx = Math.round(c.x), cy = Math.round(c.y);
      for (const m of c.mask) g.px(cx + m[0], cy + m[1], g.dither(m[2] > 0.6 ? shade : col, cx + m[0], cy + m[1], 10));
    }
  }

  // In front of everything: rain, bolt, flash.
  sky.drawWeather = function (env) {
    const n = Math.floor(rainK(env) * sky.drops.length);
    const c = g.scale([180, 190, 210], Math.max(0.5, env.lightK));
    const slant = 0.25 + env.wind * 0.35;
    for (let i = 0; i < n; i++) {
      const d = sky.drops[i];
      for (let k = 0; k < 4; k++) g.blend(d.x - k * slant, d.y - k, c, 0.55 - k * 0.1);
    }
    // Splashes on the sand and rings on the sea.
    if (n > 0) {
      const w = CW.world, m = Math.round(rainK(env) * 14);
      for (let i = 0; i < m; i++) {
        const x = Math.round(w.cx + (Math.random() * 2 - 1) * w.visHalf);
        g.blend(x, Math.round(w.top(x)) - 1, c, 0.6);
        const sx = Math.random() * g.W, sy = w.wl + 3 + Math.random() * (g.H - w.wl - 3);
        g.blend(sx, sy, c, 0.35); g.blend(sx + 1, sy, c, 0.25); g.blend(sx - 1, sy, c, 0.25);
      }
    }
    if (sky.bolt) {
      const p = sky.bolt.pts;
      for (let i = 1; i < p.length; i++) g.line(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], g.pack([255, 255, 240]));
    }
    if (sky.flash > 0.05) g.flash(sky.flash * 70);
  };

  return sky;
})();
