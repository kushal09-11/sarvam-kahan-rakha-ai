# Who does what

Three roles that can run at the same time. Each person owns their own files, so nobody waits and merges stay easy. The names follow who did similar work on the last project. Swap them if you like.

| Role | Person | In one line |
| --- | --- | --- |
| 1. Server and launch | Kushal (kushal09-11) | Data, locks, bills and Ghar Score logic, putting it online |
| 2. Voice and AI | Goutham (goutham-120) | Everything that talks to Sarvam, and proof that it works |
| 3. Screens and demo | Sreeman (Sreeman-1007) | Everything people see and tap, real phones, the video |

**Final deadline:** submissions close at 12 AM on 30 December, so 29 December is the last full day.

## Role 1: Server and launch (Kushal)

**Your files:** `lib/types.ts`, `lib/act.ts`, `lib/lock.ts`, `lib/store.ts`, `lib/dates.ts`, `lib/session.ts`, `app/api/` (except `hear`, `speak` and `suggest`), `supabase.sql`

**Your work**

- [ ] Create the Supabase project and run `supabase.sql`.
- [ ] Put the app on Vercel and add the settings from `.env.example`. Never commit the keys.
- [ ] Add bills to `lib/types.ts` using the shared shapes below, and push that first so the others can use it.
- [ ] Build `/api/bills`: add, change, mark as done, delete. Marking a repeating bill as done moves it to its next date.
- [ ] Handle `bill_save` and `bill_when` in `lib/act.ts`, with the same three lock levels as items.
- [ ] Build `/api/contacts` for the insurer's helpline and one emergency contact.
- [ ] Write `lib/score.ts` and `/api/score` with the rules in [Problem and solution](PROBLEM_AND_SOLUTION.md). No AI call. Guests cannot see it.
- [ ] Refuse card and account numbers in bill names and notes, as items already do.
- [ ] Add a sample bill and recharge to the sample home.
- [ ] Add tests for month ends, 28-day and 84-day recharges, late bills, locked bills and every score rule.
- [ ] Try to break the locks on the live site: wrong word, unapproved phone, guest, and an old photo link after locking.
- [ ] Review and merge everyone's pull requests.

**Finished when:** the public link works on a phone that has never opened it, two phones see the same home, and `npm test` passes.

## Role 2: Voice and AI (Goutham)

**Your files:** `lib/sarvam.ts`, `lib/brain.ts`, `lib/match.ts`, `lib/words.ts`, `app/api/hear`, `app/api/speak`, `app/api/suggest`, and a new `tests/questions/` folder

**Your work**

- [ ] Run the app with a real Sarvam key and check all five products: Saaras, 105B, Gemma 4, Translate and Bulbul. **Do this first.** So far they have only been tested against a stand-in.
- [ ] Fix anything the live services do differently, including model names, voices and reply shapes.
- [ ] Teach `lib/brain.ts` the two bill actions, `bill_save` and `bill_when`, using the shared shapes below.
- [ ] Add simple Hindi and English rules for bills, so they also work when AI is off.
- [ ] Read a bill photo: name and due date only. The person confirms before anything is saved. Card, account and customer numbers are never returned.
- [ ] Add more everyday household words to `lib/words.ts` in all the app's languages. Have a speaker of each language check them where possible.
- [ ] Listen to the Bulbul voice for each language and replace any that sound wrong.
- [ ] Test the spoken safety word with several people and accents. A wrong word must never pass.
- [ ] Test shelf suggestions on 10 real shelf photos and note what it gets wrong.
- [ ] Write the 50-question test in five languages, 10 of them about things never saved. Record the real score in the README, even if it is low.
- [ ] Measure the time from tapping the mic to the answer, and cut it if it is over 5 seconds.
- [ ] Watch the credits used, and set a sensible daily limit.

**Finished when:** the 50-question result is in the README with the real number, no answer invents a place, and all five products work live.

## Role 3: Screens and demo (Sreeman)

**Your files:** `app/page.tsx`, `app/parts.tsx`, `app/welcome.tsx`, `app/client.ts`, `app/globals.css`, `app/layout.tsx`, `public/`, `docs/images/`

**Your work**

- [ ] Start from the new `main`. The old `sreeman` branch holds the last project, so don't build on it.
- [ ] Build the "Kab hai?" section: what is late, what is due soon, "Done" on each bill, and a form to add one.
- [ ] Add the bill photo step: take the photo, show what was read, let the person correct it, then save.
- [ ] Add "Add to calendar" for a bill, as a calendar file made on the phone.
- [ ] Build the Ghar Score card: points out of 10, which rules are met, and one small task to do next.
- [ ] Add the form for the insurer's helpline and the emergency contact, with tap to call.
- [ ] Show the buttons and labels in Hindi when Hindi is chosen, then in other languages if there is time.
- [ ] Test on a real Android phone and an iPhone: microphone, camera, a large photo, slow internet, and a refused microphone permission.
- [ ] Check it with large text, a screen reader and only a keyboard.
- [ ] Ask three people outside the team, one of them a parent or grandparent, to save and find one item without help. Fix where they get stuck.
- [ ] Record the demo video: save by voice, ask in another language, open a locked item, find who has the drill, ask for the next bill, show Ghar Score.
- [ ] Replace the README picture with screens from the live app.

**Finished when:** someone new can save and find an item in under 2 minutes on their own phone, and the video is ready.

## Shared shapes

Agree on these before starting. With them, each person can build with made-up data until the other parts arrive.

```ts
type Bill = {
  id: string; name: string;
  due: string;                                            // YYYY-MM-DD
  repeat: { every: number; unit: 'day' | 'month' | 'year' } | null;
  level: 'open' | 'family' | 'locked';
  lastDone: string | null;
};
type Contact = { kind: 'insurer' | 'emergency'; name: string; phone: string };
```

| Who makes it | What | Shape |
| --- | --- | --- |
| Role 2, used by Role 1 | A bill sentence | `{ action: 'bill_save' or 'bill_when', item, due, repeat }` |
| Role 1, used by Role 3 | `GET /api/home` | Adds `bills` and `contacts`, with locked ones already hidden |
| Role 1, used by Role 3 | `POST`, `PATCH`, `DELETE /api/bills` | Add with a `Bill` without its `id`; change with `{ id, do: 'done' }`; delete with `{ id }` |
| Role 1, used by Role 3 | `POST /api/contacts` | Send a `Contact`. It replaces the old one of that kind |
| Role 1, used by Role 3 | `GET /api/score` | `{ points, outOf: 10, rules: [{ id, text, points, done }], next }` |
| Role 2, used by Role 3 | `POST /api/bill-photo` | Send a photo, get `{ name, due }`. It saves nothing |

## Working together

- Each person uses their own branch, `server`, `voice` or `screens`, and opens a pull request into `main`.
- Commit your own work from your own GitHub account, a little every day. The hackathon counts the days you commit.
- If you need a change in someone else's file, ask them.
- Keys go in `.env.local` only, never in the code, a chat or a screenshot.
- Before each pull request, run `npm test` and `npm run build`.
- One person posts the final submission. The steps will be shared on the hackathon's Discord, so all three should watch it.
