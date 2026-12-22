import type { JobStatus } from "@buatkerja/db-types";
import type { Result } from "./rpc";

export type ReportPeriod = "week" | "month" | "quarter" | "year";
export const REPORT_PERIODS: ReportPeriod[] = [
  "week",
  "month",
  "quarter",
  "year",
];
export const REPORT_PERIOD_LABEL: Record<ReportPeriod, string> = {
  week: "This week",
  month: "This month",
  quarter: "Last 3 months",
  year: "This year",
};

export interface WeeklyMoney {
  label: string;
  billed: number;
  collected: number;
}
export interface WorkerLoad {
  name: string;
  activeJobs: number;
  hoursThisWeek: number;
  note: string | null;
}

export interface ReportData {
  period: ReportPeriod;
  from: string;
  to: string;
  billed: number;
  previousBilled: number;
  collected: number;
  outstanding: number;
  overdueCount: number;
  openInvoiceCount: number;
  jobsVerified: number;
  avgDaysToVerify: number | null;
  money: WeeklyMoney[];
  quotations: {
    received: number;
    sent: number;
    approved: number;
    declined: number;
    waiting: number;
  };
  jobsByStatus: Partial<Record<JobStatus, number>>;
  workers: WorkerLoad[];
  extraWork: {
    approvedTotal: number;
    approved: number;
    waiting: number;
    declined: number;
  };
}

/**
 * Read-only figures for the admin Reports page. The Supabase implementation will read them from database views
 * (invoices, payments, quotations, jobs, change orders), so every number comes from the same data the screens use.
 */
export interface ReportsRepository {
  get(period: ReportPeriod): Promise<Result<ReportData>>;
}

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (s: string) => new Date(`${s}T00:00:00Z`);

/** Inclusive date range for a period that ends on `today` (a YYYY-MM-DD Malaysia date). */
export function periodRange(
  period: ReportPeriod,
  today: string,
): { from: string; to: string } {
  const t = parse(today);
  switch (period) {
    case "week": {
      const monday = new Date(t);
      monday.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
      return { from: iso(monday), to: today };
    }
    case "month":
      return {
        from: iso(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1))),
        to: today,
      };
    case "quarter":
      return {
        from: iso(
          new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 2, 1)),
        ),
        to: today,
      };
    case "year":
      return { from: `${t.getUTCFullYear()}-01-01`, to: today };
  }
}

export function isReportPeriod(v: unknown): v is ReportPeriod {
  return typeof v === "string" && (REPORT_PERIODS as string[]).includes(v);
}

/** Share of `part` in `whole`, as a whole percent. Null when there is nothing to compare. */
export function percentOf(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** Change against the previous period, as a signed whole percent. Null when the previous figure was zero. */
export function percentChange(now: number, before: number): number | null {
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}

/** Of the quotations that were answered, how many were approved. Waiting ones do not count. */
export function approvalRate(q: ReportData["quotations"]): number | null {
  return percentOf(q.approved, q.approved + q.declined);
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** A plain CSV of the headline figures, for the Export button. */
export function reportToCsv(r: ReportData): string {
  const rows: (string | number)[][] = [
    ["Report", `${r.from} to ${r.to}`],
    ["Billed (RM)", r.billed],
    ["Collected (RM)", r.collected],
    ["Still owed (RM)", r.outstanding],
    ["Overdue invoices", r.overdueCount],
    ["Jobs verified", r.jobsVerified],
    ["Quotations sent", r.quotations.sent],
    ["Quotations approved", r.quotations.approved],
    ["Quotations declined", r.quotations.declined],
    ["Extra work approved (RM)", r.extraWork.approvedTotal],
    [],
    ["Week", "Billed (RM)", "Collected (RM)"],
    ...r.money.map((m) => [m.label, m.billed, m.collected]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}
