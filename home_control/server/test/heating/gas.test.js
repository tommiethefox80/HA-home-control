// Gas and cost (Insights): this winter against last winter at the same temperatures, hot water and
// cooking, an hour of the boiler, each room's share; and the outside temperature not taken from a car.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gasReport, fitLine, seasonOf, localDateAdd, hdd, outsideHistoryEntity, gasRate } from '../../src/heating/gas.js';
import { detectOutsideEntity } from '../../src/heating/history.js';

// a made-up house: 9 kWh a day of hot water and cooking, and so much a degree below 15.5° outside
function house({ from, to, perDegree, perDegreeAfter = perDegree, changeOn = null, base = 9, away = [], boiler = true }) {
  const days = [];
  for (let d = from, i = 0; d <= to; d = localDateAdd(d, 1), i++) {
    // outside: a winter's curve, with a wobble so the days differ
    const m = Number(d.slice(5, 7));
    const season = [3, 4, 7, 10, 13, 16, 18, 18, 15, 12, 8, 5][m - 1];
    const out = season + 3 * Math.sin(i * 1.7);
    const k = changeOn && d >= changeOn ? perDegreeAfter : perDegree;
    let gas = base + k * hdd(out);
    if (away.includes(d)) gas = 2.5; // nobody home: no hot water, heating at Away
    const heat = gas - base;
    days.push({
      date: d, gas, out,
      boilerMin: boiler ? Math.round((heat / 10) * 60) : null, // 10 kWh an hour of firing
      rooms: boiler && heat > 0 ? { lounge: 60, bed: 30, kids: 30 } : null,
    });
  }
  return days;
}

test('this winter against last winter at the same temperatures', () => {
  // last winter 3.5 kWh a degree; this winter 10% less (better control)
  const days = house({ from: '2025-06-01', to: '2026-12-06', perDegree: 3.5, perDegreeAfter: 3.15, changeOn: '2026-06-01' });
  const r = gasReport({ days, today: '2026-12-07', rate: 0.08, names: { lounge: 'Lounge', bed: 'Bedroom', kids: "Kids' room" } });
  assert.equal(r.base, 9, 'hot water and cooking: a summer day');
  assert.equal(r.baseCost, 0.72);
  assert.equal(r.model.season, '2025–26');
  assert.ok(Math.abs(r.model.b - 3.5) < 0.01, `${r.model.b} kWh a degree`);
  assert.ok(Math.abs(r.model.a - 9) < 0.05);
  assert.equal(r.season.label, '2026–27');
  assert.equal(r.season.from, '2026-10-01');
  assert.equal(r.season.to, '2026-12-06');
  // 10% less heating is about 7% less gas on heating days, with the hot water the same
  assert.ok(r.season.pct < -4 && r.season.pct > -10, `${r.season.pct}%`);
  assert.ok(r.season.compared > 20 && r.season.compared < r.season.days, 'heating days (under 12° outside) compared');
  assert.ok(r.season.saved > 0);
  assert.equal(r.last7.days, 7);
  assert.equal(r.last28.days, 28);
  assert.equal(r.weeks.length, 8);
  assert.ok(r.weeks.filter((w) => w.compared).every((w) => w.used < w.expected));
  assert.equal(r.lastWinter.label, '2025–26');
  assert.equal(r.lastWinter.days, 212);
  // the boiler: 10 kWh an hour, 80p
  assert.equal(r.perHour.kWh, 10);
  assert.equal(r.perHour.cost, 0.8);
  // each room's share: by how long it asked for heat
  assert.deepEqual(r.rooms.list.map((x) => [x.name, x.share]), [['Lounge', 50], ['Bedroom', 25], ["Kids' room", 25]]);
  assert.equal(r.rooms.days, 7);
});

test('the same as last winter reads as the same; days away and summer', () => {
  const away = ['2026-11-10', '2026-11-11', '2026-11-12'];
  const days = house({ from: '2025-06-01', to: '2026-11-30', perDegree: 3.5, away });
  // Away (and the two days after) not counted; a day using less than half the hot water's isn't either
  const skip = new Set(['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14']);
  const r = gasReport({ days, today: '2026-12-01', skip, rate: null });
  assert.ok(Math.abs(r.season.pct) < 0.5, `${r.season.pct}%`);
  assert.equal(r.season.days, 61 - 5);
  assert.equal(r.season.cost, null, 'no price: no £');
  // in summer: last winter's figures only
  const s = gasReport({ days: house({ from: '2025-06-01', to: '2026-07-01', perDegree: 3.5 }), today: '2026-07-02' });
  assert.equal(s.season, null);
  assert.equal(s.lastWinter.label, '2025–26');
  assert.equal(s.weeks.length, 0);
});

test('without last winter (or a summer to tell the hot water by): what it can', () => {
  const r = gasReport({ days: house({ from: '2026-10-01', to: '2026-12-06', perDegree: 3.5 }), today: '2026-12-07' });
  assert.equal(r.model, null);
  assert.equal(r.base, null);
  assert.equal(r.perHour, null);
  assert.equal(r.rooms, null);
  assert.equal(r.season.pct, null);
  assert.ok(r.season.actual > 0);
});

test('helpers', () => {
  assert.equal(seasonOf('2026-10-01'), 2026);
  assert.equal(seasonOf('2027-04-30'), 2026);
  assert.equal(seasonOf('2026-07-15'), null);
  assert.equal(localDateAdd('2026-03-28', 2), '2026-03-30');
  assert.equal(localDateAdd('2026-01-01', -1), '2025-12-31');
  const f = fitLine([{ x: 0, y: 9 }, { x: 10, y: 44 }, { x: 5, y: 26.5 }]);
  assert.ok(Math.abs(f.b - 3.5) < 1e-9 && Math.abs(f.a - 9) < 1e-9 && f.r2 > 0.999);
});

class Ha {
  constructor(states, platforms = {}, devices = {}) { this.states = new Map(Object.entries(states).map(([id, s]) => [id, { entity_id: id, ...s }])); this.platforms = platforms; this.devices = devices; }
  get(id) { return this.states.get(id); }
  entityInfo(id) { return this.platforms[id] ? { platform: this.platforms[id] } : null; }
  companionFor(id, test) {
    for (const [o, d] of Object.entries(this.devices)) if (o !== id && d === this.devices[id] && this.states.has(o) && test(o, this.states.get(o))) return o;
    return null;
  }
}

test('outside temperature: never a car\'s, and only one reading now; its history from the weather service\'s own sensor', () => {
  const states = {
    'sensor.skoda_octavia_outside_temperature': { state: '11.5', attributes: { device_class: 'temperature', friendly_name: 'Škoda Octavia Outside Temperature' } },
    'sensor.garden_outside_temperature': { state: 'unavailable', attributes: { device_class: 'temperature' } },
    'weather.openweathermap': { state: 'cloudy', attributes: { temperature: 7.2 } },
    'sensor.openweathermap_feels_like_temperature': { state: '5', attributes: { device_class: 'temperature' } },
    'sensor.openweathermap_temperature': { state: '7.2', attributes: { device_class: 'temperature' } },
  };
  const ha = new Ha(states, { 'sensor.skoda_octavia_outside_temperature': 'myskoda' },
    { 'weather.openweathermap': 'owm', 'sensor.openweathermap_feels_like_temperature': 'owm', 'sensor.openweathermap_temperature': 'owm' });
  assert.equal(detectOutsideEntity(ha), 'weather.openweathermap');
  assert.equal(outsideHistoryEntity(ha, 'weather.openweathermap'), 'sensor.openweathermap_temperature');
  assert.equal(outsideHistoryEntity(ha, 'sensor.garden_outside_temperature'), 'sensor.garden_outside_temperature');
  // Met.no's weather entity has no temperature sensor of its own: another weather service's
  ha.states.set('weather.forecast_home', { entity_id: 'weather.forecast_home', state: 'cloudy', attributes: { temperature: 6 } });
  assert.equal(outsideHistoryEntity(ha, 'weather.forecast_home'), 'sensor.openweathermap_temperature');
  // a garden sensor that's reading: that one
  ha.states.get('sensor.garden_outside_temperature').state = '6.8';
  assert.equal(detectOutsideEntity(ha), 'sensor.garden_outside_temperature');
  // and a car's, by its name, even without the device list
  const ha2 = new Ha({ 'sensor.bmw_i5_outside_temperature': { state: '9', attributes: { device_class: 'temperature' } } });
  assert.equal(detectOutsideEntity(ha2), null);
});

test('the price: the Energy dashboard\'s, in pounds', () => {
  const ha = new Ha({ 'sensor.rate': { state: '0.079053', attributes: { unit_of_measurement: 'GBP/kWh' } }, 'sensor.p': { state: '7.9', attributes: { unit_of_measurement: 'p/kWh' } } });
  assert.equal(gasRate(ha, { priceEntity: 'sensor.rate' }), 0.079053);
  assert.equal(gasRate(ha, { priceEntity: 'sensor.p' }), 0.079);
  assert.equal(gasRate(ha, { priceNumber: 0.07 }), 0.07);
  assert.equal(gasRate(ha, null), null);
});
