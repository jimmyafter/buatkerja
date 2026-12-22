import { describe, expect, it } from "vitest";
import {
  approvalActionsFor,
  canBeAssigned,
  contractExpiresSoon,
  partnerApprovalProblem,
} from "./workforce";
import { createFakeWorkforceRepository } from "./testing";

describe("rules", () => {
  it("offers sensible approval changes", () => {
    expect(approvalActionsFor("pending")).toEqual(["approved", "rejected"]);
    expect(approvalActionsFor("approved")).toEqual(["suspended"]);
    expect(approvalActionsFor("suspended")).toEqual(["approved"]);
    expect(approvalActionsFor("rejected")).toEqual([]);
  });
  it("only assigns approved workers, and outsourced ones with a current partner", () => {
    const base = {
      approval: "approved" as const,
      workerType: "employee" as const,
      partnerApproval: null,
      partnerContractExpiresOn: null,
    };
    expect(canBeAssigned(base, "2026-02-01")).toBe(true);
    expect(
      canBeAssigned({ ...base, approval: "suspended" }, "2026-02-01"),
    ).toBe(false);
    const out = {
      ...base,
      workerType: "outsourced" as const,
      partnerApproval: "approved" as const,
      partnerContractExpiresOn: "2026-03-01",
    };
    expect(canBeAssigned(out, "2026-02-01")).toBe(true);
    expect(
      canBeAssigned(
        { ...out, partnerContractExpiresOn: "2026-01-31" },
        "2026-02-01",
      ),
    ).toBe(false);
    expect(
      canBeAssigned({ ...out, partnerApproval: "pending" }, "2026-02-01"),
    ).toBe(false);
  });
  it("checks contract dates", () => {
    expect(
      partnerApprovalProblem("approved", "2026-01-01", "2026-02-01"),
    ).toMatch(/expired/);
    expect(
      partnerApprovalProblem("approved", "2026-06-01", "2026-02-01"),
    ).toBeNull();
    expect(
      partnerApprovalProblem("suspended", "2026-01-01", "2026-02-01"),
    ).toBeNull();
    expect(
      contractExpiresSoon(
        { approval: "approved", contractExpiresOn: "2026-02-20" },
        "2026-02-01",
      ),
    ).toBe(true);
    expect(
      contractExpiresSoon(
        { approval: "approved", contractExpiresOn: "2026-06-20" },
        "2026-02-01",
      ),
    ).toBe(false);
  });
});

describe("workforce (fake repository)", () => {
  it("approves, suspends and re-approves a worker", async () => {
    const repo = createFakeWorkforceRepository();
    expect((await repo.setWorkerApproval("w1", "suspended")).ok).toBe(false); // pending -> suspended not offered
    expect((await repo.setWorkerApproval("w1", "approved")).ok).toBe(true);
    expect((await repo.setWorkerApproval("w1", "suspended")).ok).toBe(true);
    expect((await repo.setWorkerApproval("w1", "approved")).ok).toBe(true);
    expect((await repo.setWorkerApproval("nope", "approved")).ok).toBe(false);
  });
  it("partner approval needs a current contract and flows to its workers", async () => {
    const repo = createFakeWorkforceRepository();
    expect(
      (await repo.setPartnerApproval("p1", "approved", "2026-01-01")).ok,
    ).toBe(false);
    expect(
      (await repo.setPartnerApproval("p1", "approved", "2026-12-31")).ok,
    ).toBe(true);
    const w = await repo.getWorker("w2");
    expect(w.ok && w.data.partnerApproval).toBe("approved");
  });
  it("records time off and rejects a backwards range", async () => {
    const repo = createFakeWorkforceRepository();
    expect(
      (
        await repo.addTimeOff("w1", {
          kind: "leave",
          starts_at: "2026-02-10T09:00",
          ends_at: "2026-02-09T09:00",
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await repo.addTimeOff("w1", {
          kind: "leave",
          starts_at: "2026-02-10T09:00",
          ends_at: "2026-02-12T18:00",
          reason: "Family",
        })
      ).ok,
    ).toBe(true);
    const w = await repo.getWorker("w1");
    expect(w.ok && w.data.timeOff).toHaveLength(1);
  });
});
