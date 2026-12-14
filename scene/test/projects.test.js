const test = require('node:test');
const assert = require('node:assert');
const { projLogic: P } = require('./load.js');

test('a stage costs 3 work-hours', () => {
  const s = P.fresh('2026-12-13');
  P.accrue(s, 2.9);
  assert.strictEqual(P.canBuild(s), false);
  P.accrue(s, 0.2);
  assert.strictEqual(P.canBuild(s), true);
  assert.strictEqual(P.completeStage(s), 'hut');
  assert.strictEqual(s.st.hut, 1);
  assert.ok(Math.abs(s.budget - 0.1) < 1e-9);
  assert.strictEqual(P.completeStage(s), null, 'no budget left');
});

test('the hut has 7 stages, then the garden is next', () => {
  const s = P.fresh();
  for (let i = 0; i < 7; i++) { P.accrue(s, 3); assert.strictEqual(P.completeStage(s), 'hut'); }
  assert.strictEqual(s.st.hut, 7);
  assert.strictEqual(P.current(s), 'garden');
});

test('at most 3 stages are owed, applied at once when away', () => {
  const s = P.fresh();
  P.accrue(s, 100);
  assert.strictEqual(s.budget, 9);
  const built = P.applyAway(s);
  assert.deepStrictEqual([...built], ['hut', 'hut', 'hut']);
  assert.strictEqual(s.st.hut, 3);
  assert.strictEqual(s.budget, 0);
});

test('the raft waits to be launched, then the lookout is next, then the raft again', () => {
  const s = P.fresh();
  s.i = 2; // raft
  for (let i = 0; i < 5; i++) { P.accrue(s, 3); P.completeStage(s); }
  assert.strictEqual(s.st.raft, 5);
  P.accrue(s, 3);
  assert.strictEqual(P.canBuild(s), false, 'a ready raft is not built further');
  assert.strictEqual(P.launchRaft(s), true);
  assert.strictEqual(s.raftTries, 1);
  assert.strictEqual(s.st.raft, 0);
  assert.strictEqual(P.current(s), 'lookout');
  for (let i = 0; i < 4; i++) { P.accrue(s, 3); P.completeStage(s); }
  assert.strictEqual(s.st.lookout, 4);
  assert.strictEqual(P.current(s), 'raft');
  assert.strictEqual(P.launchRaft(s), false, 'nothing to launch yet');
});

test('the garden regrows after a harvest', () => {
  const s = P.fresh();
  s.i = 2; s.st.hut = 7; s.st.garden = 5;
  assert.strictEqual(P.harvest(s), true);
  assert.strictEqual(s.st.garden, 3);
  assert.strictEqual(P.harvest(s), false, 'not ripe');
  P.accrue(s, 8);
  assert.strictEqual(s.st.garden, 5);
});

test('older or broken saved state becomes a valid fresh state', () => {
  const s = P.normalize(undefined, '2026-12-13');
  assert.strictEqual(P.current(s), 'hut');
  const t = P.normalize({ st: { hut: 3 }, budget: 'x' }, '2026-12-13');
  assert.strictEqual(t.st.hut, 3);
  assert.strictEqual(t.st.garden, 0);
  assert.strictEqual(t.budget, 0);
  assert.strictEqual(P.canBuild(t), false);
});
