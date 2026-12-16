const test = require('node:test');
const assert = require('node:assert');
const { map, config } = require('./load.js');

const BXL = [50.85, 4.35]; // Brussels

test('island radius follows free disk space', () => {
  assert.strictEqual(map.islandRadius(0.02), 30);
  assert.strictEqual(map.islandRadius(0.03), 30);
  assert.ok(map.islandRadius(0.06) < 100, 'a nearly full disk is a small island');
  // From 10 % free there is room for everything (garden at +90, raft at -97 stay above high tide).
  assert.strictEqual(map.islandRadius(0.10), 106);
  assert.ok(map.islandRadius(0.25) > 106 && map.islandRadius(0.25) < 130);
  assert.strictEqual(map.islandRadius(0.50), 130);
  assert.strictEqual(map.islandRadius(0.99), 130);
  let prev = 0;
  for (let f = 0; f <= 1; f += 0.05) {
    const r = map.islandRadius(f);
    assert.ok(r >= prev, `monotonic at ${f}`);
    prev = r;
  }
  assert.strictEqual(map.islandRadius(NaN), 30);
});

test('beard grows with days since restart', () => {
  assert.strictEqual(map.beardStage(0.2), 0);
  assert.strictEqual(map.beardStage(1), 1);
  assert.strictEqual(map.beardStage(2), 2);
  assert.strictEqual(map.beardStage(3), 3);
  assert.strictEqual(map.beardStage(10), 4);
  assert.strictEqual(map.beardStage(30), 5);
});

test('junk count follows recycle bin items, capped', () => {
  assert.strictEqual(map.junkCount(0), 0);
  assert.strictEqual(map.junkCount(1), 1);
  assert.strictEqual(map.junkCount(4), 4);
  assert.strictEqual(map.junkCount(1000), 14);
  assert.strictEqual(map.junkCount(-5), 0);
});

test('weather follows smoothed cpu', () => {
  assert.deepStrictEqual({ ...map.weather(0.05) }, { wind: 0, storm: 0 });
  assert.deepStrictEqual({ ...map.weather(1) }, { wind: 1, storm: 1 });
  const w = map.weather(0.5);
  assert.ok(w.wind > 0.5 && w.wind < 0.8 && w.storm === 0);
});

test('sun altitude over Brussels', () => {
  const summer = map.sun(new Date('2026-06-21T11:45:00Z'), ...BXL);
  assert.ok(Math.abs(summer.alt - 62.6) < 1.5, `summer ${summer.alt}`);
  const winter = map.sun(new Date('2026-12-21T11:45:00Z'), ...BXL);
  assert.ok(Math.abs(winter.alt - 15.7) < 1.5, `winter ${winter.alt}`);
  assert.ok(Math.abs(winter.az - 180) < 5, `winter az ${winter.az}`);
  const night = map.sun(new Date('2026-12-21T23:00:00Z'), ...BXL);
  assert.ok(night.alt < -20, `night ${night.alt}`);
  const morning = map.sun(new Date('2026-12-21T09:00:00Z'), ...BXL);
  assert.ok(morning.az > 90 && morning.az < 180, `morning az east-ish ${morning.az}`);
});

test('moon phase', () => {
  const p = map.moonPhase(new Date('2024-01-11T11:57:00Z')); // new moon
  assert.ok(p < 0.03 || p > 0.97, `phase ${p}`);
  const full = map.moonPhase(new Date('2024-01-25T17:54:00Z')); // full moon
  assert.ok(Math.abs(full - 0.5) < 0.03, `full ${full}`);
});

test('tide stays in range', () => {
  for (let h = 0; h < 48; h += 0.7) {
    const t = map.tide(new Date(Date.UTC(2026, 11, 13) + h * 3600e3));
    assert.ok(t >= -1 && t <= 1);
  }
});

test('day parts', () => {
  const d = (hh, mm) => new Date(2026, 11, 13, hh, mm);
  assert.strictEqual(map.dayPart(d(23, 30), -40, config), 'sleep');
  assert.strictEqual(map.dayPart(d(3, 0), -40, config), 'sleep');
  assert.strictEqual(map.dayPart(d(7, 0), -10, config), 'morning');
  assert.strictEqual(map.dayPart(d(12, 30), 15, config), 'lunch');
  assert.strictEqual(map.dayPart(d(18, 30), -20, config), 'dinner');
  assert.strictEqual(map.dayPart(d(15, 0), 8, config), 'day');
  assert.strictEqual(map.dayPart(d(20, 30), -30, config), 'evening');
});

test('bedtime is somewhere between 21:00 and 23:00, different per night, the same all night', () => {
  const seen = new Set();
  for (let day = 1; day <= 60; day++) {
    const eve = new Date(2026, 9, day, 20, 0), late = new Date(2026, 9, day + 1, 2, 0);
    const b = map.bedtime(eve, config);
    assert.ok(b >= 21 && b <= 23, 'bedtime ' + b);
    assert.strictEqual(map.bedtime(late, config), b, 'after midnight it is still that night');
    assert.strictEqual(map.dayPart(new Date(2026, 9, day, 20, 55), -30, config), 'evening');
    const h = Math.floor(b), m = Math.round((b - h) * 60);
    assert.strictEqual(map.dayPart(new Date(2026, 9, day, h, m + 1), -30, config), 'sleep');
    seen.add(b);
  }
  assert.ok(seen.size > 15, 'it varies: ' + seen.size);
  assert.strictEqual(map.bedtime(new Date(), Object.assign({}, config, { sleepFrom: 22.5 })), 22.5, 'a fixed time still works');
});

test('seasonal touches', () => {
  assert.ok(map.season(new Date(2026, 11, 13, 10, 0)).santa);
  assert.ok(!map.season(new Date(2026, 11, 13, 10, 0)).fireworks);
  assert.ok(map.season(new Date(2026, 11, 31, 23, 59)).fireworks);
  assert.ok(map.season(new Date(2027, 0, 1, 0, 20)).fireworks);
  assert.ok(!map.season(new Date(2027, 0, 1, 1, 0)).fireworks);
  assert.ok(map.season(new Date(2026, 6, 15, 12, 0)).shades);
  assert.ok(!map.season(new Date(2026, 6, 15, 12, 0)).santa);
});

test('a rain shower comes on roughly one day in ten, in the daytime, for 20 to 50 minutes', () => {
  let days = 0;
  for (let i = 0; i < 730; i++) {
    const d = new Date(2026, 0, 1 + i, 12);
    const s = map.shower(d);
    if (!s) continue;
    days++;
    const startH = s.start.getHours() + s.start.getMinutes() / 60, len = (s.end - s.start) / 60000;
    assert.ok(startH >= 7 && startH <= 21, 'starts ' + startH);
    assert.ok(len >= 20 && len <= 50, 'lasts ' + len);
    assert.ok(s.peak >= 0.5 && s.peak <= 0.95);
    assert.strictEqual(s.start.getDate(), d.getDate(), 'same day');
  }
  assert.ok(days > 40 && days < 110, days + ' shower days in two years');
});

test('rain eases in and out, and the minutes after it stopped are counted (for the rainbow)', () => {
  let day = null;
  for (let i = 0; i < 400 && !day; i++) { const d = new Date(2026, 0, 1 + i, 12); if (map.shower(d)) day = d; }
  const s = map.shower(day), at = (min) => new Date(s.start.getTime() + min * 60000);
  const len = (s.end - s.start) / 60000;
  assert.deepStrictEqual({ ...map.rainAt(at(-1)) }, { rain: 0, after: null });
  assert.strictEqual(map.rainAt(at(0)).rain, 0);
  assert.ok(map.rainAt(at(2.5)).rain > 0 && map.rainAt(at(2.5)).rain < s.peak);
  assert.strictEqual(map.rainAt(at(len / 2)).rain, s.peak);
  assert.strictEqual(map.rainAt(at(len + 3)).rain, 0);
  assert.strictEqual(Math.round(map.rainAt(at(len + 3)).after), 3);
  // A day without a shower stays dry all day.
  let dry = null;
  for (let i = 0; i < 40 && !dry; i++) { const d = new Date(2026, 5, 1 + i, 12); if (!map.shower(d)) dry = d; }
  for (let h = 0; h < 24; h++) assert.strictEqual(map.rainAt(new Date(dry.getFullYear(), dry.getMonth(), dry.getDate(), h, 30)).rain, 0);
});
