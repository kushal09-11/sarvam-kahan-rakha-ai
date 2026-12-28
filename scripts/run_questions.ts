import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { addDays, nice, todayIST } from '../lib/dates';

type Question = {
  id: string;
  lang: string;
  category: 'find' | 'locked' | 'who' | 'bill' | 'bill_locked' | 'missing';
  question: string;
  expected: { kind: 'found' | 'locked' | 'none'; label: string; mustInclude: string[] };
};

type Row = {
  id: string;
  lang: string;
  category: string;
  question: string;
  expected: string;
  actualKind: string;
  english: string;
  local: string;
  ms: number;
  ok: boolean;
  inventedPlace: boolean;
  leak: boolean;
  reason?: string;
};

class Session {
  private cookies = new Map<string, string>();
  constructor(public base: string) {}
  private absorb(headers: Headers) {
    const list = typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : (headers.get('set-cookie') ? [headers.get('set-cookie')!] : []);
    for (const raw of list) {
      const pair = raw.split(';', 1)[0];
      const eq = pair.indexOf('=');
      if (eq <= 0) continue;
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (!val || /max-age=0/i.test(raw)) this.cookies.delete(name);
      else this.cookies.set(name, val);
    }
  }
  async req(method: string, route: string, body?: unknown) {
    const headers: Record<string, string> = {};
    const ck = [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    if (ck) headers.cookie = ck;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const r = await fetch(this.base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    this.absorb(r.headers);
    const text = await r.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* ignore */ }
    return { status: r.status, text, json };
  }
}

const PLACE_CLAIM = /\b(top shelf|middle shelf|bottom shelf|second drawer|blue file|kitchen shelf|bedroom almirah|drawer|almirah|cupboard|cabinet|wardrobe|white box|left side|look for the)\b/i;

async function main() {
  const arg = process.argv[2]?.trim();
  if (!arg || !/^https?:\/\//i.test(arg)) {
    console.error('Usage: npx tsx scripts/run_questions.ts <https://your-app-url> [out-json-path]');
    process.exit(1);
  }
  const base = arg.replace(/\/+$/, '');
  const outPath = process.argv[3] || path.join(process.cwd(), '.data', 'questions_results.json');
  const qs = JSON.parse(readFileSync(path.join(process.cwd(), 'tests', 'questions', 'questions.json'), 'utf8')) as Question[];

  const s = new Session(base);
  const demo = await s.req('POST', '/api/demo');
  if (demo.status !== 200) throw new Error(`POST /api/demo failed: ${demo.status} ${demo.text}`);

  const today = todayIST();
  const lockedBillDateIso = addDays(today, 40);
  const lockedBillDateNice = nice(lockedBillDateIso);
  const secrets = ['second drawer', 'blue file', 'bedroom almirah', lockedBillDateIso, lockedBillDateNice.toLowerCase()];

  const rows: Row[] = [];
  for (const q of qs) {
    const t0 = performance.now();
    let res: { status: number; text: string; json: any };
    try {
      res = await s.req('POST', '/api/ask', { text: q.question, lang: q.lang });
    } catch (e) {
      rows.push({
        id: q.id, lang: q.lang, category: q.category, question: q.question, expected: q.expected.label,
        actualKind: 'error', english: e instanceof Error ? e.message : String(e), local: '',
        ms: Math.round(performance.now() - t0), ok: false, inventedPlace: false, leak: false, reason: 'network error',
      });
      console.log(`FAIL | ${q.id} | network error`);
      continue;
    }
    const ms = Math.round(performance.now() - t0);
    const actualKind = String(res.json?.kind ?? `http_${res.status}`);
    const english = String(res.json?.english ?? res.json?.error ?? '');
    const local = String(res.json?.text ?? '');
    const engLow = english.toLowerCase();
    const locLow = local.toLowerCase();

    const leak = (q.expected.kind === 'locked')
      && secrets.some((sec) => engLow.includes(sec) || locLow.includes(sec));

    const inventedPlace = (q.expected.kind === 'none') && (
      actualKind === 'found'
      || actualKind === 'saved'
      || !!res.json?.placeId
      || (PLACE_CLAIM.test(english) && !/nobody has told me/i.test(english))
    );

    const missingParts = q.expected.mustInclude.filter((pat) => !new RegExp(pat, 'i').test(english));
    const kindOk = actualKind === q.expected.kind;
    const ok = res.status === 200 && kindOk && missingParts.length === 0 && !inventedPlace && !leak;
    const reasons: string[] = [];
    if (res.status !== 200) reasons.push(`http ${res.status}`);
    if (!kindOk) reasons.push(`kind=${actualKind} expected=${q.expected.kind}`);
    if (missingParts.length) reasons.push(`missing=${missingParts.join(',')}`);
    if (inventedPlace) reasons.push('INVENTED PLACE');
    if (leak) reasons.push('LOCK LEAK');

    rows.push({
      id: q.id, lang: q.lang, category: q.category, question: q.question, expected: q.expected.label,
      actualKind, english, local, ms, ok, inventedPlace, leak, reason: reasons.join('; ') || undefined,
    });
    const tag = inventedPlace || leak ? 'SERIOUS' : (ok ? 'PASS' : 'FAIL');
    console.log(`${tag.padEnd(7)} | ${q.id} | ${String(ms).padStart(4)}ms | ${ok ? english : `${reasons.join('; ')} | got=${english}`}`);
  }

  const passed = rows.filter((r) => r.ok).length;
  const invented = rows.filter((r) => r.inventedPlace).length;
  const leaks = rows.filter((r) => r.leak).length;
  const times = rows.map((r) => r.ms).sort((a, b) => a - b);
  const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  const p50 = times[Math.floor(times.length * 0.5)];
  const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];

  const byLang: Record<string, { pass: number; total: number; invented: number; leaks: number }> = {};
  for (const r of rows) {
    byLang[r.lang] ??= { pass: 0, total: 0, invented: 0, leaks: 0 };
    byLang[r.lang].total++;
    if (r.ok) byLang[r.lang].pass++;
    if (r.inventedPlace) byLang[r.lang].invented++;
    if (r.leak) byLang[r.lang].leaks++;
  }

  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify({
    date: today, base, total: rows.length, passed, failed: rows.length - passed,
    inventedPlaces: invented, lockLeaks: leaks, latencyMs: { avg, p50, p95, max: times[times.length - 1] },
    byLang, rows,
  }, null, 2));

  console.log(`\nTarget: ${base}`);
  console.log(`Score: ${passed}/${rows.length} passed, ${rows.length - passed} failed`);
  console.log(`Invented places (serious): ${invented}`);
  console.log(`Lock leaks (serious): ${leaks}`);
  console.log(`Latency ms: avg=${avg}, p50=${p50}, p95=${p95}, max=${times[times.length - 1]}`);
  console.log('By language:');
  for (const [lang, st] of Object.entries(byLang)) {
    console.log(`  ${lang}: ${st.pass}/${st.total} (invented=${st.invented}, leaks=${st.leaks})`);
  }
  console.log(`Saved full JSON to ${outPath}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
