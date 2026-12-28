import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { act, lend, putItem, tell } from '../lib/act';
import { simple } from '../lib/brain';
import { HOUSE, KEYS } from '../lib/i18n/keys';
import { LANGS } from '../lib/langs';
import { DICTS } from '../lib/i18n';
import { inLanguage, keepWords, missing, openNames, remembered } from '../lib/local';
import { newHome } from '../lib/make';
import { score } from '../lib/score';
import { textIn, unknownWords } from '../lib/text';
import type { Access, Lang } from '../lib/types';

const others = LANGS.map((l) => l.code).filter((l) => l !== 'en-IN');
const SCRIPT: Record<string, RegExp> = { hi: /\p{Script=Devanagari}/u, mr: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u, gu: /\p{Script=Gujarati}/u, kn: /\p{Script=Kannada}/u, ml: /\p{Script=Malayalam}/u, od: /\p{Script=Oriya}/u, pa: /\p{Script=Gurmukhi}/u, ta: /\p{Script=Tamil}/u, te: /\p{Script=Telugu}/u };
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [path.join(dir, f.name)] : []));
const home = () => newHome({ name: 'Test', owner: 'Papa', lang: 'hi-IN', pin: '1234', word: 'neela hathi', code6: '246810' });
const shut: Access = { role: 'family', approved: true, unlocked: false }, open: Access = { ...shut, unlocked: true }, guest: Access = { role: 'guest', approved: false, unlocked: false };

test('all ten languages have every sentence, in their own script, with the same gaps', () => {
  assert.equal(others.length, 10); assert.equal(new Set(KEYS).size, KEYS.length, 'no key twice');
  const gaps = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const l of others) {
    const d = DICTS[l]!, code = l.slice(0, 2); assert.equal(d.months.length, 12, l);
    for (const [from, list] of [[KEYS, d.ui], [HOUSE, d.words]] as const) for (const k of from) {
      const v = (list as Record<string, string>)[k]; assert.ok(v, `${l} has no: ${k}`); assert.equal(gaps(v), gaps(k), `${l} gaps: ${k}`);
      const left = v.replace(/\{\w+\}|SARVAM_API_KEY|Sarvam|Jio|AI|OTP|PIN|JPEG|PNG|HDMI|BP|DTH/g, '');
      assert.ok(!/[A-Za-z]{2}/.test(left), `${l} still has English: ${v}`); if (/[a-z]{2}/.test(k.replace(/\{\w+\}/g, ''))) assert.match(left, SCRIPT[code], `${l}: ${k}`);
      for (const [c, re] of Object.entries(SCRIPT)) if (!re.test('अ') || !SCRIPT[code].test('अ')) assert.ok(c === code || !re.test(v), `${l} has ${c} letters: ${v}`);
      assert.deepEqual([...left.matchAll(/\d+/g)].map((m) => m[0]).sort(), [...k.replace(/\{\w+\}/g, '').matchAll(/\d+/g)].map((m) => m[0]).sort(), `${l} numbers: ${v}`);
    }
  }
});
test('every message the app can show is in the list', () => {
  const known = new Set<string>(KEYS), seen: string[] = [];
  for (const f of [...files('app'), ...files('lib')].filter((x) => !x.includes('i18n'))) {
    const s = readFileSync(f, 'utf8');
    // Plain errors thrown in lib are for the server log. People see "Something went wrong on our side."
    const kinds = f.includes('lib') ? 'Say|SarvamError' : 'Say|SarvamError|Error';
    for (const m of s.matchAll(new RegExp(`new (?:${kinds})` + /\((?:[^'`)]*\? )?'((?:\\'|[^'])*)'(?: : '((?:\\'|[^'])*)')?/.source, 'g'))) seen.push(...[m[1], m[2]].filter(Boolean).map((x) => x.replace(/\\'/g, "'")));
  }
  assert.ok(seen.length > 60, `found ${seen.length}`);
  for (const m of seen) if (!/^(bad id|not a JPEG|database)/i.test(m)) assert.ok(known.has(m), `not in the list: ${m}`);
  for (const r of score(home()).rules) assert.ok(known.has(r.text), r.text);
});
test('names, numbers and brands stay as they are', () => {
  const hi = textIn('hi-IN', DICTS['hi-IN']);
  assert.match(hi.word('LIC premium'), /^LIC /); assert.match(hi.word('jio recharge'), /^jio /); assert.match(hi('{n} points', { n: 2 }), /2/);
  assert.equal(hi('With {who}', { who: 'Verma ji' }).includes('Verma ji'), true); assert.match(hi.day('2026-12-25'), /^25 दिसंबर$/);
  assert.match(hi('{Bill} is due on {dateY}.', { bill: 'LIC premium', date: '2031-01-14' }), /LIC .*14 .*2031/);
  assert.deepEqual(unknownWords('LIC policy 2, green trunk', 'hi-IN', DICTS['hi-IN']), ['policy', 'green trunk']);
  assert.deepEqual(unknownWords('हरा बक्सा', 'hi-IN', DICTS['hi-IN']), []); assert.deepEqual(unknownWords('green trunk', 'en-IN', null), []);
});
test('finished English messages with a name inside are shown in the language', () => {
  for (const l of others) { const t = textIn(l, DICTS[l]); for (const m of ['Raju joined as family.', 'Raju opened the locked things.', "5 wrong safety words from Raju's phone. Locked for 15 minutes.", 'This home already has 100 bills.']) { const s = t.msg(m); assert.notEqual(s, m); assert.match(s, /Raju|100/); } }
  assert.equal(textIn('hi-IN', DICTS['hi-IN']).msg('Something new'), 'Something new');
});
test('answers come in every language, and locked ones never need a translator', async () => {
  const h = home(), me = h.members[0]; h.places.push({ id: 'p1', name: 'green trunk', level: 'locked', photoId: 'x', photoAt: '2026-12-28' });
  putItem(h, me, open, { name: 'torch', names: [], placeText: 'top shelf' }); putItem(h, me, open, { name: 'secret paper', names: [], placeText: 'grey pouch', placeId: 'p1' });
  for (const l of others) {
    const a = await inLanguage(tell(h, h.items[0]), l, h, false), t = textIn(l, DICTS[l]); assert.equal(a.lang, l); assert.ok(a.text.includes(t.word('torch')) && a.text.includes(t.word('top shelf')), a.text); assert.ok(!/torch|Look/.test(a.text));
    const b = tell(h, h.items[1]); assert.equal(b.hush, true); assert.match((await inLanguage(b, l, h)).text, /secret paper.*grey pouch/s);
  }
});
test('locked names are never put on the translation list, and old ones are forgotten', () => {
  const h = home(), me = h.members[0]; h.places.push({ id: 'p1', name: 'green trunk', level: 'open', photoId: 'x', photoAt: '2026-12-28' }, { id: 'p2', name: 'corner rack', level: 'open', photoId: 'y', photoAt: '2026-12-28' });
  putItem(h, me, open, { name: 'secret paper', names: [], placeText: 'grey pouch', placeId: 'p1', level: 'locked' }); putItem(h, me, open, { name: 'ladder', names: [], placeText: 'corner', placeId: 'p1' }); putItem(h, me, open, { name: 'bucket', names: [], placeText: 'wall hook', placeId: 'p2', level: 'family' });
  h.bills = [{ id: 'b', name: 'locker rent', due: '2027-01-01', repeat: null, level: 'locked', lastDone: null }];
  const all = missing(openNames(h, open), 'hi-IN', {}); assert.deepEqual(all.sort(), ['bucket', 'corner rack', 'wall hook'], 'nothing locked, and nothing from a photo that holds a locked item');
  assert.deepEqual(missing(openNames(h, guest), 'hi-IN', {}), ['corner rack']);
  keepWords(h, 'hi-IN', { bucket: 'बाल्टी', 'secret paper': 'x', gone: 'y' }); assert.deepEqual(h.words!['hi-IN'], { bucket: 'बाल्टी' }); assert.deepEqual(remembered(h, 'hi-IN', openNames(h, guest)), {}, 'a guest never receives family words');
});
test('lending: new item, saved item, change of person, locked item', () => {
  const h = home(), me = h.members[0], on = (to: string, due: string | null = null) => ({ to, since: '2026-12-20', due });
  putItem(h, me, open, { name: 'passport', names: [], placeText: 'drawer', level: 'locked' }); putItem(h, me, open, { name: 'drill machine', names: [], placeText: 'store room' });
  assert.equal(lend(h, me, shut, 'ladder', on('Raju'))!.name, 'ladder'); assert.equal(h.items.length, 3);
  const d = lend(h, me, shut, 'drill', on('Verma ji', '2026-12-25'))!; assert.equal(d.name, 'drill machine', 'the same household item'); assert.equal(h.items.length, 3); assert.equal(d.placeText, 'store room', 'its usual place is kept');
  assert.match(act(h, me, shut, simple('drill kiske paas hai')).text, /Verma ji has the drill machine, since 20 December/);
  lend(h, me, shut, d, on('Amit')); assert.equal(d.loan!.to, 'Amit'); assert.equal(d.loan!.due, null);
  assert.equal(lend(h, me, shut, 'passport', on('Raju')), null); assert.equal(h.items[0].loan, null); assert.equal(lend(h, me, open, 'passport', on('Raju'))!.level, 'locked');
});
