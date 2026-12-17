// The radio: a transistor radio that washed ashore (finds.js). Mostly static out here. A signal comes
// through only a few times a day, for a minute or three, and what is on varies wildly (CW.radioLogic).
// When it does, he drops what he is doing and listens (CW.radio).
window.CW = window.CW || {};
CW.radioLogic = (function () {
  // lines: what comes out of the radio, one every few seconds. react: what he says now and then.
  // move: how he takes it (dance, cheer, shiver, sing).
  const PROGRAMS = [
    { id: 'pop', lines: ['OOH BABY BABY', 'LA LA LA LA', 'DANCE ALL NIGHT', 'OOH YEAH'], react: ['I LOVE THIS ONE!', 'TUNE!'], move: 'dance' },
    { id: 'football', lines: ['AND HE SHOOTS...', 'GOAL!!!', 'WHAT A MATCH!', 'ONE NIL!'], react: ['GOAL!', 'GO ON!'], move: 'cheer' },
    { id: 'shipping', lines: ['THE SHIPPING FORECAST', 'DOGGER: GALE 8', 'FISHER: ROUGH', 'VISIBILITY POOR'], react: ['GOOD TO KNOW', 'SOUNDS COSY'] },
    { id: 'news', lines: ['IN OTHER NEWS...', 'PRICES UP AGAIN', 'TRAFFIC CHAOS', 'MORE AFTER THIS'], react: ['GLAD I AM HERE', 'NO THANKS'] },
    { id: 'foreign', lines: ['BUONGIORNO...', 'MUY BIEN!', 'JA JA JA', 'KONNICHIWA'], react: ['NO IDEA. LOVELY THOUGH.', 'SI! JA! YES!'] },
    { id: 'quiz', lines: ['FOR 100 POINTS:', 'THE LONGEST RIVER?', 'ANYONE?', 'THE NILE!'], react: ['THE NILE! THE NILE!', 'I KNEW THAT'] },
    { id: 'numbers', lines: ['7... 3... 9...', '1... 1... 4...', '7... 3... 9...'], react: ['CREEPY', 'WHO ARE YOU?'], move: 'shiver' },
    { id: 'ads', lines: ['BUY NOW!', 'FREE DELIVERY!', 'CALL TODAY!', 'TERMS APPLY'], react: ['DELIVER HERE THEN', 'I WILL CALL...'] },
    { id: 'weather', lines: ['RAIN IN THE NORTH', 'ALL WEEK', 'BRING A COAT', 'AND SNOW'], react: ['HA!', 'SNOW...'] },
    { id: 'opera', lines: ['LAAA-LA-LAAAA!', 'AAAH-AAAH!', 'LAAAAAAA!'], react: ['LAAAAAA!', 'BRAVO!'], move: 'sing' },
    { id: 'horoscope', lines: ['PISCES:', 'A LONG TRIP BY SEA', 'MEET NEW PEOPLE', 'LUCKY NUMBER 7'], react: ['TOO LATE', 'NEW PEOPLE? WHERE?'] },
    { id: 'pips', lines: ['BEEP.', 'BEEP.', 'BEEP.', 'BEEEEP.'], react: ['SO THAT IS THE TIME', 'NOTED'] },
    { id: 'phonein', lines: ['CALLER YOU ARE ON AIR', 'HELLO?', 'GO AHEAD CALLER'], react: ['HELLO! I AM ON AN ISLAND!', 'CAN YOU HEAR ME?!'] },
    { id: 'drama', lines: ['IT WAS A DARK NIGHT', 'A KNOCK AT THE DOOR', 'SHE TURNED AND...'], react: ['AND?!', 'THEN WHAT?!'] },
    { id: 'jazz', lines: ['DOO-BE-DOO', 'BA DA BAP', 'SKOO-BEE-DOO'], react: ['SMOOTH', 'YEAH...'], move: 'dance' },
    { id: 'kids', lines: ['HEAD SHOULDERS', 'KNEES AND TOES', 'KNEES AND TOES!'], react: ['KNEES AND TOES!'], move: 'cheer' },
    { id: 'message', lines: ['THIS IS A MESSAGE FOR', 'THE MAN ON THE...', 'KSSHHH'], react: ['FOR WHO?!', 'ME?!'] },
    { id: 'cooking', lines: ['NOW ADD THE BUTTER', 'A PINCH OF SALT', 'AND BAKE IT'], react: ['BUTTER...', 'I MISS BUTTER'] },
  ];
  const byId = {};
  for (const p of PROGRAMS) byId[p.id] = p;
  const SLOT = 30 * 60e3, CHANCE = 0.06;
  const hash01 = (n) => { let x = Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b; x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; };
  // The signal at a moment: every half hour has a small chance of a window of 1-3 minutes.
  function signal(date) {
    const t = date.getTime(), s0 = Math.floor(t / SLOT);
    for (const s of [s0, s0 - 1]) {
      if (hash01(s * 3 + 1) >= CHANCE) continue;
      const start = s * SLOT + Math.floor(hash01(s * 3 + 2) * (SLOT - 4 * 60e3)), end = start + Math.round((60 + hash01(s * 7 + 5) * 120) * 1000);
      if (t >= start && t < end) return { key: s, start, end, prog: PROGRAMS[Math.floor(hash01(s * 11 + 3) * PROGRAMS.length)] };
    }
    return null;
  }
  return { PROGRAMS, byId, signal, CHANCE };
})();

CW.radio = (function () {
  const R = {};
  if (!CW.brain) return R; // the tests load only the logic
  const L = CW.radioLogic, B = CW.brain, A = B.A;
  const { hold, walkTo, say, rnd, pick } = B.h;
  const G = () => CW.guy, S = () => CW.structures, FD = () => CW.finds;
  const STATIC = ['KSSHHH...', 'KRRZZT', 'FWEEEE', 'SHHHHH', 'BZZT'];
  let forced = null, lastTry = Date.now() - 3600e3, heard = null;

  const preview = () => !!(CW.stats && CW.stats.q && CW.stats.q.get('radio') != null);
  const owns = () => { const c = S().finds; return !!(c && c.have.radio) || preview(); };
  // Preview: ?radio=football lends him the radio (not saved) and a signal with that programme in a few seconds.
  const sig = (now) => {
    const q = CW.stats && CW.stats.q;
    if (q && q.get('radio') != null && !forced) {
      const t = now.getTime();
      forced = { key: -1, start: t + 5000, end: t + 95000, prog: L.byId[q.get('radio')] || L.PROGRAMS[0] };
    }
    if (forced && now.getTime() >= forced.start && now.getTime() < forced.end) return forced;
    return L.signal(now);
  };
  const out = (text) => { const guy = G(); if (CW.config.gender === 'female') text = text.replace('THE MAN ON', 'THE WOMAN ON'); if (CW.nights) CW.nights.sfx(text, guy.x - guy.face * 12, (guy.headTop ? guy.headTop[1] : 200) - 4); };

  A.radio = function* () {
    const guy = G(), env = CW.env;
    lastTry = Date.now();
    try {
      // Out of the chest, sit down, tune.
      if (S().finds.chest) { yield* walkTo(FD().chestX() + 6); guy.face = -1; yield* hold('crouch', 1); }
      guy.prop = 'find'; guy.findId = 'radio';
      yield* hold('sit', 0.8);
      let s = sig(env.now), k = 0;
      if (s) say('SIGNAL!', 1.4);
      yield* hold('sit', s ? 1 : rnd(20, 35), (t) => {
        guy.target.a1s = 110; guy.target.head = -10;
        if (t > k) { k = t + rnd(2, 3.5); out(pick(STATIC)); }
        if ((s = sig(CW.env.now))) return false;
      }, { a1s: 110, a1e: 60 });
      if (!s) { say(pick(['NOTHING. AGAIN.', 'STATIC. MY FAVOURITE.', 'JUST FISH TALKING', 'MAYBE LATER']), 1.8); yield* hold('sit', 1.5); return; }
      // A signal: listen until it fades.
      const p = s.prog, end = s.end;
      if (!heard || heard.key !== s.key) {
        heard = { key: s.key };
        if (CW.journal) CW.journal.add('radio', CW.journalLogic.radioLine ? CW.journalLogic.radioLine(p.id, CW.config.gender === 'female') : 'The radio caught a signal for a minute or two.', { id: p.id });
      }
      let i = 0, next = 0, react = rnd(6, 12);
      yield* hold('sit', 240, (t) => {
        if (CW.env.now.getTime() >= end) return false;
        if (t > next) { next = t + rnd(3.5, 5); out(p.lines[i++ % p.lines.length]); }
        if (t > react) { react = t + rnd(12, 20); say(pick(p.react), 1.8); }
        if (p.move === 'dance') { guy.target.lean = Math.sin(t * 5) * 6; guy.target.head = -4 + Math.sin(t * 10) * 4; }
        else if (p.move === 'cheer' && (i === 2 || i === 3)) guy.target.a2s = 160;
        else if (p.move === 'shiver') guy.target.lean = Math.sin(t * 40) * 1.5;
        else if (p.move === 'sing') guy.target.head = -18;
        guy.target.a1s = 110;
      }, { a1s: 110, a1e: 60 });
      out('KSSHHH...');
      say(pick(['NO! COME BACK!', 'GONE AGAIN', 'BEST MINUTES OF MY WEEK', 'WHERE DID YOU GO?']), 2);
      yield* hold('sit', 2);
    } finally {
      if (guy.findId === 'radio') { guy.prop = null; guy.findId = null; }
    }
  };
  // A signal while he has the radio: he goes for it. Otherwise he tries now and then.
  B.addCalm('radio', 3, (e) => {
    if (!e.now || !owns() || e.dayPart === 'sleep') return 0;
    if (sig(e.now)) return 90;
    return Date.now() - lastTry > 2 * 3600e3 ? 3 : 0;
  }, 1);
  return R;
})();
