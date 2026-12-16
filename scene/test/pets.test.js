const test = require('node:test');
const assert = require('node:assert');
const { petLogic: L } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const day = { dark: 0, storm: 0 }, dusk = { dark: 0.5, storm: 0 }, night = { dark: 1, storm: 0 }, rough = { dark: 0, storm: 0.6 };

test('a wild animal only gets to know him the first time, whatever he does', () => {
  const st = L.normalize(null);
  assert.strictEqual(L.stage('bird', st.bird.trust), 'wild');
  const r = L.visit(st, 'bird', { fed: true, fav: true });
  assert.deepStrictEqual({ ...r }, { before: 0, after: 1, friend: false });
  assert.strictEqual(st.bird.visits, 1);
});

test('feeding builds trust, its favourite food twice as fast, until it is a friend', () => {
  const st = L.normalize(null);
  L.visit(st, 'turtle', {});
  assert.strictEqual(L.visit(st, 'turtle', { fed: true }).after, 2);
  assert.strictEqual(L.visit(st, 'turtle', { fed: false }).after, 2);
  assert.strictEqual(L.visit(st, 'turtle', { fed: true, fav: true }).after, 4);
  assert.strictEqual(L.stage('turtle', 4), 'curious');
  const last = L.visit(st, 'turtle', { fed: true, fav: true });
  assert.strictEqual(last.after, L.KINDS.turtle.need);
  assert.strictEqual(last.friend, true);
  assert.strictEqual(L.stage('turtle', st.turtle.trust), 'friend');
  assert.strictEqual(L.visit(st, 'turtle', { fed: true, fav: true }).friend, false, 'becomes a friend once');
});

test('it takes a few visits: never a friend in fewer than three', () => {
  for (const k of Object.keys(L.KINDS)) {
    const st = L.normalize(null);
    let n = 0;
    while (L.stage(k, st[k].trust) !== 'friend') { L.visit(st, k, { fed: true, fav: true }); n++; }
    assert.ok(n >= 3 && n <= 5, k + ' took ' + n);
  }
});

test('the more it trusts him, the closer he can get', () => {
  for (const k of Object.keys(L.KINDS)) {
    let prev = Infinity;
    for (let t = 0; t <= L.KINDS[k].need; t++) { const d = L.reach(k, t); assert.ok(d <= prev, k + ' ' + t); prev = d; }
    assert.strictEqual(L.reach(k, L.KINDS[k].need), 0);
    assert.ok(L.reach(k, 0) >= 20);
  }
});

test('who comes when: birds and fish by day, the turtle also at dusk, nobody in a storm', () => {
  assert.ok(L.canVisit('bird', day) && !L.canVisit('bird', dusk) && !L.canVisit('bird', night));
  assert.ok(L.canVisit('turtle', day) && L.canVisit('turtle', dusk) && !L.canVisit('turtle', night));
  assert.ok(L.canVisit('fish', day) && !L.canVisit('fish', night));
  for (const k of Object.keys(L.KINDS)) assert.ok(!L.canVisit(k, rough), k);
});

test('the visitor is whoever has waited longest; pets with a home no longer visit', () => {
  const st = L.normalize(null);
  st.nextAt = { bird: 500, turtle: 200, fish: 900 };
  assert.strictEqual(L.due(st, 100, day), null);
  assert.strictEqual(L.due(st, 600, day), 'turtle');
  assert.strictEqual(L.due(st, 600, night), null);
  st.turtle.home = true;
  assert.strictEqual(L.due(st, 600, day), 'bird');
  st.quietUntil = 1000;
  assert.strictEqual(L.due(st, 950, day), null, 'a quiet spell after each visit');
  assert.strictEqual(L.due(st, 1000, day), 'bird');
});

test('a missed visit comes back sooner', () => {
  const rnd = rng(3);
  for (const k of Object.keys(L.KINDS)) {
    const [a, b] = L.KINDS[k].gap;
    for (let i = 0; i < 200; i++) {
      const g = L.gapMin(k, rnd), m = L.gapMin(k, rnd, true);
      assert.ok(g >= a && g <= b, k + ' ' + g);
      assert.ok(m >= a / 3 && m <= b / 3, k + ' missed ' + m);
    }
  }
});

test('a house needs materials from his pile (a birdhouse: two planks or a crate)', () => {
  assert.deepStrictEqual({ ...L.houseNeeds('bird', { plank: 2 }) }, { plank: 2 });
  assert.deepStrictEqual({ ...L.houseNeeds('bird', { plank: 1, crate: 1 }) }, { crate: 1 });
  assert.strictEqual(L.houseNeeds('bird', { plank: 1 }), null);
  assert.strictEqual(L.houseNeeds('turtle', { wood: 3, cloth: 1 }), null);
  assert.deepStrictEqual({ ...L.houseNeeds('turtle', { wood: 5, cloth: 1, rope: 2 }) }, { wood: 3, cloth: 1, rope: 1 });
  assert.deepStrictEqual({ ...L.houseNeeds('fish', {}) }, {}, 'a rock pool is just stones');
});

test('saved pets are cleaned up on load', () => {
  const st = L.normalize({ bird: { trust: 99, home: 1, visits: 4 }, turtle: { trust: -3 }, dragon: { trust: 2 }, nextAt: { bird: 'x', fish: 77 }, quietUntil: 5 });
  assert.strictEqual(st.bird.trust, L.KINDS.bird.need);
  assert.strictEqual(st.bird.home, true);
  assert.strictEqual(st.turtle.trust, 0);
  assert.strictEqual(st.dragon, undefined);
  assert.strictEqual(st.nextAt.bird, 0);
  assert.strictEqual(st.nextAt.fish, 77);
  assert.strictEqual(st.quietUntil, 5);
  assert.strictEqual(L.normalize({ fish: { trust: 1, home: true } }).fish.home, false, 'no home before it is a friend');
});

test('two pets at most: with two friends the third kind stays away; an older save with three loses the newest', () => {
  const st = L.normalize(null);
  st.nextAt = { bird: 100, turtle: 100, fish: 100 };
  st.bird.trust = L.KINDS.bird.need; st.bird.home = true;
  st.turtle.trust = L.KINDS.turtle.need;
  assert.strictEqual(L.due(st, 600, day), 'turtle', 'a friend without a home still visits');
  st.turtle.home = true;
  assert.strictEqual(L.due(st, 600, day), null, 'the fish stays away');
  const old = L.normalize({ bird: { trust: 9, home: true, visits: 20 }, turtle: { trust: 9, home: true, visits: 12 }, fish: { trust: 9, home: true, visits: 7 } });
  assert.deepStrictEqual([...L.trim(old)], ['fish']);
  assert.deepStrictEqual([...L.petKinds(old)].sort(), ['bird', 'turtle']);
  assert.strictEqual(old.fish.trust, 0);
  assert.strictEqual(L.trim(old).length, 0);
});

test('a parrot asleep in its house stays asleep all night (it used to flicker between sleeping and arriving)', () => {
  const CW = require('./load.js').CW;
  CW.world = { palm: { x: 100, y: 200 } };
  CW.island = { trunkAt: () => 100 };
  CW.guy = { x: 0 };
  const P = CW.pets, home = P.birdhouse();
  const b = { x: home.perch.x, y: home.perch.y, state: 'sleep', t: 0, dur: 20, dir: 1 };
  const states = new Set();
  for (let i = 0; i < 30; i++) { P.stepBird(b, 1 / 15, { dark: 1, storm: 0, t: i / 15 }); states.add(b.state); }
  assert.deepStrictEqual([...states], ['sleep']);
});
