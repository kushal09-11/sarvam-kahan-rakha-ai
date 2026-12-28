import type { Answer } from './act';
import { DICTS } from './i18n';
import { hasKey, translate } from './sarvam';
import { photoLevel, viewFor } from './lock';
import { namesIn, textIn, unknownWords, type Words } from './text';
import type { Access, Home, Lang } from './types';

const low = (s: string) => s.trim().toLowerCase();

/** Names this phone may see and that may leave the app. Locked things, and places that hold one, are never on this list. */
export function openNames(h: Home, a: Access): string[] {
  const shutPlaces = new Set(h.places.filter((p) => photoLevel(p, h.items) === 'locked').map((p) => p.id)), v = viewFor(h, a);
  return [
    ...v.items.flatMap((i) => (i.hidden || i.level === 'locked' || (i.placeId && shutPlaces.has(i.placeId)) ? [] : [i.name, i.placeText])),
    ...v.places.flatMap((p) => (p.level === 'locked' || shutPlaces.has(p.id) ? [] : [p.name])),
    ...v.bills.flatMap((b) => (b.hidden || b.level === 'locked' ? [] : [b.name])),
  ].filter(Boolean);
}
export const missing = (names: string[], lang: Lang, known: Words) => [...new Set(names.flatMap((n) => unknownWords(n, lang, DICTS[lang], known)))];
/** Translations already remembered, for these names only. */
export function remembered(h: Home, lang: Lang, names: string[]): Words {
  const all = h.words?.[lang] ?? {}; const need = new Set(missing(names, lang, {}).map(low));
  return Object.fromEntries(Object.entries(all).filter(([k]) => need.has(k)));
}
/** Sarvam translates each new name once. A name that fails stays as it was typed. */
export async function translateWords(list: string[], lang: Lang): Promise<Words> {
  const out: Words = {}, todo = list.slice(0, 30);
  const worker = async () => { for (let w = todo.shift(); w; w = todo.shift()) { const s = await translate(w, lang).catch(() => ''); if (s) out[low(w)] = s.replace(/[.।\s]+$/u, '').slice(0, 160); } };
  await Promise.all(Array.from({ length: 5 }, worker)); return out;
}
/** Remembers translations, and forgets the ones for names that are no longer saved. */
export function keepWords(h: Home, lang: Lang, fresh: Words) {
  const all: Access = { role: 'owner', approved: true, unlocked: true }, live = new Set(missing(openNames(h, all), lang, {}).map(low));
  h.words = { ...h.words, [lang]: Object.fromEntries(Object.entries({ ...h.words?.[lang], ...fresh }).filter(([k]) => live.has(k))) };
}
/** Writes an answer in the listener's language. Locked answers use only our own lists, so nothing in them is sent out. */
export async function inLanguage(a: Answer, lang: Lang, h: Home, ai = true): Promise<{ text: string; lang: Lang; fresh: Words }> {
  if (!a.say) return { text: a.text, lang: 'en-IN', fresh: {} };
  const known = h.words?.[lang] ?? {}, fresh = ai && hasKey() && !a.hush ? await translateWords(missing(namesIn(a.say), lang, known), lang) : {};
  return { text: textIn(lang, DICTS[lang], a.hush ? {} : { ...known, ...fresh }).all(a.say), lang, fresh };
}
