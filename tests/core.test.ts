import test from 'node:test';
import assert from 'node:assert/strict';
import { act, putItem } from '../lib/act';
import { refuse, simple } from '../lib/brain';
import { addDays, dueFrom, isDate } from '../lib/dates';
import { cleanJpeg } from '../lib/jpeg';
import { checkSecret, isBlocked, noteTry, photoLevel, soundKey, viewFor, weakWord } from '../lib/lock';
import { newHome } from '../lib/make';
import { findItems } from '../lib/match';
import type { Access } from '../lib/types';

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
test('bill actions leave every item unchanged', () => {
  const h = filled(), before = JSON.stringify(h);
  for (const action of ['bill_save', 'bill_when'] as const) for (const item of ['', 'charger', 'passport']) for (const a of [shut, open, guest]) {
    const r = act(h, h.members[0], a, { action, item, names: [], place: '', person: '', due: '2027-01-14', repeat: { every: 28, unit: 'day' } });
    assert.equal(r.text, 'Bills are coming soon.'); assert.equal(JSON.stringify(h), before, `${action} ${item}`);
  }
});
test('refuses secrets and valuables', () => {
  for (const t of ['ATM pin 4321 hai', 'mera password abc', 'card 4111 1111 1111 1111', 'cash almirah mein hai', 'gehne locker mein hain']) assert.ok(refuse(t), t);
  for (const t of ['passport almirah mein hai', 'safety pin drawer mein hai', 'insurance card blue file']) assert.equal(refuse(t), null, t);
});
test('dates', () => { assert.equal(dueFrom('5 din mein', '2026-12-28'), '2027-01-02'); assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.ok(!isDate('2026-02-30')); });
test('photo cleaning removes location data and anything after the picture', () => {
  const seg = (m: number, s: string) => { const d = Buffer.from(s); const h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(d.length + 2, 2); return Buffer.concat([h, d]); };
  const pic = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, 'JFIF'), seg(0xe1, 'Exif GPS 28.6139'), seg(0xfe, 'note'), seg(0xdb, 'table'), seg(0xda, 'x'), Buffer.from([1, 2, 3, 0xff, 0xd9]), Buffer.from('secret tail')]);
  const c = cleanJpeg(pic); for (const s of ['GPS', 'note', 'secret']) assert.ok(!c.includes(s)); for (const s of ['JFIF', 'table']) assert.ok(c.includes(s));
  assert.deepEqual([...c.subarray(-5)], [1, 2, 3, 0xff, 0xd9]); assert.throws(() => cleanJpeg(Buffer.from('<svg/>')));
});
