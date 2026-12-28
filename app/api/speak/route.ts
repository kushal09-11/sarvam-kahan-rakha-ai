import { need, ok, route, Say, str } from '@/lib/http';
import { isLang } from '@/lib/langs';
import { speak } from '@/lib/sarvam';
export const POST = route(async (req) => {
  await need(); const b = await req.json(); const t = str(b.text, 600);
  if (!t || !isLang(b.lang)) throw new Say('Nothing to say.');
  return ok({ mp3: await speak(t, b.lang) });
});
