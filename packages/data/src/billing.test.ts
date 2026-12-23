import { describe, expect, it } from "vitest";
import {
  describeInvoiceChanges,
  invoiceActionsFor,
  isOverdue,
  outstanding,
  paymentProblem,
  statusAfterPayments,
} from "./billing";
import { createFakeBillingRepository } from "./testing";

const pay = (amount: number, paid_on = "2026-02-01") => ({
  amount,
  method: "bank_transfer" as const,
  paid_on,
});

describe("rules", () => {
  it("works out balance and paid status", () => {
    expect(outstanding({ total: 100, amountPaid: 40.1 })).toBe(59.9);
    expect(statusAfterPayments(100, 0)).toBe("issued");
    expect(statusAfterPayments(100, 40)).toBe("partially_paid");
    expect(statusAfterPayments(100, 100)).toBe("paid");
  });
  it("offers sensible finance actions", () => {
    expect(invoiceActionsFor("draft")).toEqual(["issue"]);
    expect(invoiceActionsFor("issued")).toEqual(["record_payment", "void"]);
    expect(invoiceActionsFor("partially_paid")).toEqual(["record_payment"]);
    expect(invoiceActionsFor("paid")).toEqual([]);
    expect(invoiceActionsFor("void")).toEqual([]);
  });
  it("checks payments against the balance and date", () => {
    const inv = {
      status: "partially_paid" as const,
      total: 100,
      amountPaid: 70,
    };
    expect(
      paymentProblem({ amount: 30, paid_on: "2026-02-01" }, inv, "2026-02-01"),
    ).toBeNull();
    expect(
      paymentProblem(
        { amount: 30.01, paid_on: "2026-02-01" },
        inv,
        "2026-02-01",
      ),
    ).toMatch(/balance/);
    expect(
      paymentProblem({ amount: 5, paid_on: "2026-02-02" }, inv, "2026-02-01"),
    ).toMatch(/future/);
    expect(
      paymentProblem(
        { amount: 5, paid_on: "2026-02-01" },
        { ...inv, status: "paid" },
        "2026-02-01",
      ),
    ).toMatch(/open/);
  });
  it("flags overdue open invoices only", () => {
    expect(
      isOverdue({ status: "issued", dueDate: "2026-01-31" }, "2026-02-01"),
    ).toBe(true);
    expect(
      isOverdue({ status: "paid", dueDate: "2026-01-31" }, "2026-02-01"),
    ).toBe(false);
    expect(
      isOverdue({ status: "issued", dueDate: "2026-02-01" }, "2026-02-01"),
    ).toBe(false);
  });
});

describe("billing flow (fake repository)", () => {
  it("draft -> issue -> part pay -> pay in full", async () => {
    const repo = createFakeBillingRepository();
    const d = await repo.createDraft("job-1");
    if (!d.ok) throw new Error("draft failed");
    expect((await repo.createDraft("job-1")).ok).toBe(false); // one live invoice per job
    expect((await repo.recordPayment(d.data.invoiceId, pay(10))).ok).toBe(
      false,
    ); // not issued
    const issued = await repo.issue(d.data.invoiceId);
    expect(issued.ok && issued.data.invoiceNo).toMatch(/^INV-/);
    const inv = (await repo.getInvoice(d.data.invoiceId)) as {
      ok: true;
      data: { total: number };
    };
    expect(inv.data.total).toBe(254);
    expect((await repo.recordPayment(d.data.invoiceId, pay(100))).ok).toBe(
      true,
    );
    expect((await repo.getInvoice(d.data.invoiceId)) as never).toMatchObject({
      data: { status: "partially_paid", amountPaid: 100 },
    });
    expect((await repo.voidInvoice(d.data.invoiceId, "oops")).ok).toBe(false); // has payments
    expect((await repo.recordPayment(d.data.invoiceId, pay(155))).ok).toBe(
      false,
    ); // too much
    expect((await repo.recordPayment(d.data.invoiceId, pay(154))).ok).toBe(
      true,
    );
    expect((await repo.getInvoice(d.data.invoiceId)) as never).toMatchObject({
      data: { status: "paid", amountPaid: 254 },
    });
  });
  it("voiding a payment reopens the invoice", async () => {
    const repo = createFakeBillingRepository();
    const d = await repo.createDraft("job-2");
    if (!d.ok) throw new Error();
    await repo.issue(d.data.invoiceId);
    await repo.recordPayment(d.data.invoiceId, pay(254));
    const full = await repo.getInvoice(d.data.invoiceId);
    if (!full.ok) throw new Error();
    expect(full.data.status).toBe("paid");
    const payId = full.data.payments[0]!.id;
    expect((await repo.voidPayment(payId, "x")).ok).toBe(false); // reason too short
    expect((await repo.voidPayment(payId, "Entered twice")).ok).toBe(true);
    expect((await repo.voidPayment(payId, "Entered twice")).ok).toBe(false); // already voided
    expect((await repo.getInvoice(d.data.invoiceId)) as never).toMatchObject({
      data: { status: "issued", amountPaid: 0 },
    });
  });
  it("blocked jobs cannot be invoiced and void invoices free the job", async () => {
    const repo = createFakeBillingRepository();
    expect((await repo.createDraft("job-blocked")).ok).toBe(false);
    const ready = await repo.listReadyToInvoice();
    expect(
      ready.ok && ready.data.find((r) => r.jobId === "job-blocked")?.blocker,
    ).toMatch(/change order/);
    const d = await repo.createDraft("job-1");
    if (!d.ok) throw new Error();
    await repo.issue(d.data.invoiceId);
    expect(
      (await repo.voidInvoice(d.data.invoiceId, "Wrong customer")).ok,
    ).toBe(true);
    expect((await repo.createDraft("job-1")).ok).toBe(true);
  });
  it("customers never see drafts", async () => {
    const repo = createFakeBillingRepository();
    const d = await repo.createDraft("job-1");
    if (!d.ok) throw new Error();
    expect((await repo.listMyInvoices()) as never).toMatchObject({ data: [] });
    expect((await repo.getMyInvoice(d.data.invoiceId)).ok).toBe(false);
  });
});

describe("describeInvoiceChanges", () => {
  const line = (over: Record<string, unknown> = {}) => ({
    description: "Labour",
    quantity: 1,
    unitPrice: 250,
    taxRate: 0,
    lineTotal: 250,
    source: "quotation_item" as const,
    sourceId: "q1",
    ...over,
  });
  it("says nothing when nothing changed", () => {
    expect(describeInvoiceChanges([line()], [line()])).toEqual([]);
  });
  it("describes changed, added and removed lines", () => {
    const out = describeInvoiceChanges(
      [line(), line({ description: "Fuse", sourceId: "q2", lineTotal: 40, unitPrice: 40 })],
      [line({ unitPrice: 260, lineTotal: 260 }), line({ description: "Call-out", source: "adjustment", sourceId: null, lineTotal: 30 })],
    );
    expect(out).toEqual([
      "Labour: price RM 250.00 to RM 260.00 (now RM 260.00)",
      "Added: Call-out, RM 30.00",
      "Removed: Fuse, RM 40.00",
    ]);
  });
});
