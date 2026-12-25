import logging
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse

from .config import get_settings
from .contracts import EvaluationRequest, LessonRequest, Material, Plan, PlanRequest, Result
from .engine import LearningEngine
from .exceptions import ServiceError
from .sarvam_client import SarvamClient
from .security import require_service_auth

logger = logging.getLogger(__name__)
app = FastAPI(title="SkillSathi AI Learning Engine", version="1.0")


def get_engine() -> LearningEngine:
    return LearningEngine(SarvamClient(get_settings()))


Engine = Annotated[LearningEngine, Depends(get_engine)]
Auth = Annotated[None, Depends(require_service_auth)]


@app.exception_handler(ServiceError)
async def service_error(_, exc: ServiceError):
    logger.warning("AI operation failed: status=%s", exc.status_code)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.post("/plan", response_model=Plan)
def plan(body: PlanRequest, _: Auth, engine: Engine) -> Plan:
    return engine.generate_learning_path(body)


@app.post("/lesson", response_model=Material)
def lesson(body: LessonRequest, _: Auth, engine: Engine) -> Material:
    return engine.generate_lesson(body)


@app.post("/evaluate", response_model=Result)
def evaluate(body: EvaluationRequest, _: Auth, engine: Engine) -> Result:
    return engine.evaluate_attempt(body)
