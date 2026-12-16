const test = require('node:test');
const assert = require('node:assert');
const { talkLogic: T } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

test('every line fits the speech-bubble font (no commas or apostrophes)', () => {
  const r = rng(5), all = new Set(T.LINES);
  for (let i = 0; i < 3000; i++) all.add(T.pick({ h: i % 24, rain: i % 3 ? 0 : 0.5, month: i % 12 }, r));
  for (const s of all) assert.match(s, /^[A-Z0-9 !?.:\-]+$/, s);
  assert.ok(T.LINES.length >= 40);
});

test('he does not say the same thing twice in a row, and sometimes says what fits the moment', () => {
  const r = rng(9);
  let last = null, fits = 0;
  for (let i = 0; i < 2000; i++) {
    const s = T.pick({ h: 8, rain: 0.4, month: 11, last }, r);
    assert.notStrictEqual(s, last);
    if (!T.LINES.includes(s)) fits++;
    last = s;
  }
  assert.ok(fits > 300 && fits < 1000, 'fitting lines ' + fits);
});
