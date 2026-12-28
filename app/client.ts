export async function api<T = any>(path: string, method = 'GET', body?: object | FormData): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, { method, cache: 'no-store', headers: body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined, body: body instanceof FormData ? body : body && JSON.stringify(body) }); }
  catch { throw new Error('No internet. Check your connection and try again.'); }
  const j = await r.json().catch(() => ({ error: 'Something went wrong. Try again.' }));
  if (!r.ok) throw new Error(j.error); return j;
}
/** Redraws the photo small. This also drops its hidden location data before it leaves the phone. */
export async function shrink(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => { throw new Error('This photo type does not open here. Use a JPEG or PNG.'); });
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('This photo could not be read.'))), 'image/jpeg', 0.8));
}
export type Rec = { stop: () => void; done: Promise<Blob> };
export async function record(maxMs = 25_000): Promise<Rec> {
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') throw new Error('This browser cannot record. Type instead.');
  const s = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => { throw new Error('Allow the microphone in your browser, or type instead.'); });
  const type = ['audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t)); const m = new MediaRecorder(s, type ? { mimeType: type } : undefined); const parts: Blob[] = [];
  const stop = () => { if (m.state !== 'inactive') m.stop(); };
  const done = new Promise<Blob>((ok) => { m.ondataavailable = (e) => parts.push(e.data); m.onstop = () => { clearTimeout(t); s.getTracks().forEach((x) => x.stop()); ok(new Blob(parts, { type: (type ?? m.mimeType).split(';')[0] })); }; });
  m.start(); const t = setTimeout(stop, maxMs); return { stop, done };
}
export const day = (iso: string) => new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
