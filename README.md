# Kahan Rakha

Ask your home where things are, in your own language, and see the exact spot in a photo.

**Try it:** https://sarvam-kahan-rakha-ai.vercel.app. Choose "Try a sample home". The safety word is "neela hathi".

Built for the Sarvam Year-End Hackathon, track: Stop Procrastinating.

![Four screens: the first page with a matchbox and the things that jumped out of it, the torch circled in a photo of the kitchen shelf, everything saved as matchboxes with two of them sealed, and bills as matches burning down to their due date](docs/images/screens.png)

- [Problem and solution](docs/PROBLEM_AND_SOLUTION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [50-question test](docs/TEST_RESULTS.md) and [lock checks](docs/SECURITY_CHECKS.md)

## What it does

- **Say it once.** "Charger is in the second drawer." Later anyone asks "Charger kahan hai?" and hears the answer.
- **See the spot.** Photograph an almirah or shelf and tap where each thing is kept. The answer opens the photo with that spot circled.
- **Who has it?** "Drill Sharma ji ko di, Sunday tak." Or tap "Lend something" and fill in the item, the person and the dates. Late things are marked.
- **Bills and recharges.** "Jio recharge 14 January ko khatam hoga." Ask "Agla bill kab hai?" later. Late bills come first, and a repeating bill moves to its next date when you tap Done.
- **Photograph a bill.** Gemma 4 reads its name and date into the form. You check them before saving.
- **Ghar Score.** A score out of 10 for how ready the home is, by fixed rules, with one next task.
- **Important numbers.** The insurer's helpline and an emergency contact, one tap to call.
- **Locked things.** They need a phone the owner approved and the safety word. Five wrong tries lock it for 15 minutes.
- **The whole app in 11 languages.** Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. Pick one and every button, message and answer changes. Numbers, brand names such as Jio and LIC, and people's names stay as they are.
- **Find things in a photo.** Gemma 4 suggests what it sees on an open shelf. Nothing is saved until you confirm it.

## Where Sarvam is used

| Job | Product |
| --- | --- |
| Speech, mixed languages | Saaras v4 |
| Reading the sentence as an action, item, place, person, date and repeat | Sarvam 105B with a fixed JSON shape |
| Suggesting items in shelf photos that aren't locked, and reading bill photos | Gemma 4 on Sarvam |
| Names of things and places a family typed, in the listener's language | Sarvam Translate |
| Reading the answer aloud | Bulbul v4 Flash |

The model reads the sentence. Plain code decides who may see what, which item matches, what the dates mean and the Ghar Score.

## Privacy

- The server removes locked details before replying. The browser never receives them while locked.
- One locked item locks the whole photo it is in. Locked photos are never sent to AI, even while unlocked.
- Locked answers are shown on screen only. They use the app's own word list, and are never sent for translation or read aloud.
- Names of things, places and bills that aren't locked are sent to Sarvam once, to be translated. Locked ones never are.
- A locked bill shows only its name. Its date stays on the server until you unlock.
- A bill photo is sent to Sarvam to be read. The app does not save it. The photo button is hidden when "Locked" is chosen.
- "Add to calendar" makes a file on your phone. Your calendar is not locked, so the app warns you first for a locked bill.
- Typed names and spots in a locked place are not sent to AI. Anything you **speak**, or type in the main Ask box, does go to Sarvam. That includes a spoken safety word, so type it if you prefer.
- Hidden photo data, including GPS, is removed on the phone and again on the server.
- The app refuses passwords, PINs, OTPs, card numbers and cash or jewellery locations.
- Photos and records are not encrypted by the app itself. Whoever runs the database can read them.

## Run it

Needs Node 20 or newer.

```
git clone https://github.com/kushal09-11/sarvam-kahan-rakha-ai.git
cd sarvam-kahan-rakha-ai
npm install
cp .env.example .env.local
npm run dev
```

Put your Sarvam key in `.env.local`. Leave the two Supabase lines empty to keep the data in a local `.data` folder. Then open http://localhost:3000 and choose "Try a sample home". Its safety word is "neela hathi". Without a key, typing works in Hindi and English, and voice is off.

## Put it online (Vercel and Supabase)

1. Create a Supabase project and run `supabase.sql` in its SQL editor.
2. Import this repository in Vercel.
3. In Vercel, add `SARVAM_API_KEY`, `SESSION_SECRET` (any long random text), `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.
4. `MAX_SARVAM_CALLS_PER_DAY` stops a public link from using all your credits.

Never commit `.env.local`. It is already in `.gitignore`.

## Tests

`npm test` runs 50 tests of the locks, photo cleaning, matching, dates, bills, languages, Ghar Score and refusals. They need no key.

Checked on the live link on 28 December 2026:

| Check | Result |
| --- | --- |
| [50 typed questions](docs/TEST_RESULTS.md) in Hindi, English, Tamil, Telugu and Bengali | 50 right, no invented places, no locked details shown |
| Time to answer those questions | 1.07 seconds on average, 1.62 at most |
| [Lock checks](docs/SECURITY_CHECKS.md), such as copied photo links, guests and removed phones | 9 of 9 passed |
| Every button, in a desktop browser at phone size | All worked |
| Bill photos, on 4 computer-made bills | 2 clear ones read correctly. A missing date and a blurry bill were left empty, not guessed |

Checked again on the live link on 29 December 2026, with the new design:

| Check | Result |
| --- | --- |
| The same 50 typed questions | 49 right. Once the AI left out which bill was asked about, and the app named the next bill. Plain code now catches this, with its own test |
| Lock checks | 9 of 9 passed |
| "Where is the torch?" spoken by a computer voice in all 11 languages | 11 of 11 right |

Checked on a laptop on 28 December 2026:

| Check | Result |
| --- | --- |
| Every screen in the ten Indian languages, at phone size | No English left over, and nothing cut off |
| 88 sentences spoken by a computer voice, 8 in each of the 11 languages | 85 right. One item was named wrongly and two were misheard. About half a second to answer, 1.4 at most |
| Lending by form: wrong dates, locked items, guests, two phones at once | 32 of 32 passed |

Checked by hand by our team:

| Check | Result |
| --- | --- |
| Translations, read by native speakers | Working |
| Questions spoken by real people on real phones | Working |
| Photos of real paper bills | Working |

These were tried by hand, so there is no score for them.

The live checks can be run again with `scripts/check_locks.ts` and `scripts/run_questions.ts`. Both create test homes and use Sarvam credits.
