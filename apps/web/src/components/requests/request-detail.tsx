import { ContactButtons } from "@/components/ui/contact-buttons";
import { formatDateMY, formatDateTimeMY } from "@/lib/utils";
import { ownWords, type RequestDetail } from "@buatkerja/data";
import { AttachmentGallery } from "./attachment-gallery";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { PageHeader } from "@/components/shell/app-shell";
import { REQUEST_STATUS } from "@/lib/request-status";

export function RequestDetailView({
  r,
  showCustomer,
}: {
  r: RequestDetail;
  showCustomer?: boolean;
}) {
  const dl: [string, string | null][] = [
    ["Service", r.categoryName],
    ["Property", `${r.propertyLabel} · ${r.address}`],
    ["Urgency", r.urgency === "urgent" ? "Urgent" : "Normal"],
    [
      "Preferred date",
      r.preferredFrom
        ? r.preferredTo && r.preferredTo !== r.preferredFrom
          ? `${formatDateMY(r.preferredFrom)} to ${formatDateMY(r.preferredTo)}`
          : formatDateMY(r.preferredFrom)
        : null,
    ],
    [
      "Contact",
      [r.contactName, r.contactPhone].filter(Boolean).join(" · ") || null,
    ],
    ...(showCustomer
      ? ([["Customer", r.customerName]] as [string, string][])
      : []),
  ];
  return (
    <>
      <PageHeader title={r.title} subtitle={r.requestNo} />
      <div className="mb-4">
        <StatusBadge tone={REQUEST_STATUS[r.status].tone}>
          {REQUEST_STATUS[r.status].label}
        </StatusBadge>
      </div>
      <Card>
        {r.answers.length ? (
          <div className="mb-4 rounded-xl bg-accent/40 p-4">
            <p className="mb-2 font-bold">
              {showCustomer ? "What the customer told us" : "What you told us"}
            </p>
            <dl className="space-y-1 text-sm">
              {r.answers.map((a) => (
                <div key={a.key} className="flex flex-col sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="text-muted-foreground">{a.label}</dt>
                  <dd className="font-semibold sm:text-right">{a.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
        <p className="whitespace-pre-wrap">
          {ownWords(r.description, r.answers) ||
            (r.answers.length ? "" : "No description.")}
        </p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          {dl
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
        </dl>
        {showCustomer && r.customerPhone ? (
          <div className="mt-4 border-t pt-3">
            <p className="text-sm text-muted-foreground">
              Call or message {r.customerName}
            </p>
            <ContactButtons phone={r.customerPhone} className="mt-1" />
          </div>
        ) : null}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Photos and files</h2>
        <AttachmentGallery items={r.attachments} />
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Timeline</h2>
        {r.timeline.length ? (
          <ol className="mt-3 space-y-4">
            {r.timeline.map((t, i) => (
              <li key={i} className="flex gap-3">
                <span
                  aria-hidden
                  className={`mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-primary ${i === 0 ? "bg-accent" : "bg-primary"}`}
                />
                <span>
                  <span className="block text-sm text-muted-foreground">
                    {formatDateTimeMY(t.at)}
                    {t.byCompany ? " · Company" : ""}
                  </span>
                  {t.text}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-muted-foreground">No updates yet.</p>
        )}
      </Card>
    </>
  );
}
