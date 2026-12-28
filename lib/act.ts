import { randomUUID } from 'node:crypto';
import type { Meaning } from './brain';
import { canSee, stricter } from './lock';
import { allNames, findItems } from './match';
import { nice, todayIST } from './dates';
import type { Access, Home, Item, Level, Member, Pin } from './types';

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

/** Everything that changes or reveals an item goes through here, after the access check. */
export function act(h: Home, me: Member, a: Access, m: Meaning, spot: Spot = {}): Answer {
  // Bills come first: they may have no item, and an action not handled here would mark an item as missing.
  if (m.action === 'bill_save' || m.action === 'bill_when') return { kind: 'info', text: 'Bills are coming soon.' };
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
  return { kind: 'saved', itemId: hit.id, text: `Noted: ${hit.name}, not there anymore. Tell me the new place when you find it.` };
}
