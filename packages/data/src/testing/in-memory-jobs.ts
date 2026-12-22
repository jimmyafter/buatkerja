/**
 * TEST-ONLY FAKE. Not used by any production screen. Mirrors the booking, assignment and job rules so the
 * screens' logic can be tested before a real database exists. Do not import from application code paths.
 */
import type { JobStatus } from "@buatkerja/db-types";
import { assignmentSchema, bookingSchema } from "@buatkerja/validation";
import {
  bookingProblem,
  canAssign,
  canCancelBooking,
  canVerify,
  myLocalToIso,
  workerActionsFor,
  type BookingSummary,
  type JobDetail,
  type JobsRepository,
} from "../jobs";

export function createFakeJobsRepository(
  now = new Date("2026-01-01T00:00:00+08:00"),
): JobsRepository & {
  jobs: Map<string, JobDetail>;
  bookings: Map<string, BookingSummary>;
} {
  const jobs = new Map<string, JobDetail>();
  const bookings = new Map<string, BookingSummary>();
  const approved = new Set(["r1", "r2"]);
  const busy = new Map<string, { start: string; end: string }[]>(); // worker -> commitments
  let n = 0;
  const ok = <T>(data: T) => ({ ok: true as const, data });
  const err = (
    message: string,
    kind: "rule" | "not_found" | "invalid" = "rule",
  ) => ({ ok: false as const, error: { kind, message } });
  const jobOf = (bookingId: string) =>
    [...jobs.values()].find((j) => j.bookingId === bookingId);
  const setStatus = (j: JobDetail, s: JobStatus) => {
    j.status = s;
  };
  return {
    jobs,
    bookings,
    listReadyToBook: async () =>
      ok(
        [...approved]
          .filter(
            (id) =>
              ![...bookings.values()].some(
                (b) => b.requestId === id && b.status !== "cancelled",
              ),
          )
          .map((id) => ({
            requestId: id,
            requestNo: id,
            title: "Fake",
            customerName: "Fake",
            propertyLabel: "Home",
            address: "1 Jalan Fake",
          })),
      ),
    listSupervisors: async () =>
      ok([{ id: "33333333-3333-4333-8333-333333333333", name: "Sup (fake)" }]),
    listAssignableWorkers: async () =>
      ok([
        {
          id: "44444444-4444-4444-8444-444444444444",
          name: "Worker (fake)",
          workerType: "employee" as const,
          partnerName: null,
        },
      ]),
    confirmBooking: async (requestId, input) => {
      if (!approved.has(requestId))
        return err("the customer must approve a quotation first");
      const parsed = bookingSchema.safeParse(input);
      if (!parsed.success)
        return err(parsed.error.issues[0]?.message ?? "invalid", "invalid");
      const problem = bookingProblem(parsed.data, now);
      if (problem) return err(problem);
      if (
        [...bookings.values()].some(
          (b) => b.requestId === requestId && b.status !== "cancelled",
        )
      )
        return err("this request already has a booking");
      const id = `b-${++n}`;
      const jobId = `j-${n}`;
      const start = myLocalToIso(parsed.data.start);
      const end = parsed.data.end
        ? myLocalToIso(parsed.data.end)
        : new Date(new Date(start).getTime() + 2 * 3600_000).toISOString();
      bookings.set(id, {
        id,
        bookingNo: `BK-${n}`,
        requestId,
        requestNo: requestId,
        title: "Fake",
        customerName: "Fake",
        start,
        end,
        status: "confirmed",
        jobId,
      });
      jobs.set(jobId, {
        id: jobId,
        jobNo: `JB-${n}`,
        status: "scheduled",
        title: "Fake",
        siteAddress: "1 Jalan Fake",
        start,
        end,
        supervisorName: "Sup (fake)",
        bookingId: id,
        scopeOfWork: parsed.data.scope_of_work ?? "Scope from quotation",
        siteContactName: null,
        siteContactPhone: null,
        siteAccessNotes: null,
        assignments: [],
        checklist: [],
        timeline: [],
      });
      return ok({ bookingId: id, jobId });
    },
    cancelBooking: async (bookingId, reason) => {
      const b = bookings.get(bookingId);
      if (!b) return err("booking not found", "not_found");
      if (reason.trim().length < 3) return err("a reason is required");
      const j = jobOf(bookingId);
      if (!canCancelBooking(b.status, j?.status ?? null))
        return err("work has already started on this job");
      b.status = "cancelled";
      if (j) {
        setStatus(j, "cancelled");
        j.assignments = [];
      }
      return ok(null);
    },
    listBookings: async () => ok([...bookings.values()]),
    getBooking: async (id) => {
      const b = bookings.get(id);
      return b ? ok(b) : err("booking not found", "not_found");
    },
    listJobs: async (f) =>
      ok([...jobs.values()].filter((j) => !f?.status || j.status === f.status)),
    getJob: async (id) => {
      const j = jobs.get(id);
      return j ? ok(j) : err("job not found", "not_found");
    },
    assignWorker: async (jobId, input) => {
      const j = jobs.get(jobId);
      if (!j) return err("job not found", "not_found");
      const parsed = assignmentSchema.safeParse(input);
      if (!parsed.success)
        return err(parsed.error.issues[0]?.message ?? "invalid", "invalid");
      if (!canAssign(j.status))
        return err(
          `workers can only be assigned to open jobs (job is ${j.status})`,
        );
      if (j.assignments.some((a) => a.workerId === parsed.data.worker_id))
        return err("that worker is already assigned");
      if (
        parsed.data.role === "lead" &&
        j.assignments.some((a) => a.role === "lead")
      )
        return err("this job already has a lead");
      const clash = (busy.get(parsed.data.worker_id) ?? []).some(
        (c) => c.start < j.end && c.end > j.start,
      );
      if (clash && (parsed.data.override_reason ?? "").length < 5)
        return err(
          "worker has a conflicting commitment; provide an override_reason to assign anyway",
        );
      busy.set(parsed.data.worker_id, [
        ...(busy.get(parsed.data.worker_id) ?? []),
        { start: j.start, end: j.end },
      ]);
      j.assignments.push({
        id: `a-${++n}`,
        workerId: parsed.data.worker_id,
        workerName: "Worker (fake)",
        role: parsed.data.role,
        overrideReason: parsed.data.override_reason ?? null,
      });
      return ok(null);
    },
    releaseWorker: async (assignmentId, reason) => {
      if (reason.trim().length < 3) return err("a reason is required");
      for (const j of jobs.values()) {
        const i = j.assignments.findIndex((a) => a.id === assignmentId);
        if (i >= 0) {
          j.assignments.splice(i, 1);
          return ok(null);
        }
      }
      return err("assignment not found", "not_found");
    },
    listMyBookings: async () => ok([...bookings.values()]),
    listMyWork: async () =>
      ok([...jobs.values()].filter((j) => j.assignments.length > 0)),
    getMyWork: async (id) => {
      const j = jobs.get(id);
      return j && j.assignments.length
        ? ok(j)
        : err("job not found", "not_found");
    },
    setTravel: async (id, status) => {
      const j = jobs.get(id);
      if (!j || !j.assignments.length) return err("job not found", "not_found");
      if (!workerActionsFor(j.status).includes(status))
        return err(`cannot do that from status ${j.status}`);
      setStatus(j, status);
      return ok(null);
    },
    startJob: async (id) => {
      const j = jobs.get(id);
      if (!j || !j.assignments.length) return err("job not found", "not_found");
      if (!workerActionsFor(j.status).includes("start"))
        return err(`job cannot be started from status ${j.status}`);
      setStatus(j, "in_progress");
      return ok(null);
    },
    listSupervised: async () => ok([...jobs.values()]),
    getSupervised: async (id) => {
      const j = jobs.get(id);
      return j ? ok(j) : err("job not found", "not_found");
    },
    verify: async (id, result, notes) => {
      const j = jobs.get(id);
      if (!j) return err("job not found", "not_found");
      if (!canVerify(j.status))
        return err(`job is not awaiting verification (${j.status})`);
      if (result === "failed" && (notes ?? "").trim().length === 0)
        return err("say what needs fixing");
      setStatus(j, result === "passed" ? "verified" : "rework_required");
      return ok(null);
    },
  };
}
