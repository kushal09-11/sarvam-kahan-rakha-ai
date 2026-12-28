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
// Sunday first. Hindi, English and the other nine languages of the app.
const WEEK = [
  /sunday|itvaar|itwar|ravivaar|रविवार|इतवार|রবিবার|રવિવાર|ಭಾನುವಾರ|ഞായറാഴ്ച|ରବିବାର|ਐਤਵਾਰ|ஞாயிறு|ஞாயிற்று|ఆదివారం/i,
  /monday|somvaar|somwar|सोमवार|সোমবার|સોમવાર|ಸೋಮವಾರ|തിങ്കളാഴ്ച|ସୋମବାର|ਸੋਮਵਾਰ|திங்கள்|திங்கட்|సోమవారం/i,
  /tuesday|mangalvaar|mangalwar|मंगळवार|मंगलवार|মঙ্গলবার|મંગળવાર|ಮಂಗಳವಾರ|ചൊവ്വാഴ്ച|ମଙ୍ଗଳବାର|ਮੰਗਲਵਾਰ|செவ்வாய்|మంగళవారం/i,
  /wednesday|budhvaar|budhwar|बुधवार|বুধবার|બુધવાર|ಬುಧವಾರ|ബുധനാഴ്ച|ବୁଧବାର|ਬੁੱਧਵਾਰ|புதன்|బుధవారం/i,
  /thursday|guruvaar|guruwar|गुरुवार|गुरूवार|বৃহস্পতিবার|ગુરુવાર|ಗುರುವಾರ|വ്യാഴാഴ്ച|ଗୁରୁବାର|ਵੀਰਵਾਰ|வியாழன்|வியாழக்|గురువారం/i,
  /friday|shukravaar|shukrawar|शुक्रवार|শুক্রবার|શુક્રવાર|ಶುಕ್ರವಾರ|വെള്ളിയാഴ്ച|ଶୁକ୍ରବାର|ਸ਼ੁੱਕਰਵਾਰ|வெள்ளி|శుక్రవారం/i,
  /saturday|shanivaar|shaniwar|शनिवार|শনিবার|શનિવાર|ಶನಿವಾರ|ശനിയാഴ്ച|ଶନିବାର|ਸ਼ਨੀਵਾਰ|சனி|శనివారం/i,
];
// 1 to 10, as people say them.
const NUMBERS = ['one|ek|एक|এক|એક|ಒಂದು|ഒരു|ଏକ|ਇੱਕ|ஒரு|ஒன்று|ఒక|ఒకటి', 'two|do|दो|दोन|দুই|দু|બે|ಎರಡು|രണ്ട്|ଦୁଇ|ਦੋ|இரண்டு|ரெண்டு|రెండు', 'three|teen|tin|तीन|তিন|ત્રણ|ಮೂರು|മൂന്ന്|ତିନି|ਤਿੰਨ|மூன்று|మూడు',
  'four|chaar|char|चार|চার|ચાર|ನಾಲ್ಕು|നാല്|ଚାରି|ਚਾਰ|நான்கு|நாலு|నాలుగు', 'five|paanch|panch|पाँच|पांच|पाच|পাঁচ|પાંચ|ಐದು|അഞ്ച്|ପାଞ୍ଚ|ਪੰਜ|ஐந்து|அஞ்சு|ఐదు', 'six|chhe|chhah|cheh|छह|छः|छे|सहा|ছয়|ছয়|છ|ಆರು|ആറ്|ଛଅ|ਛੇ|ஆறு|ఆరు',
  'seven|saat|सात|সাত|સાત|ಏಳು|ഏഴ്|ସାତ|ਸੱਤ|ஏழு|ఏడు', 'eight|aath|आठ|আট|આઠ|ಎಂಟು|എട്ട്|ଆଠ|ਅੱਠ|எட்டு|ఎనిమిది', 'nine|nau|नौ|नऊ|নয়|নয়|નવ|ಒಂಬತ್ತು|ഒമ്പത്|ନଅ|ਨੌਂ|ஒன்பது|తొమ్మిది', 'ten|das|दस|दहा|দশ|દસ|ಹತ್ತು|പത്ത്|ଦଶ|ਦਸ|பத்து|పది'];
const DAYS = 'days?|din|दिन|दिवस|দিন|દિવસ|ದಿನ|ദിവസ|ଦିନ|ਦਿਨ|நாள|நாட்|రోజు', WEEKS = 'weeks?|haft[ae]|हफ़्त|हफ्त|सप्ताह|आठवड|সপ্তাহ|અઠવાડિ|ವಾರ(?![\\p{L}])|ആഴ്ചത്തേ|ସପ୍ତାହ|ਹਫ਼ਤ|ਹਫਤ|வார|వార(?!ం)';
const COUNT = new RegExp(`(?<![\\p{L}\\p{N}])(?:(\\d{1,3})|${NUMBERS.map((w) => `(${w})`).join('|')})\\s*(?:(${DAYS})|(?:${WEEKS}))`, 'iu');
/** Finds a due date in speech without AI: "5 din", "for five days", "Sunday tak", in any language of the app. */
export function dueFrom(text: string, today = todayIST()): string | null {
  // Indian digits, such as ५, sit at the same spot in every script's block.
  const m = text.replace(/\p{Nd}/gu, (c) => (c < '~' ? c : String((c.codePointAt(0)! - 6) & 15))).match(COUNT);
  if (m) { const n = m[1] ? Number(m[1]) : m.slice(2, 12).findIndex(Boolean) + 1; return addDays(today, n * (m[12] ? 1 : 7)); }
  const d = WEEK.findIndex((re) => re.test(text)); if (d < 0) return null;
  return addDays(today, ((d - new Date(today + 'T00:00:00Z').getUTCDay() + 7) % 7) || 7);
}
