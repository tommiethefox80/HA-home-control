// Gas and cost (Insights). The house's gas use from Home Assistant's long-term statistics (the
// Energy dashboard's gas meter), set against the outside temperature: this winter compared with
// last winter at the same temperatures, what hot water and cooking take, what an hour of the
// boiler costs, and each room's share of the heating.
//
// Last winter's days give a line: gas a day = a + b × heating degrees (how far the day's average
// outside temperature was below 15.5°). This winter's days are set against what that line says
// for the same temperatures, so a colder week doesn't look like a worse one.
import { localDate } from './insights.js';
import { detectOutsideEntity, isCarSensor } from './history.js';

export const BASE_T = 15.5;           // UK heating degree-day base (°C)
export const M3_TO_KWH = 11.2;        // a cubic metre of UK gas, in kWh (volume correction × calorific value ÷ 3.6)
const DAY = 86400000;
const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; };
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);

export const hdd = (t) => Math.max(0, BASE_T - t);

export function median(a) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Least-squares line through points [{ x, y }]: { a, b, r2, n }. */
export function fitLine(pts) {
  const n = pts.length;
  if (n < 3) return null;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0; let sxy = 0; let syy = 0;
  for (const p of pts) { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my); syy += (p.y - my) ** 2; }
  if (!sxx) return null;
  const b = sxy / sxx; const a = my - b * mx;
  const res = pts.reduce((s, p) => s + (p.y - (a + b * p.x)) ** 2, 0);
  return { a, b, r2: syy ? 1 - res / syy : 0, n };
}

/** The heating season a day ('YYYY-MM-DD') is in, by the year it starts (October to April); null in summer. */
export function seasonOf(date) {
  const y = Number(date.slice(0, 4)); const m = Number(date.slice(5, 7));
  if (m >= 10) return y;
  if (m <= 4) return y - 1;
  return null;
}
export const seasonLabel = (y) => `${y}–${String((y + 1) % 100).padStart(2, '0')}`;

/**
 * The report, from days [{ date, gas (kWh), out (°C), boilerMin, rooms: { id: minutes calling } }]
 * (oldest first). today: 'YYYY-MM-DD' (not counted: it isn't over). skip: days not to count (Away,
 * and the two days after). rate: £ a kWh now. names: { id: name }.
 */
export function gasReport({ days, today, skip = new Set(), rate = null, names = {} }) {
  const whole = days.filter((d) => d.date < today && d.gas != null && d.gas >= 0);
  const latest = whole.length ? whole[whole.length - 1].date : null;
  // hot water and cooking: what a day takes with no heating (the middle of the days 15° and warmer)
  const warm = whole.filter((d) => d.out != null && d.out >= BASE_T && d.gas > 0.5);
  const base = warm.length >= 14 ? median(warm.map((d) => d.gas)) : null;
  // a day using less than half that was a day away (or a gap in the meter's readings)
  const usable = (d) => !skip.has(d.date) && d.gas > (base != null ? base * 0.5 : 0.5);
  const cost = (kwh) => (rate != null && kwh != null ? r2(kwh * rate) : null);

  const cur = seasonOf(today);
  const season = cur ?? (Number(today.slice(0, 4)) - 1); // in summer, the winter just gone
  const inSeason = (y) => whole.filter((d) => seasonOf(d.date) === y && usable(d));
  // the line: from last winter (in summer, from the winter just gone, to show it)
  const ref = cur != null ? cur - 1 : season;
  // heating days: colder than 12° outside, and the heating plainly on (not switched off for the
  // spring, say), last winter and this, so like is compared with like
  const heatingDay = (d) => d.out != null && d.out < 12 && (base == null || d.gas > base + 2);
  const refDays = inSeason(ref).filter(heatingDay);
  const model = refDays.length >= 30 ? fitLine(refDays.map((d) => ({ x: hdd(d.out), y: d.gas }))) : null;
  const expect = (d) => (model && d.out != null ? Math.max(0, model.a + model.b * hdd(d.out)) : null);

  const compare = (list) => {
    if (!list.length) return null;
    const actual = list.reduce((s, d) => s + d.gas, 0);
    const outs = list.filter((d) => d.out != null);
    const out = outs.length ? outs.reduce((s, d) => s + d.out, 0) / outs.length : null;
    // against last winter: over its heating days (what they used, and what last winter's line says)
    let hd = model ? list.filter(heatingDay) : [];
    if (hd.length < 3) hd = []; // too few to say
    const used = hd.reduce((s, d) => s + d.gas, 0);
    const expected = hd.length ? hd.reduce((s, d) => s + expect(d), 0) : null;
    return {
      from: list[0].date, to: list[list.length - 1].date, days: list.length,
      actual: Math.round(actual), cost: cost(actual), out: r1(out),
      compared: hd.length, used: hd.length ? Math.round(used) : null, expected: expected != null ? Math.round(expected) : null,
      pct: expected ? Math.round(((used - expected) / expected) * 1000) / 10 : null,
      saved: expected != null ? cost(expected - used) : null,
    };
  };
  const thisSeason = cur != null ? inSeason(cur) : [];
  const lastN = (n) => {
    if (!latest) return [];
    const from = localDateAdd(latest, -(n - 1));
    return thisSeason.filter((d) => d.date >= from);
  };
  // weeks back from the last day with a reading: what it used, and what last winter would have
  const weeks = [];
  if (thisSeason.length && latest) {
    for (let w = 7; w >= 0; w--) {
      const to = localDateAdd(latest, -7 * w); const from = localDateAdd(to, -6);
      const list = thisSeason.filter((d) => d.date >= from && d.date <= to);
      if (list.length >= 4) weeks.push({ ...compare(list), from, to });
    }
  }
  const lastWinter = whole.filter((d) => seasonOf(d.date) === ref);
  const lastTotal = lastWinter.reduce((s, d) => s + d.gas, 0);

  // what an hour of the boiler burns: the heating's gas (beyond hot water) over the hours it ran
  let perHour = null;
  if (base != null) {
    const since = localDateAdd(latest || today, -29);
    const list = whole.filter((d) => d.date >= since && usable(d) && d.boilerMin != null && d.boilerMin >= 30);
    const hours = list.reduce((s, d) => s + d.boilerMin / 60, 0);
    if (list.length >= 5 && hours > 5) {
      const k = list.reduce((s, d) => s + Math.max(0, d.gas - base), 0) / hours;
      perHour = { kWh: r1(k), cost: cost(k), days: list.length };
    }
  }

  // each room's share of the heating, the last 7 days with readings: a day's gas beyond hot water,
  // shared by how long each room asked for heat (rooms asking together share it)
  let rooms = null;
  if (base != null && latest) {
    const since = localDateAdd(latest, -6);
    const list = whole.filter((d) => d.date >= since && usable(d) && d.rooms && Object.keys(d.rooms).length);
    const kwh = {};
    for (const d of list) {
      const total = Object.values(d.rooms).reduce((s, m) => s + m, 0);
      if (!total) continue;
      const heat = Math.max(0, d.gas - base);
      for (const [id, m] of Object.entries(d.rooms)) kwh[id] = (kwh[id] || 0) + (heat * m) / total;
    }
    const sum = Object.values(kwh).reduce((s, v) => s + v, 0);
    if (list.length >= 3 && sum > 0) {
      rooms = {
        days: list.length, from: list[0].date, to: list[list.length - 1].date,
        list: Object.entries(kwh).map(([id, v]) => ({ id, name: names[id] || id, kWh: Math.round(v), cost: cost(v), share: Math.round((v / sum) * 100) }))
          .sort((a, b) => b.kWh - a.kWh),
      };
    }
  }

  return {
    latest, rate, base: r1(base), baseCost: cost(base),
    model: model ? { a: r1(model.a), b: r2(model.b), r2: r2(model.r2), days: model.n, season: seasonLabel(ref) } : null,
    season: cur != null ? { label: seasonLabel(cur), ...(compare(thisSeason) || {}) } : null,
    last7: compare(lastN(7)), last28: compare(lastN(28)),
    weeks,
    lastWinter: lastWinter.length ? { label: seasonLabel(ref), kWh: Math.round(lastTotal), cost: cost(lastTotal), days: lastWinter.length } : null,
    perHour, rooms,
    skipped: whole.filter((d) => cur != null && seasonOf(d.date) === cur && !usable(d)).length,
  };
}

/** 'YYYY-MM-DD' plus n days. */
export function localDateAdd(date, n) {
  const t = Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) + n * DAY;
  return new Date(t).toISOString().slice(0, 10);
}

// ---- where the figures come from in Home Assistant ----

/** The Energy dashboard's gas meter (and price): { stat, priceEntity, priceNumber }, or null. */
export async function gasSource(ha) {
  let prefs = null;
  try { prefs = await ha.send({ type: 'energy/get_prefs' }); } catch { /* not set up */ }
  const g = (prefs?.energy_sources || []).find((s) => s.type === 'gas' && s.stat_energy_from);
  if (!g) return null;
  let stat = g.stat_energy_from;
  // Octopus Energy's "previous accumulative" sensor is updated once a day with the day before, so
  // its statistics land a day late; the integration's own statistic has each half hour in place
  const m = /^sensor\.octopus_energy_gas_(.+?)_previous_accumulative_consumption(_kwh|_m3)?$/.exec(stat);
  if (m) {
    for (const id of [`octopus_energy:gas_${m[1]}_previous_accumulative_consumption_kwh`, `octopus_energy:gas_${m[1]}_previous_accumulative_consumption`]) {
      const meta = await statMeta(ha, id);
      if (meta) { stat = id; break; }
    }
  }
  return { stat, priceEntity: g.entity_energy_price || null, priceNumber: num(g.number_energy_price) };
}

async function statMeta(ha, id) {
  try {
    const res = await ha.send({ type: 'recorder/get_statistics_metadata', statistic_ids: [id] });
    return (res || []).find((x) => x.statistic_id === id) || null;
  } catch { return null; }
}

/** £ a kWh of gas now: the Energy dashboard's price entity or number. */
export function gasRate(ha, src) {
  if (src?.priceNumber != null) return src.priceNumber;
  const st = src?.priceEntity ? ha.get(src.priceEntity) : null;
  const v = num(st?.state);
  if (v == null) return null;
  const unit = st.attributes?.unit_of_measurement || '';
  return /^p\b|pence/i.test(unit) ? v / 100 : v;
}

/**
 * A temperature sensor with long-term statistics for the outside temperature: the one Home
 * Control goes by, if it's a sensor; else one on the same device as its weather entity (a weather
 * entity keeps no statistics).
 */
export function outsideHistoryEntity(ha, outId) {
  if (!outId) return null;
  if (outId.startsWith('sensor.')) return outId;
  const temp = (id, st) => id.startsWith('sensor.') && st.attributes?.device_class === 'temperature' && num(st.state) != null
    && !/feels|apparent|dew|wind_?chill|heat_?index|min|max|low|high|forecast/i.test(id);
  const own = ha.companionFor?.(outId, temp);
  if (own) return own;
  // (Met.no's weather entity has no sensors of its own): another weather service's temperature
  for (const st of ha.states?.values?.() || []) {
    if (temp(st.entity_id, st) && /openweathermap|weather|met_?office|accuweather|pirate_?weather|outdoor|outside/i.test(st.entity_id)
      && !isCarSensor(ha, st.entity_id)) return st.entity_id;
  }
  return null;
}

async function daily(ha, id, from, types) {
  const res = await ha.send({
    type: 'recorder/statistics_during_period', start_time: new Date(from).toISOString(),
    statistic_ids: [id], period: 'day', types, units: { energy: 'kWh' },
  }, 30000);
  return (res?.[id] || []).map((r) => ({ ...r, start: typeof r.start === 'number' ? r.start : Date.parse(r.start) }));
}

/** Everything the report needs, from Home Assistant and Home Control's own daily log. */
export async function loadGasReport(engine, { now = Date.now(), days = 430 } = {}) {
  const ha = engine.ha;
  const tz = ha.timeZone;
  const src = await gasSource(ha);
  if (!src) return { missing: 'gas' };
  const outId = engine.s.outsideEntity || detectOutsideEntity(ha);
  const outStat = outsideHistoryEntity(ha, outId);
  const from = now - days * DAY;
  const meta = await statMeta(ha, src.stat);
  const unit = meta?.statistics_unit_of_measurement || meta?.display_unit_of_measurement || 'kWh';
  const toKwh = /m³|m3/i.test(unit) ? M3_TO_KWH : 1;
  const byDay = {};
  const day = (k) => (byDay[k] ||= { date: k, gas: null, out: null, boilerMin: null, rooms: null });
  for (const r of await daily(ha, src.stat, from, ['change'])) {
    const v = num(r.change);
    if (v == null) continue;
    const k = localDate(r.start + 3600000, tz); // (+1 h: clear of a clock change at the bucket's start)
    day(k).gas = (day(k).gas || 0) + v * toKwh;
  }
  if (outStat) {
    for (const r of await daily(ha, outStat, from, ['mean'])) {
      const v = num(r.mean);
      if (v != null) day(localDate(r.start + 3600000, tz)).out = v;
    }
  }
  // Home Control's own log: the outside average where statistics have none, the boiler's minutes and each room's
  const log = engine.dailyLog?.days || {};
  for (const [k, d] of Object.entries(log)) {
    const x = byDay[k];
    if (!x) continue;
    if (x.out == null && d.outN > 60) x.out = d.outSum / d.outN;
    if (d.boilerMin != null) x.boilerMin = d.boilerMin;
    const rooms = Object.fromEntries(Object.entries(d.rooms || {}).filter(([, r]) => r.callMin > 0).map(([id, r]) => [id, r.callMin]));
    if (Object.keys(rooms).length) x.rooms = rooms;
  }
  const list = Object.values(byDay).sort((a, b) => (a.date < b.date ? -1 : 1));
  const skip = engine.unusualDays ? new Set(engine.unusualDays(days, now)) : new Set();
  const names = Object.fromEntries(engine.zones.map((z) => [z.id, z.name]));
  const report = gasReport({ days: list, today: localDate(now, tz), skip, rate: gasRate(ha, src), names });
  return {
    ...report,
    sources: { gas: src.stat, unit, converted: toKwh !== 1, outside: outStat, price: src.priceEntity },
    missing: !outStat ? 'outside' : !report.model ? 'lastWinter' : null,
  };
}
