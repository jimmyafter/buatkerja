import Link from "next/link";
import {
  formatRM,
  isOverdue,
  outstanding,
  type InvoiceSummary,
} from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { INVOICE_STATUS } from "@/lib/invoice-status";
import { getT } from "@/lib/i18n/server";
import { todayMY } from "@/lib/repositories-server";

export async function InvoiceList({
  rows,
  href,
  showCustomer,
}: {
  rows: InvoiceSummary[];
  href: (i: InvoiceSummary) => string;
  showCustomer?: boolean;
}) {
  const { t } = await getT();
  if (rows.length === 0)
    return (
      <Card>
        <p className="font-semibold">{t("No invoices here.")}</p>
      </Card>
    );
  const today = todayMY();
  return (
    <ul className="space-y-3">
      {rows.map((i) => {
        const late = isOverdue(i, today);
        return (
          <li key={i.id}>
            <Link
              href={href(i)}
              className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary"
            >
              <span className="min-w-0">
                <span className="block text-sm text-muted-foreground">
                  {i.kind === "deposit" ? `${t("Deposit")} · ` : ""}
                  {i.invoiceNo ?? t("Draft")} · {i.jobNo} · {i.requestNo}
                </span>
                <span className="block truncate text-base font-semibold">
                  {i.title}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {showCustomer ? `${i.customerName} · ` : ""}
                  {formatRM(i.total)}
                  {i.status === "issued" || i.status === "partially_paid"
                    ? ` · ${t("{amount} to pay", { amount: formatRM(outstanding(i)) })}`
                    : ""}
                  {i.dueDate ? ` · ${t("due {date}", { date: i.dueDate })}` : ""}
                </span>
              </span>
              <span className="flex items-center gap-2">
                {late ? <StatusBadge tone="danger">{t("Overdue")}</StatusBadge> : null}
                <StatusBadge tone={INVOICE_STATUS[i.status].tone}>
                  {INVOICE_STATUS[i.status].label}
                </StatusBadge>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
