// The boiler switching on and off for a minute at a time (found in a real house's log, 7 Dec):
// warming early stopping itself when a reading went up 0.1°, the radiators of the rooms it was
// heating being shut while the boiler ran its minimum, and Fire rooms together trying to join a
// room paused for an open window several times a second.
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-cycling-'));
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

test.beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 7, 5, 12, 23) })); // a Monday
test.afterEach(() => {
  mock.timers.reset();
  for (const { engine, store } of made.splice(0)) {
    for (const t of [engine.tickTimer, engine.expiryTimer, store.logTimer, store.saveTimer, store.timer]) clearTimeout(t);
  }
});

test('warming early carries on once it has started: a reading 0.1° higher doesn\'t stop it after a minute', async () => {
  // the Bathroom on 7 Dec: 15° overnight, 21° from 05:30; it warms about 2.8° an hour
  const { engine, ha, store } = house([{ id: 'bath', name: 'Bathroom', temp: 20.6, schedule: every([{ time: '00:00', temp: 15 }, { time: '05:30', temp: 21 }, { time: '21:30', temp: 15 }]) }]);
  store.data.runtime.warm = { bath: { rate: 2.8, samples: 6, gap: null, history: [] } };
  await look(engine);
  let v = engine.views[0];
  // 0.4° to go takes about 9 min, plus 10: so it starts with 18 min to go
  assert.equal(v.source, 'preheat');
  assert.equal(v.calling, true);
  assert.equal(engine.boilerView().on, true);
  // 8 s later its TRV warms a little as the valve opens: 0.3° to go would start with 16 min to go, which is later than now
  mock.timers.tick(8000);
  setTemp(ha, 'bath', 20.7);
  await look(engine);
  v = engine.views[0];
  assert.equal(v.source, 'preheat', 'still warming for 05:30');
  assert.equal(v.target, 21);
  assert.equal(v.calling, true, 'not stopped after a minute');
  // and a few minutes later, the valve isn't sent back and forth
  for (const t of [20.7, 20.6, 20.7, 20.8, 20.7]) { mock.timers.tick(M); setTemp(ha, 'bath', t); await look(engine); }
  assert.deepEqual(trvSets(ha, 'bath'), [21], 'set once, to 21°');
  assert.equal(engine.boilerView().on, true);
  // warm: it stops, ready for 05:30
  mock.timers.tick(M);
  setTemp(ha, 'bath', 21);
  await look(engine);
  v = engine.views[0];
  assert.equal(v.calling, false);
  assert.match(notes(store).find((m) => m.startsWith('Bathroom:')), /^Bathroom: warm enough at 21°, ready for 21° by 05:30, after \d+ min \(from 20\.6°\)$/);
  // and doesn't start again before 05:30 for a reading back at 20.8°
  mock.timers.tick(M);
  setTemp(ha, 'bath', 20.8);
  await look(engine);
  assert.equal(engine.views[0].calling, false);
  assert.equal(notes(store).filter((m) => m.startsWith('Bathroom: heating')).length, 1, 'one heat-up');
  assert.equal(notes(store).filter((m) => m.startsWith('Boiler ON')).length, 1, 'the boiler came on once');
});

test('warming early is still worked out afresh when the schedule changes, and ends at the rise', async () => {
  const { engine, ha, store } = house([{ id: 'bath', name: 'Bathroom', temp: 20.6, schedule: every([{ time: '00:00', temp: 15 }, { time: '05:30', temp: 21 }, { time: '21:30', temp: 15 }]) }]);
  store.data.runtime.warm = { bath: { rate: 2.8, samples: 6, gap: null, history: [] } };
  await look(engine);
  assert.equal(engine.views[0].source, 'preheat');
  // the rise moved to 06:30: it's not due yet, so it stops
  engine.zones[0].schedule = every([{ time: '00:00', temp: 15 }, { time: '06:30', temp: 21 }, { time: '21:30', temp: 15 }]);
  mock.timers.tick(8000);
  await look(engine);
  assert.equal(engine.views[0].source, 'schedule');
  assert.equal(engine.views[0].calling, false);
  // put back: warming again, and at 05:30 it's simply the schedule
  engine.zones[0].schedule = every([{ time: '00:00', temp: 15 }, { time: '05:30', temp: 21 }, { time: '21:30', temp: 15 }]);
  setTemp(ha, 'bath', 20.4);
  mock.timers.tick(M);
  await look(engine);
  assert.equal(engine.views[0].source, 'preheat');
  mock.timers.setTime(Date.UTC(2026, 11, 7, 5, 30, 5));
  await look(engine);
  assert.equal(engine.views[0].source, 'schedule');
  assert.equal(engine.views[0].target, 21);
});

test('while the boiler runs its minimum, the radiators of the rooms it was heating stay open', async () => {
  const { engine, ha } = house([
    { id: 'bed', name: 'Bedroom', temp: 19.4, schedule: every([{ time: '00:00', temp: 20 }]) },
    { id: 'study', name: 'Study', temp: 21, schedule: every([{ time: '00:00', temp: 20 }]) },
  ], { stopEarly: 0.4 });
  engine.s.boiler.minOnMinutes = 5;
  await look(engine);
  assert.equal(engine.views.find((v) => v.id === 'bed').calling, true);
  assert.equal(engine.boilerView().on, true);
  assert.deepEqual(trvSets(ha, 'bed'), [20]);
  // a minute later it's warm enough (stops 0.4° early): the boiler carries on for its 5 minutes
  mock.timers.tick(M);
  setTemp(ha, 'bed', 19.7);
  await look(engine);
  assert.equal(engine.views.find((v) => v.id === 'bed').calling, false);
  assert.equal(engine.boilerView().on, true, 'runs at least 5 minutes');
  assert.deepEqual(trvSets(ha, 'bed'), [20], 'its radiator stays open while the boiler runs, so the heat goes into the room');
  assert.ok(!trvSets(ha, 'study').some((t) => t >= 20), 'a room it wasn\'t heating stays shut');
  // the 5 minutes up: the boiler rests and the valve goes down to where it stops
  mock.timers.tick(4 * M + 5000);
  await look(engine);
  assert.equal(engine.boilerView().on, false);
  assert.deepEqual(trvSets(ha, 'bed'), [20, 19.5]);
});

test('Fire rooms together leaves a room paused for an open window alone (it tried to join it several times a second)', async () => {
  // as the Back Room on 29 Nov: paused for an open window, and due to start warming early for its
  // next rise soon after the pause ends, while the boiler ran for the Lounge
  const { engine, store } = house([
    { id: 'lounge', name: 'Lounge', temp: 17, schedule: every([{ time: '00:00', temp: 20 }]) },
    { id: 'back', name: 'Back Room', temp: 18.1, schedule: every([{ time: '00:00', temp: 15 }, { time: '05:45', temp: 19 }, { time: '21:30', temp: 15 }]) },
  ], { together: { enabled: true, minutes: 30 } });
  store.data.runtime.warm = { back: { rate: 5.4, samples: 6, gap: null, history: [] } };
  engine.rt.windowPause = { back: { until: Date.now() + 20 * M, at: Date.now() } };
  for (let i = 0; i < 6; i++) { await look(engine); mock.timers.tick(300); }
  const joins = notes(store).filter((m) => m.startsWith('Back Room: heating now with'));
  assert.ok(joins.length <= 1, `${joins.length} joins:\n${notes(store).join('\n')}`);
  assert.equal(joins.length, 0, 'not while its window is open');
  assert.equal(engine.views.find((v) => v.id === 'back').calling, false);
});

test('Fire rooms together: a join that doesn\'t take isn\'t tried again for ten minutes', async () => {
  const { engine, store } = house([
    { id: 'lounge', name: 'Lounge', temp: 17, schedule: every([{ time: '00:00', temp: 20 }]) },
    { id: 'bed', name: 'Bedroom', temp: 19.78, schedule: every([{ time: '00:00', temp: 20 }]) },
    { id: 'study', name: 'Study', temp: 20.5, schedule: every([{ time: '00:00', temp: 20 }]) },
  ], { together: { enabled: true, minutes: 30 } });
  // a join that lapses without the room starting is remembered
  engine.joined.study = { at: Date.now(), with: ['Lounge'], reason: 'cooling', target: 20 };
  // (and the bedroom was just missed)
  engine.joinMissed.bed = Date.now();
  await look(engine);
  assert.equal(engine.joined.study, undefined);
  assert.ok(engine.joinMissed?.study, 'remembered');
  // a room just missed isn't asked again straight away
  for (let i = 0; i < 4; i++) { mock.timers.tick(300); await look(engine); }
  assert.equal(notes(store).filter((m) => m.startsWith('Bedroom: heating now with')).length, 0);
  assert.equal(engine.views.find((v) => v.id === 'bed').calling, false);
  // ten minutes on, it can be
  mock.timers.tick(10 * M);
  await look(engine);
  await look(engine);
  assert.equal(notes(store).filter((m) => m.startsWith('Bedroom: heating now with')).length, 1);
  assert.equal(engine.views.find((v) => v.id === 'bed').calling, true);
});
