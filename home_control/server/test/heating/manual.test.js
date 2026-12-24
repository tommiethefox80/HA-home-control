// Manual: the whole house, or one room, keeps what it's set to until someone changes it; back on
// Schedules, each room picks its schedule up at its next change.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { Engine } from '../../src/heating/engine.js';
import { Store } from '../../src/heating/store.js';
import { PredictionLog } from '../../src/heating/predictions.js';

const M = 60000;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const every = (points) => Object.fromEntries(DAYS.map((d) => [d, points]));

class StubHa extends EventEmitter {
  constructor(states) {
    super();
    this.states = new Map(Object.entries(states).map(([id, s]) => [id, { entity_id: id, ...s }]));
    this.timeZone = 'UTC';
    this.connected = true;
    this.calls = [];
  }
  get(id) { return this.states.get(id); }
  set(id, state) { this.states.set(id, { ...this.states.get(id), ...state }); }
  // the devices do what they're told
  callService(domain, service, data) {
    this.calls.push({ at: Date.now(), domain, service, data });
    const st = this.states.get(data.entity_id);
    if (st && service === 'set_temperature') this.set(data.entity_id, { attributes: { ...st.attributes, temperature: data.temperature } });
    return Promise.resolve();
  }
  childLockFor() { return null; }
  companionFor() { return null; }
  entityInfo() { return null; }
}

const made = [];
function house(rooms, settings = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-manual-'));
  const states = {
    'weather.home': { state: 'cloudy', attributes: { temperature: 7 } },
    'climate.heating': { state: 'heat', attributes: { current_temperature: 19, temperature: 7, hvac_modes: ['heat', 'off'] } },
  };
  for (const r of rooms) {
    states[`sensor.${r.id}`] = { state: String(r.temp), attributes: { device_class: 'temperature' } };
    states[`climate.${r.id}`] = { state: 'heat', attributes: { current_temperature: r.temp, temperature: 15, hvac_modes: ['heat', 'off'] } };
  }
  const ha = new StubHa(states);
  const store = new Store(dir);
  store.data.settings.boiler = { ...store.data.settings.boiler, entity: 'climate.heating', onTemp: 30, offTemp: 7, minOnMinutes: 1, minOffMinutes: 1 };
  Object.assign(store.data.settings, settings);
  store.data.zones = rooms.map((r) => ({ id: r.id, name: r.name, enabled: true, trvs: [`climate.${r.id}`], sensor: `sensor.${r.id}`, schedule: r.schedule, stopEarlyMode: 'house' }));
  store.data.runtime.learnRules = 2;
  const engine = new Engine(ha, store, () => {});
  engine.predictionLog = new PredictionLog(null);
  engine.model = { at: 1, houseK: 0.08, k: Object.fromEntries(rooms.map((r) => [r.id, 0.08])) };
  for (const r of rooms) engine.calling.set(r.id, false); // seen before (so starts and stops are noted)
  made.push({ engine, store });
  return { engine, ha, store };
}
const setTemp = (ha, id, t) => { ha.set(`sensor.${id}`, { state: String(t) }); };
const trvSets = (ha, id) => ha.calls.filter((c) => c.service === 'set_temperature' && c.data.entity_id === `climate.${id}`).map((c) => c.data.temperature);
const notes = (store) => store.log.map((l) => l.msg);
// a look, and the commands it sent (sent one after another, 0.4 s apart)
const look = async (engine) => { await engine.tick(); await engine.queue; };

test.beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 7, 10, 0, 0) })); // a Monday
test.afterEach(() => {
  mock.timers.reset();
  for (const { engine, store } of made.splice(0)) {
    for (const t of [engine.tickTimer, engine.expiryTimer, store.logTimer, store.saveTimer, store.timer]) clearTimeout(t);
  }
});


const HOURS = every([{ time: '00:00', temp: 17 }, { time: '07:00', temp: 21 }, { time: '22:00', temp: 17 }]);
const view = (engine, id) => engine.views.find((v) => v.id === id);
// someone turns the radiator's knob
const knob = (ha, id, t) => {
  const was = ha.get(`climate.${id}`);
  ha.set(`climate.${id}`, { attributes: { ...was.attributes, temperature: t }, context: { id: 'x' } });
  ha.emit('state', `climate.${id}`, ha.get(`climate.${id}`), was);
};
// the engine's own listeners (start() also sets its timers going: not those)
const listen = (engine) => {
  const [si, st] = [globalThis.setInterval, globalThis.setTimeout];
  globalThis.setInterval = () => 0;
  globalThis.setTimeout = (fn, ms, ...a) => (ms === 20000 ? 0 : st(fn, ms, ...a));
  try { engine.start(); } finally { globalThis.setInterval = si; globalThis.setTimeout = st; }
};
const at = (h, m = 0) => mock.timers.tick(Date.UTC(2026, 11, 7, h, m) - Date.now());

test('the house in Manual keeps each room where it is past its schedule, and a knob turned sets the new temperature', async () => {
  const { engine, ha, store } = house([{ id: 'lounge', name: 'Lounge', temp: 20, schedule: HOURS }, { id: 'bed', name: 'Bedroom', temp: 18, schedule: HOURS }]);
  listen(engine);
  engine.setOverride('bed', { temp: 19.5, untilNext: true, kind: 'hold' }); // held before Manual: kept
  await look(engine);
  engine.setMode('manual');
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'fixed');
  assert.equal(view(engine, 'lounge').target, 21);
  assert.equal(view(engine, 'bed').target, 19.5);
  at(22, 30); // past the 22:00 drop to 17°
  await look(engine);
  assert.equal(view(engine, 'lounge').target, 21);
  assert.equal(view(engine, 'bed').target, 19.5);
  knob(ha, 'lounge', 18.5);
  await look(engine);
  assert.equal(view(engine, 'lounge').target, 18.5);
  assert.equal(view(engine, 'lounge').source, 'fixed');
  mock.timers.tick(30 * 3600000); // well past any scheduled change
  await look(engine);
  assert.equal(view(engine, 'lounge').target, 18.5);
  assert.ok(store.log.some((l) => /Lounge: .*changed to 18.5° .*Manual keeps it there/.test(l.msg)));
});

test('back on Schedules, a room keeps its Manual temperature until its next change, then follows its schedule', async () => {
  const { engine } = house([{ id: 'lounge', name: 'Lounge', temp: 20, schedule: HOURS }]);
  engine.setMode('manual');
  engine.setOverride('lounge', { temp: 23, untilNext: true, kind: 'hold' }); // the app's stepper in Manual
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'fixed');
  assert.equal(view(engine, 'lounge').target, 23);
  at(15);
  engine.setMode('auto');
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'hold');
  assert.equal(view(engine, 'lounge').fromManual, true);
  assert.equal(view(engine, 'lounge').target, 23);
  at(22, 1);
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'schedule');
  assert.equal(view(engine, 'lounge').target, 17);
});

test('one room in Manual: the others follow their schedules, and Away comes first while it lasts', async () => {
  const { engine } = house([{ id: 'lounge', name: 'Lounge', temp: 20, schedule: HOURS }, { id: 'bed', name: 'Bedroom', temp: 18, schedule: HOURS }]);
  engine.setRoomManual('lounge', true);
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'fixed');
  assert.equal(view(engine, 'lounge').manualOwn, 'manual');
  assert.equal(view(engine, 'bed').source, 'schedule');
  at(22, 30);
  await look(engine);
  assert.equal(view(engine, 'lounge').target, 21);
  assert.equal(view(engine, 'bed').target, 17);
  engine.setMode('away');
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'away');
  engine.setMode('auto');
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'fixed'); // its own Manual outlasts the house's modes
  assert.equal(view(engine, 'lounge').target, 21);
  engine.setRoomManual('lounge', false);
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'hold'); // 21° until 07:00, then its schedule
  assert.equal(view(engine, 'lounge').target, 21);
  assert.equal(view(engine, 'lounge').manual, false);
});

test('the house in Manual with one room kept on its schedule; a boost in Manual ends back at the Manual temperature', async () => {
  const { engine } = house([{ id: 'lounge', name: 'Lounge', temp: 20, schedule: HOURS }, { id: 'bed', name: 'Bedroom', temp: 18, schedule: HOURS }]);
  engine.setMode('manual');
  engine.setRoomManual('bed', false);
  await look(engine);
  assert.equal(view(engine, 'bed').manualOwn, 'schedule');
  assert.equal(view(engine, 'bed').manual, false);
  engine.setOverride('lounge', { temp: 24, minutes: 30 });
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'boost');
  mock.timers.tick(31 * M);
  await look(engine);
  assert.equal(view(engine, 'lounge').source, 'fixed');
  assert.equal(view(engine, 'lounge').target, 21);
  at(22, 30);
  await look(engine);
  assert.equal(view(engine, 'bed').target, 17);
  engine.setMode('auto');
  assert.equal(engine.rt.roomMode.bed, undefined); // its "Schedule" only meant something while the house was in Manual
});
