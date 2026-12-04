// Live updates that survive a connection going quiet without closing (a phone or Mac asleep, the
// Home Assistant app in the background): a light switched off elsewhere shows on the Lights page
// once it's back in view, and within about a minute and a half anyway.
// A small proxy in front of the app can make the page's live connection go silent (nothing passed
// either way, and not closed), which is what sleeping does to it.
// Run: sh dev/run.sh stop; rm -rf dev/data/*; sh dev/run.sh && node dev/seed.js && node dev/live-test.js
import assert from 'node:assert/strict';
import net from 'node:net';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const PORT = 8097;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
async function step(name, fn) { process.stdout.write(`- ${name} ... `); await fn(); passed++; console.log('ok'); }
const human = (entity, on) => fetch('http://localhost:8124/human', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entity, on }) });

// the proxy: each connection passed straight through, until it's made to go silent
const pairs = new Set();
const proxy = net.createServer((c) => {
  const u = net.connect(8099, '127.0.0.1');
  const pair = { c, u, live: false, silent: false };
  pairs.add(pair);
  c.on('data', (d) => {
    if (!pair.live && /^GET \/api\/[a-z]+\/(events|live)\b/.test(d.toString('latin1', 0, 64))) pair.live = true;
    if (!pair.silent) u.write(d);
  });
  u.on('data', (d) => { if (!pair.silent) c.write(d); });
  const end = () => { pairs.delete(pair); c.destroy(); u.destroy(); };
  for (const s of [c, u]) { s.on('error', end); s.on('close', end); }
});
await new Promise((r) => proxy.listen(PORT, '127.0.0.1', r));
const silence = () => { let n = 0; for (const p of pairs) if (p.live && !p.silent) { p.silent = true; n++; } return n; };

const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const errs = [];
try {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.setViewport({ width: 1100, height: 900 });
  const office = () => p.evaluate(() => [...document.querySelectorAll('article')].map((a) => a.innerText).find((t) => /^Office/.test(t)) || '');
  // (the seed's own changes settled first: a change by hand just after the app's own looks like the light catching up)
  await sleep(20000);
  await p.goto(`http://localhost:${PORT}/#/lighting/lights`, { waitUntil: 'load' });
  await sleep(2500);

  await step('a light switched off elsewhere shows at once, while the connection\'s fine', async () => {
    assert.match(await office(), /100%/);
    await human('light.office_desk', false);
    await sleep(2000);
    assert.match(await office(), /\bOff\b/);
  });

  await step('the connection gone quiet (asleep): back into view, it catches up at once', async () => {
    assert.equal(silence(), 1, 'the page\'s live connection');
    await human('light.office_desk', true);
    await sleep(3000);
    assert.match(await office(), /\bOff\b/, 'nothing arrives (as when asleep)');
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await sleep(1500);
    assert.match(await office(), /100%/);
  });

  await step('and without coming back into view: within about a minute and a half (no ping for 70 s)', async () => {
    silence();
    await human('light.office_desk', false);
    const t0 = Date.now();
    let shown = false;
    while (Date.now() - t0 < 100000) {
      await sleep(2000);
      if (/\bOff\b/.test(await office())) { shown = true; break; }
    }
    assert.ok(shown, 'shown');
    const secs = Math.round((Date.now() - t0) / 1000);
    assert.ok(secs >= 40, `${secs} s: (not straight away: the connection was silent)`);
    process.stdout.write(`(${secs} s) `);
    // and live again: the next change shows at once
    await human('light.office_desk', true);
    await sleep(2000);
    assert.match(await office(), /100%/);
  });

  assert.deepEqual(errs, []);
} finally {
  await browser.close();
  proxy.close();
  for (const pr of pairs) { pr.c.destroy(); pr.u.destroy(); }
}
console.log(`\n${passed} live update checks passed`);
