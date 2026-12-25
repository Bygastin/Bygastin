// Correr con: node --test demos/papa-noel/test/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../logic.js');

test('las paradas van en orden y tienen coordenadas válidas', () => {
  const { stops, end } = R.schedule(2026);
  assert.equal(stops.length, R.STOPS.length);
  stops.forEach((s, i) => {
    assert.ok(Math.abs(s.lat) <= 90 && Math.abs(s.lng) <= 180, s.name);
    assert.ok(s.at < (stops[i + 1]?.at ?? end), s.name);
  });
});

test('llega a Buenos Aires a la medianoche local', () => {
  const at = Date.parse('2026-12-25T00:00:00-03:00');
  assert.equal(R.whereIs(at).place.name, 'Buenos Aires');
  assert.notEqual(R.whereIs(at - 1).place.name, 'Buenos Aires');
});

test('antes y después del viaje está en casa', () => {
  assert.equal(R.whereIs(Date.UTC(2026, 6, 1)).place, R.HOME);
  const after = R.whereIs(Date.UTC(2026, 11, 26));
  assert.equal(after.place, R.HOME);
  assert.equal(after.nextAt, Date.UTC(2027, 11, 24, 10));
});

test('la última parada vuelve a casa', () => {
  const r = R.whereIs(Date.UTC(2026, 11, 25, 10, 30));
  assert.equal(r.place.name, 'Honolulu');
  assert.equal(r.next, R.HOME);
  assert.equal(r.nextAt, Date.UTC(2026, 11, 25, 11));
});

test('los horarios coinciden con los husos reales de diciembre', () => {
  const tz = { Auckland: 'Pacific/Auckland', Suva: 'Pacific/Fiji', 'Sídney': 'Australia/Sydney', Santiago: 'America/Santiago',
    'Ciudad de México': 'America/Mexico_City', 'El Cairo': 'Africa/Cairo', 'Fernando de Noronha': 'America/Noronha', Anchorage: 'America/Anchorage' };
  for (const [name, timeZone] of Object.entries(tz)) {
    const s = R.STOPS.find((x) => x.name === name);
    const h = new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(Date.UTC(2026, 11, 25) - s.offset * 3600000);
    const v = Object.fromEntries(h.map((p) => [p.type, p.value]));
    assert.deepEqual([v.day, v.hour], ['25', '00'], name);
  }
});

test('cuenta regresiva', () => {
  assert.equal(R.countdown(30000), '1 min');
  assert.equal(R.countdown(90 * 60000), '1 h 30 min');
  assert.equal(R.countdown(24 * 3600000), '1 día');
});
