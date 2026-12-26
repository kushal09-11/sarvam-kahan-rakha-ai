/**
 * Strictly opt-in local preview store (NEXT_PUBLIC_DEMO_MODE=true ONLY).
 * Mirrors every exact Pydantic shape from backend/app/models.py so UI flows
 * and screenshots can be verified before live Supabase/Sarvam keys are set.
 * Never imported when demo mode is off, and never masks live API failures.
 */

import type {
  AttemptCreate,
  AttemptRow,
  EvaluationRow,
  GoalCreate,
  GoalRow,
  GoalUpdate,
  LessonMaterial,
  LessonRequest,
  PathRow,
  PathUpdate,
  PlanCreate,
  ProfileRow,
  ProfileUpdate,
  ProgressEvent,
  ProgressSummary,
  SessionCreate,
  SessionRow,
  SkillRow,
  SubmissionRow,
} from "@/types/api";
import { ApiError } from "./errors";

const STORAGE_KEY = "skillsathi_demo_db_v1";
const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";

interface DemoDb {
  profile: ProfileRow;
  skills: SkillRow[];
  goals: GoalRow[];
  paths: PathRow[];
  sessions: SessionRow[];
  attempts: AttemptRow[];
  evaluations: EvaluationRow[];
  events: ProgressEvent[];
}

function nowIso(): string {
  return new Date().toISOString();
}

function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `demo-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function seedDb(): DemoDb {
  const spokenId = "10000000-0000-4000-8000-000000000001";
  const pythonId = "10000000-0000-4000-8000-000000000002";
  const interviewId = "10000000-0000-4000-8000-000000000003";

  const goalId = "20000000-0000-4000-8000-000000000001";
  const pathId = "30000000-0000-4000-8000-000000000001";
  const session1Id = "40000000-0000-4000-8000-000000000001";
  const attempt1Id = "50000000-0000-4000-8000-000000000001";
  const eval1Id = "60000000-0000-4000-8000-000000000001";

  const t0 = new Date(Date.now() - 86400000 * 3).toISOString();
  const t1 = new Date(Date.now() - 86400000 * 2).toISOString();
  const t2 = new Date(Date.now() - 86400000).toISOString();

  return {
    profile: {
      id: DEMO_USER_ID,
      full_name: "Anu Sharma",
      email: "anu@college.edu",
      preferred_language: "English",
      created_at: t0,
    },
    skills: [
      {
        id: spokenId,
        skill_name: "Spoken English",
        description: "Practise everyday conversations.",
        category: "Language",
        created_at: t0,
      },
      {
        id: pythonId,
        skill_name: "Python Fundamentals",
        description: "Write and debug introductory Python programs.",
        category: "Programming",
        created_at: t0,
      },
      {
        id: interviewId,
        skill_name: "Interview Communication",
        description: "Practise structured interview answers.",
        category: "Career",
        created_at: t0,
      },
    ],
    goals: [
      {
        id: goalId,
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        goal_title: "Speak confidently in campus placements",
        goal_description: "Introduce myself clearly, answer follow-ups without hesitation, and use concise professional phrasing.",
        target_level: "B2",
        current_level: "A2",
        status: "active",
        created_at: t0,
      },
    ],
    paths: [
      {
        id: pathId,
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        goal_id: goalId,
        path_title: "Placement-Ready Spoken English",
        learning_objectives: [
          "Deliver a clear 30-second self-introduction",
          "Explain a college project with structure",
          "Handle polite follow-up questions",
          "Summarize strengths with concrete examples",
        ],
        recommended_steps: [
          {
            topic: "Greetings & Self-Introduction",
            activity_description: "Write or transcribe a 3–4 sentence introduction stating your name, degree, and career interest.",
            recommended_difficulty: "easy",
          },
          {
            topic: "Explaining a Project",
            activity_description: "Describe one project you built: the problem, your contribution, and the outcome.",
            recommended_difficulty: "medium",
          },
          {
            topic: "Clarifying & Follow-up Questions",
            activity_description: "Respond to two interviewer follow-ups calmly using brief transition phrases.",
            recommended_difficulty: "medium",
          },
          {
            topic: "Mock HR Introduction Round",
            activity_description: "Deliver a concise 60-second answer to 'Tell me about yourself' with one concrete achievement.",
            recommended_difficulty: "hard",
          },
        ],
        completed_steps: 1,
        status: "active",
        created_at: t0,
        updated_at: t1,
      },
    ],
    sessions: [
      {
        id: session1Id,
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        goal_id: goalId,
        session_type: "practice",
        status: "completed",
        started_at: t1,
        completed_at: t2,
      },
    ],
    attempts: [
      {
        id: attempt1Id,
        user_id: DEMO_USER_ID,
        session_id: session1Id,
        activity_type: "transcript",
        submitted_text: null,
        transcript: "Hello, my name is Anu Sharma. I am a final-year computer science student interested in frontend engineering. I enjoy building clean web apps.",
        submitted_code: null,
        created_at: t1,
      },
    ],
    evaluations: [
      {
        id: eval1Id,
        user_id: DEMO_USER_ID,
        attempt_id: attempt1Id,
        overall_score: 78,
        rubric_scores: {
          clarity: 84,
          structure: 76,
          specificity: 70,
          tone: 82,
        },
        strengths: [
          "Clear, polite opening greeting with full name and academic context",
          "Natural, professional tone suited for a placement conversation",
        ],
        improvement_areas: [
          "Add one concrete project or result to make your interest memorable",
          "Close with a brief forward-looking sentence about the role you seek",
        ],
        evidence: [
          "Hello, my name is Anu Sharma. I am a final-year computer science student",
          "I enjoy building clean web apps.",
        ],
        feedback:
          "Your introduction is clear and easy to follow. This is a formative coaching estimate based on your transcript. Strengthen specificity by naming one project you built and its outcome.",
        next_recommendation:
          "Move to 'Explaining a Project' and describe one app you built in 4 structured sentences.",
        created_at: t2,
      },
    ],
    events: [
      {
        id: uuid(),
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        event_type: "goal_created",
        event_data: { id: goalId },
        created_at: t0,
      },
      {
        id: uuid(),
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        event_type: "path_created",
        event_data: { id: pathId },
        created_at: t0,
      },
      {
        id: uuid(),
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        event_type: "session_started",
        event_data: { id: session1Id },
        created_at: t1,
      },
      {
        id: uuid(),
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        event_type: "attempt_submitted",
        event_data: { id: attempt1Id },
        created_at: t1,
      },
      {
        id: uuid(),
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        event_type: "evaluated",
        event_data: { id: eval1Id },
        created_at: t2,
      },
      {
        id: uuid(),
        user_id: DEMO_USER_ID,
        skill_id: spokenId,
        event_type: "session_completed",
        event_data: { id: session1Id },
        created_at: t2,
      },
    ],
  };
}

function loadDb(): DemoDb {
  if (typeof window === "undefined") return seedDb();
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as DemoDb;
    } catch {
      // fall through to seed
    }
  }
  const seeded = seedDb();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveDb(db: DemoDb): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }
}

function recordEvent(db: DemoDb, skillId: string, eventType: string, rowId: string): void {
  db.events.unshift({
    id: uuid(),
    user_id: DEMO_USER_ID,
    skill_id: skillId,
    event_type: eventType,
    event_data: { id: rowId },
    created_at: nowIso(),
  });
}

function computeProgress(db: DemoDb, skillId?: string): ProgressSummary {
  const sessions = db.sessions.filter((s) => !skillId || s.skill_id === skillId);
  const sessionIds = new Set(sessions.map((s) => s.id));
  const attempts = db.attempts.filter((a) => sessionIds.has(a.session_id));
  const attemptIds = new Set(attempts.map((a) => a.id));
  const evals = db.evaluations.filter((e) => attemptIds.has(e.attempt_id));
  const avg =
    evals.length > 0
      ? Math.round((evals.reduce((sum, e) => sum + e.overall_score, 0) / evals.length) * 100) / 100
      : null;

  return {
    sessions_started: sessions.length,
    sessions_completed: sessions.filter((s) => s.status === "completed").length,
    attempts: attempts.length,
    evaluations: evals.length,
    average_score: avg,
  };
}

export const demoApi = {
  getProfile(): ProfileRow {
    return loadDb().profile;
  },
  updateProfile(patch: ProfileUpdate): ProfileRow {
    const db = loadDb();
    db.profile = { ...db.profile, ...patch };
    saveDb(db);
    return db.profile;
  },
  listSkills(): SkillRow[] {
    return [...loadDb().skills].sort((a, b) => a.skill_name.localeCompare(b.skill_name));
  },
  getSkill(skillId: string): SkillRow {
    const found = loadDb().skills.find((s) => s.id === skillId);
    if (!found) throw new ApiError(404, "Record not found");
    return found;
  },
  listGoals(): GoalRow[] {
    return loadDb().goals;
  },
  getGoal(goalId: string): GoalRow {
    const found = loadDb().goals.find((g) => g.id === goalId);
    if (!found) throw new ApiError(404, "Record not found");
    return found;
  },
  createGoal(body: GoalCreate): GoalRow {
    const db = loadDb();
    if (!db.skills.some((s) => s.id === body.skill_id)) {
      throw new ApiError(404, "Record not found");
    }
    const row: GoalRow = {
      id: uuid(),
      user_id: DEMO_USER_ID,
      skill_id: body.skill_id,
      goal_title: body.goal_title.trim(),
      goal_description: body.goal_description ?? null,
      target_level: body.target_level,
      current_level: body.current_level ?? null,
      status: "active",
      created_at: nowIso(),
    };
    db.goals.unshift(row);
    recordEvent(db, row.skill_id, "goal_created", row.id);
    saveDb(db);
    return row;
  },
  updateGoal(goalId: string, body: GoalUpdate): GoalRow {
    const db = loadDb();
    const idx = db.goals.findIndex((g) => g.id === goalId);
    if (idx === -1) throw new ApiError(404, "Record not found");
    const updated = { ...db.goals[idx], ...body };
    db.goals[idx] = updated;
    recordEvent(db, updated.skill_id, "goal_updated", updated.id);
    saveDb(db);
    return updated;
  },
  listPaths(): PathRow[] {
    return loadDb().paths;
  },
  getPath(pathId: string): PathRow {
    const found = loadDb().paths.find((p) => p.id === pathId);
    if (!found) throw new ApiError(404, "Record not found");
    return found;
  },
  createPath(body: PlanCreate): PathRow {
    const db = loadDb();
    const goal = db.goals.find((g) => g.id === body.goal_id);
    if (!goal) throw new ApiError(404, "Record not found");
    const skill = db.skills.find((s) => s.id === goal.skill_id);
    const skillName = skill?.skill_name ?? "Selected Skill";
    const row: PathRow = {
      id: uuid(),
      user_id: DEMO_USER_ID,
      skill_id: goal.skill_id,
      goal_id: goal.id,
      path_title: body.path_title ?? `${skillName}: ${goal.goal_title}`,
      learning_objectives: body.learning_objectives ?? [
        `Build core fluency for ${goal.goal_title}`,
        `Practise real-world ${skillName.toLowerCase()} responses`,
        `Incorporate structured feedback to reach ${goal.target_level}`,
      ],
      recommended_steps: body.recommended_steps ?? [
        {
          topic: `${skillName} Foundations`,
          activity_description: `Complete a focused baseline practice tailored to "${goal.goal_title}".`,
          recommended_difficulty: "easy",
        },
        {
          topic: "Guided Application",
          activity_description: "Apply key concepts to a realistic scenario and review the rubric feedback.",
          recommended_difficulty: "medium",
        },
        {
          topic: "Target-Level Challenge",
          activity_description: `Deliver a polished response demonstrating ${goal.target_level} readiness.`,
          recommended_difficulty: "hard",
        },
      ],
      completed_steps: 0,
      status: "active",
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    db.paths.unshift(row);
    recordEvent(db, row.skill_id, "path_created", row.id);
    saveDb(db);
    return row;
  },
  updatePath(pathId: string, body: PathUpdate): PathRow {
    const db = loadDb();
    const idx = db.paths.findIndex((p) => p.id === pathId);
    if (idx === -1) throw new ApiError(404, "Record not found");
    const updated = { ...db.paths[idx], ...body, updated_at: nowIso() };
    db.paths[idx] = updated;
    recordEvent(db, updated.skill_id, "path_updated", updated.id);
    saveDb(db);
    return updated;
  },
  generateLesson(body: LessonRequest): LessonMaterial {
    const db = loadDb();
    const goal = db.goals.find((g) => g.id === body.goal_id);
    if (!goal) throw new ApiError(404, "Record not found");
    return {
      explanation: `Focus on "${body.topic}" in service of your goal: ${goal.goal_title}. Start with a clear main point, support it with one concrete detail or example, and keep your wording direct and easy to follow. Aim for the level of clarity expected at ${goal.target_level}${goal.current_level ? ` as you step up from ${goal.current_level}` : ""}.`,
      activity: `Draft a concise response on "${body.topic}" (3–5 sentences or a short snippet). Include your core message first, add one supporting detail, and end with a clear takeaway. Submit your response in Practice to receive formative coaching feedback.`,
    };
  },
  listSessions(): SessionRow[] {
    return loadDb().sessions;
  },
  getSession(sessionId: string): SessionRow {
    const found = loadDb().sessions.find((s) => s.id === sessionId);
    if (!found) throw new ApiError(404, "Record not found");
    return found;
  },
  createSession(body: SessionCreate): SessionRow {
    const db = loadDb();
    const goal = db.goals.find((g) => g.id === body.goal_id);
    if (!goal) throw new ApiError(404, "Record not found");
    const row: SessionRow = {
      id: uuid(),
      user_id: DEMO_USER_ID,
      skill_id: goal.skill_id,
      goal_id: goal.id,
      session_type: body.session_type,
      status: "active",
      started_at: nowIso(),
      completed_at: null,
    };
    db.sessions.unshift(row);
    recordEvent(db, row.skill_id, "session_started", row.id);
    saveDb(db);
    return row;
  },
  completeSession(sessionId: string): SessionRow {
    const db = loadDb();
    const idx = db.sessions.findIndex((s) => s.id === sessionId);
    if (idx === -1) throw new ApiError(404, "Record not found");
    if (db.sessions[idx].status === "active") {
      db.sessions[idx] = {
        ...db.sessions[idx],
        status: "completed",
        completed_at: nowIso(),
      };
      recordEvent(db, db.sessions[idx].skill_id, "session_completed", sessionId);
      saveDb(db);
    }
    return db.sessions[idx];
  },
  submitAttempt(body: AttemptCreate): SubmissionRow {
    const db = loadDb();
    const session = db.sessions.find((s) => s.id === body.session_id);
    if (!session) throw new ApiError(404, "Record not found");
    if (session.status !== "active") throw new ApiError(409, "Session is complete");
    const content = (body.submitted_text || body.transcript || body.submitted_code || "").trim();
    if (!content) throw new ApiError(422, "Provide submitted_text, transcript or submitted_code");

    const row: AttemptRow = {
      id: uuid(),
      user_id: DEMO_USER_ID,
      session_id: body.session_id,
      activity_type: body.activity_type,
      submitted_text: body.submitted_text ?? null,
      transcript: body.transcript ?? null,
      submitted_code: body.submitted_code ?? null,
      created_at: nowIso(),
    };
    db.attempts.unshift(row);
    recordEvent(db, session.skill_id, "attempt_submitted", row.id);

    const evaluation = buildDemoEvaluation(row, content);
    db.evaluations.unshift(evaluation);
    recordEvent(db, session.skill_id, "evaluated", evaluation.id);
    saveDb(db);

    return {
      ...row,
      evaluation,
      evaluation_error: null,
    };
  },
  getAttempt(attemptId: string): AttemptRow {
    const found = loadDb().attempts.find((a) => a.id === attemptId);
    if (!found) throw new ApiError(404, "Record not found");
    return found;
  },
  listSessionAttempts(sessionId: string): AttemptRow[] {
    const db = loadDb();
    if (!db.sessions.some((s) => s.id === sessionId)) throw new ApiError(404, "Record not found");
    return db.attempts.filter((a) => a.session_id === sessionId);
  },
  retryEvaluation(attemptId: string): EvaluationRow {
    const db = loadDb();
    const attempt = db.attempts.find((a) => a.id === attemptId);
    if (!attempt) throw new ApiError(404, "Record not found");
    if (db.evaluations.some((e) => e.attempt_id === attemptId)) {
      throw new ApiError(409, "Already evaluated");
    }
    const content = (attempt.submitted_text || attempt.transcript || attempt.submitted_code || "").trim();
    const evaluation = buildDemoEvaluation(attempt, content);
    db.evaluations.unshift(evaluation);
    const session = db.sessions.find((s) => s.id === attempt.session_id);
    if (session) recordEvent(db, session.skill_id, "evaluated", evaluation.id);
    saveDb(db);
    return evaluation;
  },
  getEvaluation(attemptId: string): EvaluationRow {
    const found = loadDb().evaluations.find((e) => e.attempt_id === attemptId);
    if (!found) throw new ApiError(404, "Record not found");
    return found;
  },
  getProgressSummary(): ProgressSummary {
    return computeProgress(loadDb());
  },
  getSkillProgress(skillId: string): ProgressSummary {
    const db = loadDb();
    if (!db.skills.some((s) => s.id === skillId)) throw new ApiError(404, "Record not found");
    return computeProgress(db, skillId);
  },
  getProgressHistory(): ProgressEvent[] {
    return loadDb().events;
  },
};

function buildDemoEvaluation(attempt: AttemptRow, content: string): EvaluationRow {
  const excerpt = content.length > 110 ? `${content.slice(0, 107)}…` : content;
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const clarity = wordCount >= 12 ? 84 : 72;
  const specificity = wordCount >= 24 ? 80 : 66;
  const structure = content.includes(".") || content.includes("\n") ? 82 : 68;
  const overall = Math.round((clarity + specificity + structure) / 3);

  return {
    id: uuid(),
    user_id: DEMO_USER_ID,
    attempt_id: attempt.id,
    overall_score: overall,
    rubric_scores: {
      clarity,
      structure,
      specificity,
    },
    strengths: [
      "Response directly addresses the practice prompt in a clear, readable way",
      "Good baseline foundation ready for deeper iteration",
    ],
    improvement_areas: [
      "Add one concrete example, outcome, or verification detail to strengthen evidence",
      "Keep sentences concise so the core takeaway stands out immediately",
    ],
    evidence: [excerpt],
    feedback:
      "[Demo preview] This is simulated formative coaching feedback. In live mode, FastAPI forwards your attempt to the Sarvam-backed AI service and stores the returned evaluation.",
    next_recommendation:
      "Revise this response with one concrete example or proceed to the next step in your learning path.",
    created_at: nowIso(),
  };
}
