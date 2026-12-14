// Picking what to do next without repeating himself (pure logic). Each candidate's weight is scaled by
// how "fresh" it is: ~1% right after doing it, back to full over its recovery time. The last few
// activities (o.recent) are skipped while there is anything else, and never the same one twice in a row.
// Within the first quarter of its recovery time an activity is not a candidate at all; when that leaves
// nothing new, the three most recovered ones are.
window.CW = window.CW || {};
CW.schedLogic = (function () {
  const FLOOR = 0.01, COOL = 0.25; // COOL: share of the recovery time an activity is off the list entirely

  function weightOf(c, nowS, lastDone) {
    const w = Math.max(0, +c.weight || 0);
    const t = lastDone && lastDone[c.name];
    if (t == null || !(c.recover > 0)) return w;
    const f = Math.max(0, Math.min(1, (nowS - t) / c.recover));
    return f >= 1 ? w : w * (FLOOR + (1 - FLOOR) * Math.pow(f, 1.5));
  }

  // cands: [{name, weight, recover}] -> name (or null when nothing has weight).
  function pick(cands, o) {
    let list = cands.filter((c) => c.weight > 0);
    const without = (names) => list.filter((c) => !names.includes(c.name));
    // How far along its recovery each one is (1 = fully, or never done).
    const rec = (c) => { const t = o.lastDone && o.lastDone[c.name]; return t == null || !(c.recover > 0) ? 1 : Math.min(1, (o.nowS - t) / c.recover); };
    const byRec = list.slice().sort((a, b) => rec(b) - rec(a));
    const warm = byRec.filter((c) => rec(c) >= COOL);
    // Nothing out of its cool-down except what was just done (a run of short activities): the three most
    // recovered are the candidates, so there is always something other than the last one.
    const avoid = (o.recent || []).concat(o.last ? [o.last] : []);
    list = warm.some((c) => !avoid.includes(c.name)) ? warm : byRec.slice(0, 3);
    if (o.recent && o.recent.length && without(o.recent).length) list = without(o.recent);
    else if (o.last && without([o.last]).length) list = without([o.last]);
    if (!list.length) return null;
    const ws = list.map((c) => weightOf(c, o.nowS, o.lastDone));
    const sum = ws.reduce((a, b) => a + b, 0);
    let r = (o.rnd || Math.random)() * sum;
    for (let i = 0; i < list.length; i++) if ((r -= ws[i]) <= 0) return list[i].name;
    return list[list.length - 1].name;
  }

  return { pick, weightOf, FLOOR };
})();
