from datetime import datetime, timezone
from uuid import UUID

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import get_settings
from app.contracts import Material, Plan, Result
from app.engine import LearningEngine
from app.exceptions import ProviderTimeout
from app.main import app, get_engine
from app.sarvam_client import SarvamClient

USER = "00000000-0000-4000-8000-000000000001"
SKILL = "00000000-0000-4000-8000-000000000002"
GOAL = "00000000-0000-4000-8000-000000000003"
SESSION = "00000000-0000-4000-8000-000000000004"
ATTEMPT = "00000000-0000-4000-8000-000000000005"
TIME = "2026-01-01T10:00:00+00:00"


def goal():
    return {"id": GOAL, "user_id": USER, "skill_id": SKILL, "goal_title": "Introduce myself", "goal_description": None,
            "target_level": "B1", "current_level": "A2", "status": "active", "created_at": TIME}


def evaluation_body():
    return {"attempt": {"id": ATTEMPT, "session_id": SESSION, "user_id": USER, "activity_type": "voice", "submitted_text": None,
            "transcript": "Hello, I am Anu.", "submitted_code": None, "created_at": TIME},
            "session": {"id": SESSION, "user_id": USER, "skill_id": SKILL, "goal_id": GOAL, "session_type": "practice",
            "status": "active", "started_at": TIME, "completed_at": None}, "goal": goal()}


class FakeEngine:
    def generate_learning_path(self, _):
        return Plan(path_title="Meet a teammate", learning_objectives=["Give an introduction"], recommended_steps=[{"topic": "Greetings", "activity_description": "Say your name and role.", "recommended_difficulty": "easy"}])

    def generate_lesson(self, _):
        return Material(explanation="Start with a greeting and give your name.", activity="Introduce yourself with your name and role.")

    def evaluate_attempt(self, _):
        return Result(overall_score=75, rubric_scores={"greeting": 100, "detail": 50}, strengths=["Clear greeting"], improvement_areas=["Include your role"], evidence=["Hello, I am Anu."], feedback="Add your role after your name.", next_recommendation="Repeat the introduction with your role.")


@pytest.fixture(autouse=True)
def configured(monkeypatch):
    monkeypatch.setenv("AI_SECRET", "test-secret")
    get_settings.cache_clear()
    app.dependency_overrides[get_engine] = lambda: FakeEngine()
    yield
    app.dependency_overrides.clear()
    get_settings.cache_clear()


def client():
    return TestClient(app)


def headers():
    return {"Authorization": "Bearer test-secret"}


def test_authentication_is_required():
    response = client().post("/plan", json={"goal": goal()})
    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid service credentials"}


def test_plan_exact_contract():
    response = client().post("/plan", headers=headers(), json={"goal": goal()})
    assert response.status_code == 200
    assert response.json() == {"path_title": "Meet a teammate", "learning_objectives": ["Give an introduction"], "recommended_steps": [{"topic": "Greetings", "activity_description": "Say your name and role.", "recommended_difficulty": "easy"}]}


def test_lesson_returns_only_current_fields():
    response = client().post("/lesson", headers=headers(), json={"goal": goal(), "topic": "Greetings"})
    assert response.status_code == 200
    assert response.json() == {"explanation": "Start with a greeting and give your name.", "activity": "Introduce yourself with your name and role."}


def test_evaluate_current_payload_without_proposed_context():
    response = client().post("/evaluate", headers=headers(), json=evaluation_body())
    assert response.status_code == 200
    assert response.json()["overall_score"] == 75


def test_invalid_context_and_extra_fields_are_rejected():
    body = evaluation_body()
    body["unexpected"] = True
    assert client().post("/evaluate", headers=headers(), json=body).status_code == 422
    body = evaluation_body()
    body["session"]["goal_id"] = SKILL
    assert client().post("/evaluate", headers=headers(), json=body).status_code == 422
    body = evaluation_body()
    body["attempt"]["transcript"] = None
    assert client().post("/evaluate", headers=headers(), json=body).status_code == 422


def test_result_rejects_out_of_range_score():
    with pytest.raises(Exception):
        Result.model_validate({"overall_score": 101, "rubric_scores": {}, "strengths": [], "improvement_areas": [], "evidence": [], "feedback": "x", "next_recommendation": "x"})


def test_response_models_reject_extra_provider_fields():
    with pytest.raises(Exception):
        Material.model_validate({"explanation": "x", "activity": "y", "lesson_title": "not allowed"})


def test_client_rejects_invalid_model_json():
    settings = get_settings().model_copy(update={"sarvam_api_key": SecretStr("provider-key")})
    transport = httpx.MockTransport(lambda request: httpx.Response(200, json={"choices": [{"message": {"content": "not json"}}]}))
    sarvam = SarvamClient(settings, httpx.Client(transport=transport))
    with pytest.raises(Exception):
        sarvam.complete(system="x", user="y", output_model=Plan)


def test_client_maps_timeout(monkeypatch):
    settings = get_settings().model_copy(update={"sarvam_api_key": SecretStr("provider-key")})
    transport = httpx.MockTransport(lambda request: (_ for _ in ()).throw(httpx.ReadTimeout("slow")))
    sarvam = SarvamClient(settings, httpx.Client(transport=transport))
    with pytest.raises(ProviderTimeout):
        sarvam.complete(system="x", user="y", output_model=Plan)


def test_missing_sarvam_key_is_a_safe_503(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    get_settings.cache_clear()
    app.dependency_overrides.pop(get_engine)
    response = client().post("/plan", headers=headers(), json={"goal": goal()})
    assert response.status_code == 503
    assert response.json() == {"detail": "Provider unavailable"}
