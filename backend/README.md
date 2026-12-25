# SkillSathi API

FastAPI serves the learner journey. Supabase Auth handles sign-in and token refresh. PostgreSQL stores learner state. Person 2 supplies teaching, planning and evaluation over HTTP. The API never executes submitted code.

## Start locally

Use Python 3.11+ and run these PowerShell commands from backend.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

1. In a fresh Supabase project, run [sql/setup.sql](sql/setup.sql) once as the database administrator in SQL Editor. The script creates eight public tables, three skills and a dedicated login. It expects Supabase's existing auth schema and roles.
2. Set a strong password for skillsathi_api using an administrator psql connection and the interactive command `\password skillsathi_api`. Keep the password out of source control. Use the project's connection string with this login and URL-encode the password. For a session pooler use the username skillsathi_api.PROJECT_REF. Use TLS and prefer sslmode=verify-full with the project CA in production.
3. Fill in DATABASE_URL, SUPABASE_URL (project root), SUPABASE_PUBLISHABLE_KEY and FRONTEND_ORIGIN (exact origin without trailing slash) in .env. Use the dedicated database login. Never expose the connection string or AI_SECRET to Next.js. Set AI_URL and AI_SECRET for live AI calls. Use HTTPS outside local development.
4. Run `python -m uvicorn app.main:app --reload`. Open [Swagger](http://127.0.0.1:8000/docs) or [OpenAPI JSON](http://127.0.0.1:8000/openapi.json).
5. Sign in through Supabase Auth in the frontend. Paste the access token alone into Swagger's Authorize dialog. Send `Authorization: Bearer <access_token>` on every /api request. Refresh expired sessions in the frontend.

The backend calls GET /auth/v1/user with the project key and bearer token on each request. The verified ID scopes SQL filters and the transaction-local auth.uid() used by row policies. Profiles are created on first use. Email follows Auth. Authenticated database clients can read their own rows and the catalogue. Writes go through the API.

## Next.js integration

Use JSON and the /api prefix. Replace placeholders with returned UUIDs. Created resources return 201, other successful calls return 200. PUT accepts partial changes. List routes except skills accept limit (1–100, default 50) and offset (default 0), newest first.

| Routes | Example body or result |
| --- | --- |
| GET, PUT /profile | `{"full_name":"Anu","preferred_language":"Hindi"}` |
| GET /skills and /skills/{skill_id} | Select a returned id |
| GET, POST /goals | `{"skill_id":"<skill>","goal_title":"Introduce myself","target_level":"B1"}` |
| GET, PUT /goals/{goal_id} | `{"current_level":"A2"}` after assessment |
| GET, POST /learning-paths | `{"goal_id":"<goal>"}` requests a plan. Include all Plan fields below to save an existing plan |
| GET, PUT /learning-paths/{path_id} | `{"completed_steps":1,"status":"completed"}` |
| POST /lessons | `{"goal_id":"<goal>","topic":"Greetings"}` |
| GET, POST /sessions | `{"goal_id":"<goal>","session_type":"assessment"}` |
| GET /sessions/{session_id} | Returns session, goal, skill and timestamps |
| PATCH /sessions/{session_id}/complete | No body. Safe to repeat |
| POST /attempts | `{"session_id":"<session>","activity_type":"voice","transcript":"Hello, I am Anu."}` |
| GET /attempts/{attempt_id} and /sessions/{session_id}/attempts | Single attempt or list |
| POST /evaluations | `{"attempt_id":"<attempt>"}` retries evaluation |
| GET /evaluations/{attempt_id} | Returns saved feedback and next_recommendation |
| GET /progress/summary and /progress/{skill_id} | Counts and mean score across evaluated attempts |
| GET /progress/history | Events with event_data.id pointing to the changed record |

Session types are assessment, lesson, practice and interview. Send at least one of submitted_text, transcript or submitted_code. Complete the session after submissions. Goal and path statuses are active, paused and completed. The frontend records the assessed level with PUT /goals/{goal_id} and advances completed_steps and status explicitly.

Example GET /progress/summary response (average_score is null until scored)

```json
{"sessions_started":2,"sessions_completed":1,"attempts":3,"evaluations":2,"average_score":81.5}
```

Attempts commit before evaluation. A 201 response contains the attempt fields plus evaluation. If evaluation is null, display evaluation_error and retry via POST /evaluations with the saved attempt ID. A 409 on retry can mean a concurrent evaluation succeeded. Fetch the existing result. A completed session rejects new attempts.

Errors use `{"detail":"Record not found"}` or `{"detail":[{"loc":["body","goal_id"],"msg":"Field required"}]}`. Expect 401 for missing or rejected tokens, 403 for untrusted scores, 404 for missing or inaccessible records, 409 for conflicts, 422 for invalid data, 502 for failed AI calls and 503 for unavailable dependencies.

## Proposed Person 2 contract

Confirm these formats with the AI engineer before live integration. FastAPI posts JSON to AI_URL with a server-only bearer AI_SECRET and a 30-second HTTP timeout. Objects named goal, session and attempt are the corresponding GET response shapes in Swagger. Treat all learner content as untrusted. No learner tokens are forwarded.

- POST /plan receives `{"goal":{...}}` and returns a Plan such as `{"path_title":"Greetings","learning_objectives":["Introduce yourself"],"recommended_steps":["Say hello"]}`.
- POST /lesson receives `{"goal":{...},"topic":"Greetings"}` and returns `{"explanation":"Start with a greeting.","activity":"Introduce yourself."}`.
- POST /evaluate receives `{"attempt":{...},"session":{...},"goal":{...}}` and returns the following result shape. Scores are coaching estimates from 0 to 100.

```json
{
  "overall_score": 84,
  "rubric_scores": {"clarity": 84},
  "strengths": ["Clear introduction"],
  "improvement_areas": ["Add context"],
  "evidence": ["I am Anu"],
  "feedback": "Your name was clear. Add one detail about yourself.",
  "next_recommendation": "Introduce yourself to a teammate."
}
```

A trusted backend with the learner's bearer token can also POST /api/evaluations with X-Evaluator-Key equal to AI_SECRET and `{"attempt_id":"<attempt>","result":{...}}`. Keep this header server-side. Only one evaluation per attempt is stored.

## Reproduce tests

With Node.js 22+ installed, from backend in the activated environment run

```powershell
python -m pip install pytest
npm.cmd install --prefix tests --ignore-scripts
python -m pytest -q
```

The suite starts disposable PostgreSQL via PGlite on 127.0.0.1:55472, creates two synthetic Auth users, emulates auth.uid(), runs the actual setup script and mocks outbound Auth and AI HTTP responses. Use a trusted local machine with that port free. No hosted credentials are needed.

Local result was 6 passed with one Starlette/AnyIO deprecation warning. Coverage includes Swagger, CORS, bearer validation, the learner lifecycle, cross-user isolation including direct SQL, invalid requests, database errors and AI retries. Hosted Supabase, live AI, deployment and concurrent load remain unverified. Before launch repeat the journey with two real test accounts and verify the second sees 404 for the first account's goal.
