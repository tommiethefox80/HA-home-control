// Time boxes: on a computer a box you type the time into (the Home Assistant app on a Mac crashed
// opening its own time picker from a lighting schedule); on a phone the browser's own.
// Run: sh dev/run.sh stop; rm -rf dev/data/*; sh dev/run.sh && node dev/seed.js && node dev/time-test.js
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const APP = 'http://localhost:8099/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (p) => (await fetch(`http://localhost:8099/api/${p}`)).json();
let passed = 0;
async function step(name, fn) { process.stdout.write(`- ${name} ... `); await fn(); passed++; console.log('ok'); }

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const errs = [];
async function page(mobile) {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.setViewport(mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 900 });
  return p;
}
const value = (p, sel) => p.$eval(sel, (e) => e.value);

try {
  // a new group with no schedule yet (as Tom's)
  await fetch('http://localhost:8099/api/lighting/groups', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Porch', devices: ['switch.garden_festoon_socket'] }) });
  const p = await page(false);

  await step('a computer: a lighting schedule\'s new change is a box ready to type the time into', async () => {
    await p.goto(APP + '#/lighting/schedules/porch', { waitUntil: 'load' });
    await p.waitForSelector('.days button');
    await (await p.$$('.days button'))[2].click();
    await p.waitForSelector('.add-btn');
    await p.click('.add-btn');
    await sleep(500);
    assert.equal(await p.$('.sheet input[type="time"]'), null, 'no browser time picker');
    assert.equal(await p.evaluate(() => document.activeElement?.hasAttribute('data-time-text')), true, 'ready to type');
    await p.keyboard.type('0730'); // (selected when it got focus: typing replaces it)
    assert.equal(await value(p, '.point input[data-time-text]'), '0730');
    await p.keyboard.press('Tab');
    await sleep(300);
    assert.equal(await value(p, '.point input[data-time-text]'), '07:30', 'tidied up');
  });

  await step('typing "22" means 22:00; the arrow keys move it 5 minutes (an hour with Shift); nonsense goes back', async () => {
    await p.click('.add-btn');
    await sleep(500);
    const box = async () => (await p.$$('.point input[data-time-text]')).pop();
    const b = await box();
    await b.click();
    await p.keyboard.type('22');
    await p.keyboard.press('Tab');
    await sleep(300);
    const times = async () => p.$$eval('.point input[data-time-text]', (xs) => xs.map((x) => x.value));
    assert.deepEqual(await times(), ['07:30', '22:00']);
    const last = await box();
    await last.click();
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('ArrowUp');
    assert.equal(await value(p, '.point:last-child input[data-time-text]'), '22:10');
    await p.keyboard.down('Shift'); await p.keyboard.press('ArrowDown'); await p.keyboard.up('Shift');
    assert.equal(await value(p, '.point:last-child input[data-time-text]'), '21:10');
    await last.click({ clickCount: 3 });
    await p.keyboard.type('99');
    await p.keyboard.press('Tab');
    await sleep(300);
    assert.deepEqual(await times(), ['07:30', '21:10'], 'not a time: back to what it was');
  });

  await step('saved as typed', async () => {
    await p.click('.sheet-foot .btn-primary');
    await sleep(1000);
    const s = await api('lighting/schedules');
    assert.deepEqual(s.schedules.porch[2].map((x) => x.time), ['07:30', '21:10']);
  });

  await step('Away\'s "Go off around" (saved when you leave the box), typed as "2245"', async () => {
    await p.goto(APP + '#/settings/presence', { waitUntil: 'load' });
    await p.waitForSelector('.home-field input[data-time-text]', { timeout: 15000 });
    const b = await p.$('.home-field input[data-time-text]');
    await b.click({ clickCount: 3 });
    await p.keyboard.type('2245');
    await p.keyboard.press('Enter');
    await sleep(1200);
    const h = await api('house');
    assert.equal(h.away.lighting.offTime, '22:45');
    // and as "23" (only made a time when you leave)
    await b.click({ clickCount: 3 });
    await p.keyboard.type('23');
    await p.keyboard.press('Tab');
    await sleep(1200);
    assert.equal((await api('house')).away.lighting.offTime, '23:00');
  });

  await step('a heating schedule\'s times too', async () => {
    const zid = (await api('state')).zones[0].id;
    await p.goto(APP + `#/schedules/${zid}`, { waitUntil: 'load' });
    await p.waitForSelector('.week-row', { timeout: 15000 });
    await p.click('.week-row');
    await p.waitForSelector('.point input[data-time-text]', { timeout: 15000 });
    const b = await p.$('.point input[data-time-text]');
    await b.click({ clickCount: 3 });
    await p.keyboard.type('0545');
    await p.keyboard.press('Tab');
    await sleep(300);
    assert.equal(await value(p, '.point input[data-time-text]'), '05:45');
  });

  await step('a phone: the browser\'s own time picker', async () => {
    const m = await page(true);
    await m.goto(APP + '#/lighting/schedules/porch', { waitUntil: 'load' });
    await m.waitForSelector('.days button');
    await (await m.$$('.days button'))[3].tap();
    await m.waitForSelector('.add-btn');
    await (await m.$('.add-btn')).tap();
    await sleep(500);
    assert.ok(await m.$('.point input[type="time"]'));
    assert.equal(await m.$('.point input[data-time-text]'), null);
    assert.notEqual(await m.evaluate(() => document.activeElement?.type), 'time', 'not opened by itself');
  });

  assert.deepEqual(errs, []);
} finally {
  await browser.close();
}
console.log(`\n${passed} time box checks passed`);
