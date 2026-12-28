import { addDays, dueFrom, isDate, todayIST } from './dates';
import type { Repeat } from './types';

/** Converts native Indic digits (e.g. १, ৪, ୫) to ASCII 0-9. Same logic as lib/dates.ts. */
const asciiDigits = (s: string) => s.replace(/\p{Nd}/gu, (c) => (c < '~' ? c : String((c.codePointAt(0)! - 6) & 15)));

// Month names across all 11 app languages (en, hi/mr, bn, gu, kn, ml, od, pa, ta, te).
const MONTHS: [RegExp, number][] = [
  [/jan(?:uary|vari)?|जनवरी|जानेवारी|জানুয়ারি|জানুয়ারী|જાન્યુઆરી|ಜನವರಿ|ജനുവരി|ଜାନୁଆରୀ|ଜାନୁୟାରୀ|ਜਨਵਰੀ|ஜனவரி|జనవరి/i, 1],
  [/feb(?:ruary)?|far[vw]ari|फरवरी|फ़रवरी|फेब्रुवारी|ফেব্রুয়ারি|ফেব্রুয়ারী|ફેબ્રુઆરી|ಫೆಬ್ರವರಿ|ഫെബ്രുവരി|ଫେବୃଆରୀ|ଫେବ୍ରୁଆରୀ|ਫ਼ਰਵਰੀ|ਫਰਵਰੀ|பிப்ரவரி|ఫిబ్రవరి/i, 2],
  [/mar(?:ch)?|मार्च|মার্চ|માર્ચ|ಮಾರ್ಚ್|മാർച്ച്|ମାର୍ଚ୍ଚ|ਮਾਰਚ|மார்ச்|మార్చి/i, 3],
  [/apr(?:il)?|अप्रैल|एप्रिल|এপ্রিল|એપ્રિલ|ಏಪ್ರಿಲ್|ഏപ്രിൽ|ଏପ୍ରିଲ|ਅਪ੍ਰੈਲ|ஏப்ரல்|ఏప్రిల్/i, 4],
  [/may|mai|मई|मे|মে|મે|ಮೇ|മേയ്|ମେ|ਮਈ|மே|మే/i, 5],
  [/jun(?:e)?|जून|জুন|જૂન|ಜೂನ್|ജൂൺ|ଜୁନ|ਜੂਨ|ஜூன்|జూన్/i, 6],
  [/jul(?:y)?|जुलाई|जुलै|জুলাই|જુલાઈ|ಜುಲೈ|ജൂലൈ|ଜୁଲାଇ|ਜੁਲਾਈ|ஜூலை|జూలై/i, 7],
  [/aug(?:ust)?|agast|अगस्त|ऑगस्ट|আগস্ট|ઑગસ્ટ|ಆಗಸ್ಟ್|ഓഗസ്റ്റ്|ଅଗଷ୍ଟ|ਅਗਸਤ|ஆகஸ்ட்|ఆగస్టు/i, 8],
  [/sept?(?:ember)?|sitambar|सितंबर|सितम्बर|सप्टेंबर|সেপ্টেম্বর|સપ્ટેમ્બર|ಸೆಪ್ಟೆಂಬರ್|സെപ്റ്റംബർ|ସେପ୍ଟେମ୍ବର|ਸਤੰਬਰ|செப்டம்பர்|సెప్టెంబర్/i, 9],
  [/oct(?:ober)?|aktubar|अक्टूबर|अक्तूबर|ऑक्टोबर|অক্টোবর|ઓક્ટોબર|ಅಕ್ಟೋಬರ್|ഒക്ടോബർ|ଅକ୍ଟୋବର|ਅਕਤੂਬਰ|அக்டோபர்|అక్టోబర్/i, 10],
  [/nov(?:ember)?|navambar|नवंबर|नवम्बर|नोव्हेंबर|নভেম্বর|નવેમ્બર|ನವೆಂಬರ್|നവംബർ|ନଭେମ୍ବର|ਨਵੰਬਰ|நவம்பர்|నవంబర్/i, 11],
  [/dec(?:ember)?|disambar|दिसंबर|दिसम्बर|डिसेंबर|ডিসেম্বর|ડિસેમ્બર|ಡಿಸೆಂಬರ್|ഡിസംബർ|ଡିସେମ୍ବର|ਦਸੰਬਰ|டிசம்பர்|డిసెంబర్/i, 12],
];
const MONTH_ALT = MONTHS.map(([re]) => re.source).join('|');
const DATE_WORD = 'taree?kh|tarikh|tarik|tareek|तारीख|तारीक|तारखेला|तारखेस|তারিখ|તારીખ|ತಾರೀಖು|ತಾರೀಖಿನ|തീയതി|ତାରିଖ|ਤਰੀਕ|ਤਾਰੀਖ|தேதி|తేదీ';
const NEXT_MONTH = "next month(?:'s)?|agle mahi?ne(?: ki)?|अगले महीने(?: की)?|पुढच्या महिन्या(?:च्या|त)?|পরের মাসের|পরের মাসে|આવતા મહિના(?:ની|એ)?|ಮುಂದಿನ ತಿಂಗಳು|ಮುಂದಿನ ತಿಂಗಳ|അടുത്ത മാസം|അടുത്ത മാസത്തെ|ଆସନ୍ତା ମାସ(?:ର|ରେ)?|ਅਗਲੇ ਮਹੀਨੇ(?: ਦੀ)?|அடுத்த மாத(?:ம்|த்தின்)?|వచ్చే నెల(?:లో)?";
const EVERY_MONTH = 'har\\s+(?:\\d{1,3}\\s+)?mahi?ne|every\\s+(?:\\d{1,3}\\s+)?months?|monthly|हर\\s+(?:\\d{1,3}\\s+)?महीने|दर\\s+(?:\\d{1,3}\\s+)?महिन्याला|প্রতি\\s+(?:\\d{1,3}\\s+)?মাসে|દર\\s+(?:\\d{1,3}\\s+)?મહિને|ಪ್ರತಿ\\s+(?:\\d{1,3}\\s+)?ತಿಂಗಳು|എല്ലാ\\s+(?:\\d{1,3}\\s+)?മാസവും|ପ୍ରତି\\s+(?:\\d{1,3}\\s+)?ମାସରେ|ਹਰ\\s+(?:\\d{1,3}\\s+)?ਮਹੀਨੇ|ஒவ்வொரு\\s+(?:\\d{1,3}\\s+)?மாதமும்|ప్రతి\\s+(?:\\d{1,3}\\s+)?నెల';
const DAY_AFTER = 'parson|parso|day after tomorrow|परसों|परसो|परवा|পরশু|પરમ દિવસે|ನಾಡಿದ್ದು|മറ്റന്നാൾ|ପରଦିନ|ਪਰਸੋਂ|நாளை மறுநாள்|ఎల్లుండి';
const TOMORROW = 'kal|tomorrow|कल|उद्या|আগামীকাল|কাল|આવતીકાલે|કાલે|ನಾಳೆ|നാളെ|ଆସନ୍ତାକାଲି|କାଲି|ਭਲਕੇ|நாளை|రేపు';
const TODAY_WORD = 'aaj|today|आज|আজ|આજે|ಇಂದು|ഇന്ന്|ଆଜି|ਅੱਜ|இன்று|ఈరోజు';

const DAY_MONTH_RE = new RegExp(`(?<![\\p{L}\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${MONTH_ALT})(?![\\p{L}])(?:\\s*,?\\s*(\\d{4})(?![\\p{N}]))?`, 'iu');
const MONTH_DAY_RE = new RegExp(`(?<![\\p{L}])(${MONTH_ALT})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\p{L}\\p{N}])(?:\\s*,?\\s*(\\d{4})(?![\\p{N}]))?`, 'iu');
const NEXT_MONTH_RE1 = new RegExp(`(?:${NEXT_MONTH})\\s*(?:the\\s*)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*(?:${DATE_WORD}))?(?![\\p{N}])`, 'iu');
const NEXT_MONTH_RE2 = new RegExp(`(?<![\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:${DATE_WORD})?\\s+(?:of\\s+)?(?:${NEXT_MONTH})(?![\\p{L}])`, 'iu');
const DATE_WORD_RE = new RegExp(`(?<![\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:${DATE_WORD})(?![\\p{L}])`, 'iu');
const EVERY_MONTH_DAY_RE = new RegExp(`(?:${EVERY_MONTH})\\s*(?:ki|ko|on|the|ka|की|को|ला)?\\s*(?:the\\s*)?(\\d{1,2})(?:st|nd|rd|th)?(?![\\p{N}\\p{L}])`, 'iu');
const ON_ORDINAL_RE = /(?<![\p{L}])(?:on(?:\s+the)?|every)\s+(\d{1,2})(?:st|nd|rd|th)(?![\p{L}\p{N}])/iu;
const DAY_AFTER_RE = new RegExp(`(?<![\\p{L}])(?:${DAY_AFTER})(?![\\p{L}])`, 'iu');
const TOMORROW_RE = new RegExp(`(?<![\\p{L}])(?:${TOMORROW})(?![\\p{L}])`, 'iu');
const TODAY_RE = new RegExp(`(?<![\\p{L}])(?:${TODAY_WORD})(?![\\p{L}])`, 'iu');
const BENGALI_DAY_MONTH_RE = new RegExp(`(?<![\\p{N}])(\\d{1,2})(?:ই|শে|লা|রা|ঠা|তম)?\\s*(?:${MONTH_ALT})(?![\\p{L}])`, 'iu');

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

/**
 * Returns the original day of the month mentioned in a sentence (1-31),
 * so "har mahine 31 tareekh" keeps day=31 even when the next due date lands in February (28).
 */
export function dayOfMonthFrom(raw: string): number | null {
  const text = asciiDigits(raw);
  let m: RegExpMatchArray | null;
  if ((m = text.match(NEXT_MONTH_RE1)) || (m = text.match(NEXT_MONTH_RE2)) || (m = text.match(DATE_WORD_RE)) || (m = text.match(EVERY_MONTH_DAY_RE)) || (m = text.match(ON_ORDINAL_RE))) {
    const d = Number(m[1]);
    return d >= 1 && d <= 31 ? d : null;
  }
  if ((m = text.match(DAY_MONTH_RE)) || (m = text.match(BENGALI_DAY_MONTH_RE))) {
    const d = Number(m[1]);
    return d >= 1 && d <= 31 ? d : null;
  }
  if ((m = text.match(MONTH_DAY_RE))) {
    const d = Number(m[2]);
    return d >= 1 && d <= 31 ? d : null;
  }
  return null;
}

/** Reads a date across all 11 app languages with plain code. Code wins over the model. */
export function whenFrom(raw: string, today = todayIST()): string | null {
  const text = asciiDigits(raw);
  const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  let m: RegExpMatchArray | null;

  if ((m = text.match(/(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)/)) && isDate(m[1])) return m[1];

  if ((m = text.match(NEXT_MONTH_RE1)) || (m = text.match(NEXT_MONTH_RE2))) {
    const d = Number(m[1]);
    if (d >= 1 && d <= 31) {
      const [ny, nm] = nextMonthYM(ty, tm);
      return clampedDate(ny, nm, d);
    }
  }

  if ((m = text.match(DAY_MONTH_RE)) || (m = text.match(BENGALI_DAY_MONTH_RE))) {
    const mo = monthNum(m[2]);
    if (mo) return resolveMonthDay(Number(m[1]), mo, m[3] ? Number(m[3]) : null, today);
  }
  if ((m = text.match(MONTH_DAY_RE))) {
    const mo = monthNum(m[1]);
    if (mo) return resolveMonthDay(Number(m[2]), mo, m[3] ? Number(m[3]) : null, today);
  }

  if (DAY_AFTER_RE.test(text)) return addDays(today, 2);
  if (TOMORROW_RE.test(text)) return addDays(today, 1);

  if ((m = text.match(DATE_WORD_RE)) || (m = text.match(EVERY_MONTH_DAY_RE)) || (m = text.match(ON_ORDINAL_RE))) {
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

  if (TODAY_RE.test(text)) return today;
  return null;
}

const okEvery = (n: number) => Number.isInteger(n) && n >= 1 && n <= 365;

/** Reads a repeating bill or recharge interval across all 11 app languages with plain code. */
export function repeatFrom(raw: string): Repeat | null {
  const text = asciiDigits(raw);
  let m: RegExpMatchArray | null;
  if (
    (m = text.match(/(?:har|every|हर|दर|প্রতি|દર|ಪ್ರತಿ|എല്ലാ|ପ୍ରତି|ਹਰ|ஒவ்வொரு|ప్రతి)\s+(\d{1,3})\s*(?:din|days?|दिन|दिवस|দিন|દિવસ|ದಿನ|ദിവസ|ଦିନ|ਦਿਨ|நாள|நாட்|రోజు)/iu)) ||
    (m = text.match(/(?<![\p{N}])(\d{1,3})\s*[-\s]?\s*(?:din\s*(?:ka|ki|ke|wala)|days?\s*(?:plan|pack|recharge|validity)?|दिन\s*(?:का|की|के|वाला))(?![\p{L}])/iu))
  ) {
    const n = Number(m[1]);
    if (okEvery(n) && (/(?:har|every|हर|दर|প্রতি|દર|ಪ್ರತಿ|എല്ലാ|ପ୍ରତି|ਹਰ|ஒவ்வொரு|ప్రతి)\s+\d+/iu.test(m[0]) || /(?:ka|ki|ke|wala|plan|pack|recharge|validity|का|की|के|वाला)/iu.test(m[0]))) {
      return { every: n, unit: 'day' };
    }
  }
  if ((m = text.match(/(?:har|every|हर|दर|প্রতি|દર|ಪ್ರತಿ|എല്ലാ|ପ୍ରତି|ਹਰ|ஒவ்வொரு|ప్రతి)\s+(\d{1,3})\s*(?:mahi?ne|months?|महीने|महीना|महिन्याला|মাসে|મહિને|ತಿಂಗಳು|മാസവും|ମାସରେ|ਮਹੀਨੇ|மாதமும்|నెల)/iu))) {
    const n = Number(m[1]);
    if (okEvery(n)) return { every: n, unit: 'month' };
  }
  if ((m = text.match(/(?:har|every|हर|दर|প্রতি|દર|ಪ್ರತಿ|എല്ലാ|ପ୍ରତି|ਹਰ|ஒவ்வொரு|ప్రతి)\s+(\d{1,3})\s*(?:saal|years?|साल|वर्ष|वर्षी|বছর|વર્ષે|ವರ್ಷ|വർഷവും|ବର୍ଷ|ਸਾਲ|ஆண்டும்|సంవత్సరం)/iu))) {
    const n = Number(m[1]);
    if (okEvery(n)) return { every: n, unit: 'year' };
  }
  if (/(?:har\s+mahi?ne|every\s+month|\bmonthly\b|हर\s+महीने|मासिक|दर\s+महिन्याला|প্রতি\s+মাসে|દર\s+મહિને|ಪ್ರತಿ\s+ತಿಂಗಳು|എല്ലാ\s+മാസവും|ପ୍ରତି\s+ମାସରେ|ਹਰ\s+ਮਹੀਨੇ|ஒவ்வொரு\s+மாதமும்|ప్రతి\s+నెల)/iu.test(text)) return { every: 1, unit: 'month' };
  if (/(?:har\s+saal|every\s+year|\byearly\b|\bannual(?:ly)?\b|हर\s+साल|सालाना|दर\s+वर्षी|প্রতি\s+বছর|દર\s+વર્ષે|ಪ್ರತಿ\s+ವರ್ಷ|എല്ലാ\s+വർഷവും|ପ୍ରତି\s+ବର୍ଷ|ਹਰ\s+ਸਾਲ|ஒவ்வொரு\s+ஆண்டும்|ప్రతి\s+సంవత్సరం)/iu.test(text)) return { every: 1, unit: 'year' };
  if (/(?:har\s+hafte|every\s+week|\bweekly\b|हर\s+हफ्ते|हर\s+सप्ताह|दर\s+आठवड्याला|প্রতি\s+সপ্তাহে|દર\s+અઠવાડિયે|ಪ್ರತಿ\s+ವಾರ|എല്ലാ\s+ആഴ്ചയും|ପ୍ରତି\s+ସପ୍ତାହରେ|ਹਰ\s+ਹਫ਼ਤੇ|ஒவ்வொரு\s+வாரமும்|ప్రతి\s+వారం)/iu.test(text)) return { every: 7, unit: 'day' };
  if (/(?:har\s+roz|rozana|every\s+day|\bdaily\b|हर\s+रोज़|हर\s+रोज|रोज़ाना|दररोज|প্রতিদিন|દરરોજ|ಪ್ರತಿದಿನ|ദിവസവും|ପ୍ରତିଦିନ|ਰੋਜ਼ਾਨਾ|தினமும்|ప్రతిరోజూ)/iu.test(text)) return { every: 1, unit: 'day' };
  return null;
}

/** Validates a repeat value coming from the model. */
export function cleanRepeat(every: unknown, unit: unknown): Repeat | null {
  const n = typeof every === 'number' ? every : Number(every);
  if (!okEvery(n)) return null;
  if (unit === 'day' || unit === 'month' || unit === 'year') return { every: n, unit };
  return null;
}
