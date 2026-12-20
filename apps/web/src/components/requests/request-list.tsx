import Link from "next/link";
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

export function RequestList({ rows, hrefBase, showCustomer }: { rows: RequestSummary[]; hrefBase: string; showCustomer?: boolean }) {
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
          <Link href={`${hrefBase}/${r.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">{r.requestNo} · {r.categoryName}{r.urgency === "urgent" ? " · Urgent" : ""}</span>
              <span className="block truncate text-base font-semibold">{r.title}</span>
              <span className="block text-sm text-muted-foreground">{showCustomer ? `${r.customerName} · ` : ""}{r.propertyLabel}</span>
            </span>
            <StatusBadge tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</StatusBadge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
