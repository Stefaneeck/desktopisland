// Low-res pixel buffer + drawing primitives. Colours are [r,g,b] arrays; the buffer holds packed ABGR.
window.CW = window.CW || {};
CW.gfx = (function () {
  const g = { W: 0, H: 0, buf: null, P: 1 };
  let canvas, ctx, img;

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  g.init = function (cv, artH) {
    canvas = cv;
    const dpr = window.devicePixelRatio || 1;
    const physW = Math.round(window.innerWidth * dpr), physH = Math.round(window.innerHeight * dpr);
    const P = Math.max(1, Math.round(physH / artH));
    g.P = P;
    g.W = Math.ceil(physW / P);
    g.H = Math.ceil(physH / P);
    canvas.width = g.W;
    canvas.height = g.H;
    canvas.style.width = (g.W * P) / dpr + 'px';
    canvas.style.height = (g.H * P) / dpr + 'px';
    ctx = canvas.getContext('2d');
    img = ctx.createImageData(g.W, g.H);
    g.buf = new Uint32Array(img.data.buffer);
  };

  g.present = () => ctx.putImageData(img, 0, 0);

  const pack = (c) => ((255 << 24) | (clampByte(c[2]) << 16) | (clampByte(c[1]) << 8) | clampByte(c[0])) >>> 0;
  function clampByte(v) { v = v | 0; return v < 0 ? 0 : v > 255 ? 255 : v; }
  g.pack = pack;
  g.unpack = (p) => [p & 255, (p >>> 8) & 255, (p >>> 16) & 255];

  g.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  g.mul = (a, m) => [a[0] * m[0], a[1] * m[1], a[2] * m[2]];
  g.add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  g.scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  g.bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

  // Ambient light applied to world colours (set every frame by the scene).
  g.ambient = [1, 1, 1];
  g.lit = (c) => pack([c[0] * g.ambient[0], c[1] * g.ambient[1], c[2] * g.ambient[2]]);

  // Posterise + ordered dither: gives gradients the chunky retro look.
  g.dither = function (c, x, y, step) {
    const th = BAYER[(y & 3) * 4 + (x & 3)];
    const q = (v) => Math.min(255, Math.floor(v / step + th) * step);
    return ((255 << 24) | (q(c[2]) << 16) | (q(c[1]) << 8) | q(c[0])) >>> 0;
  };

  g.px = function (x, y, p) {
    x = x | 0; y = y | 0;
    if (x < 0 || y < 0 || x >= g.W || y >= g.H) return;
    g.buf[y * g.W + x] = p;
  };
  g.get = function (x, y) {
    x = x | 0; y = y | 0;
    if (x < 0 || y < 0 || x >= g.W || y >= g.H) return 0;
    return g.buf[y * g.W + x];
  };
  g.blend = function (x, y, c, a) {
    x = x | 0; y = y | 0;
    if (x < 0 || y < 0 || x >= g.W || y >= g.H || a <= 0) return;
    const i = y * g.W + x, p = g.buf[i];
    const r = p & 255, gg = (p >>> 8) & 255, b = (p >>> 16) & 255;
    g.buf[i] = pack([r + (c[0] - r) * a, gg + (c[1] - gg) * a, b + (c[2] - b) * a]);
  };
  g.rect = function (x, y, w, h, p) {
    x = Math.round(x); y = Math.round(y);
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(g.W, x + w), y1 = Math.min(g.H, y + h);
    for (let j = y0; j < y1; j++) g.buf.fill(p, j * g.W + x0, j * g.W + Math.max(x0, x1));
  };
  g.line = function (x0, y0, x1, y1, p, w = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const o = w > 1 ? -Math.floor((w - 1) / 2) : 0;
    for (;;) {
      if (w === 1) g.px(x0, y0, p); else g.rect(x0 + o, y0 + o, w, w, p);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  g.disc = function (cx, cy, r, p) {
    cx = Math.round(cx); cy = Math.round(cy);
    const rr = r * r + r * 0.8;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= rr) g.px(cx + dx, cy + dy, p);
  };
  // Additive glow with a soft falloff (fire light, lightning).
  g.glow = function (cx, cy, r, c, k) {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(g.W - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(g.H - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d >= 1) continue;
      const f = (1 - d) * (1 - d) * k;
      const q = f + g.bayer(x, y) * 0.08 - 0.04;
      if (q <= 0) continue;
      const i = y * g.W + x, p = g.buf[i];
      g.buf[i] = pack([(p & 255) + c[0] * q, ((p >>> 8) & 255) + c[1] * q, ((p >>> 16) & 255) + c[2] * q]);
    }
  };
  g.flash = function (k) {
    const n = g.buf.length;
    for (let i = 0; i < n; i++) {
      const p = g.buf[i];
      g.buf[i] = pack([(p & 255) + k, ((p >>> 8) & 255) + k, ((p >>> 16) & 255) + k * 1.1]);
    }
  };

  // Tiny sprites: rows of characters, palette maps char -> packed colour (or undefined = transparent).
  g.sprite = function (rows, x, y, pal, flip) {
    const w = rows[0].length;
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        const c = pal[row[i]];
        if (c === undefined) continue;
        g.px(flip ? x + (w - 1 - i) : x + i, y + j, c);
      }
    }
  };

  // Deterministic random.
  g.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  };
  g.hash = function (n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };

  // 3x5 pixel font for speech bubbles.
  const FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
    K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
    P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
    Z: '111001010100111', '!': '010010010000010', '?': '110001010000010', '.': '000000000000010', ' ': '000000000000000',
    '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
    '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110',
    ':': '000010000010000', '-': '000000111000000', '*': '000101010101000', '<': '001010100010001',
  };
  g.textWidth = (s) => s.length * 4 - 1;
  g.text = function (s, x, y, p) {
    for (let k = 0; k < s.length; k++) {
      const f = FONT[s[k].toUpperCase()] || FONT['?'];
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (f[j * 3 + i] === '1') g.px(x + k * 4 + i, y + j, p);
    }
  };

  return g;
})();
