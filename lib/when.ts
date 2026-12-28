import { addDays, dueFrom, isDate, todayIST } from './dates';
import type { Repeat } from './types';

const MONTHS: [RegExp, number][] = [
  [/jan(?:uary|vari)?|जनवरी/i, 1],
  [/feb(?:ruary)?|far[vw]ari|फरवरी|फ़रवरी/i, 2],
  [/mar(?:ch)?|मार्च/i, 3],
  [/apr(?:il)?|अप्रैल/i, 4],
  [/may|mai|मई/i, 5],
  [/jun(?:e)?|जून/i, 6],
  [/jul(?:y)?|जुलाई/i, 7],
  [/aug(?:ust)?|agast|अगस्त/i, 8],
  [/sept?(?:ember)?|sitambar|सितंबर|सितम्बर/i, 9],
  [/oct(?:ober)?|aktubar|अक्टूबर|अक्तूबर/i, 10],
  [/nov(?:ember)?|navambar|नवंबर|नवम्बर/i, 11],
  [/dec(?:ember)?|disambar|दिसंबर|दिसम्बर/i, 12],
];
const MONTH_ALT = MONTHS.map(([re]) => re.source).join('|');
const DAY_MONTH_RE = new RegExp(`(?<![\\p{L}\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_ALT})(?![\\p{L}])(?:\\s*,?\\s*(\\d{4})(?![\\p{N}]))?`, 'iu');
const MONTH_DAY_RE = new RegExp(`(?<![\\p{L}])(${MONTH_ALT})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\p{L}\\p{N}])(?:\\s*,?\\s*(\\d{4})(?![\\p{N}]))?`, 'iu');

function monthNum(word: string): number | null {
  for (const [re, m] of MONTHS) if (new RegExp(`^(?:${re.source})$`, 'iu').test(word)) return m;
  return null;
}
function isoDate(y: number, m: number, d: number): string | null {
  const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isDate(s) ? s : null;
}
function clampedDate(y: number, m: number, d: number): string {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(Math.min(Math.max(1, d), last)).padStart(2, '0')}`;
}
const nextMonthYM = (y: number, m: number): [number, number] => (m === 12 ? [y + 1, 1] : [y, m + 1]);

function resolveMonthDay(day: number, month: number, year: number | null, today: string): string | null {
  if (day < 1 || day > 31) return null;
  if (year !== null) return isoDate(year, month, day);
  const ty = Number(today.slice(0, 4));
  // Scan ahead up to 4 years so dates like 29 February advance to the next leap year.
  for (let i = 0; i <= 4; i++) {
    const cand = isoDate(ty + i, month, day);
    if (cand && cand >= today) return cand;
  }
  return null;
}

/** Reads a date in Hindi, Hinglish or English with plain code. Code wins over the model. */
export function whenFrom(text: string, today = todayIST()): string | null {
  const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  let m: RegExpMatchArray | null;

  if ((m = text.match(/(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)/)) && isDate(m[1])) return m[1];

  if (
    (m = text.match(/(?:next month(?:'s)?|agle mahi?ne(?: ki)?|अगले महीने(?: की)?)\s*(?:the\s*)?(\d{1,2})(?:st|nd|rd|th)?(?:\s*(?:taree?kh|tarikh|tarik|तारीख|तारीक))?(?![\p{N}])/iu)) ||
    (m = text.match(/(?<![\p{N}])(\d{1,2})(?:st|nd|rd|th)?\s*(?:taree?kh|tarikh|tarik|तारीख|तारीक)?\s+(?:of\s+)?(?:next month|agle mahi?ne|अगले महीने)(?![\p{L}])/iu))
  ) {
    const d = Number(m[1]);
    if (d >= 1 && d <= 31) {
      const [ny, nm] = nextMonthYM(ty, tm);
      return clampedDate(ny, nm, d);
    }
  }

  if ((m = text.match(DAY_MONTH_RE))) {
    const mo = monthNum(m[2]);
    if (mo) return resolveMonthDay(Number(m[1]), mo, m[3] ? Number(m[3]) : null, today);
  }
  if ((m = text.match(MONTH_DAY_RE))) {
    const mo = monthNum(m[1]);
    if (mo) return resolveMonthDay(Number(m[2]), mo, m[3] ? Number(m[3]) : null, today);
  }

  if (/(?<![\p{L}])(?:parson|parso|day after tomorrow|परसों|परसो)(?![\p{L}])/iu.test(text)) return addDays(today, 2);
  if (/(?<![\p{L}])(?:kal|tomorrow|कल)(?![\p{L}])/iu.test(text)) return addDays(today, 1);

  if (
    (m = text.match(/(?<![\p{N}])(\d{1,2})(?:st|nd|rd|th)?\s*(?:taree?kh|tarikh|tarik|tareek|तारीख|तारीक)(?![\p{L}])/iu)) ||
    (m = text.match(/(?:har\s+(?:\d{1,3}\s+)?mahi?ne|every\s+(?:\d{1,3}\s+)?months?|monthly|हर\s+(?:\d{1,3}\s+)?महीने)\s*(?:ki|ko|on|the|ka|की|को)?\s*(?:the\s*)?(\d{1,2})(?:st|nd|rd|th)?(?![\p{N}\p{L}])/iu)) ||
    (m = text.match(/(?<![\p{L}])(?:on(?:\s+the)?|every)\s+(\d{1,2})(?:st|nd|rd|th)(?![\p{L}\p{N}])/iu))
  ) {
    const d = Number(m[1]);
    if (d >= 1 && d <= 31) {
      const cand = clampedDate(ty, tm, d);
      if (cand >= today) return cand;
      const [ny, nm] = nextMonthYM(ty, tm);
      return clampedDate(ny, nm, d);
    }
  }

  const fromDates = dueFrom(text, today);
  if (fromDates) return fromDates;

  if (/(?<![\p{L}])(?:aaj|today|आज)(?![\p{L}])/iu.test(text)) return today;
  return null;
}

const okEvery = (n: number) => Number.isInteger(n) && n >= 1 && n <= 365;

/** Reads a repeating bill or recharge interval with plain code. */
export function repeatFrom(text: string): Repeat | null {
  let m: RegExpMatchArray | null;
  if (
    (m = text.match(/(?:har|every|हर)\s+(\d{1,3})\s*(?:din|days?|दिन)(?![\p{L}])/iu)) ||
    (m = text.match(/(?<![\p{N}])(\d{1,3})\s*[-\s]?\s*(?:din\s*(?:ka|ki|ke|wala)|days?\s*(?:plan|pack|recharge|validity)?|दिन\s*(?:का|की|के|वाला))(?![\p{L}])/iu))
  ) {
    const n = Number(m[1]);
    // Require explicit "ka/ki/ke/wala" or "plan/pack/recharge/validity" or "har/every" so "5 din mein" is not repeating.
    if (okEvery(n) && (/(?:har|every|हर)\s+\d+/iu.test(m[0]) || /(?:ka|ki|ke|wala|plan|pack|recharge|validity|का|की|के|वाला)/iu.test(m[0]))) {
      return { every: n, unit: 'day' };
    }
  }
  if ((m = text.match(/(?:har|every|हर)\s+(\d{1,3})\s*(?:mahi?ne|months?|महीने|महीना)(?![\p{L}])/iu))) {
    const n = Number(m[1]);
    if (okEvery(n)) return { every: n, unit: 'month' };
  }
  if ((m = text.match(/(?:har|every|हर)\s+(\d{1,3})\s*(?:saal|years?|साल|वर्ष)(?![\p{L}])/iu))) {
    const n = Number(m[1]);
    if (okEvery(n)) return { every: n, unit: 'year' };
  }
  if (/(?:har\s+mahi?ne|every\s+month|\bmonthly\b|हर\s+महीने|मासिक)/iu.test(text)) return { every: 1, unit: 'month' };
  if (/(?:har\s+saal|every\s+year|\byearly\b|\bannual(?:ly)?\b|हर\s+साल|सालाना)/iu.test(text)) return { every: 1, unit: 'year' };
  if (/(?:har\s+hafte|every\s+week|\bweekly\b|हर\s+हफ्ते|हर\s+सप्ताह)/iu.test(text)) return { every: 7, unit: 'day' };
  if (/(?:har\s+roz|rozana|every\s+day|\bdaily\b|हर\s+रोज़|हर\s+रोज|रोज़ाना)/iu.test(text)) return { every: 1, unit: 'day' };
  return null;
}

/** Validates a repeat value coming from the model. */
export function cleanRepeat(every: unknown, unit: unknown): Repeat | null {
  const n = typeof every === 'number' ? every : Number(every);
  if (!okEvery(n)) return null;
  if (unit === 'day' || unit === 'month' || unit === 'year') return { every: n, unit };
  return null;
}
