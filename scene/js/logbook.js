// The logbook window: his diary, the fish he caught, what washed up and his animal friends, read from the
// island's save (localStorage 'castaway', shared with the wallpaper). ?demo shows made-up pages; ?tab=catches
// opens a tab. Re-reads the save when it changes.
(function () {
  const JL = CW.journalLogic, FL = CW.fishLogic, TL = CW.findLogic, SL = CW.salvageLogic, PL = CW.petLogic, g = CW.gfx;
  const q = new URLSearchParams(location.search);
  const DEMO = q.has('demo');
  const TABS = ['diary', 'catches', 'ashore', 'friends'];
  let tab = TABS.includes(q.get('tab')) ? q.get('tab') : (safeGet('castaway.logbook.tab') || 'diary');
  if (!TABS.includes(tab)) tab = 'diary';

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* file:// */ } }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const FIX = { 'SHIPS BELL': "Ship's bell", 'CAPTAINS HAT': "Captain's hat" };
  const nice = (s) => FIX[s] || (String(s).charAt(0) + String(s).slice(1).toLowerCase());

  // ---- pixel sketches: the scene's own sprites, drawn into a small canvas -------------------------
  const cache = new Map();
  function sketch(key, w, h, scale, draw, ghost) {
    const id = key + '|' + w + 'x' + h + '|' + scale + (ghost ? '|g' : '');
    if (cache.has(id)) return cache.get(id);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
    const keep = { W: g.W, H: g.H, buf: g.buf, ambient: g.ambient };
    g.W = w; g.H = h; g.buf = new Uint32Array(img.data.buffer); g.ambient = [1, 1, 1];
    try { draw(w, h); } catch (e) { /* a sketch is never worth breaking the page */ }
    if (ghost) for (let i = 0; i < g.buf.length; i++) if (g.buf[i]) g.buf[i] = ((64 << 24) | (30 << 16) | (42 << 8) | 59) >>> 0;
    Object.assign(g, keep);
    ctx.putImageData(img, 0, 0);
    const html = `<img class="px" src="${cv.toDataURL()}" width="${w * scale}" height="${h * scale}" alt="">`;
    cache.set(id, html);
    return html;
  }
  const pal = (p) => { const o = {}; for (const k in p) o[k] = g.pack(p[k]); return o; };
  const centred = (rows, p) => (w, h) => g.sprite(rows, Math.floor((w - rows[0].length) / 2), Math.floor((h - rows.length) / 2), pal(p));

  // Little drawings of things that have no sprite of their own in the scene.
  const ICON = {
    boot: [['.bb..', '.bb..', '.bbbb', 'sssss'], { b: [118, 84, 52], s: [60, 44, 30] }],
    serpent: [['..gg.......', '.gkgg...gg.', '....gg.gg.g', '.....ggg...'], { g: [60, 150, 90], k: [20, 20, 20] }],
    moon: [['.yyy', 'yy..', 'yy..', 'yy..', '.yyy'], { y: [236, 222, 150] }],
    crab: [['r.....r', '.r.r.r.', '.rrrrr.', 'r.r.r.r'], { r: [210, 80, 50] }],
    coconut: [['.bb.', 'bbbb', 'bbbb', '.bb.'], { b: [120, 80, 44] }],
    splash: [['.w.w.', 'w.w.w', 'bbbbb'], { w: [150, 200, 240], b: [50, 110, 180] }],
    ship: [['..w...', '..ww..', '..www.', 'bbbbbb', '.bbbb.'], { w: [240, 236, 220], b: [110, 70, 40] }],
    thunder: [['.ggg.', 'ggggg', '..y..', '.y...', 'y....'], { g: [120, 120, 136], y: [250, 220, 80] }],
    fin: [['...k', '..kk', '.kkk', 'wwww'], { k: [110, 120, 136], w: [80, 140, 200] }],
    star: [['..y..', 'yyyyy', '.yyy.', 'y...y'], { y: [250, 214, 90] }],
    dream: [['.ww..', 'wwwww', '.www.', '...w.', '....w'], { w: [200, 200, 230] }],
    snack: [['.bb.', 'byyb', 'byyb', '.bb.'], { b: [190, 140, 70], y: [240, 210, 140] }],
    fire: [['..o..', '.oyo.', '.oyo.', 'bbbbb'], { o: [236, 110, 40], y: [252, 220, 90], b: [110, 74, 44] }],
    bottle: [['.c.', '.g.', 'ggg', 'gpg', 'ggg'], { c: [150, 110, 64], g: [110, 190, 160], p: [240, 230, 200] }],
    cloud: [['.ggg.', 'ggggg', '..y..', '.y...'], { g: [120, 120, 136], y: [250, 220, 80] }],
    rain: [['.ggg.', 'ggggg', '.b.b.', 'b.b..'], { g: [150, 156, 170], b: [80, 140, 200] }],
    hammer: [['ggg', 'ggg', '.b.', '.b.', '.b.'], { g: [120, 124, 130], b: [140, 96, 56] }],
    raft: [['..w..', '..ww.', '..b..', 'bbbbb'], { w: [240, 236, 220], b: [140, 96, 56] }],
    heart: [['r.r', 'rrr', '.r.'], { r: [200, 60, 60] }],
    plane: [['w.....', 'ww..w.', 'wwwwww', '...ww.'], { w: [150, 170, 196] }],
    balloon: [['.ryr.', 'ryryr', 'ryryr', '.ryr.', '..b..'], { r: [214, 64, 56], y: [246, 206, 72], b: [140, 96, 56] }],
    geese: [['k...k...', '.k.k.k.k', '..k...k.'], { k: [70, 70, 80] }],
    whale: [['d.....d', 'dd...dd', '.ddddd.', '...d...'], { d: [70, 84, 104] }],
    manta: [['...d...', 'ddddddd', 'd.....d'], { d: [60, 70, 90] }],
    dolphin: [['....d..', 'dddddd.', '.bbbbdd'], { d: [92, 112, 136], b: [196, 204, 214] }],
    ufo: [['..ccc..', '.mmmmm.', 'mymymym'], { c: [150, 210, 225], m: [140, 146, 158], y: [250, 220, 90] }],
  };
  const PETPIC = {
    bird: [['.rr.', 'rkry', '.gg.', '.ggb', '..g.'], { r: [214, 48, 40], g: [52, 170, 72], b: [40, 110, 210], y: [246, 206, 60], k: [24, 24, 24] }],
    turtle: [['..kkkk...', '.kSsSsk..', 'kSsSsSshh', 'h.....he.'], { s: [96, 120, 60], S: [136, 156, 78], k: [62, 80, 40], h: [150, 170, 110], e: [24, 24, 24] }],
    fish: [['y.byk', 'yybyy', 'y.by.'], { y: [252, 210, 50], b: [50, 110, 220], k: [20, 20, 30] }],
  };
  const icon = (name, w, h, s, ghost) => (ICON[name] ? sketch('i:' + name, w || 12, h || 8, s || 3, centred(...ICON[name]), ghost) : '');
  function fishPic(id, w, h, s, ghost) {
    if (id === 'boot' || id === 'serpent') return icon(id, w, h, s, ghost);
    const sp = FL.byId[id];
    if (!sp) return icon('fin', w, h, s, ghost);
    return sketch('f:' + id, w, h, s, (W, H) => CW.fish.draw({ id, len: sp.len[1] }, Math.floor(W / 2) - (sp.bill ? 2 : 0), Math.floor(H / 2), false), ghost);
  }
  const findPic = (id, s, ghost) => sketch('t:' + id, 10, 8, s || 3, (W, H) => CW.finds.drawItem(id, W / 2, H - 2), ghost);
  const salvPic = (id, s, ghost) => { const [w, h] = CW.salvage.size(id); return sketch('s:' + id, Math.max(10, w + 2), Math.max(8, h + 2), s || 3, (W, H) => CW.salvage.drawItem(id, W / 2, H - 2), ghost); };
  const petPic = (kind, s, ghost) => sketch('p:' + kind, 12, 8, s || 3, centred(...PETPIC[kind]), ghost);

  // The picture beside a diary line.
  function entryPic(e) {
    const d = e.d || {};
    const S = 3, W = 16, H = 8;
    const fp = (id) => { const sp = FL.byId[id]; return sp && sp.len[1] > 8 ? fishPic(id, 24, 12, 2) : fishPic(id, W, H, S); };
    switch (e.k) {
      case 'fish': {
        if (d.id === 'day') { const top = Object.entries(d.n || {}).sort((a, b) => b[1] - a[1])[0]; return fp(top ? top[0] : 'sardine'); }
        return fp(d.id);
      }
      case 'find': return TL.byId[d.id] ? findPic(d.id, S) : icon('star', W, H, S);
      case 'salvage': return SL.byId[d.id] ? salvPic(d.id, S) : icon('raft', W, H, S);
      case 'pet': return PETPIC[d.kind] ? petPic(d.kind, S) : icon('heart', W, H, S);
      case 'night': {
        const m = { crab: 'crab', coconut: 'coconut', splash: 'splash', ship: 'ship', thunder: 'thunder', cantsleep: 'fire', nightmare: 'fin', stars: 'star', snack: 'snack', dream: 'dream' };
        if (d.ev === 'pet') return icon('moon', W, H, S);
        return icon(m[d.ev] || 'moon', W, H, S);
      }
      case 'fire': return icon('fire', W, H, S);
      case 'dream': return icon('dream', W, H, S);
      case 'bottle': return icon('bottle', W, H, S);
      case 'ship': return icon('ship', W, H, S);
      case 'weather': return icon(d.rain ? 'rain' : 'cloud', W, H, S);
      case 'build': return icon('hammer', W, H, S);
      case 'shark': return icon('fin', W, H, S);
      case 'sky': return icon(d.id === 'balloon' ? 'balloon' : d.id === 'geese' ? 'geese' : d.id === 'ufo' ? 'ufo' : 'plane', W, H, S);
      case 'raft': return icon('raft', W, H, S);
      case 'dolphins': return icon('dolphin', W, H, S);
      case 'wild': return icon(d.id === 'manta' ? 'manta' : 'whale', W, H, S);
      default: return '';
    }
  }

  // ---- the save -----------------------------------------------------------------------------------
  function read() {
    if (DEMO) return demo();
    try { const o = JSON.parse(safeGet('castaway') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
  }
  // He or she, and the name (written into the save by the scene from the tray menu's "Castaway").
  const pron = (m) => (m.sv.who && m.sv.who.gender === 'female' ? { He: 'She', he: 'she', his: 'her', hers: 'hers' } : { He: 'He', he: 'he', his: 'his', hers: 'his' });
  const nameOf = (m) => String((m.sv.who && m.sv.who.name) || '').toLowerCase().replace(/(^|[ -])([a-z])/g, (x, a, b) => a + b.toUpperCase());
  function model(sv) {
    const now = new Date();
    const marks = sv.proj && sv.proj.marks;
    return {
      sv, now,
      j: JL.normalize(sv.journal, now, marks),
      fishLog: sv.fishLog && typeof sv.fishLog === 'object' ? sv.fishLog : {},
      finds: TL.normalize(sv.finds),
      salvage: SL.normalize(sv.salvage),
      pets: PL.normalize(sv.pets),
    };
  }

  // ---- pages --------------------------------------------------------------------------------------
  const DAYNAME = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  function dayLabel(key, now) {
    const d = JL.fromKey(key);
    const t = JL.dayKey(now), y = JL.dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    return key === t ? 'today' : key === y ? 'yesterday' : DAYNAME.format(d);
  }

  function header(m) {
    const caught = Object.values(m.fishLog).reduce((a, e) => a + ((e && e.n) | 0), 0);
    const kinds = FL.SPECIES.filter((s) => s.id !== 'serpent' && s.tier !== 'junk');
    const known = kinds.filter((s) => m.fishLog[s.id] && m.fishLog[s.id].n > 0).length;
    const treasures = TL.ITEMS.filter((it) => m.finds.have[it.id]).length;
    const friends = Object.keys(PL.KINDS).filter((k) => m.pets[k].trust >= PL.KINDS[k].need).length;
    const day = JL.dayNo(m.j, m.now);
    const nm = nameOf(m);
    document.title = nm ? nm + "'s logbook" : "Castaway's logbook";
    return `<h1>${nm ? esc(nm) + "'s logbook" : 'Logbook'}</h1>
      <div class="sub">Day ${day} on the island${DEMO ? ' (sample pages)' : ''}</div>
      <div class="stats">
        <span>${fishPic('mackerel', 12, 6, 3)} ${caught} fish caught, ${known} of ${kinds.length} kinds</span>
        <span>${findPic('coin', 3)} ${treasures} of ${TL.ITEMS.length} treasures</span>
        <span>${icon('heart', 6, 5, 3)} ${friends} ${friends === 1 ? 'friend' : 'friends'}</span>
      </div>`;
  }

  function diary(m) {
    const days = JL.byDay(m.j);
    if (!days.length) return `<p class="empty">Nothing written yet. ${pron(m).He} writes in it at the end of the day, by the fire.</p>`;
    return days.map((day) => {
      const items = day.entries.slice().sort((a, b) => a.t - b.t).map((e) => {
        const time = `<span class="time">${JL.hhmm(new Date(e.t))}</span>`;
        if (e.k === 'thought') return `<li class="thought">${time}<span class="txt">${esc(e.x)}</span></li>`;
        return `<li class="${e.k === 'night' ? 'night' : ''}">${time}<span class="ico">${entryPic(e)}</span><span class="txt">${esc(e.x)}</span></li>`;
      }).join('');
      return `<section class="day"><h2>Day ${day.no}<small>${esc(dayLabel(day.key, m.now))}</small></h2><ul class="entries">${items}</ul></section>`;
    }).join('');
  }

  const TIER = { common: '', uncommon: 'uncommon', rare: 'rare', veryrare: 'very rare', legendary: 'legendary', junk: 'junk' };
  function catches(m) {
    const notable = m.j.entries.filter((e) => e.k === 'fish' && e.d && e.d.id !== 'day').reverse();
    const rows = FL.SPECIES.filter((s) => s.id !== 'serpent' || m.fishLog.serpent || notable.some((e) => e.d.id === 'serpent')).map((s) => {
      const r = m.fishLog[s.id];
      if (!r || !(r.n > 0)) {
        if (s.id === 'serpent') return `<tr><td class="pic">${fishPic(s.id, 26, 10, 3)}</td><td>Sea serpent</td><td colspan="2">It got away. Of course it did.</td><td class="tier legendary">legendary</td></tr>`;
        return `<tr class="unknown"><td class="pic">${fishPic(s.id, 26, 10, 3, true)}</td><td>???</td><td colspan="2">not caught yet</td><td class="tier">${esc(TIER[s.tier])}</td></tr>`;
      }
      const best = s.tier === 'junk' ? '' : 'biggest ' + JL.kg(r.best);
      return `<tr><td class="pic">${fishPic(s.id, 26, 10, 3)}</td><td>${esc(nice(s.name))}</td><td>${r.n} caught</td><td>${best}</td><td class="tier ${s.tier}">${esc(TIER[s.tier])}</td></tr>`;
    }).join('');
    const list = notable.slice(0, 40).map((e) => `<li><span class="time">${esc(dayShort(m, e.t))}</span><span class="ico">${entryPic(e)}</span><span class="txt">${esc(e.x)}</span></li>`).join('');
    return `<h2 class="first">Every kind ${pron(m).he} has caught</h2>
      <table class="catches">${rows}</table>
      <h2>Catches worth writing down</h2>
      ${list ? `<ul class="entries dated">${list}</ul>` : '<p class="empty">Nothing special yet. Sardines, mostly.</p>'}`;
  }
  const dayShort = (m, t) => 'day ' + JL.dayNo(m.j, new Date(t));

  function ashore(m) {
    const cards = TL.ITEMS.map((it) => {
      const n = m.finds.have[it.id] | 0;
      if (!n) return `<div class="card unknown"><span class="pic">${findPic(it.id, 4, true)}</span><span>???<br><span class="n">${esc(it.cloth ? 'clothes' : it.odd ? 'oddity' : TIER[it.tier] || 'common')}</span></span></div>`;
      const extra = it.cloth && Object.values(m.finds.outfit || {}).includes(it.id) ? 'wearing it' : it.id === 'map' ? (m.finds.map === 'dug' ? 'dug up' : 'not dug yet') : n > 1 ? n + ' of them' : '';
      return `<div class="card"><span class="pic">${findPic(it.id, 4)}</span><span>${esc(nice(it.name))}<br><span class="n">${esc(extra)}</span></span></div>`;
    }).join('');
    const pile = SL.ITEMS.map((it) => {
      const n = m.salvage.have[it.id] | 0;
      const note = it.use === 'toy' ? (n ? pron(m).hers + ' to play with' : 'not found yet') : `${n} of ${it.max}`;
      return `<div class="card${n ? '' : ' unknown'}"><span class="pic">${salvPic(it.id, 4, !n)}</span><span>${esc(nice(it.name))}<br><span class="n">${esc(note)}</span></span></div>`;
    }).join('');
    const bottles = m.j.entries.filter((e) => e.k === 'bottle').reverse().slice(0, 20)
      .map((e) => `<li><span class="time">${esc(dayShort(m, e.t))}</span><span class="ico">${icon('bottle', 16, 8, 3)}</span><span class="txt">${esc(e.x)}</span></li>`).join('');
    const washed = m.j.entries.filter((e) => e.k === 'find' || e.k === 'salvage').length;
    return `<h2 class="first">Treasures<small>in ${pron(m).his} chest</small></h2>
      <div class="cards">${cards}</div>
      <h2>The salvage pile<small>under the hammock, for building</small></h2>
      <div class="cards">${pile}</div>
      <h2>Messages in bottles</h2>
      ${bottles ? `<ul class="entries dated">${bottles}</ul>` : '<p class="empty">No bottles yet, in or out.</p>'}
      ${washed ? '' : '<p class="note">Things wash up now and then, more after a storm.</p>'}`;
  }

  const HOME = { bird: 'Lives in the birdhouse in the palm tree.', turtle: 'Suns itself on its little raft with the shade.', fish: 'Lives in the rock pool.' };
  const STAGE = { wild: 'Has not come by yet.', shy: 'Shy. Keeps its distance.', curious: 'Curious. Comes closer every visit.', friend: 'A friend.' };
  const FOOD = { corn: 'corn', seaweed: 'seaweed', clams: 'clams' };
  function friends(m) {
    return '<div class="friends">' + Object.keys(PL.KINDS).map((k) => {
      const K = PL.KINDS[k], p = m.pets[k], st = PL.stage(k, p.trust);
      const known = p.visits > 0 || p.trust > 0;
      if (!known) return `<div class="friend unknown"><div class="pic">${petPic(k, 6, true)}</div><div><h3>???</h3><p class="note">Nobody yet. Maybe someone will come by one day.</p></div></div>`;
      const name = st === 'friend' ? `${nice(K.pet)} the ${K.name.toLowerCase()}` : 'A ' + K.name.toLowerCase();
      const hearts = '<span class="hearts">' + Array.from({ length: K.need }, (_, i) => (i < p.trust ? '&#9829;' : '<span class="off">&#9829;</span>')).join('') + '</span>';
      let home = '';
      if (p.home) home = HOME[k];
      else if (st === 'friend') {
        const opts = PL.HOUSE[k].map((n) => Object.keys(n).map((x) => `${n[x]} ${nice(SL.byId[x].name)}`.toLowerCase()).join(', ')).filter(Boolean);
        const ready = PL.houseNeeds(k, m.salvage.have);
        home = opts.length ? `Needs a home: ${opts.join(' or ')}.${ready ? ' ' + pron(m).He + ' has what it takes.' : ''}` : 'Needs a home. ' + pron(m).He + ' will build one soon.';
      }
      const lines = m.j.entries.filter((e) => e.k === 'pet' && e.d && e.d.kind === k).slice(-3).reverse()
        .map((e) => `<li><span class="time">${esc(dayShort(m, e.t))}</span><span class="txt">${esc(e.x)}</span></li>`).join('');
      return `<div class="friend"><div class="pic">${petPic(k, 6)}</div><div>
        <h3>${esc(name)}</h3>
        <div>${hearts} <span class="note">${p.visits} ${p.visits === 1 ? 'visit' : 'visits'}, likes ${esc(FOOD[K.food] || K.food)}</span></div>
        <div>${esc(STAGE[st] || '')} ${esc(home)}</div>
        ${lines ? `<ul class="entries dated short">${lines}</ul>` : ''}
      </div></div>`;
    }).join('') + '</div>';
  }

  // ---- render -------------------------------------------------------------------------------------
  let lastAt = null;
  function render(force) {
    const sv = read();
    const at = (sv.savedAt || 0) + ':' + ((sv.journal && sv.journal.entries && sv.journal.entries.length) || 0);
    if (!force && at === lastAt) return;
    lastAt = at;
    const m = model(sv);
    document.getElementById('head').innerHTML = header(m);
    document.getElementById('page').innerHTML = tab === 'diary' ? diary(m) : tab === 'catches' ? catches(m) : tab === 'ashore' ? ashore(m) : friends(m);
    for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
    const last = m.j.entries.length ? m.j.entries.reduce((a, e) => (e.t > a ? e.t : a), 0) : 0;
    document.getElementById('foot').textContent = last ? `Last written on day ${JL.dayNo(m.j, new Date(last))} at ${JL.hhmm(new Date(last))}.` : '';
    document.title = `Castaway's logbook - day ${JL.dayNo(m.j, m.now)}`;
  }
  document.getElementById('tabs').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-tab]');
    if (!b) return;
    tab = b.dataset.tab;
    safeSet('castaway.logbook.tab', tab);
    window.scrollTo(0, 0);
    render(true);
  });
  window.addEventListener('storage', (ev) => { if (ev.key === 'castaway') render(false); });
  setInterval(() => render(false), 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(false); });

  // ---- sample pages (?demo) -----------------------------------------------------------------------
  function demo() {
    const now = new Date();
    const at = (daysAgo, h, mi) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, h, mi).getTime();
    const E = [];
    const add = (t, k, x, d) => E.push(d ? { t, k, x, d } : { t, k, x });
    const fish = (id, kg) => ({ id, name: FL.byId[id].name, kg, tier: FL.byId[id].tier });
    add(at(3, 8, 12), 'build', JL.buildLine('hut', 1), { proj: 'hut', stage: 1 });
    add(at(3, 10, 40), 'salvage', JL.salvageLine('wood', 3), { id: 'wood', n: 3 });
    add(at(3, 11, 5), 'fish', JL.fishLine(fish('snapper', 3.2), 'kept', { first: true }), { ...fish('snapper', 3.2), how: 'kept', first: true });
    add(at(3, 13, 30), 'find', JL.findLine('seaglass'), { id: 'seaglass', tier: 'common', first: true });
    add(at(3, 15, 2), 'pet', JL.petLine('bird', 'flee', 'PARROT', 'PIP'), { kind: 'bird', ev: 'flee' });
    add(at(3, 17, 55), 'fish', JL.dayCatchLine({ n: { sardine: 9, mackerel: 3, bream: 1 }, kg: 4.6, kept: 1 }), { id: 'day', n: { sardine: 9, mackerel: 3, bream: 1 }, kg: 4.6, kept: 1 });
    add(at(3, 18, 40), 'fire', 'Made fire with a stick and my bare hands. I am a genius.');
    add(at(3, 19, 10), 'thought', 'Good day for fishing. Talked to the gull for a while. It did not answer.');
    add(at(2, 2, 14), 'night', 'Woke up at 02:14 to a clicking sound on the beach. Went to look with a torch. Just a crab.', { ev: 'crab' });
    add(at(2, 9, 30), 'weather', 'A storm rolled in. Nowhere to hide. Soaked to the bone.');
    add(at(2, 12, 45), 'find', JL.findLine('bell'), { id: 'bell', tier: 'rare', first: true });
    add(at(2, 13, 10), 'salvage', JL.salvageLine('plank', 2), { id: 'plank', n: 2 });
    add(at(2, 14, 20), 'pet', JL.petLine('bird', 'fed', 'PARROT', 'PIP'), { kind: 'bird', ev: 'fed' });
    add(at(2, 16, 0), 'build', JL.buildLine('hut', 2), { proj: 'hut', stage: 2 });
    add(at(2, 18, 5), 'fish', JL.dayCatchLine({ n: { sardine: 4, squid: 1 }, kg: 1.3, kept: 0 }), { id: 'day', n: { sardine: 4, squid: 1 }, kg: 1.3, kept: 0 });
    add(at(2, 19, 30), 'thought', 'What a find today. The sea keeps its best things for patient people. Bread. I keep dreaming about bread.');
    add(at(1, 6, 50), 'night', 'Dreamt about a ship coming to pick me up.', { ev: 'dream' });
    add(at(1, 9, 15), 'fish', JL.fishLine(fish('tuna', 23), 'trophy', { first: true }), { ...fish('tuna', 23), how: 'trophy', first: true });
    add(at(1, 11, 0), 'pet', JL.petLine('bird', 'friend', 'PARROT', 'PIP'), { kind: 'bird', ev: 'friend' });
    add(at(1, 12, 20), 'pet', JL.petLine('turtle', 'flee', 'TURTLE', 'MOSS'), { kind: 'turtle', ev: 'flee' });
    add(at(1, 14, 0), 'bottle', 'Wrote a letter ("Dear whoever finds this..."), put it in a bottle and threw it into the sea.', { out: true });
    add(at(1, 15, 40), 'ship', 'Saw a ship today. They did not see me.');
    add(at(1, 15, 55), 'sky', 'A little plane flew past towing a banner: "MARRY ME SUE". I shouted "SAY YES SUE!" but it was already gone.', { id: 'banner' });
    add(at(2, 11, 30), 'sky', 'A hot-air balloon drifted over the island. I waved until it was a dot.', { id: 'balloon' });
    add(at(3, 9, 20), 'sky', 'Geese flew over in a V, honking. Even they have somewhere to be.', { id: 'geese' });
    add(at(4, 10, 40), 'dolphins', 'Dolphins came by today! A whole family, jumping and squeaking right off the beach. One stuck its head out of the water and looked straight at me. I am sure it said hello.', {});
    add(at(0, 14, 30), 'sky', 'Something flew over today. No wings, no sound, lights all round. It stopped over the water right by the island and shone a light into the sea. Then it shot straight up and was gone. I know what I saw.', { id: 'ufo' });
    add(at(1, 16, 20), 'weather', 'A rain shower! Stood under the palm with a big leaf on my head. Then a rainbow!', { rain: true, bow: true });
    add(at(1, 17, 30), 'fish', JL.dayCatchLine({ n: { sardine: 12, mackerel: 5, bream: 2, boot: 1 }, kg: 7.9, kept: 2 }), { id: 'day', n: { sardine: 12, mackerel: 5, bream: 2, boot: 1 }, kg: 7.9, kept: 2 });
    add(at(1, 19, 45), 'thought', 'I made a friend today. A real one. Pip needs a home. I should build one.');
    add(at(0, 3, 5), 'night', 'Could not sleep. Got up at 03:05 and sat by the fire for a while. The moon was full; you could see every shell on the beach.', { ev: 'cantsleep' });
    add(at(0, 8, 30), 'pet', JL.petLine('bird', 'home', 'PARROT', 'PIP'), { kind: 'bird', ev: 'home' });
    add(at(0, 9, 40), 'dream', 'Dozed off in the hammock and dreamt about a feast. Cake!', { ev: 'dream', k: 'feast' });
    add(at(0, 10, 10), 'find', JL.findLine('duck'), { id: 'duck', tier: 'uncommon', first: true });
    add(at(0, 10, 55), 'salvage', JL.salvageLine('rope', 1), { id: 'rope', n: 1 });
    add(at(0, 11, 20), 'bottle', 'Found a message in a bottle! It says: "Whoever reads this, I am stuck on an island too." Not very helpful.', { in: true });
    add(at(0, 12, 5), 'fish', JL.fishLine(fish('swordfish', 96), 'kept', { first: true }), { ...fish('swordfish', 96), how: 'kept', first: true });
    add(at(0, 13, 0), 'fish', JL.dayCatchLine({ n: { mackerel: 3, sardine: 2 }, kg: 2.1, kept: 1 }), { id: 'day', n: { mackerel: 3, sardine: 2 }, kg: 2.1, kept: 1 });
    return {
      savedAt: 1,
      proj: { marks: 24 },
      journal: { since: JL.dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 23)), entries: E },
      fishLog: { sardine: { n: 212, best: 0.19 }, mackerel: { n: 64, best: 1.3 }, bream: { n: 21, best: 2.1 }, snapper: { n: 6, best: 3.2 }, squid: { n: 3, best: 1.2 }, tuna: { n: 1, best: 23 }, swordfish: { n: 1, best: 96 }, boot: { n: 4, best: 0.8 } },
      finds: { have: { seaglass: 7, starfish: 2, conch: 1, coin: 5, duck: 1, bell: 1, map: 1 }, map: 'have' },
      salvage: { have: { wood: 5, plank: 2, rope: 1, cloth: 1, barrel: 1 } },
      pets: { bird: { trust: 5, home: true, visits: 9 }, turtle: { trust: 2, visits: 3 }, fish: { trust: 0, visits: 0 } },
    };
  }

  render(true);
})();
