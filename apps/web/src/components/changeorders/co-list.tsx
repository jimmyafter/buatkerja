import Link from "next/link";
import { CO_STATUS_LABEL, formatRM, type ChangeOrderSummary } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { CO_TONE } from "@/lib/co-status";

export function ChangeOrderList({ rows, href, showCustomer, empty = "No extra work here." }: { rows: ChangeOrderSummary[]; href: (c: ChangeOrderSummary) => string; showCustomer?: boolean; empty?: string }) {
  if (rows.length === 0) return <Card><p className="font-semibold">{empty}</p></Card>;
  return (
    <ul className="space-y-3">
      {rows.map((c) => (
        <li key={c.id}>
          <Link href={href(c)} className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">{c.coNo} · {c.jobNo}</span>
              <span className="block truncate text-base font-semibold">{c.title}</span>
              <span className="block text-sm text-muted-foreground">{showCustomer ? `${c.customerName} · ` : ""}{formatRM(c.total)}</span>
            </span>
            <StatusBadge tone={CO_TONE[c.status]}>{CO_STATUS_LABEL[c.status]}</StatusBadge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
