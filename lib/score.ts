import { isPaid } from './act';
import { allNames } from './match';
import { PAPERS, type Home } from './types';

export type RuleId = 'insurance' | 'bill' | 'family' | 'paper' | 'medicines' | 'insurer' | 'emergency';
export type Rule = { id: RuleId; text: string; points: number; done: boolean };
export type Score = { points: number; outOf: 10; rules: Rule[]; next: string | null; nextId: RuleId | null };
const INSURANCE = ['insurance card', 'health insurance card'], MEDICINES = ['medicines'];

/** How ready the home is, by fixed rules and no AI. The words here must never say where anything is kept. */
export function score(h: Home): Score {
  const kept = new Set(h.items.filter((i) => !i.missing && (i.placeId || i.placeText.trim())).flatMap((i) => allNames([i.name, ...i.names])));
  const placed = (names: string[]) => allNames(names).some((n) => kept.has(n));
  const contact = (kind: string) => (h.contacts ?? []).some((c) => c.kind === kind && !!c.phone);
  const all: (Rule & { task: string })[] = [
    { id: 'insurance', points: 2, done: placed(INSURANCE), text: 'The insurance card has a saved place', task: 'Save where the insurance card is kept.' },
    { id: 'bill', points: 2, done: (h.bills ?? []).some((b) => !isPaid(b) && !!b.due), text: 'A bill or recharge has a date', task: 'Add the date of your next bill or recharge.' },
    { id: 'family', points: 2, done: !!h.wordHash && h.members.some((m) => m.role === 'family' && m.approved), text: 'A second family phone can open locked things', task: 'Let one more family phone open locked things.' },
    { id: 'paper', points: 1, done: placed(PAPERS), text: 'An ID paper has a saved place', task: 'Save where one ID paper is kept, such as a passport.' },
    { id: 'medicines', points: 1, done: placed(MEDICINES), text: 'The medicines have a saved place', task: 'Save where the medicines are kept.' },
    { id: 'insurer', points: 1, done: contact('insurer'), text: 'The insurer’s helpline is saved', task: 'Add your insurer’s helpline number.' },
    { id: 'emergency', points: 1, done: contact('emergency'), text: 'An emergency contact is saved', task: 'Add someone to call in an emergency.' },
  ];
  // Sorting keeps the order above when points are equal.
  const next = all.filter((r) => !r.done).sort((a, b) => b.points - a.points)[0];
  return { points: all.reduce((n, r) => n + (r.done ? r.points : 0), 0), outOf: 10, rules: all.map(({ task, ...r }) => r), next: next?.task ?? null, nextId: next?.id ?? null };
}
