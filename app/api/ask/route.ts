import { act, locked, tell, tellBill, type Answer } from '@/lib/act';
import { refuse, understand } from '@/lib/brain';
import { dueFrom } from '@/lib/dates';
import { need, ok, pin, route, Say, str } from '@/lib/http';
import { isLang } from '@/lib/langs';
import { inLanguage, keepWords } from '@/lib/local';
import { canSee, photoLevel } from '@/lib/lock';
import { updateHome } from '@/lib/store';
import type { Key } from '@/lib/i18n/keys';
import type { Lang } from '@/lib/types';
export const POST = route(async (req) => {
  const w = await need(); const b = await req.json(); const lang: Lang = isLang(b.lang) ? b.lang : w.me.lang;
  let a: Answer;
  if (b.itemId) {
    const i = w.home.items.find((x) => x.id === b.itemId) ?? (w.home.bills ?? []).find((x) => x.id === b.itemId);
    if (!i || (w.me.role === 'guest' && !canSee(i.level, w.access))) throw new Say('That item is not here anymore.', 404);
    a = canSee(i.level, w.access) ? ('due' in i ? tellBill(i) : tell(w.home, i)) : locked(i.id);
  } else {
    const text = str(b.text, 400); if (!text) throw new Say('Say or type something first.');
    const no = refuse(text);
    const place = b.placeId ? w.home.places.find((p) => p.id === b.placeId) : null;
    if (b.placeId && (!place || !canSee(photoLevel(place, w.home.items), w.access))) throw new Say('Unlock this place first.', 403);
    if (no) a = { kind: 'info', text: no, say: [[no as Key]] };
    else {
      let m = await understand(text);
      // The model often drops "for 5 days", so plain code reads it, as it does for bill dates.
      if (m.action === 'lend') m = { ...m, due: dueFrom(text) ?? m.due };
      // A tap plus one word is enough: "torch" while pointing at a shelf means it is kept there.
      if (place && m.action === 'unknown' && text.split(/\s+/).length <= 4) m = { ...m, action: 'save', item: text, names: [text] };
      a = await updateHome(w.home.id, (h) => act(h, w.me, w.access, m, place ? { placeId: place.id, pin: pin(b.pin) } : {}, text));
    }
  }
  const r = await inLanguage(a, lang, w.home);
  if (Object.keys(r.fresh).length) await updateHome(w.home.id, (h) => keepWords(h, lang, r.fresh));
  return ok({ ...a, english: a.text, text: r.text, lang: r.lang });
});
