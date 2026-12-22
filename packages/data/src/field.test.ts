import { describe, expect, it } from "vitest";
import { canRecordEvidence, checkJobPhoto, submitBlockers } from "./field";
import { createFakeFieldRepository } from "./testing";

const jpg = (name = "a.jpg") => ({
  name,
  type: "image/jpeg",
  size: 1000,
  data: new Blob(["x"]),
});

describe("rules", () => {
  it("accepts only photos under 10 MB", () => {
    expect(
      checkJobPhoto({ name: "a.jpg", type: "image/jpeg", size: 5 }),
    ).toBeNull();
    expect(
      checkJobPhoto({ name: "a.pdf", type: "application/pdf", size: 5 }),
    ).toMatch(/JPG/);
    expect(
      checkJobPhoto({ name: "a.png", type: "image/png", size: 10_485_761 }),
    ).toMatch(/10 MB/);
  });
  it("only records evidence on open jobs", () => {
    expect(canRecordEvidence("in_progress")).toBe(true);
    expect(canRecordEvidence("rework_required")).toBe(true);
    expect(canRecordEvidence("scheduled")).toBe(false);
    expect(canRecordEvidence("pending_verification")).toBe(false);
  });
  it("lists what blocks submission", () => {
    const e = {
      photos: [],
      materials: [],
      lastRejectedAt: null,
      checklist: [
        { id: "1", label: "x", required: true, done: false },
        { id: "2", label: "y", required: false, done: false },
      ],
    };
    expect(submitBlockers(e)).toEqual([
      "Add at least one BEFORE photo.",
      "Add at least one AFTER photo.",
      "Finish 1 required checklist item.",
    ]);
  });
});

describe("field flow (fake repository)", () => {
  it("cannot submit until photos and checklist are done", async () => {
    const repo = createFakeFieldRepository({
      checklist: [{ label: "Test water flow", required: true }],
    });
    expect((await repo.submitForVerification("j")).ok).toBe(false);
    expect((await repo.uploadPhoto("j", "before", jpg())).ok).toBe(true);
    expect((await repo.uploadPhoto("j", "after", jpg("b.jpg"))).ok).toBe(true);
    expect((await repo.submitForVerification("j")).ok).toBe(false); // checklist
    await repo.setChecklistItem("c-0", true);
    expect((await repo.submitForVerification("j")).ok).toBe(true);
    expect((await repo.uploadPhoto("j", "after", jpg())).ok).toBe(false); // locked after submit
  });
  it("after a rejection a fresh AFTER photo is needed", async () => {
    const repo = createFakeFieldRepository({ status: "rework_required" });
    await repo.uploadPhoto("j", "before", jpg());
    await repo.uploadPhoto("j", "after", jpg());
    repo.state.evidence.lastRejectedAt = new Date(
      Date.UTC(2026, 0, 1, 1),
    ).toISOString();
    expect(submitBlockers(repo.state.evidence).join(" ")).toMatch(/new AFTER/);
    await repo.uploadPhoto("j", "after", { ...jpg(), name: "new.jpg" });
    repo.state.evidence.photos[2]!.takenAt = new Date(
      Date.UTC(2026, 0, 1, 2),
    ).toISOString();
    expect(submitBlockers(repo.state.evidence)).toEqual([]);
  });
  it("validates updates and materials", async () => {
    const repo = createFakeFieldRepository();
    expect((await repo.addProgress("j", { note: "  " })).ok).toBe(false);
    expect(
      (await repo.addProgress("j", { note: "Pipe replaced", progress_pct: 60 }))
        .ok,
    ).toBe(true);
    expect(
      (
        await repo.addMaterial("j", {
          description: "PVC pipe",
          quantity: 0,
          unit: "m",
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await repo.addMaterial("j", {
          description: "PVC pipe",
          quantity: 2.5,
          unit: "m",
        })
      ).ok,
    ).toBe(true);
  });
});
