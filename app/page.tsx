'use client';
import { useEffect, useRef, useState } from 'react';
import { LANGS } from '@/lib/langs';
import { latest } from '@/lib/latest';
import type { SeenBill } from '@/lib/lock';
import type { Line, Words } from '@/lib/text';
import type { Contact, Item, Lang, Level, Member, Pin } from '@/lib/types';
import { Bills } from './bills';
import { api, CHECK, shrink } from './client';
import { Contacts, type Kind } from './contacts';
import { LangBox, Rich, useLang, useText } from './lang';
import { Lent } from './lend';
import { LevelPick, LockIcon, Mic, Photo, PhotoInput, PlacePic, Sheet, Slow, useLean } from './parts';
import { GharScore } from './score';
import { Spot } from './spot';
import { Welcome } from './welcome';

type Seen = (Item & { hidden: false }) | { id: string; name: string; level: Level; hidden: true };
type PlaceV = { id: string; name: string; level: Level; photo: string | null; photoAt: string | null; photoLocked: boolean; noAi: boolean };
type State = { words: Words; untranslated: number; ai: boolean; home: { name: string; code: string | null; demo: boolean } | null; me: Member; until: number; items: Seen[]; bills: SeenBill[]; contacts: Contact[]; places: PlaceV[]; members: Member[]; alerts: { at: string; text: string }[] };
type Ans = { kind: string; text: string; lang: string; say?: Line[]; itemId?: string; placeId?: string | null; pin?: Pin | null; choices?: { id: string; name: string }[]; hush?: boolean };
type Req = { text?: string; itemId?: string };
/** Locked bills go back to a name only, even when the phone has no internet to reload. */
const shutBill = (b: SeenBill): SeenBill => (b.level === 'locked' ? { id: b.id, name: b.name, level: b.level, hidden: true } : b);
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function App() { return <LangBox><Main /><Spot /></LangBox>; }
function Main() {
  const { t, ready, pick, know } = useLang();
  const [s, setS] = useState<State | null>(null);
  const [ans, setAns] = useState<Ans | null>(null), [heard, setHeard] = useState(''), [err, setErr] = useState('');
  const [mode, setMode] = useState<'' | 'listen' | 'think'>(''), [typed, setTyped] = useState('');
  const [placeId, setPlaceId] = useState<string | null>(null), [adding, setAdding] = useState(false), [unlock, setUnlock] = useState<{ then?: Req } | null>(null);
  const [addBill, setAddBill] = useState(false), [contact, setContact] = useState<Kind | null>(null);
  const [changing, setChanging] = useState(''), [sureItem, setSureItem] = useState('');
  const sound = useRef<HTMLAudioElement | null>(null);
  const almirah = useLean<HTMLDivElement>(ready && !!s?.home);
  const [load] = useState(() => latest(() => api<State>('home'), setS, (e) => setErr(e.message)));
  useEffect(() => { load(); window.addEventListener(CHECK, load); return () => window.removeEventListener(CHECK, load); }, [load]);
  // The home remembers each person's language, so the screen follows it on every phone.
  useEffect(() => { if (s?.home) pick(s.me.lang); }, [s?.me?.lang, !!s?.home, pick]);
  useEffect(() => { know(s?.words ?? {}); }, [s?.words, know]);
  // Names other people typed are translated once, in the background. The list is readable before that.
  const asked = useRef('');
  useEffect(() => { if (!s?.home || !s.untranslated) return; const key = `${s.me.lang} ${s.untranslated}`; if (asked.current === key) return; asked.current = key; api('words', 'POST', {}).then((r) => { if (r.added) load(); }, () => {}); }, [s, load]);
  const hide = () => { setAns((a) => (a?.hush ? null : a)); setPlaceId(null); setS((x) => x && { ...x, bills: x.bills.map(shutBill) }); };
  // When the five minutes end, the locked picture leaves the screen too.
  useEffect(() => { if (!s?.until) return; const t = setTimeout(() => { hide(); load(); }, Math.max(0, s.until - Date.now()) + 300); return () => clearTimeout(t); }, [s?.until, load]);

  /** An answer already on the screen changes language too. */
  const shown = (a: Ans) => (a.say && a.lang !== t.lang ? t.all(a.say) : a.text);
  const say = async (a: Ans) => { if (!s?.ai || a.hush) return; try { const { mp3 } = await api('speak', 'POST', { text: shown(a), lang: a.say ? t.lang : a.lang }); if (!mp3) return; (sound.current ??= new Audio()).src = `data:audio/mpeg;base64,${mp3}`; await sound.current.play(); } catch { /* The answer is already on the screen. */ } };
  const ask = async (q: Req) => {
    setErr(''); setMode('think');
    try { const a = await api<Ans>('ask', 'POST', q); setAns(a); setTyped(''); if (a.kind === 'locked') { if (s?.me.role !== 'guest') setUnlock({ then: q }); } else { say(a); if (a.kind === 'saved') load(); } }
    catch (e) { setErr((e as Error).message); } setMode('');
  };
  const spoke = async (b: Blob) => { setErr(''); setMode('think'); try { const f = new FormData(); f.set('audio', b); const { text } = await api('hear', 'POST', f); setHeard(text); await ask({ text }); } catch (e) { setErr((e as Error).message); setMode(''); } };
  const change = async (body: { id: string; do: string }, after?: () => void) => { setChanging(body.id); setErr(''); try { await api('items', 'PATCH', body); after?.(); await load(); } catch (e) { setErr((e as Error).message); } setChanging(''); setSureItem(''); };

  if (!s || !ready) return <main className="app">{err ? <><p className="err">{t.msg(err)}</p><button className="btn" onClick={() => { setErr(''); load(); }}>{t('Try again')}</button></> : <p className="note">{t('Opening…')}</p>}<Slow bar /></main>;
  if (!s.home) return <Welcome done={load} />;
  const guest = s.me.role === 'guest', lang = t.lang;
  const item = s.items.find((i): i is Item & { hidden: false } => !i.hidden && i.id === ans?.itemId);
  const spot = ans && ['found', 'saved'].includes(ans.kind) && !item?.loan && !item?.missing ? s.places.find((p) => p.id === ans.placeId && p.photo) : undefined;
  const line = mode === 'listen' ? t('Listening. Tap to stop.') : mode === 'think' ? t('Looking…') : ans ? shown(ans) : t('What are you looking for?');
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

  return <main className="app"><Slow bar />
    <header className="top"><div className="brand">Kahan Rakha<small>{t.word(s.home.name)}</small></div>
      <select name="language" aria-label={t('Your language')} value={lang} onChange={async (e) => { const to = e.target.value as Lang; setErr(''); sound.current?.pause(); if (!(await pick(to))) return setErr('No internet. Check your connection and try again.'); try { await api('home', 'PATCH', { lang: to }); await load(); } catch (x) { setErr((x as Error).message); pick(s.me.lang); } }}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></header>
    {s.home.demo && <p className="demo"><Rich k="This is a sample home, and only you can see your copy. Ask for the insurance card. The safety word is {word}." parts={{ word: <b>neela hathi</b> }} /></p>}
    <div className="cols">
      <div className="left">
        {heard && ans && !mode && <p className="heard">{t('You said: {text}', { text: heard })}</p>}
        <h1 className={`say ${line.length > 60 ? 'long' : ''}`} aria-live="polite">{line}</h1>
        <div ref={almirah} className={`almirah ${spot && !mode ? 'open' : 'shut'}`} data-mode={mode} data-kind={mode ? '' : ans?.kind}>
          <div className="inside">{spot && <Photo id={spot.photo!} alt={t('{Place}, with {item} marked', { place: spot.name, item: item?.name ?? '' })}>{ans?.pin && <span className="pin" style={{ left: `${ans.pin.x}%`, top: `${ans.pin.y}%` }} />}<span className="date">{t('Photo from {date}', { date: spot.photoAt! })}</span></Photo>}</div>
          <div className="door l"><i /></div><div className="door r"><i /></div><i className="beam" /><i className="bolt" />{mode === 'listen' && <span className="waves" aria-hidden><i /><i /><i /></span>}
          <Mic big className="mic" label={t('Tap and ask, or say where you kept something')} busy={mode === 'think'} onAudio={spoke} onErr={setErr} onLive={(on) => { if (on) sound.current?.pause(); setMode(on ? 'listen' : ''); }} />
        </div>
        {err && <p className="err" role="alert">{t.msg(err)}</p>}
        {ans?.kind === 'choose' && <div className="row acts">{ans.choices!.map((c) => <button className="btn" key={c.id} onClick={() => ask({ itemId: c.id })}>{up(t.word(c.name))}</button>)}</div>}
        {ans?.kind === 'locked' && !guest && <div className="acts"><button className="btn main" onClick={() => setUnlock({ then: { itemId: ans.itemId } })}>{t('Unlock')}</button></div>}
        {ans && item && !mode && <div className="row acts">
          {s.ai && !ans.hush && <button className="btn" onClick={() => say(ans)}>{t('Play again')}</button>}
          {!guest && !item.missing && !item.loan && <button className="btn warn" disabled={!!changing} onClick={() => change({ id: item.id, do: 'missing' }, () => ask({ itemId: item.id }))}>{t(changing ? 'Saving…' : 'Not here anymore')}</button>}
          {!guest && item.missing && <button className="btn" disabled={!!changing} onClick={() => change({ id: item.id, do: 'back' }, () => ask({ itemId: item.id }))}>{t(changing ? 'Saving…' : 'It is back in its place')}</button>}
          {!guest && item.loan && <button className="btn" disabled={!!changing} onClick={() => change({ id: item.id, do: 'back' }, () => ask({ itemId: item.id }))}>{t(changing ? 'Saving…' : 'It came back')}</button>}
          {!guest && <button className={sureItem === item.id ? 'btn warn' : 'link'} disabled={!!changing} onClick={() => (sureItem === item.id ? change({ id: item.id, do: 'delete' }, () => setAns(null)) : setSureItem(item.id))}>{sureItem === item.id ? t('Yes, delete the {item}', { item: item.name }) : t('Delete')}</button>}</div>}
        <form className="row" onSubmit={(e) => { e.preventDefault(); setHeard(''); if (typed.trim()) ask({ text: typed }); }}><input name="question" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('Where is the torch?')} aria-label={t('Type instead')} maxLength={300} /><button className="btn main" disabled={!!mode}>{t('Ask')}</button></form>
        {!s.ai && <p className="note acts">{t('Voice is off until a Sarvam key is added. Typing works in Hindi and English.')}</p>}
        {!!s.until && <button className="link" onClick={async () => { setErr(''); hide(); try { await api('unlock', 'DELETE'); setAns(null); load(); } catch (e) { setErr(`${t('Not locked yet.')} ${t.msg((e as Error).message)}`); } }}>{t('Lock again now')}</button>}
      </div>
      <div>
        <section><div className="head"><h2>{t('Places')}</h2>{!guest && <button className="btn" onClick={() => setAdding(true)}>{t('Add a photo')}</button>}</div>
          {s.places.length ? <div className="places">{s.places.map((p) => <button className="place" key={p.id} onClick={() => (p.photoLocked || p.name === 'Locked place' ? setUnlock({}) : setPlaceId(p.id))}><PlacePic key={p.photo} photo={p.photo} locked={p.photoLocked} />{up(t.word(p.name))}<small>{p.photo ? t('Photo from {date}', { date: p.photoAt! }) : t(p.photoLocked ? 'Photo is locked' : 'No photo')}</small></button>)}</div>
            : <p className="note">{t('Take a photo of an almirah or shelf, then tap where each thing is kept.')}</p>}</section>
        <Bills bills={s.bills} ai={s.ai} guest={guest} approved={s.me.approved} today={today} add={addBill} setAdd={setAddBill} load={load} unlock={() => setUnlock({})} />
        <Lent items={s.items.filter((i): i is Item & { hidden: false } => !i.hidden)} guest={guest} today={today} changing={changing} back={(id) => change({ id, do: 'back' })} load={load} />
        {!guest && <GharScore home={s} owner={s.me.role === 'owner'} approved={s.me.approved} load={load} open={(id) => (id === 'bill' ? setAddBill(true) : id === 'family' ? document.getElementById('family')?.scrollIntoView({ behavior: 'smooth' }) : setContact(id))} />}
        {!guest && <Contacts contacts={s.contacts} edit={contact} setEdit={setContact} load={load} />}
        {s.items.length > 0 && <section><div className="head"><h2>{t('Everything saved')}</h2></div><ul className="list">{s.items.map((i) => <li key={i.id}><button className="itembtn" onClick={() => { setHeard(''); window.scrollTo({ top: 0, behavior: 'smooth' }); ask({ itemId: i.id }); }}><b>{up(t.word(i.name))}</b><small>{i.hidden ? t('Locked') : i.loan ? t('With {who}', { who: i.loan.to }) : i.missing ? t('Not in its place') : [i.placeText, s.places.find((p) => p.id === i.placeId)?.name].filter((x) => !!x).map((x) => t.word(x!)).join(', ')}</small></button>{i.level === 'locked' && <LockIcon />}</li>)}</ul></section>}
        {s.me.role === 'owner' && <Family s={s} load={load} />}
        <button className="link" onClick={async () => { setErr(''); try { await api('home', 'DELETE'); setAns(null); load(); } catch (e) { setErr((e as Error).message); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}>{t(s.home.demo ? 'Leave the sample home' : 'Leave this home on this phone')}</button>
      </div>
    </div>
    {unlock && <Unlock s={s} close={() => setUnlock(null)} done={async () => { const q = unlock.then; setUnlock(null); await load(); if (q) ask(q); }} />}
    {adding && <AddPlace s={s} close={() => setAdding(false)} done={async (id) => { await load(); setAdding(false); setPlaceId(id); }} />}
    {placeId && s.places.some((p) => p.id === placeId) && <PlaceSheet s={s} p={s.places.find((p) => p.id === placeId)!} close={() => setPlaceId(null)} load={load} />}
  </main>;
}

function Unlock({ s, close, done }: { s: State; close: () => void; done: () => void }) {
  const t = useText(), [word, setWord] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const send = async (b: object | FormData) => { setBusy(true); setErr(''); try { await api('unlock', 'POST', b); done(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title={t('Unlock for 5 minutes')} close={close}>
    <form className="sheetform" onSubmit={(e) => { e.preventDefault(); send({ word }); }}><label>{t('Safety word or 6-digit code')}<input name="safety-word" type="password" autoFocus autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} /></label>
      <div className="row acts"><button className="btn main" disabled={busy || !word.trim()}>{t('Unlock')}</button>{s.ai && <Mic label={t('Say it')} busy={busy} onErr={setErr} onAudio={(b) => { const f = new FormData(); f.set('audio', b); send(f); }} />}</div></form>
    {err && <p className="err" role="alert">{t.msg(err)}</p>}<p className="note">{t('Five wrong tries lock it for 15 minutes and tell the owner.')}{s.ai && ` ${t('“Say it” sends your voice to Sarvam to be written down. Typing keeps the word in this app.')}`}</p></Sheet>;
}
function AddPlace({ s, close, done }: { s: State; close: () => void; done: (id: string) => void }) {
  const t = useText(), [name, setName] = useState(''), [level, setLevel] = useState('open'), [pic, setPic] = useState<Blob | null>(null), [url, setUrl] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const pick = async (f: File) => { setErr(''); try { const b = await shrink(f); setPic(b); setUrl(URL.createObjectURL(b)); } catch (e) { setErr((e as Error).message); } };
  const save = async () => { setBusy(true); setErr(''); try { const f = new FormData(); f.set('name', name); f.set('level', level); if (pic) f.set('photo', pic, 'p.jpg'); done((await api('places', 'POST', f)).id); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <Sheet title={t('Add a place')} close={close}>
    {url && <img src={url} alt={t('The photo you took')} style={{ width: '100%', maxHeight: '40vh', objectFit: 'contain', background: '#2C3F38' }} />}
    <PhotoInput label={t(pic ? 'Take it again' : 'Take a photo')} onPick={pick} main={!pic} />
    <p className="note">{t('Keep faces, cash and papers with numbers out of the photo. Its hidden location data is removed.')}</p>
    <label>{t('Name of the place')}<input name="place" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Bedroom almirah')} maxLength={60} /></label>
    <LevelPick value={level} set={setLevel} noLock={!s.me.approved} />
    {err && <p className="err" role="alert">{t.msg(err)}</p>}<button className="btn main" disabled={busy || !name.trim() || !pic} onClick={save}>{t('Save place')}</button></Sheet>;
}
function PlaceSheet({ s, p, close, load }: { s: State; p: PlaceV; close: () => void; load: () => Promise<void> }) {
  const t = useText(), [pin, setPin] = useState<Pin | null>(null), [name, setName] = useState(''), [where, setWhere] = useState(''), [level, setLevel] = useState<string>(p.level);
  const top = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null); const show = (r: typeof top) => setTimeout(() => r.current?.scrollIntoView({ block: 'start' }), 50);
  const [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [ideas, setIdeas] = useState<{ item: string; where: string }[] | null>(null), [sure, setSure] = useState(false);
  const [seen, setSeen] = useState(''); const ready = seen === p.photo;
  // Keys have no tap position: Enter starts in the middle and the arrows move the spot.
  const step = (x: number, y: number) => setPin((o) => (o ? { x: Math.min(100, Math.max(0, o.x + x)), y: Math.min(100, Math.max(0, o.y + y)) } : { x: 50, y: 50 }));
  const guest = s.me.role === 'guest'; const here = s.items.filter((i): i is Item & { hidden: false } => !i.hidden && i.placeId === p.id);
  const wrap = async (fn: () => Promise<string | void>) => { setBusy(true); setErr(''); setMsg(''); try { const m = await fn(); if (m) { setMsg(m); show(top); } } catch (e) { setErr((e as Error).message); show(top); } setBusy(false); };
  const save = () => wrap(async () => { const a = await api('items', 'POST', { name, where, level, placeId: p.id, pin }); setIdeas((x) => x?.filter((y) => y.item !== name) ?? null); setName(''); setWhere(''); setPin(null); setLevel(p.level); await load(); return a.text; });
  const voice = (b: Blob) => wrap(async () => { const f = new FormData(); f.set('audio', b); const { text } = await api('hear', 'POST', f); const a = await api('ask', 'POST', { text, placeId: p.id, pin }); if (a.kind === 'saved') setPin(null); await load(); return a.text; });
  return <Sheet title={up(t.word(p.name))} close={close}>
    <div ref={top}>{(err || msg) && (err ? <p className="err" role="alert">{t.msg(err)}</p> : <p role="status"><b>{msg}</b></p>)}</div>
    {p.photo ? <><button type="button" className="tap" data-ready={ready} aria-label={t('Tap the spot where it is kept')} disabled={guest || !ready} onKeyDown={(e) => { const d = ({ ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] } as Record<string, [number, number]>)[e.key]; if (d) { e.preventDefault(); step(...d); } }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (!e.detail && !e.clientX && !e.clientY) step(0, 0); else setPin({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }}>
      <img src={`/api/photo/${p.photo}`} alt={t.word(p.name)} onLoad={() => setSeen(p.photo!)} />{ready && here.map((i) => i.pin && !i.missing && <span className="dot" key={i.id} style={{ left: `${i.pin.x}%`, top: `${i.pin.y}%`, transform: `translate(-${i.pin.x}%, -${i.pin.y}%)` }}>{t.word(i.name)}</span>)}{pin && <span className="pin" style={{ left: `${pin.x}%`, top: `${pin.y}%` }} />}<span className="date">{t('Photo from {date}', { date: p.photoAt! })}</span></button></> : <p className="note">{t('This place has no photo yet.')}</p>}
    {!guest && <>
      {ideas && (ideas.length ? <div ref={list}><h3>{t('Save these?')}</h3><p className="note">{t('The AI can be wrong. Check each one, then tap its spot in the photo.')}</p><ul className="list">{ideas.map((x) => <li key={x.item}><span className="grow"><b>{up(t.word(x.item))}</b><small>{t.word(x.where)}</small></span><button className="btn" onClick={() => { setName(x.item); setWhere(x.where); setMsg(t('Tap the {item} in the photo, then save.', { item: x.item })); show(top); }}>{t('Yes')}</button><button className="link" onClick={() => setIdeas(ideas.filter((y) => y !== x))}>{t('No')}</button></li>)}</ul></div> : <p className="note">{t('Nothing new to suggest. Tap a spot and name it yourself.')}</p>)}
      <form className="sheetform" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h3>{t(pin ? 'What is kept here?' : 'Tap the photo where something is kept, then name it')}</h3>
        <div className="row acts"><input name="item" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Passport')} aria-label={t('Item name')} maxLength={60} />{s.ai && !p.noAi && <Mic busy={busy} onAudio={voice} onErr={setErr} />}</div>
        <label>{t('Exact spot')} <small>{t('(optional)')}</small><input name="spot" autoComplete="off" value={where} onChange={(e) => setWhere(e.target.value)} placeholder={t('Blue file, top shelf')} maxLength={120} /></label>
        <div className="acts"><LevelPick value={level} set={setLevel} noLock={!s.me.approved} /></div><button className="btn main" disabled={busy || !name.trim()}>{t('Save item')}</button></form>
      {p.noAi ? <p className="note">{t('This place is private, so its photo and what you type here are never sent to AI.')}</p> : s.ai && p.photo && !ideas && <button className="btn" disabled={busy} onClick={() => wrap(async () => { setIdeas((await api('suggest', 'POST', { placeId: p.id })).things); show(list); })}>{t(busy ? 'Looking…' : 'Find things in this photo')}</button>}</>}
    {here.length > 0 && <ul className="list">{here.map((i) => <li key={i.id}><span className="grow"><b>{up(t.word(i.name))}</b><small>{i.missing ? t('Not here anymore') : t.word(i.placeText)}</small></span>{!guest && !i.missing && <button className="btn warn" onClick={() => wrap(async () => { await api('items', 'PATCH', { id: i.id, do: 'missing' }); await load(); })}>{t('Not here anymore')}</button>}{!guest && i.missing && <button className="btn" onClick={() => wrap(async () => { await api('items', 'PATCH', { id: i.id, do: 'delete' }); await load(); })}>{t('Remove')}</button>}</li>)}</ul>}
    {!guest && <div className="row"><PhotoInput label={t('Take a new photo')} onPick={(f) => wrap(async () => { const d = new FormData(); d.set('id', p.id); d.set('photo', await shrink(f), 'p.jpg'); await api('places', 'PATCH', d); await load(); return t('New photo saved. Check that each label is still on the right spot.'); })} />
      <button className={sure ? 'btn warn' : 'link'} onClick={() => (sure ? wrap(async () => { await api('places', 'DELETE', { id: p.id }); close(); await load(); }) : setSure(true))}>{t(sure ? 'Yes, delete this photo and place' : 'Delete place')}</button></div>}
  </Sheet>;
}
function Family({ s, load }: { s: State; load: () => void }) {
  const t = useText(), [err, setErr] = useState(''), [sure, setSure] = useState(''); const go = async (b: object) => { setErr(''); try { await api('members', 'PATCH', b); load(); } catch (e) { setErr((e as Error).message); } setSure(''); };
  const when = (at: string) => { const ist = new Date(Date.parse(at) + 5.5 * 3_600_000).toISOString(); return `${t.day(ist)}, ${ist.slice(11, 16)}`; };
  return <section id="family"><div className="head"><h2>{t('Family')}</h2><span>{t('Home code')} <b>{s.home!.code}</b></span></div>{err && <p className="err">{t.msg(err)}</p>}
    <ul className="list">{s.members.map((m) => <li key={m.id}><span className="grow"><b>{s.home!.demo ? up(t.word(m.name)) : m.name}</b><small>{t(m.role === 'owner' ? 'Owner' : m.role === 'guest' ? 'Guest' : m.approved ? 'Can unlock with the safety word' : 'Cannot open locked things')}</small></span>{m.role === 'family' && <button className="btn" onClick={() => go({ id: m.id, approved: !m.approved })}>{t(m.approved ? 'Stop unlocking' : 'Allow unlocking')}</button>}{m.role !== 'owner' && <button className={sure === m.id ? 'btn warn' : 'link'} onClick={() => (sure === m.id ? go({ id: m.id, remove: true }) : setSure(m.id))}>{sure === m.id ? t('Yes, remove {who}', { who: m.name }) : t('Remove')}</button>}</li>)}</ul>
    {s.alerts.length > 0 && <><h3 style={{ marginTop: 18 }}>{t('Recent activity')}</h3><ul className="list">{s.alerts.slice(0, 5).map((a) => <li key={a.at + a.text}><span className="grow">{t.msg(a.text)}<small>{when(a.at)}</small></span></li>)}</ul></>}</section>;
}
