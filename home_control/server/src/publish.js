// Puts a summary of the heating and the lighting into Home Assistant, for dashboards:
//   sensor.home_heating    state: Schedules / Manual / Away / Off; attributes: boiler, every room
//   binary_sensor.home_boiler   on while the boiler is firing (device_class heat)
//   sensor.home_boiler_today    minutes the boiler has run today
//   sensor.home_boiler_next     when the boiler should next fire (a prediction; unknown while it's on)
//   sensor.home_lighting   state: how many lights and sockets are on; attributes: every group
// The Home Control card (dashboard/home-control-card.js) draws these; any other card can use them too.
//
// They're written with Home Assistant's REST API (POST /api/states/…), so they aren't
// saved by Home Assistant itself: they're written again whenever it (re)connects.

const MODE_NAME = { auto: 'Schedules', manual: 'Manual', away: 'Away', off: 'Off' };
const LIGHT_MODE_NAME = { schedule: 'Schedules', manual: 'Manual', away: 'Away' };

const deg = (t) => (t == null ? '–' : `${Number(t).toFixed(1).replace(/\.0$/, '')}°`);
const round1 = (n) => (n == null || Number.isNaN(Number(n)) ? null : Math.round(Number(n) * 10) / 10);
const list = (a) => (a.length <= 2 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// like the Lighting page: "Lounge, Kitchen and 2 more"
const names = (a) => (a.length <= 3 ? list(a) : `${a[0]}, ${a[1]} and ${a.length - 2} more`);

function clock(ms, tz, withDay) {
  if (!ms) return '';
  const d = new Date(ms);
  const opts = { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: tz, dateStyle: 'short' });
  if (withDay || day.format(d) !== day.format(new Date())) opts.weekday = 'short';
  return new Intl.DateTimeFormat('en-GB', opts).format(d);
}
function minutesLeft(ms) {
  const m = Math.max(0, Math.round((ms - Date.now()) / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}
function today(tz) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short' }).format(new Date()).toLowerCase().slice(0, 3);
}

/** The same words as the room cards in the app, as plain text. */
export function roomStatus(z, tz) {
  const base = baseStatus(z, tz);
  // below its target but not heating: say when it will
  if (!z.enabled || !z.waiting || z.startAt == null || ['off', 'window', 'quiet'].includes(z.source)) return base;
  const wait = z.coasting ? 'Warming from leftover heat' : `Heats again below ${deg(z.startAt)}`;
  return z.source === 'schedule' || !z.source ? `${wait} · ${base.replace(/^On schedule, /, '')}` : `${base} · ${wait.toLowerCase()}`;
}

function baseStatus(z, tz) {
  if (!z.enabled) return 'Not managed by this app';
  if (z.snoozedUnder && z.source !== 'snooze' && ['boost', 'hold', 'manual'].includes(z.source)) {
    return `${baseStatus({ ...z, snoozedUnder: false }, tz)}, then snoozed again`;
  }
  const next = z.scheduled?.next;
  const at = (n) => (n ? `${n.day !== today(tz) ? `${n.day[0].toUpperCase()}${n.day.slice(1)} ` : ''}${n.time}` : '');
  switch (z.source) {
    case 'boost': return `Boost to ${deg(z.target)}, ${minutesLeft(z.until)} left`;
    case 'preheat': return `Warming early to reach ${deg(z.target)} by ${z.readyBy}`;
    case 'ease-off': return `Easing off early for ${deg(z.target)} at ${at(next)}`;
    case 'window': return `Window open? Heating paused until ${clock(z.until, tz)}`;
    case 'quiet': return `Thermometer not reporting: heating off, frost protection at ${deg(z.target)}`;
    case 'hold': return z.fromManual ? `Kept at ${deg(z.target)} from Manual until ${clock(z.until, tz)}, then its schedule` : `Held at ${deg(z.target)} until ${clock(z.until, tz)}`;
    case 'fixed': return `Manual, kept at ${deg(z.target)}`;
    case 'manual': return `Changed on ${z.by || 'the radiator'} to ${deg(z.target)} until ${clock(z.until, tz)}`;
    case 'snooze': return `Snoozed at ${deg(z.target)} ${z.forever ? 'until you turn it back on' : `until ${clock(z.until, tz)}`}`;
    case 'away': return `Away mode, kept at ${deg(z.target)}`;
    case 'off': return `Heating off, frost protection at ${deg(z.target)}`;
    case 'no-schedule': return `No schedule yet, kept at ${deg(z.target)}`;
    default: return next ? `On schedule, ${deg(next.temp)} from ${at(next)}` : 'On schedule';
  }
}

const hm = (mins) => (mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}`);
const iso = (ms) => (ms ? new Date(ms).toISOString() : null);

/** When a room next needs heat (the app's prediction), short for a dashboard card. */
export function nextText(z, tz) {
  const n = z.next;
  if (!z.enabled || !n) return null;
  if (z.calling) {
    const withOthers = z.joined ? ` with ${list(z.joined.with)}` : '';
    return n.until ? `Heating${withOthers} until about ${clock(n.until, tz)}` : withOthers ? `Heating${withOthers}` : null;
  }
  if (n.withOthers) return 'Warming with the other rooms';
  if (!n.at) return null;
  return `Next heat ${n.reason === 'schedule' ? '' : 'about '}${clock(n.at, tz)}`;
}

/** Why, to go with it. */
export function nextWhy(z) {
  const n = z.next;
  if (!z.enabled || !n) return null;
  if (z.calling) return n.until ? (n.warm ? `when it reaches ${deg(z.stopAt)}` : 'when its target drops') : null;
  if (!n.at) return null;
  return { cooling: `as it cools to ${deg(n.threshold)}`, preheat: `to be ${deg(n.target)} by ${n.readyBy}`, schedule: `its schedule goes up to ${deg(n.target)}`, change: `back to ${deg(n.target)}` }[n.reason] || null;
}

export function heatingState(snap, today = null, panel = null) {
  const tz = snap.timeZone;
  const rooms = snap.zones.map((z) => ({
    id: z.id, name: z.name, temp: round1(z.current), target: round1(z.target),
    calling: !!z.calling, enabled: z.enabled !== false, status: roomStatus(z, tz),
    next: nextText(z, tz), next_why: nextWhy(z), next_heat: iso(!z.calling && z.next?.at), heating_until: iso(z.calling && z.next?.until),
    ...(z.humidity ? { humidity: Math.round(z.humidity.now), damp: z.humidity.week?.verdict || null, condensation: !!z.humidity.windows } : {}),
  }));
  const b = snap.boiler;
  const calling = snap.zones.filter((z) => z.calling).map((z) => z.name);
  const boiler = !b.entity ? 'No boiler chosen yet'
    : !b.available || b.reachable === false ? 'Boiler control offline'
      : b.on ? (calling.length ? `Boiler on for ${list(calling)}${b.until ? ` until about ${clock(b.until, tz)}` : ''}` : 'Boiler finishing its minimum run')
        : `Boiler resting${b.next ? `, next on about ${clock(b.next.at, tz)}` : ''}`;
  const mode = snap.mode;
  let modeText = MODE_NAME[mode] || mode;
  if (mode === 'away' && snap.awayUntil) modeText = `Away until ${clock(snap.awayUntil, tz, true)}`;
  else if (mode === 'away' && snap.awayBack) modeText = snap.awayBack === 'home' ? 'Away until someone\'s home' : 'Away until someone\'s nearly home';
  return {
    state: MODE_NAME[mode] || mode,
    attributes: {
      friendly_name: 'Heating',
      icon: mode === 'off' ? 'mdi:radiator-off' : 'mdi:radiator',
      mode,
      mode_text: modeText,
      away_auto: !!snap.presence?.auto,
      boiler_on: !!b.on,
      boiler,
      // predicted: when it next fires (and for which rooms), or while it's on, about when it's done
      boiler_next: iso(!b.on && b.next?.at),
      boiler_next_rooms: !b.on && b.next ? b.next.rooms : [],
      boiler_until: iso(b.on && b.until),
      // today's run time, as on the app's "Boiler today" card
      boiler_today_minutes: today ? today.minutes : null,
      boiler_today: today ? hm(today.minutes) : null,
      boiler_fires_today: today ? today.fires : null,
      boost: snap.houseBoost ? { temp: snap.houseBoost.temp, until: new Date(snap.houseBoost.until).toISOString(), text: `Boosting to ${deg(snap.houseBoost.temp)}, ${minutesLeft(snap.houseBoost.until)} left` } : null,
      attention: (snap.attention || []).map((a) => a.text),
      rooms,
      connected: !!snap.haConnected,
      panel, // where the app is, so a dashboard card can open it
    },
  };
}

/** Minutes the boiler has run today: a number Home Assistant keeps history and daily statistics for. */
export function boilerTodayState(today) {
  return {
    state: today.minutes,
    attributes: {
      friendly_name: 'Boiler today', icon: 'mdi:fire-circle',
      unit_of_measurement: 'min', device_class: 'duration', state_class: 'total_increasing',
      fires: today.fires,
    },
  };
}

/** When the boiler should next fire: a timestamp sensor, for dashboards and automations. */
export function boilerNextState(snap) {
  const b = snap.boiler;
  const at = !b.on && b.next?.at ? b.next.at : null;
  const z = at ? snap.zones.find((x) => x.next?.at === at && b.next.rooms.includes(x.name)) : null;
  const why = z ? nextWhy(z) : null;
  return {
    state: at ? new Date(at).toISOString() : 'unknown',
    attributes: {
      friendly_name: 'Boiler next on', icon: 'mdi:fire-alert', device_class: 'timestamp',
      rooms: at ? b.next.rooms : [],
      reason: why,
      on_until: b.on && b.until ? new Date(b.until).toISOString() : null,
    },
  };
}

export function boilerState(snap) {
  return {
    // can't be reached (Hive down): not "off", as it isn't known
    state: snap.boiler.reachable === false ? 'unavailable' : snap.boiler.on ? 'on' : 'off',
    attributes: { friendly_name: 'Boiler', device_class: 'heat', icon: snap.boiler.on ? 'mdi:fire' : 'mdi:fire-off' },
  };
}

export function lightingState(snap, panel = null) {
  const groups = snap.groups.map((g) => {
    const c = g.current || {};
    const kinds = new Set(g.devices.map((d) => (d.kind === 'light' ? 'light' : 'socket')));
    return {
      id: g.id, name: g.name, on: !!c.on,
      level: !c.on ? 'Off' : g.dimmable && c.brightness != null ? `${c.brightness}%` : 'On',
      brightness: c.on && g.dimmable ? c.brightness ?? null : null,
      kelvin: c.on ? c.kelvin ?? null : null,
      on_count: c.onCount ?? 0, total: c.total ?? g.devices.length,
      kind: kinds.size > 1 ? 'mixed' : kinds.has('socket') ? 'sockets' : 'lights',
      status: g.status?.text || '',
      // whether the Home Control card shows it (a group's setting: show, only in season, or hide)
      card: g.card || 'show',
      shown: g.onCard !== false,
      // so a dashboard can switch the group: what's in it, and the level "on" means right now
      available: g.devices.some((d) => d.available !== false),
      devices: g.devices.map((d) => ({
        id: d.id, name: d.short || d.name || d.id, kind: d.kind === 'light' ? 'light' : 'socket',
        dimmable: !!d.dimmable, ct: !!d.ct, available: d.available !== false,
        on: !!d.on, brightness: d.on && d.dimmable ? d.brightness ?? null : null, kelvin: d.on ? d.kelvin ?? null : null,
      })),
      turn_on: g.turnOn ? { brightness: g.dimmable ? g.turnOn.brightness ?? null : null, kelvin: g.ct ? g.turnOn.kelvin ?? null : null } : null,
    };
  });
  const onDevices = snap.groups.flatMap((g) => g.devices).filter((d) => d.on);
  const lights = onDevices.filter((d) => d.kind === 'light').length;
  const sockets = onDevices.length - lights;
  const onIn = groups.filter((g) => g.on).map((g) => g.name);
  const what = [lights && plural(lights, 'light'), sockets && plural(sockets, 'socket')].filter(Boolean).join(' and ');
  const summary = snap.paused ? 'Paused while switching over from Lighting Control'
    : !groups.length ? 'No groups yet'
      : onDevices.length ? `${what} on in ${names(onIn)}` : 'Everything is off';
  return {
    state: onDevices.length,
    attributes: {
      friendly_name: 'Lighting',
      icon: onDevices.length ? 'mdi:lightbulb-group' : 'mdi:lightbulb-group-outline',
      mode: snap.mode,
      mode_text: LIGHT_MODE_NAME[snap.mode] || snap.mode,
      paused: !!snap.paused,
      step: snap.settings?.stepSize || 10, // the brightness step for minus and plus, as in the app
      show_devices: !!snap.settings?.showDevices?.card, // each light and socket under its group (Lighting → Settings)
      all_off_at: snap.offTimer ? new Date(snap.offTimer.at).toISOString() : null, // All off in… (the Lighting page)
      summary,
      groups,
      connected: !!snap.connected,
      panel,
    },
  };
}

const ENTITIES = { heating: ['sensor.home_heating', 'binary_sensor.home_boiler', 'sensor.home_boiler_today', 'sensor.home_boiler_next'], lighting: ['sensor.home_lighting'], cameras: ['sensor.home_cameras'], wifi: ['sensor.home_wifi'], energy: ['sensor.home_energy'] };

/** sensor.home_cameras: how many cameras are online; every camera's state, for dashboards. */
export function camerasState(snap, panel = null) {
  const cams = snap.cameras || [];
  const online = cams.filter((c) => c.online).length;
  const offline = cams.filter((c) => !c.online).map((c) => c.name);
  const moving = cams.filter((c) => c.movingNow).map((c) => c.name);
  const last = cams.filter((c) => c.lastMovement).sort((a, b) => b.lastMovement.at - a.lastMovement.at)[0];
  const summary = !cams.length ? 'No cameras yet'
    : offline.length ? `${list(offline)} offline`
      : moving.length ? `Movement at ${list(moving)}`
        : last ? `All ${plural(cams.length, 'camera')} online. Last movement: ${last.name}, ${clock(last.lastMovement.at, snap.timeZone)}`
          : `All ${plural(cams.length, 'camera')} online`;
  return {
    state: online,
    attributes: {
      friendly_name: 'Cameras',
      icon: offline.length ? 'mdi:cctv-off' : 'mdi:cctv',
      unit_of_measurement: 'online',
      total: cams.length,
      away: !!snap.away,
      summary,
      cameras: cams.map((c) => ({
        id: c.id, name: c.name, entity: c.entity, online: c.online, moving: c.movingNow,
        last_movement: c.lastMovement ? new Date(c.lastMovement.at).toISOString() : null,
        last_movement_text: c.lastMovement ? `${c.lastMovement.text}, ${clock(c.lastMovement.at, snap.timeZone)}` : null,
        alerts_now: c.alertsNow, recording_now: c.recordNow,
        // the camera's own controls chosen for the dashboard card
        controls: c.controls.filter((x) => c.card.includes(x.id)).map((x) => ({ id: x.id, domain: x.domain, name: x.name, ...(x.options ? { options: x.options } : {}) })),
      })),
      connected: !!snap.connected,
      panel,
    },
  };
}

/** sensor.home_wifi: how many devices are connected; access points and networks, for dashboards. */
export function wifiState(snap, panel = null) {
  const aps = snap.aps || [];
  const nets = snap.networks || [];
  const on = (snap.clients || []).filter((c) => c.connected);
  const connected = on.length;
  // the devices on each, for the card, when chosen in Wi-Fi → Settings
  const lists = !!snap.settings?.clients?.card;
  const names = (list) => list.map((c) => c.name).sort((a, b) => a.localeCompare(b));
  const down = aps.filter((a) => !a.online && !a.switchedOff).map((a) => a.name);
  const off = nets.filter((n) => !n.on).map((n) => n.name);
  const summary = !aps.length && !nets.length ? 'No UniFi access points or networks found'
    : [down.length ? `${list(down)} offline` : `${plural(aps.filter((a) => a.online).length, 'access point')} online`,
      `${plural(connected, 'device')} connected`, off.length ? `${list(off)} off` : null].filter(Boolean).join(' · ');
  return {
    state: connected,
    attributes: {
      friendly_name: 'Wi-Fi',
      icon: down.length ? 'mdi:wifi-alert' : 'mdi:wifi',
      unit_of_measurement: 'connected',
      summary,
      access_points: aps.map((a) => ({
        id: a.id, name: a.name, model: a.modelName, online: a.online, switched_off: a.switchedOff, clients: a.clients,
        led: a.led ? { entity: a.led.entity, on: a.led.on } : null,
        ...(lists ? { devices: names(on.filter((c) => c.apMac === a.mac)) } : {}),
      })),
      networks: nets.map((n) => ({ id: n.id, name: n.name, entity: n.entity, on: n.on, clients: n.clients, ...(lists ? { devices: names(on.filter((c) => c.network === n.name)) } : {}) })),
      leds_schedule: snap.settings?.leds?.mode === 'off_between' ? `Off ${snap.settings.leds.from}–${snap.settings.leds.to}` : null,
      connected: !!snap.connected,
      panel,
    },
  };
}

// just the time of day (the end of a span that started on the day already named)
const timeOnly = (ms, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
const BAND_WORDS = { free: 'paid to use', cheap: 'cheap', standard: 'standard', peak: 'peak' };
const money = (v) => (v == null ? null : v < 1 && v > -1 ? `${Math.round(v * 100)}p` : `£${v.toFixed(2)}`);

/** sensor.home_energy: the electricity price now (pence per kWh); today's cost, the prices ahead,
 *  the cheapest times, the car and the plans, for dashboards. */
export function energyState(snap, panel = null) {
  const tz = snap.timeZone;
  const pr = snap.price;
  const t = snap.elec?.today;
  const next = pr?.next?.p != null ? `${pr.next.p}p from ${clock(pr.next.at, tz)}` : null;
  const ahead = (snap.cheapest || []).map((c) => ({ hours: c.minutes / 60, start: new Date(c.start).toISOString(), end: new Date(c.end).toISOString(), avg: c.avg, text: `${clock(c.start, tz)}–${timeOnly(c.end, tz)} at ${c.avg}p` }));
  const ev = snap.ev;
  const summary = !pr ? (snap.found?.octopus ? 'Waiting for prices from Octopus' : 'No electricity prices found')
    : [`${pr.p}p now${pr.band && pr.band !== 'standard' ? ` (${BAND_WORDS[pr.band]})` : ''}`, next, t?.cost != null ? `${money(t.cost)} today` : null].filter(Boolean).join(' · ');
  return {
    state: pr ? pr.p : 'unknown',
    attributes: {
      friendly_name: 'Electricity price',
      icon: 'mdi:lightning-bolt',
      unit_of_measurement: 'p/kWh',
      summary,
      band: pr?.band || null,
      tariff: snap.tariff?.name || snap.tariff?.code || null,
      next_price: pr?.next?.p ?? null,
      next_at: pr?.next?.at ? new Date(pr.next.at).toISOString() : null,
      next_text: next,
      today_cost: t?.cost ?? null,
      today_kwh: t?.kwh ?? null,
      today_estimated: !!t?.est,
      gas_today_cost: snap.gas?.today?.cost ?? null,
      gas_price: snap.gas?.p ?? null,
      last_day_cost: snap.elec?.last?.cost ?? null,
      last_day: snap.elec?.last?.day ?? null,
      demand_w: snap.elec?.demand?.w ?? null,
      export_price: snap.exportP ?? null,
      cheapest: ahead,
      limits: snap.limits ? { cheap: snap.limits.cheap, peak: snap.limits.peak } : null,
      // today's and tomorrow's prices for the card's chart: [start (ms), pence, band]
      rates: (snap.rates || []).map((r) => [r.s, r.p, r.b ? r.b[0] : 's']),
      ev: ev ? {
        dispatching: ev.dispatching, until: ev.until ? new Date(ev.until).toISOString() : null, state: ev.stateText, soc: ev.soc,
        bump: ev.bump, bump_entity: ev.bumpEntity || null, target: ev.target?.value ?? null, ready_by: ev.ready?.value ?? null,
        planned: ev.planned.map((p) => `${clock(p.start, tz)}–${timeOnly(p.end, tz)}`),
      } : null,
      plans: (snap.plans || []).filter((p) => p.enabled || p.next?.running).map((p) => ({
        name: p.name, entity: p.entity, on: p.on, running: !!p.next?.running,
        next: p.next ? `${clock(p.next.start, tz)}–${timeOnly(p.next.end, tz)}${p.next.avg != null ? ` at ${p.next.avg}p` : ''}` : null,
      })),
      show: snap.settings?.card || null,
      connected: !!snap.connected,
      panel,
    },
  };
}

export function createPublisher({ restBase, token, log, heating, lighting, cameras = null, wifi = null, energy = null, client, panel = () => null, isEmpty = () => false, house = null }) {
  const last = new Map();      // entity -> JSON last written
  const lastAt = new Map();    // kind -> time of last write
  const timers = new Map();
  let failing = false;
  // heating changes (temperatures) are frequent and slow-moving; lights should show promptly
  const GAP = { heating: 20000, lighting: 3000, cameras: 2000, wifi: 5000, energy: 15000 };

  async function write(entity, { state, attributes }) {
    const body = JSON.stringify({ state, attributes });
    if (last.get(entity) === body) return;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 10000);
      const res = await fetch(`${restBase}/states/${entity}`, {
        method: 'POST', body, signal: ctl.signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      }).finally(() => clearTimeout(t));
      if (!res.ok) throw new Error(`Home Assistant answered ${res.status}`);
      last.set(entity, body);
      if (failing) { failing = false; log.info?.('Dashboard sensors are being written again'); }
    } catch (err) {
      if (!failing) { failing = true; log.warn?.(`Couldn't write the dashboard sensors (${entity}): ${err.message}. Will keep trying.`); }
    }
  }

  // a module turned off in Home Control's settings: take its sensors out of Home Assistant
  const removed = new Set();
  async function remove(entity) {
    try {
      const res = await fetch(`${restBase}/states/${entity}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (res.ok || res.status === 404) { removed.add(entity); last.delete(entity); }
    } catch { /* tried again next time */ }
  }

  async function flush(kind) {
    timers.delete(kind);
    lastAt.set(kind, Date.now());
    if (!client.connected) return;
    if (house && !house.on(kind)) {
      for (const e of ENTITIES[kind]) if (!removed.has(e)) await remove(e);
      return;
    }
    for (const e of ENTITIES[kind]) removed.delete(e);
    // a fresh install with nothing set up says nothing, so it can't cover up another copy of the app
    if (isEmpty()) return;
    try {
      if (kind === 'heating') {
        const snap = heating.snapshot();
        const today = await heating.boilerToday?.().catch(() => null);
        await write('sensor.home_heating', heatingState(snap, today, panel()));
        await write('binary_sensor.home_boiler', boilerState(snap));
        await write('sensor.home_boiler_next', boilerNextState(snap));
        if (today) await write('sensor.home_boiler_today', boilerTodayState(today));
      } else if (kind === 'cameras') {
        if (cameras) await write('sensor.home_cameras', camerasState(cameras.snapshot(), panel()));
      } else if (kind === 'wifi') {
        if (wifi) await write('sensor.home_wifi', wifiState(wifi.snapshot(), panel()));
      } else if (kind === 'energy') {
        if (energy) await write('sensor.home_energy', energyState(energy.snapshot(), panel()));
      } else {
        await write('sensor.home_lighting', lightingState(lighting.snapshot(), panel()));
      }
    } catch (err) { log.warn?.(`Dashboard sensors: ${err.message}`); }
  }

  function schedule(kind, soon = false) {
    if (timers.has(kind)) {
      if (!soon) return;
      clearTimeout(timers.get(kind));
    }
    const wait = soon ? 1000 : Math.max(1000, GAP[kind] - (Date.now() - (lastAt.get(kind) || 0)));
    timers.set(kind, setTimeout(() => flush(kind), wait));
  }

  // a new mode, the boiler starting or stopping, or a room starting to call shows straight away
  let heatSig = '';
  heating.engine.on('change', () => {
    let sig = '';
    try { sig = `${heating.store.data.runtime.mode}|${heating.engine.boilerView().on}|${heating.engine.views.filter((v) => v.calling).map((v) => v.id)}`; } catch { /* starting up */ }
    const soon = sig !== heatSig;
    heatSig = sig;
    schedule('heating', soon);
  });
  lighting.engine.on('change', () => schedule('lighting'));
  cameras?.engine.on('change', () => schedule('cameras'));
  wifi?.engine.on('change', () => schedule('wifi'));
  energy?.engine.on('change', () => schedule('energy'));
  // Home Assistant forgets these when it restarts: write them all again on every (re)connect
  client.on('ready', () => { last.clear(); removed.clear(); setTimeout(() => { schedule('heating', true); schedule('lighting', true); if (cameras) schedule('cameras', true); if (wifi) schedule('wifi', true); if (energy) schedule('energy', true); }, 3000); });
  house?.events.on('modules', (changed) => { for (const m of changed) schedule(m, true); });
  // a slow refresh, so "minutes left" and clock times stay right on a quiet day
  setInterval(() => { schedule('heating'); schedule('lighting'); if (cameras) schedule('cameras'); if (wifi) schedule('wifi'); if (energy) schedule('energy'); }, 5 * 60000);

  return { flushNow: async () => { await flush('heating'); await flush('lighting'); if (cameras) await flush('cameras'); if (wifi) await flush('wifi'); if (energy) await flush('energy'); }, last };
}
