import { randomUUID } from 'node:crypto';
import { ok, route, Say, str } from '@/lib/http';
import { isBlocked, matches, noteTry } from '@/lib/lock';
import { isLang } from '@/lib/langs';
import { alertOwner } from '@/lib/make';
import { signIn } from '@/lib/session';
import { homeByCode, updateHome } from '@/lib/store';
export const POST = route(async (req) => {
  const b = await req.json(); const name = str(b.name, 30), pin = str(b.pin, 6);
  const home = await homeByCode(str(b.code, 6).toUpperCase());
  if (!name) throw new Say('Add your name.');
  if (!home) throw new Say('No home has that code. Check it with the owner.');
  const r = await updateHome(home.id, (h) => {
    if (pin) {
      if (isBlocked(h.joinFails)) return { wait: true };
      const good = matches(pin, h.pinHash); h.joinFails = noteTry(h.joinFails, good);
      if (!good) { if (isBlocked(h.joinFails)) { alertOwner(h, `Someone calling themselves ${name} entered the wrong family PIN 5 times.`); return { wait: true }; } return { bad: true }; }
    }
    if (h.members.length >= 25) return { full: true };
    const m = { id: randomUUID(), name, lang: isLang(b.lang) ? b.lang : 'hi-IN' as const, role: pin ? 'family' as const : 'guest' as const, approved: false };
    h.members.push(m); alertOwner(h, `${name} joined as ${pin ? 'family' : 'a guest'}.`); return { id: m.id };
  });
  if ('wait' in r) throw new Say('Too many wrong PINs. Try again in 15 minutes.', 429);
  if ('bad' in r) throw new Say('That family PIN is not right.', 403);
  if ('full' in r) throw new Say('This home already has 25 phones.');
  await signIn(home.id, r.id!); return ok({ done: true });
});
