const test = require('node:test');
const assert = require('node:assert');
const { fishLogic: F } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const tally = (ctx, n) => {
  const c = {};
  for (let i = 0; i < n; i++) { const f = F.roll(ctx); c[f.id] = (c[f.id] || 0) + 1; }
  return c;
};

test('rare fish are rare, commons are common (daytime)', () => {
  const N = 200000;
  const c = tally({ rnd: rng(1), night: false, storm: 0, month: 5 }, N);
  const share = (id) => (c[id] || 0) / N;
  assert.ok(share('golden') > 0.002 && share('golden') < 0.01, 'golden ' + share('golden'));
  assert.ok(share('serpent') < 0.003, 'serpent ' + share('serpent'));
  assert.ok(share('serpent') > 0, 'serpent possible');
  const commons = F.SPECIES.filter((s) => s.tier === 'common').reduce((a, s) => a + share(s.id), 0);
  assert.ok(commons > 0.75, 'commons ' + commons);
});

test('the moonfish only bites at night', () => {
  assert.strictEqual(tally({ rnd: rng(3), night: false, storm: 0, month: 5 }, 50000).moonfish, undefined);
  assert.ok(tally({ rnd: rng(3), night: true, storm: 0, month: 5 }, 50000).moonfish > 0);
});

test('storms wash up more boots', () => {
  const calm = tally({ rnd: rng(5), night: false, storm: 0, month: 5 }, 50000).boot;
  const rough = tally({ rnd: rng(5), night: false, storm: 1, month: 5 }, 50000).boot;
  assert.ok(rough > calm * 2, calm + ' vs ' + rough);
});

test('sizes stay within each species range', () => {
  const rnd = rng(9);
  for (let i = 0; i < 20000; i++) {
    const f = F.roll({ rnd, night: i % 2 === 0, storm: 0, month: 1 });
    const s = F.byId[f.id];
    assert.ok(f.len >= s.len[0] && f.len <= s.len[1], f.id + ' len ' + f.len);
    assert.ok(f.kg >= s.kg[0] - 1e-9 && f.kg <= s.kg[1] + 1e-9, f.id + ' kg ' + f.kg);
  }
});

test('the catch log flags a first catch and a personal best', () => {
  const log = {};
  assert.deepStrictEqual({ ...F.record(log, { id: 'tuna', kg: 10 }) }, { first: true, best: false });
  assert.deepStrictEqual({ ...F.record(log, { id: 'tuna', kg: 8 }) }, { first: false, best: false });
  assert.deepStrictEqual({ ...F.record(log, { id: 'tuna', kg: 12.5 }) }, { first: false, best: true });
  assert.strictEqual(log.tuna.n, 3);
  assert.strictEqual(log.tuna.best, 12.5);
});

test('a forced species can be rolled for previews', () => {
  const f = F.roll({ rnd: rng(2), night: false, storm: 0, month: 5, force: 'golden' });
  assert.strictEqual(f.id, 'golden');
});

test('there are plenty of species, each with a sane size and weight range', () => {
  const ids = F.SPECIES.map((s) => s.id);
  assert.ok(ids.length >= 40, 'species ' + ids.length);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const s of F.SPECIES) assert.ok(s.len[0] <= s.len[1] && s.kg[0] <= s.kg[1], s.id);
});

test('heavy fighters are a battle of a few minutes; small or calm fish are not', () => {
  assert.strictEqual(F.battle({ id: 'sardine', kg: 0.2 }), null);
  assert.strictEqual(F.battle({ id: 'tuna', kg: 5 }), null);
  assert.strictEqual(F.battle({ id: 'bream', kg: 2 }), null);
  const b = F.battle({ id: 'tuna', kg: 20 });
  assert.ok(b.secs >= 120 && b.secs <= 330, 'secs ' + b.secs);
  const marlin = F.battle({ id: 'marlin', kg: 300 });
  assert.ok(marlin.secs <= 330 && marlin.jumps);
});

test('the heavier the fish, the likelier he loses it (but never more than 60%)', () => {
  const a = F.battle({ id: 'tuna', kg: 10 }).lose, b = F.battle({ id: 'tuna', kg: 45 }).lose, c = F.battle({ id: 'marlin', kg: 400 }).lose;
  assert.ok(a < b && b < c, [a, b, c].join(' '));
  assert.ok(a >= 0.1 && c <= 0.6);
});
