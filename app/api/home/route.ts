import { need, ok, route, Say, str } from '@/lib/http';
import { viewFor, weakWord } from '@/lib/lock';
import { isLang } from '@/lib/langs';
import { newHome } from '@/lib/make';
import { signIn, signOut, who } from '@/lib/session';
import { missing, openNames, remembered } from '@/lib/local';
import { hasKey } from '@/lib/sarvam';
import { createHome, updateHome } from '@/lib/store';
/** What this phone may see right now. */
export const GET = route(async () => {
  const w = await who(); if (!w) return ok({ home: null });
  const { home: h, me, access, until } = w, owner = me.role === 'owner';
  const names = openNames(h, access), words = remembered(h, me.lang, names);
  return ok({ words, untranslated: hasKey() ? missing(names, me.lang, words).length : 0, ai: hasKey(), home: { name: h.name, code: owner ? h.code : null, demo: h.demo }, me, until, ...viewFor(h, access), contacts: me.role === 'guest' ? [] : h.contacts ?? [],
    members: owner ? h.members : [], alerts: owner ? h.alerts : [] });
});
export const POST = route(async (req) => {
  const b = await req.json();
  const name = str(b.name, 40), owner = str(b.owner, 30), pin = str(b.pin, 6), word = str(b.word, 60), code6 = str(b.code6, 6);
  if (!name || !owner) throw new Say('Add a home name and your name.');
  if (!/^\d{4,6}$/.test(pin)) throw new Say('The family PIN needs 4 to 6 digits.');
  const weak = weakWord(word); if (weak) throw new Say(weak);
  if (code6 && !/^\d{6}$/.test(code6)) throw new Say('The backup code needs exactly 6 digits.');
  const h = newHome({ name, owner, lang: isLang(b.lang) ? b.lang : 'hi-IN', pin, word, code6 });
  await createHome(h); await signIn(h.id, h.members[0].id); return ok({ done: true });
});
export const PATCH = route(async (req) => {
  const w = await need(); const b = await req.json();
  if (!isLang(b.lang)) throw new Say('Choose a language from the list.');
  await updateHome(w.home.id, (h) => { h.members.find((m) => m.id === w.me.id)!.lang = b.lang; }); return ok({ done: true });
});
export const DELETE = route(async () => { await signOut(); return ok({ done: true }); });
