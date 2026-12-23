import { compressImage } from "@/lib/image";
import {
  callRpc,
  type ChecklistItem,
  type FieldEvidence,
  type FieldRepository,
  type JobMaterial,
  type JobPhoto,
} from "@buatkerja/data";
import type { PhotoKind } from "@buatkerja/db-types";
import { fail, ok, type GetClient } from "./shared";

function safeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "photo";
}

export function createFieldRepository(getClient: GetClient): FieldRepository {
  return {
    async getEvidence(jobId) {
      const db = await getClient();
      const [photos, materials, checklist, verifs] = await Promise.all([
        db
          .from("job_photos")
          .select("id, kind, caption, taken_at, storage_path")
          .eq("job_id", jobId)
          .order("taken_at"),
        db
          .from("job_materials")
          .select("id, description, quantity, unit")
          .eq("job_id", jobId)
          .order("created_at"),
        db
          .from("job_checklist_items")
          .select("id, label, is_required, is_done, position")
          .eq("job_id", jobId)
          .order("position"),
        db
          .from("job_verifications")
          .select("verified_at, result")
          .eq("job_id", jobId)
          .eq("result", "failed")
          .order("verified_at", { ascending: false })
          .limit(1),
      ]);
      const err =
        photos.error ?? materials.error ?? checklist.error ?? verifs.error;
      if (err) return fail<FieldEvidence>(err);

      type PhotoRow = {
        id: string;
        kind: PhotoKind;
        caption: string | null;
        taken_at: string;
        storage_path: string;
      };
      const rows = (photos.data ?? []) as PhotoRow[];
      const urls = new Map<string, string>();
      if (rows.length) {
        const signed = await db.storage.from("job-photos").createSignedUrls(
          rows.map((p) => p.storage_path),
          3600,
        );
        for (const s of signed.data ?? []) {
          if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
        }
      }
      const evidence: FieldEvidence = {
        photos: rows.map(
          (p): JobPhoto => ({
            id: p.id,
            kind: p.kind,
            caption: p.caption,
            // Raw ISO so "newer than the last rejection" comparisons stay correct; views format it.
            takenAt: p.taken_at,
            fileName:
              p.storage_path
                .split("/")
                .pop()
                ?.replace(/^[0-9a-f-]{36}-/, "") ?? "photo",
            url: urls.get(p.storage_path),
          }),
        ),
        materials: (
          (materials.data ?? []) as unknown as {
            id: string;
            description: string;
            quantity: number | string;
            unit: string;
          }[]
        ).map(
          (m): JobMaterial => ({
            id: m.id,
            description: m.description,
            quantity: Number(m.quantity),
            unit: m.unit,
          }),
        ),
        checklist: (
          (checklist.data ?? []) as {
            id: string;
            label: string;
            is_required: boolean;
            is_done: boolean;
          }[]
        ).map(
          (c): ChecklistItem => ({
            id: c.id,
            label: c.label,
            required: c.is_required,
            done: c.is_done,
          }),
        ),
        lastRejectedAt:
          ((verifs.data ?? []) as { verified_at: string }[])[0]?.verified_at ??
          null,
      };
      return ok(evidence);
    },

    async addProgress(jobId, input) {
      const db = await getClient();
      const { data: u } = await db.auth.getUser();
      if (!u.user) return fail({ code: "42501" });
      const { error } = await db.from("job_progress_updates").insert({
        job_id: jobId,
        author_id: u.user.id,
        note: input.note,
        progress_pct: input.progress_pct ?? null,
      });
      return error ? fail(error) : ok(null);
    },

    async uploadPhoto(jobId, kind, original, caption) {
      const file = await compressImage(original);
      const db = await getClient();
      const { data: u } = await db.auth.getUser();
      if (!u.user) return fail({ code: "42501" });
      const path = `${jobId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const up = await db.storage
        .from("job-photos")
        .upload(path, file.data, { contentType: file.type, upsert: false });
      if (up.error)
        return fail({ message: "The photo could not be uploaded." });
      const { data, error } = await db
        .from("job_photos")
        .insert({
          job_id: jobId,
          kind,
          storage_path: path,
          caption: caption ?? null,
          uploaded_by: u.user.id,
        })
        .select("id")
        .single();
      if (error) return fail(error);
      return ok({ id: (data as { id: string }).id });
    },

    async setChecklistItem(itemId, done) {
      const db = await getClient();
      const { error } = await db
        .from("job_checklist_items")
        .update({ is_done: done })
        .eq("id", itemId);
      return error ? fail(error) : ok(null);
    },

    async addMaterial(jobId, input) {
      const db = await getClient();
      const { data: u } = await db.auth.getUser();
      if (!u.user) return fail({ code: "42501" });
      const { error } = await db.from("job_materials").insert({
        job_id: jobId,
        description: input.description,
        quantity: input.quantity,
        unit: input.unit,
        recorded_by: u.user.id,
      });
      return error ? fail(error) : ok(null);
    },

    async submitForVerification(jobId, summary) {
      return callRpc(await getClient(), "submit_job_for_verification", {
        p_job_id: jobId,
        p_summary: summary ?? null,
      });
    },
  };
}
