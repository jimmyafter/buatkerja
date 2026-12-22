import { describe, expect, it } from "vitest";
import {
  bookingProblem,
  bySoonest,
  canAssign,
  canCancelBooking,
  canVerify,
  myLocalToIso,
  workerActionsFor,
} from "./jobs";
import { createFakeJobsRepository } from "./testing";

const SUP = "33333333-3333-4333-8333-333333333333";
const WK = "44444444-4444-4444-8444-444444444444";
const slot = {
  start: "2026-02-01T09:00",
  end: "2026-02-01T12:00",
  supervisor_id: SUP,
};

describe("rules", () => {
  it("treats datetime-local as Malaysia time", () => {
    expect(myLocalToIso("2026-02-01T09:00")).toBe("2026-02-01T09:00:00+08:00");
  });
  it("checks booking times", () => {
    const now = new Date("2026-01-01T00:00:00+08:00");
    expect(bookingProblem(slot, now)).toBeNull();
    expect(
      bookingProblem(
        { start: "2025-12-31T09:00", end: "2025-12-31T10:00" },
        now,
      ),
    ).toMatch(/future/);
    expect(
      bookingProblem(
        { start: "2026-02-01T09:00", end: "2026-02-01T08:00" },
        now,
      ),
    ).toMatch(/after/);
  });
  it("matches the cancel and assign rules", () => {
    expect(canCancelBooking("confirmed", "scheduled")).toBe(true);
    expect(canCancelBooking("confirmed", "in_progress")).toBe(false);
    expect(canCancelBooking("cancelled", null)).toBe(false);
    expect(canAssign("scheduled")).toBe(true);
    expect(canAssign("verified")).toBe(false);
  });
  it("limits worker and supervisor actions", () => {
    expect(workerActionsFor("scheduled")).toContain("start");
    expect(workerActionsFor("pending_verification")).toEqual([]);
    expect(canVerify("pending_verification")).toBe(true);
    expect(canVerify("in_progress")).toBe(false);
  });
  it("sorts soonest first", () => {
    expect(
      bySoonest([
        { start: "2026-02-02T00:00:00+08:00" },
        { start: "2026-02-01T00:00:00+08:00" },
      ])[0]?.start,
    ).toBe("2026-02-01T00:00:00+08:00");
  });
});

describe("booking flow (fake repository)", () => {
  it("books, assigns, runs and cancels", async () => {
    const repo = createFakeJobsRepository();
    expect((await repo.confirmBooking("r9", slot)).ok).toBe(false); // not approved
    expect(
      (
        await repo.confirmBooking("r1", {
          ...slot,
          start: "2025-12-01T09:00",
          end: "2025-12-01T10:00",
        })
      ).ok,
    ).toBe(false);
    const booked = await repo.confirmBooking("r1", slot);
    if (!booked.ok) throw new Error("booking failed");
    expect((await repo.confirmBooking("r1", slot)).ok).toBe(false); // one live booking per request
    expect((await repo.startJob(booked.data.jobId)).ok).toBe(false); // nobody assigned yet
    expect(
      (
        await repo.assignWorker(booked.data.jobId, {
          worker_id: WK,
          role: "lead",
        })
      ).ok,
    ).toBe(true);
    expect(
      (
        await repo.assignWorker(booked.data.jobId, {
          worker_id: WK,
          role: "crew",
        })
      ).ok,
    ).toBe(false); // twice
    expect((await repo.setTravel(booked.data.jobId, "en_route")).ok).toBe(true);
    expect((await repo.startJob(booked.data.jobId)).ok).toBe(true);
    expect(
      (await repo.cancelBooking(booked.data.bookingId, "customer moved")).ok,
    ).toBe(false); // work started
  });
  it("blocks a double-booked worker unless a reason is given", async () => {
    const repo = createFakeJobsRepository();
    const a = await repo.confirmBooking("r1", slot);
    const b = await repo.confirmBooking("r2", {
      ...slot,
      start: "2026-02-01T10:00",
      end: "2026-02-01T13:00",
    });
    if (!a.ok || !b.ok) throw new Error();
    await repo.assignWorker(a.data.jobId, { worker_id: WK, role: "crew" });
    expect(
      (await repo.assignWorker(b.data.jobId, { worker_id: WK, role: "crew" }))
        .ok,
    ).toBe(false);
    expect(
      (
        await repo.assignWorker(b.data.jobId, {
          worker_id: WK,
          role: "crew",
          override_reason: "short overlap, same site",
        })
      ).ok,
    ).toBe(true);
  });
  it("cancelling frees the request for a new booking", async () => {
    const repo = createFakeJobsRepository();
    const a = await repo.confirmBooking("r1", slot);
    if (!a.ok) throw new Error();
    expect((await repo.cancelBooking(a.data.bookingId, "x")).ok).toBe(false); // reason too short
    expect(
      (await repo.cancelBooking(a.data.bookingId, "customer asked")).ok,
    ).toBe(true);
    expect((await repo.confirmBooking("r1", slot)).ok).toBe(true);
  });
  it("supervisor must give a reason to fail a job", async () => {
    const repo = createFakeJobsRepository();
    const a = await repo.confirmBooking("r1", slot);
    if (!a.ok) throw new Error();
    expect((await repo.verify(a.data.jobId, "passed")).ok).toBe(false); // not submitted yet
    const j = repo.jobs.get(a.data.jobId)!;
    j.status = "pending_verification";
    expect((await repo.verify(a.data.jobId, "failed")).ok).toBe(false);
    expect(
      (await repo.verify(a.data.jobId, "failed", "Tap still drips")).ok,
    ).toBe(true);
    expect(j.status).toBe("rework_required");
  });
});
