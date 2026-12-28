import { LANGS } from './langs';
import type { Lang } from './types';
import { spend } from './store';

const BASE = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
export const hasKey = () => !!process.env.SARVAM_API_KEY;
export class SarvamError extends Error {}

async function call(path: string, init: RequestInit, ms = 25_000): Promise<any> {
  if (!hasKey()) throw new SarvamError('Add SARVAM_API_KEY to use voice and photos with AI.');
  if (!(await spend())) throw new SarvamError('Today\'s AI limit for this app is used up. Typing still works.');
  const r = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(ms), headers: { ...init.headers, 'api-subscription-key': process.env.SARVAM_API_KEY! } });
  if (!r.ok) {
    console.error('sarvam', path, r.status, (await r.text()).slice(0, 300));
    throw new SarvamError(r.status === 429 ? 'Sarvam is busy. Wait a few seconds and try again.' : 'Sarvam could not answer. Try again.');
  }
  return r.json();
}
const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Saaras: speech to text. 'translit' gives Latin letters, used for the spoken safety word. */
export async function hear(audio: Blob, mode: 'codemix' | 'translit' = 'codemix'): Promise<{ text: string; lang: string | null }> {
  const f = new FormData();
  f.set('file', audio, audio.type.includes('mp4') ? 'speech.mp4' : audio.type.includes('wav') ? 'speech.wav' : 'speech.webm');
  f.set('model', 'saaras:v4'); f.set('mode', mode); f.set('language_code', 'unknown');
  const r = await call('/speech-to-text', { method: 'POST', body: f });
  return { text: String(r.transcript ?? '').trim(), lang: r.language_code ?? null };
}
/** Chat with a guaranteed JSON shape. Sarvam 105B for words, Gemma 4 for photos. */
export async function ask<T>(o: { model: 'sarvam-105b' | 'gemma4'; system: string; user: string; image?: string; name: string; schema: object }): Promise<T> {
  const content = o.image ? [{ type: 'text', text: o.user }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${o.image}` } }] : o.user;
  const r = await call('/v2/chat/completions', json({
    model: o.model, max_tokens: 2048, temperature: 0,
    messages: [{ role: 'system', content: o.system }, { role: 'user', content }],
    response_format: { type: 'json_schema', json_schema: { name: o.name, strict: true, schema: o.schema } },
  }), 40_000);
  try { return JSON.parse(r.choices[0].message.content) as T; } catch { throw new SarvamError('Sarvam gave an unclear answer. Try again.'); }
}
/** Clarifies English words that formal translation can misread (e.g. fire torch, practice drill). */
export function clarifyForTranslate(text: string): string {
  return text
    .replace(/^Look for the /i, 'Find the ')
    .replace(/\bhas the ([^.,]+)/i, 'has borrowed the $1')
    .replace(/\btorch\b/gi, 'flashlight')
    .replace(/\bdrill\b(?!\s+machine\b)/gi, 'drill machine');
}
/** Sarvam Translate: English answer to the listener's language. */
export async function translate(text: string, to: Lang): Promise<string> {
  if (to === 'en-IN') return text;
  const r = await call('/translate', json({ input: clarifyForTranslate(text), source_language_code: 'en-IN', target_language_code: to, model: 'sarvam-translate:v1' }));
  return r.translated_text || text;
}
/** Bulbul: text to speech, returned as base64 MP3. */
export async function speak(text: string, lang: Lang): Promise<string> {
  const speaker = LANGS.find((l) => l.code === lang)!.speaker;
  const r = await call('/text-to-speech', json({
    text: text.slice(0, 1500), language_code: lang, model: 'bulbul:v4-flash', speaker,
    pace: 0.95, output_audio_codec: 'mp3', speech_sample_rate: 48000, enable_preprocessing: true,
  }));
  return r.audios?.[0] ?? '';
}
