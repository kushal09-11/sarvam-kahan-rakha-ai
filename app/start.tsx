'use client';
import { useState } from 'react';
import { LANGS } from '@/lib/langs';
import type { Key } from '@/lib/i18n/keys';
import type { Lang } from '@/lib/types';
import { api } from './client';
import { useLang } from './lang';
import { Sheet } from './parts';

/** The same question in every language the app speaks. */
export const TORCH: [Lang, string][] = [['hi-IN', 'टॉर्च कहाँ है?'], ['ta-IN', 'டார்ச் எங்கே?'], ['bn-IN', 'টর্চ কোথায়?'], ['te-IN', 'టార్చ్ ఎక్కడ ఉంది?'], ['mr-IN', 'टॉर्च कुठे आहे?'], ['gu-IN', 'ટોર્ચ ક્યાં છે?'], ['kn-IN', 'ಟಾರ್ಚ್ ಎಲ್ಲಿದೆ?'], ['ml-IN', 'ടോർച്ച് എവിടെ?'], ['pa-IN', 'ਟਾਰਚ ਕਿੱਥੇ ਹੈ?'], ['od-IN', 'ଟର୍ଚ୍ଚ କେଉଁଠି ଅଛି?'], ['en-IN', 'Where is the torch?']];
/** What a visitor can ask for in the story, before starting a home. */
export const ASKABLE = [{ item: 'torch', place: 'top shelf' }, { item: 'medicines', place: 'middle shelf' }, { item: 'scissors', place: 'second drawer' }, { item: 'charger', place: 'first drawer' }] as const;
export function LangPick({ onPick }: { onPick?: (l: Lang) => void }) { const { t, pick } = useLang(); return <select name="language" aria-label={t('Your language')} value={t.lang} onChange={(e) => (onPick ?? pick)(e.target.value as Lang)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>; }

/** Try a sample home, start one, or join one. ways are the three buttons, sheets are the two forms. */
export function useStart(done: () => void) {
  const [view, setView] = useState<'' | 'start' | 'join'>(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [v, setV] = useState<Record<string, string>>({}), { t } = useLang();
  const go = async (path: string, body?: object) => { setBusy(true); setErr(''); try { await api(path, 'POST', { ...body, lang: t.lang }); window.scrollTo(0, 0); done(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const f = (k: string, label: Key, hint: Key | '' = '', more: object = {}) => <label>{t(label)}{hint && <> <small>{t(hint)}</small></>}<input name={k} autoComplete="off" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...more} /></label>;
  const lang = <label>{t('Your language')}<LangPick /></label>, wrong = err && <p className="err" role="alert">{t.msg(err)}</p>;
  const ways = <><div className="stack"><button className="btn main" disabled={busy} onClick={() => go('demo')}>{t('Try a sample home')}</button><button className="btn" onClick={() => setView('start')}>{t('Start my home')}</button><button className="btn" onClick={() => setView('join')}>{t('Join my family')}</button></div>{!view && wrong}</>;
  const sheets = <>{view === 'start' && <Sheet title={t('Start my home')} close={() => setView('')}>{f('name', 'Home name', '', { placeholder: t.word('sharma home') === 'sharma home' ? 'Sharma home' : t.word('sharma home') })}{f('owner', 'Your name')}{lang}
      {f('pin', 'Family PIN', '4 to 6 digits. Family uses it to join.', { inputMode: 'numeric', maxLength: 6 })}{f('word', 'Safety word', 'Two words you can say aloud. It opens locked things.', { placeholder: t('A colour and an animal') })}{f('code6', 'Backup code', '6 digits, optional. For a sore throat or a noisy room.', { inputMode: 'numeric', maxLength: 6 })}
      <p className="note">{t('Write the safety word on paper. It is stored scrambled, so nobody can read it back to you.')}</p>{wrong}<button className="btn main" disabled={busy} onClick={() => go('home', v)}>{t('Start')}</button></Sheet>}
    {view === 'join' && <Sheet title={t('Join my family')} close={() => setView('')}>{f('code', 'Home code', 'The owner can see it in the app.', { maxLength: 6, autoCapitalize: 'characters' })}{f('name', 'Your name')}{lang}{f('pin', 'Family PIN', 'Leave empty to join as a guest.', { inputMode: 'numeric', maxLength: 6 })}
      {wrong}<button className="btn main" disabled={busy} onClick={() => go('join', v)}>{t('Join')}</button></Sheet>}</>;
  return { ways, sheets };
}
