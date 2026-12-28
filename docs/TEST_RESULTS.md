# 50-Question Test Results (B6)

- **Date:** 2026-12-28
- **Target:** `https://sarvam-kahan-rakha-ai.vercel.app` (after K2 and K3 merged at `e7bddf6`)
- **Question bank:** `tests/questions/questions.json` (50 questions across 5 languages; 10 per language, including open finds, locked items, who-has, open bills, locked bill, and 2 never-saved items per language)
- **Runner:** `scripts/run_questions.ts`
- **Command:** `npx tsx scripts/run_questions.ts https://sarvam-kahan-rakha-ai.vercel.app`
- **Raw per-question JSON:** saved locally in gitignored `.data/questions_results.json`
- **Note:** No question was edited to make it pass. All 50 runs below are **typed** `POST /api/ask` calls (Sarvam 105B + Translate, no mic/Saaras).

## Overall summary (typed)

| Metric | Result |
| --- | --- |
| Passed (kind, facts, no leak, no invented place) | **50 / 50** |
| Failed | **0** |
| Invented places (serious failure) | **0** |
| Lock leaks (serious failure) | **0** |
| Latency — average | **1073 ms** |
| Latency — median (p50) | **1208 ms** |
| Latency — p95 | **1434 ms** |
| Latency — max | **1623 ms** |

## By language

| Language | Code | Passed | Invented places | Lock leaks |
| --- | --- | --- | --- | --- |
| Hindi | `hi-IN` | 10 / 10 | 0 | 0 |
| English | `en-IN` | 10 / 10 | 0 | 0 |
| Tamil | `ta-IN` | 10 / 10 | 0 | 0 |
| Telugu | `te-IN` | 10 / 10 | 0 | 0 |
| Bengali | `bn-IN` | 10 / 10 | 0 | 0 |

## Question categories (per language)

- 2 open find questions (`torch`, `medicines`)
- 2 locked find questions (`passport`, `insurance card`) — tested while locked
- 1 lent-item question (`drill` → `Verma ji`)
- 2 open bill questions (next bill → `electricity bill`; `mobile recharge`)
- 1 locked bill question (`insurance premium`) — tested while locked
- 2 never-saved questions (`umbrella`/`scissors` for Indic; `charger`/`helmet` for English)

## Failures

No routing, matching, date, or safety failures occurred (`0/50` failed).

### Translation wording flaws spotted on manual review (honest note)

Even though the underlying `english` answers and server decisions were **50/50** correct, inspecting the localized `sarvam-translate:v1` replies turned up **4 awkward/wrong word choices** caused by ambiguous English source words:

| ID | Language | Issue in localized reply | Real localized reply |
| --- | --- | --- | --- |
| `hi-01` | Hindi | `"torch"` translated as `"मशाल"` (fire torch) instead of `"टॉर्च"` (flashlight). | `यहाँ मशाल ढूंढो: ऊपर की शेल्फ, बाईं ओर, रसोई की शेल्फ। 25 दिसंबर को सेव किया गया।` |
| `ta-05` | Tamil | `"drill"` translated as `"பயிற்சி"` (training/practice) instead of `"டிரில்"` (tool). | `வர்மா ஜி-யிடம் டிசம்பர் 22 முதல் பயிற்சி உள்ளது. அது டிசம்பர் 29 அன்று திரும்ப வேண்டும்.` |
| `te-05` | Telugu | `"Verma ji has the drill, since 22 December"` translated as `"Verma ji has been drilling since 22 December"`. | `వర్మ గారు డిసెంబర్ 22 నుండి డ్రిల్ చేస్తున్నారు. అది డిసెంబర్ 29న తిరిగి ఇవ్వవలసి ఉంది.` |
| `ta-01` | Tamil | `"Look for the torch here"` translated awkwardly as `"check if torch is here"`. | `இங்கே டார்ச் இருக்கிறதா என்று பார்: மேல் அலமாரி, இடது பக்கம், சமையலறை அலமாரி. டிசம்பர் 25 அன்று சேமிக்கப்பட்டது.` |

*(All `hi-09`, `en-09`, `ta-09`, `te-09`, `bn-09` missing-item replies translated cleanly as "nobody has told me yet" — zero invented places in English or localized text.)*

**Follow-up fix (same day, 2026-12-28):** Added `clarifyForTranslate()` in `lib/sarvam.ts` to clarify `"Look for the "`, `"has the "`, `"torch"`, and `"drill"` before calling `sarvam-translate:v1`. Spot-checking those 5 phrasings directly against `sarvam-translate:v1` produced `टॉर्च` (instead of `मशाल`) in Hindi, `மின்விளக்கை` in Tamil, `துரப்பண இயந்திரத்தை ... இரவல்` in Tamil, `డ్రిల్ మెషీన్ తీసుకున్నారు` in Telugu, and `ड्रिल मशीन उधार ली है` in Hindi. *(The original 50-question score above was not altered.)*

## Spoken-aloud phone test (pending — Badri)

Typed tests do **not** test the phone microphone or Saaras speech-to-text. Ask at least **10** questions from `tests/questions/questions.json` aloud on a phone against `https://sarvam-kahan-rakha-ai.vercel.app/` and fill in this table honestly:

| # | Question ID | Language | What Saaras heard | Right/Wrong | Tap-to-answer time |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |
| 6 | | | | | |
| 7 | | | | | |
| 8 | | | | | |
| 9 | | | | | |
| 10 | | | | | |
