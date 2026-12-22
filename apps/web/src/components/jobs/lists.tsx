import Link from "next/link";
import {
  formatMyDateTime,
  type BookingSummary,
  type JobSummary,
} from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { BOOKING_STATUS, JOB_STATUS } from "@/lib/job-status";

const row =
  "flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4";

export function BookingList({
  rows,
  href,
  showCustomer,
}: {
  rows: BookingSummary[];
  href?: (b: BookingSummary) => string;
  showCustomer?: boolean;
}) {
  if (rows.length === 0)
    return (
      <Card>
        <p className="font-semibold">No bookings here.</p>
      </Card>
    );
  return (
    <ul className="space-y-3">
      {rows.map((b) => {
        const inner = (
          <>
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">
                {b.bookingNo} · {b.requestNo}
              </span>
              <span className="block truncate text-base font-semibold">
                {b.title}
              </span>
              <span className="block text-sm text-muted-foreground">
                {showCustomer ? `${b.customerName} · ` : ""}
                {formatMyDateTime(b.start)} to {formatMyDateTime(b.end)}
              </span>
            </span>
            <StatusBadge tone={BOOKING_STATUS[b.status].tone}>
              {BOOKING_STATUS[b.status].label}
            </StatusBadge>
          </>
        );
        return (
          <li key={b.id}>
            {href ? (
              <Link href={href(b)} className={`${row} hover:bg-secondary`}>
                {inner}
              </Link>
            ) : (
              <div className={row}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function JobList({
  rows,
  href,
}: {
  rows: JobSummary[];
  href: (j: JobSummary) => string;
}) {
  if (rows.length === 0)
    return (
      <Card>
        <p className="font-semibold">No jobs here.</p>
      </Card>
    );
  return (
    <ul className="space-y-3">
      {rows.map((j) => (
        <li key={j.id}>
          <Link href={href(j)} className={`${row} hover:bg-secondary`}>
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">
                {j.jobNo} · {formatMyDateTime(j.start)}
              </span>
              <span className="block truncate text-base font-semibold">
                {j.title}
              </span>
              <span className="block text-sm text-muted-foreground">
                {j.siteAddress}
              </span>
            </span>
            <StatusBadge tone={JOB_STATUS[j.status].tone}>
              {JOB_STATUS[j.status].label}
            </StatusBadge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
