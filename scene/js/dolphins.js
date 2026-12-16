// Dolphins: very rarely (under 1 in 100 days) a small pod swims in to one tip of the island, plays there for a
// minute (leaping, one pokes its head up and chatters at him) and swims off again. He runs to the shore and waves.
// Pure logic: CW.dolphinLogic. Swimming, drawing and his reaction: CW.dolphins.
window.CW = window.CW || {};

CW.dolphinLogic = (function () {
  const CHANCE = 0.008, FROM = 9, TO = 17;
  function hash(n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  const dayKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  // The hour (local, with fractions) a pod comes by on this date, or null on the other 99+ days in 100.
  // Worked out from the date alone, so a restart does not roll the dice again.
  function visit(d) {
    const k = dayKey(d);
    if (hash(k * 7 + 3) >= CHANCE) return null;
    return FROM + hash(k * 13 + 5) * (TO - FROM);
  }
  return { CHANCE, FROM, TO, visit, dayKey };
})();

(function () {
  if (!CW.brain) return; // the tests load only the logic
  const L = CW.dolphinLogic, B = CW.brain, A = B.A, g = CW.gfx;
  const { hold, walkTo, say, rnd, pick } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx;
  const JW = (k, x, d) => (CW.journal ? CW.journal.add(k, x, d) : null);
  const D = { pod: null, leaps: 0 };
  CW.dolphins = D;

  const calm = (env) => env.dark < 0.3 && env.storm < 0.4 && !(env.rain > 0.3);
  const awake = () => {
    const c = B.cur, guy = G();
    return !(c && ['sleep', 'nap', 'daynap'].includes(c.name)) && !guy.eyesClosed && !guy.hidden && !guy.swim;
  };
  // Things he drops for dolphins: anything easy-going, or anything up to prio 2 (as for the UFO; meals win).
  const LIGHT = new Set(['wander', 'sunbathe', 'reading', 'ukulele', 'juggling', 'doodle', 'shells', 'sandcastle', 'gull', 'drink',
    'tinker', 'keepsake', 'seaweed', 'skywatch', 'beachcomb', 'stargaze', 'sit', 'idle', 'glare']);

  // side: which tip of the island they visit (-1 left, 1 right). They come in from that edge of the screen.
  function spawn(side) {
    const w = W();
    side = side || (Math.random() < 0.5 ? -1 : 1);
    const n = pick([3, 3, 4, 4, 5]);
    const dol = [];
    for (let i = 0; i < n; i++) dol.push({ off: (i - (n - 1) / 2) * 11 + rnd(-2, 2), dy: (i % 2) * 2 + (i === 0 ? 0 : 1), c: rnd(0, 2), period: rnd(1.9, 2.6), leap: null, small: i === n - 1 && n >= 4 });
    // Where they play: off the tip, the whole pod in sight. Too tight on that side (the island near the edge of
    // the screen): the other tip.
    const half = ((n - 1) / 2) * 11 + 10;
    const range = (s) => {
      const lo = s < 0 ? Math.max(10 + half, w.shoreL - 10 - half - 40) : w.shoreR + 10 + half;
      const hi = s < 0 ? w.shoreL - 10 - half : Math.min(g.W - 10 - half, w.shoreR + 10 + half + 40);
      return [lo, hi];
    };
    if (range(side)[1] - range(side)[0] < 6) side = -side;
    const [lo, hi] = range(side);
    const spot = (lo + hi) / 2, amp = Math.max(0, Math.min(16, (hi - lo) / 2));
    D.pod = { side, n, dol, t: 0, phase: 'in', x: side < 0 ? -40 : g.W + 40, spot, amp, dir: -side, play: rnd(50, 75), pt: 0, hi: null, watched: false };
  }

  D.update = function (dt, env) {
    if (!env.now) return;
    const q = CW.stats.q;
    if (!D.forced && q && q.has('dolphins') && (D.forceT = (D.forceT || 0) + dt) > 3) {
      D.forced = true;
      spawn(q.get('dolphins') === 'l' ? -1 : q.get('dolphins') === 'r' ? 1 : 0);
    }
    if (!D.pod) {
      const at = L.visit(env.now), h = env.now.getHours() + env.now.getMinutes() / 60, key = L.dayKey(env.now), s = W().saved;
      if (at != null && h >= at && h < at + 1.5 && calm(env) && s && s.dolphin !== key) { spawn(); s.dolphin = key; W().persist(); }
      return;
    }
    const p = D.pod, w = W();
    p.t += dt;
    const speed = 14;
    if (p.phase === 'in') {
      const nx = p.x + Math.sign(p.spot - p.x) * speed * dt;
      p.dir = Math.sign(p.spot - p.x) || p.dir;
      if (Math.abs(p.spot - p.x) <= speed * dt) { p.x = p.spot; p.phase = 'play'; p.pt = 0; } else p.x = nx;
    } else if (p.phase === 'play') {
      p.pt += dt;
      // Back and forth off the tip, never onto the sand.
      const nx = p.spot + Math.sin(p.pt * 0.32) * p.amp;
      if (Math.abs(nx - p.x) > 0.01) p.dir = nx > p.x ? 1 : -1;
      p.x = nx;
      // Once, a while in: the lead dolphin pokes its head up on the island side and chatters.
      if (!p.hi && p.pt > 12) p.hi = { t: 0, x: p.side < 0 ? w.shoreL - 12 : w.shoreR + 12 };
      if (p.hi && p.hi.t < 4.5) {
        p.hi.t += dt;
        if (p.hi.t > 0.6 && !p.hi.said) { p.hi.said = true; if (CW.nights && CW.nights.sfx) CW.nights.sfx(pick(['EE-EE-EE!', 'KLIK KLIK!', 'EEK EEK!']), p.hi.x + p.side * 16, Math.round(w.wl) - 12); }
        if (p.hi.t > 2.6 && !p.hi.said2) { p.hi.said2 = true; if (CW.nights && CW.nights.sfx) CW.nights.sfx(pick(['KLIK!', 'EE-EE!']), p.hi.x + p.side * 16, Math.round(w.wl) - 12); }
      }
      if (p.pt > p.play) { p.phase = 'out'; p.dir = p.side; }
    } else {
      p.x += p.side * speed * 1.2 * dt;
      if (p.x < -60 || p.x > g.W + 60) { D.pod = null; return; }
    }
    const wl = Math.round(w.wl);
    for (const d of p.dol) {
      if (d === p.dol[0] && p.hi && p.hi.t < 4.5) continue; // the lead is busy saying hello
      if (d.leap) {
        d.leap.t += dt;
        if (d.leap.t >= d.leap.dur) { FX().splash(Math.round(p.x + d.off + p.dir * 4), wl + 5 + d.dy, 4); d.leap = null; d.c = 0; }
        continue;
      }
      d.c += dt;
      if (d.c > d.period) {
        d.c = 0;
        const chance = p.phase === 'play' ? 0.32 : 0.08;
        if (Math.random() < chance && onScreen(p.x + d.off)) {
          d.leap = { t: 0, dur: rnd(0.9, 1.25), h: d.small ? rnd(5, 8) : rnd(8, 13) };
          FX().splash(Math.round(p.x + d.off), wl + 5 + d.dy, 3);
          D.leaps++;
        }
      }
    }
    // He notices them once they are in sight.
    if (!p.watched && p.t > 3 && (p.phase !== 'in' || onScreen(p.x))) {
      const cur = B.cur;
      if (awake() && (!cur || LIGHT.has(cur.name) || cur.prio <= 2)) { p.watched = true; B.pending = { name: 'dolphins', prio: 2.8, data: p }; }
    }
  };
  const onScreen = (x) => x > 8 && x < g.W - 8;

  // Facing right; flipped for left. d body, b belly, k eye.
  const BODY = ['.........d........', '........dd........', 'dd...dddddddddd...', '.dddddddddddddkddd', 'dd..bbbbbbbbbbb...', '.........b........'];
  const BODY_S = ['......d.....', 'd..dddddd...', '.ddddddddkdd', 'd..bbbbbb...'];
  const HEAD = ['.d..', '.dd.', 'dddd', 'ddkd', 'dbbd', 'dbbd', 'dbbd', 'dbbd'];
  // Draws a dolphin with its top-left at (x, y), sheared by slope (head up when negative), clipped at the water
  // line wy: below it only a faint shadow shows.
  function dolphin(rows, x, y, dir, slope, wy, pal) {
    const w = rows[0].length, mid = (w - 1) / 2;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const c = pal[rows[j][i]];
      if (c === undefined) continue;
      const col = dir > 0 ? i : w - 1 - i;
      const yy = y + j + Math.round(slope * (i - mid));
      const xx = x + col;
      if (yy < wy) g.px(xx, yy, c);
      else if (yy < wy + 3) g.blend(xx, yy, [30, 60, 96], 0.22);
    }
  }

  D.draw = function () {
    const p = D.pod;
    if (!p) return;
    const w = W(), wl = Math.round(w.wl);
    const pal = { d: g.lit([92, 112, 136]), b: g.lit([196, 204, 214]), k: g.lit([24, 28, 36]) };
    const foam = [230, 240, 250];
    p.dol.forEach((d, i) => {
      const wy = wl + 5 + d.dy, rows = d.small ? BODY_S : BODY, bw = rows[0].length;
      if (i === 0 && p.hi && p.hi.t < 4.5) {
        // Head up out of the water, bobbing, facing the island.
        const u = p.hi.t, up = Math.min(1, u / 0.5, (4.5 - u) / 0.5);
        const hx = Math.round(p.hi.x) - 2, top = wy - Math.round(up * 7) + (Math.sin(u * 5) > 0.6 ? 1 : 0);
        g.sprite(HEAD.slice(0, Math.max(1, wy - top)), hx, top, pal, false);
        g.blend(hx - 1, wy, foam, 0.6); g.blend(hx + 4, wy, foam, 0.6);
        return;
      }
      const x = Math.round(p.x + d.off) - Math.floor(bw / 2);
      if (d.leap) {
        const u = d.leap.t / d.leap.dur, ht = 4 * d.leap.h * u * (1 - u);
        dolphin(rows, x + Math.round(p.dir * (u - 0.5) * 6), wy - rows.length - Math.round(ht) + 2, p.dir, (2 * u - 1) * 0.55 * p.dir, wy, pal);
        return;
      }
      // Rolling over the surface: back and fin up, then under again.
      const arc = 0.9;
      if (d.c < arc) {
        const v = d.c / arc, lift = Math.sin(Math.PI * v) * 3.2;
        dolphin(rows, x, wy - Math.round(lift) - 1, p.dir, (2 * v - 1) * 0.3 * p.dir, wy, pal);
        if (lift > 1) { g.blend(x - 1, wy, foam, 0.5); g.blend(x + bw, wy, foam, 0.5); }
      }
    });
  };

  const LINES = {
    first: () => 'Dolphins came by today! A whole family, jumping and squeaking right off the beach. One stuck its head out of the water and looked straight at me. I am sure it said hello.',
    again: () => pick(['The dolphins came back. They played off the beach for a while and then swam on. Best day in a long time.',
      'Dolphins again! I waved until my arms hurt. They jumped as if they were showing off.']),
  };

  A.dolphins = function* (data) {
    const p = data && data === D.pod ? data : D.pod, guy = G(), w = W();
    if (!p) return;
    p.watched = true;
    const there = () => D.pod === p && p.phase !== 'out';
    const faceIt = () => { const x = p.hi && p.hi.t < 4.5 ? p.hi.x : p.x; if (Math.abs(x - guy.x) > 2) guy.face = x < guy.x ? -1 : 1; };
    const s = W().saved || {}, first = !s.dolphinsSeen;
    s.dolphinsSeen = (s.dolphinsSeen || 0) + 1; W().persist();
    try {
      faceIt();
      say(pick(['DOLPHINS!', 'DOLPHINS! LOOK!']), 1.8);
      yield* hold('stand', 1, faceIt, { head: -6, a1s: 155, a1e: 12 });
      // To the water's edge on their side.
      yield* walkTo(p.side < 0 ? w.shoreL + 2 : w.shoreR - 2);
      let leaps = D.leaps, k = 0, waved = false;
      yield* hold('stand', 60, (t) => {
        faceIt();
        if (!there()) return false;
        if (p.hi && p.hi.t > 0.8 && p.hi.t < 4.5) {
          // It is looking at him: wave back.
          if (!waved) { waved = true; say(pick(['HI THERE!', 'HELLO TO YOU TOO!', 'HELLO FRIEND!']), 2); }
          guy.setPose('stand', { head: -4, a1s: 160 + Math.sin(t * 10) * 16, a1e: 20 });
          return;
        }
        if (D.leaps !== leaps) {
          leaps = D.leaps;
          guy.hop = 0;
          if (t > k) { k = t + 6; say(pick(['WOW!', 'DO IT AGAIN!', 'WHEEE!', 'HA HA!']), 1.4); }
          guy.setPose('cheer', { head: -10 });
          return;
        }
        guy.setPose('stand', { head: 2, a1s: 6, a2s: -6 });
      });
      guy.hop = 0;
      if (D.pod === p) {
        yield* hold('cheer', 2.2, (t) => { faceIt(); guy.target.a1s = 150 + Math.sin(t * 12) * 20; guy.target.a2s = 150 - Math.sin(t * 12) * 20; });
        say(pick(['BYE FRIENDS!', 'COME BACK SOON!', 'TAKE ME WITH YOU!']), 2);
        yield* hold('stand', 4, (t) => { faceIt(); return D.pod === p; }, { head: 2 });
      }
      yield* hold('sit', 3, null, { head: 4 });
      say(pick(['BEST DAY EVER', 'THEY CAME TO SAY HI', 'WOW...']), 2);
      yield* hold('sit', 2.5);
      if (CW.journal && !CW.journal.has('dolphins')) JW('dolphins', first ? LINES.first() : LINES.again(), {});
    } finally { guy.hop = 0; }
  };
  B.addCalm('dolphins', 3, () => (D.pod && !D.pod.watched && D.pod.t > 3 && D.pod.phase !== 'out' ? 80 : 0), 1);
})();
