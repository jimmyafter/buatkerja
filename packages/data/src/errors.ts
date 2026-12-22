export type AppErrorKind =
  | "forbidden"
  | "not_found"
  | "conflict"
  | "invalid"
  | "rule"
  | "unknown";
export interface AppError {
  kind: AppErrorKind;
  message: string;
}
export interface DbErrorLike {
  code?: string | null;
  message?: string | null;
}

/**
 * Turns a Postgres / PostgREST error into something safe to show.
 * Our workflow functions raise plain-English messages (SQLSTATE P0001), which are meant for users.
 * Anything unexpected becomes a generic message; details must be logged server-side, not shown.
 */
export function mapDbError(error: DbErrorLike): AppError {
  const message = (error.message ?? "").trim();
  switch (error.code) {
    case "42501":
      return {
        kind: "forbidden",
        message: "You do not have permission to do that.",
      };
    case "P0002":
      return { kind: "not_found", message: "We could not find that record." };
    case "23505":
      return { kind: "conflict", message: "That already exists." };
    case "23503":
      return {
        kind: "invalid",
        message: "That refers to something that no longer exists.",
      };
    case "23514":
    case "23502":
      return {
        kind: "invalid",
        message:
          "Some of the details are not valid. Please check and try again.",
      };
    case "23001":
      return { kind: "rule", message: "That record can no longer be changed." };
    case "P0001":
      return message
        ? { kind: "rule", message }
        : {
            kind: "unknown",
            message: "Something went wrong. Please try again.",
          };
    default:
      return {
        kind: "unknown",
        message: "Something went wrong. Please try again.",
      };
  }
}
