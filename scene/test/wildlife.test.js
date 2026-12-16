const test = require('node:test');
const assert = require('node:assert');
const { wildLogic: L } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

// 10 hours of daylight a day, ticked per minute.
function simulate(days, seed) {
  const r = rng(seed), st = L.normalize({}), perDay = [], kinds = {}, whaleDays = new Set();
  for (let d = 0; d < days; d++) {
    const date = new Date(2026, 0, 1 + d, 12);
    let n = 0;
    for (let m = 0; m < 600; m++) {
      const k = L.tick(st, 1, true, date, r);
      if (!k) continue;
      n++; kinds[k] = (kinds[k] || 0) + 1;
      if (k === 'whale') { assert.ok(!whaleDays.has(d), 'two whales on one day'); whaleDays.add(d); }
    }
    perDay.push(n);
  }
  return { perDay, kinds, whaleDays };
}

test('a visitor every 12 to 28 daytime minutes: 20 to 50 a day, not more', () => {
  const { perDay } = simulate(60, 7);
  const avg = perDay.reduce((a, b) => a + b, 0) / perDay.length;
  assert.ok(avg > 20 && avg < 50, 'avg ' + avg);
});

test('small visitors are common, whales come on about 3 days in 10 and never twice a day', () => {
  const { kinds, whaleDays } = simulate(300, 11);
  assert.ok(kinds.flyingfish > kinds.booby && kinds.frigate > kinds.tropicbird, JSON.stringify(kinds));
  const share = whaleDays.size / 300;
  assert.ok(share > 0.15 && share < 0.35, 'whale days ' + share);
  assert.ok((kinds.jelly || 0) <= 300 && (kinds.manta || 0) <= 300);
});

test('the countdown only runs in daylight and survives a bad save', () => {
  const st = L.normalize({ left: 'x', seen: { whale: 'y', bogus: 3 } });
  assert.strictEqual(st.left, null);
  assert.deepStrictEqual(Object.keys(st.seen), []);
  const r = rng(3), date = new Date(2026, 5, 1);
  for (let m = 0; m < 2000; m++) assert.strictEqual(L.tick(st, 1, false, date, r), null);
});
