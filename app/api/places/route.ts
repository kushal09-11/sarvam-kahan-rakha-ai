import { randomUUID } from 'node:crypto';
import { level, need, ok, route, Say, str } from '@/lib/http';
import { refuse } from '@/lib/brain';
import { cleanJpeg } from '@/lib/jpeg';
import { canSee, photoLevel, stricter } from '@/lib/lock';
import { dropPhoto, putPhoto, updateHome } from '@/lib/store';
import { todayIST } from '@/lib/dates';
export const maxDuration = 30;
async function savePhoto(pic: FormDataEntryValue | null, homeId: string): Promise<string | null> {
  if (!(pic instanceof Blob) || !pic.size) return null;
  if (pic.size > 1_500_000) throw new Say('That photo is too large. Take it again.');
  let clean: Buffer; try { clean = cleanJpeg(Buffer.from(await pic.arrayBuffer())); } catch { throw new Say('That photo could not be read. Take it again.'); }
  const id = randomUUID(); await putPhoto(id, homeId, clean.toString('base64')); return id;
}
export const POST = route(async (req) => {
  const w = await need({ family: true }); const f = await req.formData();
  const name = str(f.get('name'), 60), lvl = level(f.get('level')), pic = f.get('photo');
  if (!name) throw new Say('Name this place, such as "Bedroom almirah".');
  const no = refuse(name); if (no) throw new Say(no);
  if (lvl === 'locked' && !w.access.approved) throw new Say('The owner has to approve this phone before it can add locked places.', 403);
  const photoId = await savePhoto(pic, w.home.id);
  const id = randomUUID();
  await updateHome(w.home.id, (h) => { if (h.places.length >= 60) throw new Say('This home already has 60 places.'); h.places.push({ id, name, level: lvl, photoId, photoAt: photoId ? todayIST() : null }); });
  return ok({ id });
});
/** A fresh photo of the same place. The old one is deleted. */
export const PATCH = route(async (req) => {
  const w = await need({ family: true }); const f = await req.formData();
  const p = w.home.places.find((x) => x.id === f.get('id'));
  if (!p || !canSee(photoLevel(p, w.home.items), w.access)) throw new Say('Unlock this place first.', 403);
  const photoId = await savePhoto(f.get('photo'), w.home.id); if (!photoId) throw new Say('Take a photo first.');
  await updateHome(w.home.id, (h) => { const x = h.places.find((y) => y.id === p.id); if (x) { x.photoId = photoId; x.photoAt = todayIST(); } });
  if (p.photoId) await dropPhoto(p.photoId, w.home.id);
  return ok({ done: true });
});
/** Removes a place and its photo. The items stay, with their place in words. */
export const DELETE = route(async (req) => {
  const w = await need({ family: true }); const { id } = await req.json();
  const p = w.home.places.find((x) => x.id === id);
  if (!p || !canSee(photoLevel(p, w.home.items), w.access)) throw new Say('Unlock this place first.', 403);
  await updateHome(w.home.id, (h) => {
    h.places = h.places.filter((x) => x.id !== p.id);
    for (const i of h.items) if (i.placeId === p.id) Object.assign(i, { placeId: null, pin: null, level: stricter(i.level, p.level), placeText: [i.placeText, p.name].filter(Boolean).join(', ') });
  });
  if (p.photoId) await dropPhoto(p.photoId, w.home.id);
  return ok({ done: true });
});
