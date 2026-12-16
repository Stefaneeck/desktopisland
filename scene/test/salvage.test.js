const test = require('node:test');
const assert = require('node:assert');
const { salvageLogic: L, projLogic: PL } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const empty = () => L.normalize(null);

test('driftwood and planks wash up most, toys now and then', () => {
  const rnd = rng(2), n = 100000, k = {};
  for (let i = 0; i < n; i++) { const it = L.roll({ rnd, have: {} }); k[it.id] = (k[it.id] || 0) + 1; }
  assert.ok((k.wood + k.plank) / n > 0.45 && (k.wood + k.plank) / n < 0.6, 'wood+plank ' + (k.wood + k.plank) / n);
  for (const id of ['barrel', 'tire', 'net']) assert.ok(k[id] / n > 0.03 && k[id] / n < 0.08, id + ' ' + k[id] / n);
});

test('a full pile stops that thing from washing up', () => {
  const have = { barrel: 1, tire: 1, net: 1, wood: 8 };
  const rnd = rng(9);
  for (let i = 0; i < 5000; i++) assert.ok(!['barrel', 'tire', 'net', 'wood'].includes(L.roll({ rnd, have }).id));
  const all = {};
  for (const it of L.ITEMS) all[it.id] = it.max;
  assert.strictEqual(L.roll({ rnd, have: all }), null);
  assert.strictEqual(L.roll({ rnd, have: all, force: 'tire' }).id, 'tire');
});

test('the pile counts up to a limit per kind', () => {
  const s = empty();
  assert.strictEqual(L.add(s.have, 'rope'), 1);
  for (let i = 0; i < 10; i++) L.add(s.have, 'rope');
  assert.strictEqual(s.have.rope, L.byId.rope.max);
  assert.strictEqual(L.add(s.have, 'anchor'), null);
});

test('taking materials is all or nothing', () => {
  const have = { wood: 2, cloth: 1 };
  assert.strictEqual(L.has(have, { wood: 3, cloth: 1 }), false);
  assert.strictEqual(L.take(have, { wood: 3, cloth: 1 }), false);
  assert.deepStrictEqual({ ...have }, { wood: 2, cloth: 1 });
  assert.strictEqual(L.take(have, { wood: 2, cloth: 1 }), true);
  assert.deepStrictEqual({ ...have }, { wood: 0, cloth: 0 });
});

test('building takes driftwood first, then planks or a crate; the sail takes sailcloth', () => {
  assert.strictEqual(L.forBuild({ wood: 1, plank: 3 }, 'log'), 'wood');
  assert.strictEqual(L.forBuild({ plank: 1 }, 'log'), 'plank');
  assert.strictEqual(L.forBuild({ crate: 1 }, 'log'), 'crate');
  assert.strictEqual(L.forBuild({ wood: 4 }, 'cloth'), null);
  assert.strictEqual(L.forBuild({ cloth: 1 }, 'cloth'), 'cloth');
  assert.strictEqual(L.forBuild({}, 'log'), null);
});

test('salvage used on a project banks extra work time, never past the limit', () => {
  const s = PL.fresh('d');
  PL.bonus(s, L.BONUS);
  assert.strictEqual(s.budget, L.BONUS);
  PL.bonus(s, 100);
  assert.strictEqual(s.budget, PL.COST * PL.MAX_OWED);
});

test('a saved pile is cleaned up on load', () => {
  const s = L.normalize({ have: { wood: 99, plank: -2, anchor: 3, rope: '2' }, drift: { id: 'tire', side: -5, landed: 1, dx: 'x' }, held: 'kraken', nextAt: 'soon' });
  assert.deepStrictEqual({ ...s.have }, { wood: L.byId.wood.max, rope: 2 });
  assert.deepStrictEqual({ ...s.drift }, { id: 'tire', side: -1, landed: true, dx: 0 });
  assert.strictEqual(s.held, null);
  assert.strictEqual(s.nextAt, 0);
});

test('something washes up every 12-35 minutes, a lot after a storm', () => {
  const rnd = rng(4);
  for (let i = 0; i < 500; i++) {
    const a = L.gapMin({ rnd }), b = L.gapMin({ rnd, afterStorm: true });
    assert.ok(a >= 20 && a <= 50, 'gap ' + a);
    assert.ok(b >= 2 && b <= 6, 'storm gap ' + b);
  }
});

test('a football washes up very rarely, and only if he has none', () => {
  const rnd = rng(4), n = 200000;
  let balls = 0;
  for (let i = 0; i < n; i++) if (L.roll({ rnd, have: {} }).id === 'ball') balls++;
  assert.ok(balls / n > 0.006 && balls / n < 0.014, 'ball ' + balls / n);
  // Even with a full pile it stays rare (it has a chance of its own).
  const full = {};
  for (const it of L.ITEMS) if (it.id !== 'ball') full[it.id] = it.max;
  let got = 0, none = 0;
  for (let i = 0; i < 20000; i++) { const it = L.roll({ rnd, have: full }); if (!it) none++; else if (it.id === 'ball') got++; }
  assert.ok(got / 20000 < 0.02 && none > 19000, got + ' balls, ' + none + ' nothing');
  for (let i = 0; i < 5000; i++) assert.notStrictEqual((L.roll({ rnd, have: { ball: 1 } }) || {}).id, 'ball');
});
