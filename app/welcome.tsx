'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LANGS } from '@/lib/langs';
import type { Key } from '@/lib/i18n/keys';
import type { Lang } from '@/lib/types';
import type { Scene } from './almirah3d';
import { api } from './client';
import { useLang } from './lang';
import { Sheet } from './parts';

const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The same question in every language the app speaks. Scrolling turns through them and ends on the visitor's own. */
const TORCH: [Lang, string][] = [['hi-IN', 'टॉर्च कहाँ है?'], ['ta-IN', 'டார்ச் எங்கே?'], ['bn-IN', 'টর্চ কোথায়?'], ['te-IN', 'టార్చ్ ఎక్కడ ఉంది?'], ['mr-IN', 'टॉर्च कुठे आहे?'], ['gu-IN', 'ટોર્ચ ક્યાં છે?'], ['kn-IN', 'ಟಾರ್ಚ್ ಎಲ್ಲಿದೆ?'], ['ml-IN', 'ടോർച്ച് എവിടെ?'], ['pa-IN', 'ਟਾਰਚ ਕਿੱਥੇ ਹੈ?'], ['od-IN', 'ଟର୍ଚ୍ଚ କେଉଁଠି ଅଛି?'], ['en-IN', 'Where is the torch?']];
/** What a visitor can ask for in the story, in the order the 3D almirah knows them. */
const ASKABLE = [{ item: 'torch', place: 'top shelf' }, { item: 'medicines', place: 'middle shelf' }, { item: 'scissors', place: 'second drawer' }, { item: 'charger', place: 'first drawer' }];
const soft = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export function Welcome({ done }: { done: () => void }) {
  const [view, setView] = useState<'' | 'start' | 'join'>(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [v, setV] = useState<Record<string, string>>({}), { t, pick } = useLang();
  const tale = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), scene = useRef<Scene | null>(null), [asked, setAsked] = useState(0), [tongue, setTongue] = useState(TORCH.length - 1), [flat, setFlat] = useState(false);
  useEffect(() => {
    const root = tale.current!, beats = [...root.querySelectorAll<HTMLElement>('.beat')], still = matchMedia('(prefers-reduced-motion: reduce)').matches; let gone = false, id = 0;
    /** Which part of the story is on screen, and how far through its pause. Between two parts it is a fraction. */
    const read = () => {
      id = 0; const y = window.scrollY, view = (beats[0].firstElementChild as HTMLElement).offsetHeight; let i = beats.length - 1; while (i > 0 && beats[i].offsetTop > y + 1) i--;
      const rest = Math.max(1, beats[i].offsetHeight - view), gap = y - beats[i].offsetTop, hold = Math.min(1, Math.max(0, gap / rest)), f = i < beats.length - 1 ? Math.min(1, Math.max(0, (gap - rest) / view)) : 0;
      beats.forEach((b, n) => b.style.setProperty('--show', String(n === i ? 1 - soft(0.1, 0.5, f) : n === i + 1 ? soft(0.55, 0.95, f) : 0)));
      const at = i + f; root.dataset.dark = String(still ? Math.round(at) === 1 : at > 0.47 && at < 1.47); scene.current?.scroll(at, hold);
      if (i === 3 || (i === 2 && f > 0.5)) setTongue(still ? TORCH.length - 1 : Math.min(TORCH.length - 1, Math.floor((i === 3 ? hold : 0) * 1.15 * TORCH.length)));
    };
    const later = () => { if (!id) id = requestAnimationFrame(read); }, to = (x: number, y: number, touch: boolean) => scene.current?.point((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, touch);
    const mouse = (e: PointerEvent) => { if (e.pointerType !== 'touch') to(e.clientX, e.clientY, false); }, finger = (e: TouchEvent) => to(e.touches[0].clientX, e.touches[0].clientY, true);
    import('./almirah3d').then(({ start }) => {
      if (gone) return; const canvas = document.createElement('canvas'), fail = () => { canvas.remove(); scene.current = null; setFlat(true); };
      stage.current!.append(canvas); scene.current = start(canvas, still, fail); if (scene.current) read(); else fail();
    }, () => setFlat(true));
    read(); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later); addEventListener('pointermove', mouse, { passive: true }); addEventListener('touchstart', finger, { passive: true }); addEventListener('touchmove', finger, { passive: true });
    return () => { gone = true; cancelAnimationFrame(id); scene.current?.stop(); scene.current = null; stage.current?.replaceChildren(); removeEventListener('scroll', later); removeEventListener('resize', later); removeEventListener('pointermove', mouse); removeEventListener('touchstart', finger); removeEventListener('touchmove', finger); };
  }, []);
  const go = async (path: string, body?: object) => { setBusy(true); setErr(''); try { await api(path, 'POST', { ...body, lang: t.lang }); window.scrollTo(0, 0); done(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const f = (k: string, label: Key, hint: Key | '' = '', more: object = {}) => <label>{t(label)}{hint && <> <small>{t(hint)}</small></>}<input name={k} autoComplete="off" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...more} /></label>;
  const lang = (wide: boolean) => <label className={wide ? '' : 'langpick'}>{wide && t('Your language')}<select name="language" aria-label={t('Your language')} style={{ width: '100%' }} value={t.lang} onChange={(e) => pick(e.target.value as Lang)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label>;
  const ways = <><div className="stack"><button className="btn main" disabled={busy} onClick={() => go('demo')}>{t('Try a sample home')}</button><button className="btn" onClick={() => setView('start')}>{t('Start my home')}</button><button className="btn" onClick={() => setView('join')}>{t('Join my family')}</button></div>{err && !view && <p className="err" role="alert">{t.msg(err)}</p>}</>;
  const beat = (title: Key, text: Key | null, more?: ReactNode, first?: boolean) => <section className="beat"><div className="pinned"><div className="words">{first ? <h1>{t(title)}</h1> : <h2>{t(title)}</h2>}{text && <p>{t(text)}</p>}{more}</div></div></section>;
  // The last turn is the visitor's own language, so the others move up one.
  const turns = [...TORCH.filter(([l]) => l !== t.lang), ...TORCH.filter(([l]) => l === t.lang)], turn = turns[tongue], [tl, question] = asked ? [t.lang, `${up(t.word(ASKABLE[asked].item))}?`] : turn;
  return <main className="tale" ref={tale} data-flat={flat}>
    <div className="stage" ref={stage} aria-hidden>{flat && <div className="almirah open"><div className="inside"><span className="fit"><img src="/demo-shelf.jpg" alt="" /><span className="pin" style={{ left: '22%', top: '28%' }} /></span></div></div>}</div>
    <header className="top"><div className="brand">Kahan Rakha</div>{lang(false)}</header>
    {beat('Ask your home where things are.', 'Say where you kept it once. Anyone in the family can ask later, in their own language, and see the exact spot.', <>{ways}<i className="down" aria-hidden /></>, true)}
    {beat('One person knows where everything is.', 'When they are asleep or travelling, everyone else opens every drawer.')}
    {beat('Say it once, as you put it away.', '“The insurance card is in the blue file.” One sentence, not a weekend of sorting.')}
    {beat('Anyone can ask, in any of 11 languages.', null, <><div className="asking" aria-hidden><b key={question} lang={tl}>{question}</b></div><p>{t('Tap one to see where it is.')}</p>
      <div className="row">{ASKABLE.map(({ item }, i) => <button key={item} className="btn" aria-pressed={asked === i} onClick={() => { setAsked(i); scene.current?.ask(i); }}>{up(t.word(item))}</button>)}</div>
      <p className="found" role="status">{t('Look for the {item} here: {place}.', ASKABLE[asked])}</p></>)}
    {beat('Private things stay locked.', 'They open only with a phone you approved and your safety word.')}
    {beat('It remembers dates and borrowers too.', 'Ask who has the drill, or when the next bill is due.')}
    {beat('Start with one thing today.', 'Say where your insurance card is kept. Add the rest as you put things away.', ways)}
    {view === 'start' && <Sheet title={t('Start my home')} close={() => setView('')}>{f('name', 'Home name', '', { placeholder: t.word('sharma home') === 'sharma home' ? 'Sharma home' : t.word('sharma home') })}{f('owner', 'Your name')}{lang(true)}
      {f('pin', 'Family PIN', '4 to 6 digits. Family uses it to join.', { inputMode: 'numeric', maxLength: 6 })}{f('word', 'Safety word', 'Two words you can say aloud. It opens locked things.', { placeholder: t('A colour and an animal') })}{f('code6', 'Backup code', '6 digits, optional. For a sore throat or a noisy room.', { inputMode: 'numeric', maxLength: 6 })}
      <p className="note">{t('Write the safety word on paper. It is stored scrambled, so nobody can read it back to you.')}</p>{err && <p className="err" role="alert">{t.msg(err)}</p>}<button className="btn main" disabled={busy} onClick={() => go('home', v)}>{t('Start')}</button></Sheet>}
    {view === 'join' && <Sheet title={t('Join my family')} close={() => setView('')}>{f('code', 'Home code', 'The owner can see it in the app.', { maxLength: 6, autoCapitalize: 'characters' })}{f('name', 'Your name')}{lang(true)}{f('pin', 'Family PIN', 'Leave empty to join as a guest.', { inputMode: 'numeric', maxLength: 6 })}
      {err && <p className="err" role="alert">{t.msg(err)}</p>}<button className="btn main" disabled={busy} onClick={() => go('join', v)}>{t('Join')}</button></Sheet>}
  </main>;
}
