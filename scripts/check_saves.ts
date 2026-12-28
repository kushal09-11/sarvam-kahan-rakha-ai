/**
 * Checks lib/store.ts against the database in .env.local. Run: npx tsx scripts/check_saves.ts
 * It makes 10 saves to one test home at the same time and checks that none is lost.
 * It never prints a key, and it deletes its test home at the end.
 */
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { newHome } from '../lib/make';

const SAVES = 10, ROUNDS = 3;
let failed = 0;
function check(name: string, good: boolean, more = '') {
  if (!good) failed++;
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${more ? ` (${more})` : ''}`);
}

async function main() {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY are not both set in .env.local.');
  // The store reads its settings when it loads, so it has to load after them.
  const { createHome, dropPhoto, getHome, getPhoto, homeByCode, putPhoto, updateHome } = await import('../lib/store');
  const raw = (q: string, method = 'GET', body?: object) => fetch(`${url}/rest/v1/${q}`, {
    method, body: body && JSON.stringify(body),
    headers: { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', Prefer: 'return=representation' },
  });

  const home = newHome({ name: 'Save test', owner: 'Test', lang: 'en-IN', pin: '1234', word: 'neela hathi' });
  const row = `homes?id=eq.${home.id}`;
  try {
    await createHome(home);
    check('a new home can be read back', (await getHome(home.id))?.name === 'Save test');
    check('a home is found by its code', (await homeByCode(home.code))?.id === home.id);

    for (let round = 1; round <= ROUNDS; round++) {
      const names = Array.from({ length: SAVES }, (_, i) => `round ${round} alert ${i}`);
      const start = Date.now();
      const done = await Promise.allSettled(names.map((text) => updateHome(home.id, (h) => { h.alerts.push({ at: '', text }); })));
      const ms = Date.now() - start;
      const errors = done.flatMap((d) => (d.status === 'rejected' ? [String(d.reason?.message ?? d.reason)] : []));
      const kept = (await getHome(home.id))!.alerts.map((a) => a.text);
      const lost = names.filter((n) => !kept.includes(n)).length, twice = kept.length - new Set(kept).size;
      check(`round ${round}: ${SAVES} saves at once`, !lost && !twice && !errors.length,
        `${lost} lost, ${twice} saved twice, ${ms} ms${errors.length ? `, ${errors.length} refused: ${errors[0]}` : ''}`);
    }

    const stale = await raw(`${row}&version=eq.0`, 'PATCH', { version: 1 });
    const changed = await stale.json();
    check('a save with an old version changes nothing', stale.ok && Array.isArray(changed) && !changed.length, `status ${stale.status}`);

    const photo = randomUUID();
    await putPhoto(photo, home.id, 'dGVzdA==');
    check('a photo can be read back', (await getPhoto(photo, home.id)) === 'dGVzdA==');
    check('another home cannot read it', (await getPhoto(photo, randomUUID())) === null);
    await dropPhoto(photo, home.id);
    check('a deleted photo is gone', (await getPhoto(photo, home.id)) === null);
  } finally {
    // Deleting the home also deletes its photos.
    const r = await raw(row, 'DELETE');
    check('the test home is deleted', r.ok && (await getHome(home.id)) === null, `status ${r.status}`);
  }
}
main().catch((e) => { failed++; console.error('FAIL ', e instanceof Error ? e.message : e, e?.cause?.code ?? ''); })
  .finally(() => { console.log(failed ? `${failed} failed` : 'All passed'); process.exitCode = failed ? 1 : 0; });
