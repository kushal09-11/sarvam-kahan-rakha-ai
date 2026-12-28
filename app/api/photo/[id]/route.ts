import { need, route, Say } from '@/lib/http';
import { canSee, photoLevel } from '@/lib/lock';
import { getPhoto } from '@/lib/store';
export const GET = route(async (_req, { id }) => {
  const w = await need(); const p = w.home.places.find((x) => x.photoId === id);
  if (!p || !canSee(photoLevel(p, w.home.items), w.access)) throw new Say('This photo is locked.', 403);
  const b = await getPhoto(id, w.home.id); if (!b) throw new Say('Photo not found.', 404);
  return new Response(new Uint8Array(Buffer.from(b, 'base64')), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } });
});
