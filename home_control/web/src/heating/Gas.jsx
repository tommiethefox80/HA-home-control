// Insights: gas this winter against last winter at the same temperatures, and each room's radiator
// valves against a thermometer in the room.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, deg } from './lib.js';

const pounds = (v) => (v == null ? null : v < 1 ? `${Math.round(v * 100)}p` : `£${v >= 100 ? Math.round(v).toLocaleString('en-GB') : v.toFixed(2)}`);
const kwh = (v) => (v == null ? '–' : `${Math.round(v).toLocaleString('en-GB')} kWh`);
const dayLabel = (iso, opts = { day: 'numeric', month: 'short' }) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', opts);

/** "about the same as…", "12% more than…" (within 5% is the weather and comings and goings). */
function verdict(c) {
  if (!c || c.pct == null) return null;
  const p = c.pct;
  if (Math.abs(p) < 5) return { text: 'about the same as last winter at the same temperatures', tone: 'flat' };
  return { text: `${Math.round(Math.abs(p))}% ${p < 0 ? 'less' : 'more'} than last winter at the same temperatures`, tone: p < 0 ? 'good' : 'bad' };
}

export function GasCheck() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [table, setTable] = useState(false);
  useEffect(() => {
    let gone = false;
    const load = () => api('insights/gas').then((d) => { if (!gone) { setData(d); setErr(null); } }).catch((e) => !gone && setErr(e.message));
    load();
    const t = setInterval(load, 30 * 60000);
    return () => { gone = true; clearInterval(t); };
  }, []);
  const head = (
    <div className="chart-head">
      <h2>Gas this winter</h2>
      {data?.weeks?.length > 0 && <button className="btn link" onClick={() => setTable((v) => !v)}>{table ? 'Show chart' : 'Show as table'}</button>}
    </div>
  );
  if (err || data?.error) return <section className="chart-card">{head}<p className="chart-explain">Couldn't read the gas figures: {err || data.error}</p></section>;
  if (!data) return <section className="chart-card">{head}<p className="chart-explain">Going through the last year of gas readings…</p></section>;
  if (data.missing === 'gas') {
    return (
      <section className="chart-card">{head}
        <p className="chart-explain">Home Control reads the house's gas use from Home Assistant's Energy dashboard. Add your gas meter there (Settings → Dashboards → Energy → Gas consumption) to see how this winter compares with last.</p>
      </section>
    );
  }
  const s = data.season; const w7 = data.last7; const w28 = data.last28;
  const v = verdict(s); const v7 = verdict(w7); const v28 = verdict(w28);
  const at = data.rate != null ? ' at today\'s price' : '';
  const weeks = data.weeks || [];
  return (
    <section className="chart-card gas-card">
      {head}
      <ul className="callouts">
        {s && s.days > 0 && (
          <li><b>This winter so far</b> (since {dayLabel(s.from)}): {kwh(s.actual)}{s.cost != null ? `, about ${pounds(s.cost)}${at}` : ''}.
            {v && <> On its heating days, <span className={`tone-${v.tone}`}>{v.text}</span>{s.saved != null && Math.abs(s.pct) >= 5 ? ` (${pounds(Math.abs(s.saved))} ${s.saved > 0 ? 'less' : 'more'})` : ''}.</>}
          </li>
        )}
        {w28 && v28 && <li><b>Last 4 weeks:</b> {kwh(w28.actual)}{w28.cost != null ? ` (${pounds(w28.cost)})` : ''}, <span className={`tone-${v28.tone}`}>{v28.text}</span>.</li>}
        {w7 && <li><b>Last 7 days</b> (to {dayLabel(w7.to, { weekday: 'short', day: 'numeric', month: 'short' })}): {kwh(w7.actual)}{w7.cost != null ? ` (${pounds(w7.cost)})` : ''}, {deg(w7.out)} outside on average{v7 ? <>, <span className={`tone-${v7.tone}`}>{v7.text}</span></> : ''}.</li>}
        {data.base != null && <li><b>Hot water and cooking:</b> about {data.base} kWh a day{data.baseCost != null ? ` (${pounds(data.baseCost)})` : ''}, going by summer days.</li>}
        {data.perHour && <li><b>An hour of the boiler</b> burns about {data.perHour.kWh} kWh of gas{data.perHour.cost != null ? ` (${pounds(data.perHour.cost)})` : ''}, going by the last {data.perHour.days} days.</li>}
        {data.lastWinter && <li><b>Last winter</b> ({data.lastWinter.label}, October to April): {kwh(data.lastWinter.kWh)}{data.lastWinter.cost != null ? `, about ${pounds(data.lastWinter.cost)}${at}` : ''}.</li>}
      </ul>

      {weeks.some((x) => x.expected != null) && (table ? <WeeksTable weeks={weeks} /> : <WeekBars weeks={weeks} />)}

      {data.rooms && (
        <>
          <h3 className="sub-h">Each room's share of the heating, last 7 days</h3>
          <div className="table-wrap">
            <table className="data-table league">
              <thead><tr><th>Room</th><th>Share</th><th>Gas</th><th>Cost</th></tr></thead>
              <tbody>
                {data.rooms.list.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Room">{r.name}</td>
                    <td data-label="Share"><span className="hold"><span className="hold-bar" style={{ width: `${Math.max(4, r.share)}%` }} /><span>{r.share}%</span></span></td>
                    <td data-label="Gas">{kwh(r.kWh)}</td>
                    <td data-label="Cost">{pounds(r.cost) ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="chart-explain" style={{ marginTop: 8 }}>Each day's gas beyond the hot water is shared by how long each room asked for heat (rooms asking at the same time share it). A radiator without its own valve also warms whenever another room's heating, and that heat is in the other rooms' shares.</p>
        </>
      )}

      <p className="chart-explain" style={{ marginTop: 8 }}>
        {data.model
          ? <>Compared on heating days (under 12° outside, with the heating on). Last winter's {data.model.days} heating days give how much gas a day takes for how cold it is (about {data.model.b} kWh for each degree the day averages below 15.5°); this winter's days are set against that, so a colder week doesn't look like a worse one. Within 5% is about the same: the weather (wind, sun) and who's home move it that much. </>
          : data.missing === 'outside' ? <>There's no outside temperature with a history to compare by. Choose one in <a href="#/settings/sources">Settings</a> (a temperature sensor, or a weather service with its own temperature sensor). </>
            : <>Comparing with last winter needs a month of last winter's readings; until then it's this winter's figures only. </>}
        {data.skipped > 0 ? `${data.skipped} day${data.skipped === 1 ? '' : 's'} on Away (or with hardly any gas) ${data.skipped === 1 ? 'isn\'t' : 'aren\'t'} counted. ` : ''}
        {data.latest ? `Readings up to ${dayLabel(data.latest, { weekday: 'short', day: 'numeric', month: 'short' })} (your supplier's figures arrive a day or so late).` : ''}
      </p>
      <p className="chart-explain muted-src">From {data.sources?.gas}{data.sources?.converted ? ' (cubic metres, at 11.2 kWh each)' : ''}{data.sources?.outside ? ` and ${data.sources.outside}` : ''}{data.rate != null ? `, at ${(data.rate * 100).toFixed(2)}p a kWh` : ''}.</p>
    </section>
  );
}

// the chart drawn at the width it's shown at, so its labels stay readable on a phone
function useWidth() {
  const [w, setW] = useState(0);
  const ro = useRef(null);
  const ref = useCallback((el) => {
    ro.current?.disconnect();
    if (!el) return;
    setW(Math.round(el.getBoundingClientRect().width));
    ro.current = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.current.observe(el);
  }, []);
  return [ref, w];
}
const signed = (p) => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(Math.round(p))}%`;

function WeekBars({ weeks }) {
  const [box, width] = useWidth();
  const list = weeks.filter((w) => w.expected != null);
  const max = Math.max(1, ...list.flatMap((w) => [w.used, w.expected]));
  const W = Math.max(280, width || 640); const H = 180; const pad = 26; const top = 24;
  const gw = (W - 8) / list.length; const bw = Math.min(26, gw / 3);
  const y = (val) => H - pad - ((H - pad - top) * val) / max;
  return (
    <>
      <div className="legend-row">
        <span><i className="sw sw-bar" style={{ '--bar': 'var(--c-room)' }} />This winter</span>
        <span><i className="sw sw-bar" style={{ '--bar': 'var(--muted-line)' }} />Last winter at the same temperatures</span>
      </div>
      <div ref={box}><svg className="week-bars" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Gas on heating days each week: this winter against last winter at the same temperatures">
        {list.map((w, i) => {
          const x = 4 + i * gw + gw / 2;
          const p = w.pct;
          return (
            <g key={w.to}>
              <title>{`${dayLabel(w.from)} to ${dayLabel(w.to)}: ${Math.round(w.used)} kWh on ${w.compared} heating days, last winter's line says ${Math.round(w.expected)} kWh (${signed(p)})`}</title>
              <rect className="bar" style={{ '--bar': 'var(--c-room)' }} x={x - bw - 1} y={y(w.used)} width={bw} height={Math.max(1, H - pad - y(w.used))} rx="3" />
              <rect className="bar" style={{ '--bar': 'var(--muted-line)' }} x={x + 1} y={y(w.expected)} width={bw} height={Math.max(1, H - pad - y(w.expected))} rx="3" />
              <text className="axis-label" x={x} y={H - 8} textAnchor="middle">{dayLabel(w.to)}</text>
              <text className={`axis-label tone-${Math.abs(p) < 5 ? 'flat' : p < 0 ? 'good' : 'bad'}`} x={x} y={Math.min(y(w.used), y(w.expected)) - 5} textAnchor="middle">{signed(p)}</text>
            </g>
          );
        })}
      </svg></div>
    </>
  );
}

function WeeksTable({ weeks }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>Week to</th><th>Gas</th><th>Outside</th><th>Heating days</th><th>Against last winter</th></tr></thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.to}>
              <td data-label="Week to">{dayLabel(w.to, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
              <td data-label="Gas">{kwh(w.actual)}{w.cost != null ? <small className="cell-note">{pounds(w.cost)}</small> : null}</td>
              <td data-label="Outside">{deg(w.out)}</td>
              <td data-label="Heating days">{w.compared || '–'}</td>
              <td data-label="Against last winter">{w.pct != null ? `${signed(w.pct)} (${Math.round(w.used)} against ${Math.round(w.expected)} kWh)` : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Each room's radiator valves against a thermometer in the room, with the radiator off. */
export function ThermoCheck({ state }) {
  const rooms = (state.zones || []).filter((z) => z.enabled && z.thermoCheck);
  return (
    <section className="chart-card">
      <div className="chart-head"><h2>Radiator valves against the room's thermometer</h2></div>
      <p className="chart-explain">A radiator valve measures right beside its radiator: often colder than the room while the radiator's off (a cold window or floor beside it). A room that goes by its valves can then be kept warmer than its schedule. Home Control compares them with the room's thermometer (or, for a room going by its valves, one that seems to be in it by name) once the radiator has been off for 45 minutes.</p>
      {rooms.length === 0 ? <p className="chart-explain">Nothing to compare yet: a room needs a thermometer as well as its valves.</p> : (
        <div className="table-wrap">
          <table className="data-table league">
            <thead><tr><th>Room</th><th>Goes by</th><th>Valves, radiator off</th></tr></thead>
            <tbody>
              {rooms.map((z) => {
                const t = z.thermoCheck;
                return (
                  <tr key={z.id}>
                    <td data-label="Room">{z.name}</td>
                    <td data-label="Goes by">{t.using === 'thermometer' ? t.refName : <>its radiator valves<small className="cell-note">{t.refName} seems to be in the room</small></>}</td>
                    <td data-label="Valves, radiator off">{t.offset == null ? <span className="muted">comparing ({t.hours} h so far)</span>
                      : <span className={Math.abs(t.offset) >= 1 && t.using === 'trvs' ? 'tone-bad' : ''}>{t.offset === 0 ? 'the same' : `${Math.abs(t.offset)}° ${t.offset < 0 ? 'lower' : 'higher'}`}</span>}
                      {t.offset != null && <small className="cell-note">{t.using === 'trvs' && Math.abs(t.offset) >= 1 ? <>kept about {Math.max(1, Math.round(Math.abs(t.offset)))}° {t.offset < 0 ? 'warmer' : 'cooler'} than its schedule: <a href={`#/settings/rooms/${z.id}`}>choose its thermometer</a></> : t.using === 'thermometer' && Math.abs(t.offset) >= 0.5 ? 'allowed for if the thermometer goes quiet' : `over ${t.hours} h`}</small>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
