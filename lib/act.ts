import { randomUUID } from 'node:crypto';
import type { Meaning } from './brain';
import { canSee, stricter } from './lock';
import { allNames, findItems, flat } from './match';
import { addDays, dayOf, isBillDate, nice, todayIST } from './dates';
import type { Access, Bill, Home, Item, Level, Member, Pin } from './types';

export type Answer = { kind: 'found' | 'saved' | 'locked' | 'choose' | 'none' | 'info'; text: string; itemId?: string; placeId?: string | null; pin?: Pin | null; choices?: { id: string; name: string }[]; hush?: boolean };
export type Spot = { placeId?: string | null; pin?: Pin | null; level?: Level };
const LOCKED = 'This is locked. Say or type the safety word.';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const placeOf = (h: Home, i: Item) => {
  const p = h.places.find((x) => x.id === i.placeId);
  return [i.placeText, p && !i.placeText.toLowerCase().includes(p.name.toLowerCase()) ? p.name : ''].filter(Boolean).join(', ') || 'a place you have not described yet';
};
export function tell(h: Home, i: Item): Answer {
  // Locked answers stay on the screen: not read aloud, not sent for translation.
  const base = { itemId: i.id, placeId: i.placeId, pin: i.pin, hush: i.level === 'locked' };
  if (i.loan) return { kind: 'found', ...base, text: loanText(i) };
  if (i.missing) return { kind: 'found', ...base, text: `Not in its place. The last known spot for the ${i.name}: ${placeOf(h, i)}. Someone said it is not there anymore.` };
  return { kind: 'found', ...base, text: `Look for the ${i.name} here: ${placeOf(h, i)}. Saved on ${nice(i.savedAt)}.` };
}
const loanText = (i: Item) => `${cap(i.loan!.to)} has the ${i.name}, since ${nice(i.loan!.since)}.${i.loan!.due ? (i.loan!.due < todayIST() ? ` It was due back on ${nice(i.loan!.due)}.` : ` It is due back on ${nice(i.loan!.due)}.`) : ''}`;

export function putItem(h: Home, me: Member, a: Access, v: { name: string; names: string[]; placeText: string } & Spot): Answer {
  const { hit } = findItems([v.name], h.items);
  const exact = hit && allNames([hit.name]).some((n) => allNames([v.name]).includes(n)) ? hit : null;
  if (exact && !canSee(exact.level, a)) return { kind: 'locked', text: LOCKED, itemId: exact.id };
  const place = h.places.find((p) => p.id === v.placeId);
  // Something kept in a locked place is locked too, or its answer would give the place away.
  const level = stricter(v.level ?? exact?.level ?? 'open', place?.level ?? 'open');
  const moved = { placeId: place?.id ?? null, placeText: v.placeText, pin: place ? v.pin ?? null : null, savedAt: todayIST(), savedBy: me.name, missing: false, level, loan: null };
  let it: Item;
  if (exact) { it = Object.assign(exact, moved, { names: [...new Set([...exact.names, ...v.names])].slice(0, 8) }); }
  else { it = { id: randomUUID(), name: v.name, names: v.names, ...moved }; h.items.push(it); }
  return { kind: 'saved', itemId: it.id, placeId: it.placeId, pin: it.pin, hush: it.level === 'locked', text: `${exact ? 'Updated' : 'Saved'}. Look for the ${it.name} here: ${placeOf(h, it)}.` };
}

export const MAX_BILLS = 100;
export const isPaid = (b: Bill) => !b.repeat && !!b.lastDone;
/** Dates far ahead need the year, or a bill due in 15 months sounds like it is due in 3. */
const billDay = (iso: string, today: string) => `${nice(iso)}${iso > addDays(today, 330) || iso < addDays(today, -330) ? ` ${iso.slice(0, 4)}` : ''}`;
const repeatText = (b: Bill) => (b.repeat ? ` It repeats every ${b.repeat.every === 1 ? '' : `${b.repeat.every} `}${b.repeat.unit}${b.repeat.every === 1 ? '' : 's'}.` : '');
const dueText = (b: Bill, today: string) => {
  const late = Math.round((Date.parse(today) - Date.parse(b.due)) / 86_400_000);
  if (late > 0) return `${cap(b.name)} is late by ${late} ${late === 1 ? 'day' : 'days'}. It was due on ${billDay(b.due, today)}.`;
  return late === 0 ? `${cap(b.name)} is due today.` : `${cap(b.name)} is due on ${billDay(b.due, today)}.`;
};
/** The caller checks the lock first. Locked answers stay on the screen, like locked items. */
export function tellBill(b: Bill, today = todayIST()): Answer {
  const text = isPaid(b) ? `${cap(b.name)} was marked as done on ${billDay(b.lastDone!, today)}.` : dueText(b, today);
  return { kind: 'found', itemId: b.id, hush: b.level === 'locked', text };
}
/** Words too general to pick a bill by, or "water bill" would answer for any bill. */
const PLAIN = new Set(['bill', 'next bill', 'agla bill', 'recharge', 'payment', 'premium', 'बिल', 'रिचार्ज']);
const noName = (s: string) => ['', 'bill', 'next bill', 'agla bill', 'बिल', 'अगला बिल'].includes(flat(s));

function saveBill(h: Home, a: Access, m: Meaning): Answer {
  if (a.role === 'guest') return { kind: 'none', text: 'Guests can look for things but not save them.' };
  if (noName(m.item)) return { kind: 'none', text: 'Which bill is it? Say its name and date, like "Jio recharge 14 January ko khatam hoga".' };
  const bills = h.bills ?? [], asked = allNames([m.item]);
  const same = bills.filter((b) => allNames([b.name]).some((n) => asked.includes(n)));
  const old = same.find((b) => canSee(b.level, a)) ?? same[0];
  if (old && !canSee(old.level, a)) return { kind: 'locked', text: LOCKED, itemId: old.id };
  if (!isBillDate(m.due)) return { kind: 'none', text: `When is the ${m.item} due? Say it in one sentence, like "${cap(m.item)} 14 January".` };
  let b: Bill;
  if (old) {
    // Hearing only a new date keeps the old repeat. The same date again keeps the original day.
    b = Object.assign(old, { repeat: m.repeat ?? old.repeat, lastDone: null, ...(m.due === old.due ? {} : { due: m.due, day: dayOf(m.due) }) });
  } else {
    if (bills.length >= MAX_BILLS) return { kind: 'none', text: `This home already has ${MAX_BILLS} bills. Delete one first.` };
    b = { id: randomUUID(), name: m.item, due: m.due, repeat: m.repeat ?? null, level: 'family', lastDone: null, day: dayOf(m.due) };
    h.bills = [...bills, b];
  }
  return { kind: 'saved', itemId: b.id, hush: b.level === 'locked', text: `${old ? 'Updated' : 'Saved'}. ${dueText(b, todayIST())}${repeatText(b)}` };
}
function whenBill(h: Home, a: Access, m: Meaning): Answer {
  const seen = (h.bills ?? []).filter((b) => canSee(b.level, a));
  if (noName(m.item)) {
    const today = todayIST(), open = seen.filter((b) => !isPaid(b)).sort((x, y) => x.due.localeCompare(y.due));
    const late = open.filter((b) => b.due < today), next = open.find((b) => b.due >= today);
    const told = [late[0], next].filter((b): b is Bill => !!b);
    if (!told.length) return { kind: 'none', text: 'There is no unpaid bill to show you. Save one like this: "Jio recharge 14 January ko khatam hoga".' };
    const more = late.length > 1 ? ` ${late.length - 1} more ${late.length === 2 ? 'is' : 'are'} late too.` : '';
    return { kind: 'found', itemId: told[0].id, hush: told.some((b) => b.level === 'locked'), text: told.map((b) => dueText(b, today) + (b === late[0] ? more : '')).join(' ') };
  }
  // Guests must not learn that private bills exist.
  const pool = (a.role === 'guest' ? seen : h.bills ?? []).map((b) => ({ ...b, names: [] as string[] }));
  let r = findItems([m.item], pool);
  if (!r.hit && !r.maybe.length) r = findItems(m.names.filter((n) => !PLAIN.has(flat(n))), pool);
  if (r.maybe.length) return { kind: 'choose', text: 'I know more than one. Which one do you mean?', choices: r.maybe.map((b) => ({ id: b.id, name: b.name })) };
  if (!r.hit) return { kind: 'none', text: `Nobody has told me when the ${m.item} is due.` };
  return canSee(r.hit.level, a) ? tellBill(r.hit) : { kind: 'locked', text: LOCKED, itemId: r.hit.id };
}

/** Everything that changes or reveals an item goes through here, after the access check. */
export function act(h: Home, me: Member, a: Access, m: Meaning, spot: Spot = {}): Answer {
  // Bills come first: they may have no item, and an action not handled here would mark an item as missing.
  if (m.action === 'bill_save') return saveBill(h, a, m);
  if (m.action === 'bill_when') return whenBill(h, a, m);
  if (m.action === 'unknown' || !m.item) return { kind: 'none', text: 'I did not get that. Try "Where is the charger?" or "The charger is in the top drawer."' };
  if (m.action === 'save') {
    if (a.role === 'guest') return { kind: 'none', text: 'Guests can look for things but not save them.' };
    if (!m.place && !spot.placeId) return { kind: 'none', text: `Where is the ${m.item} kept? Say it in one sentence, like "${cap(m.item)} is in the top drawer."` };
    return putItem(h, me, a, { name: m.item, names: m.names, placeText: m.place, ...spot });
  }
  // Guests must not learn that private items exist.
  const pool = a.role === 'guest' ? h.items.filter((i) => canSee(i.level, a)) : h.items;
  const { hit, maybe } = findItems([m.item, ...m.names], pool);
  if (!hit && maybe.length) return { kind: 'choose', text: 'I know more than one. Which one do you mean?', choices: maybe.map((i) => ({ id: i.id, name: i.name })) };
  if (!hit) {
    if (m.action === 'lend' && a.role !== 'guest' && m.person) {
      const it: Item = { id: randomUUID(), name: m.item, names: m.names, placeId: null, placeText: '', pin: null, level: 'open', savedAt: todayIST(), savedBy: me.name, missing: false, loan: { to: m.person, since: todayIST(), due: m.due } };
      h.items.push(it); return { kind: 'saved', itemId: it.id, text: `Saved. ${loanText(it)}` };
    }
    return { kind: 'none', text: `Nobody has told me about the ${m.item} yet.` };
  }
  if (!canSee(hit.level, a)) return { kind: 'locked', text: LOCKED, itemId: hit.id };
  if (m.action === 'find') return tell(h, hit);
  if (m.action === 'who') return hit.loan ? { kind: 'found', itemId: hit.id, hush: hit.level === 'locked', text: loanText(hit) } : { ...tell(h, hit), text: `Nobody has borrowed it. ${tell(h, hit).text}` };
  if (a.role === 'guest') return { kind: 'none', text: 'Guests can look for things but not change them.' };
  if (m.action === 'lend') {
    if (!m.person) return { kind: 'none', text: `Who did you give the ${hit.name} to?` };
    hit.loan = { to: m.person, since: todayIST(), due: m.due }; return { kind: 'saved', itemId: hit.id, hush: hit.level === 'locked', text: `Saved. ${loanText(hit)}` };
  }
  if (m.action === 'returned') { hit.loan = null; return { kind: 'saved', itemId: hit.id, placeId: hit.placeId, pin: hit.pin, hush: hit.level === 'locked', text: `Noted as returned: ${hit.name}. Its usual place: ${placeOf(h, hit)}.` }; }
  hit.missing = true;
  return { kind: 'saved', itemId: hit.id, hush: hit.level === 'locked', text: `Noted: ${hit.name}, not there anymore. Tell me the new place when you find it.` };
}
