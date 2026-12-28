export type Level = 'open' | 'family' | 'locked';
export type Role = 'owner' | 'family' | 'guest';
export type Lang = 'en-IN'|'hi-IN'|'bn-IN'|'gu-IN'|'kn-IN'|'ml-IN'|'mr-IN'|'od-IN'|'pa-IN'|'ta-IN'|'te-IN';
export type Pin = { x: number; y: number };
export type Member = { id: string; name: string; lang: Lang; role: Role; approved: boolean };
export type Place = { id: string; name: string; level: Level; photoId: string | null; photoAt: string | null };
export type Loan = { to: string; since: string; due: string | null };
export type Item = {
  id: string; name: string; names: string[]; placeId: string | null; placeText: string;
  pin: Pin | null; level: Level; savedAt: string; savedBy: string; missing: boolean; loan: Loan | null;
};
export type Repeat = { every: number; unit: 'day' | 'month' | 'year' };
/** due and lastDone are YYYY-MM-DD. day is the original day of the month, so a bill due on the 31st does not drift to the 28th. */
export type Bill = { id: string; name: string; due: string; repeat: Repeat | null; level: Level; lastDone: string | null; day?: number };
/** ID papers that count for Ghar Score. */
export const PAPERS = ['passport', 'aadhaar card', 'pan card', 'voter id', 'driving licence', 'ration card'];
export type Contact = { kind: 'insurer' | 'emergency'; name: string; phone: string };
export type Fails = { count: number; until: number };
export type Home = {
  id: string; code: string; name: string; pinHash: string; wordHash: string; codeHash: string | null;
  demo: boolean; members: Member[]; places: Place[]; items: Item[];
  alerts: { at: string; text: string }[]; unlockFails: Fails; joinFails: Fails;
  /** Homes saved earlier don't have these. Read them as home.bills ?? [] and home.contacts ?? []. */
  bills?: Bill[]; contacts?: Contact[];
  /** Remembered translations of saved names, by language. Never holds a locked name. */
  words?: Partial<Record<Lang, Record<string, string>>>;
};
/** What the current phone is allowed to do. */
export type Access = { role: Role; approved: boolean; unlocked: boolean };
