/**
 * TEST-ONLY FAKE. Not used by any production screen. Mirrors the invoice and payment rules so the
 * screens' logic can be tested before a real database exists. Do not import from application code paths.
 */
import { paymentSchema, reasonSchema } from "@buatkerja/validation";
import { computeItem } from "../quotations";
import {
  paymentProblem,
  statusAfterPayments,
  type BillingRepository,
  type InvoiceDetail,
} from "../billing";

export function createFakeBillingRepository(
  today = "2026-02-01",
): BillingRepository & { invoices: Map<string, InvoiceDetail> } {
  const invoices = new Map<string, InvoiceDetail>();
  const jobs = new Set(["job-1", "job-2", "job-blocked"]);
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (
    message: string,
    kind: "rule" | "not_found" | "invalid" = "rule",
  ) => ({ ok: false as const, error: { kind, message } });
  const recompute = (i: InvoiceDetail) => {
    const paid = i.payments
      .filter((p) => !p.voidedAt)
      .reduce((a, p) => a + p.amount, 0);
    i.amountPaid = Math.round(paid * 100) / 100;
    if (i.status !== "draft" && i.status !== "void")
      i.status = statusAfterPayments(i.total, i.amountPaid);
  };
  const find = (paymentId: string) =>
    [...invoices.values()].find((i) =>
      i.payments.some((p) => p.id === paymentId),
    );
  return {
    invoices,
    listReadyToInvoice: async () =>
      ok(
        [...jobs]
          .filter(
            (j) =>
              ![...invoices.values()].some(
                (i) => i.jobNo === j && i.status !== "void",
              ),
          )
          .map((j) => ({
            jobId: j,
            jobNo: j,
            title: "Fake",
            customerName: "Fake",
            blocker:
              j === "job-blocked"
                ? "a change order is still waiting for the customer's decision"
                : null,
          })),
      ),
    createDraft: async (jobId) => {
      if (!jobs.has(jobId)) return err("job not found", "not_found");
      if (jobId === "job-blocked")
        return err(
          "a change order is still waiting for the customer's decision",
        );
      if (
        [...invoices.values()].some(
          (i) => i.jobNo === jobId && i.status !== "void",
        )
      )
        return err("this job already has an invoice");
      const id = `inv-${++n}`;
      const lines = [
        {
          position: 1,
          description: "Labour",
          unit: "hour",
          quantity: 2,
          unitPrice: 100,
          taxRate: 0,
          source: "quotation_item" as const,
        },
        {
          position: 2,
          description: "Part",
          unit: "pc",
          quantity: 1,
          unitPrice: 50,
          taxRate: 8,
          source: "quotation_item" as const,
        },
      ].map((l) => ({
        ...l,
        ...computeItem({
          quantity: l.quantity,
          unit_price: l.unitPrice,
          tax_rate: l.taxRate,
        }),
      }));
      const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);
      const tax = lines.reduce((a, l) => a + l.taxAmount, 0);
      invoices.set(id, {
        id,
        invoiceNo: null,
        jobNo: jobId,
        kind: "final",
        requestId: "r-1",
        requestNo: "SR-1",
        title: "Fake",
        customerName: "Fake",
        status: "draft",
        issueDate: null,
        dueDate: null,
        subtotal,
        taxAmount: tax,
        total: subtotal + tax,
        amountPaid: 0,
        items: lines,
        payments: [],
        voidReason: null,
      });
      return ok({ invoiceId: id });
    },
    listInvoices: async (f) =>
      ok(
        [...invoices.values()].filter(
          (i) => !f?.status || i.status === f.status,
        ),
      ),
    getInvoice: async (id) => {
      const i = invoices.get(id);
      return i ? ok(i) : err("invoice not found", "not_found");
    },
    issue: async (id, dueDate) => {
      const i = invoices.get(id);
      if (!i || i.status !== "draft")
        return err("only a draft invoice can be issued");
      if (i.total <= 0) return err("invoice total must be greater than zero");
      i.status = "issued";
      i.invoiceNo = `INV-${String(++n).padStart(4, "0")}`;
      i.issueDate = today;
      i.dueDate = dueDate ?? "2026-02-15";
      return ok({ invoiceNo: i.invoiceNo });
    },
    voidInvoice: async (id, reason) => {
      const i = invoices.get(id);
      if (reason.trim().length < 3) return err("a reason is required");
      if (!i || i.status !== "issued")
        return err("only an issued invoice without payments can be voided");
      i.status = "void";
      i.voidReason = reason.trim();
      return ok(null);
    },
    recordPayment: async (invoiceId, input) => {
      const i = invoices.get(invoiceId);
      if (!i) return err("invoice not found", "not_found");
      const parsed = paymentSchema.safeParse(input);
      if (!parsed.success)
        return err(parsed.error.issues[0]?.message ?? "invalid", "invalid");
      const problem = paymentProblem(parsed.data, i, today);
      if (problem) return err(problem);
      i.payments.push({
        id: `pay-${++n}`,
        amount: parsed.data.amount,
        method: parsed.data.method,
        reference: parsed.data.reference ?? null,
        paidAt: parsed.data.paid_on,
        notes: parsed.data.notes ?? null,
        voidedAt: null,
        voidReason: null,
      });
      recompute(i);
      return ok(null);
    },
    voidPayment: async (paymentId, reason) => {
      const r = reasonSchema.safeParse({ reason });
      if (!r.success) return err("a reason is required");
      const i = find(paymentId);
      const p = i?.payments.find((x) => x.id === paymentId);
      if (!i || !p || p.voidedAt)
        return err("payment not found or already voided");
      p.voidedAt = today;
      p.voidReason = r.data.reason;
      recompute(i);
      return ok(null);
    },
    editLine: async () => err("not available in tests"),
    correctInvoice: async () => err("not available in tests"),
    addCharge: async () => ok(null),
    removeCharge: async () => ok(null),
    listMyInvoices: async () =>
      ok([...invoices.values()].filter((i) => i.status !== "draft")),
    getMyInvoice: async (id) => {
      const i = invoices.get(id);
      return i && i.status !== "draft"
        ? ok(i)
        : err("invoice not found", "not_found");
    },
  };
}
