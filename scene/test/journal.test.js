const test = require('node:test');
const assert = require('node:assert');
const { journalLogic: L } = require('./load.js');

const plain = (o) => JSON.parse(JSON.stringify(o));
const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const at = (y, m, d, h, mi) => new Date(y, m - 1, d, h || 0, mi || 0);

test('a new logbook starts on the first day of his tally, so its day numbers match the board', () => {
  const j = L.normalize(null, at(2026, 12, 13, 15), 9);
  assert.strictEqual(j.since, '2026-12-05');
  assert.strictEqual(L.dayNo(j, at(2026, 12, 13, 23, 59)), 9);
  assert.strictEqual(L.dayNo(j, at(2026, 12, 5, 1)), 1);
  assert.strictEqual(L.normalize(null, at(2026, 12, 13), 0).since, '2026-12-13');
  // Across a month and a daylight-saving change.
  const k = L.normalize({ since: '2026-03-20' }, at(2026, 4, 2), 0);
  assert.strictEqual(L.dayNo(k, at(2026, 4, 2, 12)), 14);
});

test('a damaged save keeps only what makes sense', () => {
  const j = L.normalize({ since: 'yesterday', entries: [{ t: 1, k: 'fish', x: 'ok' }, { t: 'x', k: 'fish', x: 'no' }, null, { t: 2, k: 3, x: 'no' }], wrote: 5 }, at(2026, 12, 13), 1);
  assert.strictEqual(j.since, '2026-12-13');
  assert.deepStrictEqual(plain(j.entries), [{ t: 1, k: 'fish', x: 'ok' }]);
  assert.strictEqual(j.wrote, null);
  assert.deepStrictEqual(plain(L.normalize('junk', at(2026, 12, 13), 0).entries), []);
});

test('the book holds the newest entries and drops the oldest', () => {
  const j = L.normalize(null, at(2026, 12, 13), 0);
  for (let i = 0; i < L.MAX + 25; i++) L.add(j, { t: i, k: 'night', x: 'n' + i });
  assert.strictEqual(j.entries.length, L.MAX);
  assert.strictEqual(j.entries[0].x, 'n25');
  const big = L.normalize({ entries: Array.from({ length: L.MAX + 5 }, (_, i) => ({ t: i, k: 'a', x: '' + i })) }, at(2026, 12, 13), 0);
  assert.strictEqual(big.entries.length, L.MAX);
  assert.strictEqual(big.entries[0].x, '5');
});

test('pages are grouped per day, newest day first, each with its day number', () => {
  const j = L.normalize({ since: '2026-12-10' }, at(2026, 12, 13), 0);
  L.add(j, { t: at(2026, 12, 11, 9).getTime(), k: 'fish', x: 'a' });
  L.add(j, { t: at(2026, 12, 13, 2, 14).getTime(), k: 'night', x: 'b', d: { ev: 'crab' } });
  L.add(j, { t: at(2026, 12, 11, 19).getTime(), k: 'thought', x: 'c' });
  const days = L.byDay(j);
  assert.deepStrictEqual(plain(days.map((d) => [d.key, d.no, d.entries.length])), [['2026-12-13', 4, 1], ['2026-12-11', 2, 2]]);
  assert.strictEqual(days[0].entries[0].d.ev, 'crab');
  assert.strictEqual(L.ofDay(j, at(2026, 12, 11, 23)).length, 2);
});

test('weights read like a person wrote them', () => {
  assert.strictEqual(L.kg(0.05), '50 g');
  assert.strictEqual(L.kg(1.44), '1.4 kg');
  assert.strictEqual(L.kg(21.4), '21 kg');
});

test('a catch line says what, how heavy, and whether it was special', () => {
  assert.strictEqual(L.fishLine({ id: 'sardine', name: 'SARDINE', kg: 0.05 }, 'kept', { first: true }), 'Caught a sardine, 50 g. My first one!');
  assert.strictEqual(L.fishLine({ id: 'tuna', name: 'TUNA', kg: 23 }, 'trophy', { best: true }), 'Caught a tuna, 23 kg. Biggest one yet! Hung it on the palm.');
  assert.strictEqual(L.fishLine({ id: 'mackerel', name: 'MACKEREL', kg: 0.3 }, 'small', {}), 'Caught a mackerel, 300 g. Too small, let it go.');
  assert.match(L.fishLine({ id: 'serpent' }, 'lost'), /sea serpent/i);
  assert.match(L.fishLine({ id: 'boot', name: 'OLD BOOT', kg: 0.7 }), /boot/);
});

test('everyday catches add up to one line for the day', () => {
  assert.strictEqual(L.dayCatchLine({ n: { sardine: 25, mackerel: 3, squid: 1 }, kg: 107, kept: 1 }),
    'Fishing today: 25 sardines, 3 mackerel and a squid. About 107 kg in all. Kept one, the rest went back.');
  assert.strictEqual(L.dayCatchLine({ n: { bream: 1 }, kg: 1.2, kept: 0 }), 'Fishing today: a sea bream.');
  assert.match(L.dayCatchLine({ n: { sardine: 2 }, kg: 0.2, kept: 0 }), /All of them went back\.$/);
});

test('only remarkable catches get a line of their own', () => {
  const c = (id, kg, tier) => ({ id, kg, tier });
  assert.strictEqual(L.notableCatch(c('sardine', 0.1, 'common'), 'kept', { first: true }), true);
  assert.strictEqual(L.notableCatch(c('sardine', 0.2, 'common'), 'kept', { best: true }), false, 'a record sardine is still a sardine');
  assert.strictEqual(L.notableCatch(c('snapper', 4.8, 'common'), 'kept', { best: true }), true);
  assert.strictEqual(L.notableCatch(c('mackerel', 0.8, 'common'), 'trophy', {}), true);
  assert.strictEqual(L.notableCatch(c('swordfish', 80, 'rare'), 'free', {}), true);
  assert.strictEqual(L.notableCatch(c('tuna', 20, 'uncommon'), 'kept', {}), false);
  assert.strictEqual(L.notableCatch(c('bream', 1, 'common'), 'kept', null), false);
});

test('pet lines use the name he gave it, and know when he slept through a visit', () => {
  assert.strictEqual(L.petLine('bird', 'friend', 'PARROT', 'PIP'), 'The parrot trusts me now. I named it Pip.');
  assert.strictEqual(L.petLine('turtle', 'flee', 'TURTLE', 'MOSS'), 'A turtle came by. It crawled off when I got close.');
  assert.strictEqual(L.petLine('fish', 'home', 'LITTLE FISH', 'BUBBLES'), 'Made Bubbles a rock pool.');
  assert.strictEqual(L.petLine('turtle', 'missed', 'TURTLE', 'MOSS', true), "Slept right through the turtle's visit.");
  assert.strictEqual(L.petLine('bird', 'missed', 'PARROT', 'PIP', false), 'Missed the parrot today. I was busy.');
});

test('build, raft, find and salvage lines', () => {
  assert.strictEqual(L.buildLine('hut', 7), 'The hut is finished. Home sweet home.');
  assert.strictEqual(L.buildLine('shed', 1), 'Worked on the shed.');
  assert.match(L.raftLine('shark'), /shark/);
  assert.strictEqual(L.raftLine('nonsense'), L.raftLine('sink'));
  assert.match(L.findLine('crown'), /crown/);
  assert.strictEqual(L.salvageLine('wood', 3), 'Pulled driftwood out of the surf (3 pieces today).');
  assert.strictEqual(L.salvageLine('mystery'), 'Dragged something out of the water.');
});

test('the evening thought starts with the most remarkable thing of the day', () => {
  const e = (k, d) => ({ t: 0, k, x: '', d });
  const first = (entries, extra) => L.thought({ entries, ...extra }, rng(7)).split(/(?<=[.!?]) /)[0];
  assert.match(first([e('fish', { id: 'serpent' }), e('pet', { ev: 'friend' })]), /cannot stop shaking/);
  const friend = first([e('pet', { ev: 'friend' }), e('weather')]);
  assert.ok(['I made a friend today.', 'Someone trusts me on this island now.'].includes(friend), friend);
  assert.match(first([e('fish', { id: 'tuna', name: 'TUNA', kg: 30 })]), /tuna fought like mad/);
  const none = first([]);
  assert.ok(['Not one bite today.', 'No fish today.', 'Quiet day.'].includes(none), none);
});

test('the evening thought is always two short thoughts and never empty', () => {
  const r = rng(3);
  for (let i = 0; i < 200; i++) {
    const s = L.thought({ entries: [], beard: i % 6, homes: i % 2 ? ['Pip'] : [], friendsOnly: i % 3 ? [] : ['Moss'], moon: (i % 10) / 10, rainy: i % 4 === 0, junk: i % 7 }, r);
    assert.ok(s.length > 20 && s.length < 220, s);
    assert.ok(!/undefined|NaN/.test(s), s);
  }
});

test('rain and rainbows make the day; dreams are not a bad night', () => {
  const e = (k, d) => ({ t: 0, k, x: '', d });
  const first = (entries) => L.thought({ entries }, rng(5)).split(/(?<=[.!?]) /)[0];
  assert.match(first([e('weather', { rain: true, bow: true })]), /rainbow/i);
  assert.match(first([e('weather', { rain: true })]), /rain/i);
  assert.match(first([e('weather')]), /sky was angry|storm/i, 'a storm is still a storm');
  const dreamOnly = first([e('night', { ev: 'dream' }), e('fish', { id: 'day' })]);
  assert.ok(!/slept badly|too many noises/i.test(dreamOnly), dreamOnly);
});

test('the day summary names every species, one or many (never just "a fish")', () => {
  const { fishLogic: F } = require('./load.js');
  for (const s of F.SPECIES) {
    const one = L.dayCatchLine({ n: { [s.id]: 1 }, kg: 1 }), many = L.dayCatchLine({ n: { [s.id]: 3 }, kg: 3 });
    assert.ok(!/a fish[.,]/.test(one) || s.id === 'golden', one);
    assert.ok(!many.includes('3 ' + s.id + '.') || s.name.toLowerCase() === s.id, many);
  }
  assert.match(L.dayCatchLine({ n: { butterfly: 5, trevally: 2 }, kg: 9 }), /5 butterflyfish and 2 giant trevallies/);
});
