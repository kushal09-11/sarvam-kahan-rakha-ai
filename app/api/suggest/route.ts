import { suggestItems } from '@/lib/brain';
import { need, ok, route, Say } from '@/lib/http';
import { photoLevel } from '@/lib/lock';
import { allNames } from '@/lib/match';
import { getPhoto } from '@/lib/store';
export const maxDuration = 60;
export const POST = route(async (req) => {
  const w = await need({ family: true }); const { placeId } = await req.json();
  const p = w.home.places.find((x) => x.id === placeId);
  // Photos of locked places never go to AI, even when the place is unlocked right now.
  if (!p || !p.photoId || photoLevel(p, w.home.items) === 'locked') throw new Say('This photo is private, so it is not sent to AI. Tap the spot and type the name.', 403);
  const b64 = await getPhoto(p.photoId, w.home.id); if (!b64) throw new Say('The photo is missing. Take it again.', 404);
  const have = new Set(w.home.items.filter((i) => i.placeId === p.id).flatMap((i) => allNames([i.name, ...i.names])));
  return ok({ things: (await suggestItems(b64)).filter((t) => !allNames([t.item]).some((n) => have.has(n))) });
});
