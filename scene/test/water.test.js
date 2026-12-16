const test = require('node:test');
const assert = require('node:assert');
const { sharkLogic: K } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const H = 3600e3, D = 24 * H;

test('the shark rarely sticks around after a mishap, and then for most of a day', () => {
  const rnd = rng(7);
  let n = 0;
  for (let i = 0; i < 20000; i++) { const st = K.normalize(null); if (K.maybeStart(st, 'lost', 1e12, rnd)) n++; }
  assert.ok(n / 20000 > 0.02 && n / 20000 < 0.06, 'lost fish ' + n / 20000);
  const st = K.normalize(null);
  K.start(st, 1e12, rnd);
  assert.ok(st.until - st.since >= K.HOURS[0] * H && st.until - st.since <= K.HOURS[1] * H);
  assert.ok(K.active(st, 1e12 + H) && !K.active(st, st.until));
});

test('not again within ten days, and its leaving is told once', () => {
  const st = K.normalize(null), t0 = 1e12;
  K.start(st, t0, () => 0.5);
  assert.strictEqual(K.maybeStart(st, 'raft', t0 + H, () => 0), false, 'already here');
  assert.strictEqual(K.justLeft(st, t0 + H), false);
  assert.strictEqual(K.justLeft(st, st.until), true);
  st.told = true;
  assert.strictEqual(K.justLeft(st, st.until + H), false);
  assert.strictEqual(K.maybeStart(st, 'raft', st.until + 5 * D, () => 0), false, 'too soon');
  assert.strictEqual(K.maybeStart(st, 'raft', st.until + 11 * D, () => 0), true);
});

test('a saved shark state is cleaned up on load; a fresh island has nothing to tell', () => {
  const st = K.normalize({ since: 'x', until: 5 });
  assert.strictEqual(st.since, 0);
  assert.strictEqual(K.justLeft(K.normalize(null), 1e12), false);
});
