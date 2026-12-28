import { need, ok, route, Say } from '@/lib/http';
import { updateHome } from '@/lib/store';
export const PATCH = route(async (req) => {
  const w = await need({ owner: true }); const b = await req.json();
  await updateHome(w.home.id, (h) => {
    const m = h.members.find((x) => x.id === b.id);
    if (!m || m.role === 'owner') throw new Say('That phone is not in this home.');
    if (b.remove) h.members = h.members.filter((x) => x !== m);
    else if (m.role === 'guest') throw new Say('Guests cannot open locked things. Ask them to join with the family PIN.');
    else m.approved = !!b.approved;
  });
  return ok({ done: true });
});
