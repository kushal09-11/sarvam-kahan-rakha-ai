'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Key } from '@/lib/i18n/keys';
import type { Item, Repeat } from '@/lib/types';
import { addDays, todayIST } from '@/lib/dates';
import { Bills, type Open } from '../bills';
import { Contacts } from '../contacts';
import { AnswerActions, Family, HomeSheets, up, useHome, type HomeKit, type Seen } from '../home';
import { LangBox, Rich, useLang, useText } from '../lang';
import { Lent } from '../lend';
import { LockIcon, Mic, Slow, useSeen } from '../parts';
import { GharScore, useScore } from '../score';
import { ASKABLE, LangPick, TORCH, useStart } from '../start';
import { artOf, Icon, Label } from './art';
import { flame } from './flame';
import { walk, type Walk, type Words } from './walk';
import './maachis.css';

export default function Maachis() { return <LangBox><Inside /></LangBox>; }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = (o: Record<string, string | number>) => o as CSSProperties;

function Inside() {
  const h = useHome(), { t, s, ready, err, setErr, load } = h, root = useRef<HTMLElement>(null);
  // Pressing anything strikes a few sparks there.
  useEffect(() => {
    const strike = (e: PointerEvent) => { const on = (e.target as Element).closest?.('button, a, label.btn, summary'); if (!on || calm() || (on as HTMLButtonElement).disabled) return; const box = document.createElement('div'); box.className = 'sparks'; box.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`; (on.closest('dialog') ?? root.current!).append(box);
      for (let k = 0; k < 9; k++) { const i = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 22 + Math.random() * 42; box.append(i); i.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 16}px) scale(.2)`, opacity: 0 }], { duration: 320 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'forwards' }); } setTimeout(() => box.remove(), 700); };
    addEventListener('pointerdown', strike, { passive: true }); return () => removeEventListener('pointerdown', strike);
  }, []);
  return <main className={`maachis ${s?.home ? 'in' : 'out'}`} ref={root}>
    {!s || !ready ? <div className="wait">{err ? <><p className="err">{t.msg(err)}</p><button className="btn" onClick={() => { setErr(''); load(); }}>{t('Try again')}</button></> : <p>{t('Opening…')}</p>}<Slow bar /></div> : s.home ? <Home h={h} /> : <Story done={load} />}
  </main>;
}

/** One matchbox with real sides. The tray slides up out of the sleeve. */
function Cube({ label, inside, open, seal, className = '' }: { label: ReactNode; inside?: ReactNode; open?: boolean; seal?: boolean; className?: string }) {
  return <div className={`cube ${className}`} data-open={open} aria-hidden>
    <div className="drawer"><i className="d back" /><i className="d l" /><i className="d r" /><i className="d top" /><div className="thing">{inside}</div></div>
    <div className="sleeve3"><div className="f front">{label}</div><i className="f back" /><i className="f l" /><i className="f r" /></div>
    {seal && <div className="band"><i /><i /><b><LockIcon /></b></div>}</div>;
}
/** A small box on the wall. A lent thing leaves a gap, a locked one is sealed, and a lost one stands open and empty. */
function Box({ i, ink, foot, onClick }: { i: Seen; ink: number; foot: string; onClick: () => void }) {
  const t = useText(), art = artOf(i.name, ...(i.hidden ? [] : i.names)), state = i.level === 'locked' ? 'locked' : i.hidden ? '' : i.loan ? 'gone' : i.missing ? 'empty' : '';
  return <button className="box" data-state={state} onClick={onClick}><span className="tray" aria-hidden>{state !== 'empty' && <svg viewBox="-2 -2 106 104"><Icon art={art} /></svg>}</span><span className="sleeve"><Label name={up(t.word(i.name))} foot={foot} art={art} ink={ink} /></span>{state === 'locked' && <span className="tape"><LockIcon /></span>}</button>;
}
/** A match that burns down as the date comes closer. Late ones are burnt out. */
function Burn({ due, today, repeat }: { due: string; today: string; repeat: Repeat | null }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(), left = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000), span = repeat ? repeat.every * { day: 1, month: 30, year: 365 }[repeat.unit] : 30, burnt = left < 0 ? 1 : Math.min(0.94, Math.max(0.04, 1 - left / Math.max(span, 1)));
  return <span className="burn" ref={ref} data-out={left < 0} style={css({ '--burnt': seen ? burnt : 0 })} aria-hidden><i className="char" /><i className="ember" /><b>{Number(due.slice(8, 10))}</b></span>;
}
/** Ten matches standing in their box. The ones that are ready have their red heads. */
function Ten({ n }: { n: number }) { const [ref, seen] = useSeen<HTMLDivElement>(); return <div className="ten" ref={ref} data-seen={seen} aria-hidden>{Array.from({ length: 10 }, (_, i) => <i key={i} data-on={i < n} style={css({ '--i': i, '--lean': `${((i * 37) % 7) - 3}deg` })} />)}</div>; }

function Home({ h }: { h: HomeKit }) {
  const { t, guest, item, spot, line, today, ans, heard, setHeard, err, setErr, mode, typed, setTyped, setAdding, setUnlock, addBill, setAddBill, contact, setContact, changing, load, ask, spoke, change, speakIn, lockNow, leave, live, openPlace, typeIt } = h, s = h.s!;
  const score = useScore(s, !guest), owner = s.me.role === 'owner', fire = useRef<HTMLSpanElement>(null), burning = useRef<ReturnType<typeof flame>>(null), [turn, setTurn] = useState(0), top = useRef<HTMLElement>(null);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  useEffect(() => { if (calm()) return; const c = document.createElement('canvas'), box = fire.current!; box.replaceChildren(c); burning.current = flame(c, () => Number(getComputedStyle(box.parentElement!).getPropertyValue('--level')) || 0); return () => { burning.current?.stop(); burning.current = null; box.replaceChildren(); }; }, []);
  useEffect(() => { burning.current?.set(mode === 'listen' ? 1 : mode === 'think' ? 0.75 : 0); }, [mode]);
  // While the app looks, it goes through the boxes one by one and stops at the right one.
  useEffect(() => { if (mode !== 'think' || !s.items.length || calm()) return; const id = setInterval(() => setTurn((x) => x + 1), 170); return () => clearInterval(id); }, [mode, s.items.length]);
  useEffect(() => { if (mode || ans) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }, [mode, ans]);
  const where = (i: Seen) => (i.hidden ? t('Locked') : i.loan ? t('With {who}', { who: i.loan.to }) : i.missing ? t('Not in its place') : [i.placeText, s.places.find((p) => p.id === i.placeId)?.name].filter((x) => !!x).map((x) => t.word(x!)).join(', '));
  const name = (i: Seen) => <Label name={up(t.word(i.name))} art={artOf(i.name, ...(i.hidden ? [] : i.names))} ink={s.items.findIndex((x) => x.id === i.id) % 6} />, flick = s.items[turn % Math.max(1, s.items.length)], hit = s.items.find((i) => i.id === ans?.itemId), bill = ans?.say?.map(([, g]) => (g as Record<string, unknown> | undefined)?.bill).find((x): x is string => typeof x === 'string');
  const brand = <Label name="Kahan Rakha" art="house" ink={1} />;
  const bench = mode === 'think' && flick ? <Cube className="riffle" label={<span key={turn} className="flick">{name(flick)}</span>} />
    : spot && !mode ? <div className="opened" key={spot.photo! + ans!.itemId}><span className="sleeve">{hit ? name(hit) : brand}</span><div className="slide"><span className="fit"><img src={`/api/photo/${spot.photo}`} alt={t('{Place}, with {item} marked', { place: spot.name, item: item?.name ?? '' })} />{ans?.pin && <span className="pin" style={{ left: `${ans.pin.x}%`, top: `${ans.pin.y}%` }} />}<span className="date">{t('Photo from {date}', { date: spot.photoAt! })}</span></span></div></div>
    : ans && hit && !mode ? <Cube key={hit.id + ans.kind} className={ans.kind === 'locked' ? 'shut' : ''} seal={ans.kind === 'locked'} open={ans.kind !== 'locked'} label={name(hit)} inside={ans.kind === 'locked' ? null : <span className="slip">{where(hit) || '?'}</span>} />
    : bill && !mode ? <Cube key={bill} open={false} label={<Label name={up(t.word(bill))} art={artOf(bill)} ink={3} />} /> : <Cube className={mode === 'listen' ? 'hush' : 'idle'} label={brand} />;
  return <><Slow bar />
    <section className="strike" data-mode={mode} ref={top}>
      <header className="top"><div className="brand">Kahan Rakha<small>{t.word(s.home!.name)}</small></div><LangPick onPick={speakIn} /></header>
      <div className="poster"><div className="talk view">
        {heard && ans && !mode && <p className="heard">{t('You said: {text}', { text: heard })}</p>}
        <h1 className={line.length > 60 ? 'long' : ''} aria-live="polite">{line}</h1>
        <AnswerActions h={h} />
        {s.home!.demo && !ans && !mode && <p className="demo"><Rich k="This is a sample home, and only you can see your copy. Ask for the insurance card. The safety word is {word}." parts={{ word: <b>neela hathi</b> }} /></p>}
        {!!s.until && <button className="link" onClick={lockNow}>{t('Lock again now')}</button>}</div>
        <div className="bench">{bench}</div></div>
    </section>
    <div className="rough" data-mode={mode}>{err && <p className="err" role="alert">{t.msg(err)}</p>}
      <div className="lane"><div className="match"><i className="wood" /><span className="fire" ref={fire} aria-hidden /><Mic big className="mic" label={t('Tap and ask, or say where you kept something')} busy={mode === 'think'} onAudio={spoke} onErr={setErr} onLive={live} /></div>
        <form onSubmit={(e) => { e.preventDefault(); typeIt(); }}><input name="question" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('Where is the torch?')} aria-label={t('Type instead')} maxLength={300} /><button className="btn main" disabled={!!mode}>{t('Ask')}</button></form></div>
      {!s.ai && <p className="note">{t('Voice is off until a Sarvam key is added. Typing works in Hindi and English.')}</p>}</div>
    <div className="sheets">
      <div className="band-y" id="wall"><section><div className="head"><h2>{t('Everything saved')}</h2></div>{s.items.length ? <div className="wall">{s.items.map((i, n) => <Box key={i.id} i={i} ink={n % 6} foot={where(i)} onClick={() => { setHeard(''); ask({ itemId: i.id }); }} />)}</div> : <p className="note">{t('Tap and ask, or say where you kept something')}</p>}</section></div>
      <div className="band-g"><section><div className="head"><h2>{t('Places')}</h2>{!guest && <button className="btn" onClick={() => setAdding(true)}>{t('Add a photo')}</button>}</div>
        {s.places.length ? <div className="shelf">{s.places.map((p) => <button className="holder" key={p.id} onClick={() => openPlace(p)}><span className="pic" data-shut={p.photoLocked}>{p.photo ? <img src={`/api/photo/${p.photo}`} alt="" loading="lazy" /> : <Label name="" art={p.photoLocked ? 'lock' : 'almirah'} ink={p.photoLocked ? 0 : 5} />}</span><span className="cap"><b>{up(t.word(p.name))}</b><small>{p.photo ? t('Photo from {date}', { date: p.photoAt! }) : t(p.photoLocked ? 'Photo is locked' : 'No photo')}</small></span></button>)}</div> : <p className="note">{t('Take a photo of an almirah or shelf, then tap where each thing is kept.')}</p>}</section></div>
      <div className="band-p duo"><div id="bills"><Bills mark={(b: Open) => <Burn due={b.due} today={today} repeat={b.repeat} />} bills={s.bills} ai={s.ai} guest={guest} approved={s.me.approved} today={today} add={addBill} setAdd={setAddBill} load={load} unlock={() => setUnlock({})} /></div>
        <Lent items={s.items.filter((i): i is Item & { hidden: false } => !i.hidden)} guest={guest} today={today} changing={changing} back={(id) => change({ id, do: 'back' })} load={load} /></div>
      {!guest && <div className="band-r duo"><GharScore score={score} gauge={(n) => <Ten n={n} />} owner={owner} approved={s.me.approved} load={load} open={(id) => (id === 'bill' ? setAddBill(true) : id === 'family' ? go('family') : setContact(id))} /><Contacts contacts={s.contacts} edit={contact} setEdit={setContact} load={load} /></div>}
      <div className="band-c">{owner && <Family s={s} load={load} />}<button className="link" onClick={leave}>{t(s.home!.demo ? 'Leave the sample home' : 'Leave this home on this phone')}</button></div>
    </div>
    <HomeSheets h={h} /></>;
}

const soft = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** What jumps out of the box on the first screen, with its size and its tilt. */
const LOST: [string, number, number][] = [['torch', 15, -24], ['keys', 11, 30], ['scissors', 13, 12], ['passport', 14, -10], ['umbrella', 16, 20], ['remote', 12, -36], ['spectacles', 14, 8], ['charger', 12, 24], ['drill', 16, -14], ['file', 13, 14], ['medicines', 12, 10], ['card', 13, -18], ['cloth', 12, -8], ['battery', 9, 40]];
const THINGS = ['torch', 'medicines', 'scissors', 'charger'] as const;
/** Where each part of the walk stands still when someone has asked for less movement. */
const STILL = [0, 1.55, 2.34, 3.62, 4.62, 5.27, 6.2, 7.6];
/** The first screen is one matchbox that bursts open. Scrolling then walks through a dark house with a match: see walk.ts. */
function Story({ done }: { done: () => void }) {
  const { t } = useLang(), { ways, sheets } = useStart(done), root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), film = useRef<HTMLDivElement>(null), tour = useRef<Walk>(null), [asked, setAsked] = useState(0), [at, setAt] = useState(0), [flat, setFlat] = useState(false), [out, setOut] = useState(false), [lid, setLid] = useState(false), [turn, setTurn] = useState(0);
  const now = todayIST(), due = addDays(now, 4), words = (): Words => { const d = Number(due.slice(8)), [y, m] = [Number(due.slice(0, 4)), Number(due.slice(5, 7))]; return { font: getComputedStyle(document.body).fontFamily, borrower: 'Sharma ji', sorry: t('Ahh, I forgot to give it back!'), secret: 'neela hathi', month: t.month(due), day: d, paid: d > 2 ? d - 2 : d + 9, first: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days: new Date(Date.UTC(y, m, 0)).getUTCDate(), due: t('Due {dateY}', { date: due }) }; };
  useEffect(() => { tour.current?.say(words()); let on = true; document.fonts?.ready.then(() => on && tour.current?.say(words())); return () => { on = false; }; }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { tour.current?.ask(asked); }, [asked]);
  useEffect(() => {
    const el = root.current!, box = stage.current!, beats = [...el.querySelectorAll<HTMLElement>('.beat')], still = calm(); let id = 0; const c = document.createElement('canvas'); film.current!.replaceChildren(c);
    tour.current = walk(c, still, words(), (open, x, y) => { c.style.clipPath = open > 0.995 ? '' : `circle(${(open * 120).toFixed(2)}vmax at ${x.toFixed(0)}px ${y.toFixed(0)}px)`; }); setFlat(!tour.current);
    const read = () => {
      id = 0; const y = scrollY, view = innerHeight; let i = beats.length - 1; while (i > 0 && beats[i].offsetTop > y) i--;
      // While its words stand still a part runs from .0 to .7. The rest passes as the next words come up.
      const start = beats[i].offsetTop, end = start + beats[i].offsetHeight - view, next = beats[i + 1]?.offsetTop ?? end, k = y <= end || next <= end ? 0.7 * Math.min(1, (y - start) / Math.max(1, end - start)) : 0.7 + (0.3 * (y - end)) / (next - end), p = i + Math.max(0, k), part = Math.min(beats.length - 1, Math.floor(p + 0.15));
      beats.forEach((b, n) => { const from = b.offsetTop - y, to = from + b.offsetHeight - view; b.style.setProperty('--show', still ? '1' : Math.min(n ? soft(0.55, 0.05, from / view) : 1, n < beats.length - 1 ? soft(-0.5, -0.08, to / view) : 1).toFixed(3)); });
      box.style.setProperty('--go', still ? '0' : soft(0.05, 0.85, p).toFixed(3)); setAt(part); if (part === 3) setTurn(still ? TORCH.length - 1 : Math.min(TORCH.length - 1, Math.max(0, Math.floor(((p - 2.9) / 0.6) * TORCH.length)))); tour.current?.go(still ? STILL[part] : p);
    };
    const later = () => { if (!id) id = requestAnimationFrame(read); }, move = (x: number, y: number) => { const px = (x / innerWidth) * 2 - 1, py = (y / innerHeight) * 2 - 1; box.style.setProperty('--px', px.toFixed(3)); box.style.setProperty('--py', py.toFixed(3)); tour.current?.hand(px, py); }, mouse = (e: PointerEvent) => { if (!still && e.pointerType === 'mouse') move(e.clientX, e.clientY); };
    read(); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later); addEventListener('pointermove', mouse, { passive: true });
    return () => { cancelAnimationFrame(id); tour.current?.stop(); tour.current = null; removeEventListener('scroll', later); removeEventListener('resize', later); removeEventListener('pointermove', mouse); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The box opens, everything jumps out, and the lid shuts again. Pressing the box puts it all back, or lets it out once more.
  const burst = useRef<(on: boolean) => void>(() => {}); burst.current = (on) => { setLid(true); setTimeout(() => setOut(on), 220); setTimeout(() => setLid(false), on ? 1100 : 900); };
  useEffect(() => {
    if (calm()) { setOut(true); return; } const id = setTimeout(() => burst.current(true), 500); let on = true;
    const press = (e: MouseEvent) => { if ((e.target as Element).closest('button, a, select, dialog, label') || root.current?.dataset.at !== '0') return; const r = root.current.querySelector('.cube')!.getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) burst.current((on = !on)); };
    addEventListener('click', press); return () => { clearTimeout(id); removeEventListener('click', press); };
  }, []);
  /** Asking for something walks on to where it is, if the reader is not there yet. */
  const find = (i: number) => { setAsked(i); if (calm()) return; const b = root.current!.querySelectorAll<HTMLElement>('.beat')[3], y = b.offsetTop + ((b.offsetHeight - innerHeight) * 0.58) / 0.7; if (scrollY < y) scrollTo({ top: y, behavior: 'smooth' }); };
  const turns = [...TORCH.filter(([l]) => l !== t.lang), ...TORCH.filter(([l]) => l === t.lang)], [lang, question] = asked ? [t.lang, `${up(t.word(ASKABLE[asked].item))}?`] : turns[turn];
  const beat = (title: Key, text: Key | null, more?: ReactNode, first?: boolean) => <section className="beat"><div className="pinned"><div className="words">{first ? <h1>{t(title)}</h1> : <h2>{t(title)}</h2>}{text && <p>{t(text)}</p>}{more}</div></div></section>;
  const art = (a: string) => <svg viewBox="-2 -2 106 104"><Icon art={a} /></svg>, it = THINGS[asked];
  // Without WebGL the matchbox from the first screen stays, and shows each thing in turn.
  const plain = !flat || !at ? null : at === 2 || at === 4 ? { name: t.word('insurance card'), a: 'card', n: 4 } : at === 3 ? { name: t.word(it), a: it, n: 0 } : at === 5 ? { name: t.word('drill'), a: 'drill', n: 2 } : null;
  return <div className="story" ref={root} data-at={at} data-flat={flat}>
    <header className="top"><div className="brand">Kahan Rakha</div><LangPick /></header>
    <div className="stage" ref={stage} aria-hidden><div className="lost" data-out={out}>{LOST.map(([a, w, r], i) => { const q = i * 2.4 + 0.35, far = 0.72 + ((i * 37) % 10) / 28; return <span key={a} style={css({ '--ox': (Math.cos(q) * far).toFixed(3), '--oy': (Math.sin(q) * far).toFixed(3), '--r': `${r}deg`, '--z': ((i * 7) % 5) - 6, '--i': i, width: `clamp(64px,${w}vmin,170px)` })}>{art(a)}</span>; })}</div>
      <div className="night"><div className="film" ref={film} /></div>
      <div className="spin"><Cube label={plain ? <Label name={up(plain.name)} art={plain.a} ink={plain.n} /> : <Label name="Kahan Rakha" art="house" ink={0} />} seal={!!plain && at === 4} open={plain ? at !== 4 : at === 0 && lid} inside={plain ? art(plain.a) : null} /></div>
      <div className="ribbon"><div>{[...TORCH, ...TORCH].map(([l, q], i) => <b key={i} lang={l}>{q}</b>)}</div></div></div>
    {beat('Ask your home where things are.', 'Say where you kept it once. Anyone in the family can ask later, in their own language, and see the exact spot.', ways, true)}
    {beat('One person knows where everything is.', 'When they are asleep or travelling, everyone else opens every drawer.')}
    {beat('Say it once, as you put it away.', '“The insurance card is in the blue file.” One sentence, not a weekend of sorting.')}
    {beat('Anyone can ask, in any of 11 languages.', null, <><p className="asking" aria-hidden><b key={question} lang={lang}>{question}</b></p><p>{t('Tap one to see where it is.')}</p>
      <div className="row">{ASKABLE.map(({ item }, i) => <button key={item} className="btn" aria-pressed={asked === i} onClick={() => find(i)}>{up(t.word(item))}</button>)}</div><p className="told" role="status">{t('Look for the {item} here: {place}.', ASKABLE[asked])}</p></>)}
    {beat('Private things stay locked.', 'They open only with a phone you approved and your safety word.')}
    {beat('It remembers dates and borrowers too.', 'Ask who has the drill, or when the next bill is due.')}
    <section className="beat" aria-hidden />
    {beat('Start with one thing today.', 'Say where your insurance card is kept. Add the rest as you put things away.', ways)}
    {sheets}</div>;
}
