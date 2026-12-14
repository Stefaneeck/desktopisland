const test = require('node:test');
const assert = require('node:assert');
const { iconLogic: L } = require('./load.js');

const items = (n, dx = 0) => Array.from({ length: n }, (_, i) => ({ n: 'file' + i, x: i * 100 + dx, y: 0, w: 75, h: 98 }));

test('duplicate names get separate keys', () => {
  const m = L.toMap([{ n: 'a', x: 0, y: 0, w: 4, h: 4 }, { n: 'a', x: 40, y: 0, w: 4, h: 4 }], 4);
  assert.strictEqual(m.size, 2);
  assert.deepStrictEqual([...m.keys()], ['a#1', 'a#2']);
  assert.strictEqual(m.get('a#2').x, 10);
});

test('one icon moved is not a mass move', () => {
  const prev = L.toMap(items(75), 4);
  const moved = items(75);
  moved[3] = { ...moved[3], x: 1500, y: 900 };
  const d = L.diff(prev, L.toMap(moved, 4));
  assert.strictEqual(d.moved.length, 1);
  assert.strictEqual(d.moved[0].key, 'file3#1');
  assert.strictEqual(d.mass, false);
});

test('most icons moved is a mass move', () => {
  const prev = L.toMap(items(10), 4);
  const next = items(10);
  for (let i = 0; i < 6; i++) next[i] = { ...next[i], y: 300 };
  const d = L.diff(prev, L.toMap(next, 4));
  assert.strictEqual(d.moved.length, 6);
  assert.strictEqual(d.mass, true);
});

test('tiny jitter is not a move; adds are not a mass move', () => {
  const prev = L.toMap(items(10), 4);
  const next = items(10, 3).concat(items(20).slice(10));
  const d = L.diff(prev, L.toMap(next, 4));
  assert.strictEqual(d.moved.length, 0);
  assert.strictEqual(d.added.length, 10);
  assert.strictEqual(d.mass, false);
});

test('removed icons are reported', () => {
  const d = L.diff(L.toMap(items(5), 4), L.toMap(items(3), 4));
  assert.deepStrictEqual([...d.removed], ['file3#1', 'file4#1']);
});

test('classify a drop against the scene', () => {
  const scene = { guy: { x0: 300, x1: 308, y0: 200, y1: 222 }, island: { x0: 200, x1: 420, y0: 196, y1: 232 }, horizonY: 158, seaReach: 120 };
  const r = (x, y) => ({ x, y, w: 19, h: 25 });
  assert.strictEqual(L.classify(r(295, 190), scene), 'bonk');
  assert.strictEqual(L.classify(r(220, 200), scene), 'island');
  assert.strictEqual(L.classify(r(450, 230), scene), 'sea');
  assert.strictEqual(L.classify(r(100, 230), scene), 'sea'); // 90 px off the island
  assert.strictEqual(L.classify(r(60, 230), scene), 'glance'); // 130 px off: too far to be "his" boat
  assert.strictEqual(L.classify(r(30, 230), scene), 'glance');
  assert.strictEqual(L.classify(r(300, 20), scene), 'glance');
});
