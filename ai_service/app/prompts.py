import json

from .contracts import EvaluationRequest, LessonRequest, PlanRequest


def plan_prompt(request: PlanRequest) -> str:
    return json.dumps({"goal_title": request.goal.goal_title, "goal_description": request.goal.goal_description,
                       "target_level": request.goal.target_level, "current_level": request.goal.current_level,
                       "skill": request.skill or "Unknown skill", "preferred_language": request.preferred_language or "English"})


def lesson_prompt(request: LessonRequest) -> str:
    return json.dumps({"topic": request.topic, "goal_title": request.goal.goal_title,
                       "current_level": request.goal.current_level, "skill": request.skill or "Unknown skill",
                       "preferred_language": request.preferred_language or "English"})


def evaluation_prompt(request: EvaluationRequest) -> str:
    answer = {key: value for key, value in {
        "submitted_text": request.attempt.submitted_text, "transcript": request.attempt.transcript,
        "submitted_code": request.attempt.submitted_code}.items() if value is not None}
    return json.dumps({"skill": request.skill or "Unknown skill", "activity_type": request.attempt.activity_type,
                       "learner_answer": answer, "goal_title": request.goal.goal_title,
                       "current_level": request.goal.current_level, "activity": request.activity,
                       "question": request.question, "expected_answer": request.expected_answer,
                       "evaluation_rubric": request.evaluation_rubric}, ensure_ascii=False)
