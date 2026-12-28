import { need, ok, route, Say, str } from '@/lib/http';
import { checkSecret, isBlocked, noteTry } from '@/lib/lock';
import { alertOwner } from '@/lib/make';
import { hear } from '@/lib/sarvam';
import { lockNow, setUnlocked } from '@/lib/session';
import { updateHome } from '@/lib/store';
export const POST = route(async (req) => {
  const w = await need({ family: true });
  if (!w.me.approved) throw new Say('The owner has to approve this phone first.', 403);
  if (isBlocked(w.home.unlockFails)) throw new Say('Too many wrong tries. Locked for 15 minutes.', 429);
  let said: string;
  if (req.headers.get('content-type')?.includes('multipart')) {
    const f = (await req.formData()).get('audio');
    if (!(f instanceof Blob) || f.size > 3_000_000) throw new Say('Record the word again.');
    said = (await hear(f, 'translit')).text;
  } else said = str((await req.json()).word, 80);
  if (!said) throw new Say('I did not hear a word. Say it again or type it.');
  // Plain code compares the word. No AI model is asked to decide.
  const r = await updateHome(w.home.id, (h) => {
    if (isBlocked(h.unlockFails)) return 'wait';
    const good = checkSecret(h, said); h.unlockFails = noteTry(h.unlockFails, good);
    if (good) { alertOwner(h, `${w.me.name} opened the locked things.`); return 'yes'; }
    if (isBlocked(h.unlockFails)) { alertOwner(h, `5 wrong safety words from ${w.me.name}'s phone. Locked for 15 minutes.`); return 'wait'; }
    return 'no';
  });
  if (r === 'wait') throw new Say('Too many wrong tries. Locked for 15 minutes.', 429);
  if (r === 'no') throw new Say('That is not the safety word.', 403);
  await setUnlocked(w.home.id, w.me.id); return ok({ done: true });
});
export const DELETE = route(async () => { await lockNow(); return ok({ done: true }); });
