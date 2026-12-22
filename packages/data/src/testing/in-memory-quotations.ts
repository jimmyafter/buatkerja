/**
 * TEST-ONLY FAKE. Not used by any production screen. Mirrors the quotation workflow rules so the
 * builder logic can be tested before a real database exists. Do not import from application code paths.
 */
import {
  quotationDraftSchema,
  type QuotationDraftInput,
} from "@buatkerja/validation";
import {
  computeItem,
  computeTotals,
  type QuotationDetail,
  type QuotationsRepository,
  type QuotationVersion,
} from "../quotations";

export function createFakeQuotationsRepository(
  today = "2026-01-01",
): QuotationsRepository & { quotes: Map<string, QuotationDetail> } {
  const quotes = new Map<string, QuotationDetail>(); // keyed by request id
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (
    message: string,
    kind: "rule" | "not_found" | "invalid" = "rule",
  ) => ({ ok: false as const, error: { kind, message } });
  const find = (versionId: string) => {
    for (const q of quotes.values()) {
      const v = q.versions.find((x) => x.id === versionId);
      if (v) return { q, v };
    }
    return null;
  };
  const blank = (id: string, versionNo: number): QuotationVersion => ({
    id,
    versionNo,
    status: "draft",
    validUntil: today,
    scopeSummary: "",
    terms: "",
    depositType: "none",
    depositValue: 0,
    items: [],
    subtotal: 0,
    taxAmount: 0,
    total: 0,
    sentAt: null,
    respondedAt: null,
    responseNote: null,
    responseChannel: null,
  });
  const summary = (q: QuotationDetail) => {
    const v = q.versions[q.versions.length - 1]!;
    return {
      quotationId: q.quotationId,
      quoteNo: q.quoteNo,
      requestId: q.requestId,
      requestNo: "SR-0001",
      title: "Fake",
      customerName: "Fake Customer",
      latestStatus: v.status,
      latestVersionNo: v.versionNo,
      total: v.total,
      validUntil: v.validUntil,
    };
  };
  return {
    quotes,
    listAll: async (f) =>
      ok(
        [...quotes.values()]
          .map(summary)
          .filter((s) => !f?.status || s.latestStatus === f.status),
      ),
    getForRequest: async (rid) => ok(quotes.get(rid) ?? null),
    startDraft: async (rid) => {
      const q = quotes.get(rid);
      if (!q) {
        const id = `v-${++n}`;
        quotes.set(rid, {
          quotationId: `q-${n}`,
          quoteNo: `QT-${String(n).padStart(4, "0")}`,
          requestId: rid,
          versions: [blank(id, 1)],
        });
        return ok({ versionId: id });
      }
      const last = q.versions[q.versions.length - 1]!;
      if (last.status === "draft") return err("a draft version already exists");
      if (last.status === "approved")
        return err("an approved quotation cannot be revised");
      const id = `v-${++n}`;
      q.versions.push({
        ...blank(id, last.versionNo + 1),
        scopeSummary: last.scopeSummary,
        terms: last.terms,
        items: last.items.map((i) => ({ ...i })),
        subtotal: last.subtotal,
        taxAmount: last.taxAmount,
        total: last.total,
      });
      return ok({ versionId: id });
    },
    saveDraft: async (versionId, input: QuotationDraftInput) => {
      const f = find(versionId);
      if (!f) return err("version not found", "not_found");
      if (f.v.status !== "draft") return err("only a draft can be edited");
      const parsed = quotationDraftSchema.safeParse(input);
      if (!parsed.success)
        return err(parsed.error.issues[0]?.message ?? "invalid", "invalid");
      const d = parsed.data;
      f.v.validUntil = d.valid_until;
      f.v.scopeSummary = d.scope_summary;
      f.v.terms = d.terms;
      f.v.items = d.items.map((i) => ({ ...i, ...computeItem(i) }));
      Object.assign(f.v, computeTotals(d.items));
      return ok(null);
    },
    send: async (versionId) => {
      const f = find(versionId);
      if (!f) return err("version not found", "not_found");
      if (f.v.status !== "draft") return err("only a draft can be sent");
      if (f.v.items.length === 0)
        return err("add at least one line before sending");
      for (const o of f.q.versions)
        if (o.status === "sent") o.status = "superseded";
      f.v.status = "sent";
      f.v.sentAt = today;
      return ok(null);
    },
    withdraw: async (versionId, reason) => {
      const f = find(versionId);
      if (!f || f.v.status !== "sent")
        return err("only a sent version can be withdrawn");
      f.v.status = "withdrawn";
      f.v.responseNote = reason;
      return ok(null);
    },
    recordResponse: async (versionId, decision, note) => {
      const f = find(versionId);
      if (!f) return err("version not found", "not_found");
      if (note.trim().length < 10)
        return err(
          "describe how the customer responded (who, channel, when) - at least 10 characters",
        );
      if (f.v.status !== "sent")
        return err("this version is no longer open for a response");
      f.v.status = decision === "approve" ? "approved" : "rejected";
      f.v.respondedAt = today;
      f.v.responseNote = note;
      f.v.responseChannel = "admin_recorded";
      return ok(null);
    },
    listMine: async () =>
      ok(
        [...quotes.values()]
          .filter((q) => q.versions.some((v) => v.status !== "draft"))
          .map(summary),
      ),
    getMine: async (id) => {
      const q = [...quotes.values()].find((x) => x.quotationId === id);
      return q
        ? ok({ ...q, versions: q.versions.filter((v) => v.status !== "draft") })
        : err("quotation not found", "not_found");
    },
    respond: async (versionId, decision, note) => {
      const f = find(versionId);
      if (!f) return err("version not found", "not_found");
      if (f.v.status !== "sent")
        return err("this quotation version is no longer open for a response");
      if (f.v.validUntil < today)
        return err("this quotation has expired; please request a new one");
      f.v.status = decision === "approve" ? "approved" : "rejected";
      f.v.respondedAt = today;
      f.v.responseNote = note ?? null;
      f.v.responseChannel = "portal";
      return ok(null);
    },
  };
}
