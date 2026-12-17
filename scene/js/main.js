// Ties it together: environment from clock + readings, fixed low frame rate, stops when hidden.
window.CW = window.CW || {};
CW.main = (function () {
  const cfg = CW.config, g = CW.gfx, st = CW.stats, M = CW.map;
  const env = (CW.env = { t: 0 });
  let last = 0, running = false, sunClock = -1, hiddenAt = 0, booted = false;
  const log = (t) => { if (st.host) window.chrome.webview.postMessage({ type: 'log', text: t }); };

  // Where the sky is (geo.js): config.js or ?lat=&lon= pin it, otherwise this PC's time zone (?tz= in a preview).
  function locate() {
    const q = st.q, num = (k) => (q.has(k) && q.get(k) !== '' && Number.isFinite(+q.get(k)) ? +q.get(k) : null);
    const loc = CW.geo.local();
    const lat = num('lat') != null ? num('lat') : cfg.lat, lon = num('lon') != null ? num('lon') : cfg.lon;
    env.place = CW.geo.resolve({ lat, lon, tz: q.get('tz') || loc.tz, stdOffsetMin: q.get('tz') ? null : loc.stdOffsetMin });
    sunClock = -1; env.sunDay = null;
  }
  const hhmm = (d) => (d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '--:--');
  function describeSky() {
    const p = env.place;
    const where = `${p.place} ${p.lat.toFixed(2)},${p.lon.toFixed(2)} (${p.source === 'timezone' ? 'time zone ' + p.tz : p.source === 'manual' ? 'config' : 'from the UTC offset'})`;
    return cfg.dayNight === false ? `sky: always day (day and night off); ${where}` : `sky: ${where}, sunrise ${hhmm(env.sunrise)}, sunset ${hhmm(env.sunset)}`;
  }

  function computeEnv(dt) {
    env.t += dt;
    const now = st.now();
    env.now = now;
    const P = env.place, dn = cfg.dayNight !== false;
    if (Math.abs(now.getTime() - sunClock) > 20000 || dt > 5) {
      sunClock = now.getTime();
      env.sun = dn ? M.sun(now, P.lat, P.lon) : M.daySun(now);
      env.moon = dn ? M.moon(now, P.lat, P.lon) : { alt: -40, az: 0 };
      env.moonPhase = M.moonPhase(now);
    }
    // Today's sunrise and sunset (he gets up with the light, within limits).
    const dk = now.getFullYear() * 10000 + now.getMonth() * 100 + now.getDate();
    if (env.sunDay !== dk) {
      env.sunDay = dk;
      const s = CW.geo.sunTimes(now, P.lat, P.lon);
      env.sunrise = s.rise; env.sunset = s.set;
      env.wakeH = s.rise ? s.rise.getHours() + s.rise.getMinutes() / 60 - 0.75 : null;
    }
    const w = CW.world, hy = w.horizonY, k = (hy - 10) / 65;
    const sx = (az) => ((az - 60) / 240) * g.W;
    env.sunX = sx(env.sun.az); env.sunY = hy - env.sun.alt * k;
    env.moonX = sx(env.moon.az); env.moonY = hy - env.moon.alt * k;
    env.tide = M.tide(now);
    // Weather, random but decided by the date (mapping.js): mostly fair with a breeze, now and then a grey spell,
    // a shower or a storm. rainAfter = minutes since a shower stopped (for the rainbow).
    const sk = st.wxForce ? M.forcedSky(st.wxForce) : M.skyAt(now);
    env.wind = sk.wind; env.storm = sk.storm;
    const sh = st.rainForce != null || st.rainbow ? { rain: st.rainForce || 0, after: st.rainbow ? 1.5 : null } : { rain: sk.rain, after: sk.after };
    env.rain = sh.rain; env.rainAfter = sh.after;
    env.overcast = Math.max(env.storm, env.rain * 0.65, sk.overcast);
    env.dayPart = M.dayPart(now, env.sun.alt, cfg, dn ? env.wakeH : null);
    env.season = M.season(now);
    env.beard = M.beardStage(st.current.uptimeDays);
    env.junkTarget = M.junkCount(st.current.binCount);
    // Ambient light on the world.
    const a = env.sun.alt;
    const NIGHT = [0.3, 0.34, 0.54], TWI = [0.56, 0.5, 0.7], GOLD = [1.0, 0.84, 0.7], DAY = [1, 1, 1];
    let L;
    if (a >= 10) L = DAY;
    else if (a >= 0) L = g.mix(GOLD, DAY, a / 10);
    else if (a >= -6) L = g.mix(TWI, GOLD, (a + 6) / 6);
    else if (a >= -12) L = g.mix(NIGHT, TWI, (a + 12) / 6);
    else L = NIGHT;
    const oc = Math.max(env.storm, env.rain * 0.55, (env.overcast || 0) * 0.6);
    if (oc > 0) L = g.mul(L, g.mix([1, 1, 1], [0.62, 0.64, 0.72], oc));
    env.light = L;
    env.lightK = (L[0] + L[1] + L[2]) / 3;
    env.dark = Math.max(0, Math.min(1, (-a - 2) / 10));
    g.ambient = L;
  }

  function update(dt) {
    st.update(dt);
    computeEnv(dt);
    CW.world.update(dt, env);
    CW.structures.update(dt, env);
    CW.structures.tick(dt);
    CW.finds.update(dt, env);
    CW.salvage.update(dt, env);
    CW.pets.update(dt, env);
    CW.sky.update(dt, env);
    CW.sea.update(dt, env);
    if (CW.shark) CW.shark.update(dt, env);
    if (CW.flyby) CW.flyby.update(dt, env);
    if (CW.dolphins) CW.dolphins.update(dt, env);
    if (CW.wild) CW.wild.update(dt, env);
    if (CW.talk) CW.talk.update(dt, env);
    if (CW.waves) CW.waves.update(dt, env);
    if (CW.holiday) CW.holiday.update(dt, env);
    if (CW.mates) CW.mates.update(dt, env);
    CW.island.update(dt, env);
    CW.brain.update(dt, env);
    CW.guy.update(dt, env);
    CW.fx.update(dt, env);
    CW.nights.update(dt, env);
  }

  function render() {
    CW.sky.draw(env);
    CW.sea.draw(env);
    if (CW.flyby) CW.flyby.drawOver(env);
    CW.island.drawBack(env);
    CW.finds.draw(env);
    if (CW.holiday) CW.holiday.draw(env);
    CW.pets.drawBack(env);
    CW.brain.drawWorld(env);
    CW.guy.draw(env);
    CW.brain.drawFront(env);
    if (CW.mates) CW.mates.draw(env);
    CW.island.drawFront(env);
    CW.pets.drawFront(env);
    if (CW.waves) CW.waves.draw(env);
    if (CW.holiday) CW.holiday.drawFront(env);
    CW.fx.draw(env);
    CW.nights.draw(env);
    CW.icons.drawPreview();
    CW.sky.drawWeather(env);
    g.present();
  }

  // Advance scene time in small steps so physics and walking never jump.
  function advance(realDt) {
    let dt = Math.min(0.25, realDt) * st.speed;
    while (dt > 0) { const s = Math.min(0.1, dt); update(s); dt -= s; }
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (now - last < 1000 / cfg.fps - 2) return;
    const dt = (now - last) / 1000;
    last = now;
    advance(dt);
    render();
    if (st.debug) {
      const el = document.getElementById('debug-info');
      const S = CW.structures, ps = S.st;
      const proj = ps ? `${CW.projLogic.current(ps)} ${JSON.stringify(ps.st)} work ${ps.budget.toFixed(1)}h` : '-';
      const pan = Object.entries(S.pantryView()).filter(([, v]) => v > 0).map(([k, v]) => k + ' ' + v).join(', ');
      if (el) el.textContent = `${env.now.toLocaleTimeString()}  sun ${env.sun.alt.toFixed(1)}°  ${env.dayPart}  doing: ${CW.brain.cur ? CW.brain.cur.name : '-'}\nwind ${env.wind.toFixed(2)} storm ${env.storm.toFixed(2)} rain ${(env.rain || 0).toFixed(2)} tide ${env.tide.toFixed(2)}  island R ${CW.world.R.toFixed(0)}  junk ${env.junkTarget}  beard ${env.beard}\nproject ${proj}\npantry ${pan || '-'}  basket ${S.basket.length}  fish seen ${Object.keys(S.fishLog).length}`;
    }
  }

  function start() {
    if (running) return;
    // Back after a while: whatever he built meanwhile is standing now.
    if (hiddenAt && Date.now() - hiddenAt >= 120000) CW.structures.applyAway();
    hiddenAt = 0;
    running = true;
    // Asleep when you look in? Then likely dreaming (nights.js).
    if (booted && CW.nights && CW.nights.peek) CW.nights.peek();
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function stop() {
    if (running) hiddenAt = Date.now();
    running = false;
    if (CW.brain.ready) CW.brain.snapshot();
  }

  function boot() {
    g.init(document.getElementById('c'), cfg.artHeight);
    locate();
    env.now = st.now();
    env.sun = M.sun(env.now, env.place.lat, env.place.lon);
    env.moon = M.moon(env.now, env.place.lat, env.place.lon);
    env.moonPhase = M.moonPhase(env.now);
    CW.world.init();
    CW.structures.init();
    computeEnv(0);
    CW.world.update(0, env);
    CW.structures.update(0, env);
    CW.structures.applyAway();
    CW.sky.init();
    CW.sea.init();
    CW.guy.init();
    CW.brain.init();
    CW.icons.boot();
    st.buildPanel();
    // Fast-forward for previews/screenshots: ?warp=<seconds>.
    for (let t = 0; t < st.warp; t += 0.1) update(0.1);
    update(0.05);
    render();
    booted = true;
    whoChanged(false);
    log(describeSky());
    if (st.host) window.chrome.webview.postMessage({ type: 'place', text: cfg.dayNight === false ? 'always day' : env.place.place });
    if (!document.hidden && !st.paused) start();
    else hiddenAt = Date.now(); // booted covered: what gets built meanwhile appears on the first look
  }

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : !st.paused && start()));
  window.addEventListener('pagehide', () => { if (CW.brain.ready) CW.brain.snapshot(); });
  let resizeT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { g.init(document.getElementById('c'), cfg.artHeight); CW.world.init(); CW.sky.init(); CW.sea.init(); CW.sky.key = ''; }, 300);
  });

  // step/draw: one update or frame by hand (soak tests).
  // The host's settings changed (tray menu): day and night on or off.
  function settingsChanged() {
    if (!booted) return;
    sunClock = -1; env.sunDay = null;
    computeEnv(0);
    if (CW.sky) CW.sky.key = '';
    log(describeSky());
    if (st.host) window.chrome.webview.postMessage({ type: 'place', text: cfg.dayNight === false ? 'always day' : env.place.place });
    if (!running) render();
  }

  // Man or woman, and the name (tray menu): kept in the save too, so the logbook window knows.
  function whoChanged(named) {
    const w = CW.world;
    if (w && w.saved) { w.saved.who = { gender: cfg.gender === 'female' ? 'female' : 'male', name: cfg.name || '' }; if (w.persist) w.persist(); }
    if (named && booted && cfg.name && CW.fx && CW.brain && CW.brain.ready) CW.fx.say('CALL ME ' + cfg.name + '!', 2.5);
    if (booted && !running) render();
  }

  return { boot, start, stop, setPaused: (p) => (p ? stop() : start()), step: update, draw: render, settingsChanged, whoChanged, describeSky, locate };
})();

window.addEventListener('DOMContentLoaded', () => {
  // In the desktop host, wait for the first real readings so nothing "changes" at startup.
  CW.stats.ready(() => {
    try { CW.main.boot(); } catch (e) { document.body.setAttribute('data-error', e.stack || e); throw e; }
  });
});
