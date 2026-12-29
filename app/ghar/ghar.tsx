'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Key } from '@/lib/i18n/keys';
import type { Item } from '@/lib/types';
import { Bills, type Open } from '../bills';
import { Contacts } from '../contacts';
import { AnswerActions, Family, HomeSheets, up, useHome, type HomeKit } from '../home';
import { LangBox, Rich, useLang } from '../lang';
import { Lent } from '../lend';
import { LockIcon, Mic, Photo, Slow } from '../parts';
import { GharScore, useScore } from '../score';
import { ASKABLE, LangPick, TORCH, useStart } from '../start';
import { ALL, BEDROOM, DOOR, HALL, KITCHEN, STORE, STUDY, TERRACE, type Frame, type House, type Rect, type Want } from './house3d';
import { roomOf } from './rooms';
import './ghar.css';

export default function Ghar() { return <LangBox><Inside /></LangBox>; }
type Tell = (w: Partial<Want>) => void;
const LIGHT = 'button, a, select, input, summary, label.btn, label.pick';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => innerWidth >= 900;
/** The part of the window that belongs to the house. The words take the rest. */
function free(): Rect { const w = innerWidth, h = innerHeight; if (wide()) { const side = Math.min(520, w * 0.42); return { x: 16, y: 74, w: w - side - 40, h: h - 96 }; } if (w > h * 1.1) return { x: 8, y: 52, w: w * 0.44, h: h - 62 }; return { x: 8, y: 64, w: w - 16, h: h * 0.46 - 70 }; }

function Inside() {
  const h = useHome(), { t, s, ready, err, setErr, load } = h, at = !!s?.home;
  const stage = useRef<HTMLDivElement>(null), signs = useRef<HTMLDivElement>(null), bug = useRef<HTMLDivElement>(null), house = useRef<House | null>(null), frame = useRef<Frame | null>(null), want = useRef<Partial<Want>>({}), [flat, setFlat] = useState(false);
  const tell = useRef<Tell>((w) => { Object.assign(want.current, w); house.current?.want(w); }).current;
  // The house is built once and stays while people walk from the first screen into their home.
  useEffect(() => {
    let gone = false; const still = calm(), fail = () => { house.current?.stop(); house.current = null; stage.current?.replaceChildren(); setFlat(true); }, fit = () => tell({ rect: free() });
    fit(); addEventListener('resize', fit);
    import('./house3d').then(({ start }) => {
      if (gone) return; const canvas = document.createElement('canvas'); stage.current!.replaceChildren(canvas);
      house.current = start(canvas, still, fail, (f) => { frame.current = f; [...(signs.current?.children ?? [])].forEach((el) => { const r = f.rooms[Number((el as HTMLElement).dataset.room)]; if (r) (el as HTMLElement).style.cssText = `transform:translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px);width:${r.w.toFixed(1)}px;height:${r.h.toFixed(1)}px`; }); });
      if (house.current) house.current.want({ ...want.current, rect: free() }); else fail();
    }, () => setFlat(true));
    return () => { gone = true; removeEventListener('resize', fit); house.current?.stop(); house.current = null; stage.current?.replaceChildren(); };
  }, [tell]);
  useEffect(() => fireflyLoop(bug.current!, frame, house), []);
  return <main className={`ghar ${at ? 'in' : 'out'}`} data-flat={flat}>
    <div className="stage" ref={stage} aria-hidden />
    {flat && <div className="paper" aria-hidden>{[TERRACE, BEDROOM, STUDY, KITCHEN, HALL, STORE, DOOR].map((r) => <i key={r} data-room={r} />)}</div>}
    <div className="jugnu" ref={bug} aria-hidden><i /></div>
    {!s || !ready ? <div className="wait">{err ? <><p className="err">{t.msg(err)}</p><button className="btn" onClick={() => { setErr(''); load(); }}>{t('Try again')}</button></> : <p>{t('Opening…')}</p>}<Slow bar /></div> : at ? <Home h={h} tell={tell} signs={signs} house={house} /> : <Story done={load} tell={tell} />}
  </main>;
}

/**
 * The firefly. It follows the mouse and lights the room it flies through. While the app is looking it searches the house,
 * and when there is an answer it settles on the exact spot. On a phone it only appears for the search and the answer.
 */
function fireflyLoop(el: HTMLDivElement, frame: { current: Frame | null }, house: { current: House | null }) {
  if (calm()) return () => {}; const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches, p = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, on: 0 }, m = { x: 0, y: 0, seen: false, over: null as Element | null }; let id = 0, last = 0, rest = 0;
  const step = (now: number) => {
    id = 0; const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now; let to: { x: number; y: number } | null = null, power = 0; const f = frame.current;
    const pin = document.querySelector('.ghar .view .pin'), box = pin?.getBoundingClientRect(), sheet = document.querySelector('dialog[open]');
    if (f?.seek) { to = f.seek; power = 0; } else if (box && !sheet) { to = { x: box.left + box.width / 2 + Math.cos(now / 420) * (box.width / 2 + 3), y: box.top + box.height / 2 + Math.sin(now / 420) * (box.height / 2 + 3) }; power = 1; }
    else if (mouse && m.seen) { if (m.over?.isConnected) { const b = m.over.getBoundingClientRect(); to = { x: Math.min(b.right - 6, innerWidth - 12), y: b.top + 1 }; } else to = { x: m.x + 15, y: m.y - 15 }; power = 1; }
    if (to) { if (p.on < 0.02) { p.x = to.x; p.y = to.y; } p.vx += ((to.x - p.x) * 95 - p.vx * 13) * dt; p.vy += ((to.y - p.y) * 95 - p.vy * 13) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    p.on += (power - p.on) * 0.15; el.style.opacity = p.on.toFixed(3); el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; if (mouse && m.seen) house.current?.fly(m.x, m.y, f?.seek || sheet ? 0 : 1);
    rest = to && !box && !f?.seek && Math.hypot(p.vx, p.vy) < 2 && Math.hypot(to.x - p.x, to.y - p.y) < 0.5 && Math.abs(power - p.on) < 0.01 ? rest + 1 : 0; if (rest < 12) id = requestAnimationFrame(step); else idle();
  };
  // At rest nothing is drawn. A slow look, four times a second, notices a search or an answer that started without the mouse.
  let nap = 0; const go = () => { clearTimeout(nap); if (!id) { last = performance.now(); rest = 0; id = requestAnimationFrame(step); } }, idle = () => { clearTimeout(nap); nap = window.setTimeout(() => (frame.current?.seek || document.querySelector('.ghar .view .pin') ? go() : idle()), 250); };
  const move = (e: PointerEvent) => { if (e.pointerType === 'touch') return; m.x = e.clientX; m.y = e.clientY; m.seen = true; const hit = (e.target as Element).closest?.(LIGHT); m.over = hit && !hit.classList.contains('room') ? hit : null; go(); }, away = () => { m.seen = false; house.current?.fly(m.x, m.y, 0); go(); };
  addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', go, { passive: true, capture: true }); document.documentElement.addEventListener('pointerleave', away); idle();
  return () => { cancelAnimationFrame(id); clearTimeout(nap); removeEventListener('pointermove', move); removeEventListener('scroll', go, { capture: true }); document.documentElement.removeEventListener('pointerleave', away); };
}

/** Ten clay lamps, the same ten that burn on the terrace. */
const Lamps = ({ n }: { n: number }) => <div className="diyas" aria-hidden>{Array.from({ length: 10 }, (_, i) => <svg key={i} viewBox="0 0 40 52" data-on={i < n} style={{ '--i': i } as CSSProperties}><path className="flame" d="M20 4c7 9 9 14 9 19a9 9 0 0 1-18 0c0-5 2-10 9-19z" /><path className="clay" d="M2 32h36c0 10-8 17-18 17S2 42 2 32z" /></svg>)}</div>;
/** A page of the wall calendar. */
const Page = ({ b, today }: { b: Open; today: string }) => <span className="page" data-late={b.due < today} aria-hidden><b>{Number(b.due.slice(8, 10))}</b></span>;

function Home({ h, tell, signs, house }: { h: HomeKit; tell: Tell; signs: React.RefObject<HTMLDivElement | null>; house: { current: House | null } }) {
  const { t, guest, item, spot, line, today, ans, setAns, heard, setHeard, err, setErr, mode, typed, setTyped, setAdding, setUnlock, addBill, setAddBill, contact, setContact, changing, load, ask, spoke, change, speakIn, lockNow, leave, live, openPlace, typeIt } = h, s = h.s!;
  const [room, setRoom] = useState(ALL), panel = useRef<HTMLDivElement>(null), score = useScore(s, !guest), owner = s.me.role === 'owner', open = s.items.filter((i): i is Item & { hidden: false } => !i.hidden), out = open.filter((i) => i.loan).length;
  const all = ([[TERRACE, 'Ghar Score', !guest], [BEDROOM, 'Family', owner], [STUDY, 'Bills and recharges', true], [KITCHEN, 'Places', true], [HALL, 'Important numbers', !guest], [STORE, 'Everything saved', true], [DOOR, 'Who has it?', true]] as [number, Key, boolean][]).filter(([, , on]) => on);
  // Anything asked or answered brings people back to the answer.
  useEffect(() => { if (mode || ans) setRoom(ALL); }, [mode, ans]);
  const bill = ans?.say?.some(([k]) => /\{Bill\}|\{bill\}|unpaid bill/.test(k)), place = s.places.find((p) => p.id === ans?.placeId);
  const answer = !ans ? ALL : ans.kind === 'locked' || ans.hush ? BEDROOM : bill ? STUDY : item?.loan ? DOOR : item ? roomOf([place?.name, item.placeText], t) : ALL;
  useEffect(() => {
    const at = mode ? ALL : room !== ALL ? room : answer;
    tell({ room: at, lit: at === ALL ? null : [at], seek: mode === 'think', dark: mode === 'think' ? 1 : at !== ALL && at === answer && room === ALL ? 0.45 : 0, almirah: at !== BEDROOM ? 0 : ans?.kind === 'locked' ? 2 : ans?.hush || s.until ? 1 : 0, door: out ? 0.75 : 0.1, score: score.s?.points ?? 0, show: room !== ALL || mode ? '' : item?.loan ? 'drill' : bill ? 'calendar' : ans?.kind === 'locked' ? 'almirah' : ans?.hush ? 'file' : (item && !item.missing && MODEL.find(([re, , r]) => r === answer && [item.name, ...item.names].some((n) => re.test(n)))?.[1]) || '' });
  }, [tell, mode, room, answer, ans, item, bill, out, score.s, s.until]);
  useEffect(() => { panel.current?.scrollTo(0, 0); if (!wide()) scrollTo({ top: 0 }); }, [room, ans]);
  // The bulbs in the house breathe with the voice.
  useEffect(() => { if (mode === 'listen') house.current?.wake(); }, [mode, house]);
  const inside: Record<number, ReactNode> = {
    [TERRACE]: <GharScore score={score} gauge={(n) => <Lamps n={n} />} owner={owner} approved={s.me.approved} load={load} open={(id) => (id === 'bill' ? (setRoom(STUDY), setAddBill(true)) : id === 'family' ? setRoom(BEDROOM) : (setRoom(HALL), setContact(id)))} />,
    [BEDROOM]: <Family s={s} load={load} />,
    [STUDY]: <Bills mark={(b) => <Page b={b} today={today} />} bills={s.bills} ai={s.ai} guest={guest} approved={s.me.approved} today={today} add={addBill} setAdd={setAddBill} load={load} unlock={() => setUnlock({})} />,
    [KITCHEN]: <section><div className="head"><h2>{t('Places')}</h2>{!guest && <button className="btn" onClick={() => setAdding(true)}>{t('Add a photo')}</button>}</div>
      {s.places.length ? <div className="places">{s.places.map((p) => <button className="place" key={p.id} onClick={() => openPlace(p)}><span className="pic">{p.photo && <img src={`/api/photo/${p.photo}`} alt="" loading="lazy" />}{p.photoLocked && <LockIcon />}</span><b>{up(t.word(p.name))}</b><small>{p.photo ? t('Photo from {date}', { date: p.photoAt! }) : t(p.photoLocked ? 'Photo is locked' : 'No photo')}</small></button>)}</div> : <p className="note">{t('Take a photo of an almirah or shelf, then tap where each thing is kept.')}</p>}</section>,
    [HALL]: <Contacts contacts={s.contacts} edit={contact} setEdit={setContact} load={load} />,
    [STORE]: <section><div className="head"><h2>{t('Everything saved')}</h2></div>{s.items.length > 0 ? <ul className="list">{s.items.map((i) => <li key={i.id}><button className="itembtn" onClick={() => { setHeard(''); ask({ itemId: i.id }); }}><b>{up(t.word(i.name))}</b><small>{i.hidden ? t('Locked') : i.loan ? t('With {who}', { who: i.loan.to }) : i.missing ? t('Not in its place') : [i.placeText, s.places.find((p) => p.id === i.placeId)?.name].filter((x) => !!x).map((x) => t.word(x!)).join(', ')}</small></button>{i.level === 'locked' && <LockIcon />}</li>)}</ul> : <p className="note">{t('Tap and ask, or say where you kept something')}</p>}</section>,
    [DOOR]: <><Lent items={open} guest={guest} today={today} changing={changing} back={(id) => change({ id, do: 'back' })} load={load} /><button className="link" onClick={leave}>{t(s.home!.demo ? 'Leave the sample home' : 'Leave this home on this phone')}</button></>,
  };
  const back = room !== ALL || (!!ans && !mode);
  return <><Slow bar />
    <header className="top"><div className="brand">Kahan Rakha<small>{t.word(s.home!.name)}</small></div><LangPick onPick={speakIn} /></header>
    <nav className="rooms" ref={signs} data-busy={!!mode} data-near={room !== ALL || (!mode && answer !== ALL)}>{all.map(([r, name]) => <button key={r} data-room={r} className="room" aria-current={room === r ? 'true' : undefined} onClick={() => { setAns(null); setRoom(r); }}><span className="sign"><i />{t(name)}</span></button>)}</nav>
    <div className="side"><div className="scroll" ref={panel}>
      {room === ALL ? <div className="view" key="ask">
        {s.home!.demo && !ans && !mode && <p className="demo"><Rich k="This is a sample home, and only you can see your copy. Ask for the insurance card. The safety word is {word}." parts={{ word: <b>neela hathi</b> }} /></p>}
        {heard && ans && !mode && <p className="heard">{t('You said: {text}', { text: heard })}</p>}
        <h1 className={line.length > 60 ? 'long' : ''} aria-live="polite">{line}</h1>
        {spot && !mode && <div className="found" key={spot.photo! + ans!.itemId} style={{ '--x': `${ans?.pin?.x ?? 50}%`, '--y': `${ans?.pin?.y ?? 50}%` } as CSSProperties}><Photo id={spot.photo!} alt={t('{Place}, with {item} marked', { place: spot.name, item: item?.name ?? '' })}><i className="dusk" />{ans?.pin && <span className="pin" style={{ left: `${ans.pin.x}%`, top: `${ans.pin.y}%` }} />}<span className="date">{t('Photo from {date}', { date: spot.photoAt! })}</span></Photo></div>}
        <AnswerActions h={h} />
        {!!s.until && <button className="link" onClick={lockNow}>{t('Lock again now')}</button>}
      </div> : <div className="panel" data-wall={room} key={room}>{inside[room]}</div>}
      {back && <button className="link home" onClick={() => { setRoom(ALL); setAns(null); setHeard(''); }}>{t('See the whole home')}</button>}</div>
      <div className="board">{err && <p className="err" role="alert">{t.msg(err)}</p>}
        <div className="plate"><Mic big className="mic" label={t('Tap and ask, or say where you kept something')} busy={mode === 'think'} onAudio={spoke} onErr={setErr} onLive={live} />
          <form onSubmit={(e) => { e.preventDefault(); typeIt(); }}><input name="question" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('Where is the torch?')} aria-label={t('Type instead')} maxLength={300} /><button className="btn main" disabled={!!mode}>{t('Ask')}</button></form></div>
        {!s.ai && <p className="note">{t('Voice is off until a Sarvam key is added. Typing works in Hindi and English.')}</p>}</div>
    </div>
    <HomeSheets h={h} /></>;
}

/** The few things that also exist in the 3D rooms, so the picture can circle them too. */
const MODEL: [RegExp, string, number][] = [[/^torch$/i, 'torch', KITCHEN], [/^medicines?$/i, 'medicines', KITCHEN], [/^scissors$/i, 'scissors', STUDY], [/^charger$/i, 'charger', HALL]];
const soft = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const HERE = [[KITCHEN, 'torch'], [KITCHEN, 'medicines'], [STUDY, 'scissors'], [HALL, 'charger']] as const;
/** The first screen. Scrolling walks through the house: the power goes, someone sleeps, and each part of the app has its room. */
function Story({ done, tell }: { done: () => void; tell: Tell }) {
  const { t } = useLang(), { ways, sheets } = useStart(done), root = useRef<HTMLDivElement>(null), [asked, setAsked] = useState(0), [turn, setTurn] = useState(0), ask = useRef(0), redo = useRef(() => {});
  useEffect(() => {
    const beats = [...root.current!.querySelectorAll<HTMLElement>('.beat')], still = calm(); let id = 0, was = '';
    const read = () => {
      id = 0; const y = scrollY, view = innerHeight; let i = beats.length - 1; while (i > 0 && beats[i].offsetTop > y + view * 0.5) i--;
      const rest = Math.max(1, beats[i].offsetHeight - view), hold = Math.min(1, Math.max(0, (y - beats[i].offsetTop) / rest));
      beats.forEach((b, n) => { const top = b.offsetTop - y, end = top + b.offsetHeight - view; b.style.setProperty('--show', still ? '1' : String(Math.min(n ? soft(0.55, 0.05, top / view) : 1, n < beats.length - 1 ? soft(-0.5, -0.08, end / view) : 1).toFixed(3))); });
      const base: Partial<Want> = { room: ALL, lit: null, dark: 0, seek: false, score: 0, almirah: 0, door: 0.12, show: '' };
      const w: Partial<Want> = [{ score: 10 }, hold < 0.42 ? { room: BEDROOM, lit: [BEDROOM], dark: 0.35 } : { dark: 1, seek: !still }, { room: BEDROOM, lit: [BEDROOM], almirah: 1, dark: 0.3, show: hold > 0.25 || still ? 'file' : '' }, { room: HERE[ask.current][0], lit: [HERE[ask.current][0]], dark: 0.25, show: HERE[ask.current][1] }, { room: BEDROOM, lit: [BEDROOM], dark: 0.3, almirah: hold < 0.55 && !still ? 2 : 1, show: hold < 0.55 ? 'almirah' : '' }, hold < 0.5 ? { room: DOOR, lit: [DOOR], dark: 0.25, door: 0.9, show: 'drill' } : { room: STUDY, lit: [STUDY], dark: 0.25, show: 'calendar' }, { score: 10 }][i];
      const next = { ...base, ...w }, key = JSON.stringify(next); if (key !== was) { was = key; tell(next); root.current!.dataset.at = String(i); }
      if (i === 3) setTurn(still ? TORCH.length - 1 : Math.min(TORCH.length - 1, Math.floor(hold * 1.2 * TORCH.length)));
    };
    const later = () => { if (!id) id = requestAnimationFrame(read); }; redo.current = read; read(); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);
    return () => { cancelAnimationFrame(id); removeEventListener('scroll', later); removeEventListener('resize', later); };
  }, [tell]);
  // The last turn is the visitor's own language, so the others move up one.
  const turns = [...TORCH.filter(([l]) => l !== t.lang), ...TORCH.filter(([l]) => l === t.lang)], [lang, question] = asked ? [t.lang, `${up(t.word(ASKABLE[asked].item))}?`] : turns[turn];
  const beat = (title: Key, text: Key | null, more?: ReactNode, first?: boolean) => <section className="beat"><div className="pinned"><div className="words">{first ? <h1>{t(title)}</h1> : <h2>{t(title)}</h2>}{text && <p>{t(text)}</p>}{more}</div></div></section>;
  return <div className="story" ref={root}>
    <header className="top"><div className="brand">Kahan Rakha</div><LangPick /></header>
    {beat('Ask your home where things are.', 'Say where you kept it once. Anyone in the family can ask later, in their own language, and see the exact spot.', ways, true)}
    {beat('One person knows where everything is.', 'When they are asleep or travelling, everyone else opens every drawer.')}
    {beat('Say it once, as you put it away.', '“The insurance card is in the blue file.” One sentence, not a weekend of sorting.')}
    {beat('Anyone can ask, in any of 11 languages.', null, <><p className="asking" aria-hidden><b key={question} lang={lang}>{question}</b></p><p>{t('Tap one to see where it is.')}</p>
      <div className="row">{ASKABLE.map(({ item }, i) => <button key={item} className="btn" aria-pressed={asked === i} onClick={() => { setAsked(i); ask.current = i; redo.current(); }}>{up(t.word(item))}</button>)}</div><p className="told" role="status">{t('Look for the {item} here: {place}.', ASKABLE[asked])}</p></>)}
    {beat('Private things stay locked.', 'They open only with a phone you approved and your safety word.')}
    {beat('It remembers dates and borrowers too.', 'Ask who has the drill, or when the next bill is due.')}
    {beat('Start with one thing today.', 'Say where your insurance card is kept. Add the rest as you put things away.', ways)}
    {sheets}</div>;
}
