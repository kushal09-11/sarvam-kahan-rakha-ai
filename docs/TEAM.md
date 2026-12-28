# Who does what

Two people are working on this now. Each owns their own files, so merges stay easy.

| Person | Role | Work |
| --- | --- | --- |
| Kushal (kushal09-11) | Server, screens and launch | Database, bills, contacts and Ghar Score from server to screen, Vercel, merging, submitting |
| Badri (Badrinath621) | Voice, AI and testing | Everything that talks to Sarvam, bill sentences and photos, lock tests, the 50-question test, real phones, the video |

**Final deadline:** submissions close at 12 AM on 30 December, so 29 December is the last full day.

## Files

**Badri:** `lib/sarvam.ts`, `lib/brain.ts`, `lib/match.ts`, `lib/words.ts`, `lib/langs.ts`, `lib/when.ts`, `app/api/hear`, `app/api/speak`, `app/api/suggest`, `app/api/bill-photo`, `tests/voice.test.ts`, `tests/questions/`, `docs/TEST_RESULTS.md`, `docs/SECURITY_CHECKS.md`

**Kushal:** everything else.

In `scripts/`, each person owns the scripts they add.

## Work

**Kushal, in this order**

- [ ] Shared types for bills and contacts. Merge this first, because Badri needs it.
- [ ] Supabase and Vercel, so there is a live link.
- [ ] Bills on the server.
- [ ] The "Kab hai?" bills screen.
- [ ] Contacts and Ghar Score, server and screens.
- [ ] Connect the bill photo and check every button.
- [ ] Fix what the tests find, update the README and submit.

**Badri, in this order**

- [ ] Test all five Sarvam products with a real key.
- [ ] Understand bill sentences.
- [ ] Read a bill photo.
- [ ] Check the voices and add household words.
- [ ] Try to break the locks on the live link.
- [ ] Run the 50-question test and record the real score.
- [ ] Test on real phones and with people outside the team.
- [ ] Record the demo video.

## Shared shapes

These are fixed, so both people can build against them.

```ts
type Bill = {
  id: string; name: string;
  due: string;                                            // YYYY-MM-DD
  repeat: { every: number; unit: 'day' | 'month' | 'year' } | null;
  level: 'open' | 'family' | 'locked';
  lastDone: string | null;
  day?: number;                                           // original day of the month
};
type Contact = { kind: 'insurer' | 'emergency'; name: string; phone: string };
```

| Who makes it | What | Shape |
| --- | --- | --- |
| Badri, used by Kushal | A bill sentence | `{ action: 'bill_save' or 'bill_when', item, due, repeat }` |
| Kushal | `GET /api/home` | Adds `bills` and `contacts`, with locked ones already hidden |
| Kushal | `POST`, `PATCH`, `DELETE /api/bills` | Add with a `Bill` without its `id`; change with `{ id, do: 'done' }`; delete with `{ id }` |
| Kushal | `POST /api/contacts` | Send a `Contact`. It replaces the old one of that kind |
| Kushal | `GET /api/score` | `{ points, outOf: 10, rules: [{ id, text, points, done }], next }` |
| Badri, used by Kushal | `POST /api/bill-photo` | Send a photo, get `{ name, due }`. It saves nothing |

## Working together

- Start from `main`. The `sreeman` branch holds the last project, so don't build on it.
- Kushal uses the branch `backend` and Badri uses `voice`. Both open pull requests into `main`, and Kushal merges them.
- Commit your own work from your own GitHub account, a little every day. The hackathon counts the days you commit.
- If you need a change in the other person's file, ask.
- Keys go in `.env.local` only, never in the code, a chat or a screenshot.
- Before each pull request, run `npm test` and `npm run build`.
- The final submission steps will be shared on the hackathon's Discord, so both should watch it.
