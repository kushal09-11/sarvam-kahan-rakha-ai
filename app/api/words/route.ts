import { need, ok, route } from '@/lib/http';
import { keepWords, missing, openNames, translateWords } from '@/lib/local';
import { hasKey } from '@/lib/sarvam';
import { updateHome } from '@/lib/store';
export const maxDuration = 60;
/** Translates saved names this phone can see into its language, once. Locked things are never included. */
export const POST = route(async () => {
  const w = await need(), lang = w.me.lang, list = missing(openNames(w.home, w.access), lang, w.home.words?.[lang] ?? {});
  if (!hasKey() || !list.length) return ok({ added: 0 });
  const fresh = await translateWords(list, lang), added = Object.keys(fresh).length;
  if (added) await updateHome(w.home.id, (h) => keepWords(h, lang, fresh));
  return ok({ added });
});
