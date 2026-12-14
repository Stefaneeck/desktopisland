const test = require('node:test');
const assert = require('node:assert');
const { schedLogic: S } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

test('never the same activity twice in a row when there is a choice', () => {
  const cands = [{ name: 'a', weight: 100, recover: 1 }, { name: 'b', weight: 0.01, recover: 1 }];
  const rnd = rng(7);
  for (let i = 0; i < 500; i++) assert.strictEqual(S.pick(cands, { last: 'a', nowS: 1e6, lastDone: {}, rnd }), 'b');
});

test('the only candidate may repeat', () => {
  assert.strictEqual(S.pick([{ name: 'a', weight: 1, recover: 1 }], { last: 'a', nowS: 0, lastDone: {}, rnd: Math.random }), 'a');
});

test('a just-done activity is not picked again while cooling down, then rarely', () => {
  const cands = [{ name: 'old', weight: 1, recover: 7200 }, { name: 'new', weight: 1, recover: 7200 }];
  const rnd = rng(42);
  let n = 0;
  for (let i = 0; i < 20000; i++) if (S.pick(cands, { last: null, nowS: 1000, lastDone: { old: 990 }, rnd }) === 'old') n++;
  assert.strictEqual(n, 0);
  n = 0;
  for (let i = 0; i < 20000; i++) if (S.pick(cands, { last: null, nowS: 3000, lastDone: { old: 3000 - 2000 }, rnd }) === 'old') n++;
  assert.ok(n / 20000 < 0.2, 'picked ' + n);
  assert.ok(n > 0, 'possible again after the cool-down');
});

test('freshness recovers over the recovery time', () => {
  const c = { name: 'x', weight: 2, recover: 3600 };
  assert.ok(S.weightOf(c, 0, { x: 0 }) < 0.11);
  assert.ok(S.weightOf(c, 1800, { x: 0 }) > 0.6 && S.weightOf(c, 1800, { x: 0 }) < 0.8);
  assert.strictEqual(S.weightOf(c, 3600, { x: 0 }), 2);
  assert.strictEqual(S.weightOf(c, 10, {}), 2);
});

test('zero-weight candidates are never picked', () => {
  const cands = [{ name: 'a', weight: 0, recover: 1 }, { name: 'b', weight: 1, recover: 1 }];
  for (let i = 0; i < 200; i++) assert.strictEqual(S.pick(cands, { last: null, nowS: 0, lastDone: {}, rnd: Math.random }), 'b');
  assert.strictEqual(S.pick([], { last: null, nowS: 0, lastDone: {}, rnd: Math.random }), null);
});

test('the last few activities are avoided while there is anything else', () => {
  const cands = [{ name: 'a', weight: 50, recover: 1 }, { name: 'b', weight: 50, recover: 1 }, { name: 'c', weight: 50, recover: 1 }, { name: 'd', weight: 0.01, recover: 1 }];
  const rnd = rng(3);
  for (let i = 0; i < 300; i++) assert.strictEqual(S.pick(cands, { last: 'c', recent: ['a', 'b', 'c'], nowS: 1e6, lastDone: {}, rnd }), 'd');
  // all recent: fall back to "not the very last one"
  const two = [{ name: 'a', weight: 1, recover: 1 }, { name: 'b', weight: 1, recover: 1 }];
  for (let i = 0; i < 100; i++) assert.strictEqual(S.pick(two, { last: 'b', recent: ['a', 'b'], nowS: 1e6, lastDone: {}, rnd }), 'a');
});

test('a long-ago activity beats a just-done one with a higher weight', () => {
  const cands = [{ name: 'fav', weight: 4, recover: 10800 }, { name: 'other', weight: 1, recover: 10800 }];
  const rnd = rng(11);
  let fav = 0;
  for (let i = 0; i < 5000; i++) if (S.pick(cands, { last: null, nowS: 100000, lastDone: { fav: 100000 - 300, other: 100000 - 3600 }, rnd }) === 'fav') fav++;
  assert.ok(fav / 5000 < 0.35, 'fav picked ' + fav);
});

test('nothing comes back within a quarter of its recovery time while there are alternatives', () => {
  const cands = [{ name: 'ship', weight: 100, recover: 480 * 60 }, { name: 'wander', weight: 0.1, recover: 8 * 60 }];
  const rnd = rng(5);
  for (let i = 0; i < 300; i++) assert.strictEqual(S.pick(cands, { last: null, nowS: 10000, lastDone: { ship: 10000 - 3600 }, rnd }), 'wander');
  // ... but after that it can
  let n = 0;
  for (let i = 0; i < 300; i++) if (S.pick(cands, { last: null, nowS: 10000, lastDone: { ship: 10000 - 3 * 3600 }, rnd }) === 'ship') n++;
  assert.ok(n > 200, 'ship ' + n);
  // ... and when everything is cooling down, the pick still happens
  assert.ok(['ship', 'wander'].includes(S.pick(cands, { last: null, nowS: 10000, lastDone: { ship: 9990, wander: 9990 }, rnd })));
});

test('when everything is cooling down, the most recovered ones are chosen', () => {
  const cands = [
    { name: 'fish', weight: 50, recover: 5400 },   // done 10 min ago: 11% recovered
    { name: 'paint', weight: 1, recover: 18000 },  // done 60 min ago: 20%
    { name: 'uke', weight: 1, recover: 10800 },    // done 40 min ago: 22%
    { name: 'read', weight: 1, recover: 14400 },   // done 50 min ago: 21%
  ];
  const lastDone = { fish: 10000 - 600, paint: 10000 - 3600, uke: 10000 - 2400, read: 10000 - 3000 };
  const rnd = rng(9);
  for (let i = 0; i < 300; i++) assert.notStrictEqual(S.pick(cands, { last: null, nowS: 10000, lastDone, rnd }), 'fish');
});

test('a lone warm candidate is not repeated: the most recovered others join it', () => {
  const cands = [{ name: 'wander', weight: 1, recover: 480 }, { name: 'fish', weight: 2, recover: 5400 }, { name: 'uke', weight: 1, recover: 10800 }];
  const lastDone = { wander: 10000 - 200, fish: 10000 - 600, uke: 10000 - 900 };
  const rnd = rng(4);
  for (let i = 0; i < 200; i++) assert.notStrictEqual(S.pick(cands, { last: 'wander', recent: ['uke', 'fish', 'wander'], nowS: 10000, lastDone, rnd }), 'wander');
});
