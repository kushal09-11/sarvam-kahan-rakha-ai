'use client';
import { useState } from 'react';
import { LANGS } from '@/lib/langs';
import { api } from './client';
import { Sheet } from './parts';
export function Welcome({ done }: { done: () => void }) {
  const [view, setView] = useState<'' | 'start' | 'join'>(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [v, setV] = useState<Record<string, string>>({ lang: 'hi-IN' });
  const go = async (path: string, body?: object) => { setBusy(true); setErr(''); try { await api(path, 'POST', body ?? {}); done(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const f = (k: string, label: string, hint = '', more: object = {}) => <label>{label}{hint && <> <small>{hint}</small></>}<input value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...more} /></label>;
  const lang = <label>Your language<select style={{ width: '100%' }} value={v.lang} onChange={(e) => setV({ ...v, lang: e.target.value })}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label>;
  return <main className="app"><div className="hello"><div><div className="brand" style={{ marginBottom: 28 }}>Kahan Rakha</div>
    <h1>Ask your home where things are.</h1><p>Say where you kept it once. Anyone in the family can ask later, in their own language, and see the exact spot.</p>
    <div className="stack"><button className="btn main" disabled={busy} onClick={() => go('demo')}>Try a sample home</button><button className="btn" onClick={() => setView('start')}>Start my home</button><button className="btn" onClick={() => setView('join')}>Join my family</button></div>
    {err && !view && <p className="err" role="alert">{err}</p>}</div>
    <div className="almirah open" aria-hidden><div className="inside"><span className="fit"><img src="/demo-shelf.jpg" alt="" /><span className="pin" style={{ left: '22%', top: '28%' }} /></span></div></div></div>
    {view === 'start' && <Sheet title="Start my home" close={() => setView('')}>{f('name', 'Home name', '', { placeholder: 'Sharma home' })}{f('owner', 'Your name')}{lang}
      {f('pin', 'Family PIN', '4 to 6 digits. Family uses it to join.', { inputMode: 'numeric', maxLength: 6 })}{f('word', 'Safety word', 'Two words you can say aloud. It opens locked things.', { placeholder: 'A colour and an animal' })}{f('code6', 'Backup code', '6 digits, optional. For a sore throat or a noisy room.', { inputMode: 'numeric', maxLength: 6 })}
      <p className="note">Write the safety word on paper. It is stored scrambled, so nobody can read it back to you.</p>{err && <p className="err" role="alert">{err}</p>}<button className="btn main" disabled={busy} onClick={() => go('home', v)}>Start</button></Sheet>}
    {view === 'join' && <Sheet title="Join my family" close={() => setView('')}>{f('code', 'Home code', 'The owner can see it in the app.', { maxLength: 6, autoCapitalize: 'characters' })}{f('name', 'Your name')}{lang}{f('pin', 'Family PIN', 'Leave empty to join as a guest.', { inputMode: 'numeric', maxLength: 6 })}
      {err && <p className="err" role="alert">{err}</p>}<button className="btn main" disabled={busy} onClick={() => go('join', v)}>Join</button></Sheet>}
  </main>;
}
