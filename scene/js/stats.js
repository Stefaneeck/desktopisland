// Where the PC readings come from: the desktop host (WebView2 messages), or simulated values
// (browser preview) that URL parameters and the ?debug=1 panel can override.
window.CW = window.CW || {};
CW.stats = (function () {
  const q = new URLSearchParams(location.search);
  const num = (k, d) => (q.has(k) && q.get(k) !== '' && Number.isFinite(+q.get(k)) ? +q.get(k) : d);

  const s = {
    current: {
      cpu: num('cpu', 0.08),
      diskFree: num('disk', 0.6),
      diskFreeGB: 500,
      binCount: num('bin', 3),
      binBytes: num('binmb', 40) * 1048576,
      uptimeDays: num('up', 3),
      idleSec: num('idle', 0),
    },
    host: false,
    received: false,
    speed: Math.max(0.1, num('speed', 1)),
    seed: num('seed', (Date.now() / 1000) | 0),
    act: q.get('act') || null,
    fish: q.get('fish') || null, // preview: force the next catch (?fish=golden)
    q,
    warp: num('warp', 0),
    debug: q.has('debug'),
    paused: false,
    cpuEma: 0,
  };
  s.cpuEma = s.current.cpu;
  // A name as the scene's pixel font can show it: upper case letters, digits, spaces and dashes, at most 12.
  s.cleanName = (n) => String(n || '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
  // Preview: ?daynight=0 keeps it daytime (as the tray menu's "Day and night" switch does).
  if (q.get('daynight') === '0' && CW.config) CW.config.dayNight = false;
  // Preview: ?gender=female&name=robin (as the tray menu's "Castaway" sets them).
  if (CW.config && ['male', 'female'].includes(q.get('gender'))) CW.config.gender = q.get('gender');
  if (CW.config && q.get('name') != null) CW.config.name = s.cleanName(q.get('name'));
  // Preview: ?rain=0.7 makes it rain (a shower, not the CPU storm); ?rainbow=1 is just after one.
  s.wxForce = ['cloudy', 'rain', 'storm'].includes(q.get('wx')) ? q.get('wx') : null; // preview: ?wx=storm
  s.rainForce = q.has('rain') ? Math.max(0, Math.min(1, num('rain', 0.7))) : null;
  s.rainbow = q.has('rainbow');

  // Scene clock: real time, or ?t=2026-12-13T21:30 (local) running at ?speed.
  let base = q.has('t') ? new Date(q.get('t')) : null;
  if (base && isNaN(base)) base = null;
  if (!base && s.speed !== 1) base = new Date();
  let sceneMs = 0, lastPerf = performance.now();
  s.now = function () {
    const p = performance.now();
    sceneMs += (p - lastPerf) * s.speed;
    lastPerf = p;
    return base ? new Date(base.getTime() + sceneMs) : new Date();
  };
  s.setClock = function (date) { s.now(); base = new Date(date.getTime() - sceneMs); };
  s.setSpeed = function (v) { const d = s.now(); s.speed = v; if (!base) s.setClock(d); };

  // Smooth CPU so the weather does not flicker (about 20 s of memory, in scene time).
  // Test hook for previews: ?binAt=5&binTo=0 changes the bin count after 5 scene seconds.
  let simT = 0;
  const binAt = num('binAt', -1), binTo = num('binTo', 0);
  // ...and ?iconsim=bonk|island|sea|quake|glance&iconsimAt=3 fakes an icon drop.
  const iconSim = q.get('iconsim'), iconSimAt = num('iconsimAt', 2);
  s.update = function (dt) {
    const k = 1 - Math.exp(-dt / 20);
    s.cpuEma += (s.current.cpu - s.cpuEma) * k;
    simT += dt;
    const crossed = (at) => simT >= at && simT - dt < at;
    if (!s.host && binAt >= 0 && crossed(binAt)) s.current.binCount = binTo;
    if (!s.host && iconSim && crossed(iconSimAt)) CW.icons.simulate(iconSim);
  };

  // Run cb once real readings are in (immediately in a browser preview).
  let waiting = [];
  s.ready = function (cb) { if (!s.host || s.received) cb(); else waiting.push(cb); };

  // Desktop host bridge.
  if (window.chrome && window.chrome.webview) {
    s.host = true;
    window.chrome.webview.addEventListener('message', (e) => {
      const m = e.data || {};
      if (m.type === 'stats') {
        const first = !s.received;
        for (const k of Object.keys(s.current)) if (Number.isFinite(m[k])) s.current[k] = m[k];
        if (first) {
          s.cpuEma = s.current.cpu; s.received = true;
          const cbs = waiting; waiting = [];
          cbs.forEach((cb) => cb());
        }
        // The heartbeat keeps coming while the scene is covered: building time accrues from it.
        if (CW.structures && CW.structures.st) CW.structures.beat();
      } else if (m.type === 'icons') {
        if (CW.icons) CW.icons.update(Array.isArray(m.items) ? m.items : []);
      } else if (m.type === 'pause') {
        s.paused = !!m.paused;
        if (CW.main) CW.main.setPaused(s.paused);
      } else if (m.type === 'restore') {
        // The host's copy of the save (state.json); the newer of it and localStorage wins.
        if (CW.world) CW.world.restore(m.data); else s.pendingRestore = m.data;
      } else if (m.type === 'save') {
        // Battery low, suspend, shutdown or exit: write everything now.
        if (CW.brain && CW.brain.ready) CW.brain.snapshot();
      } else if (m.type === 'settings') {
        // Tray menu settings; they arrive before the first stats, so before boot.
        if (typeof m.dayNight === 'boolean' && CW.config.dayNight !== m.dayNight) {
          CW.config.dayNight = m.dayNight;
          if (CW.main && CW.main.settingsChanged) CW.main.settingsChanged();
        }
        const g0 = CW.config.gender, n0 = CW.config.name;
        if (m.gender === 'male' || m.gender === 'female') CW.config.gender = m.gender;
        if (typeof m.name === 'string') CW.config.name = s.cleanName(m.name);
        if ((g0 !== CW.config.gender || n0 !== CW.config.name) && CW.main && CW.main.whoChanged) CW.main.whoChanged(n0 !== CW.config.name);
      } else if (m.type === 'reload') {
        location.reload();
      }
    });
    window.chrome.webview.postMessage({ type: 'ready' });
  }

  // Debug / preview panel.
  s.buildPanel = function () {
    if (!s.debug) return;
    const p = document.createElement('div');
    p.id = 'debug';
    const row = (label, key, min, max, step, fmt) => {
      const wrap = document.createElement('label');
      const span = document.createElement('span');
      const input = document.createElement('input');
      input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = s.current[key];
      const show = () => (span.textContent = label + ' ' + fmt(+input.value));
      input.oninput = () => { s.current[key] = +input.value; if (key === 'cpu') s.cpuEma = s.current.cpu; show(); };
      show();
      wrap.append(span, input);
      p.append(wrap);
    };
    row('CPU', 'cpu', 0, 1, 0.01, (v) => Math.round(v * 100) + '%');
    row('Disk free', 'diskFree', 0, 1, 0.01, (v) => Math.round(v * 100) + '%');
    row('Bin items', 'binCount', 0, 300, 1, (v) => v);
    row('Days up', 'uptimeDays', 0, 30, 0.1, (v) => v.toFixed(1));
    row('Idle', 'idleSec', 0, 900, 5, (v) => v + 's');

    const tl = document.createElement('label');
    const ts = document.createElement('span');
    const ti = document.createElement('input');
    ti.type = 'range'; ti.min = 0; ti.max = 24; ti.step = 0.05;
    const d0 = s.now();
    ti.value = d0.getHours() + d0.getMinutes() / 60;
    const showT = () => {
      const h = +ti.value, hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
      ts.textContent = 'Time ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    };
    ti.oninput = () => {
      const d = s.now(); d.setHours(0, 0, 0, 0);
      s.setClock(new Date(d.getTime() + +ti.value * 3600e3));
      showT();
    };
    showT();
    tl.append(ts, ti);
    p.append(tl);

    const btns = document.createElement('div');
    for (const name of CW.brain.debugList()) {
      const b = document.createElement('button');
      b.textContent = name;
      b.onclick = () => CW.brain && CW.brain.force(name);
      btns.append(b);
    }
    for (const [label, kind] of [['icon on him', 'bonk'], ['icon on island', 'island'], ['icon in sea', 'sea'], ['sort icons', 'quake'], ['icon elsewhere', 'glance']]) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => CW.icons.simulate(kind);
      btns.append(b);
    }
    const empty = document.createElement('button');
    empty.textContent = 'empty bin';
    empty.onclick = () => { s.current.binCount = 0; };
    btns.append(empty);
    const sp = document.createElement('button');
    sp.textContent = 'speed x' + s.speed;
    sp.onclick = () => { s.setSpeed(s.speed >= 60 ? 1 : s.speed === 1 ? 10 : 60); sp.textContent = 'speed x' + s.speed; };
    btns.append(sp);
    p.append(btns);
    const info = document.createElement('pre');
    info.id = 'debug-info';
    p.append(info);
    document.body.append(p);
  };

  return s;
})();
