'use client';
import { useState } from 'react';
import type { Item } from '@/lib/types';
import { api } from './client';
import { Rich, useText } from './lang';
import { Sheet } from './parts';

const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Who has what. items are only the ones this phone may see. */
export function Lent({ items, guest, today, changing, back, load }: { items: Item[]; guest: boolean; today: string; changing: string; back: (id: string) => void; load: () => Promise<void> }) {
  const t = useText(), [sheet, setSheet] = useState<Item | 'new' | null>(null), lent = items.filter((i) => i.loan);
  const text = (i: Item) => { const { to, since, due } = i.loan!; return <><Rich k="{Who} has the {item}" parts={{ Who: <b>{up(to)}</b>, item: t.word(i.name) }} /><small className={due && due < today ? 'late' : ''}>{due ? t(due < today ? 'Was due {date}' : 'Due {date}', { date: due }) : t('Since {date}', { date: since })}</small></>; };
  return <section><div className="head"><h2>{t('Who has it?')}</h2>{!guest && <button className="btn" onClick={() => setSheet('new')}>{t('Lend something')}</button>}</div>
    {lent.length ? <ul className="list">{lent.map((i) => <li key={i.id}>{guest ? <span className="grow">{text(i)}</span> : <button className="itembtn" onClick={() => setSheet(i)}>{text(i)}</button>}{!guest && <button className="btn" disabled={!!changing} onClick={() => back(i.id)}>{t(changing === i.id ? 'Saving…' : 'It came back')}</button>}</li>)}</ul>
      : <p className="note">{t('Nothing is lent out. Tap “Lend something”, or say “I gave the drill to Sharma ji”.')}</p>}
    {sheet && <LendSheet old={sheet === 'new' ? undefined : sheet} items={items} today={today} close={() => setSheet(null)} load={load} />}</section>;
}
function LendSheet({ old, items, today, close, load }: { old?: Item; items: Item[]; today: string; close: () => void; load: () => Promise<void> }) {
  const t = useText(), [name, setName] = useState(old ? t.word(old.name) : ''), [to, setTo] = useState(old?.loan?.to ?? ''), [since, setSince] = useState(old?.loan?.since ?? today), [due, setDue] = useState(old?.loan?.due ?? '');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => {
    // The list offers names in this language, so a picked name leads back to the saved item.
    const known = old ?? items.find((i) => same(i.name, name) || same(t.word(i.name), name));
    setBusy(true); setErr(''); try { await api('loans', 'POST', { id: known?.id, name, to, since, due: due || null }); await load(); close(); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return <Sheet title={old ? up(t.word(old.name)) : t('Lend something')} close={close}><form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
    {!old && <div className="acts"><label>{t('What did you give?')}<input name="item" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Drill')} list="kr-things" maxLength={60} /></label><datalist id="kr-things">{items.filter((i) => !i.loan).map((i) => <option key={i.id} value={up(t.word(i.name))} />)}</datalist></div>}
    <div className="acts"><label>{t('Who took it?')}<input name="person" autoComplete="off" value={to} onChange={(e) => setTo(e.target.value)} placeholder={t('Sharma ji')} maxLength={40} /></label></div>
    <div className="acts"><label>{t('When did they take it?')}<input name="since" type="date" value={since} min="2000-01-01" max={today} onChange={(e) => setSince(e.target.value)} /></label></div>
    <div className="acts"><label>{t('When will it come back?')} <small>{t('(optional)')}</small><input name="back-by" type="date" value={due} min={since || undefined} max="2099-12-31" onChange={(e) => setDue(e.target.value)} /></label></div>
    {err && <p className="err" role="alert">{t.msg(err)}</p>}<button className="btn main" disabled={busy || !name.trim() || !to.trim() || !since}>{t(busy ? 'Saving…' : old ? 'Save changes' : 'Save')}</button></form></Sheet>;
}
