from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Text = Annotated[str, StringConstraints(min_length=1, max_length=30000, pattern=r"\S")]
Score = Annotated[float, Field(ge=0, le=100, allow_inf_nan=False)]
Difficulty = Literal["easy", "medium", "hard"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class GoalContext(StrictModel):
    id: UUID
    user_id: UUID
    skill_id: UUID
    goal_title: Label
    goal_description: Text | None
    target_level: Label
    current_level: Label | None
    status: Literal["active", "paused", "completed"]
    created_at: datetime


class AttemptContext(StrictModel):
    id: UUID
    session_id: UUID
    user_id: UUID
    activity_type: Label
    submitted_text: Text | None
    transcript: Text | None
    submitted_code: Text | None
    created_at: datetime

    @model_validator(mode="after")
    def has_submission(self):
        if not (self.submitted_text or self.transcript or self.submitted_code):
            raise ValueError("Provide submitted_text, transcript or submitted_code")
        return self


class SessionContext(StrictModel):
    id: UUID
    user_id: UUID
    skill_id: UUID
    goal_id: UUID
    session_type: Literal["assessment", "lesson", "practice", "interview"]
    status: Literal["active", "completed"]
    started_at: datetime
    completed_at: datetime | None


class PlanRequest(StrictModel):
    goal: GoalContext
    skill: Label | None = None
    preferred_language: Label | None = None


class LessonRequest(PlanRequest):
    topic: Label


class EvaluationRequest(StrictModel):
    attempt: AttemptContext
    session: SessionContext
    goal: GoalContext
    skill: Label | None = None
    preferred_language: Label | None = None
    activity: Text | None = None
    question: Text | None = None
    expected_answer: Text | None = None
    evaluation_rubric: dict[Label, Text] | None = None

    @model_validator(mode="after")
    def matching_context(self):
        if self.attempt.user_id != self.session.user_id or self.goal.user_id != self.session.user_id:
            raise ValueError("Attempt, session and goal must belong to the same learner")
        if self.attempt.session_id != self.session.id:
            raise ValueError("Attempt must belong to the supplied session")
        if self.session.goal_id != self.goal.id or self.session.skill_id != self.goal.skill_id:
            raise ValueError("Session and goal must match")
        return self


class Step(StrictModel):
    topic: Label
    activity_description: Text
    recommended_difficulty: Difficulty


class Plan(StrictModel):
    path_title: Label
    learning_objectives: list[Label] = Field(min_length=1, max_length=100)
    recommended_steps: list[Text | Step] = Field(min_length=1, max_length=100)


class Material(StrictModel):
    explanation: Text
    activity: Text


class Result(StrictModel):
    overall_score: Score
    rubric_scores: dict[Label, Score]
    strengths: list[Text]
    improvement_areas: list[Text]
    evidence: list[Text | dict[str, Any]] | dict[str, Any]
    feedback: Text
    next_recommendation: Text
