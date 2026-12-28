import { refuse } from '@/lib/brain';
import { need, ok, route, Say, str } from '@/lib/http';
import { isPhone } from '@/lib/phone';
import { updateHome } from '@/lib/store';
import type { Contact } from '@/lib/types';
/** Saves the insurer's helpline or the emergency contact. It replaces the old one of that kind. */
export const POST = route(async (req) => {
  const w = await need({ family: true }); const b = await req.json();
  const kind: Contact['kind'] | null = b.kind === 'insurer' || b.kind === 'emergency' ? b.kind : null;
  const name = str(b.name, 60), phone = str(b.phone, 40);
  if (!kind) throw new Say('Choose which contact this is.');
  if (!name) throw new Say('Add a name.');
  const no = refuse(name); if (no) throw new Say(no);
  if (!isPhone(phone)) throw new Say('Add a phone number with 3 to 15 digits.');
  await updateHome(w.home.id, (h) => { h.contacts = [...(h.contacts ?? []).filter((c) => c.kind !== kind), { kind, name, phone }]; });
  return ok({ done: true });
});
