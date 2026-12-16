// Wildlife passing by in the daytime: flying fish, frigatebirds, boobies that plunge into the sea, tropicbirds,
// jellyfish near the shore, now and then a manta ray leaping and on some days a whale far out. Terns sometimes
// work over the fish schools (sea.js). Not many: it is a remote island.
// Pure logic: CW.wildLogic. Moving, drawing and his shouts: CW.wild.
window.CW = window.CW || {};

CW.wildLogic = (function () {
  // daily: on what share of days it can come at all (once that day).
  const KINDS = [
    { id: 'flyingfish', w: 30 }, { id: 'frigate', w: 24 }, { id: 'booby', w: 14 }, { id: 'tropicbird', w: 10 },
    { id: 'jelly', w: 8, daily: 1 }, { id: 'manta', w: 6, daily: 0.5 }, { id: 'whale', w: 8, daily: 0.3 },
  ];
  const IDS = KINDS.map((k) => k.id);
  const GAP = [12, 28]; // minutes of daylight between two visitors
  const DAILY = KINDS.filter((k) => k.daily).map((k) => k.id);
  function hash(n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  const dayKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  function allowed(k, date, seen) {
    if (!k.daily) return true;
    const day = dayKey(date);
    return seen[k.id] !== day && hash(day * 31 + IDS.indexOf(k.id) * 977) < k.daily;
  }
  function pick(date, seen, rnd) {
    const ok = KINDS.filter((k) => allowed(k, date, seen));
    let r = rnd() * ok.reduce((a, k) => a + k.w, 0);
    for (const k of ok) { r -= k.w; if (r < 0) return k.id; }
    return ok[0].id;
  }
  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    const seen = {};
    if (o.seen && typeof o.seen === 'object') for (const id of DAILY) if (Number.isFinite(o.seen[id])) seen[id] = o.seen[id];
    return { left: Number.isFinite(o.left) && o.left > 0 ? o.left : null, seen };
  }
  // Counts down daylight minutes; returns the visitor that is due, or null.
  function tick(st, minutes, ok, date, rnd) {
    rnd = rnd || Math.random;
    if (!ok) return null;
    if (st.left == null) st.left = GAP[0] + rnd() * (GAP[1] - GAP[0]);
    st.left -= minutes;
    if (st.left > 0) return null;
    st.left = GAP[0] + rnd() * (GAP[1] - GAP[0]);
    const k = pick(date, st.seen, rnd);
    if (DAILY.includes(k)) st.seen[k] = dayKey(date);
    return k;
  }
  return { KINDS, IDS, GAP, pick, normalize, tick, dayKey };
})();

(function () {
  if (!CW.brain) return; // the tests load only the logic
  const L = CW.wildLogic, B = CW.brain, g = CW.gfx;
  const { say, rnd, pick } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx;
  const JW = (k, x, d) => (CW.journal ? CW.journal.add(k, x, d) : null);
  const WL = { cur: null, log: [] };
  CW.wild = WL;

  let saved = null, saveT = 0;
  const state = () => { const s = W().saved; if (s !== saved) { saved = s; s.wild = L.normalize(s.wild); } return s.wild; };
  const daylight = (env) => env.dark < 0.3 && env.storm < 0.5 && !(env.rain > 0.3);
  const awake = () => {
    const c = B.cur, guy = G();
    return !(c && ['sleep', 'nap', 'daynap'].includes(c.name)) && !guy.eyesClosed && !guy.hidden;
  };
  // Open sea, left or right of the island, at least m pixels from the screen edge.
  function openX(m) {
    const w = W(), a = [m, w.cx - w.visHalf - 24], b = [w.cx + w.visHalf + 24, g.W - m];
    const ok = [a, b].filter((r) => r[1] - r[0] > 10);
    const r = ok.length ? pick(ok) : [m, g.W - m];
    return rnd(r[0], r[1]);
  }

  function spawn(kind) {
    const w = W(), hy = w.horizonY, dir = Math.random() < 0.5 ? 1 : -1;
    const v = { kind, dir, t: 0, x: dir > 0 ? -20 : g.W + 20, y: 0 };
    switch (kind) {
      case 'flyingfish': {
        v.x = openX(30); v.y = Math.round(rnd(hy + 12, hy + 50)); v.n = pick([1, 1, 2, 3, 4]);
        v.fish = Array.from({ length: v.n }, (_, i) => ({ dt: i * rnd(0.15, 0.35), dx: rnd(-6, 6), dy: Math.round(rnd(-2, 2)), dur: rnd(1.3, 2.2), splashed: 0 }));
        break;
      }
      case 'frigate': v.y = Math.round(rnd(10, 44)); v.speed = rnd(5, 8); v.ph = rnd(0, 6); break;
      case 'tropicbird': v.y = Math.round(rnd(28, 70)); v.speed = rnd(13, 16); v.ph = rnd(0, 6); break;
      case 'booby': v.y = Math.round(rnd(40, 70)); v.speed = 15; v.tx = openX(30); v.sy = Math.round(rnd(hy + 14, hy + 44)); v.phase = 'in'; v.loops = rnd(2.5, 5); break;
      case 'jelly': {
        const side = Math.random() < 0.5 ? -1 : 1, x0 = side < 0 ? w.shoreL - rnd(8, 30) : w.shoreR + rnd(8, 30);
        v.x = x0; v.y = Math.round(w.wl) + 9; v.life = rnd(120, 200); v.drift = rnd(-1.5, 1.5);
        v.jel = Array.from({ length: pick([3, 4, 5, 6]) }, () => ({ dx: rnd(-14, 14), dy: Math.round(rnd(0, 16)), ph: rnd(0, 6) }));
        break;
      }
      case 'manta': v.x = openX(30); v.y = Math.round(rnd(hy + 14, hy + 34)); v.leaps = pick([1, 2, 2, 3]); v.lt = -1; v.done = 0; break;
      case 'whale': v.x = openX(30); v.y = Math.round(rnd(hy + 5, hy + 11)); v.speed = 1.6; break;
    }
    WL.cur = v;
    WL.log.push({ t: CW.env && CW.env.now ? CW.env.now.getTime() : Date.now(), kind });
    if (WL.log.length > 300) WL.log.shift();
  }
  WL.spawn = spawn;

  WL.update = function (dt, env) {
    if (!env.now) return;
    const st = state(), q = CW.stats.q;
    if (!WL.forced && q && q.has('wild') && (WL.forceT = (WL.forceT || 0) + dt) > 3) {
      WL.forced = true;
      spawn(L.IDS.includes(q.get('wild')) ? q.get('wild') : pick(L.IDS));
    }
    if (!WL.cur) {
      const day = daylight(env);
      const k = L.tick(st, dt / 60, day, env.now);
      if (k) { spawn(k); W().persist(); saveT = 0; }
      else if (day && (saveT += dt) > 120) { saveT = 0; W().persist(); }
    }
    terns(dt);
    const v = WL.cur;
    if (!v) return;
    v.t += dt;
    if (move(v, dt, env)) { WL.cur = null; return; }
    // He shouts at the big ones (and writes them down, once a day).
    if ((v.kind === 'whale' || v.kind === 'manta') && !v.noticed && v.seen) {
      v.noticed = true;
      const cur = B.cur;
      if (awake() && (!cur || cur.prio <= 2.5)) {
        const guy = G();
        guy.face = v.x < guy.x ? -1 : 1;
        say(v.kind === 'whale' ? pick(['A WHALE!', 'THAR SHE BLOWS!', 'WHALE! OUT THERE!']) : pick(['WHOA! A RAY!', 'DID YOU SEE THAT?', 'FLYING FISH? NO, A RAY!']), 2);
        if (CW.journal && !CW.journal.has('wild', (e) => e.d && e.d.id === v.kind)) JW('wild', LINES[v.kind](), { id: v.kind });
      }
    }
  };

  const LINES = {
    whale: () => pick(['A whale went by far out today. First the spout, then that long dark back, then the tail, like it was waving. I watched until there was only sea.',
      'Saw a whale blowing out past the reef. It took its time. Nobody is in a hurry out here.']),
    manta: () => pick(['A big ray jumped right out of the sea today, flapped like a bird and smacked back down. Twice! Showing off, I think.',
      'A manta leapt out of the water this afternoon. A flying carpet with a belly flop.']),
  };

  const gone = (v) => (v.dir > 0 ? v.x > g.W + 24 : v.x < -24);
  // Moves v; true when it is done.
  function move(v, dt, env) {
    const w = W();
    switch (v.kind) {
      case 'flyingfish': return v.t > Math.max(...v.fish.map((f) => f.dt + f.dur)) + 0.3;
      case 'frigate': v.x += v.dir * v.speed * dt; return gone(v);
      case 'tropicbird': v.x += v.dir * v.speed * dt; return gone(v);
      case 'booby': {
        if (v.phase === 'in') {
          v.x += v.dir * v.speed * dt;
          if (Math.abs(v.x - v.tx) < 2) { v.phase = 'circle'; v.ct = 0; v.cx = v.x; v.cy = v.y; }
        } else if (v.phase === 'circle') {
          v.ct += dt;
          v.x = v.cx + Math.sin(v.ct * 1.6) * 10; v.y = v.cy + (1 - Math.cos(v.ct * 1.6)) * 3;
          if (v.ct > v.loops) { v.phase = 'dive'; v.tx = v.x; }
        } else if (v.phase === 'dive') {
          v.y += 70 * dt;
          if (v.y >= v.sy) { v.y = v.sy; v.phase = 'under'; v.ut = 0; v.uw = rnd(1.6, 2.6); FX().splash(Math.round(v.x), v.sy, 5); }
        } else if (v.phase === 'under') {
          if ((v.ut += dt) > v.uw) { v.phase = 'bob'; v.ut = 0; }
        } else if (v.phase === 'bob') {
          if ((v.ut += dt) > 2.5) { v.phase = 'out'; FX().splash(Math.round(v.x), v.sy, 2); }
        } else {
          v.x += v.dir * 16 * dt; v.y -= 7 * dt;
          return gone(v) || v.y < -10;
        }
        return false;
      }
      case 'jelly': v.x += v.drift * dt; return v.t > v.life;
      case 'manta': {
        // A leap every 3 s or so, a few pixels further on each time.
        if (v.lt < 0 && v.done < v.leaps && v.t > 0.5 + v.done * 3) { v.lt = 0; v.dur = rnd(0.85, 1.1); v.h = rnd(7, 11); FX().splash(Math.round(v.x), v.y, 3); v.seen = true; }
        if (v.lt >= 0) {
          v.lt += dt; v.x += v.dir * 7 * dt;
          if (v.lt >= v.dur) { v.lt = -1; v.done++; FX().splash(Math.round(v.x), v.y, 6); }
        }
        return v.done >= v.leaps && v.lt < 0;
      }
      case 'whale':
        v.x += v.dir * v.speed * dt;
        if (v.t > 1) v.seen = true;
        return v.t > 34;
    }
    void env; void w;
    return true;
  }

  // Terns over some of the fish schools: a few small white birds hovering and dipping.
  function terns(dt) {
    const S = CW.sea && CW.sea.life;
    if (!S || S.k !== 'school') return;
    if (S.terns == null) S.terns = Math.random() < 0.35 ? pick([3, 4, 5]) : 0;
    if (!S.terns) return;
    S.tt = (S.tt || 0) + dt;
    if (Math.random() < dt * 0.25) FX().splash(Math.round(S.x + rnd(-8, 8)), Math.round(S.y), 1);
  }

  const lit = (c) => g.lit(c);
  const FRIGATE = [['kk.......kk', '..kk...kk..', '....kkk....', '.....k.....'], ['...........', 'kkk.....kkk', '...kkkkk...', '.....k.....']];
  const BOOBY = [['k.....k', '.w...w.', '..wwwy.'], ['.......', '.wwwwwy', 'k.....k']];
  const TROPIC = [['k.....k', '.ww.ww.', '..wwwy.'], ['.......', 'kwwwwwy', '.......']];
  const TERN = [['w.w', '.w.'], ['.w.', 'w.w']];
  const FFISH = ['.ww..', 'sssss'];
  const MANTA = ['....d....', '.ddddddd.', 'dd.....dd'];
  const MANTA_B = ['.bbbbbbb.', 'dd.....dd'];
  const FLUKE = ['d.....d', 'dd...dd', '.ddddd.', '...d...', '...d...'];

  // Rows clipped at the water line wy (below it nothing shows).
  function clipped(rows, x, y, pal, flip, wy) {
    const w = rows[0].length;
    for (let j = 0; j < rows.length; j++) {
      if (y + j >= wy) break;
      for (let i = 0; i < w; i++) { const c = pal[rows[j][i]]; if (c !== undefined) g.px(flip ? x + (w - 1 - i) : x + i, y + j, c); }
    }
  }

  // Drawn with the sea (sea.js), so the island stands in front of what is behind it.
  WL.draw = function (env) {
    const t = env.t;
    const S = CW.sea && CW.sea.life;
    if (S && S.k === 'school' && S.terns) {
      const pal = { w: lit([240, 242, 246]) };
      for (let i = 0; i < S.terns; i++) {
        const dip = Math.sin(S.tt * 0.8 + i * 2.7) > 0.93;
        const x = Math.round(S.x + Math.sin(S.tt * 1.2 + i * 2) * 11), y = Math.round(dip ? S.y - 2 : S.y - 9 - Math.abs(Math.sin(S.tt * 0.9 + i)) * 7);
        g.sprite(TERN[(Math.floor(t * 7) + i) & 1], x - 1, y, pal, false);
      }
    }
    const v = WL.cur;
    if (!v) return;
    const W0 = W(), white = [236, 242, 248];
    switch (v.kind) {
      case 'flyingfish': {
        const pal = { s: lit([186, 204, 222]), w: lit([226, 236, 246]) };
        for (const f of v.fish) {
          const u = (v.t - f.dt) / f.dur;
          if (u < 0 || u > 1) continue;
          const x = Math.round(v.x + f.dx + v.dir * u * 55), y = v.y + f.dy - Math.round(Math.sin(Math.PI * u) * 4) - 1;
          if (f.splashed === 0) { f.splashed = 1; FX().splash(x, v.y + f.dy, 2); }
          if (u > 0.96 && f.splashed === 1) { f.splashed = 2; FX().splash(x, v.y + f.dy, 2); }
          g.sprite(Math.floor(t * 12) & 1 ? FFISH : ['.....', 'sssss'], x - 2, y, pal, v.dir < 0);
        }
        break;
      }
      case 'frigate': {
        const pal = { k: lit([34, 34, 42]) };
        const flap = Math.sin(t * 0.7 + v.ph) > 0.85 ? (Math.floor(t * 5) & 1) : 0;
        g.sprite(FRIGATE[flap], Math.round(v.x) - 5, v.y + Math.round(Math.sin(t * 0.6 + v.ph) * 2), pal, v.dir < 0);
        break;
      }
      case 'tropicbird': {
        const pal = { k: lit([40, 40, 46]), w: lit([246, 246, 244]), y: lit([236, 150, 60]) };
        const x = Math.round(v.x) - 3, y = v.y + Math.round(Math.sin(t * 3 + v.ph) * 2);
        g.sprite(TROPIC[Math.floor(t * 8) & 1], x, y, pal, v.dir < 0);
        const tail = v.dir > 0 ? x - 1 : x + 7;
        for (let i = 0; i < 5; i++) g.blend(tail - v.dir * i, y + 2 + Math.round(Math.sin(t * 6 + i * 0.8) * 0.6), white, 0.9 - i * 0.12);
        break;
      }
      case 'booby': {
        const pal = { k: lit([60, 54, 50]), w: lit([244, 242, 236]), y: lit([230, 196, 90]) };
        const x = Math.round(v.x), y = Math.round(v.y);
        if (v.phase === 'dive') g.sprite(['w', 'w', 'k', 'y'], x, y - 3, pal, false);
        else if (v.phase === 'bob') { g.px(x, v.sy - 1, pal.w); g.px(x + v.dir, v.sy - 1, pal.w); g.px(x + 2 * v.dir, v.sy - 2, pal.y); }
        else if (v.phase !== 'under') g.sprite(BOOBY[Math.floor(t * (v.phase === 'circle' ? 4 : 7)) & 1], x - 3, y, pal, (v.phase === 'circle' ? Math.cos(v.ct * 1.6) : v.dir) < 0);
        break;
      }
      case 'jelly': {
        const a = Math.min(1, v.t / 4, (v.life - v.t) / 4);
        for (const j of v.jel) {
          const x = Math.round(v.x + j.dx), y = v.y + j.dy, p = 0.5 + 0.5 * Math.sin(t * 2.2 + j.ph);
          const pink = [236, 176, 214];
          g.blend(x, y, pink, 0.55 * a); g.blend(x + 1, y, pink, 0.55 * a); g.blend(x + 2, y, pink, 0.55 * a);
          g.blend(x + 1, y - 1, pink, 0.45 * a);
          g.blend(x, y + 1 + (p > 0.5 ? 1 : 0), pink, 0.3 * a); g.blend(x + 2, y + 1 + (p > 0.5 ? 0 : 1), pink, 0.3 * a);
        }
        break;
      }
      case 'manta': {
        if (v.lt < 0) break;
        const u = v.lt / v.dur, ht = 4 * v.h * u * (1 - u);
        const pal = { d: lit([46, 54, 70]), b: lit([226, 230, 236]) };
        const x = Math.round(v.x) - 4, y = v.y - Math.round(ht) - 2;
        clipped(u > 0.4 && u < 0.7 ? MANTA_B : MANTA, x, y, pal, v.dir < 0, v.y);
        break;
      }
      case 'whale': {
        const pal = { d: lit([44, 52, 64]) }, x = Math.round(v.x), wy = v.y;
        // Three blows nine seconds apart, then the tail.
        const k = Math.floor(v.t / 9), c = v.t - k * 9;
        if (k < 3) {
          if (c < 2.6) {
            const hgt = Math.min(1, c / 0.5) * 9, fade = 1 - Math.max(0, c - 0.8) / 1.8;
            for (let i = 0; i < hgt; i++) g.blend(x + Math.round((i / 9) * W0.wind * 2), wy - 1 - i, white, 0.65 * fade * (1 - i / 14));
            if (hgt > 6) for (const dx of [-2, -1, 1, 2]) g.blend(x + dx + Math.round(W0.wind * 2), wy - 9 + Math.abs(dx), white, 0.4 * fade);
          }
          if (c > 0.4 && c < 4) {
            const lift = Math.sin(Math.PI * (c - 0.4) / 3.6);
            for (let dx = -8; dx <= 8; dx++) {
              const hh = Math.round(lift * 2.4 * Math.cos((dx / 8) * Math.PI / 2));
              for (let j = 1; j <= hh; j++) g.px(x - v.dir * 4 + dx, wy - j, pal.d);
            }
            if (lift > 0.6) g.px(x - v.dir * 9, wy - 2, pal.d); // the little dorsal fin
            g.blend(x - 9, wy, white, 0.35 * lift); g.blend(x + 9, wy, white, 0.35 * lift);
          }
        } else if (v.t > 27 && v.t < 33) {
          const u = (v.t - 27) / 6, up = Math.sin(Math.PI * Math.min(1, u * 1.15));
          clipped(FLUKE, x - 3, wy - Math.round(up * 6), pal, false, wy);
          if (u > 0.85) g.blend(x, wy, white, 0.5);
        }
        break;
      }
    }
  };
})();
