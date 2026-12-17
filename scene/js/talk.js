// Now and then he talks to himself: something funny or random, sometimes about the moment. Not often (every
// 15 to 35 awake minutes, only while he is doing something easy and not already talking).
// Big waves: in a storm (or very strong wind) a crest rolls in and crashes on the beach, foam running up the sand.
window.CW = window.CW || {};

CW.talkLogic = (function () {
  // Only letters, digits, spaces and ! ? . : - (the speech-bubble font has no commas or apostrophes).
  const LINES = [
    'I SHOULD WRITE A BOOK', 'NOTE TO SELF: BUY BOAT', 'DID I LOCK THE DOOR?', 'WHAT DAY IS IT?', 'IS IT TUESDAY?',
    'I MISS PIZZA', 'I MISS SOCKS', 'COCONUT AGAIN...', 'WHO NEEDS WIFI', 'MAYBE TOMORROW', 'KING OF THE SAND!',
    'HELLO? ANYONE?', 'HM HM HMMM', 'THAT CLOUD LOOKS LIKE A FISH', 'TALKING TO MYSELF AGAIN', 'AT LEAST NO EMAILS',
    'I AM FINE. TOTALLY FINE.', 'ONE DAY I WILL LEAVE', 'NAH. TOO COMFY', 'NEED A HAIRCUT', 'THAT CRAB IS LOOKING AT ME',
    'SAND IN EVERYTHING', 'I COULD GO FOR A BURGER', 'WHAT WAS I DOING?', 'DEEP THOUGHTS...', 'BEST VIEW IN THE WORLD',
    'NO RENT. NO BOSS.', 'MY KNEES...', 'IS THAT A BOAT? NO.', 'COUNTED 312 WAVES', 'THE FISH ARE MOCKING ME',
    'MAYBE I AM THE FISH', 'STILL NO MAIL', 'GOOD IDEA. NO. BAD IDEA.', 'NAP? NAP.', 'WHERE DOES THE SUN GO?',
    'I WONDER WHAT THEY ARE ALL DOING', 'HAPPY ISLAND HAPPY ME', 'LA LA LA', 'WHAT IF FISH CAN TALK', 'TODAY IS A GOOD DAY',
    'IS IT LUNCH YET?', 'BEARD CHECK: STILL THERE', 'I AM A GENIUS. SOMETIMES.', 'WHO PUT THIS OCEAN HERE?',
    'ONE MORE COCONUT AND I SCREAM', 'I SHOULD START A BAND', 'DEAR DIARY...', 'PALM TREE: STILL A TREE', 'WHY IS THE SEA SALTY?',
    'I WAS A VERY IMPORTANT PERSON ONCE', 'NO SHOES NO PROBLEM',
  ];
  // A line for this moment: now and then one that fits (morning, evening, rain, December), else a random one.
  // ctx: {h (hour), rain, month, last}
  function pick(ctx, rnd) {
    rnd = rnd || Math.random;
    const fits = [];
    if (ctx.h < 10) fits.push('GOOD MORNING ME', 'WHAT A NIGHT');
    if (ctx.h >= 17) fits.push('ANOTHER DAY DONE', 'NOT BAD FOR A DAY', 'TEN OUT OF TEN SUNSET');
    if (ctx.rain > 0.1) fits.push('NICE DAY FOR A DUCK', 'AT LEAST I DONT NEED A SHOWER');
    if (ctx.month === 11) fits.push('JINGLE BELLS...', 'I HOPE SANTA HAS A BOAT');
    if (ctx.halloween) fits.push('BOO!', 'TRICK OR TREAT? ANYONE?', 'THE CRAB CAME AS A CRAB', 'HAPPY HALLOWEEN SHARK');
    if (ctx.easter) fits.push('HAPPY EASTER!', 'HOP HOP', 'I HOPE THE BUNNY CAN SWIM');
    if (ctx.name) fits.push('GOOD JOB ' + ctx.name, 'YOU GOT THIS ' + ctx.name, 'OK ' + ctx.name + '. FOCUS.');
    if (ctx.name && ctx.h < 10) fits.push('GOOD MORNING ' + ctx.name);
    const wear = ctx.wear || [];
    if (wear.includes('tie')) fits.push('IMPORTANT MEETING AT 3', 'DRESSED FOR SUCCESS');
    if (wear.includes('beanie')) fits.push('WHY AM I WEARING THIS', 'TOASTY. TOO TOASTY.');
    if (wear.includes('hawaii')) fits.push('ON HOLIDAY. FOREVER.', 'ALOHA ME');
    if (wear.includes('heartshades')) fits.push('LOOKING GOOD', 'TOO COOL FOR THIS ISLAND');
    if (wear.includes('strawhat') || wear.includes('cap')) fits.push('GOOD HAT DAY');
    const pool = fits.length && rnd() < 0.3 ? fits : LINES;
    let s = pool[Math.floor(rnd() * pool.length)];
    if (s === ctx.last) s = pool[(pool.indexOf(s) + 1) % pool.length];
    if (ctx.female && s === 'BEARD CHECK: STILL THERE') s = 'HAIR CHECK: STILL A MESS';
    return s;
  }
  return { LINES, pick, GAP: [15, 35] };
})();

(function () {
  if (!CW.brain) return; // the tests load only the logic
  const L = CW.talkLogic, B = CW.brain, g = CW.gfx;
  const CALM = new Set(['wander', 'sunbathe', 'reading', 'doodle', 'shells', 'sandcastle', 'drink', 'tinker', 'keepsake', 'seaweed', 'beachcomb', 'fishing', 'sit', 'idle', 'stargaze', 'gull', 'clams', 'crabbing']);
  const T = { next: (L.GAP[0] + Math.random() * (L.GAP[1] - L.GAP[0])) * 60, last: null };
  CW.talk = T;
  T.update = function (dt, env) {
    if (!env.now) return;
    const c = B.cur, guy = CW.guy;
    const ok = c && CALM.has(c.name) && !guy.eyesClosed && !guy.hidden && !CW.fx.bubble && env.dayPart !== 'sleep';
    if (!ok) return;
    if ((T.next -= dt) > 0) return;
    T.next = (L.GAP[0] + Math.random() * (L.GAP[1] - L.GAP[0])) * 60;
    T.last = L.pick({ name: CW.config.name, female: CW.config.gender === 'female', h: env.now.getHours(), rain: env.rain || 0, month: env.now.getMonth(), wear: Object.values(CW.guy.wear || {}), halloween: env.season.halloween, easter: env.season.easter, last: T.last });
    CW.fx.say(T.last, 2.6);
  };

  // ---- big waves ----
  const WV = { list: [], next: 4 };
  CW.waves = WV;
  WV.update = function (dt, env) {
    const strong = Math.max(env.storm || 0, ((env.wind || 0) - 0.85) * 4);
    if (strong > 0.45 && (WV.next -= dt * strong) <= 0) {
      WV.next = 5 + Math.random() * 9;
      WV.list.push({ t: 0, h: 3 + Math.random() * 3 * Math.min(1, strong), approach: 1.6 + Math.random() * 0.6, ph: Math.random() * 6 });
    }
    const w = CW.world, wl = Math.round(w.wl);
    for (const v of WV.list) {
      v.t += dt;
      if (!v.hit && v.t >= v.approach) {
        v.hit = true;
        CW.fx.splash(w.shoreL, wl, 14); CW.fx.splash(w.shoreR, wl, 14);
        for (let i = 0; i < 10; i++) CW.fx.splash(w.shoreL + Math.random() * (w.shoreR - w.shoreL), wl, 3);
      }
    }
    if (WV.list.length) WV.list = WV.list.filter((v) => v.t < v.approach + 2.6);
  };
  // After the island: the crest coming in over the water in front, then the foam up the beach.
  WV.draw = function () {
    if (!WV.list.length) return;
    const w = CW.world, wl = Math.round(w.wl), white = [232, 238, 246];
    for (const v of WV.list) {
      if (v.t < v.approach) {
        const u = v.t / v.approach, y = Math.round(wl + 26 - u * 24);
        for (let x = 0; x < g.W; x++) {
          const a = 0.55 * u * (0.6 + 0.4 * Math.sin(x * 0.4 + v.ph + v.t * 3));
          g.blend(x, y, white, a);
          if (Math.sin(x * 0.7 + v.ph + v.t * 5) > 0.3) g.blend(x, y - 1, white, a * 0.6);
        }
      } else {
        const u = (v.t - v.approach) / 2.6, up = u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75;
        const hgt = Math.round(v.h * up);
        for (let x = Math.round(w.shoreL) - 6; x <= Math.round(w.shoreR) + 6; x++) {
          const top = wl - hgt - (Math.sin(x * 0.5 + v.ph + v.t * 4) > 0.5 ? 1 : 0);
          for (let y = top; y <= wl + 1; y++) g.blend(x, y, white, 0.85 * up * (y === top ? 1 : 0.65));
        }
      }
    }
  };
})();
