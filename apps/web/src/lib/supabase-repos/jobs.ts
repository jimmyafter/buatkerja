import {
  callRpc,
  myLocalToIso,
  type BookingSummary,
  type JobDetail,
  type JobSummary,
  type JobsRepository,
  type ReadyToBook,
  type WorkerOption,
} from "@buatkerja/data";
import type { BookingStatus, JobStatus } from "@buatkerja/db-types";
import { formatDateTimeMY } from "@/lib/utils";
import { fail, ok, type DbClient, type GetClient } from "./shared";

interface BookingRow {
  id: string;
  booking_no: string;
  request_id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: BookingStatus;
  request: {
    request_no: string;
    title: string;
    account: { display_name: string } | null;
  } | null;
  job: { id: string } | { id: string }[] | null;
}

const BOOKING_SELECT =
  "id, booking_no, request_id, scheduled_start, scheduled_end, status, request:service_requests(request_no, title, account:customer_accounts(display_name)), job:jobs(id)";

function toBooking(r: BookingRow): BookingSummary {
  const job = Array.isArray(r.job) ? r.job[0] : r.job;
  return {
    id: r.id,
    bookingNo: r.booking_no,
    requestId: r.request_id,
    requestNo: r.request?.request_no ?? "",
    title: r.request?.title ?? "",
    customerName: r.request?.account?.display_name ?? "",
    start: r.scheduled_start,
    end: r.scheduled_end,
    status: r.status,
    jobId: job?.id ?? null,
  };
}

interface JobRow {
  id: string;
  job_no: string;
  status: JobStatus;
  scope_of_work: string;
  site_address: string;
  site_contact_name: string | null;
  site_contact_phone: string | null;
  site_access_notes: string | null;
  booking_id: string;
  travel_started_at: string | null;
  arrived_at: string | null;
  started_at: string | null;
  submitted_at: string | null;
  verified_at: string | null;
  supervisor: { full_name: string } | null;
  request: { title: string } | null;
  booking: { scheduled_start: string; scheduled_end: string } | null;
}

const JOB_SELECT =
  "id, job_no, status, scope_of_work, site_address, site_contact_name, site_contact_phone, site_access_notes, booking_id, travel_started_at, arrived_at, started_at, submitted_at, verified_at, supervisor:profiles!jobs_supervisor_id_fkey(full_name), request:service_requests(title), booking:bookings(scheduled_start, scheduled_end)";

/** Staff see the request title; workers cannot read the request, so they get the first line of the scope of work. */
function jobTitle(r: JobRow): string {
  return (
    r.request?.title ?? (r.scope_of_work.split("\n")[0] ?? "").slice(0, 80)
  );
}

function toJob(r: JobRow): JobSummary {
  return {
    id: r.id,
    jobNo: r.job_no,
    status: r.status,
    title: jobTitle(r),
    siteAddress: r.site_address,
    start: r.booking?.scheduled_start ?? "",
    end: r.booking?.scheduled_end ?? "",
    supervisorName: r.supervisor?.full_name ?? "",
  };
}

async function currentUserId(db: DbClient): Promise<string | null> {
  const { data } = await db.auth.getUser();
  return data.user?.id ?? null;
}

export function createJobsRepository(getClient: GetClient): JobsRepository {
  async function jobList(
    opts: { status?: JobStatus; supervisedBy?: boolean } = {},
  ) {
    const db = await getClient();
    let q = db.from("jobs").select(JOB_SELECT);
    if (opts.status) q = q.eq("status", opts.status);
    if (opts.supervisedBy) {
      const uid = await currentUserId(db);
      if (!uid) return fail<JobSummary[]>({ code: "42501" });
      // my jobs, plus finished jobs nobody has claimed yet
      q = q.or(
        `supervisor_id.eq.${uid},and(supervisor_id.is.null,status.eq.pending_verification)`,
      );
    }
    const { data, error } = await q.order("created_at", { ascending: false });
    if (error) return fail<JobSummary[]>(error);
    const rows = (data as unknown as JobRow[]).map(toJob);
    // "Electrical: Power trip": the service and what was asked, instead of the first quotation line.
    const titles = await callRpc(db, "job_titles", { p_job_ids: rows.map((j) => j.id) });
    if (titles.ok) for (const j of rows) j.title = titles.data[j.id] ?? j.title;
    return ok(rows);
  }

  async function jobDetail(id: string) {
    const db = await getClient();
    const { data, error } = await db
      .from("jobs")
      .select(JOB_SELECT)
      .eq("id", id)
      .maybeSingle();
    if (error) return fail<JobDetail>(error);
    if (!data) return fail<JobDetail>({ code: "P0002" });
    const r = data as unknown as JobRow;

    const [assign, checklist, progress, verifs, dep] = await Promise.all([
      db
        .from("job_assignments")
        .select(
          "id, worker_id, assignment_role, override_reason, worker:workers(profile:profiles!workers_profile_id_fkey(full_name))",
        )
        .eq("job_id", id)
        .is("released_at", null),
      db
        .from("job_checklist_items")
        .select("id, label, is_required, is_done, position")
        .eq("job_id", id)
        .order("position"),
      db
        .from("job_progress_updates")
        .select("created_at, note, progress_pct")
        .eq("job_id", id),
      db
        .from("job_verifications")
        .select("verified_at, result, notes")
        .eq("job_id", id),
      db
        .from("invoices")
        .select("id, invoice_no, total, amount_paid, status")
        .eq("job_id", id)
        .eq("kind", "deposit")
        .neq("status", "void")
        .maybeSingle(),
    ]);

    const events: { at: string; text: string }[] = [];
    const add = (at: string | null, text: string) =>
      at && events.push({ at, text });
    add(r.travel_started_at, "Pro is on the way");
    add(r.arrived_at, "Pro arrived on site");
    const progressNotes = (progress.data ?? []) as { note: string }[];
    if (!progressNotes.some((p) => p.note === "Work started"))
      add(r.started_at, "Work started");
    add(r.submitted_at, "Submitted for checking");
    for (const p of (progress.data ?? []) as {
      created_at: string;
      note: string;
      progress_pct: number | null;
    }[]) {
      add(
        p.created_at,
        `${p.note}${p.progress_pct !== null ? ` (${p.progress_pct}%)` : ""}`,
      );
    }
    for (const v of (verifs.data ?? []) as {
      verified_at: string;
      result: string;
      notes: string | null;
    }[]) {
      add(
        v.verified_at,
        `Supervisor check: ${v.result === "passed" ? "passed" : "needs rework"}${v.notes ? `. ${v.notes}` : ""}`,
      );
    }
    events.sort((a, b) => a.at.localeCompare(b.at));

    const depRow = dep.data as {
      id: string;
      invoice_no: string | null;
      total: number | string;
      amount_paid: number | string;
    } | null;
    const infoRes = await callRpc(db, "job_site_info", { p_job_id: r.id });
    const info = infoRes.ok ? infoRes.data : null;
    const detail: JobDetail = {
      info: info
        ? {
            category: info.category,
            requestTitle: info.request_title,
            description: info.description,
            customerName: info.customer_name,
            customerPhone: info.customer_phone,
          }
        : null,
      deposit: depRow
        ? {
            invoiceId: depRow.id,
            invoiceNo: depRow.invoice_no ?? "",
            amount: Number(depRow.total),
            paid: Number(depRow.amount_paid),
          }
        : null,
      ...toJob(r),
      ...(info ? { title: `${info.category}: ${info.request_title}` } : {}),
      bookingId: r.booking_id,
      scopeOfWork: r.scope_of_work,
      siteContactName: r.site_contact_name,
      siteContactPhone: r.site_contact_phone,
      siteAccessNotes: r.site_access_notes,
      assignments: (
        (assign.data ?? []) as unknown as {
          id: string;
          worker_id: string;
          assignment_role: "lead" | "crew";
          override_reason: string | null;
          worker: { profile: { full_name: string } | null } | null;
        }[]
      ).map((a) => ({
        id: a.id,
        workerId: a.worker_id,
        workerName: a.worker?.profile?.full_name ?? "",
        role: a.assignment_role,
        overrideReason: a.override_reason,
      })),
      checklist: (
        (checklist.data ?? []) as {
          id: string;
          label: string;
          is_required: boolean;
          is_done: boolean;
        }[]
      ).map((c) => ({
        id: c.id,
        label: c.label,
        required: c.is_required,
        done: c.is_done,
      })),
      timeline: events.map((e) => ({
        at: formatDateTimeMY(e.at),
        text: e.text,
      })),
    };
    return ok(detail);
  }

  async function bookings(id?: string) {
    const db = await getClient();
    const q = db.from("bookings").select(BOOKING_SELECT);
    const { data, error } = id
      ? await q.eq("id", id)
      : await q.order("scheduled_start", { ascending: false });
    return error
      ? fail<BookingSummary[]>(error)
      : ok((data as unknown as BookingRow[]).map(toBooking));
  }

  return {
    async listReadyToBook() {
      const db = await getClient();
      const { data, error } = await db
        .from("service_requests")
        .select(
          "id, request_no, title, contact_phone, property:properties(label, address_line1, address_line2, city, state, postcode), account:customer_accounts(display_name, members:customer_members(profile:profiles(phone)))",
        )
        .eq("status", "approved")
        .order("created_at");
      if (error) return fail(error);
      type Row = {
        id: string;
        request_no: string;
        title: string;
        property: {
          label: string;
          address_line1: string;
          address_line2: string | null;
          city: string;
          state: string;
          postcode: string;
        } | null;
        contact_phone: string | null;
        account: { display_name: string; members?: { profile: { phone: string | null } | null }[] } | null;
      };
      return ok(
        (data as unknown as Row[]).map(
          (r): ReadyToBook => ({
            requestId: r.id,
            requestNo: r.request_no,
            title: r.title,
            customerName: r.account?.display_name ?? "",
            customerPhone:
              (r.account?.members ?? []).map((m) => m.profile?.phone?.trim()).find(Boolean) ?? r.contact_phone?.trim() ?? null,
            propertyLabel: r.property?.label ?? "",
            address: r.property
              ? [
                  r.property.address_line1,
                  r.property.address_line2,
                  `${r.property.postcode} ${r.property.city}`,
                ]
                  .filter(Boolean)
                  .join(", ")
              : "",
          }),
        ),
      );
    },

    async listSupervisors() {
      const db = await getClient();
      const { data, error } = await db
        .from("profiles")
        .select("id, full_name, email")
        .eq("role", "supervisor")
        .eq("is_active", true)
        .order("full_name");
      if (error) return fail(error);
      return ok(
        (data as { id: string; full_name: string; email: string }[]).map(
          (p) => ({ id: p.id, name: p.full_name || p.email }),
        ),
      );
    },

    async listAssignableWorkers() {
      const db = await getClient();
      const { data, error } = await db
        .from("workers")
        .select(
          "id, worker_type, partner:outsource_partners(name), profile:profiles!workers_profile_id_fkey(full_name, email, is_active)",
        )
        .eq("approval_status", "approved");
      if (error) return fail(error);
      type Row = {
        id: string;
        worker_type: "employee" | "outsourced";
        partner: { name: string } | null;
        profile: {
          full_name: string;
          email: string;
          is_active: boolean;
        } | null;
      };
      return ok(
        (data as unknown as Row[])
          .filter((w) => w.profile?.is_active)
          .map(
            (w): WorkerOption => ({
              id: w.id,
              name: w.profile?.full_name || w.profile?.email || "",
              workerType: w.worker_type,
              partnerName: w.partner?.name ?? null,
            }),
          ),
      );
    },

    async confirmBooking(requestId, input) {
      const res = await callRpc(await getClient(), "confirm_booking", {
        p_request_id: requestId,
        p_start: myLocalToIso(input.start),
        p_worker_id: input.worker_id,
        p_scope_of_work: input.scope_of_work ?? null,
        p_override_reason: input.override_reason ?? null,
        p_end: input.end ? myLocalToIso(input.end) : null,
      });
      return res.ok
        ? ok({ bookingId: res.data.booking_id, jobId: res.data.job_id })
        : res;
    },

    async cancelBooking(bookingId, reason) {
      return callRpc(await getClient(), "cancel_booking", {
        p_booking_id: bookingId,
        p_reason: reason,
      });
    },

    listBookings: () => bookings(),
    listMyBookings: () => bookings(),

    async getBooking(id) {
      const res = await bookings(id);
      if (!res.ok) return res;
      const first = res.data[0];
      return first ? ok(first) : fail({ code: "P0002" });
    },

    listJobs: (filter) =>
      jobList(filter?.status ? { status: filter.status } : {}),
    getJob: (id) => jobDetail(id),

    async assignWorker(jobId, input) {
      const db = await getClient();
      const { error } = await db.from("job_assignments").insert({
        job_id: jobId,
        worker_id: input.worker_id,
        assignment_role: input.role,
        override_reason: input.override_reason ?? null,
      });
      return error ? fail(error) : ok(null);
    },

    async releaseWorker(assignmentId, reason) {
      const db = await getClient();
      const { error } = await db
        .from("job_assignments")
        .update({
          released_at: new Date().toISOString(),
          release_reason: reason,
        })
        .eq("id", assignmentId);
      return error ? fail(error) : ok(null);
    },

    listMyWork: () => jobList(),
    getMyWork: (id) => jobDetail(id),

    async setTravel(jobId, status) {
      return callRpc(await getClient(), "set_job_travel_status", {
        p_job_id: jobId,
        p_status: status,
      });
    },

    async startJob(jobId) {
      return callRpc(await getClient(), "start_job", { p_job_id: jobId });
    },

    listSupervised: () => jobList({ supervisedBy: true }),
    getSupervised: (id) => jobDetail(id),

    async verify(jobId, result, notes) {
      return callRpc(await getClient(), "verify_job", {
        p_job_id: jobId,
        p_result: result,
        p_notes: notes ?? null,
      });
    },
  };
}
