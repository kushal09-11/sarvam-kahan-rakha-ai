import { NextResponse } from 'next/server';
import { SarvamError } from './sarvam';
import { who, type Who } from './session';
export class Say extends Error { constructor(msg: string, public status = 400) { super(msg); } }
/** Browsers send "null" as the origin for sandboxed pages, which is not a URL. */
export const sameSite = (from: string, host: string | null) => { try { return new URL(from).host === host; } catch { return false; } };
export const ok = (o: object) => NextResponse.json(o, { headers: { 'Cache-Control': 'no-store' } });
type Ctx = { params: Promise<Record<string, string>> };
/** Turns errors into short messages and hides technical details. */
export const route = (fn: (req: Request, p: Record<string, string>) => Promise<Response>) => async (req: Request, ctx: Ctx) => {
  try {
    const from = req.headers.get('origin');
    if (req.method !== 'GET' && from && !sameSite(from, req.headers.get('host'))) throw new Say('Open the app directly and try again.', 403);
    return await fn(req, (await ctx?.params) ?? {});
  } catch (e) {
    if (e instanceof Say) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof SarvamError) return NextResponse.json({ error: e.message }, { status: 503 });
    console.error(e);
    return NextResponse.json({ error: 'Something went wrong on our side. Try again.' }, { status: 500 });
  }
};
export async function need(o: { family?: boolean; owner?: boolean } = {}): Promise<Who> {
  const w = await who(); if (!w) throw new Say('Open your home first.', 401);
  if (o.owner && w.me.role !== 'owner') throw new Say('Only the owner can do this.', 403);
  if (o.family && w.me.role === 'guest') throw new Say('Guests can look but not change things.', 403);
  return w;
}
export const str = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const level = (v: unknown) => (v === 'family' || v === 'locked' ? v : 'open');
export function pin(v: any) { return v && Number.isFinite(v.x) && Number.isFinite(v.y) ? { x: Math.min(100, Math.max(0, v.x)), y: Math.min(100, Math.max(0, v.y)) } : null; }
