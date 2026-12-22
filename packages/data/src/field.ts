import type { JobStatus, PhotoKind } from "@buatkerja/db-types";
import type { MaterialInput, ProgressUpdateInput } from "@buatkerja/validation";
import type { Result } from "./rpc";

export interface JobPhoto {
  id: string;
  kind: PhotoKind;
  caption: string | null;
  takenAt: string;
  fileName: string;
  url?: string;
}
export interface JobMaterial {
  id: string;
  description: string;
  quantity: number;
  unit: string;
}
export interface ChecklistItem {
  id: string;
  label: string;
  required: boolean;
  done: boolean;
}
export interface FieldEvidence {
  photos: JobPhoto[];
  materials: JobMaterial[];
  checklist: ChecklistItem[];
  /** When the supervisor last sent the job back; an AFTER photo must be newer than this. */
  lastRejectedAt: string | null;
}

/**
 * Evidence the assigned worker records while a job is in progress. Workers never see or enter prices.
 * The Supabase implementation maps this onto job_photos (+ the job-photos storage bucket), job_materials,
 * job_checklist_items, job_progress_updates and submit_job_for_verification.
 */
export interface FieldRepository {
  getEvidence(jobId: string): Promise<Result<FieldEvidence>>;
  addProgress(jobId: string, input: ProgressUpdateInput): Promise<Result<null>>;
  uploadPhoto(
    jobId: string,
    kind: PhotoKind,
    file: { name: string; type: string; size: number; data: Blob },
    caption?: string,
  ): Promise<Result<{ id: string }>>;
  setChecklistItem(itemId: string, done: boolean): Promise<Result<null>>;
  addMaterial(jobId: string, input: MaterialInput): Promise<Result<null>>;
  submitForVerification(jobId: string, summary?: string): Promise<Result<null>>;
}

// ---- photo rules (mirror the job-photos bucket: images only, 10 MB) ----
export const JOB_PHOTO_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const JOB_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_KIND_LABEL: Record<PhotoKind, string> = {
  before: "Before",
  progress: "During",
  after: "After",
  issue: "Problem found",
};

export function checkJobPhoto(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!(JOB_PHOTO_MIME as readonly string[]).includes(file.type))
    return `${file.name}: use a JPG, PNG or WebP photo.`;
  if (file.size <= 0) return `${file.name}: the file is empty.`;
  if (file.size > JOB_PHOTO_MAX_BYTES)
    return `${file.name}: photos must be 10 MB or smaller.`;
  return null;
}

/** Evidence can only be recorded while work is open (mirrors job_open_for_evidence). */
export function canRecordEvidence(status: JobStatus): boolean {
  return status === "in_progress" || status === "rework_required";
}

/**
 * What still stops the worker from submitting, in plain words. Mirrors submit_job_for_verification:
 * a BEFORE photo, an AFTER photo taken since the last rejection, and every required checklist item done.
 */
export function submitBlockers(e: FieldEvidence): string[] {
  const out: string[] = [];
  if (!e.photos.some((p) => p.kind === "before"))
    out.push("Add at least one BEFORE photo.");
  if (
    !e.photos.some(
      (p) =>
        p.kind === "after" &&
        (!e.lastRejectedAt || p.takenAt > e.lastRejectedAt),
    )
  ) {
    out.push(
      e.lastRejectedAt
        ? "Add a new AFTER photo taken since the supervisor sent the job back."
        : "Add at least one AFTER photo.",
    );
  }
  const open = e.checklist.filter((c) => c.required && !c.done).length;
  if (open > 0)
    out.push(`Finish ${open} required checklist item${open === 1 ? "" : "s"}.`);
  return out;
}
