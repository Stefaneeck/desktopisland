const test = require('node:test');
const assert = require('node:assert');
const { radioLogic: R, findLogic: F, journalLogic: J } = require('./load.js');

test('the radio gets a signal only a few times a day, for 1-3 minutes, with all sorts of programmes', () => {
  const t0 = new Date(2026, 6, 1).getTime(), days = 200, seen = new Set(), progs = new Set();
  let onSecs = 0;
  for (let t = t0; t < t0 + days * 864e5; t += 10e3) {
    const s = R.signal(new Date(t));
    if (!s) continue;
    onSecs += 10; seen.add(s.key); progs.add(s.prog.id);
    const len = (s.end - s.start) / 1000;
    assert.ok(len >= 60 && len <= 180, 'window ' + len);
  }
  const perDay = seen.size / days;
  assert.ok(perDay > 1.8 && perDay < 4.2, perDay + ' signals a day');
  assert.ok(onSecs / (days * 86400) < 0.01, 'on air ' + onSecs / (days * 86400));
  assert.ok(progs.size >= 15, progs.size + ' programmes');
});

test('the radio washes up on fewer than 1 day in 100, and every programme has its journal line', () => {
  const total = F.ITEMS.reduce((a, it) => a + it.w, 0);
  assert.ok((F.byId.radio.w / total) * 18 < 0.01);
  for (const p of R.PROGRAMS) {
    assert.ok(p.lines.length >= 3 && p.react.length >= 1, p.id);
    for (const l of p.lines.concat(p.react)) assert.match(l, /^[A-Z0-9!?.: -]+$/, l);
    assert.ok(!/minute or two/.test(J.radioLine(p.id)), p.id);
  }
});
