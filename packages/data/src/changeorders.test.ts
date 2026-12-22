import { describe, expect, it } from "vitest";
import {
  canFlagExtraWork,
  canRaiseChangeOrder,
  changeOrderActionsFor,
} from "./changeorders";
import { createFakeChangeOrdersRepository } from "./testing";

const items = [
  {
    description: "Extra pipe",
    unit: "m",
    quantity: 2,
    unit_price: 25,
    tax_rate: 8,
  },
];
const draft = { title: "Extra pipework", description: "", items };

describe("rules", () => {
  it("limits when work can be flagged or raised", () => {
    expect(canFlagExtraWork("in_progress")).toBe(true);
    expect(canFlagExtraWork("pending_verification")).toBe(false);
    expect(canRaiseChangeOrder("pending_verification")).toBe(true);
    expect(canRaiseChangeOrder("verified")).toBe(false);
  });
  it("offers staff actions by status", () => {
    expect(changeOrderActionsFor("draft")).toEqual([
      "edit",
      "send",
      "withdraw",
    ]);
    expect(changeOrderActionsFor("sent")).toEqual([
      "withdraw",
      "record_response",
    ]);
    expect(changeOrderActionsFor("approved")).toEqual([]);
  });
});

describe("change order flow (fake repository)", () => {
  it("flag -> convert -> price -> send -> approve", async () => {
    const repo = createFakeChangeOrdersRepository();
    expect((await repo.flagExtraWork("j1", "x")).ok).toBe(false); // too short
    expect(
      (await repo.flagExtraWork("j1", "Rotten pipe found behind wall")).ok,
    ).toBe(true);
    const flagged = await repo.listFlagged({ jobId: "j1" });
    const flagId = flagged.ok ? flagged.data[0]!.id : "";
    const co = await repo.create("j1", {
      title: "Extra pipework",
      sourceFlagId: flagId,
    });
    if (!co.ok) throw new Error("create failed");
    expect((await repo.listFlagged()) as never).toMatchObject({ data: [] }); // converted flags leave the inbox
    expect((await repo.send(co.data.changeOrderId)).ok).toBe(false); // no items yet
    expect(
      (await repo.saveDraft(co.data.changeOrderId, { ...draft, items: [] })).ok,
    ).toBe(false);
    expect((await repo.saveDraft(co.data.changeOrderId, draft)).ok).toBe(true);
    expect((await repo.get(co.data.changeOrderId)) as never).toMatchObject({
      data: { subtotal: 50, taxAmount: 4, total: 54 },
    });
    expect((await repo.listMine()) as never).toMatchObject({ data: [] }); // drafts are hidden from the customer
    expect((await repo.send(co.data.changeOrderId)).ok).toBe(true);
    expect((await repo.saveDraft(co.data.changeOrderId, draft)).ok).toBe(false); // frozen once sent
    expect((await repo.respond(co.data.changeOrderId, "approve")).ok).toBe(
      true,
    );
    expect((await repo.respond(co.data.changeOrderId, "reject")).ok).toBe(
      false,
    );
  });
  it("refuses flags and change orders on the wrong job status", async () => {
    const repo = createFakeChangeOrdersRepository("scheduled");
    expect((await repo.flagExtraWork("j1", "Rotten pipe found")).ok).toBe(
      false,
    );
    expect((await repo.create("j1", { title: "Extra" })).ok).toBe(false);
  });
  it("dismisses a flag once, and offline decisions need a real note", async () => {
    const repo = createFakeChangeOrdersRepository();
    await repo.flagExtraWork("j1", "Cracked tile near the sink");
    const f = await repo.listFlagged();
    const id = f.ok ? f.data[0]!.id : "";
    expect((await repo.dismissFlag(id)).ok).toBe(true);
    expect((await repo.dismissFlag(id)).ok).toBe(false);
    const co = await repo.create("j1", { title: "Extra" });
    if (!co.ok) throw new Error();
    await repo.saveDraft(co.data.changeOrderId, draft);
    await repo.send(co.data.changeOrderId);
    expect(
      (await repo.recordResponse(co.data.changeOrderId, "approve", "ok")).ok,
    ).toBe(false);
    expect(
      (
        await repo.recordResponse(
          co.data.changeOrderId,
          "approve",
          "Mr Lim agreed on the phone, 4 Jan 10am",
        )
      ).ok,
    ).toBe(true);
  });
});
