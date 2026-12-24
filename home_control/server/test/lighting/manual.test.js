// Manual for lighting: the whole house, or one group, left as it is until someone changes it; back
// on Schedules, each group picks its schedule up at its next change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { Engine } from '../../src/lighting/engine.js';
import { Store } from '../../src/lighting/store.js';

const quiet = { info() {}, warn() {} };
class StubHa extends EventEmitter {
  constructor() { super(); this.states = new Map(); this.timeZone = 'UTC'; this.connected = false; }
  get(id) { return this.states.get(id); }
  callService() { return Promise.resolve(); }
  send() { return Promise.reject(new Error('no')); }
}
const week = (points) => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, points]));
const EVENING = week([{ time: '18:00', on: true, brightness: 70 }, { time: '23:00', on: false }]);

function house() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-lmanual-'));
  const store = new Store(dir, quiet);
  let now = Date.UTC(2026, 11, 7, 19, 0); // a Monday evening: the lights are scheduled on
  const engine = new Engine({ ha: new StubHa(), store, log: quiet, now: () => now });
  const { group: lounge } = engine.saveGroup({ name: 'Lounge', devices: ['light.lounge'] });
  const { group: hall } = engine.saveGroup({ name: 'Hall', devices: ['light.hall'] });
  engine.setSchedule(lounge.id, EVENING);
  engine.setSchedule(hall.id, EVENING);
  // the lights as Home Assistant reports them: both on at 70%, as scheduled
  for (const id of ['light.lounge', 'light.hall']) engine.states.set(id, { entity_id: id, state: 'on', attributes: { brightness: 179, supported_color_modes: ['brightness'] } });
  return { engine, store, lounge, hall, at: (h, m = 0) => { now = Date.UTC(2026, 11, 7, h, m); } };
}

test('the house in Manual: nothing switched by schedule; back on Schedules, left as it is until the next change', () => {
  const { engine, lounge, hall, at } = house();
  assert.equal(engine.groupTarget(lounge).source, 'schedule');
  engine.setMode('manual');
  const t = engine.groupTarget(lounge);
  assert.equal(t.source, 'manual');
  assert.equal(t.level, null); // hands off
  assert.equal(engine.overrideEnd(lounge), null); // a change made in Manual lasts until changed again
  engine.setGroup(lounge.id, { brightness: 30 });
  assert.equal(engine.data.overrides[lounge.id].until, null);
  engine.states.set('light.lounge', { entity_id: 'light.lounge', state: 'on', attributes: { brightness: 77, supported_color_modes: ['brightness'] } });
  at(23, 30); // past the scheduled off
  assert.equal(engine.groupTarget(lounge).level.brightness, 30);
  assert.equal(engine.groupTarget(hall).source, 'manual');
  engine.setMode('schedule');
  // Lounge (at 30%, the schedule now says off) is left as it is until 18:00 tomorrow
  const ov = engine.data.overrides[lounge.id];
  assert.equal(ov?.type, 'leave');
  assert.equal(ov.until, Date.UTC(2026, 11, 8, 18, 0));
  assert.equal(engine.groupTarget(lounge).source, 'override');
});

test('one group in Manual; the house in Manual with one group kept on its schedule', () => {
  const { engine, store, lounge, hall } = house();
  engine.setGroupManual(lounge.id, true);
  assert.equal(engine.groupTarget(lounge).source, 'manual');
  assert.equal(engine.groupTarget(hall).source, 'schedule');
  engine.setMode('away');
  assert.equal(engine.groupTarget(lounge).source, 'away'); // Away comes first
  engine.setMode('schedule');
  assert.equal(engine.groupTarget(lounge).source, 'manual'); // its own Manual outlasts the house's modes
  engine.setGroupManual(lounge.id, false);
  assert.equal(engine.isManual(lounge), false);
  engine.setMode('manual');
  engine.setGroupManual(hall.id, false);
  assert.equal(store.data.groupMode[hall.id], 'schedule');
  assert.equal(engine.groupTarget(hall).source, 'schedule');
  assert.equal(engine.groupTarget(lounge).source, 'manual');
  engine.setMode('schedule');
  assert.equal(store.data.groupMode[hall.id], undefined);
  const snap = engine.snapshot().groups.find((g) => g.id === lounge.id);
  assert.equal(snap.manual, false);
});
