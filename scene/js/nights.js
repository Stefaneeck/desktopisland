// Evenings and nights. After dark he lights the fire himself (a fire drill, not always on the first try) and keeps
// it going. In the evening he writes in his logbook. At bedtime he banks the fire and says good night. He sleeps
// in the hut, the hammock or the sand: Zzz, dreams in a thought cloud, the odd word in his sleep. Once or twice a
// night something wakes him (a crab, a coconut, a splash, a ship's horn, thunder far out, a pet, a bad dream, an
// empty stomach) and he gets up with a torch to look. He gets up with the light: up to 1.5 h later on dark
// winter mornings. Every wake-up goes into his logbook.
(function () {
  const B = CW.brain, A = B.A, H = B.h;
  const { wait, hold, walkTo, hop, say, rnd, pick, nowS, log, intoHut } = H;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures, PT = () => CW.pets;
  const g = CW.gfx, JL = CW.journalLogic, PL = CW.petLogic;
  const JW = (k, x, d) => (CW.journal ? CW.journal.add(k, x, d) : null);
  const clock = () => JL.hhmm(CW.env.now);
  const nice = (s) => s.charAt(0) + s.slice(1).toLowerCase();
  const homes = () => ['bird', 'turtle', 'fish'].filter((k) => S().pets && S().pets[k].home && PT().live[k]);
  const petName = (k) => nice(PL.KINDS[k].pet);
  const asleepTime = () => CW.env.dayPart === 'sleep';

  // ---- overlay: sound effects, dreams, far lightning ------------------------------------------
  const N = (CW.nights = { fxs: [], dream: null, flash: 0, flashX: 0, lastDream: null, lastKind: null, lastDreamS: 0 });
  // A sound written in the air ("CLICK CLICK"), or words mumbled in his sleep (talk).
  const sfx = (text, x, y, life, talk) => N.fxs.push({ text, x, y, t: 0, life: life || 2.2, talk: !!talk });
  N.sfx = sfx;
  N.update = function (dt) {
    for (const s of N.fxs) s.t += dt;
    N.fxs = N.fxs.filter((s) => s.t < s.life);
    if (N.dream) { N.dream.t += dt; if (N.dream.t > N.dream.life) N.dream = null; }
    N.flash = Math.max(0, N.flash - dt * 1.4);
  };
  N.draw = function (env) {
    if (N.flash > 0.02) drawFlash(env);
    if (N.dream) drawDream(N.dream, env);
    for (const s of N.fxs) {
      const wdt = s.text.length * 4 - 1, x = Math.round(s.x - wdt / 2), y = Math.round(s.y - Math.min(1, s.t / s.life) * 4);
      if (s.t > s.life - 0.4 && Math.floor(s.t * 10) % 2) continue; // flickers out
      const edge = g.pack([18, 14, 28]);
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.text(s.text, x + ox, y + oy, edge);
      g.text(s.text, x, y, g.pack(s.talk ? [196, 206, 240] : [255, 232, 160]));
    }
  };
  function drawFlash(env) {
    const hy = CW.world.horizonY, k0 = N.flash;
    for (let y = hy - 34; y < hy; y++) {
      const ky = 1 - (hy - y) / 34;
      for (let x = N.flashX - 70; x < N.flashX + 70; x++) {
        const k = k0 * (1 - Math.abs(x - N.flashX) / 70) * ky * 0.5;
        if (k > 0.01) g.blend(x, y, [214, 218, 255], k);
      }
    }
    if (k0 > 0.8) { // the bolt, briefly
      let x = N.flashX, y = hy - 30;
      while (y < hy - 1) { const nx = x + Math.round(rnd(-2, 2)), ny = y + 3; g.line(x, y, nx, ny, g.pack([240, 240, 255])); x = nx; y = ny; }
    }
  }
  // ---- dreams: a little animated scene in a cloud above his head ------------------------------
  // Kinds: rescue (a ship picks him up), feast, bigfish, home, flying, treasure, pet (one of his pets), snow
  // (in winter) and shark (the nightmare). N.dreamAt(x, y) starts one; it plays for about 11 seconds.
  const pal = (o) => { const r = {}; for (const k in o) r[k] = g.pack(o[k]); return r; };
  const SP = {
    ship: { rows: ['....w.....', '...ww.....', '..www.ww..', 'hhhhhhhhhh', '.hhhhhhhh.'], pal: pal({ w: [250, 248, 240], h: [128, 84, 56] }) },
    home: { rows: ['......c..', '..rrrrcr.', '.rrrrrrrr', 'rrrrrrrrr', '.wwwwwww.', '.wywwddw.', '.wwwwddw.'], pal: pal({ r: [200, 84, 64], w: [238, 222, 186], y: [255, 214, 100], d: [120, 80, 50], c: [130, 120, 120] }) },
    chicken: { rows: ['..bbbb..', '.bBBBBb.', 'bBBBBBBb', 'bbbbbbbw', 'pppppppp'], pal: pal({ b: [168, 96, 44], B: [206, 138, 66], w: [246, 240, 226], p: [226, 228, 238] }) },
    cake: { rows: ['..c..', 'kkkkk', 'wwwww', 'kkkkk'], pal: pal({ c: [240, 240, 250], k: [240, 150, 172], w: [255, 250, 240] }) },
    chest: { rows: ['.dddddd.', 'dyyyyyyd', 'dddkdddd', 'dyyyyyyd', 'dddddddd'], pal: pal({ d: [124, 82, 44], y: [236, 196, 70], k: [40, 30, 20] }) },
    flyA: { rows: ['.a.a..', 'lbbbbs', '......'], pal: pal({ a: [236, 190, 150], b: [70, 110, 190], l: [150, 110, 70], s: [236, 190, 150] }) },
    flyB: { rows: ['......', 'lbbbbs', '.a.a..'], pal: pal({ a: [236, 190, 150], b: [70, 110, 190], l: [150, 110, 70], s: [236, 190, 150] }) },
    birdA: { rows: ['bb....', '.bggry', '..gg..'], pal: pal({ r: [214, 48, 40], g: [52, 170, 72], b: [40, 110, 210], y: [246, 206, 60] }) },
    birdB: { rows: ['......', '.gggry', 'bbgg..'], pal: pal({ r: [214, 48, 40], g: [52, 170, 72], b: [40, 110, 210], y: [246, 206, 60] }) },
    turtle: { rows: ['..kkkk..', '.kSsSsk.', 'kSsSsSsh', 'h.....h.'], pal: pal({ s: [96, 120, 60], S: [136, 156, 78], k: [62, 80, 40], h: [150, 170, 110] }) },
    fin: { rows: ['...k', '..kk', '.kkk', 'kkkk'], pal: pal({ k: [80, 90, 106] }) },
    raft: { rows: ['..w..', '..ww.', '..b..', 'bbbbb'], pal: pal({ w: [250, 248, 240], b: [140, 96, 56] }) },
    heart: { rows: ['r.r', 'rrr', '.r.'], pal: pal({ r: [226, 60, 80] }) },
  };
  const spr = (k, x, y, flip) => g.sprite(SP[k].rows, Math.round(x), Math.round(y), SP[k].pal, flip);
  const RX = 15, RY = 9; // the scene's oval inside the cloud
  const fill = (cx, cy, y0, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = cx - RX; x <= cx + RX; x++) g.px(x, y, c); };
  function sea(cx, cy, t, top) {
    const yT = cy + (top || 3);
    fill(cx, cy, yT, cy + RY, g.pack([84, 146, 214]));
    for (let x = cx - RX; x <= cx + RX; x++) if (Math.sin(x * 0.9 + t * 3) > 0.55) g.px(x, yT, g.pack([200, 228, 250]));
  }
  const SCENES = {
    rescue(cx, cy, t) {
      sea(cx, cy, t, 3);
      const x = cx - 19 + t * 2.4, y = cy + 3 - (Math.sin(t * 3) > 0 ? 1 : 0);
      spr('ship', x - 5, y - 4);
      const skin = g.pack([236, 190, 150]);
      g.px(x + 1, y - 5, g.pack([70, 110, 190])); g.px(x + 1, y - 6, skin); // him on deck, waving
      g.px(x + 2, Math.floor(t * 5) % 2 ? y - 7 : y - 6, skin);
      g.disc(cx + 10, cy - 5, 2, g.pack([255, 222, 120]));
    },
    feast(cx, cy, t) {
      fill(cx, cy, cy + 4, cy + RY, g.pack([150, 104, 66]));
      for (let x = cx - RX; x <= cx + RX; x++) g.px(x, cy + 3, g.pack([196, 140, 90]));
      spr('chicken', cx - 11, cy - 2);
      spr('cake', cx + 3, cy - 1);
      if (Math.floor(t * 8) % 3) g.px(cx + 5, cy - 2, g.pack([255, 200, 80])); // candle flame
      for (let k = 0; k < 3; k++) {
        const yy = cy - 3 - ((t * 5 + k * 2.4) % 6);
        g.px(cx - 8 + k * 2 + Math.round(Math.sin(t * 4 + k)), Math.round(yy), g.pack([250, 250, 255]));
      }
    },
    bigfish(cx, cy, t) {
      sea(cx, cy, t, 4);
      const u = (t % 3.4) / 3.4;
      if (u > 0.04 && u < 0.96) CW.fish.draw({ id: 'tuna', len: 11 }, cx - 12 + u * 24, cy + 3 - Math.sin(u * Math.PI) * 9, false);
      const sp = u < 0.12 ? cx - 12 : u > 0.88 ? cx + 12 : null;
      if (sp != null) for (const dx of [-2, 0, 2]) g.px(sp + dx, cy + 2 - (dx === 0 ? 1 : 0), g.pack([230, 244, 255]));
    },
    home(cx, cy, t) {
      fill(cx, cy, cy + 4, cy + RY, g.pack([116, 184, 104]));
      spr('home', cx - 7, cy - 3);
      if (Math.sin(t * 6) > -0.6) g.px(cx - 5, cy + 2, g.pack([255, 236, 140]));
      for (let k = 0; k < 3; k++) {
        const yy = cy - 4 - ((t * 2.5 + k * 2) % 6);
        g.px(cx - 1 + Math.round(Math.sin(t * 2 + k) * 0.8) + k % 2, Math.round(yy), g.pack([190, 190, 200]));
      }
      g.px(cx + 8, cy + 3, g.pack([120, 84, 50])); g.px(cx + 8, cy + 2, g.pack([120, 84, 50]));
      g.disc(cx + 8, cy - 1, 2, g.pack([72, 150, 72]));
    },
    flying(cx, cy, t) {
      sea(cx, cy, t, 5);
      for (const [dx, dy] of [[-9, -5], [6, -6]]) { const x = cx + dx - Math.round(t * 1.5); for (let k = 0; k < 4; k++) g.px(x + k, cy + dy, g.pack([255, 255, 255])); }
      spr(Math.floor(t * 6) % 2 ? 'flyA' : 'flyB', cx - 17 + t * 3, cy - 2 + Math.sin(t * 2) * 1.5);
    },
    treasure(cx, cy, t) {
      fill(cx, cy, cy + 4, cy + RY, g.pack([232, 204, 140]));
      spr('chest', cx - 4, cy);
      for (let k = 0; k < 5; k++) {
        const ph = (t * 1.3 + k * 0.29) % 1, dir = k - 2;
        const x = cx + dir * ph * 5, y = cy - Math.sin(ph * Math.PI) * 8;
        g.px(Math.round(x), Math.round(y), g.pack([246, 206, 70]));
        if (ph < 0.5) g.px(Math.round(x), Math.round(y) - 1, g.pack([255, 240, 170]));
      }
    },
    pet(cx, cy, t, d) {
      if (d.pet === 'bird') {
        const a = t * 1.6;
        spr(Math.floor(t * 8) % 2 ? 'birdA' : 'birdB', cx - 3 + Math.cos(a) * 9, cy - 2 + Math.sin(a) * 4, Math.sin(a) > 0);
      } else if (d.pet === 'turtle') {
        sea(cx, cy, t, 3);
        spr('turtle', cx - 14 + ((t * 3) % 24), cy, false);
      } else {
        sea(cx, cy, t, -2);
        const x = cx - 12 + ((t * 4) % 24), y = cy + 3 + Math.sin(t * 3) * 2;
        g.sprite(['y.byk', 'yybyy', 'y.by.'], Math.round(x), Math.round(y), pal({ y: [252, 210, 50], b: [50, 110, 220], k: [20, 20, 30] }));
      }
      const beat = Math.sin(t * 6) > 0;
      spr('heart', cx - 1, cy - 7 + (beat ? 0 : 1));
    },
    snow(cx, cy, t) {
      fill(cx, cy, cy - RY, cy + RY, g.pack([176, 190, 226]));
      fill(cx, cy, cy + 5, cy + RY, g.pack([250, 252, 255]));
      const wht = g.pack([255, 255, 255]);
      g.disc(cx, cy + 3, 3, wht); g.disc(cx, cy - 2, 2, wht);
      g.px(cx - 1, cy - 3, g.pack([30, 30, 30])); g.px(cx + 1, cy - 3, g.pack([30, 30, 30])); g.px(cx + 2, cy - 2, g.pack([240, 130, 40]));
      for (let k = 0; k < 14; k++) {
        const x = cx - RX + ((k * 7.3 + Math.sin(t + k) * 1.5) % (RX * 2)), y = cy - RY + ((t * 4 + k * 3.1) % (RY * 2));
        g.px(Math.round(x), Math.round(y), wht);
      }
    },
    shark(cx, cy, t) {
      sea(cx, cy, t, 2);
      spr('raft', cx - 2, cy - 2 + (Math.sin(t * 4) > 0 ? 0 : 1));
      const a = t * 2.2, x = cx + Math.cos(a) * 10;
      spr('fin', x - 2, cy + 2 - 3 + (Math.sin(a) < 0 ? 1 : 0), Math.sin(a) > 0);
    },
  };
  function drawDream(d, env) {
    const amb = g.ambient;
    g.ambient = [1, 1, 1]; // dreams glow
    const a = Math.max(0, Math.min(1, d.t / 0.8, (d.life - d.t) / 1));
    const cx = Math.round(Math.max(RX + 4, Math.min(g.W - RX - 4, d.x + 16))), cy = Math.round(Math.max(RY + 6, d.y - 17 - Math.min(1, d.t) * 2));
    const c = [238, 240, 252];
    // Little bubbles rising from his head, then the cloud.
    g.blend(d.x + 1, d.y - 2, c, 0.85 * a); g.blend(d.x + 3, d.y - 4, c, 0.85 * a); g.blend(d.x + 4, d.y - 4, c, 0.85 * a);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.blend(d.x + 6 + dx, d.y - 7 + dy, c, 0.85 * a);
    const puffs = [[-11, -8, 5], [0, -10, 6], [11, -8, 5], [-16, 1, 4], [16, 1, 4], [-8, 9, 4], [7, 9, 4], [0, 0, 0]];
    for (let y = cy - RY - 7; y <= cy + RY + 6; y++) for (let x = cx - RX - 6; x <= cx + RX + 6; x++) {
      let inside = ((x - cx) * (x - cx)) / ((RX + 2) * (RX + 2)) + ((y - cy) * (y - cy)) / ((RY + 2) * (RY + 2)) <= 1;
      for (const [px, py, r] of puffs) if (!inside && r && (x - cx - px) * (x - cx - px) + (y - cy - py) * (y - cy - py) <= r * r) inside = true;
      if (inside) g.blend(x, y, c, 0.92 * a);
    }
    if (a > 0.55) {
      const px0 = g.px;
      g.px = (x, y, p) => { if (((x - cx) * (x - cx)) / (RX * RX) + ((y - cy) * (y - cy)) / (RY * RY) <= 1) px0(x, y, p); };
      try {
        // A soft dreamy sky behind every scene.
        for (let y = cy - RY; y <= cy + RY; y++) { const col = g.pack(g.mix([206, 214, 252], [244, 228, 248], (y - cy + RY) / (2 * RY))); for (let x = cx - RX; x <= cx + RX; x++) g.px(x, y, col); }
        (SCENES[d.k] || SCENES.home)(cx, cy, d.t, d);
      } finally { g.px = px0; }
    }
    g.ambient = amb;
  }
  // Start a dream above (x, y). Not the same one twice in a row.
  // You look at the desktop again (main.start). If he is asleep and has not dreamt for a while, he will
  // likely be dreaming in a few seconds: N.peeked() says when, to whoever is sleeping.
  N.soonAt = 0;
  N.peek = function () {
    if (!CW.env || !CW.env.now) return;
    const now = CW.env.now.getTime() / 1000;
    if (now - (N.lastDreamS || 0) > 480 && !N.dream && Math.random() < 0.7) N.soonAt = now + 2 + Math.random() * 4;
  };
  N.peeked = function () {
    if (!N.soonAt || !CW.env.now) return false;
    const now = CW.env.now.getTime() / 1000;
    if (now < N.soonAt) return false;
    const fresh = now - N.soonAt < 30;
    N.soonAt = 0;
    return fresh;
  };
  N.dreamAt = function (x, y, kind) {
    let k = kind;
    if (!k) {
      const kinds = ['rescue', 'feast', 'bigfish', 'home', 'flying', 'treasure'];
      if (homes().length) kinds.push('pet', 'pet');
      const m = CW.env.now.getMonth();
      if (m === 11 || m <= 1) kinds.push('snow');
      const opts = kinds.filter((x) => x !== N.lastKind);
      k = pick(opts.length ? opts : kinds);
    }
    const d = { k, x, y, t: 0, life: kind === 'shark' ? 4.5 : 11.5 };
    if (k === 'pet') d.pet = pick(homes());
    N.dream = d;
    N.lastKind = k;
    N.lastDreamS = nowS();
    if (k !== 'shark') N.lastDream = k === 'pet' ? 'pet:' + d.pet : k;
    return k;
  };

  // ---- the fire -------------------------------------------------------------------------------
  // Fuel: off his salvage pile when there is plenty of driftwood, else twigs from under the palm.
  function* fetchKindling(more) {
    const guy = G(), w = W(), st = S();
    if (st.salvage && st.salvage.have.wood >= (more ? 3 : 4)) {
      yield* walkTo(CW.salvage.pileX() - 2);
      yield* hold('crouch', 0.9);
      st.useSalvage('wood');
      guy.prop = 'salvage'; guy.salvageId = 'wood';
      return true;
    }
    yield* walkTo(w.palm.x + (Math.random() < 0.5 ? -7 : 7));
    for (let i = 0; i < 2; i++) { yield* hold('crouch', 0.7); yield* hold('stand', 0.3); }
    guy.prop = 'twig';
    return false;
  }
  function* toFire(d) {
    const guy = G(), w = W();
    const side = guy.x < w.fire.x ? -1 : 1;
    yield* walkTo(w.fire.x + side * (d || 5));
    guy.face = -side;
    return side;
  }

  A.lightfire = function* () {
    const guy = G(), w = W(), F = w.fire, st = S();
    if (F.lit) return;
    try {
      yield* fetchKindling(false);
      const side = yield* toFire(5);
      yield* hold('kneel', 1, null, { a1s: 60 });
      guy.prop = null; guy.salvageId = null;
      FX().puff(w.fire.x, w.fire.y - 1, [150, 120, 90], 3);
      // The fire drill: a stick spun between his palms until it smokes; then he blows on the ember.
      const tries = 1 + (Math.random() < 0.4 ? 1 : 0) + (CW.env.wind > 0.5 ? 1 : 0);
      B.props.drill = { front: true, draw: () => { const x = Math.round(w.fire.x + side), y = w.fire.y; g.line(x, y - 1, x, y - 6, g.lit([150, 110, 70])); } };
      for (let i = 0; i < tries; i++) {
        yield* hold('kneel', rnd(3, 5), (t) => {
          guy.target.a1s = 70 + Math.sin(t * 22) * 12; guy.target.a1e = 30 + Math.sin(t * 22 + 1) * 14;
          guy.target.a2s = 60 - Math.sin(t * 22) * 12; guy.target.head = 24;
          if (Math.random() < 0.06 + t * 0.03) FX().smoke(w.fire.x, w.fire.y - 2, 1);
        });
        if (i < tries - 1) { say(pick(['COME ON...', 'HMPF', 'ALMOST', 'WET WOOD']), 1.4); yield* hold('kneel', 1.2, null, { lean: 40, head: 30 }); }
      }
      delete B.props.drill;
      yield* hold('kneel', 1.6, () => { guy.target.lean = 44; guy.target.head = 32; if (Math.random() < 0.3) FX().spark(w.fire.x, w.fire.y - 2); });
      F.lit = true; F.fuel = 1; F.banked = false;
      for (let i = 0; i < 6; i++) FX().spark(w.fire.x, w.fire.y - 3);
      const first = !!st.journal && !st.journal.entries.some((e) => e.k === 'fire');
      say(first ? 'FIRE!' : pick(['THERE WE GO', 'AAH', 'FIRE!', 'WARM']), 1.6);
      if (first) { JW('fire', 'Made fire with a stick and my bare hands. I am a genius.'); yield* hop(1.4); }
      else if (tries >= 3) JW('fire', pick(['The fire took ages to light tonight. Damp wood.', 'Rubbed sticks until my hands hurt before the fire caught.']));
      log('lit the fire' + (tries > 1 ? ` (${tries} tries)` : ''));
      yield* hold('warm', rnd(4, 7));
    } finally { delete B.props.drill; if (guy.prop === 'twig' || guy.prop === 'salvage') guy.prop = null; guy.salvageId = null; }
  };
  B.addCalm('lightfire', 3, (e) => (!W().fire.lit && e.dark > 0.35 && e.storm < 0.6 && !(e.rain > 0.1) && B.part(e) !== 'sleep' ? 60 : 0), 1);

  // More wood on a fire that burns low; in the morning, blowing the banked embers back to life.
  A.stoke = function* () {
    const guy = G(), w = W(), F = w.fire;
    try {
      const log_ = yield* fetchKindling(true);
      yield* toFire(5);
      yield* hold('crouch', 0.8, null, { a1s: 70 });
      guy.prop = null; guy.salvageId = null;
      for (let i = 0; i < 8; i++) FX().spark(w.fire.x + rnd(-2, 2), w.fire.y - 3);
      FX().smoke(w.fire.x, w.fire.y - 6, 2);
      if (!F.lit) { F.lit = true; F.fuel = 0; }
      F.fuel = Math.min(1.2, F.fuel + (log_ ? 0.8 : 0.5)); F.banked = false;
      yield* hold('warm', rnd(3, 6));
    } finally { if (guy.prop === 'twig' || guy.prop === 'salvage') guy.prop = null; guy.salvageId = null; }
  };
  B.addCalm('stoke', 2, (e) => { const F = W().fire; return F.lit && (F.banked || F.fuel < 0.45) && e.dark > 0.3 && e.storm < 0.6 && B.part(e) !== 'sleep' ? 8 : 0; }, 20);

  // ---- the logbook ------------------------------------------------------------------------------
  const wroteToday = () => !!S().journal && S().journal.wrote === JL.dayKey(CW.env.now);
  function thoughtCtx() {
    const st = S(), env = CW.env, homes_ = [], friendsOnly = [];
    for (const k of ['bird', 'turtle', 'fish']) {
      const p = st.pets && st.pets[k];
      if (!p) continue;
      if (p.home) homes_.push(petName(k)); else if (p.trust >= PL.KINDS[k].need) friendsOnly.push(petName(k));
    }
    return { entries: CW.journal.today(), female: CW.config.gender === 'female', beard: env.beard, smallIsland: W().R < 70, junk: W().junk.filter((j) => !j.burn).length, homes: homes_, friendsOnly, moon: env.moonPhase, rainy: env.storm > 0.3 || env.rain > 0.2 || CW.journal.has('weather', (e) => !!(e.d && e.d.rain)) };
  }
  function* writeLog(short) {
    const guy = G(), w = W(), st = S();
    if (CW.env.dark > 0.3 && w.fire.lit) yield* toFire(8);
    else { yield* walkTo(w.palm.x + 7); guy.face = 1; }
    guy.prop = 'book';
    try {
      say(pick(['DEAR LOG', 'DAY ' + JL.dayNo(st.journal, CW.env.now), 'NOW THEN']), 1.6);
      yield* hold('sit', short ? rnd(8, 12) : rnd(30, 55), (t) => {
        const pause = Math.sin(t * 0.7) > 0.75;
        guy.target.head = pause ? -6 : 20; guy.target.lean = pause ? -4 : 10;
        guy.target.a1s = 50 + (pause ? 0 : Math.sin(t * 16) * 5); guy.target.a1e = 60 + (pause ? 0 : Math.sin(t * 11) * 8);
        if (pause && Math.random() < 0.01) say(pick(['HM...', '...']), 1.2);
      });
      JW('thought', JL.thought(thoughtCtx(), Math.random));
      st.journal.wrote = JL.dayKey(CW.env.now); st.save();
      log('wrote in his logbook');
    } finally { if (guy.prop === 'book') guy.prop = null; }
    yield* hold('sit', 1.5, null, { head: -8 });
  }
  A.logbook = function* () { if (!wroteToday()) yield* writeLog(false); };
  B.addCalm('logbook', 2, (e) => {
    if (wroteToday() || e.storm > 0.5 || !S().journal) return 0;
    if (B.part(e) === 'evening') return 6;
    if (CW.config.dayNight === false && e.now.getHours() >= 19) return 6; // always day: after dinner
    return 0;
  }, 600);

  // ---- bed ------------------------------------------------------------------------------------
  // Where he lies: 'hut' (inside, hidden), 'hammock', 'sand' or 'up'.
  let bed = 'up';
  function bedPos() {
    const st = S();
    if (bed === 'hut') { const h = st.sites.hut; return { x: h.winX, y: h.winY - 4 }; }
    const J = G().joints();
    return { x: J.head[0], y: J.head[1] - 4 };
  }
  // Words from bed: in the hut they come out of the window.
  function sayInBed(text, life) {
    if (bed === 'hut') { const p = bedPos(); sfx(text, p.x, p.y - 8, life || 1.8, true); } else say(text, life || 1.8);
  }
  function dreamNow() {
    const p = bedPos();
    if (Math.random() < 0.3) {
      sfx(pick(['...MORE COCONUTS...', '...NOT THE BOOT...', '...FIVE MORE MINUTES...', '...MOM?...', '...BREAD...', '...SHIP AHOY...', '...BIG ONE...']), p.x, p.y - 8, 3, true);
      return;
    }
    N.dreamAt(p.x, p.y);
  }
  // Lie down and sleep until still() says otherwise. He stays in bed afterwards (getUp gets him out).
  function* lieDown(still) {
    const guy = G(), w = W(), st = S();
    // Dreams through the night: the first after 15–40 minutes, then every 50–90 minutes, counted from
    // the last one, so getting up and lying down again does not bring them sooner. And when you look in
    // on him (the desktop shows again), often one straight away (N.peek).
    let dreamAt = Math.max(nowS() + rnd(900, 2400), (N.lastDreamS || 0) + rnd(3000, 5400));
    const flavour = () => {
      if (N.peeked()) dreamAt = 0;
      if (nowS() > dreamAt) { dreamAt = nowS() + rnd(3000, 5400); N.lastDreamS = nowS(); dreamNow(); }
    };
    if (bed === 'up' && st.hutUsable()) {
      const h = st.sites.hut;
      yield* walkTo(() => st.sites.hut.x, { speed: 14 });
      st.doorOpen = 1.2;
      yield* hold('stand', 0.5);
      bed = 'hut';
      let z = 0;
      yield* wait(1e9, (t) => {
        guy.hidden = true; st.inside = true;
        if (t > z) { z = t + 2; FX().zzz(h.winX + 2, h.winY - 4); }
        flavour();
        if (!st.hutUsable()) return false;
        return still(t);
      });
      return;
    }
    if (bed === 'hut') {
      const h = st.sites.hut;
      let z = 0;
      yield* wait(1e9, (t) => {
        guy.hidden = true; st.inside = true;
        if (t > z) { z = t + 2; FX().zzz(h.winX + 2, h.winY - 4); }
        flavour();
        if (!st.hutUsable()) return false;
        return still(t);
      });
      return;
    }
    if (bed === 'up') {
      const hm = w.hammock;
      if (hm) { yield* walkTo(hm.mid + 6); guy.face = -1; guy.x = hm.mid + 4; bed = 'hammock'; }
      else { const side = guy.x < w.fire.x ? -1 : 1; yield* walkTo(w.fire.x + side * 10); guy.face = side; bed = 'sand'; }
    }
    guy.setPose('lie'); guy.eyesClosed = true;
    let z = 0;
    yield* wait(1e9, (t) => {
      guy.bed = bed === 'hammock' && w.hammock ? w.hammock.bedY || w.hammock.bed : null;
      guy.setPose('lie'); guy.eyesClosed = true;
      if (t > z) { z = t + 1.6; const J = guy.joints(); FX().zzz(J.head[0] + 1, J.head[1] - 4); }
      flavour();
      return still(t);
    });
  }
  // Lying awake (or sitting up in the hammock) for a moment, without getting out of bed.
  function* awakeInBed(secs, fn) {
    const guy = G();
    guy.eyesClosed = false;
    if (bed === 'hut') { yield* wait(secs, fn); return; }
    yield* wait(secs, (t, dt) => { guy.setPose(t > 0.6 ? 'sit' : 'lie', t > 0.6 ? { head: -4 } : null); return fn ? fn(t, dt) : undefined; });
    guy.setPose('lie');
  }
  function* getUp() {
    const guy = G(), st = S();
    guy.eyesClosed = false;
    if (bed === 'hut') {
      st.doorOpen = 1.2; guy.hidden = false; st.inside = false;
      guy.x = st.sites.hut.x;
      yield* hold('stand', 0.6);
    } else if (bed !== 'up') {
      yield* hold('lie', 0.5);
      guy.bed = null;
      yield* hold('sit', 1, null, { head: -6 });
    }
    bed = 'up';
  }

  // ---- what wakes him -------------------------------------------------------------------------
  const EVENTS = {
    crab: { w: () => 3, run: function* (t0) {
      const guy = G(), w = W(), side = Math.random() < 0.5 ? -1 : 1;
      const x0 = side < 0 ? w.shoreL + rnd(6, 16) : w.shoreR - rnd(6, 16);
      sfx('CLICK CLICK', x0, w.groundY(x0) - 10);
      yield* awakeInBed(2, null);
      sayInBed('?', 1.2);
      yield* getUp();
      guy.prop = 'torch';
      yield* walkTo(x0 - side * 10, { speed: 12 });
      guy.face = side;
      const crab = { x: x0, y: w.groundY(x0) };
      B.props.crab = { draw: () => CW.food.icon('crab', Math.round(crab.x) - 2, Math.round(crab.y) - 2) };
      try { yield* hold('crouch', 2.5, (t, dt) => { crab.x += side * 9 * dt; crab.y = Math.min(w.wl + 2, w.groundY(crab.x)); }, { a1s: 40 }); } finally { delete B.props.crab; }
      say(pick(['JUST A CRAB', 'SHOO', 'NIGHT CRAB']), 1.6);
      yield* hold('stand', 1.6);
      JW('night', `Woke up at ${t0} to a clicking sound on the beach. Went to look with a torch. Just a crab.`, { ev: 'crab' });
    } },
    coconut: { w: () => (W().coconuts > 0 ? 2 : 0), run: function* (t0) {
      const guy = G(), w = W(), px = w.palm.x + Math.round(rnd(-3, 6));
      sfx('THUD!', px, w.palm.y - 14);
      FX().puff(px, w.groundY(px), [200, 180, 130], 4);
      const nut = { x: px, y: w.groundY(px) };
      B.props.nut = { draw: () => g.disc(nut.x, nut.y - 1, 1, g.lit([104, 70, 40])) };
      try {
        yield* awakeInBed(1.5, null);
        sayInBed('!', 1.2);
        yield* getUp();
        guy.prop = 'torch';
        yield* walkTo(px - 5); guy.face = 1;
        yield* hold('stand', 1.5, null, { head: -24 });
        yield* hold('crouch', 0.8);
      } finally { delete B.props.nut; }
      say(pick(['BREAKFAST', 'ALMOST HIT ME', 'THANKS PALM']), 1.6);
      yield* hold('stand', 1.6);
      JW('night', `A coconut fell out of the palm at ${t0}. THUD. Nearly jumped out of my skin. Breakfast, though.`, { ev: 'coconut' });
    } },
    splash: { w: () => 2, run: function* (t0) {
      const guy = G(), w = W(), side = Math.random() < 0.5 ? -1 : 1;
      const x0 = side < 0 ? w.shoreL - rnd(8, 20) : w.shoreR + rnd(8, 20);
      sfx('SPLASH', x0, w.wl - 10); FX().splash(x0, Math.round(w.wl), 6);
      yield* awakeInBed(2, null);
      sayInBed('?', 1.2);
      yield* getUp();
      guy.prop = 'torch';
      yield* walkTo(side < 0 ? w.shoreL + 3 : w.shoreR - 3); guy.face = side;
      yield* hold('stand', rnd(3, 5), null, { head: 8 });
      const r = Math.random();
      let what = null;
      if (r < 0.35) { CW.sea.fishJump = { x: x0 + side * 6, y: Math.round(w.wl) + 2, t: 0, dir: -side }; say('A FISH!', 1.4); what = 'A big fish, jumping. Tried to remember where, for tomorrow.'; }
      else if (r < 0.55 && homes().includes('turtle')) { say(PL.KINDS.turtle.pet + '?', 1.4); what = `It was ${petName('turtle')}, out for a night swim.`; }
      else say(pick(['HELLO?', '...', 'WHO IS THERE?']), 1.6);
      yield* hold('stand', 2);
      JW('night', `Something splashed in the water at ${t0}. ` + (what || 'Stood at the edge with my torch for ages. Never found out what it was.'), { ev: 'splash' });
    } },
    ship: { w: () => (CW.env.storm < 0.3 && !CW.sea.ship ? 0.8 : 0), run: function* (t0) {
      const guy = G(), w = W(), gw = CW.gfx.W, dir = Math.random() < 0.5 ? 1 : -1;
      const s = CW.sea.spawnShip(dir);
      s.x = dir > 0 ? gw * 0.14 : gw * 0.86;
      sfx('HOOOONK', Math.round(s.x), CW.world.horizonY - 14, 2.6);
      yield* awakeInBed(1.2, null);
      sayInBed('!!', 1);
      yield* getUp();
      guy.prop = 'torch';
      yield* walkTo(() => (s.x < guy.x ? w.shoreL + 2 : w.shoreR - 2), { speed: 24 });
      let k = 0;
      yield* wait(70, (t) => {
        if (CW.sea.ship !== s || s.x < gw * 0.08 || s.x > gw * 0.92) return false;
        guy.face = s.x < guy.x ? -1 : 1;
        guy.hop = Math.max(0, Math.sin(t * 9)) * 3;
        guy.setPose('cheer', { a1s: 150 + Math.sin(t * 12) * 25, a2s: 140 });
        if (t > k) { k = t + 3; say(pick(['HEY!', 'HERE!', 'HELP!', 'OVER HERE!']), 2); }
      });
      guy.hop = 0;
      yield* hold('slump', 5);
      say('...', 2);
      yield* hold('slump', 2);
      JW('night', `A ship's horn woke me at ${t0}. Ran to the beach with a torch and waved like mad. Its lights just kept going.`, { ev: 'ship' });
    } },
    thunder: { w: () => (CW.env.storm < 0.3 ? 1 : 0), run: function* (t0) {
      const w = W(), gw = CW.gfx.W;
      N.flashX = Math.round(Math.random() < 0.5 ? rnd(gw * 0.08, w.cx - w.visHalf - 30) : rnd(w.cx + w.visHalf + 30, gw * 0.92));
      N.flash = 1;
      yield* awakeInBed(1.6, null);
      sfx('RUMBLE', N.flashX, CW.world.horizonY - 20, 2.4);
      yield* awakeInBed(2, null);
      N.flash = 0.8;
      yield* awakeInBed(3, null);
      sayInBed(pick(['FAR AWAY', 'NOT HERE', 'GO AWAY STORM']), 1.6);
      yield* awakeInBed(2, null);
      JW('night', `Thunder far out at sea at ${t0}. Watched the flashes for a while. It passed us by.`, { ev: 'thunder' });
    } },
    cantsleep: { w: () => 2.5, run: function* (t0) {
      const guy = G(), w = W(), F = w.fire;
      if (bed !== 'hut') for (let i = 0; i < 2; i++) { guy.face = -guy.face; yield* awakeInBed(1.4, null); }
      sayInBed('CANT SLEEP', 1.6);
      yield* getUp();
      yield* toFire(7);
      yield* hold('crouch', 1.2, null, { a1s: 70 });
      for (let i = 0; i < 6; i++) FX().spark(w.fire.x + rnd(-2, 2), w.fire.y - 3);
      if (!F.lit) { F.lit = true; F.fuel = 0; }
      F.fuel = Math.min(1.2, F.fuel + 0.4); F.banked = false;
      const env = CW.env, full = env.moon && env.moon.alt > 8 && Math.abs(env.moonPhase - 0.5) < 0.06;
      yield* hold('warm', rnd(40, 90), (t) => { if (t > 20 && t < 21 && full) { guy.target.head = -26; } });
      if (full) { say('FULL MOON', 1.6); yield* hold('sit', 3, null, { head: -26 }); }
      say('YAAAWN', 1.6);
      yield* hold('stand', 1.6, null, { a1s: 150, a1e: 150, head: -12 });
      F.banked = true;
      JW('night', `Could not sleep. Got up at ${t0} and sat by the fire for a while.` + (full ? ' The moon was full; you could see every shell on the beach.' : ''), { ev: 'cantsleep' });
    } },
    nightmare: { w: () => 1.2, run: function* (t0) {
      const guy = G(), p = bedPos();
      N.dreamAt(p.x, p.y, 'shark');
      yield* awakeInBed(3.6, null);
      if (bed !== 'hut') { guy.hop = 2; }
      sayInBed('!', 1);
      yield* awakeInBed(1.4, null);
      guy.hop = 0;
      sayInBed('JUST A DREAM', 1.8);
      yield* awakeInBed(2.4, null);
      JW('night', `Dreamt a shark was chasing my raft. Woke up at ${t0} with my heart pounding.`, { ev: 'nightmare' });
    } },
    pet: { w: () => (homes().length ? 2 : 0), run: function* (t0) {
      const k = pick(homes()), P = PT(), name = petName(k);
      if (k === 'bird') { const h = P.birdhouse(); sfx('SQUAWK!', h.x, h.y - 10); }
      else if (k === 'turtle') { const r = P.turtleRaft(); sfx('SPLASH', r.x, r.y - 10); FX().splash(r.x, r.y + 1, 4); }
      else { const pl = P.pool(); sfx('BLUB BLUB', (pl.x0 + pl.x1) / 2, pl.y - 10); FX().splash((pl.x0 + pl.x1) / 2, pl.y, 3); }
      yield* awakeInBed(1.4, null);
      sayInBed(k === 'bird' ? 'SHH ' + PL.KINDS[k].pet : 'GO TO SLEEP ' + PL.KINDS[k].pet, 1.8);
      yield* awakeInBed(2.4, null);
      if (k === 'bird' && Math.random() < 0.6) P.say('SHH!', 1.4);
      yield* awakeInBed(1.6, null);
      JW('night', k === 'bird' ? `${name} squawked in the middle of the night (${t0}). Told him to hush. He told me to hush back.`
        : k === 'turtle' ? `Heard ${name} splashing around at ${t0}. Turtles keep strange hours.` : `${name} was blowing bubbles at ${t0}. Loudly.`, { ev: 'pet', kind: k });
    } },
    stars: { w: () => (CW.env.storm < 0.2 && CW.env.dark > 0.7 ? 1.2 : 0), run: function* (t0) {
      const guy = G(), w = W();
      sayInBed('...', 1.2);
      yield* getUp();
      yield* walkTo(w.cx + rnd(-0.3, 0.3) * w.visHalf);
      yield* hold('lie', rnd(30, 50), (t) => { if (t > 12 && t < 12.2) CW.sky.shoot(); }, { a1s: 172, a2s: 168 });
      yield* hold('sit', 1.2);
      say('A WISH', 1.6);
      yield* hold('sit', 2, null, { head: -20 });
      JW('night', `Woke up at ${t0} and could not get back to sleep, so I lay on the beach and watched the stars. Saw a shooting star. Made a wish.`, { ev: 'stars' });
    } },
    snack: { w: () => (snackItems().length ? 1.2 : 0), run: function* (t0) {
      const guy = G(), w = W(), st = S(), it = pick(snackItems());
      sayInBed('HUNGRY', 1.4);
      yield* getUp();
      guy.prop = 'torch';
      yield* walkTo(w.fire.x + (w.cx > w.fire.x ? 18 : -18));
      yield* hold('crouch', 1);
      if (it === 'coconut') { w.coconuts = Math.max(0, w.coconuts - 1); w.persist(); }
      else { st.pantry = CW.foodLogic.consume({ needs: { [it]: 1 } }, st.pantry); st.save(); }
      guy.prop = it === 'coconut' ? 'coconut' : it === 'corn' ? 'corn' : 'fruit';
      yield* hold('sit', 5, (t) => { guy.target.a1s = 110 + Math.sin(t * 5) * 14; guy.target.a1e = 110; guy.target.head = Math.sin(t * 7) * 4; });
      guy.prop = null;
      say('MM', 1.2);
      yield* hold('sit', 1.5);
      const what = { tomato: 'a tomato', pineapple: 'a piece of pineapple', corn: 'a cob of corn', coconut: 'a whole coconut' }[it];
      const hr = CW.env.now.getHours();
      JW('night', `${hr >= 22 || hr < 2 ? 'Midnight snack' : 'Woke up hungry, so: a snack'} at ${t0}: ${what}. Nobody saw.`, { ev: 'snack' });
    } },
  };
  function snackItems() {
    const st = S(), out = ['tomato', 'pineapple', 'corn'].filter((k) => (st.pantry[k] | 0) > 0);
    if (W().coconuts > 0) out.push('coconut');
    return out;
  }
  function pickEvent() {
    const ks = Object.keys(EVENTS), ws = ks.map((k) => { try { return Math.max(0, EVENTS[k].w()); } catch (e) { return 0; } });
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ks.length; i++) if ((r -= ws[i]) <= 0 && ws[i] > 0) return ks[i];
    return 'cantsleep';
  }
  // Preview: ?night=crab (that one, soon after he falls asleep).
  const forced = () => (CW.stats.q ? CW.stats.q.get('night') : null);

  // Tonight's wake-ups: none, one or two, somewhere in the night.
  function planNight() {
    const env = CW.env, cfg = CW.config, now = nowS();
    const h = env.now.getHours() + env.now.getMinutes() / 60;
    const wake = Number.isFinite(env.wakeH) ? Math.min(cfg.sleepTo + 1.5, Math.max(cfg.sleepTo, env.wakeH)) : cfg.sleepTo;
    let left = wake - h;
    if (left < 0) left += 24;
    const f = forced();
    if (f && EVENTS[f]) return [{ after: 8, kind: f }]; // preview: 8 s after he falls asleep
    // Only on a real night's sleep (not the last hour before getting up).
    const n = left < 2.5 ? 0 : Math.random() < 0.2 ? 0 : Math.random() < 0.7 ? 1 : 2;
    const out = [];
    for (let i = 0; i < n; i++) out.push({ at: now + (0.6 + Math.random() * Math.max(0.3, left - 1.4)) * 3600, kind: null });
    return out.sort((a, b) => a.at - b.at);
  }

  // ---- going to bed, the night, the morning -----------------------------------------------------
  function* bedtime() {
    const guy = G(), w = W(), F = w.fire;
    if (!wroteToday() && S().journal) yield* writeLog(true);
    if (F.lit && !F.banked) {
      yield* toFire(5);
      yield* hold('crouch', 2.2, (t) => { guy.target.a1s = 70 + Math.sin(t * 6) * 10; if (Math.random() < 0.1) FX().smoke(w.fire.x, w.fire.y - 3, 1); });
      F.banked = true; F.fuel = Math.max(F.fuel, 0.9);
      say(pick(['NIGHT FIRE', 'KEEP WARM', 'EMBERS']), 1.4);
      yield* hold('stand', 1.2);
    }
    for (const k of homes()) {
      say('NIGHT ' + PL.KINDS[k].pet, 1.4);
      yield* hold('stand', 1.4, null, { head: k === 'bird' ? -18 : 8 });
      if (k === 'bird' && Math.random() < 0.6) PT().say('NIGHT!', 1.4, 0.4);
    }
    say(pick(['YAAAWN', 'BEDTIME', 'ZZZ...']), 1.6);
    yield* hold('stand', 1.6, null, { a1s: 150, a1e: 150, head: -12 });
  }
  const DREAMT = { rescue: 'a ship that stopped for me. They had biscuits', feast: 'a feast. Roast chicken, cake, the lot', bigfish: 'a fish as big as the island', home: 'home. The kettle was on', flying: 'flying. I just flapped my arms and off I went', treasure: 'a mountain of gold coins', snow: 'snow. Real snow, and a snowman' };
  N.dreamText = (d) => (String(d).startsWith('pet:') ? petName(d.slice(4)) : DREAMT[d] || 'nothing at all');
  function* morning() {
    const guy = G();
    const wasHut = bed === 'hut';
    yield* getUp();
    if (wasHut) yield* hold('stand', 0.6, null, { head: -6 });
    say(pick(['YAAAWN', 'MORNING!', 'GOOD MORNING', 'NEW DAY']), 1.8);
    yield* hold('cheer', 1.6, null, { lean: -8 });
    yield* hold('scratch', 1.2, (t) => { guy.target.a1e = 150 + Math.sin(t * 14) * 12; });
    const h = homes();
    if (h.length) {
      const k = pick(h);
      say('MORNING ' + PL.KINDS[k].pet, 1.6);
      yield* hold('stand', 1.6, (t) => { guy.target.a1s = 160; guy.target.a1e = 20 + Math.sin(t * 10) * 25; });
      if (k === 'bird' && Math.random() < 0.5) PT().say('MORNING!', 1.4, 0.3);
    }
    const d = N.lastDream;
    if (d && Math.random() < 0.35) JW('night', 'Dreamt about ' + N.dreamText(d) + '.', { ev: 'dream' });
    N.lastDream = null;
    yield* hold('stand', 0.6);
  }

  const sinceBedtime = () => { const h = CW.env.now.getHours() + CW.env.now.getMinutes() / 60; let d = h - CW.map.bedtime(CW.env.now, CW.config); if (d < 0) d += 24; return d; };

  A.sleep = function* (data, p) {
    const guy = G(), st = S();
    p = p || {};
    bed = 'up';
    try {
      if (!p.inBed) {
        if (sinceBedtime() < 0.75) yield* bedtime(); // not when he only just got here at 3 in the morning
        p.inBed = true;
      }
      if (!p.plan) p.plan = planNight();
      while (asleepTime()) {
        const next = p.plan.find((e) => !e.done);
        yield* lieDown((t) => asleepTime() && (!next || (next.after != null ? t < next.after : nowS() < next.at)));
        if (!asleepTime()) break;
        if (next) {
          next.done = true;
          const kind = next.kind || pickEvent(), t0 = clock();
          log('night: ' + kind);
          try { yield* EVENTS[kind].run(t0); } finally { delete B.props.crab; delete B.props.nut; guy.hop = 0; if (guy.prop === 'torch' || guy.prop === 'fruit' || guy.prop === 'coconut' || guy.prop === 'corn') guy.prop = null; }
        }
      }
      yield* morning();
    } finally {
      guy.hidden = false; st.inside = false; guy.eyesClosed = false; guy.bed = null; guy.hop = 0;
      if (guy.prop === 'torch') guy.prop = null;
      bed = 'up';
    }
  };
})();
