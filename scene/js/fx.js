// Little effects: sparks, smoke, splashes, Zzz, dizzy stars, speech bubbles, fireworks.
window.CW = window.CW || {};
CW.fx = (function () {
  const g = CW.gfx;
  const fx = { parts: [], bubble: null, rockets: [], fwTimer: 0 };
  const MAX = 500;

  function add(p) { if (fx.parts.length < MAX) fx.parts.push(p); }

  fx.spark = (x, y) => add({ k: 'spark', x: x + (Math.random() - 0.5) * 3, y, vx: (Math.random() - 0.5) * 6, vy: -12 - Math.random() * 14, life: 0.5 + Math.random() * 0.7, t: 0 });
  fx.smoke = (x, y, n) => { for (let i = 0; i < n; i++) add({ k: 'smoke', x: x + (Math.random() - 0.5) * 2, y, vx: 0, vy: -5 - Math.random() * 3, life: 3 + Math.random() * 2, t: 0 }); };
  fx.splash = (x, y, n) => { for (let i = 0; i < n; i++) add({ k: 'drop', x, y, vx: (Math.random() - 0.5) * 20, vy: -14 - Math.random() * 12, life: 0.8, t: 0 }); };
  fx.puff = (x, y, c, n) => { for (let i = 0; i < n; i++) add({ k: 'puff', c, x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 12, vy: -6 - Math.random() * 8, life: 0.7, t: 0 }); };
  fx.drip = (x, y, n) => { for (let i = 0; i < n; i++) add({ k: 'drip', x: x + (Math.random() - 0.5) * 2, y, vx: (Math.random() - 0.5) * 3, vy: 6 + Math.random() * 8, life: 0.5, t: 0 }); };
  fx.steam = (x, y) => add({ k: 'steam', x, y, vx: 0, vy: -4 - Math.random() * 2, life: 1.6 + Math.random(), t: 0 });
  fx.sparkle = (x, y) => add({ k: 'sparkle', x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 4, vx: 0, vy: -3, life: 0.8, t: 0 });
  fx.zzz = (x, y) => add({ k: 'z', x, y, vx: 2.5, vy: -4, life: 3.2, t: 0 });
  fx.note = (x, y) => add({ k: 'note', x, y, vx: 3, vy: -6, life: 2, t: 0 });
  fx.dizzy = (x, y, life) => { for (let i = 0; i < 3; i++) add({ k: 'star', cx: x, cy: y, a: i * 2.1, life: life || 2.5, t: 0, x, y }); };
  fx.say = (text, secs) => { fx.bubble = { text, t: 0, life: secs || 2.5 }; };

  fx.update = function (dt, env) {
    for (const p of fx.parts) {
      p.t += dt;
      if (p.k === 'star') { p.a += dt * 6; p.x = p.cx + Math.cos(p.a) * 4; p.y = p.cy + Math.sin(p.a) * 1.5; continue; }
      if (p.k === 'smoke' || p.k === 'z' || p.k === 'note' || p.k === 'steam') p.vx += (env.wind * 14 - p.vx) * dt * 0.5;
      if (p.k === 'spark' || p.k === 'drop' || p.k === 'puff' || p.k === 'drip') p.vy += (p.k === 'spark' ? 10 : 40) * dt;
      if (p.k === 'spark') p.vx += env.wind * 10 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    fx.parts = fx.parts.filter((p) => p.t < p.life);
    if (fx.bubble && (fx.bubble.t += dt) > fx.bubble.life) fx.bubble = null;
    // Fireworks on New Year's Eve.
    if (env.season.fireworks || fx.forceFireworks > 0) {
      fx.forceFireworks = Math.max(0, (fx.forceFireworks || 0) - dt);
      fx.fwTimer -= dt;
      if (fx.fwTimer <= 0) {
        fx.fwTimer = 0.6 + Math.random() * 1.6;
        const w = CW.world;
        fx.rockets.push({ x: w.cx + (Math.random() - 0.5) * g.W * 0.7, y: w.horizonY, vy: -55 - Math.random() * 25, vx: (Math.random() - 0.5) * 8, fuse: 1 + Math.random() * 0.6, t: 0 });
      }
    }
    for (const r of fx.rockets) {
      r.t += dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 20 * dt;
      if (r.t >= r.fuse) {
        r.done = true;
        const col = [[255, 90, 90], [120, 255, 140], [255, 230, 90], [120, 170, 255], [255, 140, 255]][Math.floor(Math.random() * 5)];
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * 6.283, s = 18 + Math.random() * 10;
          add({ k: 'fw', c: col, x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.4 + Math.random() * 0.6, t: 0 });
        }
      }
    }
    fx.rockets = fx.rockets.filter((r) => !r.done);
    for (const p of fx.parts) if (p.k === 'fw') { p.vy += 14 * dt * 0; p.vx *= 1 - dt * 1.2; p.vy = p.vy * (1 - dt * 1.2) + 10 * dt; }
  };

  const Z_BIG = ['xxxx', '..x.', '.x..', 'xxxx'];
  const Z_SMALL = ['xxx', '..x', '.x.', 'xxx'];
  fx.draw = function (env) {
    for (const r of fx.rockets) g.blend(r.x, r.y, [255, 230, 180], 0.9);
    for (const p of fx.parts) {
      const u = p.t / p.life;
      switch (p.k) {
        case 'spark': g.blend(p.x, p.y, u < 0.5 ? [255, 220, 120] : [255, 120, 40], 1 - u); break;
        case 'smoke': { const c = g.scale([150, 150, 156], Math.max(0.4, env.lightK)); g.blend(p.x, p.y, c, 0.5 * (1 - u)); g.blend(p.x + 1, p.y, c, 0.3 * (1 - u)); break; }
        case 'drop': case 'drip': g.blend(p.x, p.y, [200, 225, 250], 0.9 * (1 - u)); break;
        case 'steam': g.blend(p.x, p.y, g.scale([236, 236, 240], Math.max(0.5, env.lightK)), 0.45 * (1 - u)); break;
        case 'sparkle': g.blend(p.x, p.y, [255, 250, 200], 1 - u); g.blend(p.x - 1, p.y, [255, 240, 160], 0.5 * (1 - u)); g.blend(p.x + 1, p.y, [255, 240, 160], 0.5 * (1 - u)); break;
        case 'puff': g.blend(p.x, p.y, p.c, 1 - u); break;
        case 'z': {
          const a = Math.min(1, (1 - u) * 2);
          const glyph = u > 0.35 ? Z_BIG : Z_SMALL;
          for (let j = 0; j < glyph.length; j++) for (let i = 0; i < glyph[j].length; i++) if (glyph[j][i] === 'x') g.blend(p.x + i, p.y + j, [240, 240, 255], a);
          break;
        }
        case 'note': g.blend(p.x, p.y, [40, 30, 30], 1 - u); g.blend(p.x + 1, p.y - 1, [40, 30, 30], 1 - u); g.blend(p.x + 1, p.y - 2, [40, 30, 30], 1 - u); break;
        case 'star': g.blend(p.x, p.y, [255, 240, 90], 1 - u * 0.5); break;
        case 'fw': g.blend(p.x, p.y, p.c, 1 - u); if (u < 0.3) g.blend(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.c, 0.5); break;
      }
    }
  };

  // Speech bubble above the guy's head (or someone else's: pass the bubble).
  fx.drawBubble = function (hx, hy, other) {
    const b = other || fx.bubble;
    if (!b) return;
    const text = b.text;
    const tw = g.textWidth(text);
    const w = tw + 6, h = 9;
    const x = Math.round(Math.min(g.W - w - 1, Math.max(1, hx - Math.floor(w / 2) + 2)));
    const y = Math.round(hy - h - 5);
    const bg = g.pack([250, 250, 244]), ink = g.pack([40, 34, 34]);
    g.rect(x + 1, y, w - 2, h, bg); g.rect(x, y + 1, w, h - 2, bg);
    for (let i = 1; i < w - 1; i++) { g.px(x + i, y - 1, ink); g.px(x + i, y + h, ink); }
    for (let j = 1; j < h - 1; j++) { g.px(x - 1, y + j, ink); g.px(x + w, y + j, ink); }
    g.px(x, y, ink); g.px(x + w - 1, y, ink); g.px(x, y + h - 1, ink); g.px(x + w - 1, y + h - 1, ink);
    const tx = Math.round(Math.min(x + w - 3, Math.max(x + 2, hx + 1)));
    g.px(tx, y + h, bg); g.px(tx, y + h + 1, ink); g.px(tx + 1, y + h + 2, ink); g.px(tx + 1, y + h + 1, bg);
    g.text(text, x + 3, y + 2, ink);
  };

  return fx;
})();
