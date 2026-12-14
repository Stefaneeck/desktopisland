const test = require('node:test');
const assert = require('node:assert');
const { findLogic: L } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const empty = () => L.normalize(null);

test('rare finds are rare, the crown is legendary', () => {
  const rnd = rng(1), n = 200000, tiers = {};
  for (let i = 0; i < n; i++) { const t = L.roll({ rnd, col: empty() }).tier; tiers[t] = (tiers[t] || 0) + 1; }
  const share = (t) => (tiers[t] || 0) / n;
  assert.ok(share('common') > 0.55 && share('common') < 0.7, 'common ' + share('common'));
  assert.ok(share('rare') > 0.065 && share('rare') < 0.105, 'rare ' + share('rare'));
  assert.ok(share('legendary') > 0.002 && share('legendary') < 0.007, 'legendary ' + share('legendary'));
});

test('things he already has wash up less often (except the ones that stack)', () => {
  const count = (col, id) => { const rnd = rng(7); let k = 0; for (let i = 0; i < 100000; i++) if (L.roll({ rnd, col }).id === id) k++; return k; };
  const have = empty(); L.add(have, 'duck'); L.add(have, 'coin');
  assert.ok(count(have, 'duck') < count(empty(), 'duck') * 0.5);
  assert.ok(count(have, 'coin') > count(empty(), 'coin') * 0.8);
});

test('a forced find is that find', () => {
  assert.strictEqual(L.roll({ rnd: Math.random, col: empty(), force: 'crown' }).id, 'crown');
  assert.notStrictEqual(L.roll({ rnd: rng(3), col: empty(), force: 'nonsense' }).id, undefined);
});

test('the collection counts finds and knows the first time', () => {
  const col = empty();
  assert.deepStrictEqual({ ...L.add(col, 'coin', 1, 'Sun Dec 13 2026') }, { first: true, count: 1 });
  assert.deepStrictEqual({ ...L.add(col, 'coin', 5) }, { first: false, count: 6 });
  assert.strictEqual(col.first.coin, 'Sun Dec 13 2026');
  assert.strictEqual(L.add(col, 'dragon'), null);
  assert.strictEqual(L.total(col), 6);
});

test('the best finds go on display, rarest first', () => {
  const col = empty();
  for (const id of ['seaglass', 'duck', 'crown', 'bell', 'starfish']) L.add(col, id);
  assert.deepStrictEqual([...L.best(col, 3)], ['crown', 'bell', 'duck']);
  assert.deepStrictEqual([...L.best(empty(), 3)], []);
});

test('a saved collection is cleaned up on load', () => {
  const col = L.normalize({ have: { duck: 2, dragon: 4, coin: -3, bell: 'x' }, first: { duck: 'd' }, chest: 1, map: 'weird', drift: { id: 'nope' }, held: 'bell' });
  assert.deepStrictEqual({ ...col.have }, { duck: 2 });
  assert.strictEqual(col.chest, true);
  assert.strictEqual(col.map, 'none');
  assert.strictEqual(col.drift, null);
  assert.strictEqual(col.held, 'bell');
});

test('things wash up every 40-120 minutes, sooner after a storm', () => {
  const rnd = rng(5);
  for (let i = 0; i < 500; i++) {
    const a = L.gapMin({ rnd }), b = L.gapMin({ rnd, afterStorm: true });
    assert.ok(a >= 40 && a <= 120, 'gap ' + a);
    assert.ok(b >= 3 && b <= 10, 'storm gap ' + b);
  }
});
