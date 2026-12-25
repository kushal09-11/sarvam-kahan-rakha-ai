import os
import subprocess
from pathlib import Path
from uuid import UUID

import httpx
import pytest
from fastapi.testclient import TestClient

os.environ.update(SUPABASE_URL="https://auth.invalid", SUPABASE_PUBLISHABLE_KEY="public",
                  DATABASE_URL="postgresql://postgres@127.0.0.1:55472/postgres?sslmode=disable",
                  AI_URL="https://ai.invalid", AI_SECRET="test-only",
                  FRONTEND_ORIGIN="http://localhost:3000")

from app.main import app
from app.services import transaction

client = TestClient(app)
result = dict(overall_score=84, rubric_scores={"clarity": 84}, strengths=["clear"],
              improvement_areas=["detail"], evidence=["hello"], feedback="Good",
              next_recommendation="Try again")
plan = dict(path_title="Basics", learning_objectives=["Speak"], recommended_steps=["Introduce yourself"])


@pytest.fixture(scope="module", autouse=True)
def server():
    proc = subprocess.Popen(["node", str(Path(__file__).with_name("server.mjs"))],
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    try:
        assert proc.stdout.readline().strip() == b"ready"
        yield
    finally:
        proc.terminate()
        proc.wait()


@pytest.fixture(autouse=True)
def services(monkeypatch):
    def auth(url, headers, **kwargs):
        assert url == "https://auth.invalid/auth/v1/user"
        assert headers["apikey"] == "public"
        token = headers["Authorization"].split()[-1]
        if token not in ("1", "2"):
            return httpx.Response(401)
        return httpx.Response(200, json={"id": str(UUID(int=int(token))), "email": token+"@example.org"},
                              request=httpx.Request("GET", url))

    def ai(url, headers, json, **kwargs):
        assert headers == {"Authorization": "Bearer test-only"}
        if url.endswith("/evaluate") and json["attempt"]["activity_type"] == "offline":
            raise httpx.ReadTimeout("test")
        data = {"plan": plan, "evaluate": result, "lesson": {"activity":"Talk", "explanation":"Hi"}}
        return httpx.Response(200, json=data[url.split("/")[-1]], request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "get", auth)
    monkeypatch.setattr(httpx, "post", ai)


def call(path, body=None, status=200, who="1", method=None, **headers):
    response = client.request(method or ("POST" if body is not None else "GET"), "/api/"+path,
                              json=body, headers={"Authorization":"Bearer "+who, **headers})
    assert response.status_code == status, (path, response.text)
    return response.json()


def test_auth_and_docs():
    assert client.get("/docs").status_code == 200
    assert len(client.get("/openapi.json").json()["paths"]) == 19
    assert client.get("/api/profile").status_code == 401
    call("profile", status=401, who="bad")
    response = client.options("/api/profile", headers={"Origin":"http://localhost:3000",
                              "Access-Control-Request-Method":"PUT"})
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_profile():
    assert call("profile")["email"] == "1@example.org"
    call("profile", {"full_name":"Anu","preferred_language":"Hindi"}, method="PUT")
    assert call("profile")["preferred_language"] == "Hindi"
    assert call("profile", who="2")["full_name"] == ""
    call("profile", {"user_id":str(UUID(int=2))}, 422, method="PUT")


def test_journey_and_isolation():
    skill, other, _ = call("skills")
    sid = skill["id"]
    assert call("skills/"+sid) == skill
    goal = call("goals", dict(skill_id=sid, goal_title="Speak", target_level="B1"), 201)
    gid = goal["id"]
    assert goal in call("goals")
    call("goals/"+gid, {"current_level":"A2"}, method="PUT")
    ref = {"goal_id":gid}
    path = call("learning-paths", ref, 201)
    pid = path["id"]
    assert path in call("learning-paths")
    call("learning-paths", dict(ref, **plan), 201)
    call("learning-paths/"+pid, {"completed_steps":2}, 422, method="PUT")
    call("learning-paths/"+pid, {"completed_steps":1}, method="PUT")
    assert call("learning-paths/"+pid)["completed_steps"] == 1
    assert call("lessons", dict(ref, topic="Intro"))["activity"] == "Talk"
    session = call("sessions", dict(ref, session_type="practice"), 201)
    assert session in call("sessions")
    route = "sessions/"+session["id"]
    body = dict(session_id=session["id"], activity_type="voice")
    call("attempts", body, 422)
    item = call("attempts", dict(body, transcript="hello"), 201)
    aid = item["id"]
    assert call("attempts/"+aid) in call(route+"/attempts")
    assert call("evaluations/"+aid) == item["evaluation"]
    call("evaluations", {"attempt_id":aid}, 409)
    done = call(route+"/complete", method="PATCH")
    assert done == call(route+"/complete", method="PATCH") == call(route)
    call("attempts", dict(body, submitted_text="late"), 409)
    stats = call("progress/summary")
    assert stats == call("progress/"+sid) == dict(sessions_started=1, sessions_completed=1,
                                                 attempts=1, evaluations=1, average_score=84)
    assert call("progress/"+other["id"])["average_score"] is None
    assert len(call("progress/history")) == 9
    for endpoint in ["goals/"+gid,"learning-paths/"+pid,route,route+"/attempts",
                     "attempts/"+aid,"evaluations/"+aid]:
        call(endpoint, status=404, who="2")
    call("goals/"+gid, {"status":"paused"}, 404, "2", "PUT")
    call("sessions", dict(ref, session_type="practice"), 404, "2")
    assert all(e["user_id"] == str(UUID(int=2)) for e in call("progress/history", who="2"))
    with transaction((UUID(int=2),"2@example.org")) as db:
        assert not db.db.execute("select * from public.learner_goals where id=%s", (gid,)).fetchall()


def test_retry_and_trusted_result():
    goal = call("goals", dict(skill_id=call("skills")[0]["id"], goal_title="Code", target_level="Basic"), 201, "2")
    session = call("sessions", dict(goal_id=goal["id"], session_type="assessment"), 201, "2")
    item = call("attempts", dict(session_id=session["id"], activity_type="offline", submitted_code="pass"), 201, "2")
    assert item["evaluation"] is None
    payload = dict(attempt_id=item["id"])
    call("evaluations", payload, 502, "2")
    payload["result"] = result
    call("evaluations", payload, 403, "2")
    saved = call("evaluations", payload, 201, "2", **{"X-Evaluator-Key":"test-only"})
    assert call("evaluations/"+item["id"], who="2") == saved


def test_database_failure(monkeypatch):
    import psycopg

    def unavailable(*args, **kwargs):
        raise psycopg.OperationalError("private connection information")

    monkeypatch.setattr(psycopg, "connect", unavailable)
    assert call("profile", status=503) == {"detail": "Database unavailable"}


def test_validation_and_missing_records():
    call("skills/not-a-uuid", status=422)
    call("skills/"+str(UUID(int=99)), status=404)
    call("profile", {}, 422, method="PUT")
    call("evaluations", dict(attempt_id=str(UUID(int=99)),
                             result=dict(result, overall_score=101)), 422)
    call("goals?limit=101", status=422)
