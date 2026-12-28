'use client';
import { useEffect, useState } from 'react';
import type { RuleId, Score } from '@/lib/score';
import { PAPERS } from '@/lib/types';
import { api } from './client';
import { LevelPick, Sheet } from './parts';

type Thing = 'insurance' | 'paper' | 'medicines';
const isThing = (id: RuleId): id is Thing => id === 'insurance' || id === 'paper' || id === 'medicines';
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** home is only watched: every save, "missing" and "done" loads it again, and the score follows. */
export function GharScore({ home, owner, approved, load, open }: { home: object; owner: boolean; approved: boolean; load: () => Promise<void>; open: (id: 'bill' | 'family' | 'insurer' | 'emergency') => void }) {
  const [s, setS] = useState<Score | null>(null), [err, setErr] = useState(''), [thing, setThing] = useState<Thing | null>(null);
  useEffect(() => { let old = false; api<Score>('score').then((x) => { if (!old) { setS(x); setErr(''); } }, (e) => { if (!old) setErr((e as Error).message); }); return () => { old = true; }; }, [home]);
  const id = s?.nextId, wait = id === 'family' && !owner;
  return <section><div className="head"><h2>Ghar Score</h2></div>
    {err && <p className="err" role="alert">{err}</p>}
    {s && <><p className="points"><b>{s.points}</b> out of {s.outOf}</p>
      <div className="bar" aria-hidden>{Array.from({ length: s.outOf }, (_, i) => <i key={i} data-on={i < s.points} />)}</div>
      {id ? <><p className="acts"><b>Next:</b> {s.next}</p>{id === 'family' && <p className="note acts">{owner ? 'They join with your home code and family PIN. Then tap “Allow unlocking” beside their name.' : 'The owner does this on their own phone.'}</p>}
        {!wait && <button className="btn main" onClick={() => (isThing(id) ? setThing(id) : open(id))}>Do this now</button>}</> : <p className="acts">Your home is ready. Everything on the list is done.</p>}
      <details className="rules"><summary>See what counts</summary><ul className="list">{s.rules.map((r) => <li key={r.id}><span className="grow">{r.text}<small>{r.points} {r.points === 1 ? 'point' : 'points'}</small></span>{r.done ? <b>Done</b> : <span className="note">Not yet</span>}</li>)}</ul></details></>}
    {thing && <ThingSheet thing={thing} approved={approved} close={() => setThing(null)} load={load} />}
  </section>;
}
/** Saves by typing, so where the papers are is never sent to AI. */
function ThingSheet({ thing, approved, close, load }: { thing: Thing; approved: boolean; close: () => void; load: () => Promise<void> }) {
  const [name, setName] = useState(thing === 'insurance' ? 'insurance card' : thing === 'medicines' ? 'medicines' : PAPERS[0]), [where, setWhere] = useState('');
  const [level, setLevel] = useState<string>(thing === 'medicines' ? 'open' : approved ? 'locked' : 'family'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); setErr(''); try { await api('items', 'POST', { name, where, level }); await load(); close(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title={thing === 'paper' ? 'Save an ID paper' : up(name)} close={close}><form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
    {thing === 'paper' && <div className="acts"><label>Which paper?<select style={{ width: '100%' }} value={name} onChange={(e) => setName(e.target.value)}>{PAPERS.map((p) => <option key={p} value={p}>{up(p)}</option>)}</select></label></div>}
    <label>Where is it kept?<input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Blue file, top shelf" maxLength={120} /></label>
    <div className="acts"><LevelPick value={level} set={setLevel} noLock={!approved} /></div>
    {err && <p className="err" role="alert">{err}</p>}<button className="btn main" disabled={busy || !where.trim()}>Save</button></form>
    <p className="note">Save where it is kept, not its number. What you type here is not sent to AI.</p></Sheet>;
}
