/** Loads again on every call, but only the newest call may change the screen. A slow, older reply is dropped, so it can't undo a save or show locked details again. */
export function latest<T>(get: () => Promise<T>, show: (x: T) => void, fail: (e: Error) => void): () => Promise<void> {
  let newest = 0;
  return async () => {
    const mine = ++newest;
    try { const x = await get(); if (mine === newest) show(x); } catch (e) { if (mine === newest) fail(e as Error); }
  };
}
