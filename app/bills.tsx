'use client';
import { useRef, useState } from 'react';
import { addDays } from '@/lib/dates';
import { billCalendar } from '@/lib/ics';
import type { SeenBill } from '@/lib/lock';
import type { Bill, Repeat } from '@/lib/types';
import { api, day, shrink } from './client';
import { LevelPick, LockIcon, PhotoInput, Sheet } from './parts';

type Open = Bill & { hidden: false };
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Dates far ahead need the year. */
const date = (iso: string, today: string) => day(iso) + (iso > addDays(today, 330) || iso < addDays(today, -330) ? ` ${iso.slice(0, 4)}` : '');
const every = (r: Repeat) => (r.every === 1 ? `every ${r.unit}` : `every ${r.every} ${r.unit}s`);
function when(b: Bill, today: string) {
  const late = Math.round((Date.parse(today) - Date.parse(b.due)) / 86_400_000);
  return late > 0 ? `Late by ${late} ${late === 1 ? 'day' : 'days'}` : late === 0 ? 'Due today' : `Due ${date(b.due, today)}`;
}

export function Bills({ bills, ai, guest, approved, today, add, setAdd, load, unlock }: { bills: SeenBill[]; ai: boolean; guest: boolean; approved: boolean; add: boolean; setAdd: (on: boolean) => void; today: string; load: () => Promise<void>; unlock: () => void }) {
  const [sheet, setSheet] = useState<string | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState('');
  // Late bills have the oldest dates, so sorting by date puts them first. A one-time bill that is done leaves the list.
  const open = bills.filter((b): b is Open => !b.hidden && !(b.lastDone && !b.repeat)).sort((a, b) => a.due.localeCompare(b.due));
  const shut = bills.filter((b) => b.hidden), editing = open.find((b) => b.id === sheet);
  const done = async (id: string) => { setBusy(id); setErr(''); try { await api('bills', 'PATCH', { id, do: 'done' }); await load(); } catch (e) { setErr((e as Error).message); } setBusy(''); };
  const text = (b: Open) => <><b>{up(b.name)}</b><small className={b.due < today ? 'late' : ''}>{when(b, today)}{b.repeat && `, ${every(b.repeat)}`}</small></>;
  return <section><div className="head"><h2>Kab hai?</h2>{!guest && <button className="btn" onClick={() => setAdd(true)}>Add a bill</button>}</div>
    {err && <p className="err" role="alert">{err}</p>}
    {open.length + shut.length > 0 ? <ul className="list">
      {open.map((b) => <li key={b.id}>{guest ? <span className="grow">{text(b)}</span> : <button className="itembtn" onClick={() => setSheet(b.id)}>{text(b)}</button>}{b.level === 'locked' && <LockIcon />}
        {!guest && (b.lastDone === today ? <span className="note">Done today</span> : <button className="btn" aria-label={`Done: ${b.name}`} disabled={!!busy} onClick={() => done(b.id)}>{busy === b.id ? 'Saving…' : 'Done'}</button>)}</li>)}
      {shut.map((b) => <li key={b.id}><button className="itembtn" onClick={unlock}><b>{up(b.name)}</b><small>Locked</small></button><LockIcon /></li>)}</ul>
      : <p className="note">{guest ? 'No bills to show.' : 'No bills yet. Say “Jio recharge 14 January ko khatam hoga”.'}</p>}
    {add && <BillSheet ai={ai} approved={approved} today={today} close={() => setAdd(false)} load={load} />}
    {/* When the bill locks again it is no longer in the open list, so its sheet closes too. */}
    {editing && <BillSheet key={editing.id} bill={editing} approved={approved} today={today} close={() => setSheet(null)} load={load} />}
  </section>;
}

const CHOICES: [string, string, Repeat | null][] = [['once', 'Once', null], ['28', 'Every 28 days', { every: 28, unit: 'day' }], ['84', 'Every 84 days', { every: 84, unit: 'day' }], ['month', 'Every month', { every: 1, unit: 'month' }], ['year', 'Every year', { every: 1, unit: 'year' }]];
function choiceOf(r: Repeat | null): string {
  const c = CHOICES.find(([, , x]) => x?.every === r?.every && x?.unit === r?.unit);
  return c ? c[0] : r!.unit === 'day' ? 'own' : 'keep';
}
function BillSheet({ bill, ai, approved, today, close, load }: { bill?: Open; ai?: boolean; approved: boolean; today: string; close: () => void; load: () => Promise<void> }) {
  const [name, setName] = useState(bill?.name ?? ''), [due, setDue] = useState(bill?.due ?? ''), [level, setLevel] = useState<string>(bill?.level ?? 'family');
  const [choice, setChoice] = useState(choiceOf(bill?.repeat ?? null)), [days, setDays] = useState(bill?.repeat?.unit === 'day' ? String(bill.repeat.every) : '');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [warn, setWarn] = useState(false);
  const [reading, setReading] = useState(false), [note, setNote] = useState(''), read = useRef<{ name: string | null; due: string | null }>({ name: null, due: null }), now = useRef(level); now.current = level;
  /** Fills in the form from a photo. Nothing is saved until the person taps Save. */
  const photo = async (f: File) => {
    setReading(true); setErr(''); setNote('');
    try {
      const pic = await shrink(f); if (now.current === 'locked') return;
      const d = new FormData(); d.set('photo', pic, 'p.jpg'); const r = await api<{ name: string | null; due: string | null }>('bill-photo', 'POST', d), last = read.current;
      // What the last photo filled in goes away, so two bills are never mixed. What the person typed stays.
      setName((x) => r.name ?? (x === last.name ? '' : x)); setDue((x) => r.due ?? (x === last.due ? '' : x)); read.current = r;
      setNote(r.name && r.due ? 'Check these before saving.' : r.name ? 'I couldn’t read the date. Check the name and add the date before saving.' : r.due ? 'I couldn’t read the name. Check the date and add the name before saving.' : 'I couldn’t read this bill. Take the photo again, or type it.');
    } catch (e) { setErr((e as Error).message); } finally { setReading(false); }
  };
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await fn(); await load(); close(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const repeat = (): Repeat | null => (choice === 'own' ? { every: Number(days), unit: 'day' } : choice === 'keep' ? bill!.repeat : CHOICES.find(([k]) => k === choice)![2]);
  const save = () => run(() => api('bills', bill ? 'PATCH' : 'POST', { id: bill?.id, name, due, repeat: repeat(), level }));
  const calendar = () => {
    if (bill!.level === 'locked' && !warn) return setWarn(true);
    const url = URL.createObjectURL(new Blob([billCalendar(bill!)], { type: 'text/calendar' })), a = document.createElement('a');
    a.href = url; a.download = `${bill!.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); setWarn(false);
  };
  return <Sheet title={bill ? up(bill.name) : 'Add a bill'} close={close}>
    {!bill && ai && (level === 'locked' ? <p className="note">Type locked bills yourself. Locked things are never sent to AI.</p> : <>
      <PhotoInput label={reading ? 'Reading…' : 'Take a photo of the bill'} onPick={photo} busy={reading || busy} />
      <p className="note">Cover account numbers first. The photo is sent to Sarvam to be read, and it isn’t saved.</p></>)}
    {note && <p role="status"><b>{note}</b></p>}
    <form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jio recharge" maxLength={60} required /></label>
      <div className="acts"><label>Due date<input type="date" value={due} min="2000-01-01" max="2099-12-31" onChange={(e) => setDue(e.target.value)} required /></label></div>
      <label>Repeats<select style={{ width: '100%' }} value={choice} onChange={(e) => setChoice(e.target.value)}>
        {bill?.repeat && choiceOf(bill.repeat) === 'keep' && <option value="keep">{up(every(bill.repeat))}</option>}
        {CHOICES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}<option value="own">My own number of days</option></select></label>
      {choice === 'own' && <div className="acts"><label>Number of days<input type="number" inputMode="numeric" min={1} max={365} step={1} value={days} onChange={(e) => setDays(e.target.value)} required /></label></div>}
      <div className="acts"><LevelPick value={level} set={setLevel} noLock={!approved} /></div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn main" disabled={busy || reading || !name.trim() || !due}>{bill ? 'Save changes' : 'Save bill'}</button></form>
    {bill && <>
      {warn && <p role="alert"><b>This bill is locked, but your calendar isn’t.</b> Anyone who can see your calendar will see its name and date.</p>}
      <div className="row"><button className="btn" onClick={calendar}>{warn ? 'Add it anyway' : 'Add to calendar'}</button>
        <button className={sure ? 'btn warn' : 'link'} disabled={busy} onClick={() => (sure ? run(() => api('bills', 'DELETE', { id: bill.id })) : setSure(true))}>{sure ? 'Yes, delete this bill' : 'Delete bill'}</button></div>
      <p className="note">The calendar gets {date(bill.due, today)} only, with a reminder the day before.</p></>}
  </Sheet>;
}
