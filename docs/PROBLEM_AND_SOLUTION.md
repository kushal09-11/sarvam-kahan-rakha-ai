# Kahan Rakha: problem and solution

**Track:** Stop Procrastinating
**In one line:** say once where you kept something, and anyone in the family can ask for it later, in their own language, and see the exact spot in a photo.

Live at https://sarvam-kahan-rakha-ai.vercel.app. Each feature below marked **Built** is in the code and works on that link. Section 7 says what has been measured and what has not.

## 1. The problem

In most homes, one person knows where everything is. When that person is asleep, travelling or in hospital, the rest of the family opens every drawer.

It shows up in four ways:

1. **Everyday things go missing.** The charger, the scissors, the torch during a power cut.
2. **Important papers are hard to find when they matter.** The insurance card is needed at a hospital desk, not on a free Sunday.
3. **Lent things never come back.** Nobody remembers who took the drill, or when.
4. **Dates slip.** A recharge ends or a bill passes its due date because nobody wrote it down.

The fix is always "I'll organise it one day", and that day doesn't come. That is why this belongs in Stop Procrastinating: Kahan Rakha asks for one spoken sentence at the moment you put something away, instead of a weekend of sorting.

### What the numbers say

- A Samsung survey in the UK found people spend close to [nine minutes a day](https://news.samsung.com/uk/is-the-current-climate-making-us-more-forgetful-research-reveals-over-half-of-brits-are-misplacing-two-belongings-a-week) looking for lost things. We did not find an equally clear survey for India, so treat this as a hint and not as an Indian figure.
- Unclaimed insurance money in India stood at [₹8,973.89 crore](https://www.angelone.in/news/market-updates/public-sector-banks-transfer-60-518-crore-of-unclaimed-funds-to-rbi) at the end of February 2026.
- One reason insurers give is that [families do not know a policy exists](https://www.business-standard.com/finance/personal-finance/suspect-a-loved-one-had-bought-a-policy-search-life-insurers-websites-125010300896_1.html).

Kahan Rakha does not claim to solve unclaimed insurance. The figures show what it can cost when only one person knows where the papers are.

### Who it is for

| Person | What they need |
| --- | --- |
| The one who knows where everything is | To stop being asked, and to store it with little effort |
| Parents and grandparents | To speak in their own language, without typing or menus |
| Children, and family living away | To find a paper quickly without phoning home |
| A guest or helper | To find the torch, without learning where the passport is |

### Why today's options fall short

| Option | Where it fails |
| --- | --- |
| Remembering | Works for one person only |
| A family chat group | The message is buried in days, and everyone in it can see everything |
| A notes app | Needs typing and an exact search, usually in one language |
| Bluetooth trackers | One device per item, and no use for papers, medicines or blankets |
| A photo in the gallery | Shows the shelf, but not what is where or who may see it |

## 2. The solution

A shared voice memory for the home. There are three steps:

1. **Tell it.** "Insurance card almirah ki doosri drawer mein hai." You can also photograph the almirah and tap the spot.
2. **Ask it.** "Insurance card kahan hai?" The app offers 11 languages, and five of them have been tested so far.
3. **See it.** The answer is spoken, and the photo opens with that spot circled.

## 3. Features

### Saving and finding by voice: Built

- Mixed speech such as "charger top shelf mein hai" works. So does typing.
- An item saved in one language can be found in another: "कैंची" finds "scissors".
- Saving the same item again moves it. It does not make a second copy.
- If two items fit, the app asks which one. If it was never told, it says so and does not guess.

### Photo of the place: Built

- Photograph an almirah or shelf, name it, then tap where each thing is kept.
- Every photo shows its date, such as "Photo from 28 December".
- **Not here anymore** marks an old answer as wrong, for everyone in the home.
- A photo can be retaken. The old one is deleted.

### Find things in a shelf photo: Built

- Gemma 4 suggests what it sees, such as a torch, medicines and a toolbox.
- Each suggestion needs its own yes, because the AI will sometimes be wrong. Nothing is saved before that.
- Photos of locked places are never sent.

### Who has it? (Kiske paas hai?): Built

- "Drill Sharma ji ko di, Sunday tak" stores who, since when and until when.
- Or tap "Lend something" and fill in the item, the person, the day they took it and the day it comes back.
- Late items are marked. "Drill wapas aa gayi" closes the loan.

### Safety word and locks: Built

Every item and place has one of three levels:

| Level | Owner | Approved family phone | Family phone, not approved | Guest |
| --- | --- | --- | --- | --- |
| Open | Sees it | Sees it | Sees it | Sees it |
| Family | Sees it | Sees it | Sees it | Never learns it exists |
| Locked | After the safety word | After the safety word | Sees only the item's name | Never learns it exists |

- Two things are needed: a phone the owner approved **and** the safety word or 6-digit backup code.
- Unlocking lasts 5 minutes. Five wrong tries lock it for 15 minutes and alert the owner.
- The word can be spoken or typed, and small spelling differences are accepted.

### Photo safety rules: Built

1. A locked item locks the whole photo it is in. Without the safety word, neither the photo nor the pin is shown.
2. Photos of locked places never go to AI, even while unlocked. You tap and type the name yourself.
3. Hidden location data is removed from every photo, on the phone and again on the server.
4. Every photo shows its date, and old answers can be corrected with one tap.

### Bills and recharges: Built

- Say "Jio recharge 14 January ko khatam hoga", fill in a short form, or photograph a bill and check what was read.
- Ask "Agla bill kab hai?" and hear the next one. The list shows late bills first, then what is due soon.
- Repeating bills move to their next date once marked done.
- A bill can go into the phone's calendar, with a reminder the day before.
- A bill can be open, family only or locked. A locked bill shows only its name.
- Code works out the dates, not the AI. The app never pays anything and never stores card or account numbers.

### Ghar Score: Built

A score out of 10 for how ready the home is, with one next task to raise it. Fixed rules decide it, not the AI, so the family can see exactly why it changed.

| Ready when | Points |
| --- | --- |
| The insurance card has a saved place | 2 |
| At least one unpaid bill or recharge has a date | 2 |
| A second family phone is approved to open locked things | 2 |
| At least one ID paper has a saved place | 1 |
| The medicines have a saved place | 1 |
| The insurer's helpline is saved | 1 |
| An emergency contact is saved | 1 |

The score stays inside the home, and guests don't see it. It is not shared or compared with other families.

### Important numbers: Built

The insurer's helpline and one emergency contact, each with a Call button. Family only.

## 4. One example, start to finish

1. Amma puts the insurance card in the blue file. She photographs the almirah, taps the file, types "insurance card" and marks it locked.
2. Three weeks later Ravi asks, "Insurance card kahan hai?"
3. The app says it is locked. Amma approved Ravi's phone earlier, and he knows the safety word, so he types it.
4. The almirah photo opens with the blue file circled. The answer stays on the screen and is not read aloud, because others may be listening.
5. Amma can see in the app that Ravi opened the locked things.

## 5. How Sarvam is used

| Step | Product | Why it matters here |
| --- | --- | --- |
| Hearing the sentence | Saaras v4 | Family speech mixes languages in one sentence |
| Understanding it | Sarvam 105B | Turns free speech into action, item, place, person, date and repeat |
| Seeing a shelf or a bill | Gemma 4 on Sarvam | Saves typing the first items, and a bill's name and date |
| Names in the listener's language | Sarvam Translate | The person who saved it and the person asking may use different languages |
| Speaking the answer | Bulbul v4 Flash | Works for people who do not read easily |

Without voice in Indian languages, this would be another notes app that only one person fills in.

## 6. What it deliberately does not do

- It does not store passwords, PINs, OTPs, card numbers, or where cash or jewellery is kept.
- It does not pay bills.
- It does not guess a place it was never told.
- It does not track people or listen in the background. The microphone is on only after a tap.

## 7. How we will know it works

| Check | Target | Result on 28 December 2026 |
| --- | --- | --- |
| 50 questions in five languages, 10 about things never saved | 45 right, and no invented places | **Typed: 50 right, no invented places** ([details](TEST_RESULTS.md)). Spoken by a computer voice, 88 sentences in 11 languages: 85 right. Spoken by real people: not measured yet |
| Time from tapping the mic to the answer on screen | Under 5 seconds on mobile data | Not measured yet. Typed questions took 1.07 seconds on average |
| Attempts to see a locked item without the word | None succeed | **None succeeded, 9 of 9 checks passed** ([details](SECURITY_CHECKS.md)) |
| A first-time user saves and finds one item without help | Under 2 minutes | Not measured yet |

## 8. Known limits

- An answer is only as good as the last thing the family said. The date and "Not here anymore" help, but the app cannot see inside the cupboard.
- What you speak, and what you type in the Ask box, goes to Sarvam. That includes a spoken safety word. Typed safety words do not leave the app.
- The translations have not been checked by native speakers.
- Names inside a locked answer are translated only if the app's own word list has them. The rest stay as typed, because they are never sent out.
- People's names stay in the letters they were typed in. The date picker follows the browser's language, not the app's.
- Speech can be misheard. A safety word heard wrongly is refused, so say it again or type it.
- The app does not send reminders itself. The calendar file does that, for the next date only.
- The safety word cannot be recovered if it is lost.
- The app needs internet.
