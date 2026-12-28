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
  API -->|"open shelves only"| VIS
  API -->|"not for locked answers"| TR
  API -->|"not for locked answers"| TTS
```

**The main rule: AI reads, code decides.** The model turns a sentence into a small fixed form. Plain code then decides who may see what, which item matches, and what a date means. A wrong or tricked model cannot unlock anything.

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
  A-->>S: action, item, place, person, date
  S->>S: Match the item and check the lock
  alt Item is locked
    S-->>B: "This is locked", with no place, photo or pin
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
| `homes` | One row per home: members, places, items, loans, alerts and hashes, with a version number |
| `photos` | Cleaned photos, each tied to one home |

When two phones save at once, the version number catches it, and the second save is redone on the fresh data. Without Supabase settings, the same data goes into a local `.data` folder.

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
| `/api/photo/[id]` | GET | One photo, after the lock check |
| `/api/suggest` | POST | Items seen on an open shelf |
| `/api/unlock` | POST, DELETE | Unlock for 5 minutes, or lock again now |
| `/api/demo` | POST | A private sample home for each visitor |

## When something fails

| Problem | What happens |
| --- | --- |
| No Sarvam key | Voice is off. Typing still works in Hindi and English with simple rules |
| Sarvam 105B is down | The same simple rules are tried before showing an error |
| Translate is down | The answer is shown in English |
| Bulbul is down | The answer is still on the screen |
| The daily call limit is reached | AI stops for the day, so a public link cannot use up all the credits |

## Where things are

```
app/            screens and API routes
  api/          one folder per route
  page.tsx      main screen
  welcome.tsx   first screen, start and join
lib/
  lock.ts       levels, safety word, what may leave the server
  act.ts        save, find, lend, return, mark as missing
  brain.ts      understanding, refusals, shelf suggestions
  match.ts      finds items across languages
  sarvam.ts     every call to Sarvam
  store.ts      Supabase or local files, and the daily limit
  jpeg.ts       removes hidden photo data
tests/          safety and matching tests
supabase.sql    database tables
```

## How the planned features fit

- **Bills and recharges:** a `bills` list inside each home (name, due date, how often, level) and two new actions, `bill_save` and `bill_when`. The dates use `lib/dates.ts`.
- **Ghar Score:** one function that reads a home and returns points with reasons. It makes no AI call.
