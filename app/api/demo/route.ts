import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ok, route } from '@/lib/http';
import { addDays, dayOf, todayIST } from '@/lib/dates';
import { isLang } from '@/lib/langs';
import { newHome } from '@/lib/make';
import { signIn } from '@/lib/session';
import { createHome, putPhoto } from '@/lib/store';
import type { Bill, Item, Level } from '@/lib/types';
/** Every visitor gets a private copy, so judges cannot disturb each other. */
export const POST = route(async (req) => {
  // The first screen sends its language. Older callers send nothing.
  const { lang } = await req.json().catch(() => ({}));
  const h = newHome({ name: 'Sharma home', owner: 'You', lang: isLang(lang) ? lang : 'hi-IN', pin: '1234', word: 'neela hathi', code6: '246810', demo: true });
  const t = todayIST(); const ids: Record<string, string> = {};
  for (const [k, name, level] of [['almirah', 'Bedroom almirah', 'locked'], ['shelf', 'Kitchen shelf', 'open']] as [string, string, Level][]) {
    ids[k] = randomUUID(); h.places.push({ id: ids[k], name, level, photoId: randomUUID(), photoAt: addDays(t, -3) });
  }
  const add = (name: string, k: string | null, where: string, x: number, y: number, level: Level = 'open', more: Partial<Item> = {}) =>
    h.items.push({ id: randomUUID(), name, names: [], placeId: k && ids[k], placeText: where, pin: k ? { x, y } : null, level, savedAt: addDays(t, -3), savedBy: 'Papa', missing: false, loan: null, ...more });
  add('insurance card', 'almirah', 'blue file, top shelf', 33, 24, 'locked');
  add('passport', 'almirah', 'second drawer', 50, 71, 'locked');
  add('torch', 'shelf', 'top shelf, left side', 22, 28);
  add('medicines', 'shelf', 'white box, middle shelf', 72, 54);
  add('drill', null, '', 0, 0, 'open', { loan: { to: 'Verma ji', since: addDays(t, -6), due: addDays(t, 1) } });
  const bill = (name: string, inDays: number, repeat: Bill['repeat'], level: Level): Bill => {
    const due = addDays(t, inDays); return { id: randomUUID(), name, due, repeat, level, lastDone: null, day: dayOf(due) };
  };
  h.bills = [
    bill('electricity bill', 4, { every: 1, unit: 'month' }, 'family'),
    bill('mobile recharge', 9, { every: 28, unit: 'day' }, 'family'),
    bill('insurance premium', 40, { every: 1, unit: 'year' }, 'locked'),
  ];
  await createHome(h);
  for (const p of h.places) await putPhoto(p.photoId!, h.id, (await fs.readFile(path.join(process.cwd(), 'public', p.id === ids.almirah ? 'demo-almirah.jpg' : 'demo-shelf.jpg'))).toString('base64'));
  await signIn(h.id, h.members[0].id); return ok({ done: true });
});
