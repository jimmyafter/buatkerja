import Link from "next/link";
import { formatRM, type QuotationSummary } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getT } from "@/lib/i18n/server";
import { QUOTE_STATUS } from "@/lib/quote-status";

export async function QuotationList({ rows, href, showCustomer }: { rows: QuotationSummary[]; href: (r: QuotationSummary) => string; showCustomer?: boolean }) {
  const { t } = await getT();
  if (rows.length === 0) return <Card><p className="font-semibold">{t("No quotations here.")}</p></Card>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.quotationId}>
          <Link href={href(r)} className="flex min-h-16 flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 hover:bg-secondary">
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">{r.quoteNo} · {t("version {n}", { n: r.latestVersionNo })} · {r.requestNo}</span>
              <span className="block truncate text-base font-semibold">{r.title}</span>
              <span className="block text-sm text-muted-foreground">{showCustomer ? `${r.customerName} · ` : ""}{formatRM(r.total)} · {t("valid until {date}", { date: r.validUntil ?? "" })}</span>
            </span>
            <StatusBadge tone={QUOTE_STATUS[r.latestStatus].tone}>{QUOTE_STATUS[r.latestStatus].label}</StatusBadge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
