const test = require('node:test');
const assert = require('node:assert');
const { dolphinLogic: L } = require('./load.js');

const days = (n) => Array.from({ length: n }, (_, i) => new Date(2026, 0, 1 + i, 12));

test('dolphins come by on fewer than 1 in 100 days, in the daytime', () => {
  const visits = days(365 * 30).map((d) => L.visit(d)).filter((h) => h != null);
  const share = visits.length / (365 * 30);
  assert.ok(share > 0.004 && share < 0.01, 'share ' + share);
  for (const h of visits) assert.ok(h >= L.FROM && h < L.TO, 'hour ' + h);
});

test('the same date always gives the same answer (a restart does not roll again)', () => {
  for (const d of days(2000)) assert.strictEqual(L.visit(d), L.visit(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8, 15)));
});

test('day keys differ per day and match per date', () => {
  assert.strictEqual(L.dayKey(new Date(2026, 11, 16, 9)), L.dayKey(new Date(2026, 11, 16, 23)));
  assert.notStrictEqual(L.dayKey(new Date(2026, 11, 16)), L.dayKey(new Date(2026, 11, 17)));
});
