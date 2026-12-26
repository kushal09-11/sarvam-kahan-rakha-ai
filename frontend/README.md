# SkillSathi AI · Frontend

Practice-first AI learning dashboard built with Next.js (App Router), TypeScript, Tailwind CSS v4, Lucide icons, and Supabase Auth.

## Quick start (Windows PowerShell)

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables (`.env.local`)

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI backend root URL without `/api` (default `http://127.0.0.1:8000`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (Auth only) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon / publishable client key (Auth only) |
| `NEXT_PUBLIC_DEMO_MODE` | `false` by default. Set to `true` only for offline UI preview with clearly badged simulated data |

> **Security:** Never place `DATABASE_URL`, `AI_SECRET`, or `SARVAM_API_KEY` in `frontend/.env.local`. All AI calls go through Person 1's FastAPI backend and Person 2's isolated AI service.

## Connecting to the full local stack

1. **AI service** (`ai_service/`): start on `http://127.0.0.1:8100` with `AI_SECRET` and `SARVAM_API_KEY`.
2. **Backend API** (`backend/`): set `FRONTEND_ORIGIN=http://localhost:3000`, `AI_URL=http://127.0.0.1:8100`, `AI_SECRET`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `DATABASE_URL`, then run `python -m uvicorn app.main:app --reload`.
3. **Frontend** (`frontend/`): populate `.env.local` with `NEXT_PUBLIC_DEMO_MODE=false` and run `npm run dev`.

## Scripts

- `npm run dev` — Start development server on port 3000
- `npm run build` — Production build + TypeScript typecheck
- `npm run lint` — ESLint check

## Routes

| Route | Auth | Purpose |
|---|---|---|
| `/` | Public | Product overview and learning loop |
| `/login` | Public | Supabase Auth sign-in |
| `/signup` | Public | Supabase Auth account creation |
| `/onboarding` | Protected | Select skill + create first goal + generate path |
| `/dashboard` | Protected | Active goal, next step, backend metrics, recent events |
| `/skills` | Protected | Skill catalogue and goal management |
| `/learning-path` | Protected | Objectives, steps, explicit step completion |
| `/lessons` | Protected | `POST /api/lessons` (`explanation` + `activity`) |
| `/practice` | Protected | Create session, submit text/transcript/code, handle pending evaluations |
| `/evaluations/[attemptId]` | Protected | Full score report, rubric, strengths, evidence, retry |
| `/progress` | Protected | Summary, per-skill breakdown, attempts, event history |
| `/settings` | Protected | Profile name and preferred language (`PUT /api/profile`) |

See [`../FRONTEND_INTEGRATION.md`](../FRONTEND_INTEGRATION.md) for the complete API contract audit and current backend limitations.
