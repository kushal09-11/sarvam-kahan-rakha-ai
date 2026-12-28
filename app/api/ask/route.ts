import { act, tell, tellBill, type Answer } from '@/lib/act';
import { refuse, understand } from '@/lib/brain';
import { need, ok, pin, route, Say, str } from '@/lib/http';
import { isLang } from '@/lib/langs';
import { canSee, photoLevel } from '@/lib/lock';
import { hasKey, translate } from '@/lib/sarvam';
import { updateHome } from '@/lib/store';
import type { Lang } from '@/lib/types';
export const POST = route(async (req) => {
  const w = await need(); const b = await req.json(); const lang: Lang = isLang(b.lang) ? b.lang : w.me.lang;
  let a: Answer;
  if (b.itemId) {
    const i = w.home.items.find((x) => x.id === b.itemId) ?? (w.home.bills ?? []).find((x) => x.id === b.itemId);
    if (!i || (w.me.role === 'guest' && !canSee(i.level, w.access))) throw new Say('That item is not here anymore.', 404);
    a = canSee(i.level, w.access) ? ('due' in i ? tellBill(i) : tell(w.home, i)) : { kind: 'locked', itemId: i.id, text: 'This is locked. Say or type the safety word.' };
  } else {
    const text = str(b.text, 400); if (!text) throw new Say('Say or type something first.');
    const no = refuse(text);
    const place = b.placeId ? w.home.places.find((p) => p.id === b.placeId) : null;
    if (b.placeId && (!place || !canSee(photoLevel(place, w.home.items), w.access))) throw new Say('Unlock this place first.', 403);
    if (no) a = { kind: 'info', text: no };
    else {
      let m = await understand(text);
      // A tap plus one word is enough: "torch" while pointing at a shelf means it is kept there.
      if (place && m.action === 'unknown' && text.split(/\s+/).length <= 4) m = { ...m, action: 'save', item: text, names: [text] };
      a = await updateHome(w.home.id, (h) => act(h, w.me, w.access, m, place ? { placeId: place.id, pin: pin(b.pin) } : {}));
    }
  }
  let local = a.text;
  if (hasKey() && !a.hush) local = await translate(a.text, lang).catch(() => a.text);
  return ok({ ...a, english: a.text, text: local, lang: local === a.text ? 'en-IN' : lang });
});
