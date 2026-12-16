const test = require('node:test');
const assert = require('node:assert');
const { flyLogic: F } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

test('only daytime counts down, and then something flies over every few hours', () => {
  const rnd = rng(3), st = F.normalize(null);
  for (let m = 0; m < 600; m++) assert.strictEqual(F.tick(st, 1, false, 5, rnd), null, 'nothing at night');
  const when = [];
  for (let m = 0; m < 60 * 200; m++) if (F.tick(st, 1, true, 5, rnd)) when.push(m);
  assert.ok(when[0] >= F.FIRST[0] - 1 && when[0] <= F.FIRST[1] + 1, 'first after ' + when[0]);
  for (let i = 1; i < when.length; i++) {
    const gap = when[i] - when[i - 1];
    assert.ok(gap >= F.GAP[0] && gap <= F.GAP[1] + 1, 'gap ' + gap);
  }
  const perDay = when.length / (200 / 10); // 10 hours of daylight a day
  assert.ok(perDay > 1 && perDay < 3.5, 'per day ' + perDay);
});

test('mostly planes; the odd balloon or airship; a UFO almost never', () => {
  const rnd = rng(11), n = {};
  for (let i = 0; i < 40000; i++) { const k = F.pick(5, rnd); n[k] = (n[k] || 0) + 1; }
  const share = (k) => (n[k] || 0) / 40000;
  assert.ok(share('jet') > 0.3, 'jet ' + share('jet'));
  for (const k of ['banner', 'heli', 'balloon', 'blimp', 'geese']) assert.ok(share(k) > 0.02 && share(k) < share('jet'), k + ' ' + share(k));
  assert.ok(share('ufo') > 0 && share('ufo') < 0.012, 'ufo ' + share('ufo'));
});

test('geese mostly in spring and autumn', () => {
  const geese = (month) => { const rnd = rng(5); let g = 0; for (let i = 0; i < 20000; i++) if (F.pick(month, rnd) === 'geese') g++; return g; };
  assert.ok(geese(9) > geese(6) * 2, 'october vs july');
  assert.ok(geese(9) > geese(11) * 2, 'october vs december');
});

test('the save keeps the countdown and known sightings only', () => {
  assert.deepStrictEqual({ ...F.normalize({}) , seen: { ...F.normalize({}).seen } }, { left: null, seen: {}, banner: '' });
  const st = F.normalize({ left: 42, seen: { jet: 3, bogus: 9, ufo: -1, heli: 'x' }, banner: 'HELLO' });
  assert.strictEqual(st.left, 42);
  assert.deepStrictEqual({ ...st.seen }, { jet: 3 });
  assert.strictEqual(st.banner, 'HELLO');
  assert.strictEqual(F.normalize({ left: -5 }).left, null);
});

test('a banner never says the same thing twice in a row', () => {
  const rnd = rng(9), st = F.normalize(null);
  let last = '';
  for (let i = 0; i < 200; i++) {
    const b = F.banner(st, rnd);
    assert.ok(b.text && b.reply, 'has a text and a reply');
    assert.notStrictEqual(b.text, last);
    last = b.text;
  }
});
