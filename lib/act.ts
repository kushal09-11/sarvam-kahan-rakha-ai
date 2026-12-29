import { randomUUID } from 'node:crypto';
import type { Meaning } from './brain';
import { DICTS } from './i18n';
import { canSee, stricter } from './lock';
import { allNames, findItems, flat } from './match';
import { addDays, dayOf, isBillDate, todayIST } from './dates';
import { english, type Line } from './text';
import type { Access, Bill, Home, Item, Level, Loan, Member, Pin } from './types';

export type Answer = { kind: 'found' | 'saved' | 'locked' | 'choose' | 'none' | 'info'; text: string; itemId?: string; placeId?: string | null; pin?: Pin | null; choices?: { id: string; name: string }[]; hush?: boolean; say?: Line[] };
/** text is the English. say holds the same sentences as keys, so they can be shown in any language. */
const answer = (kind: Answer['kind'], say: Line[], more: Partial<Answer> = {}): Answer => ({ kind, text: english.all(say), say, ...more });
export type Spot = { placeId?: string | null; pin?: Pin | null; level?: Level };
export const locked = (itemId: string): Answer => answer('locked', [['This is locked. Say or type the safety word.']], { itemId });

export const placeOf = (h: Home, i: Item) => {
  const p = h.places.find((x) => x.id === i.placeId);
  return [i.placeText, p && !i.placeText.toLowerCase().includes(p.name.toLowerCase()) ? p.name : ''].filter(Boolean).join(', ') || 'a place you have not described yet';
};
export function tell(h: Home, i: Item): Answer {
  // Locked answers stay on the screen: not read aloud, not sent for translation.
  const base = { itemId: i.id, placeId: i.placeId, pin: i.pin, hush: i.level === 'locked' };
  if (i.loan) return answer('found', loanText(i), base);
  if (i.missing) return answer('found', [['Not in its place. The last known spot for the {item}: {place}.', { item: i.name, place: placeOf(h, i) }], ['Someone said it is not there anymore.']], base);
  return answer('found', [['Look for the {item} here: {place}.', { item: i.name, place: placeOf(h, i) }], ['Saved on {date}.', { date: i.savedAt }]], base);
}
const loanText = (i: Item): Line[] => [['{Who} has the {item}, since {date}.', { who: i.loan!.to, item: i.name, date: i.loan!.since }],
  ...(i.loan!.due ? [[i.loan!.due < todayIST() ? 'It was due back on {date}.' : 'It is due back on {date}.', { date: i.loan!.due }] as Line] : [])];
const exactly = (h: Home, name: string) => { const { hit } = findItems([name], h.items); return hit && allNames([hit.name]).some((n) => allNames([name]).includes(n)) ? hit : null; };
/** Notes who has something. A new name becomes a new item. Returns null when that name is locked. */
export function lend(h: Home, me: Member, a: Access, what: Item | string, loan: Loan, names: string[] = []): Item | null {
  let i = typeof what === 'string' ? exactly(h, what) : what;
  if (i && !canSee(i.level, a)) return null;
  if (!i) { i = { id: randomUUID(), name: what as string, names, placeId: null, placeText: '', pin: null, level: 'open', savedAt: todayIST(), savedBy: me.name, missing: false, loan: null }; h.items.push(i); }
  i.loan = loan; return i;
}

export function putItem(h: Home, me: Member, a: Access, v: { name: string; names: string[]; placeText: string } & Spot): Answer {
  const exact = exactly(h, v.name);
  if (exact && !canSee(exact.level, a)) return locked(exact.id);
  const place = h.places.find((p) => p.id === v.placeId);
  // Something kept in a locked place is locked too, or its answer would give the place away.
  const level = stricter(v.level ?? exact?.level ?? 'open', place?.level ?? 'open');
  const moved = { placeId: place?.id ?? null, placeText: v.placeText, pin: place ? v.pin ?? null : null, savedAt: todayIST(), savedBy: me.name, missing: false, level, loan: null };
  let it: Item;
  if (exact) { it = Object.assign(exact, moved, { names: [...new Set([...exact.names, ...v.names])].slice(0, 8) }); }
  else { it = { id: randomUUID(), name: v.name, names: v.names, ...moved }; h.items.push(it); }
  return answer('saved', [[exact ? 'Updated.' : 'Saved.'], ['Look for the {item} here: {place}.', { item: it.name, place: placeOf(h, it) }]], { itemId: it.id, placeId: it.placeId, pin: it.pin, hush: it.level === 'locked' });
}

export const MAX_BILLS = 100;
export const isPaid = (b: Bill) => !b.repeat && !!b.lastDone;
const repeatText = ({ repeat: r }: Bill): Line[] => (!r ? [] : [r.every === 1 ? [`It repeats every ${r.unit}.`] : [`It repeats every {n} ${r.unit}s.`, { n: r.every }]]);
const dueText = (b: Bill, today: string): Line => {
  const late = Math.round((Date.parse(today) - Date.parse(b.due)) / 86_400_000), v = { bill: b.name, date: b.due };
  if (late > 0) return [late === 1 ? '{Bill} is late by {n} day. It was due on {dateY}.' : '{Bill} is late by {n} days. It was due on {dateY}.', { ...v, n: late }];
  return [late === 0 ? '{Bill} is due today.' : '{Bill} is due on {dateY}.', v];
};
/** The caller checks the lock first. Locked answers stay on the screen, like locked items. */
export function tellBill(b: Bill, today = todayIST()): Answer {
  return answer('found', [isPaid(b) ? ['{Bill} was marked as done on {dateY}.', { bill: b.name, date: b.lastDone! }] : dueText(b, today)], { itemId: b.id, hush: b.level === 'locked' });
}
/** One bill, many names: most people say "current bill" or "light bill" for electricity. */
const SAME = [
  ['electricity bill', 'electric bill', 'electrical bill', 'current bill', 'light bill', 'power bill', 'eb bill', 'bijli bill', 'bijli ka bill', 'बिजली बिल', 'लाइट बिल', 'लाईट बिल', 'वीज बिल', 'करंट बिल', 'ইলেকট্রিক বিল', 'কারেন্ট বিল', 'લાઇટ બિલ', 'લાઈટ બિલ', 'ಕರೆಂಟ್ ಬಿಲ್', 'ವಿದ್ಯುತ್ ಬಿಲ್', 'കറന്റ് ബിൽ', 'വൈദ്യുതി ബിൽ', 'କରେଣ୍ଟ ବିଲ', 'ਬਿਜਲੀ ਬਿੱਲ', 'கரண்ட் பில்', 'மின்சார பில்', 'கரெண்ட் பில்', 'కరెంట్ బిల్లు', 'కరెంటు బిల్లు', 'విద్యుత్ బిల్లు'],
  ['water bill', 'paani ka bill', 'pani ka bill', 'पानी बिल'], ['gas bill', 'gas ka bill'], ['phone bill', 'mobile bill'], ['mobile recharge', 'phone recharge'], ['house rent', 'ghar ka kiraya', 'home rent', 'rent', 'kiraya'],
].map((all) => [...all, ...Object.values(DICTS).flatMap((d) => d?.words[all[0]] ?? [])]);
const otherNames = (name: string) => SAME.find((all) => all.some((x) => flat(x) === flat(name))) ?? [];
/** Words too general to pick a bill by, or "water bill" would answer for any bill. */
const PLAIN = new Set(['bill', 'next bill', 'agla bill', 'recharge', 'payment', 'premium', 'बिल', 'रिचार्ज']);
const noName = (s: string) => ['', 'bill', 'next bill', 'agla bill', 'बिल', 'अगला बिल'].includes(flat(s));

/** "Har mahine 31" said in February is due on the 28th, but the bill still belongs to the 31st. A spoken day counts only when the month was too short for it. */
const billDay = (m: Meaning, due: string) => (m.day && m.day > dayOf(due) && addDays(due, 1).endsWith('-01') ? m.day : dayOf(due));
function saveBill(h: Home, a: Access, m: Meaning): Answer {
  if (a.role === 'guest') return answer('none', [['Guests can look for things but not save them.']]);
  if (noName(m.item)) return answer('none', [['Which bill is it? Say its name and date, like "Jio recharge 14 January ko khatam hoga".']]);
  const bills = h.bills ?? [], asked = allNames([m.item]);
  const same = bills.filter((b) => allNames([b.name, ...otherNames(b.name)]).some((n) => asked.includes(n)));
  const old = same.find((b) => canSee(b.level, a)) ?? same[0];
  if (old && !canSee(old.level, a)) return locked(old.id);
  if (!isBillDate(m.due)) return answer('none', [['When is the {bill} due? Say it in one sentence, like "{Bill} 14 January".', { bill: m.item }]]);
  const day = billDay(m, m.due); let b: Bill;
  if (old) {
    // Hearing only a new date keeps the old repeat. The same date again keeps the original day.
    b = Object.assign(old, { repeat: m.repeat ?? old.repeat, lastDone: null, ...(m.due === old.due && day === dayOf(m.due) ? {} : { due: m.due, day }) });
  } else {
    if (bills.length >= MAX_BILLS) return answer('none', [['This home already has {n} bills. Delete one first.', { n: MAX_BILLS }]]);
    b = { id: randomUUID(), name: m.item, due: m.due, repeat: m.repeat ?? null, level: 'family', lastDone: null, day };
    h.bills = [...bills, b];
  }
  return answer('saved', [[old ? 'Updated.' : 'Saved.'], dueText(b, todayIST()), ...repeatText(b)], { itemId: b.id, hush: b.level === 'locked' });
}
function whenBill(h: Home, a: Access, m: Meaning, heard: string): Answer {
  const seen = (h.bills ?? []).filter((b) => canSee(b.level, a));
  // Guests must not learn that private bills exist.
  const pool = (a.role === 'guest' ? seen : h.bills ?? []).map((b) => ({ ...b, names: otherNames(b.name) }));
  // Now and then the model leaves out which bill was asked about. If the sentence names a saved one, it is that one and not just the next one.
  if (noName(m.item)) { const named = findItems([heard], pool.filter((b) => !PLAIN.has(flat(b.name)))); if (named.hit || named.maybe.length) m = { ...m, item: heard }; }
  if (noName(m.item)) {
    const today = todayIST(), open = seen.filter((b) => !isPaid(b)).sort((x, y) => x.due.localeCompare(y.due));
    const late = open.filter((b) => b.due < today), next = open.find((b) => b.due >= today);
    const told = [late[0], next].filter((b): b is Bill => !!b);
    if (!told.length) return answer('none', [['There is no unpaid bill to show you. Save one like this: "Jio recharge 14 January ko khatam hoga".']]);
    const more: Line[] = late.length < 2 ? [] : [late.length === 2 ? ['1 more is late too.'] : ['{n} more are late too.', { n: late.length - 1 }]];
    return answer('found', told.flatMap((b) => [dueText(b, today), ...(b === late[0] ? more : [])]), { itemId: told[0].id, hush: told.some((b) => b.level === 'locked') });
  }
  let r = findItems([m.item], pool);
  if (!r.hit && !r.maybe.length) r = findItems(m.names.filter((n) => !PLAIN.has(flat(n))), pool);
  if (r.maybe.length) return answer('choose', [['I know more than one. Which one do you mean?']], { choices: r.maybe.map((b) => ({ id: b.id, name: b.name })) });
  if (!r.hit) return answer('none', [['Nobody has told me when the {bill} is due.', { bill: m.item }]]);
  return canSee(r.hit.level, a) ? tellBill(r.hit) : locked(r.hit.id);
}

/** Everything that changes or reveals an item goes through here, after the access check. */
export function act(h: Home, me: Member, a: Access, m: Meaning, spot: Spot = {}, heard = ''): Answer {
  // Bills come first: they may have no item, and an action not handled here would mark an item as missing.
  if (m.action === 'bill_save') return saveBill(h, a, m);
  if (m.action === 'bill_when') return whenBill(h, a, m, heard);
  if (m.action === 'unknown' || !m.item) return answer('none', [['I did not get that. Try "Where is the charger?" or "The charger is in the top drawer."']]);
  if (m.action === 'save') {
    if (a.role === 'guest') return answer('none', [['Guests can look for things but not save them.']]);
    if (!m.place && !spot.placeId) return answer('none', [['Where is the {item} kept? Say it in one sentence, like "{Item} is in the top drawer."', { item: m.item }]]);
    return putItem(h, me, a, { name: m.item, names: m.names, placeText: m.place, ...spot });
  }
  // Guests must not learn that private items exist.
  const pool = a.role === 'guest' ? h.items.filter((i) => canSee(i.level, a)) : h.items;
  const { hit, maybe } = findItems([m.item, ...m.names], pool);
  if (!hit && maybe.length) return answer('choose', [['I know more than one. Which one do you mean?']], { choices: maybe.map((i) => ({ id: i.id, name: i.name })) });
  if (!hit) {
    if (m.action === 'lend' && a.role !== 'guest' && m.person) {
      const it = lend(h, me, a, m.item, { to: m.person, since: todayIST(), due: m.due }, m.names)!;
      return answer('saved', [['Saved.'], ...loanText(it)], { itemId: it.id });
    }
    return answer('none', [['Nobody has told me about the {item} yet.', { item: m.item }]]);
  }
  if (!canSee(hit.level, a)) return locked(hit.id);
  if (m.action === 'find') return tell(h, hit);
  if (m.action === 'who') {
    const { say, text, kind, ...spot } = tell(h, hit); return answer('found', hit.loan ? say! : [['Nobody has borrowed it.'], ...say!], spot);
  }
  if (a.role === 'guest') return answer('none', [['Guests can look for things but not change them.']]);
  if (m.action === 'lend') {
    if (!m.person) return answer('none', [['Who did you give the {item} to?', { item: hit.name }]]);
    lend(h, me, a, hit, { to: m.person, since: todayIST(), due: m.due }); return answer('saved', [['Saved.'], ...loanText(hit)], { itemId: hit.id, hush: hit.level === 'locked' });
  }
  if (m.action === 'returned') { hit.loan = null; return answer('saved', [['Noted as returned: {item}. Its usual place: {place}.', { item: hit.name, place: placeOf(h, hit) }]], { itemId: hit.id, placeId: hit.placeId, pin: hit.pin, hush: hit.level === 'locked' }); }
  hit.missing = true;
  return answer('saved', [['Noted: {item}, not there anymore. Tell me the new place when you find it.', { item: hit.name }]], { itemId: hit.id, hush: hit.level === 'locked' });
}
