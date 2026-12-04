// Live updates for a part's pages (Server-Sent Events), with polling to fall back on.
//
// A phone or a Mac that sleeps, or the Home Assistant app sent to the background, can leave the
// connection looking open while nothing more arrives, so a light switched off elsewhere never
// showed. So: the server sends a ping every 25 seconds; when nothing at all has come for 70
// seconds, or the page comes back into view (or the network comes back), it's read afresh and the
// connection made again. If it can't connect, it reads every few seconds and tries again each minute.
import { useEffect, useState } from 'react';

const QUIET_MS = 70000;  // nothing (not even a ping) for this long: the connection's gone
const STALE_MS = 35000;  // back into view after this long without anything: connect again

export function useLive(url, load, { pollMs = 5000 } = {}) {
  const [state, setState] = useState(null);
  const [link, setLink] = useState('connecting'); // 'live' | 'polling' | 'connecting' | 'down'

  useEffect(() => {
    let es = null; let stopped = false; let poller = null; let retry = null;
    let failures = 0; let last = Date.now();
    const poll = async () => {
      try {
        const s = await load();
        if (stopped) return;
        setState(s);
        if (!es || es.readyState !== 1) setLink('polling');
      } catch { if (!stopped) setLink('down'); }
    };
    const stopPolling = () => { clearInterval(poller); poller = null; };
    const startPolling = () => {
      if (stopped) return;
      if (!poller) { poll(); poller = setInterval(poll, pollMs); }
      clearTimeout(retry);
      retry = setTimeout(connect, 60000);
    };
    function connect() {
      if (stopped) return;
      clearTimeout(retry);
      es?.close(); es = null;
      if (typeof EventSource === 'undefined') return startPolling();
      last = Date.now();
      failures = 0;
      try { es = new EventSource(url); } catch { return startPolling(); }
      es.addEventListener('state', (ev) => {
        last = Date.now();
        failures = 0;
        stopPolling();
        setLink('live');
        try { setState(JSON.parse(ev.data)); } catch { /* ignore */ }
      });
      es.addEventListener('ping', () => { last = Date.now(); });
      es.onerror = () => {
        failures++;
        if (failures >= 2) { es?.close(); es = null; startPolling(); }
      };
    }
    connect();

    // open, but nothing for a while (not even the server's ping): it's gone without saying so
    const watchdog = setInterval(() => {
      if (stopped || !es || es.readyState === 0 || Date.now() - last < QUIET_MS) return;
      poll();
      connect();
    }, 15000);
    // back from sleep or the background: catch up at once, and connect again if it's been a while
    const wake = () => {
      if (stopped || document.visibilityState !== 'visible') return;
      poll();
      if (!es || Date.now() - last > STALE_MS) connect();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      es?.close();
      stopPolling();
      clearTimeout(retry);
      clearInterval(watchdog);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
      window.removeEventListener('online', wake);
    };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, setState, link };
}
