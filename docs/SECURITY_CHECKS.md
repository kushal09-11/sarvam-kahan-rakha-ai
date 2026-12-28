# Security and Lock Checks (B5)

- **Date:** 2026-12-28
- **Target:** `https://sarvam-kahan-rakha-ai.vercel.app` (after K2 and K3 merged at `e7bddf6`)
- **Script:** `scripts/check_locks.ts`
- **Command:** `npx tsx scripts/check_locks.ts https://sarvam-kahan-rakha-ai.vercel.app`
- **Scope:** Only our own app, using newly created test homes (`HG87QH` and a second isolated home). No existing user data was touched.

## Results

| # | Check | Time | Result | Notes |
| --- | --- | --- | --- | --- |
| 0 | K2/K3 setup: create Home 1, add locked photo/item/bill, validate bad bill inputs, check demo bills, block `suggest` on locked photo while unlocked | 4987 ms | **PASS** | Home `HG87QH` persisted; demo returned 3 bills with locked `insurance premium` showing `hidden: true` and no `due`; missing bill `level`, invalid date `2027-02-30`, and `repeat.every=366` returned `400`; `POST /api/suggest` on locked photo while unlocked returned `403`. |
| 1 | Before unlocking, no reply or error leaks locked place, photo, or bill date | 3114 ms | **PASS** | Checked `GET /api/home`, `POST /api/ask` (by `itemId` and by text for both item and bill), and 8 mutation error replies (`POST`/`PATCH` items, `PATCH`/`DELETE` bills, `DELETE` places, `POST` suggest). All returned locked/`403` with zero leaked place text, photo ID, place name, or bill date. |
| 2 | Copied photo URL stops working immediately after locking | 93 ms | **PASS** | `GET /api/photo/45bc30a1...` returned `200 image/jpeg` while unlocked and `403` immediately after `DELETE /api/unlock`. |
| 3 | Right safety word fails on an unapproved family phone | 883 ms | **PASS** | Unapproved family phone got `403` on `POST /api/unlock` with the right safety word, `403` on creating locked items or bills, and saw zero locked details in `GET /api/home`. |
| 4 | Guest cannot change anything or learn private items or bills exist | 3859 ms | **PASS** | Guest `GET /api/home` omitted all family and locked items/bills/places/photos; probing private IDs via `POST /api/ask` returned `404` (not `403`); text queries revealed nothing; `GET` locked photo returned `403`; all 9 write attempts (including `POST /api/bill-photo`) returned `403`; owner approving a guest returned `400`. |
| 5 | Phone from another home cannot read or alter Home 1 photos, items, or bills | 1905 ms | **PASS** | Home 2 saw zero Home 1 data; cross-home photo returned `403`; `ask`/delete on Home 1 item/bill IDs returned `404`; cross-home `suggest` returned `403`; cross-home member edit returned `400`. |
| 6 | Cross-website requests (bad `Origin`) are refused | 458 ms | **PASS** | `POST /api/bills`, `POST /api/items`, `POST /api/unlock`, `DELETE /api/home`, and `POST /api/bill-photo` with `Origin: https://evil.example.com` all returned `403`; `GET /api/home` sent no `Access-Control-Allow-Origin` header. |
| 7 | Removed phone loses access immediately (even while unlocked) | 1213 ms | **PASS** | Approved, unlocked family phone could read the locked photo (`200`). Immediately after owner removed it (`PATCH /api/members`), `GET /api/home` returned `{ home: null }`, and photo/items/bills/ask/unlock all returned `401`. |
| 8 | Five wrong safety words block even the right word (on Home 2) | 1413 ms | **PASS** | Tries 1–4 returned `403`; try 5 returned `429`; the right safety word and 6-digit backup code both returned `429` immediately after. |

**Summary:** `9/9 passed, 0 failed`.

## Minor non-blocking observations for Kushal

These did **not** leak any data or bypass any lock:

1. In `lib/act.ts` (mark-as-missing branch at the end of `act()`), the reply for a locked item does not set `hush: true` (it does not include the place, only the item name). Adding `hush: hit.level === 'locked'` keeps locked-item handling completely consistent.
2. In `lib/http.ts`, `new URL(from)` throws a `TypeError` when `Origin` is `"null"` (e.g., sandboxed iframe), returning `500` instead of `403`. It is still refused; wrapping `new URL(from)` in `try/catch` to return `403` would make the status cleaner.

## Still to verify by hand on phones

- **B4 live spoken safety-word check:** 3 real people say `"neela hathi"` plus 5 wrong/similar words each on the HTTPS live link (`0/15` wrong words may unlock it).
- **K2 1-hour persistence check:** confirm a home created on the live link is still there an hour later.
- **Note:** automated `POST /api/demo` and test-home creation left 3 test homes in the database (safe, isolated test data with no real personal details).
