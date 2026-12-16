// Treasures: picking up what washed ashore and keeping it in his chest, playing with his keepsakes,
// and digging where the treasure map says.
(function () {
  const B = CW.brain, A = B.A;
  const { hold, walkTo, outward, shoreFor, headY, hop, hammer, say, rnd, pick, log } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures;
  const FL = CW.findLogic, FD = CW.finds, g = CW.gfx;

  // First reaction to each find.
  const REACT = {
    seaglass: 'PRETTY', starfish: 'HI LITTLE GUY', conch: 'I HEAR THE SEA', float: 'A GLASS FLOAT',
    coin: 'GOLD!', duck: 'SQUEAK!', compass: 'NORTH... THERE', watch: 'TICK TOCK', shipbottle: 'HOW DID THEY?',
    bell: 'DING!', map: 'X MARKS THE SPOT', pearl: 'SHINY!', hat: 'AYE AYE!', crown: 'A CROWN!',
    brick: 'OUCH! STEPPED ON IT', flipflop: 'NOW I NEED THE OTHER ONE', teddy: 'HELLO MR WET', dino: 'RAWR!',
    cassette: 'NO PLAYER...', snowglobe: 'SNOW!', cube: 'I WILL SOLVE IT. ONE DAY.', mug: 'WORLDS BEST DAD',
    radio: 'A RADIO! HELLO WORLD?', tshirt: 'A CLEAN SHIRT!', hawaii: 'ALOHA!', stripes: 'OOH LA LA', cap: 'SPORTY', strawhat: 'PROPER ISLAND HAT',
    beanie: 'FOR... WINTER?', heartshades: 'OH YES', tie: 'FOR MEETINGS',
  };

  function* toChest(lid) {
    const guy = G(), c = S().finds;
    yield* walkTo(FD.chestX() + 6);
    guy.face = -1;
    c.lidT = lid || 3;
    yield* hold('crouch', 1.1, null, { a1s: 60 });
  }

  // ---- something on the beach ---------------------------------------------------------------------
  A.beachcomb = function* () {
    const guy = G(), w = W(), st = S(), c = st.finds;
    if (!c.drift && !c.held) FD.spawn(CW.stats.q.get('find'), true); // asked for from the debug panel: there is something
    if (c.drift && !c.drift.landed) {
      // Still floating in: wait for it at the water's edge.
      yield* walkTo(c.drift.side > 0 ? w.shoreR - 6 : w.shoreL + 6);
      guy.face = c.drift.side;
      yield* hold('stand', 90, () => !(c.drift && !c.drift.landed), { head: 6 });
    }
    let id = c.held;
    if (!id) {
      if (!c.drift || !c.drift.landed) return;
      const d = c.drift, x = FD.landedX();
      say('!', 1.2);
      yield* hold('stand', 0.8, null, { head: -6 });
      yield* walkTo(x - d.side * 4);
      guy.face = d.side;
      yield* hold('crouch', rnd(1.5, 2.5), (t) => {
        guy.target.a1s = 70 + Math.sin(t * 9) * 15;
        if (Math.random() < 0.08) FX().puff(x, w.groundY(x), [214, 190, 140], 1);
      });
      id = d.id;
      // Held is saved: if anything interrupts him now, it still ends up in the chest.
      c.held = id; c.drift = null; st.save();
    }
    const it = FL.byId[id], had = c.have[id] | 0;
    guy.prop = 'find'; guy.findId = id;
    try {
      yield* hold('stand', 1.6, null, { a1s: 120, a1e: 40, head: -14 });
      say(it.name, 2.2);
      yield* hold('stand', 2.2, null, { a1s: 120, a1e: 40, head: -14 });
      if (it.tier === 'legendary') {
        for (let i = 0; i < 8; i++) FX().sparkle(guy.x + guy.face * 3, headY() - 2);
        say('WOW!', 1.6);
        yield* hop(2.5);
      } else if (it.tier === 'rare' && !had) { say('!!', 1.2); yield* hop(1.5); }
      say(had ? (it.stack ? pick(['MORE!', 'ANOTHER', 'NICE']) : pick(['ANOTHER ONE?', 'AGAIN!', 'HUH'])) : REACT[id], 2);
      yield* hold('stand', 2, null, { a1s: 100, a1e: 50, head: -4 });
      if (it.wear && !had) {
        // Straight on his head, just for a moment.
        guy.prop = null; guy.hat = it.wear;
        say(it.wear === 'crown' ? 'KING OF THE ISLAND!' : 'CAPTAIN ON DECK!', 2.2);
        yield* hold('cheer', 2.5);
        guy.hat = null; guy.prop = 'find';
      }
      if (it.cloth) {
        // Clothes go straight on, not in the chest.
        const r = st.addFind(id);
        if (CW.journal) CW.journal.add('find', CW.journalLogic.findLine(id), { id, tier: it.tier, first: !!(r && r.first) });
        c.outfit = { ...(c.outfit || {}), [it.cloth]: id }; c.held = null; st.save();
        guy.prop = null; guy.findId = null; guy.wear = c.outfit;
        yield* hold('crouch', 1.2);
        say(pick(['HOW DO I LOOK?', 'FITS!', 'STYLISH', 'LOOKING SHARP']), 2);
        yield* hold('cheer', 2.2);
        yield* hold('stand', 1.5, null, { a1s: 30, a1e: 90, head: -10 });
        // More than one thing to wear: he needs a wardrobe.
        const clothes = FL.ITEMS.filter((x) => x.cloth && c.have[x.id]).length;
        if (!c.wardrobe && clothes >= 2 && st.st.st.hut >= 6 && !st.sites.hut.flooded) {
          say('I NEED A WARDROBE', 1.8);
          yield* walkTo(FD.wardrobeX());
          guy.face = 1; guy.prop = 'hammer';
          yield* hammer(rnd(5, 8), 'stand');
          guy.prop = null; c.wardrobe = true; st.save();
          if (CW.journal) CW.journal.add('find', 'Hammered a few pegs into the hut wall. I have a wardrobe now. Very civilised.', { id, tier: it.tier });
          say(pick(['VERY CIVILISED', 'A PROPER WARDROBE']), 2);
          yield* hold('stand', 1.5);
        }
        return;
      }
      if (!c.chest) {
        // The first find: he needs somewhere to keep things.
        yield* walkTo(FD.chestX() + 6);
        guy.face = -1;
        say('NEED A BOX', 1.6);
        guy.prop = 'hammer';
        yield* hammer(rnd(5, 8), 'kneel');
        c.chest = true; st.save();
        guy.prop = 'find';
        say('THERE', 1.2);
        yield* hold('stand', 1);
      }
      yield* toChest(4);
      const r = st.addFind(id);
      if (CW.journal) CW.journal.add('find', CW.journalLogic.findLine(id), { id, tier: (CW.findLogic.byId[id] || {}).tier, first: !!(r && r.first) });
      c.held = null; st.save();
      guy.prop = null; guy.findId = null;
      say(r && r.first ? pick(['MINE!', 'KEEPING IT', 'TREASURE!']) : pick(['IN YOU GO', 'SAFE']), 1.6);
      yield* hold('stand', 1.5);
    } finally {
      if (guy.prop === 'find' || guy.prop === 'hammer') guy.prop = null;
      guy.findId = null; guy.hat = null;
    }
  };
  // Changing clothes: when the weather asks for it, and now and then just because.
  const DRESS_SAY = {
    shades: ['TOO DARK FOR SHADES', 'NO SUN NO SHADES'], hot: ['TOO HOT FOR WOOL', 'PHEW. HAT OFF.'],
    rain: ['A HAT FOR THE RAIN', 'KEEP MY HEAD DRY'], sun: ['SUN HAT TIME', 'THAT SUN!'],
    cosy: ['WOOLLY HAT FOR THE NIGHT', 'COSY'], whim: ['TIME FOR A CHANGE', 'NEW LOOK', 'WHAT TO WEAR...'],
  };
  let lastDress = Date.now();
  const dressWhy = (e) => {
    const c = S().finds;
    if (!c || !FL.ITEMS.some((it) => it.cloth && c.have[it.id]) || CW.stats.q.get('wear') != null) return null;
    const why = FL.misfit(c.outfit, c.have, FD.wx(e));
    if (why) return why;
    return FD.hasWardrobe() && Date.now() - lastDress > 3 * 3600e3 ? 'whim' : null;
  };
  A.dress = function* () {
    const guy = G(), st = S(), c = st.finds, e = CW.env, why = dressWhy(e);
    if (!why) return;
    lastDress = Date.now();
    say(pick(DRESS_SAY[why]), 1.8);
    if (FD.hasWardrobe()) {
      yield* walkTo(FD.wardrobeX() + 1);
      guy.face = -1;
      yield* hold('stand', rnd(2.5, 4), (t) => { guy.target.a1s = 120 + Math.sin(t * 7) * 25; guy.target.head = -4; });
    } else yield* hold('stand', 1.5, (t) => { guy.target.a1s = 150 + Math.sin(t * 6) * 15; });
    let next = FL.suit(c, FD.wx(e));
    if (why === 'whim') for (let i = 0; i < 4 && JSON.stringify(next) === JSON.stringify(c.outfit || {}); i++) next = FL.suit(c, FD.wx(e));
    c.outfit = next; guy.wear = next; st.save();
    yield* hold('stand', 1.5, null, { a1s: 30, a1e: 90, head: -10 });
    if (why === 'whim' || Math.random() < 0.4) say(pick(['HOW DO I LOOK?', 'BETTER', 'THAT IS THE ONE']), 1.6);
    yield* hold('stand', 1);
  };
  B.addCalm('dress', 3, (e) => { const why = dressWhy(e); return !why ? 0 : why === 'whim' ? 3 : 40; }, 2);
  B.addCalm('beachcomb', 3, (e) => {
    const c = S().finds;
    return c && ((c.drift && c.drift.landed) || c.held) && e.dark < 0.6 && e.storm < 0.4 ? 40 : 0;
  }, 1);

  // ---- playing with a keepsake --------------------------------------------------------------------
  function drawDuck(d, env) {
    const w = W(), wl = Math.round(w.wl);
    FD.drawItem('duck', d.x + Math.sin(env.t * 0.6) * 2, wl + 1 + (Math.sin(env.t * 2.2) > 0.3 ? 1 : 0), d.flip);
  }
  function drawCoin(k) {
    if (!k.up) return;
    const J = G().joints(), h = J.h1, y = h[1] - 2 - Math.sin(Math.min(1, k.t / 0.9) * Math.PI) * 14;
    g.px(Math.round(h[0]), Math.round(y), g.lit(Math.floor(k.t * 12) % 2 ? [255, 226, 110] : [180, 130, 30]));
  }

  const playable = (e) => {
    const c = S().finds;
    return FL.ITEMS.filter((it) => it.play && c.have[it.id] && !(it.play === 'sun' && e.dark > 0.4) && !(it.play === 'float' && e.storm > 0.3));
  };

  A.keepsake = function* (data, p) {
    const guy = G(), w = W(), st = S(), c = st.finds, env = CW.env;
    let it = p.id && FL.byId[p.id];
    if (!it) {
      const own = playable(env), fresh = own.filter((x) => x.id !== B.lastKeep);
      if (!own.length || !c.chest) return;
      it = pick(fresh.length ? fresh : own);
    }
    p.id = it.id; B.lastKeep = it.id;
    const atHut = it.id === 'bell' && st.st.st.hut >= 4 && !st.sites.hut.flooded;
    try {
      if (!atHut) {
        yield* toChest(3);
        guy.prop = 'find'; guy.findId = it.id;
        yield* hold('stand', 0.8);
      }
      switch (it.play) {
        case 'sun': {
          guy.face = env.sunX > guy.x ? 1 : -1;
          yield* hold('stand', rnd(5, 8), () => {
            const J = guy.joints();
            if (Math.random() < 0.06) FX().sparkle(J.h1[0], J.h1[1] - 2);
          }, { a1s: 150, a1e: 20, head: -20 });
          say(pick(['PRETTY', 'SO SHINY', 'OOH']), 1.6);
          yield* hold('stand', 1.5);
          break;
        }
        case 'blow': {
          yield* walkTo(shoreFor(guy.x));
          guy.face = outward(guy.x);
          let next = 0;
          yield* hold('stand', 4, (t) => {
            if (t > next) { next = t + 0.5; FX().note(guy.x + guy.face * 4, headY() + 1); }
          }, { a1s: 100, a1e: 140, head: -10, lean: -6 });
          say('TOOOOOT', 1.8);
          if (Math.random() < 0.3) { CW.island.callGull(Math.round(guy.x - guy.face * 8)); say('?', 1); }
          yield* hold('stand', 2.5, null, { head: -8 });
          break;
        }
        case 'flip': {
          const k = { t: 0, up: false };
          B.props.coin = { front: true, draw: () => drawCoin(k) };
          for (let i = 0; i < 3; i++) {
            k.up = true; k.t = 0;
            yield* hold('stand', 0.9, (t) => { k.t = t; }, { a1s: 70, a1e: 70, head: -16 });
            k.up = false;
            say(pick(['HEADS!', 'TAILS!']), 1.1);
            yield* hold('stand', 1.4, null, { a1s: 60, a1e: 80, head: 10 });
          }
          delete B.props.coin;
          break;
        }
        case 'float': {
          yield* walkTo(shoreFor(guy.x));
          guy.face = outward(guy.x);
          yield* hold('crouch', 1, null, { a1s: 70 });
          guy.prop = null;
          const d = { x: Math.round(guy.x + guy.face * 7), flip: guy.face < 0 };
          B.props.duck = { draw: (e) => drawDuck(d, e) };
          say('SQUEAK', 1.2);
          yield* hold('sit', rnd(12, 20), () => { if (Math.random() < 0.004) say('SQUEAK', 1); }, { head: 10 });
          yield* hold('crouch', 1, null, { a1s: 80 });
          delete B.props.duck;
          guy.prop = 'find';
          break;
        }
        case 'compass': {
          yield* hold('stand', 2, null, { a1s: 70, a1e: 70, head: 22 });
          for (let i = 0; i < 4; i++) { guy.face = -guy.face; yield* hold('stand', 1.1, null, { a1s: 70, a1e: 70, head: 22 }); }
          say('NORTH IS...', 1.4);
          yield* hold('stand', 1.4, null, { a1s: 70, a1e: 70, head: 22 });
          say(pick(['THAT WAY!', 'HM. WATER.', 'EVERYWHERE']), 1.6);
          yield* hold('stand', 2, null, { a1s: 90, a1e: 0, a2s: 70, a2e: 70 });
          break;
        }
        case 'watch': {
          yield* hold('stand', 3, null, { a1s: 140, a1e: 150, head: 12 });
          say('TICK... TOCK', 1.6);
          yield* hold('stand', 2.5, null, { a1s: 140, a1e: 150, head: 12 });
          yield* hold('stand', 1.5, null, { a1s: 70, a1e: 70, head: 22 });
          say(pick(['STILL 3:15', 'LUNCH TIME?', 'NO HURRY']), 1.8);
          yield* hold('stand', 1.5);
          break;
        }
        case 'admire': {
          guy.face = outward(guy.x);
          yield* hold('sit', rnd(15, 25), null, { a1s: 70, a1e: 70, head: 18 });
          say(pick(['ONE DAY...', 'SOMEDAY', 'TINY SAILS']), 1.8);
          yield* hold('sit', 2);
          break;
        }
        case 'ring': {
          if (atHut) {
            const h = st.sites.hut;
            yield* walkTo(h.x0 - 5);
            guy.face = 1;
            for (let i = 0; i < 2; i++) {
              c.bellT = 1.6;
              yield* hold('stand', 1.6, null, { a1s: 150, a1e: 10, head: -16 });
              yield* hold('stand', 0.5);
            }
          } else {
            yield* hold('stand', 2.5, (t) => { guy.target.a1s = 120 + Math.sin(t * 14) * 15; }, { a1e: 30 });
          }
          say('DING DING!', 1.6);
          yield* hold('stand', 1.5);
          break;
        }
        case 'wear': {
          guy.prop = null; guy.hat = it.wear;
          if (it.wear === 'captain') {
            say('CAPTAIN ON DECK!', 1.8);
            yield* hold('stand', 2.5, null, { a1s: 150, a1e: 160, head: -4 });
            for (const tx of [w.shoreL + 6, w.shoreR - 6]) yield* walkTo(tx, { speed: 9 });
            say(pick(['ALL CLEAR!', 'STEADY...', 'LAND HO?']), 1.6);
            yield* hold('stand', 2, null, { a1s: 150, a1e: 160 });
          } else {
            say('KING OF THE ISLAND', 2);
            yield* hold('cheer', 2);
            yield* hold('sit', rnd(15, 25), () => { if (Math.random() < 0.003) say(pick(['ROYAL...', 'HM HM'])); }, { lean: -8, head: -6 });
          }
          guy.hat = null; guy.prop = 'find';
          break;
        }
      }
      if (!atHut) {
        yield* toChest(2.5);
        guy.prop = null; guy.findId = null;
        yield* hold('stand', 1);
      }
    } finally {
      delete B.props.coin; delete B.props.duck;
      guy.hat = null; if (guy.prop === 'find') guy.prop = null; guy.findId = null;
    }
  };
  // More keepsakes, more often (one conch alone would get old fast).
  B.addCalm('keepsake', 2, (e) => (S().finds && S().finds.chest && e.storm < 0.4 && e.dark < 0.7 ? Math.min(0.9, 0.25 * playable(e).length) : 0), 300);

  // ---- the treasure map ---------------------------------------------------------------------------
  function drawHole(hole) {
    const w = W(), gy = w.groundY(hole.x), x0 = Math.round(hole.x) - 3;
    const dk = g.lit([120, 96, 62]), dd = g.lit([78, 60, 40]), sand = g.lit([226, 204, 150]);
    if (hole.d > 0) {
      g.rect(x0, gy, 7, 1, dk);
      if (hole.d > 1) g.rect(x0 + 1, gy + 1, 5, 1, dd);
      if (hole.d > 2) g.rect(x0 + 2, gy + 2, 3, 1, dd);
      // The pile of sand next to it.
      const n = Math.min(3, Math.ceil(hole.d));
      for (let k = 0; k < n; k++) g.rect(x0 + 8 + k, gy - n + k, 3 - k, n - k, sand);
    }
  }
  function drawX(x) {
    const w = W(), gy = w.groundY(x), c = g.lit([140, 104, 66]), xi = Math.round(x);
    for (let i = -2; i <= 2; i++) { g.px(xi + i, gy - 1, i === 0 ? c : g.lit([226, 204, 150])); }
    g.px(xi - 2, gy, c); g.px(xi + 2, gy, c); g.px(xi - 1, gy - 1, c); g.px(xi + 1, gy - 1, c); g.px(xi, gy - 1, c);
  }
  function drawBox(b) {
    const w = W(), gy = w.groundY(b.x);
    FD.drawItem('box', b.x, gy - 1, false);
    if (b.open) {
      g.rect(Math.round(b.x) - 2, gy - 4, 5, 1, g.lit([255, 226, 110]));
      if (Math.random() < 0.15) FX().sparkle(b.x, gy - 5);
    }
  }

  // The most open stretch of sand: farthest from everything standing on the island.
  function openSpot() {
    const w = W(), st = S(), s = st.st.st, busy = [];
    const add = (a, b) => busy.push([Math.min(a, b), Math.max(a, b)]);
    add(w.fire.x - 6, w.fire.x + 6);
    if (S().finds.chest) add(FD.chestX() - 12, FD.chestX() + 12);
    add(w.palm.x - 17, w.palm.x + 3);
    if (w.hammock) add(w.hammock.x1, w.hammock.post + 1);
    if (s.hut > 0) add(st.sites.hut.x - 19, st.sites.hut.x + (s.hut >= 5 ? 39 : 19));
    if (s.garden > 0 || s.hut >= 7) add(st.sites.garden.x - 14, st.sites.garden.x + 14);
    if (s.raft > 0) add(st.sites.raft.x - 12, st.sites.raft.x + 12);
    if (w.castle.x) add(w.castle.x - 8, w.castle.x + 8);
    if (st.salvage && st.salvage.have.barrel) add(CW.salvage.barrelX() - 4, CW.salvage.barrelX() + 4);
    let bestX = null, bestD = -1;
    for (let x = Math.ceil(w.shoreL + 8); x <= w.shoreR - 12; x += 2) {
      let d = Infinity;
      for (const [a, b] of busy) d = Math.min(d, x >= a && x <= b ? 0 : Math.min(Math.abs(x - a), Math.abs(x - b)));
      if (d > bestD) { bestD = d; bestX = x; }
    }
    return bestX == null ? w.cx : bestX;
  }

  A.treasure = function* (data, p) {
    const guy = G(), w = W(), st = S(), c = st.finds;
    if (c.map !== 'have') return;
    if (p.spot == null) {
      yield* toChest(3);
      guy.prop = 'find'; guy.findId = 'map';
      yield* hold('stand', 4, null, { a1s: 70, a1e: 60, head: 24 });
      say('HMM...', 1.4);
      yield* hold('stand', 1.6, null, { a1s: 70, a1e: 60, head: 24 });
      say('FROM THE PALM...', 1.8);
      // Pace it out from the palm to where the X must be.
      const spot = openSpot();
      yield* walkTo(w.palm.x + (spot > w.palm.x ? 4 : -4));
      const dir = spot > guy.x ? 1 : -1;
      guy.face = dir;
      const paces = Math.max(3, Math.min(12, Math.round(Math.abs(spot - 6 * dir - guy.x) / 4)));
      const step = (spot - 6 * dir - guy.x) / paces;
      for (let i = 1; i <= paces; i++) {
        yield* walkTo(guy.x + step, { speed: 8 });
        say(String(i), 0.6);
        yield* hold('stand', 0.35);
      }
      p.spot = Math.round(spot - w.cx);
      guy.prop = null; guy.findId = null;
    }
    const x = Math.round(w.clampX(w.cx + p.spot));
    const hole = { x, d: 0 }, box = { x, open: false };
    try {
      yield* walkTo(x - 6);
      guy.face = 1;
      B.props.xmark = { draw: () => drawX(x) };
      say('X!', 1.2);
      yield* hold('crouch', 1.2, null, { head: 16 });
      delete B.props.xmark;
      B.props.hole = { draw: () => drawHole(hole) };
      yield* hold('crouch', rnd(14, 22), (t, dt) => {
        hole.d = Math.min(3, hole.d + dt * 0.22);
        guy.target.a1s = 60 + Math.abs(Math.sin(t * 7)) * 50; guy.target.a1e = 20;
        if (Math.random() < 0.15) FX().puff(x, w.groundY(x) - 1, [214, 190, 140], 1);
        if (Math.random() < 0.004) say(pick(['DEEPER...', 'HUFF', 'ANY MOMENT']), 1.2);
      });
      say('CLUNK!', 1.4);
      yield* hold('stand', 1, null, { head: 20 });
      yield* hold('crouch', 1.5, null, { a1s: 80 });
      B.props.box = { draw: () => drawBox(box) };
      yield* hold('stand', 1, null, { head: 18 });
      box.open = true;
      for (let i = 0; i < 10; i++) FX().sparkle(x, w.groundY(x) - 5);
      say('TREASURE!!', 2);
      yield* hop(2);
      const coins = Math.round(rnd(5, 12));
      const extra = Math.random() < 0.4 ? 'pearl' : Math.random() < 0.25 ? 'compass' : null;
      st.addFind('coin', coins);
      if (extra) st.addFind(extra);
      c.map = 'dug'; st.save();
      log(`dug up the treasure: ${coins} coins` + (extra ? ' and a ' + extra : ''));
      if (CW.journal) CW.journal.add('find', `Followed the treasure map, paced it out and dug. A box with ${coins} gold coins` + (extra ? ` and a ${extra}` : '') + '!', { id: 'map', tier: 'rare', coins });
      say(coins + ' GOLD COINS' + (extra ? '!' : ''), 2.2);
      yield* hold('cheer', 2);
      delete B.props.box;
      guy.prop = 'find'; guy.findId = 'box';
      // Fill the hole back in, then put it all away.
      yield* hold('crouch', 3, (t, dt) => { hole.d = Math.max(0, hole.d - dt * 1.2); });
      delete B.props.hole;
      yield* toChest(4);
      guy.prop = null; guy.findId = null;
      say('RICH!', 1.4);
      yield* hold('stand', 1.5);
    } finally {
      delete B.props.xmark; delete B.props.hole; delete B.props.box;
      if (guy.prop === 'find') guy.prop = null; guy.findId = null;
    }
  };
  B.addCalm('treasure', 2, (e) => {
    const c = S().finds;
    return c && c.map === 'have' && (e.dayPart === 'morning' || e.dayPart === 'day' || e.dayPart === 'lunch') && e.dark < 0.3 && e.storm < 0.2 && W().visHalf >= 30 ? 8 : 0;
  }, 30);
})();
