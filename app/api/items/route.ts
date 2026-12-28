import { putItem } from '@/lib/act';
import { refuse } from '@/lib/brain';
import { level, need, ok, pin, route, Say, str } from '@/lib/http';
import { canSee, photoLevel } from '@/lib/lock';
import { inLanguage } from '@/lib/local';
import { updateHome } from '@/lib/store';
/** Typed saves. Nothing here is sent to any AI, so locked things can be named privately. */
export const POST = route(async (req) => {
  const w = await need({ family: true }); const b = await req.json(); const lvl = level(b.level);
  const name = str(b.name, 60), placeText = str(b.where, 120);
  if (!name) throw new Say('Name the item.');
  const no = refuse(`${name} ${placeText}`); if (no) throw new Say(no);
  const place = b.placeId ? w.home.places.find((p) => p.id === b.placeId) : null;
  if (b.placeId && (!place || !canSee(photoLevel(place, w.home.items), w.access))) throw new Say('Unlock this place first.', 403);
  if (!place && !placeText) throw new Say('Say where it is kept.');
  if (lvl === 'locked' && !w.access.approved) throw new Say('The owner has to approve this phone before it can lock things.', 403);
  const a = await updateHome(w.home.id, (h) => { if (h.items.length >= 500) throw new Say('This home already has 500 items.'); return putItem(h, w.me, w.access, { name, names: [], placeText, placeId: place?.id, pin: pin(b.pin), level: lvl }); });
  if (a.kind === 'locked') throw new Say('An item with this name is already locked. Unlock it to change it.', 403);
  return ok({ ...a, text: (await inLanguage(a, w.me.lang, w.home, false)).text });
});
/** "Not here anymore", move the pin, mark returned, or delete. */
export const PATCH = route(async (req) => {
  const w = await need({ family: true }); const b = await req.json();
  await updateHome(w.home.id, (h) => {
    const i = h.items.find((x) => x.id === b.id); if (!i) throw new Say('That item is not here anymore.', 404);
    if (!canSee(i.level, w.access)) throw new Say('Unlock it first.', 403);
    if (b.do === 'missing') i.missing = true;
    else if (b.do === 'back') { i.missing = false; i.loan = null; }
    else if (b.do === 'pin' && i.placeId) { i.pin = pin(b.pin); i.missing = false; }
    else if (b.do === 'delete') h.items = h.items.filter((x) => x !== i);
    else throw new Say('Unknown change.');
  });
  return ok({ done: true });
});
