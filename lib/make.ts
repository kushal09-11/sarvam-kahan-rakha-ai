import { randomInt, randomUUID } from 'node:crypto';
import { hash } from './lock';
import { speechKey } from './sound';
import type { Home, Lang } from './types';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 6 }, () => ABC[randomInt(ABC.length)]).join('');
export function newHome(o: { name: string; owner: string; lang: Lang; pin: string; word: string; code6?: string; demo?: boolean }): Home {
  return {
    id: randomUUID(), code: newCode(), name: o.name, demo: !!o.demo, pinHash: hash(o.pin), wordHash: hash(speechKey(o.word)), codeHash: o.code6 ? hash(o.code6) : null,
    members: [{ id: randomUUID(), name: o.owner, lang: o.lang, role: 'owner', approved: true }],
    places: [], items: [], alerts: [], unlockFails: { count: 0, until: 0 }, joinFails: { count: 0, until: 0 },
  };
}
export const alertOwner = (h: Home, text: string) => { h.alerts.unshift({ at: new Date().toISOString(), text }); h.alerts = h.alerts.slice(0, 20); };
