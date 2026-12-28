'use client';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isLang } from '@/lib/langs';
import type { Key } from '@/lib/i18n/keys';
import { textIn, type Dict, type Text, type Words } from '@/lib/text';
import type { Lang } from '@/lib/types';

const SAVED = 'kr-lang';
const english = textIn('en-IN', null);
type Box = { t: Text; ready: boolean; /** Switches every word on the screen. False when the words could not be loaded. */ pick: (l: Lang) => Promise<boolean>; know: (w: Words) => void };
const Ctx = createContext<Box>({ t: english, ready: false, pick: async () => false, know: () => {} });
export const useLang = () => useContext(Ctx);
export const useText = () => useContext(Ctx).t;
/** Each language is its own small file, so a phone loads only the one it needs. */
const dictOf = async (l: Lang): Promise<Dict | null> => (l === 'en-IN' ? null : ((await import(`../lib/i18n/${l.slice(0, 2)}.json`)).default as Dict));
/** The language chosen before, or the phone's own when the app has it. */
function first(): Lang {
  try { const v = localStorage.getItem(SAVED); if (isLang(v)) return v; } catch { /* Private windows may block this. */ }
  const own = navigator.languages.map((x) => x.slice(0, 2)).map((x) => `${x === 'or' ? 'od' : x}-IN`).find(isLang); return own ?? 'en-IN';
}
export function LangBox({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<{ lang: Lang; dict: Dict | null; ready: boolean }>({ lang: 'en-IN', dict: null, ready: false }), [words, know] = useState<Words>({});
  const [pick] = useState(() => { let last = 0; return async (lang: Lang) => {
    const mine = ++last;
    try { const dict = await dictOf(lang); if (mine === last) { setNow({ lang, dict, ready: true }); document.documentElement.lang = lang === 'od-IN' ? 'or-IN' : lang; try { localStorage.setItem(SAVED, lang); } catch { /* Kept for this visit only. */ } } return true; }
    catch { if (mine === last) setNow((x) => ({ ...x, ready: true })); return false; }
  }; });
  useEffect(() => { pick(first()); }, [pick]);
  const box = useMemo(() => ({ t: textIn(now.lang, now.dict, words), ready: now.ready, pick, know }), [now, words, pick]);
  return <Ctx.Provider value={box}>{children}</Ctx.Provider>;
}
/** A sentence with something bold inside. The order of the parts belongs to the language. */
export function Rich({ k, parts }: { k: Key; parts: Record<string, ReactNode> }) { const t = useText(); return <>{t.split(k).map(({ x, gap }, i) => <span key={i}>{gap ? parts[x] : x}</span>)}</>; }
