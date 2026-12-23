/**
 * TEST-ONLY FAKE. Not used by any production screen. It lets us test form and inbox logic
 * before a real database exists. Do not import from application code paths.
 */
import type { RequestStatus } from "@buatkerja/db-types";
import type { ServiceRequestDraftInput } from "@buatkerja/validation";
import {
  ATTACHMENT_MAX_COUNT,
  checkAttachment,
  reviewActionsFor,
  type RequestDetail,
  type RequestsRepository,
  type ReviewAction,
} from "../requests";

export function createFakeRequestsRepository(): RequestsRepository & {
  rows: Map<string, RequestDetail>;
} {
  const rows = new Map<string, RequestDetail>();
  const files = new Map<string, number>();
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (message: string, kind: "rule" | "not_found" = "rule") => ({
    ok: false as const,
    error: { kind, message },
  });
  return {
    rows,
    listCategories: async () =>
      ok([
        { id: "11111111-1111-4111-8111-111111111111", name: "Plumbing (fake)" },
      ]),
    listMyProperties: async () =>
      ok([
        {
          id: "22222222-2222-4222-8222-222222222222",
          label: "Home (fake)",
          address: "1 Jalan Fake, Kuala Lumpur",
        },
      ]),
    listMyRequests: async () => ok([...rows.values()]),
    saveDraft: async (input: ServiceRequestDraftInput, draftId?: string) => {
      const id = draftId ?? `req-${++n}`;
      const prev = rows.get(id);
      if (prev && prev.status !== "draft")
        return err("only drafts can be edited");
      rows.set(id, {
        id,
        hasAccount: true,
        requestNo: `SR-${String(n).padStart(4, "0")}`,
        title: input.title,
        status: "draft",
        categoryName: "Plumbing (fake)",
        propertyLabel: "Home (fake)",
        urgency: input.urgency,
        customerName: "Fake Customer",
        submittedAt: null,
        createdAt: new Date(0).toISOString(),
        description: input.description,
        answers: input.answers ?? [],
        preferredFrom: input.preferred_from ?? null,
        preferredTo: input.preferred_to ?? null,
        contactName: input.contact_name ?? null,
        contactPhone: input.contact_phone ?? null,
        address: "1 Jalan Fake, Kuala Lumpur",
        attachments: prev?.attachments ?? [],
        timeline: prev?.timeline ?? [],
      });
      return ok({ id });
    },
    uploadAttachment: async (requestId, file) => {
      const problem = checkAttachment(file);
      if (problem) return err(problem);
      const count = files.get(requestId) ?? 0;
      if (count >= ATTACHMENT_MAX_COUNT) return err("too many files");
      files.set(requestId, count + 1);
      rows
        .get(requestId)
        ?.attachments.push({ id: `a-${count}`, fileName: file.name });
      return ok({ id: `a-${count}` });
    },
    submit: async (id) => {
      const r = rows.get(id);
      if (!r) return err("request not found", "not_found");
      if (r.status !== "draft") return err("already submitted");
      r.status = "submitted";
      r.submittedAt = new Date(0).toISOString();
      return ok(null);
    },
    cancel: async (id, reason) => {
      const r = rows.get(id);
      if (!r) return err("request not found", "not_found");
      if (reason.trim().length < 3) return err("a reason is required");
      r.status = "cancelled";
      return ok(null);
    },
    listInbox: async (filter) =>
      ok(
        [...rows.values()].filter(
          (r) =>
            r.status !== "draft" &&
            (!filter?.status || r.status === filter.status),
        ),
      ),
    createAssistedRequest: async () => err("not available in tests"),
    createCustomerInvite: async () => err("not available in tests"),
    getRequest: async (id) => {
      const r = rows.get(id);
      return r ? ok(r) : err("request not found", "not_found");
    },
    review: async (id, action: ReviewAction, note) => {
      const r = rows.get(id);
      if (!r) return err("request not found", "not_found");
      if (!reviewActionsFor(r.status).includes(action))
        return err("that action is not available for this request");
      if (
        (action === "request_info" && !note?.trim()) ||
        (action === "reject" && (note?.trim().length ?? 0) < 3)
      )
        return err("a note is required");
      const next: Record<ReviewAction, RequestStatus> = {
        start_review: "under_review",
        request_info: "info_requested",
        reject: "rejected",
      };
      r.status = next[action];
      return ok(null);
    },
  };
}
