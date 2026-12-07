// Thermometer check: a room's radiator valves against a thermometer in the room, with the radiator
// off. A children's room (in a real house, 7 Dec) went by its TRV, which read about 2° below the room's own
// monitor whenever the radiator was off, so it was heated at night when it was already 2° warm.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { Engine } from '../../src/heating/engine.js';
import { Store } from '../../src/heating/store.js';
import { PredictionLog } from '../../src/heating/predictions.js';
import { findRoomThermometer, roomWords } from '../../src/heating/thermo.js';

const M = 60000; const H = 3600000;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const flat = (temp) => Object.fromEntries(DAYS.map((d) => [d, [{ time: '00:00', temp }]]));

class StubHa extends EventEmitter {
  constructor(states) {
    super();
    this.states = new Map(Object.entries(states).map(([id, s]) => [id, { entity_id: id, ...s }]));
    this.timeZone = 'UTC';
    this.connected = false;
  }
  get(id) { return this.states.get(id); }
  set(id, state) { this.states.set(id, { entity_id: id, ...this.states.get(id), ...state }); }
  callService() { return Promise.resolve(); }
  childLockFor() { return null; }
  companionFor() { return null; }
  entityInfo() { return null; }
}

// a real house, more or less
const STATES = {
  'weather.openweathermap': { state: 'cloudy', attributes: { temperature: 7 } },
  'sensor.openweathermap_temperature': { state: '7.2', attributes: { device_class: 'temperature', unit_of_measurement: '°C' } },
  'sensor.skoda_octavia_outside_temperature': { state: '9', attributes: { device_class: 'temperature', unit_of_measurement: '°C', friendly_name: 'Škoda Octavia Outside Temperature' } },
  'sensor.system_monitor_processor_temperature': { state: '47', attributes: { device_class: 'temperature', unit_of_measurement: '°C' } },
  'sensor.main_bedroom_current_temperature': { state: '19.7', attributes: { device_class: 'temperature', unit_of_measurement: '°C' } },
  'sensor.ivy_and_roses_temp_monitor_temperature': { state: '21.6', attributes: { device_class: 'temperature', unit_of_measurement: '°C', friendly_name: 'Ivy And Rose’s Temp Monitor Temperature' } },
  'climate.heating_ivy_and_roses_bedroom_thermostat': { state: 'heat', attributes: { current_temperature: 19.5, temperature: 17, friendly_name: 'Ivy And Roses Bedroom Thermostat' } },
  'climate.bedroom_ruby_bedroom_thermostat': { state: 'heat', attributes: { current_temperature: 19.4, temperature: 17, friendly_name: 'Ruby’s Bedroom Thermostat' } },
};

test('a thermometer that seems to be in the room, by name', () => {
  const ha = new StubHa(STATES);
  assert.deepEqual(roomWords('Ivy And Rose’s Temp Monitor Temperature'), ['ivy', 'rose']);
  assert.deepEqual(roomWords('Ivy & Rose Room'), ['ivy', 'rose']);
  const ha_ = { name: 'Ivy & Rose Room', trvs: ['climate.heating_ivy_and_roses_bedroom_thermostat'] };
  assert.equal(findRoomThermometer(ha, ha_), 'sensor.ivy_and_roses_temp_monitor_temperature');
  // nothing in Ruby's room (her TRV's own reading isn't a thermometer)
  assert.equal(findRoomThermometer(ha, { name: 'Ruby Room', trvs: ['climate.bedroom_ruby_bedroom_thermostat'] }), null);
  // one already another room's thermometer isn't offered
  assert.equal(findRoomThermometer(ha, ha_, { exclude: new Set(['sensor.ivy_and_roses_temp_monitor_temperature']) }), null);
  // not outside, a car, a computer or a radiator's own "current temperature"
  assert.equal(findRoomThermometer(ha, { name: 'Outside Octavia Processor', trvs: [] }), null);
  assert.equal(findRoomThermometer(ha, { name: 'Main Bedroom', trvs: [] }), null);
  // two as likely: neither
  ha.set('sensor.rose_desk_temperature', { state: '20', attributes: { device_class: 'temperature' } });
  ha.set('sensor.ivy_shelf_temperature', { state: '20', attributes: { device_class: 'temperature' } });
  assert.equal(findRoomThermometer(ha, { name: 'Ivy & Rose Room', trvs: [] }), 'sensor.ivy_and_roses_temp_monitor_temperature', 'the one with both names');
  assert.equal(findRoomThermometer(ha, { name: 'Rose Ivy', trvs: [] }), 'sensor.ivy_and_roses_temp_monitor_temperature');
  ha.states.delete('sensor.ivy_and_roses_temp_monitor_temperature');
  assert.equal(findRoomThermometer(ha, { name: 'Ivy & Rose Room', trvs: [] }), null);
});

const made = [];
function house({ sensor = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-thermo-'));
  const ha = new StubHa(STATES);
  const store = new Store(dir);
  store.data.zones = [{ id: 'kids', name: 'Ivy & Rose Room', enabled: true, trvs: ['climate.heating_ivy_and_roses_bedroom_thermostat'], sensor, schedule: flat(18), stopEarlyMode: 'house' }];
  const engine = new Engine(ha, store, () => {});
  engine.predictionLog = new PredictionLog(null);
  made.push({ engine, store });
  return { engine, ha, store };
}
test.beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 7, 18, 0) }));
test.afterEach(() => {
  mock.timers.reset();
  for (const { engine, store } of made.splice(0)) for (const t of [engine.tickTimer, engine.expiryTimer, store.logTimer, store.saveTimer, store.timer]) clearTimeout(t);
});

async function hours(engine, h) { for (let i = 0; i < h * 6; i++) { mock.timers.tick(10 * M); await engine.tick(); } }

test('a room going by its TRV that reads 2° below the room\'s monitor: told, with where to change it', async () => {
  const { engine, store } = house();
  await engine.tick();
  assert.equal(engine.views[0].current, 19.5, 'going by its TRV');
  // not straight away: once its radiator has been off for 45 minutes, and over half a day
  await hours(engine, 6);
  let v = engine.views[0];
  assert.equal(v.thermoCheck.using, 'trvs');
  assert.equal(v.thermoCheck.ref, 'sensor.ivy_and_roses_temp_monitor_temperature');
  assert.equal(v.thermoCheck.offset, null, 'not enough yet');
  assert.equal(engine.attention.filter((a) => a.key === 'thermo-kids').length, 0);
  await hours(engine, 8);
  v = engine.views[0];
  assert.equal(v.thermoCheck.offset, -2.1);
  assert.equal(v.thermoCheck.flagged, true);
  const a = engine.attention.find((x) => x.key === 'thermo-kids');
  assert.ok(a, JSON.stringify(engine.attention));
  assert.equal(a.text, 'Ivy & Rose Room goes by its radiator valve, which reads 2.1° lower than Ivy And Rose’s Temp Monitor Temperature when the radiator\'s off, so the room is kept about 2° warmer than its schedule. To go by Ivy And Rose’s Temp Monitor Temperature instead, choose it as the room\'s thermometer.');
  assert.equal(a.link, '#/settings/rooms/kids');
  assert.equal(a.dismiss, 'thermo/kids');
  // dismissed: gone, and stays gone
  engine.dismissThermo('kids');
  await hours(engine, 1);
  assert.equal(engine.attention.filter((x) => x.key === 'thermo-kids').length, 0);
  assert.match(store.log.map((l) => l.msg).join('\n'), /thermometer check dismissed/);
});

test('no difference noted while the radiator is on, or for 45 minutes after', async () => {
  const { engine, ha } = house();
  ha.set('climate.heating_ivy_and_roses_bedroom_thermostat', { attributes: { current_temperature: 17, temperature: 17 } });
  await hours(engine, 2); // calling the whole time (17 against 18)
  assert.equal(engine.views[0].calling, true);
  assert.equal(engine.rt.thermo?.kids?.samples?.length || 0, 0);
  ha.set('climate.heating_ivy_and_roses_bedroom_thermostat', { attributes: { current_temperature: 19.5, temperature: 17 } });
  await hours(engine, 0.5);
  assert.equal(engine.views[0].calling, false);
  assert.equal(engine.rt.thermo?.kids?.samples?.length || 0, 0, 'within 45 minutes of heating');
  await hours(engine, 1);
  assert.ok(engine.rt.thermo.kids.samples.length >= 4);
});

test('a room going by its monitor: the TRV\'s difference is allowed for if the monitor goes quiet', async () => {
  const { engine } = house({ sensor: 'sensor.ivy_and_roses_temp_monitor_temperature' });
  await engine.tick();
  assert.equal(engine.views[0].current, 21.6);
  await hours(engine, 14);
  const v = engine.views[0];
  assert.equal(v.thermoCheck.using, 'thermometer');
  assert.equal(v.thermoCheck.offset, -2.1);
  assert.equal(engine.attention.filter((x) => x.key === 'thermo-kids').length, 0, 'nothing to do: it goes by the monitor');
  // the monitor stops reporting: the TRV's 19.5, plus the 2.1 it usually reads low
  engine.rt.quiet = { kids: { since: Date.now(), heard: Date.now() - 2 * H, sensor: 'sensor.ivy_and_roses_temp_monitor_temperature', reason: 'long', value: 21.6 } };
  await engine.tick();
  assert.equal(engine.views[0].current, 21.6);
  assert.match(engine.views[0].warnings.join(' '), /going by the radiators, allowing for them reading 2\.1° low until it does/);
});
