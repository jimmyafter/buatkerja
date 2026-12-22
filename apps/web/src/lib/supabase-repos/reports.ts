import {
  periodRange,
  type ReportData,
  type ReportPeriod,
  type ReportsRepository,
  type WeeklyMoney,
  type WorkerLoad,
} from "@buatkerja/data";
import type { JobStatus } from "@buatkerja/db-types";
import { fail, ok, type GetClient } from "./shared";

const DAY = 86_400_000;
const num = (v: number | string | null | undefined) => Number(v ?? 0);
/** The Malaysian calendar date (YYYY-MM-DD) of a timestamp. */
const myDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) =>
  new Date(new Date(`${d}T00:00:00Z`).getTime() + n * DAY)
    .toISOString()
    .slice(0, 10);
const daysBetween = (a: string, b: string) =>
  Math.round(
    (new Date(`${b}T00:00:00Z`).getTime() -
      new Date(`${a}T00:00:00Z`).getTime()) /
      DAY,
  );
const inRange = (d: string | null | undefined, from: string, to: string) =>
  !!d && d >= from && d <= to;
const monthDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export function createReportsRepository(
  getClient: GetClient,
): ReportsRepository {
  return {
    async get(period: ReportPeriod, today?: string) {
      const db = await getClient();
      const now = today ?? myDate(new Date().toISOString());
      const { from, to } = periodRange(period, now);
      const length = daysBetween(from, to) + 1;
      const prevTo = addDays(from, -1);
      const prevFrom = addDays(prevTo, -(length - 1));

      const [inv, pay, req, qv, jobs, asg, co] = await Promise.all([
        db
          .from("invoices")
          .select("status, issue_date, due_date, total, amount_paid"),
        db.from("payments").select("amount, paid_at, voided_at"),
        db.from("service_requests").select("created_at"),
        db.from("quotation_versions").select("status, sent_at, responded_at"),
        db.from("jobs").select("status, submitted_at, verified_at"),
        db
          .from("job_assignments")
          .select(
            "worker:workers(profile:profiles!workers_profile_id_fkey(full_name, email)), job:jobs!inner(status, booking:bookings(scheduled_start, scheduled_end))",
          )
          .is("released_at", null),
        db.from("change_orders").select("status, total, sent_at, responded_at"),
      ]);
      for (const r of [inv, pay, req, qv, jobs, asg, co])
        if (r.error) return fail(r.error);

      type Inv = {
        status: string;
        issue_date: string | null;
        due_date: string | null;
        total: number | string;
        amount_paid: number | string;
      };
      const invoices = (inv.data ?? []) as Inv[];
      const live = invoices.filter((i) =>
        ["issued", "partially_paid", "paid"].includes(i.status),
      );
      const billedIn = (a: string, b: string) =>
        live
          .filter((i) => inRange(i.issue_date, a, b))
          .reduce((s, i) => s + num(i.total), 0);
      const payments = (
        (pay.data ?? []) as {
          amount: number | string;
          paid_at: string;
          voided_at: string | null;
        }[]
      )
        .filter((p) => !p.voided_at)
        .map((p) => ({ amount: num(p.amount), date: myDate(p.paid_at) }));

      const open = live.filter((i) => i.status !== "paid");
      const outstanding = open.reduce(
        (s, i) => s + num(i.total) - num(i.amount_paid),
        0,
      );

      // Money per week (or per day for a single week) across the period.
      const money: WeeklyMoney[] = [];
      const step = period === "week" ? 1 : 7;
      for (let start = from; start <= to; start = addDays(start, step)) {
        const end =
          addDays(start, step - 1) > to ? to : addDays(start, step - 1);
        money.push({
          label: monthDay(start),
          billed: billedIn(start, end),
          collected: payments
            .filter((p) => inRange(p.date, start, end))
            .reduce((s, p) => s + p.amount, 0),
        });
      }

      const versions = (qv.data ?? []) as {
        status: string;
        sent_at: string | null;
        responded_at: string | null;
      }[];
      const sentIn = versions.filter((v) =>
        inRange(v.sent_at && myDate(v.sent_at), from, to),
      );
      const answeredIn = (status: string) =>
        versions.filter(
          (v) =>
            v.status === status &&
            inRange(v.responded_at && myDate(v.responded_at), from, to),
        ).length;

      const jobRows = (jobs.data ?? []) as {
        status: JobStatus;
        submitted_at: string | null;
        verified_at: string | null;
      }[];
      const verified = jobRows.filter((j) =>
        inRange(j.verified_at && myDate(j.verified_at), from, to),
      );
      const waits = verified
        .filter((j) => j.submitted_at && j.verified_at)
        .map(
          (j) =>
            (new Date(j.verified_at!).getTime() -
              new Date(j.submitted_at!).getTime()) /
            DAY,
        );
      const jobsByStatus: Partial<Record<JobStatus, number>> = {};
      for (const j of jobRows)
        jobsByStatus[j.status] = (jobsByStatus[j.status] ?? 0) + 1;

      // Worker load: open assignments, and booked hours in the current week.
      const monday = periodRange("week", now).from;
      const sunday = addDays(monday, 6);
      const load = new Map<string, WorkerLoad>();
      type A = {
        worker: {
          profile: { full_name: string; email: string } | null;
        } | null;
        job: {
          status: JobStatus;
          booking:
            | { scheduled_start: string; scheduled_end: string }
            | { scheduled_start: string; scheduled_end: string }[]
            | null;
        } | null;
      };
      for (const a of (asg.data ?? []) as unknown as A[]) {
        if (!a.job || ["verified", "cancelled"].includes(a.job.status))
          continue;
        const name =
          a.worker?.profile?.full_name || a.worker?.profile?.email || "";
        if (!name) continue;
        const w = load.get(name) ?? {
          name,
          activeJobs: 0,
          hoursThisWeek: 0,
          note: null,
        };
        w.activeJobs += 1;
        const b = Array.isArray(a.job.booking)
          ? a.job.booking[0]
          : a.job.booking;
        if (b && inRange(myDate(b.scheduled_start), monday, sunday))
          w.hoursThisWeek +=
            (new Date(b.scheduled_end).getTime() -
              new Date(b.scheduled_start).getTime()) /
            3_600_000;
        load.set(name, w);
      }

      const orders = (co.data ?? []) as {
        status: string;
        total: number | string;
        sent_at: string | null;
        responded_at: string | null;
      }[];
      const coAnswered = (status: string) =>
        orders.filter(
          (c) =>
            c.status === status &&
            inRange(c.responded_at && myDate(c.responded_at), from, to),
        );

      const data: ReportData = {
        period,
        from,
        to,
        billed: billedIn(from, to),
        previousBilled: billedIn(prevFrom, prevTo),
        collected: payments
          .filter((p) => inRange(p.date, from, to))
          .reduce((s, p) => s + p.amount, 0),
        outstanding,
        overdueCount: open.filter((i) => i.due_date && i.due_date < now).length,
        openInvoiceCount: open.length,
        jobsVerified: verified.length,
        avgDaysToVerify: waits.length
          ? Math.round((waits.reduce((s, w) => s + w, 0) / waits.length) * 10) /
            10
          : null,
        money,
        quotations: {
          received: ((req.data ?? []) as { created_at: string }[]).filter((r) =>
            inRange(myDate(r.created_at), from, to),
          ).length,
          sent: sentIn.length,
          approved: answeredIn("approved"),
          declined: answeredIn("rejected"),
          waiting: versions.filter((v) => v.status === "sent").length,
        },
        jobsByStatus,
        workers: [...load.values()].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
        extraWork: {
          approvedTotal: coAnswered("approved").reduce(
            (s, c) => s + num(c.total),
            0,
          ),
          approved: coAnswered("approved").length,
          waiting: orders.filter((c) => c.status === "sent").length,
          declined: coAnswered("rejected").length,
        },
      };
      return ok(data);
    },
  };
}
