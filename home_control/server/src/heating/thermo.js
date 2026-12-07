// Thermometer check: which thermometer seems to be in a room that goes by its radiators' own
// readings (by name), and the middle of a list of differences.
import { isCarSensor } from './history.js';

const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; };

// words that say nothing about which room: they're in every room's name, or every thermometer's
const STOP = new Set(['room', 'rooms', 'bedroom', 'bed', 'the', 'and', 'with', 'temp', 'temperature', 'monitor', 'sensor', 'thermometer',
  'thermostat', 'radiator', 'raditor', 'heating', 'valve', 'trv', 'trvs', 'main', 'current', 'climate', 'zigbee', 'battery', 'hygrometer',
  'humidity', 'meter', 'plus', 'mini', 'pro', 'smart', 'home', 'house', 'floor', 'upstairs', 'downstairs']);
// thermometers that aren't in a room: the weather, outside, kitchen appliances, computers, cooking probes
// (and network kit: an access point's or switch's own temperature is its insides)
const NOT_A_ROOM = /outside|outdoor|external|weather|openweathermap|forecast|airport|dew|feels|apparent|cpu|processor|gpu|disk|nvme|chip|board|system|probe|meater|oven|fridge|freezer|water|boiler|flow|return|tank|cylinder|pool|hot_?tub|aquarium|battery|car\b|access_?point|\bap\b|switch|gateway|router|unifi|\bu[67]\b|usw|udm|ucg|\bnas\b|server|\bups\b|printer|modem|hub\b/i;

/** The words of a name that could say which room it's in ("Heidi And Annie's Temp Monitor" → heidi, annie). */
export function roomWords(s) {
  return String(s || '').toLowerCase()
    .replace(/[’'`]s\b/g, '').replace(/[’'`]/g, '')
    .split(/[^a-z0-9]+/)
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
}

/**
 * A thermometer that seems to be in this room: a temperature sensor (reading now, not one of the
 * room's own radiators', not outside, not another room's) sharing a word with the room's name or
 * its radiators' names. The one sharing most; none if two share as many.
 */
export function findRoomThermometer(ha, zone, { exclude = new Set(), outside = null } = {}) {
  const want = new Set([...roomWords(zone.name), ...(zone.trvs || []).flatMap((e) => roomWords(ha.get(e)?.attributes?.friendly_name || ''))]);
  if (!want.size) return null;
  const own = new Set(zone.trvs || []);
  const trvs = (zone.trvs || []).map((e) => num(ha.get(e)?.attributes?.current_temperature)).filter((v) => v != null);
  const trv = trvs.length ? trvs.reduce((a, b) => a + b, 0) / trvs.length : null;
  let best = null; let bestScore = 0; let tie = false;
  for (const st of ha.states.values()) {
    const id = st.entity_id;
    if (!id.startsWith('sensor.') || st.attributes?.device_class !== 'temperature') continue;
    const v = num(st.state);
    if (exclude.has(id) || id === outside || v == null) continue;
    // a room's temperature, and somewhere near what its radiator valves say
    if (v < 5 || v > 32 || (trv != null && Math.abs(v - trv) > 5)) continue;
    const unit = st.attributes?.unit_of_measurement;
    if (unit && unit !== '°C') continue;
    const name = `${id.slice(7)} ${st.attributes?.friendly_name || ''}`;
    if (NOT_A_ROOM.test(name) || isCarSensor(ha, id)) continue;
    // one of the room's own radiators' readings (a TRV's "current temperature" sensor)
    if ([...own].some((t) => ha.companionFor?.(t, (x) => x === id) === id)) continue;
    if (/current_temperature$|target_temperature$|setpoint/i.test(id)) continue;
    const words = new Set(roomWords(name));
    const score = [...want].filter((w) => words.has(w)).length;
    if (!score) continue;
    if (score > bestScore) { best = id; bestScore = score; tie = false; } else if (score === bestScore) tie = true;
  }
  return tie ? null : best;
}

export function median(a) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
