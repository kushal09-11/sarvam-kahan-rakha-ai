'use client';
import { useRef, useState, type ReactNode } from 'react';
import type { Key } from '@/lib/i18n/keys';
import { billCalendar } from '@/lib/ics';
import type { SeenBill } from '@/lib/lock';
import type { Text } from '@/lib/text';
import type { Bill, Repeat } from '@/lib/types';
import { api, shrink } from './client';
import { useText } from './lang';
import { LevelPick, LockIcon, PhotoInput, Sheet } from './parts';

export type Open = Bill & { hidden: false };
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const every = (r: Repeat, t: Text) => (r.every === 1 ? t(`every ${r.unit}`) : t(`every {n} ${r.unit}s`, { n: r.every }));
function when(b: Bill, today: string, t: Text) {
  const late = Math.round((Date.parse(today) - Date.parse(b.due)) / 86_400_000);
  return late > 0 ? t(late === 1 ? 'Late by {n} day' : 'Late by {n} days', { n: late }) : late === 0 ? t('Due today') : t('Due {dateY}', { date: b.due });
}

/** mark draws the picture beside each date, in the way each design wants. */
export function Bills({ mark, bills, ai, guest, approved, today, add, setAdd, load, unlock }: { mark?: (b: Open) => ReactNode; bills: SeenBill[]; ai: boolean; guest: boolean; approved: boolean; add: boolean; setAdd: (on: boolean) => void; today: string; load: () => Promise<void>; unlock: () => void }) {
  const t = useText(), [sheet, setSheet] = useState<string | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState('');
  // Late bills have the oldest dates, so sorting by date puts them first. A one-time bill that is done leaves the list.
  const open = bills.filter((b): b is Open => !b.hidden && !(b.lastDone && !b.repeat)).sort((a, b) => a.due.localeCompare(b.due));
  const shut = bills.filter((b) => b.hidden), editing = open.find((b) => b.id === sheet);
  const done = async (id: string) => { setBusy(id); setErr(''); try { await api('bills', 'PATCH', { id, do: 'done' }); await load(); } catch (e) { setErr((e as Error).message); } setBusy(''); };
  const text = (b: Open) => <><b>{up(t.word(b.name))}</b><small className={b.due < today ? 'late' : ''}>{when(b, today, t)}{b.repeat && `, ${every(b.repeat, t)}`}</small></>;
  return <section><div className="head"><h2>{t('Bills and recharges')}</h2>{!guest && <button className="btn" onClick={() => setAdd(true)}>{t('Add a bill')}</button>}</div>
    {err && <p className="err" role="alert">{t.msg(err)}</p>}
    {open.length + shut.length > 0 ? <ul className="list">
      {open.map((b) => <li key={b.id}>{mark?.(b)}{guest ? <span className="grow">{text(b)}</span> : <button className="itembtn" onClick={() => setSheet(b.id)}>{text(b)}</button>}{b.level === 'locked' && <LockIcon />}
        {!guest && (b.lastDone === today ? <span className="note">{t('Done today')}</span> : <button className="btn" aria-label={t('Done: {bill}', { bill: b.name })} disabled={!!busy} onClick={() => done(b.id)}>{t(busy === b.id ? 'Saving…' : 'Done')}</button>)}</li>)}
      {shut.map((b) => <li key={b.id}><button className="itembtn" onClick={unlock}><b>{up(t.word(b.name))}</b><small>{t('Locked')}</small></button><LockIcon /></li>)}</ul>
      : <p className="note">{t(guest ? 'No bills to show.' : 'No bills yet. Say “Jio recharge ends on 14 January”.')}</p>}
    {add && <BillSheet ai={ai} approved={approved} today={today} close={() => setAdd(false)} load={load} />}
    {/* When the bill locks again it is no longer in the open list, so its sheet closes too. */}
    {editing && <BillSheet key={editing.id} bill={editing} approved={approved} today={today} close={() => setSheet(null)} load={load} />}
  </section>;
}

const CHOICES: [string, Key, Repeat | null][] = [['once', 'Once', null], ['28', 'Every 28 days', { every: 28, unit: 'day' }], ['84', 'Every 84 days', { every: 84, unit: 'day' }], ['month', 'Every month', { every: 1, unit: 'month' }], ['year', 'Every year', { every: 1, unit: 'year' }]];
function choiceOf(r: Repeat | null): string {
  const c = CHOICES.find(([, , x]) => x?.every === r?.every && x?.unit === r?.unit);
  return c ? c[0] : r!.unit === 'day' ? 'own' : 'keep';
}
function BillSheet({ bill, ai, approved, today, close, load }: { bill?: Open; ai?: boolean; approved: boolean; today: string; close: () => void; load: () => Promise<void> }) {
  const t = useText(), [name, setName] = useState(bill?.name ?? ''), [due, setDue] = useState(bill?.due ?? ''), [level, setLevel] = useState<string>(bill?.level ?? 'family');
  const [choice, setChoice] = useState(choiceOf(bill?.repeat ?? null)), [days, setDays] = useState(bill?.repeat?.unit === 'day' ? String(bill.repeat.every) : '');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [warn, setWarn] = useState(false);
  const [reading, setReading] = useState(false), [note, setNote] = useState<Key | ''>(''), read = useRef<{ name: string | null; due: string | null }>({ name: null, due: null }), now = useRef(level); now.current = level;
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
    const url = URL.createObjectURL(new Blob([billCalendar(bill!, new Date(), t('{Bill}: due date', { bill: bill!.name }))], { type: 'text/calendar' })), a = document.createElement('a');
    a.href = url; a.download = `${bill!.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); setWarn(false);
  };
  return <Sheet title={bill ? up(t.word(bill.name)) : t('Add a bill')} close={close}>
    {!bill && ai && (level === 'locked' ? <p className="note">{t('Type locked bills yourself. Locked things are never sent to AI.')}</p> : <>
      <PhotoInput label={t(reading ? 'Reading…' : 'Take a photo of the bill')} onPick={photo} busy={reading || busy} />
      <p className="note">{t('Cover account numbers first. The photo is sent to Sarvam to be read, and it isn’t saved.')}</p></>)}
    {note && <p role="status"><b>{t(note)}</b></p>}
    <form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <label>{t('Name')}<input name="bill" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Jio recharge')} maxLength={60} required /></label>
      <div className="acts"><label>{t('Due date')}<input name="due" type="date" value={due} min="2000-01-01" max="2099-12-31" onChange={(e) => setDue(e.target.value)} required /></label></div>
      <label>{t('Repeats')}<select name="repeat" style={{ width: '100%' }} value={choice} onChange={(e) => setChoice(e.target.value)}>
        {bill?.repeat && choiceOf(bill.repeat) === 'keep' && <option value="keep">{up(every(bill.repeat, t))}</option>}
        {CHOICES.map(([k, x]) => <option key={k} value={k}>{t(x)}</option>)}<option value="own">{t('My own number of days')}</option></select></label>
      {choice === 'own' && <div className="acts"><label>{t('Number of days')}<input name="days" type="number" inputMode="numeric" min={1} max={365} step={1} value={days} onChange={(e) => setDays(e.target.value)} required /></label></div>}
      <div className="acts"><LevelPick value={level} set={setLevel} noLock={!approved} /></div>
      {err && <p className="err" role="alert">{t.msg(err)}</p>}
      <button className="btn main" disabled={busy || reading || !name.trim() || !due}>{t(bill ? 'Save changes' : 'Save bill')}</button></form>
    {bill && <>
      {warn && <p role="alert"><b>{t('This bill is locked, but your calendar isn’t.')}</b> {t('Anyone who can see your calendar will see its name and date.')}</p>}
      <div className="row"><button className="btn" onClick={calendar}>{t(warn ? 'Add it anyway' : 'Add to calendar')}</button>
        <button className={sure ? 'btn warn' : 'link'} disabled={busy} onClick={() => (sure ? run(() => api('bills', 'DELETE', { id: bill.id })) : setSure(true))}>{t(sure ? 'Yes, delete this bill' : 'Delete bill')}</button></div>
      <p className="note">{t('The calendar gets {dateY} only, with a reminder the day before.', { date: bill.due })}</p></>}
  </Sheet>;
}
