import Link from "next/link";
import { ContactButtons } from "@/components/ui/contact-buttons";
import type { RequestSummary } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getT } from "@/lib/i18n/server";
import { REQUEST_STATUS } from "@/lib/request-status";

export async function Unavailable({ message }: { message: string }) {
  const { t } = await getT();
  return (
    <Card role="status">
      <p className="font-semibold">{t("Not available yet")}</p>
      <p className="mt-1 text-muted-foreground">{t(message)}</p>
    </Card>
  );
}

export async function RequestList({
  rows,
  hrefBase,
  showCustomer,
}: {
  rows: RequestSummary[];
  hrefBase: string;
  showCustomer?: boolean;
}) {
  const { t } = await getT();
  if (rows.length === 0) {
    return (
      <Card>
        <p className="font-semibold">{t("No requests here.")}</p>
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
                {r.requestNo} · {t(r.categoryName)}
                {r.urgency === "urgent" ? ` · ${t("Urgent")}` : ""}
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
