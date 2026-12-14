// Multi-day building projects (pure logic, no drawing): hut -> garden -> raft -> lookout, then the raft
// keeps coming back. Work-hours accrue from the host heartbeat; a stage costs COST hours.
window.CW = window.CW || {};
CW.projLogic = (function () {
  const STAGES = { hut: 7, garden: 5, raft: 5, lookout: 4 };
  const CHAIN = ['hut', 'garden', 'raft', 'lookout'];
  const COST = 3;          // work-hours per stage
  const MAX_OWED = 3;      // stages that can pile up while you are away
  const REGROW_H = 4;      // the garden grows back one stage every 4 work-hours after a harvest
  const num = (v, d) => (Number.isFinite(v) ? v : d);

  function fresh(today) {
    return {
      v: 1, i: 0, budget: 0, st: { hut: 0, garden: 0, raft: 0, lookout: 0 },
      raftTries: 0, gardenClock: 0, paintings: 0, firstDay: today || '', marks: 0, markDay: '',
    };
  }

  // Whatever was saved (older version, hand-edited, nothing) -> a valid state.
  function normalize(o, today) {
    const s = fresh(today);
    if (!o || typeof o !== 'object') return s;
    s.i = Math.max(0, Math.min(CHAIN.length, num(o.i, 0) | 0));
    s.budget = Math.max(0, Math.min(COST * MAX_OWED, num(o.budget, 0)));
    for (const k in STAGES) s.st[k] = Math.max(0, Math.min(STAGES[k], num(o.st && o.st[k], 0) | 0));
    for (const k of ['raftTries', 'gardenClock', 'paintings', 'marks']) s[k] = Math.max(0, num(o[k], 0));
    if (typeof o.firstDay === 'string' && o.firstDay) s.firstDay = o.firstDay;
    if (typeof o.markDay === 'string') s.markDay = o.markDay;
    // Stages before the current project are complete.
    for (let k = 0; k < s.i && k < CHAIN.length; k++) if (CHAIN[k] !== 'raft') s.st[CHAIN[k]] = Math.max(s.st[CHAIN[k]], k === 1 ? 3 : STAGES[CHAIN[k]]);
    return s;
  }

  const current = (s) => (s.i < CHAIN.length ? CHAIN[s.i] : 'raft');
  const done = (s, p) => s.i > CHAIN.indexOf(p) && p !== 'raft';
  const canBuild = (s) => { const p = current(s); return s.budget >= COST && s.st[p] < STAGES[p]; };

  function accrue(s, hours) {
    if (!(hours > 0)) return;
    s.budget = Math.min(COST * MAX_OWED, s.budget + hours);
    if (done(s, 'garden') && s.st.garden < STAGES.garden) {
      s.gardenClock += hours;
      while (s.gardenClock >= REGROW_H && s.st.garden < STAGES.garden) { s.st.garden++; s.gardenClock -= REGROW_H; }
      if (s.st.garden >= STAGES.garden) s.gardenClock = 0;
    }
  }

  // Material he salvaged from the beach: banks work time toward the next stage (never past the limit).
  function bonus(s, hours) { if (hours > 0) s.budget = Math.min(COST * MAX_OWED, s.budget + hours); }

  // One stage finished. Returns the project name, or null if nothing could be built.
  function completeStage(s) {
    if (!canBuild(s)) return null;
    const p = current(s);
    s.budget -= COST;
    s.st[p]++;
    if (p !== 'raft' && s.st[p] >= STAGES[p] && s.i < CHAIN.length) s.i++;
    return p;
  }

  // Everything owed, built at once (while you were away).
  function applyAway(s) {
    const out = [];
    for (let n = 0; n < MAX_OWED + 1; n++) { const p = completeStage(s); if (!p) break; out.push(p); }
    return out;
  }

  function launchRaft(s) {
    if (s.st.raft < STAGES.raft) return false;
    s.st.raft = 0;
    s.raftTries++;
    if (CHAIN[s.i] === 'raft') s.i++;
    return true;
  }

  function harvest(s) {
    if (s.st.garden < STAGES.garden || !done(s, 'garden')) return false;
    s.st.garden = 3;
    s.gardenClock = 0;
    return true;
  }

  return { STAGES, CHAIN, COST, MAX_OWED, fresh, normalize, current, done, canBuild, accrue, bonus, completeStage, applyAway, launchRaft, harvest };
})();
