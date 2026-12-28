// Turns a word in any Indian script into Latin letters, so a typed safety word can match a spoken one.
// The nine scripts share one layout in Unicode: the same letter sits at the same spot in every block.
const CONSONANTS = ['k', 'kh', 'g', 'gh', 'n', 'ch', 'chh', 'j', 'jh', 'n', 't', 'th', 'd', 'dh', 'n', 't', 'th', 'd', 'dh', 'n', 'n', 'p', 'ph', 'b', 'bh', 'm', 'y', 'r', 'r', 'l', 'l', 'zh', 'v', 'sh', 'sh', 's', 'h'];
const VOWELS: Record<number, string> = { 5: 'a', 6: 'a', 7: 'i', 8: 'i', 9: 'u', 10: 'u', 11: 'ri', 13: 'e', 14: 'e', 15: 'e', 16: 'ai', 17: 'o', 18: 'o', 19: 'o', 20: 'au' };
const SIGNS: Record<number, string> = { 0x3e: 'a', 0x3f: 'i', 0x40: 'i', 0x41: 'u', 0x42: 'u', 0x43: 'ri', 0x45: 'e', 0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x49: 'o', 0x4a: 'o', 0x4b: 'o', 0x4c: 'au', 0x57: 'au' };
const CHILLU = ['n', 'n', 'r', 'l', 'l', 'k'], VIRAMA = 0x4d, NUKTA = 0x3c, TAMIL = 0xb80, MALAYALAM = 0xd00;

export function latin(word: string): string {
  const s = [...word.normalize('NFC').replace(/ൗ/g, 'ൌ').replace(/ੜ/g, 'ਰ')].map((c) => { const n = c.codePointAt(0)!; return n >= 0x900 && n < 0xd80 ? { c, block: n & ~0x7f, at: n & 0x7f } : { c, block: 0, at: -1 }; });
  const letter = (i: number) => !!s[i]?.block && s[i].at >= 0x15 && s[i].at <= 0x39;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const { c, block, at } = s[i];
    if (!block) { if (c !== '\u200c' && c !== '\u200d') out += c; continue; }
    if (letter(i)) {
      let l = CONSONANTS[at - 0x15];
      if (block === TAMIL) l = tamil(at, s[i - 1]?.at === VIRAMA ? s[i - 2]?.at : undefined, i > 0, s[i + 1]?.at === VIRAMA ? s[i + 2]?.at : undefined, l);
      if ((block === 0x980 || block === 0xb00) && at === 0x2f) l = 'j';
      let next = i + 1; if (s[next]?.at === NUKTA) { next++; i++; if (at === 0x2f) l = 'y'; else if (block === 0x980) l = 'r'; }
      const n = s[next];
      out += l + (n?.block && (n.at === VIRAMA || SIGNS[n.at]) ? '' : 'a');
    } else if (at === 0x5f || at === 0x71) out += block === 0x980 || block === 0xb00 ? (at === 0x5f ? 'ya' : 'va') : '';
    else if (block === MALAYALAM && at >= 0x7a) out += CHILLU[at - 0x7a];
    else if (at === 0x02 || at === 0x01 || (block === 0xa00 && at === 0x70)) {
      const next = s[i + 1], lips = next?.block && next.at >= 0x2a && next.at <= 0x2e;
      out += lips || (!next && block >= 0xc00) ? 'm' : 'n';
    } else out += VOWELS[at] ?? SIGNS[at] ?? '';
  }
  return out;
}
/** Tamil writes one letter for k and g, t and d, p and b, ch and s. Its place in the word decides the sound. */
function tamil(at: number, before: number | undefined, inside: boolean, after: number | undefined, l: string): string {
  const pair: Record<number, [string, string]> = { 0x15: ['k', 'g'], 0x1a: ['ch', 's'], 0x1f: ['t', 'd'], 0x24: ['th', 'dh'], 0x2a: ['p', 'b'] };
  const p = pair[at]; if (!p) return l;
  const nasal = before !== undefined && [0x19, 0x1e, 0x23, 0x28, 0x2e, 0x29].includes(before);
  if (at === 0x1a) return before === at || after === at ? 'ch' : nasal ? 'j' : 's';
  if (nasal) return p[1];
  return !inside || before !== undefined || after !== undefined ? p[0] : p[1];
}
/** One rough key for a word said aloud, typed in Latin letters or typed in its own script. "a" and "o" are left out, because speech drops or adds them: "neel" and "neela". */
export function speechKey(s: string): string {
  return s.trim().split(/\s+/).map((w) => latin(w).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')
    .replace(/ee|ii|ea/g, 'i').replace(/oo|uu/g, 'u').replace(/[ao]w(?![aeiouy])/g, 'u')
    .replace(/w/g, 'v').replace(/z/g, 'j').replace(/f/g, 'p').replace(/([bcdgjkpst])h+/g, '$1').replace(/(.)\1+/g, '$1')).join('').replace(/[ao]/g, '');
}
