import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { getHome } from './store';
import { UNLOCK_MS } from './lock';
import type { Access, Home, Member } from './types';

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('Set SESSION_SECRET.');
  return 'dev-only-secret';
}
const sig = (s: string) => createHmac('sha256', secret()).update(s).digest('base64url');
export const seal = (o: object) => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return `${b}.${sig(b)}`; };
export function open<T>(v?: string): T | null {
  const [b, s] = (v ?? '').split('.'); if (!b || !s) return null;
  const w = sig(b); if (w.length !== s.length || !timingSafeEqual(Buffer.from(w), Buffer.from(s))) return null;
  return JSON.parse(Buffer.from(b, 'base64url').toString()) as T;
}
const opts = (age: number) => ({ httpOnly: true, sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' && !process.env.ALLOW_HTTP, path: '/', maxAge: age });
export async function signIn(homeId: string, memberId: string) { const c = await cookies(); c.set('kr_s', seal({ h: homeId, m: memberId }), opts(60 * 86_400)); c.delete('kr_u'); }
export async function setUnlocked(homeId: string, memberId: string) { (await cookies()).set('kr_u', seal({ h: homeId, m: memberId, x: Date.now() + UNLOCK_MS }), opts(UNLOCK_MS / 1000)); }
export async function lockNow() { (await cookies()).delete('kr_u'); }
export async function signOut() { const c = await cookies(); c.delete('kr_s'); c.delete('kr_u'); }

export type Who = { home: Home; me: Member; access: Access; until: number };
export async function who(): Promise<Who | null> {
  const c = await cookies();
  const s = open<{ h: string; m: string }>(c.get('kr_s')?.value); if (!s) return null;
  const home = await getHome(s.h); const me = home?.members.find((m) => m.id === s.m); if (!home || !me) return null;
  const u = open<{ h: string; m: string; x: number }>(c.get('kr_u')?.value);
  const unlocked = !!u && u.h === s.h && u.m === s.m && u.x > Date.now();
  return { home, me, access: { role: me.role, approved: me.approved, unlocked }, until: unlocked ? u!.x : 0 };
}
