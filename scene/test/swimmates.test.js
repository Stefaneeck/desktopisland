const test = require('node:test');
const assert = require('node:assert');
const { mateLogic: L } = require('./load.js');

test('company on a swim is rare, the shark rarest of all', () => {
  let n = 0;
  const count = {};
  for (let i = 0; i < 20000; i++) { const k = L.roll(); if (k) { n++; count[k] = (count[k] || 0) + 1; } }
  assert.ok(n / 20000 > 0.03 && n / 20000 < 0.07, 'per swim ' + n / 20000);
  for (const id of L.IDS) assert.ok(count[id] > 0, id);
  assert.ok(count.shark < count.dolphins && count.shark < count.turtle);
  assert.equal(L.roll(Math.random, 'shark'), 'shark');
  assert.ok(L.IDS.includes(L.roll(Math.random, 'any')));
});
