# Architecture

One Next.js app holds both the phone screens and the server. The browser never talks to Sarvam or to the database directly.

## The whole system

```mermaid
flowchart LR
  subgraph Phone["Phone browser"]
    UI["Screens: mic, photo, lists"]
    SHRINK["Shrink photo and drop hidden data"]
  end
  subgraph Server["Next.js server"]
    API["API routes"]
    GATE["Session and lock check"]
    BRAIN["Understand the sentence"]
    ACT["Match, save, answer"]
    CLEAN["Remove hidden photo data again"]
  end
  subgraph Sarvam["Sarvam APIs"]
    STT["Saaras v4"]
    LLM["Sarvam 105B"]
    VIS["Gemma 4"]
    TR["Translate"]
    TTS["Bulbul v4 Flash"]
  end
  DB[("Supabase, or local files")]
  UI --> API
  UI --> SHRINK --> CLEAN
  API --> GATE --> BRAIN --> ACT
  CLEAN --> DB
  ACT <--> DB
  API --> STT
  BRAIN --> LLM
  API -->|"bill photos, and shelves that aren't locked"| VIS
  API -->|"not for locked answers"| TR
  API -->|"not for locked answers"| TTS
```

**The main rule: AI reads, code decides.** The model turns a sentence into a small fixed form. Plain code then decides who may see what, which item matches, and what a date means. Ghar Score is plain code too. A wrong or tricked model cannot unlock anything.

## What happens when someone asks

```mermaid
sequenceDiagram
  actor P as Person
  participant B as Browser
  participant S as Server
  participant A as Sarvam
  P->>B: Taps the mic and speaks
  B->>S: POST /api/hear with audio
  S->>A: Saaras v4
  A-->>B: Text, through the server
  B->>S: POST /api/ask with text
  S->>A: Sarvam 105B
  A-->>S: action, item, place, person, date, repeat
  S->>S: Match the item or bill and check the lock
  alt Item is locked
    S-->>B: "This is locked", with no place, photo, pin or date
    P->>B: Types or says the safety word
    B->>S: POST /api/unlock
    S-->>B: Unlocked for 5 minutes
    B->>S: Asks again
    S-->>B: Place and pin, on screen only
  else Item can be seen
    S->>A: Translate the answer
    S-->>B: Answer, place and pin
    B->>S: POST /api/speak
    S->>A: Bulbul v4 Flash
    A-->>B: Sound, through the server
  end
```

## Adding a photo

1. The browser redraws the photo at up to 1280 pixels. This drops the hidden data.
2. The server strips hidden JPEG data again, in case someone skips the browser step.
3. The photo is saved, and its address works only for people who may see it at that moment.
4. Item pins are stored as percentages, so they stay in place on any screen.
5. "Find things in this photo" works only when nothing in the photo is locked.

## Bills

1. A bill comes from a sentence, from the form, or from a photo that fills in the form. A photo never saves anything by itself, and the app does not keep it.
2. A bill saved by voice is seen by family only. The form lets you choose the level.
3. `lib/dates.ts` works out the next date. A bill due on the 31st goes to the last day of a short month, then back to the 31st.
4. Marking a repeating bill as done moves it to its next date, never one in the past. A one-time bill leaves the list.
5. A locked bill reaches the browser as a name only, until the phone is unlocked.
6. "Add to calendar" builds an all-day event on the phone with a reminder the day before. It covers the next date only.

## Ghar Score

`lib/score.ts` reads a home and returns points, the rules and one next task. It makes no AI call, and its text never says where anything is kept. Guests cannot see it.

## The lock

```mermaid
flowchart TD
  Q["Request for an item or photo"] --> L{"Level"}
  L -->|Open| Y["Show it"]
  L -->|Family| G{"Guest?"}
  G -->|No| Y
  G -->|Yes| H["Act as if it does not exist"]
  L -->|Locked| R{"Guest?"}
  R -->|Yes| H
  R -->|No| O{"Phone approved by owner?"}
  O -->|No| N["Say it is locked"]
  O -->|Yes| U{"Unlocked in the last 5 minutes?"}
  U -->|No| N
  U -->|Yes| Y
```

- `lib/lock.ts` holds these rules, and every route uses them.
- Locked details are removed on the server before the reply is sent.
- A photo takes the strictest level of anything kept in it.
- The safety word, backup code and family PIN are stored as salted scrypt hashes.
- Five wrong safety words block unlocking for the whole home for 15 minutes. Wrong family PINs have the same limit.
- Sessions are signed cookies that page scripts cannot read. Requests that change data are refused when they come from another site.

## Data

Two tables, both closed to the public. Only the server's key can read them.

| Table | Holds |
| --- | --- |
| `homes` | One row per home: members, places, items, loans, bills, contacts, alerts and hashes, with a version number |
| `photos` | Cleaned photos, each tied to one home |

When two phones save at once, the version number catches it, and the second save is redone on the fresh data. In the test, 10 saves at the same moment were all kept. Without Supabase settings, the same data goes into a local `.data` folder.

## API

| Route | Method | Job |
| --- | --- | --- |
| `/api/home` | GET, POST, PATCH, DELETE | What this phone may see, start a home, change language, leave |
| `/api/join` | POST | Join with the home code, as family with the PIN or as a guest |
| `/api/members` | PATCH | Owner approves or removes a phone |
| `/api/hear` | POST | Speech to text |
| `/api/ask` | POST | Understand, act and answer |
| `/api/speak` | POST | Text to speech |
| `/api/places` | POST, PATCH, DELETE | Add a place, retake its photo, delete it |
| `/api/items` | POST, PATCH | Save by typing, move a pin, mark as missing or returned, delete |
| `/api/loans` | POST | Lend something by form, or change who has it and the dates |
| `/api/words` | POST | Translate names this home typed. Locked names are never sent |
| `/api/bills` | POST, PATCH, DELETE | Add a bill, change it or mark it as done, delete it |
| `/api/bill-photo` | POST | Read a bill's name and date from a photo. Saves nothing |
| `/api/contacts` | POST | Save the insurer's helpline or the emergency contact |
| `/api/score` | GET | Ghar Score, its rules and the next task |
| `/api/photo/[id]` | GET | One photo, after the lock check |
| `/api/suggest` | POST | Items seen on a shelf that isn't locked |
| `/api/unlock` | POST, DELETE | Unlock for 5 minutes, or lock again now |
| `/api/demo` | POST | A private sample home for each visitor |

## Languages

- The screens are written in English in the code. `lib/i18n/` holds each sentence in the other ten languages, and a test fails if one is missing.
- Answers are built from the same sentences on the server, so changing the language also changes the answer on screen.
- Common household words come from the same files. Other names a family typed are translated once by Sarvam and remembered. Names that are locked are never sent.
- `lib/sound.ts` writes any script in Latin letters, so a safety word typed as "नीला हाथी" opens when someone says it.
- Plain code reads return dates such as "for five days" in all 11 languages.

## When something fails

| Problem | What happens |
| --- | --- |
| No Sarvam key | Voice is off. Typing still works in Hindi and English with simple rules |
| Sarvam 105B is down | The same simple rules are tried before showing an error |
| Translate is down | The answer is in the person's language, but names the app doesn't know stay as typed |
| Bulbul is down | The answer is still on the screen |
| The connection is stuck | A notice appears after a few seconds. Loading and locking are tried again. A save is sent only once, and the app says it may not be saved |
| An old reply arrives late | It is dropped, so it cannot undo a save or show locked details again |
| A bill photo is unclear | The boxes stay empty for the person to fill in |
| The daily call limit is reached | AI stops for the day, so a public link cannot use up all the credits |

## Where things are

```
app/            screens and API routes
  api/          one folder per route
  page.tsx      shows the Maachis design at /
  home.tsx      everything the main screen does, without any looks: asking, answers, sheets, family
  start.tsx     try a sample, start or join a home, and the language box
  maachis/      the design in use: everything saved is a matchbox. art.tsx draws the labels, flame.ts the flame,
                walk.ts the walk through the dark house on the landing page, in WebGL2 without a package,
                folk.ts the people, the bot and the garden in it, painted as flat cut-outs
  shapes.ts     small 3D shapes, shared by both designs
  ghar/         a finished backup design at /ghar: the app is a house, drawn in WebGL2 without a package
lib/
  lock.ts       levels, safety word, what may leave the server
  sound.ts      matches typed and spoken safety words
  text.ts       puts names and dates into a sentence
  local.ts      answers in the person's language
  i18n/         every sentence and household word in ten languages
  act.ts        save, find, lend, return, mark as missing, bills by voice
  dates.ts      due dates and repeats
  when.ts       dates and repeats in spoken sentences
  score.ts      Ghar Score rules
  ics.ts        calendar file
  patient.ts    time limits and safe retries
  latest.ts     drops late replies
  brain.ts      understanding, refusals, shelf suggestions, bill photos
  match.ts      finds items across languages
  sarvam.ts     every call to Sarvam
  store.ts      Supabase or local files, and the daily limit
  jpeg.ts       removes hidden photo data
tests/          unit tests and the 50 questions
scripts/        checks to run against the live services
supabase.sql    database tables
```
