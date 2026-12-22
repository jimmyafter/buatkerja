import Link from "next/link";
import {
  approvalRate,
  formatRM,
  percentChange,
  percentOf,
  REPORT_PERIODS,
  REPORT_PERIOD_LABEL,
  type ReportData,
} from "@buatkerja/data";
import { Card, StatCard } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { JOB_STATUS } from "@/lib/job-status";
import { cn } from "@/lib/utils";

const bar = "h-3 rounded-full";

function HBar({
  label,
  n,
  max,
  className,
}: {
  label: string;
  n: number;
  max: number;
  className: string;
}) {
  return (
    <div className="grid grid-cols-[8rem_1fr_2.5rem] items-center gap-3 text-sm">
      <span>{label}</span>
      <span className="h-3 rounded-full bg-secondary" aria-hidden>
        <span
          className={cn("block", bar, className)}
          style={{ width: `${max > 0 ? Math.round((n / max) * 100) : 0}%` }}
        />
      </span>
      <span className="text-right font-semibold">{n}</span>
    </div>
  );
}

export function PeriodTabs({ current }: { current: string }) {
  return (
    <nav aria-label="Report period" className="flex flex-wrap gap-2">
      {REPORT_PERIODS.map((p) => (
        <Link
          key={p}
          href={`/admin/reports?period=${p}`}
          aria-current={p === current ? "page" : undefined}
          className={cn(
            "rounded-full border px-4 py-2 text-sm font-semibold",
            p === current
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-secondary",
          )}
        >
          {REPORT_PERIOD_LABEL[p]}
        </Link>
      ))}
      <Link
        href={`/admin/reports/export?period=${current}`}
        className="rounded-full border bg-card px-4 py-2 text-sm font-semibold hover:bg-secondary"
      >
        Export CSV
      </Link>
    </nav>
  );
}

export function ReportView({ r }: { r: ReportData }) {
  const change = percentChange(r.billed, r.previousBilled);
  const collectedPct = percentOf(r.collected, r.billed);
  const rate = approvalRate(r.quotations);
  const maxMoney = Math.max(
    1,
    ...r.money.flatMap((m) => [m.billed, m.collected]),
  );
  const q = r.quotations;
  const qMax = Math.max(
    1,
    q.received,
    q.sent,
    q.approved,
    q.declined,
    q.waiting,
  );
  const statuses = Object.entries(r.jobsByStatus).filter(
    ([, n]) => (n ?? 0) > 0,
  ) as [keyof typeof JOB_STATUS, number][];
  const maxJobs = Math.max(1, ...statuses.map(([, n]) => n));
  const jobTotal = statuses.reduce((a, [, n]) => a + n, 0);

  return (
    <>
      <p className="-mt-3 mb-4 text-sm text-muted-foreground">
        {r.from} to {r.to}
      </p>
      <section
        aria-label="Headline figures"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          tone="yellow"
          label="Billed"
          value={formatRM(r.billed)}
          hint={
            change === null
              ? "No earlier period to compare"
              : `${change >= 0 ? "+" : ""}${change}% vs the period before`
          }
        />
        <StatCard
          label="Collected"
          value={formatRM(r.collected)}
          hint={
            collectedPct === null ? undefined : `${collectedPct}% of billed`
          }
        />
        <StatCard
          label="Still owed"
          value={formatRM(r.outstanding)}
          hint={`${r.openInvoiceCount} open invoices, ${r.overdueCount} overdue`}
        />
        <StatCard
          tone="ink"
          label="Jobs verified"
          value={String(r.jobsVerified)}
          hint={
            r.avgDaysToVerify === null
              ? undefined
              : `${r.avgDaysToVerify} days on average from start to verified`
          }
        />
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="text-lg font-semibold">Money in and out</h2>
          <p className="text-sm text-muted-foreground">
            Billed (black) and collected (yellow) by week.
          </p>
          {r.money.length === 0 ? (
            <p className="mt-4 text-muted-foreground">
              Nothing billed in this period.
            </p>
          ) : (
            <div
              className="mt-4 flex items-end justify-around gap-2"
              role="img"
              aria-label="Billed and collected by week"
            >
              {r.money.map((m) => (
                <div
                  key={m.label}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <div className="flex h-40 items-end gap-1">
                    <div
                      className="w-6 rounded-t-md bg-primary"
                      style={{
                        height: `${Math.round((m.billed / maxMoney) * 100)}%`,
                      }}
                      title={`Billed ${formatRM(m.billed)}`}
                    />
                    <div
                      className="w-6 rounded-t-md bg-accent"
                      style={{
                        height: `${Math.round((m.collected / maxMoney) * 100)}%`,
                      }}
                      title={`Collected ${formatRM(m.collected)}`}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {m.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card className="space-y-3 lg:col-span-2">
          <div>
            <h2 className="text-lg font-semibold">Quotations</h2>
            <p className="text-sm text-muted-foreground">
              {rate === null
                ? "None answered yet"
                : `${rate}% of answered quotations were approved`}
            </p>
          </div>
          <HBar
            label="Requests"
            n={q.received}
            max={qMax}
            className="bg-primary"
          />
          <HBar
            label="Quotes sent"
            n={q.sent}
            max={qMax}
            className="bg-primary"
          />
          <HBar
            label="Approved"
            n={q.approved}
            max={qMax}
            className="bg-accent"
          />
          <HBar
            label="Declined"
            n={q.declined}
            max={qMax}
            className="bg-destructive"
          />
          <HBar
            label="Waiting"
            n={q.waiting}
            max={qMax}
            className="bg-muted-foreground"
          />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">Jobs by status</h2>
            <p className="text-sm text-muted-foreground">
              {jobTotal} jobs in this period
            </p>
          </div>
          {statuses.length === 0 ? (
            <p className="text-muted-foreground">No jobs yet.</p>
          ) : (
            statuses.map(([s, n]) => (
              <HBar
                key={s}
                label={JOB_STATUS[s].label}
                n={n}
                max={maxJobs}
                className={
                  s === "verified"
                    ? "bg-success"
                    : s === "rework_required"
                      ? "bg-destructive"
                      : "bg-primary"
                }
              />
            ))
          )}
        </Card>
        <Card>
          <h2 className="text-lg font-semibold">Worker workload</h2>
          <p className="text-sm text-muted-foreground">
            Active jobs and hours this week
          </p>
          {r.workers.length === 0 ? (
            <p className="mt-3 text-muted-foreground">No workers yet.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {r.workers.map((w) => (
                <li
                  key={w.name}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    <span className="block font-semibold">{w.name}</span>
                    <span className="text-muted-foreground">
                      {w.activeJobs} active jobs · {w.hoursThisWeek} h
                    </span>
                  </span>
                  {w.note ? (
                    <StatusBadge tone="warning">{w.note}</StatusBadge>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">Extra work</h2>
            <p className="text-sm text-muted-foreground">
              Change orders in this period
            </p>
          </div>
          <p className="text-3xl font-semibold tracking-tight">
            {formatRM(r.extraWork.approvedTotal)}
          </p>
          <p className="text-sm text-muted-foreground">approved by customers</p>
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="success">
              {r.extraWork.approved} approved
            </StatusBadge>
            <StatusBadge tone="warning">
              {r.extraWork.waiting} waiting
            </StatusBadge>
            <StatusBadge tone="danger">
              {r.extraWork.declined} declined
            </StatusBadge>
          </div>
        </Card>
      </div>
    </>
  );
}
