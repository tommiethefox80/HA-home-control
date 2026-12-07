// Insights: gas this winter against last winter at the same temperatures (from a made-up year of
// gas and outside readings in the mock), and the thermometer check: a room going by its radiator
// valve, which reads 2° below a thermometer in the room (its own copy of the app, port 8095, with
// a week of comparisons already noted).
// Run: sh dev/run.sh stop; rm -rf dev/data/*; sh dev/run.sh && node dev/seed.js && node dev/insights-test.js
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const j = async (method, url, body, headers = {}) => {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${url}: ${d.error || r.status}`);
  return d;
};
const ha = (id, state, attributes) => j('POST', `http://localhost:8123/api/states/${id}`, { state, attributes }, { Authorization: 'Bearer dev' });
let passed = 0;
async function step(name, fn) { process.stdout.write(`- ${name} ... `); await fn(); passed++; console.log('ok'); }
const month = new Date().getMonth() + 1;
const inSeason = month >= 10 || month <= 4;

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const errs = [];
async function page(port) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.setViewport({ width: 1200, height: 1000 });
  await p.goto(`http://localhost:${port}/#/insights`, { waitUntil: 'load' });
  return p;
}
const text = (p, sel) => p.$eval(sel, (e) => e.innerText);
let app;
try {
  // ---- gas this winter (the app from dev/run.sh) ----
  await j('POST', 'http://localhost:8124/octopus', { on: true, history: true });
  await sleep(500);
  await j('PUT', 'http://localhost:8099/api/settings', { outsideEntity: 'sensor.weather_station_temperature' });

  await step('this winter against last winter at the same temperatures, from the Energy dashboard\'s gas meter', async () => {
    const g = await j('GET', 'http://localhost:8099/api/insights/gas?fresh=1');
    assert.equal(g.missing, null, JSON.stringify(g).slice(0, 300));
    assert.equal(g.base, 9, 'hot water and cooking: a summer day');
    assert.ok(Math.abs(g.model.b - 3.5) < 0.05, `${g.model.b} kWh a degree last winter`);
    assert.equal(g.sources.outside, 'sensor.weather_station_temperature');
    assert.ok(g.rate > 0.05 && g.rate < 0.07, 'the gas price');
    assert.ok(g.lastWinter.kWh > 3000);
    if (inSeason) {
      // 3.15 kWh a degree this winter against 3.5: about 8% less on heating days
      assert.ok(g.season.pct < -4 && g.season.pct > -12, `${g.season.pct}%`);
      assert.ok(g.season.cost > 0);
      if (g.season.days >= 28) assert.ok(g.weeks.length >= 4);
    } else {
      assert.equal(g.season, null);
    }
  });

  await step('Insights shows it: the winter so far, the weeks, and where the figures come from', async () => {
    const p = await page(8099);
    await p.waitForSelector('.gas-card', { timeout: 20000 });
    await p.waitForFunction(() => !/Going through/.test(document.querySelector('.gas-card')?.innerText || ''), { timeout: 20000 });
    const t = await text(p, '.gas-card');
    assert.match(t, /Hot water and cooking: about 9 kWh a day/);
    assert.match(t, /Last winter \(\d{4}–\d\d, October to April\)/);
    assert.match(t, /From sensor\.octopus_energy_gas_.*_current_accumulative_consumption_kwh and sensor\.weather_station_temperature, at \d\.\d\dp a kWh/);
    if (inSeason) {
      assert.match(t, /This winter so far \(since 1 Oct\)/);
      assert.match(t, /On its heating days, \d+% less than last winter at the same temperatures/);
      assert.ok(await p.$('.gas-card svg.week-bars'), 'the weeks chart');
      await p.evaluate(() => [...document.querySelectorAll('.gas-card button')].find((b) => /Show as table/.test(b.innerText)).click());
      await sleep(300);
      const rows = await p.$$eval('.gas-card table tbody tr', (r) => r.length);
      assert.ok(rows >= 4, `${rows} weeks`);
    }
    await p.close();
  });

  // ---- the thermometer check: its own copy of the app ----
  await ha('climate.kids_trv', 'heat', { friendly_name: 'Kids radiator', current_temperature: 19.5, temperature: 17, hvac_modes: ['heat', 'off'], min_temp: 5, max_temp: 30, target_temp_step: 0.5 });
  await ha('sensor.ivy_monitor_temperature', '21.6', { friendly_name: 'Ivy’s Monitor Temperature', device_class: 'temperature', unit_of_measurement: '°C' });
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'thermo-'));
  const now = Date.now();
  const samples = Array.from({ length: 80 }, (_, i) => [now - (80 - i) * 10 * 60000, -2.1 + (i % 3 - 1) * 0.1]);
  const flat = (temp) => Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [{ time: '00:00', temp }]]));
  fs.writeFileSync(path.join(DATA, 'house.json'), JSON.stringify({ modules: { heating: true, lighting: false, cameras: false, wifi: false, energy: false } }));
  fs.writeFileSync(path.join(DATA, 'heating.json'), JSON.stringify({
    version: 1, settings: {},
    zones: [{ id: 'kids', name: 'Ivy\'s Room', enabled: true, trvs: ['climate.kids_trv'], sensor: null, schedule: flat(18), stopEarlyMode: 'house' }],
    runtime: { mode: 'auto', overrides: {}, boiler: { on: false, lastSwitch: 0 }, learnRules: 2, thermo: { kids: { ref: 'sensor.ivy_monitor_temperature', samples } } },
  }));
  app = spawn('node', [path.join(HERE, '../server/src/index.js')], {
    env: { ...process.env, HA_URL: 'http://localhost:8123', HA_TOKEN: 'dev', DATA_DIR: DATA, PORT: '8095', HA_CONFIG_DIR: path.join(DATA, 'none'), MEDIA_DIR: path.join(DATA, 'media') },
    stdio: ['ignore', fs.openSync(path.join(DATA, 'app.log'), 'a'), fs.openSync(path.join(DATA, 'app.log'), 'a')],
  });
  for (let i = 0; i < 40; i++) { try { await fetch('http://localhost:8095/api/house'); break; } catch { await sleep(250); } }
  await sleep(2500);

  await step('a room going by its radiator valve, 2.1° below the thermometer in it: under Needs attention, with where to change it', async () => {
    const st = await j('GET', 'http://localhost:8095/api/state');
    const z = st.zones.find((x) => x.id === 'kids');
    assert.equal(z.thermoCheck.using, 'trvs');
    assert.equal(z.thermoCheck.offset, -2.1);
    const a = st.attention.find((x) => x.key === 'thermo-kids');
    assert.ok(a, JSON.stringify(st.attention));
    const p = await page(8095);
    await p.goto('http://localhost:8095/#/', { waitUntil: 'load' });
    await p.waitForSelector('.attention', { timeout: 15000 });
    const t = await text(p, '.attention');
    assert.match(t, /Ivy's Room goes by its radiator valve, which reads 2\.1° lower than Ivy’s Monitor Temperature when the radiator's off, so the room is kept about 2° warmer than its schedule/);
    const href = await p.$eval('.attention a.att-dismiss', (e) => e.getAttribute('href'));
    assert.equal(href, '#/settings/rooms/kids');
    // the room's own page says it too
    await p.evaluate(() => [...document.querySelectorAll('article.room')].find((e) => /Ivy's Room/.test(e.innerText))?.querySelector('.room-name')?.click());
    await sleep(800);
    assert.match(await p.evaluate(() => document.body.innerText), /The room goes by its radiator valve, which reads about 2\.1° lower than Ivy’s Monitor Temperature with the radiator off, so it's kept about 2° warmer than its schedule/);
    await p.close();
  });

  await step('Insights lists it; Dismiss hides it from Needs attention', async () => {
    const p = await page(8095);
    await p.waitForFunction(() => /Radiator valves against the room's thermometer/.test(document.body.innerText), { timeout: 15000 });
    const row = await p.evaluate(() => [...document.querySelectorAll('tr')].map((r) => r.innerText).find((t) => /Ivy's Room/.test(t) && /lower/.test(t)) || '');
    assert.match(row, /its radiator valves/);
    assert.match(row, /2\.1° lower/);
    await p.goto('http://localhost:8095/#/', { waitUntil: 'load' });
    await p.waitForSelector('.attention', { timeout: 15000 });
    await p.evaluate(() => [...document.querySelectorAll('.attention button')].find((b) => b.innerText === 'Dismiss').click());
    await sleep(1500);
    const st = await j('GET', 'http://localhost:8095/api/state');
    assert.equal(st.attention.filter((x) => x.key === 'thermo-kids').length, 0);
    assert.equal(await p.$('.attention'), null);
    await p.close();
  });

  assert.deepEqual(errs, []);
} finally {
  await browser.close();
  try { app?.kill(); } catch { /* gone */ }
  await j('POST', 'http://localhost:8124/octopus', { history: false }).catch(() => {});
}
console.log(`\n${passed} insights checks passed`);
