/** Time limits in ms. A request with several limits is tried again after each one, so only safe requests may have more than one. */
const READ = [8_000, 10_000, 12_000];
export function limits(path: string, method: string, form: boolean): number[] {
  // Reading, locking again and leaving a home do the same thing however often they are sent.
  if (method === 'GET' || (method === 'DELETE' && (path === 'unlock' || path === 'home'))) return READ;
  if (path === 'suggest' || path === 'bill-photo') return [60_000];
  if (path === 'places' && form) return [45_000];
  if (path === 'hear' || path === 'speak' || form) return [30_000];
  return [path === 'ask' ? 15_000 : 12_000];
}
/** Shown when no answer came. After a save it must not promise that nothing was saved. */
export function stuckText(path: string, method: string): string {
  if (method === 'GET' || ['unlock', 'home', 'demo', 'join', 'hear', 'speak', 'suggest', 'bill-photo'].includes(path)) return 'The connection is stuck. Wait a few seconds and try again.';
  if (path === 'ask') return 'No answer yet. Wait a few seconds and ask again. If you were saving something, check the list first.';
  return 'No answer yet, so this may not be saved. Check the list before you try again.';
}
export class Stuck extends Error {}
/** Sends one request. It gives up after the last limit, and passes every other failure on at once. */
export async function send(url: string, init: RequestInit, tries: number[]): Promise<{ ok: boolean; body: any }> {
  for (const ms of tries) {
    const c = new AbortController(); let late = false; const t = setTimeout(() => { late = true; c.abort(); }, ms);
    try {
      const r = await fetch(url, { ...init, signal: c.signal }), text = await r.text();
      try { return { ok: r.ok, body: JSON.parse(text) }; } catch { return { ok: false, body: { error: 'Something went wrong. Try again.' } }; }
    } catch (e) { if (!late) throw e; } finally { clearTimeout(t); }
  }
  throw new Stuck();
}
