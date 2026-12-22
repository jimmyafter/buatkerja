import { describe, expect, it } from "vitest";
import {
  canRespond,
  computeTotals,
  formatRM,
  quotationActionsFor,
} from "./quotations";
import { createFakeQuotationsRepository } from "./testing";

const draft = {
  valid_until: "2026-02-01",
  scope_summary: "Replace kitchen sink tap and trap.",
  terms: "",
  items: [
    {
      description: "Tap",
      unit: "unit",
      quantity: 1,
      unit_price: 120.5,
      tax_rate: 8,
    },
    {
      description: "Labour",
      unit: "hour",
      quantity: 2.5,
      unit_price: 80,
      tax_rate: 0,
    },
    {
      description: "Discount",
      unit: "lot",
      quantity: 1,
      unit_price: -20,
      tax_rate: 0,
    },
  ],
};

describe("totals", () => {
  it("adds lines with per-line tax and negative discounts", () => {
    expect(computeTotals(draft.items)).toEqual({
      subtotal: 300.5,
      taxAmount: 9.64,
      total: 310.14,
    });
  });
  it("rounds each line like the database", () => {
    expect(
      computeTotals([{ quantity: 3, unit_price: 0.335, tax_rate: 6 }]),
    ).toEqual({ subtotal: 1.01, taxAmount: 0.06, total: 1.07 });
  });
  it("formats ringgit", () => {
    expect(formatRM(1234.5)).toBe("RM 1,234.50");
    expect(formatRM(-20)).toBe("-RM 20.00");
  });
});

describe("actions", () => {
  it("offers sensible staff actions", () => {
    expect(quotationActionsFor("draft")).toEqual(["edit", "send"]);
    expect(quotationActionsFor("sent")).toContain("withdraw");
    expect(quotationActionsFor("sent")).toContain("revise");
    expect(quotationActionsFor("rejected")).toEqual(["revise"]);
    expect(quotationActionsFor("approved")).toEqual([]);
  });
  it("customer can answer only an open, unexpired offer", () => {
    expect(
      canRespond({ status: "sent", validUntil: "2026-02-01" }, "2026-02-01"),
    ).toBe(true);
    expect(
      canRespond({ status: "sent", validUntil: "2026-01-31" }, "2026-02-01"),
    ).toBe(false);
    expect(
      canRespond(
        { status: "approved", validUntil: "2026-02-01" },
        "2026-01-01",
      ),
    ).toBe(false);
  });
});

describe("quotation flow (fake repository)", () => {
  it("draft -> send -> customer approves", async () => {
    const repo = createFakeQuotationsRepository();
    const started = await repo.startDraft("r1");
    if (!started.ok) throw new Error("start failed");
    expect((await repo.send(started.data.versionId)).ok).toBe(false); // empty
    expect(
      (await repo.saveDraft(started.data.versionId, { ...draft, items: [] }))
        .ok,
    ).toBe(false);
    expect((await repo.saveDraft(started.data.versionId, draft)).ok).toBe(true);
    expect((await repo.send(started.data.versionId)).ok).toBe(true);
    expect((await repo.saveDraft(started.data.versionId, draft)).ok).toBe(
      false,
    ); // frozen once sent
    const mine = await repo.listMine();
    expect(mine.ok && mine.data[0]?.total).toBe(310.14);
    expect((await repo.respond(started.data.versionId, "approve")).ok).toBe(
      true,
    );
    expect((await repo.respond(started.data.versionId, "reject")).ok).toBe(
      false,
    );
    expect((await repo.startDraft("r1")).ok).toBe(false); // approved is final
  });
  it("revision copies the last version and supersedes the old offer", async () => {
    const repo = createFakeQuotationsRepository();
    const a = await repo.startDraft("r1");
    if (!a.ok) throw new Error();
    await repo.saveDraft(a.data.versionId, draft);
    await repo.send(a.data.versionId);
    await repo.withdraw(a.data.versionId, "price changed");
    const b = await repo.startDraft("r1");
    if (!b.ok) throw new Error();
    await repo.send(b.data.versionId).then((r) => expect(r.ok).toBe(true));
    const detail = await repo.getForRequest("r1");
    expect(detail.ok && detail.data?.versions.map((v) => v.status)).toEqual([
      "withdrawn",
      "sent",
    ]);
    expect(detail.ok && detail.data?.versions[1]?.items).toHaveLength(3);
  });
  it("recording an offline decision needs a real note", async () => {
    const repo = createFakeQuotationsRepository();
    const a = await repo.startDraft("r1");
    if (!a.ok) throw new Error();
    await repo.saveDraft(a.data.versionId, draft);
    await repo.send(a.data.versionId);
    expect(
      (await repo.recordResponse(a.data.versionId, "approve", "ok")).ok,
    ).toBe(false);
    expect(
      (
        await repo.recordResponse(
          a.data.versionId,
          "approve",
          "Mr Lim agreed by WhatsApp on 3 Jan",
        )
      ).ok,
    ).toBe(true);
  });
});

import { depositAmount } from "./quotations";
describe("depositAmount", () => {
  it("takes a percentage or a fixed amount, never more than the total", () => {
    expect(depositAmount(208.23, "percent", 30)).toBe(62.47);
    expect(depositAmount(2000, "percent", 30)).toBe(600);
    expect(depositAmount(2000, "fixed", 500)).toBe(500);
    expect(depositAmount(300, "fixed", 500)).toBe(300);
    expect(depositAmount(2000, "none", 30)).toBe(0);
  });
});
