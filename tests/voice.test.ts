import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanBillPhoto, fixItemFromKnown, simple } from '../lib/brain';
import { findItems, flat, allNames } from '../lib/match';
import { clarifyForTranslate } from '../lib/sarvam';
import { cleanRepeat, dayOfMonthFrom, repeatFrom, whenFrom } from '../lib/when';
import { WORDS } from '../lib/words';

const TODAY = '2026-12-28'; // Monday

test('whenFrom reads Hindi, Hinglish and English dates with fixed today', () => {
  const cases: [string, string | null][] = [
    ['Jio recharge 14 January ko khatam hoga', '2027-01-14'],
    ['Rent due on January 14', '2027-01-14'],
    ['Gas bill 30 December ko hai', '2026-12-30'],
    ['Insurance premium 28 December ko', '2026-12-28'],
    ['Old date 27 December', '2027-12-27'],
    ['14 जनवरी को रिचार्ज खत्म होगा', '2027-01-14'],
    ['29 February yearly premium', '2028-02-29'],
    ['31 February invalid date', null],
    ['Bijli ka bill har mahine 10 tareekh ko', '2027-01-10'],
    ['WiFi bill 30 tareekh ko', '2026-12-30'],
    ['पानी का बिल हर महीने 10 तारीख को', '2027-01-10'],
    ['Rent next month 5', '2027-01-05'],
    ['5th of next month rent', '2027-01-05'],
    ['किराया अगले महीने की 5 तारीख को', '2027-01-05'],
    ['Recharge aaj kiya, 28 din ka', '2027-01-25'],
    ['Airtel recharge 84 days plan', '2027-03-22'],
    ['DTH bill 5 दिन में', '2027-01-02'],
    ['Gas bill kal bharna hai', '2026-12-29'],
    ['Electricity bill tomorrow', '2026-12-29'],
    ['बिजली बिल कल भरना है', '2026-12-29'],
    ['Paani ka bill parson due hai', '2026-12-30'],
    ['Bill day after tomorrow', '2026-12-30'],
    ['बिल परसों देना है', '2026-12-30'],
    ['Water bill Sunday ko', '2027-01-03'],
    ['Internet bill somvaar tak', '2027-01-04'],
    ['बिजली बिल शुक्रवार को', '2027-01-01'],
    ['28 din ka recharge 14 January ko khatam hoga', '2027-01-14'],
    ['Explicit 2027-03-15 bill', '2027-03-15'],
    ['Agla bill kab hai?', null],
    ['no date in kalam or nikal', null],
  ];
  for (const [text, expected] of cases) assert.equal(whenFrom(text, TODAY), expected, text);
});

test('whenFrom handles short-month clamping for next month and tareekh', () => {
  assert.equal(whenFrom('next month 31', '2027-01-15'), '2027-02-28');
  assert.equal(whenFrom('31 tareekh ko', '2027-02-01'), '2027-02-28');
  assert.equal(whenFrom('next month 31', '2028-01-10'), '2028-02-29');
});

test('repeatFrom and cleanRepeat parse valid intervals only', () => {
  assert.deepEqual(repeatFrom('Bijli ka bill har mahine 10 tareekh ko'), { every: 1, unit: 'month' });
  assert.deepEqual(repeatFrom('Recharge aaj kiya, 28 din ka'), { every: 28, unit: 'day' });
  assert.deepEqual(repeatFrom('Airtel 84 din ka recharge'), { every: 84, unit: 'day' });
  assert.deepEqual(repeatFrom('Car insurance yearly on 15 March'), { every: 1, unit: 'year' });
  assert.deepEqual(repeatFrom('Every 3 months society bill'), { every: 3, unit: 'month' });
  assert.deepEqual(repeatFrom('हर साल 10 जनवरी को'), { every: 1, unit: 'year' });
  assert.equal(repeatFrom('Bill 5 din mein dena hai'), null);
  assert.equal(repeatFrom('Jio recharge 14 January ko khatam hoga'), null);
  assert.equal(cleanRepeat(0, 'day'), null);
  assert.equal(cleanRepeat(366, 'day'), null);
  assert.deepEqual(cleanRepeat(28, 'day'), { every: 28, unit: 'day' });
  assert.equal(cleanRepeat(1, 'decade'), null);
});

test('simple understands 28+ bill and non-bill sentences in Hindi, Hinglish and English', () => {
  type Check = {
    text: string;
    action: string;
    item?: string;
    due?: string | null;
    repeat?: { every: number; unit: 'day' | 'month' | 'year' } | null;
  };
  const cases: Check[] = [
    // Five core examples from B2
    { text: 'Jio recharge 14 January ko khatam hoga', action: 'bill_save', item: 'Jio recharge', due: '2027-01-14', repeat: null },
    { text: 'Bijli ka bill har mahine 10 tareekh ko', action: 'bill_save', item: 'Bijli bill', due: '2027-01-10', repeat: { every: 1, unit: 'month' } },
    { text: 'Recharge aaj kiya, 28 din ka', action: 'bill_save', item: 'Recharge', due: '2027-01-25', repeat: { every: 28, unit: 'day' } },
    { text: 'Agla bill kab hai?', action: 'bill_when', item: '' },
    { text: 'Bijli ka bill kahan rakha hai?', action: 'find' },
    // Hinglish bill_save
    { text: 'Airtel recharge 84 din ka aaj kiya', action: 'bill_save', item: 'Airtel recharge', due: '2027-03-22', repeat: { every: 84, unit: 'day' } },
    { text: 'WiFi bill har mahine 5 tareekh ko', action: 'bill_save', item: 'WiFi bill', due: '2027-01-05', repeat: { every: 1, unit: 'month' } },
    { text: 'Gas bill kal bharna hai', action: 'bill_save', item: 'Gas bill', due: '2026-12-29', repeat: null },
    { text: 'Paani ka bill parson dena hai', action: 'bill_save', item: 'Paani bill', due: '2026-12-30', repeat: null },
    { text: 'Rent next month 5 ko dena hai', action: 'bill_save', item: 'Rent', due: '2027-01-05', repeat: null },
    { text: 'DTH recharge Sunday ko khatam hoga', action: 'bill_save', item: 'DTH recharge', due: '2027-01-03', repeat: null },
    { text: 'Car insurance premium har saal 15 March ko', action: 'bill_save', item: 'Car insurance premium', due: '2027-03-15', repeat: { every: 1, unit: 'year' } },
    // English bill_save
    { text: 'Electricity bill is due on 12 January', action: 'bill_save', item: 'Electricity bill', due: '2027-01-12', repeat: null },
    { text: 'Broadband bill monthly on the 7th', action: 'bill_save', item: 'Broadband bill', due: '2027-01-07', repeat: { every: 1, unit: 'month' } },
    { text: 'Health insurance premium due 30 December', action: 'bill_save', item: 'Health insurance premium', due: '2026-12-30', repeat: null },
    { text: 'Netflix subscription renews every month 20th', action: 'bill_save', item: 'Netflix subscription', due: '2027-01-20', repeat: { every: 1, unit: 'month' } },
    { text: 'Mobile recharge expires tomorrow', action: 'bill_save', item: 'Mobile recharge', due: '2026-12-29', repeat: null },
    { text: 'House rent due every 3 months on 1st', action: 'bill_save', item: 'House rent', due: '2027-01-01', repeat: { every: 3, unit: 'month' } },
    // Hindi bill_save
    { text: 'जियो रिचार्ज 14 जनवरी को खत्म होगा', action: 'bill_save', due: '2027-01-14', repeat: null },
    { text: 'बिजली का बिल हर महीने 10 तारीख को', action: 'bill_save', due: '2027-01-10', repeat: { every: 1, unit: 'month' } },
    { text: 'मोबाइल रिचार्ज आज किया, 28 दिन का', action: 'bill_save', due: '2027-01-25', repeat: { every: 28, unit: 'day' } },
    { text: 'किराया अगले महीने की 5 तारीख को', action: 'bill_save', due: '2027-01-05', repeat: null },
    { text: 'गैस बिल कल भरना है', action: 'bill_save', due: '2026-12-29', repeat: null },
    // bill_when in Hinglish, English and Hindi
    { text: 'When is the next bill?', action: 'bill_when', item: '' },
    { text: 'अगला बिल कब है?', action: 'bill_when', item: '' },
    { text: 'Jio recharge kab khatam hoga?', action: 'bill_when', item: 'Jio recharge' },
    { text: 'When is the electricity bill due?', action: 'bill_when', item: 'electricity bill' },
    { text: 'बिजली का बिल कब है?', action: 'bill_when', item: 'बिजली बिल' },
    // Paper locations and non-bill actions must NOT become bill actions
    { text: 'Where is the electricity bill?', action: 'find' },
    { text: 'Insurance bill drawer mein rakha hai', action: 'save' },
  ];

  for (const c of cases) {
    const got = simple(c.text, TODAY);
    assert.equal(got.action, c.action, `action for "${c.text}"`);
    if (c.item !== undefined) assert.equal(got.item, c.item, `item for "${c.text}"`);
    if (c.due !== undefined) assert.equal(got.due, c.due, `due for "${c.text}"`);
    if (c.repeat !== undefined) assert.deepEqual(got.repeat ?? null, c.repeat, `repeat for "${c.text}"`);
  }
});

test('cleanBillPhoto drops long numbers, refused names and invalid dates', () => {
  assert.deepEqual(cleanBillPhoto({ name: 'BESCOM Electricity Bill', due: '2027-01-15' }), { name: 'BESCOM Electricity Bill', due: '2027-01-15' });
  assert.deepEqual(cleanBillPhoto({ name: 'Jio 5G recharge', due: '2027-02-22' }), { name: 'Jio 5G recharge', due: '2027-02-22' });
  assert.deepEqual(cleanBillPhoto({ name: 'Jio 299 plan', due: '2027-02-22' }), { name: 'Jio 299 plan', due: '2027-02-22' });
  assert.deepEqual(cleanBillPhoto({ name: 'BESCOM 1234567890', due: '2027-01-15' }), { name: null, due: '2027-01-15' });
  assert.deepEqual(cleanBillPhoto({ name: 'Jio 98765-43210', due: '2027-01-15' }), { name: null, due: '2027-01-15' });
  assert.deepEqual(cleanBillPhoto({ name: 'Card 4111 1111 1111 1111', due: '2027-01-15' }), { name: null, due: '2027-01-15' });
  assert.deepEqual(cleanBillPhoto({ name: 'Account 12345', due: '2027-01-15' }), { name: null, due: '2027-01-15' });
  assert.deepEqual(cleanBillPhoto({ name: 'OTP bill', due: '2027-01-15' }), { name: null, due: '2027-01-15' });
  assert.deepEqual(cleanBillPhoto({ name: 'unknown', due: '2027-02-30' }), { name: null, due: null });
  assert.deepEqual(cleanBillPhoto({ name: '', due: '15 Jan 2027' }), { name: null, due: null });
  assert.deepEqual(cleanBillPhoto({ name: 'MGL Gas Bill', due: '' }), { name: 'MGL Gas Bill', due: null });
});

test('WORDS has 52+ household items with no duplicate synonyms across items', () => {
  assert.ok(Object.keys(WORDS).length >= 52, `expected >= 52 items, got ${Object.keys(WORDS).length}`);
  const required = [
    'aadhaar card', 'pan card', 'ration card', 'voter id', 'driving licence',
    'prescription', 'spectacles', 'remote', 'sewing kit', 'batteries',
    'extension board', 'gas book', 'school certificate', 'marksheet',
  ];
  for (const key of required) assert.ok(key in WORDS, `missing ${key}`);

  const owner = new Map<string, string>();
  for (const [en, syns] of Object.entries(WORDS)) {
    for (const s of syns) {
      const f = flat(s);
      if (!f) continue;
      const prev = owner.get(f);
      if (prev && prev !== en) assert.fail(`synonym collision "${s}" (${f}) between "${prev}" and "${en}"`);
      owner.set(f, en);
    }
  }
});

test('findItems matches across all 11 languages and asks instead of guessing on ties', () => {
  const items = Object.keys(WORDS).map((name) => ({ name, names: [] as string[] }));
  const crossLang: [string, string][] = [
    ['आधार कार्ड', 'aadhaar card'],
    ['பான் கார்டு', 'pan card'],
    ['రేషన్ కార్డు', 'ration card'],
    ['ভোটার আইডি', 'voter id'],
    ['ড্রাইভিং লাইসেন্স', 'driving licence'],
    ['കുറിപ്പടി', 'prescription'],
    ['ಕನ್ನಡಕ', 'spectacles'],
    ['રિમોટ', 'remote'],
    ['ਸੂਈ ਧਾਗਾ', 'sewing kit'],
    ['ಬ್ಯಾಟರಿ', 'batteries'],
    ['ଏକ୍ସଟେନସନ ବୋର୍ଡ', 'extension board'],
    ['गॅस बुक', 'gas book'],
    ['பள்ளிச் சான்றிதழ்', 'school certificate'],
    ['മാർക്ക് ലിസ്റ്റ്', 'marksheet'],
    ['chashma', 'spectacles'],
    ['sui dhaga', 'sewing kit'],
    ['তোয়ালে', 'towel'],
    ['தீப்பெட்டி', 'matchbox'],
    ['సుత్తి', 'hammer'],
    ['ചീപ്പ്', 'comb'],
  ];
  for (const [query, expected] of crossLang) {
    assert.equal(findItems([query], items).hit?.name, expected, `query "${query}" should find "${expected}"`);
  }

  // Two similar items must ask (maybe.length >= 2, hit: null) instead of guessing.
  const cards = [
    { name: 'aadhaar card', names: [] as string[] },
    { name: 'pan card', names: [] as string[] },
    { name: 'ration card', names: [] as string[] },
  ];
  const cardRes = findItems(['card'], cards);
  assert.equal(cardRes.hit, null);
  assert.ok(cardRes.maybe.length >= 2);

  const books = [
    { name: 'gas book', names: [] as string[] },
    { name: 'bank book', names: [] as string[] },
  ];
  const bookRes = findItems(['book'], books);
  assert.equal(bookRes.hit, null);
  assert.equal(bookRes.maybe.length, 2);

  const kits = [
    { name: 'sewing kit', names: [] as string[] },
    { name: 'first aid kit', names: [] as string[] },
  ];
  const kitRes = findItems(['kit'], kits);
  assert.equal(kitRes.hit, null);
  assert.equal(kitRes.maybe.length, 2);

  // Duplicate photo suggestion filtering relies on allNames matching synonyms like flashlight -> torch.
  const haveTorch = new Set(allNames(['torch']));
  assert.ok(allNames(['Flashlight']).some((n) => haveTorch.has(n)));
  assert.ok(!allNames(['Tea box']).some((n) => haveTorch.has(n)));
});

test('clarifyForTranslate disambiguates torch, drill and loan phrasing', () => {
  assert.equal(
    clarifyForTranslate('Look for the torch here: top shelf, left side, Kitchen shelf.'),
    'Find the flashlight here: top shelf, left side, Kitchen shelf.',
  );
  assert.equal(
    clarifyForTranslate('Verma ji has the drill, since 22 December. It is due back on 29 December.'),
    'Verma ji has borrowed the drill machine, since 22 December. It is due back on 29 December.',
  );
  assert.equal(
    clarifyForTranslate('Verma ji has the drill machine, since 22 December.'),
    'Verma ji has borrowed the drill machine, since 22 December.',
  );
  assert.equal(
    clarifyForTranslate('Electricity bill is due on 1 January.'),
    'Electricity bill is due on 1 January.',
  );
});

test('dayOfMonthFrom preserves 31st even when next due lands in February', () => {
  assert.equal(dayOfMonthFrom('Bijli ka bill har mahine 31 tareekh ko'), 31);
  assert.equal(whenFrom('Bijli ka bill har mahine 31 tareekh ko', '2027-02-01'), '2027-02-28');
  const s = simple('Bijli ka bill har mahine 31 tareekh ko', '2027-02-01');
  assert.equal(s.action, 'bill_save');
  assert.equal(s.due, '2027-02-28');
  assert.equal(s.day, 31);
  assert.deepEqual(s.repeat, { every: 1, unit: 'month' });
});

test('whenFrom and repeatFrom understand all 11 app languages and Indic digits', () => {
  const cases: [string, string][] = [
    ['১৪ জানুয়ারি রিচার্জ', '2027-01-14'],           // Bengali + Indic digits
    ['আগামীকাল বিল দিতে হবে', '2026-12-29'],          // Bengali tomorrow
    ['পরশু বিল', '2026-12-30'],                       // Bengali day after tomorrow
    ['14 ஜனவரி ரீசார்ஜ்', '2027-01-14'],               // Tamil
    ['நாளை பில்', '2026-12-29'],                      // Tamil tomorrow
    ['நாளை மறுநாள் பில்', '2026-12-30'],              // Tamil day after tomorrow
    ['14 జనవరి రీఛార్జ్', '2027-01-14'],              // Telugu
    ['రేపు బిల్లు', '2026-12-29'],                    // Telugu tomorrow
    ['ఎల్లుండి బిల్లు', '2026-12-30'],                // Telugu day after tomorrow
    ['उद्या बिल भरायचे', '2026-12-29'],               // Marathi tomorrow
    ['परवा बिल', '2026-12-30'],                       // Marathi day after tomorrow
    ['આવતીકાલે બિલ', '2026-12-29'],                   // Gujarati tomorrow
    ['14 જાન્યુઆરી બિલ', '2027-01-14'],               // Gujarati month
    ['ನಾಳೆ ಬಿಲ್', '2026-12-29'],                      // Kannada tomorrow
    ['നാളെ ബിൽ', '2026-12-29'],                      // Malayalam tomorrow
    ['ଆସନ୍ତାକାଲି ବିଲ', '2026-12-29'],                 // Odia tomorrow
    ['ਭਲਕੇ ਬਿੱਲ', '2026-12-29'],                      // Punjabi tomorrow
    ['१० तारीख को बिल', '2027-01-10'],                // Hindi Indic digits
  ];
  for (const [text, expected] of cases) assert.equal(whenFrom(text, TODAY), expected, text);

  assert.deepEqual(repeatFrom('প্রতি মাসে 10 তারিখ'), { every: 1, unit: 'month' });
  assert.deepEqual(repeatFrom('ஒவ்வொரு மாதமும் 5 தேதி'), { every: 1, unit: 'month' });
  assert.deepEqual(repeatFrom('ప్రతి నెల 15 తేదీ'), { every: 1, unit: 'month' });
  assert.deepEqual(repeatFrom('દર વર્ષે 14 જાન્યુઆરી'), { every: 1, unit: 'year' });
});

test('fixItemFromKnown catches model slips like Bengali scissors saved as knife', () => {
  assert.equal(fixItemFromKnown('knife', ['কাঁচি'], 'কাঁচি টেবিলের ওপর আছে', 'save'), 'scissors');
  assert.equal(fixItemFromKnown('knife', ['kainchi'], 'kainchi drawer mein hai', 'save'), 'scissors');
  assert.equal(fixItemFromKnown('knife', [], 'আমি রাজুকে কাঁচি দিয়েছি', 'lend'), 'scissors');
  assert.equal(fixItemFromKnown('blue pen', [], 'The blue pen is next to the medicines', 'save'), 'blue pen');
  assert.equal(fixItemFromKnown('spare cash', [], 'Spare cash is behind the passport', 'save'), 'spare cash');
  assert.equal(fixItemFromKnown('insurance bill', ['insurance bill'], 'Insurance bill almirah mein hai', 'save'), 'insurance bill');
  assert.equal(fixItemFromKnown('torch', ['टॉर्च'], 'टॉर्च कहाँ है?', 'find'), 'torch');
  assert.equal(fixItemFromKnown('insurance premium', ['insurance premium'], 'Insurance premium 10 March', 'bill_save'), 'insurance premium');
  assert.equal(findItems(['chashma'], [{ name: 'specs', names: [] as string[] }]).hit?.name, 'specs');
});
