import {
  checkAttachment,
  ATTACHMENT_MAX_COUNT,
  type AnswerLine,
  type RequestsRepository,
} from "@buatkerja/data";
import {
  serviceRequestDraftSchema,
  serviceRequestSubmitSchema,
} from "@buatkerja/validation";
import { parseForm, type FieldErrors } from "@/lib/auth/form-state";

export type FlowFile = { name: string; type: string; size: number; data: Blob };
export type FlowResult =
  | { ok: true; id: string; submitted: boolean; uploadWarnings: string[] }
  | { ok: false; errors?: FieldErrors; message?: string };

/**
 * Save a draft (and its files), optionally submitting it. The draft is saved first so nothing the customer
 * typed is lost if a later step fails; the message then says exactly what happened.
 */
export async function saveOrSubmitRequest(
  repo: RequestsRepository,
  values: Record<string, string>,
  files: FlowFile[],
  mode: "draft" | "submit",
  draftId?: string,
  answers: AnswerLine[] = [],
): Promise<FlowResult> {
  const cleaned = Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== ""),
  );
  const parsed = parseForm(
    mode === "submit" ? serviceRequestSubmitSchema : serviceRequestDraftSchema,
    cleaned,
  );
  if (!parsed.ok) return { ok: false, errors: parsed.errors };

  const fileProblems = files
    .map(checkAttachment)
    .filter((p): p is string => p !== null);
  if (fileProblems.length)
    return { ok: false, message: fileProblems[0] ?? "A file is not allowed." };
  if (files.length > ATTACHMENT_MAX_COUNT)
    return {
      ok: false,
      message: `Attach at most ${ATTACHMENT_MAX_COUNT} files.`,
    };

  const saved = await repo.saveDraft({ ...parsed.data, answers }, draftId);
  if (!saved.ok) return { ok: false, message: saved.error.message };

  const uploadWarnings: string[] = [];
  for (const f of files) {
    const up = await repo.uploadAttachment(saved.data.id, f);
    if (!up.ok) uploadWarnings.push(`${f.name}: ${up.error.message}`);
  }
  if (mode === "draft")
    return { ok: true, id: saved.data.id, submitted: false, uploadWarnings };

  if (uploadWarnings.length) {
    return {
      ok: false,
      message: `Your draft is saved, but a file could not be uploaded (${uploadWarnings[0]}). Fix it and submit again.`,
    };
  }
  const sub = await repo.submit(saved.data.id);
  if (!sub.ok)
    return {
      ok: false,
      message: `Your draft is saved, but it could not be submitted: ${sub.error.message}`,
    };
  return { ok: true, id: saved.data.id, submitted: true, uploadWarnings };
}
