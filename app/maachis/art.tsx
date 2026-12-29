import type { CSSProperties, ReactNode } from 'react';
/**
 * Matchbox label art, drawn in code. Like the printed labels from Sivakasi, each one has few inks, rays behind the picture,
 * and colour that sits slightly beside its black lines.
 */
type Ink = 'a' | 'b' | 'p' | 'k';
type Drawing = { fill: [string, Ink][]; line?: string };
const c = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`, r = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const ART: Record<string, Drawing> = {
  torch: { fill: [['M12 42h42v20H12z', 'a'], ['M54 42l18-12v44L54 62z', 'b'], ['M72 28h7v48h-7z', 'p'], [r(27, 36, 13, 6), 'k']], line: 'M85 40l10-5M86 52h11M85 64l10 5M20 42v20M46 42v20' },
  medicines: { fill: [['M18 34h64v48H18z', 'p'], ['M36 34v-9h28v9h-7v-3H43v3z', 'k'], ['M44 44h12v9h9v12h-9v9H44v-9h-9V53h9z', 'a']], line: 'M18 42h64' },
  scissors: { fill: [['M30 12l24 42-7 5z', 'p'], ['M70 12L46 54l7 5z', 'p'], [c(34, 74, 14), 'a'], [c(66, 74, 14), 'a'], [c(34, 74, 6), 'p'], [c(66, 74, 6), 'p'], [c(50, 52, 3), 'k']] },
  charger: { fill: [['M28 34h44v28c0 10-8 16-16 16H44c-8 0-16-6-16-16z', 'a'], [r(37, 16, 7, 18), 'p'], [r(56, 16, 7, 18), 'p'], ['M53 40L41 57h8l-3 13 13-18h-8z', 'b']], line: 'M50 78v8c0 8 12 8 22 6s16-2 18-8' },
  drill: { fill: [['M22 28h44l6 6v16l-6 6H22z', 'a'], ['M30 56h16l5 26H33z', 'b'], ['M28 80h28v9H28z', 'k'], ['M72 36h10v12H72z', 'k'], ['M82 40h15v4H82z', 'p']], line: 'M30 34v16M37 34v16M46 62h7' },
  card: { fill: [['M10 26h80v52H10z', 'a'], ['M10 36h80v10H10z', 'k'], ['M50 50l16 5v8c0 8-8 12-16 15z', 'b'], [r(19, 54, 22, 5), 'p'], [r(19, 64, 15, 5), 'p']], line: 'M50 50l-0 28' },
  passport: { fill: [['M24 12h46a6 6 0 0 1 6 6v64a6 6 0 0 1-6 6H24z', 'a'], [c(50, 42, 16), 'b'], [r(36, 68, 28, 6), 'p']], line: 'M34 42h32M50 26c-9 10-9 22 0 32M50 26c9 10 9 22 0 32M30 12v76' },
  keys: { fill: [[c(34, 34, 20), 'a'], [c(34, 34, 9), 'p'], ['M46 44l38 36-6 8-10-9-5 6-8-7 5-6-20-18z', 'b']] },
  umbrella: { fill: [['M8 52C10 24 30 12 50 12s40 12 42 40c-8-7-16-7-21 0-6-7-14-7-21 0-6-7-14-7-21 0-6-7-14-7-21 0z', 'a'], ['M36 46c0-16 6-28 14-34 8 6 14 18 14 34-5-2-9 1-14 6-5-5-9-8-14-6z', 'b']], line: 'M50 52v28c0 10-14 10-14 0' },
  toolbox: { fill: [['M10 40h80v42H10z', 'a'], ['M34 40V26h32v14h-8v-6H42v6z', 'k'], ['M10 52h80v6H10z', 'b'], ['M44 50h12v12H44z', 'p']] },
  file: { fill: [['M16 16h24v70H16z', 'a'], ['M40 16h22v70H40z', 'b'], ['M64 20l18-4 12 66-18 4z', 'p'], [r(21, 26, 14, 20), 'p'], [r(45, 26, 12, 20), 'p']], line: 'M21 74h14M45 74h12' },
  spectacles: { fill: [[c(28, 54, 19), 'b'], [c(72, 54, 19), 'b'], ['M46 48q4-5 8 0v5q-4-5-8 0z', 'k']], line: 'M10 50L4 34M90 50l6-16M20 50q4-8 12-8M64 50q4-8 12-8' },
  remote: { fill: [['M34 8h32v84H34z', 'k'], [c(50, 22, 7), 'a'], [c(42, 42, 4), 'p'], [c(58, 42, 4), 'p'], [c(42, 55, 4), 'p'], [c(58, 55, 4), 'p'], [r(40, 68, 20, 14), 'b']] },
  battery: { fill: [['M22 22h56v68H22z', 'a'], ['M40 12h20v10H40z', 'p'], ['M22 22h56v20H22z', 'b'], ['M54 46L38 68h10l-3 16 18-24H52z', 'p']] },
  phone: { fill: [['M16 60c0-20 16-22 34-22s34 2 34 22v26H16z', 'a'], ['M8 36c0-16 20-22 42-22s42 6 42 22v10H70V36H30v10H8z', 'b'], [c(50, 62, 15), 'p'], [c(50, 62, 5), 'k']] },
  bulb: { fill: [['M50 10c18 0 30 13 30 29 0 12-7 17-12 26H32c-5-9-12-14-12-26 0-16 12-29 30-29z', 'b'], ['M34 68h32v8H34z', 'k'], ['M38 78h24v8l-6 6H44l-6-6z', 'p']], line: 'M40 62l-5-22 9 8 6-10 6 10 9-8-5 22' },
  mobile: { fill: [['M28 8h44v84H28z', 'k'], ['M33 18h34v58H33z', 'b'], [c(50, 84, 3.5), 'p'], ['M53 26L39 50h10l-3 18 16-26H51z', 'a']] },
  shield: { fill: [['M50 8l36 12v26c0 24-16 38-36 46-20-8-36-22-36-46V20z', 'a'], ['M50 8l36 12v26c0 24-16 38-36 46z', 'b']], line: 'M32 48l13 14 24-28' },
  drop: { fill: [['M50 8c16 22 28 34 28 52a28 28 0 0 1-56 0c0-18 12-30 28-52z', 'b']], line: 'M36 60c0 10 6 15 14 16' },
  gas: { fill: [['M26 34c0-8 8-12 24-12s24 4 24 12v50H26z', 'a'], ['M38 12h24v10H38z', 'k'], [r(26, 50, 48, 12), 'b'], [r(32, 84, 36, 7), 'k']] },
  house: { fill: [['M12 48L50 14l38 34v40H12z', 'b'], ['M4 50L50 8l46 42-7 8L50 22 11 58z', 'a'], [r(41, 58, 18, 30), 'k'], [r(22, 56, 12, 12), 'p'], [r(66, 56, 12, 12), 'p']] },
  book: { fill: [['M50 26C40 16 24 16 8 20v60c16-4 32-4 42 6 10-10 26-10 42-6V20c-16-4-32-4-42 6z', 'p'], ['M50 26c10-10 26-10 42-6v60c-16-4-32-4-42 6z', 'b']], line: 'M50 26v60M17 34q14-2 24 4M17 48q14-2 24 4M59 38q12-6 24-4M59 52q12-6 24-4' },
  cloth: { fill: [['M12 62h76v18H12z', 'a'], ['M16 42h68v18H16z', 'b'], ['M20 22h60v18H20z', 'p']], line: 'M30 62v18M42 62v18M34 22v18M20 31h60' },
  watch: { fill: [['M36 6h28v24H36z', 'k'], ['M36 70h28v24H36z', 'k'], [c(50, 50, 27), 'a'], [c(50, 50, 19), 'p']], line: 'M50 36v14l9 7' },
  hammer: { fill: [['M44 34h12v58H44z', 'b'], ['M20 12h46c10 0 16 6 20 16H66v8H20z', 'k']] },
  bag: { fill: [['M18 36h64l8 52H10z', 'a'], ['M10 72h80v8H9z', 'b']], line: 'M34 46V28c0-20 32-20 32 0v18' },
  lamp: { fill: [['M6 50h88c0 24-20 36-44 36S6 74 6 50z', 'a'], ['M50 6c11 14 14 20 14 28a14 14 0 0 1-28 0c0-8 3-14 14-28z', 'b'], [r(46, 40, 8, 12), 'k']], line: 'M20 60h60' },
  lock: { fill: [['M20 44h60v44H20z', 'a'], [c(50, 62, 7), 'k'], [r(47, 64, 6, 14), 'k']], line: 'M32 44V30c0-24 36-24 36 0v14' },
  almirah: { fill: [['M18 10h64v78H18z', 'b'], [r(22, 14, 27, 70), 'a'], [r(51, 14, 27, 70), 'a'], [c(50, 50, 7), 'p']], line: 'M28 22h15M28 28h15M57 22h15M57 28h15M24 88v6M76 88v6' },
};
/** The same picture as plain paths, for painting on a canvas. */
export const strokes = (art: string) => ART[art];
const FIND: [string, RegExp][] = [['torch', /torch|flashlight|टॉर्च/i], ['medicines', /medic|tablet|first aid|bp machine|thermo|dawa|prescription|दवा/i], ['scissors', /scissor|kainchi|nail cutter|sewing|कैंची/i], ['mobile', /recharge|mobile|phone bill|power bank|earphone|laptop|jio|airtel/i], ['charger', /charg|cable|wire|extension|चार्जर/i], ['drill', /drill|ड्रिल/i], ['shield', /premium|lic\b|policy|insurance(?! card)/i], ['card', /card|licen|voter|aadhaar|aadhar|id\b|कार्ड/i], ['passport', /passport|पासपोर्ट/i], ['keys', /key|chaabi|chabi|lock|चाबी/i], ['umbrella', /umbrella|chhat|raincoat|छाता/i], ['toolbox', /toolbox|tools?\b/i], ['gas', /gas|cylinder/i], ['house', /rent|house|home/i], ['book', /school|book|copy|marksheet|certificate|fees/i], ['file', /file|paper|document|property|folder/i], ['spectacles', /spec|glasses|chashma|चश्मा/i], ['remote', /remote/i], ['battery', /batter/i], ['bulb', /electric|bijli|bulb|light bill|बिजली/i], ['drop', /water|bottle|paani/i], ['cloth', /blanket|sheet|towel|cloth|pillow|saree|kambal/i], ['watch', /watch|clock/i], ['hammer', /hammer|plier|screw|measur|glue|tape/i], ['bag', /bag|purse|suitcase/i], ['lamp', /candle|matchbox|lighter|coil|diya/i], ['phone', /phone|telephone|dth|internet/i], ['almirah', /almirah|cupboard|wardrobe|shelf|drawer/i]];
export const artOf = (...names: (string | undefined)[]) => FIND.find(([, re]) => names.some((n) => n && re.test(n)))?.[0] ?? '';
const INKS = [['#E4351F', '#F15A34', '#FFC21A', '#FFF3D6'], ['#FFC21A', '#FFD968', '#E4351F', '#0B6B50'], ['#0B6B50', '#19856A', '#FFC21A', '#F58FB0'], ['#F58FB0', '#FBB4C9', '#E4351F', '#FFC21A'], ['#FFF3D6', '#FFE09B', '#E4351F', '#0B6B50'], ['#79C4D6', '#A5DAE6', '#E4351F', '#FFC21A']];
export const tone = (s: string) => { let n = 7; for (const x of s) n = (n * 31 + x.codePointAt(0)!) >>> 0; return n % INKS.length; };

export function Icon({ art, a = '#E4351F', b = '#FFC21A' }: { art: string; a?: string; b?: string }) {
  const d = ART[art]; if (!d) return null; const of = { a, b, p: '#FFF8E6', k: '#2A0E14' };
  return <g><g transform="translate(2.2 1.8)">{d.fill.map(([p, i], k) => <path key={k} d={p} fill={of[i]} fillRule="evenodd" />)}</g><g fill="none" stroke="#2A0E14" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">{d.fill.map(([p], k) => <path key={k} d={p} />)}{d.line && <path d={d.line} />}</g></g>;
}
const RAYS = Array.from({ length: 16 }, (_, k) => { const p = (t: number) => { const q = (t * Math.PI) / 16; return `${(60 + Math.cos(q) * 130).toFixed(1)} ${(77 + Math.sin(q) * 130).toFixed(1)}`; }; return `M60 77L${p(k * 2)}L${p(k * 2 + 1)}z`; }).join('');
/** The printed front of a matchbox. name can be in any script, so it is page text and not part of the drawing. */
export function Label({ name, foot, art, ink, seed = art + name, children }: { name: ReactNode; foot?: ReactNode; art: string; ink?: number; seed?: string; children?: ReactNode }) {
  const [bg, ray, a, b] = INKS[ink ?? tone(seed)], dark = bg === '#E4351F' || bg === '#0B6B50', first = typeof name === 'string' ? [...new Intl.Segmenter().segment(name.trim())][0]?.segment.toUpperCase() : '';
  return <span className="label" style={{ '--bg': bg, '--on': dark ? '#FFF3D6' : '#2A0E14', '--a': a } as CSSProperties}>
    <svg className="print" viewBox="0 0 120 148" preserveAspectRatio="xMidYMid slice" aria-hidden><path d={RAYS} fill={ray} /><circle cx="60" cy="77" r="32" fill={dark ? '#FFF3D6' : '#FFF9EA'} /><circle cx="60" cy="77" r="32" fill="none" stroke="#2A0E14" strokeWidth="1.6" /><circle cx="60" cy="77" r="29.4" fill="none" stroke="#2A0E14" strokeWidth=".7" strokeDasharray="1.4 2.2" />
      {ART[art] ? <svg x="39" y="56" width="42" height="42" viewBox="-2 -2 106 104"><Icon art={art} a={a === '#FFC21A' && dark ? '#E4351F' : a} b={b === '#FFF3D6' ? '#FFC21A' : b} /></svg> : <><text x="61.4" y="92.2" textAnchor="middle" fontSize="40" fontWeight="800" fill={a === '#FFC21A' ? '#E4351F' : a}>{first}</text><text x="60" y="91" textAnchor="middle" fontSize="40" fontWeight="800" fill="none" stroke="#2A0E14" strokeWidth="1.1">{first}</text></>}</svg>
    <span className="name">{name}</span>{foot && <span className="foot">{foot}</span>}{children}</span>;
}
