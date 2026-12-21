import { formatDateTimeMY } from "@/lib/utils";
import type { RequestDetail } from "@buatkerja/data";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/shell/app-shell";
import { REQUEST_STATUS } from "@/lib/request-status";

export function RequestDetailView({ r, showCustomer }: { r: RequestDetail; showCustomer?: boolean }) {
  const dl: [string, string | null][] = [
    ["Service", r.categoryName],
    ["Property", `${r.propertyLabel} · ${r.address}`],
    ["Urgency", r.urgency === "urgent" ? "Urgent" : "Normal"],
    ["Preferred dates", r.preferredFrom ? `${r.preferredFrom}${r.preferredTo ? ` to ${r.preferredTo}` : ""}` : null],
    ["Contact", [r.contactName, r.contactPhone].filter(Boolean).join(" · ") || null],
    ...(showCustomer ? ([["Customer", r.customerName]] as [string, string][]) : []),
  ];
  return (
    <>
      <PageHeader title={r.title} subtitle={r.requestNo} />
      <div className="mb-4"><StatusBadge tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</StatusBadge></div>
      <Card>
        <p className="whitespace-pre-wrap">{r.description || "No description."}</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          {dl.filter(([, v]) => v).map(([k, v]) => (
            <div key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>
          ))}
        </dl>
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Photos and files</h2>
        {r.attachments.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {r.attachments.map((a) => (
              <li key={a.id} className="overflow-hidden rounded-xl border bg-muted">
                <a href={a.url} target="_blank" rel="noreferrer" className="block">
                  {a.url && a.mimeType?.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.url} alt={a.fileName} className="aspect-square w-full object-cover" />
                  ) : (
                    <span className="flex aspect-square items-center justify-center text-sm font-semibold">PDF</span>
                  )}
                  <span className="block truncate px-2 py-1.5 text-xs font-medium">{a.fileName}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-muted-foreground">None attached.</p>}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Timeline</h2>
        {r.timeline.length ? (
          <ol className="mt-3 space-y-4">{r.timeline.map((t, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden className={`mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-primary ${i === 0 ? "bg-accent" : "bg-primary"}`} />
              <span><span className="block text-sm text-muted-foreground">{formatDateTimeMY(t.at)}{t.byCompany ? " · Company" : ""}</span>{t.text}</span>
            </li>
          ))}</ol>
        ) : <p className="mt-1 text-muted-foreground">No updates yet.</p>}
      </Card>
    </>
  );
}
