/**
 * Exact TypeScript mirrors of FastAPI Pydantic models in backend/app/models.py
 * and AI service structured step convention in ai_service/app/contracts.py.
 */

export type GoalStatus = "active" | "paused" | "completed";
export type SessionType = "assessment" | "lesson" | "practice" | "interview";
export type SessionStatus = "active" | "completed";
export type Difficulty = "easy" | "medium" | "hard";

export interface ProfileRow {
  id: string;
  created_at: string;
  email: string | null;
  full_name: string;
  preferred_language: string;
}

export interface ProfileUpdate {
  full_name?: string;
  preferred_language?: string;
}

export interface SkillRow {
  id: string;
  created_at: string;
  skill_name: string;
  description: string;
  category: string;
}

export interface GoalCreate {
  skill_id: string;
  goal_title: string;
  goal_description?: string | null;
  target_level: string;
  current_level?: string | null;
}

export interface GoalUpdate {
  goal_title?: string;
  goal_description?: string;
  target_level?: string;
  current_level?: string;
  status?: GoalStatus;
}

export interface GoalRow {
  id: string;
  user_id: string;
  skill_id: string;
  goal_title: string;
  goal_description: string | null;
  target_level: string;
  current_level: string | null;
  status: GoalStatus;
  created_at: string;
}

export interface StructuredStep {
  topic?: string;
  activity_description?: string;
  recommended_difficulty?: Difficulty;
  [key: string]: unknown;
}

export type RecommendedStep = string | StructuredStep;

export interface PlanCreate {
  goal_id: string;
  path_title?: string;
  learning_objectives?: string[];
  recommended_steps?: RecommendedStep[];
}

export interface PathUpdate {
  completed_steps?: number;
  status?: GoalStatus;
}

export interface PathRow {
  id: string;
  user_id: string;
  skill_id: string;
  goal_id: string;
  path_title: string;
  learning_objectives: string[];
  recommended_steps: RecommendedStep[];
  completed_steps: number;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface LessonRequest {
  goal_id: string;
  topic: string;
}

/** Exact current contract from POST /api/lessons (no extra fields). */
export interface LessonMaterial {
  explanation: string;
  activity: string;
}

export interface SessionCreate {
  goal_id: string;
  session_type: SessionType;
}

export interface SessionRow {
  id: string;
  user_id: string;
  skill_id: string;
  goal_id: string;
  session_type: SessionType;
  status: SessionStatus;
  started_at: string;
  completed_at: string | null;
}

export interface AttemptCreate {
  session_id: string;
  activity_type: string;
  submitted_text?: string | null;
  transcript?: string | null;
  submitted_code?: string | null;
}

export interface AttemptRow {
  id: string;
  user_id: string;
  session_id: string;
  activity_type: string;
  submitted_text: string | null;
  transcript: string | null;
  submitted_code: string | null;
  created_at: string;
}

export type EvidenceItem = string | Record<string, unknown>;
export type EvidencePayload = EvidenceItem[] | Record<string, unknown>;

export interface EvaluationRow {
  id: string;
  user_id: string;
  attempt_id: string;
  overall_score: number;
  rubric_scores: Record<string, number>;
  strengths: string[];
  improvement_areas: string[];
  evidence: EvidencePayload;
  feedback: string;
  next_recommendation: string;
  created_at: string;
}

export interface SubmissionRow extends AttemptRow {
  evaluation: EvaluationRow | null;
  evaluation_error: string | null;
}

export interface EvaluationRetryRequest {
  attempt_id: string;
}

export interface ProgressSummary {
  sessions_started: number;
  sessions_completed: number;
  attempts: number;
  evaluations: number;
  average_score: number | null;
}

export type ProgressEventType =
  | "goal_created"
  | "goal_updated"
  | "path_created"
  | "path_updated"
  | "session_started"
  | "session_completed"
  | "attempt_submitted"
  | "evaluated"
  | string;

export interface ProgressEvent {
  id: string;
  user_id: string;
  skill_id: string;
  event_type: ProgressEventType;
  event_data: { id?: string; [key: string]: unknown };
  created_at: string;
}

export interface NormalizedStep {
  index: number;
  topic: string;
  description: string;
  difficulty: Difficulty | null;
  raw: RecommendedStep;
}

export interface ValidationIssue {
  loc?: (string | number)[];
  msg: string;
}

export interface FastApiErrorBody {
  detail?: string | ValidationIssue[];
}
