import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!existsSync(envPath)) return;
  for (const raw of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) process.env[key] = val;
  }
}

function redact(text: string): string {
  const key = process.env.SARVAM_API_KEY;
  if (key && key.length >= 6) return text.split(key).join('[REDACTED]');
  return text;
}

const SAMPLE_TEXT: Record<string, string> = {
  'hi-IN': 'चार्जर बेडरूम की दूसरी दराज में रखा है।',
  'en-IN': 'The charger is in the second drawer of the bedroom cupboard.',
  'bn-IN': 'চার্জারটা শোবার ঘরের দ্বিতীয় ড্রয়ারে রাখা আছে।',
  'gu-IN': 'ચાર્જર બેડરૂમના બીજા ખાનામાં મૂકેલું છે.',
  'kn-IN': 'ಚಾರ್ಜರ್ ಬೆಡ್‌ರೂಮ್‌ನ ಎರಡನೇ ಡ್ರಾಯರ್‌ನಲ್ಲಿದೆ.',
  'ml-IN': 'ചാർജർ ബെഡ്റൂമിലെ രണ്ടാമത്തെ ഡ്രോയറിലാണ് വെച്ചിരിക്കുന്നത്.',
  'mr-IN': 'चार्जर बेडरूमच्या दुसऱ्या खणात ठेवला आहे.',
  'od-IN': 'ଚାର୍ଜର ଶୋଇବା ଘରର ଦ୍ୱିତୀୟ ଡ୍ରୟରରେ ରଖାଯାଇଛି।',
  'pa-IN': 'ਚਾਰਜਰ ਬੈੱਡਰੂਮ ਦੇ ਦੂਜੇ ਦਰਾਜ਼ ਵਿੱਚ ਰੱਖਿਆ ਹੈ।',
  'ta-IN': 'சார்ஜர் படுக்கையறையின் இரண்டாவது டிராயரில் உள்ளது.',
  'te-IN': 'ఛార్జర్ పడకగదిలోని రెండవ డ్రాయర్‌లో ఉంది.',
};

async function main() {
  loadEnvLocal();
  if (!process.env.SARVAM_API_KEY) {
    console.error('SARVAM_API_KEY is missing in .env.local. Add it yourself and re-run.');
    process.exit(1);
  }

  const { LANGS } = await import('../lib/langs');
  const { speak } = await import('../lib/sarvam');

  // .data is already in .gitignore so sample audio never enters Git.
  const outDir = path.join(process.cwd(), '.data', 'voices');
  mkdirSync(outDir, { recursive: true });

  const results: { code: string; speaker: string; file?: string; bytes?: number; ms: number; ok: boolean; error?: string }[] = [];
  let failed = 0;

  for (let i = 0; i < LANGS.length; i++) {
    const lang = LANGS[i];
    const text = SAMPLE_TEXT[lang.code];
    const fileName = `${String(i + 1).padStart(2, '0')}_${lang.code}_${lang.speaker}.mp3`;
    const captured: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      captured.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    };
    const t0 = performance.now();
    try {
      const b64 = await speak(text, lang.code);
      if (!b64) throw new Error('Empty audio returned');
      const buf = Buffer.from(b64, 'base64');
      writeFileSync(path.join(outDir, fileName), buf);
      const ms = Math.round(performance.now() - t0);
      console.log(`PASS | ${lang.code} | ${lang.speaker} | ${ms}ms | ${buf.length} bytes -> .data/voices/${fileName}`);
      results.push({ code: lang.code, speaker: lang.speaker, file: fileName, bytes: buf.length, ms, ok: true });
    } catch (e) {
      failed++;
      const ms = Math.round(performance.now() - t0);
      const msg = redact((e instanceof Error ? e.message : String(e)) + (captured.length ? ` | detail: ${captured.join(' ; ')}` : ''));
      console.log(`FAIL | ${lang.code} | ${lang.speaker} | ${ms}ms | ${msg}`);
      results.push({ code: lang.code, speaker: lang.speaker, ms, ok: false, error: msg });
    } finally {
      console.error = origError;
    }
  }

  writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(results, null, 2));
  console.log(`\nSummary: ${LANGS.length - failed}/${LANGS.length} voices saved in .data/voices/`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(redact(err instanceof Error ? err.message : String(err)));
  process.exit(1);
});
