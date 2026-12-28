import { addDays } from './dates';
const clean = (s: string) => s.replace(/[\r\n]+/g, ' ').replace(/([\\;,])/g, '\\$1');
/** Calendar files allow 75 bytes a line, and one Hindi letter is 3 bytes. */
function fold(line: string): string {
  const out: string[] = []; let now = '', size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 74) { out.push(now); now = ' '; size = 1; }
    now += c; size += n;
  }
  return [...out, now].join('\r\n');
}
/** One all-day event, with a reminder at 9 in the morning the day before. */
export function billCalendar(b: { id: string; name: string; due: string }, now = new Date(), words = `${b.name} due`): string {
  const d = (iso: string) => iso.replace(/-/g, ''), title = clean(words);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kahan Rakha//Bills//EN', 'BEGIN:VEVENT', `UID:${b.id}-${d(b.due)}@kahan-rakha`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`, `DTSTART;VALUE=DATE:${d(b.due)}`, `DTEND;VALUE=DATE:${d(addDays(b.due, 1))}`, `SUMMARY:${title}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
