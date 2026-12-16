// Pure functions: PC readings and the clock -> island state.
window.CW = window.CW || {};
CW.map = (function () {
  const RAD = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

  // Free fraction of C: -> island radius in art pixels. Most PCs have 10–50 % free: that is a roomy island with
  // space for everything he builds (hut, garden, raft), still growing a little toward 50 %. Only a nearly full
  // disk shrinks it for real: the sea takes the garden and the raft spot first, and under 3 % it is a speck.
  const ISLAND = { speck: 30, fits: 106, full: 130 };
  function islandRadius(diskFree) {
    const f = num(diskFree);
    if (f < 0.10) return Math.round(ISLAND.speck + (ISLAND.fits - ISLAND.speck) * Math.sqrt(clamp((f - 0.03) / 0.07)));
    return Math.round(ISLAND.fits + (ISLAND.full - ISLAND.fits) * clamp((f - 0.10) / 0.40));
  }

  // Days since the last restart -> beard stage 0 (clean) .. 5 (wizard).
  function beardStage(days) {
    days = num(days);
    if (days < 0.5) return 0;
    if (days < 1.5) return 1;
    if (days < 3) return 2;
    if (days < 7) return 3;
    if (days < 14) return 4;
    return 5;
  }

  // Items in the Recycle Bin -> pieces of junk on the beach.
  function junkCount(n) {
    n = num(n);
    if (n < 1) return 0;
    return Math.min(14, 1 + Math.floor(Math.log2(n) * 1.6));
  }

  // Smoothed CPU load (0..1) -> wind and storm (0..1).
  function weather(cpu) {
    cpu = num(cpu);
    const r = (v) => Math.round(v * 1000) / 1000;
    return { wind: r(clamp((cpu - 0.15) / 0.55)), storm: r(clamp((cpu - 0.75) / 0.2)) };
  }

  // A passing rain shower now and then, apart from the CPU weather. Decided by the date, so every restart
  // agrees: about one day in eight has one shower of 25–70 minutes, starting between 07:00 and 21:00.
  const SHOWER_DAYS = 0.12;
  function hash01(n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  // Today's shower {start, end, peak 0.5..0.95}, or null.
  function shower(date) {
    const day = date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate();
    if (hash01(day * 8 + 1) >= SHOWER_DAYS) return null;
    const startMin = Math.round((7 + hash01(day * 8 + 2) * 14) * 60);
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, startMin);
    const len = Math.round(25 + hash01(day * 8 + 3) * 45);
    return { start, end: new Date(start.getTime() + len * 60000), peak: Math.round((0.5 + hash01(day * 8 + 4) * 0.45) * 100) / 100 };
  }
  // -> {rain 0..1 (eases in over 5 minutes, out over 6), after: minutes since today's shower ended, else null}
  function rainAt(date) {
    const s = shower(date);
    if (!s) return { rain: 0, after: null };
    const t = (date - s.start) / 60000, len = (s.end - s.start) / 60000;
    if (t < 0) return { rain: 0, after: null };
    if (t >= len) return { rain: 0, after: t - len };
    return { rain: Math.round(s.peak * Math.max(0, Math.min(1, t / 5, (len - t) / 6)) * 1000) / 1000, after: null };
  }

  const dayNo = (date) => date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate();
  const at = (date, h) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, Math.round(h * 60));
  // A grey spell on about one day in seven: 2 to 5 hours of light cloud, starting between 06:00 and 16:00.
  const CLOUDY_DAYS = 0.15;
  function cloudy(date) {
    const day = dayNo(date);
    if (hash01(day * 17 + 3) >= CLOUDY_DAYS) return null;
    const start = at(date, 6 + hash01(day * 17 + 4) * 10);
    return { start, end: new Date(start.getTime() + Math.round(120 + hash01(day * 17 + 5) * 180) * 60000), level: Math.round((0.25 + hash01(day * 17 + 6) * 0.2) * 100) / 100 };
  }
  // A storm on about one day in 33: 45 to 150 minutes, starting between 10:00 and 20:00, strength 0.65 to 0.95
  // (above 0.55 there is lightning, above 0.5 he takes shelter). Dark clouds roll in 45 minutes before.
  const STORM_DAYS = 0.1; // about 3 a month
  function storm(date) {
    const day = dayNo(date);
    if (hash01(day * 29 + 7) >= STORM_DAYS) return null;
    const start = at(date, 10 + hash01(day * 29 + 8) * 10);
    return { start, end: new Date(start.getTime() + Math.round(45 + hash01(day * 29 + 9) * 105) * 60000), peak: Math.round((0.65 + hash01(day * 29 + 10) * 0.3) * 100) / 100 };
  }
  // The weather at this moment, all from the date (about 95% of the daytime is fair):
  // {overcast, rain, storm, wind} 0..1, after = minutes since a shower. A light breeze that differs per day and
  // comes and goes over it; more wind before and in a storm.
  function skyAt(date) {
    const mins = (a, b) => (b - a) / 60000;
    const ramp = (t, len, up, down) => Math.max(0, Math.min(1, t / up, (len - t) / down));
    const day = dayNo(date), h = date.getHours() + date.getMinutes() / 60;
    let overcast = 0, storm_ = 0, wind = 0.08 + hash01(day * 41 + 1) * 0.28 + 0.08 * Math.sin((h / 24) * Math.PI * 6 + hash01(day * 41 + 2) * 6);
    const c = cloudy(date);
    if (c) overcast = c.level * ramp(mins(c.start, date), mins(c.start, c.end), 30, 30);
    const r = rainAt(date);
    let rain = r.rain;
    const s = shower(date);
    if (s) overcast = Math.max(overcast, 0.55 * ramp(mins(s.start, date) + 40, mins(s.start, s.end) + 70, 30, 25)); // clouds before and after
    const st = storm(date);
    if (st) {
      const t = mins(st.start, date), len = mins(st.start, st.end);
      const cl = ramp(t + 45, len + 75, 40, 30); // darkening before, clearing after
      overcast = Math.max(overcast, 0.85 * cl);
      wind = Math.max(wind, 0.75 * cl);
      if (t >= 0 && t < len) {
        const k = ramp(t, len, 8, 12);
        storm_ = st.peak * k;
        rain = Math.max(rain, 0.95 * k);
        wind = Math.max(wind, 0.6 + 0.4 * k);
      }
    }
    const r3 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    return { overcast: r3(overcast), rain: r3(rain), storm: r3(storm_), wind: r3(wind), after: r.after };
  }
  // Previews: ?wx=cloudy, rain or storm.
  function forcedSky(kind) {
    const P = { cloudy: [0.4, 0, 0, 0.2], rain: [0.6, 0.7, 0, 0.3], storm: [0.9, 0.95, 0.85, 0.9] }[kind] || [0, 0, 0, 0];
    return { overcast: P[0], rain: P[1], storm: P[2], wind: P[3], after: null };
  }

  // Position of a body on the ecliptic (sun, or the moon approximated as sun + elongation).
  function skyPos(date, lat, lon, eclOffsetDeg) {
    const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
    const L = (280.46 + 0.9856474 * n) % 360;
    const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
    const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g) + (eclOffsetDeg || 0)) * RAD;
    const eps = (23.439 - 0.0000004 * n) * RAD;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
    const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
    const gmst = (((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24;
    const ha = (gmst * 15 + lon) * RAD - ra;
    const phi = lat * RAD;
    const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
    return { alt: alt / RAD, az: ((az / RAD) % 360 + 360) % 360 };
  }

  const SYNODIC = 29.530588853;
  const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);

  // 0 = new, 0.5 = full.
  function moonPhase(date) {
    const days = (date.getTime() - NEW_MOON_REF) / 86400000;
    return ((days / SYNODIC) % 1 + 1) % 1;
  }

  const sun = (date, lat, lon) => skyPos(date, lat, lon, 0);
  const moon = (date, lat, lon) => skyPos(date, lat, lon, moonPhase(date) * 360);

  // A pretend semi-diurnal tide, -1 (low) .. 1 (high).
  function tide(date) {
    const hours = date.getTime() / 3600000;
    return Math.cos((2 * Math.PI * hours) / 12.4206 + 1.3);
  }

  function inRange(h, a, b) {
    return a <= b ? h >= a && h < b : h >= a || h < b;
  }

  // Tonight's bedtime in hours: cfg.sleepFrom, or for a window [from, to] a time in it (5-minute steps) that
  // differs per night. Decided by the evening's date, so it holds after midnight and every restart agrees.
  function bedtime(date, cfg) {
    const f = cfg.sleepFrom;
    if (!Array.isArray(f)) return f;
    const e = new Date(date.getTime() - 12 * 3600000);
    const day = e.getFullYear() * 400 + e.getMonth() * 32 + e.getDate();
    return f[0] + Math.round(hash01(day * 8 + 5) * (f[1] - f[0]) * 12) / 12;
  }

  // wakeH: when he would like to get up (45 min before sunrise). On dark mornings he sleeps in, up to
  // 1.5 h past his usual time. With day and night off (cfg.dayNight false) it is always day: no sleep, no evening.
  function dayPart(date, sunAlt, cfg, wakeH) {
    const h = date.getHours() + date.getMinutes() / 60;
    const night = cfg.dayNight !== false;
    const to = Number.isFinite(wakeH) ? Math.min(cfg.sleepTo + 1.5, Math.max(cfg.sleepTo, wakeH)) : cfg.sleepTo;
    if (night && inRange(h, bedtime(date, cfg), to)) return 'sleep';
    if (inRange(h, cfg.morning[0], cfg.morning[1])) return 'morning';
    if (inRange(h, cfg.lunch[0], cfg.lunch[1])) return 'lunch';
    if (inRange(h, cfg.dinner[0], cfg.dinner[1])) return 'dinner';
    return !night || sunAlt > -4 ? 'day' : 'evening';
  }

  // Day and night off: a high sun that drifts slowly across the sky over the 24 hours.
  function daySun(date) {
    const u = (date.getHours() + date.getMinutes() / 60) / 24;
    return { alt: 34 + 6 * Math.sin(Math.PI * u), az: 130 + 100 * u };
  }

  // Easter Sunday of a year (the Gregorian computus), as [month 0-11, day].
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return [month - 1, day];
  }
  function season(date) {
    const m = date.getMonth(), d = date.getDate();
    const h = date.getHours() + date.getMinutes() / 60;
    const xmas = m === 11 || (m === 0 && d <= 6);
    const [em, ed] = easter(date.getFullYear());
    const sinceEaster = Math.round((new Date(date.getFullYear(), m, d) - new Date(date.getFullYear(), em, ed)) / 864e5);
    return {
      halloween: (m === 9 && d >= 24) || (m === 10 && d === 1 && h < 12), // the week before, and the morning after
      spooky: m === 9 && d === 31,
      easter: sinceEaster >= -1 && sinceEaster <= 1, // Saturday to Monday
      easterSunday: sinceEaster === 0,
      santa: xmas,
      lights: xmas,
      fireworks: (m === 11 && d === 31 && h >= 23.75) || (m === 0 && d === 1 && h < 0.75),
      shades: m === 6 || m === 7,
    };
  }

  return { easter, clamp, islandRadius, beardStage, junkCount, weather, shower, rainAt, cloudy, storm, skyAt, forcedSky, skyPos, sun, moon, moonPhase, tide, bedtime, dayPart, daySun, season, inRange };
})();
