import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Home } from './types';

const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_KEY;
const DIR = path.join(process.cwd(), '.data');
type Row = { id: string; code: string; version: number; data: any };

// Supabase's newer sb_secret_ keys go in the apikey header only. The older service_role key needs both.
const AUTH: Record<string, string> = KEY?.startsWith('sb_') ? { apikey: KEY } : { apikey: KEY ?? '', Authorization: `Bearer ${KEY}` };
const TRIES = 20;

async function sb(q: string, init: RequestInit = {}): Promise<any[]> {
  const r = await fetch(`${URL_}/rest/v1/${q}`, { ...init, cache: 'no-store', headers: { ...AUTH, 'Content-Type': 'application/json', Prefer: 'return=representation', ...init.headers } });
  if (!r.ok) throw new Error(`database ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
const online = () => !!(URL_ && KEY);
function local() { if (process.env.VERCEL) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY in Vercel.'); }
const safe = (id: string) => { if (!/^[\w:-]{1,60}$/.test(id)) throw new Error('bad id'); return id; };
const file = (id: string) => path.join(DIR, `${safe(id).replace(/:/g, '_')}.json`);

async function read(id: string): Promise<Row | null> {
  if (online()) return (await sb(`homes?id=eq.${encodeURIComponent(safe(id))}`))[0] ?? null;
  local();
  try { return JSON.parse(await fs.readFile(file(id), 'utf8')); } catch { return null; }
}
async function insert(row: Row) {
  if (online()) { await sb('homes', { method: 'POST', body: JSON.stringify(row) }); return; }
  local(); await fs.mkdir(DIR, { recursive: true }); await fs.writeFile(file(row.id), JSON.stringify(row));
}
let queue: Promise<unknown> = Promise.resolve();
/** Reads, changes and saves one row. Two phones saving together never overwrite each other. */
async function change<T>(id: string, fn: (d: any) => T): Promise<T> {
  if (online()) {
    for (let i = 0; i < TRIES; i++) {
      // A random wait stops phones that clashed from clashing again in step.
      if (i) await new Promise((r) => setTimeout(r, Math.random() * Math.min(100 * i, 400)));
      const row = await read(id); if (!row) throw new Error('not found');
      const out = fn(row.data);
      const done = await sb(`homes?id=eq.${encodeURIComponent(id)}&version=eq.${row.version}`, { method: 'PATCH', body: JSON.stringify({ data: row.data, version: row.version + 1 }) });
      if (done.length) return out;
    }
    throw new Error('Too many changes at once. Try again.');
  }
  const run = queue.then(async () => {
    const row = await read(id); if (!row) throw new Error('not found');
    const out = fn(row.data); row.version++;
    await fs.writeFile(file(id) + '.tmp', JSON.stringify(row));
    // Windows refuses the rename while another request is reading the file, so wait a moment and try again.
    for (let i = 0; ; i++) try { await fs.rename(file(id) + '.tmp', file(id)); break; } catch (e) { if (i === 20) throw e; await new Promise((r) => setTimeout(r, 15)); }
    return out;
  });
  queue = run.catch(() => {});
  return run;
}
export const createHome = (h: Home) => insert({ id: h.id, code: h.code, version: 0, data: h });
export const getHome = async (id: string): Promise<Home | null> => (await read(id))?.data ?? null;
export const updateHome = <T>(id: string, fn: (h: Home) => T) => change<T>(id, fn);
export async function homeByCode(code: string): Promise<Home | null> {
  if (!/^[A-Z0-9]{6}$/.test(code)) return null;
  if (online()) return (await sb(`homes?code=eq.${code}`))[0]?.data ?? null;
  local();
  for (const f of await fs.readdir(DIR).catch(() => [] as string[])) if (f.endsWith('.json') && !f.startsWith('photo')) {
    const r = JSON.parse(await fs.readFile(path.join(DIR, f), 'utf8')); if (r.code === code) return r.data;
  }
  return null;
}
export async function putPhoto(id: string, homeId: string, b64: string) {
  if (online()) { await sb('photos', { method: 'POST', body: JSON.stringify({ id: safe(id), home_id: homeId, b64 }) }); return; }
  local(); await fs.mkdir(DIR, { recursive: true }); await fs.writeFile(path.join(DIR, `photo_${safe(id)}`), JSON.stringify({ homeId, b64 }));
}
export async function getPhoto(id: string, homeId: string): Promise<string | null> {
  if (online()) return (await sb(`photos?id=eq.${encodeURIComponent(safe(id))}&home_id=eq.${encodeURIComponent(homeId)}`))[0]?.b64 ?? null;
  local();
  try { const p = JSON.parse(await fs.readFile(path.join(DIR, `photo_${safe(id)}`), 'utf8')); return p.homeId === homeId ? p.b64 : null; } catch { return null; }
}
export async function dropPhoto(id: string, homeId: string) {
  if (online()) { await sb(`photos?id=eq.${encodeURIComponent(safe(id))}&home_id=eq.${encodeURIComponent(homeId)}`, { method: 'DELETE' }); return; }
  await fs.rm(path.join(DIR, `photo_${safe(id)}`), { force: true });
}
/** Counts one Sarvam call against today's limit. */
export async function spend(): Promise<boolean> {
  const max = Number(process.env.MAX_SARVAM_CALLS_PER_DAY || 600);
  const id = `usage:${new Date().toISOString().slice(0, 10)}`;
  if (!(await read(id))) await insert({ id, code: id, version: 0, data: { n: 0 } }).catch(() => {});
  return change(id, (d) => ++d.n <= max);
}
