import { WORDS } from './words';
import type { Item } from './types';

const STOP = new Set(['the','a','an','my','our','mera','meri','mere','hamara','ka','ki','ke','is','hai']);
export const flat = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)).join(' ').replace(/s\b/g, '');
const CANON = Object.entries(WORDS).flatMap(([en, all]) => all.map((w) => [flat(w), en] as const)).sort((a, b) => b[0].length - a[0].length);

/** Adds the English household word when we know it, so "कैंची" and "scissors" meet. */
export function allNames(names: string[]): string[] {
  const out = new Set<string>();
  for (const n of names) {
    const f = flat(n); if (!f) continue;
    out.add(f);
    const hit = CANON.find(([w]) => w === f); if (hit) out.add(flat(hit[1]));
  }
  return [...out];
}
/** Finds a known household word inside a sentence. */
export function knownIn(sentence: string): string | null {
  const s = ` ${flat(sentence)} `;
  const hit = CANON.find(([w]) => s.includes(` ${w} `)) ?? CANON.find(([w]) => /[^\x00-\x7f]/.test(w) && s.includes(w));
  return hit ? hit[1] : null;
}
function score(a: string, b: string): number {
  if (a === b) return 1;
  const A = new Set(a.split(' ')), B = new Set(b.split(' '));
  const both = [...A].filter((w) => B.has(w)).length;
  if (!both) return 0;
  const small = Math.min(A.size, B.size);
  return both === small ? 0.8 : (both / Math.max(A.size, B.size)) * 0.7;
}
export function findItems<T extends Pick<Item, 'name' | 'names'>>(asked: string[], items: T[]): { hit: T | null; maybe: T[] } {
  const q = allNames(asked);
  const ranked = items.map((it) => ({ it, s: Math.max(0, ...allNames([it.name, ...it.names]).flatMap((n) => q.map((x) => score(x, n)))) }))
    .filter((r) => r.s >= 0.5).sort((a, b) => b.s - a.s);
  if (!ranked.length) return { hit: null, maybe: [] };
  const tied = ranked.filter((r) => ranked[0].s - r.s < 0.1);
  return tied.length === 1 ? { hit: ranked[0].it, maybe: [] } : { hit: null, maybe: tied.slice(0, 4).map((r) => r.it) };
}
