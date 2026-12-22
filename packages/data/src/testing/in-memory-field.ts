/**
 * TEST-ONLY FAKE. Not used by any production screen. Mirrors the evidence and submit rules so the
 * field screens' logic can be tested before a real database exists. Do not import from application code paths.
 */
import type { JobStatus } from "@buatkerja/db-types";
import { materialSchema, progressUpdateSchema } from "@buatkerja/validation";
import {
  canRecordEvidence,
  checkJobPhoto,
  submitBlockers,
  type FieldEvidence,
  type FieldRepository,
} from "../field";

export function createFakeFieldRepository(
  init: {
    status?: JobStatus;
    checklist?: { label: string; required: boolean }[];
  } = {},
): FieldRepository & {
  state: { status: JobStatus; evidence: FieldEvidence; clock: number };
} {
  const state = {
    status: init.status ?? ("in_progress" as JobStatus),
    clock: 1,
    evidence: {
      photos: [],
      materials: [],
      lastRejectedAt: null,
      checklist: (init.checklist ?? []).map((c, i) => ({
        id: `c-${i}`,
        label: c.label,
        required: c.required,
        done: false,
      })),
    } as FieldEvidence,
  };
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (
    message: string,
    kind: "rule" | "not_found" | "invalid" = "rule",
  ) => ({ ok: false as const, error: { kind, message } });
  const stamp = () =>
    new Date(Date.UTC(2026, 0, 1, 0, 0, state.clock++)).toISOString();
  const open = () => canRecordEvidence(state.status);
  return {
    state,
    getEvidence: async () => ok(state.evidence),
    addProgress: async (_id, input) => {
      if (!open())
        return err("updates can only be added while the job is in progress");
      const p = progressUpdateSchema.safeParse(input);
      return p.success
        ? ok(null)
        : err(p.error.issues[0]?.message ?? "invalid", "invalid");
    },
    uploadPhoto: async (_id, kind, file, caption) => {
      if (!open())
        return err("photos can only be added while the job is in progress");
      const problem = checkJobPhoto(file);
      if (problem) return err(problem, "invalid");
      const id = `p-${state.evidence.photos.length + 1}`;
      state.evidence.photos.push({
        id,
        kind,
        caption: caption ?? null,
        takenAt: stamp(),
        fileName: file.name,
      });
      return ok({ id });
    },
    setChecklistItem: async (itemId, done) => {
      if (!open())
        return err(
          "the checklist can only be updated while work is in progress",
        );
      const c = state.evidence.checklist.find((x) => x.id === itemId);
      if (!c) return err("checklist item not found", "not_found");
      c.done = done;
      return ok(null);
    },
    addMaterial: async (_id, input) => {
      if (!open())
        return err("materials can only be recorded while work is in progress");
      const m = materialSchema.safeParse(input);
      if (!m.success)
        return err(m.error.issues[0]?.message ?? "invalid", "invalid");
      state.evidence.materials.push({
        id: `m-${state.evidence.materials.length + 1}`,
        ...m.data,
      });
      return ok(null);
    },
    submitForVerification: async () => {
      if (state.status !== "in_progress")
        return err(`only a job in progress can be submitted (${state.status})`);
      const b = submitBlockers(state.evidence);
      if (b.length) return err(b[0]!);
      state.status = "pending_verification";
      return ok(null);
    },
  };
}
