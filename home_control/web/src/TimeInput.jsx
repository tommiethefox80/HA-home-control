// A time box for every part. On a phone or tablet it's the browser's own (a wheel or a list); on a
// computer it's a plain box you type the time into ("18:30", "1830", "6:30", "18"), with the up and
// down arrow keys moving it by 5 minutes (an hour with Shift). The Home Assistant app on a Mac
// crashed opening its own time picker from a lighting schedule, so a computer never opens one.
//
// Drop-in for <input type="time">: onChange gets { target: { value: 'HH:MM' } }. A typed time is
// passed on once it's complete (four digits, or hours:minutes) and tidied up when you leave the box.
import { useEffect, useRef, useState } from 'react';

const touch = () => {
  try { return window.matchMedia('(pointer: coarse)').matches; } catch { return false; }
};

/** "18:30", "1830", "830", "6:30", "18", "6.30" → "HH:MM", or null. */
export function parseTime(s) {
  const t = String(s ?? '').trim().replace(/[.h\s]/gi, ':');
  let m = /^(\d{1,2}):(\d{2})$/.exec(t) || /^(\d{1,2})(\d{2})$/.exec(t);
  if (!m) { const h = /^(\d{1,2}):?$/.exec(t); if (h) m = [null, h[1], '00']; }
  if (!m) return null;
  const h = Number(m[1]); const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

/** Typed far enough to be sure: hours and two minute digits. */
const complete = (s) => /^\d{1,2}[:.h]\d{2}$/i.test(s.trim()) || /^\d{4}$/.test(s.trim());

export function TimeInput({ value, onChange, onBlur, onKeyDown, step, className = '', ...rest }) {
  const native = useRef(touch()).current;
  const [draft, setDraft] = useState(value || '');
  const editing = useRef(false);
  const justFocused = useRef(false);
  useEffect(() => { if (!editing.current) setDraft(value || ''); }, [value]);
  const send = (t) => onChange?.({ target: { value: t }, currentTarget: { value: t } });

  if (native) {
    return <input type="time" value={value || ''} step={step} onChange={onChange} onBlur={onBlur} onKeyDown={onKeyDown} className={className} {...rest} />;
  }
  const nudge = (mins) => {
    const base = parseTime(draft) || value || '12:00';
    const [h, m] = base.split(':').map(Number);
    let x = h * 60 + m + mins;
    if (Math.abs(mins) < 60) x = Math.round(x / 5) * 5;
    x = ((x % 1440) + 1440) % 1440;
    const t = `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
    setDraft(t);
    if (t !== value) send(t);
  };
  return (
    <input type="text" inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={5} size={5} placeholder="hh:mm"
      className={`time-text ${className}`.trim()} data-time-text="" value={draft}
      // (the whole time selected, so typing replaces it; a click that focused it doesn't then drop the selection)
      onFocus={(e) => { editing.current = true; justFocused.current = true; e.target.select(); }}
      onMouseUp={(e) => { if (justFocused.current) e.preventDefault(); justFocused.current = false; }}
      onChange={(e) => {
        const s = e.target.value.replace(/[^\d:.h]/gi, '');
        setDraft(s);
        const t = complete(s) ? parseTime(s) : null;
        if (t && t !== value) send(t);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          nudge((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 60 : 5));
        } else if (e.key === 'Enter') e.currentTarget.blur();
        onKeyDown?.(e);
      }}
      onBlur={(e) => {
        editing.current = false;
        const t = parseTime(draft);
        if (t && t !== value) send(t);
        setDraft(t || value || '');
        // (the time it ends up at, as e.target.value: a change made just now hasn't reached the page's state yet)
        onBlur?.({ type: 'blur', target: { value: t || value || '' }, currentTarget: e.currentTarget, relatedTarget: e.relatedTarget });
      }}
      {...rest} />
  );
}
