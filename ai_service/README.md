# SkillSathi AI Learning Engine

An isolated FastAPI service for the existing SkillSathi backend. It implements only the current authenticated POST contracts: `/plan`, `/lesson`, and `/evaluate`.

## Run locally

From `ai_service` with Python 3.11+:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --port 8100
```

Set `AI_URL=http://127.0.0.1:8100` and the same private `AI_SECRET` in Person 1's backend. Set `SARVAM_API_KEY` only in this service's private environment. The service calls Sarvam's V2 Chat Completions endpoint with `api-subscription-key`, `SARVAM_MODEL` (default `sarvam-105b`), strict JSON schema output, and a 20-second provider budget.

Every request requires `Authorization: Bearer <AI_SECRET>` and returns a bare JSON object. `/lesson` deliberately returns exactly `explanation` and `activity`.

## Wire contract

`POST /plan` accepts the backend's current `{"goal": {...}}` payload and returns:

```json
{"path_title":"Meet a teammate","learning_objectives":["Give an introduction"],"recommended_steps":[{"topic":"Greetings","activity_description":"Say your name and role.","recommended_difficulty":"easy"}]}
```

`POST /lesson` accepts `{"goal": {...}, "topic":"Greetings"}` and returns exactly:

```json
{"explanation":"Start with a greeting and give your name.","activity":"Introduce yourself with your name and role."}
```

`POST /evaluate` accepts `attempt`, `session`, and `goal` objects. It returns the current backend Result fields only: `overall_score`, `rubric_scores`, `strengths`, `improvement_areas`, `evidence`, `feedback`, and `next_recommendation`.

## Test

```powershell
python -m pytest -q
```

Tests mock the provider and never require a Sarvam key.

## Current limitations

The current backend does not provide a skill name, preferred language, assigned activity/question, expected answer, or trusted rubric. These optional proposed fields are accepted when supplied. Without assessment criteria, `/evaluate` produces only a limited formative assessment and must not be treated as objective grading. No audio endpoint or code execution is implemented.
