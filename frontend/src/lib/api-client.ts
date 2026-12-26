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
import { getActiveSession, refreshAccessToken, signOutUser } from "./auth";
import { demoApi } from "./demo-data";
import { env } from "./env";
import { ApiError, parseFastApiError } from "./errors";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH";

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
}

/**
 * Remove undefined and null keys so FastAPI `Changes` validators never fail
 * on PUT endpoints that explicitly reject null fields.
 */
function stripNullish<T extends object>(payload: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value !== undefined && value !== null) {
      result[key as keyof T] = value as T[keyof T];
    }
  }
  return result;
}

async function request<T>(path: string, options: RequestOptions = {}, retried = false): Promise<T> {
  const session = await getActiveSession();
  if (!session?.accessToken) {
    throw new ApiError(401, "Please sign in to continue.");
  }

  const url = new URL(`${env.apiBaseUrl}/api${path}`);
  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.accessToken}`,
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      503,
      `Unable to reach the SkillSathi backend at ${env.apiBaseUrl}. Ensure FastAPI is running and CORS allows this origin.`
    );
  }

  if (response.status === 401 && !retried) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return request<T>(path, options, true);
    }
    await signOutUser();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login?expired=1";
    }
    throw new ApiError(401, "Your session expired. Please sign in again.");
  }

  let payload: unknown = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw parseFastApiError(response.status, payload);
  }

  return payload as T;
}

const delay = <T>(value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), 80));

export const apiClient = {
  // Profile
  async getProfile(): Promise<ProfileRow> {
    if (env.demoMode) return delay(demoApi.getProfile());
    return request<ProfileRow>("/profile");
  },
  async updateProfile(body: ProfileUpdate): Promise<ProfileRow> {
    const clean = stripNullish(body);
    if (env.demoMode) return delay(demoApi.updateProfile(clean));
    return request<ProfileRow>("/profile", { method: "PUT", body: clean });
  },

  // Skills catalogue
  async listSkills(): Promise<SkillRow[]> {
    if (env.demoMode) return delay(demoApi.listSkills());
    return request<SkillRow[]>("/skills");
  },
  async getSkill(skillId: string): Promise<SkillRow> {
    if (env.demoMode) return delay(demoApi.getSkill(skillId));
    return request<SkillRow>(`/skills/${skillId}`);
  },

  // Goals
  async listGoals(limit = 50, offset = 0): Promise<GoalRow[]> {
    if (env.demoMode) return delay(demoApi.listGoals());
    return request<GoalRow[]>("/goals", { query: { limit, offset } });
  },
  async getGoal(goalId: string): Promise<GoalRow> {
    if (env.demoMode) return delay(demoApi.getGoal(goalId));
    return request<GoalRow>(`/goals/${goalId}`);
  },
  async createGoal(body: GoalCreate): Promise<GoalRow> {
    if (env.demoMode) return delay(demoApi.createGoal(body));
    return request<GoalRow>("/goals", { method: "POST", body });
  },
  async updateGoal(goalId: string, body: GoalUpdate): Promise<GoalRow> {
    const clean = stripNullish(body);
    if (env.demoMode) return delay(demoApi.updateGoal(goalId, clean));
    return request<GoalRow>(`/goals/${goalId}`, { method: "PUT", body: clean });
  },

  // Learning paths
  async listPaths(limit = 50, offset = 0): Promise<PathRow[]> {
    if (env.demoMode) return delay(demoApi.listPaths());
    return request<PathRow[]>("/learning-paths", { query: { limit, offset } });
  },
  async getPath(pathId: string): Promise<PathRow> {
    if (env.demoMode) return delay(demoApi.getPath(pathId));
    return request<PathRow>(`/learning-paths/${pathId}`);
  },
  async createPath(body: PlanCreate): Promise<PathRow> {
    if (env.demoMode) return delay(demoApi.createPath(body));
    return request<PathRow>("/learning-paths", { method: "POST", body });
  },
  async updatePath(pathId: string, body: PathUpdate): Promise<PathRow> {
    const clean = stripNullish(body);
    if (env.demoMode) return delay(demoApi.updatePath(pathId, clean));
    return request<PathRow>(`/learning-paths/${pathId}`, { method: "PUT", body: clean });
  },

  // Lessons (returns exact { explanation, activity } contract)
  async generateLesson(body: LessonRequest): Promise<LessonMaterial> {
    if (env.demoMode) return delay(demoApi.generateLesson(body));
    return request<LessonMaterial>("/lessons", { method: "POST", body });
  },

  // Sessions
  async listSessions(limit = 50, offset = 0): Promise<SessionRow[]> {
    if (env.demoMode) return delay(demoApi.listSessions());
    return request<SessionRow[]>("/sessions", { query: { limit, offset } });
  },
  async getSession(sessionId: string): Promise<SessionRow> {
    if (env.demoMode) return delay(demoApi.getSession(sessionId));
    return request<SessionRow>(`/sessions/${sessionId}`);
  },
  async createSession(body: SessionCreate): Promise<SessionRow> {
    if (env.demoMode) return delay(demoApi.createSession(body));
    return request<SessionRow>("/sessions", { method: "POST", body });
  },
  async completeSession(sessionId: string): Promise<SessionRow> {
    if (env.demoMode) return delay(demoApi.completeSession(sessionId));
    return request<SessionRow>(`/sessions/${sessionId}/complete`, { method: "PATCH" });
  },

  // Attempts
  async submitAttempt(body: AttemptCreate): Promise<SubmissionRow> {
    if (env.demoMode) return delay(demoApi.submitAttempt(body));
    return request<SubmissionRow>("/attempts", { method: "POST", body });
  },
  async getAttempt(attemptId: string): Promise<AttemptRow> {
    if (env.demoMode) return delay(demoApi.getAttempt(attemptId));
    return request<AttemptRow>(`/attempts/${attemptId}`);
  },
  async listSessionAttempts(sessionId: string, limit = 50, offset = 0): Promise<AttemptRow[]> {
    if (env.demoMode) return delay(demoApi.listSessionAttempts(sessionId));
    return request<AttemptRow[]>(`/sessions/${sessionId}/attempts`, { query: { limit, offset } });
  },

  // Evaluations
  async retryEvaluation(attemptId: string): Promise<EvaluationRow> {
    if (env.demoMode) return delay(demoApi.retryEvaluation(attemptId));
    return request<EvaluationRow>("/evaluations", { method: "POST", body: { attempt_id: attemptId } });
  },
  async getEvaluation(attemptId: string): Promise<EvaluationRow> {
    if (env.demoMode) return delay(demoApi.getEvaluation(attemptId));
    return request<EvaluationRow>(`/evaluations/${attemptId}`);
  },

  // Progress
  async getProgressSummary(): Promise<ProgressSummary> {
    if (env.demoMode) return delay(demoApi.getProgressSummary());
    return request<ProgressSummary>("/progress/summary");
  },
  async getProgressHistory(limit = 50, offset = 0): Promise<ProgressEvent[]> {
    if (env.demoMode) return delay(demoApi.getProgressHistory());
    return request<ProgressEvent[]>("/progress/history", { query: { limit, offset } });
  },
  async getSkillProgress(skillId: string): Promise<ProgressSummary> {
    if (env.demoMode) return delay(demoApi.getSkillProgress(skillId));
    return request<ProgressSummary>(`/progress/${skillId}`);
  },
};
