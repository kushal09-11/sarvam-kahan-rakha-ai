import { randomUUID } from 'node:crypto';
import { isPaid, MAX_BILLS } from '@/lib/act';
import { refuse } from '@/lib/brain';
import { dayOf, isBillDate, nextDue, todayIST } from '@/lib/dates';
import { need, ok, route, Say, str } from '@/lib/http';
import { canSee } from '@/lib/lock';
import { updateHome } from '@/lib/store';
import type { Access, Bill, Home, Level, Repeat } from '@/lib/types';

function repeatOf(v: any): Repeat | null {
  if (v === null || v === undefined) return null;
  if (!Number.isInteger(v.every) || v.every < 1 || v.every > 365 || !['day', 'month', 'year'].includes(v.unit)) throw new Say('Choose how often it repeats, from 1 to 365.');
  return { every: v.every, unit: v.unit };
}
/** Checks a whole bill from the form. A missing level is refused, so a slip can never open a locked bill. */
function readBill(b: any, a: Access): Pick<Bill, 'name' | 'due' | 'repeat' | 'level'> {
  const name = str(b.name, 60); if (!name) throw new Say('Name the bill.');
  const no = refuse(name); if (no) throw new Say(no);
  if (!isBillDate(b.due)) throw new Say('Choose a real date for the bill.');
  if (!['open', 'family', 'locked'].includes(b.level)) throw new Say('Choose who can see this bill.');
  if (b.level === 'locked' && !a.approved) throw new Say('The owner has to approve this phone before it can lock bills.', 403);
  return { name, due: b.due, repeat: repeatOf(b.repeat), level: b.level as Level };
}
function find(h: Home, id: unknown, a: Access): Bill {
  const x = (h.bills ?? []).find((y) => y.id === id); if (!x) throw new Say('That bill is not here anymore.', 404);
  if (!canSee(x.level, a)) throw new Say('Unlock it first.', 403);
  return x;
}
export const POST = route(async (req) => {
  const w = await need({ family: true }); const v = readBill(await req.json(), w.access); const id = randomUUID();
  await updateHome(w.home.id, (h) => {
    const bills = h.bills ?? []; if (bills.length >= MAX_BILLS) throw new Say(`This home already has ${MAX_BILLS} bills.`);
    h.bills = [...bills, { id, ...v, lastDone: null, day: dayOf(v.due) }];
  });
  return ok({ id });
});
/** Marks a bill as done, or edits all of it. */
export const PATCH = route(async (req) => {
  const w = await need({ family: true }); const b = await req.json();
  if (b.do !== undefined && b.do !== 'done') throw new Say('Unknown change.');
  const v = b.do ? null : readBill(b, w.access);
  await updateHome(w.home.id, (h) => {
    const x = find(h, b.id, w.access), today = todayIST();
    if (v) {
      // A new date is a new bill to pay. The same date keeps its original day, such as the 31st.
      const moved = v.due !== x.due; Object.assign(x, v, moved ? { day: dayOf(v.due), lastDone: null } : {}); return;
    }
    // Two quick taps, or two phones, must not skip a period.
    if (isPaid(x) || x.lastDone === today) return;
    x.due = nextDue(x, today); x.lastDone = today;
  });
  return ok({ done: true });
});
export const DELETE = route(async (req) => {
  const w = await need({ family: true }); const { id } = await req.json();
  await updateHome(w.home.id, (h) => { const x = find(h, id, w.access); h.bills = h.bills!.filter((y) => y !== x); });
  return ok({ done: true });
});
