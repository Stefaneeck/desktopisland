// What bites: species, sizes, rarity (pure logic in CW.fishLogic) and how each catch looks (CW.fish).
window.CW = window.CW || {};
CW.fishLogic = (function () {
  // w = daytime weight, night = weight at night (replaces w), storm = multiplier at full storm.
  // len in art pixels (as drawn), kg range for the speech bubble and personal bests.
  const SPECIES = [
    { id: 'sardine', name: 'SARDINE', tier: 'common', w: 30, len: [3, 4], kg: [0.05, 0.2], belly: [196, 206, 216], back: [84, 108, 140], ratio: 0.34 },
    { id: 'mackerel', name: 'MACKEREL', tier: 'common', w: 25, len: [5, 7], kg: [0.3, 1.4], belly: [206, 214, 220], back: [44, 112, 118], ratio: 0.32, stripes: true },
    { id: 'bream', name: 'SEA BREAM', tier: 'common', w: 18, len: [5, 7], kg: [0.4, 2.2], belly: [214, 208, 182], back: [150, 150, 118], ratio: 0.5 },
    { id: 'snapper', name: 'SNAPPER', tier: 'common', w: 12, len: [6, 9], kg: [1, 5], belly: [240, 150, 120], back: [196, 62, 58], ratio: 0.42 },
    { id: 'mullet', name: 'MULLET', tier: 'common', w: 10, len: [5, 8], kg: [0.4, 2.5], belly: [218, 222, 226], back: [104, 116, 128], ratio: 0.34 },
    { id: 'garfish', name: 'GARFISH', tier: 'common', w: 8, len: [8, 10], kg: [0.2, 1], belly: [214, 228, 216], back: [56, 136, 112], ratio: 0.18, bill: true },
    { id: 'butterfly', name: 'BUTTERFLYFISH', tier: 'common', w: 7, len: [3, 4], kg: [0.1, 0.3], belly: [250, 236, 120], back: [240, 200, 40], ratio: 0.62 },
    { id: 'goatfish', name: 'GOATFISH', tier: 'common', w: 8, len: [5, 7], kg: [0.2, 1.5], belly: [236, 226, 200], back: [220, 180, 70], ratio: 0.3, stripes: true },
    { id: 'rabbitfish', name: 'RABBITFISH', tier: 'common', w: 7, len: [5, 7], kg: [0.3, 1.5], belly: [200, 200, 170], back: [120, 124, 90], ratio: 0.45, spots: true },
    { id: 'emperor', name: 'EMPEROR', tier: 'common', w: 8, len: [6, 9], kg: [0.8, 6], belly: [226, 214, 190], back: [150, 120, 90], ratio: 0.42 },
    { id: 'jack', name: 'BLUEFIN JACK', tier: 'common', w: 8, len: [6, 9], kg: [0.5, 6], belly: [214, 222, 230], back: [60, 110, 170], ratio: 0.42, fight: 1.4 },
    { id: 'skipjack', name: 'SKIPJACK', tier: 'common', w: 6, len: [7, 10], kg: [1, 8], belly: [220, 226, 232], back: [40, 60, 110], ratio: 0.36, stripes: true, finlets: true, fight: 1.5 },
    { id: 'milkfish', name: 'MILKFISH', tier: 'common', w: 5, len: [8, 11], kg: [1, 12], belly: [222, 228, 234], back: [110, 130, 150], ratio: 0.3, fight: 1.6, jump: true },
    { id: 'parrot', name: 'PARROTFISH', tier: 'uncommon', w: 3, len: [6, 9], kg: [0.8, 4], belly: [240, 150, 190], back: [40, 170, 160], ratio: 0.46 },
    { id: 'grouper', name: 'GROUPER', tier: 'uncommon', w: 2.5, len: [8, 12], kg: [3, 40], belly: [196, 162, 112], back: [118, 84, 52], ratio: 0.5, spots: true, fight: 1.8 },
    { id: 'barracuda', name: 'BARRACUDA', tier: 'uncommon', w: 2, len: [11, 15], kg: [3, 20], belly: [212, 220, 228], back: [78, 94, 110], ratio: 0.22, bars: true, fight: 2, jump: true },
    { id: 'mahi', name: 'MAHI-MAHI', tier: 'uncommon', w: 1.6, len: [10, 14], kg: [4, 18], belly: [246, 214, 80], back: [40, 150, 96], ratio: 0.36, fight: 2, jump: true },
    { id: 'lionfish', name: 'LIONFISH', tier: 'uncommon', w: 1.4, len: [5, 7], kg: [0.3, 1.2], belly: [246, 228, 214], back: [200, 70, 50], ratio: 0.5, bands: 'lion', spines: true },
    { id: 'eel', name: 'EEL', tier: 'uncommon', w: 0.8, night: 4, len: [11, 14], kg: [0.5, 3], belly: [130, 128, 84], back: [52, 58, 40], ratio: 0.16, eel: true },
    { id: 'tuna', name: 'TUNA', tier: 'uncommon', w: 4, len: [9, 13], kg: [8, 45], belly: [206, 214, 224], back: [36, 58, 108], ratio: 0.4, finlets: true, fight: 2.2 },
    { id: 'puffer', name: 'PUFFERFISH', tier: 'uncommon', w: 3, len: [4, 5], kg: [0.3, 1.1], belly: [232, 216, 150], back: [150, 128, 70], ratio: 0.55 },
    { id: 'squid', name: 'SQUID', tier: 'uncommon', w: 2, night: 6, len: [6, 8], kg: [0.3, 1.6], belly: [240, 200, 208], back: [204, 132, 160] },
    { id: 'trigger', name: 'TRIGGERFISH', tier: 'uncommon', w: 2, len: [5, 7], kg: [0.5, 3], belly: [220, 200, 150], back: [90, 80, 70], ratio: 0.55, spines: true },
    { id: 'tang', name: 'BLUE TANG', tier: 'uncommon', w: 2, len: [4, 6], kg: [0.2, 0.8], belly: [90, 140, 230], back: [30, 70, 170], ratio: 0.55 },
    { id: 'angel', name: 'ANGELFISH', tier: 'uncommon', w: 1.6, len: [4, 6], kg: [0.3, 1.5], belly: [250, 210, 60], back: [40, 90, 200], ratio: 0.65 },
    { id: 'hogfish', name: 'HOGFISH', tier: 'uncommon', w: 2, len: [6, 9], kg: [1, 8], belly: [240, 200, 180], back: [200, 110, 100], ratio: 0.44 },
    { id: 'bonefish', name: 'BONEFISH', tier: 'uncommon', w: 1.8, len: [7, 10], kg: [1, 6], belly: [226, 232, 238], back: [150, 160, 170], ratio: 0.3, fight: 1.8 },
    { id: 'coraltrout', name: 'CORAL TROUT', tier: 'uncommon', w: 2, len: [7, 10], kg: [1, 10], belly: [240, 120, 100], back: [200, 50, 50], ratio: 0.4, spots: true, fight: 1.6 },
    { id: 'moray', name: 'MORAY EEL', tier: 'uncommon', w: 1.2, night: 2.5, len: [12, 16], kg: [2, 15], belly: [150, 150, 90], back: [80, 90, 50], ratio: 0.16, eel: true, spots: true, fight: 1.6 },
    { id: 'trevally', name: 'GIANT TREVALLY', tier: 'uncommon', w: 1.4, len: [11, 15], kg: [5, 60], belly: [200, 206, 212], back: [70, 80, 96], ratio: 0.45, fight: 2.6 },
    { id: 'wahoo', name: 'WAHOO', tier: 'uncommon', w: 1.2, len: [12, 16], kg: [8, 45], belly: [210, 220, 232], back: [40, 80, 140], ratio: 0.2, bars: true, fight: 2.4 },
    { id: 'cobia', name: 'COBIA', tier: 'uncommon', w: 1, len: [11, 15], kg: [6, 40], belly: [220, 214, 200], back: [70, 60, 50], ratio: 0.26, stripes: true, fight: 2.2 },
    { id: 'boot', name: 'OLD BOOT', tier: 'junk', w: 3, storm: 4, len: [4, 4], kg: [0.6, 0.9] },
    { id: 'can', name: 'TIN CAN', tier: 'junk', w: 1.5, storm: 3, len: [3, 3], kg: [0.05, 0.1] },
    { id: 'swordfish', name: 'SWORDFISH', tier: 'rare', w: 1.6, len: [13, 17], kg: [50, 220], belly: [190, 204, 226], back: [46, 66, 120], ratio: 0.3, bill: true, fight: 3, jump: true },
    { id: 'moonfish', name: 'MOONFISH', tier: 'rare', w: 0, night: 2.5, len: [6, 8], kg: [1, 3.5], belly: [214, 236, 255], back: [140, 184, 240], ratio: 0.7, glow: true },
    { id: 'clown', name: 'CLOWNFISH', tier: 'rare', w: 0.8, len: [3, 4], kg: [0.05, 0.15], belly: [255, 146, 44], back: [238, 108, 22], ratio: 0.5, bands: 'clown' },
    { id: 'reefshark', name: 'REEF SHARK', tier: 'rare', w: 0.6, len: [15, 18], kg: [15, 60], belly: [214, 218, 224], back: [108, 118, 132], ratio: 0.28, shark: true, fight: 3 },
    { id: 'tarpon', name: 'TARPON', tier: 'rare', w: 0.8, len: [14, 18], kg: [20, 90], belly: [230, 236, 240], back: [110, 130, 150], ratio: 0.3, fight: 2.8, jump: true },
    { id: 'sailfish', name: 'SAILFISH', tier: 'rare', w: 0.6, len: [14, 18], kg: [20, 80], belly: [200, 214, 236], back: [40, 60, 130], ratio: 0.26, bill: true, spines: true, fight: 3, jump: true },
    { id: 'dogtooth', name: 'DOGTOOTH TUNA', tier: 'rare', w: 0.6, len: [13, 17], kg: [20, 100], belly: [200, 210, 220], back: [50, 70, 100], ratio: 0.36, finlets: true, fight: 3 },
    { id: 'golden', name: 'GOLDEN FISH', tier: 'veryrare', w: 0.5, len: [5, 7], kg: [1, 2.5], belly: [255, 226, 110], back: [236, 164, 30], ratio: 0.42, sparkle: true },
    { id: 'marlin', name: 'BLUE MARLIN', tier: 'veryrare', w: 0.25, len: [17, 20], kg: [90, 400], belly: [190, 206, 230], back: [30, 50, 120], ratio: 0.28, bill: true, fight: 3.6, jump: true },
    { id: 'serpent', name: 'SEA SERPENT', tier: 'legendary', w: 0.1, len: [20, 20], kg: [999, 999] },
  ];
  const byId = {};
  for (const s of SPECIES) byId[s.id] = s;

  function weight(s, ctx) {
    let w = ctx.night && s.night != null ? s.night : s.w;
    if (s.storm) w *= 1 + (s.storm - 1) * Math.max(0, Math.min(1, ctx.storm || 0));
    if (s.id === 'tuna' || s.id === 'mahi') { const m = ctx.month | 0; w *= m >= 5 && m <= 7 ? 1.5 : m === 11 || m <= 1 ? 0.5 : 1; }
    return w;
  }

  const r2 = (v) => (v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);

  // ctx: {rnd, night, storm, month, force} -> {id, name, tier, len, kg}
  function roll(ctx) {
    const rnd = ctx.rnd || Math.random;
    let s = ctx.force && byId[ctx.force];
    if (!s) {
      const ws = SPECIES.map((sp) => weight(sp, ctx));
      let r = rnd() * ws.reduce((a, b) => a + b, 0);
      s = SPECIES[SPECIES.length - 1];
      for (let i = 0; i < SPECIES.length; i++) if ((r -= ws[i]) <= 0 && ws[i] > 0) { s = SPECIES[i]; break; }
    }
    // Mostly small ones; now and then a big one.
    const u = Math.pow(rnd(), 1.8);
    const len = Math.round(s.len[0] + u * (s.len[1] - s.len[0]));
    const v = Math.max(0, Math.min(1, Math.pow(u, 1.3) * (0.8 + 0.4 * rnd())));
    const kg = Math.max(s.kg[0], Math.min(s.kg[1], r2(s.kg[0] + v * (s.kg[1] - s.kg[0]))));
    return { id: s.id, name: s.name, tier: s.tier, len, kg };
  }

  // Catch log {id: {n, best}} -> whether this was the first of its kind / a new personal best.
  function record(log, c) {
    const e = log[c.id] || (log[c.id] = { n: 0, best: 0 });
    const first = e.n === 0;
    const best = !first && c.kg > e.best;
    e.n++;
    if (c.kg > e.best) e.best = c.kg;
    return { first, best };
  }

  const kgText = (kg) => (kg < 1 ? Math.round(kg * 1000) + 'G' : (kg >= 10 ? Math.round(kg) : kg.toFixed(1)) + 'KG');

  // A heavy fighter (8 kg and up) is a battle of a few minutes. -> null, or {secs, lose (chance he loses it), jumps}
  function battle(c) {
    const s = byId[c.id];
    if (!s || !s.fight || !(c.kg >= 8)) return null;
    const secs = Math.round(100 + Math.min(220, c.kg * 3.5));
    const lose = Math.min(0.6, 0.12 + c.kg / 300 + Math.max(0, s.fight - 2) * 0.05);
    return { secs, lose: Math.round(lose * 100) / 100, jumps: !!s.jump };
  }

  return { SPECIES, byId, weight, roll, record, kgText, battle };
})();

// Drawing a catch. Horizontal, centred on (x, y), head to the right unless flipped; o.hang draws it hanging
// head down by the tail (a trophy).
CW.fish = (function () {
  const F = CW.fishLogic;
  const out = {};

  out.draw = function (c, x, y, flip, o) {
    const g = CW.gfx;
    o = o || {};
    const s = F.byId[c.id || c];
    if (!s) return;
    const L = c.len || s.len[0];
    const f = flip ? -1 : 1;
    const P = o.hang ? (dx, dy, col) => g.px(Math.round(x + dy * f), Math.round(y + dx), col) : (dx, dy, col) => g.px(Math.round(x + dx * f), Math.round(y + dy), col);
    if (s.id === 'boot') { CW.island.drawThing('boot', x, y + 1, flip); return; }
    if (s.id === 'can') { g.sprite(['rrr', 'sss', 'rrr'], Math.round(x - 1), Math.round(y - 1), { r: g.lit([200, 52, 42]), s: g.lit([190, 190, 196]) }, flip); return; }
    if (s.id === 'serpent') return;
    if (s.id === 'squid') {
      const rows = ['.t.t.mmmm.', 'tttttmmmmm', 't.t.tmmmmm', '.t.t.mmmm.'];
      const k = Math.max(0, Math.min(1, o.cooked || 0)) * 0.6;
      const pal = { t: g.lit(g.mix(s.back, [128, 74, 36], k)), m: g.lit(g.mix(s.belly, [128, 74, 36], k)) };
      g.sprite(rows, Math.round(x - 5), Math.round(y - 2), pal, flip);
      P(3, -1, g.lit([30, 20, 30]));
      return;
    }
    if (s.id === 'puffer' && o.puffed) {
      const back = g.lit(s.back), belly = g.lit(s.belly);
      g.disc(x, y, 3, belly);
      for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= -1; dy++) if (dx * dx + dy * dy <= 10) P(dx, dy, back);
      for (const [dx, dy] of [[0, -4], [-3, -3], [3, -3], [-4, 0], [4, 0], [-3, 3], [3, 3], [0, 4]]) P(dx, dy, g.lit([120, 100, 60]));
      P(2, -1, g.lit([20, 20, 20]));
      return;
    }
    // Generic fish: lens-shaped body, back colour on top, forked tail, eye near the head.
    const H = Math.max(2, Math.round(L * (s.ratio || 0.4)));
    const ck = Math.max(0, Math.min(1, o.cooked || 0)) * 0.6;
    const cook = (c) => g.mix(c, [128, 74, 36], ck);
    const back = g.lit(cook(s.back)), belly = g.lit(cook(s.belly)), dark = g.lit(cook(g.scale(s.back, 0.7)));
    const x0 = -Math.floor(L / 2);
    const pale = g.lit(cook([248, 246, 240])), spot = g.lit(cook(g.mix(s.back, [240, 230, 200], 0.45)));
    const clownBands = s.bands === 'clown' ? [Math.round(L * 0.3), Math.round(L * 0.7)] : [];
    // An eel wriggles: a slow wave along its body (not when it hangs on the palm).
    const wig = s.eel && !o.hang ? (i) => Math.round(Math.sin(i * 0.8 + ((CW.env && CW.env.t) || 0) * 6) * 0.8) : () => 0;
    for (let i = 0; i < L; i++) {
      const u = (i + 0.5) / L;
      const hh = s.eel ? (u < 0.15 ? 0.5 : H / 2) : Math.max(0.5, (H / 2) * Math.pow(Math.sin(Math.PI * Math.min(0.98, 0.12 + u * 0.88)), 0.7));
      const top = Math.round(-hh), bot = Math.round(hh - (H % 2 ? 0 : 1)), dy = wig(i);
      for (let j = top; j <= bot; j++) {
        let col = j < 0 || (H <= 2 && j === top) ? back : belly;
        if (s.stripes && j < 0 && (i & 1)) col = dark;
        if (s.bars && j < 0 && i > 1 && i < L - 2 && i % 3 === 1) col = dark;
        if (s.spots && (i * 7 + j * 5 + 40) % 6 === 0) col = spot;
        if (s.bands === 'lion' && i % 2 === 0 && i < L - 1) col = pale;
        if (clownBands.includes(i)) col = pale;
        P(x0 + i, j + dy, col);
      }
      if (s.finlets && i > 1 && i < L - 3 && (i % 2 === 0)) { P(x0 + i, bot + 1, dark); P(x0 + i, top - 1, dark); }
      // Lionfish: a crest of long spines.
      if (s.spines && i > 0 && i < L - 2 && i % 2 === 1) { P(x0 + i, top - 1, back); P(x0 + i - 1, top - 2, back); }
    }
    // Tail (an eel just tapers off).
    const tx = x0 - 1;
    const tl = Math.max(1, Math.round(H / 2));
    if (s.shark) { for (let k = 0; k <= tl + 2; k++) P(tx - Math.ceil(k / 2), -k, back); P(tx - 1, 1, back); P(tx - 1, 2, back); }
    else if (!s.eel) for (let k = 0; k <= tl; k++) { P(tx - (k > 0 ? 1 : 0), -k, back); P(tx - (k > 0 ? 1 : 0), k - (H % 2 ? 0 : 1) + (k === 0 ? 0 : 0), back); }
    // Dorsal fin on bigger fish; a shark's stands up tall.
    if (s.shark) {
      const fx = x0 + Math.floor(L * 0.5), fy = -Math.round(H / 2);
      for (let k = 1; k <= 3; k++) for (let m = 0; m <= 3 - k; m++) P(fx - m, fy - k, back);
      P(x0 + Math.floor(L * 0.62), Math.round(H / 2), dark);
    }
    else if (!s.eel && L >= 7) P(x0 + Math.floor(L * 0.45), -Math.round(H / 2) - 1, dark);
    if (!s.shark && !s.eel && L >= 11) P(x0 + Math.floor(L * 0.45) - 1, -Math.round(H / 2) - 1, dark);
    // Bill.
    if (s.bill) for (let k = 0; k < Math.round(L * 0.35); k++) P(x0 + L + k, -1 + (k > 2 ? 0 : 0), dark);
    // Eye.
    P(x0 + L - 2, H > 2 ? -1 : 0, g.lit([20, 20, 24]));
    if (s.sparkle && Math.random() < 0.5) g.blend(x + (Math.random() - 0.5) * (L + 4), y + (Math.random() - 0.5) * (H + 4), [255, 255, 220], 0.9);
    if (s.glow && CW.env && CW.env.dark > 0.3) g.glow(x, y, 6, [120, 180, 255], 0.35 * CW.env.dark);
  };

  return out;
})();
