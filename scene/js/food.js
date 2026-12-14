// The kitchen: what he can cook and drink from what he has gathered (pure logic in CW.foodLogic) and
// how ingredients and dishes look (CW.food).
window.CW = window.CW || {};
CW.foodLogic = (function () {
  const INGREDIENTS = ['fish', 'coconut', 'tomato', 'corn', 'pumpkin', 'pineapple', 'clams', 'crab', 'seaweed', 'water'];
  const MAX = 4;
  // tool: stick (held over the fire), pot (coconut-shell pot on a tripod), board (chopped, no fire), none.
  const RECIPES = [
    { id: 'grilled', name: 'GRILLED FISH', needs: { fish: 1 }, tool: 'stick', cook: 14 },
    { id: 'soup', name: 'FISH SOUP', needs: { fish: 1, seaweed: 1 }, tool: 'pot', cook: 24 },
    { id: 'sushi', name: 'SUSHI!', needs: { fish: 1, seaweed: 1 }, tool: 'board', cook: 16 },
    { id: 'stew', name: 'PUMPKIN STEW', needs: { pumpkin: 1, coconut: 1 }, tool: 'pot', cook: 26 },
    { id: 'crab', name: 'GRILLED CRAB', needs: { crab: 1 }, tool: 'stick', cook: 16 },
    { id: 'clams', name: 'STEAMED CLAMS', needs: { clams: 2 }, tool: 'pot', cook: 18 },
    { id: 'corn', name: 'ROAST CORN', needs: { corn: 1 }, tool: 'stick', cook: 12 },
    { id: 'skewer', name: 'VEGGIE SKEWER', needs: { tomato: 1, corn: 1 }, tool: 'stick', cook: 14 },
    { id: 'salad', name: 'ISLAND SALAD', needs: { tomato: 1, seaweed: 1 }, tool: 'board', cook: 12 },
  ];
  const DRINKS = [
    { id: 'coconutwater', name: 'COCONUT WATER', needs: { coconut: 1 }, tool: 'none', cook: 0 },
    { id: 'colada', name: 'PINA COLADA', needs: { pineapple: 1, coconut: 1 }, tool: 'board', cook: 10 },
    { id: 'tea', name: 'LEAF TEA', needs: { water: 1 }, tool: 'pot', cook: 14 },
    { id: 'rain', name: 'FRESH WATER', needs: { water: 1 }, tool: 'none', cook: 0 },
  ];

  const canMake = (r, pantry) => Object.keys(r.needs).every((k) => (pantry[k] | 0) >= r.needs[k]);

  // Something he can make, preferring what he has not had lately (freshness, as for activities).
  function pick(list, pantry, o) {
    const ok = list.filter((r) => canMake(r, pantry));
    if (!ok.length) return null;
    const name = CW.schedLogic.pick(ok.map((r) => ({ name: r.id, weight: r.weight || 1, recover: o.recover || 8 * 3600 })), { last: o.last || null, nowS: o.nowS, lastDone: o.ate || {}, rnd: o.rnd });
    return ok.find((r) => r.id === name) || null;
  }

  function consume(r, pantry) {
    const p = { ...pantry };
    for (const k in r.needs) p[k] = Math.max(0, (p[k] | 0) - r.needs[k]);
    return p;
  }
  function add(pantry, item, n) {
    const p = { ...pantry };
    p[item] = Math.max(0, Math.min(MAX, (p[item] | 0) + (n == null ? 1 : n)));
    return p;
  }

  return { INGREDIENTS, MAX, RECIPES, DRINKS, canMake, pick, consume, add };
})();

CW.food = (function () {
  const out = {};
  const ICON = {
    coconut: { rows: ['.nn.', 'nnnn', '.nn.'], pal: { n: [104, 70, 40] } },
    tomato: { rows: ['.g.', 'rrr', 'rrr'], pal: { g: [60, 130, 50], r: [222, 54, 40] } },
    corn: { rows: ['.g', 'yg', 'yy', 'yy'], pal: { g: [80, 150, 60], y: [242, 208, 72] } },
    pumpkin: { rows: ['.g..', 'oOoo', 'oOoo'], pal: { g: [60, 120, 50], o: [232, 128, 36], O: [200, 100, 30] } },
    pineapple: { rows: ['g.g', '.g.', 'yYy', 'yyY', '.y.'], pal: { g: [60, 140, 60], y: [240, 196, 60], Y: [200, 150, 40] } },
    clams: { rows: ['ss.ss', 'SS.SS'], pal: { s: [236, 224, 214], S: [180, 164, 150] } },
    crab: { rows: ['r...r', '.rrr.', 'r.r.r'], pal: { r: [212, 72, 50] } },
    seaweed: { rows: ['g.g', '.gg', 'gg.', '.g.'], pal: { g: [52, 120, 70] } },
    water: { rows: ['b...b', 'bwwwb', '.bbb.'], pal: { b: [120, 82, 48], w: [120, 180, 230] } },
  };
  const CONTENT = { soup: [214, 196, 146], stew: [232, 142, 52], clams: [236, 224, 206], tea: [172, 128, 62], coconutwater: [236, 236, 226], colada: [250, 236, 190], rain: [150, 200, 240], salad: [90, 170, 70], sushi: [240, 240, 236] };
  out.CONTENT = CONTENT;

  function spr(s, x, y, flip) {
    const g = CW.gfx, pal = {};
    for (const k in s.pal) pal[k] = g.lit(s.pal[k]);
    g.sprite(s.rows, Math.round(x - s.rows[0].length / 2), Math.round(y - s.rows.length + 1), pal, flip);
  }
  // An ingredient, bottom-centred at (x, y).
  out.icon = (id, x, y) => { if (ICON[id]) spr(ICON[id], x, y); };

  // What is on the stick (centred at x, y). cooked: 0..1 browns it.
  out.onStick = function (id, x, y, cooked, fish, flip) {
    const g = CW.gfx, k = Math.max(0, Math.min(1, cooked || 0)) * 0.55;
    const br = (c) => g.lit(g.mix(c, [110, 62, 30], k));
    if (id === 'grilled' && fish) { CW.fish.draw(fish, x, y, flip, { cooked }); return; }
    if (id === 'crab') { g.sprite(['r...r', '.rrr.', 'r.r.r'], Math.round(x - 2), Math.round(y - 1), { r: br([212, 72, 50]) }); return; }
    if (id === 'corn') { g.rect(x - 2, y - 1, 5, 2, br([242, 208, 72])); g.px(x - 3, y - 1, g.lit([80, 150, 60])); g.px(x - 3, y, g.lit([80, 150, 60])); return; }
    if (id === 'skewer') { const c = [[222, 54, 40], [242, 208, 72], [222, 54, 40], [242, 208, 72]]; c.forEach((cc, i) => { g.px(x - 2 + i, y - 1, br(cc)); g.px(x - 2 + i, y, br(cc)); }); return; }
  };

  // A half coconut shell with food or drink in it.
  out.bowl = function (id, x, y) {
    const g = CW.gfx, b = g.lit([120, 82, 48]), c = g.lit(CONTENT[id] || [220, 200, 160]);
    g.sprite(['bcccb', '.bbb.'], Math.round(x - 2), Math.round(y - 1), { b, c });
    if (id === 'salad') { g.px(x - 1, y - 2, g.lit([222, 54, 40])); g.px(x + 1, y - 2, g.lit([90, 170, 70])); }
    if (id === 'clams') { g.px(x - 1, y - 2, g.lit([236, 224, 214])); g.px(x + 1, y - 2, g.lit([236, 224, 214])); }
  };
  // A drink: whole coconut with a straw (and a paper umbrella for a pina colada), or a bowl.
  out.drink = function (id, x, y) {
    const g = CW.gfx;
    if (id === 'coconutwater' || id === 'colada') {
      g.disc(x, y - 1, 1, g.lit(id === 'colada' ? [236, 220, 170] : [104, 70, 40]));
      g.px(x + 1, y - 3, g.lit([240, 240, 240])); g.px(x + 2, y - 4, g.lit([240, 240, 240]));
      if (id === 'colada') { g.px(x - 1, y - 4, g.lit([240, 80, 140])); g.px(x, y - 4, g.lit([240, 80, 140])); g.px(x - 2, y - 3, g.lit([240, 80, 140])); g.px(x - 1, y - 3, g.lit([200, 200, 200])); }
      return;
    }
    out.bowl(id, x, y);
  };
  // Sushi rolls or chopped things on a board (on the sand at x, y).
  out.board = function (id, x, y, prog) {
    const g = CW.gfx;
    g.rect(x - 5, y, 11, 1, g.lit([170, 124, 76]));
    g.rect(x - 5, y + 1, 11, 1, g.lit([124, 86, 50]));
    const n = Math.round(Math.max(0, Math.min(1, prog || 0)) * 3);
    for (let i = 0; i < 3; i++) {
      const px = x - 4 + i * 3;
      if (id === 'sushi') {
        if (i < n) g.sprite(['kwk', 'kok'], px, y - 2, { k: g.lit([30, 40, 34]), w: g.lit([244, 244, 238]), o: g.lit([240, 130, 90]) });
        else if (i === n) { g.px(px, y - 1, g.lit([52, 120, 70])); g.px(px + 1, y - 1, g.lit([240, 130, 90])); }
      } else if (id === 'colada') {
        if (i === 0) out.icon('pineapple', px + 1, y - 1);
        if (i === 2) out.icon('coconut', px + 1, y - 1);
      } else {
        const c = [[222, 54, 40], [90, 170, 70], [52, 120, 70]][i];
        if (i < n + 1) { g.px(px, y - 1, g.lit(c)); g.px(px + 1, y - 1, g.lit(c)); }
      }
    }
  };
  // Shell pot on a stick tripod over the fire, with what is cooking.
  out.pot = function (id, x, y, t) {
    const g = CW.gfx, s = g.lit([92, 62, 38]);
    g.line(x - 5, y, x, y - 10, s); g.line(x + 5, y, x, y - 10, s);
    g.px(x, y - 9, g.lit([60, 60, 60])); g.px(x, y - 8, g.lit([60, 60, 60]));
    g.sprite(['bcccb', 'bbbbb', '.bbb.'], x - 2, y - 7, { b: g.lit([120, 82, 48]), c: g.lit(CONTENT[id] || [200, 180, 140]) });
    if (Math.random() < 0.12) CW.fx.steam(x + (Math.random() - 0.5) * 3, y - 8);
    void t;
  };

  return out;
})();
