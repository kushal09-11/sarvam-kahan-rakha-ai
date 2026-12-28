import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { latin, speechKey } from './sound';
import type { Access, Bill, Fails, Home, Item, Level, Place } from './types';

export const MAX_TRIES = 5;
export const LOCK_MS = 15 * 60_000;
export const UNLOCK_MS = 5 * 60_000;

/** The first key this app used. Homes made with it still open. "Neela Haathi", "neelaa hathi" and "nila hati" give one key, so speech spelling does not matter. */
export function soundKey(s: string): string {
  return s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, (m) => (/[\u0300-\u036f]/.test(m) ? '' : m))
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '')
    .replace(/ee|ii|ea/g, 'i').replace(/oo|uu/g, 'u').replace(/aa+/g, 'a')
    .replace(/w/g, 'v').replace(/z/g, 'j').replace(/([bcdgjkpt])h/g, '$1').replace(/(.)\1+/g, '$1');
}
export function hash(secret: string): string {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(secret, salt, 32).toString('hex')}`;
}
export function matches(secret: string, stored: string | null): boolean {
  if (!stored || !secret) return false;
  const [salt, want] = stored.split(':');
  return timingSafeEqual(scryptSync(secret, Buffer.from(salt, 'hex'), 32), Buffer.from(want, 'hex'));
}
/** Returns a reason when the word is too easy, or null when it is fine. */
export function weakWord(w: string): string | null {
  if (w.trim().split(/\s+/).length < 2) return 'Use at least two words, such as an animal and a colour.';
  // Counted word by word, so "നീല ആന" is not shortened where the words meet.
  if (w.trim().split(/\s+/).map((x) => soundKey(latin(x))).join('').length < 7 || speechKey(w).length < 4) return 'Use a slightly longer safety word.';
  return null;
}
export const checkSecret = (home: Home, said: string) =>
  matches(speechKey(said), home.wordHash) || matches(soundKey(said), home.wordHash) || (/^\d{6}$/.test(said.trim()) && matches(said.trim(), home.codeHash));

export function noteTry(f: Fails, ok: boolean, now = Date.now()): Fails {
  if (ok) return { count: 0, until: 0 };
  const count = f.count + 1;
  return count >= MAX_TRIES ? { count: 0, until: now + LOCK_MS } : { count, until: f.until };
}
export const isBlocked = (f: Fails, now = Date.now()) => f.until > now;

export function canSee(level: Level, a: Access): boolean {
  if (level === 'open') return true;
  if (a.role === 'guest') return false;
  return level === 'family' ? true : a.approved && a.unlocked;
}
const ORDER: Level[] = ['open', 'family', 'locked'];
export const stricter = (a: Level, b: Level): Level => (ORDER.indexOf(a) > ORDER.indexOf(b) ? a : b);
/** A photo is as private as the most private thing kept in it. */
export function photoLevel(place: Place, items: Item[]): Level {
  return items.filter((i) => i.placeId === place.id).map((i) => i.level).reduce(stricter, place.level);
}
/** The only shape that leaves the server. Locked details are removed here, not hidden in the browser. */
export type SeenItem = (Item & { hidden: false }) | { id: string; name: string; level: Level; hidden: true };
export type SeenBill = (Bill & { hidden: false }) | { id: string; name: string; level: Level; hidden: true };
export function viewFor(home: Home, a: Access) {
  const items = home.items.flatMap((i): SeenItem[] => {
    if (canSee(i.level, a)) return [{ ...i, hidden: false as const }];
    if (a.role === 'guest') return [];
    return [{ id: i.id, name: i.name, level: i.level, hidden: true as const }];
  });
  const bills = (home.bills ?? []).flatMap((b): SeenBill[] => {
    if (canSee(b.level, a)) return [{ ...b, hidden: false as const }];
    if (a.role === 'guest') return [];
    return [{ id: b.id, name: b.name, level: b.level, hidden: true as const }];
  });
  const places = home.places.flatMap((p) => {
    if (!canSee(p.level, a)) return a.role === 'guest' ? [] : [{ id: p.id, name: 'Locked place', level: p.level, photo: null, photoAt: null, photoLocked: true, noAi: true }];
    const lvl = photoLevel(p, home.items);
    const ok = canSee(lvl, a);
    return [{ id: p.id, name: p.name, level: p.level, photo: ok ? p.photoId : null, photoAt: ok ? p.photoAt : null, photoLocked: !!p.photoId && !ok, noAi: lvl === 'locked' }];
  });
  return { items, bills, places };
}
