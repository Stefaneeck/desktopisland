// The castaway: a small pixel puppet (joint angles -> pixels), with beard stages, bandana or Santa hat.
window.CW = window.CW || {};
CW.guy = (function () {
  const g = CW.gfx;
  const RAD = Math.PI / 180;

  // Angles in degrees. Limbs: 0 = hanging down, + = swung forward. Knees bend backward, elbows forward.
  const P = {
    stand: { lean: 0, head: 0, a1s: 6, a1e: 10, a2s: -6, a2e: 10, l1h: 3, l1k: 0, l2h: -3, l2k: 0, hipY: 0, rot: 0 },
    sit: { lean: -6, head: 6, a1s: 32, a1e: 34, a2s: 18, a2e: 30, l1h: 84, l1k: 54, l2h: 76, l2k: 46, hipY: 6, rot: 0 },
    hug: { lean: 14, head: 12, a1s: 62, a1e: 16, a2s: 54, a2e: 18, l1h: 122, l1k: 132, l2h: 116, l2k: 126, hipY: 6, rot: 0 },
    kneel: { lean: 34, head: 22, a1s: 70, a1e: 20, a2s: 52, a2e: 22, l1h: 28, l1k: 112, l2h: 22, l2k: 104, hipY: 3, rot: 0 },
    crouch: { lean: 42, head: 18, a1s: 74, a1e: 10, a2s: 58, a2e: 12, l1h: 82, l1k: 112, l2h: 66, l2k: 100, hipY: 4, rot: 0 },
    lie: { lean: 0, head: 0, a1s: 172, a1e: 128, a2s: 168, a2e: 126, l1h: 40, l1k: 64, l2h: 4, l2k: 0, hipY: 5, rot: -90 },
    sunbathe: { lean: 0, head: 0, a1s: 10, a1e: 6, a2s: -10, a2e: 6, l1h: 4, l1k: 0, l2h: -2, l2k: 0, hipY: 5, rot: -90 },
    cheer: { lean: -4, head: -10, a1s: 166, a1e: 10, a2s: 160, a2e: 10, l1h: 6, l1k: 0, l2h: -6, l2k: 0, hipY: 0, rot: 0 },
    push: { lean: 22, head: 6, a1s: 84, a1e: 6, a2s: 78, a2e: 8, l1h: 18, l1k: 6, l2h: -26, l2k: 4, hipY: 1, rot: 0 },
    drink: { lean: -8, head: -28, a1s: 128, a1e: 104, a2s: 20, a2e: 20, l1h: 84, l1k: 54, l2h: 76, l2k: 46, hipY: 6, rot: 0 },
    read: { lean: 4, head: 16, a1s: 64, a1e: 62, a2s: 58, a2e: 66, l1h: 3, l1k: 0, l2h: -3, l2k: 0, hipY: 0, rot: 0 },
    fish: { lean: -2, head: 4, a1s: 70, a1e: 14, a2s: 50, a2e: 30, l1h: 84, l1k: 54, l2h: 76, l2k: 46, hipY: 6, rot: 0 },
    slump: { lean: 28, head: 34, a1s: 26, a1e: 10, a2s: 20, a2e: 10, l1h: 84, l1k: 60, l2h: 76, l2k: 52, hipY: 6, rot: 0 },
    warm: { lean: 10, head: 4, a1s: 80, a1e: 6, a2s: 72, a2e: 8, l1h: 84, l1k: 54, l2h: 76, l2k: 46, hipY: 6, rot: 0 },
    shave: { lean: 0, head: -12, a1s: 118, a1e: 120, a2s: 20, a2e: 30, l1h: 84, l1k: 54, l2h: 76, l2k: 46, hipY: 6, rot: 0 },
    scratch: { lean: 0, head: 8, a1s: 150, a1e: 150, a2s: -6, a2e: 10, l1h: 3, l1k: 0, l2h: -3, l2k: 0, hipY: 0, rot: 0 },
    carry: { lean: 0, head: -4, a1s: 168, a1e: 12, a2s: 164, a2e: 14, l1h: 3, l1k: 0, l2h: -3, l2k: 0, hipY: 0, rot: 0 },
    // Rotated forward: head leads, just above the water line.
    swim: { lean: 0, head: -50, a1s: 170, a1e: 10, a2s: 130, a2e: 20, l1h: 10, l1k: 20, l2h: -10, l2k: 10, hipY: 3, rot: 80 },
  };

  const COL = {
    skin: [226, 172, 124], skinDk: [186, 134, 94], shorts: [54, 90, 156], shortsDk: [38, 64, 118],
    hair: [70, 46, 30], band: [204, 42, 40], bandDk: [150, 28, 30], eye: [30, 22, 22], beard: [98, 68, 44], beardOld: [150, 140, 132],
    hat: [206, 36, 40], hatW: [244, 244, 240], shades: [24, 24, 34], rod: [128, 92, 54], line: [230, 230, 230],
  };

  const guy = {
    x: 0, face: 1, pose: { ...P.stand }, target: { ...P.stand }, rate: 10,
    beardOverride: null, wear: {}, prop: null, bobber: null, bed: null, eyesClosed: false, mouth: false,
    walkPh: 0, jitter: 0, blinkT: 3, rodA: 40, hop: 0, lookUp: false,
    // hidden: inside the hut. free: may leave the sand (raft, swimming). catch: the fish in his hands.
    // dish: what he is cooking or eating {id, fish, cook}.
    hidden: false, free: false, swim: false, catch: null, dish: null, salvageId: null,
  };
  guy.P = P;

  guy.init = function () { guy.x = CW.world.palm.x + 16; };

  guy.setPose = function (name, over) { guy.target = Object.assign({}, typeof name === 'string' ? P[name] : name, over || {}); };
  guy.snap = function () { guy.pose = { ...guy.target }; };

  guy.walkStep = function (dt, dir, speed, carry) {
    guy.face = dir;
    guy.x += dir * speed * dt;
    guy.walkPh += dt * speed * 0.6;
    const s = Math.sin(guy.walkPh), c = Math.cos(guy.walkPh);
    const t = carry ? { ...P.carry } : { ...P.stand };
    t.l1h = s * 26; t.l2h = -s * 26;
    t.l1k = Math.max(0, -c) * 34; t.l2k = Math.max(0, c) * 34;
    if (!carry) { t.a1s = -s * 22; t.a2s = s * 22; t.a1e = 14; t.a2e = 14; }
    t.lean = 4;
    t.hipY = -Math.abs(c) * 0.8 + 0.4;
    guy.target = t;
    guy.rate = 30;
  };

  guy.update = function (dt, env) {
    const k = 1 - Math.exp(-dt * guy.rate);
    for (const key in guy.target) guy.pose[key] += (guy.target[key] - guy.pose[key]) * k;
    guy.rate += (10 - guy.rate) * Math.min(1, dt * 4);
    guy.blinkT -= dt;
    if (guy.blinkT < -0.15) guy.blinkT = 2 + Math.random() * 4;
    if (!guy.free) guy.x = Math.max(CW.world.shoreL, Math.min(CW.world.shoreR, guy.x));
  };

  // Rig: local coordinates, x forward, y down, feet at 0.
  function rig(p) {
    const hip = [0, -8 + p.hipY];
    const up = (a) => [Math.sin(a * RAD), -Math.cos(a * RAD)];
    const dn = (a) => [Math.sin(a * RAD), Math.cos(a * RAD)];
    const add = (a, v, l) => [a[0] + v[0] * l, a[1] + v[1] * l];
    const neck = add(hip, up(p.lean), 7);
    const sh = add(hip, up(p.lean), 6);
    const head = add(neck, up(p.lean + p.head * 0.5), 3);
    const arm = (s, e) => { const el = add(sh, dn(s + p.lean), 3.5); return [el, add(el, dn(s + e + p.lean), 3.5)]; };
    const leg = (h, kk) => { const kn = add(hip, dn(h), 4); const ft = add(kn, dn(h - kk), 4); return [kn, ft]; };
    const [e1, h1] = arm(p.a1s, p.a1e);
    const [e2, h2] = arm(p.a2s, p.a2e);
    const [k1, f1] = leg(p.l1h, p.l1k);
    const [k2, f2] = leg(p.l2h, p.l2k);
    const J = { hip, neck, sh, head, e1, h1, e2, h2, k1, f1, k2, f2 };
    if (p.rot) {
      const c = Math.cos(p.rot * RAD), s = Math.sin(p.rot * RAD);
      for (const key in J) {
        const v = J[key], dx = v[0] - hip[0], dy = v[1] - hip[1];
        J[key] = [hip[0] + dx * c - dy * s, hip[1] + dx * s + dy * c];
      }
    }
    return J;
  }

  guy.joints = function () {
    const J = rig(guy.pose);
    const ox = guy.x + (guy.jitter ? (Math.random() - 0.5) * guy.jitter : 0);
    const oy = (guy.bed != null ? guy.bed : CW.world.groundY(guy.x)) - guy.hop;
    const W = {};
    for (const k in J) W[k] = [ox + J[k][0] * guy.face, oy + J[k][1]];
    return W;
  };

  // Head sprite facing right, 6x6, origin = head centre.
  const HEAD = ['.hhhh.', 'hbbbbb', 'hsssEs', 'hssssn', '.ssssM', '..sss.'];
  const BEARD = [
    [],
    [[3, 4, 's'], [5, 4, 's'], [4, 5, 's']],
    [[1, 3, 'b'], [2, 4, 'b'], [3, 4, 'b'], [4, 4, 'b'], [5, 4, 'b'], [3, 5, 'b'], [4, 5, 'b']],
    [[1, 3, 'b'], [2, 4, 'b'], [3, 4, 'b'], [4, 4, 'b'], [5, 4, 'b'], [2, 5, 'b'], [3, 5, 'b'], [4, 5, 'b'], [5, 5, 'b'], [3, 6, 'b'], [4, 6, 'b']],
  ];
  function beardPixels(stage) {
    if (stage <= 3) return BEARD[stage];
    const px = BEARD[3].slice();
    const len = stage === 4 ? 4 : 8;
    for (let j = 0; j < len; j++) {
      const w = j < len - 2 ? 3 : 2;
      for (let i = 0; i < w; i++) px.push([3 + i - (j > len - 3 ? -1 : 0), 7 + j, 'b']);
    }
    return px;
  }

  function drawHead(cx, cy, env, quarter) {
    const f = guy.face;
    const pal = {
      h: g.lit(COL.hair), b: g.lit(COL.band), s: g.lit(COL.skin), n: g.lit(COL.skin),
      E: g.lit(guy.eyesClosed || guy.blinkT < 0 ? COL.skinDk : COL.eye), M: g.lit(guy.mouth ? COL.eye : COL.skin),
    };
    // Her: his head with a pink band, hair to the nape and a ponytail (below).
    const fem = CW.config.gender === 'female', SPR = HEAD;
    if (fem) pal.b = g.lit([228, 92, 140]);
    const put = (i, j, c) => {
      // i,j in sprite space (facing right). Rotate by quarter turns (lying down), then mirror for facing.
      let dx = i - 2.5, dy = j - 2.5;
      if (quarter === -1) { const t = dx; dx = dy; dy = -t; }
      else if (quarter === 1) { const t = dx; dx = -dy; dy = t; }
      g.px(Math.round(cx + dx * f - 0.5), Math.round(cy + dy), c);
    };
    // A treasure on his head (captain's hat, crown) beats the season's hat.
    // Clothes he found (cap, straw hat, woolly hat) beat Santa's; a treasure beats those, just for its moment.
    const hat = guy.hat, cloth = hat ? null : (guy.wear || {}).head, santa = env.season.santa && !hat && !cloth;
    const CAP = [40, 110, 200], STRAW = [226, 196, 120], WOOL = [200, 50, 60], CUFF = [240, 240, 236];
    const NAVY = [28, 36, 70], GOLD = [246, 204, 60];
    for (let j = 0; j < SPR.length; j++) for (let i = 0; i < SPR[j].length; i++) {
      const ch = SPR[j][i];
      if (ch === '.') continue;
      if (hat && ch === 'b') { put(i, j, g.lit(hat === 'crown' ? GOLD : NAVY)); continue; }
      if (cloth && ch === 'b') { put(i, j, g.lit(cloth === 'cap' ? CAP : cloth === 'strawhat' ? STRAW : CUFF)); continue; }
      if (santa && ch === 'b') { put(i, j, g.lit(COL.hatW)); continue; }
      put(i, j, pal[ch]);
    }
    put(6, 3, pal.s); // nose
    if ((guy.wear || {}).face === 'heartshades' && !guy.eyesClosed) { const p = g.lit([240, 80, 140]); put(3, 2, p); put(4, 2, g.lit([170, 50, 100])); put(5, 2, p); put(5, 1, p); }
    else if (env.season.shades && !guy.eyesClosed) { put(3, 2, g.lit(COL.shades)); put(4, 2, g.lit(COL.shades)); put(5, 2, g.lit(COL.shades)); }
    // Beard.
    const stage = guy.beardOverride != null ? guy.beardOverride : env.beard;
    const bc = g.lit(stage >= 5 ? g.mix(COL.beard, COL.beardOld, 0.35) : COL.beard);
    const stub = g.lit(g.mix(COL.skin, COL.beard, 0.55));
    if (fem) {
      // No beard: hair to the nape, and a ponytail from the band that grows a little with the days
      // (cut after a restart) and sways in the wind.
      put(0, 4, pal.h);
      const tail = 3 + Math.floor(stage / 2), sway = Math.sin(env.t * (5 + env.wind * 10)) > 0.4 ? 1 : 0;
      for (let k = 0; k < tail; k++) put(k === 0 ? -1 : -2 - (k > 1 ? sway : 0), 1 + k, pal.h);
    } else {
      for (const [i, j, k] of beardPixels(stage)) put(i, j, k === 's' ? stub : bc);
      if (stage >= 2 && guy.mouth) put(5, 4, pal.E);
    }
    // Headgear.
    const flutter = Math.sin(env.t * (6 + env.wind * 12)) > 0 ? 1 : 0;
    if (hat === 'captain') {
      const n = g.lit(NAVY), wt = g.lit([236, 236, 232]);
      for (let i = 0; i < 6; i++) { put(i, 0, n); put(i, -1, wt); }
      put(3, 0, g.lit([236, 196, 70])); put(6, 1, n); put(7, 1, n);
    } else if (hat === 'crown') {
      const y = g.lit(GOLD);
      for (let i = 0; i < 6; i++) put(i, 0, y);
      put(0, -1, y); put(2, -1, y); put(5, -1, y); put(2, -2, y);
      put(1, 0, g.lit([214, 40, 60])); put(4, 0, g.lit([60, 120, 220]));
    } else if (cloth === 'cap') {
      const b = g.lit(CAP), d = g.lit([28, 74, 140]);
      for (let i = 0; i < 6; i++) put(i, 0, b);
      for (let i = 1; i < 5; i++) put(i, -1, b);
      put(6, 1, d); put(7, 1, d);
    } else if (cloth === 'strawhat') {
      const st = g.lit(STRAW), dk = g.lit([190, 158, 90]), r = g.lit([180, 50, 40]);
      for (let i = -2; i < 9; i++) put(i, 1, i < 0 || i > 6 ? dk : st);
      for (let i = 0; i < 6; i++) put(i, 0, r);
      for (let i = 1; i < 5; i++) { put(i, -1, st); put(i, -2, i === 1 || i === 4 ? dk : st); }
    } else if (cloth === 'beanie') {
      const r = g.lit(WOOL), w = g.lit(CUFF);
      for (let i = 0; i < 6; i++) put(i, 0, r);
      for (let i = 1; i < 5; i++) put(i, -1, r);
      put(2, -2, w); put(3, -2, w);
    } else if (env.season.easterSunday && !hat) {
      // Easter Sunday: bunny ears folded from palm leaves (the band stays on).
      const l = g.lit([96, 170, 70]), d = g.lit([60, 124, 50]);
      for (const i of [1, 3]) { put(i, 0, d); put(i, -1, l); put(i, -2, l); put(i, -3, d); }
      if (!fem) { put(-1, 1, g.lit(COL.bandDk)); put(-2, 1, g.lit(COL.band)); }
    } else if (santa) {
      const r = g.lit(COL.hat), w = g.lit(COL.hatW);
      for (let i = 0; i < 6; i++) put(i, 0, r);
      for (let i = 1; i < 5; i++) put(i, -1, r);
      put(1, -2, r); put(2, -2, r); put(0, -2, r);
      put(-1, -1 + flutter, r); put(-2, 0 + flutter, w);
    } else if (fem) {
      // (the ponytail stands in for the band's tails)
    } else {
      put(-1, 1, g.lit(COL.bandDk)); put(-2, 1 + flutter, g.lit(COL.band)); put(-2, 2, g.lit(COL.bandDk));
    }
  }

  function limb(a, b, c, w) { g.line(a[0], a[1], b[0], b[1], c, w); }

  guy.draw = function (env) {
    if (guy.hidden) {
      // Inside the hut: his speech bubble comes from the window.
      const h = CW.structures.sites.hut;
      guy.headTop = [h.winX, h.winY - 3];
      CW.fx.drawBubble(h.winX, h.winY - 4);
      return;
    }
    const J = guy.joints();
    const fem = CW.config.gender === 'female';
    const skin = g.lit(COL.skin), skinDk = g.lit(COL.skinDk), sh = g.lit(COL.shorts), shDk = g.lit(COL.shortsDk);
    const rot = Math.abs(guy.pose.rot) > 45;
    // A shirt he found: torso colour by pattern, short sleeves.
    // Her own top, when she has found nothing to wear: a coral tank top (no sleeves).
    const wear = guy.wear || {}, top = wear.top || (fem ? 'tank' : null);
    const TOPS = { tshirt: [236, 236, 230], hawaii: [214, 60, 50], stripes: [236, 236, 230], tank: [238, 110, 100] };
    const shirt = (s, o) => {
      const i = Math.floor(s), j = Math.round(o * 2);
      let c = TOPS[top];
      if (top === 'stripes' && i % 2) c = [40, 50, 110];
      if (top === 'hawaii' && (i * 2 + j * 3 + 20) % 5 === 0) c = [250, 214, 60];
      return g.lit(o < -1 ? g.mix(c, [0, 0, 0], 0.22) : c);
    };
    const sleeve = top && top !== 'tank' ? (top === 'stripes' ? [40, 50, 110] : TOPS[top]) : null;
    const halfway = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // Far limbs (darker).
    limb(J.sh, J.e2, skinDk, 1); limb(J.e2, J.h2, skinDk, 1);
    if (sleeve) limb(J.sh, halfway(J.sh, J.e2), g.lit(g.mix(sleeve, [0, 0, 0], 0.22)), 1);
    limb(J.hip, J.k2, shDk, 2); limb(J.k2, J.f2, skinDk, 1);
    g.px(J.f2[0] + guy.face * (rot ? 0 : 1), J.f2[1] + (rot ? -1 : 0), skinDk);
    // Torso: shorts at the bottom, skin above.
    const dx = J.neck[0] - J.hip[0], dy = J.neck[1] - J.hip[1];
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    for (let s = 0; s <= len; s += 0.5) {
      for (let o = -1.5; o <= 1.5; o += 0.5) {
        const x = J.hip[0] + ux * s - uy * o, y = J.hip[1] + uy * s + ux * o;
        const front = o * guy.face * (rot ? 0 : 1) > 0.9;
        if (top && s >= 2 && s <= len - 1) { g.px(Math.round(x), Math.round(y), shirt(s, o)); continue; }
        g.px(Math.round(x), Math.round(y), s < 2 ? (front ? shDk : sh) : (front ? skin : s > len - 1 ? skin : (o < -1 ? skinDk : skin)));
      }
    }
    if (wear.neck === 'tie') {
      // Down the front of his chest, shirt or no shirt.
      const fo = (rot ? 0 : guy.face) * 1.25;
      for (let k = 0; k < 4; k++) {
        const s = len - 1.5 - k;
        g.px(Math.round(J.hip[0] + ux * s - uy * fo), Math.round(J.hip[1] + uy * s + ux * fo), g.lit(k === 0 ? [140, 20, 30] : [190, 30, 40]));
      }
    }
    // Near leg.
    limb(J.hip, J.k1, sh, 2); limb(J.k1, J.f1, skin, 1);
    g.px(J.f1[0] + guy.face * (rot ? 0 : 1), J.f1[1] + (rot ? -1 : 0), skin);
    // Head.
    const quarter = guy.pose.rot < -45 ? -1 : guy.pose.rot > 45 ? 1 : 0;
    drawHead(J.head[0], J.head[1], env, quarter);
    // Near arm + props.
    drawProp(J, env, true);
    limb(J.sh, J.e1, skin, 1); limb(J.e1, J.h1, skin, 1);
    if (sleeve) limb(J.sh, halfway(J.sh, J.e1), g.lit(sleeve), 1);
    drawProp(J, env, false);
    guy.headTop = [J.head[0], J.head[1] - 4];
    CW.fx.drawBubble(J.head[0], J.head[1] - 5);
  };

  function drawProp(J, env, behind) {
    const p = guy.prop, h = J.h1, f = guy.face, isl = CW.island, food = CW.food;
    if (!p) return;
    if (behind) return;
    // Forearm direction (elbow -> hand), for tools held in line with it.
    const dx = h[0] - J.e1[0], dy = h[1] - J.e1[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
    const wood = g.lit(COL.rod);
    switch (p) {
      case 'torch': {
        // A burning stick, held up; it lights the sand around him at night.
        const bx = h[0], by = h[1] + 2, tx = h[0] + f, ty = h[1] - 4;
        g.line(bx, by, tx, ty, wood);
        const t = env.t, fl = Math.sin(t * 13) > 0 ? 1 : 0;
        g.px(tx, ty - 1, g.pack([246, 120, 36])); g.px(tx, ty - 2, g.pack([255, 196, 70])); g.px(tx + (fl ? f : 0), ty - 3, g.pack([255, 244, 170]));
        if (Math.sin(t * 7.3) > 0.3) g.px(tx - f, ty - 2, g.pack([255, 160, 50]));
        g.glow(tx, ty - 2, 12 + Math.sin(t * 9) * 1.5, [255, 150, 60], 0.1 + 0.4 * env.dark);
        if (Math.random() < 0.08) CW.fx.spark(tx, ty - 3);
        break;
      }
      case 'stick': case 'fishstick': {
        const tip = [h[0] + 7 * f, h[1] - 2];
        g.line(h[0], h[1], tip[0], tip[1], wood);
        const d = guy.dish;
        if (d) food.onStick(d.id, tip[0] + f, tip[1] + 1, d.cook, d.fish, f < 0);
        break;
      }
      case 'catch': { const c = guy.catch; if (c) CW.fish.draw(c, h[0] + f * (Math.floor(c.len / 2) - 1), h[1] + 1, f < 0, { puffed: c.puffed }); break; }
      case 'bowl': food.bowl(guy.dish ? guy.dish.id : 'soup', h[0] + f, h[1]); break;
      case 'cup': food.drink(guy.dish ? guy.dish.id : 'rain', h[0] + f, h[1]); break;
      case 'sushi': g.sprite(['kw', 'ko'], Math.round(h[0]), Math.round(h[1] - 1), { k: g.lit([30, 40, 34]), w: g.lit([244, 244, 238]), o: g.lit([240, 130, 90]) }, f < 0); break;
      case 'hammer': {
        const hx = h[0] + ux * 3, hy = h[1] + uy * 3;
        g.line(h[0], h[1], hx, hy, wood);
        g.rect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2, g.lit([128, 124, 118]));
        break;
      }
      case 'spoon': case 'twig': g.line(h[0], h[1], h[0] + f * (p === 'twig' ? 3 : 1), h[1] + 6, wood); break;
      case 'knife': g.px(h[0] + f, h[1] + 1, g.lit([238, 206, 200])); g.px(h[0] + 2 * f, h[1] + 1, g.lit([238, 206, 200])); break;
      case 'ukulele': {
        const bx = h[0] - f, by = h[1] + 1;
        g.line(bx, by, J.h2[0] + f * 2, J.h2[1] - 1, g.lit([110, 72, 40]));
        g.disc(bx, by, 1, g.lit([200, 124, 62]));
        g.px(bx - f, by + 1, g.lit([200, 124, 62]));
        g.px(bx, by, g.lit([70, 44, 26]));
        break;
      }
      case 'book': {
        const bx = Math.round(h[0] + (f > 0 ? 0 : -2)), by = Math.round(h[1] - 2);
        g.rect(bx, by, 3, 2, g.lit([150, 46, 40]));
        if (!guy.bookFlip) g.px(bx + 1, by, g.lit([240, 236, 222])); else g.px(bx + 1, by - 1, g.lit([240, 236, 222]));
        break;
      }
      case 'spyglass': g.line(h[0], h[1], h[0] + f * 5, h[1] - 1, g.lit([206, 164, 72])); g.px(h[0] + f * 5, h[1] - 1, g.lit([120, 96, 50])); break;
      case 'paddle': g.line(h[0] - f * 2, h[1] - 5, h[0] + f * 3, h[1] + 7, wood); g.rect(Math.round(h[0] + f * 3) - (f > 0 ? 0 : 1), Math.round(h[1] + 6), 2, 3, g.lit([170, 124, 76])); break;
      case 'fruit': g.disc(h[0] + f, h[1] - 1, 1, g.lit([222, 54, 40])); break;
      case 'clams': case 'seaweed': case 'water': food.icon(p, h[0] + f, h[1] + 1); break;
      case 'crabheld': food.icon('crab', h[0] + f, h[1] + 1); break;
      case 'find': CW.finds.drawItem(guy.findId, h[0] + f * 2, h[1] + 2, f < 0); break;
      case 'salvage': {
        // Big things overhead in both hands, the rest in one hand.
        const id = guy.salvageId;
        if (['wood', 'plank', 'crate', 'barrel', 'tire'].includes(id)) CW.salvage.drawItem(id, (J.h1[0] + J.h2[0]) / 2, Math.min(J.h1[1], J.h2[1]) - 1, f < 0);
        else CW.salvage.drawItem(id, h[0] + f * 2, h[1] + 2, f < 0);
        break;
      }
      case 'corn': food.icon('corn', h[0] + f, h[1] + 1); break;
      case 'stone': g.px(h[0] + f, h[1] + 1, g.lit([128, 124, 118])); g.px(h[0] + f * 2, h[1] + 1, g.lit([168, 164, 156])); break;
      case 'rod': {
        const a = guy.rodA * RAD;
        const tip = [h[0] + Math.cos(a) * 13 * f, h[1] - Math.sin(a) * 13];
        g.line(h[0], h[1], tip[0], tip[1], g.lit(COL.rod));
        if (guy.bobber) {
          const b = guy.bobber;
          const midX = (tip[0] + b.x) / 2, sag = 3;
          for (let i = 0; i <= 12; i++) {
            const u = i / 12;
            const x = tip[0] + (b.x - tip[0]) * u, y = tip[1] + (b.y - tip[1]) * u + sag * 4 * u * (1 - u) * (b.tight ? 0.1 : 1);
            if (i % 2 === 0) g.blend(x, y, COL.line, 0.6);
          }
          if (b.fish) CW.fish.draw(b.fish, b.x, b.y + 2, f < 0);
          else if (!b.under) { g.px(b.x, b.y, g.pack([230, 50, 40])); g.px(b.x, b.y - 1, g.pack([245, 245, 240])); }
          void midX;
        }
        break;
      }
      case 'leaf': isl.drawThing('leaf', J.head[0], J.head[1] - 4, f < 0); break;
      case 'coconut': g.disc(h[0] + f, h[1] - 1, 1, g.lit([104, 70, 40])); break;
      case 'shell': isl.drawThing('shell', h[0] + f, h[1], f < 0); break;
      case 'scroll': isl.drawThing('scroll', h[0] + f * 2, h[1], f < 0); break;
      case 'bottle': isl.drawThing('bottle', h[0] + f, h[1] + 1, f < 0); break;
      case 'fish': isl.drawThing('fish', h[0] + f, h[1] + 3, f < 0); break;
      default: // carried junk overhead
        if (isl.JUNK[p]) isl.drawThing(p, (J.h1[0] + J.h2[0]) / 2, Math.min(J.h1[1], J.h2[1]) - 1, f < 0);
    }
  }

  return guy;
})();
