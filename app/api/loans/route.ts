import { isBillDate, todayIST } from '@/lib/dates';
import { lend } from '@/lib/act';
import { refuse } from '@/lib/brain';
import { need, ok, route, Say, str } from '@/lib/http';
import { canSee } from '@/lib/lock';
import { updateHome } from '@/lib/store';
/** Typed loans. Nothing here is sent to any AI. The same item again changes who has it and when it is due. */
export const POST = route(async (req) => {
  const w = await need({ family: true }); const b = await req.json();
  const name = str(b.name, 60), to = str(b.to, 40), since = b.since ?? todayIST(), due = b.due || null;
  if (!name && !b.id) throw new Say('Name the item.');
  if (!to) throw new Say('Say who took it.');
  const no = refuse(`${name} ${to}`); if (no) throw new Say(no);
  if (!isBillDate(since) || since > todayIST()) throw new Say('Choose the day they took it. It cannot be in the future.');
  if (due !== null && (!isBillDate(due) || due < since)) throw new Say('The return day cannot be before the day they took it.');
  const id = await updateHome(w.home.id, (h) => {
    const i = b.id ? h.items.find((x) => x.id === b.id) : null;
    if (b.id && !i) throw new Say('That item is not here anymore.', 404);
    if (i && !canSee(i.level, w.access)) throw new Say('Unlock it first.', 403);
    if (!i && h.items.length >= 500) throw new Say('This home already has 500 items.');
    const it = lend(h, w.me, w.access, i ?? name, { to, since, due });
    if (!it) throw new Say('An item with this name is already locked. Unlock it to change it.', 403);
    return it.id;
  });
  return ok({ id });
});
