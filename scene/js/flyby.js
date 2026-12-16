// Things in the sky by day, now and then (a few a day at most): a jet high up drawing a contrail, a small
// plane towing a banner, a helicopter that stops over the sea for a moment, a hot-air balloon drifting with
// the wind, an airship, geese in a V (mostly spring and autumn), and once in a long while something that is
// not from around here. He looks up, points, waves, reads the banner out loud.
// Pure logic: CW.flyLogic. Flying, drawing and his reactions: CW.flyby.
window.CW = window.CW || {};
CW.flyLogic = (function () {
  // w: relative chance. Geese: more in spring (Mar, Apr) and autumn (Sep to Nov), fewer in summer and winter.
  const KINDS = [
    { id: 'jet', w: 40 }, { id: 'banner', w: 13 }, { id: 'geese', w: 14 }, { id: 'heli', w: 10 },
    { id: 'balloon', w: 8 }, { id: 'blimp', w: 5 }, { id: 'ufo', w: 0.5 },
  ];
  const IDS = KINDS.map((k) => k.id);
  // Minutes of daylight until the next one, and until the very first one.
  const GAP = [200, 480], FIRST = [30, 150];
  // What the banner says, and what he shouts back (the speech font has no commas or apostrophes).
  const BANNERS = [
    ['EAT MORE FISH', 'WORKING ON IT'], ['HAPPY BIRTHDAY', 'IS IT MINE?'], ['MARRY ME SUE', 'SAY YES SUE!'],
    ['SALE NOW ON', 'NO POCKETS'], ['SURF LESSONS', 'I COULD TEACH'], ['WISH YOU WERE HERE', 'I AM HERE!'],
    ['CALL YOUR MUM', 'I WISH I COULD'], ['HELLO', 'HELLO!'], ['FREE PIZZA', 'WHERE?!'], ['DONT PANIC', 'OK. OK.'],
  ];

  function weight(k, month) {
    if (k.id !== 'geese') return k.w;
    return k.w * ([2, 3, 8, 9, 10].includes(month) ? 2.2 : [5, 6, 11, 0].includes(month) ? 0.4 : 1);
  }
  // month: 0-11, as Date.getMonth gives it.
  function pick(month, rnd) {
    rnd = rnd || Math.random;
    const tot = KINDS.reduce((s, k) => s + weight(k, month), 0);
    let r = rnd() * tot;
    for (const k of KINDS) { r -= weight(k, month); if (r < 0) return k.id; }
    return KINDS[0].id;
  }
  const span = (a, rnd) => a[0] + rnd() * (a[1] - a[0]);

  // left: minutes of daylight to go (null: not counting yet). seen: how often he watched each kind.
  function normalize(o) {
    o = o && typeof o === 'object' ? o : {};
    const seen = {};
    if (o.seen && typeof o.seen === 'object') for (const id of IDS) if (Number.isFinite(o.seen[id]) && o.seen[id] > 0) seen[id] = Math.floor(o.seen[id]);
    return { left: Number.isFinite(o.left) && o.left > 0 ? o.left : null, seen, banner: typeof o.banner === 'string' ? o.banner : '' };
  }
  // Time goes by; only daylight (ok) counts. The kind that flies over now, or null.
  function tick(st, minutes, ok, month, rnd) {
    rnd = rnd || Math.random;
    if (!ok) return null;
    if (st.left == null) st.left = span(FIRST, rnd);
    st.left -= minutes;
    if (st.left > 0) return null;
    st.left = span(GAP, rnd);
    return pick(month, rnd);
  }
  // The next banner: never the same one twice in a row.
  function banner(st, rnd) {
    rnd = rnd || Math.random;
    const pool = BANNERS.filter((b) => b[0] !== st.banner);
    const b = pool[Math.floor(rnd() * pool.length) % pool.length];
    st.banner = b[0];
    return { text: b[0], reply: b[1] };
  }

  return { KINDS, IDS, GAP, FIRST, BANNERS, pick, normalize, tick, banner };
})();

(function () {
  if (!CW.brain) return; // the tests load only the logic
  const L = CW.flyLogic, B = CW.brain, A = B.A, g = CW.gfx;
  const { hold, walkTo, say, rnd, pick, log } = B.h;
  const G = () => CW.guy, W = () => CW.world;
  const JW = (k, x, d) => (CW.journal ? CW.journal.add(k, x, d) : null);
  const FB = { cur: null, trail: [] };
  CW.flyby = FB;

  let saved = null;
  const state = () => { const s = W().saved; if (s !== saved) { saved = s; s.fly = L.normalize(s.fly); } return s.fly; };
  const daylight = (env) => env.dark < 0.25 && env.storm < 0.5 && !(env.rain > 0.3) && env.dayPart !== 'sleep';
  const BALLOONS = [[[214, 64, 56], [246, 206, 72]], [[236, 128, 40], [250, 244, 232]], [[128, 70, 176], [96, 196, 120]], [[214, 64, 56], [250, 244, 232]]];
  // Activities he drops to look up (prio 2, nothing that would spoil).
  const LIGHT = new Set(['wander', 'sunbathe', 'reading', 'ukulele', 'juggling', 'doodle', 'shells', 'sandcastle', 'gull', 'drink', 'tinker', 'keepsake', 'seaweed']);

  function spawn(kind, env) {
    const w = W(), dir = kind === 'balloon' ? 1 : (Math.random() < 0.5 ? 1 : -1);
    const f = { kind, dir, t: 0, x: dir > 0 ? -30 : g.W + 30, y: 0, speed: 0, watched: false, glanced: false, ph: Math.random() * 6 };
    const at = (a, b) => Math.round(rnd(a, b));
    switch (kind) {
      case 'jet': f.y = at(8, 26); f.speed = rnd(6, 8.5); f.lastX = f.x; break;
      case 'banner': f.y = at(30, 50); f.speed = rnd(10, 12.5); Object.assign(f, L.banner(state())); break;
      case 'heli': f.y = at(32, 52); f.speed = rnd(10, 13); f.stopAt = w.cx + rnd(-0.6, 0.6) * w.visHalf; f.stop = rnd(4, 7); f.stopped = false; break;
      case 'balloon': f.y = at(24, 46); f.speed = 1.6 + Math.min(1, env.wind) * 3; f.pal = pick(BALLOONS); break;
      case 'blimp': f.y = at(22, 38); f.speed = rnd(2.8, 3.6); break;
      case 'geese': f.y = at(22, 46); f.speed = rnd(12, 15); f.n = pick([5, 7, 7, 9]); break;
      case 'ufo': {
        const side = Math.random() < 0.5 ? -1 : 1;
        f.x = dir > 0 ? -14 : g.W + 14; f.y = 6; f.phase = 'in';
        f.tx = side > 0 ? w.shoreR + rnd(26, 40) : w.shoreL - rnd(26, 40); f.ty = w.horizonY - rnd(26, 38); f.stay = rnd(6, 9);
        break;
      }
    }
    FB.cur = f;
    log('sky: ' + kind + (f.text ? ' (' + f.text + ')' : ''));
  }
  // Where it is for his eyes (the helicopter hovers, the UFO wobbles).
  const onScreen = (f) => f.x > 6 && f.x < g.W - 6 && f.y > -4;
  const bannerW = (f) => g.textWidth(f.text) + 6;

  function move(f, dt) {
    switch (f.kind) {
      case 'heli':
        if (!f.stopped && Math.abs(f.x - f.stopAt) < 1.5) { f.stopped = true; f.hovering = f.stop; }
        if (f.hovering > 0) f.hovering -= dt;
        else f.x += f.dir * f.speed * dt;
        break;
      case 'ufo': {
        if (f.phase === 'in') {
          const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy), step = 90 * dt;
          if (d <= step) { f.x = f.tx; f.y = f.ty; f.phase = 'hover'; f.ht = 0; } else { f.x += (dx / d) * step; f.y += (dy / d) * step; }
        } else if (f.phase === 'hover') {
          f.ht += dt;
          if (f.ht > f.stay) { f.phase = 'out'; f.vx = -f.dir * 30; f.vy = -20; }
        } else {
          f.vx *= 1 + dt * 2.5; f.vy *= 1 + dt * 3; f.x += f.vx * dt; f.y += f.vy * dt;
        }
        break;
      }
      case 'jet':
        f.x += f.dir * f.speed * dt;
        // The contrail: a point for every pixel it flies.
        while (Math.abs(f.x - f.lastX) >= 1) { f.lastX += f.dir; FB.trail.push({ x: f.lastX - f.dir * 4, y: f.y + 1, a: 0 }); }
        break;
      default:
        f.x += f.dir * f.speed * dt;
    }
  }
  function gone(f) {
    if (f.kind === 'ufo') return f.phase === 'out' && (f.y < -12 || f.x < -20 || f.x > g.W + 20);
    const m = f.kind === 'banner' ? bannerW(f) + 24 : f.kind === 'geese' ? 40 : 34;
    return f.dir > 0 ? f.x > g.W + m : f.x < -m;
  }
  const awake = () => {
    const c = B.cur, guy = G();
    return !(c && ['sleep', 'nap', 'daynap', 'skywatch'].includes(c.name)) && !guy.eyesClosed && !guy.hidden && !guy.swim;
  };
  const SHOUT = {
    jet: ['A PLANE!', 'PLANE!'], banner: ['A PLANE!', 'WHAT DOES IT SAY?'], heli: ['A HELICOPTER!', 'HEY!'], balloon: ['A BALLOON!', 'OOH'],
    blimp: ['AN AIRSHIP!', 'WHAT IS THAT?'], geese: ['GEESE!', 'HONK HONK'], ufo: ['...!', 'WHAT?!'],
  };

  let forceT = 0, forced = false, saveT = 0;
  FB.update = function (dt, env) {
    if (!env.now) return;
    const st = state(), q = CW.stats.q;
    // Preview: ?fly=<kind> (or just ?fly) a few seconds in.
    if (!forced && q && q.has('fly') && (forceT += dt) > 3) {
      forced = true;
      const k = q.get('fly');
      spawn(L.IDS.includes(k) ? k : L.pick(env.now.getMonth()), env);
    }
    if (!FB.cur) {
      const day = daylight(env);
      const k = L.tick(st, dt / 60, day, env.now.getMonth());
      if (k) { spawn(k, env); W().persist(); saveT = 0; }
      else if (day && (saveT += dt) > 120) { saveT = 0; W().persist(); }
    }
    const f = FB.cur;
    if (f) {
      f.t += dt;
      move(f, dt);
      if (gone(f)) FB.cur = null;
      else if (!f.watched && onScreen(f) && f.t > 2) {
        const cur = B.cur;
        // The UFO gets him away from almost anything; the rest only from idling about.
        const can = !cur || LIGHT.has(cur.name) || (f.kind === 'ufo' && cur.prio <= 2 && awake());
        if (can) { f.watched = true; B.pending = { name: 'skywatch', prio: f.kind === 'ufo' ? 2.9 : 2.5, data: f }; }
        else if (!f.glanced) { f.glanced = true; if (awake() && Math.random() < 0.35) say(pick(SHOUT[f.kind]), 1.6); }
      }
    }
    for (const p of FB.trail) { p.a += dt; p.x += (0.6 + env.wind * 2) * dt; }
    if (FB.trail.length && FB.trail[0].a > TRAIL) FB.trail = FB.trail.filter((p) => p.a < TRAIL);
  };
  const TRAIL = 150; // seconds a contrail lasts

  // ---- his reaction --------------------------------------------------------------------------------
  const LINES = {
    jet: (first) => (first ? 'A plane flew over, way up high. The first one since I got here. I waved anyway.'
      : pick(['A plane flew over, very high. I waved anyway.', 'A plane drew a white line right across the sky. People up there with peanuts and little drinks.', 'Saw a plane, a tiny silver one. Too high to see me.'])),
    banner: (first, f) => `A little plane flew past towing a banner: "${f.text}". I shouted "${f.reply}" but it was already gone.`,
    heli: () => pick(['A helicopter! It stopped over the sea for a moment and I jumped and shouted. Then it flew on. So close.', 'A helicopter came by and hung in the air for a bit. I think it was looking at something else.']),
    balloon: () => pick(['A hot-air balloon drifted over the island. I waved until it was a dot.', 'A balloon floated past, slow and quiet. I asked them to take me along.']),
    blimp: () => pick(['An airship floated past, slow as a cloud. Like a flying sausage.', 'Saw an airship today. I did not know they still made those.']),
    geese: () => pick(['Geese flew over in a V, honking. Even they have somewhere to be.', 'A string of geese went over. I honked back. They did not wait for me.']),
    ufo: () => 'Something flew over today. No wings, no sound, lights all round. It stopped over the water right by the island and shone a light into the sea. Then it shot straight up and was gone. I know what I saw.',
  };
  const POINT = { head: -22, a1s: 155, a1e: 12 }, LOOK = { head: -22 };

  A.skywatch = function* (data) {
    const f = data && data === FB.cur ? data : FB.cur, guy = G();
    if (!f) return;
    f.watched = true;
    const st = state(), first = !st.seen[f.kind];
    st.seen[f.kind] = (st.seen[f.kind] || 0) + 1; W().persist();
    const there = () => FB.cur === f && onScreen(f);
    const faceIt = () => { if (Math.abs(f.x - guy.x) > 2) guy.face = f.x < guy.x ? -1 : 1; };
    const watch = (secs, over, fn) => hold('stand', secs, (t) => { faceIt(); return fn ? fn(t) : there(); }, over);
    // Both arms, jumping, like at a ship.
    function* waveAt(secs, words, until) {
      let k = 0;
      yield* hold('cheer', secs, (t) => {
        faceIt();
        if (!there() || (until && until())) return false;
        guy.hop = Math.max(0, Math.sin(t * 9)) * 3;
        guy.setPose('cheer', { head: -14, a1s: 150 + Math.sin(t * 12) * 20, a2s: 150 - Math.sin(t * 12) * 20 });
        if (t > k) { k = t + 2.6; say(pick(words), 1.8); }
      });
      guy.hop = 0;
    }
    try {
      faceIt();
      yield* watch(0.5, LOOK);
      switch (f.kind) {
        case 'jet':
          say(first ? 'A PLANE!' : pick(SHOUT.jet.concat('UP THERE!')), 1.6);
          yield* watch(2.5, POINT);
          if (Math.random() < 0.55) {
            yield* waveAt(rnd(5, 8), ['HEY!', 'DOWN HERE!', 'HELLO-O!', 'HELP!']);
            yield* watch(1.2, LOOK, () => true);
            say(pick(['TOO HIGH', 'THEY CANT SEE ME', 'OH WELL']), 1.8);
          } else {
            yield* watch(rnd(6, 10), LOOK);
            say(pick(['WHERE ARE THEY GOING?', 'LUCKY THEM', 'PEANUTS...']), 1.8);
          }
          yield* watch(2, LOOK, () => true);
          break;
        case 'banner': {
          say(pick(SHOUT.banner), 1.6);
          yield* watch(2, POINT);
          // Wait until the banner is out where he can read it.
          const mid = () => { const bx = f.x - f.dir * (12 + bannerW(f) / 2); return bx > 30 && bx < g.W - 30; };
          yield* watch(8, POINT, () => there() && !mid());
          say(f.text, 2.4);
          yield* watch(2.8, LOOK, () => true);
          say(f.reply, 2);
          yield* watch(2.5, LOOK, () => true);
          break;
        }
        case 'heli': {
          say(pick(SHOUT.heli.slice(0, 1).concat('CHOPPER!')), 1.4);
          const w = W();
          yield* walkTo(() => Math.max(w.shoreL + 4, Math.min(w.shoreR - 4, f.x)), { speed: 26 });
          yield* waveAt(30, ['OVER HERE!', 'HELP!', 'HEY!', 'DOWN HERE!', 'I AM HERE!'], () => f.stopped && !(f.hovering > 0) && Math.abs(f.x - guy.x) > 40);
          guy.hop = 0;
          yield* hold('slump', 2.5);
          say(pick(['SO CLOSE', '...', 'NEXT TIME']), 1.8);
          yield* hold('slump', 2);
          break;
        }
        case 'balloon':
          say(pick(SHOUT.balloon), 1.6);
          yield* watch(3, POINT);
          yield* waveAt(rnd(4, 6), ['TAKE ME WITH YOU!', 'HELLO UP THERE!', 'YOO-HOO!']);
          yield* watch(rnd(8, 14), LOOK);
          say(pick(['BYE BALLOON', 'PRETTY', 'ONE DAY...']), 1.6);
          yield* watch(1.5, LOOK, () => true);
          break;
        case 'blimp':
          say('WHAT IS THAT?', 1.6);
          yield* watch(3, POINT);
          say(pick(['AN AIRSHIP!', 'A BLIMP!']), 1.6);
          yield* watch(rnd(7, 11), LOOK);
          if (Math.random() < 0.5) { say('A FLYING SAUSAGE', 1.6); yield* watch(2, LOOK, () => true); }
          break;
        case 'geese':
          say(pick(SHOUT.geese), 1.4);
          yield* watch(2, POINT);
          if (Math.random() < 0.5) {
            // Flapping along.
            let k = 0;
            yield* hold('cheer', rnd(3.5, 5), (t) => {
              faceIt();
              const a = 110 + Math.sin(t * 10) * 50;
              guy.setPose('cheer', { head: -14, a1s: a, a2s: a, a1e: 4, a2e: 4 });
              if (t > k) { k = t + 1.6; say('HONK!', 1); }
            });
            say(pick(['WAIT FOR ME', 'TAKE ME SOUTH']), 1.8);
          } else {
            yield* watch(rnd(4, 6), LOOK);
            say('GOING SOMEWHERE WARM?', 1.8);
          }
          yield* watch(2, LOOK, () => true);
          break;
        case 'ufo': {
          guy.jitter = 0.4;
          say('...', 1.4);
          yield* watch(30, LOOK, () => there() && f.phase === 'in');
          say(pick(['WHAT?!', '!!!']), 1.4);
          let crouched = false;
          yield* hold('stand', 30, (t) => {
            faceIt();
            if (f.phase !== 'hover') return false;
            if (!crouched && f.ht > 1.5) { crouched = true; say('DONT TAKE ME!', 1.8); guy.setPose('crouch', { head: -10 }); }
          }, LOOK);
          guy.jitter = 0;
          yield* hold('stand', 2.5, faceIt, LOOK);
          yield* hold('scratch', 2.5, (t) => { guy.target.a1e = 150 + Math.sin(t * 14) * 12; });
          say('DID THAT JUST...', 2);
          yield* hold('stand', 2.4);
          say('NOBODY WILL BELIEVE ME', 2.2);
          yield* hold('stand', 2.2);
          break;
        }
      }
      // A plane is worth a line the first time, and now and then after that; the rest every time (once a day).
      const worth = f.kind !== 'jet' || first || Math.random() < 0.3;
      if (worth && CW.journal && !CW.journal.has('sky', (e) => e.d && e.d.id === f.kind)) JW('sky', LINES[f.kind](first, f), { id: f.kind });
    } finally { guy.hop = 0; guy.jitter = 0; }
  };
  B.addCalm('skywatch', 3, () => (FB.cur && !FB.cur.watched && onScreen(FB.cur) && FB.cur.t > 2 ? 60 : 0), 1);

  // ---- drawing ------------------------------------------------------------------------------------
  const JET = ['k.....', 'kkkkkk', '..kk..'];
  const PLANE = ['r.........', 'rr...ww...', 'rrrrrrrrrk', '...rrrr...', '....k.k...'];
  const HELI = ['k...bbbb..', 'kbbbbbbwb.', '....bbbbb.', '...k...k..', '..kkkkkkk.'];
  const UFO = ['...ccc...', '.mmmmmmm.', 'mmmmmmmmm', '..m.m.m..'];
  const BALLOON = ['...xxxxx...', '..xxxxxxx..', '.xxxxxxxxx.', 'xxxxxxxxxxx', 'xxxxxxxxxxx', 'xxxxxxxxxxx', '.xxxxxxxxx.', '.xxxxxxxxx.', '..xxxxxxx..', '...xxxxx...', '....xxx....'];
  const flip = (f) => f.dir < 0;
  // Sprites face right; x is the nose.
  const spr = (rows, f, pal, y) => g.sprite(rows, Math.round(f.x) - (f.dir > 0 ? rows[0].length - 1 : 0), Math.round(y != null ? y : f.y), pal, flip(f));

  // Each column once: the points drift apart a little, and rounding would leave gaps (or double up).
  function drawTrail() {
    const amb = g.ambient, c = [250 * amb[0], 250 * amb[1], 252 * amb[2]], T = FB.trail, done = new Uint8Array(g.W);
    for (let i = 0; i < T.length; i++) {
      const p = T[i], q = T[i + 1] || p;
      const a = 0.5 * (1 - p.a / TRAIL) * Math.min(1, p.a / 1.5 + 0.4), y = Math.round(p.y);
      const s = p.a > 80 ? 2 : p.a > 25 ? 1 : 0;
      let x0 = Math.round(p.x), x1 = Math.round(q.x);
      if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= g.W || done[x]) continue;
        done[x] = 1;
        g.blend(x, y, c, a);
        if (s) { g.blend(x, y - s, c, a * 0.45); g.blend(x, y + s, c, a * 0.45); }
      }
    }
  }
  function drawJet(f) { spr(JET, f, { k: g.lit([232, 236, 242]) }); }
  function drawBanner(f, env) {
    const P = { r: g.lit([206, 60, 52]), w: g.lit([200, 226, 246]), k: g.lit([50, 50, 56]) };
    spr(PLANE, f, P);
    // Propeller.
    const nx = Math.round(f.x) + f.dir, ny = Math.round(f.y) + 2, blur = Math.floor(env.t * 30) % 2;
    g.px(nx, ny - 1 - blur, P.k); g.px(nx, ny + 1 + blur, P.k);
    // The banner on its rope, fluttering.
    const bw = bannerW(f), tail = Math.round(f.x) - f.dir * 10, ry = Math.round(f.y) + 2;
    const x0 = f.dir > 0 ? tail - 10 - bw : tail + 10;
    g.line(tail, ry, f.dir > 0 ? x0 + bw : x0, ry + 1, g.lit([120, 110, 96]));
    const cloth = g.lit([248, 242, 222]), edge = g.lit([206, 60, 52]), ink = g.lit([170, 40, 40]);
    const fl = (i) => Math.round(Math.sin(i * 0.35 - env.t * 7 * f.dir) * 0.9);
    for (let i = 0; i < bw; i++) {
      const x = x0 + i, y = ry - 4 + fl(i);
      g.px(x, y, edge); for (let j = 1; j < 8; j++) g.px(x, y + j, cloth); g.px(x, y + 8, edge);
    }
    for (let k = 0; k < f.text.length; k++) { const cx = x0 + 3 + k * 4; g.text(f.text[k], cx, ry - 2 + fl(cx - x0 + 1), ink); }
  }
  function drawHeli(f, env) {
    const P = { b: g.lit([56, 92, 70]), w: g.lit([170, 210, 230]), k: g.lit([40, 40, 44]) };
    const y = f.y + Math.round(Math.sin(f.t * 2.2) * 0.7);
    spr(HELI, f, P, y);
    // Rotors: the big one blurs, the tail one blinks.
    const mx = Math.round(f.x) - f.dir * 3, ry = Math.round(y) - 2, fr = Math.floor(env.t * 24) % 2;
    g.px(mx, ry + 1, P.k);
    g.line(mx - (fr ? 6 : 3), ry, mx + (fr ? 6 : 3), ry, P.k);
    if (fr) g.px(Math.round(f.x) - f.dir * 9, Math.round(y) - 1, P.k);
  }
  function drawBalloon(f, env) {
    const [a, b] = f.pal.map((c) => g.lit(c));
    const x0 = Math.round(f.x) - 5, y0 = Math.round(f.y + Math.sin(f.t * 0.35 + f.ph) * 1.5);
    for (let j = 0; j < BALLOON.length; j++) for (let i = 0; i < 11; i++) if (BALLOON[j][i] === 'x') g.px(x0 + i, y0 + j, Math.floor((i + 1) / 2) % 2 ? b : a);
    g.blend(x0 + 3, y0 + 2, [255, 255, 255], 0.45); g.blend(x0 + 2, y0 + 3, [255, 255, 255], 0.35); g.blend(x0 + 2, y0 + 4, [255, 255, 255], 0.25);
    const rope = g.lit([90, 70, 50]), basket = g.lit([140, 96, 56]);
    for (const r of [11, 12]) { g.px(x0 + 4, y0 + r, rope); g.px(x0 + 6, y0 + r, rope); }
    g.rect(x0 + 4, y0 + 13, 3, 2, basket);
    if (Math.sin(f.t * 0.9 + f.ph) > 0.8) { g.px(x0 + 5, y0 + 11, g.pack([255, 200, 80])); g.px(x0 + 5, y0 + 10, g.pack([255, 140, 50])); }
  }
  function drawBlimp(f) {
    const body = g.lit([200, 204, 212]), shade = g.lit([150, 156, 168]), dark = g.lit([70, 74, 84]);
    const cx = Math.round(f.x) - f.dir * 9, cy = Math.round(f.y);
    for (let dx = -9; dx <= 9; dx++) {
      const h = Math.round(3.2 * Math.sqrt(Math.max(0, 1 - (dx / 9.6) * (dx / 9.6))));
      for (let dy = -h; dy <= h; dy++) g.px(cx + dx, cy + dy, dy >= h - 1 && h > 1 ? shade : body);
    }
    // Fins at the back, the gondola under the middle.
    const bx = cx - f.dir * 9;
    g.px(bx - f.dir, cy - 3, dark); g.px(bx - f.dir, cy - 2, dark); g.px(bx, cy - 2, dark);
    g.px(bx - f.dir, cy + 3, dark); g.px(bx - f.dir, cy + 2, dark); g.px(bx, cy + 2, dark);
    g.rect(cx - 2, cy + 4, 4, 1, dark);
    g.px(cx + f.dir * 1, cy + 4, g.lit([250, 230, 150]));
  }
  const GOOSE = [['k...k', '.kkk.'], ['.kkk.', 'k...k']];
  function drawGeese(f) {
    const c = { k: g.lit([56, 56, 62]) };
    for (let i = 0; i < f.n; i++) {
      const rank = Math.ceil(i / 2), side = i % 2 ? -1 : 1;
      const x = Math.round(f.x) - f.dir * rank * 6 - 2, y = Math.round(f.y) + side * rank * 3;
      g.sprite(GOOSE[Math.floor(f.t * 3 + i * 0.7) % 2], x, y, c, false);
    }
  }
  function drawUfo(f, env) {
    const x = Math.round(f.x), y = Math.round(f.y + (f.phase === 'hover' ? Math.sin(f.t * 4) * 1.2 : 0));
    if (f.phase === 'hover' && f.ht > 1.5 && f.ht < f.stay - 1.2) {
      // The light, down into the sea.
      const wl = Math.round(W().wl) + 2, a = 0.16 + Math.sin(f.t * 9) * 0.03;
      for (let yy = y + 3; yy <= wl; yy++) {
        const hw = Math.floor((yy - y) / 11);
        for (let dx = -hw; dx <= hw; dx++) g.blend(x + dx, yy, [190, 255, 210], a);
      }
      g.glow(x, wl, 4, [190, 255, 210], 0.25);
    }
    const P = { c: g.lit([170, 230, 240]), m: g.lit([160, 166, 176]) };
    g.sprite(UFO, x - 4, y - 2, P, false);
    const LIGHTS = [[255, 80, 80], [120, 255, 120], [255, 230, 90]];
    for (let i = 0; i < 4; i++) g.px(x - 3 + i * 2, y, g.pack(LIGHTS[(Math.floor(env.t * 6) + i) % 3]));
  }

  // High up (behind the clouds): jets and their trails. Lower (in front of the clouds): the rest.
  FB.drawHigh = function () {
    if (FB.trail.length) drawTrail();
    if (FB.cur && FB.cur.kind === 'jet') drawJet(FB.cur);
  };
  FB.drawLow = function (env) {
    const f = FB.cur;
    if (!f) return;
    if (f.kind === 'banner') drawBanner(f, env);
    else if (f.kind === 'heli') drawHeli(f, env);
    else if (f.kind === 'balloon') drawBalloon(f, env);
    else if (f.kind === 'blimp') drawBlimp(f);
    else if (f.kind === 'geese') drawGeese(f);
  };
  // Over the sea (its light reaches the water).
  FB.drawOver = function (env) {
    if (FB.cur && FB.cur.kind === 'ufo') drawUfo(FB.cur, env);
  };
})();
