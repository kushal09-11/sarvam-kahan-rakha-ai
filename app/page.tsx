'use client';
import { useEffect, useRef, useState } from 'react';
import { LANGS } from '@/lib/langs';
import { latest } from '@/lib/latest';
import type { SeenBill } from '@/lib/lock';
import type { Contact, Item, Level, Member, Pin } from '@/lib/types';
import { Bills } from './bills';
import { api, CHECK, day, shrink } from './client';
import { Contacts, type Kind } from './contacts';
import { LevelPick, LockIcon, Mic, Photo, PhotoInput, Sheet, Slow } from './parts';
import { GharScore } from './score';
import { Welcome } from './welcome';

type Seen = (Item & { hidden: false }) | { id: string; name: string; level: Level; hidden: true };
type PlaceV = { id: string; name: string; level: Level; photo: string | null; photoAt: string | null; photoLocked: boolean; noAi: boolean };
type State = { ai: boolean; home: { name: string; code: string | null; demo: boolean } | null; me: Member; until: number; items: Seen[]; bills: SeenBill[]; contacts: Contact[]; places: PlaceV[]; members: Member[]; alerts: { at: string; text: string }[] };
type Ans = { kind: string; text: string; lang: string; itemId?: string; placeId?: string | null; pin?: Pin | null; choices?: { id: string; name: string }[]; hush?: boolean };
type Req = { text?: string; itemId?: string };
/** Locked bills go back to a name only, even when the phone has no internet to reload. */
const shutBill = (b: SeenBill): SeenBill => (b.level === 'locked' ? { id: b.id, name: b.name, level: b.level, hidden: true } : b);
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function App() {
  const [s, setS] = useState<State | null>(null);
  const [ans, setAns] = useState<Ans | null>(null), [heard, setHeard] = useState(''), [err, setErr] = useState('');
  const [mode, setMode] = useState<'' | 'listen' | 'think'>(''), [typed, setTyped] = useState('');
  const [placeId, setPlaceId] = useState<string | null>(null), [adding, setAdding] = useState(false), [unlock, setUnlock] = useState<{ then?: Req } | null>(null);
  const [addBill, setAddBill] = useState(false), [contact, setContact] = useState<Kind | null>(null);
  const [changing, setChanging] = useState(''), [sureItem, setSureItem] = useState('');
  const sound = useRef<HTMLAudioElement | null>(null);
  const [load] = useState(() => latest(() => api<State>('home'), setS, (e) => setErr(e.message)));
  useEffect(() => { load(); window.addEventListener(CHECK, load); return () => window.removeEventListener(CHECK, load); }, [load]);
  const hide = () => { setAns((a) => (a?.hush ? null : a)); setPlaceId(null); setS((x) => x && { ...x, bills: x.bills.map(shutBill) }); };
  // When the five minutes end, the locked picture leaves the screen too.
  useEffect(() => { if (!s?.until) return; const t = setTimeout(() => { hide(); load(); }, Math.max(0, s.until - Date.now()) + 300); return () => clearTimeout(t); }, [s?.until, load]);

  const say = async (a: Ans) => { if (!s?.ai || a.hush) return; try { const { mp3 } = await api('speak', 'POST', { text: a.text, lang: a.lang }); if (!mp3) return; (sound.current ??= new Audio()).src = `data:audio/mpeg;base64,${mp3}`; await sound.current.play(); } catch { /* The answer is already on the screen. */ } };
  const ask = async (q: Req) => {
    setErr(''); setMode('think');
    try { const a = await api<Ans>('ask', 'POST', q); setAns(a); setTyped(''); if (a.kind === 'locked') { if (s?.me.role !== 'guest') setUnlock({ then: q }); } else { say(a); if (a.kind === 'saved') load(); } }
    catch (e) { setErr((e as Error).message); } setMode('');
  };
  const spoke = async (b: Blob) => { setErr(''); setMode('think'); try { const f = new FormData(); f.set('audio', b); const { text } = await api('hear', 'POST', f); setHeard(text); await ask({ text }); } catch (e) { setErr((e as Error).message); setMode(''); } };
  const change = async (body: { id: string; do: string }, after?: () => void) => { setChanging(body.id); setErr(''); try { await api('items', 'PATCH', body); after?.(); await load(); } catch (e) { setErr((e as Error).message); } setChanging(''); setSureItem(''); };

  if (!s) return <main className="app">{err ? <><p className="err">{err}</p><button className="btn" onClick={() => { setErr(''); load(); }}>Try again</button></> : <p className="note">Opening…</p>}<Slow bar /></main>;
  if (!s.home) return <Welcome done={load} />;
  const guest = s.me.role === 'guest', lang = s.me.lang;
  const item = s.items.find((i): i is Item & { hidden: false } => !i.hidden && i.id === ans?.itemId);
  const spot = ans && ['found', 'saved'].includes(ans.kind) && !item?.loan && !item?.missing ? s.places.find((p) => p.id === ans.placeId && p.photo) : undefined;
  const lent = s.items.filter((i): i is Item & { hidden: false } => !i.hidden && !!i.loan);
  const line = mode === 'listen' ? 'Listening. Tap to stop.' : mode === 'think' ? 'Looking…' : ans?.text ?? 'What are you looking for?';
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

  return <main className="app"><Slow bar />
    <header className="top"><div className="brand">Kahan Rakha<small>{s.home.name}</small></div>
      <select aria-label="Your language" value={lang} onChange={async (e) => { await api('home', 'PATCH', { lang: e.target.value }).catch((x) => setErr(x.message)); load(); }}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></header>
    {s.home.demo && <p className="demo">This is a sample home, and only you can see your copy. Ask for the insurance card. The safety word is <b>neela hathi</b>.</p>}
    <div className="cols">
      <div className="left">
        {heard && ans && !mode && <p className="heard">You said: {heard}</p>}
        <h1 className={`say ${line.length > 60 ? 'long' : ''}`} aria-live="polite">{line}</h1>
        <div className={`almirah ${spot && !mode ? 'open' : 'shut'}`}>
          <div className="inside">{spot && <Photo id={spot.photo!} alt={`${spot.name}, with ${item?.name ?? 'the item'} marked`}>{ans?.pin && <span className="pin" style={{ left: `${ans.pin.x}%`, top: `${ans.pin.y}%` }} />}<span className="date">Photo from {day(spot.photoAt!)}</span></Photo>}</div>
          <div className="door l" /><div className="door r" />
          <Mic big className="mic" label="Tap and ask, or say where you kept something" busy={mode === 'think'} onAudio={spoke} onErr={setErr} onLive={(on) => { if (on) sound.current?.pause(); setMode(on ? 'listen' : ''); }} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        {ans?.kind === 'choose' && <div className="row acts">{ans.choices!.map((c) => <button className="btn" key={c.id} onClick={() => ask({ itemId: c.id })}>{up(c.name)}</button>)}</div>}
        {ans?.kind === 'locked' && !guest && <div className="acts"><button className="btn main" onClick={() => setUnlock({ then: { itemId: ans.itemId } })}>Unlock</button></div>}
        {ans && item && !mode && <div className="row acts">
          {s.ai && !ans.hush && <button className="btn" onClick={() => say(ans)}>Play again</button>}
          {!guest && !item.missing && !item.loan && <button className="btn warn" disabled={!!changing} onClick={() => change({ id: item.id, do: 'missing' }, () => ask({ itemId: item.id }))}>{changing ? 'Saving…' : 'Not here anymore'}</button>}
          {!guest && item.missing && <button className="btn" disabled={!!changing} onClick={() => change({ id: item.id, do: 'back' }, () => ask({ itemId: item.id }))}>{changing ? 'Saving…' : 'It is back in its place'}</button>}
          {!guest && item.loan && <button className="btn" disabled={!!changing} onClick={() => change({ id: item.id, do: 'back' }, () => ask({ itemId: item.id }))}>{changing ? 'Saving…' : 'It came back'}</button>}
          {!guest && <button className={sureItem === item.id ? 'btn warn' : 'link'} disabled={!!changing} onClick={() => (sureItem === item.id ? change({ id: item.id, do: 'delete' }, () => setAns(null)) : setSureItem(item.id))}>{sureItem === item.id ? `Yes, delete the ${item.name}` : 'Delete'}</button>}</div>}
        <form className="row" onSubmit={(e) => { e.preventDefault(); setHeard(''); if (typed.trim()) ask({ text: typed }); }}><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Torch kahan hai?" aria-label="Type instead" maxLength={300} /><button className="btn main" disabled={!!mode}>Ask</button></form>
        {!s.ai && <p className="note acts">Voice is off until a Sarvam key is added. Typing works in Hindi and English.</p>}
        {!!s.until && <button className="link" onClick={async () => { setErr(''); hide(); try { await api('unlock', 'DELETE'); setAns(null); load(); } catch (e) { setErr(`Not locked yet. ${(e as Error).message}`); } }}>Lock again now</button>}
      </div>
      <div>
        <section><div className="head"><h2>Places</h2>{!guest && <button className="btn" onClick={() => setAdding(true)}>Add a photo</button>}</div>
          {s.places.length ? <div className="places">{s.places.map((p) => <button className="place" key={p.id} onClick={() => (p.photoLocked || p.name === 'Locked place' ? setUnlock({}) : setPlaceId(p.id))}><span className="pic">{p.photo ? <img src={`/api/photo/${p.photo}`} alt="" loading="lazy" /> : p.photoLocked ? <LockIcon /> : null}</span>{p.name}<small>{p.photo ? `Photo from ${day(p.photoAt!)}` : p.photoLocked ? 'Photo is locked' : 'No photo'}</small></button>)}</div>
            : <p className="note">Take a photo of an almirah or shelf, then tap where each thing is kept.</p>}</section>
        <Bills bills={s.bills} ai={s.ai} guest={guest} approved={s.me.approved} today={today} add={addBill} setAdd={setAddBill} load={load} unlock={() => setUnlock({})} />
        <section><div className="head"><h2>Who has it?</h2></div>
          {lent.length ? <ul className="list">{lent.map((i) => <li key={i.id}><span className="grow"><b>{up(i.loan!.to)}</b> has the {i.name}<small className={i.loan!.due && i.loan!.due < today ? 'late' : ''}>{i.loan!.due ? `${i.loan!.due < today ? 'Was due' : 'Due'} ${day(i.loan!.due)}` : `Since ${day(i.loan!.since)}`}</small></span>{!guest && <button className="btn" disabled={!!changing} onClick={() => change({ id: i.id, do: 'back' })}>{changing === i.id ? 'Saving…' : 'It came back'}</button>}</li>)}</ul>
            : <p className="note">Nothing is lent out. Say “Drill Sharma ji ko di” when you give something.</p>}</section>
        {!guest && <GharScore home={s} owner={s.me.role === 'owner'} approved={s.me.approved} load={load} open={(id) => (id === 'bill' ? setAddBill(true) : id === 'family' ? document.getElementById('family')?.scrollIntoView({ behavior: 'smooth' }) : setContact(id))} />}
        {!guest && <Contacts contacts={s.contacts} edit={contact} setEdit={setContact} load={load} />}
        {s.items.length > 0 && <section><div className="head"><h2>Everything saved</h2></div><ul className="list">{s.items.map((i) => <li key={i.id}><button className="itembtn" onClick={() => { setHeard(''); window.scrollTo({ top: 0, behavior: 'smooth' }); ask({ itemId: i.id }); }}><b>{up(i.name)}</b><small>{i.hidden ? 'Locked' : i.loan ? `With ${i.loan.to}` : i.missing ? 'Not in its place' : [i.placeText, s.places.find((p) => p.id === i.placeId)?.name].filter(Boolean).join(', ')}</small></button>{i.level === 'locked' && <LockIcon />}</li>)}</ul></section>}
        {s.me.role === 'owner' && <Family s={s} load={load} />}
        <button className="link" onClick={async () => { setErr(''); try { await api('home', 'DELETE'); setAns(null); load(); } catch (e) { setErr((e as Error).message); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}>{s.home.demo ? 'Leave the sample home' : 'Leave this home on this phone'}</button>
      </div>
    </div>
    {unlock && <Unlock s={s} close={() => setUnlock(null)} done={async () => { const q = unlock.then; setUnlock(null); await load(); if (q) ask(q); }} />}
    {adding && <AddPlace s={s} close={() => setAdding(false)} done={async (id) => { await load(); setAdding(false); setPlaceId(id); }} />}
    {placeId && s.places.some((p) => p.id === placeId) && <PlaceSheet s={s} p={s.places.find((p) => p.id === placeId)!} close={() => setPlaceId(null)} load={load} />}
  </main>;
}

function Unlock({ s, close, done }: { s: State; close: () => void; done: () => void }) {
  const [word, setWord] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const send = async (b: object | FormData) => { setBusy(true); setErr(''); try { await api('unlock', 'POST', b); done(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title="Unlock for 5 minutes" close={close}>
    <form className="sheetform" onSubmit={(e) => { e.preventDefault(); send({ word }); }}><label>Safety word or 6-digit code<input type="password" autoFocus autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} /></label>
      <div className="row acts"><button className="btn main" disabled={busy || !word.trim()}>Unlock</button>{s.ai && <Mic label="Say it" busy={busy} onErr={setErr} onAudio={(b) => { const f = new FormData(); f.set('audio', b); send(f); }} />}</div></form>
    {err && <p className="err" role="alert">{err}</p>}<p className="note">Five wrong tries lock it for 15 minutes and tell the owner.{s.ai && ' “Say it” sends your voice to Sarvam to be written down. Typing keeps the word in this app.'}</p></Sheet>;
}
function AddPlace({ s, close, done }: { s: State; close: () => void; done: (id: string) => void }) {
  const [name, setName] = useState(''), [level, setLevel] = useState('open'), [pic, setPic] = useState<Blob | null>(null), [url, setUrl] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const pick = async (f: File) => { setErr(''); try { const b = await shrink(f); setPic(b); setUrl(URL.createObjectURL(b)); } catch (e) { setErr((e as Error).message); } };
  const save = async () => { setBusy(true); setErr(''); try { const f = new FormData(); f.set('name', name); f.set('level', level); if (pic) f.set('photo', pic, 'p.jpg'); done((await api('places', 'POST', f)).id); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title="Add a place" close={close}>
    {url && <img src={url} alt="The photo you took" style={{ width: '100%', maxHeight: '40vh', objectFit: 'contain', background: '#2C3F38' }} />}
    <PhotoInput label={pic ? 'Take it again' : 'Take a photo'} onPick={pick} main={!pic} />
    <p className="note">Keep faces, cash and papers with numbers out of the photo. Its hidden location data is removed.</p>
    <label>Name of the place<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Bedroom almirah" maxLength={60} /></label>
    <LevelPick value={level} set={setLevel} noLock={!s.me.approved} />
    {err && <p className="err" role="alert">{err}</p>}<button className="btn main" disabled={busy || !name.trim() || !pic} onClick={save}>Save place</button></Sheet>;
}
function PlaceSheet({ s, p, close, load }: { s: State; p: PlaceV; close: () => void; load: () => Promise<void> }) {
  const [pin, setPin] = useState<Pin | null>(null), [name, setName] = useState(''), [where, setWhere] = useState(''), [level, setLevel] = useState<string>(p.level);
  const top = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null); const show = (r: typeof top) => setTimeout(() => r.current?.scrollIntoView({ block: 'start' }), 50);
  const [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [ideas, setIdeas] = useState<{ item: string; where: string }[] | null>(null), [sure, setSure] = useState(false);
  const guest = s.me.role === 'guest'; const here = s.items.filter((i): i is Item & { hidden: false } => !i.hidden && i.placeId === p.id);
  const wrap = async (fn: () => Promise<string | void>) => { setBusy(true); setErr(''); setMsg(''); try { const m = await fn(); if (m) { setMsg(m); show(top); } } catch (e) { setErr((e as Error).message); show(top); } setBusy(false); };
  const save = () => wrap(async () => { const a = await api('items', 'POST', { name, where, level, placeId: p.id, pin }); setIdeas((x) => x?.filter((t) => t.item !== name) ?? null); setName(''); setWhere(''); setPin(null); setLevel(p.level); await load(); return a.text; });
  const voice = (b: Blob) => wrap(async () => { const f = new FormData(); f.set('audio', b); const { text } = await api('hear', 'POST', f); const a = await api('ask', 'POST', { text, placeId: p.id, pin }); if (a.kind === 'saved') setPin(null); await load(); return a.text; });
  return <Sheet title={p.name} close={close}>
    <div ref={top}>{(err || msg) && (err ? <p className="err" role="alert">{err}</p> : <p role="status"><b>{msg}</b></p>)}</div>
    {p.photo ? <><button type="button" className="tap" aria-label="Tap the spot where it is kept" disabled={guest} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX) setPin({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }}>
      <img src={`/api/photo/${p.photo}`} alt={p.name} />{here.map((i) => i.pin && !i.missing && <span className="dot" key={i.id} style={{ left: `${i.pin.x}%`, top: `${i.pin.y}%` }}>{i.name}</span>)}{pin && <span className="pin" style={{ left: `${pin.x}%`, top: `${pin.y}%` }} />}<span className="date">Photo from {day(p.photoAt!)}</span></button></> : <p className="note">This place has no photo yet.</p>}
    {!guest && <>
      {ideas && (ideas.length ? <div ref={list}><h3>Save these?</h3><p className="note">The AI can be wrong. Check each one, then tap its spot in the photo.</p><ul className="list">{ideas.map((t) => <li key={t.item}><span className="grow"><b>{up(t.item)}</b><small>{t.where}</small></span><button className="btn" onClick={() => { setName(t.item); setWhere(t.where); setMsg(`Tap the ${t.item} in the photo, then save.`); show(top); }}>Yes</button><button className="link" onClick={() => setIdeas(ideas.filter((x) => x !== t))}>No</button></li>)}</ul></div> : <p className="note">Nothing new to suggest. Tap a spot and name it yourself.</p>)}
      <form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h3>{pin ? 'What is kept here?' : 'Tap the photo where something is kept, then name it'}</h3>
        <div className="row acts"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Passport" aria-label="Item name" maxLength={60} />{s.ai && !p.noAi && <Mic label="Speak" busy={busy} onAudio={voice} onErr={setErr} />}</div>
        <label>Exact spot <small>(optional)</small><input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Blue file, top shelf" maxLength={120} /></label>
        <div className="acts"><LevelPick value={level} set={setLevel} noLock={!s.me.approved} /></div><button className="btn main" disabled={busy || !name.trim()}>Save item</button></form>
      {p.noAi ? <p className="note">This place is private, so its photo and what you type here are never sent to AI.</p> : s.ai && p.photo && !ideas && <button className="btn" disabled={busy} onClick={() => wrap(async () => { setIdeas((await api('suggest', 'POST', { placeId: p.id })).things); show(list); })}>{busy ? 'Looking…' : 'Find things in this photo'}</button>}</>}
    {here.length > 0 && <ul className="list">{here.map((i) => <li key={i.id}><span className="grow"><b>{up(i.name)}</b><small>{i.missing ? 'Not here anymore' : i.placeText}</small></span>{!guest && !i.missing && <button className="btn warn" onClick={() => wrap(async () => { await api('items', 'PATCH', { id: i.id, do: 'missing' }); await load(); })}>Not here anymore</button>}{!guest && i.missing && <button className="btn" onClick={() => wrap(async () => { await api('items', 'PATCH', { id: i.id, do: 'delete' }); await load(); })}>Remove</button>}</li>)}</ul>}
    {!guest && <div className="row"><PhotoInput label="Take a new photo" onPick={(f) => wrap(async () => { const d = new FormData(); d.set('id', p.id); d.set('photo', await shrink(f), 'p.jpg'); await api('places', 'PATCH', d); await load(); return 'New photo saved. Check that each label is still on the right spot.'; })} />
      <button className={sure ? 'btn warn' : 'link'} onClick={() => (sure ? wrap(async () => { await api('places', 'DELETE', { id: p.id }); close(); await load(); }) : setSure(true))}>{sure ? 'Yes, delete this photo and place' : 'Delete place'}</button></div>}
  </Sheet>;
}
function Family({ s, load }: { s: State; load: () => void }) {
  const [err, setErr] = useState(''), [sure, setSure] = useState(''); const go = async (b: object) => { setErr(''); try { await api('members', 'PATCH', b); load(); } catch (e) { setErr((e as Error).message); } setSure(''); };
  return <section id="family"><div className="head"><h2>Family</h2><span>Home code <b>{s.home!.code}</b></span></div>{err && <p className="err">{err}</p>}
    <ul className="list">{s.members.map((m) => <li key={m.id}><span className="grow"><b>{m.name}</b><small>{m.role === 'owner' ? 'Owner' : m.role === 'guest' ? 'Guest' : m.approved ? 'Can unlock with the safety word' : 'Cannot open locked things'}</small></span>{m.role === 'family' && <button className="btn" onClick={() => go({ id: m.id, approved: !m.approved })}>{m.approved ? 'Stop unlocking' : 'Allow unlocking'}</button>}{m.role !== 'owner' && <button className={sure === m.id ? 'btn warn' : 'link'} onClick={() => (sure === m.id ? go({ id: m.id, remove: true }) : setSure(m.id))}>{sure === m.id ? `Yes, remove ${m.name}` : 'Remove'}</button>}</li>)}</ul>
    {s.alerts.length > 0 && <><h3 style={{ marginTop: 18 }}>Recent activity</h3><ul className="list">{s.alerts.slice(0, 5).map((a) => <li key={a.at + a.text}><span className="grow">{a.text}<small>{new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></span></li>)}</ul></>}</section>;
}
