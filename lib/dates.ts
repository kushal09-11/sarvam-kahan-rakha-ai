const DAY = 86_400_000;
export const todayIST = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export const nice = (iso: string) => new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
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
