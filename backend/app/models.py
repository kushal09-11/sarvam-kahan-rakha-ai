from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Text = Annotated[str, StringConstraints(min_length=1, max_length=30000, pattern=r"\S")]
Score = Annotated[float, Field(ge=0, le=100, allow_inf_nan=False)]
Status = Literal["active", "paused", "completed"]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Changes(Body):
    @model_validator(mode="after")
    def validate_changes(self):
        if not self.model_fields_set or any(getattr(self, k) is None for k in self.model_fields_set):
            raise ValueError("Provide at least one change and omit null fields")
        return self


class Profile(Changes):
    full_name: Label | None = None
    preferred_language: Label | None = None


class Goal(Body):
    skill_id: UUID
    goal_title: Label
    goal_description: Text | None = None
    target_level: Label
    current_level: Label | None = None


class GoalChanges(Changes):
    goal_title: Label | None = None
    goal_description: Text | None = None
    target_level: Label | None = None
    current_level: Label | None = None
    status: Status | None = None


class GoalRef(Body):
    goal_id: UUID


class Plan(Body):
    path_title: Label
    learning_objectives: list[Label] = Field(min_length=1, max_length=100)
    recommended_steps: list[Text | dict] = Field(min_length=1, max_length=100)


class Path(Plan, GoalRef):
    pass


class PathChanges(Changes):
    completed_steps: int | None = Field(None, ge=0, le=100)
    status: Status | None = None


class Session(GoalRef):
    session_type: Literal["assessment", "lesson", "practice", "interview"]


class Attempt(Body):
    session_id: UUID
    activity_type: Label
    submitted_text: Text | None = None
    transcript: Text | None = None
    submitted_code: Text | None = None

    @model_validator(mode="after")
    def has_content(self):
        if not (self.submitted_text or self.transcript or self.submitted_code):
            raise ValueError("Provide submitted_text, transcript or submitted_code")
        return self


class Result(Body):
    overall_score: Score
    rubric_scores: dict[Label, Score]
    strengths: list[Text]
    improvement_areas: list[Text]
    evidence: list[Text | dict] | dict
    feedback: Text
    next_recommendation: Text


class Evaluation(Body):
    attempt_id: UUID
    result: Result | None = None


class Lesson(GoalRef):
    topic: Label


class Material(Body):
    explanation: Text
    activity: Text

class Record(Body):
    id: UUID
    created_at: datetime


class ProfileRow(Record):
    email: str | None
    full_name: str
    preferred_language: str


class SkillRow(Record):
    skill_name: str
    description: str
    category: str


class Owned(Record):
    user_id: UUID


class GoalRow(Owned, Goal):
    status: Status


class PathRow(Owned, Path):
    skill_id: UUID
    completed_steps: int
    status: Status
    updated_at: datetime


class SessionRow(Session):
    id: UUID
    user_id: UUID
    skill_id: UUID
    status: Literal["active", "completed"]
    started_at: datetime
    completed_at: datetime | None


class EvaluationRow(Owned, Result):
    attempt_id: UUID


class AttemptRow(Owned, Attempt):
    pass


class Submission(AttemptRow):
    evaluation: EvaluationRow | None
    evaluation_error: str | None = None


class Event(Owned):
    skill_id: UUID
    event_type: str
    event_data: dict


class Progress(Body):
    sessions_started: int
    sessions_completed: int
    attempts: int
    evaluations: int
    average_score: float | None
