import secrets
from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import models as m
from .services import Store, ask, authenticate, settings, transaction

app = FastAPI(title="SkillSathi AI", version="1.0")
app.add_middleware(CORSMiddleware, allow_origins=[settings().frontend_origin],
                   allow_methods=["GET", "POST", "PUT", "PATCH"],
                   allow_headers=["Authorization", "Content-Type"])
api = APIRouter(prefix="/api")


@app.exception_handler(RequestValidationError)
async def invalid(_, exc):
    return JSONResponse({"detail": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()]}, 422)


@app.exception_handler(psycopg.Error)
async def database_error(_, exc):
    if isinstance(exc, psycopg.errors.UniqueViolation):
        return JSONResponse({"detail": "Record already exists"}, 409)
    if isinstance(exc, (psycopg.IntegrityError, psycopg.DataError)):
        return JSONResponse({"detail": "Invalid relation or value outside allowed range"}, 422)
    return JSONResponse({"detail": "Database unavailable"}, 503)


User = Annotated[tuple, Depends(authenticate)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]


def store(user: User):
    with transaction(user) as db:
        yield db


DB = Annotated[Store, Depends(store, scope="function")]


@api.get("/profile")
def profile(db: DB) -> m.ProfileRow:
    return db.one("profiles", db.uid)


@api.put("/profile")
def update_profile(body: m.Profile, db: DB) -> m.ProfileRow:
    return db.save("profiles", body.model_dump(exclude_unset=True), db.uid)


@api.get("/skills")
def skills(db: DB) -> list[m.SkillRow]:
    return db.db.execute("select * from public.skills order by skill_name").fetchall()


@api.get("/skills/{skill_id}")
def skill(skill_id: UUID, db: DB) -> m.SkillRow:
    return db.one("skills", skill_id)


@api.post("/goals", status_code=201)
def create_goal(body: m.Goal, db: DB) -> m.GoalRow:
    db.one("skills", body.skill_id)
    row = db.save("learner_goals", body.model_dump())
    db.event(body.skill_id, "goal_created", row)
    return row


@api.get("/goals")
def goals(db: DB, limit: Limit = 50, offset: Offset = 0) -> list[m.GoalRow]:
    return db.many("learner_goals", limit, offset)


@api.get("/goals/{goal_id}")
def goal(goal_id: UUID, db: DB) -> m.GoalRow:
    return db.one("learner_goals", goal_id)


@api.put("/goals/{goal_id}")
def update_goal(goal_id: UUID, body: m.GoalChanges, db: DB) -> m.GoalRow:
    row = db.save("learner_goals", body.model_dump(exclude_unset=True), goal_id)
    db.event(row["skill_id"], "goal_updated", row)
    return row


@api.post("/learning-paths", status_code=201)
def create_path(body: m.Path | m.GoalRef, user: User) -> m.PathRow:
    with transaction(user) as db:
        target = db.one("learner_goals", body.goal_id)
    data = (body.model_dump(exclude={"goal_id"}) if isinstance(body, m.Path)
            else ask("plan", {"goal": target}, m.Plan))
    with transaction(user) as db:
        row = db.save("learning_paths", dict(data, goal_id=body.goal_id, skill_id=target["skill_id"]))
        db.event(row["skill_id"], "path_created", row)
        return row


@api.get("/learning-paths")
def paths(db: DB, limit: Limit = 50, offset: Offset = 0) -> list[m.PathRow]:
    return db.many("learning_paths", limit, offset)


@api.get("/learning-paths/{path_id}")
def path(path_id: UUID, db: DB) -> m.PathRow:
    return db.one("learning_paths", path_id)


@api.put("/learning-paths/{path_id}")
def update_path(path_id: UUID, body: m.PathChanges, db: DB) -> m.PathRow:
    row = db.save("learning_paths", body.model_dump(exclude_unset=True), path_id)
    db.event(row["skill_id"], "path_updated", row)
    return row


@api.post("/lessons")
def lesson(body: m.Lesson, user: User) -> m.Material:
    with transaction(user) as db:
        target = db.one("learner_goals", body.goal_id)
    return ask("lesson", {"goal": target, "topic": body.topic}, m.Material)


@api.post("/sessions", status_code=201)
def start_session(body: m.Session, db: DB) -> m.SessionRow:
    target = db.one("learner_goals", body.goal_id)
    row = db.save("sessions", dict(body.model_dump(), skill_id=target["skill_id"]))
    db.event(row["skill_id"], "session_started", row)
    return row


@api.get("/sessions")
def sessions(db: DB, limit: Limit = 50, offset: Offset = 0) -> list[m.SessionRow]:
    return db.many("sessions", limit, offset)


@api.get("/sessions/{session_id}")
def session(session_id: UUID, db: DB) -> m.SessionRow:
    return db.one("sessions", session_id)


@api.patch("/sessions/{session_id}/complete")
def complete(session_id: UUID, db: DB) -> m.SessionRow:
    row = db.one("sessions", session_id, lock=True)
    if row["status"] == "active":
        row = db.save("sessions", {"status": "completed", "completed_at": datetime.now(timezone.utc)}, session_id)
        db.event(row["skill_id"], "session_completed", row)
    return row


def evaluate(user, attempt_id, result=None):
    with transaction(user) as db:
        attempt = db.one("attempts", attempt_id)
        current = db.one("sessions", attempt["session_id"])
        target = db.one("learner_goals", current["goal_id"])
        if db.db.execute("select 1 from public.evaluations where user_id=%s and attempt_id=%s",
                         (db.uid, attempt_id)).fetchone():
            raise HTTPException(409, "Already evaluated")
    data = result.model_dump() if result else ask("evaluate", {
        "attempt": attempt, "session": current, "goal": target}, m.Result)
    with transaction(user) as db:
        row = db.save("evaluations", dict(data, attempt_id=attempt_id))
        db.event(current["skill_id"], "evaluated", row)
        return row


@api.post("/attempts", status_code=201)
def submit(body: m.Attempt, user: User) -> m.Submission:
    with transaction(user) as db:
        current = db.one("sessions", body.session_id, lock=True)
        if current["status"] != "active":
            raise HTTPException(409, "Session is complete")
        row = db.save("attempts", body.model_dump())
        db.event(current["skill_id"], "attempt_submitted", row)
    try:
        row["evaluation"] = evaluate(user, row["id"])
    except (HTTPException, psycopg.Error) as exc:
        row["evaluation"] = None
        row["evaluation_error"] = exc.detail if isinstance(exc, HTTPException) else "Database error"
    return row


@api.get("/attempts/{attempt_id}")
def attempt(attempt_id: UUID, db: DB) -> m.AttemptRow:
    return db.one("attempts", attempt_id)


@api.get("/sessions/{session_id}/attempts")
def session_attempts(session_id: UUID, db: DB, limit: Limit = 50, offset: Offset = 0) -> list[m.AttemptRow]:
    db.one("sessions", session_id)
    return db.many("attempts", limit, offset, session_id)


@api.post("/evaluations", status_code=201)
def create_evaluation(body: m.Evaluation, user: User, x_evaluator_key: str | None = Header(None)) -> m.EvaluationRow:
    """Send attempt_id to retry. Supplying result requires a trusted evaluator key."""
    if body.result:
        key = settings().ai_secret.get_secret_value()
        if not key or not secrets.compare_digest(key.encode(), (x_evaluator_key or "").encode()):
            raise HTTPException(403, "Trusted evaluator required")
    return evaluate(user, body.attempt_id, body.result)


@api.get("/evaluations/{attempt_id}")
def evaluation(attempt_id: UUID, db: DB) -> m.EvaluationRow:
    return db.one("evaluations", attempt_id, "attempt_id")


@api.get("/progress/summary")
def summary(db: DB) -> m.Progress:
    return db.progress()


@api.get("/progress/history")
def history(db: DB, limit: Limit = 50, offset: Offset = 0) -> list[m.Event]:
    return db.many("progress_events", limit, offset)


@api.get("/progress/{skill_id}")
def skill_progress(skill_id: UUID, db: DB) -> m.Progress:
    db.one("skills", skill_id)
    return db.progress(skill_id)


app.include_router(api)
