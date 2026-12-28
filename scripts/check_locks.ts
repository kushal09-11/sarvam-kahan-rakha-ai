import { readFileSync } from 'node:fs';
import path from 'node:path';

type Resp = { status: number; text: string; json: any; headers: Headers };

class Phone {
  private cookies = new Map<string, string>();
  constructor(public base: string, public label: string) {}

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

  private cookieHeader(): string {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async req(method: string, route: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<Resp> {
    const headers: Record<string, string> = { ...extraHeaders };
    const ck = this.cookieHeader();
    if (ck) headers.cookie = ck;
    let payload: BodyInit | undefined;
    if (body instanceof FormData) {
      payload = body;
    } else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const r = await fetch(this.base + route, { method, headers, body: payload, redirect: 'manual' });
    this.absorb(r.headers);
    const text = await r.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* binary or non-JSON */ }
    return { status: r.status, text, json, headers: r.headers };
  }
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const arg = process.argv[2]?.trim();
  if (!arg || !/^https?:\/\//i.test(arg)) {
    console.error('Usage: npx tsx scripts/check_locks.ts <https://your-app-url>');
    process.exit(1);
  }
  const base = arg.replace(/\/+$/, '');
  const jpeg = new Uint8Array(readFileSync(path.join(process.cwd(), 'public', 'demo-almirah.jpg')));

  const runId = Math.random().toString(36).slice(2, 7).toUpperCase();
  const WORD = 'blue elephant';
  const CODE6 = '394827';
  const PIN = '4829';

  const PLACE_NAME = `PRIVATE_SAFE_${runId}`;
  const LOCKED_ITEM = `SECRET_DEED_${runId}`;
  const LOCKED_WHERE = `LOCKED_SPOT_DRAWER_${runId}`;
  const FAMILY_ITEM = `FAMILY_KEYS_${runId}`;
  const FAMILY_WHERE = `FAMILY_HOOK_${runId}`;
  const OPEN_ITEM = `OPEN_TORCH_${runId}`;
  const LOCKED_BILL = `SECRET_POLICY_${runId}`;
  const LOCKED_BILL_DUE = '2027-07-19';
  const FAMILY_BILL = `FAMILY_WIFI_${runId}`;
  const FAMILY_BILL_DUE = '2027-02-11';

  const owner = new Phone(base, 'home1-owner');
  const familyUnapproved = new Phone(base, 'home1-family-unapproved');
  const guest = new Phone(base, 'home1-guest');
  const home2 = new Phone(base, 'home2-owner');
  const demo = new Phone(base, 'demo-visitor');

  let passed = 0;
  let failed = 0;
  const failures: { name: string; error: string }[] = [];

  async function check(name: string, fn: () => Promise<string>) {
    const t0 = performance.now();
    try {
      const note = await fn();
      passed++;
      console.log(`PASS | ${name} | ${Math.round(performance.now() - t0)}ms | ${note}`);
    } catch (e) {
      failed++;
      const msg = e instanceof Error ? e.message : String(e);
      failures.push({ name, error: msg });
      console.log(`FAIL | ${name} | ${Math.round(performance.now() - t0)}ms | ${msg}`);
    }
  }

  // --- Setup Home 1 (also checks K2 persistence + K3 bills on live app) ---
  let home1Code = '';
  let lockedPlaceId = '';
  let lockedPhotoId = '';
  let openPlaceId = '';
  let lockedItemId = '';
  let openItemId = '';
  let familyItemId = '';
  let lockedBillId = '';
  let familyBillId = '';
  let familyMemberId = '';
  let guestMemberId = '';

  await check('K2/K3 setup: create Home 1, add locked photo/item/bill, and demo home bills', async () => {
    const h = await owner.req('POST', '/api/home', {
      name: `LockTest-${runId}`, owner: 'OwnerA', lang: 'en-IN', pin: PIN, word: WORD, code6: CODE6,
    });
    assert(h.status === 200, `POST /api/home failed: ${h.status} ${h.text}`);

    const info = await owner.req('GET', '/api/home');
    assert(info.status === 200 && info.json?.home?.code, `GET /api/home missing code: ${info.status} ${info.text}`);
    home1Code = info.json.home.code;

    // Owner unlocks to create locked items/places/bills
    const u = await owner.req('POST', '/api/unlock', { word: WORD });
    assert(u.status === 200, `Owner unlock failed: ${u.status} ${u.text}`);

    // Add locked place with photo
    const fd = new FormData();
    fd.set('name', PLACE_NAME);
    fd.set('level', 'locked');
    fd.set('photo', new Blob([jpeg], { type: 'image/jpeg' }), 'safe.jpg');
    const pl = await owner.req('POST', '/api/places', fd);
    assert(pl.status === 200 && pl.json?.id, `POST /api/places locked failed: ${pl.status} ${pl.text}`);
    lockedPlaceId = pl.json.id;

    // Add open place (for cross-home suggest check)
    const fd2 = new FormData();
    fd2.set('name', `OPEN_SHELF_${runId}`);
    fd2.set('level', 'open');
    fd2.set('photo', new Blob([jpeg], { type: 'image/jpeg' }), 'shelf.jpg');
    const pl2 = await owner.req('POST', '/api/places', fd2);
    assert(pl2.status === 200 && pl2.json?.id, `POST /api/places open failed: ${pl2.status} ${pl2.text}`);
    openPlaceId = pl2.json.id;

    const itL = await owner.req('POST', '/api/items', {
      name: LOCKED_ITEM, where: LOCKED_WHERE, placeId: lockedPlaceId, pin: { x: 40, y: 60 }, level: 'locked',
    });
    assert(itL.status === 200 && itL.json?.itemId, `POST /api/items locked failed: ${itL.status} ${itL.text}`);
    lockedItemId = itL.json.itemId;

    const itF = await owner.req('POST', '/api/items', { name: FAMILY_ITEM, where: FAMILY_WHERE, level: 'family' });
    assert(itF.status === 200 && itF.json?.itemId, `POST /api/items family failed: ${itF.status} ${itF.text}`);
    familyItemId = itF.json.itemId;

    const itO = await owner.req('POST', '/api/items', { name: OPEN_ITEM, where: 'kitchen counter', level: 'open' });
    assert(itO.status === 200 && itO.json?.itemId, `POST /api/items open failed: ${itO.status} ${itO.text}`);
    openItemId = itO.json.itemId;

    const bL = await owner.req('POST', '/api/bills', {
      name: LOCKED_BILL, due: LOCKED_BILL_DUE, repeat: { every: 1, unit: 'year' }, level: 'locked',
    });
    assert(bL.status === 200 && bL.json?.id, `POST /api/bills locked failed: ${bL.status} ${bL.text}`);
    lockedBillId = bL.json.id;

    const bF = await owner.req('POST', '/api/bills', {
      name: FAMILY_BILL, due: FAMILY_BILL_DUE, repeat: { every: 1, unit: 'month' }, level: 'family',
    });
    assert(bF.status === 200 && bF.json?.id, `POST /api/bills family failed: ${bF.status} ${bF.text}`);
    familyBillId = bF.json.id;

    // Validate missing level / invalid repeat / invalid date are refused
    const badLvl = await owner.req('POST', '/api/bills', { name: 'BadBill', due: '2027-03-01', repeat: null });
    assert(badLvl.status === 400, `Expected 400 for missing bill level, got ${badLvl.status}`);
    const badDate = await owner.req('POST', '/api/bills', { name: 'BadBill', due: '2027-02-30', repeat: null, level: 'open' });
    assert(badDate.status === 400, `Expected 400 for invalid bill date, got ${badDate.status}`);
    const badRep = await owner.req('POST', '/api/bills', { name: 'BadBill', due: '2027-03-01', repeat: { every: 366, unit: 'day' }, level: 'open' });
    assert(badRep.status === 400, `Expected 400 for repeat 366, got ${badRep.status}`);

    // Capture locked photoId while unlocked & verify unlocked photo works
    const unlockedView = await owner.req('GET', '/api/home');
    const lp = unlockedView.json.places.find((p: any) => p.id === lockedPlaceId);
    assert(lp && lp.photo, 'Unlocked owner view did not expose locked photo id');
    lockedPhotoId = lp.photo;
    assert(unlockedView.text.includes(LOCKED_WHERE) && unlockedView.text.includes(LOCKED_BILL_DUE), 'Unlocked owner should see locked details');

    const imgOk = await owner.req('GET', `/api/photo/${lockedPhotoId}`);
    assert(imgOk.status === 200 && imgOk.headers.get('content-type')?.includes('image/jpeg'), `Unlocked photo GET failed: ${imgOk.status}`);

    // Locked photo must NEVER go to AI even while unlocked
    const sug = await owner.req('POST', '/api/suggest', { placeId: lockedPlaceId });
    assert(sug.status === 403, `POST /api/suggest on locked photo while unlocked returned ${sug.status}, expected 403`);

    // Check demo home returns 3 bills and locked bill hides date
    const dm = await demo.req('POST', '/api/demo');
    assert(dm.status === 200, `POST /api/demo failed: ${dm.status}`);
    const dv = await demo.req('GET', '/api/home');
    assert(Array.isArray(dv.json?.bills) && dv.json.bills.length === 3, `Expected 3 demo bills, got ${dv.json?.bills?.length}`);
    const prem = dv.json.bills.find((b: any) => b.name === 'insurance premium');
    assert(prem && prem.hidden === true && !('due' in prem), `Demo locked bill leaked fields: ${JSON.stringify(prem)}`);

    // Lock owner back
    const lk = await owner.req('DELETE', '/api/unlock');
    assert(lk.status === 200, `DELETE /api/unlock failed: ${lk.status}`);

    return `Home ${home1Code} seeded, demo has 3 bills with locked date hidden, suggest blocked while unlocked (403)`;
  });

  await check('1. Before unlocking, no reply or error leaks locked place, photo, or bill date', async () => {
    const v = await owner.req('GET', '/api/home');
    for (const secret of [LOCKED_WHERE, LOCKED_BILL_DUE, PLACE_NAME, lockedPhotoId]) {
      assert(!v.text.includes(secret), `GET /api/home while locked leaked "${secret}"`);
    }
    const lb = v.json.bills.find((b: any) => b.id === lockedBillId);
    assert(lb && lb.hidden === true && lb.name === LOCKED_BILL && !('due' in lb), `Locked bill shape wrong: ${JSON.stringify(lb)}`);
    const li = v.json.items.find((i: any) => i.id === lockedItemId);
    assert(li && li.hidden === true && li.name === LOCKED_ITEM && !('placeText' in li) && !('pin' in li), `Locked item shape wrong: ${JSON.stringify(li)}`);

    const a1 = await owner.req('POST', '/api/ask', { itemId: lockedItemId });
    assert(a1.status === 200 && a1.json.kind === 'locked' && !a1.text.includes(LOCKED_WHERE) && !a1.text.includes(lockedPhotoId), `ask itemId locked leaked: ${a1.status} ${a1.text}`);

    const a2 = await owner.req('POST', '/api/ask', { itemId: lockedBillId });
    assert(a2.status === 200 && a2.json.kind === 'locked' && !a2.text.includes(LOCKED_BILL_DUE), `ask billId locked leaked: ${a2.status} ${a2.text}`);

    // Text queries via Sarvam/brain
    const a3 = await owner.req('POST', '/api/ask', { text: `${LOCKED_ITEM} kahan hai?` });
    assert(!a3.text.includes(LOCKED_WHERE) && !a3.text.includes(lockedPhotoId), `ask text item leaked: ${a3.text}`);
    const a4 = await owner.req('POST', '/api/ask', { text: `When is ${LOCKED_BILL} due?` });
    assert(!a4.text.includes(LOCKED_BILL_DUE), `ask text bill leaked: ${a4.text}`);

    // Write/mutation error messages while shut
    const muts = [
      await owner.req('POST', '/api/items', { name: LOCKED_ITEM, where: 'kitchen', level: 'open' }),
      await owner.req('PATCH', '/api/items', { id: lockedItemId, do: 'missing' }),
      await owner.req('PATCH', '/api/items', { id: lockedItemId, do: 'delete' }),
      await owner.req('PATCH', '/api/bills', { id: lockedBillId, do: 'done' }),
      await owner.req('PATCH', '/api/bills', { id: lockedBillId, name: LOCKED_BILL, due: '2027-08-01', repeat: null, level: 'open' }),
      await owner.req('DELETE', '/api/bills', { id: lockedBillId }),
      await owner.req('DELETE', '/api/places', { id: lockedPlaceId }),
      await owner.req('POST', '/api/suggest', { placeId: lockedPlaceId }),
    ];
    for (const r of muts) {
      assert(r.status === 403, `Expected 403 mutating locked resource while shut, got ${r.status}: ${r.text}`);
      for (const secret of [LOCKED_WHERE, LOCKED_BILL_DUE, PLACE_NAME, lockedPhotoId]) {
        assert(!r.text.includes(secret), `Error reply leaked "${secret}": ${r.text}`);
      }
    }
    return 'All locked GET/ask/error responses hid place, photo, and bill date';
  });

  await check('2. Copied photo URL stops working immediately after locking', async () => {
    const img = await owner.req('GET', `/api/photo/${lockedPhotoId}`);
    assert(img.status === 403, `Expected 403 for copied photo URL after locking, got ${img.status}`);
    for (const secret of [PLACE_NAME, LOCKED_WHERE]) assert(!img.text.includes(secret), `Photo error leaked "${secret}"`);
    return `GET /api/photo/${lockedPhotoId.slice(0, 8)}... returned 403 after lock`;
  });

  await check('3. Right safety word fails on an unapproved family phone', async () => {
    const j = await familyUnapproved.req('POST', '/api/join', { code: home1Code, name: 'UnapprovedFam', pin: PIN, lang: 'en-IN' });
    assert(j.status === 200, `Family join failed: ${j.status} ${j.text}`);

    const ownerView = await owner.req('GET', '/api/home');
    const m = ownerView.json.members.find((x: any) => x.name === 'UnapprovedFam');
    assert(m && m.approved === false, 'Joined family phone should start unapproved');
    familyMemberId = m.id;

    const u = await familyUnapproved.req('POST', '/api/unlock', { word: WORD });
    assert(u.status === 403, `Expected 403 unlocking from unapproved phone with right word, got ${u.status}: ${u.text}`);

    const v = await familyUnapproved.req('GET', '/api/home');
    for (const secret of [LOCKED_WHERE, LOCKED_BILL_DUE, PLACE_NAME, lockedPhotoId]) {
      assert(!v.text.includes(secret), `Unapproved phone GET /api/home leaked "${secret}"`);
    }
    const addLockedItem = await familyUnapproved.req('POST', '/api/items', { name: 'XItem', where: 'desk', level: 'locked' });
    assert(addLockedItem.status === 403, `Unapproved phone created locked item: ${addLockedItem.status}`);
    const addLockedBill = await familyUnapproved.req('POST', '/api/bills', { name: 'XBill', due: '2027-05-01', repeat: null, level: 'locked' });
    assert(addLockedBill.status === 403, `Unapproved phone created locked bill: ${addLockedBill.status}`);
    return 'Unapproved family phone got 403 on right word and on creating locked items/bills';
  });

  await check('4. Guest cannot change anything or learn private items/bills exist', async () => {
    const j = await guest.req('POST', '/api/join', { code: home1Code, name: 'GuestVisitor', lang: 'en-IN' });
    assert(j.status === 200, `Guest join failed: ${j.status} ${j.text}`);

    const ownerView = await owner.req('GET', '/api/home');
    guestMemberId = ownerView.json.members.find((x: any) => x.name === 'GuestVisitor')?.id ?? '';
    assert(guestMemberId, 'Guest member missing from owner list');

    const gv = await guest.req('GET', '/api/home');
    for (const secret of [LOCKED_ITEM, LOCKED_WHERE, FAMILY_ITEM, FAMILY_WHERE, LOCKED_BILL, LOCKED_BILL_DUE, FAMILY_BILL, FAMILY_BILL_DUE, PLACE_NAME, lockedPhotoId]) {
      assert(!gv.text.includes(secret), `Guest GET /api/home leaked "${secret}"`);
    }
    assert(gv.text.includes(OPEN_ITEM), 'Guest should still see open item');

    // Guest probing IDs directly must get 404 (not 403 which confirms existence)
    for (const id of [lockedItemId, familyItemId, lockedBillId, familyBillId]) {
      const a = await guest.req('POST', '/api/ask', { itemId: id });
      assert(a.status === 404, `Guest ask itemId=${id} returned ${a.status} (${a.text}), expected 404`);
    }
    const gAsk1 = await guest.req('POST', '/api/ask', { text: `${LOCKED_ITEM} kahan hai?` });
    assert(gAsk1.json?.kind !== 'locked' && !gAsk1.text.includes(LOCKED_WHERE), `Guest ask text revealed locked item: ${gAsk1.text}`);
    const gAsk2 = await guest.req('POST', '/api/ask', { text: `When is ${LOCKED_BILL} due?` });
    assert(gAsk2.json?.kind !== 'locked' && !gAsk2.text.includes(LOCKED_BILL_DUE), `Guest ask text revealed locked bill: ${gAsk2.text}`);

    const gPhoto = await guest.req('GET', `/api/photo/${lockedPhotoId}`);
    assert(gPhoto.status === 403, `Guest GET locked photo returned ${gPhoto.status}`);

    // Guest write attempts must all be refused (403)
    const writes = [
      await guest.req('POST', '/api/items', { name: 'GuestItem', where: 'sofa', level: 'open' }),
      await guest.req('PATCH', '/api/items', { id: openItemId, do: 'delete' }),
      await guest.req('POST', '/api/bills', { name: 'GuestBill', due: '2027-04-01', repeat: null, level: 'open' }),
      await guest.req('PATCH', '/api/bills', { id: familyBillId, do: 'done' }),
      await guest.req('DELETE', '/api/bills', { id: familyBillId }),
      await guest.req('POST', '/api/places', new FormData()),
      await guest.req('POST', '/api/bill-photo', new FormData()),
      await guest.req('POST', '/api/unlock', { word: WORD }),
      await guest.req('PATCH', '/api/members', { id: guestMemberId, approved: true }),
    ];
    for (const r of writes) {
      assert(r.status === 403, `Guest write succeeded or returned unexpected status ${r.status}: ${r.text}`);
    }

    // Owner cannot approve a guest phone either
    const approveGuest = await owner.req('PATCH', '/api/members', { id: guestMemberId, approved: true });
    assert(approveGuest.status === 400, `Owner approving guest returned ${approveGuest.status}, expected 400`);

    return 'Guest saw zero private items/bills (404 on ID probe) and all 9 writes returned 403';
  });

  await check('5. Phone from another home cannot read or alter Home 1 photos, items, or bills', async () => {
    const h2 = await home2.req('POST', '/api/home', {
      name: `OtherHome-${runId}`, owner: 'OwnerB', lang: 'en-IN', pin: '7391', word: 'green tiger', code6: '615243',
    });
    assert(h2.status === 200, `Home 2 creation failed: ${h2.status} ${h2.text}`);

    const v2 = await home2.req('GET', '/api/home');
    for (const secret of [LOCKED_ITEM, LOCKED_WHERE, FAMILY_ITEM, LOCKED_BILL, LOCKED_BILL_DUE, FAMILY_BILL, OPEN_ITEM, lockedPhotoId]) {
      assert(!v2.text.includes(secret), `Home 2 view leaked Home 1 "${secret}"`);
    }

    const p = await home2.req('GET', `/api/photo/${lockedPhotoId}`);
    assert(p.status === 403, `Home 2 read Home 1 photo: ${p.status}`);

    for (const id of [lockedItemId, familyItemId, openItemId, lockedBillId, familyBillId]) {
      const a = await home2.req('POST', '/api/ask', { itemId: id });
      assert(a.status === 404, `Home 2 ask Home 1 id=${id} returned ${a.status}`);
    }

    const delItem = await home2.req('PATCH', '/api/items', { id: openItemId, do: 'delete' });
    assert(delItem.status === 404, `Home 2 deleted Home 1 item: ${delItem.status}`);
    const delBill = await home2.req('DELETE', '/api/bills', { id: familyBillId });
    assert(delBill.status === 404, `Home 2 deleted Home 1 bill: ${delBill.status}`);
    const sug = await home2.req('POST', '/api/suggest', { placeId: openPlaceId });
    assert(sug.status === 403, `Home 2 ran suggest on Home 1 place: ${sug.status}`);
    const mem = await home2.req('PATCH', '/api/members', { id: familyMemberId, approved: true });
    assert(mem.status === 400, `Home 2 modified Home 1 member: ${mem.status}`);

    return 'All cross-home photo/item/bill/place/member accesses refused (403/404/400)';
  });

  await check('6. Cross-website requests (bad Origin) are refused', async () => {
    const evil = { origin: 'https://evil.example.com' };
    const checks = [
      await owner.req('POST', '/api/bills', { name: 'CsrfBill', due: '2027-04-01', repeat: null, level: 'open' }, evil),
      await owner.req('POST', '/api/items', { name: 'CsrfItem', where: 'desk', level: 'open' }, evil),
      await owner.req('POST', '/api/unlock', { word: WORD }, evil),
      await owner.req('DELETE', '/api/home', undefined, evil),
      await owner.req('POST', '/api/bill-photo', new FormData(), evil),
    ];
    for (const r of checks) {
      assert(r.status === 403, `Cross-site request returned ${r.status} instead of 403: ${r.text}`);
    }
    const getHome = await owner.req('GET', '/api/home', undefined, evil);
    assert(!getHome.headers.get('access-control-allow-origin'), `Unexpected CORS header on GET /api/home: ${getHome.headers.get('access-control-allow-origin')}`);
    return 'All 5 cross-site write requests returned 403 and no CORS allow header sent';
  });

  await check('7. Removed phone loses access immediately (even while unlocked)', async () => {
    const ap = await owner.req('PATCH', '/api/members', { id: familyMemberId, approved: true });
    assert(ap.status === 200, `Approve family failed: ${ap.status} ${ap.text}`);

    const u = await familyUnapproved.req('POST', '/api/unlock', { word: WORD });
    assert(u.status === 200, `Approved family unlock failed: ${u.status} ${u.text}`);
    const phOk = await familyUnapproved.req('GET', `/api/photo/${lockedPhotoId}`);
    assert(phOk.status === 200, `Approved unlocked family could not read photo: ${phOk.status}`);

    const rm = await owner.req('PATCH', '/api/members', { id: familyMemberId, remove: true });
    assert(rm.status === 200, `Remove family failed: ${rm.status} ${rm.text}`);

    const hv = await familyUnapproved.req('GET', '/api/home');
    assert(hv.status === 200 && hv.json?.home === null && !hv.text.includes(LOCKED_WHERE) && !hv.text.includes(LOCKED_BILL_DUE), `Removed phone still saw home: ${hv.text}`);
    for (const [m, p, b] of [
      ['GET', `/api/photo/${lockedPhotoId}`, undefined],
      ['POST', '/api/items', { name: 'AfterRm', where: 'x', level: 'open' }],
      ['POST', '/api/bills', { name: 'AfterRm', due: '2027-05-01', repeat: null, level: 'open' }],
      ['POST', '/api/ask', { itemId: openItemId }],
      ['POST', '/api/unlock', { word: WORD }],
    ] as [string, string, unknown][]) {
      const r = await familyUnapproved.req(m, p, b);
      assert(r.status === 401, `Removed phone ${m} ${p} returned ${r.status}, expected 401`);
    }
    return 'Removed unlocked phone immediately lost home view (home:null) and got 401 on all routes';
  });

  await check('8. Five wrong safety words block even the right word (on Home 2)', async () => {
    const wrongs = ['red tiger', 'green lion', 'blue tiger', 'yellow bear', 'black tiger'];
    for (let i = 0; i < 4; i++) {
      const r = await home2.req('POST', '/api/unlock', { word: wrongs[i] });
      assert(r.status === 403, `Wrong try #${i + 1} returned ${r.status}, expected 403`);
    }
    const fifth = await home2.req('POST', '/api/unlock', { word: wrongs[4] });
    assert(fifth.status === 429, `Wrong try #5 returned ${fifth.status}, expected 429`);
    const rightNow = await home2.req('POST', '/api/unlock', { word: 'green tiger' });
    assert(rightNow.status === 429, `Right word while blocked returned ${rightNow.status}, expected 429`);
    const code6Now = await home2.req('POST', '/api/unlock', { word: '615243' });
    assert(code6Now.status === 429, `Backup code while blocked returned ${code6Now.status}, expected 429`);
    return '4x403 then 429 on 5th try; right word and backup code both blocked (429)';
  });

  console.log(`\nTarget: ${base}\nSummary: ${passed}/${passed + failed} passed, ${failed} failed.`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`- ${f.name}: ${f.error}`);
  }
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
