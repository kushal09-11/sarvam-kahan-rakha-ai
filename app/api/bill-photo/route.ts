import { readBillPhoto } from '@/lib/brain';
import { need, ok, route, Say } from '@/lib/http';
import { cleanJpeg } from '@/lib/jpeg';

export const maxDuration = 60;

/** Reads a bill photo with Gemma 4 and returns { name, due }. Saves nothing. */
export const POST = route(async (req) => {
  await need({ family: true });
  const pic = (await req.formData()).get('photo');
  if (!(pic instanceof Blob) || !pic.size) throw new Say('Take a photo of the bill first.');
  if (pic.size > 1_500_000) throw new Say('That photo is too large. Take it again.');
  let clean: Buffer;
  try { clean = cleanJpeg(Buffer.from(await pic.arrayBuffer())); }
  catch { throw new Say('That photo could not be read. Take it again.'); }
  return ok(await readBillPhoto(clean.toString('base64')));
});
