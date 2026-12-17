// His logbook: what he caught, what washed up, who came by, what woke him at night, and a thought each evening.
// Logic (Node-tested) in CW.journalLogic; CW.journal writes to the save. The logbook window (logbook.html)
// reads the same save.
window.CW = window.CW || {};
CW.journalLogic = (function () {
  const MAX = 700; // entries kept (the oldest go first); per-species fish totals live in fishLog

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  // o: the saved journal (or nothing). today: Date. marks: days on his tally board, so day numbers agree with it.
  function normalize(o, today, marks) {
    const j = o && typeof o === 'object' ? o : {};
    const entries = Array.isArray(j.entries)
      ? j.entries.filter((e) => e && Number.isFinite(e.t) && typeof e.k === 'string' && typeof e.x === 'string').slice(-MAX)
      : [];
    let since = typeof j.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(j.since) ? j.since : null;
    if (!since) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - Math.max(0, (marks | 0) - 1));
      since = dayKey(d);
    }
    return { v: 1, since, entries, wrote: typeof j.wrote === 'string' ? j.wrote : null };
  }

  function add(j, e) {
    const entry = { t: e.t, k: e.k, x: e.x };
    if (e.d) entry.d = e.d;
    j.entries.push(entry);
    if (j.entries.length > MAX) j.entries.splice(0, j.entries.length - MAX);
    return entry;
  }

  // Day 1 is the day he started counting.
  function dayNo(j, date) {
    const a = fromKey(j.since), b = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  }

  const ofDay = (j, date) => { const k = dayKey(date); return j.entries.filter((e) => dayKey(new Date(e.t)) === k); };

  // Entries grouped per calendar day, newest day first.
  function byDay(j) {
    const days = new Map();
    for (const e of j.entries) {
      const k = dayKey(new Date(e.t));
      if (!days.has(k)) days.set(k, []);
      days.get(k).push(e);
    }
    return [...days.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([k, list]) => ({ key: k, no: dayNo(j, fromKey(k)), entries: list }));
  }

  const kg = (v) => (v < 1 ? Math.round(v * 1000) + ' g' : (v >= 10 ? Math.round(v) : v.toFixed(1)) + ' kg');
  const lower = (s) => String(s).toLowerCase();
  const an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

  // One line about a catch. c: {id, name, kg}; how: 'kept' | 'small' | 'full' | 'free' | 'trophy'; rec: {first, best}.
  function fishLine(c, how, rec) {
    rec = rec || {};
    if (c.id === 'boot') return 'Caught an old boot. Again.';
    if (c.id === 'serpent') return 'Something enormous took the bait, the line and my rod. A sea serpent?! Nobody will believe me.';
    if (c.id === 'golden') return 'A golden fish! I let it go and made a wish. Not telling what.';
    if (c.id === 'puffer') return 'A pufferfish blew itself up at me. Threw it back.';
    if (c.id === 'can') return 'Caught a tin can. Put it on the beach with the rest of the rubbish.';
    if (c.id === 'lionfish') return 'A lionfish. Got a spine in my thumb. Let it go, very carefully.';
    if (c.id === 'clown') return 'A tiny clownfish. Far too cute to keep, so back it went.';
    if (c.id === 'reefshark') return `A reef shark took the bait! About ${kg(c.kg)}. I let it go, quickly.`;
    let s = `Caught ${an(lower(c.name))}, ${kg(c.kg)}.`;
    if (c.fought) s += ` Took ${c.fought === 1 ? 'a minute' : c.fought + ' minutes'} of fighting to get it ashore.`;
    if (rec.first) s += ' My first one!';
    else if (rec.best) s += ' Biggest one yet!';
    if (how === 'trophy') s += ' Hung it on the palm.';
    else if (how === 'small') s += ' Too small, let it go.';
    else if (how === 'free' || how === 'full') s += ' Let it go.';
    return s;
  }

  // Everyday catches share one line per day: d = {n: {id: count}, kg, kept}.
  const ONE = { sardine: 'a sardine', mackerel: 'a mackerel', bream: 'a sea bream', snapper: 'a snapper', tuna: 'a tuna', squid: 'a squid', boot: 'an old boot', puffer: 'a pufferfish', moonfish: 'a moonfish', swordfish: 'a swordfish',
    mullet: 'a mullet', garfish: 'a garfish', parrot: 'a parrotfish', grouper: 'a grouper', barracuda: 'a barracuda', mahi: 'a mahi-mahi', lionfish: 'a lionfish', eel: 'an eel', can: 'a tin can', clown: 'a clownfish', reefshark: 'a reef shark' };
  const MANY = { sardine: 'sardines', mackerel: 'mackerel', bream: 'sea bream', snapper: 'snappers', tuna: 'tuna', squid: 'squid', boot: 'old boots', puffer: 'pufferfish', moonfish: 'moonfish', swordfish: 'swordfish',
    mullet: 'mullet', garfish: 'garfish', parrot: 'parrotfish', grouper: 'groupers', barracuda: 'barracudas', mahi: 'mahi-mahi', lionfish: 'lionfish', eel: 'eels', can: 'tin cans', clown: 'clownfish', reefshark: 'reef sharks' };
  // Any other species: its name from the fish list ("blue tang" -> "a blue tang", "blue tangs").
  const spName = (id) => { const s = CW.fishLogic && CW.fishLogic.byId[id]; return s ? lower(s.name) : id; };
  const oneOf = (id) => ONE[id] || an(spName(id));
  const manyOf = (id) => MANY[id] || (id === 'trevally' ? 'giant trevallies' : /(fish|tuna|trout|mullet|bream)$/.test(spName(id)) ? spName(id) : spName(id) + 's');
  function dayCatchLine(d) {
    const parts = Object.entries(d.n || {}).sort((a, b) => b[1] - a[1]).map(([id, n]) => (n === 1 ? oneOf(id) : n + ' ' + manyOf(id)));
    const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] || 'nothing';
    const total = Object.values(d.n || {}).reduce((a, b) => a + b, 0);
    let s = `Fishing today: ${list}.`;
    if (total > 1) s += ` About ${kg(d.kg || 0)} in all.`;
    if (total > 1) s += d.kept ? ` Kept ${d.kept === 1 ? 'one' : d.kept}, the rest went back.` : ' All of them went back.';
    return s;
  }
  // Worth a line of its own: a first, a record, a trophy, a tuna or anything rarer, the golden fish and the serpent.
  const notableCatch = (c, how, rec) => !!(rec && (rec.first || (rec.best && c.kg >= 2))) || how === 'trophy' || !!c.fought || ['rare', 'veryrare', 'legendary'].includes(c.tier);

  // ---- lines for the things that happen ----------------------------------------------------
  const FIND = {
    seaglass: 'Found a piece of sea glass on the beach. Smooth as a pebble.', starfish: 'A starfish washed up.',
    conch: 'Found a big conch shell. It goes TOOOOT.', float: 'A glass fishing float washed up. Not even cracked.',
    brick: 'Stepped on a little plastic toy brick in the sand. Barefoot. It hurt more than the shark.',
    flipflop: 'One flip-flop washed up. Just the left one. Typical.',
    teddy: 'A soggy teddy bear washed ashore. I named him Mr Wet. He listens better than the crab.',
    dino: 'A plastic dinosaur washed up. Now there are two of us who do not belong here.',
    cassette: 'Found a cassette tape. No player, so I hum what I think is on it.',
    snowglobe: 'A snow globe washed up! The first snow I have seen in years.',
    cube: 'A puzzle cube washed up. Spent the whole afternoon on it. One side done.',
    mug: 'A coffee mug washed up: WORLDS BEST DAD. No coffee though.',
    radio: 'A transistor radio washed up. Still works. Mostly static out here but who knows.',
    tshirt: 'A white T-shirt washed up. Nearly my size. First clean shirt in ages.',
    hawaii: 'A Hawaiian shirt washed ashore. Now I finally look like I am on holiday.',
    stripes: 'A striped shirt washed up. Very French. I said bonjour to the crab.',
    cap: 'Found a baseball cap on the beach. I wear it backwards when nobody is looking. Nobody is ever looking.',
    strawhat: 'A straw hat drifted in. Proper island style at last.',
    beanie: 'A woolly hat washed up. It is 32 degrees. I am wearing it anyway.',
    heartshades: 'Heart-shaped sunglasses! The crab is jealous. I can tell.',
    tie: 'A necktie washed ashore. Nothing to wear it with but it feels important.',
    coin: 'A gold coin in the sand!', duck: 'A rubber duck washed up. So I am not alone after all.',
    compass: 'Found a compass. The needle points away from here.', watch: 'A pocket watch washed up. It stopped at 3:15.',
    shipbottle: 'A ship in a bottle! For once a ship came to me.', bell: "A ship's bell washed up! I will hang it under the roof.",
    map: 'A TREASURE MAP washed up!! There is an X on it.', pearl: 'Found a pearl. A real pearl!',
    hat: "A captain's hat washed up. Captain of my own island now.", crown: 'A golden crown washed up. I am the king of this island.',
  };
  const findLine = (id) => FIND[id] || 'Something washed up.';
  const SALVAGE = {
    wood: (n) => (n > 1 ? `Pulled driftwood out of the surf (${n} pieces today).` : 'Pulled a piece of driftwood out of the surf.'),
    plank: (n) => (n > 1 ? `More planks washed up (${n} today).` : 'A good plank washed up.'),
    rope: (n) => (n > 1 ? `Found more rope (${n} today).` : 'Found a tangle of rope on the beach.'),
    cloth: () => 'A piece of sailcloth washed up. From a ship?', crate: () => 'An old crate washed ashore. Empty, sadly.',
    barrel: () => 'Rolled a barrel up the beach. It makes a fine drum.', tire: () => 'An old tire washed up. Who loses a tire at sea?',
    net: () => 'Found a fishing net. Now I can fish the lazy way.',
    ball: () => 'A FOOTBALL washed up! Still pumped up and everything. Game on.',
  };
  const salvageLine = (id, n) => (SALVAGE[id] ? SALVAGE[id](n || 1) : 'Dragged something out of the water.');
  const BUILD = {
    hut: ['Gathered wood for a hut.', 'Laid the floor of my hut.', 'The hut has a frame now.', 'Thatched a roof on the hut.', 'Put up the walls.', 'Made a door. It even closes.', 'The hut is finished. Home sweet home.'],
    garden: ['Dug a little garden.', 'Planted the seeds.', 'First sprouts in the garden!', 'The garden is growing well.', 'The vegetables are ripe!'],
    raft: ['Lashed the first logs together for a raft.', 'The raft has a deck.', 'Put a mast on the raft.', 'Sewed a sail for the raft.', 'The raft is ready. Tomorrow I sail.'],
    lookout: ['Built a ladder for a lookout.', 'The lookout has a deck.', 'Added a railing to the lookout.', 'Raised my flag on the lookout!'],
  };
  const buildLine = (proj, stage) => (BUILD[proj] && BUILD[proj][stage - 1]) || `Worked on the ${proj}.`;
  const RAFT = {
    sink: 'Took the raft out. It sank. Swam back.', shark: 'Took the raft out. A shark chased me back to the island.',
    home: 'Took the raft out, paddled for ages... and the current brought me right back.', wave: 'Took the raft out. A big wave flipped it over.',
  };
  const raftLine = (o) => RAFT[o] || RAFT.sink;
  // Pets. ev: 'flee' | 'fed' | 'touch' | 'friend' | 'home' | 'missed'.
  function petLine(kind, ev, name, pet, asleep) {
    const it = 'the ' + lower(name);
    pet = String(pet || '').charAt(0) + String(pet || '').slice(1).toLowerCase();
    switch (ev) {
      case 'flee': return `${an(lower(name)).replace(/^./, (c) => c.toUpperCase())} came by. It ${kind === 'bird' ? 'flew' : kind === 'turtle' ? 'crawled' : 'swam'} off when I got close.`;
      case 'fed': return `${it.replace(/^./, (c) => c.toUpperCase())} came back. It ate what I brought.`;
      case 'touch': return `${it.replace(/^./, (c) => c.toUpperCase())} let me touch it today!`;
      case 'friend': return `${it.replace(/^./, (c) => c.toUpperCase())} trusts me now. I named it ${pet}.`;
      case 'home': return kind === 'bird' ? `Built ${pet} a birdhouse in the palm tree.` : kind === 'turtle' ? `Built ${pet} a little raft with some shade.` : `Made ${pet} a rock pool.`;
      case 'missed': return asleep ? `Slept right through ${it}'s visit.` : `Missed ${it} today. I was busy.`;
      default: return `Saw ${it}.`;
    }
  }

  // ---- the evening thought ----------------------------------------------------------------
  // ctx: {entries (today's), beard 0..5, smallIsland, junk, homes [names], friendsOnly [names], moon 0..1, dayNo, rainy}
  function thought(ctx, rnd) {
    rnd = rnd || Math.random;
    const pick = (a) => a[Math.floor(rnd() * a.length) % a.length];
    const E = ctx.entries || [];
    const of = (k) => E.filter((e) => e.k === k);
    const out = [];
    const fish = of('fish').filter((e) => e.d && e.d.id && !['boot', 'serpent', 'golden', 'puffer'].includes(e.d.id));
    const big = fish.slice().sort((a, b) => b.d.kg - a.d.kg)[0];
    const finds = of('find'), salv = of('salvage'), pets = of('pet');
    const nights = of('night').filter((e) => !(e.d && e.d.ev === 'dream'));
    const weather = of('weather'), storm = weather.some((e) => !(e.d && e.d.rain)), rain = weather.find((e) => e.d && e.d.rain);

    // The day, in one line: the most remarkable thing first.
    const sky = of('sky').map((e) => e.d && e.d.id);
    if (of('fish').some((e) => e.d && e.d.id === 'serpent')) out.push('I still cannot stop shaking. That thing was as long as the island.');
    else if (sky.includes('ufo')) out.push(pick(['I keep looking up. It could come back.', 'I know what I saw today. I am writing it down so I remember it right.']));
    else if (finds.some((e) => e.d && (e.d.tier === 'rare' || e.d.tier === 'legendary'))) out.push(pick(['What a find today. The sea keeps its best things for patient people.', 'Today the sea gave me a real treasure. I keep looking at it.']));
    else if (pets.some((e) => e.d && e.d.ev === 'friend')) out.push(pick(['I made a friend today. A real one.', 'Someone trusts me on this island now. Good feeling.']));
    else if (pets.some((e) => e.d && e.d.ev === 'home')) out.push(pick(['Built a little home today. Not for me, but it felt like it.', 'The new house looks good. I think it likes it.']));
    else if (storm) out.push(pick(['The sky was angry today. Something out there must be working very hard.', 'What a storm. The palm bent all the way over and held on. Me too.']));
    else if (rain && rain.d.bow) out.push(pick(['Saw a rainbow today. Made me smile all afternoon.', 'A rainbow, right over the sea. Nobody to show it to.']));
    else if (rain) out.push(pick(['It rained today. The island smells fresh.', 'Rain today. The palms loved it.']));
    else if (sky.some((id) => id === 'heli' || id === 'balloon' || id === 'banner')) out.push(pick(['Something flew over today. For a moment the world felt close.', 'People flew right over me today. Someone up there is having a normal day.']));
    else if (big && big.d.kg >= 8) out.push(`The ${lower(big.d.name)} fought like mad. My arms still hurt.`);
    else if (fish.length >= 3) out.push(pick(['Good day for fishing.', 'The fish were hungry today. So was I.', `${fish.length} fish today. Not bad at all.`]));
    else if (fish.length === 0 && of('fish').length === 0) out.push(pick(['Not one bite today.', 'No fish today. Coconuts again.', 'Quiet day.']));
    else if (salv.length >= 2) out.push(pick(['The sea brought me lots of wood today. I will build something with it.', 'Busy day on the beach, dragging things out of the water.']));
    else if (nights.length) out.push(pick(['Slept badly last night.', 'Tired today. Too many noises last night.']));
    else out.push(pick(['A good, quiet day.', 'Nothing special happened. That is fine too.', 'Another day on the island.']));

    // A second line: what's on his mind.
    const mind = [];
    if (ctx.beard >= 4) mind.push(ctx.female ? 'My hair is getting very long. Maybe it is time for a trim.' : 'My beard is getting very long. Maybe it is time for a fresh start.',
      ctx.female ? 'Found a crumb of breakfast in my hair. From last week.' : 'Found a crumb of breakfast in my beard. From last week.');
    if (ctx.smallIsland) mind.push('The island feels smaller than it used to. Less room for my stuff.');
    if (ctx.junk >= 5) mind.push('So much junk on the beach. Someone should burn it.');
    if (ctx.homes && ctx.homes.length) mind.push(`Said good night to ${ctx.homes.join(' and ')}.`, `${ctx.homes[0]} is good company.`);
    if (ctx.friendsOnly && ctx.friendsOnly.length) mind.push(`${ctx.friendsOnly[0]} needs a home. I should build one.`);
    if (Number.isFinite(ctx.moon) && Math.abs(ctx.moon - 0.5) < 0.04) mind.push('Full moon tonight. You can see the whole island.');
    if (ctx.rainy) mind.push('Rain on the roof. I like that sound.');
    mind.push(
      'I wonder what they are eating back home.', 'Counted the stars again. Lost count at three hundred.', 'Talked to the gull for a while. It did not answer.',
      'Sometimes I think the palm tree is listening.', 'If a ship comes tomorrow, I will wave with both arms.', 'Bread. I keep dreaming about bread.',
      'The waves never stop. I find that comforting.', 'Tomorrow I will fish at the other end of the island. Maybe.',
      'I should keep this book dry. It is the only one I have.', 'Learned a new tune on the ukulele. The crabs did not clap.',
    );
    out.push(pick(mind));
    return out.join(' ');
  }

  // A minute or two of radio: one line per programme (radio.js).
  const RADIO = {
    pop: 'Caught a pop song on the radio. Danced. Nobody saw. Then it was gone.',
    football: 'Two minutes of football on the radio. Somebody scored. I cheered for a team I do not know.',
    shipping: 'The shipping forecast came through. Gales up north. Lovely and calm here.',
    news: 'A bit of news on the radio. Prices are up. Traffic is bad. I am fine where I am.',
    foreign: 'The radio picked up a language I do not speak. Sounded friendly.',
    quiz: 'A quiz on the radio. I shouted the answer. I was right. Nobody heard.',
    numbers: 'Just numbers on the radio. 7 3 9. A voice reading numbers. Creepy.',
    ads: 'Caught an advert on the radio. Free delivery. Not to here.',
    weather: 'Weather on the radio: rain and snow up north all week. Ha.',
    opera: 'Opera on the radio! I sang along. The gulls left.',
    horoscope: 'My horoscope on the radio: a long trip by sea. Bit late for that.',
    pips: 'The radio gave me the time signal. Beep beep beep. So that is what time it is.',
    phonein: 'A phone-in show on the radio. I shouted that I am on an island. They did not hear.',
    drama: 'A radio drama came through and cut out right at the best bit. I will never know.',
    jazz: 'Jazz on the radio for a minute. Very smooth.',
    kids: 'A kids song on the radio. Head shoulders knees and toes. I did all the moves.',
    message: 'The radio said: this is a message for the man on the... and then static. ME?',
    cooking: 'A cooking show on the radio. Butter. I miss butter.',
  };
  const radioLine = (id, female) => { const s = RADIO[id] || 'The radio caught a signal for a minute or two.'; return female ? s.replace('the man on the', 'the woman on the') : s; };
  return { MAX, normalize, add, dayNo, ofDay, byDay, dayKey, fromKey, hhmm, kg, fishLine, dayCatchLine, notableCatch, findLine, radioLine, salvageLine, buildLine, raftLine, petLine, thought };
})();

// Writing in the book (scene side): entries go into the island's save.
CW.journal = (function () {
  const L = CW.journalLogic;
  const S = () => CW.structures;
  const J = {};
  J.add = function (k, x, d) {
    const st = S();
    if (!st || !st.journal) return null;
    const now = (CW.env && CW.env.now) || new Date();
    const e = L.add(st.journal, { t: now.getTime(), k, x, d });
    st.save();
    return e;
  };
  // Same kind of thing again today (driftwood...): count it on the existing line.
  J.bump = function (k, id, textFor) {
    const st = S();
    if (!st || !st.journal) return null;
    const e = J.today().filter((x) => x.k === k && x.d && x.d.id === id).pop();
    if (!e) return J.add(k, textFor(1), { id, n: 1 });
    e.d.n = (e.d.n || 1) + 1;
    e.x = textFor(e.d.n);
    st.save();
    return e;
  };
  // A catch: its own line when it is notable, otherwise counted on today's fishing line.
  J.fish = function (c, how, rec) {
    const st = S();
    if (!st || !st.journal) return null;
    const d = { id: c.id, name: c.name, kg: c.kg, len: c.len, tier: c.tier, how };
    if (rec && rec.first) d.first = true;
    if (rec && rec.best) d.best = true;
    if (L.notableCatch(c, how, rec)) return J.add('fish', L.fishLine(c, how, rec), d);
    let e = J.today().find((x) => x.k === 'fish' && x.d && x.d.id === 'day');
    if (!e) e = J.add('fish', '', { id: 'day', n: {}, kg: 0, kept: 0 });
    e.d.n[c.id] = (e.d.n[c.id] || 0) + 1;
    e.d.kg = Math.round((e.d.kg + (c.id === 'boot' ? 0 : c.kg)) * 100) / 100;
    if (how === 'kept') e.d.kept++;
    e.x = L.dayCatchLine(e.d);
    e.t = ((CW.env && CW.env.now) || new Date()).getTime(); // it sits after the day's last catch
    st.save();
    return e;
  };
  J.today = () => (S() && S().journal ? L.ofDay(S().journal, (CW.env && CW.env.now) || new Date()) : []);
  J.has = (k, pred) => J.today().some((e) => e.k === k && (!pred || pred(e)));
  return J;
})();
