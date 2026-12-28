import { need, ok, route, Say } from '@/lib/http';
import { hear } from '@/lib/sarvam';
export const POST = route(async (req) => {
  await need(); const f = (await req.formData()).get('audio');
  if (!(f instanceof Blob) || !f.size || f.size > 3_000_000) throw new Say('Record again, in under 25 seconds.');
  const r = await hear(f); if (!r.text) throw new Say('I did not hear anything. Hold the phone closer and try again.');
  return ok(r);
});
