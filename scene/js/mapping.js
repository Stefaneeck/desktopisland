// Pure functions: PC readings and the clock -> island state.
window.CW = window.CW || {};
CW.map = (function () {
  const RAD = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

  // Free fraction of C: -> island radius in art pixels. 5% free = a speck, 80%+ = full island.
  function islandRadius(diskFree) {
    const t = clamp((num(diskFree) - 0.05) / 0.75);
    return Math.round(30 + 100 * Math.sqrt(t));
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

  // wakeH: when he would like to get up (45 min before sunrise). On dark mornings he sleeps in, up to
  // 1.5 h past his usual time. With day and night off (cfg.dayNight false) it is always day: no sleep, no evening.
  function dayPart(date, sunAlt, cfg, wakeH) {
    const h = date.getHours() + date.getMinutes() / 60;
    const night = cfg.dayNight !== false;
    const to = Number.isFinite(wakeH) ? Math.min(cfg.sleepTo + 1.5, Math.max(cfg.sleepTo, wakeH)) : cfg.sleepTo;
    if (night && inRange(h, cfg.sleepFrom, to)) return 'sleep';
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

  function season(date) {
    const m = date.getMonth(), d = date.getDate();
    const h = date.getHours() + date.getMinutes() / 60;
    const xmas = m === 11 || (m === 0 && d <= 6);
    return {
      santa: xmas,
      lights: xmas,
      fireworks: (m === 11 && d === 31 && h >= 23.75) || (m === 0 && d === 1 && h < 0.75),
      shades: m === 6 || m === 7,
    };
  }

  return { clamp, islandRadius, beardStage, junkCount, weather, skyPos, sun, moon, moonPhase, tide, dayPart, daySun, season, inRange };
})();
