import { addDays, nice, todayIST } from './dates';
import { KEYS, type Key } from './i18n/keys';
import type { Lang } from './types';

export type Vars = Record<string, string | number>;
/** One sentence of an answer: its key and what fills the gaps. The same lines can be shown in any language. */
export type Line = [Key, Vars?];
export type Dict = { months: string[]; ui: Record<string, string>; words: Record<string, string> };
export type Words = Record<string, string>;
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Names that stay as they are in every language. */
const BRANDS = ['jio', 'lic', 'airtel', 'bsnl', 'vi', 'vodafone', 'idea', 'netflix', 'hotstar', 'amazon', 'prime', 'google', 'youtube', 'spotify', 'tata', 'play', 'sky', 'hdfc', 'icici', 'sbi', 'axis', 'kotak', 'bajaj', 'paytm', 'phonepe', 'bescom', 'indane', 'bharat', 'hp', 'zerodha', 'act', 'fibernet', 'fastag', 'samsung', 'sony', 'lg', 'philips', 'dell', 'apple', 'iphone'];
const anyCase = (w: string) => [...w].map((c) => `[${c}${c.toUpperCase()}]`).join('');
// Commas split a place into parts. Brands, capitals such as "EMI" and numbers are kept.
const CUT = new RegExp(`(\\s*,\\s*|(?<![\\p{L}\\p{N}])(?:${BRANDS.map(anyCase).join('|')}|[A-Z]{2,}|\\d+)(?![\\p{L}\\p{N}]))`, 'u');
const pieces = (s: string) => s.split(CUT).map((x, i) => ({ x, keep: i % 2 === 1 }));

const SCRIPT: Record<Lang, RegExp> = {
  'en-IN': /[A-Za-z]/, 'hi-IN': /\p{Script=Devanagari}/u, 'mr-IN': /\p{Script=Devanagari}/u, 'bn-IN': /\p{Script=Bengali}/u, 'gu-IN': /\p{Script=Gujarati}/u, 'kn-IN': /\p{Script=Kannada}/u,
  'ml-IN': /\p{Script=Malayalam}/u, 'od-IN': /\p{Script=Oriya}/u, 'pa-IN': /\p{Script=Gurmukhi}/u, 'ta-IN': /\p{Script=Tamil}/u, 'te-IN': /\p{Script=Telugu}/u,
};
/** The southern languages say the month before the day, and their endings join to the day. */
const MONTH_FIRST = new Set<Lang>(['kn-IN', 'ml-IN', 'ta-IN', 'te-IN']);
const flat = (s: string) => s.trim().toLowerCase();

/** Parts of a saved name that are neither in our own list nor already in this language. Only these need a translator. */
export function unknownWords(text: string, lang: Lang, dict: Dict | null, known: Words = {}): string[] {
  if (lang === 'en-IN' || !dict || dict.words[flat(text)]) return [];
  return [...new Set(pieces(text).filter((p) => !p.keep).map((p) => p.x.trim()).filter((x) => /\p{L}{2}/u.test(x) && !SCRIPT[lang].test(x) && !dict.words[flat(x)] && !known[flat(x)]))];
}

// Messages that arrive as finished English with a name or number inside, such as the activity list.
const HOLES = KEYS.filter((k) => /\{(who|n)\}/.test(k) && /[.]$/.test(k)).map((k) => ({
  k, names: [...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]), re: new RegExp(`^${k.split(/\{\w+\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`),
}));

export type Text = ReturnType<typeof textIn>;
/** Everything needed to write in one language. dict is null for English. words are remembered translations of saved names. */
export function textIn(lang: Lang, dict: Dict | null, words: Words = {}) {
  const word = (s: string): string => {
    if (!dict) return s;
    const whole = dict.words[flat(s)]; if (whole) return whole;
    return pieces(s).map(({ x, keep }) => (keep ? x : x.replace(/\S.*\S|\S/s, (w) => dict.words[flat(w)] ?? words[flat(w)] ?? w))).join('');
  };
  /** Dates keep ordinary digits in every language. */
  const day = (iso: string) => {
    if (!dict) return nice(iso);
    const d = Number(iso.slice(8, 10)), m = dict.months[Number(iso.slice(5, 7)) - 1];
    return MONTH_FIRST.has(lang) ? `${m} ${d}` : `${d} ${m}`;
  };
  const month = (iso: string) => dict?.months[Number(iso.slice(5, 7)) - 1] ?? new Date(`${iso.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', timeZone: 'UTC' });
  /** Dates far ahead need the year, or a bill due in 15 months sounds like it is due in 3. */
  const dayYear = (iso: string, today = todayIST()) => day(iso) + (iso > addDays(today, 330) || iso < addDays(today, -330) ? `${MONTH_FIRST.has(lang) ? ',' : ''} ${iso.slice(0, 4)}` : '');
  const value = (name: string, vars: Vars): string => {
    const low = name === 'dateY' ? 'date' : name.charAt(0).toLowerCase() + name.slice(1), v = String(vars[low] ?? '');
    const s = name === 'dateY' ? dayYear(v) : low === 'date' ? day(v) : ['item', 'place', 'bill'].includes(low) || v === 'You' ? word(v) : v;
    return name !== 'dateY' && low !== name ? up(s) : s;
  };
  const raw = (k: string) => dict?.ui[k] ?? k;
  const t = (k: Key, vars: Vars = {}) => raw(k).replace(/\{(\w+)\}/g, (_, name: string) => value(name, vars));
  const msg = (s: string): string => {
    if ((KEYS as readonly string[]).includes(s)) return raw(s);
    for (const { k, names, re } of HOLES) { const m = s.match(re); if (m) return t(k, Object.fromEntries(names.map((n, i) => [n, m[i + 1]]))); }
    return s;
  };
  /** The sentence cut at its gaps, for screens that put bold text or a link inside. */
  const split = (k: Key) => raw(k).split(/\{(\w+)\}/).map((x, i) => ({ x, gap: i % 2 === 1 }));
  return Object.assign(t, { lang, word, day, month, dayYear, msg, split, all: (lines: Line[]) => lines.map(([k, v]) => t(k, v)).join(' ') });
}
export const english = textIn('en-IN', null);
/** Every saved name in these lines, to find the ones that still need translating. */
export const namesIn = (lines: Line[]) => lines.flatMap(([, v]) => ['item', 'place', 'bill'].flatMap((k) => (v?.[k] ? [String(v[k])] : [])));
