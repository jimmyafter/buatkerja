import Link from "next/link";
import { ContactButtons } from "@/components/ui/contact-buttons";
import type { RequestSummary } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { REQUEST_STATUS } from "@/lib/request-status";

export function Unavailable({ message }: { message: string }) {
  return (
    <Card role="status">
      <p className="font-semibold">Not available yet</p>
      <p className="mt-1 text-muted-foreground">{message}</p>
    </Card>
  );
}

export function RequestList({
  rows,
  hrefBase,
  showCustomer,
}: {
  rows: RequestSummary[];
  hrefBase: string;
  showCustomer?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <Card>
        <p className="font-semibold">No requests here.</p>
      </Card>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id}>
          <div className="relative flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">
                {r.requestNo} · {r.categoryName}
                {r.urgency === "urgent" ? " · Urgent" : ""}
              </span>
              <Link
                href={`${hrefBase}/${r.id}`}
                className="block truncate text-base font-semibold after:absolute after:inset-0 after:content-['']"
              >
                {r.title}
              </Link>
              <span className="block text-sm text-muted-foreground">
                {showCustomer ? `${r.customerName} · ` : ""}
                {r.propertyLabel}
              </span>
              {showCustomer && r.customerPhone ? (
                <ContactButtons
                  phone={r.customerPhone}
                  className="relative z-10 mt-2"
                />
              ) : null}
            </span>
            <StatusBadge tone={REQUEST_STATUS[r.status].tone}>
              {REQUEST_STATUS[r.status].label}
            </StatusBadge>
          </div>
        </li>
      ))}
    </ul>
  );
}
