import { limits, send, Stuck, stuckText } from '@/lib/patient';
/** How many requests have waited unusually long. The screen shows a line while there are any. */
let waiting = 0; const watchers = new Set<() => void>();
const wait = (n: number) => { waiting += n; watchers.forEach((f) => f()); };
export const slow = { watch: (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; }, now: () => waiting > 0 };
/** Sent when a save got no answer. The page loads the list again, to show whether it was saved. */
export const CHECK = 'kr-check';
export async function api<T = any>(path: string, method = 'GET', body?: object | FormData): Promise<T> {
  const form = body instanceof FormData, tries = limits(path, method, form); let counted = false;
  // Speech plays after the answer is already on the screen, so nobody is waiting for it.
  const t = path === 'speak' ? undefined : setTimeout(() => { counted = true; wait(1); }, Math.min(tries[0] / 3, 10_000));
  try {
    const r = await send(`/api/${path}`, { method, cache: 'no-store', headers: body && !form ? { 'Content-Type': 'application/json' } : undefined, body: form ? body : body && JSON.stringify(body) }, tries)
      .catch((e) => { if (!(e instanceof Stuck)) throw new Error('No internet. Check your connection and try again.'); if (method !== 'GET' && path !== 'speak') window.dispatchEvent(new Event(CHECK)); throw new Error(stuckText(path, method)); });
    if (!r.ok) throw new Error(r.body.error); return r.body;
  } finally { clearTimeout(t); if (counted) wait(-1); }
}
/** Redraws the photo small. This also drops its hidden location data before it leaves the phone. */
export async function shrink(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => { throw new Error('This photo type does not open here. Use a JPEG or PNG.'); });
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('This photo could not be read.'))), 'image/jpeg', 0.8));
}
/** level is how loud the voice is right now, 0 to 1, for the rings around the button. */
export type Rec = { stop: () => void; done: Promise<Blob>; level: () => number };
export async function record(maxMs = 25_000): Promise<Rec> {
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') throw new Error('This browser cannot record. Type instead.');
  const s = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => { throw new Error('Allow the microphone in your browser, or type instead.'); });
  const type = ['audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t)); const m = new MediaRecorder(s, type ? { mimeType: type } : undefined); const parts: Blob[] = [];
  // Only computers measure loudness. Phones keep the recorder to themselves, so nothing can disturb the recording.
  let level = () => 0.35, quiet = () => {};
  if (matchMedia('(hover: hover)').matches) try { const x = new AudioContext(), a = x.createAnalyser(), d = new Uint8Array(a.fftSize = 256); x.createMediaStreamSource(s).connect(a); level = () => { a.getByteTimeDomainData(d); return Math.min(1, d.reduce((top, v) => Math.max(top, Math.abs(v - 128)), 0) / 60); }; quiet = () => { x.close().catch(() => {}); }; } catch { /* The rings move without it. */ }
  const stop = () => { if (m.state !== 'inactive') m.stop(); };
  const done = new Promise<Blob>((ok) => { m.ondataavailable = (e) => parts.push(e.data); m.onstop = () => { clearTimeout(t); quiet(); s.getTracks().forEach((x) => x.stop()); ok(new Blob(parts, { type: (type ?? m.mimeType).split(';')[0] })); }; });
  m.start(); const t = setTimeout(stop, maxMs); return { stop, done, level };
}
