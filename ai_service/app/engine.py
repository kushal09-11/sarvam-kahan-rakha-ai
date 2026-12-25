from pydantic import ValidationError

from .contracts import EvaluationRequest, LessonRequest, Material, Plan, PlanRequest, Result
from .exceptions import InvalidProviderResponse
from .prompts import evaluation_prompt, lesson_prompt, plan_prompt
from .sarvam_client import SarvamClient


class LearningEngine:
    def __init__(self, client: SarvamClient):
        self.client = client

    def generate_learning_path(self, request: PlanRequest) -> Plan:
        return self._generate(Plan, "Create a progressive, practice-oriented learning path. Return only the requested JSON.", plan_prompt(request))

    def generate_lesson(self, request: LessonRequest) -> Material:
        return self._generate(Material, "Create a concise, level-appropriate lesson and measurable practice activity. Return only the requested JSON.", lesson_prompt(request))

    def evaluate_attempt(self, request: EvaluationRequest) -> Result:
        instruction = ("Give constructive coaching. Quote only exact learner-answer excerpts as evidence. "
                       "If no question, trusted answer, or rubric is supplied, describe this as a limited formative assessment; "
                       "do not claim objective correctness or invent criteria. Return only the requested JSON.")
        return self._generate(Result, instruction, evaluation_prompt(request))

    def _generate(self, model, system: str, user: str):
        try:
            return model.model_validate(self.client.complete(system=system, user=user, output_model=model))
        except ValidationError as exc:
            raise InvalidProviderResponse() from exc
