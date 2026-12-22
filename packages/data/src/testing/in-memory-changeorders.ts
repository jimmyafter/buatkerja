/**
 * TEST-ONLY FAKE. Not used by any production screen. Do not import from application code paths.
 */
import type { JobStatus } from "@buatkerja/db-types";
import {
  changeOrderDraftSchema,
  flagExtraWorkSchema,
} from "@buatkerja/validation";
import {
  canFlagExtraWork,
  canRaiseChangeOrder,
  canRespondToChangeOrder,
  type ChangeOrderDetail,
  type ChangeOrdersRepository,
  type FlaggedWork,
} from "../changeorders";
import { computeItem, computeTotals } from "../quotations";

export function createFakeChangeOrdersRepository(
  jobStatus: JobStatus = "in_progress",
): ChangeOrdersRepository & {
  orders: Map<string, ChangeOrderDetail>;
  flags: Map<string, FlaggedWork>;
  setJobStatus: (s: JobStatus) => void;
} {
  let status = jobStatus;
  const orders = new Map<string, ChangeOrderDetail>();
  const flags = new Map<string, FlaggedWork>();
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (
    message: string,
    kind: "rule" | "not_found" | "invalid" = "rule",
  ) => ({ ok: false as const, error: { kind, message } });
  const summary = (o: ChangeOrderDetail) => ({
    id: o.id,
    coNo: o.coNo,
    jobId: o.jobId,
    jobNo: o.jobNo,
    title: o.title,
    customerName: o.customerName,
    status: o.status,
    total: o.total,
  });
  return {
    orders,
    flags,
    setJobStatus: (s) => {
      status = s;
    },
    flagExtraWork: async (jobId, description) => {
      if (!canFlagExtraWork(status))
        return err("extra work can only be flagged on an active job");
      const p = flagExtraWorkSchema.safeParse({ description });
      if (!p.success)
        return err(p.error.issues[0]?.message ?? "invalid", "invalid");
      const id = `f-${++n}`;
      flags.set(id, {
        id,
        jobId,
        jobNo: "JB-1",
        jobTitle: "Fake",
        description: p.data.description,
        raisedByName: "Worker",
        createdAt: "2026-02-01T00:00:00Z",
        status: "open",
      });
      return ok(null);
    },
    listFlagged: async (f) =>
      ok(
        [...flags.values()].filter(
          (x) => x.status === "open" && (!f?.jobId || x.jobId === f.jobId),
        ),
      ),
    dismissFlag: async (id) => {
      const f = flags.get(id);
      if (!f || f.status !== "open")
        return err("flagged work item not found or already resolved");
      f.status = "dismissed";
      return ok(null);
    },
    create: async (jobId, input) => {
      if (!canRaiseChangeOrder(status))
        return err(
          `change orders can only be raised on an active job (job is ${status})`,
        );
      if (input.title.trim().length < 3)
        return err("give the extra work a title", "invalid");
      if (input.sourceFlagId) {
        const f = flags.get(input.sourceFlagId);
        if (!f || f.status !== "open")
          return err("flagged work item not found or already resolved");
        f.status = "converted";
      }
      const id = `co-${++n}`;
      orders.set(id, {
        id,
        coNo: `CO-${n}`,
        jobId,
        jobNo: "JB-1",
        title: input.title.trim(),
        customerName: "Fake",
        status: "draft",
        total: 0,
        description: input.description ?? "",
        items: [],
        subtotal: 0,
        taxAmount: 0,
        sentAt: null,
        respondedAt: null,
        responseNote: null,
        responseChannel: null,
      });
      return ok({ changeOrderId: id });
    },
    listForJob: async (jobId) =>
      ok([...orders.values()].filter((o) => o.jobId === jobId).map(summary)),
    listAll: async () => ok([...orders.values()].map(summary)),
    get: async (id) => {
      const o = orders.get(id);
      return o ? ok(o) : err("change order not found", "not_found");
    },
    saveDraft: async (id, input) => {
      const o = orders.get(id);
      if (!o) return err("change order not found", "not_found");
      if (o.status !== "draft") return err("only a draft can be edited");
      const p = changeOrderDraftSchema.safeParse(input);
      if (!p.success)
        return err(p.error.issues[0]?.message ?? "invalid", "invalid");
      o.title = p.data.title;
      o.description = p.data.description;
      o.items = p.data.items.map((i) => ({ ...i, ...computeItem(i) }));
      const t = computeTotals(p.data.items);
      o.subtotal = t.subtotal;
      o.taxAmount = t.taxAmount;
      o.total = t.total;
      return ok(null);
    },
    send: async (id) => {
      const o = orders.get(id);
      if (!o || o.status !== "draft")
        return err("only a draft change order can be sent");
      if (o.items.length === 0 || o.total <= 0)
        return err("a change order needs priced items before it can be sent");
      o.status = "sent";
      o.sentAt = "2026-02-01";
      return ok(null);
    },
    withdraw: async (id, reason) => {
      const o = orders.get(id);
      if (!o || !["draft", "sent"].includes(o.status))
        return err("change order cannot be withdrawn");
      if (reason.trim().length < 3) return err("a reason is required");
      o.status = "withdrawn";
      o.responseNote = reason;
      return ok(null);
    },
    recordResponse: async (id, decision, note) => {
      const o = orders.get(id);
      if (!o) return err("change order not found", "not_found");
      if (note.trim().length < 10)
        return err(
          "describe how the customer responded (who, channel, when) - at least 10 characters",
        );
      if (!canRespondToChangeOrder(o.status))
        return err("this change order is no longer open for a response");
      o.status = decision === "approve" ? "approved" : "rejected";
      o.responseChannel = "admin_recorded";
      o.responseNote = note;
      o.respondedAt = "2026-02-01";
      return ok(null);
    },
    listMine: async () =>
      ok([...orders.values()].filter((o) => o.status !== "draft").map(summary)),
    getMine: async (id) => {
      const o = orders.get(id);
      return o && o.status !== "draft"
        ? ok(o)
        : err("change order not found", "not_found");
    },
    respond: async (id, decision, note) => {
      const o = orders.get(id);
      if (!o || !canRespondToChangeOrder(o.status))
        return err("this change order is no longer open for a response");
      o.status = decision === "approve" ? "approved" : "rejected";
      o.responseChannel = "portal";
      o.responseNote = note ?? null;
      o.respondedAt = "2026-02-01";
      return ok(null);
    },
  };
}
