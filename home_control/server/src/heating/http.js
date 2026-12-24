// Heating: API routes and live updates. Same URLs and behaviour as the standalone Heating Control
// app (/api/state, /api/events, /api/zones/…), so the heating screens are unchanged.
import fs from 'node:fs';
import path from 'node:path';
import { HaClient } from './ha.js';
import { Store } from './store.js';
import { Engine } from './engine.js';
import { TargetLog, CallLog, buildToday, detectCostEntity, detectOutsideEntity, readOutside } from './history.js';
import { DailyLog, buildInsights } from './insights.js';
import { buildRoomStats } from './roomstats.js';
import { PredictionLog } from './predictions.js';
import { HeatLossWatch } from './heatloss.js';
import { LongLog, buildHistory } from './longlog.js';
import { findHumidity, isHumiditySensor } from './humidity.js';
import { loadGasReport } from './gas.js';

export function createHeating({ client, dataDir, log, lightingSummary = () => null, restBase = null, token = null }) {
  const store = new Store(dataDir);
  const ha = new HaClient({ client, log, restBase, token });
  const engine = new Engine(ha, store, log);
  engine.targetLog = new TargetLog(dataDir);
  engine.dailyLog = new DailyLog(dataDir);
  engine.callLog = new CallLog(dataDir);
  engine.predictionLog = new PredictionLog(dataDir);
  engine.heatLoss = new HeatLossWatch(dataDir);
  // how long each of the app's own logs is kept (Settings → History)
  const keep = (k, d) => () => store.data.settings.retention?.[k] ?? d;
  engine.targetLog.keepDays = keep('detailDays', 7);
  engine.callLog.keepDays = keep('detailDays', 7);
  engine.dailyLog.keepDays = keep('dailyDays', 400);
  engine.longLog = new LongLog(dataDir);
  engine.longLog.keepDays = keep('dailyDays', 400);
  store.pruneLog();
  let insightsCache = { at: 0, data: null };
  let roomStatsCache = { at: 0, data: null };
  let todayCache = { at: 0, hours: 0, data: null };
  let historyCache = { at: 0, key: '', data: null };
  let gasCache = { at: 0, data: null };

  function extras() {
    const s = store.data.settings;
    const outsideId = s.outsideEntity || detectOutsideEntity(ha);
    const costId = s.costEntity || detectCostEntity(ha);
    const c = costId && ha.get(costId);
    const cv = c ? parseFloat(c.state) : NaN;
    return {
      outside: outsideId ? { entity: outsideId, auto: !s.outsideEntity, now: readOutside(ha, outsideId) } : null,
      // Octopus's "previous" cost sensor (no Home Mini) is the last full day's, not today's
      cost: costId ? (/previous_accumulative/.test(costId)
        ? { entity: costId, auto: !s.costEntity, today: null, lastDay: Number.isFinite(cv) ? cv : null, unit: c?.attributes?.unit_of_measurement || 'GBP' }
        : { entity: costId, auto: !s.costEntity, today: Number.isFinite(cv) ? cv : null, unit: c?.attributes?.unit_of_measurement || 'GBP' }) : null,
    };
  }

  function snapshot() {
    const { settings, zones, runtime } = store.data;
    const entries = store.log;
    return {
      haConnected: ha.connected,
      timeZone: ha.timeZone,
      now: Date.now(),
      mode: runtime.mode,
      houseBoost: runtime.houseBoost && runtime.houseBoost.until > Date.now() && Object.values(runtime.overrides).some((o) => o?.group === 'house') ? runtime.houseBoost : null,
      awayUntil: runtime.awayUntil,
      awayBack: runtime.mode === 'away' ? runtime.awayBack || null : null,
      boiler: engine.boilerView(),
      zones: engine.views,
      schedules: Object.fromEntries(zones.map((z) => [z.id, z.schedule])),
      zoneConfig: zones.map(({ schedule, ...z }) => z),
      settings,
      extras: extras(),
      attention: engine.attention,
      // schedule changes suggested from changes made by hand (patterns.js), and ones made recently
      learn: engine.learnView ? engine.learnView() : null,
      presence: store.data.settings.presence?.enabled ? { people: engine.presenceView(), auto: !!runtime.presenceAway } : null,
      lighting: lightingSummary(),
      log: entries.slice(0, 60),
      logTotal: entries.length,
    };
  }

  // ---- live updates over Server-Sent Events ----
  const clients = new Set();
  let pushTimer = null;
  const push = () => {
    if (pushTimer) return;
    pushTimer = setTimeout(() => {
      pushTimer = null;
      const body = `data: ${JSON.stringify(snapshot())}\n\n`;
      for (const res of clients) res.write(body);
    }, 300);
  };
  engine.on('change', push);
  // heartbeat as a named event (comments are invisible to EventSource), so the GUI can spot a dead stream
  setInterval(() => { for (const res of clients) res.write('event: ping\ndata: 1\n\n'); }, 25000);

  const json = (res, code, body) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  const readBody = (req) => new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } });
  });

  function entityList() {
    const out = [];
    for (const s of ha.states.values()) {
      const [domain] = s.entity_id.split('.');
      const a = s.attributes || {};
      const isTempSensor = domain === 'sensor' && a.device_class === 'temperature';
      const isHumid = !isTempSensor && isHumiditySensor(s.entity_id, s);
      const isMoney = domain === 'sensor' && (a.device_class === 'monetary' || /^(GBP|£|EUR|€|USD|\$)$/.test(a.unit_of_measurement || ''));
      if (domain === 'climate' || isTempSensor || isHumid || isMoney || domain === 'weather' || domain === 'switch' || domain === 'input_boolean') {
        out.push({
          entity_id: s.entity_id, domain, name: a.friendly_name || s.entity_id, state: s.state,
          kind: isTempSensor ? 'temperature' : isHumid ? 'humidity' : isMoney ? 'money' : domain, unit: a.unit_of_measurement || null,
          // a thermometer's own humidity sensor (on the same device), for the room editor
          ...(isTempSensor ? { humidity: findHumidity(ha, s.entity_id) } : {}),
          current: a.current_temperature ?? (isTempSensor ? s.state : undefined),
          integration: a.attribution || null,
        });
      }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Handle a heating request. Returns false if the path isn't a heating route. */
  async function handle(req, res, url, p) {
    try {
      if (p === '/api/state' && req.method === 'GET') return json(res, 200, snapshot()), true;
      if (p === '/api/entities' && req.method === 'GET') return json(res, 200, entityList()), true;
      if (p === '/api/notify-targets' && req.method === 'GET') {
        let list = [];
        try {
          const services = await ha.send({ type: 'get_services' });
          list = Object.keys(services.notify || {})
            .filter((n) => !['send_message', 'persistent_notification'].includes(n))
            .map((n) => {
              const raw = n.replace(/^mobile_app_/, '').replace(/_s_/g, "'s_").replace(/_/g, ' ');
              return { service: `notify.${n}`, name: raw.charAt(0).toUpperCase() + raw.slice(1), mobile: n.startsWith('mobile_app_') };
            })
            .sort((a, b) => (b.mobile - a.mobile) || a.name.localeCompare(b.name));
        } catch { /* fall back to typing it */ }
        return json(res, 200, list), true;
      }
      if (p === '/api/people' && req.method === 'GET') return json(res, 200, engine.presenceView(true)), true;
      // how each room warms, loses and holds heat: a week of history, so kept for 20 minutes
      if (p === '/api/insights/rooms' && req.method === 'GET') {
        if (!roomStatsCache.data || Date.now() - roomStatsCache.at > 20 * 60000 || url.searchParams.has('fresh')) await refreshModel();
        return json(res, 200, roomStatsCache.data), true;
      }
      // how good the predictions of each room's next heat have been
      if (p === '/api/insights/predictions' && req.method === 'GET') {
        return json(res, 200, engine.predictionLog.summary(store.data.zones.filter((z) => z.enabled).map((z) => ({ id: z.id, name: z.name })))), true;
      }
      // gas and cost: this winter against last winter at the same temperatures (a year of statistics, so kept for 30 minutes)
      if (p === '/api/insights/gas' && req.method === 'GET') {
        if (!gasCache.data || Date.now() - gasCache.at > 30 * 60000 || url.searchParams.has('fresh')) {
          try { gasCache = { at: Date.now(), data: await loadGasReport(engine) }; }
          catch (e) { return json(res, 200, { error: `Couldn't read the gas figures from Home Assistant: ${e.message}` }), true; }
        }
        return json(res, 200, gasCache.data), true;
      }
      if (p === '/api/insights' && req.method === 'GET') {
        if (!insightsCache.data || Date.now() - insightsCache.at > 5 * 60000 || url.searchParams.has('fresh')) {
          insightsCache = { at: Date.now(), data: await buildInsights(engine, { days: 30 }) };
        }
        return json(res, 200, insightsCache.data), true;
      }
      if (p === '/api/log' && req.method === 'GET') {
        const before = Number(url.searchParams.get('before')) || Date.now();
        const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 100));
        return json(res, 200, { entries: store.logBefore(before, limit), total: store.log.length }), true;
      }
      if (p === '/api/storage' && req.method === 'GET') {
        const files = ['heating.json', 'activity.json', 'daily.json', 'history.json', 'targets.json', 'calls.json', 'lighting.json'].map((name) => {
          try { return { name, bytes: fs.statSync(path.join(dataDir, name)).size }; } catch { return { name, bytes: 0 }; }
        });
        const days = Object.keys(engine.dailyLog.days || {}).sort();
        return json(res, 200, {
          files,
          activity: { entries: store.log.length, oldest: store.log[store.log.length - 1]?.at ?? null },
          daily: { days: days.length, oldest: days[0] || null },
        }), true;
      }
      // the History chart: ?hours=N (the last N hours), or ?from=&to= (epoch ms)
      if (p === '/api/history' && req.method === 'GET') {
        const nowMs = Date.now();
        const hours = Number(url.searchParams.get('hours'));
        let from = Number(url.searchParams.get('from'));
        let to = Number(url.searchParams.get('to')) || nowMs;
        if (Number.isFinite(hours) && hours > 0) { to = nowMs; from = nowMs - Math.min(hours, 24 * 1100) * 3600000; }
        if (!Number.isFinite(from) || from <= 0) return json(res, 400, { error: 'Choose a start time' }), true;
        to = Math.min(to, nowMs);
        if (!(to > from)) return json(res, 400, { error: 'Choose a start before the end' }), true;
        // (the same range asked for within a minute: from the last answer)
        const key = `${Math.round(from / 60000)}|${Math.round(to / 60000)}|${engine.longLog.rev || 0}`; // (and again once filled in)
        if (historyCache.key !== key || nowMs - historyCache.at > 60000 || url.searchParams.has('fresh')) {
          historyCache = { at: nowMs, key, data: await buildHistory(engine, { from, to }) };
        }
        return json(res, historyCache.data?.error ? 502 : 200, historyCache.data), true;
      }
      if (p === '/api/today' && req.method === 'GET') {
        const hours = Math.min(48, Math.max(6, Number(url.searchParams.get('hours')) || 24));
        if (!todayCache.data || Date.now() - todayCache.at > 60000 || todayCache.hours !== hours || url.searchParams.has('fresh')) {
          todayCache = { at: Date.now(), hours, data: await buildToday(engine, { hours }) };
        }
        return json(res, 200, todayCache.data), true;
      }
      if (p === '/api/events' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive', 'x-accel-buffering': 'no' });
        res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return true;
      }

      let m;
      const route = (method, re) => req.method === method && (m = typeof re === 'string' ? (p === re ? [] : null) : p.match(re));
      const known = route('POST', '/api/mode') || route('PUT', '/api/settings') || route('POST', '/api/zones')
        || route('PUT', /^\/api\/zones\/([\w-]+)$/) || route('DELETE', /^\/api\/zones\/([\w-]+)$/)
        || route('PUT', /^\/api\/zones\/([\w-]+)\/schedule$/) || route('POST', /^\/api\/zones\/([\w-]+)\/override$/)
        || route('DELETE', /^\/api\/zones\/([\w-]+)\/override$/) || route('DELETE', /^\/api\/zones\/([\w-]+)\/learn$/)
        || route('POST', /^\/api\/zones\/([\w-]+)\/manual$/)
        || route('DELETE', /^\/api\/zones\/([\w-]+)\/window$/) || route('POST', '/api/boost') || route('DELETE', '/api/boost')
        || route('POST', '/api/notify/test') || route('POST', '/api/childlock') || route('POST', /^\/api\/heatloss\/([\w-]+)\/dismiss$/) || route('POST', /^\/api\/thermo\/([\w-]+)\/dismiss$/);
      if (!known) return false;
      if (engine.disabled && (/^\/api\/(mode|boost|childlock|notify\/test)$/.test(p) || /\/(override|manual)$/.test(p))) {
        return json(res, 409, { error: 'Heating is turned off in Home Control\'s settings.' }), true;
      }

      const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : {};
      if (p === '/api/mode' && req.method === 'POST') engine.setMode(body.mode, body.until);
      else if (p === '/api/settings' && req.method === 'PUT') engine.updateSettings(body);
      else if (p === '/api/zones' && req.method === 'POST') { const z = engine.upsertZone(body); await engine.tick(); return json(res, 200, { id: z.id, state: snapshot() }), true; }
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)$/)) && req.method === 'PUT') engine.upsertZone({ ...body, id: m[1] });
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)$/)) && req.method === 'DELETE') engine.deleteZone(m[1]);
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)\/schedule$/)) && req.method === 'PUT') engine.setSchedule(m[1], body);
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)\/override$/)) && req.method === 'POST') engine.setOverride(m[1], body);
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)\/override$/)) && req.method === 'DELETE') engine.clearOverride(m[1]);
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)\/manual$/)) && req.method === 'POST') engine.setRoomManual(m[1], !!body.on);
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)\/learn$/)) && req.method === 'DELETE') engine.resetLearning(m[1]);
      else if ((m = p.match(/^\/api\/zones\/([\w-]+)\/window$/)) && req.method === 'DELETE') engine.resumeWindow(m[1]);
      else if (p === '/api/boost' && req.method === 'POST') engine.boostHouse(body);
      else if (p === '/api/boost' && req.method === 'DELETE') engine.stopHouseBoost();
      else if ((m = p.match(/^\/api\/heatloss\/([\w-]+)\/dismiss$/)) && req.method === 'POST') engine.dismissHeatLoss(m[1]);
      else if ((m = p.match(/^\/api\/thermo\/([\w-]+)\/dismiss$/)) && req.method === 'POST') engine.dismissThermo(m[1]);
      else if (p === '/api/notify/test' && req.method === 'POST') engine.sendTestAlert(String(body.which));
      else if (p === '/api/childlock' && req.method === 'POST') await engine.setChildLock(body.all ? 'all' : [String(body.entity_id || '')], !!body.on);

      await engine.tick();
      json(res, 200, snapshot());
      return true;
    } catch (e) {
      json(res, 400, { error: e.message });
      return true;
    }
  }

  // How fast each room loses heat (from a week of history) and the weather forecast: what the
  // engine predicts each room's next heat from. Every half hour, and every two minutes until the
  // first works (Home Assistant may still be starting).
  async function refreshModel() {
    const data = await buildRoomStats(engine, { days: 7, windEntity: forecastEntity() }).catch((e) => ({ error: e.message }));
    if (data && !data.error) {
      engine.model = { at: Date.now(), houseK: data.houseK, k: Object.fromEntries(data.rooms.filter((r) => r.loss?.k != null).map((r) => [r.id, r.loss.k])) };
      // is any room losing heat faster than usual?
      // (Away, and the two days after, aren't the house's usual: modelog.js)
      const skip = engine.unusualDays(60);
      engine.heatLoss.update(data, Date.now(), { skip });
      const enabled = store.data.zones.filter((z) => z.enabled);
      const { alerts, normal, colder = [] } = engine.heatLoss.check(enabled.map((z) => z.id), { percent: store.data.settings.heatLoss?.percent ?? 40, tz: ha.timeZone || 'UTC', skip });
      for (const a of alerts) engine.heatLossAlert(a.id, a.percent);
      for (const id of normal) { const z = enabled.find((x) => x.id === id); if (z) engine.note(`${z.name}: losing heat at its usual rate again`); }
      for (const id of colder) { const z = enabled.find((x) => x.id === id); if (z) engine.note(`${z.name}: no longer flagged as losing heat faster; it's colder than any day it has to compare with, so it's learning its cold-weather usual first`); }
      for (const r of data.rooms) {
        r.lossTrend = engine.heatLoss.view(r.id);
        r.correction = engine.predictionLog.scaleFor(r.id);
      }
      engine.requestTick();
    }
    roomStatsCache = { at: Date.now(), data };
    return data;
  }
  function forecastEntity() {
    const s = store.data.settings;
    if (s.outsideEntity?.startsWith('weather.')) return s.outsideEntity;
    const auto = detectOutsideEntity(ha);
    if (auto?.startsWith('weather.')) return auto;
    for (const st of ha.states.values()) if (st.entity_id.startsWith('weather.') && st.attributes?.temperature != null) return st.entity_id;
    return null;
  }
  async function refreshForecast() {
    const id = forecastEntity();
    if (!id) { engine.outsideForecast = null; return; }
    for (const type of ['hourly', 'twice_daily']) {
      try {
        const r = await ha.send({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type }, target: { entity_id: id }, return_response: true }, 20000);
        const list = (r?.response?.[id]?.forecast || [])
          .map((f) => ({ t: Date.parse(f.datetime), temp: Number(f.temperature) }))
          .filter((f) => Number.isFinite(f.t) && Number.isFinite(f.temp));
        if (list.length) { engine.outsideForecast = list; engine.outsideForecastAt = Date.now(); engine.requestTick(); return; }
      } catch { /* this weather entity doesn't give that kind of forecast */ }
    }
  }
  let modelTimer = null;
  async function modelLoop() {
    if (!engine.disabled && ha.connected) {
      await refreshModel().catch(() => {});
      await refreshForecast().catch(() => {});
    }
    modelTimer = setTimeout(modelLoop, engine.model ? 30 * 60000 : 2 * 60000);
    modelTimer.unref?.();
  }

  function start() {
    engine.start();
    modelTimer = setTimeout(modelLoop, 8000);
    // the History chart's half-hourly figures: fill in from Home Assistant's history what wasn't
    // kept (the first time, the last 10 days; after a restart, the time the app was stopped)
    let tries = 0;
    const fillNow = async () => {
      if (!ha.connected) { if (++tries < 20) setTimeout(fillNow, 30000).unref?.(); return; } // Home Assistant still starting
      const last = engine.longLog.lastAt();
      const from = Math.max(Date.now() - 10 * 86400000, last != null ? last + 30 * 60000 : 0);
      try {
        const n = await engine.longLog.fillFromHistory(engine, { from });
        if (n) log(`History: filled in ${n} half hours from Home Assistant's history`);
      } catch (e) { log(`History: couldn't fill in from Home Assistant: ${e.message}`); }
    };
    setTimeout(fillNow, Number(process.env.HC_HISTORY_FILL_MS) || 60000).unref?.();
    modelTimer.unref?.();
  }

  async function shutdown() {
    try { store.flush(); } catch {}
    try { store.flushLog(); } catch {}
    try { engine.targetLog.flush(); } catch {}
    try { engine.dailyLog.flush(); } catch {}
    try { engine.longLog.flush(); } catch {}
    try { engine.callLog.flush(); } catch {}
    try { engine.predictionLog.flush(); } catch {}
    try { await engine.handBack(); } catch {}
  }

  // Today's boiler run time and starts, worked out from Home Assistant's history like the app's
  // "Boiler today" card. Kept for two minutes, as it's a history query.
  // Worked out again sooner when the boiler starts or stops, or a different boiler is chosen.
  let boilerCache = { at: 0, key: null, data: null };
  async function boilerToday(fresh = false) {
    const key = `${store.data.settings.boiler?.entity || ''}|${store.data.runtime.boiler?.on ? 1 : 0}`;
    if (fresh || !boilerCache.data || boilerCache.key !== key || Date.now() - boilerCache.at > 120000) {
      try {
        const d = await buildToday(engine, { hours: 24 });
        boilerCache = { at: Date.now(), key, data: { minutes: d.boilerTodayMinutes ?? 0, fires: d.boilerFiresToday ?? 0 } };
      } catch { boilerCache.at = Date.now(); } // try again later; keep what we had
    }
    return boilerCache.data;
  }

  return { engine, store, ha, handle, start, shutdown, snapshot, push, boilerToday };
}
