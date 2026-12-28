'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { record, slow, type Rec } from './client';
import { useText } from './lang';
export const LockIcon = () => <svg aria-label={useText()('Locked')} className="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" role="img"><rect x="4" y="10" width="16" height="11" rx="1.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
const MicIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22" /></svg>;
/** One button: tap to talk, tap again to stop. */
export function Mic({ onAudio, onErr, busy, className = 'btn', label, big, onLive }: { onAudio: (b: Blob) => void; onErr: (m: string) => void; busy?: boolean; className?: string; label?: string; big?: boolean; onLive?: (on: boolean) => void }) {
  const t = useText(), name = label ?? t('Speak'); const [on, setOn] = useState(false); const rec = useRef<Rec | null>(null);
  useEffect(() => () => rec.current?.stop(), []);
  const me = useRef<HTMLButtonElement>(null);
  // The rings around the big button grow with the voice.
  useEffect(() => { if (!on || !big) return; const box = me.current!.parentElement!; let id = 0, now = 0; const step = () => { now += ((rec.current?.level() ?? 0) - now) * 0.3; box.style.setProperty('--level', now.toFixed(3)); id = requestAnimationFrame(step); }; step(); return () => { cancelAnimationFrame(id); box.style.removeProperty('--level'); }; }, [on, big]);
  const go = async () => {
    if (rec.current) return rec.current.stop();
    try { rec.current = await record(); setOn(true); onLive?.(true); const b = await rec.current.done; rec.current = null; setOn(false); onLive?.(false); if (b.size) onAudio(b); }
    catch (e) { rec.current = null; setOn(false); onLive?.(false); onErr((e as Error).message); }
  };
  return <button ref={me} type="button" className={className} data-on={on} aria-pressed={on} disabled={busy} onClick={go} aria-label={on ? t('Stop recording') : name}>{big ? on ? <svg viewBox="0 0 24 24" aria-hidden><rect x="6" y="6" width="12" height="12" fill="currentColor" /></svg> : <MicIcon /> : on ? t('Stop') : name}</button>;
}
/** Marks a part of the page the first time it is scrolled into view, so it opens then and not before. */
export function useSeen<T extends HTMLElement>() {
  const [el, ref] = useState<T | null>(null), [seen, setSeen] = useState(false);
  useEffect(() => { if (seen || !el) return; const o = new IntersectionObserver((x) => { if (x.some((e) => e.isIntersecting)) setSeen(true); }, { threshold: 0.35 }); o.observe(el); return () => o.disconnect(); }, [seen, el]);
  return [ref, seen] as const;
}
/** A place is a small almirah. Its doors open as you reach it, and stay shut while its photo is locked. */
export function PlacePic({ photo, locked }: { photo: string | null; locked: boolean }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(), [here, setHere] = useState(false);
  return <span className="pic" ref={ref} data-open={seen && here}>{photo && <img src={`/api/photo/${photo}`} alt="" loading="lazy" ref={(x) => { if (x?.complete && x.naturalWidth) setHere(true); }} onLoad={() => setHere(true)} />}<i className="flap l" /><i className="flap r" />{locked && <LockIcon />}</span>;
}
/** The page of a tear-off calendar. It turns when it comes into view, and again when the date changes. */
export function Leaf({ date, late }: { date: string; late: boolean }) { const [ref, seen] = useSeen<HTMLSpanElement>(); return <span className="leaf" ref={ref} data-late={late} data-seen={seen} aria-hidden><b key={date}>{Number(date.slice(8, 10))}</b></span>; }
/** Leans the almirah a little towards the mouse. */
export function useLean<T extends HTMLElement>(ready: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(), k = (v: number) => Math.max(-1, Math.min(1, v)); el.style.setProperty('--ly', `${k((e.clientX - r.left - r.width / 2) / innerWidth) * 9}deg`); el.style.setProperty('--lx', `${k((r.top + r.height / 2 - e.clientY) / innerHeight) * 6}deg`); };
    addEventListener('pointermove', move, { passive: true }); return () => removeEventListener('pointermove', move);
  }, [ready]);
  return ref;
}
/** Tells people the wait is the connection, not something they did. */
export function Slow({ bar }: { bar?: boolean }) { const t = useText(), on = useSyncExternalStore(slow.watch, slow.now, () => false); return <div role="status">{on && <p className={bar ? 'slow foot' : 'slow'}>{t('The connection is slow. Still trying…')}</p>}</div>; }
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const t = useText(), d = useRef<HTMLDialogElement>(null);
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); return () => x.close(); }, []);
  return <dialog ref={d} aria-label={title} onCancel={(e) => { e.preventDefault(); close(); }}><div className="sheet"><div className="head"><h2>{title}</h2><button className="link" onClick={close}>{t('Close')}</button></div><Slow />{children}</div></dialog>;
}
export function LevelPick({ value, set, noLock }: { value: string; set: (v: string) => void; noLock?: boolean }) {
  const t = useText();
  return <fieldset><legend>{t('Who can see it?')}</legend>{([['open', 'Everyone in the home, guests too'], ['family', 'Family only'], ['locked', 'Locked. Needs the safety word']] as const).map(([v, k]) =>
    <label className="pick" key={v}><input type="radio" name="level" checked={value === v} disabled={v === 'locked' && noLock} onChange={() => set(v)} />{t(k)}</label>)}{noLock && <p className="note">{t('The owner has to approve this phone before it can lock things.')}</p>}</fieldset>;
}
export function PhotoInput({ label, onPick, main, busy }: { label: string; onPick: (f: File) => void; main?: boolean; busy?: boolean }) { return <label className={`btn file ${main ? 'main' : ''}`} aria-disabled={busy}>{label}<input name="photo" type="file" accept="image/*" capture="environment" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ''; }} /></label>; }
export function Photo({ id, children, alt }: { id: string; children?: ReactNode; alt: string }) { return <span className="fit"><img src={`/api/photo/${id}`} alt={alt} />{children}</span>; }
