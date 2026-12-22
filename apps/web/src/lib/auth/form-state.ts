import type { ZodType, ZodTypeDef } from "zod";

export type FieldErrors = Record<string, string | undefined>;
export type Parsed<T> =
  | { ok: true; data: T }
  | { ok: false; errors: FieldErrors };

/** Validate form values with a shared zod schema and return the first message per field. */
export function parseForm<T>(
  schema: ZodType<T, ZodTypeDef, unknown>,
  values: Record<string, string>,
): Parsed<T> {
  const res = schema.safeParse(values);
  if (res.success) return { ok: true, data: res.data };
  const errors: FieldErrors = {};
  for (const issue of res.error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
