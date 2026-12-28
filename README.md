# Kahan Rakha

Ask your home where things are, in your own language, and see the exact spot in a photo.

Built for the Sarvam Year-End Hackathon, track: Stop Procrastinating.

![Four screens: the welcome page, a locked answer after unlocking, an almirah with labels, and a shelf with a new item saved](docs/images/screens.png)

- [Problem and solution](docs/PROBLEM_AND_SOLUTION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Who does what](docs/TEAM.md)

## What it does

- **Say it once.** "Charger is in the second drawer." Later anyone asks "Charger kahan hai?" and hears the answer.
- **See the spot.** Photograph an almirah or shelf and tap where each thing is kept. The answer opens the photo with that spot circled.
- **Kiske paas hai?** "Drill Sharma ji ko di, Sunday tak." The app remembers who has it and when it is due.
- **Locked things.** They need a phone the owner approved and the safety word. Five wrong tries lock it for 15 minutes.
- **Find things in a photo.** Gemma 4 suggests what it sees on an open shelf. Nothing is saved until you confirm it.

**Planned next:** bill and recharge dates ("Kab hai?") and Ghar Score, a 10-point check of how ready the home is.

## Where Sarvam is used

| Job | Product |
| --- | --- |
| Speech, mixed languages | Saaras v4 |
| Reading the sentence as an action, item, place, person and date | Sarvam 105B with a fixed JSON shape |
| Suggesting items in open-shelf photos | Gemma 4 on Sarvam |
| Answer in the listener's language | Sarvam Translate |
| Reading the answer aloud | Bulbul v4 Flash |

The model reads the sentence. Plain code decides who may see what, which item matches and what the dates mean.

## Privacy

- The server removes locked details before replying. The browser never receives them while locked.
- One locked item locks the whole photo it is in. Locked photos are never sent to AI, even while unlocked.
- Locked answers are shown on screen only. They are not translated or read aloud.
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

Put your Sarvam key in `.env.local`, then open http://localhost:3000 and choose "Try a sample home". Its safety word is "neela hathi". Without a key, typing works in Hindi and English, and voice is off.

## Put it online (Vercel and Supabase)

1. Create a Supabase project and run `supabase.sql` in its SQL editor.
2. Import this repository in Vercel.
3. In Vercel, add `SARVAM_API_KEY`, `SESSION_SECRET` (any long random text), `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.
4. `MAX_SARVAM_CALLS_PER_DAY` stops a public link from using all your credits.

Never commit `.env.local`. It is already in `.gitignore`.

## Tests

`npm test` checks the locks, photo cleaning, matching, dates and refusals.

The screens were also tested in a browser against a stand-in for Sarvam and Supabase. Tests against the live services are still to be done.
