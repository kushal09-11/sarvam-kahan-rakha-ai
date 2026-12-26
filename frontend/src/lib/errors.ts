import type { FastApiErrorBody } from "@/types/api";

export class ApiError extends Error {
  status: number;
  detail: FastApiErrorBody["detail"];

  constructor(status: number, message: string, detail?: FastApiErrorBody["detail"]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function parseFastApiError(status: number, body: unknown): ApiError {
  const payload = (typeof body === "object" && body !== null ? body : {}) as FastApiErrorBody;
  const detail = payload.detail;

  if (typeof detail === "string" && detail.trim()) {
    return new ApiError(status, detail, detail);
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const formatted = detail
      .map((issue) => {
        const field = issue.loc?.filter((p) => p !== "body").join(".") || "input";
        return `${field}: ${issue.msg}`;
      })
      .join(" · ");
    return new ApiError(status, formatted, detail);
  }

  switch (status) {
    case 401:
      return new ApiError(status, "Your session has expired. Please sign in again.");
    case 403:
      return new ApiError(status, "You do not have permission to perform this action.");
    case 404:
      return new ApiError(status, "The requested record could not be found.");
    case 409:
      return new ApiError(status, "This action conflicts with the current record state.");
    case 422:
      return new ApiError(status, "Please check your inputs and try again.");
    case 502:
      return new ApiError(status, "The AI coaching service failed or returned invalid data. Please retry.");
    case 503:
      return new ApiError(status, "A required backend service is currently unavailable.");
    default:
      return new ApiError(status, "Something went wrong while contacting SkillSathi API.");
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred.";
}
