import test from 'node:test';
import assert from 'node:assert/strict';
import { act, putItem } from '../lib/act';
import { refuse, simple, type Meaning } from '../lib/brain';
import { addDays, dueFrom, isBillDate, isDate, nextDue, todayIST } from '../lib/dates';
import { sameSite } from '../lib/http';
import { billCalendar } from '../lib/ics';
import { cleanJpeg } from '../lib/jpeg';
import { speechKey } from '../lib/sound';
import { checkSecret, hash, isBlocked, noteTry, photoLevel, soundKey, viewFor, weakWord } from '../lib/lock';
import { newHome } from '../lib/make';
import { latest } from '../lib/latest';
import { findItems } from '../lib/match';
import { limits, send, Stuck, stuckText } from '../lib/patient';
import { isPhone, telLink } from '../lib/phone';
import { score } from '../lib/score';
import type { Access, Bill, Home } from '../lib/types';

const home = () => newHome({ name: 'Test', owner: 'Papa', lang: 'hi-IN', pin: '1234', word: 'neela hathi', code6: '246810' });
const shut: Access = { role: 'family', approved: true, unlocked: false }, open: Access = { ...shut, unlocked: true };
const guest: Access = { role: 'guest', approved: false, unlocked: false };
const filled = () => {
  const h = home(), me = h.members[0];
  h.places.push({ id: 'p1', name: 'Almirah', level: 'open', photoId: 'ph1', photoAt: '2026-12-28' });
  putItem(h, me, open, { name: 'passport', names: [], placeText: 'second drawer', placeId: 'p1', pin: { x: 1, y: 2 }, level: 'locked' });
  putItem(h, me, open, { name: 'charger', names: [], placeText: 'top shelf', placeId: 'p1', pin: { x: 5, y: 6 } });
  return h;
};
test('safety word survives different spellings, wrong words fail', () => {
  const h = home();
  for (const w of ['neela hathi', 'Neelaa Haathi', 'nila hathi.', '246810']) assert.ok(checkSecret(h, w), w);
  for (const w of ['peela hathi', 'neela ghoda', 'neela', '', '246811']) assert.ok(!checkSecret(h, w), w);
  assert.ok(checkSecret(newHome({ name: 'a', owner: 'b', lang: 'hi-IN', pin: '1234', word: 'नीला हाथी' }), 'नीला हाथी'));
  assert.notEqual(soundKey('नीला'), soundKey('नील')); assert.ok(weakWord('hathi')); assert.equal(weakWord('neela hathi'), null);
});
test('five wrong tries lock for 15 minutes', () => {
  let f = { count: 0, until: 0 }; for (let i = 0; i < 4; i++) f = noteTry(f, false, 1000); assert.ok(!isBlocked(f, 1000));
  f = noteTry(f, false, 1000); assert.ok(isBlocked(f, 1000 + 14 * 60_000)); assert.ok(!isBlocked(f, 1000 + 15 * 60_000));
});
test('locked items never leave the server while shut', () => {
  const h = filled(), out = JSON.stringify(viewFor(h, shut));
  assert.ok(!out.includes('second drawer') && !out.includes('ph1')); assert.ok(out.includes('top shelf'));
  assert.ok(JSON.stringify(viewFor(h, open)).includes('second drawer'));
  assert.ok(!JSON.stringify(viewFor(h, guest)).includes('passport'), 'guests do not learn it exists');
  assert.ok(!JSON.stringify(viewFor(h, { ...open, approved: false })).includes('second drawer'), 'the word alone is not enough');
});
test('one locked item locks the whole photo', () => {
  const h = filled(); assert.equal(photoLevel(h.places[0], h.items), 'locked');
  h.items = h.items.filter((i) => i.name !== 'passport'); assert.equal(photoLevel(h.places[0], h.items), 'open');
});
test('every action on a locked item is refused while shut', () => {
  for (const s of ['passport kahan hai', 'passport kiske paas hai', 'passport Raju ko diya', 'passport wapas aa gaya', 'passport yahan nahi hai', 'passport is in the kitchen']) {
    const h = filled(), before = JSON.stringify(h.items); const a = act(h, h.members[0], shut, simple(s));
    assert.equal(a.kind, 'locked', s); assert.equal(JSON.stringify(h.items), before, s); assert.ok(!a.text.includes('drawer'));
  }
  const g = act(filled(), home().members[0], guest, simple('passport kahan hai')); assert.equal(g.kind, 'none');
});
test('items in a locked place become locked', () => {
  const h = home(); h.places.push({ id: 'x', name: 'Locker', level: 'locked', photoId: null, photoAt: null });
  putItem(h, h.members[0], open, { name: 'file', names: [], placeText: '', placeId: 'x' }); assert.equal(h.items[0].level, 'locked');
});
test('understands simple speech without AI', () => {
  const s = (t: string) => { const m = simple(t, '2026-12-28'); return [m.action, m.item, m.place, m.person, m.due]; };
  assert.deepEqual(s('Charger almirah ki doosri drawer mein hai'), ['save', 'charger', 'almirah ki doosri drawer mein', '', null]);
  assert.deepEqual(s('The torch is in the top shelf.'), ['save', 'torch', 'top shelf', '', null]);
  assert.deepEqual(s('Drill Sharma ji ko di Sunday tak'), ['lend', 'drill', '', 'Sharma ji', '2027-01-03']);
  assert.deepEqual(s('torch wapas aa gayi'), ['returned', 'torch', '', '', null]);
  assert.equal(s('passport kahan hai?')[0], 'find'); assert.equal(s('कैंची कहाँ है?')[1], 'scissors');
  assert.equal(s('பாஸ்போர்ட் எங்கே?')[1], 'passport'); assert.equal(s('drill kiske paas hai')[0], 'who'); assert.equal(s('hello')[0], 'unknown');
});
test('finds across languages, asks when unsure, admits not knowing', () => {
  const it = (name: string) => ({ name, names: [] as string[] });
  assert.equal(findItems(['कैंची'], [it('scissors'), it('torch')]).hit?.name, 'scissors');
  assert.equal(findItems(['card'], [it('insurance card'), it('ration card')]).maybe.length, 2);
  assert.equal(findItems(['umbrella'], [it('torch')]).hit, null);
  const h = filled(); assert.match(act(h, h.members[0], shut, simple('umbrella kahan hai')).text, /Nobody has told me/);
});
test('not here anymore, moving, lending and returning', () => {
  const h = filled(), me = h.members[0], go = (t: string) => act(h, me, shut, simple(t));
  go('charger yahan nahi hai'); assert.match(go('charger kahan hai').text, /not there anymore/);
  go('charger is in the blue bag'); assert.match(go('charger kahan hai').text, /blue bag/); assert.equal(h.items.length, 2, 'moved, not copied');
  go('charger Raju ko diya'); assert.match(go('charger kahan hai').text, /Raju has the charger/); go('charger wapas aa gaya'); assert.equal(h.items[1].loan, null);
});
test('marking a locked item as missing is never read aloud', () => {
  const h = filled(), me = h.members[0]; assert.equal(act(h, me, open, simple('passport is not there anymore')).hush, true); assert.equal(h.items.find((i) => i.name === 'passport')!.missing, true);
  assert.ok(!act(h, me, open, simple('torch is not there anymore')).hush);
});
test('only our own address may send changes', () => {
  assert.ok(sameSite('https://home.example', 'home.example')); for (const o of ['null', '', 'https://evil.example', 'https://home.example.evil.example', 'home.example']) assert.ok(!sameSite(o, 'home.example'), o);
});
test('bill actions leave every item unchanged', () => {
  const h = filled(), before = JSON.stringify(h.items);
  for (const action of ['bill_save', 'bill_when'] as const) for (const item of ['', 'charger', 'passport']) for (const a of [shut, open, guest]) {
    act(h, h.members[0], a, { action, item, names: [], place: '', person: '', due: '2027-01-14', repeat: { every: 28, unit: 'day' } });
    assert.equal(JSON.stringify(h.items), before, `${action} ${item}`);
  }
});
const NOW = todayIST();
const bill = (name: string, inDays: number, more: Partial<Bill> = {}): Bill => ({ id: name, name, due: addDays(NOW, inDays), repeat: null, level: 'family', lastDone: null, ...more });
const withBills = (...bills: Bill[]) => { const h = home(); h.bills = bills; return h; };
const said = (action: 'bill_save' | 'bill_when', item = '', more: Partial<Meaning> = {}): Meaning => ({ action, item, names: [], place: '', person: '', due: null, repeat: null, ...more });
test('the next bill date keeps its original day and is never in the past', () => {
  const month = { every: 1, unit: 'month' } as const, year = { every: 1, unit: 'year' } as const, days = (every: number) => ({ every, unit: 'day' as const });
  const feb = nextDue({ due: '2027-01-31', repeat: month, day: 31 }, '2027-01-31'); assert.equal(feb, '2027-02-28');
  assert.equal(nextDue({ due: feb, repeat: month, day: 31 }, '2027-02-28'), '2027-03-31', 'back to the 31st');
  assert.equal(nextDue({ due: '2028-02-29', repeat: year, day: 29 }, '2028-02-29'), '2029-02-28');
  assert.equal(nextDue({ due: '2031-02-28', repeat: year, day: 29 }, '2031-02-28'), '2032-02-29', 'back to the 29th in a leap year');
  assert.equal(nextDue({ due: '2027-01-14', repeat: days(28) }, '2027-01-14'), '2027-02-11');
  assert.equal(nextDue({ due: '2027-01-14', repeat: days(84) }, '2027-01-14'), '2027-04-08');
  assert.equal(nextDue({ due: '2027-01-14', repeat: days(28) }, '2027-01-02'), '2027-02-11', 'paid early still moves one step');
  assert.equal(nextDue({ due: '2027-01-10', repeat: month, day: 10 }, '2027-04-05'), '2027-04-10', 'three months late');
  assert.equal(nextDue({ due: '2027-01-01', repeat: days(28) }, '2027-03-26'), '2027-03-26', 'three periods late, next is today');
  assert.equal(nextDue({ due: '2026-12-31', repeat: { every: 3, unit: 'month' }, day: 31 }, '2026-12-31'), '2027-03-31');
  assert.equal(nextDue({ due: '2027-01-14', repeat: null }, '2027-02-01'), '2027-01-14');
  assert.ok(!isBillDate('9999-01-01') && !isBillDate('2027-02-30') && isBillDate('2027-02-28'));
});
test('a locked bill never shows its date while shut, and guests never learn of private bills', () => {
  const h = withBills(bill('insurance premium', 40, { level: 'locked' }), bill('rent', 3), bill('newspaper', 5, { level: 'open' })), due = h.bills![0].due;
  assert.deepEqual(viewFor(h, shut).bills[0], { id: 'insurance premium', name: 'insurance premium', level: 'locked', hidden: true });
  assert.ok(JSON.stringify(viewFor(h, open).bills).includes(due));
  assert.deepEqual(viewFor(h, guest).bills.map((b) => b.name), ['newspaper']);
  const me = h.members[0], ask = (a: Access, item: string, more = {}) => act(h, me, a, said('bill_when', item, more));
  const no = ask(shut, 'insurance premium'); assert.equal(no.kind, 'locked'); assert.ok(!/\d/.test(no.text));
  const yes = ask(open, 'insurance premium'); assert.equal(yes.kind, 'found'); assert.equal(yes.hush, true);
  assert.equal(ask(guest, 'insurance premium').kind, 'none');
  assert.match(ask(guest, 'rent').text, /Nobody has told me/); assert.match(ask(guest, '').text, /Newspaper/);
  const before = JSON.stringify(h.bills);
  for (const [a, kind] of [[shut, 'locked'], [guest, 'none']] as const) assert.equal(act(h, me, a, said('bill_save', 'insurance premium', { due: '2027-05-05' })).kind, kind);
  assert.equal(JSON.stringify(h.bills), before);
});
test('the next unpaid bill skips paid and hidden ones, and says when one is late', () => {
  const h = withBills(bill('premium', 1, { level: 'locked' }), bill('tax', 2, { lastDone: NOW }), bill('gas bill', 6), bill('rent', 4)), me = h.members[0];
  const next = (a: Access) => act(h, me, a, said('bill_when'));
  assert.match(next(shut).text, /^Rent is due on/); assert.ok(!next(shut).hush); assert.match(next(open).text, /^Premium is due/); assert.equal(next(open).hush, true);
  h.bills!.push(bill('water bill', -3)); assert.match(next(shut).text, /^Water bill is late by 3 days\..* Rent is due on/);
  h.bills!.push(bill('school fee', -1)); assert.match(next(shut).text, /1 more is late too/);
  assert.match(act(h, me, shut, said('bill_when', 'tax')).text, /marked as done/);
  assert.match(act(withBills(bill('gas', 0)), me, shut, said('bill_when')).text, /due today/);
});
test('a bill named in the sentence is found even when the model leaves its name out', () => {
  const h = withBills(bill('insurance premium', 40, { level: 'locked' }), bill('electricity bill', 4), bill('Jio recharge', 6), bill('Airtel recharge', 9)), me = h.members[0];
  const ask = (heard: string, a: Access = shut) => act(h, me, a, said('bill_when'), {}, heard);
  assert.equal(ask('When is the insurance premium due?').kind, 'locked'); assert.match(ask('When is the insurance premium due?', open).text, /^Insurance premium/);
  assert.match(ask('Airtel recharge kab hai?').text, /^Airtel recharge/);
  for (const q of ['Agla bill kab hai?', 'When is my next bill due?', '']) assert.match(ask(q).text, /^Electricity bill/, q);
  assert.ok(!/insurance|locked/i.test(ask('When is the insurance premium due?', guest).text), 'guests learn nothing');
});
test('asking for a bill never answers with a different one', () => {
  const h = withBills(bill('electricity bill', 4), bill('Jio recharge', 5), bill('Airtel recharge', 6)), me = h.members[0];
  const ask = (item: string, names: string[] = []) => act(h, me, shut, said('bill_when', item, { names }));
  assert.match(ask('water bill', ['paani ka bill', 'bill']).text, /Nobody has told me/);
  assert.match(ask('power bill', ['electricity bill']).text, /^Electricity bill/);
  const two = ask('recharge'); assert.equal(two.kind, 'choose'); assert.equal(two.choices!.length, 2);
});
test('saving a bill by voice asks for what is missing and updates the same bill', () => {
  const h = home(), me = h.members[0], save = (item: string, more: Partial<Meaning> = {}) => act(h, me, shut, said('bill_save', item, more));
  assert.match(save('', { due: '2027-01-14' }).text, /Which bill/); assert.match(save('Jio recharge').text, /When is the Jio recharge due/); assert.equal(h.bills, undefined);
  const a = save('Jio recharge', { due: '2027-01-31', repeat: { every: 28, unit: 'day' } }); assert.equal(a.kind, 'saved'); assert.match(a.text, /every 28 days/);
  h.bills![0].lastDone = NOW; save('jio recharge', { due: '2027-02-14' });
  assert.equal(h.bills!.length, 1); assert.deepEqual({ ...h.bills![0], id: '' }, { id: '', name: 'Jio recharge', due: '2027-02-14', repeat: { every: 28, unit: 'day' }, level: 'family', lastDone: null, day: 14 });
  h.bills = Array.from({ length: 100 }, (_, i) => bill(`b${i}`, 1)); assert.match(save('new one', { due: '2027-02-14' }).text, /already has 100/); assert.equal(h.bills.length, 100);
});
test('a bill said for the 31st goes back to the 31st after a short month', () => {
  const month = { every: 1, unit: 'month' as const }, save = (h: Home, more: Partial<Meaning>) => act(h, h.members[0], shut, said('bill_save', 'house rent', { repeat: month, ...more })), day = (h: Home) => h.bills![0].day;
  const h = home(); save(h, { due: '2027-02-28', day: 31 }); assert.equal(day(h), 31); assert.equal(nextDue(h.bills![0], '2027-02-28'), '2027-03-31');
  save(h, { due: '2027-02-28' }); assert.equal(day(h), 31, 'the same date again keeps the 31st');
  const later = home(); save(later, { due: '2027-02-28' }); assert.equal(day(later), 28); save(later, { due: '2027-02-28', day: 31 }); assert.equal(day(later), 31, 'said again with the 31st');
  const odd = home(); save(odd, { due: '2027-01-14', day: 31 }); assert.equal(day(odd), 14, 'a day that does not fit the date is ignored');
});
test('a calendar file is all day, reminds the day before and keeps lines short', () => {
  const out = billCalendar({ id: 'x', name: 'बिजली का बिल, '.repeat(4) + 'a;b\nEND:VEVENT', due: '2026-12-31' }, new Date('2026-12-28T06:00:00.000Z')), lines = out.split('\r\n');
  for (const l of ['DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101', 'TRIGGER:-PT15H', 'DTSTAMP:20261228T060000Z']) assert.ok(lines.includes(l), l);
  assert.ok(lines.every((l) => Buffer.byteLength(l) <= 75)); assert.equal(lines.filter((l) => l === 'END:VEVENT').length, 1);
  assert.match(out.replace(/\r\n /g, ''), /SUMMARY:बिजली का बिल\\, .*a\\;b END:VEVENT due\r\n/);
});
const kept = (h: ReturnType<typeof home>, name: string, more = {}) => { h.items.push({ id: name, name, names: [], placeId: null, placeText: 'secret spot', pin: null, level: 'locked', savedAt: NOW, savedBy: 'Papa', missing: false, loan: null, ...more }); };
const RULES: [string, number, (h: ReturnType<typeof home>) => void][] = [
  ['insurance', 2, (h) => kept(h, 'बीमा कार्ड')], ['bill', 2, (h) => { h.bills = [bill('rent', -2)]; }],
  ['family', 2, (h) => { h.members.push({ id: 'm2', name: 'Amma', lang: 'hi-IN', role: 'family', approved: true }); }],
  ['paper', 1, (h) => kept(h, 'आधार')], ['medicines', 1, (h) => kept(h, 'dawai')],
  ['insurer', 1, (h) => { h.contacts = [...(h.contacts ?? []), { kind: 'insurer', name: 'LIC', phone: '1800 123' }]; }],
  ['emergency', 1, (h) => { h.contacts = [...(h.contacts ?? []), { kind: 'emergency', name: 'Ravi', phone: '112' }]; }],
];
test('Ghar Score: empty home, each rule alone, and a full home', () => {
  const none = score(home()); assert.equal(none.points, 0); assert.equal(none.nextId, 'insurance'); assert.equal(none.rules.reduce((n, r) => n + r.points, 0), 10);
  const full = home();
  for (const [id, points, set] of RULES) {
    const h = home(); set(h); set(full); const s = score(h);
    assert.equal(s.points, points, id); assert.deepEqual(s.rules.filter((r) => r.done).map((r) => r.id), [id]); assert.notEqual(s.nextId, id);
  }
  const s = score(full); assert.equal(s.points, 10); assert.equal(s.next, null); assert.equal(s.nextId, null); assert.ok(!JSON.stringify(s).includes('secret spot'));
  full.items[0].missing = true; assert.equal(score(full).points, 8); assert.equal(score(full).nextId, 'insurance');
});
test('Ghar Score does not count things that are not ready', () => {
  const h = home(); kept(h, 'passport', { placeText: '' }); kept(h, 'passport photos'); h.bills = [bill('tax', 3, { lastDone: NOW })];
  h.members.push({ id: 'a', name: 'A', lang: 'hi-IN', role: 'family', approved: false }, { id: 'g', name: 'G', lang: 'hi-IN', role: 'guest', approved: false });
  assert.equal(score(h).points, 0); kept(h, 'pan card', { placeId: 'p1', placeText: '' }); assert.equal(score(h).points, 1);
});
test('a slow, older reply never replaces a newer one', async () => {
  const waiting: { ok: (x: string) => void; no: (e: Error) => void }[] = [], seen: string[] = [];
  const load = latest(() => new Promise<string>((ok, no) => waiting.push({ ok, no })), (x) => seen.push(x), (e) => seen.push(e.message));
  const a = load(), b = load(); waiting[1].ok('new'); await b; waiting[0].ok('old'); await a; assert.deepEqual(seen, ['new']);
  const c = load(), d = load(); waiting[2].ok('unlocked'); await c; waiting[3].ok('locked'); await d; assert.deepEqual(seen, ['new', 'locked']);
  const e = load(), f = load(); waiting[5].ok('newest'); await f; waiting[4].no(new Error('late error')); await e; assert.deepEqual(seen, ['new', 'locked', 'newest']);
  const g = load(); waiting[6].no(new Error('no internet')); await g; assert.equal(seen.at(-1), 'no internet');
});
test('only safe requests are ever sent twice', async () => {
  const safe = [['home', 'GET'], ['score', 'GET'], ['unlock', 'DELETE'], ['home', 'DELETE']];
  for (const [p, m] of safe) assert.ok(limits(p, m, false).length > 1, p + m);
  for (const p of ['bills', 'items', 'contacts', 'places', 'members', 'ask', 'home', 'join', 'demo', 'unlock', 'hear', 'speak', 'suggest', 'bill-photo']) for (const m of ['POST', 'PATCH']) for (const f of [true, false]) assert.equal(limits(p, m, f).length, 1, p + m);
  for (const p of ['bills', 'items', 'places']) { assert.equal(limits(p, 'DELETE', false).length, 1, p); assert.match(stuckText(p, 'POST'), /may not be saved/); }
  const real = globalThis.fetch; let calls = 0, answerOn = 0;
  globalThis.fetch = ((_: string, o: RequestInit) => new Promise((ok, no) => { calls++; if (calls === answerOn) ok(new Response('{"a":1}')); o.signal!.addEventListener('abort', () => no(new DOMException('', 'AbortError'))); })) as typeof fetch;
  try {
    answerOn = 2; assert.deepEqual(await send('/x', {}, [20, 20, 20]), { ok: true, body: { a: 1 } }); assert.equal(calls, 2);
    calls = answerOn = 0; await assert.rejects(send('/x', {}, [20]), Stuck); assert.equal(calls, 1);
    calls = 0; globalThis.fetch = (async () => { calls++; throw new TypeError('offline'); }) as typeof fetch; await assert.rejects(send('/x', {}, [20, 20]), TypeError); assert.equal(calls, 1);
  } finally { globalThis.fetch = real; }
});
test('phone numbers', () => {
  for (const p of ['112', '+91 98765 43210', '1800-22-1111']) assert.ok(isPhone(p), p);
  for (const p of ['12', '', '+', '91+98765', 'call me', '1234567890123456', '112;ext=1']) assert.ok(!isPhone(p), p);
  assert.equal(telLink('+91 98765-43210'), 'tel:+919876543210');
});
test('a home saved before bills existed still works', () => {
  const h = filled(); delete h.bills; assert.deepEqual(viewFor(h, open).bills, []);
  assert.match(act(h, h.members[0], shut, said('bill_when')).text, /no unpaid bill/); assert.match(act(h, h.members[0], shut, said('bill_when', 'rent')).text, /Nobody has told me/);
  assert.equal(act(h, h.members[0], shut, simple('Jio recharge 14 January ko khatam hoga')).kind, 'saved'); assert.equal(h.bills!.length, 1);
});
test('refuses secrets and valuables', () => {
  for (const t of ['ATM pin 4321 hai', 'mera password abc', 'card 4111 1111 1111 1111', 'cash almirah mein hai', 'gehne locker mein hain']) assert.ok(refuse(t), t);
  for (const t of ['passport almirah mein hai', 'safety pin drawer mein hai', 'insurance card blue file']) assert.equal(refuse(t), null, t);
});
test('days and weekdays in every language', () => {
  for (const s of ['I gave the scissors to Raju for five days', 'कैंची राजू को पाँच दिन के लिए दी', 'আমি Raju-কে 5 দিনের জন্য কাঁচি দিয়েছি', 'મેં રાજુને 5 દિવસ માટે કાતર આપી છે', 'ನಾನು Raju-ಗೆ 5 ದಿನಕ್ಕೆ ಕತ್ತರಿ ಕೊಟ್ಟಿದ್ದೇನೆ', 'ഞാൻ രാജുവിന് 5 ദിവസത്തേക്ക് കത്രിക കൊടുത്തു', 'मी राजूला ५ दिवसांसाठी कात्री दिली आहे', 'ମୁଁ Raju-କୁ 5 ଦିନ ପାଇଁ କଇଁଚି ଦେଇଛି', 'ਮੈਂ ਰਾਜੂ ਨੂੰ 5 ਦਿਨਾਂ ਲਈ ਕੈਂਚੀ ਦਿੱਤੀ ਹੈ', 'நான் Raju-வுக்கு 5 நாளைக்கு கத்தரிக்கோல் கொடுத்தேன்', 'నేను రాజుకు ఐదు రోజులకు కత్తెర ఇచ్చాను'])
    assert.equal(dueFrom(s, '2026-12-28'), '2027-01-02', s);
  for (const s of ['Sunday tak', 'रविवार तक', 'রবিবার পর্যন্ত', 'રવિવાર સુધી', 'ಭಾನುವಾರದವರೆಗೆ', 'ഞായറാഴ്ച വരെ', 'ରବିବାର ପର୍ଯ୍ୟନ୍ତ', 'ਐਤਵਾਰ ਤੱਕ', 'ஞாயிற்றுக்கிழமை வரை', 'ఆదివారం వరకు']) assert.equal(dueFrom(s, '2026-12-28'), '2027-01-03', s);
  assert.equal(dueFrom('one week', '2026-12-28'), '2027-01-04'); assert.equal(dueFrom('do hafte ke liye', '2026-12-28'), '2027-01-11'); assert.equal(dueFrom('drill Sharma ji ko di', '2026-12-28'), null); assert.equal(dueFrom('gave it to Dinesh', '2026-12-28'), null);
});
test('current bill and light bill mean the electricity bill', () => {
  const h = home(), me = h.members[0]; h.bills = [{ id: 'e', name: 'electricity bill', due: '2027-01-01', repeat: null, level: 'family', lastDone: null }, { id: 'w', name: 'water bill', due: '2027-01-05', repeat: null, level: 'family', lastDone: null }];
  const q = (action: 'bill_when' | 'bill_save', item: string, due: string | null = null) => act(h, me, shut, { action, item, names: [], place: '', person: '', due, repeat: null });
  for (const n of ['current bill', 'light bill', 'Electric bill', 'bijli ka bill', 'बिजली का बिल']) assert.equal(q('bill_when', n).itemId, 'e', n);
  assert.equal(q('bill_when', 'paani ka bill').itemId, 'w'); assert.equal(q('bill_when', 'gas bill').kind, 'none');
  q('bill_save', 'current bill', '2027-02-01'); assert.equal(h.bills!.length, 2, 'updated, not added twice'); assert.equal(h.bills![0].due, '2027-02-01');
});
test('a safety word typed in any script opens when it is said', () => {
  // Second word of each pair: what Sarvam wrote for that word when it was spoken.
  const pairs = [['नीला हाथी', 'Neela Haathi.'], ['लाल कुर्सी', 'Laal kursi.'], ['নীল হাতি', 'Neel hati.'], ['વાદળી હાથી', 'Vaadali Haathi.'], ['લાલ ખુરશી', 'Laal khurshi.'], ['ನೀಲಿ ಆನೆ', 'Neeli Aane.'], ['ಕೆಂಪು ಕುರ್ಚಿ', 'Kempu kurchi.'], ['നീല ആന', 'Neela aana.'], ['ചുവന്ന കസേര', 'Chuvanna kasera.'], ['निळा हत्ती', 'Nila hatti.'], ['लाल खुर्ची', 'Laal khurchi.'],
    ['ନୀଳ ହାତୀ', 'Neelo hathi.'], ['ଲାଲ ଚୌକି', 'Lal Chowki.'], ['ਨੀਲਾ ਹਾਥੀ', 'Neela hati.'], ['நீல யானை', 'Neela yaanai.'], ['சிவப்பு நாற்காலி', 'Sivappu naarkali.'], ['నీలం ఏనుగు', 'Neelamenugu.'], ['ఎర్ర కుర్చీ', 'Errakurchi.'], ['ਕਾਲਾ ਘੋੜਾ', 'Kala ghora.'], ['কালো ঘোড়া', 'Kalo ghora.'], ['blue elephant', 'Blue elephant.']];
  const homes = pairs.map(([word]) => { assert.equal(weakWord(word), null, word); return newHome({ name: 'a', owner: 'b', lang: 'hi-IN', pin: '1234', word }); });
  pairs.forEach(([typed, said], i) => { assert.ok(checkSecret(homes[i], said), `${typed} said as ${said}`); assert.ok(checkSecret(homes[i], typed), typed); });
  const keys = new Set(pairs.map(([, said]) => speechKey(said))); for (const [i, [typed]] of pairs.entries()) for (const [, said] of pairs) if (speechKey(said) !== speechKey(typed)) assert.ok(!checkSecret(homes[i], said), `${said} must not open ${typed}`);
  assert.ok(keys.size >= 14, String(keys.size));
  const old = { ...homes[0], wordHash: hash(soundKey('neela hathi')) }; assert.ok(checkSecret(old, 'Neela Haathi'), 'homes made earlier still open');
});
test('dates', () => { assert.equal(dueFrom('5 din mein', '2026-12-28'), '2027-01-02'); assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.ok(!isDate('2026-02-30')); });
test('photo cleaning removes location data and anything after the picture', () => {
  const seg = (m: number, s: string) => { const d = Buffer.from(s); const h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(d.length + 2, 2); return Buffer.concat([h, d]); };
  const pic = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, 'JFIF'), seg(0xe1, 'Exif GPS 28.6139'), seg(0xfe, 'note'), seg(0xdb, 'table'), seg(0xda, 'x'), Buffer.from([1, 2, 3, 0xff, 0xd9]), Buffer.from('secret tail')]);
  const c = cleanJpeg(pic); for (const s of ['GPS', 'note', 'secret']) assert.ok(!c.includes(s)); for (const s of ['JFIF', 'table']) assert.ok(c.includes(s));
  assert.deepEqual([...c.subarray(-5)], [1, 2, 3, 0xff, 0xd9]); assert.throws(() => cleanJpeg(Buffer.from('<svg/>')));
});
