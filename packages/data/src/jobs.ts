import type {
  BookingStatus,
  JobStatus,
  VerificationResult,
} from "@buatkerja/db-types";
import type { AssignmentInput, BookingInput } from "@buatkerja/validation";
import type { Result } from "./rpc";

export interface ReadyToBook {
  requestId: string;
  requestNo: string;
  title: string;
  customerName: string;
  propertyLabel: string;
  address: string;
  /** The customer's own number (or the site contact's, if that is all we have), for a quick call or WhatsApp. */
  customerPhone?: string | null;
}
export interface Person {
  id: string;
  name: string;
}
export interface WorkerOption extends Person {
  workerType: "employee" | "outsourced";
  partnerName: string | null;
}

export interface BookingSummary {
  id: string;
  bookingNo: string;
  requestId: string;
  requestNo: string;
  title: string;
  customerName: string;
  start: string;
  end: string;
  status: BookingStatus;
  jobId: string | null;
}
export interface Assignment {
  id: string;
  workerId: string;
  workerName: string;
  role: "lead" | "crew";
  overrideReason: string | null;
}

/** A job as staff see it. Workers get the same shape minus nothing sensitive: jobs never carry prices. */
export interface JobSummary {
  id: string;
  jobNo: string;
  status: JobStatus;
  title: string;
  siteAddress: string;
  start: string;
  end: string;
  supervisorName: string;
}
export interface JobDetail extends JobSummary {
  bookingId: string;
  scopeOfWork: string;
  siteContactName: string | null;
  siteContactPhone: string | null;
  siteAccessNotes: string | null;
  /** What was asked and how to reach the customer. Only for people working the job; absent for customers. */
  info?: {
    category: string;
    requestTitle: string;
    description: string;
    customerName: string;
    customerPhone: string | null;
  } | null;
  assignments: Assignment[];
  checklist: { id: string; label: string; required: boolean; done: boolean }[];
  timeline: { at: string; text: string }[];
  /** Deposit invoice for this job, when the quotation asked for one. Only office staff and the customer can see it. */
  deposit?: {
    invoiceId: string;
    invoiceNo: string;
    amount: number;
    paid: number;
  } | null;
}

/**
 * Bookings, jobs and assignments. The Supabase implementation (setup step 1b) maps these onto confirm_booking,
 * cancel_booking, job_assignments, set_job_travel_status, start_job and verify_job.
 */
export interface JobsRepository {
  // back office
  listReadyToBook(): Promise<Result<ReadyToBook[]>>;
  listSupervisors(): Promise<Result<Person[]>>;
  listAssignableWorkers(): Promise<Result<WorkerOption[]>>;
  confirmBooking(
    requestId: string,
    input: BookingInput,
  ): Promise<Result<{ bookingId: string; jobId: string }>>;
  cancelBooking(bookingId: string, reason: string): Promise<Result<null>>;
  listBookings(): Promise<Result<BookingSummary[]>>;
  getBooking(id: string): Promise<Result<BookingSummary>>;
  listJobs(filter?: { status?: JobStatus }): Promise<Result<JobSummary[]>>;
  getJob(id: string): Promise<Result<JobDetail>>;
  assignWorker(jobId: string, input: AssignmentInput): Promise<Result<null>>;
  releaseWorker(assignmentId: string, reason: string): Promise<Result<null>>;
  // customer
  listMyBookings(): Promise<Result<BookingSummary[]>>;
  // worker (only jobs assigned to them)
  listMyWork(): Promise<Result<JobSummary[]>>;
  getMyWork(id: string): Promise<Result<JobDetail>>;
  setTravel(
    jobId: string,
    status: "en_route" | "arrived",
  ): Promise<Result<null>>;
  startJob(jobId: string): Promise<Result<null>>;
  // supervisor (only jobs they supervise)
  listSupervised(): Promise<Result<JobSummary[]>>;
  getSupervised(id: string): Promise<Result<JobDetail>>;
  verify(
    jobId: string,
    result: VerificationResult,
    notes?: string,
  ): Promise<Result<null>>;
}

/** The Malaysian wall-clock time from a datetime-local field, as an ISO string with the +08:00 offset (no daylight saving). */
export function myLocalToIso(local: string): string {
  return `${local}:00+08:00`;
}

/** Mirrors confirm_booking's "must start in the future" check; `now` is injectable for tests. */
export function bookingProblem(
  input: Pick<BookingInput, "start"> & { end?: string },
  now: Date = new Date(),
): string | null {
  const start = new Date(myLocalToIso(input.start));
  if (Number.isNaN(start.getTime())) return "Choose a start date and time.";
  if (start <= now) return "The booking must start in the future.";
  if (input.end) {
    const end = new Date(myLocalToIso(input.end));
    if (Number.isNaN(end.getTime()) || end <= start)
      return "The end must be after the start.";
  }
  return null;
}

/** Mirrors cancel_booking: only before work has started. */
export function canCancelBooking(
  bookingStatus: BookingStatus,
  jobStatus: JobStatus | null,
): boolean {
  return (
    bookingStatus === "confirmed" &&
    (jobStatus === null ||
      ["scheduled", "en_route", "arrived"].includes(jobStatus))
  );
}

/** Mirrors the assignment guard: only open jobs take new workers. */
export function canAssign(status: JobStatus): boolean {
  return ["scheduled", "in_progress", "rework_required"].includes(status);
}

export type WorkerAction = "en_route" | "arrived" | "start";

/** What the assigned worker can press, by job status. */
export function workerActionsFor(status: JobStatus): WorkerAction[] {
  switch (status) {
    case "scheduled":
      return ["en_route", "arrived", "start"];
    case "en_route":
      return ["arrived", "start"];
    case "arrived":
      return ["start"];
    case "rework_required":
      return ["start"];
    default:
      return [];
  }
}

export function canVerify(status: JobStatus): boolean {
  return status === "pending_verification";
}

/** Ordering for lists: soonest first. ISO strings sort correctly. */
export function bySoonest<T extends { start: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.start.localeCompare(b.start));
}

export function formatMyDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
