const test = require('node:test');
const assert = require('node:assert');
const { foodLogic: K } = require('./load.js');

const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const byId = (id) => K.RECIPES.concat(K.DRINKS).find((r) => r.id === id);

test('a dish needs every ingredient, in the right amount', () => {
  assert.strictEqual(K.canMake(byId('soup'), { fish: 1, seaweed: 1 }), true);
  assert.strictEqual(K.canMake(byId('soup'), { fish: 1 }), false);
  assert.strictEqual(K.canMake(byId('clams'), { clams: 1 }), false);
  assert.strictEqual(K.canMake(byId('clams'), { clams: 2 }), true);
});

test('pick never returns something he cannot make', () => {
  const rnd = rng(11);
  const items = K.INGREDIENTS;
  for (let i = 0; i < 2000; i++) {
    const pantry = {};
    for (const it of items) pantry[it] = Math.floor(rnd() * 3);
    const r = K.pick(K.RECIPES, pantry, { nowS: 0, ate: {}, rnd });
    if (r) assert.ok(K.canMake(r, pantry), r.id + ' with ' + JSON.stringify(pantry));
    else assert.ok(!K.RECIPES.some((x) => K.canMake(x, pantry)));
  }
});

test('an empty pantry gives nothing', () => {
  assert.strictEqual(K.pick(K.RECIPES, {}, { nowS: 0, ate: {}, rnd: Math.random }), null);
});

test('what he ate last is rarely next', () => {
  const pantry = { fish: 2, corn: 2 };
  const rnd = rng(5);
  let n = 0;
  for (let i = 0; i < 5000; i++) if (K.pick(K.RECIPES, pantry, { nowS: 1000, ate: { grilled: 990 }, rnd }).id === 'grilled') n++;
  assert.ok(n / 5000 < 0.1, 'grilled ' + n);
});

test('consume and add keep the pantry within 0..4', () => {
  const p = K.consume(byId('clams'), { clams: 3, fish: 1 });
  assert.strictEqual(p.clams, 1);
  assert.strictEqual(p.fish, 1);
  const q = K.add({ seaweed: 3 }, 'seaweed', 5);
  assert.strictEqual(q.seaweed, 4);
});
