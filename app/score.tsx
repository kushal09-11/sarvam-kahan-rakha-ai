'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { RuleId, Score } from '@/lib/score';
import { PAPERS } from '@/lib/types';
import { api } from './client';
import { Rich, useText } from './lang';
import { LevelPick, Sheet } from './parts';

type Thing = 'insurance' | 'paper' | 'medicines';
const isThing = (id: RuleId): id is Thing => id === 'insurance' || id === 'paper' || id === 'medicines';
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** home is only watched: every save, "missing" and "done" loads it again, and the score follows. Guests have no score. */
export function useScore(home: object | null, on: boolean) {
  const [s, setS] = useState<Score | null>(null), [err, setErr] = useState('');
  useEffect(() => { if (!on) return; let old = false; api<Score>('score').then((x) => { if (!old) { setS(x); setErr(''); } }, (e) => { if (!old) setErr((e as Error).message); }); return () => { old = true; }; }, [home, on]);
  return { s, err };
}
export function GharScore({ score: { s, err }, gauge, owner, approved, load, open }: { score: ReturnType<typeof useScore>; gauge?: (points: number) => ReactNode; owner: boolean; approved: boolean; load: () => Promise<void>; open: (id: 'bill' | 'family' | 'insurer' | 'emergency') => void }) {
  const t = useText(), [thing, setThing] = useState<Thing | null>(null);
  const id = s?.nextId, wait = id === 'family' && !owner;
  return <section><div className="head"><h2>{t('Ghar Score')}</h2></div>
    {err && <p className="err" role="alert">{t.msg(err)}</p>}
    {s && <><p className="points"><Rich k="{n} out of 10" parts={{ n: <b>{s.points}</b> }} /></p>
      {gauge?.(s.points)}
      {id ? <><p className="acts"><Rich k="Next: {task}" parts={{ task: <b>{t.msg(s.next!)}</b> }} /></p>{id === 'family' && <p className="note acts">{t(owner ? 'They join with your home code and family PIN. Then tap “Allow unlocking” beside their name.' : 'The owner does this on their own phone.')}</p>}
        {!wait && <button className="btn main" onClick={() => (isThing(id) ? setThing(id) : open(id))}>{t('Do this now')}</button>}</> : <p className="acts">{t('Your home is ready. Everything on the list is done.')}</p>}
      <details className="rules"><summary>{t('See what counts')}</summary><ul className="list">{s.rules.map((r) => <li key={r.id}><span className="grow">{t.msg(r.text)}<small>{t(r.points === 1 ? '{n} point' : '{n} points', { n: r.points })}</small></span>{r.done ? <b>{t('Done')}</b> : <span className="note">{t('Not yet')}</span>}</li>)}</ul></details></>}
    {thing && <ThingSheet thing={thing} approved={approved} close={() => setThing(null)} load={load} />}
  </section>;
}
/** Saves by typing. A locked item is never sent to AI, not even to translate its name. */
function ThingSheet({ thing, approved, close, load }: { thing: Thing; approved: boolean; close: () => void; load: () => Promise<void> }) {
  const t = useText(), [name, setName] = useState(thing === 'insurance' ? 'insurance card' : thing === 'medicines' ? 'medicines' : PAPERS[0]), [where, setWhere] = useState('');
  const [level, setLevel] = useState<string>(thing === 'medicines' ? 'open' : approved ? 'locked' : 'family'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); setErr(''); try { await api('items', 'POST', { name, where, level }); await load(); close(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title={thing === 'paper' ? t('Save an ID paper') : up(t.word(name))} close={close}><form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
    {thing === 'paper' && <div className="acts"><label>{t('Which paper?')}<select name="item" style={{ width: '100%' }} value={name} onChange={(e) => setName(e.target.value)}>{PAPERS.map((p) => <option key={p} value={p}>{up(t.word(p))}</option>)}</select></label></div>}
    <label>{t('Where is it kept?')}<input name="spot" autoComplete="off" value={where} onChange={(e) => setWhere(e.target.value)} placeholder={t('Blue file, top shelf')} maxLength={120} /></label>
    <div className="acts"><LevelPick value={level} set={setLevel} noLock={!approved} /></div>
    {err && <p className="err" role="alert">{t.msg(err)}</p>}<button className="btn main" disabled={busy || !where.trim()}>{t('Save')}</button></form>
    <p className="note">{t('Save where it is kept, not its number. If you lock it, it is never sent to AI.')}</p></Sheet>;
}
