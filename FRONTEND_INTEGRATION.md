# SkillSathi AI · Frontend Integration Specification

> **Status:** Pre-implementation findings based on repository commit `979dfa8` (`backend/` + `ai_service/`). No hosted Supabase instance, populated `.env`, or live Sarvam key was present in this workspace during inspection.

## 1. Repository Audit Summary

| Area | Current State | Source Inspected |
|---|---|---|
| Existing frontend | **None.** No `frontend/` directory or `package.json` at repo root. | Repo root (`sarvam-skill-sathi-ai/`) |
| Backend API | **Implemented.** FastAPI `0.141.1` (OpenAPI version `1.0`), 25 authenticated routes under `/api`. | `backend/app/main.py`, `backend/app/models.py`, `backend/app/services.py`, `backend/README.md` |
| Database schema | **Implemented in SQL.** 8 tables (`profiles`, `skills`, `learner_goals`, `learning_paths`, `sessions`, `attempts`, `evaluations`, `progress_events`) with RLS enabled and restricted `skillsathi_api` role. | `backend/sql/setup.sql` |
| AI service | **Implemented (isolated).** FastAPI service calling Sarvam Chat Completions (`sarvam-105b` default) for `/plan`, `/lesson`, `/evaluate` with `Authorization: Bearer <AI_SECRET>`. | `ai_service/README.md`, `ai_service/app/contracts.py`, `ai_service/app/engine.py` |
| Environment configs | Only `.env.example` files exist; no populated `.env` files or Python virtualenvs exist locally. | `backend/.env.example`, `ai_service/.env.example` |
| Node / Python toolchain | Node `v24.15.0`, npm `11.12.1`, Python `3.13.5`. | Local shell check |

## 2. Frontend Stack & Structure

Because no frontend exists yet, we will scaffold a clean Next.js App Router application in `frontend/`:

- **Framework:** Next.js (App Router) + React + TypeScript
- **Styling:** Tailwind CSS v4 with a restrained, accessible design system
- **Icons:** `lucide-react`
- **Auth:** `@supabase/supabase-js` (Supabase Auth for signup, login, logout, session persistence, and token refresh)
- **State / Data:** Lightweight typed React hooks calling a centralized FastAPI client (`src/lib/api-client.ts`). No direct Supabase database table queries from the browser.

```text
frontend/
  src/
    app/
      (auth)/login/page.tsx
      (auth)/signup/page.tsx
      (app)/dashboard/page.tsx
      (app)/onboarding/page.tsx
      (app)/skills/page.tsx
      (app)/learning-path/page.tsx
      (app)/lessons/page.tsx
      (app)/practice/page.tsx
      (app)/evaluations/[attemptId]/page.tsx
      (app)/progress/page.tsx
      (app)/settings/page.tsx
      layout.tsx
      page.tsx
      globals.css
    components/
      ui/
      layout/
      dashboard/
      skills/
      learning/
      practice/
      evaluation/
      progress/
    lib/
      env.ts
      supabase.ts
      auth.ts
      api-client.ts
      errors.ts
      format.ts
      demo-data.ts        # Opt-in only via NEXT_PUBLIC_DEMO_MODE=true; never used silently
    hooks/
      useAuth.ts
      useApi.ts
    types/
      api.ts
  .env.example
  README.md
```

## 3. Authentication & Security Architecture

- **Learner → Supabase Auth:** Browser uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or publishable key) strictly for Auth (`signUp`, `signInWithPassword`, `signOut`, `getSession`, `onAuthStateChange`, `refreshSession`). Passwords are never stored or sent to FastAPI.
- **Learner → FastAPI:** Every `/api/*` request attaches `Authorization: Bearer <access_token>` and `Content-Type: application/json` (matching backend CORS allow-list: methods `GET`, `POST`, `PUT`, `PATCH`; headers `Authorization`, `Content-Type`).
- **Expired sessions:** On HTTP `401`, the API client attempts one `supabase.auth.refreshSession()`, retries the request once, and if refresh fails signs the user out and redirects to `/login`.
- **Forbidden secrets & patterns:**
  - `AI_SECRET`, `SARVAM_API_KEY`, and `DATABASE_URL` are never referenced or bundled in `frontend/`.
  - Browser never calls Sarvam directly.
  - Browser never calls `X-Evaluator-Key` or submits `result` in `POST /api/evaluations`.
  - Browser never queries Supabase learner tables directly — FastAPI is the sole source of truth.
- **Backend CORS default:** `FRONTEND_ORIGIN=http://localhost:3000`.

## 4. Public Backend API Base URL & Complete Endpoint Map

Default local base URL: `http://127.0.0.1:8000` (configured via `NEXT_PUBLIC_API_BASE_URL`). All endpoints below are prefixed with `/api` and require a valid Supabase bearer token.

| Resource | Method & Path | Request Body / Query | Response Model | HTTP Status |
|---|---|---|---|---|
| Profile | `GET /api/profile` | — | `ProfileRow` | 200 |
| Profile | `PUT /api/profile` | `{ full_name?, preferred_language? }` (≥1 non-null field) | `ProfileRow` | 200 |
| Skills | `GET /api/skills` | — | `SkillRow[]` (ordered by `skill_name`) | 200 |
| Skills | `GET /api/skills/{skill_id}` | — | `SkillRow` | 200 |
| Goals | `GET /api/goals` | `?limit=1..100&offset=0` | `GoalRow[]` | 200 |
| Goals | `POST /api/goals` | `{ skill_id, goal_title, goal_description?, target_level, current_level? }` | `GoalRow` | 201 |
| Goals | `GET /api/goals/{goal_id}` | — | `GoalRow` | 200 |
| Goals | `PUT /api/goals/{goal_id}` | `{ goal_title?, goal_description?, target_level?, current_level?, status? }` | `GoalRow` | 200 |
| Paths | `GET /api/learning-paths` | `?limit=1..100&offset=0` | `PathRow[]` | 200 |
| Paths | `POST /api/learning-paths` | `{ goal_id }` (triggers AI `/plan`) or full `Path` | `PathRow` | 201 |
| Paths | `GET /api/learning-paths/{path_id}` | — | `PathRow` | 200 |
| Paths | `PUT /api/learning-paths/{path_id}` | `{ completed_steps?, status? }` | `PathRow` | 200 |
| Lessons | `POST /api/lessons` | `{ goal_id, topic }` | `Material { explanation, activity }` | 200 |
| Sessions | `GET /api/sessions` | `?limit=1..100&offset=0` | `SessionRow[]` | 200 |
| Sessions | `POST /api/sessions` | `{ goal_id, session_type }` (`assessment\|lesson\|practice\|interview`) | `SessionRow` | 201 |
| Sessions | `GET /api/sessions/{session_id}` | — | `SessionRow` | 200 |
| Sessions | `PATCH /api/sessions/{session_id}/complete` | No body (idempotent) | `SessionRow` | 200 |
| Attempts | `POST /api/attempts` | `{ session_id, activity_type, submitted_text?, transcript?, submitted_code? }` | `Submission` (`AttemptRow` + `evaluation` + `evaluation_error`) | 201 |
| Attempts | `GET /api/attempts/{attempt_id}` | — | `AttemptRow` | 200 |
| Attempts | `GET /api/sessions/{session_id}/attempts` | `?limit=1..100&offset=0` | `AttemptRow[]` | 200 |
| Evaluations | `POST /api/evaluations` | `{ attempt_id }` (retry; 409 if already evaluated) | `EvaluationRow` | 201 |
| Evaluations | `GET /api/evaluations/{attempt_id}` | — | `EvaluationRow` (404 if pending/unavailable) | 200 |
| Progress | `GET /api/progress/summary` | — | `Progress` | 200 |
| Progress | `GET /api/progress/history` | `?limit=1..100&offset=0` | `Event[]` | 200 |
| Progress | `GET /api/progress/{skill_id}` | — | `Progress` | 200 |

## 5. Response Schema Constraints & Edge Cases

- **Strict validation (`extra="forbid"`):** Never send unexpected keys or `null` values in `PUT` bodies (`Changes` rejects nulls and empty bodies).
- **Lessons (`POST /api/lessons`):** Returns **only** `{ explanation: string, activity: string }`. Do not expect `lesson_title`, `examples`, `key_points`, or `practice_questions`. Lessons are **not persisted** in the backend database.
- **Learning paths (`recommended_steps`):** Backend accepts `Array<string | dict>`. Person 2's AI service emits `{ topic, activity_description, recommended_difficulty }`. Frontend normalizes both plain strings and structured step objects.
- **Attempts (`POST /api/attempts`):**
  - Requires at least one of `submitted_text`, `transcript`, or `submitted_code` containing non-whitespace text (`\S`).
  - Rejected with `409` if the session is already `completed`.
  - **Crucial:** HTTP `201` commits the attempt even if AI evaluation fails. The response has `evaluation: EvaluationRow | null` and `evaluation_error: string | null`.
  - If `evaluation` is `null`, UI displays an explicit pending state and retries via `POST /api/evaluations` using the saved `attempt.id` — never by re-submitting `POST /api/attempts`.
  - If `POST /api/evaluations` returns `409`, fetch `GET /api/evaluations/{attempt_id}` because a concurrent evaluation likely succeeded.
- **Evaluations (`evidence`):** Schema permits `string[]`, `object[]`, mixed `(string | object)[]`, or a plain `object`. Frontend renders all shapes safely.
- **Progress (`average_score`):** Returns `null` until at least one evaluation exists. Display `—` / `"Not scored yet"`, never `0`.
- **Error shapes:** FastAPI returns `{"detail": "..."}` or `{"detail": [{"loc": [...], "msg": "..."}]}` (422). Client parses both into user-friendly messages.
- **Seeded skills:** `Spoken English`, `Python Fundamentals`, `Interview Communication`. UUIDs are generated per database install — always fetch from `GET /api/skills`.

## 6. Current AI Capabilities & Confirmed Backend Limitations

1. **No audio upload / speech-to-text endpoint.** Spoken English practice supports text **transcript** submission (`transcript` field). A disabled/informative audio-recording note explains this backend gap rather than faking recording.
2. **No Python code execution sandbox.** Python Fundamentals accepts `submitted_code` text for AI coaching review only. The UI explicitly states code is **not executed** or unit-tested.
3. **No structured recommendations endpoint (`POST /api/recommendations`).** UI renders `evaluation.next_recommendation` (plain text) instead.
4. **No lesson persistence.** Reloading the lesson page requires re-generating via `POST /api/lessons` (the UI keeps the active lesson in session memory for quick practice navigation and tells the user clearly).
5. **No server-assigned questions or rubrics.** `backend/app/main.py` does not currently send `skill`, `preferred_language`, `activity`, `question`, `expected_answer`, or `evaluation_rubric` to `ai_service`. As noted in `ai_service/README.md`, evaluations are therefore **formative coaching estimates**, not objective grading.
6. **Manual progress advancement.** Path `completed_steps`, path `status`, goal `current_level`, and session completion (`PATCH /api/sessions/{id}/complete`) require explicit API calls from the frontend.
7. **Evaluation history listing.** There is no `GET /api/evaluations` bulk route; recent evaluated attempts are linked from `GET /api/progress/history` (`event_type === "evaluated"`, `event_data.id` is evaluation ID) or by listing session attempts via `GET /api/sessions/{session_id}/attempts` and fetching `GET /api/evaluations/{attempt_id}`.
   - *Note:* In `backend/app/main.py`, `db.event(current["skill_id"], "evaluated", row)` writes `event_data: {"id": "<evaluation_id>"}` (not `attempt_id`). The UI therefore discovers `attempt_id` reliably from `GET /api/sessions` → `GET /api/sessions/{session_id}/attempts`.

## 7. Backend Contract Requests for Future Iterations

- Include `attempt_id` in `evaluated` progress event `event_data` so history entries can link directly to `/evaluations/[attemptId]`.
- Wire `skill`, `preferred_language`, `activity`, `question`, `expected_answer`, and `evaluation_rubric` into `/plan`, `/lesson`, and `/evaluate` payloads (already accepted as optional fields by `ai_service`).
- Add `POST /api/recommendations` and persist generated lessons (`GET/POST /api/lessons`).
- Add audio transcription endpoint (e.g., `POST /api/audio/transcribe` backed by Sarvam STT server-side) if voice recording is required.
- Add sandboxed Python execution service if automated code test grading is required.

## 8. Development Preview Mode Policy

Because live Supabase and Sarvam credentials are absent in this environment, the frontend supports an **opt-in** `NEXT_PUBLIC_DEMO_MODE=true` flag strictly for UI verification and screenshots.

- Default (`NEXT_PUBLIC_DEMO_MODE=false` or unset): **100% live mode** calling Supabase Auth and FastAPI. No mock data is ever returned on API failure.
- When `NEXT_PUBLIC_DEMO_MODE=true`: A persistent amber banner displays `"Demo Preview Mode — Simulated local data (not connected to live backend)"` on every screen so mocked state can never be mistaken for live backend data.
