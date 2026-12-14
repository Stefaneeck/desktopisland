const test = require('node:test');
const assert = require('node:assert');
const { geo, map, config } = require('./load');

const utcMin = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('a pinned location wins over the time zone', () => {
  const r = geo.resolve({ lat: 10, lon: 20, tz: 'Europe/Brussels' });
  assert.deepStrictEqual([r.lat, r.lon, r.source], [10, 20, 'manual']);
});

test('the time zone picks its main city', () => {
  const r = geo.resolve({ lat: null, lon: null, tz: 'Europe/Brussels' });
  assert.strictEqual(r.place, 'Brussels');
  assert.strictEqual(r.source, 'timezone');
  assert.strictEqual(geo.resolve({ tz: 'America/New_York' }).place, 'New York');
  assert.ok(geo.resolve({ tz: 'Australia/Sydney' }).lat < 0);
});

test('an unknown zone falls back to the UTC offset and its region', () => {
  const r = geo.resolve({ tz: 'America/Nowhere_Town', stdOffsetMin: -300 });
  assert.strictEqual(r.source, 'offset');
  assert.strictEqual(r.lon, -75);
  assert.strictEqual(r.lat, 35);
  assert.strictEqual(r.place, 'Nowhere Town');
  const none = geo.resolve({});
  assert.ok(Number.isFinite(none.lat) && Number.isFinite(none.lon));
});

test('every zone in the table has sane coordinates', () => {
  for (const [k, v] of Object.entries(geo.ZONES)) {
    assert.ok(Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 && v[2], k);
    // The zone's region and its hemisphere roughly agree.
    if (/^(Australia|America\/(Santiago|Sao_Paulo|Buenos_Aires|Argentina))/.test(k)) assert.ok(v[0] < 0, k);
    if (/^Europe\//.test(k)) assert.ok(v[0] > 30 && v[1] > -30 && v[1] < 70, k);
  }
});

test('sunrise and sunset in Brussels, winter and summer', () => {
  const w = geo.sunTimes(new Date(Date.UTC(2026, 11, 13, 11)), 50.85, 4.35);
  near(utcMin(w.rise), 7 * 60 + 39, 5, 'winter sunrise (08:39 CET)');
  near(utcMin(w.set), 15 * 60 + 38, 5, 'winter sunset (16:38 CET)');
  const s = geo.sunTimes(new Date(Date.UTC(2026, 5, 21, 11)), 50.85, 4.35);
  near(utcMin(s.rise), 3 * 60 + 29, 6, 'summer sunrise (05:29 CEST)');
  near(utcMin(s.set), 20 * 60 + 0, 6, 'summer sunset (22:00 CEST)');
});

test('polar night has no sunrise', () => {
  const r = geo.sunTimes(new Date(Date.UTC(2026, 11, 13, 11)), 69.65, 18.96);
  assert.strictEqual(r.rise, null);
  assert.strictEqual(r.set, null);
});

test('he sleeps in on dark mornings, within limits', () => {
  const cfg = Object.assign({}, config, { sleepFrom: 23, sleepTo: 6.5, dayNight: true });
  const at = (h, m) => new Date(2026, 11, 13, h, m);
  assert.strictEqual(map.dayPart(at(7, 30), -8, cfg, 8.0), 'sleep');    // sunrise 08:45: up at 08:00
  assert.strictEqual(map.dayPart(at(8, 10), -3, cfg, 8.0), 'morning');
  assert.strictEqual(map.dayPart(at(8, 5), -8, cfg, 9.5), 'morning');   // never later than 08:00
  assert.strictEqual(map.dayPart(at(6, 40), 2, cfg, 4.7), 'morning');   // summer: his usual 06:30
  assert.strictEqual(map.dayPart(at(6, 0), 0, cfg), 'sleep');
});

test('with day and night off it is always day', () => {
  const cfg = Object.assign({}, config, { dayNight: false });
  const at = (h) => new Date(2026, 11, 13, h, 0);
  assert.strictEqual(map.dayPart(at(2), -40, cfg, 8), 'day');
  assert.strictEqual(map.dayPart(at(21), -20, cfg), 'day');
  assert.strictEqual(map.dayPart(at(12), 20, cfg), 'lunch');
  for (const h of [0, 6, 12, 18, 23]) assert.ok(map.daySun(at(h)).alt > 25, 'high sun at ' + h);
});
