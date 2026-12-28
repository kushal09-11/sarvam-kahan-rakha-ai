import type { Bill } from './types';
const DAY = 86_400_000;
export const todayIST = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export const nice = (iso: string) => new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
/** A real date in a sensible year, so a slip like 0202 or 9999 is not saved as a bill date. */
export const isBillDate = (s: unknown): s is string => isDate(s) && s >= '2000-01-01' && s <= '2099-12-31';
export const dayOf = (iso: string) => Number(iso.slice(8, 10));
/** The next date of a repeating bill: at least one step on, and never in the past. */
export function nextDue(b: Pick<Bill, 'due' | 'repeat' | 'day'>, today = todayIST()): string {
  if (!b.repeat) return b.due;
  const { every, unit } = b.repeat;
  if (unit === 'day') {
    const late = (Date.parse(today) - Date.parse(b.due)) / DAY;
    return addDays(b.due, Math.max(1, Math.ceil(late / every)) * every);
  }
  // Each step counts from the original day, so the 31st becomes 28 February and then 31 March.
  const day = b.day ?? dayOf(b.due), first = Number(b.due.slice(0, 4)) * 12 + Number(b.due.slice(5, 7)) - 1;
  const step = unit === 'year' ? every * 12 : every;
  for (let n = first + step; ; n += step) {
    const y = Math.floor(n / 12), m = n % 12, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const d = new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
    if (d >= today) return d;
  }
}
const WEEK: [RegExp, number][] = [
  [/sunday|itvaar|itwar|ravivaar|रविवार|इतवार/i, 0], [/monday|somvaar|somwar|सोमवार/i, 1], [/tuesday|mangalvaar|mangalwar|मंगलवार/i, 2],
  [/wednesday|budhvaar|budhwar|बुधवार/i, 3], [/thursday|guruvaar|guruwar|गुरुवार/i, 4], [/friday|shukravaar|shukrawar|शुक्रवार/i, 5], [/saturday|shanivaar|shaniwar|शनिवार/i, 6],
];
/** Finds a due date in speech without AI: "5 din", "in 3 days", "Sunday tak". */
export function dueFrom(text: string, today = todayIST()): string | null {
  const n = text.match(/(\d{1,3})\s*(din|days?|दिन)/i);
  if (n) return addDays(today, Number(n[1]));
  for (const [re, d] of WEEK) if (re.test(text)) {
    const now = new Date(today + 'T00:00:00Z').getUTCDay();
    return addDays(today, ((d - now + 7) % 7) || 7);
  }
  return null;
}
