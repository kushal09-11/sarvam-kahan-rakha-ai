from contextlib import contextmanager
from functools import lru_cache
from uuid import UUID

import httpx
import psycopg
from fastapi import Depends, HTTPException
from fastapi.encoders import jsonable_encoder
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    supabase_url: str
    supabase_publishable_key: SecretStr
    database_url: SecretStr
    frontend_origin: str = "http://localhost:3000"
    ai_url: str = ""
    ai_secret: SecretStr = SecretStr("")


@lru_cache
def settings():
    return Settings()


def authenticate(token: HTTPAuthorizationCredentials | None = Depends(HTTPBearer(auto_error=False))):
    cfg = settings()
    invalid = HTTPException(401, "Invalid or missing session", headers={"WWW-Authenticate": "Bearer"})
    if not token:
        raise invalid
    try:
        response = httpx.get(cfg.supabase_url.rstrip("/") + "/auth/v1/user", headers={
            "apikey": cfg.supabase_publishable_key.get_secret_value(),
            "Authorization": "Bearer " + token.credentials,
        }, timeout=8)
        if response.status_code in (400, 401, 403):
            raise invalid
        response.raise_for_status()
        user = response.json()
        return UUID(user["id"]), user.get("email")
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        raise HTTPException(503, "Authentication service unavailable") from None


def ask(operation, payload, model):
    cfg = settings()
    if not cfg.ai_url or not cfg.ai_secret.get_secret_value():
        raise HTTPException(503, "AI service not configured")
    try:
        response = httpx.post(cfg.ai_url.rstrip("/") + "/" + operation,
                              headers={"Authorization": "Bearer " + cfg.ai_secret.get_secret_value()},
                              json=jsonable_encoder(payload), timeout=30)
        response.raise_for_status()
        return model.model_validate_json(response.content).model_dump()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "AI service failed or returned invalid data") from None


@contextmanager
def transaction(user):
    uid, email = user
    with psycopg.connect(settings().database_url.get_secret_value(), connect_timeout=6,
                         row_factory=dict_row, prepare_threshold=None) as db:
        db.execute("set local role skillsathi_api")
        db.execute("select set_config('request.jwt.claim.sub', %s, true)", (str(uid),))
        db.execute("""insert into public.profiles(id,email) values (%s,%s)
                      on conflict(id) do nothing""", (uid, email))
        db.execute("""update public.profiles set email=%s where id=%s
                      and email is distinct from %s""", (email, uid, email))
        yield Store(db, uid)


class Store:
    # Table/column names come only from route constants and strict model fields.
    def __init__(self, db, uid):
        self.db = db
        self.uid = uid

    def one(self, table, key, column="id", lock=False):
        query = f"select * from public.{table} where {column}=%s"
        args = [key]
        if table not in ("skills", "profiles"):
            query += " and user_id=%s"
            args.append(self.uid)
        if lock:
            query += " for update"
        row = self.db.execute(query, args).fetchone()
        if not row:
            raise HTTPException(404, "Record not found")
        return row

    def many(self, table, limit, offset, session_id=None):
        order = "started_at" if table == "sessions" else "created_at"
        query = f"select * from public.{table} where user_id=%s"
        args = [self.uid]
        if session_id:
            query += " and session_id=%s"
            args.append(session_id)
        return self.db.execute(query + f" order by {order} desc,id limit %s offset %s",
                               (*args, limit, offset)).fetchall()

    def save(self, table, data, key=None):
        values = [Jsonb(v) if isinstance(v, (dict, list)) else v for v in data.values()]
        if key is None:
            fields = ",".join(data)
            params = ",".join(["%s"] * len(values))
            query = f"insert into public.{table}(user_id,{fields}) values (%s,{params})"
            values.insert(0, self.uid)
        else:
            changes = ",".join(f"{k}=%s" for k in data)
            if table == "learning_paths":
                changes += ",updated_at=now()"
            query = f"update public.{table} set {changes} where id=%s"
            values.append(key)
            if table != "profiles":
                query += " and user_id=%s"
                values.append(self.uid)
        row = self.db.execute(query + " returning *", values).fetchone()
        if not row:
            raise HTTPException(404, "Record not found")
        return row

    def event(self, skill, name, row):
        self.save("progress_events", {"skill_id": skill, "event_type": name,
                                      "event_data": {"id": str(row["id"])}})

    def progress(self, skill=None):
        return self.db.execute("""
            with s as (select id,status from public.sessions where user_id=%s
                       and (%s::uuid is null or skill_id=%s)),
            a as (select id from public.attempts where user_id=%s and session_id in (select id from s))
            select (select count(*) from s) as sessions_started,
                   (select count(*) from s where status='completed') as sessions_completed,
                   (select count(*) from a) as attempts,
                   count(*) as evaluations, round(avg(overall_score),2) as average_score
            from public.evaluations where user_id=%s and attempt_id in (select id from a)
        """, (self.uid, skill, skill, self.uid, self.uid)).fetchone()
